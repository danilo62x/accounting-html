/* ===== Contas do escritório — porta o React src/data/query.ts =====
   Tudo o que é derivado mora aqui: o atraso da obrigação, o semáforo de prazo,
   o valor do imposto (`base * rate`), a situação do honorário e a
   inadimplência do cliente. Nenhuma tela lê um número gravado quando existe uma
   função aqui que sabe calculá-lo. */
(function (global) {
  const DAY = 86400000;

  // ---- Datas -------------------------------------------------------------
  // Toda comparação é feita em dias inteiros: a âncora "agora" é reduzida à
  // meia-noite uma única vez por chamada, então o mesmo dado dá sempre o mesmo
  // número, não importa em que instante a tela renderizar.

  function startOfDay(value) {
    const d = new Date(value);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  /** Dias inteiros até a data (negativo = já passou). */
  function daysUntil(iso, now) {
    return Math.round((startOfDay(new Date(iso)) - startOfDay(now || new Date())) / DAY);
  }

  /** Dias inteiros desde a data (negativo = ainda não chegou). */
  function daysSince(iso, now) {
    return -daysUntil(iso, now);
  }

  // ---- Competência -------------------------------------------------------

  /** Competência `YYYY-MM` de uma data ISO. */
  function competenceOf(iso) {
    const d = new Date(iso);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  /** Ordena competências da mais nova para a mais antiga. */
  function sortCompetencesDesc(list) {
    return list.slice().sort(function (a, b) {
      return a < b ? 1 : a > b ? -1 : 0;
    });
  }

  // ---- Lookups -----------------------------------------------------------

  function clientById(list, id) {
    if (id == null) return undefined;
    return list.find(function (c) {
      return c.id === id;
    });
  }

  function clientBySlug(list, slug) {
    return list.find(function (c) {
      return c.slug === slug || String(c.id) === slug;
    });
  }

  function memberById(list, id) {
    if (id == null) return undefined;
    return list.find(function (m) {
      return m.id === id;
    });
  }

  function clientLabel(client) {
    return client.tradeName || client.name;
  }

  /**
   * Alguns campos guardam chave de tradução (`docTitles.notas-saida`) e outros
   * texto livre digitado pelo usuário (o motivo de uma recusa). Este teste
   * separa os dois para a tela traduzir só o que é chave.
   */
  function isI18nKey(value) {
    return typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9]*\.[a-zA-Z0-9-]+$/.test(value);
  }

  // ---- Obrigações --------------------------------------------------------

  /**
   * Situação de exibição. `atrasada` é derivada — prazo legal no passado e nada
   * entregue —, por isso nunca aparece gravada em `Obligation.status`.
   */
  function obligationStatus(o, now) {
    if (o.status === 'entregue' || o.status === 'sem-movimento') return o.status;
    return daysUntil(o.legalDueAt, now) < 0 ? 'atrasada' : o.status;
  }

  /** Obrigação ainda aberta: nem entregue, nem sem movimento. */
  function isOpen(o) {
    return o.status === 'pendente' || o.status === 'prorrogada';
  }

  function isLate(o, now) {
    return obligationStatus(o, now) === 'atrasada';
  }

  /** Faixa do semáforo a partir dos dias que faltam. */
  function deadlineLevel(days) {
    if (days < 0) return 'vencida';
    if (days === 0) return 'hoje';
    if (days <= 3) return 'tres-dias';
    if (days <= 7) return 'sete-dias';
    return 'no-prazo';
  }

  /** Semáforo de prazo. `null` quando a obrigação já teve desfecho. */
  function deadlineOf(o, now) {
    if (!isOpen(o)) return null;
    const days = daysUntil(o.legalDueAt, now);
    return { level: deadlineLevel(days), days: days };
  }

  /** Obrigações abertas que vencem em até `days` dias (inclui as vencidas). */
  function dueWithin(obligations, days, now) {
    return obligations
      .filter(function (o) {
        return isOpen(o) && daysUntil(o.legalDueAt, now) <= days;
      })
      .sort(function (a, b) {
        return a.legalDueAt < b.legalDueAt ? -1 : 1;
      });
  }

  /** Obrigações abertas com o prazo legal exatamente hoje. */
  function dueToday(obligations, now) {
    return obligations.filter(function (o) {
      return isOpen(o) && daysUntil(o.legalDueAt, now) === 0;
    });
  }

  function lateObligations(obligations, now) {
    return obligations
      .filter(function (o) {
        return isLate(o, now);
      })
      .sort(function (a, b) {
        return a.legalDueAt < b.legalDueAt ? -1 : 1;
      });
  }

  const OBLIGATION_STATUSES = ['pendente', 'atrasada', 'entregue', 'prorrogada', 'sem-movimento'];

  /** Contagem por situação — a fonte do gráfico do painel. */
  function obligationCounts(obligations, now) {
    const anchor = new Date(now || new Date());
    return OBLIGATION_STATUSES.map(function (status) {
      return {
        status: status,
        count: obligations.filter(function (o) {
          return obligationStatus(o, anchor) === status;
        }).length,
      };
    });
  }

  /** Percentual entregue (entregue + sem movimento) da competência. */
  function deliveryRate(obligations) {
    if (obligations.length === 0) return 0;
    const done = obligations.filter(function (o) {
      return o.status === 'entregue' || o.status === 'sem-movimento';
    }).length;
    return done / obligations.length;
  }

  // ---- Documentos --------------------------------------------------------

  /**
   * Recusar não apaga o documento: ele volta para a esteira como `aguardando`
   * carregando o motivo. Um `aguardando` com motivo é, na tela, um `recusado`
   * esperando reenvio — por isso a situação exibida também é derivada.
   */
  function docDisplayStatus(doc) {
    if (doc.status === 'aguardando' && doc.reason) return 'recusado';
    return doc.status;
  }

  /** Documento que ainda precisa de ação do escritório ou do cliente. */
  function isDocPending(doc) {
    return doc.status === 'aguardando' || doc.status === 'recebido';
  }

  function pendingDocs(docs) {
    return docs.filter(isDocPending).sort(function (a, b) {
      return a.sentAt < b.sentAt ? 1 : -1;
    });
  }

  /** Documentos recusados e ainda sem reenvio. */
  function rejectedDocs(docs) {
    return docs.filter(function (d) {
      return docDisplayStatus(d) === 'recusado';
    });
  }

  const DOC_STATUSES = ['aguardando', 'recebido', 'aceito', 'recusado'];

  // ---- Honorários --------------------------------------------------------

  /**
   * Situação do honorário: pago é `em-dia`; em aberto dentro do prazo é
   * `em-aberto`; em aberto com o vencimento no passado é `inadimplente`.
   */
  function feeStatus(fee, now) {
    if (fee.paidAt) return 'em-dia';
    return daysUntil(fee.dueAt, now) < 0 ? 'inadimplente' : 'em-aberto';
  }

  /** Variação percentual do reajuste (0.068 = +6,8%). `null` sem reajuste. */
  function feeVariation(fee) {
    if (fee.adjustedFrom == null || fee.adjustedFrom === 0) return null;
    return (fee.amount - fee.adjustedFrom) / fee.adjustedFrom;
  }

  /** Inadimplência de um cliente: quantas competências venceram sem pagamento. */
  function delinquencyOf(fees, clientId, now) {
    const anchor = new Date(now || new Date());
    const open = fees
      .filter(function (f) {
        return f.clientId === clientId && feeStatus(f, anchor) === 'inadimplente';
      })
      .sort(function (a, b) {
        return a.competence < b.competence ? -1 : 1;
      });
    return {
      clientId: clientId,
      months: open.length,
      amount: open.reduce(function (sum, f) {
        return sum + f.amount;
      }, 0),
      since: open.length ? open[0].competence : null,
    };
  }

  /** Todos os clientes inadimplentes, do mais atrasado para o menos. */
  function delinquents(fees, clients, now) {
    const anchor = new Date(now || new Date());
    return clients
      .map(function (c) {
        return delinquencyOf(fees, c.id, anchor);
      })
      .filter(function (d) {
        return d.months > 0;
      })
      .sort(function (a, b) {
        return b.months - a.months || b.amount - a.amount;
      });
  }

  /** Soma em aberto (não pagos) de um conjunto de honorários. */
  function feesOutstanding(fees) {
    return fees
      .filter(function (f) {
        return !f.paidAt;
      })
      .reduce(function (sum, f) {
        return sum + f.amount;
      }, 0);
  }

  function feesBilled(fees) {
    return fees.reduce(function (sum, f) {
      return sum + f.amount;
    }, 0);
  }

  function feesReceived(fees) {
    return fees
      .filter(function (f) {
        return f.paidAt;
      })
      .reduce(function (sum, f) {
        return sum + f.amount;
      }, 0);
  }

  // ---- Impostos ----------------------------------------------------------

  /**
   * O valor do imposto é SEMPRE `base * rate`. O campo `amount` do registro é
   * só um retrato da semeadura e nunca é lido pela tela.
   */
  function taxAmount(tax) {
    return tax.base * tax.rate;
  }

  function taxRows(taxes) {
    return taxes.map(function (tax) {
      return { tax: tax, amount: taxAmount(tax) };
    });
  }

  /** Total de uma lista de tributos — a soma dos valores calculados. */
  function taxTotal(taxes) {
    return taxes.reduce(function (sum, t) {
      return sum + taxAmount(t);
    }, 0);
  }

  /** Apuração de um cliente numa competência. */
  function taxesOfClient(taxes, clientId, competence) {
    return taxes.filter(function (t) {
      return t.clientId === clientId && (!competence || t.competence === competence);
    });
  }

  /** Total do cliente na competência: a soma dos tributos, nunca um campo. */
  function clientTaxTotal(taxes, clientId, competence) {
    return taxTotal(taxesOfClient(taxes, clientId, competence));
  }

  const TAX_KINDS = ['das', 'irpj', 'csll', 'pis', 'cofins', 'iss', 'icms'];

  /** Total por tributo — alimenta o gráfico da apuração. */
  function taxByKind(taxes) {
    return TAX_KINDS.map(function (kind) {
      return {
        kind: kind,
        amount: taxTotal(
          taxes.filter(function (t) {
            return t.kind === kind;
          })
        ),
      };
    }).filter(function (row) {
      return row.amount > 0;
    });
  }

  /** Guia gerada = tributo já quitado; o que falta ainda tem guia a emitir. */
  function taxesPending(taxes) {
    return taxes.filter(function (t) {
      return !t.paid;
    });
  }

  // ---- Carteira ----------------------------------------------------------

  const REGIMES = ['mei', 'simples', 'presumido', 'real'];

  function countByRegime(clients) {
    return REGIMES.map(function (regime) {
      return {
        regime: regime,
        count: clients.filter(function (c) {
          return c.regime === regime;
        }).length,
      };
    });
  }

  function activeClients(clients) {
    return clients.filter(function (c) {
      return c.active;
    });
  }

  /** Honorário recorrente somado da carteira ativa. */
  function recurringRevenue(clients) {
    return activeClients(clients).reduce(function (sum, c) {
      return sum + c.fee;
    }, 0);
  }

  /** Busca por razão social, fantasia, CNPJ ou cidade. */
  function searchClients(clients, term) {
    const q = String(term || '').trim().toLowerCase();
    if (!q) return clients;
    const digits = q.replace(/\D/g, '');
    return clients.filter(function (c) {
      const haystack = (c.name + ' ' + c.tradeName + ' ' + c.city + ' ' + c.state).toLowerCase();
      if (haystack.indexOf(q) >= 0) return true;
      return digits.length >= 3 && c.cnpj.replace(/\D/g, '').indexOf(digits) >= 0;
    });
  }

  // ---- Painel ------------------------------------------------------------

  /**
   * Os números do topo do painel. A âncora de tempo é resolvida uma vez e passa
   * por todas as contas — sem isso, dois KPIs poderiam discordar entre si.
   */
  function officeKpis(data, competence, now) {
    const anchor = new Date(now || new Date());
    const obligations = data.obligations.filter(function (o) {
      return o.competence === competence;
    });
    const docs = data.docs.filter(function (d) {
      return d.competence === competence;
    });
    const fees = data.fees.filter(function (f) {
      return f.competence === competence;
    });
    const taxes = data.taxes.filter(function (t) {
      return t.competence === competence;
    });

    return {
      activeClients: activeClients(data.clients).length,
      dueIn7: dueWithin(obligations, 7, anchor).filter(function (o) {
        return daysUntil(o.legalDueAt, anchor) >= 0;
      }).length,
      lateCount: lateObligations(obligations, anchor).length,
      pendingDocs: pendingDocs(docs).length,
      feesOutstanding: feesOutstanding(fees),
      taxTotal: taxTotal(taxes),
      deliveryRate: deliveryRate(obligations),
    };
  }

  /** Série de obrigações entregues por competência — gráfico do painel. */
  function deliverySeries(obligations, competences, labels) {
    return competences.map(function (competence, i) {
      return {
        label: labels[i] != null ? labels[i] : competence,
        value: obligations.filter(function (o) {
          return o.competence === competence && (o.status === 'entregue' || o.status === 'sem-movimento');
        }).length,
      };
    });
  }

  /** Série de honorários faturados por competência. */
  function feeSeries(fees, competences, labels) {
    return competences.map(function (competence, i) {
      return {
        label: labels[i] != null ? labels[i] : competence,
        value: feesBilled(
          fees.filter(function (f) {
            return f.competence === competence;
          })
        ),
      };
    });
  }

  // ---- Filtros de listagem ------------------------------------------------

  function byCompetence(rows, competence) {
    return rows.filter(function (r) {
      return r.competence === competence;
    });
  }

  function byClient(rows, clientId) {
    return rows.filter(function (r) {
      return r.clientId === clientId;
    });
  }

  global.Query = {
    daysUntil: daysUntil,
    daysSince: daysSince,
    competenceOf: competenceOf,
    sortCompetencesDesc: sortCompetencesDesc,
    clientById: clientById,
    clientBySlug: clientBySlug,
    memberById: memberById,
    clientLabel: clientLabel,
    isI18nKey: isI18nKey,
    obligationStatus: obligationStatus,
    isOpen: isOpen,
    isLate: isLate,
    deadlineLevel: deadlineLevel,
    deadlineOf: deadlineOf,
    dueWithin: dueWithin,
    dueToday: dueToday,
    lateObligations: lateObligations,
    OBLIGATION_STATUSES: OBLIGATION_STATUSES,
    obligationCounts: obligationCounts,
    deliveryRate: deliveryRate,
    docDisplayStatus: docDisplayStatus,
    isDocPending: isDocPending,
    pendingDocs: pendingDocs,
    rejectedDocs: rejectedDocs,
    DOC_STATUSES: DOC_STATUSES,
    feeStatus: feeStatus,
    feeVariation: feeVariation,
    delinquencyOf: delinquencyOf,
    delinquents: delinquents,
    feesOutstanding: feesOutstanding,
    feesBilled: feesBilled,
    feesReceived: feesReceived,
    taxAmount: taxAmount,
    taxRows: taxRows,
    taxTotal: taxTotal,
    taxesOfClient: taxesOfClient,
    clientTaxTotal: clientTaxTotal,
    TAX_KINDS: TAX_KINDS,
    taxByKind: taxByKind,
    taxesPending: taxesPending,
    REGIMES: REGIMES,
    countByRegime: countByRegime,
    activeClients: activeClients,
    recurringRevenue: recurringRevenue,
    searchClients: searchClients,
    officeKpis: officeKpis,
    deliverySeries: deliverySeries,
    feeSeries: feeSeries,
    byCompetence: byCompetence,
    byClient: byClient,
  };
})(window);
