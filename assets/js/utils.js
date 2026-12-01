/* ==========================================================================
   Coders of Pune — Utilities, IST Date Helpers, Icons, Share & Calendar
   ========================================================================== */

(function (global) {
  'use strict';

  const IST_TIMEZONE = 'Asia/Kolkata';

  const EVENT_CATEGORIES = [
    'Hackathons',
    'Workshops',
    'Meetups',
    'Tech Talks',
    'AI / ML Events',
    'Web Development',
    'Cloud & DevOps',
    'Cybersecurity',
    'Blockchain',
    'Coding Competitions',
    'Conferences',
    'Community Events',
    'Webinars'
  ];

  const OPPORTUNITY_CATEGORIES = [
    'Internships',
    'Fresher Jobs',
    'Software Engineering',
    'AI / ML Opportunities',
    'Remote Jobs',
    'Hackathon Opportunities',
    'Scholarships & Programs'
  ];

  const SOCIAL_LINKS = [
    {
      id: 'whatsapp',
      name: 'WhatsApp Channel',
      handle: 'Daily Pune tech & event alerts',
      url: 'https://whatsapp.com/channel/0029Vb8958wK5cD6hKdGZV1C',
      color: '#16a34a',
      bg: '#ecfdf5'
    },
    {
      id: 'telegram',
      name: 'Telegram Community',
      handle: 'Discussions, doubts & peer help',
      url: 'https://t.me/+YMtdyanXKfw5NjVl',
      color: '#0284c7',
      bg: '#f0f9ff'
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      handle: 'Coders of Pune Official Page',
      url: 'https://www.linkedin.com/company/coders-of-pune/',
      color: '#0a66c2',
      bg: '#eff6ff'
    },
    {
      id: 'instagram',
      name: 'Instagram',
      handle: '@codersofpune',
      url: 'https://instagram.com/codersofpune',
      color: '#db2777',
      bg: '#fdf2f8'
    },
    {
      id: 'github',
      name: 'GitHub',
      handle: 'github.com/CodersOfPune',
      url: 'https://github.com/CodersOfPune',
      color: '#0f172a',
      bg: '#f1f5f9'
    },
    {
      id: 'youtube',
      name: 'YouTube',
      handle: '@codersofpune',
      url: 'https://www.youtube.com/@codersofpune',
      color: '#dc2626',
      bg: '#fef2f2'
    }
  ];

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHttpUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed, window.location.origin);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
      return '';
    } catch {
      return '';
    }
  }

  function normalizeUserUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
    return safeHttpUrl(withScheme);
  }

  function generateId(prefix = 'item') {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  /* ---- Asia/Kolkata Date & Time Helpers ---- */
  function getISTParts(date = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: IST_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    const parts = {};
    for (const part of formatter.formatToParts(date)) {
      if (part.type !== 'literal') parts[part.type] = part.value;
    }
    return parts;
  }

  function getNowISTDateKey() {
    const p = getISTParts();
    return `${p.year}-${p.month}-${p.day}`;
  }

  function getTomorrowISTDateKey() {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const p = getISTParts(tomorrow);
    return `${p.year}-${p.month}-${p.day}`;
  }

  function parseISTDateTime(dateStr, timeStr = '00:00') {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const cleanTime = /^\d{2}:\d{2}$/.test(timeStr || '') ? timeStr : '23:59';
    const dt = new Date(`${dateStr}T${cleanTime}:00+05:30`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  function isEventUpcoming(ev) {
    if (!ev || !ev.date) return false;
    const endDt = parseISTDateTime(ev.date, ev.endTime || '23:59');
    if (!endDt) return false;
    return endDt.getTime() >= Date.now();
  }

  function isEventToday(ev) {
    return Boolean(ev && ev.date === getNowISTDateKey());
  }

  function isEventThisWeek(ev) {
    if (!ev || !ev.date || !isEventUpcoming(ev)) return false;
    const today = parseISTDateTime(getNowISTDateKey(), '00:00');
    const evDate = parseISTDateTime(ev.date, '00:00');
    if (!today || !evDate) return false;
    const diffDays = (evDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 7;
  }

  function isEventThisMonth(ev) {
    if (!ev || !ev.date || !isEventUpcoming(ev)) return false;
    const todayKey = getNowISTDateKey();
    return ev.date.slice(0, 7) === todayKey.slice(0, 7);
  }

  function isDeadlineExpired(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    const dl = parseISTDateTime(dateStr, '23:59');
    return dl ? dl.getTime() < Date.now() : false;
  }

  function formatDateIST(dateStr, options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
    if (!dateStr) return 'TBA';
    const dt = parseISTDateTime(dateStr, '12:00');
    if (!dt) return dateStr;
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      ...options
    }).format(dt);
  }

  function formatTime12h(timeStr) {
    if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return '';
    const [hStr, mStr] = timeStr.split(':');
    let h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${ampm}`;
  }

  function formatEventTimeRange(ev) {
    const start = formatTime12h(ev.startTime);
    const end = formatTime12h(ev.endTime);
    if (start && end) return `${start} – ${end} IST`;
    if (start) return `${start} IST`;
    return 'Time TBA';
  }

  function sortEventsAsc(list) {
    return [...list].sort((a, b) => {
      const da = parseISTDateTime(a.date, a.startTime || '00:00')?.getTime() || 0;
      const db = parseISTDateTime(b.date, b.startTime || '00:00')?.getTime() || 0;
      return da - db;
    });
  }

  function sortEventsDesc(list) {
    return [...list].sort((a, b) => {
      const da = parseISTDateTime(a.date, a.startTime || '00:00')?.getTime() || 0;
      const db = parseISTDateTime(b.date, b.startTime || '00:00')?.getTime() || 0;
      return db - da;
    });
  }

  /* ---- Toast Notification ---- */
  function showToast(message, type = 'default') {
    let container = document.getElementById('cop-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'cop-toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type !== 'default' ? type : ''}`.trim();
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 3000);
  }

  /* ---- Web Share + Clipboard Fallback ---- */
  async function shareItem({ title, text, url }) {
    const targetUrl = url || window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: targetUrl });
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }
    try {
      await navigator.clipboard.writeText(targetUrl);
      showToast('Link copied to clipboard!', 'success');
      return true;
    } catch {
      showToast('Copy this link: ' + targetUrl);
      return false;
    }
  }

  /* ---- Calendar Export (.ics + Google Calendar) ---- */
  function toICSUtcString(dateObj) {
    return dateObj.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }

  function downloadICS(ev) {
    const startDt = parseISTDateTime(ev.date, ev.startTime || '10:00') || new Date();
    const endDt = parseISTDateTime(ev.date, ev.endTime || '') || new Date(startDt.getTime() + 2 * 60 * 60 * 1000);
    const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

    const locationText = [ev.venueAddress, ev.location].filter(Boolean).join(', ') || ev.mode || 'Pune';
    const detailUrl = `${window.location.origin}/event.html?id=${encodeURIComponent(ev.id)}`;
    const descParts = [
      ev.shortDescription || '',
      ev.registrationUrl ? `Register: ${ev.registrationUrl}` : '',
      `Details: ${detailUrl}`
    ].filter(Boolean).join('\n\n');

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Coders of Pune//Tech Events & Opportunities//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${esc(ev.id)}@coders-of-pune.netlify.app`,
      `DTSTAMP:${toICSUtcString(new Date())}`,
      `DTSTART:${toICSUtcString(startDt)}`,
      `DTEND:${toICSUtcString(endDt)}`,
      `SUMMARY:${esc(ev.title)}`,
      `DESCRIPTION:${esc(descParts)}`,
      `LOCATION:${esc(locationText)}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${(ev.title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.ics`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 100);
    showToast('Calendar file (.ics) downloaded!', 'success');
  }

  function getGoogleCalendarUrl(ev) {
    const startDt = parseISTDateTime(ev.date, ev.startTime || '10:00') || new Date();
    const endDt = parseISTDateTime(ev.date, ev.endTime || '') || new Date(startDt.getTime() + 2 * 60 * 60 * 1000);
    const locationText = [ev.venueAddress, ev.location].filter(Boolean).join(', ') || ev.mode || 'Pune';
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: ev.title || 'Coders of Pune Event',
      dates: `${toICSUtcString(startDt)}/${toICSUtcString(endDt)}`,
      details: `${ev.shortDescription || ''}${ev.registrationUrl ? '\n\nRegister: ' + ev.registrationUrl : ''}`,
      location: locationText,
      ctz: IST_TIMEZONE
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  /* ---- Clean Inline SVG Icons (Lucide-compatible) ---- */
  const ICONS = {
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    mapPin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    externalLink: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    sparkles: '<path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><line x1="9" y1="22" x2="9" y2="18"/><line x1="15" y1="22" x2="15" y2="18"/><line x1="8" y1="6" x2="8" y2="6.01"/><line x1="12" y1="6" x2="12" y2="6.01"/><line x1="16" y1="6" x2="16" y2="6.01"/><line x1="8" y1="10" x2="8" y2="10.01"/><line x1="12" y1="10" x2="12" y2="10.01"/><line x1="16" y1="10" x2="16" y2="10.01"/><line x1="8" y1="14" x2="8" y2="14.01"/><line x1="12" y1="14" x2="12" y2="14.01"/><line x1="16" y1="14" x2="16" y2="14.01"/>',
    megaphone: '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    check: '<polyline points="20 6 9 17 4 12"/>'
  };

  function icon(name, size = 18, extraClass = '') {
    const body = ICONS[name] || ICONS.compass;
    return `<svg class="icon ${escapeHtml(extraClass)}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  global.COPUtils = {
    IST_TIMEZONE,
    EVENT_CATEGORIES,
    OPPORTUNITY_CATEGORIES,
    SOCIAL_LINKS,
    escapeHtml,
    safeHttpUrl,
    normalizeUserUrl,
    generateId,
    getNowISTDateKey,
    getTomorrowISTDateKey,
    parseISTDateTime,
    isEventUpcoming,
    isEventToday,
    isEventThisWeek,
    isEventThisMonth,
    isDeadlineExpired,
    formatDateIST,
    formatTime12h,
    formatEventTimeRange,
    sortEventsAsc,
    sortEventsDesc,
    showToast,
    shareItem,
    downloadICS,
    getGoogleCalendarUrl,
    icon
  };
})(window);
