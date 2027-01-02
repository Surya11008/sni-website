import { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck,
  Clock,
  Download,
  Image as ImageIcon,
  Type,
  Calendar,
  FileText,
  Eye,
  Printer,
  FileDown,
  X,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useAuth, isAdminAccount } from '../context/AuthContext';
import { sanitizeHtml } from '../utils/security';
import {
  subscribeDownloadPolicy,
  getUserDownloadStatus,
  recordUserDownload,
  formatCountdown,
  formatDeadlineDate,
  formatPostDateLabel,
  downloadLockedHtmlFile,
  openPrintView,
} from '../utils/downloadLockPolicy';

/**
 * Print & Download Modal matching worship.sni.org.in:
 *  - Admin Site Timer countdown card
 *  - Site Downloads Left quota card (default 3/3 per user; Unlimited for Admin)
 *  - Select Sections toggles (All / Only Content + Image, Title, Date & Time, Content)
 *  - Live Print Preview pane
 *  - Policy notice box
 *  - Print | PDF (Admin) | Download (24h Lock) buttons
 */
export default function PrintDownloadModal({
  open = false,
  onClose,
  item = null, // { title, categoryLabel, date, imageUrl, contentHtml, fileUrl, fileName }
}) {
  const { currentUser, userProfile, isAdmin: authIsAdmin } = useAuth();
  const isAdmin = Boolean(authIsAdmin) || isAdminAccount(currentUser, userProfile);

  const [policy, setPolicy] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [sections, setSections] = useState({
    image: true,
    title: true,
    dateTime: true,
    content: true,
  });
  const [feedback, setFeedback] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const unsub = subscribeDownloadPolicy((next) => setPolicy(next));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open]);

  const status = useMemo(() => {
    const base = getUserDownloadStatus({
      userProfile,
      currentUser,
      policy: policy || undefined,
      isAdmin,
    });
    if (base.timerActive) {
      const rem = Math.max(0, base.timerUntilMs - nowMs);
      return {
        ...base,
        remainingMs: rem,
        timerExpired: rem <= 0,
        canDownload: isAdmin || (base.enabled && rem > 0 && base.left > 0),
      };
    }
    return base;
  }, [userProfile, currentUser, policy, isAdmin, nowMs]);

  const title = item?.title || 'SNI Post';
  const categoryLabel = item?.categoryLabel || 'SNI';
  const dateLabel = useMemo(() => formatPostDateLabel(item?.date), [item?.date]);
  const imageUrl = item?.imageUrl || '';
  const contentHtml = item?.contentHtml || '';
  const fileUrl = item?.fileUrl || '';
  const fileName = item?.fileName || '';

  const sanitizedPreviewHtml = useMemo(
    () => (contentHtml ? sanitizeHtml(contentHtml) : ''),
    [contentHtml]
  );

  if (!open || !item || typeof document === 'undefined') return null;

  const isAllSelected =
    sections.image && sections.title && sections.dateTime && sections.content;
  const isOnlyContentSelected =
    !sections.image && !sections.title && !sections.dateTime && sections.content;

  const toggleSection = (key) => {
    setSections((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.image && !next.title && !next.dateTime && !next.content) {
        return prev;
      }
      return next;
    });
  };

  const handlePrint = () => {
    setFeedback('');
    if (!isAdmin && !status.enabled) {
      setFeedback('Printing is currently disabled by Administrator.');
      return;
    }
    try {
      openPrintView({
        title,
        categoryLabel,
        dateLabel,
        imageUrl,
        contentHtml,
        fileUrl,
        fileName,
        sections,
        maxOpens: status.maxOpens,
        lockHours: status.lockHours,
      });
    } catch (err) {
      setFeedback(err?.message || 'Unable to open print dialog.');
    }
  };

  const handleAdminPdf = () => {
    if (!isAdmin) return;
    handlePrint();
  };

  const handleDownloadLockFile = async () => {
    setFeedback('');
    if (!status.canDownload) {
      setFeedback(status.blockReason || 'Download limit reached or timer expired.');
      return;
    }
    setDownloading(true);
    try {
      downloadLockedHtmlFile({
        title,
        categoryLabel,
        dateLabel,
        imageUrl,
        contentHtml,
        fileUrl,
        fileName,
        sections,
        userEmail: currentUser?.email || userProfile?.email || '',
        userUid: currentUser?.uid || userProfile?.uid || '',
        maxOpens: status.maxOpens,
        lockHours: status.lockHours,
      });
      if (!isAdmin) {
        await recordUserDownload({
          uid: status.uid,
          userProfile,
          isAdmin,
        });
      }
      setFeedback(
        `Protected ${status.lockHours}h Lock File downloaded! (Max ${status.maxOpens} opens)`
      );
    } catch (err) {
      setFeedback(err?.message || 'Failed to generate protected lock file.');
    } finally {
      setDownloading(false);
    }
  };

  const sectionItems = [
    { key: 'image', label: 'Image', icon: ImageIcon },
    { key: 'title', label: 'Title', icon: Type },
    { key: 'dateTime', label: 'Date & Time', icon: Calendar },
    { key: 'content', label: 'Content', icon: FileText },
  ];

  const modal = (
    <div
      className="fixed inset-0 z-[9995] bg-[#1F140A]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sni-print-download-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[660px] max-h-[92vh] bg-[#FFFBF4] rounded-3xl border border-[#E5D4B8] shadow-2xl flex flex-col overflow-hidden text-[#2B1F14]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#6B4423] shrink-0" />
            <h2
              id="sni-print-download-title"
              className="text-lg sm:text-xl font-black tracking-tight text-[#1F140A]"
              style={{ fontFamily: "'Georgia', 'Inter', serif" }}
            >
              Print &amp; Download
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Print and Download"
            className="p-1.5 rounded-xl text-[#6B5744] hover:text-[#1F140A] hover:bg-[#F3E7D2] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 pb-4 space-y-4">
          {/* 2 Top Info Cards: Admin Site Timer + Site Downloads Left */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* ADMIN SITE TIMER */}
            <div className="rounded-2xl border border-[#C9A875] bg-[#FAF1E1] px-4 py-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B4423]">
                <Clock className="w-3.5 h-3.5" />
                <span>Admin Site Timer</span>
              </div>
              <div className="text-base sm:text-lg font-extrabold text-[#1F140A] tabular-nums">
                {!status.enabled
                  ? 'Paused by Admin'
                  : status.timerActive
                  ? status.timerExpired
                    ? 'Timer Expired'
                    : formatCountdown(status.remainingMs)
                  : 'Active (No Limit)'}
              </div>
              <div className="text-[11px] text-[#7C654E]">
                {status.timerActive
                  ? `Until ${formatDeadlineDate(status.timerUntilMs)}`
                  : `Lock files expire after ${status.lockHours}h / ${status.maxOpens} opens`}
              </div>
            </div>

            {/* SITE DOWNLOADS LEFT */}
            <div className="rounded-2xl border border-[#C9A875] bg-[#FAF1E1] px-4 py-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B4423]">
                <Download className="w-3.5 h-3.5" />
                <span>Site Downloads Left</span>
              </div>
              <div className="text-base sm:text-lg font-extrabold text-[#1F140A] tabular-nums">
                {isAdmin ? 'Unlimited (Admin)' : `${status.left}/${status.limit} left`}
              </div>
              <div className="text-[11px] text-[#7C654E]">
                {isAdmin ? 'Full Admin Access' : `Used: ${status.used}/${status.limit}`}
              </div>
            </div>
          </div>

          {/* Select Sections + All / Only Content */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#2B1F14]">Select Sections</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSections({ image: true, title: true, dateTime: true, content: true })
                  }
                  className={`px-3.5 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                    isAllSelected
                      ? 'bg-[#6B3E16] text-white border-[#6B3E16]'
                      : 'bg-white text-[#5C4938] border-[#C9A875] hover:bg-[#FAF1E1]'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSections({ image: false, title: false, dateTime: false, content: true })
                  }
                  className={`px-3.5 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                    isOnlyContentSelected
                      ? 'bg-[#6B3E16] text-white border-[#6B3E16]'
                      : 'bg-white text-[#5C4938] border-[#C9A875] hover:bg-[#FAF1E1]'
                  }`}
                >
                  Only Content
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {sectionItems.map(({ key, label, icon: Icon }) => {
                const checked = sections[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleSection(key)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                      checked
                        ? 'bg-[#FAF1E1] border-[#B48A50] text-[#1F140A]'
                        : 'bg-white border-[#E2D4BC] text-[#7C654E] hover:bg-[#FAF5EC]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition ${
                        checked
                          ? 'bg-[#6B3E16] border-[#6B3E16] text-white'
                          : 'bg-white border-[#C9A875]'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <Icon className="w-4 h-4 text-[#6B4423] shrink-0" />
                    <span className="text-xs sm:text-sm font-bold truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* LIVE PRINT PREVIEW */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[#6B4423]">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Live Print Preview</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FAF1E1] border border-[#C9A875] text-[10px] font-bold text-[#6B4423]">
                A4 Portrait (210×297 mm)
              </span>
            </div>
            <div className="rounded-2xl border-2 border-[#C9A875] border-t-[4px] border-t-[#6B3E16] bg-white max-h-[260px] overflow-y-auto p-4 sm:p-5 space-y-3 shadow-inner">
              {(sections.title || sections.dateTime) && (
                <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[#EDE2CF]">
                  <div>
                    <div className="text-base font-extrabold text-[#3D2411] leading-tight">
                      {categoryLabel}
                    </div>
                    <div className="text-[11px] text-[#7C654E]">
                      Official SNI Post • Max {status.maxOpens} opens / {status.lockHours}h
                    </div>
                  </div>
                  {sections.dateTime && (
                    <div className="text-xs font-semibold text-[#5C4938] shrink-0">
                      {dateLabel}
                    </div>
                  )}
                </div>
              )}

              {sections.image && imageUrl && (
                <div className="rounded-xl overflow-hidden bg-slate-100">
                  <img
                    src={imageUrl}
                    alt={title}
                    className="w-full h-auto max-h-56 object-cover block"
                    draggable={false}
                  />
                </div>
              )}

              {sections.title && (
                <h3 className="text-lg font-extrabold text-[#1F140A] leading-snug">
                  {title}
                </h3>
              )}

              {sections.content && sanitizedPreviewHtml && (
                <div
                  className="text-sm text-[#2B1F14] leading-relaxed prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: sanitizedPreviewHtml }}
                />
              )}

              {sections.content && fileUrl && (
                <div className="p-3 rounded-xl border border-[#DFC8A2] bg-[#FAF5EC] flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#3D2411] truncate">
                    📎 {fileName || 'Attached Resource'}
                  </span>
                  <span className="text-[10px] font-semibold uppercase text-[#7C654E] shrink-0">
                    Protected File
                  </span>
                </div>
              )}

              {sections.content && !sanitizedPreviewHtml && !fileUrl && (
                <p className="text-xs italic text-[#8A7560]">No text body in this item.</p>
              )}
            </div>
          </div>

          {/* Policy Notice Box */}
          <div className="rounded-2xl border border-[#E2D4BC] bg-[#F7EEE0] px-4 py-3 text-[11.5px] leading-relaxed text-[#5C4938]">
            Each user gets <strong className="text-[#1F140A]">{status.limit} site downloads</strong>{' '}
            (request extra from Admin if needed).{' '}
            <strong className="text-[#1F140A]">{status.lockHours}h Lock File (.html)</strong>{' '}
            auto-locks after <strong className="text-[#1F140A]">{status.maxOpens} opens</strong> or{' '}
            <strong className="text-[#1F140A]">{status.lockHours} hours</strong> from download
            (showing <em>File Expired / Corrupted</em>). Normal .pdf files cannot self-lock inside
            Chrome/Android/iOS PDF viewers, so raw PDF export is hidden from regular users.
          </div>

          {feedback && (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-[#78350F]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-3.5 bg-[#FFFBF4] border-t border-[#E8D8BE] flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF1E1] border border-[#D4C0A1] text-[#2B1F14] text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={handleAdminPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF1E1] border border-[#D4C0A1] text-[#2B1F14] text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>PDF (Admin)</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadLockFile}
            disabled={downloading || !status.canDownload}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6B3E16] hover:bg-[#522E0F] text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileDown className="w-4 h-4" />
            <span>
              {downloading
                ? 'Preparing...'
                : `Download (${status.lockHours}h Lock)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
