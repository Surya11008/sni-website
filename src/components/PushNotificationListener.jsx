import { useEffect, useState, useRef } from 'react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { Bell, X, ExternalLink } from 'lucide-react';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import {
  isPushSupported,
  registerDeviceInFirestore,
  requestDeviceNotificationPermission,
  displayLocalOsNotification,
  getLastSeenNotificationId,
  setLastSeenNotificationId,
  ensureServiceWorkerReady,
} from '../utils/pushNotifications';

export default function PushNotificationListener() {
  const { currentUser } = useAuth();
  const [liveToast, setLiveToast] = useState(null);
  const [enabling, setEnabling] = useState(false);
  const [showAskBanner, setShowAskBanner] = useState(() => {
    try {
      if (localStorage.getItem('sni_notif_prompt_dismissed') === '1') return false;
      return (
        isPushSupported() &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'default'
      );
    } catch {
      return false;
    }
  });
  const initializedRef = useRef(false);
  const dismissTimerRef = useRef(null);

  // Register device in Firestore so Admin Notification Centre tracks connected phones & PWAs
  useEffect(() => {
    ensureServiceWorkerReady();
    registerDeviceInFirestore({ user: currentUser });
  }, [currentUser]);

  // Listen in real time for new push broadcasts dispatched from Admin Notification Centre
  useEffect(() => {
    let unsub = null;
    try {
      const q = query(
        collection(db, 'push_notifications'),
        orderBy('sentAtMs', 'desc'),
        limit(3)
      );

      unsub = onSnapshot(
        q,
        (snapshot) => {
          if (snapshot.empty) {
            initializedRef.current = true;
            return;
          }

          const latestDoc = snapshot.docs[0];
          const latest = { id: latestDoc.id, ...latestDoc.data() };
          const lastSeenId = getLastSeenNotificationId();

          // On very first mount, seed the latest seen ID so historical broadcasts don't spam the user
          if (!initializedRef.current) {
            initializedRef.current = true;
            if (!lastSeenId) {
              setLastSeenNotificationId(latest.id);
              return;
            }
            // If a brand-new notification arrived within the last 2 minutes while user was offline, show it
            const ageMs = Date.now() - (latest.sentAtMs || 0);
            if (latest.id === lastSeenId || ageMs > 2 * 60 * 1000) {
              setLastSeenNotificationId(latest.id);
              return;
            }
          }

          if (latest.id === lastSeenId) return;
          setLastSeenNotificationId(latest.id);

          const payload = {
            id: latest.id,
            title: latest.title || 'SNI Update',
            body: latest.body || 'New content is live on SNI.',
            image: latest.image || '',
            url: latest.url || '/',
          };

          // Fire native OS / phone notification bar alert via Service Worker if permission granted
          displayLocalOsNotification(payload);

          // Also display soft in-app banner notification
          setLiveToast(payload);
          clearTimeout(dismissTimerRef.current);
          dismissTimerRef.current = setTimeout(() => {
            setLiveToast(null);
          }, 9000);
        },
        (err) => {
          console.warn('Notification listener skipped:', err?.message || err);
        }
      );
    } catch (err) {
      console.warn('Could not attach notification listener:', err?.message || err);
    }

    return () => {
      if (unsub) unsub();
      clearTimeout(dismissTimerRef.current);
    };
  }, []);

  const handleEnablePhoneAlerts = async () => {
    setEnabling(true);
    try {
      await requestDeviceNotificationPermission({ user: currentUser });
      setShowAskBanner(false);
    } finally {
      setEnabling(false);
    }
  };

  const handleDismissPrompt = () => {
    setShowAskBanner(false);
    try {
      localStorage.setItem('sni_notif_prompt_dismissed', '1');
    } catch {
      // ignore
    }
  };

  if (!liveToast) {
    if (!showAskBanner) return null;
    return (
      <div
        className="fixed bottom-20 sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[360px] z-[9990] sni-modal-pop"
        role="region"
        aria-label="Enable notifications"
      >
        <div className="bg-white/98 backdrop-blur-md rounded-2xl border border-amber-200 shadow-[0_14px_38px_-12px_rgba(7,27,59,0.28)] p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F294A] text-[#F4B942] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold text-[#0F294A] leading-tight">
              Enable SNI Phone Notifications
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Get instant updates on new photos, albums &amp; announcements.
            </p>
          </div>
          <button
            type="button"
            disabled={enabling}
            onClick={handleEnablePhoneAlerts}
            className="px-3 py-1.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-60"
          >
            {enabling ? '...' : 'Allow'}
          </button>
          <button
            type="button"
            onClick={handleDismissPrompt}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Not now"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const canAskPermission =
    isPushSupported() &&
    typeof Notification !== 'undefined' &&
    Notification.permission === 'default';

  return (
    <div
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[380px] z-[9995] sni-modal-pop"
      role="status"
      aria-live="polite"
    >
      <div className="bg-white/98 backdrop-blur-md rounded-2xl border border-amber-200/90 shadow-[0_20px_50px_-14px_rgba(7,27,59,0.35)] p-3.5 flex items-start gap-3">
        {liveToast.image ? (
          <img
            src={liveToast.image}
            alt=""
            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-11 h-11 rounded-xl bg-[#0F294A] text-[#F4B942] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-extrabold text-[#0F294A] leading-snug line-clamp-1">
              {liveToast.title}
            </p>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="p-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
            {liveToast.body}
          </p>

          <div className="flex items-center gap-2 mt-2.5 flex-wrap">
            {liveToast.url && (
              <a
                href={liveToast.url}
                onClick={() => setLiveToast(null)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0F294A] hover:bg-[#173B6B] text-white text-[11px] font-bold transition"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {canAskPermission && (
              <button
                type="button"
                disabled={enabling}
                onClick={handleEnablePhoneAlerts}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#92400E] border border-amber-200 text-[11px] font-bold transition cursor-pointer disabled:opacity-60"
              >
                <Bell className="w-3 h-3" />
                <span>{enabling ? 'Enabling...' : 'Enable Phone Alerts'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
