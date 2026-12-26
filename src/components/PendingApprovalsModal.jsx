import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';

export default function PendingApprovalsModal({
  open = false,
  onClose,
  pendingUsers = [],
  rolesList = [],
  updatingUserId = null,
  loading = false,
  onApprove,
  onVerifyContact,
  onReject,
  onDelete,
  onApproveAll,
  onViewAllPending,
}) {
  const [roleDrafts, setRoleDrafts] = useState({});
  const [search, setSearch] = useState('');

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const visiblePending = !q
    ? pendingUsers
    : pendingUsers.filter((u) => {
        const name = (u.displayName || u.fullName || '').toLowerCase();
        const email = (u.email || '').toLowerCase();
        const phone = (u.phone || u.contact || '').toLowerCase();
        const uid = (u.id || u.userId || '').toLowerCase();
        return name.includes(q) || email.includes(q) || phone.includes(q) || uid.includes(q);
      });

  const modal = (
    <div
      className="fixed inset-0 z-[260] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-approvals-modal-title"
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-[#071B3B] to-[#0F294A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 text-[#F4B942] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="pending-approvals-modal-title" className="text-base sm:text-lg font-extrabold tracking-tight">
                  Pending User Approvals
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black font-mono ${
                  pendingUsers.length > 0 ? 'bg-rose-500 text-white animate-pulse' : 'bg-emerald-500/20 text-emerald-200'
                }`}>
                  {pendingUsers.length} Pending
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                Review newly registered accounts, assign role & approve access instantly
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pending Approvals popup"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Quick Actions Bar */}
        {pendingUsers.length > 0 && (
          <div className="px-5 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pending name, email, or phone..."
                className="w-full pl-8 pr-8 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {onApproveAll && pendingUsers.length > 1 && (
              <button
                type="button"
                onClick={onApproveAll}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve All ({pendingUsers.length})</span>
              </button>
            )}
          </div>
        )}

        {/* Pending Users List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/40">
          {visiblePending.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {pendingUsers.length === 0 ? 'All Caught Up!' : 'No matching pending users'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {pendingUsers.length === 0
                  ? 'There are currently zero accounts waiting for admin approval.'
                  : 'Try clearing the search query above.'}
              </p>
            </div>
          ) : (
            visiblePending.map((u) => {
              const effectiveRoles = rolesList.length > 0 ? rolesList : [{ id: 'MEM', nameEn: 'Member (MEM)' }];
              const rawSelectedRole = roleDrafts[u.id] || u.role || 'MEM';
              const selectedRole = effectiveRoles.some((r) => r.id === rawSelectedRole)
                ? rawSelectedRole
                : (effectiveRoles.find((r) => r.id.toLowerCase() === String(rawSelectedRole).toLowerCase())?.id || effectiveRoles[0].id);
              const isBusy = updatingUserId === u.id || loading;
              const isVerified = Boolean(
                u.phoneVerified || u.emailVerified || u.contactVerified || u.isVerified
              );
              const joinedText = u.createdAt
                ? (() => {
                    try {
                      const d = u.createdAt?.toDate ? u.createdAt.toDate() : new Date(u.createdAt);
                      return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                    } catch {
                      return '';
                    }
                  })()
                : '';

              return (
                <div
                  key={u.id}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-[#C59B27]/60 p-4 shadow-2xs space-y-3 transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#0F294A] text-[#F4B942] font-black flex items-center justify-center shrink-0 text-sm">
                        {(u.displayName || u.email || 'U')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-sm text-slate-900 truncate">
                            {u.displayName || u.fullName || 'Unnamed User'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold">
                            <Clock className="w-2.5 h-2.5 text-amber-600" /> Pending
                          </span>
                          {isVerified ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                              <Check className="w-2.5 h-2.5" /> Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold">
                              Unverified
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          {u.email || u.phone || u.contact || 'No email/phone'}
                          {u.email && u.phone ? ` · ${u.phone}` : ''}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono truncate">
                          ID: {u.id || u.userId}
                          {joinedText ? ` · Joined ${joinedText}` : ''}
                        </div>
                      </div>
                    </div>

                    {onDelete && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDelete(u.id)}
                        title="Delete User Record"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Role selector + Approve / Reject controls */}
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-500">Assign Role:</span>
                      <select
                        value={selectedRole}
                        onChange={(e) => setRoleDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))}
                        disabled={isBusy}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                      >
                        {effectiveRoles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.nameEn || r.name || r.id}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {!isVerified && onVerifyContact && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onVerifyContact(u.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                      )}
                      {onReject && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onReject(u.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onApprove(u.id, selectedRole)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{updatingUserId === u.id ? 'Approving...' : 'Approve'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
          {onViewAllPending ? (
            <button
              type="button"
              onClick={onViewAllPending}
              className="text-xs font-bold text-[#0F294A] hover:underline cursor-pointer"
            >
              View in Users Table →
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
