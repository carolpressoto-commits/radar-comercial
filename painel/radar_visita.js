/* Radar Comercial · Preparar visita: visão internacional e abordagem no LinkedIn
   De onde vêm os produtos ligados à empresa, por qual modal e porta entram no estado, o que a cidade exporta,
   rotas a conversar, rascunhos de mensagem para o LinkedIn e respostas às objeções mais comuns. */
window.RC_ROTAS = [
  [/china|hong kong|taiwan|formosa|coreia|japao|india|vietna|tailandia|malasia|indonesia|singapura|filipinas|bangladesh|paquistao/, 'Ásia', 'Ásia x Santos em FCL ou LCL (em geral 30 a 45 dias de transit, com ou sem transbordo); urgência por aéreo via hubs do Oriente Médio ou da Europa.'],
  [/italia|espanha|portugal|grecia|turquia/, 'Mediterrâneo', 'Mediterrâneo x Santos (Gênova, Valência, Barcelona, Leixões); aéreo via MXP, MAD ou LIS para Viracopos ou Guarulhos.'],
  [/alemanha|paises baixos|holanda|belgica|franca|reino unido|suica|austria|suecia|dinamarca|finlandia|noruega|polonia|tcheca|hungria|irlanda|eslovaquia|luxemburgo/, 'Norte da Europa', 'Norte da Europa x Santos (Hamburgo, Roterdã, Antuérpia, Le Havre); aéreo FRA, AMS ou CDG para Viracopos ou Guarulhos.'],
  [/estados unidos|canada/, 'América do Norte', 'Costa leste dos EUA x Santos (Houston, Savannah, Nova York); aéreo MIA ou JFK para Viracopos ou Guarulhos, com muita carga consolidada.'],
  [/mexico/, 'México', 'México x Santos por Manzanillo ou Veracruz; aéreo MEX para Guarulhos.'],
  [/argentina|uruguai|paraguai|chile|bolivia|peru|colombia/, 'América do Sul', 'Rodoviário pelas fronteiras do Sul (Uruguaiana, Foz) ou marítimo de cabotagem regional; Chile e Peru também por marítimo pelo Pacífico.']
];
window.rcRota = (pais) => { const n = RC.normNome(pais).toLowerCase(); const r = RC_ROTAS.find(([re]) => re.test(n)); return r ? { regiao: r[1], rota: r[2] } : null; };
window.rcDe = (pais) => { const n = RC.normNome(pais).toLowerCase(); if (/^(estados unidos|paises baixos|emirados)/.test(n)) return 'dos ' + pais; if (/^(japao|canada|mexico|chile|paraguai|uruguai|peru|vietna|reino unido|panama)/.test(n)) return 'do ' + pais; if (/^(portugal|israel|taiwan|hong kong|singapura|cingapura)/.test(n)) return 'de ' + pais; return 'da ' + pais; };
window.rcArt = (pais) => rcDe(pais).replace(/^dos /, 'os ').replace(/^do /, 'o ').replace(/^da /, 'a ').replace(/^de /, '');
window.RC_SETOR_EMP = { Automotivo: 'do setor automotivo', 'Farmacêutico': 'do setor farmacêutico', 'Hi tech': 'de tecnologia', Consumo: 'de bens de consumo', Industrial: 'de máquinas e equipamentos' };
window.rcMi = (v) => (v == null ? '' : 'US$ ' + (v >= 1e9 ? RC_FMT.format(',.1f')(v / 1e9) + ' bi' : v >= 1e6 ? RC_FMT.format(',.1f')(v / 1e6) + ' mi' : RC_FMT.format(',.0f')(v / 1e3) + ' mil'));

dash.calc('pv_internacional', {
  title: 'Visão internacional da empresa em Preparar visita',
  description: 'Para os produtos ligados à atividade da empresa no município dela: países de origem (participação e variação), modal e portas de entrada no estado (base estadual), o que o município exporta desses produtos e rotas a conversar. Volume do município e do estado, não da empresa.',
  inputs: ['pv_unidade', 'pv_mercado', 'origem', 'logistica_sp', 'fatos', 'cnae_sh4', 'pv_noticias'],
  fn: (u, merc, origem, log, fatos, cnaeSh4, nots) => {
    if (!u.length) return [];
    const e = u[0];
    const sh4s = new Set(merc.map((m) => m.sh4));
    const pref = RC.sh4DaAtividade(e.cnae, cnaeSh4);
    const og = new Map();
    origem.filter((o) => o.cidade === e.cidade && sh4s.has(o.sh4)).forEach((o) => { const x = og.get(o.pais) || { a: 0, b: 0 }; x.a += +o.fob_ano_atual || 0; x.b += +o.fob_ano_anterior || 0; og.set(o.pais, x); });
    const totO = [...og.values()].reduce((s, x) => s + x.a, 0);
    const origens = [...og.entries()].filter(([p, x]) => x.a > 0 && p !== 'Outros').sort((a, b) => b[1].a - a[1].a).slice(0, 5).map(([pais, x]) => ({ pais, fob: x.a, share: RC.share(x.a, totO), variacao: RC.variacao(x.a, x.b) }));
    const alta = [...og.entries()].filter(([p, x]) => p !== 'Outros' && x.a >= 100000 && (x.b === 0 || x.a / x.b > 1.3)).sort((a, b) => b[1].a - a[1].a).slice(0, 3).map(([pais, x]) => pais + (x.b === 0 ? ' (nova)' : ' (' + rcPct(RC.variacao(x.a, x.b)).replace('▲ ', '+').replace('▼ ', '') + ')'));
    const L = log.filter((r) => sh4s.has(r.sh4));
    const totL = L.reduce((s, r) => s + (+r.fob_2026 || 0), 0);
    const porVia = {}; const porUrf = {};
    L.forEach((r) => { const v = +r.fob_2026 || 0; porVia[r.via] = (porVia[r.via] || 0) + v; porUrf[r.urf] = (porUrf[r.urf] || 0) + v; });
    const pv = (k) => RC.share(porVia[k] || 0, totL);
    const portas = Object.entries(porUrf).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => rcUrfNome(k) + ' ' + RC_FMT.format(',.0f')(100 * (RC.share(v, totL) || 0)) + '%');
    const ex = fatos.filter((r) => r.fluxo === 'exp' && r.cidade === e.cidade && (sh4s.has(r.sh4) || pref.some((x) => String(r.sh4).startsWith(x))));
    const exA = ex.reduce((s, r) => s + (+r.fob_2026 || 0), 0), exB = ex.reduce((s, r) => s + (+r.fob_2025 || 0), 0);
    const exTop = ex.slice().sort((a, b) => b.fob_2026 - a.fob_2026)[0];
    const regioes = []; origens.forEach((o) => { const r = rcRota(o.pais); if (r && !regioes.some((x) => x.regiao === r.regiao)) regioes.push({ ...r, pais: o.pais }); });
    const m0 = merc[0] || null; const n0 = nots && nots.length ? nots[0] : null;
    const o1 = m0 && m0.origens ? m0.origens.split(', ')[0].match(/^(.*) (\d+)%$/) : null;
    const rz = String(e.razao_social || '').replace(/\s+(S\/?A\.?|S\.A\.?|LTDA\.?|EIRELI|ME)\s*$/i, '');
    const nf = String(e.nome_fantasia || '').trim();
    const base0 = nf && RC.normNome(rz).includes(RC.normNome(nf).split(' ')[0]) ? nf : rz;
    const nomeEmp = base0.split(/\s+/).map((w, i) => (i === 0 && /^[A-Z]{2,4}$/.test(w) ? w : rcTitulo(w))).join(' ');
    return [{ empresa: nomeEmp || e.nome_fantasia, cidade: e.cidade, setor: e.setor, multinacional: e.capital_origem === 'Multinacional', pais_socio: e.pais_socio || '',
      produto: m0 ? m0.produto : '', produto_origem: o1 ? o1[1] : '', produto_origem_pct: o1 ? +o1[2] : null, produto_fob: m0 ? m0.fob_2026 : null, produto_var: m0 ? m0.variacao : null,
      origens, origens_alta: alta.join(', '), maritimo: pv('MARITIMA'), aereo: pv('AEREA'), rodoviario: pv('RODOVIARIA'), portas: portas.join(', '),
      exporta_fob: exA || null, exporta_var: exA ? RC.variacao(exA, exB) : null, exporta_sh4: exTop ? exTop.sh4 : '',
      rotas: regioes.slice(0, 3), noticia_tema: n0 ? n0.tema : '', noticia_titulo: n0 ? n0.titulo : '', noticia_citada: !!(n0 && /citad/.test(n0.motivos || '')) }];
  }
});

const rcVisSec = (el, titulo, id) => { const s = document.createElement('section'); s.className = 'rc-block rc-an-sec'; if (id) s.id = id; const h = document.createElement('h2'); h.textContent = titulo; s.append(h); el.append(s); return s; };
const rcPctN = (x) => (x == null ? '' : RC_FMT.format(',.0f')(x * 100) + '%');

dash.draw('pv_inter', (el) => {
  el.replaceChildren();
  const g = dash.data('pv_internacional'); if (g.status !== 'ok' || !g.data.length) return;
  const r = g.data[0];
  const s = rcVisSec(el, 'Visão internacional', 'pv-internacional');
  const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = 'Para os produtos ligados à atividade da empresa em ' + r.cidade + '. Origens são do município; modal e portas, do estado. Use como hipótese e confirme na conversa.'; s.append(p);
  const grid = document.createElement('div'); grid.className = 'rc-vis-grid';
  const card = (t, linhas) => { const c = document.createElement('div'); c.className = 'rc-vis-card'; const h = document.createElement('h3'); h.textContent = t; c.append(h); linhas.filter(Boolean).forEach((x) => { const q = document.createElement('p'); if (Array.isArray(x)) { q.append(...x); } else q.textContent = x; c.append(q); }); grid.append(c); return c; };
  if (r.origens.length) {
    const c = card('Origens', []);
    const ul = document.createElement('ul'); ul.className = 'rc-vis-orig';
    r.origens.forEach((o, i) => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = o.pais; const v = document.createElement('span'); v.textContent = rcPctN(o.share) + ' · ' + rcMi(o.fob) + (o.variacao == null ? '' : ' · ' + rcPct(o.variacao)); if (o.variacao != null) v.className = o.variacao >= 0 ? 'rc-good' : 'rc-bad'; li.append(b, v); ul.append(li); });
    c.append(ul);
    if (r.origens_alta) { const q = document.createElement('p'); q.className = 'rc-vis-dest'; q.textContent = 'Em alta: ' + r.origens_alta + '.'; c.append(q); }
  } else card('Origens', ['Sem origem registrada no município.']);
  card('Entrada no estado', [r.maritimo != null ? 'Marítimo ' + rcPctN(r.maritimo) + ', aéreo ' + rcPctN(r.aereo) + (r.rodoviario > 0.01 ? ', rodoviário ' + rcPctN(r.rodoviario) : '') + ' do valor importado desses produtos por empresas de SP.' : 'Sem dado de modal para esses produtos.', r.portas ? 'Portas principais: ' + r.portas + '.' : '']);
  card('Exportação', [r.exporta_fob ? r.cidade + ' exportou ' + rcMi(r.exporta_fob) + ' em produtos da mesma linha de jan a out 2026' + (r.exporta_var == null ? '' : ' (' + rcPct(r.exporta_var) + ' sobre 2025)') + '. Vale perguntar se a empresa exporta e como faz o frete de saída.' : 'O município não registrou exportação relevante desses produtos. Ainda assim, pergunte: exportação pequena costuma ficar sem dono no comex.']);
  if (r.rotas.length) card('Rotas relevantes', r.rotas.map((x) => [Object.assign(document.createElement('b'), { textContent: x.regiao + ' (' + x.pais + '): ' }), x.rota]));
  if (r.multinacional) card('Quem decide o frete', ['Empresa com capital estrangeiro' + (r.pais_socio ? ' (sócio em ' + r.pais_socio + ')' : '') + '. O frete principal pode ser nomeado pela matriz ou por BID global. O que costuma ficar no Brasil: exportação, urgências, transferências regionais e o frete doméstico. Descubra quem participa do BID e quando ele abre.']);
  s.append(grid);
  const per = ['Quais as três origens que mais pesam hoje e em que Incoterm vocês compram (FOB, EXW, CIF)?', 'Quanto é marítimo e quanto é aéreo? Usam FCL, LCL ou os dois, e com que frequência embarcam?', 'O transit time atual atende? Já tiveram ruptura por atraso na origem ou por transbordo?', r.exporta_fob ? 'Vocês exportam? Para onde, e quem cuida do frete de saída?' : 'Têm alguma exportação, mesmo pequena, ou envio de amostras?', r.multinacional ? 'O frete é nomeado pela matriz ou decidido aqui? Quando abre o próximo BID?' : 'Como escolhem o agente de carga: cotação por embarque, contrato anual ou BID?', 'Qual o maior incômodo hoje: prazo, custo do frete, visibilidade da carga ou a liberação aqui?'];
  s.append(rcPvCopiar('Roteiro: internacional', per.map((x) => '• ' + x).join('\n')));
});

dash.draw('pv_linkedin', (el) => {
  el.replaceChildren();
  const g = dash.data('pv_internacional'); if (g.status !== 'ok' || !g.data.length) return;
  const r = g.data[0];
  // no layout novo começa minimizado; abre ao tocar no título e continua como você deixou
  const s = document.createElement('details'); s.className = 'rc-block rc-an-sec rc-colap'; s.id = 'pv-linkedin'; s.open = window.rcLiAberto != null ? window.rcLiAberto : !window.RC_LAYOUT2; // minimizado no layout novo
  const sm = document.createElement('summary'); sm.textContent = 'Abordagem no LinkedIn'; s.append(sm); el.append(s);
  sm.addEventListener('click', () => { window.rcLiAberto = !s.open; });
  const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = 'Sequência: apresentação, homologação e e-mail, retomada. Substitua [Nome] e [sua empresa]. Convite: até 300 caracteres (Premium) ou 200.'; s.append(p);
  const o0 = r.origens[0]; const prod = r.produto ? r.produto.toLowerCase() : '';
  const varTxt = r.produto_var == null ? '' : (r.produto_var >= 0 ? 'cresceu ' : 'caiu ') + RC_FMT.format(',.0f')(Math.abs(r.produto_var) * 100) + '%';
  const notas = [];
  notas.push(['Direto', 'Olá, [Nome]. Sou gerente de contas na [sua empresa], em logística internacional, e gostaria de me conectar com a área de comex da ' + r.empresa + '.']);
  if (prod && varTxt) notas.push(['Com dado de mercado', 'Olá, [Nome]. Acompanho a importação de ' + prod + ' em ' + r.cidade + ', que ' + varTxt + ' este ano' + (r.produto_origem ? (r.produto_origem_pct >= 40 ? ', boa parte vinda ' + rcDe(r.produto_origem) : ', com ' + rcArt(r.produto_origem) + ' como principal origem') : '') + '. Sou gerente de contas em logística internacional e gostaria de me conectar.']);
  if (r.noticia_tema) notas.push(['Com uma notícia', r.noticia_citada ? 'Olá, [Nome]. Acompanhei a notícia recente sobre a ' + r.empresa + ' e gostaria de entender como isso impacta o comex de vocês. Sou gerente de contas em logística internacional. Podemos nos conectar?' : 'Olá, [Nome]. Tenho acompanhado o tema ' + r.noticia_tema + ' e o impacto no comex do setor. Sou gerente de contas em logística internacional e gostaria de me conectar.']);
  notas.forEach(([t, txt]) => { s.append(rcPvCopiar('Convite: ' + t.toLowerCase() + ' (' + txt.length + ' caracteres)', txt)); });
  const rota = r.rotas[0];
  const msg1 = ['Olá [Nome], tudo bem?', 'É um prazer me conectar com você. Sou gerente de contas na [sua empresa] e estou buscando me aproximar da área de comex da ' + r.empresa + '. Seria com você ou poderia me indicar o responsável por essa frente?', 'Muito obrigada!'].join('\n\n');
  s.append(rcPvCopiar('1. Primeira mensagem', msg1));
  const gancho = prod && varTxt ? 'Acompanho a importação de ' + prod + ' em ' + r.cidade + ', que ' + varTxt + ' este ano' + (r.produto_origem ? ', com ' + rcArt(r.produto_origem) + ' como principal origem' : '') + ', e gostaria de entender como vocês estão organizando o internacional.' : (rota ? 'Tenho acompanhado as rotas ' + rota.regiao + ' x Brasil e gostaria de entender como vocês estão organizando o internacional.' : '');
  if (gancho) s.append(rcPvCopiar('1b. Primeira mensagem com um dado do mercado', ['Olá [Nome], tudo bem?', 'É um prazer me conectar com você. Sou gerente de contas na [sua empresa] e estou buscando me aproximar da área de comex da ' + r.empresa + '. ' + gancho, 'Seria com você ou poderia me indicar o responsável por essa frente?', 'Muito obrigada!'].join('\n\n')));
  const msgResp = ['Olá [Nome], tudo bem?', 'Obrigada pelo retorno. Gostaria de entender como funciona o processo de homologação de novos fornecedores na ' + r.empresa + '.', 'Poderia me passar seu e-mail para agendarmos uma conversa? Assim nos apresentamos e coloco a [sua empresa] à disposição para participarmos das cotações spot e dos próximos BIDs.', 'Obrigada!'].join('\n\n');
  s.append(rcPvCopiar('2. Quando a pessoa confirma que cuida do comex', msgResp));
  const msgInd = ['Olá [Nome], tudo bem?', 'Muito obrigada pela indicação. Vou entrar em contato com [Indicado] e, se estiver confortável, menciono que falamos por aqui.', 'Obrigada!'].join('\n\n');
  s.append(rcPvCopiar('2b. Quando a pessoa indica outro contato', msgInd));
  const msg2 = ['Olá [Nome], tudo bem?', 'Retomo minha mensagem anterior. Caso não seja com você, agradeço se puder me indicar o responsável pelo comex ou pelo frete internacional da ' + r.empresa + '.' + (r.noticia_titulo ? ' Aproveito para compartilhar um tema que pode ser relevante para vocês: ' + r.noticia_titulo.replace(/\.$/, '') + '.' : ''), 'Obrigada!'].join('\n\n');
  s.append(rcPvCopiar('3. Retomada (7 a 10 dias depois, se não houver resposta)', msg2));
  const obj = [];
  obj.push(['"Trabalhamos com BID" (a cada um ou dois anos).', 'Faz todo sentido, e a ideia não é interferir no que já está contratado. Gostaria de entender como funciona a homologação de novos fornecedores. Poderia me passar seu e-mail para agendarmos uma conversa? Assim nos apresentamos e coloco a [sua empresa] à disposição para participarmos das cotações spot e dos próximos BIDs. Se puder, me informe também a previsão do próximo BID.']);
  obj.push(['"Já temos agente de carga."', 'Entendo, e não é minha intenção interferir no que funciona. Muitas empresas mantêm um segundo parceiro para spot, urgências ou rotas novas' + (r.origens_alta ? ' (a origem ' + rcArt(r.origens_alta.split(', ')[0].replace(/ \(.*\)/, '')).replace(/^(o|a|os|as) /, '') + ' vem crescendo na região)' : '') + '. Seria possível participarmos das cotações spot?']);
  if (r.multinacional) obj.push(['"O frete é nomeado pela matriz."', 'Entendo. Nesses casos costumam ficar no Brasil a exportação, as transferências, o frete doméstico e as cargas urgentes. Quem é o responsável por essas frentes? E, no próximo BID, quem do Brasil participa?']);
  obj.push(['"Me envie uma apresentação."', 'Envio sim. Para que seja útil, poderia me informar as principais origens e se o volume é mais marítimo ou aéreo? Assim envio algo com rotas e prazos aplicáveis à operação de vocês.']);
  obj.push(['"Está caro" ou "só olhamos preço".', 'Preço comparamos em uma cotação real, e faço isso com você. Vale olhar também o custo porta a porta: free time, armazenagem e demurrage, onde muitas vezes está a diferença. Podemos testar em uma rota?']);
  obj.push(['"Agora não é o momento."', (r.produto_var != null && r.produto_var < 0 ? 'Entendo, a importação desses produtos em ' + r.cidade + ' caiu este ano. ' : 'Entendo. ') + 'Períodos de menor volume costumam ser bons para conhecer um novo parceiro sem pressão. Posso retomar o contato em dois meses?']);
  obj.push(['"Não sou eu quem cuida disso."', 'Obrigada pelo retorno. Poderia me indicar o responsável pelo frete internacional, em comex ou supply chain? Só menciono seu nome se estiver confortável.']);
  const box = document.createElement('div'); box.className = 'rc-vis-obj';
  const h = document.createElement('h3'); h.textContent = 'Objeções e respostas'; box.append(h);
  obj.forEach(([q, a]) => { const d = document.createElement('details'); const sm = document.createElement('summary'); sm.textContent = q; const t = document.createElement('p'); t.textContent = a; d.append(sm, t); box.append(d); });
  s.append(box);
});
