/* ==========================================================================
   Coders of Pune — Global Supabase Store (Zero LocalStorage / Zero Cookies)
   ========================================================================== */

(function (global) {
  'use strict';

  const inMemorySavedIds = new Set();

  function getConfig() {
    const cfg = global.COP_SUPABASE || {};
    const url = String(cfg.url || '').trim().replace(/\/+$/, '');
    const anonKey = String(cfg.anonKey || '').trim();
    const configured =
      Boolean(url && anonKey) &&
      !url.includes('YOUR_SUPABASE_URL') &&
      !anonKey.includes('YOUR_SUPABASE_ANON_KEY');
    return { url, anonKey, configured };
  }

  function sbHeaders(anonKey, extra = {}) {
    return {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
      ...extra
    };
  }

  function mapEventRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      category: r.category,
      shortDescription: r.short_description,
      fullDescription: r.full_description,
      date: r.date,
      startTime: r.start_time,
      endTime: r.end_time,
      mode: r.mode,
      location: r.location,
      venueAddress: r.venue_address || '',
      organizer: r.organizer,
      posterUrl: r.poster_url || '',
      isPaid: Boolean(r.is_paid),
      price: r.price || '0',
      registrationUrl: r.registration_url,
      registrationDeadline: r.registration_deadline || '',
      tags: Array.isArray(r.tags) ? r.tags : [],
      additionalInfo: r.additional_info || '',
      featured: Boolean(r.featured),
      status: r.status || 'published',
      createdAt: r.created_at || '',
      updatedAt: r.updated_at || ''
    };
  }

  function mapOppRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      company: r.company,
      description: r.description,
      category: r.category,
      location: r.location,
      workMode: r.work_mode || 'Hybrid',
      eligibility: r.eligibility,
      deadline: r.deadline || '',
      applicationUrl: r.application_url,
      postedDate: r.posted_date || '',
      status: r.status || 'published',
      createdAt: r.created_at || '',
      updatedAt: r.updated_at || ''
    };
  }

  function mapUpdateRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      tag: r.tag || 'Announcement',
      date: r.date || '',
      description: r.description,
      linkUrl: r.link_url || '',
      status: r.status || 'published',
      createdAt: r.created_at || '',
      updatedAt: r.updated_at || ''
    };
  }

  async function selectTable(table, orderQuery) {
    const { url, anonKey, configured } = getConfig();
    if (!configured) return [];
    const endpoint = `${url}/rest/v1/${table}?status=eq.published&select=*&order=${orderQuery}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: sbHeaders(anonKey),
      cache: 'no-store'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Failed to load ${table} (${res.status})`);
    }
    return res.json();
  }

  async function callRpc(fnName, params) {
    const { url, anonKey, configured } = getConfig();
    if (!configured) {
      throw new Error('Supabase URL and Anon Key are not configured yet in assets/js/supabase-config.js.');
    }
    const res = await fetch(`${url}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: sbHeaders(anonKey),
      body: JSON.stringify(params || {})
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.message || data?.error || `Supabase RPC ${fnName} failed (${res.status})`);
    }
    return data;
  }

  async function loadData() {
    const { configured } = getConfig();
    if (!configured) {
      return { events: [], opportunities: [], updates: [], _configured: false };
    }
    try {
      const [evRows, oppRows, updRows] = await Promise.all([
        selectTable('events', 'date.asc'),
        selectTable('opportunities', 'posted_date.desc'),
        selectTable('community_updates', 'date.desc')
      ]);
      return {
        events: (evRows || []).map(mapEventRow),
        opportunities: (oppRows || []).map(mapOppRow),
        updates: (updRows || []).map(mapUpdateRow),
        _configured: true
      };
    } catch (err) {
      console.error('Supabase loadData error:', err);
      return { events: [], opportunities: [], updates: [], _configured: true, _error: err.message };
    }
  }

  async function getPublishedEvents() {
    const data = await loadData();
    return data.events;
  }

  async function getPublishedOpportunities() {
    const data = await loadData();
    return data.opportunities;
  }

  async function getPublishedUpdates() {
    const data = await loadData();
    return data.updates;
  }

  /* ---- Admin Operations (via Supabase SECURITY DEFINER RPC) ---- */
  function getAuthCreds() {
    const session = global.COPAdminAuth?.getSession?.();
    if (!session) throw new Error('Organizer session expired. Please sign in again.');
    return { p_email: session.email, p_password: session.password };
  }

  async function verifyAdmin(email, password) {
    const ok = await callRpc('cop_admin_verify', { p_email: email, p_password: password });
    return Boolean(ok);
  }

  async function loadAdminData() {
    const creds = getAuthCreds();
    const raw = await callRpc('cop_admin_dashboard_data', creds);
    return {
      events: Array.isArray(raw?.events) ? raw.events.map(mapEventRow) : [],
      opportunities: Array.isArray(raw?.opportunities) ? raw.opportunities.map(mapOppRow) : [],
      updates: Array.isArray(raw?.updates) ? raw.updates.map(mapUpdateRow) : []
    };
  }

  async function upsertEvent(eventObj) {
    const creds = getAuthCreds();
    const row = await callRpc('cop_admin_upsert_event', { ...creds, p_event: eventObj });
    return mapEventRow(row);
  }

  async function deleteEvent(id) {
    const creds = getAuthCreds();
    return callRpc('cop_admin_delete_event', { ...creds, p_id: id });
  }

  async function upsertOpportunity(oppObj) {
    const creds = getAuthCreds();
    const row = await callRpc('cop_admin_upsert_opportunity', { ...creds, p_opp: oppObj });
    return mapOppRow(row);
  }

  async function deleteOpportunity(id) {
    const creds = getAuthCreds();
    return callRpc('cop_admin_delete_opportunity', { ...creds, p_id: id });
  }

  async function upsertUpdate(updObj) {
    const creds = getAuthCreds();
    const row = await callRpc('cop_admin_upsert_update', { ...creds, p_upd: updObj });
    return mapUpdateRow(row);
  }

  async function deleteUpdate(id) {
    const creds = getAuthCreds();
    return callRpc('cop_admin_delete_update', { ...creds, p_id: id });
  }

  /* ---- In-memory Bookmarks (No localStorage / cookies) ---- */
  function getSavedIds() {
    return Array.from(inMemorySavedIds);
  }

  function isEventSaved(id) {
    return inMemorySavedIds.has(id);
  }

  function toggleSaveEvent(id) {
    if (inMemorySavedIds.has(id)) {
      inMemorySavedIds.delete(id);
      return false;
    }
    inMemorySavedIds.add(id);
    return true;
  }

  global.COPStore = {
    isConfigured: () => getConfig().configured,
    loadData,
    getPublishedEvents,
    getPublishedOpportunities,
    getPublishedUpdates,
    verifyAdmin,
    loadAdminData,
    upsertEvent,
    deleteEvent,
    upsertOpportunity,
    deleteOpportunity,
    upsertUpdate,
    deleteUpdate,
    getSavedIds,
    isEventSaved,
    toggleSaveEvent
  };
})(window);
