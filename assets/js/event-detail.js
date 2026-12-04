/* ==========================================================================
   Coders of Pune — Event Detail Page Logic
   ========================================================================== */

(function () {
  'use strict';

  const {
    escapeHtml,
    safeHttpUrl,
    formatDateIST,
    formatEventTimeRange,
    isEventUpcoming,
    isDeadlineExpired,
    parseISTDateTime,
    shareItem,
    downloadICS,
    getGoogleCalendarUrl,
    showToast,
    icon
  } = window.COPUtils;

  const { renderEmptyState } = window.COPLayout;

  function injectStructuredData(ev) {
    const existing = document.getElementById('event-json-ld');
    if (existing) existing.remove();

    const startDt = parseISTDateTime(ev.date, ev.startTime || '10:00');
    const endDt = parseISTDateTime(ev.date, ev.endTime || '18:00');
    const regUrl = safeHttpUrl(ev.registrationUrl);
    const posterUrl = safeHttpUrl(ev.posterUrl);

    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: ev.title,
      description: ev.shortDescription || ev.fullDescription || '',
      startDate: startDt ? startDt.toISOString() : ev.date,
      endDate: endDt ? endDt.toISOString() : ev.date,
      eventAttendanceMode:
        ev.mode === 'Online'
          ? 'https://schema.org/OnlineEventAttendanceMode'
          : ev.mode === 'Hybrid'
          ? 'https://schema.org/MixedEventAttendanceMode'
          : 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      location:
        ev.mode === 'Online'
          ? { '@type': 'VirtualLocation', url: regUrl || window.location.href }
          : {
              '@type': 'Place',
              name: ev.venueAddress || ev.location || 'Pune',
              address: {
                '@type': 'PostalAddress',
                addressLocality: ev.location || 'Pune',
                addressRegion: 'MH',
                addressCountry: 'IN'
              }
            },
      organizer: {
        '@type': 'Organization',
        name: ev.organizer || 'Coders of Pune'
      },
      offers: {
        '@type': 'Offer',
        price: ev.isPaid ? String(ev.price || '0') : '0',
        priceCurrency: 'INR',
        url: regUrl || window.location.href
      }
    };
    if (posterUrl) ld.image = [posterUrl];

    const script = document.createElement('script');
    script.id = 'event-json-ld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }

  async function init() {
    window.COPLayout.initShell({ activePage: 'events', activeTab: 'discover' });

    const container = document.getElementById('event-detail-container');
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const eventId = params.get('id');

    if (!eventId) {
      container.innerHTML = renderEmptyState({
        iconName: 'calendar',
        title: 'No event selected',
        description: 'Choose an event from Discover or All Events to inspect its complete schedule and registration details.',
        primaryCta: { label: 'Browse All Events', href: '/events.html' },
        secondaryCta: { label: 'Back to Discover', href: '/index.html' }
      });
      return;
    }

    const events = await window.COPStore.getPublishedEvents();
    const ev = events.find((item) => item.id === eventId);

    if (!ev) {
      container.innerHTML = renderEmptyState({
        iconName: 'calendar',
        title: 'Event not found or unpublished',
        description: 'This event may have been removed or is no longer publicly available.',
        primaryCta: { label: 'Explore Upcoming Events', href: '/events.html' },
        secondaryCta: { label: 'Go Home', href: '/index.html' }
      });
      return;
    }

    document.title = `${ev.title} | Coders of Pune Events`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', ev.shortDescription || ev.title);
    injectStructuredData(ev);

    const posterUrl = safeHttpUrl(ev.posterUrl);
    const regUrl = safeHttpUrl(ev.registrationUrl);
    const upcoming = isEventUpcoming(ev);
    const deadlinePassed = isDeadlineExpired(ev.registrationDeadline);
    const saved = window.COPStore.isEventSaved(ev.id);
    const costText = ev.isPaid ? (ev.price ? `₹${ev.price}` : 'Paid') : 'Free Entry';
    const tags = Array.isArray(ev.tags) ? ev.tags.filter(Boolean) : [];

    container.innerHTML = `
      <div class="detail-breadcrumb">
        <a href="/events.html">${icon('arrowLeft', 15)} Back to All Events</a>
        <span>/</span>
        <span>${escapeHtml(ev.category || 'Event')}</span>
      </div>

      <div class="detail-layout">
        <div>
          <div class="detail-cover">
            ${
              posterUrl
                ? `<img src="${escapeHtml(posterUrl)}" alt="${escapeHtml(ev.title)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                   <div class="event-poster-fallback" style="display:none; padding:28px;">
                     <span class="event-poster-fallback-cat">${escapeHtml(ev.category || 'Tech Event')}</span>
                     <span class="event-poster-fallback-title" style="font-size:1.55rem;">${escapeHtml(ev.title)}</span>
                   </div>`
                : `<div class="event-poster-fallback" style="padding:28px;">
                     <span class="event-poster-fallback-cat">${escapeHtml(ev.category || 'Tech Event')}</span>
                     <span class="event-poster-fallback-title" style="font-size:1.55rem;">${escapeHtml(ev.title)}</span>
                   </div>`
            }
          </div>

          <article class="detail-card">
            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
              <span class="badge badge-blue">${escapeHtml(ev.category || 'Community Events')}</span>
              <span class="badge ${ev.mode === 'Online' ? 'badge-blue' : ev.mode === 'Hybrid' ? 'badge-amber' : 'badge-navy'}">${escapeHtml(ev.mode || 'Offline')}</span>
              <span class="badge ${ev.isPaid ? 'badge-amber' : 'badge-green'}">${escapeHtml(costText)}</span>
              ${!upcoming ? '<span class="badge badge-neutral">Past Event</span>' : ''}
            </div>

            <h1 class="detail-title">${escapeHtml(ev.title)}</h1>

            ${
              ev.shortDescription
                ? `<p style="margin:0 0 18px; font-size:1.02rem; font-weight:500; color:var(--text-primary);">${escapeHtml(ev.shortDescription)}</p>`
                : ''
            }

            <h2 style="margin:20px 0 10px; font-size:1.08rem; font-weight:750; color:var(--brand-navy);">About This Event</h2>
            <div class="detail-prose">${escapeHtml(ev.fullDescription || ev.shortDescription || 'Full details will be shared by the organizer.')}</div>

            ${
              ev.additionalInfo
                ? `<div style="margin-top:22px; padding:14px 16px; border-radius:var(--radius-sm); background:var(--brand-sky); border:1px solid #cce0ff;">
                     <div style="font-size:0.82rem; font-weight:700; color:var(--brand-blue); text-transform:uppercase; letter-spacing:0.04em; margin-bottom:4px;">Additional Information</div>
                     <div style="font-size:0.9rem; color:var(--brand-navy); white-space:pre-line;">${escapeHtml(ev.additionalInfo)}</div>
                   </div>`
                : ''
            }

            ${
              tags.length
                ? `<div style="margin-top:22px; padding-top:16px; border-top:1px solid var(--border-light);">
                     <div style="font-size:0.8rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.04em; margin-bottom:10px;">Tags</div>
                     <div class="tag-list">
                       ${tags.map((t) => `<a href="/events.html?q=${encodeURIComponent(t)}" class="chip" style="min-height:32px; padding:4px 12px; font-size:0.8rem;">#${escapeHtml(t)}</a>`).join('')}
                     </div>
                   </div>`
                : ''
            }
          </article>
        </div>

        <aside class="detail-sidebar">
          <div class="detail-card">
            <h2 style="margin:0 0 16px; font-size:1.05rem; font-weight:750; color:var(--brand-navy);">Event Details</h2>
            <div class="info-list">
              <div class="info-list-item">
                <div class="info-list-icon">${icon('calendar', 18)}</div>
                <div>
                  <div class="info-list-label">Date</div>
                  <div class="info-list-value">${escapeHtml(formatDateIST(ev.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</div>
                </div>
              </div>

              <div class="info-list-item">
                <div class="info-list-icon">${icon('clock', 18)}</div>
                <div>
                  <div class="info-list-label">Time</div>
                  <div class="info-list-value">${escapeHtml(formatEventTimeRange(ev))}</div>
                </div>
              </div>

              <div class="info-list-item">
                <div class="info-list-icon">${icon(ev.mode === 'Online' ? 'globe' : 'mapPin', 18)}</div>
                <div>
                  <div class="info-list-label">${ev.mode === 'Online' ? 'Online Info' : 'Venue & Location'}</div>
                  <div class="info-list-value">${escapeHtml(ev.location || (ev.mode === 'Online' ? 'Online' : 'Pune'))}</div>
                  ${
                    ev.venueAddress
                      ? `<div style="font-size:0.84rem; color:var(--text-secondary); margin-top:2px;">${escapeHtml(ev.venueAddress)}</div>`
                      : ''
                  }
                </div>
              </div>

              <div class="info-list-item">
                <div class="info-list-icon">${icon('building', 18)}</div>
                <div>
                  <div class="info-list-label">Organiser</div>
                  <div class="info-list-value">${escapeHtml(ev.organizer || 'Coders of Pune')}</div>
                </div>
              </div>

              <div class="info-list-item">
                <div class="info-list-icon">${icon('tag', 18)}</div>
                <div>
                  <div class="info-list-label">Event Cost</div>
                  <div class="info-list-value">${escapeHtml(costText)}</div>
                </div>
              </div>

              ${
                ev.registrationDeadline
                  ? `<div class="info-list-item">
                       <div class="info-list-icon">${icon('clock', 18)}</div>
                       <div>
                         <div class="info-list-label">Registration Deadline</div>
                         <div class="info-list-value">${escapeHtml(formatDateIST(ev.registrationDeadline))} ${deadlinePassed ? '<span class="badge badge-red" style="margin-left:6px;">Closed</span>' : ''}</div>
                       </div>
                     </div>`
                  : ''
              }
            </div>

            <div style="display:flex; flex-direction:column; gap:10px; margin-top:20px;">
              ${
                regUrl
                  ? `<a href="${escapeHtml(regUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-full">
                       <span>${!upcoming ? 'View Event Page' : deadlinePassed ? 'Registration Link' : 'Register Now'}</span>
                       ${icon('externalLink', 16)}
                     </a>`
                  : `<button type="button" class="btn btn-secondary btn-full" disabled>Registration Link Unavailable</button>`
              }

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <button type="button" id="share-event-btn" class="btn btn-secondary btn-sm">
                  ${icon('share', 15)}
                  <span>Share Event</span>
                </button>
                <button type="button" id="save-detail-btn" class="btn ${saved ? 'btn-soft' : 'btn-secondary'} btn-sm">
                  ${icon('bookmark', 15)}
                  <span>${saved ? 'Saved' : 'Save'}</span>
                </button>
              </div>

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <button type="button" id="download-ics-btn" class="btn btn-soft btn-sm">
                  ${icon('calendar', 15)}
                  <span>Add (.ics)</span>
                </button>
                <a href="${escapeHtml(getGoogleCalendarUrl(ev))}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm">
                  ${icon('externalLink', 14)}
                  <span>Google Cal</span>
                </a>
              </div>
            </div>
          </div>
        </aside>
      </div>
    `;

    document.getElementById('share-event-btn')?.addEventListener('click', () => {
      shareItem({
        title: ev.title,
        text: `${ev.title} — ${formatDateIST(ev.date)} on Coders of Pune`,
        url: window.location.href
      });
    });

    document.getElementById('download-ics-btn')?.addEventListener('click', () => {
      downloadICS(ev);
    });

    const saveDetailBtn = document.getElementById('save-detail-btn');
    saveDetailBtn?.addEventListener('click', () => {
      const nowSaved = window.COPStore.toggleSaveEvent(ev.id);
      saveDetailBtn.className = `btn ${nowSaved ? 'btn-soft' : 'btn-secondary'} btn-sm`;
      saveDetailBtn.querySelector('span').textContent = nowSaved ? 'Saved' : 'Save';
      showToast(nowSaved ? 'Event bookmarked for this view' : 'Removed from bookmarks');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
