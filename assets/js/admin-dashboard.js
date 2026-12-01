/* ==========================================================================
   Coders of Pune — Owner Admin Dashboard Logic (CRUD + JSON Export/Import)
   ========================================================================== */

(function () {
  'use strict';

  if (!window.COPAdminAuth.requireAuth()) return;

  const {
    EVENT_CATEGORIES,
    OPPORTUNITY_CATEGORIES,
    escapeHtml,
    safeHttpUrl,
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
    pendingDelete: null, // { type: 'event'|'opportunity'|'update', id, label }
    data: { events: [], opportunities: [], updates: [] }
  };

  async function refreshData() {
    state.data = await window.COPStore.loadData();
    renderStats();
    renderRecentEntries();
    renderSectionContent();
    renderSyncBanner();
  }

  function renderSyncBanner() {
    const banner = document.getElementById('local-sync-banner');
    const textEl = document.getElementById('sync-banner-text');
    const setupBtn = document.getElementById('open-sync-tab-btn');
    if (!banner) return;

    const connected = window.COPStore.isGitHubConnected();
    const hasOverride = window.COPStore.hasLocalOverride();

    if (connected) {
      banner.classList.remove('hidden');
      if (textEl) {
        textEl.innerHTML = '<strong>Global GitHub Sync active:</strong> Every add, edit, or delete automatically commits <code>/data/events.json</code> and redeploys Netlify globally.';
      }
      if (setupBtn) setupBtn.textContent = 'Sync Settings';
    } else if (hasOverride) {
      banner.classList.remove('hidden');
      if (textEl) {
        textEl.innerHTML = '<strong>Saved in this browser.</strong> Connect GitHub Sync (1-time) or download <code>events.json</code> so your changes appear globally on all devices.';
      }
      if (setupBtn) setupBtn.textContent = 'Global Sync Setup';
    } else {
      banner.classList.add('hidden');
    }
  }

  function renderStats() {
    const events = state.data.events || [];
    const opps = state.data.opportunities || [];

    const totalEvents = events.length;
    const upcomingEvents = events.filter((e) => e.status === 'published' && isEventUpcoming(e)).length;
    const publishedEvents = events.filter((e) => e.status === 'published').length;
    const draftEvents = events.filter((e) => e.status !== 'published').length;
    const totalOpps = opps.length;

    const setStat = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    setStat('stat-total-events', totalEvents);
    setStat('stat-upcoming-events', upcomingEvents);
    setStat('stat-published-events', publishedEvents);
    setStat('stat-draft-events', draftEvents);
    setStat('stat-total-opps', totalOpps);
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
      el.innerHTML = `<p style="margin:0; font-size:0.86rem; color:var(--text-muted);">No entries added yet. Use the buttons above to create your first event or opportunity.</p>`;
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
      if (titleEl) titleEl.textContent = 'Publish & Backup Site Data (events.json)';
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
            <p class="empty-state-desc">Add internships, fresher roles, AI/ML jobs, or scholarships to display on the Opportunities page.</p>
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
              <button type="button" class="btn btn-soft btn-sm" data-edit-opp="${escapeHtml(opp.id)}">
                ${icon('edit', 14)} Edit
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-opp="${escapeHtml(opp.id)}">
                ${icon('trash', 14)} Delete
              </button>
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
            <p class="empty-state-desc">Post announcements, speaker calls, or community recaps for the Discover &amp; Community pages.</p>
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

    // Event management sections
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
          <p class="empty-state-desc">Create an event using the Add Event button. Save as Draft to preview or Published to show publicly.</p>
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
              <button type="button" class="btn btn-soft btn-sm" data-edit-event="${escapeHtml(ev.id)}">
                ${icon('edit', 14)} Edit
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-event="${escapeHtml(ev.id)}">
                ${icon('trash', 14)} Delete
              </button>
            </div>
          </div>
        `;
      })
      .join('')}</div>`;
  }

  function renderSyncPanel(container) {
    const cfg = window.COPStore.getGitHubConfig();
    const connected = window.COPStore.isGitHubConnected();

    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:18px;">
        <div class="detail-card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div>
              <h3 style="margin:0 0 4px; font-size:1.05rem; color:var(--brand-navy);">1. Automatic Global Sync (GitHub → Netlify)</h3>
              <p style="margin:0; font-size:0.88rem; color:var(--text-secondary);">
                Connect a Fine-Grained GitHub Token once (stored only in this browser). Every event or opportunity you save will automatically update <code>data/events.json</code> in your GitHub repo and redeploy Netlify globally for all visitors.
              </p>
            </div>
            <span class="badge ${connected ? 'badge-green' : 'badge-amber'}">${connected ? 'Connected' : 'Not Connected'}</span>
          </div>

          <form id="github-sync-form" class="form-grid form-grid-2">
            <div class="form-field">
              <label for="gh-owner" class="form-label">GitHub Username / Owner</label>
              <input id="gh-owner" type="text" class="form-input" value="${escapeHtml(cfg.owner)}" required />
            </div>
            <div class="form-field">
              <label for="gh-repo" class="form-label">Repository Name</label>
              <input id="gh-repo" type="text" class="form-input" value="${escapeHtml(cfg.repo)}" required />
            </div>
            <div class="form-field">
              <label for="gh-branch" class="form-label">Branch</label>
              <input id="gh-branch" type="text" class="form-input" value="${escapeHtml(cfg.branch)}" required />
            </div>
            <div class="form-field">
              <label for="gh-token" class="form-label">Fine-Grained GitHub Token (Contents: Read &amp; Write)</label>
              <input id="gh-token" type="password" class="form-input" value="${escapeHtml(cfg.token)}" placeholder="github_pat_..." />
            </div>
            <div style="grid-column:1 / -1; display:flex; flex-wrap:wrap; gap:10px;">
              <button type="submit" class="btn btn-primary btn-sm">Save &amp; Sync Now</button>
              <button type="button" id="gh-pull-btn" class="btn btn-soft btn-sm">Pull Latest from GitHub</button>
              ${connected ? '<button type="button" id="gh-disconnect-btn" class="btn btn-danger btn-sm">Disconnect Token</button>' : ''}
            </div>
          </form>
        </div>

        <div class="detail-card" style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <h3 style="margin:0 0 6px; font-size:1.05rem; color:var(--brand-navy);">2. Manual JSON Export / Import</h3>
            <p style="margin:0; font-size:0.88rem; color:var(--text-secondary);">
              Prefer manual control? Download <code>events.json</code> and commit it to <code>/data/events.json</code> in GitHub.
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
              ${icon('upload', 15)} Import events.json
              <input type="file" id="import-json-input" accept="application/json,.json" class="sr-only" />
            </label>
            <button type="button" id="reset-baseline-btn" class="btn btn-danger btn-sm">
              Reset Local Changes to Repo File
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('github-sync-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.COPStore.saveGitHubConfig({
        owner: document.getElementById('gh-owner').value,
        repo: document.getElementById('gh-repo').value,
        branch: document.getElementById('gh-branch').value,
        token: document.getElementById('gh-token').value
      });
      const res = await window.COPStore.syncToGitHub('Sync events.json from Coders of Pune Admin');
      if (res.ok) {
        showToast('Connected & synced to GitHub! Netlify will redeploy shortly.', 'success');
      } else if (res.skipped) {
        showToast('Token cleared / not provided.', 'error');
      } else {
        showToast('GitHub sync failed: ' + res.error, 'error');
      }
      await refreshData();
    });

    document.getElementById('gh-pull-btn')?.addEventListener('click', async () => {
      try {
        await window.COPStore.pullFromGitHub();
        showToast('Pulled latest events.json from GitHub!', 'success');
        await refreshData();
      } catch (err) {
        showToast(err.message || 'Pull failed', 'error');
      }
    });

    document.getElementById('gh-disconnect-btn')?.addEventListener('click', async () => {
      window.COPStore.clearGitHubConfig();
      showToast('GitHub token removed from this browser');
      await refreshData();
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
      showToast('Downloaded updated events.json!', 'success');
    });

    document.getElementById('copy-json-btn')?.addEventListener('click', async () => {
      const jsonStr = await window.COPStore.exportJsonString();
      await navigator.clipboard.writeText(jsonStr);
      showToast('Copied events.json to clipboard!', 'success');
    });

    document.getElementById('import-json-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          window.COPStore.importJsonString(String(reader.result || ''));
          showToast('Imported events.json successfully!', 'success');
          await refreshData();
        } catch (err) {
          showToast(err.message || 'Invalid JSON file', 'error');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('reset-baseline-btn')?.addEventListener('click', async () => {
      window.COPStore.resetToRepoBaseline();
      showToast('Reset to repository /data/events.json', 'success');
      await refreshData();
    });
  }

  /* ---- Event Modal (Add / Edit) ---- */
  function openEventModal(ev = null, defaultCategory = 'Hackathons') {
    const modal = document.getElementById('event-form-modal');
    const form = document.getElementById('event-form');
    const errBox = document.getElementById('event-form-error');
    const titleEl = document.getElementById('event-modal-title');
    if (!modal || !form) return;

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
    const url = safeHttpUrl(document.getElementById('ev-poster')?.value || '');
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
    const showErr = (msg) => {
      errBox.textContent = msg;
      errBox.classList.remove('hidden');
    };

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

    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const { sync } = await window.COPStore.upsertEvent({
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
    if (sync?.ok) {
      showToast('Event saved & synced globally to GitHub!', 'success');
    } else if (sync && !sync.skipped) {
      showToast('Saved locally, but GitHub sync failed: ' + sync.error, 'error');
    } else {
      showToast('Event saved! (Visible immediately in this browser)', 'success');
    }
    await refreshData();
  }

  /* ---- Opportunity Modal (Add / Edit) ---- */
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
    const showErr = (msg) => {
      errBox.textContent = msg;
      errBox.classList.remove('hidden');
    };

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

    const { sync } = await window.COPStore.upsertOpportunity({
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
    showToast(sync?.ok ? 'Opportunity saved & synced globally!' : 'Opportunity saved!', 'success');
    await refreshData();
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

    const { sync } = await window.COPStore.upsertUpdate({
      id: document.getElementById('upd-id').value || generateId('upd'),
      title,
      tag,
      date,
      description,
      linkUrl: normalizedUrl,
      status
    });

    document.getElementById('update-form-modal').classList.remove('open');
    showToast(sync?.ok ? 'Update saved & synced globally!' : 'Community update saved!', 'success');
    await refreshData();
  }

  /* ---- Delete Confirmation Dialog ---- */
  function openDeleteConfirm(type, id, label) {
    state.pendingDelete = { type, id };
    const modal = document.getElementById('delete-confirm-modal');
    const textEl = document.getElementById('delete-confirm-text');
    if (textEl) {
      textEl.textContent = `Are you sure you want to permanently delete "${label}"? This action cannot be undone.`;
    }
    modal?.classList.add('open');
  }

  async function confirmDelete() {
    if (!state.pendingDelete) return;
    const { type, id } = state.pendingDelete;
    let res;
    if (type === 'event') res = await window.COPStore.deleteEvent(id);
    if (type === 'opportunity') res = await window.COPStore.deleteOpportunity(id);
    if (type === 'update') res = await window.COPStore.deleteUpdate(id);

    state.pendingDelete = null;
    document.getElementById('delete-confirm-modal')?.classList.remove('open');
    showToast(res?.sync?.ok ? 'Deleted & synced globally!' : 'Deleted permanently', 'success');
    await refreshData();
  }

  function bindGlobalAdminEvents() {
    document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
      window.COPAdminAuth.logout();
    });

    document.querySelectorAll('[data-admin-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.activeSection = tab.getAttribute('data-admin-tab');
        renderSectionContent();
      });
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

    document.getElementById('quick-export-json-btn')?.addEventListener('click', async () => {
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
      showToast('Downloaded updated events.json!', 'success');
    });

    // List action delegation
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
          ev.status = ev.status === 'published' ? 'draft' : 'published';
          await window.COPStore.upsertEvent(ev);
          showToast(`Event moved to ${ev.status}`, 'success');
          await refreshData();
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
          opp.status = opp.status === 'published' ? 'draft' : 'published';
          await window.COPStore.upsertOpportunity(opp);
          showToast(`Opportunity ${opp.status}`, 'success');
          await refreshData();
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

    document.getElementById('open-sync-tab-btn')?.addEventListener('click', () => {
      state.activeSection = 'sync';
      renderSectionContent();
    });

    // Forms & Modals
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

  async function init() {
    const session = window.COPAdminAuth.getSession();
    const emailEl = document.getElementById('admin-owner-email');
    if (emailEl && session) emailEl.textContent = session.email;

    bindGlobalAdminEvents();
    await refreshData();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
