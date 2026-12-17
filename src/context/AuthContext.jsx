import { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  updatePassword,
} from 'firebase/auth';
import { doc, setDoc, updateDoc, onSnapshot, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';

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
      if (parsed && (parsed.userId || parsed.uid)) return parsed;
    }
    const cookieMatch = document.cookie
      .split('; ')
      .find((row) => row.startsWith('sni_unified_user='));
    if (cookieMatch) {
      const val = decodeURIComponent(cookieMatch.split('=').slice(1).join('='));
      const parsed = JSON.parse(val);
      if (parsed && (parsed.userId || parsed.uid)) {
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
    if (u && (u.userId || u.uid)) {
      const id = u.userId || u.uid;
      const email = u.email || `${id}@sni.org.in`;
      const isAdmin = String(id).toLowerCase() === 'surya11008' || u.role === 'admin';
      const rawRole = u.role || 'MEM';
      const role = isAdmin ? 'admin' : (rawRole.toLowerCase() === 'member' ? 'MEM' : rawRole);
      return {
        user: {
          uid: id,
          email: email,
          displayName: u.fullName || u.displayName || id,
        },
        profile: {
          uid: id,
          email: email,
          displayName: u.fullName || u.displayName || id,
          role: role,
          status: u.status || 'approved',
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

  // Auto-expire timer for 3-hour temporary password sessions & unified session sync
  useEffect(() => {
    let logoutTimer = null;

    // 1. Check if there is an active unified session from auth.html (localStorage or cookie)
    const u = readUnifiedSessionFromStorageOrCookie();

    if (u && (u.userId || u.uid)) {
      try {
        const id = u.userId || u.uid;
        const email = u.email || `${id}@sni.org.in`;
        const isAdmin =
          String(id).toLowerCase() === 'surya11008' ||
          email === 'surya11008@sni.org.in' ||
          email === 'admin@sni.org.in';

        // Strictly enforce admin clean-up if not an admin
        if (!isAdmin) {
          localStorage.removeItem('sni_admin_active');
          sessionStorage.removeItem('sni_admin_active');
        }

        const rawRole = u.role || 'MEM';
        const userRole = isAdmin ? 'admin' : (rawRole.toLowerCase() === 'member' ? 'MEM' : rawRole);
        const unifiedUser = {
          uid: id,
          email: email,
          displayName: u.fullName || u.displayName || id,
        };
        setCurrentUser(unifiedUser);
        setUserProfile({
          uid: id,
          email: email,
          displayName: u.fullName || u.displayName || id,
          role: userRole,
          status: u.status || 'approved',
        });
        setLoading(false);

        // Real-time listener on user doc in Firestore to capture live role / status updates
        const unsubUserDoc = onSnapshot(
          doc(db, 'users', id),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              const updatedRawRole = data.role || userRole;
              const updatedRole = isAdmin
                ? 'admin'
                : (updatedRawRole.toLowerCase() === 'member' ? 'MEM' : updatedRawRole);
              setUserProfile((prev) => {
                const updatedStatus = data.status || prev?.status || 'approved';
                try {
                  ['sni_user_session', 'sni_current_user', 'sni_unified_session'].forEach((k) => {
                    const raw = localStorage.getItem(k);
                    if (raw) {
                      const parsed = JSON.parse(raw);
                      parsed.status = updatedStatus;
                      parsed.role = updatedRole;
                      localStorage.setItem(k, JSON.stringify(parsed));
                    }
                  });
                } catch (e) {}
                return {
                  ...prev,
                  ...data,
                  role: updatedRole,
                  status: updatedStatus,
                };
              });
            }
          },
          (err) => console.warn('User doc listener error:', err)
        );

        // Keep word_search_current_user normalized with name & identifier
        try {
          const wsDisplay = u.fullName || u.displayName || id;
          localStorage.setItem('word_search_current_user', JSON.stringify({
            ...u,
            userId: id,
            uid: id,
            identifier: id,
            name: wsDisplay,
            fullName: wsDisplay,
            role: userRole,
          }));
        } catch (e) {}

        // If Firebase Auth currentUser is someone else (e.g. residual admin), sign out Firebase Auth!
        if (auth.currentUser && !auth.currentUser.email?.toLowerCase().startsWith(String(id).toLowerCase())) {
          signOut(auth).catch(() => {});
        }
      } catch (err) {
        console.warn('Failed to parse unified session:', err);
      }
    }

    // 2. Check if there is an active temporary password session in storage
    const storedTempSession = localStorage.getItem('sni_temp_session');
    if (storedTempSession) {
      try {
        const session = JSON.parse(storedTempSession);
        const expiresAt = new Date(session.expiresAt).getTime();
        const remainingMs = expiresAt - Date.now();

        if (remainingMs > 0) {
          // Valid temp session
          const tempUser = {
            uid: session.uid,
            email: session.email,
            displayName: session.displayName || session.email?.split('@')[0],
            isTempSession: true,
            expiresAt: session.expiresAt,
          };
          setCurrentUser((prev) => prev || tempUser);

          // Listen to user profile
          const userDocRef = doc(db, 'users', session.uid);
          const unsubProfile = onSnapshot(userDocRef, (snap) => {
            if (snap.exists()) {
              setUserProfile({ uid: snap.id, ...snap.data() });
            }
          });

          // Set timer to automatically log out when 3 hours elapse
          logoutTimer = setTimeout(() => {
            alert('Your 3-hour temporary password session has expired. Please sign in again or request a new reset from the Administrator.');
            logout();
          }, remainingMs);

          setLoading(false);
          return () => {
            if (logoutTimer) clearTimeout(logoutTimer);
            unsubProfile();
          };
        } else {
          // Expired
          localStorage.removeItem('sni_temp_session');
        }
      } catch (err) {
        console.warn('Failed to parse temporary session:', err);
        localStorage.removeItem('sni_temp_session');
      }
    }

    let unsubscribeFirestore = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      // Check if there is an active non-admin session stored in localStorage
      const activeMemberRaw =
        localStorage.getItem('sni_user_session') ||
        localStorage.getItem('sni_current_user') ||
        localStorage.getItem('sni_unified_session');

      if (activeMemberRaw) {
        try {
          const activeMember = JSON.parse(activeMemberRaw);
          const activeId = String(activeMember?.userId || activeMember?.uid || '').trim().toLowerCase();
          const isMemberAdmin =
            activeId === 'surya11008' ||
            activeMember?.email === 'surya11008@sni.org.in' ||
            activeMember?.email === 'admin@sni.org.in';

          // If the logged-in session is a regular member (NOT admin):
          if (!isMemberAdmin) {
            // Sign out stale Firebase Auth admin session if present so it doesn't linger
            if (user && (user.email === 'surya11008@sni.org.in' || user.email === 'admin@sni.org.in' || user.email?.startsWith('surya'))) {
              signOut(auth).catch(() => {});
            }
            return; // Prevent Firebase Auth from overwriting the regular member session!
          }
        } catch (e) {
          console.warn('Error reading active member session in onAuthStateChanged:', e);
        }
      }

      if (user) {
        setCurrentUser(user);
        try {
          const userDocRef = doc(db, 'users', user.uid);
          
          // Listen to real-time updates for user profile & role
          unsubscribeFirestore = onSnapshot(
            userDocRef,
            async (snapshot) => {
              if (snapshot.exists()) {
                const data = snapshot.data();
                // Ensure only genuine known admins are marked admin
                const isAdmin =
                  user.email === 'surya11008@sni.org.in' ||
                  user.email === 'admin@sni.org.in' ||
                  String(user.uid || '').toLowerCase() === 'surya11008';

                const rawRole = data.role || 'MEM';
                const userRole = isAdmin
                  ? 'admin'
                  : (rawRole.toLowerCase() === 'member' ? 'MEM' : rawRole);

                const userStatus = isAdmin ? 'approved' : (data.status || 'pending');

                setUserProfile({
                  ...data,
                  role: userRole,
                  status: userStatus,
                });

                // Sync to localStorage
                try {
                  ['sni_user_session', 'sni_current_user', 'sni_unified_session'].forEach(k => {
                    const raw = localStorage.getItem(k);
                    if (raw) {
                      const parsed = JSON.parse(raw);
                      parsed.status = userStatus;
                      parsed.role = userRole;
                      localStorage.setItem(k, JSON.stringify(parsed));
                    }
                  });
                } catch (e) {}
              } else {
                // Initialize default profile in Firestore if not yet created
                const isAdmin =
                  user.email === 'surya11008@sni.org.in' ||
                  user.email === 'admin@sni.org.in' ||
                  String(user.uid || '').toLowerCase() === 'surya11008';

                const defaultProfile = {
                  uid: user.uid,
                  email: user.email || '',
                  displayName: user.displayName || user.email?.split('@')[0] || 'User',
                  role: isAdmin ? 'admin' : 'MEM',
                  status: isAdmin ? 'approved' : 'pending',
                  createdAt: new Date().toISOString(),
                };
                await setDoc(userDocRef, defaultProfile, { merge: true });
                setUserProfile(defaultProfile);
              }
              setLoading(false);
            },
            (error) => {
              console.error('Firestore user profile snapshot error:', error);
              setUserProfile({
                uid: user.uid,
                email: user.email || '',
                displayName: user.displayName || user.email?.split('@')[0] || 'User',
                role: 'MEM',
              });
              setLoading(false);
            }
          );
        } catch (error) {
          console.error('Error fetching user profile:', error);
          setUserProfile({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'User',
            role: 'member',
          });
          setLoading(false);
        }
      } else {
        const hasSession =
          localStorage.getItem('sni_temp_session') ||
          readUnifiedSessionFromStorageOrCookie();

        if (!hasSession) {
          if (unsubscribeFirestore) {
            unsubscribeFirestore();
            unsubscribeFirestore = null;
          }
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

  // Login with Email & Password
  const login = async (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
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

  // Register new account with optional role and initial profile
  const signup = async (email, password, displayName, role = 'member', phone = '') => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const user = cred.user;

    if (displayName) {
      await updateProfile(user, { displayName });
    }

    const isAdmin =
      email === 'surya11008@sni.org.in' ||
      email === 'admin@sni.org.in' ||
      email.startsWith('surya') ||
      role === 'admin';

    const newProfile = {
      uid: user.uid,
      id: user.uid,
      email: user.email || email,
      displayName: displayName || email.split('@')[0],
      phone: phone || '',
      role: isAdmin ? 'admin' : role || 'member',
      status: isAdmin ? 'approved' : 'pending',
      isVerified: true,
      contactVerified: true,
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'users', user.uid), newProfile);
    } catch (err) {
      console.warn('Could not write initial Firestore user doc:', err);
    }

    // Also sync to unified Realtime Database so both systems see the new pending registration
    try {
      const cleanUid = String(user.uid).toLowerCase().replace(/[^a-z0-9_-]/g, '');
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
    const isAdmin =
      userProfile?.role === 'admin' ||
      userProfile?.role === 'ADMIN' ||
      currentUser?.email === 'surya11008@sni.org.in' ||
      currentUser?.email === 'admin@sni.org.in' ||
      currentUser?.email?.startsWith('surya');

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

  const isCategoryPermitted = (catInput, catPages = []) => {
    if (!rolePermissions || rolePermissions.includes('*')) return true;
    const catSlug = typeof catInput === 'object' ? catInput?.categorySlug : catInput;
    const pages = Array.isArray(catPages) && catPages.length > 0 ? catPages : (typeof catInput === 'object' ? catInput?.pages || [] : []);
    if (rolePermissions.includes(catSlug)) return true;
    if (Array.isArray(pages) && pages.length > 0) {
      return pages.some((p) => {
        const pSlug = typeof p === 'object' ? p?.pageSlug : p;
        return (
          rolePermissions.includes(pSlug) ||
          rolePermissions.includes(`${catSlug}/${pSlug}`)
        );
      });
    }
    return false;
  };

  const isPagePermitted = (catInput, pageInput) => {
    if (!rolePermissions || rolePermissions.includes('*')) return true;
    const catSlug = typeof catInput === 'object' ? catInput?.categorySlug : catInput;
    const pageSlug = typeof pageInput === 'object' ? pageInput?.pageSlug : pageInput;
    if (rolePermissions.includes(catSlug)) return true;
    return (
      rolePermissions.includes(pageSlug) ||
      rolePermissions.includes(`${catSlug}/${pageSlug}`)
    );
  };

  const isServicePermitted = (serviceInput) => {
    if (!rolePermissions || rolePermissions.includes('*')) return true;
    if (rolePermissions.includes('service:*')) return true;
    const rawSlug =
      typeof serviceInput === 'object' ? serviceInput?.slug : serviceInput;
    const slug = String(rawSlug || '').toLowerCase().trim();
    if (!slug) return false;
    return rolePermissions.includes(`service:${slug}`);
  };

  const value = {
    currentUser,
    userProfile,
    loading,
    login,
    loginWithTempPassword,
    signup,
    updateUserPassword,
    logout,
    rolePermissions,
    isCategoryPermitted,
    isPagePermitted,
    isServicePermitted,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
