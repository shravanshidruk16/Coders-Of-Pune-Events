/* ==========================================================================
   Coders of Pune — Opportunities Page Logic
   ========================================================================== */

(function () {
  'use strict';

  const { OPPORTUNITY_CATEGORIES, escapeHtml } = window.COPUtils;
  const { renderOpportunityCard, renderEmptyState } = window.COPLayout;

  const state = {
    q: '',
    category: 'all',
    workMode: 'all',
    location: 'all'
  };

  let allPublishedOpps = [];

  function readQueryParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('workMode')) state.workMode = params.get('workMode');
  }

  function buildCategoryChips() {
    const rail = document.getElementById('opp-category-chips');
    if (!rail) return;
    const cats = ['all', ...OPPORTUNITY_CATEGORIES];
    rail.innerHTML = cats
      .map(
        (cat) => `
        <button type="button" class="chip ${state.category === cat ? 'active' : ''}" data-opp-cat="${escapeHtml(cat)}">
          ${cat === 'all' ? 'All Opportunities' : escapeHtml(cat)}
        </button>`
      )
      .join('');

    rail.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-opp-cat]');
      if (!btn) return;
      state.category = btn.getAttribute('data-opp-cat');
      syncControls();
      renderList();
    });
  }

  function syncControls() {
    const qEl = document.getElementById('opp-search-input');
    const modeEl = document.getElementById('opp-mode-filter');
    const locEl = document.getElementById('opp-location-filter');
    if (qEl) qEl.value = state.q;
    if (modeEl) modeEl.value = state.workMode;
    if (locEl) locEl.value = state.location;

    document.querySelectorAll('[data-opp-cat]').forEach((c) => {
      c.classList.toggle('active', c.getAttribute('data-opp-cat') === state.category);
    });
  }

  function renderList() {
    const gridEl = document.getElementById('opp-results-grid');
    const countEl = document.getElementById('opp-results-count');
    if (!gridEl) return;

    const qLower = state.q.trim().toLowerCase();

    const filtered = allPublishedOpps
      .filter((opp) => {
        if (state.category !== 'all' && opp.category !== state.category) return false;
        if (state.workMode !== 'all' && opp.workMode !== state.workMode) return false;
        if (state.location !== 'all') {
          const loc = `${opp.location || ''} ${opp.workMode || ''}`.toLowerCase();
          if (state.location === 'Pune' && !loc.includes('pune')) return false;
          if (state.location === 'PCMC' && !loc.includes('pcmc') && !loc.includes('pimpri') && !loc.includes('chinchwad')) return false;
          if (state.location === 'Remote' && opp.workMode !== 'Remote' && !loc.includes('remote')) return false;
        }
        if (qLower) {
          const hay = [opp.title, opp.company, opp.description, opp.category, opp.location, opp.eligibility]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        String(b.postedDate || b.createdAt || '').localeCompare(String(a.postedDate || a.createdAt || ''))
      );

    if (countEl) {
      countEl.textContent = `${filtered.length} opportunit${filtered.length === 1 ? 'y' : 'ies'}`;
    }

    if (!filtered.length) {
      const hasFilters =
        state.q || state.category !== 'all' || state.workMode !== 'all' || state.location !== 'all';

      gridEl.innerHTML = renderEmptyState({
        iconName: 'briefcase',
        title: hasFilters ? 'No matching opportunities found' : 'No opportunities posted yet',
        description: hasFilters
          ? 'Try clearing or broadening your filters to discover other roles, internships, and programs.'
          : 'Curated internships, fresher roles, AI/ML jobs, and scholarship programs for Pune & PCMC developers will appear here soon.',
        primaryCta: hasFilters
          ? null
          : { label: 'Join WhatsApp Alerts', href: 'https://whatsapp.com/channel/0029Vb8958wK5cD6hKdGZV1C' },
        secondaryCta: { label: 'Explore Events', href: '/events.html' }
      });

      if (hasFilters) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary btn-sm';
        btn.textContent = 'Reset Filters';
        btn.addEventListener('click', () => {
          state.q = '';
          state.category = 'all';
          state.workMode = 'all';
          state.location = 'all';
          syncControls();
          renderList();
        });
        gridEl.querySelector('.empty-state').appendChild(btn);
      }
      return;
    }

    gridEl.innerHTML = `<div class="cards-grid">${filtered.map(renderOpportunityCard).join('')}</div>`;
  }

  async function init() {
    window.COPLayout.initShell({ activePage: 'opportunities', activeTab: 'opportunities' });
    readQueryParams();
    buildCategoryChips();
    syncControls();

    document.getElementById('opp-search-input')?.addEventListener('input', (e) => {
      state.q = e.target.value;
      renderList();
    });
    document.getElementById('opp-mode-filter')?.addEventListener('change', (e) => {
      state.workMode = e.target.value;
      renderList();
    });
    document.getElementById('opp-location-filter')?.addEventListener('change', (e) => {
      state.location = e.target.value;
      renderList();
    });

    allPublishedOpps = await window.COPStore.getPublishedOpportunities();
    renderList();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
