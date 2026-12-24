import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PendingApprovalView from './PendingApprovalView';
import { ShieldAlert, Loader2, ArrowLeft } from 'lucide-react';

export default function ProtectedRoute({ children, requiredRole }) {
  const { currentUser, userProfile, isAdmin: authIsAdmin, loading } = useAuth();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  // Only redirect to /signin inside an effect (never during render) and give
  // Firebase Auth a short grace window so transient hydration states never bounce
  // a signed-in user to the login page on single-click navigation.
  useEffect(() => {
    if (loading || currentUser) {
      setConfirmingSignOut(false);
      return undefined;
    }

    setConfirmingSignOut(true);
    const timer = setTimeout(() => {
      window.location.replace('/signin');
    }, 350);

    return () => clearTimeout(timer);
  }, [loading, currentUser]);

  if (loading || (!currentUser && confirmingSignOut)) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-600">
        <Loader2 className="w-10 h-10 animate-spin text-[#9A6B16] mb-3" />
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Verifying security access...
        </p>
      </div>
    );
  }

  // 1. Not logged in -> waiting for effect redirect to /signin
  if (!currentUser) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-slate-600">
        <Loader2 className="w-10 h-10 animate-spin text-[#9A6B16] mb-3" />
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Redirecting to Sign In...
        </p>
      </div>
    );
  }

  const isAdmin =
    Boolean(authIsAdmin) ||
    userProfile?.role === 'admin' ||
    String(currentUser?.email || '').toLowerCase() === 'admin11008@gmail.com' ||
    currentUser?.uid === '2hJsRQTi2CRcUF9krYGj4dcWocs1';

  // 2. Check admin approval status:
  const isApproved = isAdmin || userProfile?.status === 'approved';
  if (!isApproved) {
    return <PendingApprovalView />;
  }

  // 3. Admin-only check
  if (requiredRole && !isAdmin && userProfile?.role !== requiredRole) {
    return (
      <div className="max-w-2xl mx-auto my-16 px-6">
        <div className="bg-white border border-rose-200 rounded-3xl shadow-xl p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Access Restricted</h2>
          <p className="text-slate-600 text-sm">
            This section requires{' '}
            <span className="font-semibold text-rose-600 uppercase tracking-wide text-xs px-2 py-0.5 bg-rose-50 border border-rose-200 rounded">
              {requiredRole}
            </span>{' '}
            privileges. Your current assigned role is{' '}
            <span className="font-semibold text-slate-800 uppercase tracking-wide text-xs px-2 py-0.5 bg-slate-100 border border-slate-200 rounded">
              {userProfile?.role || 'member'}
            </span>.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#173B6B] text-white font-bold text-xs uppercase tracking-wider transition shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to Welcome
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
