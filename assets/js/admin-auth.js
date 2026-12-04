/* ==========================================================================
   Coders of Pune — Single-Owner Organizer Authentication (In-Memory Only)
   Zero localStorage, zero sessionStorage, zero cookies.
   ========================================================================== */

(function (global) {
  'use strict';

  const OWNER_EMAIL = 'shravanshidruk1605@gmail.com';
  const OWNER_PASS = 'shidruk@1605';

  let inMemorySession = null;

  function getSession() {
    return inMemorySession;
  }

  function isAuthenticated() {
    return Boolean(inMemorySession && inMemorySession.email === OWNER_EMAIL);
  }

  function login(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');

    if (cleanEmail === OWNER_EMAIL.toLowerCase() && cleanPass === OWNER_PASS) {
      inMemorySession = {
        email: OWNER_EMAIL,
        password: cleanPass,
        role: 'owner',
        githubToken: '',
        loggedInAt: new Date().toISOString()
      };
      return { ok: true, session: inMemorySession };
    }

    return { ok: false, error: 'Invalid organizer email or password.' };
  }

  function setSessionGithubToken(token) {
    if (inMemorySession) {
      inMemorySession.githubToken = String(token || '').trim();
    }
  }

  function logout() {
    inMemorySession = null;
  }

  global.COPAdminAuth = {
    isAuthenticated,
    getSession,
    login,
    setSessionGithubToken,
    logout
  };
})(window);
