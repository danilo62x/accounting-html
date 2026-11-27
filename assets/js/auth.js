/* ===== Auth (fictícia) — porta o useAuthStore do React. Chave: "ac-auth" =====
   Qualquer e-mail/senha não vazios entram. Demo: contador@balanco.com / demo123.
   requireAuth() guarda as páginas app-*.html -> login.html?redirect=... */
(function (global) {
  const STORAGE_KEY = 'ac-auth';
  const DEMO_CREDENTIALS = { email: 'contador@balanco.com', password: 'demo123' };

  let user = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) user = JSON.parse(raw).user || null;
  } catch (_) {}

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: user }));
    } catch (_) {}
  }

  function isAuthenticated() {
    return user !== null;
  }
  function getUser() {
    return user;
  }

  // Autenticação fictícia: qualquer e-mail/senha não vazios entram.
  function login(email, password) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        if (!email || !password) return resolve(false);
        const isDemo = email === DEMO_CREDENTIALS.email;
        const raw = email.split('@')[0].replace(/[._-]/g, ' ') || 'Contador';
        const name = isDemo ? 'Marina Bastos' : raw.charAt(0).toUpperCase() + raw.slice(1);
        user = {
          id: 1,
          name: name,
          email: email,
          role: 'Contadora responsável',
          organization: 'Balanço',
        };
        persist();
        resolve(true);
      }, 500);
    });
  }

  function register(name, email, password) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        if (!name || !email || !password) return resolve(false);
        user = { id: 1, name: name, email: email, role: 'Contadora responsável', organization: '' };
        persist();
        resolve(true);
      }, 500);
    });
  }

  function logout() {
    user = null;
    persist();
  }

  function updateProfile(patch) {
    if (!user) return;
    user = Object.assign({}, user, patch);
    persist();
  }

  // Sem sessão, manda para login.html?redirect=<página atual>.
  function requireAuth() {
    if (!isAuthenticated()) {
      const here = window.location.pathname.split('/').pop() || 'index.html';
      const search = window.location.search || '';
      window.location.href = 'login.html?redirect=' + encodeURIComponent(here + search);
      return false;
    }
    return true;
  }

  global.Auth = {
    DEMO_CREDENTIALS: DEMO_CREDENTIALS,
    isAuthenticated: isAuthenticated,
    getUser: getUser,
    login: login,
    register: register,
    logout: logout,
    updateProfile: updateProfile,
    requireAuth: requireAuth,
  };
})(window);
