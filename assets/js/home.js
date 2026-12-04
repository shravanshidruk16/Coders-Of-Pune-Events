/* ==========================================================================
   Coders of Pune — Discover / Homepage Logic
   ========================================================================== */

(function () {
  'use strict';

  const {
    isEventUpcoming,
    isEventThisWeek,
    sortEventsAsc,
    formatDateIST,
    escapeHtml,
    safeHttpUrl,
    icon
  } = window.COPUtils;

  const { renderEventCard, renderOpportunityCard, renderEmptyState } = window.COPLayout;

  function renderEventCollection(containerId, list, emptyConfig) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!list.length) {
      el.innerHTML = renderEmptyState(emptyConfig);
      return;
    }
    el.innerHTML = `<div class="cards-rail">${list.slice(0, 6).map(renderEventCard).join('')}</div>`;
  }

  function renderOpportunitiesSection(list) {
    const el = document.getElementById('section-opportunities');
    if (!el) return;
    if (!list.length) {
      el.innerHTML = renderEmptyState({
        iconName: 'briefcase',
        title: 'No open roles posted yet',
        description:
          'Internships, fresher roles, and AI/ML opportunities curated for Pune & PCMC developers will appear here once published.',
        primaryCta: { label: 'View Opportunities Page', href: '/opportunities.html' },
        secondaryCta: { label: 'Join WhatsApp Alerts', href: 'https://whatsapp.com/channel/0029Vb8958wK5cD6hKdGZV1C' }
      });
      return;
    }
    el.innerHTML = `<div class="cards-rail">${list.slice(0, 6).map(renderOpportunityCard).join('')}</div>`;
  }

  function renderCommunityUpdates(updates) {
    const el = document.getElementById('section-community-updates');
    if (!el) return;

    if (!updates.length) {
      el.innerHTML = `
        <div class="cards-grid" style="grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));">
          <div class="detail-card">
            <span class="badge badge-blue" style="margin-bottom:10px;">Official Network</span>
            <h3 style="margin:0 0 8px; font-size:1.05rem; color:var(--brand-navy);">Be Part of Pune's Developer Community</h3>
            <p style="margin:0 0 14px; font-size:0.88rem; color:var(--text-secondary);">
              Get real-time alerts for hackathons, tech meetups, workshops, and internships across Pune and PCMC directly via our WhatsApp Channel and Telegram group.
            </p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              <a href="https://whatsapp.com/channel/0029Vb8958wK5cD6hKdGZV1C" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
                Join WhatsApp Channel ${icon('externalLink', 14)}
              </a>
              <a href="/community.html" class="btn btn-secondary btn-sm">Explore Community</a>
            </div>
          </div>
          <div class="detail-card">
            <span class="badge badge-navy" style="margin-bottom:10px;">Main Platform</span>
            <h3 style="margin:0 0 8px; font-size:1.05rem; color:var(--brand-navy);">Learn &amp; Build with Coders of Pune</h3>
            <p style="margin:0 0 14px; font-size:0.88rem; color:var(--text-secondary);">
              Explore hands-on learning roadmaps in Python, Data Science, and Agentic AI alongside 500+ student developers and builders in Pune.
            </p>
            <a href="https://coders-of-pune.onrender.com/" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm">
              Visit Coders of Pune ${icon('externalLink', 14)}
            </a>
          </div>
        </div>
      `;
      return;
    }

    el.innerHTML = `
      <div class="cards-grid">
        ${updates
          .slice(0, 3)
          .map((u) => {
            const link = safeHttpUrl(u.linkUrl);
            return `
              <article class="detail-card" style="display:flex; flex-direction:column; gap:10px;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                  <span class="badge badge-blue">${escapeHtml(u.tag || 'Community Update')}</span>
                  <span style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(formatDateIST(u.date || ''))}</span>
                </div>
                <h3 style="margin:0; font-size:1.03rem; color:var(--brand-navy);">${escapeHtml(u.title)}</h3>
                <p style="margin:0; font-size:0.88rem; color:var(--text-secondary); flex:1;">${escapeHtml(u.description)}</p>
                ${
                  link
                    ? `<a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm" style="align-self:flex-start;">
                         Learn More ${icon('externalLink', 14)}
                       </a>`
                    : ''
                }
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  async function init() {
    window.COPLayout.initShell({ activePage: 'discover', activeTab: 'discover' });

    const heroForm = document.getElementById('hero-search-form');
    const heroInput = document.getElementById('hero-search-input');
    if (heroForm && heroInput) {
      heroForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = heroInput.value.trim();
        window.location.href = q ? `/events.html?q=${encodeURIComponent(q)}` : '/events.html';
      });
    }

    const data = await window.COPStore.loadData();
    const events = (data.events || []).filter((e) => e && e.status === 'published');
    const opportunities = (data.opportunities || []).filter((o) => o && o.status === 'published');
    const updates = (data.updates || []).filter((u) => u && u.status === 'published');

    const upcoming = sortEventsAsc(events.filter(isEventUpcoming));

    const featured = upcoming.filter((e) => e.featured);
    const thisWeek = upcoming.filter(isEventThisWeek);
    const hackathons = upcoming.filter((e) =>
      ['Hackathons', 'Coding Competitions'].includes(e.category)
    );
    const workshops = upcoming.filter((e) =>
      ['Workshops', 'Tech Talks', 'AI / ML Events', 'Web Development', 'Cloud & DevOps', 'Cybersecurity', 'Blockchain'].includes(e.category)
    );
    const meetups = upcoming.filter((e) =>
      ['Meetups', 'Conferences', 'Community Events'].includes(e.category)
    );
    const onlineEvents = upcoming.filter((e) => e.mode === 'Online' || e.mode === 'Hybrid' || e.category === 'Webinars');

    renderEventCollection('section-all-upcoming', upcoming, {
      iconName: 'calendar',
      title: 'No upcoming events scheduled yet',
      description: 'New hackathons, meetups, and technical sessions in Pune & PCMC will appear here as soon as published.',
      primaryCta: { label: 'Check Past Events', href: '/events.html?timeframe=past' },
      secondaryCta: { label: 'Join WhatsApp Alerts', href: 'https://whatsapp.com/channel/0029Vb8958wK5cD6hKdGZV1C' }
    });

    renderEventCollection('section-featured', featured, {
      iconName: 'sparkles',
      title: 'No featured events right now',
      description: 'Highlighted Pune & PCMC tech events will appear here when published by the organizer.',
      primaryCta: { label: 'Explore All Events', href: '/events.html' }
    });

    renderEventCollection('section-this-week', thisWeek, {
      iconName: 'calendar',
      title: 'Nothing scheduled for this week yet',
      description: 'Check the full calendar or upcoming categories to see what is lined up next.',
      primaryCta: { label: 'Open Calendar', href: '/calendar.html' }
    });

    renderEventCollection('section-hackathons', hackathons, {
      iconName: 'tag',
      title: 'No upcoming hackathons listed yet',
      description: 'Student hackathons and coding sprints in Pune and PCMC will show up here as soon as announced.',
      primaryCta: { label: 'Browse All Events', href: '/events.html?category=Hackathons' }
    });

    renderEventCollection('section-workshops', workshops, {
      iconName: 'compass',
      title: 'No workshops or technical sessions yet',
      description: 'Hands-on AI/ML, Python, Web, and Cloud sessions will appear here once published.',
      primaryCta: { label: 'Browse Workshops', href: '/events.html?category=Workshops' }
    });

    renderEventCollection('section-meetups', meetups, {
      iconName: 'users',
      title: 'No developer meetups listed yet',
      description: 'Local Pune & PCMC builder meetups and conferences will be listed here.',
      primaryCta: { label: 'Browse Meetups', href: '/events.html?category=Meetups' }
    });

    renderEventCollection('section-online', onlineEvents, {
      iconName: 'globe',
      title: 'No online sessions scheduled yet',
      description: 'Relevant webinars and remote developer sessions for the Pune tech community will appear here.',
      primaryCta: { label: 'Browse Online Events', href: '/events.html?mode=Online' }
    });

    const sortedOpps = [...opportunities].sort((a, b) =>
      String(b.postedDate || b.createdAt || '').localeCompare(String(a.postedDate || a.createdAt || ''))
    );
    renderOpportunitiesSection(sortedOpps);
    renderCommunityUpdates(updates);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
