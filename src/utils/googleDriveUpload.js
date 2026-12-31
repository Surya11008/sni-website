import { doc, onSnapshot, setDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { validateUploadFile, sanitizeFilename, createRateLimiter } from './security';

const driveUploadLimiter = createRateLimiter({
  key: 'sni_drive_upload_rl',
  maxAttempts: 20,
  windowMs: 60_000,
});

export const SNI_DRIVE_OWNER_EMAIL = 'admin11008@gmail.com';
export const SNI_DRIVE_ROOT_FOLDER = 'SNI';
const DRIVE_CONFIG_COLLECTION = 'site_settings';
const DRIVE_CONFIG_DOC = 'google_drive';
const DRIVE_TOKEN_STORAGE_KEY = 'sni_admin_drive_token';
const DRIVE_TOKEN_EXPIRY_KEY = 'sni_admin_drive_token_exp';

let cachedDriveConfig = {
  targetEmail: SNI_DRIVE_OWNER_EMAIL,
  folderName: SNI_DRIVE_ROOT_FOLDER,
  folderId: '',
  appsScriptUrl: '',
  clientId: '',
  enabled: true,
};

let listenerStarted = false;
const configListeners = new Set();

export function initSniDriveConfigListener() {
  if (listenerStarted) return;
  listenerStarted = true;
  try {
    onSnapshot(
      doc(db, DRIVE_CONFIG_COLLECTION, DRIVE_CONFIG_DOC),
      (snap) => {
        if (snap.exists()) {
          cachedDriveConfig = {
            targetEmail: SNI_DRIVE_OWNER_EMAIL,
            folderName: SNI_DRIVE_ROOT_FOLDER,
            ...snap.data(),
          };
          configListeners.forEach((cb) => {
            try {
              cb(cachedDriveConfig);
            } catch {
              // ignore listener error
            }
          });
        }
      },
      (err) => {
        console.warn('Google Drive config listener warning:', err?.message || err);
      }
    );
  } catch (err) {
    console.warn('Failed to init Google Drive config listener:', err);
  }
}

initSniDriveConfigListener();

export function subscribeSniDriveConfig(callback) {
  initSniDriveConfigListener();
  configListeners.add(callback);
  callback(cachedDriveConfig);
  return () => configListeners.delete(callback);
}

export function getSniDriveConfig() {
  return cachedDriveConfig;
}

export async function saveSniDriveConfig(partial) {
  const payload = {
    targetEmail: SNI_DRIVE_OWNER_EMAIL,
    folderName: SNI_DRIVE_ROOT_FOLDER,
    ...partial,
    updatedAt: serverTimestamp(),
  };
  await setDoc(doc(db, DRIVE_CONFIG_COLLECTION, DRIVE_CONFIG_DOC), payload, { merge: true });
  cachedDriveConfig = { ...cachedDriveConfig, ...payload };
  return cachedDriveConfig;
}

export function setAdminDriveAccessToken(token, expiresInSeconds = 3500) {
  if (typeof window === 'undefined' || !token) return;
  sessionStorage.setItem(DRIVE_TOKEN_STORAGE_KEY, token);
  sessionStorage.setItem(
    DRIVE_TOKEN_EXPIRY_KEY,
    String(Date.now() + Math.max(60, Number(expiresInSeconds) - 60) * 1000)
  );
}

export function getAdminDriveAccessToken() {
  if (typeof window === 'undefined') return '';
  const token = sessionStorage.getItem(DRIVE_TOKEN_STORAGE_KEY) || '';
  const exp = Number(sessionStorage.getItem(DRIVE_TOKEN_EXPIRY_KEY) || '0');
  if (!token || (exp && Date.now() > exp)) {
    return '';
  }
  return token;
}

export function isSniDriveConfigured() {
  return Boolean(
    (cachedDriveConfig?.appsScriptUrl || '').trim() || getAdminDriveAccessToken()
  );
}

/**
 * Convert a File, Blob, or DataURL into { base64Data, mimeType, fileName, blob }
 */
async function normalizeInputFile(fileOrDataUrl, opts = {}) {
  if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:')) {
    const match = fileOrDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new Error('Invalid base64 data URL.');
    }
    const mimeType = opts.mimeType || match[1] || 'application/octet-stream';
    const base64Data = match[2];
    const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';
    const fileName = opts.fileName || `sni_upload_${Date.now()}.${ext}`;
    const byteChars = atob(base64Data);
    const byteArrays = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
      byteArrays[i] = byteChars.charCodeAt(i);
    }
    const blob = new Blob([byteArrays], { type: mimeType });
    return { base64Data, mimeType, fileName, blob, size: blob.size };
  }

  if (fileOrDataUrl instanceof Blob) {
    const fileName =
      opts.fileName ||
      (typeof fileOrDataUrl.name === 'string' && fileOrDataUrl.name) ||
      `sni_upload_${Date.now()}`;
    const mimeType = opts.mimeType || fileOrDataUrl.type || 'application/octet-stream';
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result || '');
      reader.onerror = () => reject(new Error('Failed to read file for Drive upload.'));
      reader.readAsDataURL(fileOrDataUrl);
    });
    const base64Index = String(dataUrl).indexOf('base64,');
    const base64Data = base64Index >= 0 ? String(dataUrl).slice(base64Index + 7) : '';
    return {
      base64Data,
      mimeType,
      fileName,
      blob: fileOrDataUrl,
      size: fileOrDataUrl.size,
    };
  }

  throw new Error('Unsupported file input for Google Drive upload.');
}

function buildDriveReturnUrls(fileId, mimeType = '', fileName = '') {
  const isImage =
    String(mimeType).startsWith('image/') ||
    /\.(jpg|jpeg|png|gif|webp|svg|bmp|heic|heif|avif)$/i.test(fileName);
  const isVideo =
    String(mimeType).startsWith('video/') ||
    /\.(mp4|webm|ogg|mov|m4v|mkv|avi|flv|wmv|3gp)$/i.test(fileName);
  const isAudio =
    String(mimeType).startsWith('audio/') ||
    /\.(mp3|wav|m4a|aac|ogg|flac|wma|opus|amr)$/i.test(fileName);

  const webViewLink = `https://drive.google.com/file/d/${fileId}/view`;
  const previewUrl = `https://drive.google.com/file/d/${fileId}/preview`;
  const directUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
  const thumbnailUrl = `https://lh3.googleusercontent.com/d/${fileId}=s2400`;

  let url = webViewLink;
  if (isImage) {
    url = thumbnailUrl;
  } else if (isVideo) {
    url = `${webViewLink}?sni_type=video`;
  } else if (isAudio) {
    url = `${webViewLink}?sni_type=audio`;
  }

  return {
    fileId,
    url,
    webViewLink,
    previewUrl,
    directUrl,
    thumbnailUrl,
    isImage,
    isVideo,
    isAudio,
  };
}

/**
 * Find or create folder in Drive via REST API v3 using Admin OAuth token
 */
async function ensureFolderViaOAuth(token, folderName, parentId = '') {
  const qParts = [
    `mimeType='application/vnd.google-apps.folder'`,
    `name='${String(folderName).replace(/'/g, "\\'")}'`,
    'trashed=false',
  ];
  if (parentId) {
    qParts.push(`'${parentId}' in parents`);
  } else {
    qParts.push(`'root' in parents`);
  }
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (searchRes.ok) {
    const searchData = await searchRes.json();
    if (searchData.files && searchData.files.length > 0) {
      return searchData.files[0].id;
    }
  }

  const meta = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
    ...(parentId ? { parents: [parentId] } : {}),
  };
  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(meta),
  });
  if (!createRes.ok) {
    throw new Error('Failed to create SNI folder in Google Drive.');
  }
  const created = await createRes.json();
  return created.id;
}

async function uploadViaOAuth(token, normalized, subFolder = '') {
  let rootFolderId =
    cachedDriveConfig.folderId ||
    (await ensureFolderViaOAuth(token, SNI_DRIVE_ROOT_FOLDER));

  let targetParentId = rootFolderId;
  if (subFolder && subFolder.trim() && subFolder.trim() !== SNI_DRIVE_ROOT_FOLDER) {
    targetParentId = await ensureFolderViaOAuth(token, subFolder.trim(), rootFolderId);
  }

  const metadata = {
    name: normalized.fileName,
    mimeType: normalized.mimeType,
    parents: [targetParentId],
  };

  const boundary = `sni_drive_boundary_${Date.now()}`;
  const multipartBody = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${normalized.mimeType}\r\n\r\n`,
      normalized.blob,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: multipartBody,
    }
  );
  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Google Drive OAuth upload failed: ${errText}`);
  }
  const fileData = await uploadRes.json();

  // Grant public read access so SNI website members can view the media
  await fetch(`https://www.googleapis.com/drive/v3/files/${fileData.id}/permissions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  }).catch(() => {});

  if (rootFolderId && rootFolderId !== cachedDriveConfig.folderId) {
    saveSniDriveConfig({ folderId: rootFolderId }).catch(() => {});
  }

  return {
    ...buildDriveReturnUrls(fileData.id, normalized.mimeType, normalized.fileName),
    folderId: rootFolderId,
    folderName: SNI_DRIVE_ROOT_FOLDER,
    storedInDrive: true,
    method: 'oauth',
  };
}

async function uploadViaAppsScript(scriptUrl, normalized, subFolder = '') {
  const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
  if (!idToken) {
    throw new Error('Authentication required for Google Drive upload.');
  }

  const safeFileName = sanitizeFilename(normalized.fileName);
  const safeSubFolder = sanitizeFilename(subFolder || '', 'Uploads').slice(0, 60);

  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify({
      action: 'upload',
      idToken,
      folderName: SNI_DRIVE_ROOT_FOLDER,
      folderId: cachedDriveConfig.folderId || '',
      subFolder: safeSubFolder,
      fileName: safeFileName,
      mimeType: normalized.mimeType,
      base64Data: normalized.base64Data,
    }),
  });

  if (!res.ok) {
    throw new Error(`Apps Script upload failed with status ${res.status}`);
  }
  const data = await res.json();
  if (!data?.ok || !data?.fileId) {
    throw new Error(data?.error || 'Apps Script did not return a Drive fileId.');
  }

  if (data.folderId && data.folderId !== cachedDriveConfig.folderId) {
    saveSniDriveConfig({ folderId: data.folderId }).catch(() => {});
  }

  return {
    ...buildDriveReturnUrls(data.fileId, normalized.mimeType, normalized.fileName),
    folderId: data.folderId || cachedDriveConfig.folderId || '',
    folderName: SNI_DRIVE_ROOT_FOLDER,
    storedInDrive: true,
    method: 'apps_script',
  };
}

async function logDriveUploadToFirestore(result, normalized, subFolder) {
  try {
    await addDoc(collection(db, 'drive_uploads'), {
      fileName: normalized.fileName,
      mimeType: normalized.mimeType,
      size: normalized.size || 0,
      fileId: result.fileId,
      folderId: result.folderId || '',
      folderName: SNI_DRIVE_ROOT_FOLDER,
      subFolder: subFolder || '',
      url: result.url,
      webViewLink: result.webViewLink,
      ownerEmail: SNI_DRIVE_OWNER_EMAIL,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }
}

/**
 * Upload ANY website file to admin11008@gmail.com's Google Drive -> "SNI" folder.
 * Falls back gracefully to the provided fallbackUrl (local Data URL) if Drive is not connected yet.
 */
export async function uploadToSniDriveOrFallback(
  fileOrDataUrl,
  { fileName = '', mimeType = '', subFolder = 'Uploads', fallbackDataUrl = '' } = {}
) {
  const scriptUrl = (cachedDriveConfig?.appsScriptUrl || '').trim();
  const oauthToken = getAdminDriveAccessToken();

  if (!scriptUrl && !oauthToken) {
    return {
      url: fallbackDataUrl || (typeof fileOrDataUrl === 'string' ? fileOrDataUrl : ''),
      storedInDrive: false,
    };
  }

  try {
    const rate = driveUploadLimiter.check('drive');
    if (!rate.allowed) {
      throw new Error(`Upload limit reached. Retry in ${rate.retryAfterSec}s.`);
    }

    const normalized = await normalizeInputFile(fileOrDataUrl, { fileName, mimeType });
    const validated = validateUploadFile(normalized.fileName, normalized.mimeType, normalized.size);
    normalized.fileName = validated.safeName;
    normalized.mimeType = validated.mimeType;

    const result = scriptUrl
      ? await uploadViaAppsScript(scriptUrl, normalized, subFolder)
      : await uploadViaOAuth(oauthToken, normalized, subFolder);

    logDriveUploadToFirestore(result, normalized, subFolder);
    return result;
  } catch (err) {
    console.warn('SNI Google Drive upload fallback triggered:', err?.message || err);
    return {
      url: fallbackDataUrl || (typeof fileOrDataUrl === 'string' ? fileOrDataUrl : ''),
      storedInDrive: false,
      error: 'Drive upload failed. Please try again.',
    };
  }
}

/**
 * Ready-to-deploy Google Apps Script for admin11008@gmail.com
 * Deploy as Web App -> Execute as: Me (admin11008@gmail.com) -> Who has access: Anyone
 */
export const SNI_DRIVE_APPS_SCRIPT_CODE = `// SNI Website Hardened Google Drive Uploader (Owner: ${SNI_DRIVE_OWNER_EMAIL})
// Deploy as Web App -> Execute as: Me (${SNI_DRIVE_OWNER_EMAIL}) -> Who has access: Anyone
// REQUIRED Script Properties (Project Settings -> Script Properties):
//   FIREBASE_WEB_API_KEY : Your Firebase Web API key (for server-side ID Token verification)
//   ADMIN_EMAILS         : Comma-separated allowlist, e.g. ${SNI_DRIVE_OWNER_EMAIL}
// SECURITY: Verifies Firebase ID Token on EVERY POST request (never trusts raw email params),
//           enforces strict MIME/extension allowlist, max 25 MB size, and sanitizes filenames.

var MAX_UPLOAD_BYTES_ = 25 * 1024 * 1024;
var ALLOWED_EXTENSIONS_ = {
  jpg: true, jpeg: true, png: true, gif: true, webp: true, bmp: true, avif: true,
  mp3: true, wav: true, m4a: true, aac: true, ogg: true, flac: true, opus: true,
  mp4: true, webm: true, mov: true, m4v: true,
  pdf: true, doc: true, docx: true, xls: true, xlsx: true, ppt: true, pptx: true,
  txt: true, csv: true, zip: true
};
var BLOCKED_MIME_PREFIXES_ = ['text/html', 'application/javascript', 'text/javascript', 'image/svg', 'application/x-php', 'application/x-sh', 'application/x-msdownload'];

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sanitizeName_(raw, fallback) {
  var base = String(raw || '').replace(/\\0/g, '').replace(/\\\\/g, '/').split('/').pop() || '';
  var cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_').replace(/^\\.+/, '').slice(0, 100);
  return cleaned || (fallback + '_' + Date.now());
}

function getExt_(name) {
  var idx = String(name || '').lastIndexOf('.');
  if (idx < 0 || idx === name.length - 1) return '';
  return name.slice(idx + 1).toLowerCase();
}

function neutralizeFormula_(val) {
  var s = String(val == null ? '' : val);
  return /^[=+\\-@\\t\\r]/.test(s) ? "'" + s : s;
}

function verifyFirebaseIdToken_(idToken) {
  if (!idToken || typeof idToken !== 'string' || idToken.length < 40) {
    throw new Error('Missing or invalid authentication token.');
  }
  var props = PropertiesService.getScriptProperties();
  var apiKey = props.getProperty('FIREBASE_WEB_API_KEY') || '';
  var allowRaw = props.getProperty('ADMIN_EMAILS') || '${SNI_DRIVE_OWNER_EMAIL}';
  if (!apiKey) {
    throw new Error('Server misconfiguration: FIREBASE_WEB_API_KEY script property not set.');
  }
  var allowedEmails = allowRaw.split(',').map(function (e) { return e.trim().toLowerCase(); }).filter(Boolean);

  var res = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey),
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true
    }
  );
  if (res.getResponseCode() !== 200) {
    throw new Error('Invalid or expired ID token.');
  }
  var data = JSON.parse(res.getContentText() || '{}');
  var user = data && data.users && data.users[0];
  if (!user || !user.email || !user.emailVerified) {
    throw new Error('Verified email identity required.');
  }
  var email = String(user.email).trim().toLowerCase();
  if (allowedEmails.indexOf(email) === -1) {
    throw new Error('Forbidden: account is not authorized to upload.');
  }
  return { uid: user.localId, email: email };
}

function getOrCreateFolder_(parent, name) {
  var safeName = sanitizeName_(name, 'SNI');
  var it = parent.getFoldersByName(safeName);
  if (it.hasNext()) return it.next();
  return parent.createFolder(safeName);
}

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'sni-drive-uploader',
    authRequired: true
  });
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    verifyFirebaseIdToken_(payload.idToken);

    var rootFolder = null;
    if (payload.folderId) {
      try { rootFolder = DriveApp.getFolderById(String(payload.folderId)); } catch (err) {}
    }
    if (!rootFolder) {
      rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), '${SNI_DRIVE_ROOT_FOLDER}');
    }

    if (payload.action === 'ensureFolder') {
      return jsonResponse_({
        ok: true,
        folderName: rootFolder.getName(),
        folderId: rootFolder.getId(),
        folderUrl: rootFolder.getUrl()
      });
    }

    var safeFileName = sanitizeName_(payload.fileName, 'sni_upload');
    var ext = getExt_(safeFileName);
    if (!ALLOWED_EXTENSIONS_[ext]) {
      return jsonResponse_({ ok: false, error: 'File type not allowed.' });
    }
    var mimeType = String(payload.mimeType || 'application/octet-stream').toLowerCase().trim();
    for (var i = 0; i < BLOCKED_MIME_PREFIXES_.length; i++) {
      if (mimeType.indexOf(BLOCKED_MIME_PREFIXES_[i]) === 0) {
        return jsonResponse_({ ok: false, error: 'MIME type blocked.' });
      }
    }

    var base64Data = String(payload.base64Data || '');
    if (!base64Data) {
      return jsonResponse_({ ok: false, error: 'Missing file data.' });
    }
    var bytes = Utilities.base64Decode(base64Data);
    if (bytes.length > MAX_UPLOAD_BYTES_) {
      return jsonResponse_({ ok: false, error: 'File exceeds 25 MB limit.' });
    }

    var targetFolder = rootFolder;
    if (payload.subFolder) {
      targetFolder = getOrCreateFolder_(rootFolder, sanitizeName_(payload.subFolder, 'Uploads'));
    }

    var uniqueName = Utilities.getUuid().slice(0, 8) + '_' + safeFileName;
    var blob = Utilities.newBlob(bytes, mimeType, uniqueName);
    var file = targetFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return jsonResponse_({
      ok: true,
      fileId: file.getId(),
      fileName: neutralizeFormula_(file.getName()),
      folderId: rootFolder.getId(),
      folderName: rootFolder.getName(),
      webViewLink: 'https://drive.google.com/file/d/' + file.getId() + '/view'
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: 'Upload rejected or unauthorized.'
    });
  }
}
`;
