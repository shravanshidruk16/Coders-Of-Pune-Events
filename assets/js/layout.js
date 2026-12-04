/* ==========================================================================
   Coders of Pune — Shared Shell Layout & Reusable Cards
   ========================================================================== */

(function (global) {
  'use strict';

  const {
    escapeHtml,
    safeHttpUrl,
    formatDateIST,
    formatEventTimeRange,
    isEventUpcoming,
    isDeadlineExpired,
    SOCIAL_LINKS,
    showToast,
    shareItem,
    icon
  } = global.COPUtils;

  function renderHeader(activePage) {
    const header = document.getElementById('site-header');
    if (!header) return;

    const navItems = [
      { id: 'discover', label: 'Discover', href: '/index.html' },
      { id: 'events', label: 'Events', href: '/events.html' },
      { id: 'calendar', label: 'Calendar', href: '/calendar.html' },
      { id: 'opportunities', label: 'Opportunities', href: '/opportunities.html' },
      { id: 'community', label: 'Community', href: '/community.html' }
    ];

    header.innerHTML = `
      <div class="container header-inner">
        <a href="/index.html" class="brand-link" aria-label="Coders of Pune Events Home">
          <img src="/assets/images/logo.png" alt="Coders of Pune Logo" class="brand-logo" width="38" height="38" />
          <div class="brand-text-group">
            <span class="brand-name">Coders<span>Of</span>Pune</span>
            <span class="brand-badge">Events</span>
          </div>
        </a>

        <nav class="desktop-nav" aria-label="Primary Navigation">
          ${navItems
            .map(
              (item) => `
              <a href="${item.href}" class="desktop-nav-link ${activePage === item.id ? 'active' : ''}">
                ${escapeHtml(item.label)}
              </a>`
            )
            .join('')}
        </nav>

        <div class="header-actions">
          <button type="button" class="icon-btn header-search-mobile" data-open-quick-search aria-label="Search events and opportunities">
            ${icon('search', 18)}
          </button>
          <button type="button" class="icon-btn has-label header-search-desktop" data-open-quick-search aria-label="Search events and opportunities">
            ${icon('search', 16)}
            <span>Search</span>
          </button>
        </div>
      </div>
    `;
  }

  function renderBottomNav(activeTab) {
    const nav = document.getElementById('mobile-bottom-nav');
    if (!nav) return;

    const tabs = [
      { id: 'discover', label: 'Discover', href: '/index.html', iconName: 'compass' },
      { id: 'calendar', label: 'Calendar', href: '/calendar.html', iconName: 'calendar' },
      { id: 'opportunities', label: 'Opportunities', href: '/opportunities.html', iconName: 'briefcase' },
      { id: 'community', label: 'Community', href: '/community.html', iconName: 'users' }
    ];

    nav.innerHTML = tabs
      .map(
        (t) => `
        <a href="${t.href}" class="bottom-nav-item ${activeTab === t.id ? 'active' : ''}" aria-current="${activeTab === t.id ? 'page' : 'false'}">
          <span class="bottom-nav-icon-wrap">${icon(t.iconName, 20)}</span>
          <span>${escapeHtml(t.label)}</span>
        </a>`
      )
      .join('');
  }

  function renderFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;

    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand-link" style="margin-bottom: 12px;">
              <img src="/assets/images/logo.png" alt="Coders of Pune" class="brand-logo" width="36" height="36" />
              <span class="brand-name" style="color:#ffffff;">Coders<span style="color:#60a5fa;">Of</span>Pune</span>
            </div>
            <p style="margin:0 0 8px; font-size:0.9rem; color:#cbd5e1; max-width:340px;">
              Pune's Tech Scene. All in One Place.
            </p>
            <p style="margin:0; font-size:0.84rem; color:#94a3b8; max-width:360px;">
              Centralised tech events, hackathons, workshops, developer meetups, and career opportunities for Pune and PCMC.
            </p>
          </div>

          <div>
            <h3 class="footer-title">Explore</h3>
            <ul class="footer-links">
              <li><a href="/index.html">Discover</a></li>
              <li><a href="/events.html">All Tech Events</a></li>
              <li><a href="/calendar.html">Event Calendar</a></li>
              <li><a href="/opportunities.html">Jobs &amp; Internships</a></li>
              <li><a href="/community.html">About Community</a></li>
              <li><a href="https://coders-of-pune.onrender.com/" target="_blank" rel="noopener noreferrer">Main Coders of Pune Site ${icon('externalLink', 13)}</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-title">Connect With Us</h3>
            <ul class="footer-links">
              ${SOCIAL_LINKS.map(
                (s) => `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)} ${icon('externalLink', 13)}</a></li>`
              ).join('')}
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <div>&copy; ${new Date().getFullYear()} Coders of Pune. Empowering Pune &amp; PCMC's Developer Ecosystem.</div>
          <a href="/admin/" class="organizer-access-link" aria-label="Organizer Access">
            ${icon('lock', 13)}
            <span>Organizer Access</span>
          </a>
        </div>
      </div>
    `;
  }

  function initQuickSearchModal() {
    if (document.getElementById('quick-search-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'quick-search-modal';
    modal.className = 'modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Search events and opportunities');
    modal.innerHTML = `
      <div class="modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">Search Pune's Tech Scene</h2>
          <button type="button" class="icon-btn" data-close-quick-search aria-label="Close search">
            ${icon('x', 18)}
          </button>
        </div>
        <div class="modal-body">
          <form id="quick-search-form" class="form-grid" autocomplete="off">
            <div class="search-box">
              ${icon('search', 18)}
              <input id="quick-search-input" type="search" placeholder="Search hackathons, AI meetups, internships..." />
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary" style="flex:1;">Search Events</button>
              <button type="button" id="quick-search-opps-btn" class="btn btn-secondary" style="flex:1;">Search Opportunities</button>
            </div>
          </form>
          <div style="margin-top:16px;">
            <div style="font-size:0.78rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.04em; margin-bottom:8px;">Popular Shortcuts</div>
            <div class="chip-rail" style="flex-wrap:wrap; overflow:visible;">
              <a href="/events.html?category=Hackathons" class="chip">Hackathons</a>
              <a href="/events.html?category=AI%20%2F%20ML%20Events" class="chip">AI / ML</a>
              <a href="/events.html?category=Meetups" class="chip">Meetups</a>
              <a href="/events.html?location=Pune" class="chip">Pune</a>
              <a href="/events.html?location=PCMC" class="chip">PCMC</a>
              <a href="/events.html?mode=Online" class="chip">Online</a>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const input = modal.querySelector('#quick-search-input');
    const close = () => modal.classList.remove('open');

    document.querySelectorAll('[data-open-quick-search]').forEach((btn) => {
      btn.addEventListener('click', () => {
        modal.classList.add('open');
        setTimeout(() => input.focus(), 60);
      });
    });

    modal.querySelector('[data-close-quick-search]').addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('open')) close();
    });

    modal.querySelector('#quick-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      window.location.href = q ? `/events.html?q=${encodeURIComponent(q)}` : '/events.html';
    });

    modal.querySelector('#quick-search-opps-btn').addEventListener('click', () => {
      const q = input.value.trim();
      window.location.href = q ? `/opportunities.html?q=${encodeURIComponent(q)}` : '/opportunities.html';
    });
  }

  /* ---- Reusable Event Card ---- */
  function renderEventCard(ev) {
    const posterUrl = safeHttpUrl(ev.posterUrl);
    const saved = global.COPStore.isEventSaved(ev.id);
    const upcoming = isEventUpcoming(ev);
    const detailHref = `/event.html?id=${encodeURIComponent(ev.id)}`;

    const modeBadgeClass =
      ev.mode === 'Online' ? 'badge-blue' : ev.mode === 'Hybrid' ? 'badge-amber' : 'badge-navy';
    const costLabel = ev.isPaid ? (ev.price ? `₹${ev.price}` : 'Paid') : 'Free';
    const costBadgeClass = ev.isPaid ? 'badge-amber' : 'badge-green';

    return `
      <article class="event-card">
        <a href="${detailHref}" class="event-card-media" aria-label="${escapeHtml(ev.title)}">
          ${
            posterUrl
              ? `<img src="${escapeHtml(posterUrl)}" alt="${escapeHtml(ev.title)}" class="event-card-img" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                 <div class="event-poster-fallback" style="display:none;">
                   <span class="event-poster-fallback-cat">${escapeHtml(ev.category || 'Tech Event')}</span>
                   <span class="event-poster-fallback-title">${escapeHtml(ev.title)}</span>
                 </div>`
              : `<div class="event-poster-fallback">
                   <span class="event-poster-fallback-cat">${escapeHtml(ev.category || 'Tech Event')}</span>
                   <span class="event-poster-fallback-title">${escapeHtml(ev.title)}</span>
                 </div>`
          }
          <div class="event-card-overlay-badges">
            <div class="event-card-overlay-left">
              <span class="badge ${modeBadgeClass}" style="background:rgba(255,255,255,0.94);">${escapeHtml(ev.mode || 'Offline')}</span>
              <span class="badge ${costBadgeClass}" style="background:rgba(255,255,255,0.94);">${escapeHtml(costLabel)}</span>
            </div>
            <button type="button" class="save-bookmark-btn ${saved ? 'saved' : ''}" data-save-event="${escapeHtml(ev.id)}" aria-label="${saved ? 'Remove saved event' : 'Save event'}" title="${saved ? 'Saved' : 'Save event'}">
              ${icon('bookmark', 16)}
            </button>
          </div>
        </a>

        <div class="event-card-body">
          <div class="event-card-meta-top">
            <span class="badge badge-blue">${escapeHtml(ev.category || 'Community Events')}</span>
            ${!upcoming ? '<span class="badge badge-neutral">Past Event</span>' : ev.featured ? '<span class="badge badge-amber">Featured</span>' : ''}
          </div>

          <a href="${detailHref}">
            <h3 class="event-card-title">${escapeHtml(ev.title)}</h3>
          </a>

          <div class="event-card-info">
            <div class="event-info-row">
              ${icon('calendar', 15)}
              <span>${escapeHtml(formatDateIST(ev.date))}</span>
            </div>
            <div class="event-info-row">
              ${icon('clock', 15)}
              <span>${escapeHtml(formatEventTimeRange(ev))}</span>
            </div>
            <div class="event-info-row">
              ${icon(ev.mode === 'Online' ? 'globe' : 'mapPin', 15)}
              <span>${escapeHtml(ev.location || (ev.mode === 'Online' ? 'Online' : 'Pune'))}</span>
            </div>
          </div>

          <div class="event-card-footer">
            <span class="event-organizer">By ${escapeHtml(ev.organizer || 'Coders of Pune')}</span>
            <a href="${detailHref}" class="btn btn-soft btn-sm">View Details</a>
          </div>
        </div>
      </article>
    `;
  }

  /* ---- Reusable Opportunity Card ---- */
  function renderOpportunityCard(opp) {
    const applyUrl = safeHttpUrl(opp.applicationUrl);
    const expired = isDeadlineExpired(opp.deadline);
    const initial = (opp.company || 'C').trim().charAt(0).toUpperCase();
    const modeClass =
      opp.workMode === 'Remote' ? 'badge-green' : opp.workMode === 'Hybrid' ? 'badge-amber' : 'badge-blue';

    return `
      <article class="opportunity-card">
        <div class="opp-header">
          <div class="opp-company-avatar" aria-hidden="true">${escapeHtml(initial)}</div>
          <div class="opp-title-wrap">
            <h3 class="opp-title">${escapeHtml(opp.title)}</h3>
            <p class="opp-company">${escapeHtml(opp.company || 'Partner Organisation')}</p>
          </div>
          <span class="badge ${modeClass}">${escapeHtml(opp.workMode || 'Onsite')}</span>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:6px;">
          <span class="badge badge-navy">${escapeHtml(opp.category || 'Opportunities')}</span>
          ${expired ? '<span class="badge badge-red">Deadline Passed</span>' : ''}
        </div>

        <p class="opp-desc">${escapeHtml(opp.description || '')}</p>

        <div class="opp-meta-grid">
          <div class="opp-meta-item">
            ${icon('mapPin', 14)}
            <span>${escapeHtml(opp.location || 'Pune')}</span>
          </div>
          <div class="opp-meta-item">
            ${icon('users', 14)}
            <span>${escapeHtml(opp.eligibility || 'Students & Freshers')}</span>
          </div>
          <div class="opp-meta-item">
            ${icon('clock', 14)}
            <span>${opp.deadline ? 'Apply by ' + escapeHtml(formatDateIST(opp.deadline, { day: 'numeric', month: 'short', year: 'numeric' })) : 'Open until filled'}</span>
          </div>
          <div class="opp-meta-item">
            ${icon('calendar', 14)}
            <span>${opp.postedDate ? 'Posted ' + escapeHtml(formatDateIST(opp.postedDate, { day: 'numeric', month: 'short' })) : 'Recently posted'}</span>
          </div>
        </div>

        <div class="opp-footer">
          <button type="button" class="btn btn-secondary btn-sm" data-share-opp="${escapeHtml(opp.id)}" data-share-title="${escapeHtml(opp.title + ' at ' + (opp.company || ''))}" aria-label="Share opportunity">
            ${icon('share', 15)}
            <span>Share</span>
          </button>
          ${
            applyUrl
              ? `<a href="${escapeHtml(applyUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="flex:1;">
                   <span>Apply Now</span>
                   ${icon('externalLink', 14)}
                 </a>`
              : `<button type="button" class="btn btn-secondary btn-sm" disabled style="flex:1;">Link Unavailable</button>`
          }
        </div>
      </article>
    `;
  }

  function renderEmptyState({ iconName = 'calendar', title, description, primaryCta, secondaryCta }) {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${icon(iconName, 22)}</div>
        <h3 class="empty-state-title">${escapeHtml(title)}</h3>
        <p class="empty-state-desc">${escapeHtml(description)}</p>
        ${
          primaryCta || secondaryCta
            ? `<div class="empty-state-actions">
                 ${primaryCta ? `<a href="${escapeHtml(primaryCta.href)}" class="btn btn-primary btn-sm">${escapeHtml(primaryCta.label)}</a>` : ''}
                 ${secondaryCta ? `<a href="${escapeHtml(secondaryCta.href)}" class="btn btn-secondary btn-sm">${escapeHtml(secondaryCta.label)}</a>` : ''}
               </div>`
            : ''
        }
      </div>
    `;
  }

  function bindGlobalCardInteractions() {
    document.addEventListener('click', (e) => {
      const saveBtn = e.target.closest('[data-save-event]');
      if (saveBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = saveBtn.getAttribute('data-save-event');
        const nowSaved = global.COPStore.toggleSaveEvent(id);
        saveBtn.classList.toggle('saved', nowSaved);
        saveBtn.setAttribute('aria-label', nowSaved ? 'Remove saved event' : 'Save event');
        showToast(nowSaved ? 'Event bookmarked for this view' : 'Removed from bookmarks');
        return;
      }

      const shareOppBtn = e.target.closest('[data-share-opp]');
      if (shareOppBtn) {
        e.preventDefault();
        const title = shareOppBtn.getAttribute('data-share-title') || 'Tech Opportunity on Coders of Pune';
        shareItem({
          title,
          text: `${title} — found on Coders of Pune`,
          url: window.location.origin + '/opportunities.html'
        });
      }
    });
  }

  function initShell({ activePage, activeTab }) {
    renderHeader(activePage);
    renderBottomNav(activeTab || activePage);
    renderFooter();
    initQuickSearchModal();
    bindGlobalCardInteractions();
  }

  global.COPLayout = {
    initShell,
    renderEventCard,
    renderOpportunityCard,
    renderEmptyState
  };
})(window);
