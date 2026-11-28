/* Radar Comercial · Market Intelligence (fase 4)
   Navegação em níveis (segmento → cidade → país → produto) e concentração de mercado,
   sempre pelo motor RC e no contexto de filtros. */
window.RC_NIVEIS = [
  { param: 'setor', nome: 'Segmentos', rotulo: 'Segmento' },
  { param: 'cidade', nome: 'Cidades', rotulo: 'Cidade' },
  { param: 'pais', nome: 'Países de origem', rotulo: 'País' },
  { param: 'sh4', nome: 'Produtos (SH4)', rotulo: 'Produto' }
];

dash.calc('mercado_nivel', {
  title: 'Próximo nível do mercado',
  description: 'No contexto de filtros, o próximo nível ainda não escolhido na ordem segmento, cidade, país e produto, com valor, participação e variação de cada item, e a trilha dos níveis já escolhidos.',
  inputs: ['fatos', 'origem', 'paises', 'cidades', 'ncm'],
  fn: (fatos, origem, paises, cidades, ncm) => {
    const p = dash.params();
    const reg = RC.regioes(cidades);
    const nome = new Map(ncm.map((n) => [n.sh4, n.nome || n.descricao]));
    const nivel = RC_NIVEIS.find((n) => !p[n.param]);
    const trilha = RC_NIVEIS.filter((n) => p[n.param]).map((n) => ({ param: n.param, rotulo: n.rotulo, valor: p[n.param], texto: n.param === 'sh4' ? (nome.get(p.sh4) || p.sh4) + ' (' + p.sh4 + ')' : p[n.param] }));
    if (!nivel) return [{ nivel: null, titulo: '', trilha, filhos: [] }];
    let rows, chave = nivel.param;
    if (nivel.param === 'pais') { if ((p.fluxo || 'imp') !== 'imp') return [{ nivel: 'pais', titulo: nivel.nome, trilha, filhos: [], aviso: 'Na exportação, escolha o país pelo ranking de destinos em "Cidades e produtos".' }]; rows = RC.filtrar(RC.linhasPais(origem, paises, p), p, reg, ['pais']).filter((r) => r.pais !== 'Outros'); }
    else rows = RC.filtrar(RC.linhas(fatos, origem, p), p, reg, [nivel.param]);
    if (chave === 'sh4') rows = rows.filter((r) => r.sh4 && r.sh4 !== '0000');
    const g = RC.agrupar(rows, chave);
    const tot = g.reduce((s, o) => s + o.fob_2026, 0);
    const filhos = g.filter((o) => o.fob_2026 > 0).sort((a, b) => b.fob_2026 - a.fob_2026).slice(0, 8).map((o) => ({ valor: o.chave, texto: chave === 'sh4' ? (nome.get(o.chave) || o.chave) + ' (' + o.chave + ')' : o.chave, fob_2026: o.fob_2026, participacao: RC.share(o.fob_2026, tot), variacao: o.variacao, situacao: o.situacao }));
    return [{ nivel: nivel.param, titulo: nivel.nome, trilha, filhos, total: tot, n: g.filter((o) => o.fob_2026 > 0).length }];
  }
});

dash.calc('concentracao', {
  title: 'Concentração do mercado',
  description: 'No contexto de filtros: quanto do valor está nas 5 maiores cidades, nos 5 maiores países e nos 5 maiores produtos (CR5), e o índice HHI de cada dimensão. Cada dimensão ignora o próprio filtro. Outros (países fora do top 8 por cidade) fica fora do HHI de países.',
  inputs: ['fatos', 'origem', 'paises', 'cidades'],
  fn: (fatos, origem, paises, cidades) => {
    const p = dash.params();
    const reg = RC.regioes(cidades);
    const dim = (param, rows) => { const g = RC.agrupar(rows, param).filter((o) => o.fob_2026 > 0); const v = g.map((o) => o.fob_2026); const top = [...g].sort((a, b) => b.fob_2026 - a.fob_2026).slice(0, 5).map((o) => o.chave); return { dimensao: param, n: g.length, cr5: RC.concentracao(v, 5), hhi: RC.hhi(v), maiores: top }; };
    const out = [
      dim('cidade', RC.filtrar(RC.linhas(fatos, origem, p), p, reg, ['cidade', 'regiao'])),
      dim('sh4', RC.filtrar(RC.linhas(fatos, origem, p), p, reg, ['sh4']).filter((r) => r.sh4 !== '0000'))
    ];
    if ((p.fluxo || 'imp') === 'imp') out.splice(1, 0, dim('pais', RC.filtrar(RC.linhasPais(origem, paises, p), p, reg, ['pais']).filter((r) => r.pais !== 'Outros')));
    return out;
  }
});

window.rcHhiLeitura = (h) => h == null ? '' : h >= 2500 ? 'concentrado' : h >= 1500 ? 'moderado' : 'pulverizado';

dash.draw('mi_navegar', (el) => {
  el.replaceChildren();
  const N = dash.data('mercado_nivel'), C = dash.data('concentracao');
  if (N.status !== 'ok' || !N.data.length) return;
  const d = N.data[0], p = dash.params();
  const h = document.createElement('h2'); h.textContent = 'Mercado'; el.append(h);
  const tr = document.createElement('div'); tr.className = 'rc-mi-trilha';
  const passo = (txt, fn, atual) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-mi-passo' + (atual ? ' atual' : ''); b.textContent = txt; if (fn) b.addEventListener('click', fn); else b.disabled = true; tr.append(b); };
  const limpar = (desde) => { const o = {}; RC_NIVEIS.slice(desde).forEach((n) => { o[n.param] = null; }); if (desde <= 1) o.regiao = null; dash.setParams(o); };
  passo('Mercado de SP' + (p.regiao && !p.cidade ? ' · ' + p.regiao : ''), d.trilha.length ? () => limpar(0) : null, !d.trilha.length);
  d.trilha.forEach((t, i) => { const sep = document.createElement('span'); sep.className = 'rc-mi-sep'; sep.textContent = '›'; tr.append(sep); const idx = RC_NIVEIS.findIndex((n) => n.param === t.param); passo(t.texto, i < d.trilha.length - 1 ? () => limpar(idx + 1) : null, i === d.trilha.length - 1); });
  el.append(tr);
  if (!d.nivel) {
    const f = document.createElement('p'); f.className = 'rc-hint'; f.textContent = 'Nível de produto. Empresas prováveis do recorte em Empresas.'; el.append(f);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-btn rc-pv-ir-ncm'; b.textContent = 'Ver empresas prováveis →'; b.addEventListener('click', () => rcSub('empresas')); el.append(b);
  } else {
    const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = d.aviso || (d.titulo + ': ' + (d.n || 0) + ' no recorte, 8 maiores abaixo'); el.append(t);
    const lista = document.createElement('div'); lista.className = 'rc-mi-filhos';
    const max = d.filhos.length ? d.filhos[0].fob_2026 : 1;
    d.filhos.forEach((f) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-mi-filho';
      const top = document.createElement('div'); top.className = 'rc-mi-topo';
      const nm = document.createElement('span'); nm.textContent = f.texto;
      const v = document.createElement('b'); v.textContent = rcUSD(f.fob_2026);
      top.append(nm, v);
      const barra = document.createElement('div'); barra.className = 'rc-mi-barra'; const i = document.createElement('i'); i.style.width = Math.max(3, Math.round(100 * f.fob_2026 / max)) + '%'; barra.append(i);
      const sub = document.createElement('div'); sub.className = 'rc-mi-sub';
      const sh = document.createElement('span'); sh.textContent = (f.participacao == null ? '' : RC_FMT.format(',.1f')(f.participacao * 100) + '% do recorte');
      const vr = document.createElement('span'); vr.textContent = f.situacao === 'novo' ? 'novo em 2026' : rcPct(f.variacao); if (f.variacao != null) vr.className = f.variacao >= 0 ? 'rc-good' : 'rc-bad';
      sub.append(sh, vr);
      b.append(top, barra, sub);
      b.addEventListener('click', () => dash.setParams({ [d.nivel]: f.valor }));
      lista.append(b);
    });
    el.append(lista);
  }
  if (C.status === 'ok' && C.data.length) {
    const h3 = document.createElement('h3'); h3.className = 'rc-an-sh4'; h3.textContent = 'Concentração'; el.append(h3);
    const g = document.createElement('div'); g.className = 'rc-mi-conc';
    const nomes = { cidade: 'Cidades', pais: 'Países de origem', sh4: 'Produtos (SH4)' };
    C.data.forEach((c, i) => {
      const card = document.createElement('div'); card.className = 'rc-mi-ccard'; card.dataset.source = 'concentracao'; card.dataset.row = String(i);
      const t = document.createElement('span'); t.className = 'rc-card-label'; t.textContent = nomes[c.dimensao] + ' · ' + c.n;
      const v = document.createElement('b'); v.className = 'rc-mi-cr'; v.dataset.source = 'concentracao'; v.dataset.field = 'cr5'; v.dataset.row = String(i); v.textContent = c.cr5 == null ? '—' : RC_FMT.format(',.0f')(c.cr5 * 100) + '%';
      const s = document.createElement('span'); s.className = 'rc-card-sub'; s.textContent = 'nos 5 maiores · HHI ' + (c.hhi == null ? '—' : RC_FMT.format(',.0f')(c.hhi)) + ' (' + rcHhiLeitura(c.hhi) + ')';
      card.append(t, v, s); g.append(card);
    });
    el.append(g);
    const ex = document.createElement('div'); ex.className = 'rc-an-explica'; const eb = document.createElement('b'); eb.textContent = 'Como usar: ';
    ex.append(eb, 'mercado concentrado (HHI acima de 2.500) tem poucos compradores grandes: abordagem de key account, BID e contrato. Pulverizado (abaixo de 1.500) tem muitos compradores menores: consolidação LCL, tarifa padrão e prospecção em volume. Concentração por país mostra a dependência de origem: muita concentração é risco para o cliente e argumento para rota alternativa.');
    el.append(ex);
  }
  const fn = document.createElement('p'); fn.className = 'rc-pv-fonte'; fn.textContent = 'Fonte: Comexstat, jan a out 2026 contra jan a out 2025. HHI: soma dos quadrados das participações (0 a 10.000).'; el.append(fn);
});
