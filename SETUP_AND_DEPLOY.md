# Setup & Deployment Guide (Steps 3 & 4)

## 1. Fill in Remaining Details in `index.html`
Before deploying, replace these placeholders in `index.html`:
- `[DATE]` — Event date
- `[LAST DATE]` — Registration closing date
- `[COORDINATOR]` — Coordinator name
- `[PHONE]` — Coordinator phone number

---

## 2. Connect Google Sheet via Apps Script (Step 3)
1. Create a new **Google Sheet** (keep it **private** to organisers—never share it publicly).
2. In the Sheet, click **Extensions → Apps Script**.
3. Delete any starter code in `Code.gs`, paste the entire contents of `Code.gs` from this folder, and save.
4. Click **Deploy → New deployment**:
   - **Select type:** Web app
   - **Execute as:** Me
   - **Who has access:** Anyone
5. Click **Deploy**, authorize when prompted, and copy the **Web app URL**.
6. Open `script.js` and paste that URL into `APPS_SCRIPT_URL`:
   ```js
   const APPS_SCRIPT_URL = "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec";
   ```

> **How duplicate PRN rejection works:** `Code.gs` uses `LockService` to prevent race conditions and checks every submitted PRN (`2126PMIM1039` format) against all 4 member PRN columns in the `Registrations` tab. The site shows a success message only after the Sheet confirms the row was saved.

---

## 3. Test on a Phone & Deploy (Step 4)

### Option A: Deploy to GitHub Pages
1. Push `index.html`, `styles.css`, and `script.js` to a GitHub repository.
   *(Do not commit sensitive Sheet links; `Code.gs` stays in your Apps Script project.)*
2. Go to **Settings → Pages → Build and deployment**:
   - **Source:** Deploy from a branch
   - **Branch:** `main` / `/ (root)`
3. Open the published `https://<username>.github.io/<repo>/` URL on your phone.

### Option B: Deploy to Vercel
1. Install Vercel CLI (`npm i -g vercel`) or import your GitHub repo at [vercel.com/new](https://vercel.com/new).
2. Run `vercel --prod` in this folder (framework preset: **Other** / static site).
3. Open the live `.vercel.app` URL on your phone.

### Phone Test Checklist
- Tap **Register** from the top bar (1 tap).
- Toggle Light / Dark theme.
- Test submitting with a duplicate PRN (verify rejection message) and with a fresh 3-member or 4-member team (verify row appears in the private Google Sheet).
