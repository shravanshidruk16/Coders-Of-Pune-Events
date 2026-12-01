/* ==========================================================================
   Coders of Pune — Calendar Discovery Logic
   ========================================================================== */

(function () {
  'use strict';

  const {
    getNowISTDateKey,
    isEventUpcoming,
    isEventToday,
    isEventThisWeek,
    isEventThisMonth,
    sortEventsAsc,
    formatDateIST,
    formatTime12h,
    escapeHtml,
    icon
  } = window.COPUtils;

  const { renderEmptyState } = window.COPLayout;

  const todayKey = getNowISTDateKey();
  const [initYear, initMonth] = todayKey.split('-').map((n) => parseInt(n, 10));

  const state = {
    viewYear: initYear,
    viewMonth: initMonth - 1, // 0-indexed
    selectedDate: null,
    rangeTab: 'upcoming' // 'upcoming' | 'today' | 'week' | 'month'
  };

  let publishedEvents = [];

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function renderCalendarGrid() {
    const labelEl = document.getElementById('calendar-month-label');
    const gridEl = document.getElementById('calendar-days-grid');
    if (!labelEl || !gridEl) return;

    const firstDay = new Date(state.viewYear, state.viewMonth, 1);
    const monthName = firstDay.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    labelEl.textContent = monthName;

    const startWeekday = firstDay.getDay(); // 0 = Sun
    const daysInMonth = new Date(state.viewYear, state.viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(state.viewYear, state.viewMonth, 0).getDate();

    const eventDates = new Set(publishedEvents.map((e) => e.date).filter(Boolean));
    const cells = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      cells.push(`<button type="button" class="calendar-day outside" disabled>${d}</button>`);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${state.viewYear}-${pad2(state.viewMonth + 1)}-${pad2(day)}`;
      const isToday = key === todayKey;
      const isSelected = key === state.selectedDate;
      const hasEvents = eventDates.has(key);

      cells.push(`
        <button type="button" class="calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" data-cal-date="${key}" aria-label="${key}${hasEvents ? ' has events' : ''}">
          <span>${day}</span>
          ${hasEvents ? '<span class="calendar-dot" aria-hidden="true"></span>' : ''}
        </button>
      `);
    }

    const totalCells = cells.length;
    const remainder = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let nextD = 1; nextD <= remainder; nextD++) {
      cells.push(`<button type="button" class="calendar-day outside" disabled>${nextD}</button>`);
    }

    gridEl.innerHTML = cells.join('');
  }

  function renderTimeline() {
    const listEl = document.getElementById('calendar-events-list');
    const headingEl = document.getElementById('calendar-list-heading');
    const clearDateBtn = document.getElementById('clear-selected-date-btn');
    if (!listEl) return;

    let filtered = [];
    if (state.selectedDate) {
      filtered = sortEventsAsc(publishedEvents.filter((e) => e.date === state.selectedDate));
      if (headingEl) headingEl.textContent = `Events on ${formatDateIST(state.selectedDate)}`;
      clearDateBtn?.classList.remove('hidden');
    } else {
      clearDateBtn?.classList.add('hidden');
      const upcoming = sortEventsAsc(publishedEvents.filter(isEventUpcoming));
      if (state.rangeTab === 'today') {
        filtered = upcoming.filter(isEventToday);
        if (headingEl) headingEl.textContent = "Today's Events";
      } else if (state.rangeTab === 'week') {
        filtered = upcoming.filter(isEventThisWeek);
        if (headingEl) headingEl.textContent = 'Happening This Week';
      } else if (state.rangeTab === 'month') {
        filtered = upcoming.filter(isEventThisMonth);
        if (headingEl) headingEl.textContent = 'Happening This Month';
      } else {
        filtered = upcoming;
        if (headingEl) headingEl.textContent = 'All Upcoming Events';
      }
    }

    if (!filtered.length) {
      listEl.innerHTML = renderEmptyState({
        iconName: 'calendar',
        title: state.selectedDate ? 'No events on this date' : 'No upcoming events for this period',
        description: state.selectedDate
          ? 'Select another highlighted date or clear the date selection to view all upcoming events.'
          : 'When hackathons, workshops, or meetups are scheduled, they will appear chronologically here.',
        primaryCta: { label: 'Explore All Events', href: '/events.html' }
      });
      return;
    }

    const grouped = new Map();
    for (const ev of filtered) {
      const k = ev.date || 'TBA';
      if (!grouped.has(k)) grouped.set(k, []);
      grouped.get(k).push(ev);
    }

    listEl.innerHTML = Array.from(grouped.entries())
      .map(([dateKey, items]) => {
        return `
          <section class="timeline-group">
            <h3 class="timeline-date-heading">${escapeHtml(formatDateIST(dateKey, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</h3>
            <div class="timeline-list">
              ${items
                .map((ev) => {
                  const startTime = formatTime12h(ev.startTime) || 'TBA';
                  const href = `/event.html?id=${encodeURIComponent(ev.id)}`;
                  return `
                    <a href="${href}" class="timeline-item">
                      <div class="timeline-time">${escapeHtml(startTime)}</div>
                      <div style="flex:1; min-width:0;">
                        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
                          <span class="badge badge-blue">${escapeHtml(ev.category || 'Event')}</span>
                          <span class="badge ${ev.mode === 'Online' ? 'badge-blue' : 'badge-navy'}">${escapeHtml(ev.mode || 'Offline')}</span>
                          <span class="badge ${ev.isPaid ? 'badge-amber' : 'badge-green'}">${ev.isPaid ? (ev.price ? '₹' + escapeHtml(ev.price) : 'Paid') : 'Free'}</span>
                        </div>
                        <h4 style="margin:0 0 4px; font-size:1rem; font-weight:700; color:var(--brand-navy);">${escapeHtml(ev.title)}</h4>
                        <div style="display:flex; flex-wrap:wrap; gap:12px; font-size:0.82rem; color:var(--text-muted);">
                          <span style="display:inline-flex; align-items:center; gap:4px;">${icon(ev.mode === 'Online' ? 'globe' : 'mapPin', 13)} ${escapeHtml(ev.location || 'Pune')}</span>
                          <span>By ${escapeHtml(ev.organizer || 'Coders of Pune')}</span>
                        </div>
                      </div>
                      <div style="align-self:center; color:var(--brand-blue);">${icon('chevronRight', 18)}</div>
                    </a>
                  `;
                })
                .join('')}
            </div>
          </section>
        `;
      })
      .join('');
  }

  function bindEvents() {
    document.getElementById('cal-prev-btn')?.addEventListener('click', () => {
      if (state.viewMonth === 0) {
        state.viewMonth = 11;
        state.viewYear -= 1;
      } else {
        state.viewMonth -= 1;
      }
      renderCalendarGrid();
    });

    document.getElementById('cal-next-btn')?.addEventListener('click', () => {
      if (state.viewMonth === 11) {
        state.viewMonth = 0;
        state.viewYear += 1;
      } else {
        state.viewMonth += 1;
      }
      renderCalendarGrid();
    });

    document.getElementById('cal-today-btn')?.addEventListener('click', () => {
      state.viewYear = initYear;
      state.viewMonth = initMonth - 1;
      state.selectedDate = todayKey;
      renderCalendarGrid();
      renderTimeline();
    });

    document.getElementById('calendar-days-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cal-date]');
      if (!btn) return;
      const dateVal = btn.getAttribute('data-cal-date');
      state.selectedDate = state.selectedDate === dateVal ? null : dateVal;
      renderCalendarGrid();
      renderTimeline();
    });

    document.getElementById('clear-selected-date-btn')?.addEventListener('click', () => {
      state.selectedDate = null;
      renderCalendarGrid();
      renderTimeline();
    });

    document.querySelectorAll('[data-cal-range]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.selectedDate = null;
        state.rangeTab = tab.getAttribute('data-cal-range');
        document.querySelectorAll('[data-cal-range]').forEach((t) => {
          t.classList.toggle('active', t === tab);
        });
        renderCalendarGrid();
        renderTimeline();
      });
    });
  }

  async function init() {
    window.COPLayout.initShell({ activePage: 'calendar', activeTab: 'calendar' });
    bindEvents();
    publishedEvents = await window.COPStore.getPublishedEvents();
    renderCalendarGrid();
    renderTimeline();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
