import { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  updatePassword,
} from 'firebase/auth';
import { doc, setDoc, updateDoc, onSnapshot, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { syncSSOSession } from '../utils/sso';
import { createRateLimiter } from '../utils/security';

const authActionLimiter = createRateLimiter({
  key: 'sni_auth_rl',
  maxAttempts: 8,
  windowMs: 60_000,
});

export const ADMIN_EMAILS = ['admin11008@gmail.com'];
export const ADMIN_UIDS = ['2hJsRQTi2CRcUF9krYGj4dcWocs1'];

export function isAdminAccount(currentUser, userProfile) {
  const email = String(currentUser?.email || userProfile?.email || '').trim().toLowerCase();
  const uid = String(currentUser?.uid || userProfile?.uid || userProfile?.id || '').trim();
  const role = String(userProfile?.role || currentUser?.role || '').trim().toLowerCase();
  if (role === 'admin') return true;
  if (ADMIN_EMAILS.includes(email)) return true;
  if (ADMIN_UIDS.includes(uid)) return true;
  return false;
}

const AuthContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

function readUnifiedSessionFromStorageOrCookie() {
  if (typeof window === 'undefined') return null;
  try {
    const rawStorage =
      localStorage.getItem('sni_user_session') ||
      localStorage.getItem('sni_current_user') ||
      localStorage.getItem('sni_unified_session');
    if (rawStorage) {
      const parsed = JSON.parse(rawStorage);
      const lowId = String(parsed?.userId || parsed?.uid || '').trim().toLowerCase();
      if (parsed && parsed.email && lowId && lowId !== 'surya11008') return parsed;
    }
    const cookieMatch = document.cookie
      .split('; ')
      .find((row) => row.startsWith('sni_unified_user='));
    if (cookieMatch) {
      const val = decodeURIComponent(cookieMatch.split('=').slice(1).join('='));
      const parsed = JSON.parse(val);
      const lowId = String(parsed?.userId || parsed?.uid || '').trim().toLowerCase();
      if (parsed && parsed.email && lowId && lowId !== 'surya11008') {
        const serialized = JSON.stringify(parsed);
        localStorage.setItem('sni_user_session', serialized);
        localStorage.setItem('sni_current_user', serialized);
        localStorage.setItem('sni_unified_session', serialized);
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

function getInitialSession() {
  if (typeof window === 'undefined') return { user: null, profile: null };
  try {
    const u = readUnifiedSessionFromStorageOrCookie();
    if (u && (u.userId || u.uid) && u.email) {
      const id = u.userId || u.uid;
      const email = u.email;
      const isAdmin = isAdminAccount({ uid: id, email }, u);
      const rawRole = u.role || 'MEM';
      const role = isAdmin ? 'admin' : (rawRole.toLowerCase() === 'member' ? 'MEM' : rawRole);
      return {
        user: {
          uid: id,
          email: email,
          displayName: u.fullName || u.displayName || email.split('@')[0],
          photoURL: u.photoURL || '',
        },
        profile: {
          uid: id,
          email: email,
          displayName: u.fullName || u.displayName || email.split('@')[0],
          photoURL: u.photoURL || '',
          role: role,
          status: isAdmin ? 'approved' : (u.status || 'pending'),
        },
      };
    }
  } catch (e) {}
  return { user: null, profile: null };
}

export const AuthProvider = ({ children }) => {
  const initial = getInitialSession();
  const [currentUser, setCurrentUser] = useState(initial.user);
  const [userProfile, setUserProfile] = useState(initial.profile);
  const [loading, setLoading] = useState(!initial.user);

  // Auto-expire timer for 3-hour temporary password sessions & Firebase Auth listener
  useEffect(() => {
    let logoutTimer = null;

    // 1. Check if there is an active temporary password session in storage
    const storedTempSession = localStorage.getItem('sni_temp_session');
    if (storedTempSession) {
      try {
        const session = JSON.parse(storedTempSession);
        const expiresAt = new Date(session.expiresAt).getTime();
        const remainingMs = expiresAt - Date.now();

        if (remainingMs > 0) {
          const tempUser = {
            uid: session.uid,
            email: session.email,
            displayName: session.displayName || session.email?.split('@')[0],
            isTempSession: true,
            expiresAt: session.expiresAt,
          };
          setCurrentUser((prev) => prev || tempUser);

          const userDocRef = doc(db, 'users', session.uid);
          const unsubProfile = onSnapshot(userDocRef, (snap) => {
            if (snap.exists()) {
              setUserProfile({ uid: snap.id, ...snap.data() });
            }
          });

          logoutTimer = setTimeout(() => {
            alert('Your 3-hour temporary password session has expired. Please sign in again.');
            logout();
          }, remainingMs);

          setLoading(false);
          return () => {
            if (logoutTimer) clearTimeout(logoutTimer);
            unsubProfile();
          };
        } else {
          localStorage.removeItem('sni_temp_session');
        }
      } catch (err) {
        console.warn('Failed to parse temporary session:', err);
        localStorage.removeItem('sni_temp_session');
      }
    }

    let unsubscribeFirestore = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        try {
          const userDocRef = doc(db, 'users', user.uid);

          unsubscribeFirestore = onSnapshot(
            userDocRef,
            async (snapshot) => {
              if (snapshot.exists()) {
                const data = snapshot.data();
                const isAdmin = isAdminAccount(user, data);
                const rawRole = data.role || 'MEM';
                const userRole = isAdmin
                  ? 'admin'
                  : (rawRole.toLowerCase() === 'member' ? 'MEM' : rawRole);
                const userStatus = isAdmin ? 'approved' : (data.status || 'pending');

                const mergedProfile = {
                  ...data,
                  uid: user.uid,
                  email: user.email || data.email || '',
                  displayName: data.displayName || data.fullName || user.displayName || user.email?.split('@')[0] || 'User',
                  photoURL: user.photoURL || data.photoURL || '',
                  role: userRole,
                  status: userStatus,
                };
                setUserProfile(mergedProfile);
                if (isAdmin || userStatus === 'approved') {
                  syncSSOSession(user, mergedProfile);
                }
              } else {
                const isAdmin = isAdminAccount(user, null);
                const defaultProfile = {
                  uid: user.uid,
                  id: user.uid,
                  userId: user.uid,
                  email: user.email || '',
                  displayName: user.displayName || user.email?.split('@')[0] || 'User',
                  fullName: user.displayName || user.email?.split('@')[0] || 'User',
                  photoURL: user.photoURL || '',
                  provider: user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'password',
                  role: isAdmin ? 'admin' : 'MEM',
                  status: isAdmin ? 'approved' : 'pending',
                  isVerified: true,
                  emailVerified: true,
                  createdAt: new Date().toISOString(),
                };
                await setDoc(userDocRef, defaultProfile, { merge: true });
                setUserProfile(defaultProfile);
                if (isAdmin) {
                  syncSSOSession(user, defaultProfile);
                }
              }
              setLoading(false);
            },
            (error) => {
              console.error('Firestore user profile snapshot error:', error);
              const isAdmin = isAdminAccount(user, null);
              setUserProfile({
                uid: user.uid,
                email: user.email || '',
                displayName: user.displayName || user.email?.split('@')[0] || 'User',
                photoURL: user.photoURL || '',
                role: isAdmin ? 'admin' : 'MEM',
                status: isAdmin ? 'approved' : 'pending',
              });
              setLoading(false);
            }
          );
        } catch (error) {
          console.error('Error fetching user profile:', error);
          const isAdmin = isAdminAccount(user, null);
          setUserProfile({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'User',
            role: isAdmin ? 'admin' : 'MEM',
            status: isAdmin ? 'approved' : 'pending',
          });
          setLoading(false);
        }
      } else {
        if (typeof auth.authStateReady === 'function') {
          try {
            await auth.authStateReady();
          } catch {
            // ignore
          }
          // If Firebase restored the user while awaiting readiness, do NOT clear session
          if (auth.currentUser) {
            setCurrentUser(auth.currentUser);
            return;
          }
        }
        if (unsubscribeFirestore) {
          unsubscribeFirestore();
          unsubscribeFirestore = null;
        }
        // Clear any legacy non-Firebase sessions so users sign in via Firebase Google/Gmail Auth
        if (!localStorage.getItem('sni_temp_session')) {
          [
            'sni_user_session',
            'sni_current_user',
            'sni_unified_session',
            'sni_admin_active',
            'word_search_admin_auth',
          ].forEach((k) => localStorage.removeItem(k));
          sessionStorage.removeItem('sni_admin_active');
          setCurrentUser(null);
          setUserProfile(null);
        }
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
      }
      if (logoutTimer) {
        clearTimeout(logoutTimer);
      }
    };
  }, []);

  // Login with Email & Password (with rate limiting)
  const login = async (email, password) => {
    const rate = authActionLimiter.check(`login:${String(email || '').toLowerCase()}`);
    if (!rate.allowed) {
      throw new Error(`Too many sign-in attempts. Please wait ${rate.retryAfterSec}s.`);
    }
    return signInWithEmailAndPassword(auth, email, password);
  };

  // Login with Google Popup
  const loginWithGoogle = async () => {
    const rate = authActionLimiter.check('google');
    if (!rate.allowed) {
      throw new Error(`Too many sign-in attempts. Please wait ${rate.retryAfterSec}s.`);
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return signInWithPopup(auth, provider);
  };

  // Password Reset Email (rate limited)
  const resetPassword = async (email) => {
    const rate = authActionLimiter.check(`reset:${String(email || '').toLowerCase()}`);
    if (!rate.allowed) {
      throw new Error(`Please wait ${rate.retryAfterSec}s before requesting another reset email.`);
    }
    return sendPasswordResetEmail(auth, email);
  };

  // Login with Temporary 3-Hour Password
  const loginWithTempPassword = async (userDoc) => {
    const session = {
      uid: userDoc.uid || userDoc.id,
      email: userDoc.email,
      displayName: userDoc.displayName || userDoc.fullName || userDoc.email?.split('@')[0],
      role: userDoc.role || 'member',
      expiresAt: userDoc.tempPasswordExpiresAt,
    };
    localStorage.setItem('sni_temp_session', JSON.stringify(session));

    const tempUser = {
      uid: session.uid,
      email: session.email,
      displayName: session.displayName,
      isTempSession: true,
      expiresAt: session.expiresAt,
    };
    setCurrentUser(tempUser);
    setUserProfile({ ...userDoc, uid: session.uid });
    return { user: tempUser };
  };

  // Register new account with optional role and initial profile (rate limited & least privilege)
  const signup = async (email, password, displayName, role = 'MEM', phone = '') => {
    const rate = authActionLimiter.check('signup');
    if (!rate.allowed) {
      throw new Error(`Too many signup attempts. Please wait ${rate.retryAfterSec}s.`);
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const user = cred.user;

    if (displayName) {
      await updateProfile(user, { displayName });
    }

    const isAdmin = isAdminAccount({ uid: user.uid, email: user.email }, null);

    const newProfile = {
      uid: user.uid,
      id: user.uid,
      email: user.email || email,
      displayName: displayName || email.split('@')[0],
      phone: phone || '',
      role: isAdmin ? 'admin' : 'MEM',
      status: isAdmin ? 'approved' : 'pending',
      isVerified: false,
      contactVerified: false,
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'users', user.uid), newProfile);
    } catch (err) {
      console.warn('Could not write initial Firestore user doc:', err);
    }

    // Also sync to unified Realtime Database so both systems see the new pending registration
    try {
      const cleanUid = String(user.uid).trim().replace(/[.#$[\]/]/g, '');
      if (cleanUid) {
        await fetch(`https://sni-org-in-default-rtdb.firebaseio.com/users/${encodeURIComponent(cleanUid)}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newProfile),
        });
      }
    } catch (e) {}

    setUserProfile(newProfile);
    return cred;
  };

  // Update Password
  const updateUserPassword = async (newPassword) => {
    if (auth.currentUser) {
      await updatePassword(auth.currentUser, newPassword);
    }
    // Also clear temporary password in Firestore if it existed
    if (currentUser?.uid) {
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          tempPassword: null,
          tempPasswordExpiresAt: null,
          updatedAt: new Date().toISOString(),
        });
      } catch (e) {
        console.warn('Could not clear temp password on password update:', e);
      }
    }
    // If it was a temp session, remove temp session flag
    if (localStorage.getItem('sni_temp_session')) {
      localStorage.removeItem('sni_temp_session');
    }
  };

  // Sign out
  const logout = async () => {
    localStorage.removeItem('sni_temp_session');
    localStorage.removeItem('sni_user_session');
    localStorage.removeItem('sni_current_user');
    localStorage.removeItem('sni_unified_session');
    localStorage.removeItem('sni_admin_active');
    sessionStorage.removeItem('sni_admin_active');
    localStorage.removeItem('star_galaxy_active_user_id');
    localStorage.removeItem('star_galaxy_current_member_id');
    localStorage.removeItem('star_galaxy_pin_unlocked');
    sessionStorage.removeItem('star_galaxy_pin_unlocked');
    localStorage.removeItem('live_counter_current_user');
    localStorage.removeItem('wlh_current_user');
    localStorage.removeItem('word_search_current_user');
    localStorage.removeItem('word_search_admin_auth');
    sessionStorage.removeItem('word_search_admin_auth');
    try {
      document.cookie = 'sni_unified_user=; Path=/; Max-Age=0';
      document.cookie = 'sni_session_active=; Path=/; Max-Age=0';
      document.cookie = 'sni_unified_user=; Domain=.sni.org.in; Path=/; Max-Age=0; SameSite=Lax; Secure';
      document.cookie = 'sni_session_active=; Domain=.sni.org.in; Path=/; Max-Age=0; SameSite=Lax; Secure';
    } catch (e) {}
    setCurrentUser(null);
    setUserProfile(null);
    try {
      await signOut(auth);
    } catch (e) {
      console.warn('SignOut error:', e);
    }
  };

  // ----------------------------------------------------
  // Real-Time Ministerial Role Permissions Engine
  // ----------------------------------------------------
  const [rolePermissions, setRolePermissions] = useState(['*']);

  useEffect(() => {
    const isAdmin = isAdminAccount(currentUser, userProfile);

    if (isAdmin) {
      setRolePermissions(['*']);
      return;
    }

    let roleKey = userProfile?.role || 'MEM';
    if (roleKey.toLowerCase() === 'member') roleKey = 'MEM';

    // Set up real-time listener on the role doc in Firestore
    const unsubRole = onSnapshot(
      doc(db, 'roles', roleKey),
      async (snap) => {
        if (snap.exists() && Array.isArray(snap.data().allowedCategories)) {
          setRolePermissions(snap.data().allowedCategories);
        } else {
          // Fallback to lowercase/uppercase/MEM
          try {
            const lowerSnap = await getDoc(doc(db, 'roles', roleKey.toLowerCase()));
            if (lowerSnap.exists() && Array.isArray(lowerSnap.data().allowedCategories)) {
              setRolePermissions(lowerSnap.data().allowedCategories);
            } else {
              const upperSnap = await getDoc(doc(db, 'roles', roleKey.toUpperCase()));
              if (upperSnap.exists() && Array.isArray(upperSnap.data().allowedCategories)) {
                setRolePermissions(upperSnap.data().allowedCategories);
              } else {
                setRolePermissions(['*']);
              }
            }
          } catch {
            setRolePermissions(['*']);
          }
        }
      },
      () => {
        setRolePermissions(['*']);
      }
    );

    return () => unsubRole();
  }, [userProfile?.role, currentUser?.email]);

  const userSharedPermissions = Array.isArray(userProfile?.sharedAccess)
    ? userProfile.sharedAccess
    : [];

  const getEffectivePermissions = () => {
    if (!rolePermissions) return userSharedPermissions;
    return Array.from(new Set([...rolePermissions, ...userSharedPermissions]));
  };

  const isCategoryPermitted = (catInput, catPages = []) => {
    const effective = getEffectivePermissions();
    if (!rolePermissions || effective.includes('*')) return true;
    const catSlug = typeof catInput === 'object' ? catInput?.categorySlug : catInput;
    const pages = Array.isArray(catPages) && catPages.length > 0 ? catPages : (typeof catInput === 'object' ? catInput?.pages || [] : []);
    if (effective.includes(catSlug)) return true;
    if (Array.isArray(pages) && pages.length > 0) {
      return pages.some((p) => {
        const pSlug = typeof p === 'object' ? p?.pageSlug : p;
        return (
          effective.includes(pSlug) ||
          effective.includes(`${catSlug}/${pSlug}`)
        );
      });
    }
    return false;
  };

  const isPagePermitted = (catInput, pageInput) => {
    const effective = getEffectivePermissions();
    if (!rolePermissions || effective.includes('*')) return true;
    const catSlug = typeof catInput === 'object' ? catInput?.categorySlug : catInput;
    const pageSlug = typeof pageInput === 'object' ? pageInput?.pageSlug : pageInput;
    if (effective.includes(catSlug)) return true;
    return (
      effective.includes(pageSlug) ||
      effective.includes(`${catSlug}/${pageSlug}`)
    );
  };

  const isServicePermitted = (serviceInput) => {
    const effective = getEffectivePermissions();
    if (!rolePermissions || effective.includes('*')) return true;
    if (effective.includes('service:*')) return true;
    const rawSlug =
      typeof serviceInput === 'object' ? serviceInput?.slug : serviceInput;
    const slug = String(rawSlug || '').toLowerCase().trim();
    if (!slug) return false;
    return effective.includes(`service:${slug}`);
  };

  const isAdmin = isAdminAccount(currentUser, userProfile);

  const value = {
    currentUser,
    userProfile,
    isAdmin,
    loading,
    login,
    loginWithGoogle,
    resetPassword,
    loginWithTempPassword,
    signup,
    updateUserPassword,
    logout,
    rolePermissions,
    userSharedPermissions,
    isCategoryPermitted,
    isPagePermitted,
    isServicePermitted,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
