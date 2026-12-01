/* ==========================================================================
   Coders of Pune — Community Page Logic
   ========================================================================== */

(function () {
  'use strict';

  const { SOCIAL_LINKS, escapeHtml, safeHttpUrl, formatDateIST, icon } = window.COPUtils;
  const { renderEmptyState } = window.COPLayout;

  function renderSocialGrid() {
    const el = document.getElementById('community-social-grid');
    if (!el) return;

    el.innerHTML = SOCIAL_LINKS.map(
      (s) => `
      <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="social-card">
        <div class="social-icon-box" style="background:${s.bg}; color:${s.color};">
          ${icon('externalLink', 20)}
        </div>
        <div style="flex:1; min-width:0;">
          <div style="font-weight:700; font-size:0.98rem; color:var(--brand-navy);">${escapeHtml(s.name)}</div>
          <div style="font-size:0.82rem; color:var(--text-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(s.handle)}</div>
        </div>
        <div style="color:var(--text-muted);">${icon('chevronRight', 18)}</div>
      </a>`
    ).join('');
  }

  function renderUpdates(updates) {
    const el = document.getElementById('community-updates-list');
    if (!el) return;

    if (!updates.length) {
      el.innerHTML = renderEmptyState({
        iconName: 'megaphone',
        title: 'No recent community announcements',
        description: 'Official community updates, call-for-speakers, and meetup recaps will appear here. Join WhatsApp or Telegram for real-time updates.',
        primaryCta: { label: 'Join WhatsApp Channel', href: 'https://whatsapp.com/channel/0029Vb8958wK5cD6hKdGZV1C' }
      });
      return;
    }

    el.innerHTML = `
      <div class="cards-grid">
        ${updates
          .map((u) => {
            const link = safeHttpUrl(u.linkUrl);
            return `
              <article class="detail-card" style="display:flex; flex-direction:column; gap:10px;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                  <span class="badge badge-blue">${escapeHtml(u.tag || 'Announcement')}</span>
                  <span style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(formatDateIST(u.date || ''))}</span>
                </div>
                <h3 style="margin:0; font-size:1.05rem; color:var(--brand-navy);">${escapeHtml(u.title)}</h3>
                <p style="margin:0; font-size:0.88rem; color:var(--text-secondary); flex:1;">${escapeHtml(u.description)}</p>
                ${
                  link
                    ? `<a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm" style="align-self:flex-start;">
                         Open Link ${icon('externalLink', 14)}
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
    window.COPLayout.initShell({ activePage: 'community', activeTab: 'community' });
    renderSocialGrid();
    const updates = await window.COPStore.getPublishedUpdates();
    renderUpdates(updates);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
