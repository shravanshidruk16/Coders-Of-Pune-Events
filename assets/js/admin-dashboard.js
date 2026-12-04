/* ==========================================================================
   Coders of Pune — Owner Admin Login & Global Dashboard Controller
   Zero localStorage / zero sessionStorage / zero cookies.
   All mutations publish globally via /.netlify/functions/content -> GitHub.
   ========================================================================== */

(function () {
  'use strict';

  const {
    EVENT_CATEGORIES,
    OPPORTUNITY_CATEGORIES,
    escapeHtml,
    normalizeUserUrl,
    generateId,
    isEventUpcoming,
    formatDateIST,
    formatEventTimeRange,
    getNowISTDateKey,
    getTomorrowISTDateKey,
    showToast,
    icon
  } = window.COPUtils;

  const state = {
    activeSection: 'all-events',
    searchQuery: '',
    pendingDelete: null,
    globalStatus: { functionAvailable: false, githubConfigured: false },
    data: { events: [], opportunities: [], updates: [] }
  };

  function showLoginView() {
    document.getElementById('admin-login-view')?.classList.remove('hidden');
    document.getElementById('admin-dashboard-view')?.classList.add('hidden');
    const passInput = document.getElementById('login-password');
    if (passInput) passInput.value = '';
  }

  async function showDashboardView() {
    document.getElementById('admin-login-view')?.classList.add('hidden');
    document.getElementById('admin-dashboard-view')?.classList.remove('hidden');
    const session = window.COPAdminAuth.getSession();
    const emailEl = document.getElementById('admin-owner-email');
    if (emailEl && session) emailEl.textContent = session.email;
    await refreshData();
  }

  async function refreshData() {
    const [status, data] = await Promise.all([
      window.COPStore.getGlobalStatus(),
      window.COPStore.loadData()
    ]);
    state.globalStatus = status;
    state.data = data;
    renderSyncBanner();
    renderStats();
    renderRecentEntries();
    renderSectionContent();
  }

  function renderSyncBanner() {
    const banner = document.getElementById('global-sync-banner');
    const textEl = document.getElementById('sync-banner-text');
    if (!banner || !textEl) return;

    const session = window.COPAdminAuth.getSession();
    const hasEnvToken = Boolean(state.globalStatus.githubConfigured);
    const hasSessionToken = Boolean(session?.githubToken);

    if (hasEnvToken) {
      banner.style.background = '#ecfdf5';
      banner.style.borderColor = '#a7f3d0';
      textEl.innerHTML =
        '<strong>Global Live Publishing Active:</strong> Connected to GitHub via Netlify. Every add, edit, or delete updates <code>/data/events.json</code> globally for everyone (including Incognito).';
    } else if (hasSessionToken) {
      banner.style.background = '#ecfdf5';
      banner.style.borderColor = '#a7f3d0';
      textEl.innerHTML =
        '<strong>Session Global Token Active:</strong> Changes you make in this session will publish globally to GitHub <code>/data/events.json</code>.';
    } else {
      banner.style.background = '#fffbeb';
      banner.style.borderColor = '#fde68a';
      textEl.innerHTML =
        '<strong>Action Needed for Global Publishing:</strong> Set <code>GITHUB_TOKEN</code> in Netlify Environment Variables (1-time), or enter your GitHub Fine-Grained Token in <strong>Global Publish &amp; JSON</strong> for this session.';
    }
  }

  function renderStats() {
    const events = state.data.events || [];
    const opps = state.data.opportunities || [];

    const setStat = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    setStat('stat-total-events', events.length);
    setStat('stat-upcoming-events', events.filter((e) => e.status === 'published' && isEventUpcoming(e)).length);
    setStat('stat-published-events', events.filter((e) => e.status === 'published').length);
    setStat('stat-draft-events', events.filter((e) => e.status !== 'published').length);
    setStat('stat-total-opps', opps.length);
  }

  function renderRecentEntries() {
    const el = document.getElementById('recent-entries-list');
    if (!el) return;

    const combined = [
      ...(state.data.events || []).map((e) => ({
        kind: 'Event',
        title: e.title,
        sub: `${e.category} • ${formatDateIST(e.date)}`,
        status: e.status,
        ts: e.updatedAt || e.createdAt || ''
      })),
      ...(state.data.opportunities || []).map((o) => ({
        kind: 'Opportunity',
        title: `${o.title} — ${o.company}`,
        sub: `${o.category} • ${o.workMode}`,
        status: o.status,
        ts: o.updatedAt || o.createdAt || ''
      }))
    ]
      .sort((a, b) => String(b.ts).localeCompare(String(a.ts)))
      .slice(0, 5);

    if (!combined.length) {
      el.innerHTML = `<p style="margin:0; font-size:0.86rem; color:var(--text-muted);">No global entries published yet. Add your first event or opportunity below.</p>`;
      return;
    }

    el.innerHTML = combined
      .map(
        (item) => `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 0; border-bottom:1px solid var(--border-light);">
          <div style="min-width:0;">
            <div style="font-size:0.88rem; font-weight:600; color:var(--brand-navy); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              <span class="badge badge-navy" style="margin-right:6px;">${escapeHtml(item.kind)}</span>
              ${escapeHtml(item.title)}
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(item.sub)}</div>
          </div>
          <span class="badge ${item.status === 'published' ? 'badge-green' : 'badge-amber'}">${escapeHtml(item.status || 'draft')}</span>
        </div>`
      )
      .join('');
  }

  function filterEventsBySection(events) {
    const q = state.searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (state.activeSection === 'hackathons') {
        if (!['Hackathons', 'Coding Competitions'].includes(ev.category)) return false;
      } else if (state.activeSection === 'workshops') {
        if (!['Workshops', 'Tech Talks', 'AI / ML Events', 'Web Development', 'Cloud & DevOps', 'Cybersecurity', 'Blockchain', 'Webinars'].includes(ev.category)) return false;
      } else if (state.activeSection === 'meetups') {
        if (!['Meetups', 'Conferences', 'Community Events'].includes(ev.category)) return false;
      }
      if (q) {
        const hay = `${ev.title} ${ev.category} ${ev.location} ${ev.organizer}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderSectionContent() {
    const listEl = document.getElementById('admin-section-list');
    const titleEl = document.getElementById('admin-section-title');
    const addBtn = document.getElementById('admin-primary-add-btn');
    const searchWrap = document.getElementById('admin-search-wrap');
    if (!listEl) return;

    document.querySelectorAll('[data-admin-tab]').forEach((t) => {
      t.classList.toggle('active', t.getAttribute('data-admin-tab') === state.activeSection);
    });

    if (state.activeSection === 'sync') {
      if (titleEl) titleEl.textContent = 'Global Publish Settings & JSON Backup';
      addBtn?.classList.add('hidden');
      searchWrap?.classList.add('hidden');
      renderSyncPanel(listEl);
      return;
    }

    addBtn?.classList.remove('hidden');
    searchWrap?.classList.remove('hidden');

    if (state.activeSection === 'opportunities') {
      if (titleEl) titleEl.textContent = 'Manage Jobs & Opportunities';
      if (addBtn) addBtn.innerHTML = `${icon('plus', 16)} <span>Add Opportunity</span>`;

      const q = state.searchQuery.trim().toLowerCase();
      const opps = (state.data.opportunities || []).filter((o) => {
        if (!q) return true;
        return `${o.title} ${o.company} ${o.category} ${o.location}`.toLowerCase().includes(q);
      });

      if (!opps.length) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">${icon('briefcase', 22)}</div>
            <h3 class="empty-state-title">No opportunities yet</h3>
            <p class="empty-state-desc">Add internships, fresher roles, AI/ML jobs, or scholarships to publish globally.</p>
            <button type="button" class="btn btn-primary btn-sm" id="empty-add-opp-btn">${icon('plus', 15)} Add Opportunity</button>
          </div>`;
        document.getElementById('empty-add-opp-btn')?.addEventListener('click', () => openOppModal(null));
        return;
      }

      listEl.innerHTML = `<div style="display:flex; flex-direction:column; gap:12px;">${opps
        .map(
          (opp) => `
          <div class="admin-list-item">
            <div style="min-width:0; flex:1;">
              <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                <span class="badge ${opp.status === 'published' ? 'badge-green' : 'badge-amber'}">${opp.status === 'published' ? 'Published' : 'Draft'}</span>
                <span class="badge badge-blue">${escapeHtml(opp.category)}</span>
                <span class="badge badge-navy">${escapeHtml(opp.workMode)}</span>
              </div>
              <h3 style="margin:0 0 3px; font-size:1rem; color:var(--brand-navy);">${escapeHtml(opp.title)} — ${escapeHtml(opp.company)}</h3>
              <div style="font-size:0.82rem; color:var(--text-muted);">
                ${escapeHtml(opp.location || 'Pune')} • ${escapeHtml(opp.eligibility || 'All')} ${opp.deadline ? '• Deadline: ' + escapeHtml(formatDateIST(opp.deadline)) : ''}
              </div>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-toggle-opp-status="${escapeHtml(opp.id)}">
                ${opp.status === 'published' ? 'Unpublish' : 'Publish'}
              </button>
              <button type="button" class="btn btn-soft btn-sm" data-edit-opp="${escapeHtml(opp.id)}">${icon('edit', 14)} Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-opp="${escapeHtml(opp.id)}">${icon('trash', 14)} Delete</button>
            </div>
          </div>`
        )
        .join('')}</div>`;
      return;
    }

    if (state.activeSection === 'updates') {
      if (titleEl) titleEl.textContent = 'Manage Community Updates';
      if (addBtn) addBtn.innerHTML = `${icon('plus', 16)} <span>Add Update</span>`;
      const updates = state.data.updates || [];

      if (!updates.length) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">${icon('megaphone', 22)}</div>
            <h3 class="empty-state-title">No community updates yet</h3>
            <p class="empty-state-desc">Post announcements, speaker calls, or community recaps globally.</p>
            <button type="button" class="btn btn-primary btn-sm" id="empty-add-upd-btn">${icon('plus', 15)} Add Update</button>
          </div>`;
        document.getElementById('empty-add-upd-btn')?.addEventListener('click', () => openUpdateModal(null));
        return;
      }

      listEl.innerHTML = `<div style="display:flex; flex-direction:column; gap:12px;">${updates
        .map(
          (u) => `
          <div class="admin-list-item">
            <div style="min-width:0; flex:1;">
              <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                <span class="badge ${u.status === 'published' ? 'badge-green' : 'badge-amber'}">${u.status === 'published' ? 'Published' : 'Draft'}</span>
                <span class="badge badge-blue">${escapeHtml(u.tag || 'Announcement')}</span>
              </div>
              <h3 style="margin:0 0 3px; font-size:1rem; color:var(--brand-navy);">${escapeHtml(u.title)}</h3>
              <div style="font-size:0.82rem; color:var(--text-muted);">${escapeHtml(formatDateIST(u.date || ''))}</div>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-soft btn-sm" data-edit-upd="${escapeHtml(u.id)}">${icon('edit', 14)} Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-upd="${escapeHtml(u.id)}">${icon('trash', 14)} Delete</button>
            </div>
          </div>`
        )
        .join('')}</div>`;
      return;
    }

    const sectionTitles = {
      'all-events': 'Manage All Events',
      hackathons: 'Manage Hackathons & Competitions',
      workshops: 'Manage Workshops & Technical Sessions',
      meetups: 'Manage Meetups & Conferences'
    };
    if (titleEl) titleEl.textContent = sectionTitles[state.activeSection] || 'Manage Events';
    if (addBtn) addBtn.innerHTML = `${icon('plus', 16)} <span>Add Event</span>`;

    const filteredEvents = filterEventsBySection(state.data.events || []);

    if (!filteredEvents.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${icon('calendar', 22)}</div>
          <h3 class="empty-state-title">No events in this section</h3>
          <p class="empty-state-desc">Create an event using the Add Event button. Published events appear immediately for all visitors globally.</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-add-event-btn">${icon('plus', 15)} Add Event</button>
        </div>`;
      document.getElementById('empty-add-event-btn')?.addEventListener('click', () => {
        const defaultCat =
          state.activeSection === 'hackathons'
            ? 'Hackathons'
            : state.activeSection === 'workshops'
            ? 'Workshops'
            : state.activeSection === 'meetups'
            ? 'Meetups'
            : 'Hackathons';
        openEventModal(null, defaultCat);
      });
      return;
    }

    listEl.innerHTML = `<div style="display:flex; flex-direction:column; gap:12px;">${filteredEvents
      .map((ev) => {
        const upcoming = isEventUpcoming(ev);
        return `
          <div class="admin-list-item">
            <div style="min-width:0; flex:1;">
              <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                <span class="badge ${ev.status === 'published' ? 'badge-green' : 'badge-amber'}">${ev.status === 'published' ? 'Published' : 'Draft'}</span>
                <span class="badge badge-blue">${escapeHtml(ev.category)}</span>
                <span class="badge badge-navy">${escapeHtml(ev.mode)}</span>
                <span class="badge ${ev.isPaid ? 'badge-amber' : 'badge-green'}">${ev.isPaid ? '₹' + escapeHtml(ev.price || 'Paid') : 'Free'}</span>
                ${ev.featured ? '<span class="badge badge-amber">Featured</span>' : ''}
                ${!upcoming ? '<span class="badge badge-neutral">Past</span>' : ''}
              </div>
              <h3 style="margin:0 0 4px; font-size:1rem; color:var(--brand-navy);">${escapeHtml(ev.title)}</h3>
              <div style="font-size:0.82rem; color:var(--text-muted);">
                ${escapeHtml(formatDateIST(ev.date))} • ${escapeHtml(formatEventTimeRange(ev))} • ${escapeHtml(ev.location || 'Pune')} • By ${escapeHtml(ev.organizer || 'Coders of Pune')}
              </div>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-toggle-event-status="${escapeHtml(ev.id)}">
                ${ev.status === 'published' ? 'Move to Draft' : 'Publish'}
              </button>
              <button type="button" class="btn btn-soft btn-sm" data-edit-event="${escapeHtml(ev.id)}">${icon('edit', 14)} Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-event="${escapeHtml(ev.id)}">${icon('trash', 14)} Delete</button>
            </div>
          </div>`;
      })
      .join('')}</div>`;
  }

  function renderSyncPanel(container) {
    const session = window.COPAdminAuth.getSession();
    const envConnected = Boolean(state.globalStatus.githubConfigured);
    const hasSessionToken = Boolean(session?.githubToken);

    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:18px;">
        <div class="detail-card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div>
              <h3 style="margin:0 0 4px; font-size:1.05rem; color:var(--brand-navy);">Global Publishing Status (Netlify + GitHub)</h3>
              <p style="margin:0; font-size:0.88rem; color:var(--text-secondary);">
                This site uses zero localStorage and zero cookies for event data. All changes write directly to <code>data/events.json</code> in <code>shravanshidruk16/Coders-Of-Pune-Events</code> so everyone sees updates immediately in Incognito and across all devices.
              </p>
            </div>
            <span class="badge ${envConnected || hasSessionToken ? 'badge-green' : 'badge-amber'}">
              ${envConnected ? 'Netlify GITHUB_TOKEN Set' : hasSessionToken ? 'Session Token Active' : 'Token Required'}
            </span>
          </div>

          ${
            !envConnected
              ? `
              <div style="background:var(--bg-page); border:1px solid var(--border-light); border-radius:var(--radius-sm); padding:14px;">
                <div style="font-weight:700; font-size:0.9rem; color:var(--brand-navy); margin-bottom:6px;">
                  Permanent 1-Time Setup (Recommended):
                </div>
                <p style="margin:0 0 10px; font-size:0.84rem; color:var(--text-secondary);">
                  In Netlify Dashboard → <strong>Site configuration → Environment variables</strong>, add <code>GITHUB_TOKEN</code> (a GitHub Fine-Grained Token for <code>shravanshidruk16/Coders-Of-Pune-Events</code> with <em>Contents: Read and Write</em>) and trigger a redeploy. After that, publishing works from any device automatically.
                </p>
                <form id="session-token-form" style="display:flex; gap:8px; flex-wrap:wrap;">
                  <input id="session-gh-token-input" type="password" class="form-input" style="flex:1; min-width:220px;" placeholder="Or paste GitHub token for this session only..." value="${escapeHtml(session?.githubToken || '')}" />
                  <button type="submit" class="btn btn-primary btn-sm">Apply Session Token</button>
                </form>
              </div>`
              : ''
          }
        </div>

        <div class="detail-card" style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <h3 style="margin:0 0 6px; font-size:1.05rem; color:var(--brand-navy);">Backup &amp; Bulk Import</h3>
            <p style="margin:0; font-size:0.88rem; color:var(--text-secondary);">
              Download a snapshot of the live global <code>events.json</code> or import a JSON file globally.
            </p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:10px;">
            <button type="button" id="export-json-btn" class="btn btn-primary btn-sm">
              ${icon('download', 15)} Download events.json
            </button>
            <button type="button" id="copy-json-btn" class="btn btn-secondary btn-sm">
              Copy JSON
            </button>
            <label class="btn btn-soft btn-sm" style="cursor:pointer;">
              ${icon('upload', 15)} Import events.json Globally
              <input type="file" id="import-json-input" accept="application/json,.json" class="sr-only" />
            </label>
          </div>
        </div>
      </div>
    `;

    document.getElementById('session-token-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const tok = document.getElementById('session-gh-token-input').value.trim();
      window.COPAdminAuth.setSessionGithubToken(tok);
      renderSyncBanner();
      renderSyncPanel(container);
      showToast(tok ? 'Session GitHub token set (in memory only)' : 'Session token cleared', 'success');
    });

    document.getElementById('export-json-btn')?.addEventListener('click', async () => {
      const jsonStr = await window.COPStore.exportJsonString();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'events.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 100);
      showToast('Downloaded live events.json!', 'success');
    });

    document.getElementById('copy-json-btn')?.addEventListener('click', async () => {
      const jsonStr = await window.COPStore.exportJsonString();
      await navigator.clipboard.writeText(jsonStr);
      showToast('Copied live events.json!', 'success');
    });

    document.getElementById('import-json-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          await window.COPStore.importJsonString(String(reader.result || ''));
          showToast('Imported & published globally!', 'success');
          await refreshData();
        } catch (err) {
          showToast(err.message || 'Import failed', 'error');
        }
      };
      reader.readAsText(file);
    });
  }

  /* ---- Event Modal ---- */
  function openEventModal(ev = null, defaultCategory = 'Hackathons') {
    const modal = document.getElementById('event-form-modal');
    const errBox = document.getElementById('event-form-error');
    const titleEl = document.getElementById('event-modal-title');
    if (!modal) return;

    errBox.classList.add('hidden');
    errBox.textContent = '';

    const catSelect = document.getElementById('ev-category');
    catSelect.innerHTML = EVENT_CATEGORIES.map(
      (c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`
    ).join('');

    titleEl.textContent = ev ? 'Edit Event' : 'Add New Event';
    document.getElementById('ev-id').value = ev?.id || '';
    document.getElementById('ev-title').value = ev?.title || '';
    catSelect.value = ev?.category || defaultCategory;
    document.getElementById('ev-short-desc').value = ev?.shortDescription || '';
    document.getElementById('ev-full-desc').value = ev?.fullDescription || '';
    document.getElementById('ev-date').value = ev?.date || getTomorrowISTDateKey();
    document.getElementById('ev-start-time').value = ev?.startTime || '10:00';
    document.getElementById('ev-end-time').value = ev?.endTime || '17:00';
    document.getElementById('ev-mode').value = ev?.mode || 'Offline';
    document.getElementById('ev-location').value = ev?.location || 'Pune';
    document.getElementById('ev-venue').value = ev?.venueAddress || '';
    document.getElementById('ev-organizer').value = ev?.organizer || 'Coders of Pune';
    document.getElementById('ev-poster').value = ev?.posterUrl || '';
    document.getElementById('ev-pricing').value = ev?.isPaid ? 'paid' : 'free';
    document.getElementById('ev-price').value = ev?.price || '';
    document.getElementById('ev-reg-url').value = ev?.registrationUrl || '';
    document.getElementById('ev-reg-deadline').value = ev?.registrationDeadline || '';
    document.getElementById('ev-tags').value = Array.isArray(ev?.tags) ? ev.tags.join(', ') : '';
    document.getElementById('ev-additional').value = ev?.additionalInfo || '';
    document.getElementById('ev-featured').checked = Boolean(ev?.featured);
    document.getElementById('ev-status').value = ev?.status || 'published';

    togglePriceInput();
    updatePosterPreview();
    updatePastDateWarning();
    modal.classList.add('open');
  }

  function updatePastDateWarning() {
    const warn = document.getElementById('ev-past-warning');
    if (!warn) return;
    const dateVal = document.getElementById('ev-date')?.value;
    const endTimeVal = document.getElementById('ev-end-time')?.value || '23:59';
    const upcoming = isEventUpcoming({ date: dateVal, endTime: endTimeVal });
    warn.classList.toggle('hidden', !dateVal || upcoming);
  }

  function togglePriceInput() {
    const pricing = document.getElementById('ev-pricing')?.value;
    const wrap = document.getElementById('ev-price-wrap');
    if (wrap) wrap.classList.toggle('hidden', pricing !== 'paid');
  }

  function updatePosterPreview() {
    const url = normalizeUserUrl(document.getElementById('ev-poster')?.value || '');
    const preview = document.getElementById('ev-poster-preview');
    if (!preview) return;
    if (url) {
      preview.src = url;
      preview.classList.remove('hidden');
    } else {
      preview.src = '';
      preview.classList.add('hidden');
    }
  }

  async function handleEventSubmit(e) {
    e.preventDefault();
    const errBox = document.getElementById('event-form-error');
    const submitBtn = document.getElementById('ev-submit-btn');
    const showErr = (msg) => {
      errBox.textContent = msg;
      errBox.classList.remove('hidden');
    };
    errBox.classList.add('hidden');

    const id = document.getElementById('ev-id').value || generateId('evt');
    const title = document.getElementById('ev-title').value.trim();
    const category = document.getElementById('ev-category').value;
    const shortDescription = document.getElementById('ev-short-desc').value.trim();
    const fullDescription = document.getElementById('ev-full-desc').value.trim();
    const date = document.getElementById('ev-date').value;
    const startTime = document.getElementById('ev-start-time').value;
    const endTime = document.getElementById('ev-end-time').value;
    const mode = document.getElementById('ev-mode').value;
    const location = document.getElementById('ev-location').value.trim();
    const venueAddress = document.getElementById('ev-venue').value.trim();
    const organizer = document.getElementById('ev-organizer').value.trim();
    const posterRaw = document.getElementById('ev-poster').value.trim();
    const isPaid = document.getElementById('ev-pricing').value === 'paid';
    const price = document.getElementById('ev-price').value.trim();
    const regRaw = document.getElementById('ev-reg-url').value.trim();
    const registrationDeadline = document.getElementById('ev-reg-deadline').value;
    const tagsRaw = document.getElementById('ev-tags').value;
    const additionalInfo = document.getElementById('ev-additional').value.trim();
    const featured = document.getElementById('ev-featured').checked;
    const status = document.getElementById('ev-status').value;

    if (!title || !shortDescription || !fullDescription || !date || !startTime || !endTime || !location || !organizer) {
      return showErr('Please fill in all required fields marked with *.');
    }
    if (endTime <= startTime) {
      return showErr('End time must be after start time.');
    }
    if (isPaid && (!price || Number(price) <= 0)) {
      return showErr('Please enter a valid price in INR for a paid event.');
    }
    const registrationUrl = normalizeUserUrl(regRaw);
    if (!registrationUrl) {
      return showErr('Please enter a valid Registration URL (e.g., https://lu.ma/your-event).');
    }
    const posterUrl = posterRaw ? normalizeUserUrl(posterRaw) : '';
    if (posterRaw && !posterUrl) {
      return showErr('Please enter a valid Event Poster image URL.');
    }

    const tags = tagsRaw.split(',').map((t) => t.trim()).filter(Boolean);

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Publishing globally...';
      await window.COPStore.upsertEvent({
        id,
        title,
        category,
        shortDescription,
        fullDescription,
        date,
        startTime,
        endTime,
        mode,
        location,
        venueAddress,
        organizer,
        posterUrl,
        isPaid,
        price: isPaid ? price : '0',
        registrationUrl,
        registrationDeadline,
        tags,
        additionalInfo,
        featured,
        status
      });
      document.getElementById('event-form-modal').classList.remove('open');
      showToast('Event published globally!', 'success');
      await refreshData();
    } catch (err) {
      showErr(err.message || 'Could not publish globally.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save & Publish Globally';
    }
  }

  /* ---- Opportunity Modal ---- */
  function openOppModal(opp = null) {
    const modal = document.getElementById('opp-form-modal');
    const errBox = document.getElementById('opp-form-error');
    const titleEl = document.getElementById('opp-modal-title');
    if (!modal) return;

    errBox.classList.add('hidden');
    errBox.textContent = '';

    const catSelect = document.getElementById('opp-category');
    catSelect.innerHTML = OPPORTUNITY_CATEGORIES.map(
      (c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`
    ).join('');

    titleEl.textContent = opp ? 'Edit Opportunity' : 'Add Job / Opportunity';
    document.getElementById('opp-id').value = opp?.id || '';
    document.getElementById('opp-title').value = opp?.title || '';
    document.getElementById('opp-company').value = opp?.company || '';
    document.getElementById('opp-desc').value = opp?.description || '';
    catSelect.value = opp?.category || 'Internships';
    document.getElementById('opp-location').value = opp?.location || 'Pune';
    document.getElementById('opp-work-mode').value = opp?.workMode || 'Hybrid';
    document.getElementById('opp-eligibility').value = opp?.eligibility || 'Students & Freshers';
    document.getElementById('opp-deadline').value = opp?.deadline || '';
    document.getElementById('opp-url').value = opp?.applicationUrl || '';
    document.getElementById('opp-posted-date').value = opp?.postedDate || getNowISTDateKey();
    document.getElementById('opp-status').value = opp?.status || 'published';

    modal.classList.add('open');
  }

  async function handleOppSubmit(e) {
    e.preventDefault();
    const errBox = document.getElementById('opp-form-error');
    const submitBtn = document.getElementById('opp-submit-btn');
    const showErr = (msg) => {
      errBox.textContent = msg;
      errBox.classList.remove('hidden');
    };
    errBox.classList.add('hidden');

    const id = document.getElementById('opp-id').value || generateId('opp');
    const title = document.getElementById('opp-title').value.trim();
    const company = document.getElementById('opp-company').value.trim();
    const description = document.getElementById('opp-desc').value.trim();
    const category = document.getElementById('opp-category').value;
    const location = document.getElementById('opp-location').value.trim();
    const workMode = document.getElementById('opp-work-mode').value;
    const eligibility = document.getElementById('opp-eligibility').value.trim();
    const deadline = document.getElementById('opp-deadline').value;
    const urlRaw = document.getElementById('opp-url').value.trim();
    const postedDate = document.getElementById('opp-posted-date').value || getNowISTDateKey();
    const status = document.getElementById('opp-status').value;

    if (!title || !company || !description || !location || !eligibility) {
      return showErr('Please fill in all required fields marked with *.');
    }
    const applicationUrl = normalizeUserUrl(urlRaw);
    if (!applicationUrl) {
      return showErr('Please enter a valid Application URL (e.g., https://company.com/apply).');
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Publishing globally...';
      await window.COPStore.upsertOpportunity({
        id,
        title,
        company,
        description,
        category,
        location,
        workMode,
        eligibility,
        deadline,
        applicationUrl,
        postedDate,
        status
      });
      document.getElementById('opp-form-modal').classList.remove('open');
      showToast('Opportunity published globally!', 'success');
      await refreshData();
    } catch (err) {
      showErr(err.message || 'Could not publish globally.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save & Publish Globally';
    }
  }

  /* ---- Community Update Modal ---- */
  function openUpdateModal(upd = null) {
    const modal = document.getElementById('update-form-modal');
    const errBox = document.getElementById('upd-form-error');
    if (!modal) return;
    errBox.classList.add('hidden');
    document.getElementById('upd-modal-title').textContent = upd ? 'Edit Community Update' : 'Add Community Update';
    document.getElementById('upd-id').value = upd?.id || '';
    document.getElementById('upd-title').value = upd?.title || '';
    document.getElementById('upd-tag').value = upd?.tag || 'Announcement';
    document.getElementById('upd-date').value = upd?.date || getNowISTDateKey();
    document.getElementById('upd-desc').value = upd?.description || '';
    document.getElementById('upd-url').value = upd?.linkUrl || '';
    document.getElementById('upd-status').value = upd?.status || 'published';
    modal.classList.add('open');
  }

  async function handleUpdateSubmit(e) {
    e.preventDefault();
    const errBox = document.getElementById('upd-form-error');
    const submitBtn = document.getElementById('upd-submit-btn');
    errBox.classList.add('hidden');

    const title = document.getElementById('upd-title').value.trim();
    const tag = document.getElementById('upd-tag').value.trim();
    const date = document.getElementById('upd-date').value || getNowISTDateKey();
    const description = document.getElementById('upd-desc').value.trim();
    const rawUrl = document.getElementById('upd-url').value.trim();
    const status = document.getElementById('upd-status').value;

    if (!title || !description) {
      errBox.textContent = 'Title and description are required.';
      errBox.classList.remove('hidden');
      return;
    }
    const normalizedUrl = rawUrl ? normalizeUserUrl(rawUrl) : '';
    if (rawUrl && !normalizedUrl) {
      errBox.textContent = 'Please enter a valid URL for the optional link.';
      errBox.classList.remove('hidden');
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Publishing globally...';
      await window.COPStore.upsertUpdate({
        id: document.getElementById('upd-id').value || generateId('upd'),
        title,
        tag,
        date,
        description,
        linkUrl: normalizedUrl,
        status
      });
      document.getElementById('update-form-modal').classList.remove('open');
      showToast('Community update published globally!', 'success');
      await refreshData();
    } catch (err) {
      errBox.textContent = err.message || 'Could not publish globally.';
      errBox.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save & Publish Globally';
    }
  }

  /* ---- Delete Confirmation ---- */
  function openDeleteConfirm(type, id, label) {
    state.pendingDelete = { type, id };
    const modal = document.getElementById('delete-confirm-modal');
    const textEl = document.getElementById('delete-confirm-text');
    if (textEl) {
      textEl.textContent = `Are you sure you want to permanently delete "${label}" globally? This removes it for all visitors.`;
    }
    modal?.classList.add('open');
  }

  async function confirmDelete() {
    if (!state.pendingDelete) return;
    const btn = document.getElementById('confirm-delete-btn');
    const { type, id } = state.pendingDelete;

    try {
      btn.disabled = true;
      btn.textContent = 'Deleting...';
      if (type === 'event') await window.COPStore.deleteEvent(id);
      if (type === 'opportunity') await window.COPStore.deleteOpportunity(id);
      if (type === 'update') await window.COPStore.deleteUpdate(id);

      state.pendingDelete = null;
      document.getElementById('delete-confirm-modal')?.classList.remove('open');
      showToast('Deleted globally!', 'success');
      await refreshData();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Delete Permanently';
    }
  }

  function bindEvents() {
    // Login view bindings
    const loginForm = document.getElementById('admin-login-form');
    const emailInput = document.getElementById('login-email');
    const passInput = document.getElementById('login-password');
    const errBox = document.getElementById('login-error-box');
    const toggleBtn = document.getElementById('toggle-password-btn');

    toggleBtn?.addEventListener('click', () => {
      const isPass = passInput.type === 'password';
      passInput.type = isPass ? 'text' : 'password';
      toggleBtn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
    });

    loginForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');
      const res = window.COPAdminAuth.login(emailInput.value, passInput.value);
      if (res.ok) {
        await showDashboardView();
      } else {
        errBox.textContent = res.error;
        errBox.classList.remove('hidden');
      }
    });

    // Dashboard bindings
    document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
      window.COPAdminAuth.logout();
      showLoginView();
    });

    document.querySelectorAll('[data-admin-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.activeSection = tab.getAttribute('data-admin-tab');
        renderSectionContent();
      });
    });

    document.getElementById('open-sync-tab-btn')?.addEventListener('click', () => {
      state.activeSection = 'sync';
      renderSectionContent();
    });

    document.getElementById('admin-search-input')?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderSectionContent();
    });

    document.getElementById('admin-primary-add-btn')?.addEventListener('click', () => {
      if (state.activeSection === 'opportunities') return openOppModal(null);
      if (state.activeSection === 'updates') return openUpdateModal(null);
      const defaultCat =
        state.activeSection === 'hackathons'
          ? 'Hackathons'
          : state.activeSection === 'workshops'
          ? 'Workshops'
          : state.activeSection === 'meetups'
          ? 'Meetups'
          : 'Hackathons';
      openEventModal(null, defaultCat);
    });

    document.getElementById('admin-section-list')?.addEventListener('click', async (e) => {
      const editEv = e.target.closest('[data-edit-event]');
      if (editEv) {
        const ev = state.data.events.find((x) => x.id === editEv.getAttribute('data-edit-event'));
        if (ev) openEventModal(ev);
        return;
      }

      const toggleEv = e.target.closest('[data-toggle-event-status]');
      if (toggleEv) {
        const ev = state.data.events.find((x) => x.id === toggleEv.getAttribute('data-toggle-event-status'));
        if (ev) {
          try {
            toggleEv.disabled = true;
            await window.COPStore.upsertEvent({
              ...ev,
              status: ev.status === 'published' ? 'draft' : 'published'
            });
            showToast('Updated globally!', 'success');
            await refreshData();
          } catch (err) {
            showToast(err.message || 'Update failed', 'error');
            toggleEv.disabled = false;
          }
        }
        return;
      }

      const delEv = e.target.closest('[data-delete-event]');
      if (delEv) {
        const ev = state.data.events.find((x) => x.id === delEv.getAttribute('data-delete-event'));
        if (ev) openDeleteConfirm('event', ev.id, ev.title);
        return;
      }

      const editOpp = e.target.closest('[data-edit-opp]');
      if (editOpp) {
        const opp = state.data.opportunities.find((x) => x.id === editOpp.getAttribute('data-edit-opp'));
        if (opp) openOppModal(opp);
        return;
      }

      const toggleOpp = e.target.closest('[data-toggle-opp-status]');
      if (toggleOpp) {
        const opp = state.data.opportunities.find((x) => x.id === toggleOpp.getAttribute('data-toggle-opp-status'));
        if (opp) {
          try {
            toggleOpp.disabled = true;
            await window.COPStore.upsertOpportunity({
              ...opp,
              status: opp.status === 'published' ? 'draft' : 'published'
            });
            showToast('Updated globally!', 'success');
            await refreshData();
          } catch (err) {
            showToast(err.message || 'Update failed', 'error');
            toggleOpp.disabled = false;
          }
        }
        return;
      }

      const delOpp = e.target.closest('[data-delete-opp]');
      if (delOpp) {
        const opp = state.data.opportunities.find((x) => x.id === delOpp.getAttribute('data-delete-opp'));
        if (opp) openDeleteConfirm('opportunity', opp.id, `${opp.title} (${opp.company})`);
        return;
      }

      const editUpd = e.target.closest('[data-edit-upd]');
      if (editUpd) {
        const upd = state.data.updates.find((x) => x.id === editUpd.getAttribute('data-edit-upd'));
        if (upd) openUpdateModal(upd);
        return;
      }

      const delUpd = e.target.closest('[data-delete-upd]');
      if (delUpd) {
        const upd = state.data.updates.find((x) => x.id === delUpd.getAttribute('data-delete-upd'));
        if (upd) openDeleteConfirm('update', upd.id, upd.title);
      }
    });

    document.getElementById('ev-date')?.addEventListener('change', updatePastDateWarning);
    document.getElementById('ev-end-time')?.addEventListener('change', updatePastDateWarning);
    document.getElementById('ev-pricing')?.addEventListener('change', togglePriceInput);
    document.getElementById('ev-poster')?.addEventListener('input', updatePosterPreview);
    document.getElementById('event-form')?.addEventListener('submit', handleEventSubmit);
    document.getElementById('opp-form')?.addEventListener('submit', handleOppSubmit);
    document.getElementById('update-form')?.addEventListener('submit', handleUpdateSubmit);
    document.getElementById('confirm-delete-btn')?.addEventListener('click', confirmDelete);

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.closest('.modal-backdrop')?.classList.remove('open');
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });
  }

  function init() {
    bindEvents();
    if (window.COPAdminAuth.isAuthenticated()) {
      showDashboardView();
    } else {
      showLoginView();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
