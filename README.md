# Coders of Pune | Tech Events & Opportunities

**Tagline:** *"Pune's Tech Scene. All in One Place."*

A mobile-first, app-like discovery platform for hackathons, developer meetups, technical workshops, AI/ML sessions, conferences, and career opportunities across **Pune and PCMC**.

Built with lightweight **HTML5, CSS3, and Vanilla JavaScript**, powered by a single zero-dependency **Netlify Function** (`netlify/functions/content.mjs`) that reads and writes `/data/events.json` directly in GitHub so every organizer update is **immediately global** for all visitors (including Incognito and mobile devices), with zero external database and zero `localStorage`/cookie data storage.

---

## Key Features

- **Mobile-First App Experience**
  - Fixed bottom navigation bar on mobile (`Discover`, `Calendar`, `Opportunities`, `Community`) with `44px+` touch targets and safe-area spacing.
  - Responsive top navigation bar on desktop (`>= 768px`).
  - Smooth horizontal scroll event collections on mobile and multi-column grids on desktop.
  - Mobile filter bottom sheet on the Explore page.
  - Standard responsive website (no PWA install banner or service worker).
- **Discovery & Search**
  - Homepage with Hero search, `Pune` / `PCMC` / `Online` quick filters, Upcoming Events, and 8 curated sections.
  - Full Explore page (`/events.html`) with search, all 13 categories, date range, location, Online/Offline/Hybrid format, Free/Paid pricing, sorting, and automatic `Asia/Kolkata` separation of Upcoming vs Past Events.
  - Event Details page (`/event.html?id=...`) with `JSON-LD` Event structured data, safe external Registration link, Web Share API (with clipboard fallback), `.ics` calendar file download, and Google Calendar link.
  - Interactive Calendar (`/calendar.html`), Opportunities (`/opportunities.html`), and Community (`/community.html`).
- **Single-Owner Global Admin Panel (`/admin/`)**
  - Discreet `"Organizer Access"` link in the footer (no public signup or login in main navigation).
  - Single owner login (`shravanshidruk1605@gmail.com`).
  - Zero `localStorage`, zero `sessionStorage`, and zero cookies.
  - Full CRUD for **Events**, **Jobs & Opportunities**, and **Community Updates** — every change commits directly to `/data/events.json` in GitHub via `/.netlify/functions/content` and reflects globally across all browsers and Incognito windows immediately.

---

## Netlify Deployment & Global Publishing Setup (1-Time)

1. Connect the GitHub repository (`shravanshidruk16/Coders-Of-Pune-Events`) in **Netlify** with:
   - **Build command:** *(leave empty)*
   - **Publish directory:** `.`
   - **Functions directory:** `netlify/functions` (configured automatically in `netlify.toml`)
2. Create a **Fine-Grained GitHub Personal Access Token**:
   - Go to **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - **Repository access:** Select **Only select repositories** → `shravanshidruk16/Coders-Of-Pune-Events`.
   - **Repository permissions:** Set **Contents** to **Read and write**.
   - Copy the generated token.
3. Add `GITHUB_TOKEN` in **Netlify**:
   - Open your site in **Netlify Dashboard → Site configuration → Environment variables**.
   - Add key `GITHUB_TOKEN` with your token value.
   - Trigger **Deploys → Trigger deploy → Deploy site**.

Once `GITHUB_TOKEN` is set in Netlify, signing into `https://coders-of-pune.netlify.app/admin/` from any browser or device publishes all events, jobs, and updates globally to everyone immediately.
