/* ==========================================================================
   Coders of Pune — Explore / All Events Logic
   ========================================================================== */

(function () {
  'use strict';

  const {
    EVENT_CATEGORIES,
    isEventUpcoming,
    isEventToday,
    isEventThisWeek,
    isEventThisMonth,
    sortEventsAsc,
    sortEventsDesc,
    escapeHtml
  } = window.COPUtils;

  const { renderEventCard, renderEmptyState } = window.COPLayout;

  const state = {
    q: '',
    category: 'all',
    dateRange: 'all',
    location: 'all',
    mode: 'all',
    cost: 'all',
    timeframe: 'upcoming', // 'upcoming' | 'past'
    sort: 'upcoming-first' // 'upcoming-first' | 'recently-added' | 'date-wise'
  };

  let allPublishedEvents = [];

  function readQueryParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('date')) state.dateRange = params.get('date');
    if (params.get('location')) state.location = params.get('location');
    if (params.get('mode')) state.mode = params.get('mode');
    if (params.get('cost')) state.cost = params.get('cost');
    if (params.get('timeframe') === 'past') state.timeframe = 'past';
    if (params.get('sort')) state.sort = params.get('sort');
  }

  function syncControlsToState() {
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };

    setVal('events-search-input', state.q);
    setVal('filter-date', state.dateRange);
    setVal('filter-location', state.location);
    setVal('filter-mode', state.mode);
    setVal('filter-cost', state.cost);
    setVal('filter-sort', state.sort);

    // Mobile sheet selects
    setVal('sheet-date', state.dateRange);
    setVal('sheet-location', state.location);
    setVal('sheet-mode', state.mode);
    setVal('sheet-cost', state.cost);
    setVal('sheet-sort', state.sort);

    document.querySelectorAll('[data-timeframe-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-timeframe-btn') === state.timeframe);
    });

    document.querySelectorAll('[data-cat-chip]').forEach((chip) => {
      chip.classList.toggle('active', chip.getAttribute('data-cat-chip') === state.category);
    });

    updateFilterBadge();
  }

  function updateFilterBadge() {
    let count = 0;
    if (state.category !== 'all') count++;
    if (state.dateRange !== 'all') count++;
    if (state.location !== 'all') count++;
    if (state.mode !== 'all') count++;
    if (state.cost !== 'all') count++;

    const badge = document.getElementById('mobile-filter-count');
    if (badge) {
      badge.textContent = count > 0 ? String(count) : '';
      badge.classList.toggle('hidden', count === 0);
    }
    const clearBtn = document.getElementById('clear-filters-btn');
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', count === 0 && !state.q);
    }
  }

  function filterAndSort() {
    const qLower = state.q.trim().toLowerCase();

    const filtered = allPublishedEvents.filter((ev) => {
      const upcoming = isEventUpcoming(ev);
      if (state.timeframe === 'upcoming' && !upcoming) return false;
      if (state.timeframe === 'past' && upcoming) return false;

      if (state.category !== 'all' && ev.category !== state.category) return false;
      if (state.mode !== 'all' && ev.mode !== state.mode) return false;

      if (state.cost === 'free' && ev.isPaid) return false;
      if (state.cost === 'paid' && !ev.isPaid) return false;

      if (state.location !== 'all') {
        const locStr = `${ev.location || ''} ${ev.venueAddress || ''} ${ev.mode || ''}`.toLowerCase();
        if (state.location === 'Pune') {
          if (!locStr.includes('pune') && !locStr.includes('hinjewadi') && !locStr.includes('kothrud') && !locStr.includes('viman') && !locStr.includes('baner')) {
            return false;
          }
        } else if (state.location === 'PCMC') {
          if (!locStr.includes('pcmc') && !locStr.includes('pimpri') && !locStr.includes('chinchwad') && !locStr.includes('akurdi') && !locStr.includes('nigdi')) {
            return false;
          }
        } else if (state.location === 'Online') {
          if (ev.mode !== 'Online' && !locStr.includes('online')) return false;
        } else if (state.location === 'Other') {
          if (locStr.includes('pune') || locStr.includes('pcmc') || ev.mode === 'Online') return false;
        }
      }

      if (state.dateRange !== 'all' && state.timeframe === 'upcoming') {
        if (state.dateRange === 'today' && !isEventToday(ev)) return false;
        if (state.dateRange === 'week' && !isEventThisWeek(ev)) return false;
        if (state.dateRange === 'month' && !isEventThisMonth(ev)) return false;
      }

      if (qLower) {
        const haystack = [
          ev.title,
          ev.shortDescription,
          ev.fullDescription,
          ev.category,
          ev.location,
          ev.venueAddress,
          ev.organizer,
          ...(Array.isArray(ev.tags) ? ev.tags : [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(qLower)) return false;
      }

      return true;
    });

    if (state.sort === 'recently-added') {
      return [...filtered].sort((a, b) =>
        String(b.createdAt || b.updatedAt || '').localeCompare(String(a.createdAt || a.updatedAt || ''))
      );
    }

    if (state.sort === 'date-wise') {
      return state.timeframe === 'past' ? sortEventsDesc(filtered) : sortEventsAsc(filtered);
    }

    // upcoming-first default
    return state.timeframe === 'past' ? sortEventsDesc(filtered) : sortEventsAsc(filtered);
  }

  function renderResults() {
    const gridEl = document.getElementById('events-results-grid');
    const countEl = document.getElementById('events-results-count');
    if (!gridEl) return;

    const list = filterAndSort();
    if (countEl) {
      const label = state.timeframe === 'past' ? 'past event' : 'upcoming event';
      countEl.textContent = `${list.length} ${label}${list.length === 1 ? '' : 's'}`;
    }

    if (!list.length) {
      const hasFilters =
        state.q ||
        state.category !== 'all' ||
        state.dateRange !== 'all' ||
        state.location !== 'all' ||
        state.mode !== 'all' ||
        state.cost !== 'all';

      gridEl.innerHTML = renderEmptyState({
        iconName: 'calendar',
        title: hasFilters
          ? 'No events match your filters'
          : state.timeframe === 'past'
          ? 'No past events archived yet'
          : 'No upcoming events published yet',
        description: hasFilters
          ? 'Try adjusting or clearing your filters to see all available events in Pune & PCMC.'
          : 'New hackathons, workshops, and meetups are added regularly. Follow our WhatsApp channel for instant alerts.',
        primaryCta: hasFilters
          ? null
          : { label: 'Join WhatsApp Alerts', href: 'https://whatsapp.com/channel/0029Vb8958wK5cD6hKdGZV1C' },
        secondaryCta: { label: 'Explore Community', href: '/community.html' }
      });

      if (hasFilters) {
        const actions = document.createElement('div');
        actions.className = 'empty-state-actions';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary btn-sm';
        btn.textContent = 'Reset All Filters';
        btn.addEventListener('click', resetFilters);
        gridEl.querySelector('.empty-state').appendChild(btn);
      }
      return;
    }

    gridEl.innerHTML = `<div class="cards-grid">${list.map(renderEventCard).join('')}</div>`;
  }

  function resetFilters() {
    state.q = '';
    state.category = 'all';
    state.dateRange = 'all';
    state.location = 'all';
    state.mode = 'all';
    state.cost = 'all';
    state.sort = 'upcoming-first';
    syncControlsToState();
    renderResults();
  }

  function buildCategoryChips() {
    const rail = document.getElementById('category-chips-rail');
    if (!rail) return;
    const cats = ['all', ...EVENT_CATEGORIES];
    rail.innerHTML = cats
      .map(
        (cat) => `
        <button type="button" class="chip ${state.category === cat ? 'active' : ''}" data-cat-chip="${escapeHtml(cat)}">
          ${cat === 'all' ? 'All Categories' : escapeHtml(cat)}
        </button>`
      )
      .join('');

    rail.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat-chip]');
      if (!btn) return;
      state.category = btn.getAttribute('data-cat-chip');
      syncControlsToState();
      renderResults();
    });
  }

  function bindControls() {
    const searchInput = document.getElementById('events-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.q = e.target.value;
        updateFilterBadge();
        renderResults();
      });
    }

    const bindSelect = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', (e) => {
        state[key] = e.target.value;
        syncControlsToState();
        renderResults();
      });
    };

    bindSelect('filter-date', 'dateRange');
    bindSelect('filter-location', 'location');
    bindSelect('filter-mode', 'mode');
    bindSelect('filter-cost', 'cost');
    bindSelect('filter-sort', 'sort');

    document.querySelectorAll('[data-timeframe-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.timeframe = btn.getAttribute('data-timeframe-btn');
        syncControlsToState();
        renderResults();
      });
    });

    const clearBtn = document.getElementById('clear-filters-btn');
    if (clearBtn) clearBtn.addEventListener('click', resetFilters);

    // Mobile Filter Sheet
    const sheet = document.getElementById('mobile-filter-sheet');
    const openSheetBtn = document.getElementById('open-filter-sheet-btn');
    const closeSheetBtn = document.getElementById('close-filter-sheet-btn');
    const applySheetBtn = document.getElementById('apply-sheet-filters-btn');
    const resetSheetBtn = document.getElementById('reset-sheet-filters-btn');

    if (sheet && openSheetBtn) {
      openSheetBtn.addEventListener('click', () => {
        syncControlsToState();
        sheet.classList.add('open');
      });
      const close = () => sheet.classList.remove('open');
      closeSheetBtn?.addEventListener('click', close);
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet) close();
      });
      applySheetBtn?.addEventListener('click', () => {
        state.dateRange = document.getElementById('sheet-date').value;
        state.location = document.getElementById('sheet-location').value;
        state.mode = document.getElementById('sheet-mode').value;
        state.cost = document.getElementById('sheet-cost').value;
        state.sort = document.getElementById('sheet-sort').value;
        syncControlsToState();
        renderResults();
        close();
      });
      resetSheetBtn?.addEventListener('click', () => {
        resetFilters();
        close();
      });
    }
  }

  async function init() {
    window.COPLayout.initShell({ activePage: 'events', activeTab: 'discover' });
    readQueryParams();
    buildCategoryChips();
    bindControls();
    syncControlsToState();

    allPublishedEvents = await window.COPStore.getPublishedEvents();
    renderResults();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
