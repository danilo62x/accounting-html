/* ===== i18n leve — carrega o JSON do idioma e resolve t() com interpolação =====
   O caminho do fetch é RELATIVO de propósito: caminho absoluto quebra a página
   quando o template é servido de uma subpasta (foi o que deixou uma leva de
   prévias em branco). Chave de persistência: "ac-lang".

   Plural: as chaves seguem o padrão do i18next v4 (`<chave>_one` /
   `<chave>_other`) e a categoria é escolhida por `Intl.PluralRules` do idioma
   ativo — não por `count === 1`. Assim "1 obrigação" e "0 obrigações" saem
   certos em pt-BR, en e es sem regra escrita à mão. */
(function (global) {
  const LANGUAGES = [
    { code: 'pt-BR', label: 'Português', flag: '🇧🇷' },
    { code: 'en', label: 'English', flag: '🇺🇸' },
    { code: 'es', label: 'Español', flag: '🇪🇸' },
  ];

  let dict = {};
  let current = (function () {
    try {
      const saved = localStorage.getItem('ac-lang');
      if (saved) return saved;
      // Detecção pelo navegador, igual ao LanguageDetector do React.
      const nav = (navigator.language || 'pt-BR').toLowerCase();
      if (nav.indexOf('pt') === 0) return 'pt-BR';
      if (nav.indexOf('es') === 0) return 'es';
      if (nav.indexOf('en') === 0) return 'en';
      return 'pt-BR';
    } catch (_) {
      return 'pt-BR';
    }
  })();

  const readyCallbacks = [];
  let isReady = false;

  // Um seletor por idioma, criado uma única vez.
  const pluralCache = {};
  function pluralRules(lang) {
    if (!pluralCache[lang]) {
      try {
        pluralCache[lang] = new Intl.PluralRules(lang);
      } catch (_) {
        pluralCache[lang] = new Intl.PluralRules('en');
      }
    }
    return pluralCache[lang];
  }

  function lookup(key) {
    return String(key || '')
      .split('.')
      .reduce(function (o, k) {
        return o && o[k] != null ? o[k] : undefined;
      }, dict);
  }

  /**
   * t(key, opts?) — opts pode trazer { count, ... } para interpolar {{var}}.
   * Com `count`, tenta `<key>_<categoria CLDR>` e cai em `_other` e depois na
   * chave nua.
   */
  function t(key, opts) {
    opts = opts || {};
    let v;
    if (opts.count != null) {
      const category = pluralRules(current).select(Number(opts.count));
      v = lookup(key + '_' + category);
      if (typeof v !== 'string') v = lookup(key + '_other');
    }
    if (typeof v !== 'string') v = lookup(key);
    if (typeof v !== 'string') {
      return typeof opts === 'string' ? opts : opts.defaultValue != null ? opts.defaultValue : key;
    }
    return v.replace(/\{\{(\w+)\}\}/g, function (m, name) {
      return opts[name] != null ? String(opts[name]) : m;
    });
  }

  /** tArr(key) — devolve um valor de array, ou [] se não existir. */
  function tArr(key) {
    const v = lookup(key);
    return Array.isArray(v) ? v : [];
  }

  /** has(key) — a chave existe no dicionário ativo? */
  function has(key) {
    return typeof lookup(key) === 'string';
  }

  function apply(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach(function (el) {
      const v = lookup(el.getAttribute('data-i18n'));
      if (typeof v === 'string') el.textContent = v;
    });
    (root || document).querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      const v = lookup(el.getAttribute('data-i18n-ph'));
      if (typeof v === 'string') el.setAttribute('placeholder', v);
    });
  }

  function load(lang) {
    return fetch('assets/i18n/' + lang + '.json')
      .then(function (res) {
        return res.json();
      })
      .catch(function () {
        return {};
      })
      .then(function (json) {
        dict = json || {};
        document.documentElement.lang = lang;
        apply(document);
        isReady = true;
        document.dispatchEvent(new CustomEvent('i18n:changed', { detail: { lang: lang } }));
        while (readyCallbacks.length) readyCallbacks.shift()();
      });
  }

  function setLang(lang) {
    current = lang;
    try {
      localStorage.setItem('ac-lang', lang);
    } catch (_) {}
    return load(lang);
  }

  function whenReady(cb) {
    if (isReady) cb();
    else readyCallbacks.push(cb);
  }

  global.I18n = {
    LANGUAGES: LANGUAGES,
    t: t,
    tArr: tArr,
    has: has,
    apply: apply,
    setLang: setLang,
    whenReady: whenReady,
    getLang: function () {
      return current;
    },
    isReady: function () {
      return isReady;
    },
    init: function () {
      return load(current);
    },
  };

  global.I18n.init();
})(window);
