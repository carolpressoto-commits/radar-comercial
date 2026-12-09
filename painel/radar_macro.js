/* Radar Comercial · Cenário macro
   Brasil inteiro: comércio exterior (Comexstat, por estado, cidade e produto), abertura e baixa de empresas
   (cadastro de CNPJ da Receita), mapa por estado e cidade, produtos em alta e empresas prováveis importadoras.
   Parâmetros: mc_lente (comex | emp), mc_uf, mc_cid (código IBGE), mc_rank (alta | queda), mc_sh4, mc_dir (alta | queda), mc_ind (1 = só indústria), mc_ano (ano comparado com o anterior; padrão = o mais recente). */
(function () {
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const fx = () => (dash.params().fluxo === 'exp' ? 'exp' : 'imp');
  const num = (v) => { const n = +v; return isFinite(n) ? n : 0; };
  const varr = (a, b) => (b > 0 ? a / b - 1 : (a > 0 ? null : 0));
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const nomeCurto = (s) => { let t = String(s || '').split(/[;(]/)[0].trim(); if (t.length > 70) t = t.slice(0, 70).replace(/\s+\S*$/, '') + '…'; return t; };
  const mi = (v) => (window.rcMi ? rcMi(v) : rcUSD(v));
  const pctTxt = (v) => (v == null ? 'novo' : rcPct(v));
  const cor = (v, lim) => { // azul para alta, laranja para queda
    if (v == null) return 'var(--rc-mc-novo)';
    const t = Math.max(-1, Math.min(1, v / lim)); const neutro = window.rcTema && rcTema() === 'escuro' ? '#1e293b' : '#eef2f7';
    return t >= 0 ? d3.interpolateRgb(neutro, '#2f6df0')(Math.sqrt(t)) : d3.interpolateRgb(neutro, '#d9622b')(Math.sqrt(-t));
  };
  // Ano escolhido: cada ano é comparado com o anterior; o ano corrente (incompleto) com os mesmos meses do ano anterior
  const per = (M) => { const anos = (M && M.anos) || []; const a = String(dash.params().mc_ano || ''); return anos.find((x) => String(x.ano) === a) || anos[anos.length - 1] || { ano: 0, cur: '', ant: '', rot_cur: '', rot_ant: '' }; };
  const perM = () => { const m = dash.data('macro_br'); return per(m.status === 'ok' ? m.data : null); };
  document.addEventListener('rc-tema', () => dash.draw('mc_mapa'));

  dash.calc('mc_cidades', {
    title: 'Municípios do Brasil com comércio exterior e empresas',
    description: 'Um registro por município, no ano escolhido contra o anterior (o ano corrente contra os mesmos meses do ano anterior): importação e exportação (Comexstat, pelo domicílio fiscal do importador ou exportador) e estabelecimentos abertos e baixados no ano (cadastro de CNPJ, pela data de início e pela data da baixa). Ativos = situação atual. Indústria = CNAE principal 10 a 33.',
    inputs: ['macro_cidades', 'macro_br'],
    fn: (rows, m) => {
      const f = fx(), P = per(m), c = P.cur, a = P.ant;
      return rows.map((r) => {
        const v = num(r[f + '_' + c]), va = num(r[f + '_' + a]);
        const ab = num(r['ab_' + c]), bx = num(r['bx_' + c]), abi = num(r['abi_' + c]), bxi = num(r['bxi_' + c]);
        const at = num(r.ativos), ati = num(r.ativos_ind);
        return { ibge: r.ibge, cidade: r.cidade, uf: r.uf, lat: num(r.lat), lon: num(r.lon), capital: r.capital === '1',
          v, va, ganho: v - va, var: varr(v, va), imp: num(r['imp_' + c]), imp_ant: num(r['imp_' + a]), exp: num(r['exp_' + c]), exp_ant: num(r['exp_' + a]),
          ativos: at, ativos_ind: ati, ab, bx, saldo: ab - bx, abi, bxi, saldo_ind: abi - bxi,
          ab_ant: num(r['ab_' + a]), bx_ant: num(r['bx_' + a]), tem_emp: r.ativos !== '' && r.ativos != null };
      });
    }
  });

  dash.calc('mc_produtos', {
    title: 'Produtos em alta e em queda no Brasil',
    description: 'Posições SH4 com maior ganho e maior perda de valor no ano escolhido contra o anterior, no fluxo escolhido. Volume em kg e preço médio (US$ por kg) ajudam a separar alta de preço de alta de quantidade.',
    inputs: ['macro_br'],
    fn: (m) => (((m.produtos || {})[per(m).cur] || {})[fx()] || []).map((p) => {
      const pm = p.kg > 0 ? p.v / p.kg : null, pma = p.kg_ant > 0 ? p.v_ant / p.kg_ant : null;
      return { ...p, nome: (m.nomes || {})[p.sh4] || p.sh4, ganho: p.v - p.v_ant, var: varr(p.v, p.v_ant), var_kg: varr(p.kg, p.kg_ant), var_preco: pm && pma ? pm / pma - 1 : null };
    })
  });

  dash.calc('mc_produto_det', {
    title: 'Cidades e empresas prováveis do produto escolhido',
    description: 'Para o produto escolhido: as cidades que mais importam ou exportam (Comexstat) e, na importação, as empresas dessas cidades cuja atividade principal costuma importar o produto (ligação atividade e produto do Radar). Não há dado público de importação por empresa: a lista é de prováveis importadoras.',
    inputs: ['mc_produtos', 'cnae_sh4', 'empresas', 'fabricas_br', 'cnaes', 'fabricas_cnaes'],
    fn: (prods, cs, empresas, fab, cnaes, fabCn) => {
      const p = dash.params(); const dir = p.mc_dir || 'alta'; const lista = dir === 'alta' ? prods.filter((x) => x.ganho > 0) : prods.filter((x) => x.ganho < 0).sort((x, y) => x.ganho - y.ganho);
      const pr = prods.find((x) => x.sh4 === p.mc_sh4) || lista.find((x) => !x.sh4.startsWith('27')) || lista[0] || prods[0];
      if (!pr) return [];
      const cid = pr.cidades.map((c) => ({ ...c, var: varr(c.v, c.v_ant), ganho: c.v - c.v_ant }));
      let emp = [];
      if (fx() === 'imp') {
        const cnaeOk = new Set(cs.filter((c) => String(c.prefixos || '').split(/\s+/).some((t) => t && (pr.sh4.startsWith(t) || t.startsWith(pr.sh4)))).map((c) => String(c.cnae)));
        const lugar = new Set(cid.map((c) => c.uf + '|' + c.cidade));
        const nome = new Map(fabCn.concat(cnaes).map((c) => [c.cnae, c.descricao]));
        const g = new Map();
        for (const e of rcEmpBR(empresas, fab)) {
          if (!cnaeOk.has(String(e.cnae).slice(0, 4))) continue;
          const uf = e.uf || 'SP', cb = String(e.cidade).replace(/\/[A-Z]{2}$/, '');
          if (!lugar.has(uf + '|' + cb)) continue;
          const b = String(e.cnpj).replace(/\D/g, '').slice(0, 8); const o = g.get(b);
          const cap = num(e.capital_social);
          if (!o || cap > o.capital) g.set(b, { basico: b, nome: e.nome_fantasia || e.razao_social, razao: e.razao_social, cidade: cb, uf, atividade: nome.get(e.cnae) || '', capital: cap, multinacional: e.capital_origem === 'Multinacional', pais: e.pais_socio || '', unidades: (o ? o.unidades : 0) + 1 });
          else o.unidades++;
        }
        emp = [...g.values()].sort((a, b) => b.capital - a.capital).slice(0, 25);
      }
      return [{ sh4: pr.sh4, nome: pr.nome, v: pr.v, v_ant: pr.v_ant, var: pr.var, n_cidades: pr.n_cidades, cidades: cid, empresas: emp }];
    }
  });

  // Controles do topo
  dash.draw('mc_topo', (box) => {
    box.replaceChildren();
    const m = dash.data('macro_br'), p = dash.params();
    const lin = el('div', 'rc-mc-ctrl');
    const seg = el('div', 'rc-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Lente do mapa e do ranking');
    [['comex', 'Comércio exterior'], ['emp', 'Empresas']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String((p.mc_lente || 'comex') === k)); b.addEventListener('click', () => dash.setParams({ mc_lente: k === 'comex' ? null : k })); seg.append(b); });
    const lab = el('label', 'rc-mc-uf'); lab.append('Estado ');
    const sel = el('select', 'dash-select'); sel.setAttribute('aria-label', 'Estado');
    sel.append(new Option('Brasil inteiro', ''));
    if (m.status === 'ok') m.data.ufs.map((u) => u.uf).sort().forEach((u) => sel.append(new Option(u, u)));
    sel.value = p.mc_uf || '';
    sel.addEventListener('change', () => dash.setParams({ mc_uf: sel.value || null, mc_cid: null }));
    lab.append(sel);
    const labA = el('label', 'rc-mc-uf rc-mc-ano'); labA.append('Ano ');
    const selA = el('select', 'dash-select'); selA.setAttribute('aria-label', 'Ano');
    const P = m.status === 'ok' ? per(m.data) : null;
    if (m.status === 'ok') m.data.anos.slice().reverse().forEach((a) => selA.append(new Option(a.ano + (a.cur !== String(a.ano) || a.rot_cur !== String(a.ano) ? ' (até ' + a.rot_cur.replace(/^jan a /, '').replace(/ de \d+$/, '') + ')' : ''), String(a.ano))));
    if (P) selA.value = String(P.ano);
    selA.addEventListener('change', () => { const ult = m.data.anos[m.data.anos.length - 1]; dash.setParams({ mc_ano: String(ult.ano) === selA.value ? null : selA.value, mc_sh4: null, mc_cid: null }); });
    labA.append(selA);
    lin.append(seg, labA, lab);
    // legenda do período removida a pedido (dez/2026): o card abaixo já diz o período e a comparação
    box.append(lin);
  });

  // Indicadores
  dash.draw('mc_kpis', (box) => {
    const m = dash.data('macro_br'), c = dash.data('mc_cidades');
    if (m.status !== 'ok' || c.status !== 'ok') { if (!box.childNodes.length) { const s = el('div', 'rc-pulso rc-pulso-carregando'); for (let i = 0; i < 4; i++) s.append(el('div', 'rc-pulso-card')); box.append(s); } return; }
    box.replaceChildren();
    const p = dash.params(), f = fx(), M = m.data, uf = p.mc_uf;
    const g = el('div', 'rc-pulso');
    const card = (rot, extra) => { const k = el('div', 'rc-pulso-card' + (extra ? ' ' + extra : '')); k.append(el('span', 'rc-pulso-rot', rot)); g.append(k); return k; };
    const P = per(M), src = uf ? (M.ufs.find((x) => x.uf === uf) || { imp: {}, exp: {} }) : M.totais;
    const g2 = (fl, k) => num((src[fl] || {})[k]);
    const v = g2(f, P.cur), va = g2(f, P.ant), imp = g2('imp', P.cur), impa = g2('imp', P.ant), exp = g2('exp', P.cur), expa = g2('exp', P.ant);
    const lugar = uf || 'Brasil';
    const c1 = card((f === 'imp' ? 'Importação' : 'Exportação') + ' · ' + lugar, 'rc-pulso-hero');
    const n1 = el('b', 'rc-pulso-num'); c1.append(n1); rcConta(n1, v, (x) => mi(x));
    const vr = varr(v, va); c1.append(el('span', 'rc-pulso-delta ' + (vr >= 0 ? 'rc-up' : 'rc-down'), pctTxt(vr) + ' sobre ' + P.rot_ant));
    if (!uf) { const s = M.brasil[f]; rcSpark(c1, s.serie.map((x, i) => ({ fob: x, mes: s.meses[i] })).filter((d) => d.mes.startsWith(String(P.ano)))); }
    const c2 = card('Saldo comercial · ' + lugar);
    const sal = exp - imp, sala = expa - impa;
    c2.append(el('b', 'rc-pulso-num', (sal < 0 ? '−' : '') + mi(Math.abs(sal)).replace(/^US\$ /, 'US$ ')));
    c2.append(el('span', 'rc-pulso-sub', (sal >= 0 ? 'Superávit' : 'Déficit') + '. Em ' + P.rot_ant + ': ' + (sala < 0 ? '−' : '') + mi(Math.abs(sala)) + '.'));
    const rows = c.data.filter((r) => !uf || r.uf === uf);
    const temEmp = rows.some((r) => r.tem_emp);
    const soma = (k) => rows.reduce((s, r) => s + r[k], 0);
    const c3 = card('Empresas · ' + P.rot_cur);
    const c4 = card('Indústria · ' + P.rot_cur);
    if (temEmp) {
      const sd = soma('saldo'), sdAnt = soma('ab_ant') - soma('bx_ant');
      c3.append(el('b', 'rc-pulso-num ' + (sd >= 0 ? 'rc-up-num' : ''), (sd >= 0 ? '+' : '−') + rcNum(Math.abs(sd))));
      c3.append(el('span', 'rc-pulso-sub', rcNum(soma('ab')) + ' aberturas e ' + rcNum(soma('bx')) + ' baixas. Saldo em ' + P.rot_ant + ': ' + (sdAnt >= 0 ? '+' : '−') + rcNum(Math.abs(sdAnt)) + '.'));
      const si = soma('saldo_ind'), ati = soma('ativos_ind');
      c4.append(el('b', 'rc-pulso-num ' + (si >= 0 ? 'rc-up-num' : ''), (si >= 0 ? '+' : '−') + rcNum(Math.abs(si))));
      c4.append(el('span', 'rc-pulso-sub', rcNum(soma('abi')) + ' fábricas abertas e ' + rcNum(soma('bxi')) + ' baixadas; hoje são ' + rcNum(ati) + ' ativas.'));
    } else { [c3, c4].forEach((k) => k.append(el('span', 'rc-pulso-sub', 'Dados de empresas indisponíveis.'))); }
    box.append(g);
  });

  // Mapa
  dash.draw('mc_mapa', (box) => {
    const geo = dash.data('br_ufs'), c = dash.data('mc_cidades'), m = dash.data('macro_br');
    if (geo.status !== 'ok' || c.status !== 'ok' || m.status !== 'ok') { if (!box.childNodes.length) box.append(el('p', 'rc-hint', 'Carregando mapa…')); return; }
    box.replaceChildren();
    const p = dash.params(), f = fx(), lente = p.mc_lente || 'comex', uf = p.mc_uf;
    const W = 560, H = 540;
    const feats = geo.data.features;
    const alvo = uf ? { type: 'FeatureCollection', features: feats.filter((x) => x.properties.uf === uf) } : geo.data;
    const proj = d3.geoIdentity().reflectY(true).fitExtent([[10, 10], [W - 10, H - 10]], alvo);
    const path = d3.geoPath(proj);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'rc-mc-svg').attr('role', 'img')
      .attr('aria-label', 'Mapa do Brasil: estados coloridos pelo crescimento e círculos nas cidades com maior ' + (lente === 'comex' ? 'comércio exterior' : 'número de fábricas'));
    // métrica por estado
    const porUf = new Map();
    if (lente === 'comex') { const P = per(m.data); m.data.ufs.forEach((u) => porUf.set(u.uf, varr(num(u[f][P.cur]), num(u[f][P.ant])))); }
    else { const acc = {}; c.data.forEach((r) => { const o = acc[r.uf] || (acc[r.uf] = [0, 0]); o[0] += r.saldo_ind; o[1] += r.ativos_ind; }); Object.entries(acc).forEach(([k, o]) => porUf.set(k, o[1] ? o[0] / o[1] : 0)); }
    const vals = [...porUf.values()].filter((v) => v != null && isFinite(v)).map(Math.abs).sort((a, b) => a - b);
    const lim = Math.max(lente === 'comex' ? 0.08 : 0.02, vals.length ? vals[Math.floor(vals.length * 0.9)] : 0.1); // escala pelo 90º percentil
    svg.append('g').selectAll('path').data(feats).join('path')
      .attr('d', path).attr('class', (d) => 'rc-mc-uf-path' + (uf && d.properties.uf === uf ? ' rc-mc-uf-sel' : '') + (uf && d.properties.uf !== uf ? ' rc-mc-uf-fora' : ''))
      .style('fill', (d) => cor(porUf.get(d.properties.uf), lim))
      .on('click', (ev, d) => dash.setParams({ mc_uf: uf === d.properties.uf ? null : d.properties.uf, mc_cid: null }))
      .append('title').text((d) => d.properties.uf + ': ' + (lente === 'comex' ? (f === 'imp' ? 'importação ' : 'exportação ') + pctTxt(porUf.get(d.properties.uf)) + ' em ' + perM().rot_cur : 'saldo de fábricas em ' + perM().rot_cur + ' ' + (porUf.get(d.properties.uf) >= 0 ? '+' : '') + RC_FMT.format(',.1f')((porUf.get(d.properties.uf) || 0) * 100) + '% sobre as ativas'));
    // siglas
    if (!uf) svg.append('g').selectAll('text').data(feats).join('text').attr('class', 'rc-mc-uf-sig')
      .attr('transform', (d) => 'translate(' + path.centroid(d) + ')').text((d) => d.properties.uf);
    // cidades
    let cs = c.data.filter((r) => (!uf || r.uf === uf) && r.lat);
    const chave = lente === 'comex' ? 'v' : 'ativos_ind';
    cs = cs.filter((r) => r[chave] > 0).sort((a, b) => b[chave] - a[chave]).slice(0, uf ? 60 : 120);
    const rmax = d3.max(cs, (r) => r[chave]) || 1;
    const rs = d3.scaleSqrt().domain([0, rmax]).range([0, uf ? 22 : 18]);
    const g = svg.append('g');
    g.selectAll('circle').data(cs.slice().reverse()).join('circle')
      .attr('cx', (r) => proj([r.lon, r.lat])[0]).attr('cy', (r) => proj([r.lon, r.lat])[1]).attr('r', (r) => Math.max(1.8, rs(r[chave])))
      .attr('class', (r) => 'rc-mc-bolha' + (p.mc_cid === r.ibge ? ' rc-mc-bolha-sel' : ''))
      .style('fill', (r) => { const v = lente === 'comex' ? r.var : (r.ativos_ind ? r.saldo_ind / r.ativos_ind : 0); return v == null ? '#2f6df0' : v >= 0 ? '#2f6df0' : '#d9622b'; })
      .on('click', (ev, r) => { ev.stopPropagation(); dash.setParams({ mc_cid: p.mc_cid === r.ibge ? null : r.ibge }); })
      .append('title').text((r) => r.cidade + '/' + r.uf + ': ' + (lente === 'comex' ? mi(r.v) + ', ' + pctTxt(r.var) : rcNum(r.ativos_ind) + ' fábricas ativas, saldo ' + (r.saldo_ind >= 0 ? '+' : '') + rcNum(r.saldo_ind) + ' em ' + perM().rot_cur));
    // rótulos das maiores
    const rotulos = []; // evita sobreposição: só entra rótulo com distância mínima dos anteriores
    for (const r of cs) { const [x, y] = proj([r.lon, r.lat]); if (rotulos.length >= (uf ? 6 : 6)) break; if (rotulos.some((o) => Math.abs(o.y - y) < 14 && Math.abs(o.x - x) < 90)) continue; rotulos.push({ r, x, y }); }
    svg.append('g').selectAll('text').data(rotulos).join('text').attr('class', 'rc-mc-cid-rot')
      .attr('text-anchor', (o) => (o.x > W - 110 ? 'end' : 'start'))
      .attr('x', (o) => o.x + (o.x > W - 110 ? -1 : 1) * (Math.max(1.8, rs(o.r[chave])) + 3)).attr('y', (o) => o.y + 4).text((o) => o.r.cidade);
    // legenda
    const leg = el('div', 'rc-mc-leg');
    const barra = el('span', 'rc-mc-leg-barra'); leg.append(el('span', null, 'Queda'), barra, el('span', null, 'Alta'));
    leg.append(el('span', 'rc-mc-leg-nota', lente === 'comex' ? 'Estado: variação em ' + perM().rot_cur + ' contra ' + perM().rot_ant + '. Círculo: tamanho da ' + (f === 'imp' ? 'importação' : 'exportação') + ' da cidade; azul em alta, laranja em queda.' : 'Estado: saldo de fábricas abertas menos baixadas em ' + perM().rot_cur + ', sobre as ativas hoje. Círculo: fábricas ativas; azul com saldo positivo.'));
    box.append(leg);
    if (uf) { const b = el('button', 'rc-btn rc-linkbtn', '← Brasil inteiro'); b.type = 'button'; b.addEventListener('click', () => dash.setParams({ mc_uf: null, mc_cid: null })); box.append(b); }
  });

  // Ranking de cidades
  dash.draw('mc_rank', (box) => {
    const c = dash.data('mc_cidades');
    if (c.status !== 'ok') return;
    box.replaceChildren();
    const p = dash.params(), lente = p.mc_lente || 'comex', uf = p.mc_uf, dir = p.mc_rank || 'alta';
    const seg = el('div', 'rc-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Direção');
    [['alta', 'Em alta'], ['queda', 'Em queda']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(dir === k)); b.addEventListener('click', () => dash.setParams({ mc_rank: k === 'alta' ? null : k })); seg.append(b); });
    box.append(seg);
    let rows = c.data.filter((r) => !uf || r.uf === uf);
    let k, txt;
    if (lente === 'comex') { rows = rows.filter((r) => Math.max(r.v, r.va) >= (uf ? 5e6 : 20e6)); k = 'ganho'; txt = (r) => [mi(r.v), pctTxt(r.var), (r.ganho >= 0 ? '+' : '−') + mi(Math.abs(r.ganho))]; }
    else { rows = rows.filter((r) => r.tem_emp && r.ativos_ind >= 20); k = 'saldo_ind'; txt = (r) => [rcNum(r.ativos_ind) + ' ativas', (r.saldo_ind >= 0 ? '+' : '−') + rcNum(Math.abs(r.saldo_ind)) + ' fábricas', (r.ativos_ind ? (r.saldo_ind >= 0 ? '+' : '') + RC_FMT.format(',.1f')(r.saldo_ind / r.ativos_ind * 100) + '%' : '')]; }
    rows = rows.sort((a, b) => (dir === 'alta' ? b[k] - a[k] : a[k] - b[k])).filter((r) => (dir === 'alta' ? r[k] > 0 : r[k] < 0)).slice(0, 15);
    if (!rows.length) { box.append(el('p', 'rc-hint', 'Sem cidades nesse recorte.')); return; }
    const ol = el('ol', 'rc-mc-lista');
    rows.forEach((r, i) => {
      const li = el('li', 'rc-mc-item' + (p.mc_cid === r.ibge ? ' rc-mc-item-sel' : '')); li.tabIndex = 0; li.setAttribute('role', 'button');
      const [a, b, cc] = txt(r);
      const vb = el('span', 'rc-mc-var ' + ((lente === 'comex' ? r.ganho : r.saldo_ind) >= 0 ? 'rc-up' : 'rc-down'), b);
      li.append(el('span', 'rc-mc-pos', String(i + 1)), el('span', 'rc-mc-nome', r.cidade + '/' + r.uf), el('span', 'rc-mc-val', a), vb, el('span', 'rc-mc-ganho', cc));
      const ir = () => dash.setParams({ mc_cid: p.mc_cid === r.ibge ? null : r.ibge });
      li.addEventListener('click', ir); li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      ol.append(li);
      // lente Empresas: o saldo de fábricas abre, logo abaixo da cidade, quem abriu e quem fechou
      if (lente !== 'comex') {
        vb.classList.add('rc-mc-var-bt'); vb.setAttribute('role', 'button'); vb.tabIndex = 0; vb.title = 'Ver as fábricas que abriram e fecharam';
        const tg = (e) => { e.stopPropagation(); mcFabAberto = mcFabAberto === r.ibge ? null : r.ibge; dash.draw('mc_rank'); };
        vb.addEventListener('click', tg); vb.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(e); } });
        if (mcFabAberto === r.ibge) { vb.classList.add('rc-mc-var-on'); ol.append(mcFabDet(r)); }
      }
    });
    box.append(ol);
    box.append(el('p', 'rc-hint', lente === 'comex' ? 'Ordenado pelo ganho em US$, ' + perM().rot_cur + ' contra ' + perM().rot_ant + '. Valor pelo domicílio fiscal de quem importa ou exporta: matriz e centros de distribuição pesam mais que a fábrica.' : 'Saldo de estabelecimentos industriais abertos menos baixados em ' + perM().rot_cur + ' (cadastro de CNPJ).'));
  });

  // Fábricas que abriram e fecharam na cidade (lista sob o saldo do ranking, lente Empresas)
  let mcFabAberto = null;
  const ind = (cnae) => { const d = +String(cnae).slice(0, 2); return d >= 10 && d <= 33; };
  const mcFabDet = (r) => {
    const li = el('li', 'rc-mc-det'); const Y = String(perM().ano);
    const fab = dash.data('fabricas_br'), ev = dash.data('eventos');
    if (fab.status !== 'ok' || (r.uf === 'SP' && ev.status !== 'ok')) { li.append(el('p', 'rc-hint', 'Carregando as empresas…')); return li; }
    const nome = (e) => rcTitulo((String(e.nome_fantasia || '').replace(/[*\s.]/g, '') ? e.nome_fantasia : '') || e.razao_social);
    const bas = (e) => String(e.basico || e.cnpj).replace(/\D/g, '').slice(0, 8);
    let ab = [], fe = [];
    if (r.uf === 'SP') {
      ev.data.forEach((e) => { if (e.cidade !== r.cidade || !ind(e.cnae) || !String(e.data).startsWith(Y)) return; (e.evento === 'abertura' ? ab : e.evento === 'encerramento' ? fe : []).push({ n: nome(e), b: bas(e), d: e.data, t: e.tipo, cap: num(e.capital_social) }); });
    }
    if (!ab.length) fab.data.forEach((e) => { if (e.uf === r.uf && e.cidade === r.cidade && String(e.desde) === Y && ind(e.cnae)) ab.push({ n: nome(e), b: bas(e), d: '', t: e.tipo, cap: num(e.capital_social) }); });
    const ord = (x, y) => (y.d || '').localeCompare(x.d || '') || y.cap - x.cap;
    ab.sort(ord); fe.sort(ord);
    const dt = (d) => (d ? d.split('-').reverse().join('/') : Y);
    const lista = (tit, arr, cls, vazio) => {
      const w = el('div', 'rc-mc-det-col ' + cls); w.append(el('span', 'rc-sec-t', tit + (arr.length ? ' (' + rcNum(arr.length) + ')' : '')));
      if (!arr.length) { w.append(el('p', 'rc-hint', vazio)); return w; }
      const ul = el('ul', 'rc-mc-det-ul');
      arr.forEach((e, k) => {
        const it = el('li'); it.hidden = k >= 10;
        const bt = el('button', 'rc-mc-emp-bt', e.n); bt.type = 'button'; bt.title = 'Abrir o briefing da empresa';
        bt.addEventListener('click', (ev2) => { ev2.stopPropagation(); dash.setParams({ em: e.b, em_b: e.b, pv: e.b, pv_u: null }); rcAbrir('visita'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        it.append(bt, el('span', 'rc-hint', ' ' + dt(e.d) + ' · ' + (e.t || '').toLowerCase() + (e.cap ? ' · capital ' + rcUSD(e.cap).replace('US$', 'R$') : '')));
        ul.append(it);
      });
      w.append(ul);
      if (arr.length > 10) { const m = el('button', 'rc-btn rc-linkbtn', 'Ver todas (' + arr.length + ')'); m.type = 'button'; m.addEventListener('click', (e2) => { e2.stopPropagation(); ul.querySelectorAll('li').forEach((x) => { x.hidden = false; }); m.remove(); }); w.append(m); }
      return w;
    };
    const g = el('div', 'rc-mc-det-grid');
    g.append(lista('Abriram em ' + Y, ab, 'rc-mc-det-ab', 'Nenhuma fábrica de médio ou grande porte aberta na base.'),
      lista('Fecharam em ' + Y, fe, 'rc-mc-det-fe', r.uf === 'SP' ? 'Nenhum fechamento de médio ou grande porte na base.' : 'Nomes de quem fechou: por enquanto só em SP. Fora de SP o Radar tem a contagem, não a lista.'));
    li.append(g, el('p', 'rc-hint', 'Com nome: fábricas de médio e grande porte (cadastro da Receita). O saldo da linha conta todos os portes, por isso é maior que a lista.'));
    return li;
  };

  // Ficha da cidade escolhida
  dash.draw('mc_cid_det', (box) => {
    box.replaceChildren();
    const c = dash.data('mc_cidades'), fab = dash.data('fabricas_br'), emp = dash.data('empresas');
    const p = dash.params(); if (!p.mc_cid || c.status !== 'ok') return;
    const r = c.data.find((x) => x.ibge === p.mc_cid); if (!r) return;
    const sec = el('section', 'rc-block rc-mc-ficha');
    const h = el('h2', null, r.cidade + '/' + r.uf); sec.append(h);
    const kv = el('div', 'rc-mc-kv');
    const item = (rot, val, sub, up) => { const d = el('div'); d.append(el('span', 'rc-mc-kv-rot', rot), el('b', null, val)); if (sub) d.append(el('span', 'rc-mc-kv-sub ' + (up == null ? '' : up ? 'rc-up' : 'rc-down'), sub)); kv.append(d); };
    item('Importação', mi(r.imp), pctTxt(varr(r.imp, r.imp_ant)) + ' sobre ' + perM().rot_ant, r.imp >= r.imp_ant);
    item('Exportação', mi(r.exp), pctTxt(varr(r.exp, r.exp_ant)) + ' sobre ' + perM().rot_ant, r.exp >= r.exp_ant);
    if (r.tem_emp) {
      item('Empresas ativas', rcNum(r.ativos), 'saldo ' + (r.saldo >= 0 ? '+' : '−') + rcNum(Math.abs(r.saldo)) + ' em ' + perM().rot_cur, r.saldo >= 0);
      item('Fábricas ativas', rcNum(r.ativos_ind), 'saldo ' + (r.saldo_ind >= 0 ? '+' : '−') + rcNum(Math.abs(r.saldo_ind)) + ' em ' + perM().rot_cur, r.saldo_ind >= 0);
    }
    sec.append(kv);
    // maiores fábricas da cidade
    if (fab.status === 'ok') {
      const lista = new Map();
      const add = (e, cidade, uf) => { if (uf !== r.uf || cidade !== r.cidade) return; const b = String(e.cnpj).replace(/\D/g, '').slice(0, 8); const cap = num(e.capital_social); const o = lista.get(b); if (!o || cap > o.cap) lista.set(b, { b, nome: e.nome_fantasia || e.razao_social, cap, pais: e.pais_socio }); };
      fab.data.forEach((e) => add(e, e.cidade, e.uf));
      if (r.uf === 'SP' && emp.status === 'ok') emp.data.forEach((e) => add(e, e.cidade, 'SP'));
      const top = [...lista.values()].sort((a, b) => b.cap - a.cap).slice(0, 10);
      if (top.length) {
        sec.append(el('span', 'rc-sec-t', 'Maiores empresas da base na cidade'));
        const ul = el('ul', 'rc-mc-emp');
        top.forEach((e) => { const li = el('li'); const bt = el('button', 'rc-mc-emp-bt', e.nome); bt.type = 'button'; bt.title = 'Abrir o briefing da empresa'; bt.addEventListener('click', () => { dash.setParams({ em: e.b, em_b: e.b, pv: e.b, pv_u: null }); rcAbrir('visita'); window.scrollTo({ top: 0, behavior: 'smooth' }); }); li.append(bt, el('span', 'rc-hint', ' capital ' + rcUSD(e.cap).replace('US$', 'R$') + (e.pais ? ' · sócio ' + e.pais : ''))); ul.append(li); });
        sec.append(ul);
      }
    }
    const fx2 = el('button', 'rc-btn rc-linkbtn', 'Fechar'); fx2.type = 'button'; fx2.addEventListener('click', () => dash.setParams({ mc_cid: null })); sec.append(fx2);
    box.append(sec);
  });

  // Empresas: série mensal
  dash.draw('mc_emp', (box) => {
    const m = dash.data('macro_br'); if (m.status !== 'ok') return;
    box.replaceChildren();
    const P = per(m.data), Y = String(P.ano), Ya = String(P.ano - 1);
    const s = (m.data.empresas_serie || []).filter((d) => d.mes.startsWith(Y) || d.mes.startsWith(Ya)); const p = dash.params(); const ind = p.mc_ind === '1';
    if (!s.length) { box.append(el('p', 'rc-hint', 'Série de empresas indisponível.')); return; }
    const seg = el('div', 'rc-seg'); seg.setAttribute('role', 'group');
    [['', 'Todas as empresas'], ['1', 'Só indústria']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String((p.mc_ind || '') === k)); b.addEventListener('click', () => dash.setParams({ mc_ind: k || null })); seg.append(b); });
    box.append(seg);
    const ab = s.map((x) => ind ? x.aberturas_ind : x.aberturas), bx = s.map((x) => ind ? x.baixas_ind : x.baixas);
    const W = 960, H = 260, ml = 52, mr = 10, mt = 10, mb = 26;
    const x = d3.scaleBand().domain(s.map((d) => d.mes)).range([ml, W - mr]).padding(0.25);
    const y = d3.scaleLinear().domain([0, d3.max(ab.concat(bx)) * 1.1 || 1]).nice().range([H - mb, mt]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'rc-mc-serie').attr('role', 'img').attr('aria-label', 'Aberturas e baixas de ' + (ind ? 'fábricas' : 'empresas') + ' por mês no Brasil');
    svg.append('g').attr('class', 'rc-mc-eixo').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - ml - mr)).tickFormat((v) => rcAxis(v)));
    const bw = x.bandwidth() / 2;
    const gb = svg.append('g');
    s.forEach((d, i) => {
      const ant = d.mes.startsWith(Ya) ? ' rc-mc-ant' : '';
      gb.append('rect').attr('class', 'rc-mc-ab' + ant).attr('x', x(d.mes)).attr('width', bw - 1).attr('y', y(ab[i])).attr('height', y(0) - y(ab[i])).attr('rx', 2).append('title').text(MES[+d.mes.slice(4) - 1] + '/' + d.mes.slice(2, 4) + ': ' + rcNum(ab[i]) + ' aberturas');
      gb.append('rect').attr('class', 'rc-mc-bx' + ant).attr('x', x(d.mes) + bw + 1).attr('width', bw - 1).attr('y', y(bx[i])).attr('height', y(0) - y(bx[i])).attr('rx', 2).append('title').text(MES[+d.mes.slice(4) - 1] + '/' + d.mes.slice(2, 4) + ': ' + rcNum(bx[i]) + ' baixas');
    });
    svg.append('g').attr('class', 'rc-mc-eixo-x').selectAll('text').data(s.filter((d, i) => i % 3 === 0)).join('text').attr('x', (d) => x(d.mes) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').text((d) => MES[+d.mes.slice(4) - 1] + '/' + d.mes.slice(2, 4));
    const leg = el('div', 'rc-mc-leg2'); leg.append(el('span', 'rc-mc-leg-ab', 'Aberturas'), el('span', 'rc-mc-leg-bx', 'Baixas'));
    box.append(leg);
    const ultMes = Math.max(0, ...s.filter((d) => d.mes.startsWith(Y)).map((d) => +d.mes.slice(4)));
    const somaP = (arr, ano, ate) => s.reduce((t, d, i) => t + (d.mes.startsWith(ano) && +d.mes.slice(4) <= ate ? arr[i] : 0), 0);
    const abC = somaP(ab, Y, 12), bxC = somaP(bx, Y, 12), sd = abC - bxC, sda = somaP(ab, Ya, ultMes) - somaP(bx, Ya, ultMes);
    box.append(el('p', 'rc-mc-leitura', 'Em ' + P.rot_cur + ': ' + rcNum(abC) + ' aberturas e ' + rcNum(bxC) + ' baixas, saldo de ' + (sd >= 0 ? '+' : '−') + rcNum(Math.abs(sd)) + '. Em ' + P.rot_ant + ' o saldo foi ' + (sda >= 0 ? '+' : '−') + rcNum(Math.abs(sda)) + (sda ? ' (' + pctTxt(varr(sd, sda)) + ')' : '') + '. Barras claras: ' + Ya + '.'));
    box.append(el('p', 'rc-hint', ind ? 'Indústria: atividade principal na indústria de transformação (CNAE 10 a 33).' : 'Todas as empresas, incluindo MEI, que respondem pela maior parte das aberturas e das baixas (inclusive as baixas de ofício feitas pela Receita em lote). Para ler a economia produtiva, use "Só indústria".'));
  });

  // Produtos em alta
  dash.draw('mc_prod', (box) => {
    const g = dash.data('mc_produtos'); if (g.status !== 'ok') return;
    box.replaceChildren();
    const p = dash.params(), dir = p.mc_dir || 'alta';
    const seg = el('div', 'rc-seg'); seg.setAttribute('role', 'group');
    [['alta', 'Em alta'], ['queda', 'Em queda']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(dir === k)); b.addEventListener('click', () => dash.setParams({ mc_dir: k === 'alta' ? null : k, mc_sh4: null })); seg.append(b); });
    box.append(seg);
    let rows = g.data.filter((x) => (dir === 'alta' ? x.ganho > 0 : x.ganho < 0));
    rows = (dir === 'alta' ? rows.slice(0, 15) : rows.slice().sort((a, b) => a.ganho - b.ganho).slice(0, 12));
    const selSh = p.mc_sh4 || ((rows.find((x) => !x.sh4.startsWith('27')) || rows[0] || {}).sh4);
    const max = d3.max(rows, (x) => Math.abs(x.ganho)) || 1;
    const ol = el('ol', 'rc-mc-prods');
    rows.forEach((r) => {
      const li = el('li', 'rc-mc-prod' + (r.sh4 === selSh ? ' rc-mc-prod-sel' : '')); li.tabIndex = 0; li.setAttribute('role', 'button');
      const top = el('div', 'rc-mc-prod-top');
      top.append(el('span', 'rc-mc-sh', r.sh4), el('span', 'rc-mc-prod-nome', nomeCurto(r.nome)), el('span', 'rc-mc-var ' + (r.ganho >= 0 ? 'rc-up' : 'rc-down'), (r.ganho >= 0 ? '+' : '−') + mi(Math.abs(r.ganho))));
      const bar = el('div', 'rc-mc-prod-bar'); const fill = el('span', r.ganho >= 0 ? 'rc-mc-fill-up' : 'rc-mc-fill-dn'); fill.style.width = Math.max(2, Math.abs(r.ganho) / max * 100) + '%'; bar.append(fill);
      const sub = el('div', 'rc-mc-prod-sub', mi(r.v) + ' (' + pctTxt(r.var) + ') · volume ' + pctTxt(r.var_kg) + ' · preço médio ' + pctTxt(r.var_preco));
      li.append(top, bar, sub);
      const ir = () => { dash.setParams({ mc_sh4: r.sh4 }); const d = document.getElementById('mc-prod-det'); if (d && window.innerWidth < 900) setTimeout(() => d.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); };
      li.addEventListener('click', ir); li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      ol.append(li);
    });
    box.append(ol);
    if (rows.length > 8) {
      const itens = [...ol.children]; let aberto = false;
      const ajusta = () => itens.forEach((li, i) => { li.hidden = !aberto && i >= 8; });
      const mais = el('button', 'rc-btn rc-linkbtn', 'Ver todos os ' + rows.length); mais.type = 'button';
      mais.addEventListener('click', () => { aberto = !aberto; ajusta(); mais.textContent = aberto ? 'Ver menos' : 'Ver todos os ' + rows.length; });
      ajusta(); box.append(mais);
    }
    box.append(el('p', 'rc-hint', 'Valor FOB em ' + perM().rot_cur + ' contra ' + perM().rot_ant + '. Se o preço médio sobe mais que o volume, a alta é de preço, não de carga.'));
  });

  dash.draw('mc_prod_det', (box) => {
    const g = dash.data('mc_produto_det'); if (g.status !== 'ok') { if (!box.childNodes.length) box.append(el('p', 'rc-hint', 'Carregando…')); return; }
    box.replaceChildren();
    const d = g.data[0]; if (!d) return;
    box.append(el('h3', 'rc-mc-det-t', d.sh4 + ' · ' + nomeCurto(d.nome)));
    box.append(el('p', 'rc-hint', mi(d.v) + ' em ' + perM().rot_cur + ' (' + pctTxt(d.var) + '), em ' + rcNum(d.n_cidades) + ' cidades. As que mais ' + (fx() === 'imp' ? 'importam' : 'exportam') + ':'));
    const ol = el('ol', 'rc-mc-lista rc-mc-lista-curta');
    d.cidades.slice(0, 10).forEach((c, i) => { const li = el('li', 'rc-mc-item'); li.append(el('span', 'rc-mc-pos', String(i + 1)), el('span', 'rc-mc-nome', c.cidade + '/' + c.uf), el('span', 'rc-mc-val', mi(c.v)), el('span', 'rc-mc-var ' + (c.ganho >= 0 ? 'rc-up' : 'rc-down'), pctTxt(c.var))); ol.append(li); });
    box.append(ol);
    if (fx() !== 'imp') { box.append(el('p', 'rc-hint', 'Na exportação o Radar mostra só as cidades: a ligação entre produto e empresa existe para a importação.')); return; }
    box.append(el('span', 'rc-sec-t', 'Empresas prováveis nessas cidades'));
    if (!d.empresas.length) { box.append(el('p', 'rc-hint', 'Nenhuma empresa da base com atividade ligada a este produto nessas cidades. Costuma acontecer com tradings, distribuidoras e combustíveis.')); return; }
    const ul = el('ul', 'rc-mc-emp');
    d.empresas.forEach((e) => {
      const li = el('li'); const bt = el('button', 'rc-mc-emp-bt', e.nome); bt.type = 'button'; bt.title = 'Abrir o briefing da empresa';
      bt.addEventListener('click', () => { dash.setParams({ em: e.basico, em_b: e.basico, pv: e.basico, pv_u: null }); rcAbrir('visita'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      li.append(bt, el('span', 'rc-hint', ' ' + e.cidade + '/' + e.uf + ' · ' + nomeCurto(e.atividade) + (e.multinacional ? ' · sócio ' + (e.pais || 'estrangeiro') : '')));
      ul.append(li);
    });
    box.append(ul);
    box.append(el('p', 'rc-hint', 'Prováveis importadoras: a atividade principal costuma usar o produto e a empresa fica numa das cidades que mais importam. Não há dado público de importação por empresa.'));
  });
})();
