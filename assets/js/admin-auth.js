/* ==========================================================================
   Coders of Pune — Single-Owner Organizer Authentication (Supabase Verified)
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

  async function login(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');

    if (cleanEmail !== OWNER_EMAIL.toLowerCase() || cleanPass !== OWNER_PASS) {
      return { ok: false, error: 'Invalid organizer email or password.' };
    }

    if (global.COPStore?.isConfigured?.()) {
      try {
        const verified = await global.COPStore.verifyAdmin(cleanEmail, cleanPass);
        if (!verified) {
          return { ok: false, error: 'Invalid organizer credentials.' };
        }
      } catch (err) {
        return { ok: false, error: err.message || 'Could not reach Supabase database.' };
      }
    }

    inMemorySession = {
      email: OWNER_EMAIL,
      password: cleanPass,
      role: 'owner',
      loggedInAt: new Date().toISOString()
    };
    return { ok: true, session: inMemorySession };
  }

  function logout() {
    inMemorySession = null;
  }

  global.COPAdminAuth = {
    isAuthenticated,
    getSession,
    login,
    logout
  };
})(window);
