/* ===== Estado global de interface + filtros =====
   Porta o `useUiStore` e o `useFiltersStore` do React.
   Chaves de persistência: "ac-ui" e "ac-filters".

   A COMPETÊNCIA mora aqui, em `Filters`: ela é o eixo do sistema. Trocá-la no
   topo refiltra obrigações, documentos, honorários e impostos de uma vez, e
   como o valor é persistido ela sobrevive à troca de página. */
(function (global) {
  const STORAGE_KEY = 'ac-ui';
  const FILTERS_KEY = 'ac-filters';

  const DEFAULTS = {
    darkMode: false,
    sidebarCollapsed: false,
    sidebarMobileOpen: false,
    cookiesAccepted: false,
    showCookieBanner: false,
  };

  let state = Object.assign({}, DEFAULTS);
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        state = Object.assign({}, DEFAULTS, {
          darkMode: !!p.darkMode,
          sidebarCollapsed: !!p.sidebarCollapsed,
          cookiesAccepted: !!p.cookiesAccepted,
        });
      }
    } catch (_) {}
  }

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          darkMode: state.darkMode,
          sidebarCollapsed: state.sidebarCollapsed,
          cookiesAccepted: state.cookiesAccepted,
        })
      );
    } catch (_) {}
  }

  function set(patch) {
    state = Object.assign({}, state, patch);
    persist();
    Array.from(listeners).forEach(function (cb) {
      cb(state);
    });
  }

  function applyTheme() {
    const root = document.documentElement;
    if (state.darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }

  function notify(message, type, duration) {
    if (global.UIToast) global.UIToast(message, type, duration);
    else console.log('[notify]', message);
  }

  load();
  applyTheme();

  global.UIState = {
    get: function () {
      return state;
    },
    set: set,
    subscribe: function (cb) {
      listeners.add(cb);
      return function () {
        listeners.delete(cb);
      };
    },
    applyTheme: applyTheme,
    toggleDarkMode: function () {
      set({ darkMode: !state.darkMode });
      applyTheme();
    },
    setDarkMode: function (val) {
      set({ darkMode: !!val });
      applyTheme();
    },
    toggleSidebar: function () {
      set({ sidebarCollapsed: !state.sidebarCollapsed });
    },
    toggleSidebarMobile: function (val) {
      set({ sidebarMobileOpen: val !== undefined ? !!val : !state.sidebarMobileOpen });
    },
    acceptCookies: function () {
      set({ cookiesAccepted: true, showCookieBanner: false });
    },
    declineCookies: function () {
      set({ cookiesAccepted: false, showCookieBanner: false });
    },
    openCookieBanner: function () {
      set({ showCookieBanner: true });
    },
    closeCookieBanner: function () {
      set({ showCookieBanner: false });
    },
    notify: notify,
    notifySuccess: function (m) {
      notify(m, 'success');
    },
    notifyError: function (m) {
      notify(m, 'error');
    },
    notifyWarning: function (m) {
      notify(m, 'warning');
    },
  };

  // ==========================================================================
  // Filtros — porta o useFiltersStore. Chave "ac-filters".
  // As buscas não são persistidas (só competência, regime, situação e afins),
  // igual ao `partialize` do React.
  // ==========================================================================

  const EMPTY_CLIENTS = { clientSearch: '', regime: 'todos', active: 'todos' };
  const EMPTY_OBLIGATIONS = { obligationStatus: 'todas', obligationOwner: 'todos', obligationSearch: '' };
  const EMPTY_DOCS = { docStatus: 'todos', docKind: 'todos', docSearch: '' };

  const FILTER_DEFAULTS = Object.assign(
    { competence: null, feeStatus: 'todos', taxStatus: 'todos', taxKind: 'todos' },
    EMPTY_CLIENTS,
    EMPTY_OBLIGATIONS,
    EMPTY_DOCS
  );

  let filters = Object.assign({}, FILTER_DEFAULTS);
  const filterListeners = new Set();

  /** As competências vivem em `Data` — sem elas o padrão fica nulo. */
  function competences() {
    return (global.Data && global.Data.COMPETENCES) || [];
  }
  function defaultCompetence() {
    return (global.Data && global.Data.DEFAULT_COMPETENCE) || null;
  }

  /** Chamado por `data.js` assim que as competências existem. */
  function hydrate() {
    filters.competence = defaultCompetence();
    try {
      const raw = localStorage.getItem(FILTERS_KEY);
      if (raw) {
        const p = JSON.parse(raw) || {};
        filters = Object.assign({}, filters, {
          regime: p.regime || FILTER_DEFAULTS.regime,
          active: p.active || FILTER_DEFAULTS.active,
          obligationStatus: p.obligationStatus || FILTER_DEFAULTS.obligationStatus,
          docStatus: p.docStatus || FILTER_DEFAULTS.docStatus,
          docKind: p.docKind || FILTER_DEFAULTS.docKind,
          feeStatus: p.feeStatus || FILTER_DEFAULTS.feeStatus,
          taxStatus: p.taxStatus || FILTER_DEFAULTS.taxStatus,
          taxKind: p.taxKind || FILTER_DEFAULTS.taxKind,
          // Uma competência gravada num mês que já saiu do conjunto volta ao
          // padrão — é o mesmo cuidado do `merge` do React.
          competence: p.competence && competences().indexOf(p.competence) >= 0 ? p.competence : defaultCompetence(),
        });
      }
    } catch (_) {}
  }

  function filtersPersist() {
    try {
      localStorage.setItem(
        FILTERS_KEY,
        JSON.stringify({
          competence: competences().indexOf(filters.competence) >= 0 ? filters.competence : defaultCompetence(),
          regime: filters.regime,
          active: filters.active,
          obligationStatus: filters.obligationStatus,
          docStatus: filters.docStatus,
          docKind: filters.docKind,
          feeStatus: filters.feeStatus,
          taxStatus: filters.taxStatus,
          taxKind: filters.taxKind,
        })
      );
    } catch (_) {}
  }

  function filtersSet(patch) {
    filters = Object.assign({}, filters, patch);
    filtersPersist();
    Array.from(filterListeners).forEach(function (cb) {
      cb(filters);
    });
  }

  global.Filters = {
    hydrate: hydrate,
    get: function () {
      return filters;
    },
    subscribe: function (cb) {
      filterListeners.add(cb);
      return function () {
        filterListeners.delete(cb);
      };
    },
    setCompetence: function (value) {
      filtersSet({ competence: competences().indexOf(value) >= 0 ? value : defaultCompetence() });
    },
    setClientSearch: function (value) {
      filtersSet({ clientSearch: value });
    },
    setRegime: function (value) {
      filtersSet({ regime: value });
    },
    setActive: function (value) {
      filtersSet({ active: value });
    },
    setObligationStatus: function (value) {
      filtersSet({ obligationStatus: value });
    },
    setObligationOwner: function (value) {
      filtersSet({ obligationOwner: value });
    },
    setObligationSearch: function (value) {
      filtersSet({ obligationSearch: value });
    },
    setDocStatus: function (value) {
      filtersSet({ docStatus: value });
    },
    setDocKind: function (value) {
      filtersSet({ docKind: value });
    },
    setDocSearch: function (value) {
      filtersSet({ docSearch: value });
    },
    setFeeStatus: function (value) {
      filtersSet({ feeStatus: value });
    },
    setTaxStatus: function (value) {
      filtersSet({ taxStatus: value });
    },
    setTaxKind: function (value) {
      filtersSet({ taxKind: value });
    },
    clearClients: function () {
      filtersSet(Object.assign({}, EMPTY_CLIENTS));
    },
    clearObligations: function () {
      filtersSet(Object.assign({}, EMPTY_OBLIGATIONS));
    },
    clearDocs: function () {
      filtersSet(Object.assign({}, EMPTY_DOCS));
    },
    clientFilterCount: function () {
      return [filters.clientSearch !== '', filters.regime !== 'todos', filters.active !== 'todos'].filter(Boolean).length;
    },
    obligationFilterCount: function () {
      return [
        filters.obligationSearch !== '',
        filters.obligationStatus !== 'todas',
        filters.obligationOwner !== 'todos',
      ].filter(Boolean).length;
    },
    docFilterCount: function () {
      return [filters.docSearch !== '', filters.docStatus !== 'todos', filters.docKind !== 'todos'].filter(Boolean).length;
    },
  };
})(window);
