# SNI Free-Tier Background Push Dispatcher

Runs on **Cloudflare Workers FREE plan** (100,000 free requests/day, no credit card required) + **Firebase Spark FREE FCM HTTP v1 API**.

## 2-Minute Setup (100% Free)

1. **Get your Web Push VAPID Key** from Firebase Console:
   - Open `Firebase Console → Project (sni-org-in) → Project Settings → Cloud Messaging → Web Push certificates`.
   - Click **Generate key pair** and copy the public key.
   - Paste it in **SNI Admin → Notifications → Push Settings → VAPID Key** (or set `VITE_FIREBASE_VAPID_KEY` in `.env.local`).

2. **Get a Firebase Service Account JSON** (free):
   - Open `Firebase Console → Project Settings → Service accounts → Generate new private key`.
   - Keep this file private — never commit it to GitHub!

3. **Deploy the Free Cloudflare Worker**:
   ```bash
   cd push-worker
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put FIREBASE_PROJECT_ID     # paste: sni-org-in
   npx wrangler secret put FIREBASE_CLIENT_EMAIL   # paste: client_email from JSON
   npx wrangler secret put FIREBASE_PRIVATE_KEY    # paste: private_key from JSON
   ```

4. **Paste your Worker URL** (e.g. `https://sni-push-dispatcher.<your-name>.workers.dev`) into:
   - **SNI Admin → Notifications → Push Settings → Dispatch Endpoint URL**.

Every phone/PWA that clicks **Allow** will now receive real background push notifications even when the app is completely closed or the phone screen is locked!
