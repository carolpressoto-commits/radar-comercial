/* Radar Comercial · pulso do mercado na tela Hoje
   Quatro indicadores no topo: o volume do estado com a linha mensal de 22 meses, a maior alta do ano,
   o frete Ásia x Brasil e o dólar. Respeita o fluxo (importação ou exportação) escolhido no cabeçalho. */
dash.calc('hj_pulso_dados', {
  title: 'Pulso da semana (tela Hoje)',
  description: 'Total do estado de SP nos cinco setores no fluxo escolhido (jan a out 2026 contra 2025) com a série mensal de jan/2025 a out/2026, a maior alta em dólares entre os alertas de crescimento e os indicadores de frete e câmbio do painel de mercado.',
  inputs: ['mensal', 'alertas', 'mercado', 'ncm', 'frete_asia'],
  fn: (mensal, alertas, mercado, ncm, fa) => {
    const fx = dash.params().fluxo || 'imp';
    const porMes = new Map();
    mensal.forEach((r) => { if ((r.fluxo || 'imp') !== fx) return; porMes.set(r.mes, (porMes.get(r.mes) || 0) + (+r.fob || 0)); });
    const meses = [...porMes.keys()].sort();
    const serie = meses.map((m) => ({ mes: m, fob: porMes.get(m) }));
    const ult = meses.length ? meses[meses.length - 1] : '2026-10'; const ano = ult.slice(0, 4), mf = ult.slice(5);
    const soma = (y) => serie.filter((s) => s.mes.slice(0, 4) === y && s.mes.slice(5) <= mf).reduce((a, s) => a + s.fob, 0);
    const a = soma(ano), b = soma(String(+ano - 1));
    const nm = new Map((ncm || []).map((n) => [n.sh4, n.nome || n.descricao]));
    const cr = alertas.filter((r) => r.tipo === 'CRESCIMENTO').map((r) => ({ cidade: r.cidade, sh4: r.sh4, produto: nm.get(r.sh4) || r.sh4, atual: +r.fob_atual || 0, ganho: (+r.fob_atual || 0) - (+r.fob_anterior || 0), variacao: (+r.variacao_pct || 0) / 100 })).sort((x, y) => y.ganho - x.ganho);
    const tipos = {}; alertas.forEach((r) => { tipos[r.tipo] = (tipos[r.tipo] || 0) + 1; });
    const ind = (n) => (mercado || []).find((m) => m.indicador === n) || null;
    return [{ fluxo: fx, total: a, total_ant: b, variacao: RC.variacao(a, b), serie, ultimo_mes: ult, alertas: tipos, top: cr[0] || null, frete: ind('Frete Ásia x Brasil'), dolar: ind('Dólar'), ormuz: ind('Ormuz'), fr: window.rcFreteEstudoDados ? rcFreteEstudoDados(fa, ind('Frete Ásia x Brasil')) : null }];
  }
});

window.rcSpark = (box, serie, opts) => {
  const W = 220, H = 56, pad = 3; const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'rc-pulso-spark'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('preserveAspectRatio', 'none');
  if (!serie.length) { box.append(svg); return; }
  const max = Math.max(...serie.map((s) => s.fob)) || 1, min = Math.min(...serie.map((s) => s.fob));
  const x = (i) => pad + i * (W - 2 * pad) / Math.max(1, serie.length - 1), y = (v) => H - pad - (v - min) / ((max - min) || 1) * (H - 2 * pad - 6);
  const id = 'rcsg' + Math.random().toString(36).slice(2, 7);
  const pts = serie.map((s, i) => x(i).toFixed(1) + ',' + y(s.fob).toFixed(1));
  svg.innerHTML = '<defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="M' + pts[0].split(',')[0] + ',' + H + ' L' + pts.join(' L') + ' L' + x(serie.length - 1).toFixed(1) + ',' + H + 'Z" fill="url(#' + id + ')"/>' +
    '<polyline points="' + pts.join(' ') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" class="rc-pulso-linha"/>' +
    '<circle cx="' + x(serie.length - 1).toFixed(1) + '" cy="' + y(serie[serie.length - 1].fob).toFixed(1) + '" r="3.5" fill="currentColor" class="rc-pulso-ponto"/>';
  const div = serie.findIndex((s) => s.mes.endsWith('-01') && s.mes > serie[0].mes);
  if (div > 0) { const l = document.createElementNS(ns, 'line'); l.setAttribute('x1', x(div)); l.setAttribute('x2', x(div)); l.setAttribute('y1', 4); l.setAttribute('y2', H); l.setAttribute('class', 'rc-pulso-ano'); svg.prepend(l); }
  box.append(svg);
};
window.rcConta = (el, alvo, fmt) => {
  const red = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (red || !isFinite(alvo) || el.dataset.contou) { el.textContent = fmt(alvo); return; }
  el.dataset.contou = '1'; const t0 = performance.now(), dur = 2200;
  const passo = (t) => { const k = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(alvo * e); if (k < 1) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
};

dash.draw('hj_pulso', (el) => {
  const g = dash.data('hj_pulso_dados');
  if (g.status !== 'ok' || !g.data.length) { if (!el.childNodes.length) { const s = document.createElement('div'); s.className = 'rc-pulso rc-pulso-carregando'; for (let i = 0; i < 4; i++) { const c = document.createElement('div'); c.className = 'rc-pulso-card'; s.append(c); } el.append(s); } return; }
  const d = g.data[0]; const imp = d.fluxo === 'imp';
  el.replaceChildren();
  const box = document.createElement('div'); box.className = 'rc-pulso';
  const card = (rot, extra) => { const c = document.createElement('div'); c.className = 'rc-pulso-card' + (extra ? ' ' + extra : ''); const r = document.createElement('span'); r.className = 'rc-pulso-rot'; r.textContent = rot; c.append(r); box.append(c); return c; };
  const c1 = card((imp ? 'Importação' : 'Exportação') + ' de SP · 5 setores', 'rc-pulso-hero');
  const v1 = document.createElement('b'); v1.className = 'rc-pulso-num'; c1.append(v1); rcConta(v1, d.total, (v) => rcMi(v));
  const s1 = document.createElement('span'); s1.className = 'rc-pulso-delta ' + (d.variacao >= 0 ? 'rc-up' : 'rc-down'); s1.textContent = rcPct(d.variacao) + ' sobre 2025 · jan a ' + ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+d.ultimo_mes.slice(5) - 1]; c1.append(s1);
  rcSpark(c1, d.serie);
  const c2 = card('Maior alta do ano');
  const v2 = document.createElement('b'); v2.className = 'rc-pulso-num rc-up-num'; c2.append(v2);
  if (d.top) { rcConta(v2, d.top.variacao * 100, (v) => '+' + RC_FMT.format(',.0f')(v) + '%'); const s2 = document.createElement('span'); s2.className = 'rc-pulso-sub'; s2.textContent = d.top.produto + ' (' + d.top.sh4 + ') em ' + d.top.cidade + ' · ' + rcMi(d.top.atual) + ', ganho de ' + rcMi(d.top.ganho); c2.append(s2); } else v2.textContent = 'sem alerta';
  const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'rc-pulso-link'; bt.textContent = 'Ver sinais →'; bt.addEventListener('click', () => { rcAbrir('alertas'); window.scrollTo({ top: 0, behavior: 'smooth' }); }); c2.append(bt);
  [['Frete Ásia x Brasil', d.frete], ['Dólar', d.dolar]].forEach(([rot, m]) => {
    const c = card(rot); const v = document.createElement('b'); v.className = 'rc-pulso-num'; v.textContent = m ? m.valor : 'sem dado'; c.append(v);
    if (rot === 'Frete Ásia x Brasil' && window.rcFreteEstudo) {
      c.classList.add('rc-pulso-clic'); if (window.rcFreteAberto) c.classList.add('rc-pulso-on');
      c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-expanded', String(!!window.rcFreteAberto)); c.setAttribute('aria-controls', 'rc-frete-estudo');
      const abre = (e) => { if (e.target.closest('a')) return; window.rcFreteAberto = !window.rcFreteAberto; dash.draw('hj_pulso'); if (window.rcFreteAberto) setTimeout(() => { const s = document.getElementById('rc-frete-estudo'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60); };
      c.addEventListener('click', abre); c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abre(e); } });
      if (d.fr) { const t = document.createElement('span'); t.className = 'rc-pulso-tend rc-fr-' + (d.fr.sentido === 'alta' ? 'alta' : d.fr.sentido === 'queda' ? 'queda' : 'est'); t.textContent = (window.rcFreteAberto ? 'Fechar estudo ▴' : 'Tendência: ' + d.fr.sentido + ' · ver estudo ▾'); c.append(t); }
    }
    if (m) { const s = document.createElement('span'); s.className = 'rc-pulso-sub' + (/queda|cai/i.test(m.detalhe) ? ' rc-down' : /alta|sobe|supera/i.test(m.detalhe) ? ' rc-up' : ''); s.textContent = m.detalhe; c.append(s); if (m.link) { const a = document.createElement('a'); a.href = m.link; a.target = '_blank'; a.rel = 'noopener'; a.className = 'rc-pulso-fonte'; a.textContent = m.fonte; c.append(a); } }
  });
  el.append(box);
  if (window.rcFreteAberto && window.rcFreteEstudo) el.append(rcFreteEstudo());
  if (d.ormuz && /fechad/i.test(d.ormuz.valor)) { const al = document.createElement('p'); al.className = 'rc-pulso-alerta'; al.innerHTML = '<span class="rc-pulso-pino"></span>'; al.append('Estreito de Ormuz: ' + d.ormuz.valor.toLowerCase() + '. ' + d.ormuz.detalhe + '.'); el.append(al); }
});
