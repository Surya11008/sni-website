import { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import PendingApprovalsModal from './PendingApprovalsModal';

const SESSION_SEEN_KEY = 'sni_global_seen_pending_sig';
const RTDB_BASE = 'https://sni-org-in-default-rtdb.firebaseio.com';

const OFFICIAL_ROLES = [
  { id: 'MEM', name: 'Member (MEM) — Default', nameEn: 'Member (MEM)' },
  { id: 'EVA', name: 'Evangelist (EVA)', nameEn: 'Evangelist (EVA)' },
  { id: 'CW', name: 'Co-Worker (CW)', nameEn: 'Co-Worker (CW)' },
  { id: 'UL', name: 'Unit Leader (UL)', nameEn: 'Unit Leader (UL)' },
  { id: 'GL', name: 'Group Leader (GL)', nameEn: 'Group Leader (GL)' },
  { id: 'PTS', name: 'Pre-Theological Student (PTS)', nameEn: 'Pre-Theological Student (PTS)' },
  { id: 'TS', name: 'Theological Student (TS)', nameEn: 'Theological Student (TS)' },
  { id: 'PBCL', name: 'Pre-Branch Church Leader (PBCL)', nameEn: 'Pre-Branch Church Leader (PBCL)' },
  { id: 'DEA', name: 'Deacon / Deaconess (DEA)', nameEn: 'Deacon / Deaconess (DEA)' },
  { id: '(D) OS', name: 'Deputy Overseer ((D) OS)', nameEn: 'Deputy Overseer ((D) OS)' },
  { id: 'OS', name: 'Overseer (OS)', nameEn: 'Overseer (OS)' },
  { id: 'ADMIN', name: 'Administrator (ADMIN)', nameEn: 'Administrator (ADMIN)' },
];

const toRtdbKey = (key) => String(key || '').trim().replace(/[.#$\[\]/]/g, '_');

function isUserApproved(u) {
  if (!u) return false;
  if (isAdminAccount({ id: u.id, email: u.email }, u)) return true;
  if (u.status === 'approved') return true;
  if (u.role === 'ADMIN' || u.role === 'admin' || u.role === 'OS' || u.role === '(D) OS') return true;
  return false;
}

function isUserPending(u) {
  if (!u) return false;
  if (isUserApproved(u)) return false;
  if (u.status === 'revoked' || u.status === 'rejected') return false;
  return true;
}

/**
 * GlobalApprovalPopup
 * Automatically shows the Pending User Approvals popup anywhere on the site
 * whenever an Admin is signed in and new/unseen approval requests exist.
 * (Defers to AdminPanel's own modal when on /admin.)
 */
export default function GlobalApprovalPopup() {
  const { currentUser, userProfile, isAdmin: authIsAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin =
    Boolean(authIsAdmin) ||
    isAdminAccount(currentUser, userProfile);
  const isOnAdminPage = (location.pathname || '').toLowerCase().startsWith('/admin');

  const [pendingUsers, setPendingUsers] = useState([]);
  const [rolesList, setRolesList] = useState(OFFICIAL_ROLES);
  const [open, setOpen] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [busyAll, setBusyAll] = useState(false);

  // Real-time listeners for users, pending_registrations, and roles (Admin only)
  useEffect(() => {
    if (!currentUser || !isAdmin) {
      setPendingUsers([]);
      setOpen(false);
      return undefined;
    }

    let usersMap = new Map();
    let pendingMap = new Map();

    const recompute = () => {
      const merged = new Map(usersMap);
      pendingMap.forEach((p, id) => {
        const ex = merged.get(id) || {};
        merged.set(id, {
          ...ex,
          ...p,
          id,
          status: ex.status === 'approved' ? 'approved' : (p.status || 'pending'),
        });
      });

      const list = [];
      merged.forEach((u, id) => {
        const record = { ...u, id };
        if (isUserPending(record)) list.push(record);
      });
      setPendingUsers(list);
    };

    const u1 = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        usersMap = new Map();
        snap.forEach((d) => usersMap.set(d.id, { id: d.id, ...d.data() }));
        recompute();
      },
      () => {}
    );

    const u2 = onSnapshot(
      collection(db, 'pending_registrations'),
      (snap) => {
        pendingMap = new Map();
        snap.forEach((d) => pendingMap.set(d.id, { id: d.id, ...d.data() }));
        recompute();
      },
      () => {}
    );

    const u3 = onSnapshot(
      collection(db, 'roles'),
      (snap) => {
        const items = OFFICIAL_ROLES.map((r) => ({ ...r }));
        snap.forEach((d) => {
          const docId = d.id;
          const data = d.data() || {};
          const existingIdx = items.findIndex(
            (r) => r.id.toLowerCase() === docId.toLowerCase()
          );
          if (existingIdx >= 0) {
            items[existingIdx] = {
              ...items[existingIdx],
              ...data,
              id: items[existingIdx].id,
            };
          } else {
            items.push({ id: docId, ...data });
          }
        });
        setRolesList(items);
      },
      () => {}
    );

    return () => {
      u1();
      u2();
      u3();
    };
  }, [currentUser, isAdmin]);

  const pendingSig = useMemo(
    () => pendingUsers.map((u) => u.id).sort().join('|'),
    [pendingUsers]
  );

  // Auto-open popup whenever unseen pending approval requests exist (outside /admin)
  useEffect(() => {
    if (!isAdmin || isOnAdminPage) {
      if (isOnAdminPage) setOpen(false);
      return;
    }
    if (!pendingSig) {
      setOpen(false);
      return;
    }
    try {
      const seen = sessionStorage.getItem(SESSION_SEEN_KEY) || '';
      if (seen !== pendingSig) {
        sessionStorage.setItem(SESSION_SEEN_KEY, pendingSig);
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, [isAdmin, isOnAdminPage, pendingSig]);

  // Allow any button (e.g. Navbar badge) to trigger the global popup directly
  useEffect(() => {
    const onOpenEvent = () => {
      if (isAdmin && !isOnAdminPage) setOpen(true);
    };
    window.addEventListener('sni-open-approval-popup', onOpenEvent);
    return () => window.removeEventListener('sni-open-approval-popup', onOpenEvent);
  }, [isAdmin, isOnAdminPage]);

  if (!isAdmin || isOnAdminPage) return null;

  const resolveUserTarget = (userOrId) => {
    if (!userOrId) return null;
    if (typeof userOrId === 'string') {
      const found = pendingUsers.find(
        (u) => u.id === userOrId || u.userId === userOrId || u.username === userOrId
      );
      return found || { id: userOrId };
    }
    return userOrId?.id ? userOrId : null;
  };

  const getCleanIds = (userObj) =>
    Array.from(new Set([userObj?.id, userObj?.userId, userObj?.username].filter(Boolean)));

  const handleApprove = async (userOrId, chosenRole = 'MEM') => {
    const userObj = resolveUserTarget(userOrId);
    if (!userObj?.id) return;
    setUpdatingUserId(userObj.id);
    try {
      const finalRole = chosenRole || userObj.role || 'MEM';
      const cleanIds = getCleanIds(userObj);

      for (const id of cleanIds) {
        await setDoc(
          doc(db, 'users', id),
          {
            ...(userObj.email ? { email: userObj.email } : {}),
            ...(userObj.displayName || userObj.fullName
              ? {
                  displayName: userObj.displayName || userObj.fullName,
                  fullName: userObj.fullName || userObj.displayName,
                }
              : {}),
            role: finalRole,
            status: 'approved',
            isVerified: true,
            contactVerified: true,
            approvedAt: serverTimestamp(),
            approvedBy: currentUser?.email || 'admin',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: 'approved',
                role: finalRole,
                isVerified: true,
                contactVerified: true,
                approvedAt: new Date().toISOString(),
                approvedBy: currentUser?.email || 'admin',
              }),
            });
          }
        } catch (rtdbErr) {
          console.warn('Error syncing approval to RTDB:', rtdbErr);
        }

        await deleteDoc(doc(db, 'pending_registrations', id)).catch(() => {});
      }
    } catch (err) {
      console.error('Failed to approve user:', err);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleReject = async (userOrId) => {
    const userObj = resolveUserTarget(userOrId);
    if (!userObj?.id) return;
    setUpdatingUserId(userObj.id);
    try {
      const cleanIds = getCleanIds(userObj);
      for (const id of cleanIds) {
        await setDoc(
          doc(db, 'users', id),
          {
            status: 'rejected',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        try {
          const cleanKey = toRtdbKey(id);
          if (cleanKey) {
            await fetch(`${RTDB_BASE}/users/${encodeURIComponent(cleanKey)}.json`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                status: 'rejected',
                rejectedAt: new Date().toISOString(),
              }),
            });
          }
        } catch {}
        await deleteDoc(doc(db, 'pending_registrations', id)).catch(() => {});
      }
    } catch (err) {
      console.error('Failed to reject user:', err);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleDelete = async (userOrId) => {
    const userObj = resolveUserTarget(userOrId);
    if (!userObj?.id) return;
    setUpdatingUserId(userObj.id);
    try {
      const cleanIds = getCleanIds(userObj);
      for (const id of cleanIds) {
        await deleteDoc(doc(db, 'users', id)).catch(() => {});
        await deleteDoc(doc(db, 'pending_registrations', id)).catch(() => {});
      }
    } catch (err) {
      console.error('Failed to delete user:', err);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleVerifyContact = async (userOrId) => {
    const userObj = resolveUserTarget(userOrId);
    if (!userObj?.id) return;
    setUpdatingUserId(userObj.id);
    try {
      const cleanIds = getCleanIds(userObj);
      for (const id of cleanIds) {
        await setDoc(
          doc(db, 'users', id),
          {
            isVerified: true,
            contactVerified: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
      }
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleApproveAll = async () => {
    if (!pendingUsers.length) return;
    setBusyAll(true);
    try {
      for (const u of pendingUsers) {
        await handleApprove(u, u.role || 'MEM');
      }
      setOpen(false);
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <PendingApprovalsModal
      open={open}
      onClose={() => setOpen(false)}
      pendingUsers={pendingUsers}
      rolesList={rolesList}
      updatingUserId={updatingUserId}
      loading={busyAll}
      onApprove={handleApprove}
      onVerifyContact={handleVerifyContact}
      onReject={handleReject}
      onDelete={handleDelete}
      onApproveAll={handleApproveAll}
      onViewAllPending={() => {
        setOpen(false);
        navigate('/admin?tab=users&pending=1');
      }}
    />
  );
}
