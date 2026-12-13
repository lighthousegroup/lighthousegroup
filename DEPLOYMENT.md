# Lighthouse Group — GitHub, Firebase & Cloudflare Pages Deployment Guide

This application runs directly as a static Vite React SPA backed by **Firebase Authentication (Google Sign-In)**, **Cloud Firestore**, and **Firebase Storage** — no Node backend is required on Cloudflare Pages.

## 1. Push to GitHub
Push this repository to your GitHub account. `firebase-applet-config.json`, `public/_redirects`, and `wrangler.toml` are already configured for Cloudflare Pages.

## 2. Deploy via Cloudflare Pages (Connected to GitHub)
1. Open the **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select your GitHub repository.
3. Use these exact build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. *(Optional)* Add environment variables under **Settings → Environment Variables**:
   - `VITE_ENABLE_RENTAL_LISTINGS`: `"true"` or `"false"`
   - `VITE_FIREBASE_*` overrides if switching to a separate Firebase project.
5. Click **Save and Deploy**. Every push to your GitHub branch will automatically build and deploy to Cloudflare Pages, and SPA routes (`/properties`, `/sell`, `/account`, `/admin`, `/agent`) resolve via `public/_redirects`.

## 3. Allowlist Your Cloudflare Domain in Firebase Auth
After your first Cloudflare Pages deployment (e.g. `https://lighthouse-group.pages.dev` or a custom domain):
1. Open [Firebase Console](https://console.firebase.google.com/project/gen-lang-client-0491118524/authentication/settings).
2. Go to **Authentication → Settings → Authorized domains → Add domain**.
3. Add your `*.pages.dev` domain (and custom domain if configured) so Google Sign-In works seamlessly in production.

## 4. Admin & Agent Access
- **Primary Admin**: Sign in with Google at `/admin` using `lighthousegroup27@gmail.com` to add/remove properties, review seller submissions, and manage advisors.
- **Additional Admins**: Add a document at `/admins/{uid}` (`{ email, createdAt }`) in Firestore for additional admin UIDs.
- **Advisors / Agents**: Add an advisor's Google email in the Admin Dashboard (`/admin` → Agents) so they can sign in with Google at `/agent`.

## 5. Local Development
1. Install dependencies: `npm install`
2. Run locally on port 3000: `npm run dev`
3. Run production build check: `npm run build`
