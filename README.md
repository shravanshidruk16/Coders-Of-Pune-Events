# Coders of Pune | Tech Events & Opportunities

**Tagline:** *"Pune's Tech Scene. All in One Place."*

A mobile-first, app-like static discovery platform for hackathons, developer meetups, technical workshops, AI/ML sessions, conferences, and career opportunities across **Pune and PCMC**.

Built as a lightweight, zero-framework, zero-database static website (`HTML5` + `CSS3` + `Vanilla JavaScript`) ready for instant deployment on **Netlify** (`https://coders-of-pune.netlify.app/`).

---

## Key Features

- **Mobile-First App Experience**
  - Fixed bottom navigation bar on mobile (`Discover`, `Calendar`, `Opportunities`, `Community`) with `44px+` touch targets and safe-area spacing.
  - Responsive top navigation bar on desktop (`>= 768px`).
  - Smooth horizontal scroll event collections on mobile and multi-column grids on desktop.
  - Mobile filter bottom sheet on the Explore page.
  - Standard responsive website (no PWA install banner or service worker).
- **Discovery & Search**
  - Homepage with Hero search, `Pune` / `PCMC` / `Online` quick filters, and 8 curated sections (*Featured Events*, *Happening This Week*, *Upcoming Hackathons*, *Workshops & Technical Sessions*, *Developer Meetups*, *Online Events*, *Jobs & Internships*, *Community Updates*).
  - Full Explore page (`/events.html`) with search, all 13 categories, date range, location, Online/Offline/Hybrid format, Free/Paid pricing, Upcoming vs Past separation (`Asia/Kolkata` timezone), and sorting.
  - Dedicated Event Details page (`/event.html?id=...`) with `JSON-LD` Event structured data, safe external Registration link, Web Share API (with clipboard fallback), `.ics` calendar file download, and Google Calendar link.
  - Interactive Calendar page (`/calendar.html`) with month grid, date selection, and `Upcoming` / `Today` / `This Week` / `This Month` views.
  - Opportunities page (`/opportunities.html`) for internships, fresher jobs, software engineering, AI/ML, remote roles, hackathons, and scholarships.
  - Community page (`/community.html`) showcasing Coders of Pune's mission and official social channels (WhatsApp Channel, Telegram, LinkedIn, Instagram, GitHub, YouTube).
- **Single-Owner Admin Panel (`/admin/`)**
  - Discreet `"Organizer Access"` link in the footer (no public signup or login in main navigation).
  - Single owner authentication (`assets/js/admin-auth.js`).
  - Full CRUD for **Events** (Hackathons, Workshops, Meetups, etc.), **Jobs & Opportunities**, and **Community Updates**, including Draft / Published status, Featured toggle, and delete confirmation dialog.
  - Built-in **Export / Import `events.json`** workflow to update `/data/events.json` cleanly with zero external database or serverless functions.

---

## Project Structure

```text
/
  index.html               # Discover / Homepage
  events.html              # Explore / All Events with filters & sorting
  event.html               # Event Detail page
  calendar.html            # Monthly Calendar & chronological timeline
  opportunities.html       # Jobs, Internships & Programs
  community.html           # Coders of Pune Community & Social Links
  netlify.toml             # Netlify static hosting & clean URL redirects
  README.md

  /admin
    index.html             # Single-owner login page
    dashboard.html         # Owner CRUD dashboard

  /assets
    /css
      styles.css           # Mobile-first design system
    /images
      logo.png             # Official Coders of Pune logo
    /js
      utils.js             # IST helpers, SVG icons, sharing, .ics export
      store.js             # Static events.json loader + local admin sync
      layout.js            # Header, mobile bottom nav, footer, card renderers
      home.js              # Homepage controller
      events.js            # Explore & filters controller
      event-detail.js      # Event details & JSON-LD controller
      calendar.js          # Calendar view controller
      opportunities.js     # Opportunities page controller
      community.js         # Community page controller
      admin-auth.js        # Single-owner authentication guard
      admin-dashboard.js   # Admin CRUD & JSON export/import controller

  /data
    events.json            # Single source of truth for published public content
```

---

## Local Development

Run any static file server from the project root (required so `fetch('/data/events.json')` works):

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

---

## Deploying to Netlify

1. Push this repository to **GitHub**.
2. Log in to **Netlify** → **Add new site** → **Import an existing project**.
3. Select your GitHub repository.
4. Configure build settings:
   - **Build command:** *(leave empty)*
   - **Publish directory:** `.`
5. Click **Deploy site**. Netlify reads `netlify.toml` automatically for clean routes (`/events`, `/calendar`, `/opportunities`, `/community`, `/admin`) and security headers.

---

## Managing & Publishing Content (Admin Guide)

1. Scroll to the footer on any page and click **Organizer Access** (or visit `/admin/`).
2. Sign in with your organizer credentials (`shravanshidruk1605@gmail.com`).
3. Create, edit, publish/unpublish, or delete **Events**, **Opportunities**, and **Community Updates**.
4. Changes take effect immediately in your browser for previewing and testing.
5. To publish updates for **all public visitors** on Netlify:
   - Click **Download `events.json`** in the Admin Dashboard (or go to the **Export / Publish JSON** tab).
   - Replace `/data/events.json` in your GitHub repository and push.
   - Netlify automatically redeploys the static site in seconds.
