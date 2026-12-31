/**
 * SNI Free-Tier Worker:
 *   1. Web Push Dispatcher (POST / — FCM HTTP v1 API)
 *   2. Live Royal Open Graph Share Embeds for ALL existing & brand-new future items:
 *        - GET /share/post/:id        -> royal embed HTML + redirect to /Home/<Cat>/<Page>/<id>/
 *        - GET /share/photo/:id       -> royal embed HTML + redirect to /gallery/?photo=<id>
 *        - GET /share/album/:id       -> royal embed HTML + redirect to /gallery/?album=<id>
 *        - GET /share/page/:cat/:page -> royal embed HTML + redirect to /page/<cat>/<page>/
 *        - GET /share/category/:cat   -> royal embed HTML + redirect to /category/<cat>/
 *        - GET /og/post/:id           -> raw decoded thumbnail image for base64 posts
 *        - GET /og/photo/:id          -> raw decoded thumbnail image for base64 gallery photos
 *
 * Cost: $0/month on Cloudflare Workers Free (100,000 requests/day).
 * Required Secrets for Push ONLY (share embeds work with zero secrets):
 *   - FIREBASE_PROJECT_ID   : e.g. sni-org-in
 *   - FIREBASE_CLIENT_EMAIL : service account client_email
 *   - FIREBASE_PRIVATE_KEY  : service account private_key (PEM string)
 */

const SITE_ORIGIN = 'https://sni.org.in';
const DEFAULT_PROJECT_ID = 'sni-org-in';
const DEFAULT_POST_IMG = `${SITE_ORIGIN}/Images/social-preview.png?v=2`;
const DEFAULT_GALLERY_IMG = `${SITE_ORIGIN}/Images/gallery-preview.png?v=1`;
const ROYAL_SITE_NAME = 'SNI • Official Royal Portal';
const ROYAL_GALLERY_NAME = 'SNI • Official Visual Gallery';

const ADMIN_EMAILS = new Set(['admin11008@gmail.com']);
const ADMIN_UIDS = new Set(['2hJsRQTi2CRcUF9krYGj4dcWocs1']);

const ALLOWED_ORIGINS = new Set([
  'https://sni.org.in',
  'https://www.sni.org.in',
  'http://localhost:5173',
  'http://localhost:4173',
]);

// Lightweight per-isolate sliding-window rate limiter
const rlBuckets = new Map();
function checkRateLimit(key, maxHits, windowMs) {
  const now = Date.now();
  const prev = (rlBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (prev.length >= maxHits) {
    rlBuckets.set(key, prev);
    return false;
  }
  prev.push(now);
  rlBuckets.set(key, prev);
  if (rlBuckets.size > 5000) rlBuckets.clear();
  return true;
}

function securityHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
}

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : '';
  return {
    ...(allowed ? { 'Access-Control-Allow-Origin': allowed, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...securityHeaders(),
  };
}

async function verifyAdminBearerToken(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing Authorization bearer token.' };
  }
  const idToken = authHeader.slice(7).trim();
  if (idToken.length < 40) {
    return { ok: false, status: 401, error: 'Invalid authentication token.' };
  }
  const webApiKey = env.FIREBASE_WEB_API_KEY || '';
  if (!webApiKey) {
    return { ok: false, status: 500, error: 'Server auth verification not configured.' };
  }
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) {
      return { ok: false, status: 401, error: 'Invalid or expired ID token.' };
    }
    const data = await res.json();
    const user = data?.users?.[0];
    if (!user) {
      return { ok: false, status: 401, error: 'User not found.' };
    }
    const uid = String(user.localId || '');
    const email = String(user.email || '').trim().toLowerCase();
    const isAdmin =
      ADMIN_UIDS.has(uid) ||
      (user.emailVerified === true && ADMIN_EMAILS.has(email));
    if (!isAdmin) {
      return { ok: false, status: 403, error: 'Forbidden: admin privileges required.' };
    }
    return { ok: true, uid, email };
  } catch {
    return { ok: false, status: 401, error: 'Token verification failed.' };
  }
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtml(raw = '', maxLen = 155) {
  const plain = String(raw || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\uFFFC/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxLen) return plain;
  const slice = plain.slice(0, maxLen);
  const idx = slice.lastIndexOf(' ');
  return `${(idx > maxLen * 0.6 ? slice.slice(0, idx) : slice).trim()}...`;
}

function normalizeImageUrl(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';
  const f = s.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  if (f) return `https://lh3.googleusercontent.com/d/${f[1]}=w1200`;
  const id = s.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([A-Za-z0-9_-]+)/i);
  if (id) return `https://lh3.googleusercontent.com/d/${id[1]}=w1200`;
  if (/^https?:\/\/lh3\.googleusercontent\.com\/d\/[A-Za-z0-9_-]+/i.test(s)) {
    return `${s.split('?')[0].replace(/=[sw]\d+(-h\d+)?(-c|-rw|-no)?$/i, '')}=w1200`;
  }
  if (s.startsWith('/') && !s.startsWith('//')) return `${SITE_ORIGIN}${s}`;
  return s;
}

function extractYouTubeId(url = '') {
  const m = String(url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  return m ? m[1] : '';
}

function extractFirstImgFromHtml(html = '') {
  const m = String(html || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1].trim() : '';
}

function cap(str = '') {
  const s = String(str || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function humanize(str = '') {
  return String(str || '')
    .trim()
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

async function fetchFirestoreDoc(projectId, collection, id) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${encodeURIComponent(
    collection
  )}/${encodeURIComponent(id)}`;
  const res = await fetch(url, { cf: { cacheTtl: 120, cacheEverything: true } });
  if (!res.ok) return null;
  return res.json();
}

function buildRoyalEmbedHtml({
  title,
  description,
  shareUrl,
  targetUrl,
  imageUrl,
  imageType = 'image/jpeg',
  isDefaultImage = false,
  siteName = ROYAL_SITE_NAME,
  ogType = 'website',
  section = '',
}) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeShareUrl = escapeHtml(shareUrl);
  const safeTargetUrl = escapeHtml(targetUrl);
  const safeImg = escapeHtml(imageUrl);
  const sizeMeta = isDefaultImage
    ? `\n  <meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />`
    : '';
  const sectionMeta =
    ogType === 'article' && section
      ? `\n  <meta property="article:section" content="${escapeHtml(section)}" />`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#071B3B" />
  <title>${safeTitle}</title>
  <link rel="canonical" href="${safeTargetUrl}" />
  <meta name="description" content="${safeDesc}" />
  <meta property="og:locale" content="en_IN" />
  <meta property="og:site_name" content="${escapeHtml(siteName)}" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDesc}" />
  <meta property="og:url" content="${safeShareUrl}" />
  <meta property="og:image" content="${safeImg}" />
  <meta property="og:image:secure_url" content="${safeImg}" />
  <meta property="og:image:type" content="${escapeHtml(imageType)}" />${sizeMeta}${sectionMeta}
  <meta property="og:image:alt" content="${safeTitle}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDesc}" />
  <meta name="twitter:image" content="${safeImg}" />
  <meta name="twitter:image:alt" content="${safeTitle}" />
  <meta http-equiv="refresh" content="0; url=${safeTargetUrl}" />
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
</head>
<body style="font-family:system-ui,sans-serif;background:radial-gradient(circle at 50% 40%,#0f2c58 0%,#071b3b 55%,#030916 100%);color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:24px;">
  <div style="border:1px solid rgba(244,185,66,0.35);background:rgba(7,27,59,0.75);border-radius:20px;padding:28px 34px;max-width:440px;box-shadow:0 24px 60px rgba(0,0,0,0.45);">
    <div style="font-size:30px;margin-bottom:10px;">👑</div>
    <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#F4B942;font-weight:700;">${escapeHtml(siteName)}</p>
    <p style="margin:0;font-size:15px;color:#E2E8F0;">Opening <a href="${safeTargetUrl}" style="color:#F4B942;font-weight:700;text-decoration:none;">${safeTitle}</a>...</p>
  </div>
</body>
</html>`;
}

async function handleDynamicOgImage(collection, id, projectId) {
  const docObj = await fetchFirestoreDoc(projectId, collection, id);
  if (!docObj?.fields) {
    return Response.redirect(DEFAULT_POST_IMG, 302);
  }
  const f = docObj.fields;
  const htmlBody = f.content?.stringValue || f.desc?.stringValue || '';
  const candidates = [
    f.imageUrl?.stringValue,
    f.coverImage?.stringValue,
    f.thumbnailUrl?.stringValue,
    f.url?.stringValue,
    extractFirstImgFromHtml(htmlBody),
  ].filter(Boolean);

  for (const raw of candidates) {
    if (raw.startsWith('data:image/')) {
      const m = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([\s\S]+)$/);
      if (m) {
        const mime = m[1].toLowerCase();
        const bin = atob(m[2].replace(/\s+/g, ''));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, {
          status: 200,
          headers: {
            'Content-Type': mime,
            'Cache-Control': 'public, max-age=86400',
          },
        });
      }
    }
    const normalized = normalizeImageUrl(raw);
    if (/^https?:\/\//i.test(normalized)) {
      return Response.redirect(normalized, 302);
    }
  }

  const ytId = extractYouTubeId(f.videoUrl?.stringValue || '');
  if (ytId) return Response.redirect(`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`, 302);
  return Response.redirect(collection === 'site_photos' ? DEFAULT_GALLERY_IMG : DEFAULT_POST_IMG, 302);
}

async function handleDynamicShareRoute(requestUrl, env) {
  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
  const origin = requestUrl.origin;
  const parts = requestUrl.pathname.split('/').filter(Boolean);

  // /og/<post|photo>/:id
  if (parts[0] === 'og' && parts[2]) {
    const col = parts[1] === 'photo' ? 'site_photos' : 'page_contents';
    const docResp = await handleDynamicOgImage(col, parts[2], projectId);
    if (docResp.status === 200 || parts[1] === 'photo') return docResp;
    return handleDynamicOgImage('announcements', parts[2], projectId);
  }

  // /share/<type>/:id...
  if (parts[0] === 'share' && parts[1]) {
    const kind = parts[1];
    const id = parts[2] || '';

    if (kind === 'post' && id) {
      let docObj = await fetchFirestoreDoc(projectId, 'page_contents', id);
      if (!docObj?.fields) docObj = await fetchFirestoreDoc(projectId, 'announcements', id);
      const f = docObj?.fields || {};
      const rawTitle = String(f.title?.stringValue || f.titleEn?.stringValue || f.titleTe?.stringValue || 'SNI Post').trim();
      const rawCat = String(f.categorySlug?.stringValue || 'worship').trim() || 'worship';
      const rawPage = String(f.pageSlug?.stringValue || 'sermons').trim() || 'sermons';
      const section = `${humanize(rawCat)} › ${humanize(rawPage)}`;
      const excerpt = stripHtml(f.desc?.stringValue || f.content?.stringValue || f.descEn?.stringValue || '', 155);
      const rawImg = f.imageUrl?.stringValue || f.coverImage?.stringValue || extractFirstImgFromHtml(f.content?.stringValue || '');
      let imgUrl = DEFAULT_POST_IMG;
      let isDefault = true;
      if (rawImg.startsWith('data:image/')) {
        imgUrl = `${origin}/og/post/${encodeURIComponent(id)}`;
        isDefault = false;
      } else if (rawImg) {
        imgUrl = normalizeImageUrl(rawImg);
        isDefault = false;
      } else {
        const ytId = extractYouTubeId(f.videoUrl?.stringValue || '');
        if (ytId) {
          imgUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
          isDefault = false;
        }
      }
      const targetUrl = `${SITE_ORIGIN}/Home/${cap(rawCat)}/${cap(rawPage)}/${encodeURIComponent(id)}/`;
      const html = buildRoyalEmbedHtml({
        title: `👑 ${rawTitle} — SNI`,
        description: excerpt ? `✦ ${section} • ${excerpt}` : `✦ ${section} — Read on SNI Official Portal (sni.org.in).`,
        shareUrl: requestUrl.toString(),
        targetUrl,
        imageUrl: imgUrl,
        isDefaultImage: isDefault,
        siteName: ROYAL_SITE_NAME,
        ogType: 'article',
        section,
      });
      return new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=180' },
      });
    }

    if (kind === 'photo' && id) {
      const docObj = await fetchFirestoreDoc(projectId, 'site_photos', id);
      const f = docObj?.fields || {};
      const albumTitle = String(f.albumTitle?.stringValue || '').trim();
      const rawTitle = String(f.titleEn?.stringValue || f.title?.stringValue || f.titleTe?.stringValue || '').trim();
      const title = rawTitle || (albumTitle ? `${albumTitle} Photo` : 'Visual Gallery Photo');
      const rawImg = f.imageUrl?.stringValue || f.thumbnailUrl?.stringValue || f.url?.stringValue || '';
      const imgUrl = rawImg.startsWith('data:image/')
        ? `${origin}/og/photo/${encodeURIComponent(id)}`
        : rawImg
        ? normalizeImageUrl(rawImg)
        : DEFAULT_GALLERY_IMG;
      const targetUrl = `${SITE_ORIGIN}/gallery/?photo=${encodeURIComponent(id)}`;
      const html = buildRoyalEmbedHtml({
        title: `👑 ${title} — SNI Gallery`,
        description: `✦ ${albumTitle || 'Official Visual Gallery'} • Open fullscreen HD photo on sni.org.in.`,
        shareUrl: requestUrl.toString(),
        targetUrl,
        imageUrl: imgUrl,
        isDefaultImage: imgUrl === DEFAULT_GALLERY_IMG,
        siteName: ROYAL_GALLERY_NAME,
        ogType: 'website',
      });
      return new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=180' },
      });
    }

    if (kind === 'category' && id) {
      const label = humanize(id);
      const html = buildRoyalEmbedHtml({
        title: `👑 ${label} — SNI`,
        description: `✦ SNI Category • Explore ${label} resources on SNI Official Portal (sni.org.in).`,
        shareUrl: requestUrl.toString(),
        targetUrl: `${SITE_ORIGIN}/category/${encodeURIComponent(id)}/`,
        imageUrl: DEFAULT_POST_IMG,
        isDefaultImage: true,
        siteName: ROYAL_SITE_NAME,
      });
      return new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
      });
    }

    if (kind === 'page' && parts[2] && parts[3]) {
      const cat = parts[2];
      const pg = parts[3];
      const badge = `${humanize(cat)} › ${humanize(pg)}`;
      const html = buildRoyalEmbedHtml({
        title: `👑 ${humanize(pg)} — SNI ${humanize(cat)}`,
        description: `✦ ${badge} — Explore on SNI Official Portal (sni.org.in).`,
        shareUrl: requestUrl.toString(),
        targetUrl: `${SITE_ORIGIN}/page/${encodeURIComponent(cat)}/${encodeURIComponent(pg)}/`,
        imageUrl: DEFAULT_POST_IMG,
        isDefaultImage: true,
        siteName: ROYAL_SITE_NAME,
      });
      return new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
      });
    }
  }

  return null;
}

function base64UrlEncode(input) {
  const bytes =
    typeof input === 'string'
      ? new TextEncoder().encode(input)
      : input instanceof Uint8Array
      ? input
      : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToArrayBuffer(pem) {
  const clean = pem
    .replace(/\\n/g, '\n')
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: env.FIREBASE_CLIENT_EMAIL,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(env.FIREBASE_PRIVATE_KEY),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncode(signature)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OAuth token error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.access_token;
}

async function sendFcmToToken({ accessToken, projectId, token, payload }) {
  const url = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;
  const targetLink = payload.url?.startsWith('http')
    ? payload.url
    : `https://sni.org.in${payload.url?.startsWith('/') ? payload.url : `/${payload.url || ''}`}`;

  const message = {
    message: {
      token,
      notification: {
        title: payload.title || 'SNI Update',
        body: payload.body || 'New update available on SNI.',
        ...(payload.image ? { image: payload.image } : {}),
      },
      data: {
        id: String(payload.notificationId || ''),
        title: String(payload.title || 'SNI Update'),
        body: String(payload.body || 'New update available on SNI.'),
        url: String(payload.url || '/'),
        image: String(payload.image || ''),
      },
      webpush: {
        headers: {
          Urgency: 'high',
        },
        notification: {
          title: payload.title || 'SNI Update',
          body: payload.body || 'New update available on SNI.',
          icon: 'https://sni.org.in/Images/pwa-icon-192.png',
          badge: 'https://sni.org.in/Images/favicon-64.png',
          ...(payload.image ? { image: payload.image } : {}),
        },
        fcm_options: {
          link: targetLink,
        },
      },
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(message),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, status: res.status, error: errText };
  }
  return { ok: true };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = { ...corsHeaders(origin), 'Content-Type': 'application/json' };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';

    if (request.method === 'GET') {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/share/') || url.pathname.startsWith('/og/')) {
        if (!checkRateLimit(`share:${clientIp}`, 120, 60_000)) {
          return new Response('Too many requests', { status: 429, headers: securityHeaders() });
        }
        const embedResponse = await handleDynamicShareRoute(url, env);
        if (embedResponse) return embedResponse;
      }

      return new Response(
        JSON.stringify({ ok: true, service: 'sni-push-dispatcher', shareEmbeds: true, plan: 'free' }),
        { status: 200, headers }
      );
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
        status: 405,
        headers,
      });
    }

    if (!checkRateLimit(`push:${clientIp}`, 20, 60_000)) {
      return new Response(JSON.stringify({ ok: false, error: 'Rate limit exceeded. Try again shortly.' }), {
        status: 429,
        headers,
      });
    }

    // Strictly verify Firebase Auth ID token & admin role before dispatching ANY push notification
    const authCheck = await verifyAdminBearerToken(request, env);
    if (!authCheck.ok) {
      return new Response(JSON.stringify({ ok: false, error: authCheck.error }), {
        status: authCheck.status,
        headers,
      });
    }

    try {
      if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Push service not configured.' }),
          { status: 500, headers }
        );
      }

      const body = await request.json();
      const tokens = Array.isArray(body.tokens)
        ? Array.from(new Set(body.tokens.filter((t) => typeof t === 'string' && t.length > 20))).slice(0, 500)
        : [];

      if (tokens.length === 0) {
        return new Response(
          JSON.stringify({ ok: true, sent: 0, failed: 0, message: 'No FCM tokens provided.' }),
          { status: 200, headers }
        );
      }

      const accessToken = await getGoogleAccessToken(env);
      const results = await Promise.all(
        tokens.map((token) =>
          sendFcmToToken({
            accessToken,
            projectId: env.FIREBASE_PROJECT_ID,
            token,
            payload: body,
          })
        )
      );

      const sent = results.filter((r) => r.ok).length;
      const failed = results.length - sent;

      return new Response(
        JSON.stringify({ ok: true, sent, failed, total: results.length }),
        { status: 200, headers }
      );
    } catch {
      return new Response(
        JSON.stringify({ ok: false, error: 'Push dispatch failed.' }),
        { status: 500, headers }
      );
    }
  },
};
