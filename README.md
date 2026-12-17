# IMTech Mini Conference · Sanjivani University

Official one-page information and team registration site for the **IMTech Mini Conference** at **Sanjivani University** (compulsory for **FY I.M.Tech** students, teams of **3–4**).

## Features

- **Apple-Inspired Liquid Glass UI:** Frosted glass cards (`blur(24px)`, `saturate(180%)`), pill buttons, specular pointer sheen, and subtle 3D animations (rotating 3D hero cube, orbital rings, floating track chips, and card tilt).
- **Dark & Light Themes:** Defaults to Dark mode (`#000000` / `#4DA3FF`), with a one-tap toggle to Light mode (`#F5F3EE` / `#0066CC`).
- **Complete Conference Info:** Hero with event date & day-of venue reveal note, 3 tracks (**AI / ML**, **Web / App**, **Open Innovation**), rules & 100-point judging rubric, schedule timeline, reviewers/prizes notice, and coordinator contact.
- **Smart Team Registration Form:**
  - Fixed `FY I.M.Tech` class field (`readonly`).
  - Auto-syncs **Leader name** to **Member 1**.
  - Enforces **3–4 members** via a toggleable 4th member row.
  - Validates 12-character **PRN format** (e.g. `2126PMIM1039`, `2126PMIM1057`), blocks duplicate PRNs within the same team, checks 10-digit phone numbers, and enforces the 150-word abstract limit.
- **Private Google Sheet Backend:** `Code.gs` (Google Apps Script) uses `LockService` to save registrations to a private organiser Sheet and rejects any PRN already registered in another team.

## Project Structure

- `index.html` — One-page semantic HTML structure
- `styles.css` — Mobile-first Liquid Glass styles, 3D animations, and Dark/Light theme variables
- `script.js` — Theme toggle, 3D tilt/sheen, scroll-reveal, form validation, and Apps Script submission
- `Code.gs` — Google Apps Script Web App backend for private Google Sheets
- `SETUP_AND_DEPLOY.md` — Step-by-step Google Sheet, phone testing, and GitHub Pages / Vercel deployment guide

## Quick Setup & Deployment

1. Replace `[DATE]`, `[LAST DATE]`, `[COORDINATOR]`, and `[PHONE]` in `index.html`.
2. Deploy `Code.gs` as a Google Apps Script Web App linked to your private Google Sheet and paste the URL into `APPS_SCRIPT_URL` in `script.js` (see `SETUP_AND_DEPLOY.md`).
3. Deploy `index.html`, `styles.css`, and `script.js` using **GitHub Pages** or **Vercel**.

## Privacy

All team registrations are stored in a **private Google Sheet** accessible only to conference organisers. No registration data is exposed on the public site.
