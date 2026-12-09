/* Radar Comercial · grupo econômico e busca de empresa (calcs e telas compartilhadas com a Visão geral) */
window.rcSetorCnae = (c) => { c = String(c || '').padStart(7, '0'); const d = c.slice(0, 2), cl = c.slice(0, 4);
  if (d === '21' || cl === '4644') return 'Farmacêutico';
  if (['2610', '2621', '2622', '2631', '2632', '2640', '4651', '4652'].includes(cl)) return 'Hi tech';
  if (d === '29' || cl === '2211' || c === '4530701' || c === '4530702') return 'Automotivo';
  if (['10', '11', '13', '14', '15', '31', '32'].includes(d) || ['2062', '2063', '1742', '4637', '4639', '4641', '4642', '4643', '4646', '4649'].includes(cl)) return 'Consumo';
  if (['22', '24', '25', '26', '27', '28'].includes(d) || cl.slice(0, 3) === '466') return 'Industrial';
  return d === '45' || d === '46' ? 'Comércio e distribuição' : 'Outras indústrias'; };
// Nome bate com a busca: todas as palavras no nome, ou a busca colada bate com o nome colado ("araymond" acha "A. RAYMOND")
window.rcNomeBate = (nome, q) => { const n = rcNorm(nome).replace(/[^A-Z0-9]+/g, ' ').trim(), pal = n.split(' '), t = rcNorm(q).replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  if (t.length && t.every((w) => pal.some((x) => x.startsWith(w)))) return true; // cada palavra buscada começa uma palavra do nome
  const qc = t.join(''); if (qc.length < 4) return false; // colado: "araymond" acha "A. RAYMOND", sem achar "Wheaton" em "eaton"
  const c = pal.join(''); let off = 0; for (const x of pal) { if (c.startsWith(qc, off)) return true; off += x.length; } return false; };
// Busca frouxa (quando nenhuma empresa tem todas as palavras): basta uma palavra de 4+ letras. "Kraft Heinz" acha "Heinz Brasil".
window.rcNomeBateAlgum = (nome, q) => { const pal = rcNorm(nome).replace(/[^A-Z0-9]+/g, ' ').trim().split(' '); return rcNorm(q).replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter((w) => w.length >= 4).some((w) => pal.some((x) => x.startsWith(w))); };
let rcEmpBRc = null;
window.rcEmpBR = (empresas, fab) => {
  if (rcEmpBRc && rcEmpBRc.a === empresas && rcEmpBRc.b === fab) return rcEmpBRc.v;
  const vistos = new Set(empresas.map((e) => e.cnpj));
  const v = empresas.map((e) => ({ ...e, uf: 'SP' })).concat((fab || []).filter((f) => !vistos.has(f.cnpj) && f.uf !== 'EX').map((f) => ({ ...f, cidade: f.uf === 'SP' ? f.cidade : f.cidade + '/' + f.uf, setor: rcSetorCnae(f.cnae), telefone: '', cep: '', endereco: '', br: true })));
  rcEmpBRc = { a: empresas, b: fab, v }; return v;
};

dash.calc('emp_grupos', {
  title: 'Empresas encontradas na busca',
  description: 'Empresas (raiz de CNPJ) cujo nome, nome fantasia ou CNPJ bate com a busca, com número de unidades no Brasil (SP: cinco setores; demais estados: fábricas, atacadistas e distribuidores de médio e grande porte), cidades e capital social. Até 30, das maiores para as menores.',
  inputs: ['empresas', 'fabricas_br'],
  fn: (empresas, fab) => {
    const p = dash.params();
    const q = String(p.em || '').trim();
    if (q.length < 3) return [];
    const dig = q.replace(/\D/g, '');
    const porCnpj = /^[\d.\/\s-]+$/.test(q) && dig.length >= 8;
    const toks = rcNorm(q).split(/\s+/).filter(Boolean);
    const g = new Map();
    for (const e of rcEmpBR(empresas, fab)) {
      const b = (e.cnpj || '').replace(/\D/g, '').slice(0, 8);
      const ok = porCnpj ? (e.cnpj || '').replace(/\D/g, '').startsWith(dig.slice(0, Math.min(dig.length, 14))) || b === dig.slice(0, 8) : rcNomeBate(e.razao_social + ' ' + e.nome_fantasia, q);
      if (!ok) continue;
      const o = g.get(b) || { basico: b, razao_social: e.razao_social, nome: '', unidades: 0, cidades: new Set(), capital_social: +e.capital_social || 0, capital_origem: e.capital_origem, pais_socio: e.pais_socio, cnpj_matriz: '' };
      o.unidades++; o.cidades.add(e.cidade);
      if (e.tipo === 'Matriz' || !o.cnpj_matriz) o.cnpj_matriz = (e.cnpj || '').replace(/\D/g, '');
      if (e.tipo === 'Matriz' || !o.nome) o.nome = e.nome_fantasia || '';
      if (!porCnpj && !o.palavra) { const pal = rcNorm(e.razao_social + ' ' + e.nome_fantasia).split(/[^A-Z0-9]+/); o.palavra = toks.every((t) => pal.some((w) => w.startsWith(t))); }
      g.set(b, o);
    }
    return [...g.values()].map((o) => ({ ...o, cidades: [...o.cidades].sort().join(', ') })).sort((a, b) => (b.palavra ? 1 : 0) - (a.palavra ? 1 : 0) || b.capital_social - a.capital_social).slice(0, 30);
  }
});

dash.calc('emp_unidades', {
  title: 'Unidades da empresa escolhida',
  description: 'Estabelecimentos ativos no Brasil da empresa escolhida (mesma raiz de CNPJ), matriz primeiro, com endereço, atividade e telefone.',
  inputs: ['emp_grupos', 'empresas', 'cnaes', 'fabricas_br', 'fabricas_cnaes', 'pv_unidade'],
  fn: (grupos, empresas, cnaes, fab, fabCn, pu) => {
    const p = dash.params();
    // a empresa aberta na página da conta manda; depois a escolhida na lista; depois o resultado único
    const b = (pu[0] && pu[0].basico) || (p.em_b && grupos.some((x) => x.basico === p.em_b) ? p.em_b : grupos.length === 1 ? grupos[0].basico : null);
    if (!b) return [];
    const nome = new Map(fabCn.concat(cnaes).map((c) => [c.cnae, c.descricao]));
    return rcEmpBR(empresas, fab).filter((e) => (e.cnpj || '').replace(/\D/g, '').slice(0, 8) === b)
      .map((e) => ({ basico: b, cnpj: e.cnpj, tipo: e.tipo, razao_social: e.razao_social, nome_fantasia: e.nome_fantasia, cidade: e.cidade, bairro: e.bairro, endereco: e.endereco, cep: e.cep, setor: e.setor, atividade: nome.get(e.cnae) || e.cnae, capital_social: +e.capital_social || 0, desde: e.desde, telefone: e.telefone, capital_origem: e.capital_origem, pais_socio: e.pais_socio, uf: e.uf || 'SP' }))
      .sort((x, y) => (x.tipo === 'Matriz' ? -1 : 0) - (y.tipo === 'Matriz' ? -1 : 0) || x.cidade.localeCompare(y.cidade) || x.cnpj.localeCompare(y.cnpj));
  }
});

dash.calc('emp_analise', {
  title: 'Análise da empresa escolhida',
  description: 'Pontos relevantes (presença, aberturas, encerramentos e mudanças de unidade desde 2025, alertas nas cidades dela), mercado da cidade de cada unidade no setor dela (importação e exportação jan a out 2026, principais produtos e origens) e hipóteses de ângulo comercial.',
  inputs: ['emp_unidades', 'fatos', 'paises', 'eventos', 'alertas', 'ncm', 'rotas_uf'],
  fn: (un, fatos, paises, eventos, alertas, ncm, rotasUf) => {
    if (!un.length) return [];
    const out = [], add = (secao, texto, extra) => out.push({ secao, texto, ...(extra || {}) });
    const b = un[0].basico, e0 = un[0];
    const nomeP = new Map(ncm.map((n) => [n.sh4, n.nome || n.descricao]));
    const cidades = [...new Set(un.map((u) => u.cidade))];
    const pares = [...new Map(un.map((u) => [u.cidade + '|' + u.setor, { cidade: u.cidade, setor: u.setor, n: 0 }])).values()];
    un.forEach((u) => pares.find((x) => x.cidade === u.cidade && x.setor === u.setor).n++);
    const matriz = un.find((u) => u.tipo === 'Matriz');
    const ufs = [...new Set(un.map((u) => u.uf || 'SP'))], nSP = un.filter((u) => (u.uf || 'SP') === 'SP').length;
    add('pontos', un.length + (un.length === 1 ? ' unidade' : ' unidades') + (ufs.length > 1 || ufs[0] !== 'SP' ? ' no Brasil (' + ufs.length + (ufs.length === 1 ? ' estado' : ' estados') + ', ' + nSP + ' em SP)' : ' em SP') + ', em ' + cidades.length + (cidades.length === 1 ? ' cidade' : ' cidades') + ': ' + cidades.slice(0, 8).join(', ') + (cidades.length > 8 ? ' e mais ' + (cidades.length - 8) : '') + '.');
    add('pontos', matriz ? 'Matriz em ' + matriz.cidade + (matriz.endereco ? ' (' + rcTitulo(matriz.endereco) + ')' : '') + ', CNPJ ' + matriz.cnpj + '.' : 'A matriz não está na base do Radar (atividade fora da indústria e do atacado). CNPJ raiz ' + b.slice(0, 2) + '.' + b.slice(2, 5) + '.' + b.slice(5, 8) + '.');
    add('pontos', (e0.capital_origem === 'Multinacional' ? 'Multinacional, com sócio ' + (e0.pais_socio ? 'registrado em ' + e0.pais_socio + ' (pode ser a holding do grupo, não o país de origem)' : 'estrangeiro') : 'Capital brasileiro') + '; capital social de ' + rcBRL(e0.capital_social) + '.');
    const antigo = un.map((u) => +u.desde).filter(Boolean).sort((a, x) => a - x)[0];
    if (antigo) add('pontos', 'Unidade mais antiga desde ' + antigo + '.');
    const ev = eventos.filter((x) => x.basico === b).sort((x, y) => y.data.localeCompare(x.data));
    const ab = ev.filter((x) => x.evento === 'abertura'), fe = ev.filter((x) => x.evento === 'encerramento');
    const movs = [];
    for (const a of ab) { const f = fe.find((x) => x.cidade !== a.cidade); if (f) movs.push({ de: f.cidade, para: a.cidade, data: a.data }); }
    movs.slice(0, 2).forEach((m) => add('pontos', 'Mudança: fechou em ' + m.de + ' e abriu em ' + m.para + ' (' + rcMesAno(m.data) + ').'));
    ab.filter((a) => !movs.some((m) => m.para === a.cidade)).slice(0, 3).forEach((a) => add('pontos', 'Abriu unidade em ' + a.cidade + ' em ' + rcMesAno(a.data) + (a.bairro ? ' (' + a.bairro + ')' : '') + '.'));
    fe.filter((f) => !movs.some((m) => m.de === f.cidade)).slice(0, 3).forEach((f) => add('pontos', 'Encerrou unidade em ' + f.cidade + ' em ' + rcMesAno(f.data) + '.'));
    const al = alertas.filter((a) => pares.some((x) => x.cidade === a.cidade && x.setor === a.setor)).slice(0, 3);
    al.forEach((a) => add('alerta', a.texto, { tipo: a.tipo }));
    const tot = new Map();
    for (const r of fatos) if (r.fluxo === 'imp') tot.set(r.setor, (tot.get(r.setor) || 0) + +r.fob_2026);
    const merc = pares.map((x) => {
      let i26 = 0, i25 = 0, x26 = 0; const pr = new Map();
      for (const r of fatos) if (r.cidade === x.cidade && r.setor === x.setor) {
        if (r.fluxo === 'imp') { i26 += +r.fob_2026; i25 += +r.fob_2025; if (r.sh4 !== '0000') pr.set(r.sh4, (pr.get(r.sh4) || 0) + +r.fob_2026); } else x26 += +r.fob_2026;
      }
      const og = paises.filter((r) => r.fluxo === 'imp' && r.cidade === x.cidade && r.setor === x.setor && r.pais !== 'Outros').sort((a, c) => c.fob_2026 - a.fob_2026).slice(0, 2);
      return { ...x, i26, i25, x26, varr: i25 ? i26 / i25 - 1 : null, share: tot.get(x.setor) ? i26 / tot.get(x.setor) : 0, prods: [...pr.entries()].sort((a, c) => c[1] - a[1]).slice(0, 3).map(([k]) => nomeP.get(k) || k), origens: og.map((o) => ({ pais: o.pais, part: i26 ? o.fob_2026 / i26 : 0 })).filter((o) => o.part >= 0.03) };
    }).sort((a, c) => c.i26 - a.i26);
    merc.slice(0, 4).forEach((m) => add('mercado', m.cidade + ' · ' + m.setor, { cidade: m.cidade, setor: m.setor, i26: m.i26, varr: m.varr, x26: m.x26, share: m.share, prods: m.prods.join('; '), origens: m.origens.map((o) => o.pais + ' (' + Math.round(o.part * 100) + '%)').join(', '), unidades: m.n }));
    const m0 = merc[0];
    if (e0.capital_origem === 'Multinacional') add('angulo', 'Capital estrangeiro: parte das compras tende a ser intercompany. Pergunte se o frete é nomeado pela matriz global ou contratado no Brasil.');
    if (m0 && m0.origens.length) add('angulo', 'Em ' + m0.cidade + ', ' + m0.setor.toLowerCase() + ' importa sobretudo de ' + m0.origens.map((o) => o.pais).join(' e ') + ': abra a conversa por essas rotas.');
    if (m0 && m0.varr != null && m0.varr >= 0.2) add('angulo', 'A importação do setor na cidade ' + rcVarTxt(m0.varr) + ' no ano: mercado aquecido, bom momento para oferecer capacidade e rota alternativa.');
    if (m0 && m0.varr != null && m0.varr <= -0.1) add('angulo', 'A importação do setor na cidade ' + rcVarTxt(m0.varr) + ' no ano: o cliente tende a priorizar custo; leve consolidação e otimização de modal.');
    if (m0 && m0.x26 > m0.i26 && m0.x26 > 0) add('angulo', 'A cidade exporta mais do que importa nesse setor: pergunte também pelo fluxo de exportação.');
    if (un.length >= 3 || cidades.length >= 2) add('angulo', un.length + ' unidades em ' + cidades.length + (cidades.length === 1 ? ' cidade' : ' cidades') + ': além do internacional, há espaço para transferências rodoviárias entre unidades e distribuição.');
    if (movs.length) add('angulo', 'Mudança recente de ' + movs[0].de + ' para ' + movs[0].para + ': endereço novo costuma trazer armazém novo e revisão de fornecedores logísticos.');
    else if (ab.length) add('angulo', 'Abriu unidade em ' + ab[0].cidade + ' em ' + rcMesAno(ab[0].data) + ': operação nova costuma rever fornecedores logísticos; é a janela para entrar.');
    if (e0.capital_social >= 1e9) add('angulo', 'Grupo de grande porte: a compra de frete costuma ser por BID ou RFQ anual. Descubra o calendário e quem conduz.');
    const SET = { 'Farmacêutico': 'Farmacêutico: temperatura controlada e exigências de GDP; cold chain e rastreio são o diferencial.', 'Automotivo': 'Automotivo: just in time e peças críticas; aéreo de emergência e confiabilidade de lead time pesam mais que tarifa.', 'Hi tech': 'Hi tech: carga de alto valor; segurança, aéreo e visibilidade de ponta a ponta.', 'Consumo': 'Consumo: sazonalidade forte; planejamento de pico, LCL e FCL e distribuição.', 'Industrial': 'Industrial: máquinas e insumos; carga projeto, break bulk e FCL.' };
    if (SET[e0.setor]) add('angulo', SET[e0.setor]);
    ufs.filter((uf) => uf !== 'SP').forEach((uf) => {
      let t26 = 0, t25 = 0; const og = new Map();
      for (const r of rotasUf) if (r.fluxo === 'imp' && r.uf === uf) { t26 += +r.fob_2026; t25 += +r.fob_2025; if (r.pais !== 'Outros países') og.set(r.pais, (og.get(r.pais) || 0) + +r.fob_2026); }
      if (!t26) return;
      const top = [...og.entries()].sort((a, c) => c[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' (' + Math.round(v / t26 * 100) + '%)');
      const nU = un.filter((u) => u.uf === uf).length;
      add('estado', uf + ' (' + nU + (nU === 1 ? ' unidade' : ' unidades') + '): o estado importou ' + rcUSD(t26) + ' de jan a out 2026' + (t25 ? ' (' + rcPct(t26 / t25 - 1) + ' no ano)' : '') + '. Principais origens: ' + top.join(', ') + '.', { uf });
    });
    return out;
  }
});

dash.onData(() => {
  const p = dash.params();
  document.querySelectorAll('#em-busca').forEach((i) => { if (document.activeElement !== i) i.value = p.em || ''; });
  const g = dash.data('emp_unidades');
  document.querySelectorAll('#em-unidades-bloco').forEach((s) => { s.hidden = !(g.status === 'ok' && g.data.length); });
});
const rcEmBuscar = () => { const i = document.getElementById('em-busca'); const v = i ? i.value.trim() : ''; dash.setParams({ em: v || null, em_b: null, pv: v || null, pv_u: null, vi: null }); };
document.querySelectorAll('#em-ir').forEach((b) => b.addEventListener('click', rcEmBuscar));
document.querySelectorAll('#em-busca').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') rcEmBuscar(); }));

window.rcEmLista = (el, compacto) => {
  const g = dash.data('emp_grupos'), u = dash.data('emp_unidades'), p = dash.params();
  el.replaceChildren();
  if (!p.em) { if (compacto) return; const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Mínimo de 3 letras ou os 8 primeiros dígitos do CNPJ.'; el.append(t); return; }
  if (g.status === 'loading') { el.textContent = 'Buscando…'; return; }
  if (g.status !== 'ok') return;
  if (!g.data.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Nenhuma empresa encontrada na base do Radar (indústria e atacado de médio e grande porte, Brasil inteiro). Busque pelo CNPJ para ver qualquer empresa.'; el.append(t); if (/^\d{8,14}$/.test(String(p.em).replace(/\D/g, '')) && window.rcCnpjFora) rcCnpjFora(el, p.em); return; }
  if (u.status === 'ok' && u.data.length) {
    if (g.data.length > 1) { const v = document.createElement('button'); v.type = 'button'; v.className = 'rc-btn'; v.textContent = '← Outras ' + (g.data.length - 1) + ' empresas encontradas'; v.addEventListener('click', () => dash.setParams({ em_b: null })); el.append(v); }
    return;
  }
  const box = document.createElement('div'); box.className = 'rc-em-lista';
  const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = g.data.length + (g.data.length === 30 ? '+' : '') + ' empresas encontradas. Escolha uma.'; box.append(t);
  g.data.forEach((r, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-em-op'; b.dataset.source = 'emp_grupos'; b.dataset.row = String(i);
    const l = document.createElement('span'); const n = document.createElement('b'); n.textContent = r.nome || rcTitulo(r.razao_social); l.append(n);
    if (r.capital_origem === 'Multinacional') { const bd = document.createElement('span'); bd.className = 'rc-badge'; bd.textContent = 'Multinacional' + (r.pais_socio ? ' · ' + r.pais_socio : ''); l.append(bd); }
    const s = document.createElement('div'); s.className = 'rc-card-sub'; s.textContent = (r.nome ? rcTitulo(r.razao_social) + ' · ' : '') + r.unidades + (r.unidades === 1 ? ' unidade' : ' unidades') + ' · ' + r.cidades; l.append(s);
    const c = document.createElement('span'); c.className = 'rc-card-sub'; c.textContent = rcBRL(r.capital_social);
    b.append(l, c); b.addEventListener('click', () => { const dg = r.cnpj_matriz || ''; dash.setParams(dg ? { em_b: r.basico, pv: dg, pv_u: dg, vi: dg } : { em_b: r.basico }); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    box.append(b);
  });
  el.append(box);
};
dash.draw('em_lista', (el) => rcEmLista(el));

window.rcEmRender = (el) => {
  const u = dash.data('emp_unidades'), a = dash.data('emp_analise');
  el.replaceChildren();
  if (u.status !== 'ok' || !u.data.length) return;
  const un = u.data, e0 = un[0], mz = un.find((x) => x.tipo === 'Matriz') || e0;
  const uSel = String(dash.params().pv_u || '').replace(/\D/g, '');
  const m = un.find((x) => (x.cnpj || '').replace(/\D/g, '') === uSel) || mz;
  const mCid = String(m.cidade || '').replace(/\/[A-Z]{2}$/, '');
  const sec = (titulo, cls) => { const s = document.createElement('section'); s.className = 'rc-block rc-em-sec' + (cls ? ' ' + cls : ''); const h = document.createElement('h2'); h.textContent = titulo; s.append(h); el.append(s); return s; };
  const head = sec(m.nome_fantasia || rcTitulo(m.razao_social), 'rc-em-head'); head.style.gridColumn = '1 / -1';
  const sub = document.createElement('p'); sub.className = 'rc-card-sub'; sub.textContent = [(m.nome_fantasia && rcTitulo(m.razao_social) !== m.nome_fantasia) ? rcTitulo(m.razao_social) : null, 'CNPJ raiz ' + e0.basico.slice(0, 2) + '.' + e0.basico.slice(2, 5) + '.' + e0.basico.slice(5, 8), [...new Set(un.map((x) => x.setor))].join(', ')].filter(Boolean).join(' · ');
  head.append(sub);
  const loc = document.createElement('p'); loc.className = 'rc-em-loc'; loc.textContent = mCid + '/' + m.uf + ' · ' + (m.tipo || 'Unidade') + (m.cnpj ? ' · CNPJ ' + m.cnpj : ''); head.append(loc);
  if (e0.capital_origem === 'Multinacional') { const bd = document.createElement('span'); bd.className = 'rc-badge'; bd.style.marginLeft = '10px'; bd.style.verticalAlign = 'middle'; bd.textContent = 'Multinacional' + (e0.pais_socio ? ' · ' + e0.pais_socio : ''); head.querySelector('h2').append(bd); }
  const links = document.createElement('div'); links.className = 'rc-ficha-links';
  const nb = rcTitulo(m.razao_social).replace(/\s+(Ltda|S\.?A\.?|S\/A|Eireli)\.?$/i, '');
  [['Notícias', 'https://news.google.com/search?q=' + encodeURIComponent('"' + nb + '"') + '&hl=pt-BR'], ['Site', 'https://www.google.com/search?q=' + encodeURIComponent(nb + ' site oficial')], ['LinkedIn', 'https://www.linkedin.com/search/results/companies/?keywords=' + encodeURIComponent(nb)]].forEach(([t, l]) => { const x = rcLink(l, t); x.className = 'rc-btn rc-linkbtn'; links.append(x); });
  const perto = document.createElement('button'); perto.type = 'button'; perto.className = 'rc-btn rc-linkbtn'; perto.textContent = 'Empresas perto desta unidade';
  perto.addEventListener('click', () => { dash.setParams({ vi: (m.cnpj || '').replace(/\D/g, '') }); rcAbrir('visita'); if (window.rcL2Aba) rcL2Aba('resumo'); const dp = document.getElementById('pv-perto'); if (dp) { dp.open = true; setTimeout(() => dp.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); } });
  links.append(perto); /* links duplicados: contatos e site estão no bloco abaixo; notícias e empresas próximas em Comex e roteiro */
  if (window.rcContatos) head.append(rcContatos(nb, e0.basico, { cidade: mCid, uf: m.uf, fantasia: m.nome_fantasia || '' }));
  if (a.status !== 'ok') return;
  const rows = a.data;
  const lista = (titulo, sc, cls) => {
    const l = rows.map((r, i) => [r, i]).filter(([r]) => r.secao === sc); if (!l.length) return null;
    const s = sec(titulo, cls); const ul = document.createElement('ul');
    l.forEach(([r, i]) => { const li = document.createElement('li'); li.textContent = r.texto; li.dataset.source = 'emp_analise'; li.dataset.field = 'texto'; li.dataset.row = String(i); ul.append(li); });
    s.append(ul); return s;
  };
  const sPontos = lista('Pontos relevantes', 'pontos');
  if (sPontos && window.rcPerfilPontos) rcPerfilPontos(sPontos.querySelector('ul'), { basico: e0.basico, nome: window.rcLiNome ? rcLiNome(m.razao_social, m.nome_fantasia) : nb, temMatriz: un.some((x) => x.tipo === 'Matriz') });
  lista('Ângulo comercial', 'angulo', 'rc-em-angulo');
  const merc = []; // mercado das cidades fica na aba NCM e regulatório (Mercado em volta da empresa)
  if (merc.length) {
    const s = sec('Mercado onde as unidades estão'); s.style.gridColumn = '1 / -1';
    const n = document.createElement('p'); n.className = 'rc-hint'; n.textContent = 'Números da cidade no setor, jan a out 2026. Não são da empresa.'; s.append(n);
    const ul = document.createElement('ul');
    merc.forEach(([r, i]) => {
      const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = r.texto + ': '; li.append(b);
      const v = document.createElement('span'); v.textContent = 'importa ' + rcUSD(r.i26); v.dataset.source = 'emp_analise'; v.dataset.field = 'i26'; v.dataset.row = String(i); li.append(v);
      li.append(' (' + (r.varr == null ? 'sem registro em 2025; ' : r.varr >= 2 ? (1 + r.varr).toFixed(0) + ' vezes o valor de 2025; ' : rcPct(r.varr) + ' no ano; ') + Math.round(r.share * 100) + '% do estado no setor)' + (r.x26 ? ', exporta ' + rcUSD(r.x26) : '') + '.');
      if (r.prods) li.append(' Produtos: ' + r.prods + '.');
      if (r.origens) li.append(' Origens: ' + r.origens + '.');
      const go = document.createElement('button'); go.type = 'button'; go.className = 'rc-btn rc-linkbtn'; go.style.marginLeft = '6px'; go.style.minHeight = '28px'; go.textContent = 'Abrir no Radar';
      go.addEventListener('click', () => { dash.setParams({ cidade: r.cidade, setor: r.setor, regiao: null }); rcSub('ranking'); });
      li.append(go); ul.append(li);
    });
    s.append(ul);
  }
};
dash.draw('em_painel', (el) => rcEmRender(el));
