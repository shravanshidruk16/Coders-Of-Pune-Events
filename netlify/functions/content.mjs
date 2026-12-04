/* ==========================================================================
   Coders of Pune — Global Content Endpoint (Netlify Function + GitHub Store)
   Reads and updates /data/events.json on GitHub so all changes are global.
   ========================================================================== */

const DEFAULT_OWNER = 'shravanshidruk16';
const DEFAULT_REPO = 'Coders-Of-Pune-Events';
const DEFAULT_BRANCH = 'main';
const DEFAULT_PATH = 'data/events.json';

const OWNER_EMAIL = (process.env.ADMIN_EMAIL || 'shravanshidruk1605@gmail.com').trim().toLowerCase();
const OWNER_PASSWORD = process.env.ADMIN_PASSWORD || 'shidruk@1605';

function getRepoConfig() {
  return {
    owner: (process.env.GITHUB_OWNER || DEFAULT_OWNER).trim(),
    repo: (process.env.GITHUB_REPO || DEFAULT_REPO).trim(),
    branch: (process.env.GITHUB_BRANCH || DEFAULT_BRANCH).trim(),
    path: (process.env.GITHUB_PATH || DEFAULT_PATH).trim(),
    envToken: (process.env.GITHUB_TOKEN || '').trim()
  };
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
    },
    body: JSON.stringify(payload)
  };
}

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

async function readGitHubFile(cfg, token) {
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path}?ref=${encodeURIComponent(cfg.branch)}&t=${Date.now()}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Coders-Of-Pune-Events-App'
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(apiUrl, { headers });
  if (res.status === 404) {
    return { sha: null, data: normalizeDataset({}) };
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || `GitHub read failed (${res.status})`);
  }

  const fileObj = await res.json();
  const decoded = Buffer.from((fileObj.content || '').replace(/\s/g, ''), 'base64').toString('utf8');
  return {
    sha: fileObj.sha || null,
    data: normalizeDataset(JSON.parse(decoded))
  };
}

async function writeGitHubFile(cfg, token, sha, dataset, commitMessage) {
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path}`;
  dataset.meta.updatedAt = new Date().toISOString();
  const contentText = JSON.stringify(dataset, null, 2) + '\n';

  const body = {
    message: commitMessage,
    content: Buffer.from(contentText, 'utf8').toString('base64'),
    branch: cfg.branch
  };
  if (sha) body.sha = sha;

  const res = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Coders-Of-Pune-Events-App'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || `GitHub write failed (${res.status})`);
  }

  const result = await res.json();
  return {
    commitUrl: result.commit?.html_url || '',
    sha: result.content?.sha || null
  };
}

function applyMutation(dataset, action, payload) {
  const now = new Date().toISOString();

  if (action === 'upsertEvent') {
    const idx = dataset.events.findIndex((e) => e.id === payload.id);
    const record = {
      ...payload,
      updatedAt: now,
      createdAt: idx >= 0 ? (dataset.events[idx].createdAt || now) : (payload.createdAt || now)
    };
    if (idx >= 0) dataset.events[idx] = record;
    else dataset.events.unshift(record);
    return `Update event: ${record.title}`;
  }

  if (action === 'deleteEvent') {
    const target = dataset.events.find((e) => e.id === payload.id);
    dataset.events = dataset.events.filter((e) => e.id !== payload.id);
    return `Delete event: ${target?.title || payload.id}`;
  }

  if (action === 'upsertOpportunity') {
    const idx = dataset.opportunities.findIndex((o) => o.id === payload.id);
    const record = {
      ...payload,
      updatedAt: now,
      createdAt: idx >= 0 ? (dataset.opportunities[idx].createdAt || now) : (payload.createdAt || now)
    };
    if (idx >= 0) dataset.opportunities[idx] = record;
    else dataset.opportunities.unshift(record);
    return `Update opportunity: ${record.title}`;
  }

  if (action === 'deleteOpportunity') {
    const target = dataset.opportunities.find((o) => o.id === payload.id);
    dataset.opportunities = dataset.opportunities.filter((o) => o.id !== payload.id);
    return `Delete opportunity: ${target?.title || payload.id}`;
  }

  if (action === 'upsertUpdate') {
    const idx = dataset.updates.findIndex((u) => u.id === payload.id);
    const record = {
      ...payload,
      updatedAt: now,
      createdAt: idx >= 0 ? (dataset.updates[idx].createdAt || now) : (payload.createdAt || now)
    };
    if (idx >= 0) dataset.updates[idx] = record;
    else dataset.updates.unshift(record);
    return `Update community post: ${record.title}`;
  }

  if (action === 'deleteUpdate') {
    dataset.updates = dataset.updates.filter((u) => u.id !== payload.id);
    return 'Delete community update';
  }

  if (action === 'importAll') {
    const normalized = normalizeDataset(payload);
    dataset.events = normalized.events;
    dataset.opportunities = normalized.opportunities;
    dataset.updates = normalized.updates;
    return 'Import events.json via Coders of Pune Admin';
  }

  throw new Error('Unsupported action.');
}

export async function handler(event) {
  const cfg = getRepoConfig();

  if (event.httpMethod === 'GET') {
    if (event.queryStringParameters?.status === '1') {
      return jsonResponse(200, {
        ok: true,
        githubConfigured: Boolean(cfg.envToken),
        owner: cfg.owner,
        repo: cfg.repo,
        branch: cfg.branch
      });
    }

    try {
      const { data } = await readGitHubFile(cfg, cfg.envToken);
      return jsonResponse(200, data);
    } catch (err) {
      return jsonResponse(502, { error: err.message || 'Failed to read global data.' });
    }
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method Not Allowed' });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (email !== OWNER_EMAIL || password !== OWNER_PASSWORD) {
    return jsonResponse(401, { error: 'Unauthorized organizer credentials.' });
  }

  const token = cfg.envToken || String(body.sessionGithubToken || '').trim();
  if (!token) {
    return jsonResponse(400, {
      code: 'MISSING_GITHUB_TOKEN',
      error:
        'Global publish token is not configured on Netlify yet. Add GITHUB_TOKEN in Netlify Environment Variables or paste your GitHub token in the Admin Sync box.'
    });
  }

  try {
    const { sha, data } = await readGitHubFile(cfg, token);
    const commitMsg = applyMutation(data, body.action, body.payload || {});
    const writeRes = await writeGitHubFile(cfg, token, sha, data, commitMsg);
    return jsonResponse(200, {
      ok: true,
      data,
      commitUrl: writeRes.commitUrl
    });
  } catch (err) {
    return jsonResponse(500, { error: err.message || 'Failed to save globally.' });
  }
}
