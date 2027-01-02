import { doc, onSnapshot, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import { escapeHtml, sanitizeHtml, sanitizeFilename } from './security';

export const DOWNLOAD_POLICY_DOC_PATH = ['site_settings', 'download_policy'];

export const DEFAULT_DOWNLOAD_POLICY = {
  enabled: true,
  timerUntilMs: 0, // 0 = no global deadline; >0 = countdown until that timestamp
  defaultLimit: 3,
  maxOpens: 3,
  lockHours: 24,
  userOverrides: {}, // { [uid]: number (extra or custom total limit) }
};

let cachedPolicy = { ...DEFAULT_DOWNLOAD_POLICY };
let listenerStarted = false;
const policyListeners = new Set();

function normalizePolicy(raw = {}) {
  const defaultLimit = Math.max(0, Math.min(999, Number(raw.defaultLimit ?? 3) || 3));
  const maxOpens = Math.max(1, Math.min(50, Number(raw.maxOpens ?? 3) || 3));
  const lockHours = Math.max(1, Math.min(720, Number(raw.lockHours ?? 24) || 24));
  const timerUntilMs = Number(raw.timerUntilMs || 0) || 0;
  return {
    enabled: raw.enabled !== false,
    timerUntilMs,
    defaultLimit,
    maxOpens,
    lockHours,
    userOverrides:
      raw.userOverrides && typeof raw.userOverrides === 'object' ? raw.userOverrides : {},
  };
}

export function initDownloadPolicyListener() {
  if (listenerStarted || typeof window === 'undefined') return;
  listenerStarted = true;
  try {
    onSnapshot(
      doc(db, ...DOWNLOAD_POLICY_DOC_PATH),
      (snap) => {
        cachedPolicy = snap.exists()
          ? normalizePolicy(snap.data())
          : { ...DEFAULT_DOWNLOAD_POLICY };
        policyListeners.forEach((cb) => {
          try {
            cb(cachedPolicy);
          } catch {
            // ignore
          }
        });
      },
      () => {
        // Keep cached defaults if offline or restricted before sign-in
      }
    );
  } catch {
    // ignore
  }
}

export function subscribeDownloadPolicy(callback) {
  initDownloadPolicyListener();
  policyListeners.add(callback);
  callback(cachedPolicy);
  return () => {
    policyListeners.delete(callback);
  };
}

export async function saveDownloadPolicy(partial) {
  const next = normalizePolicy({ ...cachedPolicy, ...partial });
  await setDoc(
    doc(db, ...DOWNLOAD_POLICY_DOC_PATH),
    { ...next, updatedAt: serverTimestamp() },
    { merge: true }
  );
  cachedPolicy = next;
  policyListeners.forEach((cb) => {
    try {
      cb(cachedPolicy);
    } catch {
      // ignore
    }
  });
  return next;
}

function getLocalUsedKey(uid = 'guest') {
  return `sni_site_downloads_used_${uid || 'guest'}`;
}

export function getUserDownloadStatus({ userProfile, currentUser, policy = cachedPolicy, isAdmin = false }) {
  const uid = currentUser?.uid || userProfile?.uid || 'guest';
  const overrideVal = policy?.userOverrides?.[uid];
  const limit = Number.isFinite(Number(overrideVal)) && Number(overrideVal) >= 0
    ? Number(overrideVal)
    : Number(policy?.defaultLimit ?? 3);

  const firestoreUsed = Number(userProfile?.preferences?.sniDownloadsUsed ?? 0) || 0;
  let localUsed = 0;
  if (typeof window !== 'undefined') {
    try {
      localUsed = Number(localStorage.getItem(getLocalUsedKey(uid)) || 0) || 0;
    } catch {
      localUsed = 0;
    }
  }
  const used = Math.max(firestoreUsed, localUsed);
  const left = isAdmin ? Infinity : Math.max(0, limit - used);

  const now = Date.now();
  const timerUntilMs = Number(policy?.timerUntilMs || 0) || 0;
  const timerActive = timerUntilMs > 0;
  const remainingMs = timerActive ? Math.max(0, timerUntilMs - now) : 0;
  const timerExpired = timerActive && remainingMs <= 0;
  const enabled = policy?.enabled !== false;

  const canDownload = isAdmin || (enabled && !timerExpired && left > 0);
  const blockReason = !isAdmin && !enabled
    ? 'Downloads are currently paused by Administrator.'
    : !isAdmin && timerExpired
    ? 'Admin site download timer has expired. Contact Administrator to extend.'
    : !isAdmin && left <= 0
    ? `You have used all ${limit} site downloads. Request extra downloads from Administrator.`
    : '';

  return {
    uid,
    used,
    limit,
    left,
    enabled,
    timerActive,
    timerUntilMs,
    remainingMs,
    timerExpired,
    maxOpens: policy?.maxOpens || 3,
    lockHours: policy?.lockHours || 24,
    isAdmin,
    canDownload,
    blockReason,
  };
}

export async function recordUserDownload({ uid, userProfile, isAdmin = false }) {
  if (isAdmin || !uid || uid === 'guest') return 0;
  const prevFirestore = Number(userProfile?.preferences?.sniDownloadsUsed ?? 0) || 0;
  let prevLocal = 0;
  try {
    prevLocal = Number(localStorage.getItem(getLocalUsedKey(uid)) || 0) || 0;
  } catch {
    // ignore
  }
  const nextUsed = Math.max(prevFirestore, prevLocal) + 1;
  try {
    localStorage.setItem(getLocalUsedKey(uid), String(nextUsed));
  } catch {
    // ignore
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      'preferences.sniDownloadsUsed': nextUsed,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Fallback if preferences map does not exist yet
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          preferences: {
            ...(userProfile?.preferences || {}),
            sniDownloadsUsed: nextUsed,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // local counter remains active
    }
  }
  return nextUsed;
}

export async function resetUserDownloadCount(uid) {
  if (!uid) return;
  try {
    localStorage.removeItem(getLocalUsedKey(uid));
  } catch {
    // ignore
  }
  await setDoc(
    doc(db, 'users', uid),
    {
      preferences: { sniDownloadsUsed: 0 },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export function formatCountdown(remainingMs = 0) {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m ${secs}s left`;
  return `${hours}h ${mins}m ${secs}s left`;
}

export function formatDeadlineDate(ms = 0) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

export function formatPostDateLabel(rawDate) {
  if (!rawDate) {
    return new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).replace(',', ' •');
  }
  try {
    const d = rawDate?.toDate ? rawDate.toDate() : new Date(rawDate);
    if (Number.isNaN(d.getTime())) return String(rawDate);
    const datePart = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${datePart} • ${timePart}`;
  } catch {
    return String(rawDate);
  }
}

function buildPrintableBodyHtml({
  title,
  categoryLabel,
  dateLabel,
  imageUrl,
  contentHtml,
  fileUrl,
  fileName,
  sections,
  maxOpens = 3,
  lockHours = 24,
}) {
  const showHeader = sections.title || sections.dateTime;
  const safeCategory = escapeHtml(categoryLabel || 'SNI');
  const safeDate = escapeHtml(dateLabel || '');
  const safeTitle = escapeHtml(title || 'SNI Post');
  const safeImg = imageUrl && /^(https?:\/\/|data:image\/(jpeg|jpg|png|gif|webp|bmp|avif)|\/)/i.test(imageUrl)
    ? escapeHtml(imageUrl)
    : '';
  const safeContent = contentHtml ? sanitizeHtml(contentHtml) : '';
  const safeFileUrl = fileUrl && /^https?:\/\//i.test(fileUrl) ? escapeHtml(fileUrl) : '';
  const safeFileName = escapeHtml(fileName || 'Attached File');

  return `
    <div class="doc-card">
      ${
        showHeader
          ? `<div class="doc-header">
              <div>
                <div class="doc-brand">${safeCategory}</div>
                <div class="doc-sub">Official SNI Post • Max ${maxOpens} opens / ${lockHours}h</div>
              </div>
              ${sections.dateTime && safeDate ? `<div class="doc-date">${safeDate}</div>` : ''}
            </div>`
          : ''
      }
      ${
        sections.image && safeImg
          ? `<div class="doc-image-wrap"><img src="${safeImg}" alt="${safeTitle}" /></div>`
          : ''
      }
      ${sections.title ? `<h1 class="doc-title">${safeTitle}</h1>` : ''}
      ${
        sections.content && safeContent
          ? `<div class="doc-content">${safeContent}</div>`
          : ''
      }
      ${
        sections.content && safeFileUrl
          ? `<div class="doc-file-box">
              <div>
                <div class="doc-file-name">📎 ${safeFileName}</div>
                <div class="doc-file-sub">Protected SNI Attachment</div>
              </div>
              <a href="${safeFileUrl}" target="_blank" rel="noopener noreferrer" class="doc-file-btn">Open Resource ↗</a>
            </div>`
          : ''
      }
    </div>
  `;
}

/**
 * Generates and downloads a self-contained 24h Lock File (.html) that auto-locks
 * after `maxOpens` opens OR `lockHours` hours from download (showing "File Expired / Corrupted").
 */
export function downloadLockedHtmlFile({
  title = 'SNI Document',
  categoryLabel = 'SNI',
  dateLabel = '',
  imageUrl = '',
  contentHtml = '',
  fileUrl = '',
  fileName = '',
  sections = { image: true, title: true, dateTime: true, content: true },
  userEmail = '',
  userUid = '',
  maxOpens = 3,
  lockHours = 24,
}) {
  const lockId = `sni_lock_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const expiresAtMs = Date.now() + lockHours * 60 * 60 * 1000;
  const watermarkLabel = escapeHtml(
    `${userEmail || 'SNI Member'}${userUid ? ` • ${String(userUid).slice(0, 8)}` : ''}`
  );
  const watermarkSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="190" viewBox="0 0 320 190"><text x="16" y="105" transform="rotate(-24 160 95)" font-family="Arial,sans-serif" font-size="13" font-weight="600" fill="#5A3918">${watermarkLabel}</text></svg>`
  );

  const innerMarkup = buildPrintableBodyHtml({
    title,
    categoryLabel,
    dateLabel,
    imageUrl,
    contentHtml,
    fileUrl,
    fileName,
    sections,
    maxOpens,
    lockHours,
  });

  // Base64-encode payload so view-source doesn't casually show plain markup
  const encodedPayload = btoa(unescape(encodeURIComponent(innerMarkup)));
  const safeDocTitle = escapeHtml(title || 'SNI Protected Document');
  const fileBaseName = sanitizeFilename(title || 'sni_protected_file', 'sni_protected');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${safeDocTitle} (SNI ${lockHours}h Lock)</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 14px;
      background: #FAF5EC;
      color: #2B1F14;
      font-family: 'Inter', 'Sree Krushnadevaraya', system-ui, -apple-system, sans-serif;
      user-select: none;
      -webkit-user-select: none;
    }
    .wm {
      position: fixed;
      inset: 0;
      z-index: 9999;
      pointer-events: none;
      opacity: 0.06;
      background-image: url("data:image/svg+xml;charset=utf-8,${watermarkSvg}");
      background-repeat: repeat;
    }
    .status-bar {
      max-width: 820px;
      margin: 0 auto 14px;
      padding: 10px 16px;
      border-radius: 12px;
      border: 1px solid #DFC8A2;
      background: #FFF9EF;
      color: #6B4423;
      font-size: 12px;
      font-weight: 700;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
    }
    .doc-card {
      max-width: 820px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #E5D5BA;
      border-top: 4px solid #6B4423;
      border-radius: 16px;
      padding: 24px 28px;
      box-shadow: 0 12px 32px rgba(43, 31, 20, 0.08);
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding-bottom: 14px;
      margin-bottom: 18px;
      border-bottom: 1px solid #EDE2CF;
    }
    .doc-brand { font-size: 18px; font-weight: 800; color: #3D2411; }
    .doc-sub { font-size: 11px; color: #7C654E; margin-top: 2px; }
    .doc-date { font-size: 12px; font-weight: 600; color: #6B5744; white-space: nowrap; }
    .doc-image-wrap { margin: 0 0 18px; border-radius: 12px; overflow: hidden; }
    .doc-image-wrap img { width: 100%; height: auto; display: block; pointer-events: none; -webkit-user-drag: none; }
    .doc-title { margin: 0 0 12px; font-size: 22px; line-height: 1.35; color: #1F140A; font-weight: 800; }
    .doc-content { font-size: 15px; line-height: 1.7; color: #2B1F14; word-break: break-word; }
    .doc-content img { max-width: 100%; height: auto; border-radius: 10px; pointer-events: none; }
    .doc-file-box { margin-top: 18px; padding: 14px 16px; border: 1px solid #E2D4BC; border-radius: 12px; background: #FAF5EC; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .doc-file-name { font-size: 14px; font-weight: 700; color: #3D2411; }
    .doc-file-sub { font-size: 11px; color: #7C654E; }
    .doc-file-btn { padding: 8px 14px; border-radius: 8px; background: #5A3516; color: #fff; text-decoration: none; font-size: 12px; font-weight: 700; }
    .expired-box {
      max-width: 480px;
      margin: 12vh auto;
      background: #1C1917;
      color: #F5F5F4;
      border: 1px solid #991B1B;
      border-radius: 20px;
      padding: 36px 28px;
      text-align: center;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    }
    .expired-box h1 { margin: 12px 0 8px; font-size: 22px; color: #FCA5A5; }
    .expired-box p { margin: 0; font-size: 13px; color: #D6D3D1; line-height: 1.6; }
    @media print { body { display: none !important; } }
  </style>
</head>
<body>
  <div class="wm" aria-hidden="true"></div>
  <div id="app"></div>
  <script>
    (function () {
      var LOCK_ID = ${JSON.stringify(lockId)};
      var EXPIRES_AT = ${JSON.stringify(expiresAtMs)};
      var MAX_OPENS = ${JSON.stringify(maxOpens)};
      var PAYLOAD = ${JSON.stringify(encodedPayload)};
      var root = document.getElementById('app');

      function showLocked(reason) {
        root.innerHTML =
          '<div class="expired-box">' +
          '<div style="font-size:40px;">🔒</div>' +
          '<h1>File Expired / Corrupted</h1>' +
          '<p>' + reason + '<br/>Please request a fresh protected copy from the SNI Portal Administrator.</p>' +
          '</div>';
      }

      document.addEventListener('contextmenu', function (e) { e.preventDefault(); }, true);
      document.addEventListener('copy', function (e) { e.preventDefault(); }, true);
      document.addEventListener('cut', function (e) { e.preventDefault(); }, true);
      document.addEventListener('keydown', function (e) {
        var k = String(e.key || '').toLowerCase();
        if ((e.ctrlKey || e.metaKey) && (k === 'p' || k === 's' || k === 'u' || k === 'c' || k === 'a')) {
          e.preventDefault();
        }
        if (k === 'f12' || k === 'printscreen') e.preventDefault();
      }, true);

      if (Date.now() > EXPIRES_AT) {
        showLocked('This ${lockHours}-hour protected file has expired.');
        return;
      }

      var opens = 0;
      try {
        opens = Number(localStorage.getItem(LOCK_ID) || '0') || 0;
        opens += 1;
        localStorage.setItem(LOCK_ID, String(opens));
      } catch (e) {
        opens = 1;
      }

      if (opens > MAX_OPENS) {
        showLocked('Maximum open limit (' + MAX_OPENS + ' opens) has been exceeded.');
        return;
      }

      try {
        var decoded = decodeURIComponent(escape(atob(PAYLOAD)));
        var remainMs = Math.max(0, EXPIRES_AT - Date.now());
        var hrs = Math.floor(remainMs / 3600000);
        var mins = Math.floor((remainMs % 3600000) / 60000);
        root.innerHTML =
          '<div class="status-bar">' +
            '<span>🛡️ SNI Protected Lock File • Open ' + opens + ' of ' + MAX_OPENS + '</span>' +
            '<span>⏳ Expires in ' + hrs + 'h ' + mins + 'm</span>' +
          '</div>' +
          decoded;
      } catch (err) {
        showLocked('This file could not be verified or has been corrupted.');
      }
    })();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileBaseName}_24h_Lock.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Opens a clean print/PDF preview window containing strictly the selected sections.
 * Used for both "Print" and "PDF (Admin)".
 */
export function openPrintView({
  title = 'SNI Document',
  categoryLabel = 'SNI',
  dateLabel = '',
  imageUrl = '',
  contentHtml = '',
  fileUrl = '',
  fileName = '',
  sections = { image: true, title: true, dateTime: true, content: true },
  maxOpens = 3,
  lockHours = 24,
}) {
  const win = window.open('', '_blank', 'width=920,height=720');
  if (!win) {
    throw new Error('Popup blocked. Please allow popups to print or export PDF.');
  }

  const innerMarkup = buildPrintableBodyHtml({
    title,
    categoryLabel,
    dateLabel,
    imageUrl,
    contentHtml,
    fileUrl,
    fileName,
    sections,
    maxOpens,
    lockHours,
  });

  const safeDocTitle = escapeHtml(title || 'SNI Print Preview');
  win.document.open();
  win.document.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${safeDocTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Sree+Krushnadevaraya&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 20px; background: #f3f0ea; color: #1F140A; font-family: 'Inter', 'Sree Krushnadevaraya', system-ui, sans-serif; }
    .doc-card { width: 100%; max-width: 210mm; min-height: 273mm; margin: 0 auto; background: #fff; border-top: 4px solid #5A3516; padding: 14mm 12mm; box-shadow: 0 8px 28px rgba(31,20,10,0.08); }
    .doc-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding-bottom: 12px; margin-bottom: 16px; border-bottom: 1px solid #E5D5BA; }
    .doc-brand { font-size: 18px; font-weight: 800; color: #3D2411; }
    .doc-sub { font-size: 11px; color: #7C654E; margin-top: 2px; }
    .doc-date { font-size: 12px; font-weight: 600; color: #5C4938; }
    .doc-image-wrap { margin: 0 0 18px; border-radius: 10px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
    .doc-image-wrap img { width: 100%; height: auto; max-height: 120mm; object-fit: contain; display: block; }
    .doc-title { margin: 0 0 12px; font-size: 20px; font-weight: 800; line-height: 1.35; color: #1F140A; break-after: avoid; page-break-after: avoid; }
    .doc-content { font-size: 12pt; line-height: 1.65; color: #2B1F14; word-break: break-word; }
    .doc-content h1, .doc-content h2, .doc-content h3 { break-after: avoid; page-break-after: avoid; }
    .doc-content img { max-width: 100%; height: auto; border-radius: 8px; break-inside: avoid; page-break-inside: avoid; }
    .doc-file-box { margin-top: 16px; padding: 12px 14px; border: 1px solid #DFC8A2; border-radius: 10px; background: #FAF5EC; break-inside: avoid; page-break-inside: avoid; }
    .doc-file-name { font-weight: 700; color: #3D2411; }
    .doc-file-sub { font-size: 11px; color: #7C654E; }
    .doc-file-btn { display: none; }
    @media print {
      html, body { width: 210mm; margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .doc-card { width: 100%; max-width: none; min-height: auto; margin: 0; padding: 4mm 0 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  ${innerMarkup}
  <script>
    window.onload = function () {
      setTimeout(function () { window.focus(); window.print(); }, 400);
    };
  </script>
</body>
</html>`);
  win.document.close();
}
