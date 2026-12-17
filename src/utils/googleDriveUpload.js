import { doc, onSnapshot, setDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';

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
  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify({
      action: 'upload',
      targetEmail: SNI_DRIVE_OWNER_EMAIL,
      folderName: SNI_DRIVE_ROOT_FOLDER,
      folderId: cachedDriveConfig.folderId || '',
      subFolder: (subFolder || '').trim(),
      fileName: normalized.fileName,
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
    const normalized = await normalizeInputFile(fileOrDataUrl, { fileName, mimeType });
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
      error: err?.message || 'Drive upload failed',
    };
  }
}

/**
 * Ready-to-deploy Google Apps Script for admin11008@gmail.com
 * Deploy as Web App -> Execute as: Me (admin11008@gmail.com) -> Who has access: Anyone
 */
export const SNI_DRIVE_APPS_SCRIPT_CODE = `// SNI Website Google Drive Uploader (Owner: ${SNI_DRIVE_OWNER_EMAIL})
// Deploy as Web App -> Execute as: Me (${SNI_DRIVE_OWNER_EMAIL}) -> Who has access: Anyone

function getOrCreateFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function doGet() {
  var root = getOrCreateFolder_(DriveApp.getRootFolder(), '${SNI_DRIVE_ROOT_FOLDER}');
  return ContentService.createTextOutput(JSON.stringify({
    ok: true,
    owner: '${SNI_DRIVE_OWNER_EMAIL}',
    folderName: '${SNI_DRIVE_ROOT_FOLDER}',
    folderId: root.getId(),
    folderUrl: root.getUrl()
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var rootName = payload.folderName || '${SNI_DRIVE_ROOT_FOLDER}';
    var rootFolder = null;
    if (payload.folderId) {
      try { rootFolder = DriveApp.getFolderById(payload.folderId); } catch (err) {}
    }
    if (!rootFolder) {
      rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), rootName);
    }

    if (payload.action === 'ensureFolder') {
      return ContentService.createTextOutput(JSON.stringify({
        ok: true,
        folderName: rootFolder.getName(),
        folderId: rootFolder.getId(),
        folderUrl: rootFolder.getUrl()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var targetFolder = rootFolder;
    if (payload.subFolder) {
      targetFolder = getOrCreateFolder_(rootFolder, String(payload.subFolder).trim());
    }

    var bytes = Utilities.base64Decode(payload.base64Data || '');
    var blob = Utilities.newBlob(
      bytes,
      payload.mimeType || 'application/octet-stream',
      payload.fileName || ('sni_upload_' + Date.now())
    );
    var file = targetFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      fileId: file.getId(),
      fileName: file.getName(),
      folderId: rootFolder.getId(),
      folderName: rootFolder.getName(),
      webViewLink: 'https://drive.google.com/file/d/' + file.getId() + '/view'
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: err && err.message ? err.message : String(err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
`;
