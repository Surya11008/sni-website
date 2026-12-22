/**
 * SNI Free-Tier Web Push Dispatcher (Cloudflare Workers FREE plan + FCM HTTP v1 API)
 * Cost: $0/month (100,000 free requests/day on Cloudflare Workers Free + Free Firebase Spark FCM)
 *
 * Required Worker Secrets (set via `npx wrangler secret put <NAME>`):
 *   - FIREBASE_PROJECT_ID   : e.g. sni-org-in
 *   - FIREBASE_CLIENT_EMAIL : service account client_email from Firebase Console
 *   - FIREBASE_PRIVATE_KEY  : service account private_key from Firebase Console (PEM string)
 */

const ALLOWED_ORIGINS = new Set([
  'https://sni.org.in',
  'https://www.sni.org.in',
  'http://localhost:5173',
  'http://localhost:4173',
]);

function corsHeaders(origin) {
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : 'https://sni.org.in';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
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

    if (request.method === 'GET') {
      return new Response(
        JSON.stringify({ ok: true, service: 'sni-push-dispatcher', plan: 'free' }),
        { status: 200, headers }
      );
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
        status: 405,
        headers,
      });
    }

    try {
      if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Missing Firebase service account secrets on Worker.' }),
          { status: 500, headers }
        );
      }

      const body = await request.json();
      const tokens = Array.isArray(body.tokens)
        ? Array.from(new Set(body.tokens.filter((t) => typeof t === 'string' && t.length > 20)))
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
    } catch (err) {
      return new Response(
        JSON.stringify({ ok: false, error: err?.message || 'Push dispatch failed' }),
        { status: 500, headers }
      );
    }
  },
};
