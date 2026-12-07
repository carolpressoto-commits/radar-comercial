/* Radar Comercial · Geographic Intelligence (fase 6)
   Mapa por município (coordenadas da dimensão de municípios), rotas país → cidade e
   por onde a carga entra no país (modal e URF de despacho), Brasil inteiro ou por estado, sempre pelo motor RC. */
window.rcUrfNome = (u) => { const t = String(u || '').replace(/^\d+\s*-\s*/, '').replace(/^(IRF|ALF)\s*-\s*/i, '').trim(); return t.toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\bSao\b/g, 'São').replace(/\bItajai\b/g, 'Itajaí').replace(/\bParanagua\b/g, 'Paranaguá').replace(/\bIguacu\b/g, 'Iguaçu').replace(/\bDe\b/g, 'de').replace(/\bDo\b/g, 'do').replace(/\bDa\b/g, 'da'); };
window.rcUrfTipo = (u) => { const t = String(u || '').toUpperCase(); if (t.includes('AEROPORTO')) return 'Aeroporto'; if (t.includes('PORTO')) return 'Porto'; if (/\b(IRF|ALF)\b/.test(t) && /(URUGUAIANA|FOZ|BORJA|CORUMB|JAGUAR|PONTA PORA|CHU[IÍ]|SANTANA DO LIVRAMENTO|DIONISIO|GUAIRA|PACARAIMA|ASSIS BRASIL|TABATINGA)/.test(t)) return 'Fronteira'; return 'Recinto interior'; };
window.RC_VIA = { MARITIMA: 'Marítimo', AEREA: 'Aéreo', RODOVIARIA: 'Rodoviário', FERROVIARIA: 'Ferroviário', 'ENTRADA/SAIDA FICTA': 'Entrada ficta', 'MEIOS PROPRIOS': 'Meios próprios', COURIER: 'Courier', POSTAL: 'Postal', FLUVIAL: 'Fluvial', LACUSTRE: 'Lacustre' };

dash.calc('geo_cidades', {
  title: 'Importação por município (mapa)',
  description: 'Valor por município no contexto de filtros, com as coordenadas da sede (dimensão de municípios), sem aplicar região e cidade (o mapa mostra todas e destaca a escolhida).',
  inputs: ['fatos', 'origem', 'cidades', 'dim_municipio'],
  fn: (fatos, origem, cidades, dim) => {
    const p = dash.params();
    const reg = RC.regioes(cidades);
    const geo = new Map(dim.map((d) => [d.cidade, d]));
    return RC.agrupar(RC.filtrar(RC.linhas(fatos, origem, p), p, reg, ['cidade', 'regiao']), 'cidade').filter((o) => o.fob_2026 > 0 && geo.has(o.chave))
      .map((o) => { const g = geo.get(o.chave); return { cidade: o.chave, regiao: g.regiao, latitude: RC.num(g.latitude), longitude: RC.num(g.longitude), fob_2026: o.fob_2026, fob_2025: o.fob_2025, variacao: o.variacao, situacao: o.situacao }; })
      .sort((a, b) => b.fob_2026 - a.fob_2026);
  }
});

dash.calc('geo_corredores', {
  title: 'Rotas país → cidade, Brasil inteiro',
  description: 'Os 12 maiores pares país e município (Comexstat por município e país, jan a out 2026), no estado escolhido em Rotas internacionais (ou Brasil inteiro), no fluxo do topo e nos filtros de setor e país. Cidades com menos de US$ 2 mi no ano ficam fora (entram somadas na região na base).',
  inputs: ['br_paises', 'br_mun'],
  fn: (bp, mun) => {
    const p = dash.params(); const fx = p.fluxo === 'exp' ? 'exp' : 'imp'; const uf = p.rt_dest && p.rt_dest !== 'BR' ? p.rt_dest : null;
    const SK = { Automotivo: 'A', Consumo: 'C', Farmacêutico: 'F', 'Hi tech': 'H', Industrial: 'I', Outros: 'O' }; const st = p.setor ? SK[p.setor] : null;
    const M = new Map((mun || []).map((r) => [String(r.ibge), r]));
    const rows = (bp || []).filter((r) => r.fluxo === fx && (!st || r.setor === st) && (!uf || r.uf === uf || (r.ibge && (M.get(String(r.ibge)) || {}).uf === uf)));
    const tot = rows.reduce((s, r) => s + (+r.fob_a || 0), 0);
    const g = new Map();
    rows.forEach((r) => { if (!r.ibge || r.pais === 'Outros' || (p.pais && r.pais !== p.pais)) return; const k = r.pais + '|' + r.ibge; const o = g.get(k) || { pais: r.pais, ibge: String(r.ibge), a: 0, b: 0 }; o.a += +r.fob_a || 0; o.b += +r.fob_b || 0; g.set(k, o); });
    return [...g.values()].filter((o) => o.a > 0).sort((x, y) => y.a - x.a).slice(0, 12).map((o) => { const m = M.get(o.ibge) || {}; return { pais: o.pais, ibge: o.ibge, cidade: (m.nome || o.ibge) + '/' + (m.uf || ''), uf: m.uf, fob_2026: o.a, participacao: RC.share(o.a, tot), variacao: o.b > 0 ? RC.variacao(o.a, o.b) : null, situacao: o.b > 0 ? '' : 'novo' }; });
  }
});

dash.calc('geo_logistica', {
  title: 'Por onde a carga entra (modal e URF)',
  description: 'Importação por modal e por unidade da Receita onde a carga foi desembaraçada (porto, aeroporto, fronteira ou recinto interior), Brasil inteiro ou no estado escolhido em Rotas internacionais (estado do importador), no setor escolhido. Base estadual do Comexstat: cidade, país e produto não se aplicam aqui.',
  inputs: ['logistica_br'],
  fn: (log) => {
    const p = dash.params();
    if ((p.fluxo || 'imp') !== 'imp') return [];
    const uf = p.rt_dest && p.rt_dest !== 'BR' ? p.rt_dest : null;
    const rows = log.filter((r) => (!uf || r.uf === uf) && (!p.setor || r.setor === p.setor)).map((r) => ({ via: r.via, urf: r.urf, fob_2026: RC.num(r.fob_2026) || 0, fob_2025: RC.num(r.fob_2025) || 0, kg_2026: RC.kg(r.kg_2026, r.fob_2026), kg_2025: RC.kg(r.kg_2025, r.fob_2025) }));
    const tot = rows.reduce((s, r) => s + r.fob_2026, 0);
    const vias = RC.agrupar(rows, 'via').filter((o) => o.fob_2026 > 0).sort((a, b) => b.fob_2026 - a.fob_2026).map((o) => ({ tipo: 'via', chave: o.chave, nome: RC_VIA[o.chave] || o.chave, fob_2026: o.fob_2026, participacao: RC.share(o.fob_2026, tot), variacao: o.variacao, kg_2026: o.kg_2026 }));
    const urfs = RC.agrupar(rows, 'urf').filter((o) => o.fob_2026 > 0).sort((a, b) => b.fob_2026 - a.fob_2026).slice(0, 10).map((o) => ({ tipo: 'urf', chave: o.chave, nome: rcUrfNome(o.chave), classe: rcUrfTipo(o.chave), fob_2026: o.fob_2026, participacao: RC.share(o.fob_2026, tot), variacao: o.variacao, kg_2026: o.kg_2026 }));
    const out = [...vias, ...urfs];
    if (uf === 'SP') { const fora = RC.agrupar(rows.filter((r) => !/^08/.test(String(r.urf))), 'urf').reduce((s, o) => s + o.fob_2026, 0); out.push({ tipo: 'resumo', chave: 'fora_sp', nome: 'Desembaraço fora da 8ª Região Fiscal (SP)', fob_2026: fora, participacao: RC.share(fora, tot) }); }
    return out;
  }
});

dash.draw('geo_mapa', (el) => {
  el.replaceChildren();
  const G = dash.data('geo_cidades'); if (G.status !== 'ok' || !G.data.length) return;
  const p = dash.params();
  const W = 900, H = 520;
  const pts = G.data.filter((d) => d.latitude != null && d.longitude != null);
  const proj = d3.geoMercator().fitExtent([[16, 16], [W - 16, H - 16]], { type: 'MultiPoint', coordinates: pts.map((d) => [d.longitude, d.latitude]) });
  const r = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.fob_2026) || 1]).range([2, 38]);
  const cor = (d) => d.situacao === 'novo' ? '#38bdf8' : d.variacao == null ? '#94a3b8' : d.variacao >= 0 ? '#2563eb' : '#f0884f';
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('preserveAspectRatio', 'xMidYMid meet').style('width', '100%').style('height', 'auto').style('display', 'block').attr('role', 'img').attr('aria-label', 'Mapa de SP com a importação por município');
  svg.append('rect').attr('width', W).attr('height', H).attr('rx', 12).attr('fill', '#f6f8fc');
  const tip = d3.select(el).append('div').attr('class', 'rc-tip').style('opacity', 0);
  svg.append('g').selectAll('circle').data([...pts].sort((a, b) => b.fob_2026 - a.fob_2026)).join('circle')
    .attr('cx', (d) => proj([d.longitude, d.latitude])[0]).attr('cy', (d) => proj([d.longitude, d.latitude])[1]).attr('r', (d) => r(d.fob_2026))
    .attr('fill', cor).attr('fill-opacity', (d) => (p.regiao && d.regiao !== p.regiao) ? 0.15 : 0.55)
    .attr('stroke', (d) => d.cidade === p.cidade ? '#0b1b34' : '#fff').attr('stroke-width', (d) => d.cidade === p.cidade ? 2.5 : 0.8)
    .style('cursor', 'pointer')
    .on('mousemove', (ev, d) => { const [x, y] = d3.pointer(ev, el); tip.style('opacity', 1).style('left', Math.min(x + 12, (el.clientWidth || W) - 200) + 'px').style('top', (y + 12) + 'px').html(''); tip.append('b').text(d.cidade); tip.append('div').text(rcUSD(d.fob_2026) + ' · ' + (d.situacao === 'novo' ? 'novo em 2026' : rcPct(d.variacao))); tip.append('div').text(d.regiao || ''); })
    .on('mouseleave', () => tip.style('opacity', 0))
    .on('click', (ev, d) => dash.setParams({ cidade: p.cidade === d.cidade ? null : d.cidade }));
  const top = pts.slice(0, 6);
  svg.append('g').selectAll('text').data(top).join('text').attr('x', (d) => proj([d.longitude, d.latitude])[0] + r(d.fob_2026) + 3).attr('y', (d) => proj([d.longitude, d.latitude])[1] + 4).text((d) => d.cidade).attr('font-size', 15).attr('font-family', 'inherit').attr('font-weight', 600).attr('fill', '#0b1220').attr('paint-order', 'stroke').attr('stroke', '#f6f8fc').attr('stroke-width', 3).style('pointer-events', 'none');
  const leg = d3.select(el).append('div').attr('class', 'rc-legend');
  [['#2563eb', 'cresceu'], ['#f0884f', 'caiu'], ['#38bdf8', 'novo em 2026']].forEach(([c, t]) => { const s = leg.append('span'); s.append('i').attr('class', 'rc-key').style('background', c).style('height', '8px').style('width', '8px').style('border-radius', '50%'); s.append('span').text(t); });
  leg.append('span').text('· tamanho = valor importado · toque numa cidade para filtrar');
});

dash.draw('geo_rotas', (el) => {
  el.replaceChildren();
  const g = dash.data('geo_corredores');
  if (g.status !== 'ok') return;
  if (!g.data.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = (dash.params().fluxo || 'imp') === 'exp' ? 'Rotas por país de origem só existem na importação.' : 'Sem rotas neste filtro.'; el.append(t); return; }
  const w = document.createElement('div'); w.className = 'rc-tablewrap';
  const t = document.createElement('table'); t.className = 'rc-table'; t.dataset.source = 'geo_corredores';
  const th = t.createTHead().insertRow(); ['#', 'Rota', 'Valor 2026', 'Do recorte', 'vs 2025'].forEach((x, j) => { const c = document.createElement('th'); c.textContent = x; if (j >= 2) c.className = 'num'; if (j === 0) c.className = 'rk'; if (j === 3) c.classList.add('rc-hide-sm'); th.append(c); });
  const tb = t.createTBody();
  g.data.forEach((r, i) => {
    const tr = tb.insertRow(); tr.className = 'rc-click'; tr.addEventListener('click', () => { if (window.rcCiAbrir) rcCiAbrir(r.ibge, { pais: r.pais }); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    const rk = tr.insertCell(); rk.className = 'rk'; rk.textContent = String(i + 1);
    const c = tr.insertCell(); const b = document.createElement('b'); b.textContent = r.pais; c.append(b, ' → ' + r.cidade);
    const v = tr.insertCell(); v.className = 'num'; v.textContent = rcUSD(r.fob_2026); v.dataset.source = 'geo_corredores'; v.dataset.field = 'fob_2026'; v.dataset.row = String(i);
    const s = tr.insertCell(); s.className = 'num rc-hide-sm'; s.textContent = r.participacao == null ? '—' : RC_FMT.format(',.1f')(r.participacao * 100) + '%';
    const d = tr.insertCell(); d.className = 'num'; d.textContent = r.situacao === 'novo' ? 'novo' : rcPct(r.variacao); if (r.variacao != null) d.classList.add(r.variacao >= 0 ? 'rc-good' : 'rc-bad');
  });
  w.append(t); el.append(w);
});

dash.draw('geo_portas', (el) => {
  el.replaceChildren();
  const g = dash.data('geo_logistica');
  if (g.status !== 'ok') return;
  if (!g.data.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Disponível na importação.'; el.append(t); return; }
  const vias = g.data.filter((r) => r.tipo === 'via'), urfs = g.data.filter((r) => r.tipo === 'urf'), fora = g.data.find((r) => r.tipo === 'resumo');
  const barras = document.createElement('div'); barras.className = 'rc-geo-vias';
  vias.filter((v) => (v.participacao || 0) >= 0.005).forEach((v) => {
    const d = document.createElement('div'); d.className = 'rc-geo-via';
    const top = document.createElement('div'); top.className = 'rc-mi-topo'; const n = document.createElement('span'); n.textContent = v.nome; const b = document.createElement('b'); b.textContent = RC_FMT.format(',.0f')((v.participacao || 0) * 100) + '% · ' + rcUSD(v.fob_2026); top.append(n, b);
    const bar = document.createElement('div'); bar.className = 'rc-mi-barra'; const i = document.createElement('i'); i.style.width = Math.max(2, Math.round(100 * (v.participacao || 0))) + '%'; bar.append(i);
    const sub = document.createElement('div'); sub.className = 'rc-mi-sub'; const a = document.createElement('span'); a.textContent = v.kg_2026 == null ? 'peso não informado' : rcKg(v.kg_2026); const c = document.createElement('span'); c.textContent = rcPct(v.variacao); if (v.variacao != null) c.className = v.variacao >= 0 ? 'rc-good' : 'rc-bad'; sub.append(a, c);
    d.append(top, bar, sub); barras.append(d);
  });
  el.append(barras);
  const w = document.createElement('div'); w.className = 'rc-tablewrap';
  const t = document.createElement('table'); t.className = 'rc-table'; t.dataset.source = 'geo_logistica';
  const th = t.createTHead().insertRow(); ['#', 'Onde foi desembaraçada', 'Tipo', 'Valor 2026', 'Do total', 'vs 2025'].forEach((x, j) => { const c = document.createElement('th'); c.textContent = x; if (j >= 3) c.className = 'num'; if (j === 0) c.className = 'rk'; if (j === 2 || j === 4) c.classList.add('rc-hide-sm'); th.append(c); });
  const tb = t.createTBody();
  urfs.forEach((r, i) => {
    const tr = tb.insertRow();
    const rk = tr.insertCell(); rk.className = 'rk'; rk.textContent = String(i + 1);
    tr.insertCell().textContent = r.nome;
    const ty = tr.insertCell(); ty.className = 'muted rc-hide-sm'; ty.textContent = r.classe;
    const v = tr.insertCell(); v.className = 'num'; v.textContent = rcUSD(r.fob_2026);
    const s = tr.insertCell(); s.className = 'num rc-hide-sm'; s.textContent = r.participacao == null ? '—' : RC_FMT.format(',.1f')(r.participacao * 100) + '%';
    const d = tr.insertCell(); d.className = 'num'; d.textContent = rcPct(r.variacao); if (r.variacao != null) d.classList.add(r.variacao >= 0 ? 'rc-good' : 'rc-bad');
  });
  w.append(t); el.append(w);
  const ul = document.createElement('ul'); ul.className = 'rc-an-lista';
  const li = (x) => { const e = document.createElement('li'); e.textContent = x; ul.append(e); };
  const mar = vias.find((v) => v.chave === 'MARITIMA'), aer = vias.find((v) => v.chave === 'AEREA');
  if (mar && aer) li('Marítimo ' + RC_FMT.format(',.0f')((mar.participacao || 0) * 100) + '% e aéreo ' + RC_FMT.format(',.0f')((aer.participacao || 0) * 100) + '% do valor. ' + ((aer.participacao || 0) > 0.35 ? 'Peso alto do aéreo: carga de valor alto ou urgente, terreno para aéreo consolidado e soluções time critical.' : 'Predomínio marítimo: FCL e LCL, com Santos como porta principal.'));
  if (dash.params().rt_dest === 'SP') li('"São Paulo" na lista é a Alfândega de São Paulo: cargas desembaraçadas em recintos do interior (portos secos), depois de chegar por Santos ou por aeroporto. Em geral indica trânsito aduaneiro (DTA) até o recinto, boa oportunidade para quem oferece transporte e desembaraço no interior.');
  if (fora && fora.participacao != null) li(RC_FMT.format(',.1f')(fora.participacao * 100) + '% do valor das importadoras paulistas foi desembaraçado fora da 8ª Região Fiscal (fronteiras do Sul, Paraná, Santa Catarina, Rio). Empresas que usam benefício de outro estado normalmente importam pela filial de lá, e esse volume conta para o outro estado, não para SP.');
  /* notas da tabela ocultas */
});

dash.draw('chips_geo', (el) => {
  el.replaceChildren();
  const p = dash.params();
  const itens = [p.setor, p.pais ? (p.fluxo === 'exp' ? 'Destino: ' : 'Origem: ') + p.pais : null].filter(Boolean);
  if (!itens.length) return;
  const box = document.createElement('div'); box.className = 'rc-chips rc-geo-filtros';
  const lab = document.createElement('span'); lab.textContent = 'Filtrando por: ' + itens.join(' · '); box.append(lab);
  const c = document.createElement('button'); c.type = 'button'; c.className = 'rc-btn'; c.textContent = 'Limpar'; c.addEventListener('click', () => dash.setParams({ setor: null, pais: null })); box.append(c);
  el.append(box);
});

dash.draw('geo_rotas_rec', (el) => {
  const p = dash.params(); const uf = p.rt_dest && p.rt_dest !== 'BR' ? (window.RT_UF ? RT_UF[p.rt_dest] : p.rt_dest) : null;
  el.textContent = 'Maiores pares país e município' + (uf ? ' em ' + uf : ', Brasil inteiro') + '. Toque para abrir a cidade.';
});

dash.draw('geo_portas_rec', (el) => {
  const p = dash.params(); const uf = p.rt_dest && p.rt_dest !== 'BR' ? (window.RT_UF ? RT_UF[p.rt_dest] : p.rt_dest) : null;
  el.textContent = 'Modal e URF de desembaraço da importação' + (uf ? ' das empresas de ' + uf : ', Brasil inteiro') + (p.setor ? ', ' + p.setor.toLowerCase() : '') + ' · base estadual';
});
