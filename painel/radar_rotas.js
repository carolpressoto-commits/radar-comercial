/* Radar Comercial · Comparador de rotas
   Compara no mapa o tamanho de rotas país x Brasil (ou x um estado) por peso ou valor, modal e produto,
   para mostrar com dado se uma rota tem volume que justifique prospecção. Fonte: Comexstat por país, via e capítulo SH2. */
window.RT_CORES = ['#2563eb', '#e8590c', '#0f9d58', '#9333ea'];
window.RT_GRANEL = new Set(['10', '12', '15', '17', '23', '25', '26', '27', '31']);
window.RT_FORA = /^Brasil$|N[ãa]o Definido|Bancos Centrais|Organiza|Designar|Provis/;
window.rtT = (kg) => { const t = (kg || 0) / 1000; return t >= 1e6 ? RC_FMT.format(',.1f')(t / 1e6) + ' mi t' : t >= 1e3 ? RC_FMT.format(',.1f')(t / 1e3) + ' mil t' : RC_FMT.format(',.0f')(t) + ' t'; };
window.rtShare = (s) => (s == null ? '' : s >= 0.1 ? RC_FMT.format(',.0f')(s * 100) + '%' : s >= 0.001 ? RC_FMT.format(',.1f')(s * 100) + '%' : '<0,1%');
window.rtSel = () => String(dash.params().rt_sel || '').split('|').filter(Boolean);
window.rtToggle = (pais) => { const s = rtSel(); const i = s.indexOf(pais); if (i >= 0) s.splice(i, 1); else { if (s.length >= 4) s.shift(); s.push(pais); } dash.setParams({ rt_sel: s.length ? s.join('|') : null }); };

dash.calc('rt_base', {
  title: 'Tamanho de cada rota (país x Brasil ou estado)',
  description: 'Soma por país no recorte de fluxo, destino (Brasil ou um estado: importação pelo domicílio do importador, exportação pelo estado produtor), modal, produto (capítulo SH2) e métrica (peso ou FOB), jan a out 2026 contra o mesmo período de 2025, com posição no ranking e participação no total. Sem produto escolhido, granéis (caps. 10, 12, 15, 17, 23, 25, 26, 27, 31) ficam fora, a menos que sejam incluídos.',
  inputs: ['rotas', 'rotas_uf'],
  fn: (rotas, ruf) => {
    const p = dash.params();
    const fl = p.rt_fluxo || 'imp', de = p.rt_dest || 'BR', via = p.rt_via || '', cap = p.rt_cap || '', met = p.rt_met || 'kg', gr = p.rt_granel === '1';
    const a = 'fob_2026', b = 'fob_2025', ka = 'kg_2026', kb = 'kg_2025';
    const m = new Map();
    // Brasil: base por país do Brasil inteiro; estado: base por estado (importação pelo domicílio do importador, exportação pelo estado produtor)
    const viaU = RT_VIA_UF[via] || '';
    (de === 'BR' ? rotas : ruf).forEach((r) => {
      if (de === 'BR' ? (r.fluxo !== fl || r.dest !== 'BR' || (via && r.via !== via)) : (r.fluxo !== fl || r.uf !== de || (via && r.via !== viaU))) return;
      if (RT_FORA.test(r.pais)) return;
      const c = String(r.cap).padStart(2, '0');
      if (cap ? c !== cap : (!gr && RT_GRANEL.has(c))) return;
      const o = m.get(r.pais) || { pais: r.pais, fob: 0, fob_ant: 0, kg: 0, kg_ant: 0 };
      o.fob += +r[a] || 0; o.fob_ant += +r[b] || 0; o.kg += +r[ka] || 0; o.kg_ant += +r[kb] || 0; m.set(r.pais, o);
    });
    const l = [...m.values()].map((o) => ({ ...o, valor: met === 'kg' ? o.kg : o.fob, valor_ant: met === 'kg' ? o.kg_ant : o.fob_ant })).filter((o) => o.valor > 0).sort((x, y) => y.valor - x.valor);
    const tot = l.reduce((s, o) => s + o.valor, 0);
    return l.map((o, i) => ({ ...o, rank: i + 1, total_paises: l.length, share: RC.share(o.valor, tot), variacao: RC.variacao(o.valor, o.valor_ant), total: tot }));
  }
});

const rtSeg = (rotulo, chave, opcoes, atual, padrao) => {
  const g = document.createElement('div'); g.className = 'rc-seg'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', rotulo);
  opcoes.forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.setAttribute('aria-pressed', String(k === atual)); b.addEventListener('click', () => dash.setParams({ [chave]: k === padrao ? null : k })); g.append(b); });
  return g;
};
const rtRecorte = (p, caps) => {
  const fl = (p.rt_fluxo || 'imp') === 'imp' ? 'Importação' : 'Exportação';
  const de = (p.rt_dest || 'BR') === 'BR' ? 'do Brasil' : 'de ' + (RT_UF[p.rt_dest] || p.rt_dest);
  const via = p.rt_via ? ', ' + (RC_VIA[p.rt_via] || p.rt_via).toLowerCase() : ', todos os modais';
  const prod = p.rt_cap ? ', capítulo ' + p.rt_cap + ' (' + rtCapNome(caps, p.rt_cap) + ')' : (p.rt_granel === '1' ? ', com granéis' : ', sem granéis');
  return fl + ' ' + de + via + prod + ', ' + (caps && caps.periodo ? caps.periodo.replace(/ e (\d{4})$/, '') : 'jan a out de 2026');
};
window.rtCapNome = (caps, c) => { const n = caps && caps.capitulos ? caps.capitulos[c] || '' : ''; const s = n.split(';')[0].trim(); return s.length > 50 ? s.slice(0, 48).replace(/[\s,]+\S*$/, '') + '…' : s; };

window.RT_UF = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };
window.RT_UF_POS = { RR: [1, 0], AP: [3, 0], AM: [0, 1], PA: [2, 1], MA: [3, 1], CE: [4, 1], RN: [5, 1], AC: [0, 2], RO: [1, 2], TO: [2, 2], PI: [3, 2], PE: [4, 2], PB: [5, 2], MT: [1, 3], GO: [2, 3], BA: [3, 3], SE: [4, 3], AL: [5, 3], MS: [1, 4], DF: [2, 4], MG: [3, 4], ES: [4, 4], SP: [2, 5], RJ: [3, 5], PR: [1, 5], SC: [1, 6], RS: [1, 7] };
window.RT_VIA_UF = { MARITIMA: 'M', AEREA: 'A', RODOVIARIA: 'R' };

dash.calc('rt_uf', {
  title: 'Ranking de estados (importação ou exportação)',
  description: 'Soma por estado no recorte de fluxo, modal, produto (capítulo SH2), país de origem ou destino e métrica, jan a out 2026 contra 2025, com participação, posição e as cinco principais origens (ou destinos) de cada estado. Na importação, o estado é o de destino declarado no Comexstat (em geral o domicílio da importadora); na exportação, o estado produtor. Sem produto escolhido, granéis ficam fora, a menos que sejam incluídos.',
  inputs: ['rotas_uf'],
  fn: (rows) => {
    const p = dash.params();
    const fl = p.rt_fluxo || 'imp', via = RT_VIA_UF[p.rt_via] || '', cap = p.rt_cap || '', met = p.rt_met || 'kg', gr = p.rt_granel === '1', org = p.rt_origem || '';
    const m = new Map();
    rows.forEach((r) => {
      if (r.fluxo !== fl || (via && r.via !== via) || (org && r.pais !== org) || RT_FORA.test(r.pais)) return;
      const c = String(r.cap).padStart(2, '0');
      if (cap ? c !== cap : (!gr && RT_GRANEL.has(c))) return;
      const v = met === 'kg' ? +r.kg_2026 || 0 : +r.fob_2026 || 0, va = met === 'kg' ? +r.kg_2025 || 0 : +r.fob_2025 || 0;
      const o = m.get(r.uf) || { uf: r.uf, valor: 0, valor_ant: 0, paises: new Map() };
      o.valor += v; o.valor_ant += va; o.paises.set(r.pais, (o.paises.get(r.pais) || 0) + v); m.set(r.uf, o);
    });
    const l = [...m.values()].filter((o) => o.valor > 0).sort((a, b) => b.valor - a.valor);
    const tot = l.reduce((s, o) => s + o.valor, 0);
    return l.map((o, i) => ({ uf: o.uf, nome: RT_UF[o.uf] || o.uf, valor: o.valor, valor_ant: o.valor_ant, rank: i + 1, total_ufs: l.length, share: RC.share(o.valor, tot), variacao: RC.variacao(o.valor, o.valor_ant), total: tot,
      origens: [...o.paises.entries()].filter(([k]) => k !== 'Outros países').sort((a, b) => b[1] - a[1]).slice(0, 5).map(([pais, v]) => ({ pais, valor: v, share: RC.share(v, o.valor) })) }));
  }
});

window.rtDesenhaUf = (el, p, caps, fmt) => {
  const U = dash.data('rt_uf');
  if (U.status !== 'ok') { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = U.status === 'error' ? 'Não foi possível carregar os estados.' : 'Carregando estados…'; el.append(t); return; }
  const rows = U.data; const imp = (p.rt_fluxo || 'imp') === 'imp';
  if (!rows.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Nenhum volume nesse recorte.'; el.append(t); return; }
  const por = new Map(rows.map((r) => [r.uf, r])); const lider = rows[0]; const maxV = lider.valor;
  const sel = por.has(p.rt_uf) ? p.rt_uf : null;
  const rec = (imp ? 'Importação' : 'Exportação') + ' por estado' + (p.rt_origem ? (imp ? ' com origem ' : ' com destino ') + p.rt_origem : '') + (p.rt_via ? ', ' + (RC_VIA[p.rt_via] || p.rt_via).toLowerCase() : ', todos os modais') + (p.rt_cap ? ', capítulo ' + p.rt_cap + ' (' + rtCapNome(caps, p.rt_cap) + ')' : (p.rt_granel === '1' ? ', com granéis' : ', sem granéis')) + ', ' + (caps && caps.periodo ? caps.periodo.replace(/ e (\d{4})$/, '') : 'jan a out de 2026');
  const grid = document.createElement('div'); grid.className = 'rc-grid2 rc-rt-grid';
  const esq = document.createElement('div');
  const h = document.createElement('h3'); h.textContent = 'Mapa dos estados'; esq.append(h);
  const T = 52, G = 4; const W = 6 * (T + G), H = 8 * (T + G);
  const svg = d3.select(esq).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('class', 'rc-rt-ufmapa').attr('role', 'img').attr('aria-label', 'Estados do Brasil em blocos, cor mais escura para mais volume');
  const cor = d3.scaleSqrt().domain([0, maxV]).range(['#e8eef8', '#1d4ed8']);
  const g = svg.selectAll('g').data(Object.keys(RT_UF_POS)).join('g').attr('transform', (u) => 'translate(' + RT_UF_POS[u][0] * (T + G) + ',' + RT_UF_POS[u][1] * (T + G) + ')').attr('class', 'rc-rt-tile').on('click', (ev, u) => { if (por.has(u)) dash.setParams({ rt_uf: sel === u ? null : u }); });
  g.append('rect').attr('width', T).attr('height', T).attr('rx', 8).attr('fill', (u) => (por.has(u) ? cor(por.get(u).valor) : '#f1f5f9')).attr('stroke', (u) => (u === sel ? '#e8590c' : '#fff')).attr('stroke-width', (u) => (u === sel ? 3 : 1));
  const escuro = (u) => por.has(u) && por.get(u).valor > maxV * 0.3;
  g.append('text').attr('x', T / 2).attr('y', T / 2 - 2).attr('text-anchor', 'middle').attr('class', 'rc-rt-tuf').attr('fill', (u) => (escuro(u) ? '#fff' : '#0b1b34')).text((u) => u);
  g.append('text').attr('x', T / 2).attr('y', T / 2 + 13).attr('text-anchor', 'middle').attr('class', 'rc-rt-tpc').attr('fill', (u) => (escuro(u) ? '#fff' : '#475569')).text((u) => (por.has(u) ? rtShare(por.get(u).share) : ''));
  g.append('title').text((u) => { const r = por.get(u); return (RT_UF[u] || u) + (r ? ': ' + fmt(r.valor) + ' · nº ' + r.rank + ' · ' + rtShare(r.share) + (r.origens[0] ? ' · principal ' + (imp ? 'origem: ' : 'destino: ') + r.origens[0].pais : '') : ': sem volume no recorte'); });
  const nt = document.createElement('p'); nt.className = 'rc-hint'; nt.textContent = imp ? 'Estado de destino declarado (domicílio do importador), não o ponto de entrada da carga.' : 'Estado produtor.'; esq.append(nt);
  if (sel) {
    const r = por.get(sel); const c = document.createElement('div'); c.className = 'rc-rt-card'; c.style.setProperty('--rt-c', '#e8590c');
    const t = document.createElement('b'); t.textContent = r.nome; const l1 = document.createElement('p'); l1.textContent = fmt(r.valor) + ' · nº ' + r.rank + ' de ' + r.total_ufs + ' · ' + rtShare(r.share) + ' do Brasil' + (r.variacao == null ? '' : ' · ' + rcPct(r.variacao) + ' sobre 2025');
    c.append(t, l1);
    const ol = document.createElement('ol'); ol.className = 'rc-rt-ol';
    r.origens.forEach((o, i) => { const li = document.createElement('li'); li.className = 'rc-rt-li'; const n = document.createElement('span'); n.className = 'rc-rt-n'; n.textContent = i + 1; const nm = document.createElement('span'); nm.className = 'rc-rt-nm'; nm.textContent = o.pais; const bar = document.createElement('span'); bar.className = 'rc-rt-bar'; const f = document.createElement('i'); f.style.width = Math.max(0.5, 100 * o.share) + '%'; f.style.background = '#e8590c'; bar.append(f); const v = document.createElement('span'); v.className = 'rc-rt-v'; v.textContent = fmt(o.valor) + ' · ' + rtShare(o.share); li.append(n, nm, bar, v); ol.append(li); });
    c.append(ol); esq.append(c);
    const frase = rec + ' (Comexstat):\n• ' + r.nome + ': ' + fmt(r.valor) + ', ' + rtShare(r.share) + ' do Brasil, nº ' + r.rank + ' de ' + r.total_ufs + ' estados' + (r.variacao == null ? '' : ' (' + rcPct(r.variacao).replace('▲ ', '+').replace('▼ ', '-') + ' sobre 2025)') + '.\n• ' + (imp ? 'Principais origens: ' : 'Principais destinos: ') + r.origens.slice(0, 3).map((o) => o.pais + ' ' + rtShare(o.share)).join(', ') + '.\n• Referência: ' + lider.nome + ', nº 1, ' + fmt(lider.valor) + ' (' + rtShare(lider.share) + ').';
    void frase; // resumo copiável removido
  }
  const dir = document.createElement('div'); dir.className = 'rc-rt-rank';
  const h2 = document.createElement('h3'); h2.textContent = 'Ranking dos estados'; dir.append(h2);
  const sub = document.createElement('p'); sub.className = 'rc-hint'; sub.textContent = rec + '. Total: ' + fmt(lider.total) + (p.rt_origem ? '.' : '. Abaixo do estado, ' + (imp ? 'a principal origem' : 'o principal destino') + '.'); dir.append(sub);
  const ol = document.createElement('ol'); ol.className = 'rc-rt-ol';
  rows.forEach((r) => { const li = document.createElement('li'); li.className = 'rc-rt-li rc-rt-li-uf' + (r.uf === sel ? ' rc-rt-li-sel' : ''); li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-pressed', String(r.uf === sel));
    const n = document.createElement('span'); n.className = 'rc-rt-n'; n.textContent = r.rank;
    const nm = document.createElement('span'); nm.className = 'rc-rt-nm'; nm.textContent = r.nome; const og = document.createElement('small'); og.className = 'rc-rt-og'; og.textContent = !p.rt_origem && r.origens[0] ? r.origens[0].pais + ' ' + rtShare(r.origens[0].share) : ''; nm.append(og);
    const bar = document.createElement('span'); bar.className = 'rc-rt-bar'; const f = document.createElement('i'); f.style.width = Math.max(0.4, 100 * r.valor / maxV) + '%'; f.style.background = r.uf === sel ? '#e8590c' : '#3b5b8c'; bar.append(f);
    const v = document.createElement('span'); v.className = 'rc-rt-v'; v.textContent = fmt(r.valor) + ' · ' + rtShare(r.share);
    li.append(n, nm, bar, v); const go = () => dash.setParams({ rt_uf: sel === r.uf ? null : r.uf }); li.addEventListener('click', go); li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); ol.append(li); });
  dir.append(ol);
  grid.append(esq, dir); el.append(grid);
};


window.rtGlobo = (el, rows, sel, cor, fmt, p) => {
  const G = dash.data('mundo_geo');
  if (G.status !== 'ok') { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = G.status === 'error' ? 'Não foi possível carregar o globo.' : 'Carregando globo…'; el.append(t); return; }
  const mg = G.data; const S = 560; const R = S / 2 - 14;
  const wrap = document.createElement('div'); wrap.className = 'rc-rt-globo'; el.append(wrap);
  const svg = d3.select(wrap).append('svg').attr('viewBox', '0 0 ' + S + ' ' + S).attr('role', 'img').attr('aria-label', 'Globo com as rotas até Santos; espessura proporcional ao volume. Arraste para girar.');
  const id = 'rtg' + Math.random().toString(36).slice(2, 7);
  svg.append('defs').html('<radialGradient id="' + id + 'o" cx="40%" cy="35%" r="75%"><stop offset="0" class="rc-gl-o1"/><stop offset="1" class="rc-gl-o2"/></radialGradient><radialGradient id="' + id + 'h" cx="50%" cy="50%" r="50%"><stop offset=".9" stop-opacity="0" class="rc-gl-h"/><stop offset=".94" stop-opacity=".28" class="rc-gl-h"/><stop offset="1" stop-opacity="0" class="rc-gl-h"/></radialGradient>');
  const brC = mg.santos; const alvo = sel.length && mg.centros[sel[sel.length - 1]] ? mg.centros[sel[sel.length - 1]] : (mg.centros[rows[0].pais] || [0, 20]);
  const proj = d3.geoOrthographic().scale(R).translate([S / 2, S / 2]).clipAngle(90).precision(0.6);
  const meio = d3.geoInterpolate(alvo, brC)(0.5); let rot = [-meio[0], -meio[1] * 0.6, 0]; proj.rotate(rot);
  const path = d3.geoPath(proj);
  svg.append('circle').attr('cx', S / 2).attr('cy', S / 2).attr('r', R + 18).attr('fill', 'url(#' + id + 'h)').attr('class', 'rc-gl-halo');
  svg.append('circle').attr('cx', S / 2).attr('cy', S / 2).attr('r', R).attr('fill', 'url(#' + id + 'o)').attr('class', 'rc-gl-oceano');
  const grat = svg.append('path').datum(d3.geoGraticule10()).attr('class', 'rc-gl-grade');
  const terra = svg.append('path').datum(mg.terra).attr('class', 'rc-gl-terra');
  const maxV = rows[0].valor; const larg = (v) => Math.max(0.8, 14 * v / maxV);
  const lista = rows.filter((r, i) => (i < 12 || sel.includes(r.pais)) && mg.centros[r.pais]).sort((x, y) => (sel.includes(x.pais) - sel.includes(y.pais)) || (y.valor - x.valor));
  const linha = (r) => ({ type: 'LineString', coordinates: [mg.centros[r.pais], brC] });
  const arcos = svg.append('g').selectAll('path').data(lista).join('path').attr('class', (r) => 'rc-gl-arco' + (cor(r.pais) ? ' rc-gl-sel' : '')).style('stroke', (r) => cor(r.pais) || null).style('color', (r) => cor(r.pais) || null).attr('stroke-width', (r) => larg(r.valor));
  const fluxo = svg.append('g').selectAll('path').data(lista.filter((r) => cor(r.pais) || r.rank <= 3)).join('path').attr('class', 'rc-gl-fluxo').attr('stroke-width', (r) => Math.max(1.4, larg(r.valor) * 0.45));
  const rr = d3.scaleSqrt().domain([0, maxV]).range([0, 22]);
  const pts = svg.append('g').selectAll('circle').data(rows.filter((r) => mg.centros[r.pais])).join('circle').attr('class', (r) => 'rc-gl-ponto' + (cor(r.pais) ? ' rc-gl-psel' : '')).style('fill', (r) => cor(r.pais) || null).attr('r', (r) => Math.max(1.5, rr(r.valor))).on('click', (ev, r) => rtToggle(r.pais));
  pts.append('title').text((r) => r.pais + ': ' + fmt(r.valor) + ' · nº ' + r.rank + ' · ' + rtShare(r.share));
  const rot5 = svg.append('g').selectAll('text').data(rows.filter((r) => (r.rank <= 5 || sel.includes(r.pais)) && mg.centros[r.pais])).join('text').attr('class', (r) => 'rc-gl-rot' + (sel.includes(r.pais) ? ' rc-gl-rot-sel' : '')).attr('text-anchor', 'middle').text((r) => r.pais);
  const br = svg.append('circle').attr('r', 5).attr('class', 'rc-gl-br');
  const brT = svg.append('text').attr('class', 'rc-gl-rot rc-gl-rot-sel').text('Santos');
  const visivel = (c) => d3.geoDistance(c, [-proj.rotate()[0], -proj.rotate()[1]]) < Math.PI / 2 - 0.02;
  const desenha = () => {
    grat.attr('d', path); terra.attr('d', path); arcos.attr('d', (r) => path(linha(r))); fluxo.attr('d', (r) => path(linha(r)));
    pts.attr('display', (r) => (visivel(mg.centros[r.pais]) ? null : 'none')).attr('cx', (r) => proj(mg.centros[r.pais])[0]).attr('cy', (r) => proj(mg.centros[r.pais])[1]);
    rot5.attr('display', (r) => (visivel(mg.centros[r.pais]) ? null : 'none')).attr('x', (r) => proj(mg.centros[r.pais])[0]).attr('y', (r) => proj(mg.centros[r.pais])[1] - Math.max(5, rr(r.valor)) - 5);
    const bv = visivel(brC); const bp = proj(brC); br.attr('display', bv ? null : 'none').attr('cx', bp[0]).attr('cy', bp[1]); brT.attr('display', bv ? null : 'none').attr('x', bp[0] + 9).attr('y', bp[1] + 4);
  };
  desenha();
  const red = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gira = !red && !(window.rcGloboPausado); let arrastando = false; let ultimo = null;
  const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'rc-btn rc-gl-pausa';
  const rotulo = () => { bt.textContent = gira ? 'Pausar rotação' : 'Girar globo'; bt.setAttribute('aria-pressed', String(!gira)); };
  rotulo(); bt.addEventListener('click', () => { gira = !gira; window.rcGloboPausado = !gira; rotulo(); }); wrap.append(bt);
  const tm = d3.timer((e) => {
    if (!svg.node().isConnected) { tm.stop(); return; }
    if (!gira || arrastando || document.hidden || !svg.node().getClientRects().length) { ultimo = e; return; }
    const dt = ultimo == null ? 0 : e - ultimo; ultimo = e; if (dt > 200) return;
    rot = proj.rotate(); proj.rotate([rot[0] + dt * 0.006, rot[1], 0]); desenha();
  });
  svg.call(d3.drag().on('start', () => { arrastando = true; }).on('drag', (ev) => { const r = proj.rotate(); proj.rotate([r[0] + ev.dx * 0.35, Math.max(-70, Math.min(70, r[1] - ev.dy * 0.35)), 0]); desenha(); }).on('end', () => { arrastando = false; ultimo = null; }));
  svg.attr('tabindex', 0).on('keydown', (ev) => { const k = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[ev.key]; if (!k) return; ev.preventDefault(); const r = proj.rotate(); proj.rotate([r[0] + k[0], Math.max(-70, Math.min(70, r[1] + k[1])), 0]); desenha(); });
};

dash.draw('rt_comparar', (el) => {
  el.replaceChildren();
  const p = dash.params();
  const B = dash.data('rt_base'), Mu = dash.data('mundo'), Cp = dash.data('capitulos');
  const caps = Cp.status === 'ok' ? Cp.data : null;
  const met = p.rt_met || 'kg'; const fmt = (v) => (met === 'kg' ? rtT(v) : rcMi(v));
  const visao = p.rt_visao || 'pais';
  const ctl = document.createElement('div'); ctl.className = 'rc-rt-ctl';
  ctl.append(rtSeg('Ver por', 'rt_visao', [['pais', 'País'], ['uf', 'Estado']], visao, 'pais'),
    rtSeg('Fluxo', 'rt_fluxo', [['imp', 'Importação'], ['exp', 'Exportação']], p.rt_fluxo || 'imp', 'imp'));
  if (visao === 'pais') {
    const le = document.createElement('label'); le.className = 'rc-rt-lab'; le.append('Estado: ');
    const se = document.createElement('select'); se.className = 'dash-select'; se.setAttribute('aria-label', 'Estado');
    se.append(new Option('Brasil inteiro', 'BR')); Object.keys(RT_UF).sort((x, y) => RT_UF[x].localeCompare(RT_UF[y], 'pt')).forEach((u) => se.append(new Option(RT_UF[u], u)));
    se.value = p.rt_dest || 'BR'; se.addEventListener('change', () => dash.setParams({ rt_dest: se.value === 'BR' ? null : se.value }));
    le.append(se); ctl.append(le);
  }
  ctl.append(
    rtSeg('Modal', 'rt_via', [['', 'Todos'], ['MARITIMA', 'Marítimo'], ['AEREA', 'Aéreo'], ['RODOVIARIA', 'Rodoviário']], p.rt_via || '', ''),
    rtSeg('Medida', 'rt_met', [['kg', 'Peso (t)'], ['fob', 'Valor (US$)']], met, 'kg'));
  const lc = document.createElement('label'); lc.className = 'rc-rt-lab'; lc.append('Produto: ');
  const sc = document.createElement('select'); sc.className = 'dash-select'; sc.setAttribute('aria-label', 'Capítulo SH2');
  sc.append(new Option('Todos os capítulos', ''));
  if (caps) Object.keys(caps.capitulos).sort().forEach((c) => sc.append(new Option(c + ' · ' + rtCapNome(caps, c), c)));
  sc.value = p.rt_cap || ''; sc.addEventListener('change', () => dash.setParams({ rt_cap: sc.value || null }));
  lc.append(sc); ctl.append(lc);
  if (!p.rt_cap) { const lg = document.createElement('label'); lg.className = 'rc-rt-lab'; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = p.rt_granel === '1'; cb.addEventListener('change', () => dash.setParams({ rt_granel: cb.checked ? '1' : null })); lg.append(cb, ' Incluir granéis'); ctl.append(lg); }
  if (visao === 'uf') {
    const lo = document.createElement('label'); lo.className = 'rc-rt-lab'; lo.append((p.rt_fluxo || 'imp') === 'imp' ? 'Origem: ' : 'Destino: ');
    const so = document.createElement('select'); so.className = 'dash-select'; so.setAttribute('aria-label', 'País de origem ou destino');
    so.append(new Option('Todos os países', ''));
    if (B.status === 'ok') B.data.slice().sort((x, y) => x.pais.localeCompare(y.pais, 'pt')).forEach((r) => so.append(new Option(r.pais, r.pais)));
    if (p.rt_origem && ![...so.options].some((o) => o.value === p.rt_origem)) so.append(new Option(p.rt_origem, p.rt_origem));
    so.value = p.rt_origem || ''; so.addEventListener('change', () => dash.setParams({ rt_origem: so.value || null }));
    lo.append(so); ctl.append(lo); el.append(ctl);
    rtDesenhaUf(el, p, caps, fmt); return;
  }
  el.append(ctl);
  if (B.status !== 'ok' || Mu.status !== 'ok') { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = B.status === 'error' || Mu.status === 'error' ? 'Não foi possível carregar os dados das rotas.' : 'Carregando rotas…'; el.append(t); return; }
  const rows = B.data; const mundo = Mu.data;
  if (!rows.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Nenhum volume nesse recorte.'; el.append(t); return; }
  const por = new Map(rows.map((r) => [r.pais, r]));
  const sel = rtSel().filter((s) => por.has(s));
  const cor = (pais) => { const i = sel.indexOf(pais); return i >= 0 ? RT_CORES[i] : null; };
  const lider = rows[0]; const maxV = lider.valor;
  const ad = document.createElement('div'); ad.className = 'rc-rt-add';
  const sa = document.createElement('select'); sa.className = 'dash-select'; sa.setAttribute('aria-label', 'Adicionar país à comparação');
  sa.append(new Option(sel.length >= 4 ? 'Máximo de 4 países (o primeiro sai)' : 'Adicionar país à comparação…', ''));
  rows.slice().sort((x, y) => x.pais.localeCompare(y.pais, 'pt')).forEach((r) => { if (!sel.includes(r.pais)) sa.append(new Option(r.pais + ' (nº ' + r.rank + ')', r.pais)); });
  sa.addEventListener('change', () => { if (sa.value) rtToggle(sa.value); });
  ad.append(sa);
  sel.forEach((s) => { const c = document.createElement('button'); c.type = 'button'; c.className = 'rc-chip rc-rt-chip'; c.style.setProperty('--rt-c', cor(s)); c.textContent = s + ' ×'; c.setAttribute('aria-label', 'Tirar ' + s + ' da comparação'); c.addEventListener('click', () => rtToggle(s)); ad.append(c); });
  if (sel.length) { const c = document.createElement('button'); c.type = 'button'; c.className = 'rc-btn'; c.textContent = 'Limpar'; c.addEventListener('click', () => dash.setParams({ rt_sel: null })); ad.append(c); }
  el.append(ad);

  const modo = 'plano'; // só o mapa plano
  const topo = document.createElement('div'); topo.className = 'rc-rt-topo'; el.append(topo);
  if (modo === 'globo') rtGlobo(el, rows, sel, cor, fmt, p); else {
  const [W, H] = mundo.viewbox; const NS = 'http://www.w3.org/2000/svg';
  const svg = d3.select(topo).append('div').attr('class', 'rc-rt-mapbox').append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('class', 'rc-rt-mapa').attr('role', 'img').attr('aria-label', 'Mapa das rotas: espessura da linha e área do círculo proporcionais ao volume');
  svg.append('path').attr('d', mundo.fundo).attr('class', 'rc-rt-terra');
  const geo = new Map(mundo.paises.map((g) => [g.pais, g]));
  svg.append('g').selectAll('path').data(mundo.paises.filter((g) => g.d)).join('path').attr('d', (g) => g.d)
    .attr('class', (g) => 'rc-rt-terra' + (por.has(g.pais) ? ' rc-rt-tem' : ''))
    .attr('fill', (g) => cor(g.pais) || null).attr('fill-opacity', (g) => (cor(g.pais) ? 0.28 : null))
    .on('click', (ev, g) => { if (por.has(g.pais)) rtToggle(g.pais); })
    .append('title').text((g) => { const r = por.get(g.pais); return g.pais + (r ? ': ' + fmt(r.valor) + ' · nº ' + r.rank + ' · ' + rtShare(r.share) : ': sem volume no recorte'); });
  const br = mundo.brasil; const maxV = lider.valor;
  const larg = (v) => Math.max(0.7, 16 * v / maxV);
  const arcos = rows.filter((r, i) => (i < 12 || sel.includes(r.pais)) && geo.has(r.pais)).sort((x, y) => (sel.includes(x.pais) - sel.includes(y.pais)) || (y.valor - x.valor));
  const curva = (g) => { const x1 = g.x, y1 = g.y, x2 = br.x, y2 = br.y; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const dx = x2 - x1, dy = y2 - y1; const d = Math.hypot(dx, dy) || 1; const k = Math.min(0.28 * d, 120); return 'M' + x1 + ',' + y1 + ' Q' + (mx + dy / d * k * (x1 > x2 ? -1 : 1)) + ',' + (my - Math.abs(dx / d) * k) + ' ' + x2 + ',' + y2; };
  svg.append('g').selectAll('path').data(arcos).join('path').attr('d', (r) => curva(geo.get(r.pais)))
    .attr('class', 'rc-rt-arco').attr('stroke', (r) => cor(r.pais) || '#94a3b8').attr('stroke-opacity', (r) => (cor(r.pais) ? 0.9 : 0.45)).attr('stroke-width', (r) => larg(r.valor));
  const rr = d3.scaleSqrt().domain([0, maxV]).range([0, 30]);
  const pts = rows.filter((r) => geo.has(r.pais)).sort((x, y) => y.valor - x.valor);
  svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (r) => geo.get(r.pais).x).attr('cy', (r) => geo.get(r.pais).y).attr('r', (r) => Math.max(1.2, rr(r.valor)))
    .attr('class', 'rc-rt-bolha').attr('fill', (r) => cor(r.pais) || '#3b5b8c').attr('fill-opacity', (r) => (cor(r.pais) ? 0.85 : 0.35)).attr('stroke', '#fff').attr('stroke-width', 1)
    .on('click', (ev, r) => rtToggle(r.pais))
    .append('title').text((r) => r.pais + ': ' + fmt(r.valor) + ' · nº ' + r.rank + ' de ' + r.total_paises + ' · ' + rtShare(r.share));
  svg.append('g').selectAll('text').data(rows.filter((r) => (r.rank <= 5 || sel.includes(r.pais)) && geo.has(r.pais))).join('text')
    .attr('x', (r) => geo.get(r.pais).x).attr('y', (r) => geo.get(r.pais).y - Math.max(4, rr(r.valor)) - 4).attr('text-anchor', 'middle').attr('class', (r) => 'rc-rt-rot' + (sel.includes(r.pais) ? ' rc-rt-rot-sel' : '')).text((r) => r.pais);
  svg.append('circle').attr('cx', br.x).attr('cy', br.y).attr('r', 5).attr('class', 'rc-rt-br');
  svg.append('text').attr('x', br.x + 8).attr('y', br.y + 4).attr('class', 'rc-rt-rot rc-rt-rot-sel').text((p.rt_dest || 'BR') === 'BR' ? 'Brasil' : (RT_UF[p.rt_dest] || p.rt_dest));
  }
  // legenda do mapa removida

  const grid = document.createElement('div'); grid.className = 'rc-grid2 rc-rt-grid';
  const cmp = document.createElement('div'); cmp.className = 'rc-rt-cmp';
  const h1 = document.createElement('h3'); h1.textContent = 'Comparação'; cmp.append(h1);
  const lista = [lider, ...sel.filter((s) => s !== lider.pais).map((s) => por.get(s))];
  if (sel.length) {
    const qw = document.createElement('div'); qw.className = 'rc-rt-quad'; qw.setAttribute('role', 'img'); qw.setAttribute('aria-label', 'Quadrados com área proporcional ao volume de cada rota');
    lista.forEach((r) => { const it = document.createElement('div'); it.className = 'rc-rt-qi'; const q = document.createElement('div'); q.className = 'rc-rt-q'; const lado = Math.max(3, 120 * Math.sqrt(r.valor / maxV)); q.style.width = q.style.height = lado + 'px'; q.style.background = cor(r.pais) || '#3b5b8c'; const t = document.createElement('span'); t.textContent = r.pais; const v = document.createElement('b'); v.textContent = fmt(r.valor); it.append(q, t, v); qw.append(it); });
    cmp.append(qw);
    sel.forEach((s) => {
      const r = por.get(s); const c = document.createElement('div'); c.className = 'rc-rt-card'; c.style.setProperty('--rt-c', cor(s));
      const t = document.createElement('b'); t.textContent = s; const l1 = document.createElement('p');
      l1.textContent = fmt(r.valor) + ' · nº ' + r.rank + ' de ' + r.total_paises + ' · ' + rtShare(r.share) + ' do total';
      const l2 = document.createElement('p'); const vz = lider.valor / r.valor;
      l2.textContent = (r.rank === 1 ? 'Maior rota do recorte.' : lider.pais + ' tem ' + (vz >= 10 ? RC_FMT.format(',.0f')(vz) : RC_FMT.format(',.1f')(vz)) + ' vezes esse volume.') + (r.variacao == null ? '' : ' Em 2025: ' + fmt(r.valor_ant) + ' (' + rcPct(r.variacao) + ').');
      c.append(t, l1, l2); cmp.append(c);
    });
    const rec = rtRecorte(p, caps);
    const frase = rec + ' (Comexstat):\n' + sel.map((s) => { const r = por.get(s); return '• ' + s + ': ' + fmt(r.valor) + ', ' + rtShare(r.share) + ' do total, nº ' + r.rank + ' de ' + r.total_paises + ' países' + (r.variacao == null ? '' : ' (' + rcPct(r.variacao).replace('▲ ', '+').replace('▼ ', '-') + ' sobre 2025)') + '.'; }).join('\n') + '\n• Referência: ' + lider.pais + ', nº 1, ' + fmt(lider.valor) + ' (' + rtShare(lider.share) + ').';
    void frase; // resumo copiável removido
  } else { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Selecione até 4 países no mapa ou na lista.'; cmp.append(t); }
  const rk = document.createElement('div'); rk.className = 'rc-rt-rank';
  const h2 = document.createElement('h3'); h2.textContent = 'Ranking das rotas'; rk.append(h2);
  const sub = document.createElement('p'); sub.className = 'rc-hint'; sub.textContent = rtRecorte(p, caps) + '. Total: ' + fmt(lider.total) + ' em ' + lider.total_paises + ' países.'; sub.hidden = true; rk.append(sub);
  const top = rows.slice(0, 15); const extra = sel.map((s) => por.get(s)).filter((r) => r.rank > 15);
  const linha = (r) => { const li = document.createElement('li'); li.className = 'rc-rt-li' + (cor(r.pais) ? ' rc-rt-li-sel' : ''); li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-pressed', String(!!cor(r.pais)));
    const n = document.createElement('span'); n.className = 'rc-rt-n'; n.textContent = r.rank; const nm = document.createElement('span'); nm.className = 'rc-rt-nm'; nm.textContent = r.pais;
    const bar = document.createElement('span'); bar.className = 'rc-rt-bar'; const f = document.createElement('i'); f.style.width = Math.max(0.4, 100 * r.valor / maxV) + '%'; f.style.background = cor(r.pais) || '#3b5b8c'; bar.append(f);
    const v = document.createElement('span'); v.className = 'rc-rt-v'; v.textContent = fmt(r.valor) + ' · ' + rtShare(r.share);
    li.append(n, nm, bar, v); li.addEventListener('click', () => rtToggle(r.pais)); li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rtToggle(r.pais); } }); return li; };
  const ol = document.createElement('ol'); ol.className = 'rc-rt-ol'; top.forEach((r) => ol.append(linha(r)));
  if (extra.length) { const sep = document.createElement('li'); sep.className = 'rc-rt-sep'; sep.textContent = '…'; ol.append(sep); extra.sort((x, y) => x.rank - y.rank).forEach((r) => ol.append(linha(r))); }
  rk.append(ol);
  topo.append(rk); grid.append(cmp); el.append(grid);
});
