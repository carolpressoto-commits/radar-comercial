/* Radar Comercial · Frete Ásia x Brasil: estudo ao clicar no card do Início
   Série mensal desde 2019 do frete marítimo declarado na importação vinda da Ásia (Comexstat, só capítulos de carga
   conteinerizada), em US$ por tonelada ou % do valor FOB. Compara cada ano mês a mês, mede a tendência dos últimos
   3 meses, a posição na série, a sazonalidade dos anos normais e cruza com o spot do card. */
(function () {
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const nf = (v, d) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }));
  const pc = (v) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + nf(v * 100) + '%');
  const rot = (mes) => MES[+mes.slice(5) - 1] + '/' + mes.slice(2, 4);
  const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); if (!s.length) return null; const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const avg = (a) => { const s = a.filter((x) => x != null); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : null; };
  window.rcFreteMet = window.rcFreteMet || 't';
  window.rcFreteAberto = window.rcFreteAberto || false;

  // estudo a partir da série: tudo calculado, nada digitado
  const estudo = (fa, spot) => {
    const S = ((fa && fa.serie && fa.serie.asia) || []).map((r) => ({ mes: r.mes, ano: +r.mes.slice(0, 4), m: +r.mes.slice(5), t: r.kg > 0 ? r.frete / r.kg * 1000 : null, p: r.fob > 0 ? r.frete / r.fob : null }));
    if (S.length < 15) return null;
    const met = window.rcFreteMet === 'p' ? 'p' : 't';
    const ult = S[S.length - 1]; const by = new Map(S.map((s) => [s.mes, s]));
    const ant = by.get((ult.ano - 1) + '-' + String(ult.m).padStart(2, '0'));
    const u3 = S.slice(-3), p3 = S.slice(-6, -3);
    const u3a = u3.map((s) => by.get((s.ano - 1) + s.mes.slice(4)));
    const tend = avg(u3.map((s) => s[met])) / avg(p3.map((s) => s[met])) - 1;
    const yoy3 = avg(u3.map((s) => s[met])) / avg(u3a.map((s) => s && s[met])) - 1;
    const base19 = avg(S.filter((s) => s.ano === 2019).map((s) => s[met]));
    let desde = null; for (let i = S.length - 2; i >= 0; i--) if (S[i][met] > ult[met]) { desde = S[i]; break; }
    const pico = S.reduce((a, s) => (s[met] > a[met] ? s : a), S[0]);
    // sazonalidade: anos sem choque (2019, 2023, 2024, 2025), cada mês contra a média do próprio ano
    const normais = [2019, 2023, 2024, 2025].filter((y) => S.filter((s) => s.ano === y).length === 12);
    const fator = MES.map((_, i) => med(normais.map((y) => { const a = avg(S.filter((s) => s.ano === y).map((s) => s[met])); const v = by.get(y + '-' + String(i + 1).padStart(2, '0')); return v && a ? v[met] / a : null; })));
    const prox = [1, 2, 3].map((k) => (ult.m - 1 + k) % 12);
    const proxF = avg(prox.map((i) => fator[i])), atualF = fator[ult.m - 1];
    const sentido = tend > 0.05 ? 'alta' : tend < -0.05 ? 'queda' : 'estável';
    const spotQueda = spot && /queda|cai|recua/i.test(spot.detalhe || ''); const spotAlta = spot && /alta|sobe|dispara/i.test(spot.detalhe || '');
    return { S, met, ult, ant, tend, yoy3, base19, desde, pico, fator, prox, proxF, atualF, sentido, spot, spotQueda, spotAlta, normais };
  };
  window.rcFreteEstudoDados = estudo;

  const fmtV = (met, v) => (met === 'p' ? nf(v * 100, 1) + '%' : 'US$ ' + nf(v));

  const grafico = (box, E) => {
    const W = Math.max(box.clientWidth || rcLarg(box), 300), H = 260, m = { t: 16, r: 54, b: 28, l: 56 };
    const met = E.met; const anos = [...new Set(E.S.map((s) => s.ano))];
    const x = d3.scaleLinear().domain([1, 12]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(E.S, (s) => s[met]) * 1.05]).nice().range([H - m.b, m.t]);
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Frete Ásia x Brasil por ano, mês a mês');
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => (met === 'p' ? nf(v * 100) + '%' : nf(v))).tickSize(-(W - m.l - m.r)).tickPadding(8)).call((a) => a.select('.domain').remove()).call((a) => a.selectAll('line').style('stroke', 'var(--cds-chart-grid)'));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(12).tickFormat((q) => MES[q - 1]).tickSize(0).tickPadding(10)).call((a) => a.select('.domain').style('stroke', 'var(--cds-chart-axis)'));
    const cor = (a) => (a === E.ult.ano ? dash.colors[0] : a === E.ult.ano - 1 ? 'var(--rc-amber, #f0884f)' : a === 2021 || a === 2022 ? '#c5cbd6' : '#9aa5b5');
    const line = d3.line().defined((d) => d[met] != null).x((d) => x(d.m)).y((d) => y(d[met]));
    anos.forEach((a) => {
      const pts = E.S.filter((s) => s.ano === a); const forte = a >= E.ult.ano - 1;
      svg.append('path').datum(pts).attr('fill', 'none').style('stroke', cor(a)).attr('stroke-width', a === E.ult.ano ? 2.6 : forte ? 2 : 1.2).attr('stroke-opacity', forte ? 1 : 0.75).attr('stroke-dasharray', a === 2021 || a === 2022 ? '3 3' : null).attr('d', line);
      const l = pts[pts.length - 1]; if (!l || !forte) return;
      svg.append('text').attr('x', x(l.m) + 6).attr('y', y(l[met])).attr('dy', '0.35em').style('font-size', '11px').style('font-weight', forte ? 650 : 400).style('fill', forte ? 'var(--rc-ink)' : 'var(--rc-mute)').text(a);
    });
    const tip = d3.select(box).append('div').attr('class', 'rc-tip').style('display', 'none'); const guia = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('mousemove', (e) => { const [px] = d3.pointer(e); const mm = Math.max(1, Math.min(12, Math.round(x.invert(px)))); guia.attr('x1', x(mm)).attr('x2', x(mm)).style('display', null);
        const ls = anos.slice().reverse().map((a) => { const d = E.S.find((s) => s.ano === a && s.m === mm); return d ? `<div><i style="background:${cor(a)}"></i>${a}: <b>${fmtV(met, d[met])}</b></div>` : ''; }).join('');
        const r = box.getBoundingClientRect(); tip.html(`<b>${MES[mm - 1]}</b>${ls}`).style('display', null).style('left', Math.min(e.clientX - r.left + 12, r.width - 170) + 'px').style('top', Math.max(0, e.clientY - r.top - 60) + 'px'); })
      .on('mouseleave', () => { tip.style('display', 'none'); guia.style('display', 'none'); });
  };

  window.rcFreteEstudo = () => {
    const g = dash.data('frete_asia'), mk = dash.data('mercado');
    const spot = mk.status === 'ok' ? (mk.data || []).find((r) => r.indicador === 'Frete Ásia x Brasil') : null;
    const E = g.status === 'ok' ? estudo(g.data, spot) : null;
    const sec = el('section', 'rc-fr'); sec.id = 'rc-frete-estudo'; sec.setAttribute('aria-label', 'Estudo do frete Ásia x Brasil');
    if (!E) { sec.append(el('p', 'rc-hint', g.status === 'error' ? 'Não foi possível carregar a série de frete.' : 'Carregando a série de frete…')); return sec; }
    const met = E.met; const U = E.ult;
    const topo = el('div', 'rc-fr-topo');
    const tt = el('div'); tt.append(el('h2', null, 'Frete Ásia x Brasil · tendência'), el('p', 'rc-hint', 'Frete marítimo declarado na importação vinda da Ásia, carga conteinerizada, desde 2019.'));
    const seg = el('div', 'rc-seg'); [['t', 'US$ por tonelada'], ['p', '% do valor FOB']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(met === k)); b.addEventListener('click', () => { window.rcFreteMet = k; dash.draw('hj_pulso'); }); seg.append(b); });
    const fe = el('button', 'rc-fr-fechar', '×'); fe.type = 'button'; fe.title = 'Fechar'; fe.setAttribute('aria-label', 'Fechar o estudo'); fe.addEventListener('click', () => { window.rcFreteAberto = false; dash.draw('hj_pulso'); });
    const dir = el('div', 'rc-fr-acoes'); dir.append(seg, fe);
    topo.append(tt, dir); sec.append(topo);
    // veredito
    const ver = el('div', 'rc-fr-ver rc-fr-' + (E.sentido === 'alta' ? 'alta' : E.sentido === 'queda' ? 'queda' : 'est'));
    const sel = el('span', 'rc-fr-selo', 'Tendência de ' + E.sentido); ver.append(sel);
    const ult3 = E.S.slice(-3), ant3 = E.S.slice(-6, -3);
    ver.append(el('p', null, (E.sentido === 'estável' ? 'Média de ' : 'Média ') + MES[ult3[0].m - 1] + ' a ' + MES[ult3[2].m - 1] + (E.sentido === 'estável' ? ' praticamente igual a ' : (E.tend > 0 ? ' subiu ' : ' caiu ') + nf(Math.abs(E.tend) * 100) + '% sobre ') + MES[ant3[0].m - 1] + ' a ' + MES[ant3[2].m - 1] + ', e está ' + pc(E.yoy3) + ' contra os mesmos meses de ' + (U.ano - 1) + '.'));
    sec.append(ver);
    const kv = el('div', 'rc-fr-kv');
    const k = (rt, v, s) => { const d = el('div'); d.append(el('span', null, rt), el('b', null, v)); if (s) d.append(el('small', null, s)); kv.append(d); };
    k('Último mês (' + rot(U.mes) + ')', fmtV(met, U[met]), E.ant ? pc(U[met] / E.ant[met] - 1) + ' vs ' + rot(E.ant.mes) : '');
    k('Contra a média de 2019', (U[met] / E.base19).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' vez' + (U[met] / E.base19 >= 1.95 ? 'es' : ''), 'pré-pandemia: ' + fmtV(met, E.base19));
    k('Posição na série', E.desde ? 'Maior desde ' + rot(E.desde.mes) : 'Maior da série', 'pico: ' + fmtV(met, E.pico[met]) + ' em ' + rot(E.pico.mes));
    k('Próximos 3 meses, padrão sazonal', pc(E.proxF / E.atualF - 1), MES[E.prox[0]] + ' a ' + MES[E.prox[2]] + ' contra ' + MES[U.m - 1] + ', anos ' + E.normais.join(', '));
    sec.append(kv);
    const ch = el('div', 'rc-chart rc-fr-chart'); sec.append(ch); requestAnimationFrame(() => { if (ch.isConnected) grafico(ch, E); });
    const leg = el('p', 'rc-fr-leg'); leg.append(el('i', 'a'), ' ' + U.ano + '  ', el('i', 'b'), ' ' + (U.ano - 1) + '  ', el('i', 'c'), ' 2019, 2020, 2023 e 2024  ', el('i', 'd'), ' 2021 e 2022 (pandemia)'); sec.append(leg);
    const ul = el('ul', 'rc-fr-lista');
    const li = (t) => ul.append(el('li', null, t));
    if (E.spot) {
      const sp = 'Spot no card: ' + E.spot.valor + ' (' + E.spot.detalhe + ').';
      if (E.spotQueda && E.sentido === 'alta') li(sp + ' O Comexstat registra o frete no desembaraço, 1 a 2 meses depois do embarque, então a média declarada ainda carrega os embarques caros. Com o spot em queda, o esperado é a série virar para baixo nos próximos meses.');
      else if (E.spotAlta && E.sentido === 'queda') li(sp + ' O spot já sobe e a série declarada vem com atraso de 1 a 2 meses: a queda tende a perder força.');
      else li(sp + ' Spot e série declarada apontam na mesma direção.');
    }
    const pico = E.fator.reduce((a, f, i) => (f != null && f > a.f ? { f, i } : a), { f: 0, i: 0 }); const vale = E.fator.reduce((a, f, i) => (f != null && f < a.f ? { f, i } : a), { f: 9, i: 0 });
    li('Sazonalidade nos anos sem choque (' + E.normais.join(', ') + '): o mês mais caro costuma ser ' + MES[pico.i] + ' (' + pc(pico.f - 1) + ' sobre a média do ano) e o mais barato ' + MES[vale.i] + ' (' + pc(vale.f - 1) + ').');
    li('2021 e 2022 (tracejado) foram o choque da pandemia; o pico da série é ' + rot(E.pico.mes) + '.');
    sec.append(ul);
    sec.append(el('p', 'rc-hint rc-fr-fonte', 'Fonte: Comexstat (MDIC), importação marítima de ' + (g.data.paises_asia || []).length + ' países da Ásia, capítulos ' + (g.data.capitulos || []).join(', ') + '. Frete declarado dividido pelo peso líquido ou pelo FOB: é média de mercado, não cotação de contêiner.'));
    return sec;
  };
})();
