/* ===== Conjunto fictício do escritório — porta o React src/data/mock.ts =====
   Carteira de clientes, obrigações acessórias, esteira de documentos,
   honorários e apuração de impostos, mais o conteúdo do site público.

   Nada aqui guarda número derivado: atraso da obrigação, valor do imposto,
   situação do honorário e inadimplência do cliente são sempre calculados em
   `query.js` a partir destes registros. */
(function (global) {
  // Conjuntos Unsplash curados (IDs já verificados no monorepo).
  const IMG = {
    work: [
      '1497366216548-37526070297c',
      '1497366811353-6870744d04b2',
      '1542744173-8e7e53415bb0',
      '1568992687947-868a62a9f521',
      '1521737711867-e3b97375f902',
      '1504384308090-c894fdcc538d',
      '1560264280-88b68371db39',
      '1486312338219-ce68d2c6f44d',
      '1521791136064-7986c2920216',
      '1560472354-b33ff0c44a43',
      '1516321318423-f06f85e504b3',
      '1600880292203-757bb62b4baf',
    ],
    city: ['1477959858617-67f85cf4f1df', '1496568816309-51d7c20e3b21', '1480714378408-67cf0d13bc1b'],
    people: [
      '1500648767791-00dcc994a43e',
      '1494790108377-be9c29b29330',
      '1507003211169-0a1dd7228f2d',
      '1438761681033-6461ffad8d80',
      '1633332755192-727a05c4013d',
      '1573496359142-b8d87734a5a2',
    ],
  };

  function imgHash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  function imgCategory(seed) {
    const s = String(seed).toLowerCase();
    if (/avatar|equipe|member|people|person|profile|socio|staff|team|depoimento/.test(s)) return 'people';
    if (/city|cidade|hero|predio|sede|escritorio|fachada/.test(s)) return 'city';
    return 'work';
  }

  function unsplash(id, w, h) {
    return 'https://images.unsplash.com/photo-' + id + '?w=' + w + '&h=' + h + '&fit=crop&q=70&auto=format';
  }

  /** URL determinística por semente — capas de cliente e fotos do escritório. */
  function acImage(seed, w, h) {
    w = w || 960;
    h = h || 640;
    const ids = IMG[imgCategory(seed)];
    return unsplash(ids[imgHash('ac-' + seed) % ids.length], w, h);
  }

  function av(seed) {
    return unsplash(IMG.people[imgHash('ac-av-' + seed) % IMG.people.length], 160, 160);
  }

  // ---- Âncora de tempo ---------------------------------------------------
  // Todo o conjunto nasce de UMA leitura do relógio, feita quando o arquivo é
  // avaliado. Nenhuma conta chama `new Date()` de novo para semear, então
  // prazo, atraso e inadimplência não mudam de uma recarga para a outra.

  const TODAY = new Date();
  TODAY.setHours(9, 0, 0, 0);

  function daysAgo(days, hour) {
    if (hour == null) hour = 9;
    const d = new Date(TODAY);
    d.setHours(hour, 0, 0, 0);
    d.setDate(d.getDate() - Math.round(days));
    return d.toISOString();
  }

  function daysAhead(days, hour) {
    return daysAgo(-days, hour);
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  /** Competência `YYYY-MM` deslocada N meses a partir do mês corrente. */
  function competenceAt(offset) {
    const d = new Date(TODAY.getFullYear(), TODAY.getMonth() + offset, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  /**
   * As três competências do conjunto, da mais antiga para a mais nova: duas
   * fechadas e a do mês corrente.
   */
  const COMPETENCES = [competenceAt(-2), competenceAt(-1), competenceAt(0)];

  /** A competência em fechamento — o que o escritório trabalha hoje. */
  const DEFAULT_COMPETENCE = COMPETENCES[1];

  function competenceParts(competence) {
    return competence.split('-').map(Number);
  }

  /** Vencimento no dia `day` do mês `monthsAfter` meses depois da competência. */
  function dueDate(competence, monthsAfter, day, hour) {
    if (hour == null) hour = 20;
    const p = competenceParts(competence);
    const y = p[0];
    const m = p[1];
    const last = new Date(y, m - 1 + monthsAfter + 1, 0).getDate();
    return new Date(y, m - 1 + monthsAfter, Math.min(day, last), hour, 0, 0, 0).toISOString();
  }

  /** Um dia qualquer dentro da competência — usado no envio de documento. */
  function dayInCompetence(competence, day, hour) {
    if (hour == null) hour = 11;
    const p = competenceParts(competence);
    const y = p[0];
    const m = p[1];
    const last = new Date(y, m, 0).getDate();
    return new Date(y, m - 1, Math.min(day, last), hour, 0, 0, 0).toISOString();
  }

  /** PRNG determinístico — os dados são sempre os mesmos entre recargas. */
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rnd = mulberry32(20260823);
  function between(min, max) {
    return min + rnd() * (max - min);
  }

  // ---- Escritório --------------------------------------------------------

  const OFFICE = {
    name: 'Balanço',
    legalName: 'Balanço Assessoria Contábil Ltda',
    cnpj: '19.408.752/0001-30',
    crc: 'CRC/SP 2SP-031477/O',
    address: 'Rua Doutor Bacelar, 412 — conj. 91',
    city: 'São Paulo',
    state: 'SP',
    phone: '(11) 4004-2233',
    email: 'contato@balanco.com',
    site: 'balanco.com',
  };

  // ---- Equipe ------------------------------------------------------------

  const MEMBER_SEED = [
    ['Marina Bastos', 'socio', 'marina.bastos'],
    ['Otávio Meireles', 'socio', 'otavio.meireles'],
    ['Juliana Prado', 'contador', 'juliana.prado'],
    ['Ricardo Salgado', 'contador', 'ricardo.salgado'],
    ['Beatriz Nunes', 'contador', 'beatriz.nunes'],
    ['Felipe Ourique', 'assistente', 'felipe.ourique'],
    ['Larissa Campos', 'assistente', 'larissa.campos'],
  ];

  const MEMBERS = MEMBER_SEED.map(function (row, i) {
    return {
      id: i + 1,
      name: row[0],
      avatar: av(row[2]),
      role: row[1],
      email: row[2] + '@balanco.com',
    };
  });

  // ---- Carteira de clientes ----------------------------------------------
  // [razão social, fantasia, CNPJ, regime, chave da atividade, cidade, UF, ano
  //  de abertura, honorário, dia de vencimento, presta serviço?, responsável,
  //  ativo?]
  const CLIENT_SEED = [
    ['Ana Lúcia Ferreira Silva', 'Ateliê Lúcia', '41.255.698/0001-80', 'mei', 'atelie-costura', 'Campinas', 'SP', 2021, 190, 10, true, 6, true],
    ['Marcos Vinícius Tavares', 'Tavares Marmitas', '38.402.117/0001-55', 'mei', 'alimentacao-marmitas', 'Sorocaba', 'SP', 2020, 210, 5, false, 6, true],
    ['Priscila Amaral Rocha', 'Studio Priscila Beleza', '44.910.226/0001-09', 'mei', 'salao-beleza', 'Belo Horizonte', 'MG', 2022, 180, 15, true, 7, true],
    ['Rafael Duarte Nogueira', 'RD Manutenção Predial', '39.774.508/0001-32', 'mei', 'manutencao-predial', 'Curitiba', 'PR', 2020, 220, 10, true, 7, true],
    ['Camila Boaventura Reis', 'Camila Reis Fotografia', '47.336.089/0001-77', 'mei', 'fotografia', 'Florianópolis', 'SC', 2023, 200, 20, true, 6, false],
    ['Verde Vale Hortifruti Ltda', 'Verde Vale', '18.552.740/0001-16', 'simples', 'comercio-hortifruti', 'Ribeirão Preto', 'SP', 2014, 890, 10, false, 3, true],
    ['Nortec Soluções em TI Ltda', 'Nortec', '22.108.463/0001-91', 'simples', 'desenvolvimento-software', 'Porto Alegre', 'RS', 2016, 1450, 5, true, 3, true],
    ['Casa Bonita Móveis e Decorações Ltda', 'Casa Bonita', '13.669.204/0001-48', 'simples', 'comercio-moveis', 'Goiânia', 'GO', 2012, 980, 15, false, 4, true],
    ['Panificadora Trigo Dourado Ltda', 'Trigo Dourado', '09.887.331/0001-27', 'simples', 'panificadora', 'Salvador', 'BA', 2010, 760, 10, false, 5, true],
    ['Clínica Vida Plena Serviços Médicos Ltda', 'Vida Plena', '25.443.910/0001-63', 'simples', 'clinica-medica', 'Recife', 'PE', 2018, 1720, 5, true, 3, true],
    ['Transportes Rio Claro Ltda', 'TRC Logística', '11.239.876/0001-04', 'simples', 'transporte-cargas', 'Rio Claro', 'SP', 2011, 1280, 20, true, 4, true],
    ['Oficina Mecânica Pistão Forte Ltda', 'Pistão Forte', '17.905.522/0001-70', 'simples', 'oficina-mecanica', 'Contagem', 'MG', 2014, 850, 10, true, 5, false],
    ['Editora Página Viva Ltda', 'Página Viva', '20.664.158/0001-39', 'simples', 'editora-livros', 'São Paulo', 'SP', 2015, 1150, 15, false, 4, true],
    ['Academia Movimento Total Ltda', 'Movimento Total', '28.771.043/0001-85', 'simples', 'academia', 'Fortaleza', 'CE', 2019, 940, 5, true, 5, true],
    ['Construtora Pilar Sul Ltda', 'Pilar Sul', '07.442.619/0001-52', 'presumido', 'construcao-civil', 'Joinville', 'SC', 2008, 3200, 10, true, 3, true],
    ['Distribuidora Aurora de Bebidas S.A.', 'Aurora Bebidas', '05.318.774/0001-18', 'presumido', 'distribuicao-bebidas', 'Londrina', 'PR', 2006, 3850, 5, false, 4, true],
    ['Meridiano Consultoria Empresarial Ltda', 'Meridiano', '15.220.907/0001-64', 'presumido', 'consultoria-empresarial', 'Brasília', 'DF', 2013, 2650, 15, true, 3, true],
    ['Frigorífico Boa Safra Ltda', 'Boa Safra', '10.078.253/0001-26', 'presumido', 'frigorifico', 'Cuiabá', 'MT', 2010, 4100, 20, false, 5, true],
    ['Hotel Pedra Azul Ltda', 'Pedra Azul', '12.883.470/0001-90', 'presumido', 'hotelaria', 'Vitória', 'ES', 2011, 2400, 10, true, 4, true],
    ['Agro Campo Aberto Ltda', 'Campo Aberto', '08.556.139/0001-73', 'presumido', 'agropecuaria', 'Uberaba', 'MG', 2009, 3450, 5, false, 5, true],
    ['Metalúrgica Ferro Novo S.A.', 'Ferro Novo', '03.914.628/0001-45', 'real', 'metalurgia', 'São Bernardo do Campo', 'SP', 2003, 9800, 10, false, 1, true],
    ['Rede Farmácia Bem Estar S.A.', 'Bem Estar', '06.227.851/0001-31', 'real', 'rede-farmacias', 'Curitiba', 'PR', 2006, 11200, 5, false, 2, true],
    ['Têxtil Nova Trama Ltda', 'Nova Trama', '04.667.190/0001-58', 'real', 'textil', 'Blumenau', 'SC', 2004, 7400, 15, false, 1, true],
    ['Petro Norte Combustíveis S.A.', 'Petro Norte', '02.339.705/0001-84', 'real', 'distribuicao-combustiveis', 'Manaus', 'AM', 2002, 12600, 20, false, 2, true],
  ];

  const PARTNER_NAMES = [
    'Eduardo Lacerda',
    'Sônia Barreto',
    'Gustavo Ribas',
    'Helena Vasconcelos',
    'Thiago Andrade',
    'Renata Coutinho',
    'Paulo Sérgio Maia',
    'Cristina Falcão',
    'Márcio Beltrão',
    'Vanessa Toledo',
    'Alexandre Peixoto',
    'Lúcia Mendonça',
  ];

  function slugify(value) {
    return String(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  const CLIENTS = CLIENT_SEED.map(function (seed, i) {
    const name = seed[0];
    const tradeName = seed[1];
    const cnpj = seed[2];
    const regime = seed[3];
    const activity = seed[4];
    const city = seed[5];
    const state = seed[6];
    const openedYear = seed[7];
    const fee = seed[8];
    const feeDueDay = seed[9];
    const accountantId = seed[11];
    const active = seed[12];
    const slug = slugify(tradeName);

    // MEI é sempre um titular só; as demais têm dois ou três sócios, com o
    // capital fechando exatamente em 100%.
    let partners;
    if (regime === 'mei') {
      partners = [{ name: name, share: 100 }];
    } else {
      const count = regime === 'real' || i % 3 === 0 ? 3 : 2;
      const picked = [];
      for (let k = 0; k < count; k++) picked.push(PARTNER_NAMES[(i * 2 + k) % PARTNER_NAMES.length]);
      if (count === 2) {
        const a = Math.round(between(50, 75));
        partners = [
          { name: picked[0], share: a },
          { name: picked[1], share: 100 - a },
        ];
      } else {
        const a = Math.round(between(40, 55));
        const b = Math.round(between(20, 32));
        partners = [
          { name: picked[0], share: a },
          { name: picked[1], share: b },
          { name: picked[2], share: 100 - a - b },
        ];
      }
    }

    return {
      id: i + 1,
      slug: slug,
      name: name,
      tradeName: tradeName,
      cnpj: cnpj,
      regime: regime,
      activity: activity,
      openedAt: new Date(openedYear, (i * 5) % 12, ((i * 7) % 27) + 1, 9).toISOString(),
      city: city,
      state: state,
      partners: partners,
      accountantId: accountantId,
      fee: fee,
      feeDueDay: feeDueDay,
      active: active,
      seeds: [slug + '-capa', slug + '-fachada'],
    };
  });

  /** Fatura serviço (ISS) ou mercadoria (ICMS)? Decide o tributo da apuração. */
  function isService(clientId) {
    return CLIENT_SEED[clientId - 1][10];
  }

  /** Faturamento mensal estimado — base das apurações, derivado do honorário. */
  const REVENUE_FACTOR = { mei: 35, simples: 90, presumido: 220, real: 400 };

  function monthlyRevenue(client, competence) {
    const jitter = 0.88 + (imgHash(client.slug + competence) % 240) / 1000;
    return Math.round(client.fee * REVENUE_FACTOR[client.regime] * jitter);
  }

  // ---- Catálogo de obrigações --------------------------------------------
  // `dueDay` + `monthsAfter` reproduzem o prazo legal: a competência fecha e a
  // entrega vence no mês (ou nos dois meses) seguintes.

  const OBLIGATION_SPECS = {
    'das-mei': { code: 'DAS-MEI', name: 'obligationNames.das-mei', dueDay: 20, monthsAfter: 1 },
    'pgdas-d': { code: 'PGDAS-D', name: 'obligationNames.pgdas-d', dueDay: 20, monthsAfter: 1 },
    dctfweb: { code: 'DCTFWeb', name: 'obligationNames.dctfweb', dueDay: 15, monthsAfter: 1 },
    esocial: { code: 'eSocial', name: 'obligationNames.esocial', dueDay: 15, monthsAfter: 1 },
    'efd-reinf': { code: 'EFD-Reinf', name: 'obligationNames.efd-reinf', dueDay: 15, monthsAfter: 1 },
    'efd-contribuicoes': { code: 'EFD-Contribuições', name: 'obligationNames.efd-contribuicoes', dueDay: 15, monthsAfter: 2 },
    'efd-icms-ipi': { code: 'EFD ICMS/IPI', name: 'obligationNames.efd-icms-ipi', dueDay: 20, monthsAfter: 1 },
    gia: { code: 'GIA', name: 'obligationNames.gia', dueDay: 10, monthsAfter: 1 },
    'dms-iss': { code: 'DMS', name: 'obligationNames.dms-iss', dueDay: 10, monthsAfter: 1 },
    'fgts-digital': { code: 'FGTS Digital', name: 'obligationNames.fgts-digital', dueDay: 20, monthsAfter: 1 },
  };

  const PACK_SIMPLES = ['dctfweb', 'esocial', 'efd-reinf', 'dms-iss', 'fgts-digital'];
  const PACK_PRESUMIDO = ['dctfweb', 'efd-contribuicoes', 'efd-icms-ipi', 'esocial', 'gia', 'efd-reinf', 'dms-iss'];
  const PACK_REAL = ['dctfweb', 'efd-contribuicoes', 'efd-icms-ipi', 'esocial', 'efd-reinf', 'gia', 'fgts-digital'];

  /** Quais obrigações o cliente entrega naquela competência. */
  function obligationSlugs(client, compIndex) {
    function rotate(pack, take) {
      const start = (client.id * 2 + compIndex) % pack.length;
      const out = [];
      for (let k = 0; k < take; k++) out.push(pack[(start + k) % pack.length]);
      return out;
    }
    if (client.regime === 'mei') return ['das-mei'];
    if (client.regime === 'simples') return ['pgdas-d'].concat(rotate(PACK_SIMPLES, 1));
    if (client.regime === 'presumido') return rotate(PACK_PRESUMIDO, 2);
    return rotate(PACK_REAL, 3);
  }

  function protocolOf(spec, competence, seq) {
    return (
      spec.code.replace(/[^A-Za-z0-9]/g, '').toUpperCase() +
      '-' +
      competence.replace('-', '') +
      '-' +
      String(seq).padStart(5, '0')
    );
  }

  const OWNER_POOL = [3, 4, 5, 6, 7];

  /**
   * Desfecho gravado da obrigação. `atrasada` nunca entra aqui — ela é derivada
   * de `legalDueAt` com `deliveredAt` vazio.
   */
  function seedStatus(compIndex, n) {
    if (compIndex === 0) {
      // Competência mais antiga: quase tudo fechado, alguma coisa sem movimento
      // e um punhado que ficou para trás (vira "atrasada" na tela).
      if (n % 17 === 3 || n % 17 === 9) return 'pendente';
      if (n % 11 === 5) return 'sem-movimento';
      return 'entregue';
    }
    if (compIndex === 1) {
      // Competência em fechamento: o trabalho do mês.
      if (n % 9 === 4) return 'sem-movimento';
      if (n % 13 === 6) return 'prorrogada';
      if (n % 3 === 0) return 'entregue';
      return 'pendente';
    }
    // Mês corrente: praticamente tudo em aberto, com adiantamentos pontuais.
    return n % 12 === 7 ? 'entregue' : 'pendente';
  }

  /**
   * Ajuste do prazo em algumas pendências da competência em fechamento. ICMS e
   * ISS têm vencimento definido por estado e município, então a data não é a
   * mesma para todo mundo; aqui ela é ancorada em "hoje + N" para o semáforo de
   * prazo aparecer inteiro (vencida, hoje, 3 dias, 7 dias) em qualquer dia do
   * ano. A âncora é a mesma `TODAY` do arquivo — não há corrida de relógio.
   */
  const DEADLINE_ANCHORS = [-6, -2, 0, 0, 1, 3, 3, 6, 7, 7];

  function buildObligations() {
    const rows = [];
    let id = 1;
    let n = 0;

    COMPETENCES.forEach(function (competence, compIndex) {
      for (let ci = 0; ci < CLIENTS.length; ci++) {
        const client = CLIENTS[ci];
        if (!client.active && compIndex === 2) continue;
        const slugs = obligationSlugs(client, compIndex);
        for (let si = 0; si < slugs.length; si++) {
          const spec = OBLIGATION_SPECS[slugs[si]];
          n++;
          const status = seedStatus(compIndex, n);
          let legalDueAt = dueDate(competence, spec.monthsAfter, spec.dueDay);

          // Prorrogada empurra o prazo legal para frente — é o efeito dela.
          if (status === 'prorrogada') legalDueAt = dueDate(competence, spec.monthsAfter + 1, spec.dueDay);

          const delivered = status === 'entregue' || status === 'sem-movimento';
          const deliveredAt = delivered
            ? new Date(new Date(legalDueAt).getTime() - Math.round(between(1, 9)) * 86400000).toISOString()
            : null;

          rows.push({
            id: id,
            clientId: client.id,
            code: spec.code,
            name: spec.name,
            competence: competence,
            legalDueAt: legalDueAt,
            status: status,
            ownerId: OWNER_POOL[(client.id + n) % OWNER_POOL.length],
            deliveredAt: deliveredAt,
            protocol: status === 'entregue' ? protocolOf(spec, competence, id) : null,
            note:
              status === 'prorrogada'
                ? 'obligationNotes.prorrogada'
                : status === 'sem-movimento'
                  ? 'obligationNotes.sem-movimento'
                  : '',
          });
          id++;
        }
      }
    });

    // Ancoragem do semáforo: as primeiras pendentes da competência em
    // fechamento recebem o prazo relativo a hoje.
    const focus = rows.filter(function (o) {
      return o.competence === DEFAULT_COMPETENCE && o.status === 'pendente';
    });
    DEADLINE_ANCHORS.forEach(function (offset, i) {
      const target = focus[i * 3];
      if (target) target.legalDueAt = offset >= 0 ? daysAhead(offset, 20) : daysAgo(-offset, 20);
    });

    return rows;
  }

  const OBLIGATIONS = buildObligations();

  // ---- Esteira de documentos ---------------------------------------------

  const DOC_CATALOG = [
    { slug: 'notas-saida', kind: 'nota', size: [180, 900] },
    { slug: 'notas-entrada', kind: 'nota', size: [160, 780] },
    { slug: 'notas-servico', kind: 'nota', size: [90, 420] },
    { slug: 'extrato-bancario', kind: 'extrato', size: [220, 1400] },
    { slug: 'extrato-cartao', kind: 'extrato', size: [140, 700] },
    { slug: 'folha-pagamento', kind: 'folha', size: [110, 560] },
    { slug: 'ponto-eletronico', kind: 'folha', size: [200, 1100] },
    { slug: 'contrato-social', kind: 'contrato', size: [300, 1800] },
    { slug: 'contrato-locacao', kind: 'contrato', size: [160, 640] },
    { slug: 'comprovante-pagamento', kind: 'outro', size: [40, 260] },
    { slug: 'inventario-estoque', kind: 'outro', size: [260, 1600] },
  ];

  const REJECT_SEEDS = [
    'rejectReasons.ilegivel',
    'rejectReasons.competencia-errada',
    'rejectReasons.incompleto',
    'rejectReasons.duplicado',
  ];

  function buildDocs() {
    const rows = [];
    let id = 1;
    let n = 0;

    COMPETENCES.forEach(function (competence, compIndex) {
      for (let ci = 0; ci < CLIENTS.length; ci++) {
        const client = CLIENTS[ci];
        if (!client.active && compIndex === 2) continue;
        const count = 1 + ((client.id + compIndex) % 4 === 0 ? 1 : 0);
        for (let k = 0; k < count; k++) {
          n++;
          const item = DOC_CATALOG[(client.id * 3 + compIndex + k) % DOC_CATALOG.length];
          // Competências fechadas já foram conferidas; o mês corrente ainda
          // está chegando. Recusado é derivado: fica "aguardando" com motivo.
          let status = 'aceito';
          let reason = null;
          if (compIndex === 2) {
            status = n % 3 === 0 ? 'recebido' : 'aguardando';
          } else if (compIndex === 1) {
            if (n % 7 === 2) {
              status = 'aguardando';
              reason = REJECT_SEEDS[n % REJECT_SEEDS.length];
            } else if (n % 5 === 1) {
              status = 'recebido';
            } else if (n % 11 === 4) {
              status = 'aguardando';
            }
          } else if (n % 13 === 6) {
            status = 'aguardando';
            reason = REJECT_SEEDS[(n + 1) % REJECT_SEEDS.length];
          }

          rows.push({
            id: id,
            clientId: client.id,
            kind: item.kind,
            title: 'docTitles.' + item.slug,
            competence: competence,
            sentAt: dayInCompetence(competence, 3 + ((client.id * 5 + k * 7) % 24), 9 + (n % 9)),
            status: status,
            reason: reason,
            size: Math.round(between(item.size[0], item.size[1])),
          });
          id++;
        }
      }
    });

    return rows;
  }

  const DOCS = buildDocs();

  // ---- Honorários --------------------------------------------------------
  // Um por cliente e competência. O reajuste guarda o valor anterior em
  // `adjustedFrom` — a variação percentual é calculada na tela.

  const ADJUSTED_CLIENTS = [6, 8, 11, 15, 17, 22];

  function buildFees() {
    const rows = [];
    let id = 1;

    COMPETENCES.forEach(function (competence, compIndex) {
      for (let ci = 0; ci < CLIENTS.length; ci++) {
        const client = CLIENTS[ci];
        if (!client.active && compIndex === 2) continue;
        const adjusted = ADJUSTED_CLIENTS.indexOf(client.id) >= 0 && compIndex >= 1;
        const previous = Math.round(client.fee / 1.068);
        const dueAt = dueDate(competence, 1, client.feeDueDay, 12);

        // Quem paga em dia, quem atrasa e quem acumula meses em aberto — a
        // inadimplência é lida daqui, nunca gravada.
        const late = client.id % 7 === 3 || client.id % 11 === 5;
        let paidAt = null;
        if (compIndex === 0) {
          paidAt = late ? null : new Date(new Date(dueAt).getTime() - 2 * 86400000).toISOString();
        } else if (compIndex === 1) {
          paidAt = late || client.id % 5 === 2 ? null : new Date(new Date(dueAt).getTime() - 86400000).toISOString();
        } else {
          paidAt = client.id % 6 === 0 ? new Date(new Date(dueAt).getTime() - 3 * 86400000).toISOString() : null;
        }

        rows.push({
          id: id,
          clientId: client.id,
          competence: competence,
          amount: adjusted
            ? client.fee
            : compIndex === 0 && ADJUSTED_CLIENTS.indexOf(client.id) >= 0
              ? previous
              : client.fee,
          dueAt: dueAt,
          paidAt: paidAt,
          adjustedFrom: adjusted && compIndex === 1 ? previous : null,
        });
        id++;
      }
    });

    return rows;
  }

  const FEES = buildFees();

  // ---- Apuração ----------------------------------------------------------
  // `base` e `rate` são a fonte da verdade. `amount` é só o retrato de
  // `base * rate` no momento da semeadura — a tela recalcula sempre.

  /** Faixa do Simples por cliente — o anexo muda a alíquota efetiva. */
  const SIMPLES_RATES = [0.06, 0.073, 0.095, 0.112, 0.155];

  function taxSpecs(client) {
    const service = isService(client.id);
    if (client.regime === 'mei') {
      return [{ kind: 'das', baseShare: 1, rate: 0.0113, dueDay: 20 }];
    }
    if (client.regime === 'simples') {
      return [{ kind: 'das', baseShare: 1, rate: SIMPLES_RATES[client.id % SIMPLES_RATES.length], dueDay: 20 }];
    }
    if (client.regime === 'presumido') {
      return [
        { kind: 'irpj', baseShare: service ? 0.32 : 0.08, rate: 0.15, dueDay: 30 },
        { kind: 'csll', baseShare: service ? 0.32 : 0.12, rate: 0.09, dueDay: 30 },
        { kind: 'pis', baseShare: 1, rate: 0.0065, dueDay: 25 },
        { kind: 'cofins', baseShare: 1, rate: 0.03, dueDay: 25 },
        service
          ? { kind: 'iss', baseShare: 1, rate: 0.05, dueDay: 10 }
          : { kind: 'icms', baseShare: 1, rate: 0.18, dueDay: 20 },
      ];
    }
    return [
      { kind: 'irpj', baseShare: 0.12, rate: 0.15, dueDay: 30 },
      { kind: 'csll', baseShare: 0.12, rate: 0.09, dueDay: 30 },
      { kind: 'pis', baseShare: 1, rate: 0.0165, dueDay: 25 },
      { kind: 'cofins', baseShare: 1, rate: 0.076, dueDay: 25 },
      service
        ? { kind: 'iss', baseShare: 1, rate: 0.05, dueDay: 10 }
        : { kind: 'icms', baseShare: 1, rate: 0.18, dueDay: 20 },
    ];
  }

  function buildTaxes() {
    const rows = [];
    let id = 1;

    COMPETENCES.forEach(function (competence, compIndex) {
      for (let ci = 0; ci < CLIENTS.length; ci++) {
        const client = CLIENTS[ci];
        if (!client.active && compIndex === 2) continue;
        const revenue = monthlyRevenue(client, competence);
        const specs = taxSpecs(client);
        for (let si = 0; si < specs.length; si++) {
          const spec = specs[si];
          const base = Math.round(revenue * spec.baseShare * 100) / 100;
          rows.push({
            id: id,
            clientId: client.id,
            competence: competence,
            kind: spec.kind,
            base: base,
            rate: spec.rate,
            amount: Math.round(base * spec.rate * 100) / 100,
            dueAt: dueDate(competence, 1, spec.dueDay, 18),
            paid: compIndex === 0 ? client.id % 9 !== 4 : compIndex === 1 ? client.id % 3 === 0 : false,
          });
          id++;
        }
      }
    });

    return rows;
  }

  const TAXES = buildTaxes();

  // ---- Conteúdo do site público ------------------------------------------

  const SERVICES = [
    { slug: 'contabil', icon: 'calculator', deliverables: ['a', 'b', 'c'], sla: 10 },
    { slug: 'fiscal', icon: 'receipt', deliverables: ['a', 'b', 'c'], sla: 5 },
    { slug: 'folha', icon: 'users', deliverables: ['a', 'b', 'c'], sla: 3 },
    { slug: 'societario', icon: 'briefcase', deliverables: ['a', 'b', 'c'], sla: 20 },
    { slug: 'consultoria', icon: 'chart', deliverables: ['a', 'b', 'c'], sla: 7 },
  ];

  const PLANS = [
    { slug: 'mei', regime: 'mei', price: 189, revenueCap: 6750, employees: 1, documents: 20, features: ['a', 'b', 'c', 'd'], highlighted: false },
    { slug: 'simples', regime: 'simples', price: 749, revenueCap: 100000, employees: 10, documents: 150, features: ['a', 'b', 'c', 'd', 'e'], highlighted: true },
    { slug: 'presumido', regime: 'presumido', price: 2290, revenueCap: 800000, employees: 40, documents: 600, features: ['a', 'b', 'c', 'd', 'e', 'f'], highlighted: false },
    { slug: 'real', regime: 'real', price: 6480, revenueCap: 5000000, employees: 200, documents: 3000, features: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], highlighted: false },
  ];

  const TESTIMONIALS = [
    { slug: 'nortec', author: 'Gustavo Ribas', role: 'Nortec Soluções em TI', seed: 'depoimento-gustavo' },
    { slug: 'pilar-sul', author: 'Helena Vasconcelos', role: 'Construtora Pilar Sul', seed: 'depoimento-helena' },
    { slug: 'vida-plena', author: 'Renata Coutinho', role: 'Clínica Vida Plena', seed: 'depoimento-renata' },
  ];

  const FAQ_SLUGS = ['troca', 'prazo', 'documentos', 'regime', 'multa', 'suporte'];

  /** Etapas da troca de escritório mostradas na home. */
  const SWITCH_STEPS = ['proposta', 'procuracao', 'transicao', 'operacao'];

  // ---- Simulador de abertura ---------------------------------------------
  // Custo e prazo saem destas tabelas: natureza da atividade, número de sócios
  // e regime. Nada é sorteado — a mesma entrada dá sempre a mesma estimativa.

  const ACTIVITY_OPTIONS = [
    { slug: 'comercio', fees: 690, days: 12, regimes: ['mei', 'simples', 'presumido', 'real'] },
    { slug: 'servicos', fees: 540, days: 9, regimes: ['mei', 'simples', 'presumido', 'real'] },
    { slug: 'industria', fees: 1180, days: 25, regimes: ['simples', 'presumido', 'real'] },
    { slug: 'tecnologia', fees: 620, days: 8, regimes: ['simples', 'presumido', 'real'] },
    { slug: 'saude', fees: 980, days: 21, regimes: ['simples', 'presumido', 'real'] },
    { slug: 'alimentacao', fees: 1340, days: 30, regimes: ['mei', 'simples', 'presumido'] },
  ];

  /** Acréscimo de honorário e de prazo por regime escolhido na abertura. */
  const REGIME_SETUP = {
    mei: { setup: 0, days: 0, monthly: 189 },
    simples: { setup: 480, days: 3, monthly: 749 },
    presumido: { setup: 1250, days: 7, monthly: 2290 },
    real: { setup: 2600, days: 12, monthly: 6480 },
  };

  /** Cada sócio adicional custa reconhecimento de firma e mais análise. */
  const PARTNER_COST = 210;
  const PARTNER_DAYS = 2;

  global.Data = {
    IMG: IMG,
    acImage: acImage,
    slugify: slugify,
    COMPETENCES: COMPETENCES,
    DEFAULT_COMPETENCE: DEFAULT_COMPETENCE,
    OFFICE: OFFICE,
    MEMBERS: MEMBERS,
    CLIENTS: CLIENTS,
    OBLIGATION_SPECS: OBLIGATION_SPECS,
    OBLIGATIONS: OBLIGATIONS,
    DOCS: DOCS,
    FEES: FEES,
    TAXES: TAXES,
    SERVICES: SERVICES,
    PLANS: PLANS,
    TESTIMONIALS: TESTIMONIALS,
    FAQ_SLUGS: FAQ_SLUGS,
    SWITCH_STEPS: SWITCH_STEPS,
    ACTIVITY_OPTIONS: ACTIVITY_OPTIONS,
    REGIME_SETUP: REGIME_SETUP,
    PARTNER_COST: PARTNER_COST,
    PARTNER_DAYS: PARTNER_DAYS,
  };

  // As competências já existem: a store de filtros pode escolher o padrão e
  // reler o que estava gravado.
  if (global.Filters && global.Filters.hydrate) global.Filters.hydrate();
})(window);
