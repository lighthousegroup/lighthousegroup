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

## 3. Enable Sign-In Providers & Allowlist Domain in Firebase Auth
1. Open [Firebase Console → Authentication → Sign-in method](https://console.firebase.google.com/project/gen-lang-client-0491118524/authentication/providers) and ensure these providers are **Enabled**:
   - **Google** (for customer & advisor Gmail/Google sign-in and registration)
   - **Phone** (for customer mobile number OTP sign-in and registration)
   - **Email/Password** (used internally by Lighthouse Group's assigned Admin username login)
2. Go to **Authentication → Settings → Authorized domains → Add domain** and add your `*.pages.dev` domain (and custom domain if configured).

## 4. Admin & Agent Access
- **Allowlisted Admin Emails**: `eshaan@xcomm.in` and `ashwin@xcomm.in` are pre-authorized in `firestore.rules` for Email/Password sign-in at `/admin` (their `admins/{uid}` record is created automatically on first sign-in). Create their passwords in **Firebase Console → Authentication → Users** (ensure **Email/Password** is enabled).
- **Additional Team Admins**: For any additional email outside the allowlist, either add them in Firebase Authentication → Users and create an `admins/{User UID}` doc in Firestore (`ai-studio-lighthouse-30338469-700e-4795-8c4e-c690ab2bc282`), or assign a username via **Admin Access → Assign Username** inside `/admin`.
- **Advisors / Agents**: Add an advisor's Google email in the Admin Dashboard (`/admin` → Agents) so they can sign in at `/agent`.

## 5. Local Development
1. Install dependencies: `npm install`
2. Run locally on port 3000: `npm run dev`
3. Run production build check: `npm run build`
