/* ==========================================================================
   Coders of Pune — Single-Owner Organizer Authentication
   ========================================================================== */

(function (global) {
  'use strict';

  const OWNER_EMAIL = 'shravanshidruk1605@gmail.com';
  const OWNER_PASS = 'shidruk@1605';
  const SESSION_KEY = 'cop_owner_session_v1';
  const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.email !== OWNER_EMAIL) return null;
      if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function isAuthenticated() {
    return Boolean(getSession());
  }

  function login(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');

    if (cleanEmail === OWNER_EMAIL.toLowerCase() && cleanPass === OWNER_PASS) {
      const session = {
        email: OWNER_EMAIL,
        role: 'owner',
        loggedInAt: new Date().toISOString(),
        expiresAt: Date.now() + SESSION_TTL_MS
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, session };
    }

    return { ok: false, error: 'Invalid organizer email or password.' };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = '/admin/index.html';
  }

  function requireAuth() {
    if (!isAuthenticated()) {
      window.location.replace('/admin/index.html');
      return false;
    }
    return true;
  }

  global.COPAdminAuth = {
    isAuthenticated,
    getSession,
    login,
    logout,
    requireAuth
  };
})(window);
