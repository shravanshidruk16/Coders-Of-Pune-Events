# Coders of Pune | Tech Events & Opportunities

**Tagline:** *"Pune's Tech Scene. All in One Place."*

A mobile-first, app-like discovery platform for hackathons, developer meetups, technical workshops, AI/ML sessions, conferences, and career opportunities across **Pune and PCMC**.

Built with lightweight **HTML5, CSS3, and Vanilla JavaScript** backed by a **Supabase PostgreSQL** database so every organizer update is **immediately global** for all visitors (including Incognito and mobile devices), with zero `localStorage`, zero `sessionStorage`, and zero cookies for data handling.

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
- **Single-Owner Admin Panel (`/admin/`)**
  - Discreet `"Organizer Access"` link in the footer (no public signup or login in main navigation).
  - Single owner login verified via Supabase `SECURITY DEFINER` PostgreSQL RPC functions (`shravanshidruk1605@gmail.com`).
  - Zero `localStorage`, zero `sessionStorage`, and zero cookies.
  - Full global CRUD for **Events**, **Jobs & Opportunities**, and **Community Updates**.

---

## Supabase Database Setup

1. Open your project in **Supabase Dashboard → SQL Editor → New Query**.
2. Paste and run the complete SQL script from `supabase/schema.sql`.
   - Creates `events`, `opportunities`, and `community_updates` tables.
   - Enables Row Level Security (public visitors can only read `status = 'published'` rows).
   - Creates single-owner `SECURITY DEFINER` RPC functions for all admin reads/writes.
3. Open **Supabase Dashboard → Project Settings → API** and copy:
   - **Project URL**
   - **Anon / Publishable Key**
4. Paste them into `assets/js/supabase-config.js`.
5. Deploy to **Netlify** with an empty build command and `.` as the publish directory.
