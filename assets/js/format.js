/* ===== Format helpers — porta o React src/lib/format.ts =====
   Moeda, número, data, competência, porcentagem e tamanho de arquivo no
   idioma ativo. As contas do escritório (atraso, imposto, inadimplência) ficam
   em `query.js`; aqui mora só a apresentação. */
(function (global) {
  const LOCALE_MAP = {
    'pt-BR': { locale: 'pt-BR', currency: 'BRL' },
    en: { locale: 'en-US', currency: 'USD' },
    es: { locale: 'es-ES', currency: 'EUR' },
  };

  function cfgFor(lang) {
    return LOCALE_MAP[lang || 'pt-BR'] || LOCALE_MAP['pt-BR'];
  }

  /** Moeda respeitando o idioma ativo (BRL por padrão). */
  function formatCurrency(value, lang) {
    const cfg = cfgFor(lang);
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  /** Número compacto, ex.: 2840 -> 2,8 mil */
  function formatCompact(value, lang) {
    return new Intl.NumberFormat(cfgFor(lang).locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  }

  /** Data + hora (short) no idioma ativo. */
  function formatDateTime(iso, lang) {
    return new Intl.DateTimeFormat(cfgFor(lang).locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
  }

  /** Data (medium) no idioma ativo. */
  function formatDate(iso, lang) {
    return new Intl.DateTimeFormat(cfgFor(lang).locale, { dateStyle: 'medium' }).format(new Date(iso));
  }

  /** Só HH:mm. */
  function formatTime(iso, lang) {
    return new Intl.DateTimeFormat(cfgFor(lang).locale, { timeStyle: 'short' }).format(new Date(iso));
  }

  /** Inteiro com separador de milhar. */
  function formatNumber(value, lang) {
    return new Intl.NumberFormat(cfgFor(lang).locale).format(value);
  }

  /** Duração legível a partir de minutos, ex.: 90 -> "1h30", 45 -> "45min". */
  function formatDuration(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return m + 'min';
    if (m === 0) return h + 'h';
    return h + 'h' + String(m).padStart(2, '0');
  }

  /** Competência `YYYY-MM` por extenso, ex.: "julho de 2026" / "July 2026". */
  function formatCompetence(competence, lang) {
    const cfg = cfgFor(lang);
    const parts = String(competence || '').split('-').map(Number);
    const y = parts[0];
    const m = parts[1];
    if (!y || !m) return competence;
    const label = new Intl.DateTimeFormat(cfg.locale, { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  /** Competência curta, ex.: "jul/26". */
  function formatCompetenceShort(competence, lang) {
    const cfg = cfgFor(lang);
    const parts = String(competence || '').split('-').map(Number);
    const y = parts[0];
    const m = parts[1];
    if (!y || !m) return competence;
    const month = new Intl.DateTimeFormat(cfg.locale, { month: 'short' }).format(new Date(y, m - 1, 1)).replace('.', '');
    return month + '/' + String(y).slice(2);
  }

  /** Fração para porcentagem, ex.: 0.0925 -> "9,25%". */
  function formatPercent(value, lang, digits) {
    if (digits == null) digits = 2;
    return new Intl.NumberFormat(cfgFor(lang).locale, {
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  }

  /** Variação com sinal, ex.: 0.068 -> "+6,8%". */
  function formatSignedPercent(value, lang, digits) {
    if (digits == null) digits = 1;
    return new Intl.NumberFormat(cfgFor(lang).locale, {
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      signDisplay: 'exceptZero',
    }).format(value);
  }

  /** Tamanho de arquivo a partir de KB, ex.: 1536 -> "1,5 MB". */
  function formatFileSize(kb, lang) {
    const cfg = cfgFor(lang);
    if (kb < 1024) return new Intl.NumberFormat(cfg.locale, { maximumFractionDigits: 0 }).format(kb) + ' KB';
    return new Intl.NumberFormat(cfg.locale, { maximumFractionDigits: 1 }).format(kb / 1024) + ' MB';
  }

  global.Format = {
    formatCurrency: formatCurrency,
    formatCompact: formatCompact,
    formatDateTime: formatDateTime,
    formatDate: formatDate,
    formatTime: formatTime,
    formatNumber: formatNumber,
    formatDuration: formatDuration,
    formatCompetence: formatCompetence,
    formatCompetenceShort: formatCompetenceShort,
    formatPercent: formatPercent,
    formatSignedPercent: formatSignedPercent,
    formatFileSize: formatFileSize,
  };
})(window);
