import { useEffect } from 'react';
import { useAuth, isAdminAccount } from '../context/AuthContext';

/**
 * Synchronizes React AuthContext admin role & user identity with the global
 * synchronous anti-screenshot / anti-recording / anti-copy + watermark engine (`public/sni-protection.js`).
 */
export default function ContentProtectionGuard() {
  const { currentUser, userProfile } = useAuth();
  const isAdmin = isAdminAccount(currentUser, userProfile);
  const email = currentUser?.email || userProfile?.email || '';
  const displayName =
    userProfile?.displayName ||
    userProfile?.fullName ||
    currentUser?.displayName ||
    (email ? email.split('@')[0] : '');
  const uid = currentUser?.uid || userProfile?.uid || '';

  useEffect(() => {
    if (typeof window !== 'undefined' && window.__SNI_PROTECTION__) {
      if (typeof window.__SNI_PROTECTION__.setUser === 'function') {
        window.__SNI_PROTECTION__.setUser({
          isAdmin,
          email,
          displayName,
          uid,
        });
      } else {
        window.__SNI_PROTECTION__.setAdmin(isAdmin);
      }
    }
  }, [isAdmin, email, displayName, uid]);

  return null;
}
