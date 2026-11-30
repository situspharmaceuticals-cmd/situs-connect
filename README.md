# Situs Pharma — B2B Pharmaceutical Ordering & Field Force Web App

A mobile- and tablet-first Progressive Web App (PWA) for **Situs Pharma** featuring B2B ordering, 31 therapeutic specialities, 45+ dosage form filters, Visual Aid presentation mode, A4 PDF Reminder Cards & Certificate generators, Doctors Directory with Map Pinning, Digital Visiting Cards, Field Visit Logging, Payment QR, and a built-in **App Customizer Studio**.

---

## Key Architecture Highlights

- **Zero-Build Deployment**: Built with clean, standard HTML5, CSS3, and ES6 Modules (`import`/`export`) — requires **no Node build step**, so pushing to GitHub and pulling into Hostinger `public_html` works immediately.
- **Phone & Tablet Responsive + PWA**:
  - Mobile portrait/landscape (`360px–767px`): Native app shell with sticky blue header, 2-column product grid, 3-column grids, bottom sheets, and 6-tab bottom navigation.
  - Tablet (`768px–1280px+`): Adaptive 3–4 column product grid, 5–6 column speciality grid, centered tablet navigation dock, side-by-side About/QR view, and Fullscreen Tablet Visual Aid Presentation mode.
  - Offline-ready via `manifest.webmanifest` and `sw.js` ("Add to Home Screen" on Android & iOS).
- **100% Customizable**:
  1. **In-App Customizer Studio**: Open **Profile Icon → Customize App (Admin Studio)** (or **About → Open App Customizer Studio**) to visually customize brand name, logo, colors, corner radius, navigation labels, hero banners, products, divisions, manufacturers, company overview, CEO card, and UPI Payment QR.
  2. **Export to GitHub**: Click **Download `site-config.js` for GitHub** inside the Customizer Studio and replace `config/site-config.js` in your repository so changes apply globally for all users.

---

## Deploying with GitHub + Hostinger

### Option 1: Hostinger hPanel Built-in Git Auto-Deploy (Recommended)
1. Push this entire folder to a **GitHub** repository (`main` branch).
2. Log in to **Hostinger hPanel** → **Websites** → **Manage** → **Advanced → Git**.
3. Connect your GitHub repository, set branch to `main`, and leave Install Path empty (`public_html`).
4. Click **Deploy** (and copy the Webhook URL to GitHub **Settings → Webhooks** for automatic updates on every `git push`).

### Option 2: GitHub Actions FTPS Deploy
1. In your GitHub repository, go to **Settings → Secrets and variables → Actions**.
2. Add secrets from your Hostinger **Files → FTP Accounts**:
   - `FTP_SERVER` (e.g. `ftp.yourdomain.com` or server IP)
   - `FTP_USERNAME`
   - `FTP_PASSWORD`
3. Every push to `main` automatically deploys via `.github/workflows/deploy-hostinger.yml`.
