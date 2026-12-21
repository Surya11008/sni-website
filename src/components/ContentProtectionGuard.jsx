import { useEffect } from 'react';
import { useAuth, isAdminAccount } from '../context/AuthContext';

/**
 * Synchronizes React AuthContext admin role status with the global
 * synchronous anti-screenshot / anti-recording / anti-copy guard (`public/sni-protection.js`).
 */
export default function ContentProtectionGuard() {
  const { currentUser, userProfile } = useAuth();
  const isAdmin = isAdminAccount(currentUser, userProfile);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.__SNI_PROTECTION__) {
      window.__SNI_PROTECTION__.setAdmin(isAdmin);
    }
  }, [isAdmin]);

  return null;
}
