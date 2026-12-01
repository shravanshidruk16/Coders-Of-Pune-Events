/* ==========================================================================
   Coders of Pune — Static Data Store (/data/events.json + GitHub Sync)
   ========================================================================== */

(function (global) {
  'use strict';

  const CONTENT_STORAGE_KEY = 'cop_content_override_v1';
  const SAVED_EVENTS_KEY = 'cop_saved_events_v1';
  const GITHUB_CONFIG_KEY = 'cop_github_sync_v1';

  const DEFAULT_GITHUB_CONFIG = {
    owner: 'shravanshidruk16',
    repo: 'Coders-Of-Pune-Events',
    branch: 'main',
    path: 'data/events.json',
    token: ''
  };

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
      const res = await fetch(`/data/events.json?t=${Date.now()}`, { cache: 'no-store' });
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

  /* ---- GitHub Direct Sync (Owner-only browser token, optional) ---- */
  function getGitHubConfig() {
    try {
      const raw = localStorage.getItem(GITHUB_CONFIG_KEY);
      if (!raw) return { ...DEFAULT_GITHUB_CONFIG };
      return { ...DEFAULT_GITHUB_CONFIG, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_GITHUB_CONFIG };
    }
  }

  function saveGitHubConfig(cfg) {
    const merged = {
      owner: (cfg.owner || DEFAULT_GITHUB_CONFIG.owner).trim(),
      repo: (cfg.repo || DEFAULT_GITHUB_CONFIG.repo).trim(),
      branch: (cfg.branch || DEFAULT_GITHUB_CONFIG.branch).trim(),
      path: (cfg.path || DEFAULT_GITHUB_CONFIG.path).trim(),
      token: (cfg.token || '').trim()
    };
    localStorage.setItem(GITHUB_CONFIG_KEY, JSON.stringify(merged));
    return merged;
  }

  function clearGitHubConfig() {
    localStorage.removeItem(GITHUB_CONFIG_KEY);
  }

  function isGitHubConnected() {
    const cfg = getGitHubConfig();
    return Boolean(cfg.owner && cfg.repo && cfg.token);
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  async function syncToGitHub(commitMessage = 'Update events.json via Coders of Pune Admin') {
    const cfg = getGitHubConfig();
    if (!cfg.token) {
      return { ok: false, skipped: true, reason: 'GitHub token not connected' };
    }

    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path}`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json'
    };

    try {
      // 1. Read current file SHA from GitHub
      let sha = null;
      const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(cfg.branch)}&t=${Date.now()}`, { headers });
      if (getRes.ok) {
        const meta = await getRes.json();
        sha = meta.sha || null;
      } else if (getRes.status !== 404) {
        const errBody = await getRes.json().catch(() => ({}));
        throw new Error(errBody.message || `GitHub read failed (${getRes.status})`);
      }

      // 2. Commit updated events.json
      const jsonContent = await exportJsonString();
      const body = {
        message: commitMessage,
        content: utf8ToBase64(jsonContent + '\n'),
        branch: cfg.branch
      };
      if (sha) body.sha = sha;

      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body)
      });

      if (!putRes.ok) {
        const errBody = await putRes.json().catch(() => ({}));
        throw new Error(errBody.message || `GitHub commit failed (${putRes.status})`);
      }

      const result = await putRes.json();
      return { ok: true, commitUrl: result.commit?.html_url || '' };
    } catch (err) {
      return { ok: false, error: err.message || 'GitHub sync failed' };
    }
  }

  async function pullFromGitHub() {
    const cfg = getGitHubConfig();
    if (!cfg.token) {
      throw new Error('Connect your GitHub token first.');
    }
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path}?ref=${encodeURIComponent(cfg.branch)}&t=${Date.now()}`;
    const res = await fetch(apiUrl, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${cfg.token}`
      }
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.message || `GitHub fetch failed (${res.status})`);
    }
    const fileObj = await res.json();
    const text = base64ToUtf8(fileObj.content || '');
    return importJsonString(text);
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
    saveLocalOverride(data);
    const sync = await syncToGitHub(`Update event: ${record.title}`);
    return { data, sync };
  }

  async function deleteEvent(id) {
    const data = await getEditableData();
    const target = data.events.find((e) => e.id === id);
    data.events = data.events.filter((e) => e.id !== id);
    saveLocalOverride(data);
    const sync = await syncToGitHub(`Delete event: ${target?.title || id}`);
    return { data, sync };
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
    saveLocalOverride(data);
    const sync = await syncToGitHub(`Update opportunity: ${record.title}`);
    return { data, sync };
  }

  async function deleteOpportunity(id) {
    const data = await getEditableData();
    const target = data.opportunities.find((o) => o.id === id);
    data.opportunities = data.opportunities.filter((o) => o.id !== id);
    saveLocalOverride(data);
    const sync = await syncToGitHub(`Delete opportunity: ${target?.title || id}`);
    return { data, sync };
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
    saveLocalOverride(data);
    const sync = await syncToGitHub(`Update community post: ${record.title}`);
    return { data, sync };
  }

  async function deleteUpdate(id) {
    const data = await getEditableData();
    data.updates = data.updates.filter((u) => u.id !== id);
    saveLocalOverride(data);
    const sync = await syncToGitHub(`Delete community update`);
    return { data, sync };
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
    getGitHubConfig,
    saveGitHubConfig,
    clearGitHubConfig,
    isGitHubConnected,
    syncToGitHub,
    pullFromGitHub,
    getSavedIds,
    isEventSaved,
    toggleSaveEvent
  };
})(window);
