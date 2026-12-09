import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useTheme } from '../context/ThemeContext';
import {
  Users,
  Check,
  Trash2,
  Shield,
  Loader2,
} from 'lucide-react';

export default function AdminPanel() {
  const { isDark } = useTheme();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.email || '').localeCompare(b.email || ''));
        setUsers(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const handleSetStatus = async (userId, status) => {
    await updateDoc(doc(db, 'users', userId), { status });
  };

  const handleToggleRole = async (user) => {
    const nextRole = user.role === 'admin' ? 'MEM' : 'admin';
    await updateDoc(doc(db, 'users', user.id), { role: nextRole });
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Remove this user record?')) return;
    await deleteDoc(doc(db, 'users', userId));
  };

  return (
    <div
      className={`min-h-[calc(100vh-44px)] px-6 sm:px-10 py-10 transition-colors ${
        isDark ? 'bg-[#191919] text-[#EDEDEC]' : 'bg-white text-[#37352F]'
      }`}
    >
      <div className="max-w-[780px] mx-auto space-y-6">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#E9E9E7] dark:border-white/[0.08]">
          <Users className="w-5 h-5 opacity-75" />
          <h1 className="text-2xl font-bold tracking-tight">Workspace Members</h1>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center text-[#9B9A97]">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : users.length === 0 ? (
          <p className="text-sm text-[#9B9A97]">No members found.</p>
        ) : (
          <div
            className={`rounded-lg border overflow-hidden ${
              isDark
                ? 'border-white/[0.08] bg-[#202020]'
                : 'border-[#E9E9E7] bg-white'
            }`}
          >
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr
                  className={`border-b text-[12px] font-medium ${
                    isDark
                      ? 'bg-[#252525] border-white/[0.08] text-neutral-400'
                      : 'bg-[#FBFBFA] border-[#E9E9E7] text-[#787774]'
                  }`}
                >
                  <th className="py-2 px-3">Member</th>
                  <th className="py-2 px-3">Role</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E9E7] dark:divide-white/[0.08]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-3">
                      <div className="font-medium">{u.fullName || u.displayName || u.id}</div>
                      <div className="text-[11px] opacity-60">{u.email}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleRole(u)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08] text-[11px] font-medium cursor-pointer"
                        title="Toggle Admin / Member"
                      >
                        <Shield className="w-3 h-3" />
                        <span>{u.role || 'MEM'}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                          u.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {u.status || 'approved'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {u.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleSetStatus(u.id, 'approved')}
                            className="p-1.5 rounded text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                            title="Approve member"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.id)}
                          className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
