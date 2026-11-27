/* ===== Layout do Balanço (três cascas) + biblioteca de componentes =====
   Casca PUBLIC (navbar + rodapé) para o site, casca APP (sidebar + topbar) para
   as páginas app-*.html e casca BLANK (autenticação / 404). A escolha vem de
   <body data-shell>. Expõe os helpers UI.* e liga os handlers de tema, idioma,
   menus, abas, filtros e diálogos.

   Os diálogos que aparecem em mais de uma tela (fechar obrigação, recusar
   documento e reajustar honorário) moram aqui, porque as regras que eles
   aplicam — recusa exige motivo, prorrogação só empurra o prazo para frente,
   reajuste guarda o valor anterior — precisam ser as mesmas em todo lugar.

   DELEGAÇÃO: os listeners de `document` são ligados UMA única vez, com guarda
   `bound`. Religá-los a cada re-render (o `#page` muda, mas o `document` não)
   faria o mesmo clique disparar duas vezes depois de uma troca de idioma. */
(function (global) {
  const SHELL = (document.body.getAttribute('data-shell') || 'public').toLowerCase();
  const BASE_TITLE = 'Balanço — Escritório contábil';

  function t(key, opts) {
    return global.I18n ? global.I18n.t(key, opts) : key;
  }
  function tArr(key) {
    return global.I18n ? global.I18n.tArr(key) : [];
  }
  function lang() {
    return global.I18n ? global.I18n.getLang() : 'pt-BR';
  }

  const F = global.Format;
  const Q = global.Query;
  const D = global.Data;

  const fmt = function (v) {
    return F.formatCurrency(v, lang());
  };
  const fmtCompact = function (v) {
    return F.formatCompact(v, lang());
  };
  const fmtNumber = function (v) {
    return F.formatNumber(v, lang());
  };
  const fmtDate = function (v) {
    return F.formatDate(v, lang());
  };
  const fmtDateTime = function (v) {
    return F.formatDateTime(v, lang());
  };
  const fmtCompetence = function (v) {
    return F.formatCompetence(v, lang());
  };
  const fmtCompetenceShort = function (v) {
    return F.formatCompetenceShort(v, lang());
  };
  const fmtPercent = function (v, digits) {
    return F.formatPercent(v, lang(), digits);
  };
  const fmtSignedPercent = function (v, digits) {
    return F.formatSignedPercent(v, lang(), digits);
  };
  const fmtFileSize = function (v) {
    return F.formatFileSize(v, lang());
  };

  const LANGS = global.I18n ? global.I18n.LANGUAGES : [{ code: 'pt-BR', flag: '🇧🇷', label: 'Português' }];

  /** Escapa um valor usado dentro de um atributo ou de um nó de texto. */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Um campo que guarda chave de i18n (`docTitles.notas-saida`) é traduzido; um
   * texto livre digitado pelo usuário (motivo de recusa) sai como está.
   */
  function tKeyOrText(value) {
    if (!value) return '';
    return Q.isI18nKey(value) ? t(value) : value;
  }

  /** Título do documento: "<página> · Balanço — Escritório contábil". */
  function setTitle(title) {
    document.title = title ? title + ' · ' + BASE_TITLE : BASE_TITLE;
  }

  // Carrega os scripts compartilhados uma única vez (pwa).
  (function loadScriptsOnce() {
    ['assets/js/pwa.js'].forEach(function (src) {
      if (!document.querySelector('script[src="' + src + '"]')) {
        const sc = document.createElement('script');
        sc.src = src;
        document.head.appendChild(sc);
      }
    });
  })();

  const control =
    'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

  // ============================================================
  // Helpers de renderização compartilhados
  // ============================================================
  function langMenu() {
    return LANGS.map(function (l) {
      return (
        '<button type="button" class="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 ' +
        (l.code === lang() ? 'font-medium text-brand-600' : 'text-body') +
        '" data-action="set-lang" data-lang="' +
        l.code +
        '"><span>' +
        l.flag +
        '</span> ' +
        l.label +
        (l.code === lang() ? icon('check', { size: 14, className: 'ml-auto' }) : '') +
        '</button>'
      );
    }).join('');
  }

  function langDropdown(id) {
    const current = LANGS.filter(function (l) {
      return l.code === lang();
    })[0] || LANGS[0];
    return (
      '<div class="relative" id="' +
      id +
      '"><button type="button" data-action="toggle-lang" data-menu="#' +
      id +
      '-menu" aria-label="Language" title="' +
      esc(current.label) +
      '" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-base hover:bg-gray-50 dark:hover:bg-gray-800">' +
      current.flag +
      '</button><div id="' +
      id +
      '-menu" class="surface-card absolute right-0 mt-3 w-44 rounded-xl border py-1 shadow-theme-lg hidden z-50">' +
      langMenu() +
      '</div></div>'
    );
  }

  // ---- Badge — porta o React Badge ----
  const BADGE_SOFT = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
    success: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
    warning: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
    error: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
    gray: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  };
  const BADGE_SOLID = {
    brand: 'bg-brand-500 text-white',
    success: 'bg-success-500 text-white',
    warning: 'bg-warning-500 text-white',
    error: 'bg-error-500 text-white',
    gray: 'bg-gray-500 text-white',
  };
  const BADGE_DOT = {
    brand: 'bg-brand-500',
    success: 'bg-success-500',
    warning: 'bg-warning-500',
    error: 'bg-error-500',
    gray: 'bg-gray-400',
  };

  // badge(label, color, opts) — opts: { variant:'soft'|'solid', dot:bool, icon:name }
  function badge(label, color, opts) {
    color = color || 'brand';
    opts = opts || {};
    const solid = opts.variant === 'solid';
    const styles = solid ? BADGE_SOLID[color] || BADGE_SOLID.brand : BADGE_SOFT[color] || BADGE_SOFT.brand;
    const dot = opts.dot
      ? '<span class="h-1.5 w-1.5 shrink-0 rounded-full ' + (solid ? 'bg-white' : BADGE_DOT[color] || BADGE_DOT.gray) + '"></span>'
      : '';
    const ic = opts.icon ? icon(opts.icon, { size: 12, strokeWidth: 2.2 }) : '';
    return (
      '<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' +
      styles +
      '">' +
      dot +
      ic +
      label +
      '</span>'
    );
  }

  // ---- Pílulas de domínio — portam o React StatusPill ----
  const OBLIGATION_COLOR = {
    pendente: 'warning',
    atrasada: 'error',
    entregue: 'success',
    prorrogada: 'brand',
    'sem-movimento': 'gray',
  };
  const OBLIGATION_ICON = {
    pendente: 'clock',
    atrasada: 'alert-triangle',
    entregue: 'file-check',
    prorrogada: 'hourglass',
    'sem-movimento': 'pause',
  };
  function obligationPill(status) {
    return badge(t('obligationStatuses.' + status), OBLIGATION_COLOR[status] || 'gray', { icon: OBLIGATION_ICON[status] });
  }

  const DOC_COLOR = { aguardando: 'warning', recebido: 'brand', aceito: 'success', recusado: 'error' };
  const DOC_ICON = { aguardando: 'hourglass', recebido: 'inbox', aceito: 'file-check', recusado: 'file-x' };
  function docPill(status) {
    return badge(t('docStatuses.' + status), DOC_COLOR[status] || 'gray', { icon: DOC_ICON[status] });
  }

  const DOC_KIND_ICON = {
    nota: 'receipt',
    extrato: 'banknote',
    folha: 'users',
    contrato: 'file-text',
    outro: 'package',
  };

  const FEE_COLOR = { 'em-dia': 'success', 'em-aberto': 'warning', inadimplente: 'error' };
  const FEE_ICON = { 'em-dia': 'check-circle', 'em-aberto': 'clock', inadimplente: 'alert-triangle' };
  function feePill(status) {
    return badge(t('feeStatuses.' + status), FEE_COLOR[status] || 'gray', { icon: FEE_ICON[status] });
  }

  const REGIME_COLOR = { mei: 'gray', simples: 'success', presumido: 'brand', real: 'warning' };
  function regimePill(regime) {
    return badge(t('regimes.' + regime + '.short'), REGIME_COLOR[regime] || 'gray');
  }

  const TAX_COLOR = {
    das: '#465fff',
    irpj: '#12b76a',
    csll: '#f79009',
    pis: '#0ba5ec',
    cofins: '#f04438',
    iss: '#7592ff',
    icms: '#039855',
  };

  // ---- Semáforo de prazo — porta o React DeadlinePill ----
  const DEADLINE_STYLE = {
    vencida: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
    hoje: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
    'tres-dias': 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
    'sete-dias': 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500',
    'no-prazo': 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
  };
  const DEADLINE_ICON = {
    vencida: 'alert-triangle',
    hoje: 'bell',
    'tres-dias': 'clock',
    'sete-dias': 'calendar',
    'no-prazo': 'check-circle',
  };
  const DEADLINE_DOT = {
    vencida: 'bg-error-500',
    hoje: 'bg-warning-500',
    'tres-dias': 'bg-warning-400',
    'sete-dias': 'bg-blue-light-500',
    'no-prazo': 'bg-success-500',
  };

  /**
   * O texto vem sempre da contagem em dias — nunca de um campo gravado —, por
   * isso a mesma obrigação muda de faixa sozinha com o passar dos dias.
   */
  function deadlinePill(deadline, compact) {
    const level = deadline.level;
    const days = deadline.days;
    const label =
      level === 'vencida'
        ? t('deadline.late', { count: Math.abs(days) })
        : level === 'hoje'
          ? t('deadline.today')
          : t('deadline.inDays', { count: days });
    return (
      '<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ' +
      DEADLINE_STYLE[level] +
      '" title="' +
      esc(t('deadlineLevels.' + level)) +
      '">' +
      icon(DEADLINE_ICON[level], { size: 12, strokeWidth: 2.2 }) +
      (compact ? String(days) : label) +
      '</span>'
    );
  }

  /** Legenda do semáforo — usada no topo da lista de obrigações. */
  function deadlineLegend() {
    const levels = ['vencida', 'hoje', 'tres-dias', 'sete-dias', 'no-prazo'];
    return (
      '<div class="flex flex-wrap items-center gap-2">' +
      levels
        .map(function (level) {
          return (
            '<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' +
            DEADLINE_STYLE[level] +
            '">' +
            icon(DEADLINE_ICON[level], { size: 12, strokeWidth: 2.2 }) +
            t('deadlineLevels.' + level) +
            '</span>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  // ---- Avatar — porta o React Avatar ----
  const AVATAR_SIZE = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-16 w-16 text-lg',
  };
  function initialsOf(name) {
    if (!name) return '?';
    return String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(function (p) {
        return (p[0] || '').toUpperCase();
      })
      .join('');
  }
  function avatar(src, name, size) {
    const cls = AVATAR_SIZE[size || 'md'];
    const inner = src
      ? '<img src="' + esc(src) + '" alt="' + esc(name || '') + '" loading="lazy" class="rounded-full object-cover ' + cls + '"/>'
      : '<span class="flex items-center justify-center rounded-full bg-brand-500 font-bold text-white ' +
        cls +
        '">' +
        esc(initialsOf(name)) +
        '</span>';
    return '<span class="relative inline-flex shrink-0">' + inner + '</span>';
  }

  // ---- KpiCard — porta o React KpiCard ----
  const KPI_BG = {
    brand: 'bg-brand-50 dark:bg-brand-500/15',
    success: 'bg-success-50 dark:bg-success-500/15',
    warning: 'bg-warning-50 dark:bg-warning-500/15',
    error: 'bg-error-50 dark:bg-error-500/15',
    info: 'bg-blue-light-50 dark:bg-blue-light-500/15',
  };
  const KPI_FG = {
    brand: 'text-brand-500',
    success: 'text-success-600',
    warning: 'text-warning-600',
    error: 'text-error-500',
    info: 'text-blue-light-500',
  };

  // kpiCard(o) — o: { title, value, icon, accent, hint, href }
  function kpiCard(o) {
    const accent = o.accent || 'brand';
    // O ícone fica numa linha própria: um valor em dinheiro ocupando só metade
    // do cartão quebrava no meio do número ("R$ 34.91 / 0,00").
    const body =
      '<span class="flex h-11 w-11 items-center justify-center rounded-xl ' +
      KPI_BG[accent] +
      '">' +
      icon(o.icon, { size: 20, className: KPI_FG[accent] }) +
      '</span>' +
      '<p class="mt-4 text-sm text-muted">' +
      o.title +
      '</p>' +
      '<p class="mt-1 text-2xl font-bold break-words text-heading tabular-nums">' +
      o.value +
      '</p>' +
      (o.hint ? '<p class="mt-2 text-xs text-muted">' + o.hint + '</p>' : '');

    if (o.href) {
      return (
        '<a href="' +
        o.href +
        '" class="surface-card block min-w-0 rounded-2xl border p-5 shadow-theme-sm transition hover:border-brand-300">' +
        body +
        '</a>'
      );
    }
    return '<div class="surface-card min-w-0 rounded-2xl border p-5 shadow-theme-sm">' + body + '</div>';
  }

  function emptyState(o) {
    o = o || {};
    return (
      '<div class="flex flex-col items-center justify-center py-16 text-center">' +
      '<span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">' +
      icon(o.icon || 'package', { size: 28 }) +
      '</span>' +
      '<h3 class="mt-5 text-lg font-semibold text-heading">' +
      (o.title || '') +
      '</h3>' +
      (o.description ? '<p class="mt-2 max-w-sm text-sm text-muted">' + o.description + '</p>' : '') +
      (o.action ? '<div class="mt-6">' + o.action + '</div>' : '') +
      '</div>'
    );
  }

  function breadcrumb(items) {
    const lis = items
      .map(function (item, i) {
        const last = i === items.length - 1;
        const ic = item.icon ? icon(item.icon, { size: 15 }) : '';
        const content =
          item.href && !last
            ? '<a href="' +
              item.href +
              '" class="inline-flex items-center gap-1.5 text-muted transition hover:text-brand-600 dark:hover:text-brand-400">' +
              ic +
              esc(item.label) +
              '</a>'
            : '<span ' +
              (last ? 'aria-current="page"' : '') +
              ' class="inline-flex items-center gap-1.5 ' +
              (last ? 'font-medium text-heading' : 'text-muted') +
              '">' +
              ic +
              esc(item.label) +
              '</span>';
        const sep = !last ? icon('chevron-right', { size: 14, className: 'text-gray-400' }) : '';
        return '<li class="flex items-center gap-1.5">' + content + sep + '</li>';
      })
      .join('');
    return '<nav aria-label="Breadcrumb"><ol class="flex flex-wrap items-center gap-1.5 text-sm">' + lis + '</ol></nav>';
  }

  function pageHeader(o) {
    return (
      '<div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">' +
      '<div class="min-w-0">' +
      (o.crumbs && o.crumbs.length ? '<div class="mb-2">' + breadcrumb(o.crumbs) + '</div>' : '') +
      '<h1 class="text-2xl font-bold text-heading">' +
      esc(o.title) +
      '</h1>' +
      (o.subtitle ? '<p class="mt-1 text-sm text-muted">' + esc(o.subtitle) + '</p>' : '') +
      '</div>' +
      (o.action ? '<div class="shrink-0">' + o.action + '</div>' : '') +
      '</div>'
    );
  }

  // switchToggle(checked, attrs, size)
  function switchToggle(checked, attrs, size) {
    const sizeClass = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
    const thumbSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
    const activeTranslate = size === 'sm' ? 'translate-x-4' : 'translate-x-5';
    return (
      '<button type="button" role="switch" aria-checked="' +
      !!checked +
      '" ' +
      (attrs || '') +
      ' class="relative inline-flex shrink-0 items-center rounded-full transition ' +
      sizeClass +
      ' ' +
      (checked ? 'bg-brand-500' : 'bg-gray-200 dark:bg-gray-700') +
      '"><span class="inline-block transform rounded-full bg-white shadow-theme-xs transition ' +
      thumbSize +
      ' ' +
      (checked ? activeTranslate : 'translate-x-1') +
      '"></span></button>'
    );
  }

  // ---- FilterBar — porta o React FilterBar / FilterSelect ----
  function filterSelect(o) {
    const opts = o.options
      .map(function (op) {
        return (
          '<option value="' +
          esc(op.value) +
          '" ' +
          (String(op.value) === String(o.value) ? 'selected' : '') +
          '>' +
          esc(op.label) +
          '</option>'
        );
      })
      .join('');
    // `min-w-0` nos dois níveis: sem isso uma opção comprida (a razão social do
    // cliente) estica o select e estoura a largura da tela no celular.
    return (
      '<label class="flex min-w-0 items-center gap-2 text-sm text-muted">' +
      (o.label ? '<span class="whitespace-nowrap">' + o.label + '</span>' : '') +
      '<select data-filter="' +
      o.name +
      '" class="focus-ring min-w-0 max-w-full rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body">' +
      opts +
      '</select></label>'
    );
  }

  function filterBar(o) {
    o = o || {};
    const search = o.search
      ? '<div class="relative w-full lg:max-w-xs"><span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">' +
        icon('search', { size: 16 }) +
        '</span><input data-filter-search="' +
        o.search +
        '" value="' +
        esc(o.searchValue || '') +
        '" placeholder="' +
        esc(o.searchPlaceholder || '') +
        '" class="focus-ring w-full rounded-lg border border-themed bg-transparent py-2 pr-3 pl-9 text-sm text-body"/></div>'
      : '';
    return (
      '<div class="surface-card mb-5 flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center">' +
      search +
      (o.children ? '<div class="flex flex-wrap items-center gap-3">' + o.children + '</div>' : '') +
      (o.action ? '<div class="lg:ml-auto">' + o.action + '</div>' : '') +
      '</div>'
    );
  }

  /** Botão "limpar filtros" das listagens. */
  function clearFiltersButton(scope) {
    return (
      '<button type="button" data-action="clear-filters" data-scope="' +
      scope +
      '" class="focus-ring inline-flex h-10 items-center gap-1.5 rounded-lg border border-themed px-3 text-sm text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
      icon('x', { size: 14 }) +
      t('common.clearFilters') +
      '</button>'
    );
  }

  /**
   * Abas — porta o React Tabs. Todos os painéis são renderizados e o clique só
   * troca qual fica visível; assim nenhuma aba precisa ser redesenhada.
   */
  function tabs(items, active) {
    active = active || 0;
    const heads = items
      .map(function (it, i) {
        return (
          '<button type="button" role="tab" aria-selected="' +
          (i === active) +
          '" data-tab="' +
          i +
          '" class="-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ' +
          (i === active
            ? 'border-brand-500 text-brand-600 dark:text-brand-400'
            : 'border-transparent text-muted hover:border-gray-300 hover:text-body dark:hover:border-gray-700') +
          '">' +
          (it.icon ? icon(it.icon, { size: 16 }) : '') +
          it.label +
          '</button>'
        );
      })
      .join('');
    const panels = items
      .map(function (it, i) {
        return (
          '<div data-tab-panel="' +
          i +
          '" role="tabpanel" class="pt-5 text-sm text-body ' +
          (i === active ? '' : 'hidden') +
          '">' +
          it.content +
          '</div>'
        );
      })
      .join('');
    return (
      '<div data-tabs><div class="flex gap-1 overflow-x-auto border-b border-themed no-scrollbar" role="tablist">' +
      heads +
      '</div>' +
      panels +
      '</div>'
    );
  }

  /** Paginação — porta o React Pagination. */
  function pagination(page, totalPages) {
    if (totalPages <= 1) return '';
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= page - 1 && i <= page + 1)) pages.push(i);
      else if (pages[pages.length - 1] !== '...') pages.push('...');
    }
    const btn =
      'flex h-10 min-w-10 items-center justify-center rounded-lg border border-themed px-3 text-sm font-medium transition disabled:opacity-40';
    const items = pages
      .map(function (p) {
        if (p === '...') return '<span class="px-1 text-muted">…</span>';
        return (
          '<button type="button" data-page="' +
          p +
          '" class="' +
          btn +
          ' ' +
          (p === page ? 'border-brand-500 bg-brand-500 text-white' : 'text-body hover:text-heading') +
          '">' +
          p +
          '</button>'
        );
      })
      .join('');
    return (
      '<nav class="flex items-center justify-center gap-2" aria-label="Pagination">' +
      '<button type="button" data-page="' +
      (page - 1) +
      '" ' +
      (page <= 1 ? 'disabled' : '') +
      ' class="' +
      btn +
      ' text-muted hover:text-heading" aria-label="Previous">' +
      icon('chevron-left', { size: 16 }) +
      '</button>' +
      items +
      '<button type="button" data-page="' +
      (page + 1) +
      '" ' +
      (page >= totalPages ? 'disabled' : '') +
      ' class="' +
      btn +
      ' text-muted hover:text-heading" aria-label="Next">' +
      icon('chevron-right', { size: 16 }) +
      '</button></nav>'
    );
  }

  // ---- ApexCharts — porta o React ApexChart (mesmos padrões de tema) ----
  function chart(el, o) {
    if (typeof global.ApexCharts === 'undefined' || !el) return null;
    const dark = UIState.get().darkMode;
    const fg = dark ? '#98a2b3' : '#667085';
    const grid = dark ? '#1f2937' : '#e4e7ec';
    const options = o.options || {};
    // As opções da página entram primeiro e os blocos calculados por cima: assim
    // um `chart: { stacked: true }` da página não apaga o `toolbar: { show:false }`
    // daqui — era o que fazia a barra de ferramentas cobrir a legenda.
    const merged = Object.assign({}, options, {
      chart: Object.assign(
        {
          type: o.type,
          height: o.height || 300,
          width: o.width || '100%',
          fontFamily: 'Outfit, sans-serif',
          foreColor: fg,
          toolbar: { show: false },
          zoom: { enabled: false },
        },
        options.chart
      ),
      series: o.series,
      colors: options.colors || ['#465fff', '#12b76a', '#f79009', '#f04438', '#0ba5ec'],
      grid: Object.assign({ borderColor: grid, strokeDashArray: 4 }, options.grid),
      tooltip: Object.assign({ theme: dark ? 'dark' : 'light' }, options.tooltip),
      legend: Object.assign({ labels: { colors: fg } }, options.legend),
      dataLabels: Object.assign({ enabled: false }, options.dataLabels),
      stroke: Object.assign({ curve: 'smooth', width: 2 }, options.stroke),
    });
    delete merged.type;
    const instance = new global.ApexCharts(el, merged);
    instance.render();
    return instance;
  }

  const STATUS_CHART_COLOR = {
    pendente: '#f79009',
    atrasada: '#f04438',
    entregue: '#12b76a',
    prorrogada: '#465fff',
    'sem-movimento': '#98a2b3',
  };

  /** Rosca de obrigações por situação — a contagem vem sempre derivada. */
  function statusChart(el, counts) {
    const rows = counts.filter(function (c) {
      return c.count > 0;
    });
    if (rows.length === 0) return null;
    return chart(el, {
      type: 'donut',
      height: 300,
      series: rows.map(function (r) {
        return r.count;
      }),
      options: {
        labels: rows.map(function (r) {
          return t('obligationStatuses.' + r.status);
        }),
        colors: rows.map(function (r) {
          return STATUS_CHART_COLOR[r.status];
        }),
        legend: { position: 'bottom' },
        stroke: { width: 0 },
        plotOptions: { pie: { donut: { size: '62%' } } },
      },
    });
  }

  // ============================================================
  // Componentes de domínio (ac)
  // ============================================================

  /**
   * A competência é o eixo do sistema. Trocá-la aqui refiltra obrigações,
   * documentos, honorários e impostos de uma vez, porque todas as telas leem a
   * mesma chave da store de filtros — e ela é persistida, então a escolha
   * sobrevive à troca de página.
   */
  function competencePicker(variant) {
    const competence = Filters.get().competence;
    if (variant === 'full') {
      return (
        '<div class="flex flex-wrap items-center gap-2">' +
        '<span class="text-sm text-muted">' +
        t('common.competence') +
        '</span>' +
        '<div class="inline-flex flex-wrap gap-1 rounded-xl border border-themed p-1">' +
        D.COMPETENCES.map(function (value) {
          return (
            '<button type="button" data-action="set-competence" data-competence="' +
            value +
            '" aria-pressed="' +
            (value === competence) +
            '" class="rounded-lg px-3 py-1.5 text-sm font-medium transition ' +
            (value === competence ? 'bg-brand-500 text-white' : 'text-body hover:bg-gray-50 dark:hover:bg-gray-800') +
            '">' +
            esc(fmtCompetence(value)) +
            '</button>'
          );
        }).join('') +
        '</div></div>'
      );
    }
    return (
      '<label class="flex h-10 items-center gap-2 rounded-lg border border-themed px-3 text-sm text-body">' +
      icon('calendar', { size: 16, className: 'text-muted' }) +
      '<span class="sr-only">' +
      t('common.competence') +
      '</span>' +
      '<select data-competence-select aria-label="' +
      esc(t('common.competence')) +
      '" class="bg-transparent text-sm font-medium text-heading outline-none">' +
      D.COMPETENCES.map(function (value) {
        return (
          '<option value="' + value + '" ' + (value === competence ? 'selected' : '') + '>' + esc(fmtCompetenceShort(value)) + '</option>'
        );
      }).join('') +
      '</select></label>'
    );
  }

  /**
   * Lista densa de obrigações. A situação e o semáforo saem de `query.js`, então
   * uma obrigação pendente com prazo no passado aparece como atrasada sem que
   * ninguém tenha gravado esse estado.
   * o: { obligations, clients, members, showClient, canClose, canReopen, emptyTitle, emptyDesc }
   */
  function obligationTable(o) {
    const showClient = o.showClient !== false;
    if (o.obligations.length === 0) {
      return emptyState({ icon: 'calendar-check', title: o.emptyTitle, description: o.emptyDesc });
    }

    const rows = o.obligations
      .map(function (ob) {
        const client = Q.clientById(o.clients, ob.clientId);
        const owner = Q.memberById(o.members, ob.ownerId);
        const deadline = Q.deadlineOf(ob);
        const status = Q.obligationStatus(ob);

        const done = ob.status === 'entregue' || ob.status === 'sem-movimento';
        const action = done
          ? o.canReopen
            ? '<button type="button" data-action="obligation-reopen" data-obligation="' +
              ob.id +
              '" class="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-themed px-2.5 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
              icon('refresh-cw', { size: 14 }) +
              t('obligations.reopen') +
              '</button>'
            : ''
          : o.canClose
            ? '<button type="button" data-action="obligation-close" data-obligation="' +
              ob.id +
              '" class="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-brand-600">' +
              icon('file-check', { size: 14 }) +
              t('obligations.close') +
              '</button>'
            : '';

        return (
          '<tr class="border-b border-themed last:border-0 align-top hover:bg-gray-50 dark:hover:bg-white/5">' +
          '<td class="px-4 py-3">' +
          '<span class="font-medium text-heading">' +
          esc(ob.code) +
          '</span>' +
          '<span class="block max-w-[16rem] truncate text-xs text-muted">' +
          esc(t(ob.name)) +
          '</span>' +
          (ob.protocol ? '<span class="mt-1 block font-mono text-[11px] text-muted">' + esc(ob.protocol) + '</span>' : '') +
          (ob.note && Q.isI18nKey(ob.note) ? '<span class="mt-1 block text-[11px] text-muted">' + esc(t(ob.note)) + '</span>' : '') +
          '</td>' +
          (showClient
            ? '<td class="px-4 py-3">' +
              (client
                ? '<a href="app-cliente.html?id=' +
                  encodeURIComponent(client.slug) +
                  '" class="block max-w-[14rem] truncate font-medium text-brand-600 hover:underline dark:text-brand-400">' +
                  esc(Q.clientLabel(client)) +
                  '</a>'
                : '—') +
              '</td>'
            : '') +
          '<td class="px-4 py-3 whitespace-nowrap text-body">' +
          esc(fmtDate(ob.legalDueAt)) +
          '</td>' +
          '<td class="px-4 py-3">' +
          (deadline
            ? deadlinePill(deadline)
            : '<span class="text-xs text-muted">' + (ob.deliveredAt ? esc(fmtDate(ob.deliveredAt)) : '—') + '</span>') +
          '</td>' +
          '<td class="px-4 py-3">' +
          obligationPill(status) +
          '</td>' +
          '<td class="px-4 py-3"><span class="flex items-center gap-2">' +
          avatar(owner && owner.avatar, owner && owner.name, 'xs') +
          '<span class="max-w-[8rem] truncate text-xs text-muted">' +
          esc((owner && owner.name) || '—') +
          '</span></span></td>' +
          '<td class="px-4 py-3 text-right">' +
          action +
          '</td></tr>'
        );
      })
      .join('');

    return (
      '<div class="overflow-x-auto"><table class="w-full min-w-[52rem] text-left text-sm">' +
      '<thead><tr class="border-b border-themed">' +
      '<th class="px-4 py-3 font-medium text-muted">' +
      t('obligations.obligation') +
      '</th>' +
      (showClient ? '<th class="px-4 py-3 font-medium text-muted">' + t('common.client') + '</th>' : '') +
      '<th class="px-4 py-3 font-medium text-muted">' +
      t('obligations.legalDue') +
      '</th>' +
      '<th class="px-4 py-3 font-medium text-muted">' +
      t('obligations.deadline') +
      '</th>' +
      '<th class="px-4 py-3 font-medium text-muted">' +
      t('common.status') +
      '</th>' +
      '<th class="px-4 py-3 font-medium text-muted">' +
      t('obligations.owner') +
      '</th>' +
      '<th class="px-4 py-3 text-right font-medium text-muted">' +
      t('common.actions') +
      '</th>' +
      '</tr></thead><tbody>' +
      rows +
      '</tbody></table></div>'
    );
  }

  /** Uma linha da esteira de documentos, com as ações do passo em que ela está. */
  function docRow(doc, client, opts) {
    opts = opts || {};
    const showClient = opts.showClient !== false;
    const status = Q.docDisplayStatus(doc);
    const reasonText = doc.reason ? tKeyOrText(doc.reason) : null;
    const action =
      'focus-ring inline-flex items-center gap-1.5 rounded-lg border border-themed px-2.5 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800';

    let buttons = '';
    if (doc.status === 'aguardando') {
      buttons +=
        '<button type="button" data-action="doc-receive" data-doc="' +
        doc.id +
        '" class="' +
        action +
        '">' +
        icon('inbox', { size: 14 }) +
        t('docs.markReceived') +
        '</button>';
    }
    if (doc.status === 'recebido') {
      buttons +=
        '<button type="button" data-action="doc-accept" data-doc="' +
        doc.id +
        '" class="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-success-500 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-success-600">' +
        icon('check', { size: 14 }) +
        t('docs.accept') +
        '</button>';
    }
    if (doc.status === 'recebido' || doc.status === 'aceito') {
      buttons +=
        '<button type="button" data-action="doc-reject" data-doc="' +
        doc.id +
        '" class="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-error-200 px-2.5 py-1.5 text-xs font-medium text-error-600 transition hover:bg-error-50 dark:border-error-500/30 dark:hover:bg-error-500/10">' +
        icon('x', { size: 14 }) +
        t('docs.reject') +
        '</button>';
    }
    if (doc.status !== 'aceito') {
      buttons +=
        '<button type="button" data-action="doc-request" data-doc="' +
        doc.id +
        '" class="' +
        action +
        '">' +
        icon('send', { size: 14 }) +
        t('docs.request') +
        '</button>';
    }

    return (
      '<div class="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start">' +
      '<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">' +
      icon(DOC_KIND_ICON[doc.kind], { size: 18 }) +
      '</span>' +
      '<div class="min-w-0 flex-1">' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<p class="min-w-0 truncate text-sm font-medium text-heading">' +
      esc(t(doc.title)) +
      '</p>' +
      docPill(status) +
      '</div>' +
      '<p class="mt-1 text-xs text-muted">' +
      (showClient && client
        ? '<a href="app-cliente.html?id=' +
          encodeURIComponent(client.slug) +
          '" class="font-medium text-brand-600 hover:underline dark:text-brand-400">' +
          esc(Q.clientLabel(client)) +
          '</a> · '
        : '') +
      esc(t('docKinds.' + doc.kind)) +
      ' · ' +
      esc(fmtFileSize(doc.size)) +
      ' · ' +
      esc(fmtDate(doc.sentAt)) +
      '</p>' +
      (reasonText
        ? '<p class="mt-2 flex items-start gap-1.5 rounded-lg bg-error-50 px-2.5 py-1.5 text-xs text-error-600 dark:bg-error-500/10 dark:text-error-400">' +
          icon('alert-circle', { size: 13, className: 'mt-0.5 shrink-0' }) +
          '<span class="min-w-0">' +
          esc(t('docs.rejectedBecause', { reason: reasonText })) +
          '</span></p>'
        : '') +
      '</div>' +
      '<div class="flex shrink-0 flex-wrap items-center gap-2">' +
      buttons +
      '</div></div>'
    );
  }

  /**
   * Apuração de um conjunto de tributos. O valor de cada linha é `base * rate` e
   * o total é a soma dessas linhas — não existe campo somado à mão.
   */
  function taxTable(taxes, opts) {
    opts = opts || {};
    if (taxes.length === 0) {
      return emptyState({ icon: 'landmark', title: t('taxes.emptyTitle'), description: t('taxes.emptyDesc') });
    }
    const total = Q.taxTotal(taxes);
    const rows = taxes
      .map(function (tax) {
        const guide = opts.canToggle
          ? '<button type="button" data-action="tax-toggle" data-tax="' +
            tax.id +
            '" class="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-themed px-2.5 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
            icon(tax.paid ? 'check-circle' : 'printer', { size: 14 }) +
            (tax.paid ? t('taxes.generated') : t('taxes.generate')) +
            '</button>'
          : badge(tax.paid ? t('taxes.generated') : t('taxes.pending'), tax.paid ? 'success' : 'warning');
        return (
          '<tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">' +
          '<td class="px-4 py-3"><span class="font-medium text-heading">' +
          esc(t('taxKinds.' + tax.kind + '.short')) +
          '</span><span class="block text-xs text-muted">' +
          esc(t('taxKinds.' + tax.kind + '.name')) +
          '</span></td>' +
          '<td class="px-4 py-3 text-right whitespace-nowrap text-body">' +
          esc(fmt(tax.base)) +
          '</td>' +
          '<td class="px-4 py-3 text-right whitespace-nowrap text-body">' +
          esc(fmtPercent(tax.rate)) +
          '</td>' +
          '<td class="px-4 py-3 text-right font-semibold whitespace-nowrap text-heading">' +
          esc(fmt(Q.taxAmount(tax))) +
          '</td>' +
          '<td class="px-4 py-3 whitespace-nowrap text-muted">' +
          esc(fmtDate(tax.dueAt)) +
          '</td>' +
          '<td class="px-4 py-3">' +
          guide +
          '</td></tr>'
        );
      })
      .join('');

    return (
      '<div class="overflow-x-auto"><table class="w-full min-w-[42rem] text-left text-sm">' +
      '<thead><tr class="border-b border-themed">' +
      '<th class="px-4 py-3 font-medium text-muted">' + t('taxes.kind') + '</th>' +
      '<th class="px-4 py-3 text-right font-medium text-muted">' + t('taxes.base') + '</th>' +
      '<th class="px-4 py-3 text-right font-medium text-muted">' + t('taxes.rate') + '</th>' +
      '<th class="px-4 py-3 text-right font-medium text-muted">' + t('taxes.amount') + '</th>' +
      '<th class="px-4 py-3 font-medium text-muted">' + t('taxes.dueAt') + '</th>' +
      '<th class="px-4 py-3 font-medium text-muted">' + t('taxes.guide') + '</th>' +
      '</tr></thead><tbody>' +
      rows +
      '</tbody><tfoot><tr class="border-t-2 border-themed">' +
      '<td class="px-4 py-3 font-semibold text-heading" colspan="3">' + t('taxes.total') + '</td>' +
      '<td class="px-4 py-3 text-right text-base font-bold whitespace-nowrap text-brand-600 dark:text-brand-400">' +
      esc(fmt(total)) +
      '</td>' +
      '<td colspan="2" class="px-4 py-3 text-xs text-muted">' +
      esc(t('taxes.totalHint', { count: taxes.length })) +
      '</td>' +
      '</tr></tfoot></table></div>'
    );
  }

  /** Cartão de cliente da visão em grade. */
  function clientCard(client, open, late) {
    let stat;
    if (late > 0) stat = badge(t('obligations.lateCount', { count: late }), 'error', { icon: 'alert-triangle' });
    else if (open > 0) stat = badge(t('obligations.openCount', { count: open }), 'warning', { icon: 'clock' });
    else stat = badge(t('obligations.allDone'), 'success', { icon: 'check-circle' });

    return (
      '<a href="app-cliente.html?id=' +
      encodeURIComponent(client.slug) +
      '" class="surface-card group flex flex-col overflow-hidden rounded-2xl border shadow-theme-sm transition hover:border-brand-300">' +
      '<div class="relative h-28 w-full overflow-hidden">' +
      '<img src="' +
      esc(D.acImage(client.seeds[0], 640, 240)) +
      '" alt="" loading="lazy" class="h-full w-full object-cover"/>' +
      '<div class="absolute inset-0 bg-gradient-to-t from-gray-900/70 to-transparent"></div>' +
      '<div class="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">' +
      '<p class="min-w-0 truncate text-sm font-semibold text-white">' +
      esc(client.tradeName) +
      '</p>' +
      regimePill(client.regime) +
      '</div></div>' +
      '<div class="flex flex-1 flex-col gap-3 p-4">' +
      '<div class="min-w-0"><p class="truncate text-sm font-medium text-heading">' +
      esc(client.name) +
      '</p><p class="mt-0.5 text-xs text-muted">' +
      esc(client.cnpj) +
      '</p></div>' +
      '<p class="min-w-0 truncate text-xs text-muted">' +
      icon('map-pin', { size: 12, className: 'mr-1 inline align-[-2px]' }) +
      esc(client.city + ' / ' + client.state) +
      '</p>' +
      '<div class="mt-auto flex flex-wrap items-center gap-2">' +
      stat +
      (!client.active ? badge(t('clients.inactive'), 'gray') : '') +
      '</div>' +
      '<p class="text-xs text-muted">' +
      t('fees.monthly') +
      ': <span class="font-semibold text-heading">' +
      esc(fmt(client.fee)) +
      '</span></p>' +
      '</div></a>'
    );
  }

  // ============================================================
  // Diálogos — o modal é montado num host único e some ao fechar
  // ============================================================
  const MODAL_SIZE = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  function dialogHost() {
    let host = document.getElementById('ac-dialog-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ac-dialog-host';
      document.body.appendChild(host);
    }
    return host;
  }

  function dialogOpen() {
    const host = document.getElementById('ac-dialog-host');
    return !!(host && host.firstElementChild);
  }

  function closeDialog() {
    const host = document.getElementById('ac-dialog-host');
    if (host) host.innerHTML = '';
    document.body.style.overflow = '';
  }

  /**
   * mountDialog(opts) — opts: { title, subtitle, size, body, footer, onMount(api) }
   * `api` traz { root, body, close, $(sel), setBody(html) }.
   */
  function mountDialog(opts) {
    const host = dialogHost();
    const size = MODAL_SIZE[opts.size] || MODAL_SIZE.md;
    host.innerHTML =
      '<div class="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-gray-900/60 p-4 backdrop-blur-sm sm:items-center" data-dialog>' +
      '<div class="surface-card my-auto w-full ' +
      size +
      ' overflow-hidden rounded-2xl border shadow-theme-xl">' +
      '<header class="flex items-start justify-between gap-3 border-b border-themed px-5 py-4"><div class="min-w-0">' +
      '<h3 class="text-base font-semibold text-heading">' +
      esc(opts.title || '') +
      '</h3>' +
      (opts.subtitle ? '<p class="mt-0.5 truncate text-xs text-muted">' + esc(opts.subtitle) + '</p>' : '') +
      '</div><button type="button" data-dialog-close class="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" aria-label="' +
      esc(t('common.cancel')) +
      '">' +
      icon('x', { size: 20 }) +
      '</button></header>' +
      '<div class="max-h-[70vh] overflow-y-auto px-5 py-5" data-dialog-body>' +
      (opts.body || '') +
      '</div>' +
      (opts.footer
        ? '<footer class="flex flex-wrap items-center justify-end gap-2 border-t border-themed px-5 py-3">' + opts.footer + '</footer>'
        : '') +
      '</div></div>';

    document.body.style.overflow = 'hidden';
    const root = host.firstElementChild;
    root.addEventListener('click', function (e) {
      if (e.target === root) closeDialog();
    });
    root.querySelectorAll('[data-dialog-close]').forEach(function (b) {
      b.addEventListener('click', closeDialog);
    });

    const api = {
      root: root,
      body: root.querySelector('[data-dialog-body]'),
      close: closeDialog,
      $: function (sel) {
        return root.querySelector(sel);
      },
      setBody: function (html) {
        api.body.innerHTML = html;
      },
    };
    if (opts.onMount) opts.onMount(api);
    return api;
  }

  function cancelButton() {
    return (
      '<button type="button" data-dialog-close class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
      t('common.cancel') +
      '</button>'
    );
  }
  function confirmButton(label, attrs, tone) {
    const bg =
      tone === 'error'
        ? 'bg-error-500 hover:bg-error-600'
        : tone === 'success'
          ? 'bg-success-500 hover:bg-success-600'
          : 'bg-brand-500 hover:bg-brand-600';
    return (
      '<button type="button" ' +
      (attrs || '') +
      ' class="focus-ring rounded-lg ' +
      bg +
      ' px-4 py-2 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-50">' +
      label +
      '</button>'
    );
  }
  function errorBox(message) {
    if (!message) return '';
    return (
      '<p class="flex items-start gap-2 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500">' +
      icon('alert-triangle', { size: 16, className: 'mt-0.5 shrink-0' }) +
      '<span class="min-w-0">' +
      esc(message) +
      '</span></p>'
    );
  }
  function field(label, id, inner, hint) {
    return (
      '<div class="min-w-0 space-y-1.5"><label class="block text-sm font-medium text-heading" for="' +
      id +
      '">' +
      label +
      '</label>' +
      inner +
      (hint ? '<p class="text-xs text-muted">' + hint + '</p>' : '') +
      '</div>'
    );
  }

  function toDateInput(iso) {
    const d = new Date(iso);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /**
   * Fechar obrigação. Entregar grava data e protocolo; prorrogar empurra o
   * prazo legal; sem movimento é um desfecho próprio, diferente de entregue.
   */
  function openDeliverDialog(obligationId) {
    const st = AC.get();
    const obligation = st.obligations.filter(function (o) {
      return o.id === obligationId;
    })[0];
    if (!obligation) return;

    const client = Q.clientById(st.clients, obligation.clientId);
    const deadline = Q.deadlineOf(obligation);
    const nextDate = new Date(obligation.legalDueAt);
    nextDate.setMonth(nextDate.getMonth() + 1);

    let mode = 'entregar';
    const MODES = [
      { key: 'entregar', icon: 'file-check' },
      { key: 'prorrogar', icon: 'hourglass' },
      { key: 'sem-movimento', icon: 'pause' },
    ];

    function modeButtons() {
      return MODES.map(function (m) {
        return (
          '<button type="button" data-mode="' +
          m.key +
          '" aria-pressed="' +
          (mode === m.key) +
          '" class="focus-ring flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ' +
          (mode === m.key
            ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
            : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800') +
          '">' +
          icon(m.icon, { size: 16 }) +
          '<span class="min-w-0 truncate">' +
          t('obligations.modes.' + m.key) +
          '</span></button>'
        );
      }).join('');
    }

    function modePanel() {
      if (mode === 'entregar') {
        return field(
          t('obligations.protocol'),
          'protocol',
          '<input id="protocol" data-protocol placeholder="' +
            esc(t('obligations.protocolAuto')) +
            '" class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"/>',
          t('obligations.protocolHint')
        );
      }
      if (mode === 'prorrogar') {
        return field(
          t('obligations.newDue'),
          'newDate',
          '<input id="newDate" data-new-date type="date" value="' +
            toDateInput(nextDate.toISOString()) +
            '" min="' +
            toDateInput(obligation.legalDueAt) +
            '" class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"/>',
          t('obligations.extendHint')
        );
      }
      return (
        '<div class="flex gap-3 rounded-xl border border-themed bg-gray-50 p-4 dark:bg-gray-900/40">' +
        icon('info', { size: 18, className: 'mt-0.5 shrink-0 text-muted' }) +
        '<p class="text-sm text-muted">' +
        t('obligations.noMovementHint') +
        '</p></div>'
      );
    }

    function body() {
      return (
        '<div class="space-y-5">' +
        '<div class="rounded-xl border border-themed p-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3"><div class="min-w-0">' +
        '<p class="truncate text-sm font-semibold text-heading">' +
        esc(client ? Q.clientLabel(client) : '—') +
        '</p>' +
        '<p class="mt-0.5 text-xs text-muted">' +
        esc(t(obligation.name)) +
        '</p></div>' +
        (deadline ? deadlinePill(deadline) : '') +
        '</div>' +
        '<p class="mt-3 text-xs text-muted">' +
        t('obligations.legalDue') +
        ': <span class="font-medium text-body">' +
        esc(fmtDate(obligation.legalDueAt)) +
        '</span></p></div>' +
        '<div class="grid gap-2 sm:grid-cols-3" data-modes>' +
        modeButtons() +
        '</div>' +
        '<div data-mode-panel>' +
        modePanel() +
        '</div>' +
        '</div>'
      );
    }

    const api = mountDialog({
      title: t('obligations.closeTitle'),
      subtitle: obligation.code + ' · ' + fmtCompetence(obligation.competence),
      size: 'lg',
      body: body(),
      footer: cancelButton() + confirmButton(t('obligations.confirm.entregar'), 'data-confirm'),
      onMount: function (dialog) {
        function refresh() {
          dialog.$('[data-modes]').innerHTML = modeButtons();
          dialog.$('[data-mode-panel]').innerHTML = modePanel();
          dialog.$('[data-confirm]').innerHTML = t('obligations.confirm.' + mode);
          bindModes();
        }
        function bindModes() {
          dialog.root.querySelectorAll('[data-mode]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              mode = btn.getAttribute('data-mode');
              refresh();
            });
          });
        }
        bindModes();

        dialog.$('[data-confirm]').addEventListener('click', function () {
          let result;
          if (mode === 'entregar') {
            const input = dialog.$('[data-protocol]');
            result = AC.deliverObligation(obligation.id, input ? input.value : '');
            if (!result.ok) return notify(t('officeErrors.' + result.reason), 'error');
            notify(t('obligations.deliveredToast', { code: obligation.code }), 'success');
          } else if (mode === 'prorrogar') {
            const dateInput = dialog.$('[data-new-date]');
            const iso = new Date((dateInput ? dateInput.value : '') + 'T20:00:00').toISOString();
            result = AC.extendObligation(obligation.id, iso);
            if (!result.ok) return notify(t('officeErrors.' + result.reason), 'error');
            notify(t('obligations.extendedToast', { code: obligation.code }), 'success');
          } else {
            result = AC.markNoMovement(obligation.id);
            if (!result.ok) return notify(t('officeErrors.' + result.reason), 'error');
            notify(t('obligations.noMovementToast', { code: obligation.code }), 'success');
          }
          closeDialog();
        });
      },
    });
    return api;
  }

  const REJECT_PRESETS = ['ilegivel', 'competencia-errada', 'incompleto', 'duplicado', 'sem-assinatura'];

  /**
   * Recusar EXIGE motivo. Sem texto o botão fica bloqueado e a store devolve
   * `reasonRequired`; o documento volta para a esteira como "aguardando",
   * carregando o motivo para o cliente reenviar. Motivo de preset vira chave
   * (traduzível); motivo digitado vai como texto livre.
   */
  function openRejectDialog(docId) {
    const st = AC.get();
    const doc = st.docs.filter(function (d) {
      return d.id === docId;
    })[0];
    if (!doc) return;
    const client = Q.clientById(st.clients, doc.clientId);

    let preset = REJECT_PRESETS[0];
    let custom = '';
    let touched = false;

    function isCustom() {
      return preset === 'outro';
    }
    function invalid() {
      return isCustom() && custom.trim().length === 0;
    }
    function reasonText() {
      return isCustom() ? custom.trim() : t('rejectReasons.' + preset);
    }

    function options() {
      return REJECT_PRESETS.concat(['outro'])
        .map(function (key) {
          return (
            '<label class="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition ' +
            (preset === key ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15' : 'border-themed hover:bg-gray-50 dark:hover:bg-gray-800') +
            '"><input type="radio" name="reject-reason" value="' +
            key +
            '" ' +
            (preset === key ? 'checked' : '') +
            ' class="h-4 w-4 accent-brand-500"/>' +
            '<span class="min-w-0 text-body">' +
            (key === 'outro' ? t('docs.otherReason') : t('rejectReasons.' + key)) +
            '</span></label>'
          );
        })
        .join('');
    }

    function customBlock() {
      if (!isCustom()) return '';
      return (
        '<div class="space-y-1.5"><label for="custom-reason" class="block text-sm font-medium text-heading">' +
        t('docs.customReason') +
        '</label>' +
        '<textarea id="custom-reason" data-custom rows="3" class="focus-ring w-full rounded-lg border bg-transparent px-3.5 py-2.5 text-sm text-body ' +
        (touched && invalid() ? 'border-error-500' : 'border-themed') +
        '">' +
        esc(custom) +
        '</textarea>' +
        (touched && invalid() ? '<p class="text-xs text-error-500">' + t('docs.reasonRequired') + '</p>' : '') +
        '</div>'
      );
    }

    function hintBlock() {
      return (
        '<div class="flex gap-3 rounded-xl border border-themed bg-gray-50 p-4 dark:bg-gray-900/40">' +
        icon('info', { size: 18, className: 'mt-0.5 shrink-0 text-muted' }) +
        '<p class="min-w-0 text-sm text-muted">' +
        esc(t('docs.rejectHint', { reason: reasonText() })) +
        '</p></div>'
      );
    }

    function body() {
      return (
        '<div class="space-y-5">' +
        '<p class="text-sm text-muted">' +
        esc(client ? Q.clientLabel(client) : '—') +
        '</p>' +
        '<fieldset class="space-y-2"><legend class="mb-2 text-sm font-medium text-heading">' +
        t('docs.reasonLabel') +
        '</legend>' +
        options() +
        '</fieldset>' +
        '<div data-custom-slot>' +
        customBlock() +
        '</div>' +
        '<div data-hint-slot>' +
        hintBlock() +
        '</div>' +
        '</div>'
      );
    }

    mountDialog({
      title: t('docs.rejectTitle'),
      subtitle: t(doc.title) + ' · ' + fmtCompetence(doc.competence),
      body: body(),
      footer: cancelButton() + confirmButton(t('docs.rejectCta'), 'data-confirm', 'error'),
      onMount: function (dialog) {
        function syncConfirm() {
          dialog.$('[data-confirm]').disabled = invalid();
        }
        function bindCustom() {
          const area = dialog.$('[data-custom]');
          if (!area) return;
          area.addEventListener('input', function (e) {
            custom = e.target.value;
            dialog.$('[data-hint-slot]').innerHTML = hintBlock();
            syncConfirm();
          });
          area.addEventListener('blur', function () {
            touched = true;
            dialog.$('[data-custom-slot]').innerHTML = customBlock();
            bindCustom();
          });
        }

        dialog.root.querySelectorAll('input[name="reject-reason"]').forEach(function (radio) {
          radio.addEventListener('change', function () {
            preset = radio.value;
            dialog.body.innerHTML = body();
            rebind();
          });
        });

        function rebind() {
          dialog.root.querySelectorAll('input[name="reject-reason"]').forEach(function (radio) {
            radio.addEventListener('change', function () {
              preset = radio.value;
              dialog.body.innerHTML = body();
              rebind();
            });
          });
          bindCustom();
          syncConfirm();
        }

        bindCustom();
        syncConfirm();

        dialog.$('[data-confirm]').addEventListener('click', function () {
          touched = true;
          if (invalid()) {
            dialog.$('[data-custom-slot]').innerHTML = customBlock();
            bindCustom();
            return;
          }
          const value = isCustom() ? custom.trim() : 'rejectReasons.' + preset;
          const result = AC.rejectDoc(doc.id, value);
          if (!result.ok) return notify(t('officeErrors.' + result.reason), 'error');
          notify(t('docs.rejectedToast'), 'success');
          closeDialog();
        });
      },
    });
  }

  const ADJUST_SHORTCUTS = [0.05, 0.068, 0.1];

  /**
   * Reajuste do honorário. O valor anterior fica em `adjustedFrom` e a variação
   * percentual é sempre recalculada — nunca digitada.
   */
  function openAdjustFeeDialog(feeId) {
    const st = AC.get();
    const fee = st.fees.filter(function (f) {
      return f.id === feeId;
    })[0];
    if (!fee) return;
    const client = Q.clientById(st.clients, fee.clientId);

    let value = String(fee.amount);

    function parsed() {
      return Number(String(value).replace(',', '.'));
    }
    function valid() {
      const p = parsed();
      return Number.isFinite(p) && p > 0 && p !== fee.amount;
    }
    function variation() {
      return valid() ? (parsed() - fee.amount) / fee.amount : null;
    }

    function variationBlock() {
      const v = variation();
      if (v === null) return '';
      const up = v >= 0;
      return (
        '<div class="flex items-center gap-3 rounded-xl border p-4 ' +
        (up
          ? 'border-success-200 bg-success-50 dark:border-success-500/30 dark:bg-success-500/10'
          : 'border-error-200 bg-error-50 dark:border-error-500/30 dark:bg-error-500/10') +
        '">' +
        icon(up ? 'trending-up' : 'trending-down', {
          size: 20,
          className: up ? 'text-success-600' : 'text-error-500',
        }) +
        '<div class="min-w-0"><p class="text-sm font-semibold text-heading">' +
        esc(fmt(fee.amount)) +
        ' → ' +
        esc(fmt(parsed())) +
        '</p><p class="mt-0.5 text-xs text-muted">' +
        t('fees.variation') +
        ': ' +
        esc(fmtSignedPercent(v, 1)) +
        '</p></div></div>'
      );
    }

    const body =
      '<div class="space-y-5">' +
      '<div class="rounded-xl border border-themed p-4"><p class="text-xs text-muted">' +
      t('fees.currentValue') +
      '</p><p class="mt-1 text-title-sm font-bold text-heading">' +
      esc(fmt(fee.amount)) +
      '</p></div>' +
      '<div class="space-y-1.5"><label for="fee-value" class="block text-sm font-medium text-heading">' +
      t('fees.newValue') +
      '</label>' +
      '<input id="fee-value" data-fee-value inputmode="decimal" value="' +
      esc(value) +
      '" class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"/>' +
      '<div class="flex flex-wrap gap-2 pt-1">' +
      ADJUST_SHORTCUTS.map(function (pct) {
        return (
          '<button type="button" data-pct="' +
          pct +
          '" class="focus-ring rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
          esc(fmtSignedPercent(pct, 1)) +
          '</button>'
        );
      }).join('') +
      '</div></div>' +
      '<div data-variation></div>' +
      '</div>';

    mountDialog({
      title: t('fees.adjustTitle'),
      subtitle: (client ? Q.clientLabel(client) : '—') + ' · ' + fmtCompetence(fee.competence),
      body: body,
      footer: cancelButton() + confirmButton(t('fees.adjustCta'), 'data-confirm'),
      onMount: function (dialog) {
        const input = dialog.$('[data-fee-value]');
        function sync() {
          dialog.$('[data-variation]').innerHTML = variationBlock();
          dialog.$('[data-confirm]').disabled = !valid();
        }
        input.addEventListener('input', function (e) {
          value = e.target.value;
          sync();
        });
        dialog.root.querySelectorAll('[data-pct]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const pct = Number(btn.getAttribute('data-pct'));
            value = String(Math.round(fee.amount * (1 + pct) * 100) / 100);
            input.value = value;
            sync();
          });
        });
        sync();

        dialog.$('[data-confirm]').addEventListener('click', function () {
          const result = AC.adjustFee(fee.id, Math.round(parsed() * 100) / 100);
          if (!result.ok) return notify(t('officeErrors.' + result.reason), 'error');
          notify(t('fees.adjustedToast'), 'success');
          closeDialog();
        });
      },
    });
  }

  // ---- Casca das telas de acesso ----
  function authShell(title, subtitle, inner, footer) {
    return (
      '<div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 via-white to-brand-100 px-4 py-10 dark:from-gray-900 dark:via-gray-dark dark:to-gray-900">' +
      // Manchas decorativas: `absolute inset-0` + conteúdo `relative`, nunca
      // `-z-10` — o fundo opaco do layout cobriria tudo.
      '<div class="pointer-events-none absolute inset-0 overflow-hidden">' +
      '<div class="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl dark:bg-brand-500/10"></div>' +
      '<div class="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-warning-100/60 blur-3xl dark:bg-brand-700/10"></div></div>' +
      '<div class="relative w-full max-w-md"><div class="mb-6 flex flex-col items-center">' +
      '<a href="index.html" class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-theme-md">' +
      icon('scale', { size: 26 }) +
      '</a>' +
      '<h1 class="mt-5 text-title-sm font-bold text-heading">' +
      title +
      '</h1>' +
      '<p class="mt-2 text-center text-sm text-muted">' +
      subtitle +
      '</p></div>' +
      '<div class="surface-card rounded-2xl border p-6 shadow-theme-md md:p-8">' +
      inner +
      '</div>' +
      (footer ? '<p class="mt-6 text-center text-sm text-muted">' + footer + '</p>' : '') +
      '<p class="mt-6 text-center text-xs text-muted"><a href="index.html" class="hover:text-brand-500">← ' +
      t('brand') +
      '</a></p></div></div>'
    );
  }

  // ============================================================
  // Chrome: navbar / rodapé públicos
  // ============================================================
  const PUBLIC_LINKS = [
    { href: 'index.html', key: 'nav.home' },
    { href: 'servicos.html', key: 'nav.services' },
    { href: 'planos.html', key: 'nav.plans' },
    { href: 'abrir-empresa.html', key: 'nav.openCompany' },
    { href: 'contato.html', key: 'nav.contact' },
  ];

  function here() {
    return window.location.pathname.split('/').pop() || 'index.html';
  }

  function renderPublicNavbar() {
    const dark = UIState.get().darkMode;
    const isAuth = Auth.isAuthenticated();
    const page = here();

    const linkCls = function (active) {
      return (
        'rounded-lg px-3 py-2 text-sm font-medium transition ' +
        (active ? 'text-brand-600 dark:text-brand-400' : 'text-body hover:text-heading')
      );
    };

    const links = PUBLIC_LINKS.map(function (l) {
      return '<a href="' + l.href + '" class="' + linkCls(page === l.href) + '">' + t(l.key) + '</a>';
    }).join('');
    const mobileLinks = PUBLIC_LINKS.map(function (l) {
      return (
        '<a href="' +
        l.href +
        '" class="rounded-lg px-3 py-2.5 text-sm font-medium text-body hover:bg-gray-50 dark:hover:bg-gray-800">' +
        t(l.key) +
        '</a>'
      );
    }).join('');

    const account = isAuth
      ? '<a href="app.html" class="hidden h-10 items-center rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">' +
        t('nav.office') +
        '</a>'
      : '<a href="login.html" class="hidden h-10 items-center rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 sm:flex dark:hover:bg-gray-800">' +
        t('nav.login') +
        '</a>' +
        '<a href="contato.html" class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">' +
        icon('calculator', { size: 16 }) +
        t('nav.quote') +
        '</a>';

    return (
      '<div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">' +
      '<a href="index.html" class="flex min-w-0 items-center gap-2.5"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-theme-md">' +
      icon('scale', { size: 18 }) +
      '</span><span class="truncate text-lg font-bold text-heading">' +
      t('brand') +
      '</span></a>' +
      '<nav class="ml-6 hidden items-center gap-1 lg:flex">' +
      links +
      '</nav>' +
      '<div class="ml-auto flex items-center gap-1 sm:gap-2">' +
      '<button type="button" data-action="toggle-dark" aria-label="' +
      esc(t('common.theme')) +
      '" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
      icon(dark ? 'sun' : 'moon', { size: 18 }) +
      '</button>' +
      langDropdown('ac-lang') +
      account +
      '<button type="button" data-action="toggle-mobile-menu" class="flex h-10 w-10 items-center justify-center rounded-lg text-body lg:hidden" aria-label="Menu">' +
      icon('menu', { size: 22 }) +
      '</button>' +
      '</div></div>' +
      '<div id="ac-mobile-menu" class="surface-card border-t border-themed lg:hidden hidden"><nav class="flex flex-col gap-1 px-4 py-4 sm:px-6">' +
      mobileLinks +
      '<div class="mt-2 flex flex-col gap-2 border-t border-themed pt-3">' +
      (isAuth
        ? '<a href="app.html" class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white">' +
          t('nav.office') +
          '</a>'
        : '<a href="login.html" class="flex h-11 items-center justify-center rounded-lg border border-themed text-sm font-medium text-body">' +
          t('nav.login') +
          '</a>' +
          '<a href="contato.html" class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white">' +
          t('nav.quote') +
          '</a>') +
      '</div></nav></div>'
    );
  }

  function renderPublicFooter() {
    const year = new Date().getFullYear();
    const links = PUBLIC_LINKS.map(function (l) {
      return '<a href="' + l.href + '" class="text-muted transition hover:text-brand-600">' + t(l.key) + '</a>';
    }).join('');
    const social = ['linkedin', 'mail', 'globe']
      .map(function (name) {
        return (
          '<a href="#" aria-label="' +
          name +
          '" class="flex h-9 w-9 items-center justify-center rounded-full border border-themed text-muted transition hover:text-brand-500">' +
          icon(name, { size: 16 }) +
          '</a>'
        );
      })
      .join('');

    return (
      '<div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">' +
      '<div class="flex flex-col items-start justify-between gap-8 lg:flex-row">' +
      '<div class="min-w-0 max-w-sm"><a href="index.html" class="flex items-center gap-2.5"><span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">' +
      icon('scale', { size: 18 }) +
      '</span><span class="text-lg font-bold text-heading">' +
      t('brand') +
      '</span></a>' +
      '<p class="mt-4 text-sm text-muted">' +
      t('landing.footer.tagline') +
      '</p>' +
      '<p class="mt-4 text-xs text-muted">' +
      esc(D.OFFICE.legalName + ' · ' + D.OFFICE.cnpj) +
      '</p>' +
      '<p class="mt-1 text-xs text-muted">' +
      esc(D.OFFICE.crc) +
      '</p></div>' +
      '<div class="flex flex-wrap gap-x-10 gap-y-2 text-sm">' +
      links +
      '</div></div>' +
      '<div class="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">' +
      '<p class="text-xs text-muted">© ' +
      year +
      ' ' +
      t('brand') +
      '. ' +
      t('landing.footer.rights') +
      '</p>' +
      '<div class="flex items-center gap-3">' +
      social +
      '</div></div></div>'
    );
  }

  // ============================================================
  // Chrome: sidebar / topbar / rodapé do escritório
  // ============================================================
  const APP_SECTIONS = [
    {
      titleKey: 'appNav.officeSection',
      items: [
        { href: 'app.html', labelKey: 'appNav.dashboard', icon: 'dashboard' },
        { href: 'app-clientes.html', labelKey: 'appNav.clients', icon: 'building' },
      ],
    },
    {
      titleKey: 'appNav.routineSection',
      items: [
        { href: 'app-obrigacoes.html', labelKey: 'appNav.obligations', icon: 'calendar-check', badge: 'late' },
        { href: 'app-documentos.html', labelKey: 'appNav.docs', icon: 'inbox', badge: 'docs' },
        { href: 'app-impostos.html', labelKey: 'appNav.taxes', icon: 'landmark' },
      ],
    },
    {
      titleKey: 'appNav.financeSection',
      items: [{ href: 'app-honorarios.html', labelKey: 'appNav.fees', icon: 'banknote' }],
    },
    {
      titleKey: 'appNav.settingsSection',
      items: [{ href: 'app-configuracoes.html', labelKey: 'appNav.settings', icon: 'settings' }],
    },
  ];

  /** Os contadores acompanham a competência escolhida no topo. */
  function counters() {
    const st = AC.get();
    const competence = Filters.get().competence;
    return {
      late: Q.lateObligations(Q.byCompetence(st.obligations, competence)).length,
      pending: Q.pendingDocs(Q.byCompetence(st.docs, competence)).length,
    };
  }

  function renderSidebar() {
    const collapsed = UIState.get().sidebarCollapsed;
    let page = here();
    if (page === 'app-cliente.html') page = 'app-clientes.html';
    const c = counters();

    const navCls = function (active) {
      return (
        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ' +
        (collapsed ? 'justify-center ' : '') +
        (active ? 'is-sidebar-active' : 'is-sidebar-inactive')
      );
    };

    const sections = APP_SECTIONS.map(function (section) {
      return (
        '<nav>' +
        (collapsed
          ? ''
          : '<h3 class="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider">' + t(section.titleKey) + '</h3>') +
        '<ul class="flex flex-col gap-1">' +
        section.items
          .map(function (item) {
            const active = item.href === page;
            const value = item.badge === 'late' ? c.late : item.badge === 'docs' ? c.pending : 0;
            const chip =
              !collapsed && value > 0
                ? '<span class="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white ' +
                  (item.badge === 'late' ? 'bg-error-500' : 'bg-warning-500') +
                  '">' +
                  value +
                  '</span>'
                : '';
            return (
              '<li><a href="' +
              item.href +
              '" class="' +
              navCls(active) +
              '" ' +
              (collapsed ? 'title="' + esc(t(item.labelKey)) + '"' : '') +
              '>' +
              icon(item.icon, { size: 20 }) +
              (collapsed ? '' : '<span class="min-w-0 flex-1 truncate">' + t(item.labelKey) + '</span>' + chip) +
              '</a></li>'
            );
          })
          .join('') +
        '</ul></nav>'
      );
    }).join('');

    return (
      '<div class="flex items-center pt-7 pb-6 ' +
      (collapsed ? 'justify-center' : 'justify-between') +
      '">' +
      '<a href="app.html" class="flex items-center gap-2.5"><span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-theme-sm">' +
      icon('scale', { size: 18 }) +
      '</span>' +
      (collapsed ? '' : '<span data-brand-text class="text-lg font-semibold">' + t('brand') + '</span>') +
      '</a>' +
      (collapsed
        ? ''
        : '<button type="button" data-action="toggle-sidebar" class="is-sidebar-inactive hidden h-8 w-8 items-center justify-center rounded-lg border border-themed lg:flex" title="' +
          esc(t('appNav.collapse')) +
          '">' +
          icon('chevron-right', { size: 14, className: 'rotate-180' }) +
          '</button>') +
      '</div>' +
      '<div class="flex flex-col gap-5 overflow-y-auto no-scrollbar pb-4">' +
      sections +
      '</div>' +
      '<div class="mt-auto space-y-3 border-t border-themed py-4">' +
      (collapsed
        ? ''
        : '<div class="rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10"><p class="text-xs font-medium text-muted">' +
          t('appNav.alertTitle') +
          '</p><p class="mt-0.5 text-sm font-semibold text-heading">' +
          t('appNav.alertCount', { count: c.late }) +
          '</p>' +
          '<a href="app-obrigacoes.html" class="mt-3 flex h-9 w-full items-center justify-center rounded-lg bg-brand-500 text-xs font-medium text-white transition hover:bg-brand-600">' +
          t('appNav.openAlerts') +
          '</a></div>') +
      '<button type="button" data-action="logout" class="' +
      navCls(false) +
      ' w-full" ' +
      (collapsed ? 'title="' + esc(t('appNav.logout')) + '"' : '') +
      '>' +
      icon('logout', { size: 20 }) +
      (collapsed ? '' : '<span>' + t('appNav.logout') + '</span>') +
      '</button>' +
      '</div>'
    );
  }

  function renderTopbar() {
    const dark = UIState.get().darkMode;
    const user = Auth.getUser();
    const initials = user ? initialsOf(user.name) : '?';
    const st = AC.get();
    const competence = Filters.get().competence;

    // As notificações são as pendências reais da competência escolhida.
    const alerts = Q.dueWithin(Q.byCompetence(st.obligations, competence), 7).slice(0, 6);
    const pendingCount = Q.pendingDocs(Q.byCompetence(st.docs, competence)).length;
    const totalAlerts = alerts.length + pendingCount;

    const notifs = alerts.length
      ? '<ul class="max-h-80 divide-y divide-themed overflow-y-auto">' +
        alerts
          .map(function (o) {
            const client = Q.clientById(st.clients, o.clientId);
            const deadline = Q.deadlineOf(o);
            return (
              '<li class="px-4 py-3"><a href="app-obrigacoes.html" class="block">' +
              '<div class="flex items-start justify-between gap-2"><div class="min-w-0">' +
              '<p class="truncate text-sm font-medium text-heading">' +
              esc(o.code) +
              '</p><p class="truncate text-xs text-muted">' +
              esc(client ? Q.clientLabel(client) : '—') +
              '</p></div>' +
              (deadline ? deadlinePill(deadline) : '') +
              '</div><p class="mt-1 text-[11px] text-muted">' +
              esc(fmtDate(o.legalDueAt)) +
              '</p></a></li>'
            );
          })
          .join('') +
        '</ul>'
      : '<p class="px-4 py-6 text-sm text-muted">' + t('appNav.alertEmpty') + '</p>';

    return (
      '<div class="flex flex-grow items-center justify-between gap-3 px-4 py-3 md:px-6 2xl:px-10">' +
      '<div class="flex min-w-0 items-center gap-3">' +
      '<button type="button" data-action="toggle-sidebar-responsive" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="' +
      esc(t('appNav.toggleSidebar')) +
      '">' +
      icon('menu', { size: 20 }) +
      '</button>' +
      // A competência fica no topo: trocá-la refiltra o sistema inteiro.
      competencePicker() +
      '</div>' +
      '<div class="flex items-center gap-2">' +
      '<a href="app-clientes.html" class="hidden h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm text-muted transition hover:bg-gray-50 md:flex dark:hover:bg-gray-800">' +
      icon('search', { size: 16 }) +
      t('common.search') +
      '</a>' +
      langDropdown('ac-app-lang') +
      '<button type="button" data-action="toggle-dark" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="' +
      esc(t('common.theme')) +
      '">' +
      icon(dark ? 'sun' : 'moon', { size: 18 }) +
      '</button>' +
      '<div class="relative" id="ac-notif"><button type="button" data-action="toggle-menu" data-menu="#ac-notif-menu" class="relative flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="' +
      esc(t('appNav.notifications')) +
      '">' +
      icon('bell', { size: 18 }) +
      (totalAlerts > 0
        ? '<span class="absolute top-1.5 right-1.5 flex h-2 w-2"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-error-400 opacity-75"></span><span class="relative inline-flex h-2 w-2 rounded-full bg-error-500"></span></span>'
        : '') +
      '</button>' +
      '<div id="ac-notif-menu" class="surface-card absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-xl border shadow-theme-lg hidden z-50">' +
      '<div class="flex items-center justify-between gap-2 border-b border-themed px-4 py-3"><p class="text-sm font-semibold text-heading">' +
      t('appNav.notifications') +
      '</p><span class="text-xs text-muted">' +
      t('appNav.alertCount', { count: totalAlerts }) +
      '</span></div>' +
      notifs +
      (pendingCount > 0
        ? '<a href="app-documentos.html" class="flex items-center justify-between gap-2 border-t border-themed px-4 py-3 text-sm text-brand-600 hover:bg-gray-50 dark:text-brand-400 dark:hover:bg-gray-800">' +
          t('docs.pendingCount', { count: pendingCount }) +
          icon('arrow-right', { size: 14 }) +
          '</a>'
        : '') +
      '</div></div>' +
      '<div class="relative" id="ac-profile"><button type="button" data-action="toggle-menu" data-menu="#ac-profile-menu" class="ml-1 flex items-center gap-3"><span class="hidden text-right lg:block"><span class="block text-sm font-medium text-heading">' +
      esc((user && user.name) || t('common.guest')) +
      '</span><span class="block text-xs text-muted">' +
      esc((user && user.role) || '—') +
      '</span></span><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 font-semibold text-white">' +
      esc(initials) +
      '</span>' +
      icon('chevron-down', { size: 16, className: 'text-muted' }) +
      '</button>' +
      '<div id="ac-profile-menu" class="surface-card absolute right-0 mt-3 w-56 rounded-xl border shadow-theme-lg hidden z-50"><div class="border-b border-themed px-4 py-3"><p class="truncate text-sm font-medium text-heading">' +
      esc((user && user.name) || t('common.guest')) +
      '</p><p class="truncate text-xs text-muted">' +
      esc((user && user.email) || '') +
      '</p></div>' +
      '<ul class="py-1"><li><a href="app-configuracoes.html" class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800">' +
      icon('settings', { size: 16 }) +
      ' ' +
      t('appNav.settings') +
      '</a></li>' +
      '<li><a href="index.html" class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800">' +
      icon('globe', { size: 16 }) +
      ' ' +
      t('appNav.viewSite') +
      '</a></li></ul>' +
      '<div class="border-t border-themed py-1"><button type="button" data-action="logout" class="flex w-full items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10">' +
      icon('logout', { size: 16 }) +
      ' ' +
      t('appNav.logout') +
      '</button></div></div></div>' +
      '</div></div>'
    );
  }

  function renderAppFooter() {
    const year = new Date().getFullYear();
    return (
      '<div class="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">' +
      '<p class="text-xs text-muted">© ' +
      year +
      ' ' +
      t('brand') +
      '. ' +
      t('landing.footer.rights') +
      '</p>' +
      '<div class="flex items-center gap-4 text-xs text-muted"><a href="servicos.html" class="hover:text-brand-500">' +
      t('nav.services') +
      '</a><a href="planos.html" class="hover:text-brand-500">' +
      t('nav.plans') +
      '</a><a href="#" class="hover:text-brand-500">' +
      t('landing.footer.privacy') +
      '</a></div></div>'
    );
  }

  // ============================================================
  // Banner de cookies + toasts
  // ============================================================
  function renderCookieBanner() {
    const ui = UIState.get();
    if (!ui.showCookieBanner) return '';
    return (
      '<div class="fixed inset-x-0 bottom-0 z-[60] p-4">' +
      '<div class="surface-card mx-auto flex max-w-3xl flex-col gap-4 rounded-2xl border p-5 shadow-theme-xl sm:flex-row sm:items-center">' +
      '<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">' +
      icon('cookie', { size: 22 }) +
      '</span>' +
      '<div class="flex-1"><p class="text-sm font-semibold text-heading">' +
      t('cookie.title') +
      '</p>' +
      '<p class="mt-0.5 text-xs text-muted">' +
      t('cookie.desc') +
      ' <a href="#" class="font-medium text-brand-500 hover:text-brand-600">' +
      t('cookie.policy') +
      '</a></p></div>' +
      '<div class="flex shrink-0 items-center gap-2">' +
      '<button type="button" data-action="decline-cookies" class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
      t('cookie.decline') +
      '</button>' +
      '<button type="button" data-action="accept-cookies" class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600">' +
      t('cookie.accept') +
      '</button>' +
      '</div></div></div>'
    );
  }

  function updateCookieBanner() {
    const el = document.getElementById('ac-cookie');
    if (el) el.innerHTML = renderCookieBanner();
  }

  const TOAST_STYLES = {
    success: { border: 'border-success-200 dark:border-success-500/30', icon: 'check', color: 'text-success-500' },
    error: { border: 'border-error-200 dark:border-error-500/30', icon: 'x', color: 'text-error-500' },
    warning: { border: 'border-warning-200 dark:border-warning-500/30', icon: 'bell', color: 'text-warning-500' },
    info: { border: 'border-blue-light-200 dark:border-blue-light-500/30', icon: 'bell', color: 'text-blue-light-500' },
  };

  function notify(message, type, duration) {
    type = type || 'info';
    duration = duration || 4000;
    const s = TOAST_STYLES[type] || TOAST_STYLES.info;
    const stack = document.getElementById('ac-toast-stack');
    if (!stack) {
      console.log('[notify]', message);
      return;
    }
    const el = document.createElement('div');
    el.className =
      'pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-lg border bg-white p-4 shadow-theme-md dark:bg-gray-dark ' +
      s.border;
    el.innerHTML =
      '<span class="' +
      s.color +
      '">' +
      icon(s.icon, { size: 20 }) +
      '</span>' +
      '<div class="min-w-0 flex-1"><p class="text-sm font-medium text-heading">' +
      esc(message) +
      '</p></div>' +
      '<button type="button" class="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">' +
      icon('x', { size: 16 }) +
      '</button>';
    el.querySelector('button').addEventListener('click', function () {
      el.remove();
    });
    stack.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, duration);
  }

  // ============================================================
  // Atualização do DOM
  // ============================================================
  function updateNavbar() {
    const el = document.getElementById('ac-navbar');
    if (el) el.innerHTML = renderPublicNavbar();
  }
  function updateFooter() {
    const el = document.getElementById('ac-footer');
    if (el) el.innerHTML = renderPublicFooter();
  }
  function updateSidebar() {
    const el = document.getElementById('ac-sidebar');
    if (!el) return;
    el.style.width = UIState.get().sidebarCollapsed ? '90px' : '280px';
    el.innerHTML = renderSidebar();
  }
  function updateTopbar() {
    const el = document.getElementById('ac-topbar');
    if (el) el.innerHTML = renderTopbar();
  }
  function updateAppFooter() {
    const el = document.getElementById('ac-app-footer');
    if (el) el.innerHTML = renderAppFooter();
  }
  function updateSidebarMobile() {
    const el = document.getElementById('ac-sidebar');
    const overlay = document.getElementById('ac-sidebar-overlay');
    if (!el) return;
    const open = UIState.get().sidebarMobileOpen;
    el.classList.toggle('translate-x-0', open);
    el.classList.toggle('-translate-x-full', !open);
    if (overlay) overlay.classList.toggle('hidden', !open);
  }

  // Navbar pública: fundo sólido só depois de rolar (espelha o React).
  let scrollBound = false;
  function bindNavbarScroll() {
    const header = document.getElementById('ac-navbar');
    if (!header) return;
    const onScroll = function () {
      const scrolled = window.scrollY > 8;
      header.classList.toggle('surface-header', scrolled);
      header.classList.toggle('border-themed', scrolled);
      header.classList.toggle('backdrop-blur', scrolled);
      header.classList.toggle('border-transparent', !scrolled);
      header.classList.toggle('bg-transparent', !scrolled);
    };
    onScroll();
    // Guarda `scrollBound`: o handler vive no `window`, que sobrevive ao
    // re-render — religá-lo a cada troca de idioma empilharia listeners.
    if (!scrollBound) {
      scrollBound = true;
      window.addEventListener('scroll', function () {
        const el = document.getElementById('ac-navbar');
        if (!el) return;
        const scrolled = window.scrollY > 8;
        el.classList.toggle('surface-header', scrolled);
        el.classList.toggle('border-themed', scrolled);
        el.classList.toggle('backdrop-blur', scrolled);
        el.classList.toggle('border-transparent', !scrolled);
        el.classList.toggle('bg-transparent', !scrolled);
      }, { passive: true });
    }
  }

  // ============================================================
  // Delegação de eventos
  // ============================================================
  function closeAllMenus(except) {
    document.querySelectorAll('[id$="-menu"]').forEach(function (m) {
      if (m !== except) m.classList.add('hidden');
    });
  }

  function rerender() {
    if (typeof global.renderPage === 'function') global.renderPage();
  }

  function handleClick(e) {
    const trigger = e.target.closest('[data-action], [data-tab], [data-page]');

    if (
      !trigger ||
      ((trigger.getAttribute('data-action') || '').indexOf('toggle-menu') === -1 &&
        trigger.getAttribute('data-action') !== 'toggle-lang')
    ) {
      closeAllMenus();
    }
    if (!trigger) return;

    // ---- Abas: só troca o painel visível ----
    if (trigger.hasAttribute('data-tab')) {
      const wrap = trigger.closest('[data-tabs]');
      if (!wrap) return;
      const index = Number(trigger.getAttribute('data-tab'));
      wrap.querySelectorAll('[data-tab]').forEach(function (btn) {
        const active = Number(btn.getAttribute('data-tab')) === index;
        btn.setAttribute('aria-selected', String(active));
        btn.classList.toggle('border-brand-500', active);
        btn.classList.toggle('text-brand-600', active);
        btn.classList.toggle('dark:text-brand-400', active);
        btn.classList.toggle('border-transparent', !active);
        btn.classList.toggle('text-muted', !active);
        btn.classList.toggle('hover:border-gray-300', !active);
        btn.classList.toggle('hover:text-body', !active);
        btn.classList.toggle('dark:hover:border-gray-700', !active);
      });
      wrap.querySelectorAll('[data-tab-panel]').forEach(function (panel) {
        panel.classList.toggle('hidden', Number(panel.getAttribute('data-tab-panel')) !== index);
      });
      if (typeof global.onTabChange === 'function') global.onTabChange(index, wrap);
      return;
    }

    // ---- Paginação ----
    if (trigger.hasAttribute('data-page')) {
      if (trigger.disabled) return;
      if (typeof global.onPageChange === 'function') global.onPageChange(Number(trigger.getAttribute('data-page')));
      return;
    }

    const action = trigger.getAttribute('data-action');
    const num = function (name) {
      const v = trigger.getAttribute(name);
      return v === null || v === '' ? null : Number(v);
    };

    switch (action) {
      case 'toggle-dark':
        UIState.toggleDarkMode();
        if (SHELL === 'public') {
          updateNavbar();
          bindNavbarScroll();
        } else if (SHELL === 'app') updateTopbar();
        if (typeof global.onThemeChange === 'function') setTimeout(global.onThemeChange, 50);
        break;
      case 'toggle-lang':
      case 'toggle-menu': {
        e.stopPropagation();
        const sel = trigger.getAttribute('data-menu');
        const menu = sel && document.querySelector(sel);
        closeAllMenus(menu);
        if (menu) menu.classList.toggle('hidden');
        break;
      }
      case 'set-lang':
        e.stopPropagation();
        closeAllMenus();
        if (global.I18n) global.I18n.setLang(trigger.getAttribute('data-lang'));
        break;
      case 'toggle-mobile-menu': {
        const menu = document.getElementById('ac-mobile-menu');
        if (!menu) break;
        menu.classList.toggle('hidden');
        // O botão vira "x" com o menu aberto, igual ao React.
        const svg = trigger.querySelector('svg');
        if (svg) svg.outerHTML = icon(menu.classList.contains('hidden') ? 'menu' : 'x', { size: 22 });
        break;
      }
      case 'toggle-sidebar':
        UIState.toggleSidebar();
        updateSidebar();
        break;
      case 'toggle-sidebar-responsive':
        if (window.innerWidth < 1024) UIState.toggleSidebarMobile();
        else {
          UIState.toggleSidebar();
          updateSidebar();
        }
        break;
      case 'close-sidebar-mobile':
        UIState.toggleSidebarMobile(false);
        break;
      case 'logout':
        Auth.logout();
        window.location.href = 'login.html';
        break;
      case 'accept-cookies':
        UIState.acceptCookies();
        updateCookieBanner();
        break;
      case 'decline-cookies':
        UIState.declineCookies();
        updateCookieBanner();
        break;
      case 'open-cookie-banner':
        UIState.openCookieBanner();
        updateCookieBanner();
        break;

      // ---- A competência é o eixo: trocá-la refiltra o sistema inteiro ----
      case 'set-competence':
        Filters.setCompetence(trigger.getAttribute('data-competence'));
        break;

      case 'clear-filters': {
        const scope = trigger.getAttribute('data-scope');
        if (scope === 'clients') Filters.clearClients();
        else if (scope === 'obligations') Filters.clearObligations();
        else if (scope === 'docs') Filters.clearDocs();
        break;
      }

      // ---- Ações de domínio, iguais em todas as telas ----
      case 'obligation-close':
        openDeliverDialog(num('data-obligation'));
        break;
      case 'obligation-reopen': {
        const id = num('data-obligation');
        const target = AC.get().obligations.filter(function (o) {
          return o.id === id;
        })[0];
        const result = AC.reopenObligation(id);
        if (!result.ok) notify(t('officeErrors.' + result.reason), 'error');
        else notify(t('obligations.reopenedToast', { code: target ? target.code : '' }), 'success');
        break;
      }
      case 'doc-receive':
        AC.receiveDoc(num('data-doc'));
        notify(t('docs.receivedToast'), 'success');
        break;
      case 'doc-accept':
        AC.acceptDoc(num('data-doc'));
        notify(t('docs.acceptedToast'), 'success');
        break;
      case 'doc-reject':
        openRejectDialog(num('data-doc'));
        break;
      case 'doc-request':
        AC.requestDoc(num('data-doc'));
        notify(t('docs.requestedToast'), 'success');
        break;
      case 'fee-pay': {
        const result = AC.payFee(num('data-fee'));
        if (!result.ok) notify(t('officeErrors.' + result.reason), 'error');
        else notify(t('fees.paidToast'), 'success');
        break;
      }
      case 'fee-reverse':
        AC.reverseFee(num('data-fee'));
        notify(t('fees.reversedToast'), 'success');
        break;
      case 'fee-adjust':
        openAdjustFeeDialog(num('data-fee'));
        break;
      case 'tax-toggle': {
        const id = num('data-tax');
        const tax = AC.get().taxes.filter(function (x) {
          return x.id === id;
        })[0];
        if (!tax) break;
        AC.setTaxPaid(id, !tax.paid);
        notify(tax.paid ? t('taxes.reopenedToast') : t('taxes.generatedToast'), 'success');
        break;
      }
    }
  }

  const FILTER_SETTERS = {
    regime: 'setRegime',
    active: 'setActive',
    obligationStatus: 'setObligationStatus',
    obligationOwner: 'setObligationOwner',
    docStatus: 'setDocStatus',
    docKind: 'setDocKind',
    feeStatus: 'setFeeStatus',
    taxStatus: 'setTaxStatus',
    taxKind: 'setTaxKind',
  };

  function handleChange(e) {
    const el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-competence-select')) {
      Filters.setCompetence(el.value);
      return;
    }
    if (el.hasAttribute && el.hasAttribute('data-filter')) {
      const name = el.getAttribute('data-filter');
      const setter = FILTER_SETTERS[name];
      if (!setter) return;
      const value = name === 'obligationOwner' && el.value !== 'todos' ? Number(el.value) : el.value;
      Filters[setter](value);
    }
  }

  const SEARCH_SETTERS = { client: 'setClientSearch', obligation: 'setObligationSearch', doc: 'setDocSearch' };

  function handleInput(e) {
    const el = e.target;
    if (!el.hasAttribute || !el.hasAttribute('data-filter-search')) return;
    const scope = el.getAttribute('data-filter-search');
    const setter = SEARCH_SETTERS[scope];
    if (!setter) return;
    const caret = el.selectionStart;
    Filters[setter](el.value);
    // O `#page` é redesenhado: devolve o foco e o cursor para o campo novo.
    const next = document.querySelector('[data-filter-search="' + scope + '"]');
    if (next) {
      next.focus();
      try {
        next.setSelectionRange(caret, caret);
      } catch (_) {}
    }
  }

  // ============================================================
  // Init
  // ============================================================
  function buildPublicShell(inner) {
    return (
      '<div class="flex min-h-screen flex-col overflow-x-hidden" style="background-color:var(--tx-body-bg)">' +
      '<header id="ac-navbar" class="sticky top-0 z-40 border-b transition-colors"></header>' +
      '<main id="ac-main" class="flex-1">' +
      inner +
      '</main>' +
      '<footer id="ac-footer" class="border-t border-themed surface-card"></footer>' +
      '<div id="ac-cookie"></div>' +
      '<div id="ac-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div>' +
      '</div>'
    );
  }

  function buildAppShell(inner) {
    return (
      '<div class="flex h-screen overflow-hidden" style="background-color:var(--tx-body-bg)">' +
      '<aside id="ac-sidebar" class="surface-sidebar fixed left-0 top-0 z-50 flex h-screen flex-col overflow-y-hidden border-r px-4 transition-transform duration-300 -translate-x-full lg:static lg:translate-x-0" style="width:280px"></aside>' +
      '<div id="ac-sidebar-overlay" class="fixed inset-0 z-40 bg-gray-900/50 lg:hidden hidden" data-action="close-sidebar-mobile"></div>' +
      '<div class="relative flex flex-1 flex-col overflow-x-hidden overflow-y-auto">' +
      '<header id="ac-topbar" class="surface-header sticky top-0 z-30 flex w-full border-b"></header>' +
      '<main class="flex-1"><div class="mx-auto max-w-screen-2xl p-4 md:p-6 2xl:p-10">' +
      inner +
      '</div></main>' +
      '<footer id="ac-app-footer" class="surface-header border-t px-4 py-4 md:px-6 2xl:px-10"></footer>' +
      '</div>' +
      '<div id="ac-cookie"></div>' +
      '<div id="ac-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div>' +
      '</div>'
    );
  }

  function buildBlankShell(inner) {
    return (
      '<div class="overflow-x-hidden">' +
      inner +
      '<div id="ac-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div></div>'
    );
  }

  let bound = false;

  function init() {
    const app = document.getElementById('app');
    if (!app) return;

    if (SHELL === 'app' || document.body.getAttribute('data-guard') === 'true') {
      if (!Auth.requireAuth()) return;
    }

    const inner = app.innerHTML;
    if (SHELL === 'app') app.outerHTML = buildAppShell(inner);
    else if (SHELL === 'blank') app.outerHTML = buildBlankShell(inner);
    else app.outerHTML = buildPublicShell(inner);

    global.UIToast = notify;
    global.notify = notify;

    const renderChrome = function () {
      if (SHELL === 'public') {
        updateNavbar();
        bindNavbarScroll();
        updateFooter();
        updateCookieBanner();
      } else if (SHELL === 'app') {
        updateSidebar();
        updateTopbar();
        updateAppFooter();
        updateSidebarMobile();
        updateCookieBanner();
      }
    };
    renderChrome();

    document.addEventListener('i18n:changed', function () {
      renderChrome();
      rerender();
    });

    UIState.subscribe(function () {
      if (SHELL === 'app') updateSidebarMobile();
    });

    // A sidebar e o sino acompanham a store: contadores de atraso e pendência.
    AC.subscribe(function () {
      if (SHELL === 'app') {
        updateSidebar();
        updateTopbar();
      }
      rerender();
    });

    // Trocar a competência (ou qualquer filtro) refiltra o sistema inteiro.
    Filters.subscribe(function () {
      if (SHELL === 'app') {
        updateSidebar();
        updateTopbar();
      }
      // A página zera a paginação aqui (o React faz `setPage(1)` no filtro).
      if (typeof global.onFiltersChange === 'function') global.onFiltersChange();
      rerender();
    });

    // Guarda `bound`: estes nós sobrevivem ao re-render, então religar os
    // listeners faria o mesmo clique disparar duas vezes.
    if (!bound) {
      bound = true;
      document.addEventListener('click', handleClick);
      document.addEventListener('change', handleChange);
      document.addEventListener('input', handleInput);
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        closeAllMenus();
        if (dialogOpen()) closeDialog();
        if (UIState.get().sidebarMobileOpen) UIState.toggleSidebarMobile(false);
      });
    }

    // O banner de cookies aparece na primeira visita do site público (sem
    // escolha registrada). O escritório não mostra banner, igual ao React.
    if (SHELL === 'public' && !UIState.get().cookiesAccepted) {
      setTimeout(function () {
        UIState.openCookieBanner();
        updateCookieBanner();
      }, 800);
    }

    if (global.I18n) global.I18n.whenReady(rerender);
    else rerender();
  }

  // Helpers expostos para as páginas.
  global.UI = {
    t: t,
    tArr: tArr,
    lang: lang,
    esc: esc,
    tKeyOrText: tKeyOrText,
    setTitle: setTitle,
    control: control,
    fmt: fmt,
    fmtCompact: fmtCompact,
    fmtNumber: fmtNumber,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    fmtCompetence: fmtCompetence,
    fmtCompetenceShort: fmtCompetenceShort,
    fmtPercent: fmtPercent,
    fmtSignedPercent: fmtSignedPercent,
    fmtFileSize: fmtFileSize,
    icon: icon,
    notify: notify,
    badge: badge,
    avatar: avatar,
    initialsOf: initialsOf,
    obligationPill: obligationPill,
    docPill: docPill,
    feePill: feePill,
    regimePill: regimePill,
    deadlinePill: deadlinePill,
    deadlineLegend: deadlineLegend,
    DOC_KIND_ICON: DOC_KIND_ICON,
    TAX_COLOR: TAX_COLOR,
    DEADLINE_DOT: DEADLINE_DOT,
    kpiCard: kpiCard,
    emptyState: emptyState,
    breadcrumb: breadcrumb,
    pageHeader: pageHeader,
    switchToggle: switchToggle,
    filterBar: filterBar,
    filterSelect: filterSelect,
    clearFiltersButton: clearFiltersButton,
    tabs: tabs,
    pagination: pagination,
    chart: chart,
    statusChart: statusChart,
    competencePicker: competencePicker,
    obligationTable: obligationTable,
    docRow: docRow,
    taxTable: taxTable,
    clientCard: clientCard,
    authShell: authShell,
    field: field,
    errorBox: errorBox,
    cancelButton: cancelButton,
    confirmButton: confirmButton,
    mountDialog: mountDialog,
    closeDialog: closeDialog,
    openDeliverDialog: openDeliverDialog,
    openRejectDialog: openRejectDialog,
    openAdjustFeeDialog: openAdjustFeeDialog,
    rerender: rerender,
  };

  global.Layout = {
    init: init,
    updateNavbar: updateNavbar,
    updateFooter: updateFooter,
    updateSidebar: updateSidebar,
    updateTopbar: updateTopbar,
    updateCookieBanner: updateCookieBanner,
  };

  if (document.getElementById('app')) init();
  else document.addEventListener('DOMContentLoaded', init);
})(window);
