import { resolveEcosystemRoute } from '../config/ecosystemApps';

/**
 * Preserves unified SSO state across SNI web applications
 * (Diary, Evaluation, Word Search, Videos, and exam.sni.org.in)
 */
export const syncSSOSession = (currentUser, userProfile) => {
  if (!currentUser) return;

  const displayName = userProfile?.displayName || currentUser.email?.split('@')[0] || 'User';
  const sessionData = {
    userId: currentUser.uid,
    uid: currentUser.uid,
    identifier: currentUser.uid,
    email: currentUser.email || '',
    name: displayName,
    fullName: displayName,
    role: userProfile?.role || 'member',
    syncedAt: new Date().toISOString(),
  };

  try {
    const serialized = JSON.stringify(sessionData);
    localStorage.setItem('sni_user_session', serialized);
    localStorage.setItem('sni_current_user', serialized);
    localStorage.setItem('sni_unified_session', serialized);
    localStorage.setItem('live_counter_current_user', serialized);
    localStorage.setItem('word_search_current_user', serialized);

    if (userProfile?.role === 'admin') {
      sessionStorage.removeItem('word_search_admin_suppressed');
      localStorage.setItem('sni_admin_active', 'true');
      sessionStorage.setItem('sni_admin_active', 'true');
      localStorage.setItem('word_search_admin_auth', 'true');
    }

    // Keep cross-subdomain SSO cookie synced across *.sni.org.in (e.g. game.sni.org.in, count.sni.org.in)
    const cookiePayload = encodeURIComponent(serialized);
    const maxAge = 365 * 24 * 60 * 60;
    const isSniHost = typeof window !== 'undefined' && window.location.hostname.endsWith('sni.org.in');
    if (isSniHost) {
      document.cookie = `sni_unified_user=${cookiePayload}; Domain=.sni.org.in; Path=/; Max-Age=${maxAge}; SameSite=Lax; Secure`;
      document.cookie = `sni_session_active=true; Domain=.sni.org.in; Path=/; Max-Age=${maxAge}; SameSite=Lax; Secure`;
    } else {
      document.cookie = `sni_unified_user=${cookiePayload}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
      document.cookie = `sni_session_active=true; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
    }
  } catch (err) {
    console.warn('Unable to write SSO local storage keys:', err);
  }
};

export const launchEcosystemApp = (url, currentUser, userProfile, navigateFn = null) => {
  syncSSOSession(currentUser, userProfile);

  const internalRoute = resolveEcosystemRoute(url);
  if (internalRoute) {
    if (typeof navigateFn === 'function') {
      navigateFn(internalRoute);
    } else {
      window.location.assign(internalRoute);
    }
    return;
  }

  if (url.startsWith('http')) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    window.location.assign(url);
  }
};
