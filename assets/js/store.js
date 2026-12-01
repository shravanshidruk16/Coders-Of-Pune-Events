/* ==========================================================================
   Coders of Pune — Static Data Store (/data/events.json + Admin Local Sync)
   ========================================================================== */

(function (global) {
  'use strict';

  const CONTENT_STORAGE_KEY = 'cop_content_override_v1';
  const SAVED_EVENTS_KEY = 'cop_saved_events_v1';

  let cachedRepoData = null;

  function normalizeDataset(raw) {
    const data = raw && typeof raw === 'object' ? raw : {};
    return {
      meta: {
        version: data.meta?.version || 1,
        timezone: 'Asia/Kolkata',
        updatedAt: data.meta?.updatedAt || new Date().toISOString()
      },
      events: Array.isArray(data.events) ? data.events : [],
      opportunities: Array.isArray(data.opportunities) ? data.opportunities : [],
      updates: Array.isArray(data.updates) ? data.updates : []
    };
  }

  async function fetchRepoBaseline() {
    if (cachedRepoData) return cachedRepoData;
    try {
      const res = await fetch('/data/events.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      cachedRepoData = normalizeDataset(json);
      return cachedRepoData;
    } catch (err) {
      console.warn('Could not load /data/events.json:', err);
      return normalizeDataset({});
    }
  }

  function getLocalOverride() {
    try {
      const raw = localStorage.getItem(CONTENT_STORAGE_KEY);
      if (!raw) return null;
      return normalizeDataset(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  function saveLocalOverride(dataset) {
    const normalized = normalizeDataset(dataset);
    normalized.meta.updatedAt = new Date().toISOString();
    localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  async function loadData() {
    const repo = await fetchRepoBaseline();
    const override = getLocalOverride();
    if (override) {
      return { ...override, _source: 'local' };
    }
    return { ...repo, _source: 'repo' };
  }

  async function getPublishedEvents() {
    const data = await loadData();
    return data.events.filter((e) => e && e.status === 'published');
  }

  async function getPublishedOpportunities() {
    const data = await loadData();
    return data.opportunities.filter((o) => o && o.status === 'published');
  }

  async function getPublishedUpdates() {
    const data = await loadData();
    return data.updates.filter((u) => u && u.status === 'published');
  }

  /* ---- Admin CRUD Operations ---- */
  async function getEditableData() {
    const override = getLocalOverride();
    if (override) return override;
    return normalizeDataset(await fetchRepoBaseline());
  }

  async function upsertEvent(eventObj) {
    const data = await getEditableData();
    const idx = data.events.findIndex((e) => e.id === eventObj.id);
    const now = new Date().toISOString();
    const record = {
      ...eventObj,
      updatedAt: now,
      createdAt: idx >= 0 ? (data.events[idx].createdAt || now) : (eventObj.createdAt || now)
    };
    if (idx >= 0) {
      data.events[idx] = record;
    } else {
      data.events.unshift(record);
    }
    return saveLocalOverride(data);
  }

  async function deleteEvent(id) {
    const data = await getEditableData();
    data.events = data.events.filter((e) => e.id !== id);
    return saveLocalOverride(data);
  }

  async function upsertOpportunity(oppObj) {
    const data = await getEditableData();
    const idx = data.opportunities.findIndex((o) => o.id === oppObj.id);
    const now = new Date().toISOString();
    const record = {
      ...oppObj,
      updatedAt: now,
      createdAt: idx >= 0 ? (data.opportunities[idx].createdAt || now) : (oppObj.createdAt || now)
    };
    if (idx >= 0) {
      data.opportunities[idx] = record;
    } else {
      data.opportunities.unshift(record);
    }
    return saveLocalOverride(data);
  }

  async function deleteOpportunity(id) {
    const data = await getEditableData();
    data.opportunities = data.opportunities.filter((o) => o.id !== id);
    return saveLocalOverride(data);
  }

  async function upsertUpdate(updObj) {
    const data = await getEditableData();
    const idx = data.updates.findIndex((u) => u.id === updObj.id);
    const now = new Date().toISOString();
    const record = {
      ...updObj,
      updatedAt: now,
      createdAt: idx >= 0 ? (data.updates[idx].createdAt || now) : (updObj.createdAt || now)
    };
    if (idx >= 0) {
      data.updates[idx] = record;
    } else {
      data.updates.unshift(record);
    }
    return saveLocalOverride(data);
  }

  async function deleteUpdate(id) {
    const data = await getEditableData();
    data.updates = data.updates.filter((u) => u.id !== id);
    return saveLocalOverride(data);
  }

  async function exportJsonString() {
    const data = await getEditableData();
    return JSON.stringify(
      {
        meta: data.meta,
        events: data.events,
        opportunities: data.opportunities,
        updates: data.updates
      },
      null,
      2
    );
  }

  function importJsonString(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.events)) {
      throw new Error('Invalid events.json format. Expected an object with an "events" array.');
    }
    return saveLocalOverride(parsed);
  }

  function resetToRepoBaseline() {
    localStorage.removeItem(CONTENT_STORAGE_KEY);
    cachedRepoData = null;
  }

  function hasLocalOverride() {
    return Boolean(localStorage.getItem(CONTENT_STORAGE_KEY));
  }

  /* ---- Visitor Saved Events ---- */
  function getSavedIds() {
    try {
      const raw = localStorage.getItem(SAVED_EVENTS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function isEventSaved(id) {
    return getSavedIds().includes(id);
  }

  function toggleSaveEvent(id) {
    const current = getSavedIds();
    const exists = current.includes(id);
    const next = exists ? current.filter((x) => x !== id) : [...current, id];
    localStorage.setItem(SAVED_EVENTS_KEY, JSON.stringify(next));
    return !exists;
  }

  global.COPStore = {
    loadData,
    getPublishedEvents,
    getPublishedOpportunities,
    getPublishedUpdates,
    upsertEvent,
    deleteEvent,
    upsertOpportunity,
    deleteOpportunity,
    upsertUpdate,
    deleteUpdate,
    exportJsonString,
    importJsonString,
    resetToRepoBaseline,
    hasLocalOverride,
    getSavedIds,
    isEventSaved,
    toggleSaveEvent
  };
})(window);
