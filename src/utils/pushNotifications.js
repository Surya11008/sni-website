import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';

const DEVICE_ID_KEY = 'sni_push_device_id';
const LAST_SEEN_NOTIF_KEY = 'sni_last_seen_notif_id';

export function getOrCreateDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return `dev_temp_${Date.now().toString(36)}`;
  }
}

export function isPushSupported() {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
}

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

export function detectDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Unknown Device';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'Android Phone';
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/macintosh|mac os x/i.test(ua)) return 'Mac';
  if (/windows/i.test(ua)) return 'Windows PC';
  if (/linux/i.test(ua)) return 'Linux';
  return 'Web Device';
}

export function getLastSeenNotificationId() {
  try {
    return localStorage.getItem(LAST_SEEN_NOTIF_KEY) || '';
  } catch {
    return '';
  }
}

export function setLastSeenNotificationId(id) {
  if (!id) return;
  try {
    localStorage.setItem(LAST_SEEN_NOTIF_KEY, String(id));
  } catch {
    // ignore
  }
}

export async function ensureServiceWorkerReady() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!existing) {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    } else if (existing.update) {
      existing.update().catch(() => {});
    }
    return await navigator.serviceWorker.ready;
  } catch {
    try {
      return await navigator.serviceWorker.ready;
    } catch {
      return null;
    }
  }
}

export async function registerDeviceInFirestore({ user = null, fcmToken = null } = {}) {
  try {
    const deviceId = getOrCreateDeviceId();
    const permission =
      typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    const payload = {
      deviceId,
      deviceLabel: detectDeviceLabel(),
      isPwa: isStandalonePwa(),
      permission,
      userId: user?.uid || null,
      email: user?.email || null,
      userAgent: typeof navigator !== 'undefined' ? (navigator.userAgent || '').slice(0, 180) : '',
      updatedAt: serverTimestamp(),
      lastSeenAt: Date.now(),
    };
    if (fcmToken) payload.fcmToken = fcmToken;
    await setDoc(doc(db, 'notification_devices', deviceId), payload, { merge: true });
    return { ok: true, deviceId, permission };
  } catch (err) {
    console.warn('Could not register notification device:', err);
    return { ok: false, error: err?.message || 'Failed' };
  }
}

const DEFAULT_PUBLIC_VAPID_KEY =
  'BDH3Di8ueT0nNppVnScoIBK6fmAPxgiNYePke-vDThSOFDIxAKL8ozF77_vDMG8tIccgMsVTvb3FFUpPYF6bUWE';

export async function getPublicVapidKey(overrideKey = '') {
  if (overrideKey && String(overrideKey).trim()) return String(overrideKey).trim();
  if (import.meta.env.VITE_FIREBASE_VAPID_KEY) return String(import.meta.env.VITE_FIREBASE_VAPID_KEY).trim();
  try {
    const snap = await getDoc(doc(db, 'app_config', 'push'));
    if (snap.exists()) {
      const val = snap.data()?.vapidKey;
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
  } catch {
    // ignore
  }
  return DEFAULT_PUBLIC_VAPID_KEY;
}

export async function requestDeviceNotificationPermission({ user = null, vapidKey = '' } = {}) {
  if (!isPushSupported()) {
    return { ok: false, permission: 'unsupported', reason: 'Notifications are not supported on this browser.' };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  let fcmToken = null;
  const resolvedVapid = await getPublicVapidKey(vapidKey);
  if (permission === 'granted' && resolvedVapid) {
    try {
      const [{ getMessaging, getToken }, { app }] = await Promise.all([
        import('firebase/messaging'),
        import('../firebase/config'),
      ]);
      const swReg = await ensureServiceWorkerReady();
      if (swReg) {
        const messaging = getMessaging(app);
        fcmToken = await getToken(messaging, {
          vapidKey: resolvedVapid,
          serviceWorkerRegistration: swReg,
        });
      }
    } catch (err) {
      console.warn('FCM token fetch skipped:', err?.message || err);
    }
  }

  await registerDeviceInFirestore({ user, fcmToken });
  return { ok: permission === 'granted', permission, fcmToken };
}

export async function displayLocalOsNotification(payload = {}) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  try {
    const swReg = await ensureServiceWorkerReady();
    if (swReg && typeof swReg.showNotification === 'function') {
      await swReg.showNotification(payload.title || 'SNI Update', {
        body: payload.body || 'New update available on SNI.',
        icon: payload.icon || '/Images/pwa-icon-192.png',
        badge: '/Images/favicon-64.png',
        image: payload.image || undefined,
        tag: payload.id || `sni-${Date.now()}`,
        renotify: true,
        requireInteraction: false,
        vibrate: [200, 100, 200],
        data: {
          url: payload.url || '/',
          id: payload.id || '',
        },
      });
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const notif = new Notification(payload.title || 'SNI Update', {
      body: payload.body || 'New update available on SNI.',
      icon: payload.icon || '/Images/pwa-icon-192.png',
      tag: payload.id || `sni-${Date.now()}`,
    });
    notif.onclick = () => {
      try {
        window.focus();
        if (payload.url) window.location.href = payload.url;
      } catch {
        // ignore
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}
