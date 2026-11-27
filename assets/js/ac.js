/* ===== Store do escritório (window.AC) — porta o React src/stores/office.ts =====
   Clientes, obrigações, documentos, honorários, impostos, equipe e o cadastro
   do escritório, com as ações que a operação usa. Chave: "ac-data".

   As regras que a store garante — e que nenhuma tela reimplementa:
   - `atrasada` NUNCA é gravada: entregar grava `deliveredAt` e um protocolo, e
     o atraso continua saindo de `legalDueAt` em `query.js`;
   - recusar documento EXIGE motivo, e o documento volta para a esteira como
     `aguardando` carregando esse motivo;
   - reajustar honorário guarda o valor anterior em `adjustedFrom`;
   - "sem movimento" é um desfecho próprio, diferente de entregue. */
(function (global) {
  const STORAGE_KEY = 'ac-data';
  const D = global.Data;
  const listeners = new Set();

  function nextId(rows) {
    return rows.length
      ? Math.max.apply(
          null,
          rows.map(function (r) {
            return r.id;
          })
        ) + 1
      : 1;
  }

  function seed() {
    return {
      clients: D.CLIENTS.map(function (c) {
        return Object.assign({}, c, {
          partners: c.partners.map(function (p) {
            return Object.assign({}, p);
          }),
          seeds: c.seeds.slice(),
        });
      }),
      obligations: D.OBLIGATIONS.map(function (o) {
        return Object.assign({}, o);
      }),
      docs: D.DOCS.map(function (d) {
        return Object.assign({}, d);
      }),
      fees: D.FEES.map(function (f) {
        return Object.assign({}, f);
      }),
      taxes: D.TAXES.map(function (t) {
        return Object.assign({}, t);
      }),
      members: D.MEMBERS.map(function (m) {
        return Object.assign({}, m);
      }),
      office: Object.assign({}, D.OFFICE),
      competences: D.COMPETENCES.slice(),
    };
  }

  let state = seed();

  // O conjunto nasce ancorado no mês corrente. Um cache gravado em outro mês
  // traria prazos que já não fazem sentido — nesse caso vale semear de novo em
  // vez de mesclar.
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved && (saved.competences || []).join() === D.COMPETENCES.join()) {
        state = Object.assign({}, state, saved);
      }
    }
  } catch (_) {}

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function set(patch) {
    state = Object.assign({}, state, patch);
    persist();
    Array.from(listeners).forEach(function (cb) {
      cb(state);
    });
  }

  function get() {
    return state;
  }

  /** O conjunto inteiro, na forma que `Query.officeKpis()` espera. */
  function dataset() {
    return {
      clients: state.clients,
      obligations: state.obligations,
      docs: state.docs,
      fees: state.fees,
      taxes: state.taxes,
      members: state.members,
    };
  }

  const OK = { ok: true };
  function fail(reason) {
    return { ok: false, reason: reason };
  }

  /** Protocolo do recibo de entrega — mesma forma dos gravados na semeadura. */
  function makeProtocol(code, competence, id) {
    return (
      code.replace(/[^A-Za-z0-9]/g, '').toUpperCase() + '-' + competence.replace('-', '') + '-' + String(id).padStart(5, '0')
    );
  }

  // ---- Clientes ----------------------------------------------------------

  function addClient(input) {
    const id = nextId(state.clients);
    const client = {
      id: id,
      slug: D.slugify(input.tradeName || input.name) || 'cliente-' + id,
      name: input.name,
      tradeName: input.tradeName,
      cnpj: input.cnpj,
      regime: input.regime,
      activity: input.activity,
      openedAt: new Date().toISOString(),
      city: input.city,
      state: input.state,
      partners: [{ name: input.name, share: 100 }],
      accountantId: input.accountantId,
      fee: input.fee,
      feeDueDay: input.feeDueDay,
      active: input.active,
      seeds: [D.slugify(input.tradeName || input.name) + '-capa'],
    };
    set({ clients: [client].concat(state.clients) });
    return client;
  }

  function updateClient(id, patch) {
    set({
      clients: state.clients.map(function (c) {
        return c.id === id ? Object.assign({}, c, patch) : c;
      }),
    });
  }

  function removeClient(id) {
    set({
      clients: state.clients.filter(function (c) {
        return c.id !== id;
      }),
      obligations: state.obligations.filter(function (o) {
        return o.clientId !== id;
      }),
      docs: state.docs.filter(function (d) {
        return d.clientId !== id;
      }),
      fees: state.fees.filter(function (f) {
        return f.clientId !== id;
      }),
      taxes: state.taxes.filter(function (t) {
        return t.clientId !== id;
      }),
    });
  }

  function toggleClientActive(id) {
    set({
      clients: state.clients.map(function (c) {
        return c.id === id ? Object.assign({}, c, { active: !c.active }) : c;
      }),
    });
  }

  // ---- Obrigações --------------------------------------------------------

  function addObligation(input) {
    const spec = D.OBLIGATION_SPECS[input.slug];
    if (!spec) return null;
    const parts = input.competence.split('-').map(Number);
    const y = parts[0];
    const m = parts[1];
    const last = new Date(y, m - 1 + spec.monthsAfter + 1, 0).getDate();
    const obligation = {
      id: nextId(state.obligations),
      clientId: input.clientId,
      code: spec.code,
      name: spec.name,
      competence: input.competence,
      legalDueAt: new Date(y, m - 1 + spec.monthsAfter, Math.min(spec.dueDay, last), 20).toISOString(),
      status: 'pendente',
      ownerId: input.ownerId,
      deliveredAt: null,
      protocol: null,
      note: '',
    };
    set({ obligations: state.obligations.concat([obligation]) });
    return obligation;
  }

  /** Entrega: grava data e protocolo. `atrasada` continua sendo derivada. */
  function deliverObligation(id, protocol) {
    const target = state.obligations.find(function (o) {
      return o.id === id;
    });
    if (!target) return fail('notFound');
    if (target.status === 'entregue') return fail('alreadyClosed');
    const at = new Date().toISOString();
    set({
      obligations: state.obligations.map(function (o) {
        return o.id === id
          ? Object.assign({}, o, {
              status: 'entregue',
              deliveredAt: at,
              protocol: (protocol && protocol.trim()) || makeProtocol(o.code, o.competence, o.id),
            })
          : o;
      }),
    });
    return OK;
  }

  /** Desfecho legítimo e diferente de entregue. */
  function markNoMovement(id) {
    const target = state.obligations.find(function (o) {
      return o.id === id;
    });
    if (!target) return fail('notFound');
    if (target.status === 'entregue') return fail('alreadyClosed');
    const at = new Date().toISOString();
    set({
      obligations: state.obligations.map(function (o) {
        return o.id === id
          ? Object.assign({}, o, {
              status: 'sem-movimento',
              deliveredAt: at,
              protocol: null,
              note: 'obligationNotes.sem-movimento',
            })
          : o;
      }),
    });
    return OK;
  }

  /** Prorrogar empurra o prazo legal — só para frente. */
  function extendObligation(id, newDueAt) {
    const target = state.obligations.find(function (o) {
      return o.id === id;
    });
    if (!target) return fail('notFound');
    if (target.status === 'entregue' || target.status === 'sem-movimento') return fail('alreadyClosed');
    const parsed = Date.parse(newDueAt);
    if (Number.isNaN(parsed) || parsed <= Date.parse(target.legalDueAt)) return fail('invalidDate');
    set({
      obligations: state.obligations.map(function (o) {
        return o.id === id
          ? Object.assign({}, o, {
              status: 'prorrogada',
              legalDueAt: new Date(parsed).toISOString(),
              note: 'obligationNotes.prorrogada',
            })
          : o;
      }),
    });
    return OK;
  }

  /** Desfaz a entrega e devolve a obrigação para a fila. */
  function reopenObligation(id) {
    const target = state.obligations.find(function (o) {
      return o.id === id;
    });
    if (!target) return fail('notFound');
    set({
      obligations: state.obligations.map(function (o) {
        return o.id === id
          ? Object.assign({}, o, { status: 'pendente', deliveredAt: null, protocol: null, note: '' })
          : o;
      }),
    });
    return OK;
  }

  function removeObligation(id) {
    set({
      obligations: state.obligations.filter(function (o) {
        return o.id !== id;
      }),
    });
  }

  // ---- Documentos --------------------------------------------------------

  function addDoc(input) {
    const doc = {
      id: nextId(state.docs),
      clientId: input.clientId,
      kind: input.kind,
      title: input.title,
      competence: input.competence,
      sentAt: new Date().toISOString(),
      status: 'recebido',
      reason: null,
      size: input.size,
    };
    set({ docs: [doc].concat(state.docs) });
    return doc;
  }

  function hasDoc(id) {
    return state.docs.some(function (d) {
      return d.id === id;
    });
  }

  function receiveDoc(id) {
    if (!hasDoc(id)) return fail('notFound');
    set({
      docs: state.docs.map(function (d) {
        return d.id === id ? Object.assign({}, d, { status: 'recebido' }) : d;
      }),
    });
    return OK;
  }

  function acceptDoc(id) {
    if (!hasDoc(id)) return fail('notFound');
    set({
      docs: state.docs.map(function (d) {
        return d.id === id ? Object.assign({}, d, { status: 'aceito', reason: null }) : d;
      }),
    });
    return OK;
  }

  /** Recusar exige motivo; o documento volta para a esteira como aguardando. */
  function rejectDoc(id, reason) {
    const text = String(reason == null ? '' : reason).trim();
    if (!text) return fail('reasonRequired');
    if (!hasDoc(id)) return fail('notFound');
    // Volta para a esteira: continua aguardando, agora com o motivo à vista.
    set({
      docs: state.docs.map(function (d) {
        return d.id === id ? Object.assign({}, d, { status: 'aguardando', reason: text }) : d;
      }),
    });
    return OK;
  }

  /** Cobrar de novo: devolve o documento para a fila do cliente. */
  function requestDoc(id) {
    if (!hasDoc(id)) return fail('notFound');
    set({
      docs: state.docs.map(function (d) {
        return d.id === id ? Object.assign({}, d, { status: 'aguardando' }) : d;
      }),
    });
    return OK;
  }

  function removeDoc(id) {
    set({
      docs: state.docs.filter(function (d) {
        return d.id !== id;
      }),
    });
  }

  // ---- Honorários --------------------------------------------------------

  function payFee(id) {
    const target = state.fees.find(function (f) {
      return f.id === id;
    });
    if (!target) return fail('notFound');
    if (target.paidAt) return fail('alreadyClosed');
    const at = new Date().toISOString();
    set({
      fees: state.fees.map(function (f) {
        return f.id === id ? Object.assign({}, f, { paidAt: at }) : f;
      }),
    });
    return OK;
  }

  function reverseFee(id) {
    if (
      !state.fees.some(function (f) {
        return f.id === id;
      })
    )
      return fail('notFound');
    set({
      fees: state.fees.map(function (f) {
        return f.id === id ? Object.assign({}, f, { paidAt: null }) : f;
      }),
    });
    return OK;
  }

  /** Reajuste: guarda o valor anterior e passa a valer daqui para frente. */
  function adjustFee(id, newAmount) {
    const target = state.fees.find(function (f) {
      return f.id === id;
    });
    if (!target) return fail('notFound');
    if (!Number.isFinite(newAmount) || newAmount <= 0 || newAmount === target.amount) return fail('invalidAmount');
    const previous = target.amount;
    set({
      fees: state.fees.map(function (f) {
        return f.id === id ? Object.assign({}, f, { amount: newAmount, adjustedFrom: previous }) : f;
      }),
      // O contrato passa a valer com o novo valor nas próximas competências.
      clients: state.clients.map(function (c) {
        return c.id === target.clientId ? Object.assign({}, c, { fee: newAmount }) : c;
      }),
    });
    return OK;
  }

  // ---- Impostos ----------------------------------------------------------

  function updateTaxBase(id, base, rate) {
    const target = state.taxes.find(function (t) {
      return t.id === id;
    });
    if (!target) return fail('notFound');
    if (!Number.isFinite(base) || base < 0 || !Number.isFinite(rate) || rate < 0) return fail('invalidAmount');
    // `amount` só acompanha a base: o valor exibido vem de `Query.taxAmount()`.
    set({
      taxes: state.taxes.map(function (t) {
        return t.id === id ? Object.assign({}, t, { base: base, rate: rate, amount: base * rate }) : t;
      }),
    });
    return OK;
  }

  /** Guia gerada e quitada. */
  function setTaxPaid(id, paid) {
    if (
      !state.taxes.some(function (t) {
        return t.id === id;
      })
    )
      return fail('notFound');
    set({
      taxes: state.taxes.map(function (t) {
        return t.id === id ? Object.assign({}, t, { paid: !!paid }) : t;
      }),
    });
    return OK;
  }

  // ---- Equipe e escritório -----------------------------------------------

  function addMember(input) {
    const member = Object.assign({ id: nextId(state.members) }, input);
    set({ members: state.members.concat([member]) });
    return member;
  }

  function updateMember(id, patch) {
    set({
      members: state.members.map(function (m) {
        return m.id === id ? Object.assign({}, m, patch) : m;
      }),
    });
  }

  function removeMember(id) {
    set({
      members: state.members.filter(function (m) {
        return m.id !== id;
      }),
    });
  }

  function updateOffice(patch) {
    set({ office: Object.assign({}, state.office, patch) });
  }

  function reset() {
    set(seed());
  }

  global.AC = {
    get: get,
    dataset: dataset,
    subscribe: function (cb) {
      listeners.add(cb);
      return function () {
        listeners.delete(cb);
      };
    },

    addClient: addClient,
    updateClient: updateClient,
    removeClient: removeClient,
    toggleClientActive: toggleClientActive,

    addObligation: addObligation,
    deliverObligation: deliverObligation,
    markNoMovement: markNoMovement,
    extendObligation: extendObligation,
    reopenObligation: reopenObligation,
    removeObligation: removeObligation,

    addDoc: addDoc,
    receiveDoc: receiveDoc,
    acceptDoc: acceptDoc,
    rejectDoc: rejectDoc,
    requestDoc: requestDoc,
    removeDoc: removeDoc,

    payFee: payFee,
    reverseFee: reverseFee,
    adjustFee: adjustFee,

    updateTaxBase: updateTaxBase,
    setTaxPaid: setTaxPaid,

    addMember: addMember,
    updateMember: updateMember,
    removeMember: removeMember,
    updateOffice: updateOffice,

    reset: reset,
  };
})(window);
