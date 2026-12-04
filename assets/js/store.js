/* ==========================================================================
   Coders of Pune — Global Content Store (Zero LocalStorage / Zero Cookies)
   Reads & writes globally via /.netlify/functions/content -> GitHub /data/events.json
   ========================================================================== */

(function (global) {
  'use strict';

  const FUNCTION_ENDPOINT = '/.netlify/functions/content';
  const REPO_CONFIG = {
    owner: 'shravanshidruk16',
    repo: 'Coders-Of-Pune-Events',
    branch: 'main',
    path: 'data/events.json'
  };

  // Strict in-memory only (no localStorage, no sessionStorage, no cookies)
  const inMemorySavedIds = new Set();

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

  async function fetchStaticEventsJson() {
    try {
      const res = await fetch(`/data/events.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return normalizeDataset(await res.json());
    } catch (err) {
      console.warn('Could not load /data/events.json:', err);
      return normalizeDataset({});
    }
  }

  async function loadData() {
    try {
      const res = await fetch(`${FUNCTION_ENDPOINT}?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const json = await res.json();
          if (json && Array.isArray(json.events)) {
            return { ...normalizeDataset(json), _source: 'global-function' };
          }
        }
      }
    } catch {
      // Fallback to static /data/events.json when running locally without Netlify Functions
    }
    const staticData = await fetchStaticEventsJson();
    return { ...staticData, _source: 'static-json' };
  }

  async function getGlobalStatus() {
    try {
      const res = await fetch(`${FUNCTION_ENDPOINT}?status=1&t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return { functionAvailable: false, githubConfigured: false };
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return { functionAvailable: false, githubConfigured: false };
      const data = await res.json();
      return { functionAvailable: true, ...data };
    } catch {
      return { functionAvailable: false, githubConfigured: false };
    }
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

  /* ---- Direct GitHub Fallback (only when running outside Netlify, e.g., localhost without Netlify CLI) ---- */
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function applyLocalMutation(dataset, action, payload) {
    const now = new Date().toISOString();
    if (action === 'upsertEvent') {
      const idx = dataset.events.findIndex((e) => e.id === payload.id);
      const rec = { ...payload, updatedAt: now, createdAt: idx >= 0 ? (dataset.events[idx].createdAt || now) : now };
      if (idx >= 0) dataset.events[idx] = rec;
      else dataset.events.unshift(rec);
      return `Update event: ${rec.title}`;
    }
    if (action === 'deleteEvent') {
      dataset.events = dataset.events.filter((e) => e.id !== payload.id);
      return `Delete event: ${payload.id}`;
    }
    if (action === 'upsertOpportunity') {
      const idx = dataset.opportunities.findIndex((o) => o.id === payload.id);
      const rec = { ...payload, updatedAt: now, createdAt: idx >= 0 ? (dataset.opportunities[idx].createdAt || now) : now };
      if (idx >= 0) dataset.opportunities[idx] = rec;
      else dataset.opportunities.unshift(rec);
      return `Update opportunity: ${rec.title}`;
    }
    if (action === 'deleteOpportunity') {
      dataset.opportunities = dataset.opportunities.filter((o) => o.id !== payload.id);
      return `Delete opportunity: ${payload.id}`;
    }
    if (action === 'upsertUpdate') {
      const idx = dataset.updates.findIndex((u) => u.id === payload.id);
      const rec = { ...payload, updatedAt: now, createdAt: idx >= 0 ? (dataset.updates[idx].createdAt || now) : now };
      if (idx >= 0) dataset.updates[idx] = rec;
      else dataset.updates.unshift(rec);
      return `Update community post: ${rec.title}`;
    }
    if (action === 'deleteUpdate') {
      dataset.updates = dataset.updates.filter((u) => u.id !== payload.id);
      return 'Delete community update';
    }
    if (action === 'importAll') {
      const norm = normalizeDataset(payload);
      dataset.events = norm.events;
      dataset.opportunities = norm.opportunities;
      dataset.updates = norm.updates;
      return 'Import events.json via Coders of Pune Admin';
    }
    throw new Error('Unsupported action.');
  }

  async function directGitHubMutate(action, payload, token) {
    if (!token) {
      throw new Error(
        'Global publishing requires Netlify Functions (/.netlify/functions/content) with GITHUB_TOKEN, or a session GitHub token.'
      );
    }
    const apiUrl = `https://api.github.com/repos/${REPO_CONFIG.owner}/${REPO_CONFIG.repo}/contents/${REPO_CONFIG.path}`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    let sha = null;
    let dataset = normalizeDataset({});
    const getRes = await fetch(`${apiUrl}?ref=${REPO_CONFIG.branch}&t=${Date.now()}`, { headers });
    if (getRes.ok) {
      const fileObj = await getRes.json();
      sha = fileObj.sha || null;
      dataset = normalizeDataset(JSON.parse(base64ToUtf8(fileObj.content || '')));
    } else if (getRes.status !== 404) {
      const errBody = await getRes.json().catch(() => ({}));
      throw new Error(errBody.message || `GitHub read failed (${getRes.status})`);
    }

    const message = applyLocalMutation(dataset, action, payload);
    dataset.meta.updatedAt = new Date().toISOString();

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message,
        content: utf8ToBase64(JSON.stringify(dataset, null, 2) + '\n'),
        branch: REPO_CONFIG.branch,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      const errBody = await putRes.json().catch(() => ({}));
      throw new Error(errBody.message || `GitHub commit failed (${putRes.status})`);
    }

    const result = await putRes.json();
    return { ok: true, data: dataset, commitUrl: result.commit?.html_url || '' };
  }

  async function mutateGlobal(action, payload) {
    const auth = global.COPAdminAuth?.getSession?.();
    if (!auth) {
      throw new Error('Organizer session expired. Please sign in again.');
    }

    let response;
    try {
      response = await fetch(FUNCTION_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: auth.email,
          password: auth.password,
          sessionGithubToken: auth.githubToken || '',
          action,
          payload
        })
      });
    } catch {
      // Network/function missing locally
      return directGitHubMutate(action, payload, auth.githubToken || '');
    }

    const ct = response.headers.get('content-type') || '';
    if (!ct.includes('application/json') && (response.status === 404 || response.status === 405 || response.status === 501)) {
      return directGitHubMutate(action, payload, auth.githubToken || '');
    }

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || `Save failed (${response.status})`);
    }
    return result;
  }

  async function upsertEvent(eventObj) {
    return mutateGlobal('upsertEvent', eventObj);
  }

  async function deleteEvent(id) {
    return mutateGlobal('deleteEvent', { id });
  }

  async function upsertOpportunity(oppObj) {
    return mutateGlobal('upsertOpportunity', oppObj);
  }

  async function deleteOpportunity(id) {
    return mutateGlobal('deleteOpportunity', { id });
  }

  async function upsertUpdate(updObj) {
    return mutateGlobal('upsertUpdate', updObj);
  }

  async function deleteUpdate(id) {
    return mutateGlobal('deleteUpdate', { id });
  }

  async function exportJsonString() {
    const data = await loadData();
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

  async function importJsonString(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.events)) {
      throw new Error('Invalid events.json format. Expected an object with an "events" array.');
    }
    return mutateGlobal('importAll', parsed);
  }

  /* ---- In-memory Visitor Bookmarks (No localStorage / cookies) ---- */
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
    loadData,
    getGlobalStatus,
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
    getSavedIds,
    isEventSaved,
    toggleSaveEvent
  };
})(window);
