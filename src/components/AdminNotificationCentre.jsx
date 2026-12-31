import { useState, useEffect, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  setDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Bell,
  Send,
  Search,
  Check,
  CheckSquare,
  Square,
  Smartphone,
  Globe,
  Image as ImageIcon,
  FileText,
  Megaphone,
  Layout,
  Trash2,
  ExternalLink,
  Sparkles,
  Loader2,
  Clock,
  Settings,
  X,
} from 'lucide-react';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { upgradeToFullHdUrl } from './notion/NotionCover';
import {
  isPushSupported,
  requestDeviceNotificationPermission,
  displayLocalOsNotification,
} from '../utils/pushNotifications';

const CATEGORY_META = {
  all: { label: 'All Items', icon: Sparkles },
  content: { label: 'Posts & Updates', icon: FileText },
  album: { label: 'Albums & Photos', icon: ImageIcon },
  announcement: { label: 'Announcements', icon: Megaphone },
  page: { label: 'Pages', icon: Layout },
};

function stripHtml(html = '') {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatTimeAgo(ms) {
  if (!ms) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString();
}

export default function AdminNotificationCentre() {
  const { currentUser } = useAuth();

  // Live website collections
  const [contents, setContents] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [pages, setPages] = useState([]);

  // Devices & history
  const [devices, setDevices] = useState([]);
  const [history, setHistory] = useState([]);

  // UI filter & selection state
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Composer overrides
  const [customTitle, setCustomTitle] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState(null);
  const [enablingSelf, setEnablingSelf] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [vapidKey, setVapidKey] = useState(
    () =>
      import.meta.env.VITE_FIREBASE_VAPID_KEY ||
      'BDH3Di8ueT0nNppVnScoIBK6fmAPxgiNYePke-vDThSOFDIxAKL8ozF77_vDMG8tIccgMsVTvb3FFUpPYF6bUWE'
  );
  const [dispatchUrl, setDispatchUrl] = useState(() => {
    try {
      return (
        localStorage.getItem('sni_push_dispatch_url') ||
        import.meta.env.VITE_PUSH_DISPATCH_URL ||
        'https://sni-push-dispatcher.admin11008.workers.dev'
      );
    } catch {
      return 'https://sni-push-dispatcher.admin11008.workers.dev';
    }
  });

  // Subscribe to all website collections in real time so existing + newly added items appear automatically
  useEffect(() => {
    const unsubs = [];

    try {
      unsubs.push(
        onSnapshot(collection(db, 'page_contents'), (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setContents(rows);
        })
      );
    } catch { /* ignore */ }

    try {
      unsubs.push(
        onSnapshot(collection(db, 'site_photos'), (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setPhotos(rows);
        })
      );
    } catch { /* ignore */ }

    try {
      unsubs.push(
        onSnapshot(collection(db, 'announcements'), (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setAnnouncements(rows);
        })
      );
    } catch { /* ignore */ }

    try {
      unsubs.push(
        onSnapshot(collection(db, 'portal_pages'), (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setPages(rows);
        })
      );
    } catch { /* ignore */ }

    try {
      unsubs.push(
        onSnapshot(collection(db, 'notification_devices'), (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setDevices(rows);
        })
      );
    } catch { /* ignore */ }

    try {
      const hq = query(
        collection(db, 'push_notifications'),
        orderBy('sentAtMs', 'desc'),
        limit(30)
      );
      unsubs.push(
        onSnapshot(hq, (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setHistory(rows);
        })
      );
    } catch { /* ignore */ }

    try {
      unsubs.push(
        onSnapshot(doc(db, 'app_config', 'push'), (snap) => {
          if (snap.exists()) {
            const data = snap.data() || {};
            if (typeof data.vapidKey === 'string') setVapidKey(data.vapidKey);
            if (typeof data.dispatchUrl === 'string' && data.dispatchUrl.trim()) {
              setDispatchUrl(data.dispatchUrl);
            }
          }
        })
      );
    } catch { /* ignore */ }

    return () => {
      unsubs.forEach((fn) => {
        try { fn(); } catch { /* ignore */ }
      });
    };
  }, []);

  // Build unified feed of every website item (existing + newly added)
  const allItems = useMemo(() => {
    const items = [];

    // 1. Posts & Updates
    contents.forEach((c) => {
      const title = c.titleEn || c.title || c.titleTe || 'Untitled Post';
      const bodyRaw = c.excerpt || c.summary || c.contentEn || c.content || c.contentTe || '';
      const body = stripHtml(bodyRaw).slice(0, 140) || 'New update published on SNI.';
      const timeMs =
        c.updatedAt?.toMillis?.() || c.createdAt?.toMillis?.() || 0;
      const image = c.coverImage || c.imageUrl || c.thumbnail || '';
      items.push({
        uid: `content_${c.id}`,
        refId: c.id,
        type: 'content',
        badge: 'Post / Update',
        title,
        body,
        image: image && !image.startsWith('data:') ? upgradeToFullHdUrl(image, 480) : '',
        url: `/content/${c.id}`,
        timeMs,
      });
    });

    // 2. Albums (grouped) & standalone photos
    const albumMap = {};
    photos.forEach((p) => {
      const timeMs = p.updatedAt?.toMillis?.() || p.createdAt?.toMillis?.() || 0;
      if (p.albumTitle) {
        const key = p.albumId || p.albumTitle;
        if (!albumMap[key]) {
          albumMap[key] = {
            id: key,
            title: p.albumTitle,
            desc: p.albumDesc || '',
            cover: p.imageUrl || '',
            count: 0,
            timeMs,
          };
        }
        albumMap[key].count += 1;
        if (timeMs > albumMap[key].timeMs) albumMap[key].timeMs = timeMs;
      } else {
        const title = p.titleEn || p.title || p.titleTe || 'New Gallery Photo';
        items.push({
          uid: `photo_${p.id}`,
          refId: p.id,
          type: 'album',
          badge: 'Photo',
          title,
          body: p.captionEn || p.caption || 'New photo added to the SNI Visual Gallery.',
          image:
            p.imageUrl && !p.imageUrl.startsWith('data:')
              ? upgradeToFullHdUrl(p.imageUrl, 480)
              : '',
          url: `/gallery?photo=${encodeURIComponent(p.id)}`,
          timeMs,
        });
      }
    });

    Object.values(albumMap).forEach((alb) => {
      items.push({
        uid: `album_${alb.id}`,
        refId: alb.id,
        type: 'album',
        badge: `Album (${alb.count})`,
        title: alb.title,
        body: alb.desc || `${alb.count} photos in the ${alb.title} album on SNI Visual Gallery.`,
        image:
          alb.cover && !alb.cover.startsWith('data:')
            ? upgradeToFullHdUrl(alb.cover, 480)
            : '',
        url: `/gallery?album=${encodeURIComponent(alb.id)}`,
        timeMs: alb.timeMs,
      });
    });

    // 3. Announcements
    announcements.forEach((a) => {
      const title = a.titleEn || a.title || a.titleTe || 'Announcement';
      const bodyRaw = a.messageEn || a.message || a.body || a.content || a.titleTe || '';
      const timeMs = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
      items.push({
        uid: `announcement_${a.id}`,
        refId: a.id,
        type: 'announcement',
        badge: 'Announcement',
        title,
        body: stripHtml(bodyRaw).slice(0, 140) || 'Important notice on SNI.',
        image: '',
        url: a.linkUrl || '/',
        timeMs,
      });
    });

    // 4. Portal Pages
    pages.forEach((pg) => {
      const title = pg.nameEn || pg.title || pg.name || pg.slug || 'Portal Page';
      const slug = pg.slug || pg.id;
      const timeMs = pg.updatedAt?.toMillis?.() || pg.createdAt?.toMillis?.() || 0;
      items.push({
        uid: `page_${pg.id}`,
        refId: pg.id,
        type: 'page',
        badge: 'Page',
        title,
        body: pg.description || `Check out ${title} on SNI.`,
        image: pg.coverImage && !pg.coverImage.startsWith('data:') ? upgradeToFullHdUrl(pg.coverImage, 480) : '',
        url: pg.path || `/page/${slug}`,
        timeMs,
      });
    });

    // Sort newest first
    items.sort((a, b) => (b.timeMs || 0) - (a.timeMs || 0));
    return items;
  }, [contents, photos, announcements, pages]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.badge.toLowerCase().includes(q)
      );
    });
  }, [allItems, filterType, searchQuery]);

  const selectedItems = useMemo(
    () => allItems.filter((item) => selectedIds.includes(item.uid)),
    [allItems, selectedIds]
  );

  // Device stats
  const deviceStats = useMemo(() => {
    const total = devices.length;
    const granted = devices.filter((d) => d.permission === 'granted').length;
    const pwa = devices.filter((d) => d.isPwa).length;
    const fcmReady = devices.filter((d) => Boolean(d.fcmToken)).length;
    return { total, granted, pwa, fcmReady };
  }, [devices]);

  const toggleSelect = (uid) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const selectAllVisible = () => {
    const visibleIds = filteredItems.map((i) => i.uid);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  // Compute live preview payload
  const previewPayload = useMemo(() => {
    const first = selectedItems[0];
    const multiCount = selectedItems.length;
    const defaultTitle =
      multiCount === 1
        ? first.title
        : multiCount > 1
        ? `SNI: ${multiCount} New Updates`
        : 'SNI Notification';
    const defaultBody =
      multiCount === 1
        ? first.body
        : multiCount > 1
        ? selectedItems.map((i) => i.title).slice(0, 3).join(' • ') +
          (multiCount > 3 ? ` +${multiCount - 3} more` : '')
        : 'Select items on the left or write a custom message to send to all phones & devices.';
    return {
      title: customTitle.trim() || defaultTitle,
      body: customBody.trim() || defaultBody,
      image: first?.image || '',
      url: customUrl.trim() || first?.url || '/',
    };
  }, [selectedItems, customTitle, customBody, customUrl]);

  const handleSaveDispatchUrl = async () => {
    const cleanUrl = dispatchUrl.trim();
    const cleanVapid = vapidKey.trim();
    try {
      localStorage.setItem('sni_push_dispatch_url', cleanUrl);
    } catch { /* ignore */ }
    try {
      await setDoc(
        doc(db, 'app_config', 'push'),
        {
          vapidKey: cleanVapid,
          dispatchUrl: cleanUrl,
          updatedAt: serverTimestamp(),
          updatedBy: currentUser?.email || 'admin',
        },
        { merge: true }
      );
      setShowSettings(false);
      setSendFeedback({
        type: 'success',
        text: 'Push Settings saved! All phones will now use your free FCM Web Push config.',
      });
    } catch (err) {
      setSendFeedback({
        type: 'error',
        text: `Failed to save Push Settings: ${err?.message || 'Unknown error'}`,
      });
    }
  };

  const handleEnableOnThisDevice = async () => {
    setEnablingSelf(true);
    try {
      const res = await requestDeviceNotificationPermission({ user: currentUser });
      if (res.ok) {
        setSendFeedback({
          type: 'success',
          text: 'Notifications enabled on this device! You will receive live test alerts.',
        });
      } else {
        setSendFeedback({
          type: 'error',
          text:
            res.permission === 'denied'
              ? 'Notifications are blocked in your browser settings. Please allow them for sni.org.in.'
              : res.reason || 'Could not enable notifications on this device.',
        });
      }
    } finally {
      setEnablingSelf(false);
    }
  };

  const handleSendPush = async () => {
    if (selectedItems.length === 0 && !customTitle.trim() && !customBody.trim()) {
      setSendFeedback({
        type: 'error',
        text: 'Select at least one website item or enter a custom title/message.',
      });
      return;
    }

    setSending(true);
    setSendFeedback(null);

    try {
      const sentAtMs = Date.now();
      const payload = {
        title: previewPayload.title,
        body: previewPayload.body,
        image: previewPayload.image || null,
        url: previewPayload.url || '/',
        selectedItems: selectedItems.map((i) => ({
          uid: i.uid,
          type: i.type,
          title: i.title,
          url: i.url,
        })),
        itemCount: selectedItems.length,
        sentBy: currentUser?.email || 'admin',
        targetDevicesCount: deviceStats.total,
        sentAtMs,
        sentAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, 'push_notifications'), payload);

      // Immediately show on this admin device too if permitted
      displayLocalOsNotification({
        id: docRef.id,
        title: payload.title,
        body: payload.body,
        image: payload.image || undefined,
        url: payload.url,
      });

      // If a background Web Push / FCM dispatch endpoint is configured, invoke it to wake closed phones
      const activeDispatchUrl =
        dispatchUrl.trim() ||
        import.meta.env.VITE_PUSH_DISPATCH_URL ||
        'https://sni-push-dispatcher.admin11008.workers.dev';
      if (activeDispatchUrl) {
        const fcmTokens = devices.map((d) => d.fcmToken).filter(Boolean);
        const idToken =
          currentUser && typeof currentUser.getIdToken === 'function'
            ? await currentUser.getIdToken().catch(() => '')
            : '';
        fetch(activeDispatchUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({
            notificationId: docRef.id,
            title: payload.title,
            body: payload.body,
            image: payload.image,
            url: payload.url,
            tokens: fcmTokens,
          }),
        }).catch((err) => {
          console.warn('External push dispatch call failed:', err?.message || err);
        });
      }

      setSendFeedback({
        type: 'success',
        text: `Push notification sent to ${deviceStats.total} registered device${
          deviceStats.total === 1 ? '' : 's'
        }${deviceStats.fcmReady > 0 ? ` (${deviceStats.fcmReady} FCM push-ready)` : ''}!`,
      });
      setSelectedIds([]);
      setCustomTitle('');
      setCustomBody('');
      setCustomUrl('');
    } catch (err) {
      setSendFeedback({
        type: 'error',
        text: `Failed to send notification: ${err?.message || 'Unknown error'}`,
      });
    } finally {
      setSending(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    try {
      await deleteDoc(doc(db, 'push_notifications', id));
    } catch { /* ignore */ }
  };

  const selfPerm =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  return (
    <div className="space-y-6">
      {/* Header & Device Stats */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[#9A6B16] text-xs font-bold uppercase tracking-widest">
              <Bell className="w-4 h-4" />
              <span>Admin Notification Centre</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#0F294A] font-serif">
              Push Notifications to All Phones & Devices
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
              Existing & newly added website items appear live below. Select one or more items and click{' '}
              <strong className="text-[#0F294A]">Send Push Notification</strong> to alert subscribed devices.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {isPushSupported() && selfPerm !== 'granted' ? (
              <button
                type="button"
                onClick={handleEnableOnThisDevice}
                disabled={enablingSelf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#92400E] border border-amber-200 text-xs font-bold cursor-pointer transition disabled:opacity-60"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{enablingSelf ? 'Enabling...' : 'Enable on This Device'}</span>
              </button>
            ) : isPushSupported() && selfPerm === 'granted' ? (
              <button
                type="button"
                onClick={async () => {
                  const ok = await displayLocalOsNotification({
                    id: `test-${Date.now()}`,
                    title: 'SNI Test Notification',
                    body: 'Phone notifications are working on this device!',
                    url: '/',
                  });
                  setSendFeedback({
                    type: ok ? 'success' : 'error',
                    text: ok
                      ? 'Test notification sent to this device!'
                      : 'Browser blocked the OS notification. Check site notification settings.',
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer transition"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Test on This Device</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer transition"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Push Settings</span>
            </button>
          </div>
        </div>

        {/* Connected Device Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <Smartphone className="w-3.5 h-3.5 text-[#0F294A]" />
              <span>Total Devices</span>
            </div>
            <p className="text-2xl font-black text-[#0F294A] mt-1">{deviceStats.total}</p>
          </div>
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
              <Bell className="w-3.5 h-3.5 text-emerald-600" />
              <span>Alerts Allowed</span>
            </div>
            <p className="text-2xl font-black text-emerald-800 mt-1">{deviceStats.granted}</p>
          </div>
          <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#92400E] uppercase tracking-wider">
              <Smartphone className="w-3.5 h-3.5 text-[#9A6B16]" />
              <span>Installed PWAs</span>
            </div>
            <p className="text-2xl font-black text-[#92400E] mt-1">{deviceStats.pwa}</p>
          </div>
          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 uppercase tracking-wider">
              <Globe className="w-3.5 h-3.5 text-indigo-600" />
              <span>FCM Tokens</span>
            </div>
            <p className="text-2xl font-black text-indigo-800 mt-1">{deviceStats.fcmReady}</p>
          </div>
        </div>

        {/* Optional FCM / Web Push Dispatch Settings */}
        {showSettings && (
          <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0F294A]">
                Free Background Push Settings (Cloudflare Workers Free + Firebase Spark FCM)
              </span>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-500 leading-relaxed">
              100% free plan: Paste your Firebase <strong>Web Push VAPID Key</strong> (public) and deployed <strong>Cloudflare Worker URL</strong> below. Saved globally for every phone &amp; PWA.
            </p>
            <div className="space-y-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Firebase Web Push VAPID Key (Public)
                </label>
                <input
                  type="text"
                  value={vapidKey}
                  onChange={(e) => setVapidKey(e.target.value)}
                  placeholder="BLx..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Cloudflare Worker Dispatch URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={dispatchUrl}
                    onChange={(e) => setDispatchUrl(e.target.value)}
                    placeholder="https://sni-push-dispatcher.your-name.workers.dev"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSaveDispatchUrl}
                    className="px-4 py-2 rounded-xl bg-[#0F294A] text-white font-bold cursor-pointer hover:bg-[#173B6B] shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {sendFeedback && (
          <div
            className={`mt-4 p-3.5 rounded-2xl text-xs font-bold border flex items-center justify-between gap-2 ${
              sendFeedback.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <span>{sendFeedback.text}</span>
            <button
              type="button"
              onClick={() => setSendFeedback(null)}
              className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Main Split: Select Website Items (Left) + Preview & Send (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Live Website Content Picker */}
        <div className="xl:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm sm:text-base font-black text-[#0F294A]">
              Website Content ({filteredItems.length})
            </h3>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectAllVisible}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer transition"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Select All</span>
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer transition"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Clear ({selectedIds.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Search & Category Chips */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search posts, albums, photos, announcements, pages..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
              {Object.entries(CATEGORY_META).map(([key, meta]) => {
                const Icon = meta.icon;
                const active = filterType === key;
                const count =
                  key === 'all'
                    ? allItems.length
                    : allItems.filter((i) => i.type === key).length;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterType(key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                      active
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{meta.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Items List */}
          <div className="max-h-[560px] overflow-y-auto pr-1 space-y-2">
            {filteredItems.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
                No matching website items found.
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.uid);
                return (
                  <button
                    key={item.uid}
                    type="button"
                    onClick={() => toggleSelect(item.uid)}
                    className={`w-full text-left p-3 rounded-2xl border transition flex items-center gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50/70 border-[#C59B27] ring-1 ring-[#C59B27]/30'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                        isSelected
                          ? 'bg-[#0F294A] border-[#0F294A] text-white'
                          : 'bg-white border-slate-300'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>

                    {item.image ? (
                      <img
                        src={item.image}
                        alt=""
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#0F294A] flex items-center justify-center shrink-0 border border-slate-200">
                        {item.type === 'album' ? (
                          <ImageIcon className="w-5 h-5 text-[#9A6B16]" />
                        ) : item.type === 'announcement' ? (
                          <Megaphone className="w-5 h-5 text-[#9A6B16]" />
                        ) : item.type === 'page' ? (
                          <Layout className="w-5 h-5 text-[#0F294A]" />
                        ) : (
                          <FileText className="w-5 h-5 text-[#0F294A]" />
                        )}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {item.badge}
                        </span>
                        {item.timeMs > 0 && (
                          <span className="text-[10px] text-slate-400 font-medium">
                            {formatTimeAgo(item.timeMs)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#0F294A] truncate mt-0.5">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{item.body}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Live Phone Preview, Composer & Send Button */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="text-sm sm:text-base font-black text-[#0F294A] flex items-center justify-between">
              <span>Phone Notification Preview</span>
              {selectedItems.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-[#92400E] text-[11px] font-bold">
                  {selectedItems.length} Selected
                </span>
              )}
            </h3>

            {/* Realistic Phone Banner Preview */}
            <div className="rounded-2xl bg-gradient-to-br from-[#071B3B] to-[#12315b] p-4 shadow-inner">
              <div className="bg-white/96 backdrop-blur-md rounded-2xl p-3.5 shadow-xl flex items-start gap-3">
                <img
                  src="/Images/pwa-icon-192.png"
                  alt="SNI"
                  className="w-10 h-10 rounded-xl border border-slate-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A6B16]">
                      SNI • now
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-[#0F294A] leading-snug line-clamp-1">
                    {previewPayload.title}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">
                    {previewPayload.body}
                  </p>
                  {previewPayload.image && (
                    <img
                      src={previewPayload.image}
                      alt=""
                      className="mt-2.5 w-full h-28 rounded-xl object-cover border border-slate-200"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Optional Custom Title / Message Override */}
            <div className="space-y-3 text-xs pt-1">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Custom Title (optional)
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Auto-filled from selected item(s)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Custom Message (optional)
                </label>
                <textarea
                  rows={2}
                  value={customBody}
                  onChange={(e) => setCustomBody(e.target.value)}
                  placeholder="Auto-filled from selected item(s)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Open Link (optional)
                </label>
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder={selectedItems[0]?.url || '/'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSendPush}
              disabled={sending}
              className="w-full py-3.5 rounded-2xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {sending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending to All Devices...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-[#F4B942]" />
                  <span>Send Push Notification</span>
                </>
              )}
            </button>
          </div>

          {/* Sent Notification History */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-black text-[#0F294A] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#9A6B16]" />
              <span>Recent Sent Notifications ({history.length})</span>
            </h3>

            {history.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No push notifications sent yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F294A] truncate">
                        {h.title}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {h.body}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400 font-semibold">
                        <span>{formatTimeAgo(h.sentAtMs)}</span>
                        <span>•</span>
                        <span>{h.targetDevicesCount || 0} devices</span>
                        {h.url && (
                          <>
                            <span>•</span>
                            <a
                              href={h.url}
                              className="inline-flex items-center gap-0.5 text-[#9A6B16] hover:underline"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistory(h.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                      title="Delete from history"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
