/* Radar Comercial · Mapa da conta
   Topo da página da conta: o grupo inteiro de uma vez. Todas as unidades de todos os CNPJs do grupo no Brasil,
   no mapa e numa lista por CNPJ, com atividade de cada unidade, ano de abertura e quanto a cidade importa.
   Grupo = CNPJ da unidade aberta + outros CNPJs com o mesmo primeiro nome e o mesmo país de sócio estrangeiro
   (ex.: Eaton Ltda e Eaton Indústria e Comércio, ambos com sócio em Luxemburgo). */
(function () {
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const palavras = (s) => rcNorm(s).replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter((t) => t.length >= 3 && !RC_PV_STOP.has(t));
  const marcaDe = (s) => palavras(s)[0] || '';
  const nomeCurto = (s) => String(s || '').replace(/\s+(LTDA\.?|LIMITADA|S\/A|S\.A\.?|SA|EIRELI|ME|EPP)\s*$/i, '').trim();
  const semUF = (c) => String(c || '').replace(/\/[A-Z]{2}$/, '');
  const titulo = (s) => (window.rcTitulo ? rcTitulo(s) : s);
  let rcMarcaFreq = null;

  dash.calc('conta_mapa', {
    title: 'Mapa da conta',
    description: 'Todas as unidades do grupo da conta aberta: o CNPJ da unidade escolhida e os outros CNPJs com o mesmo primeiro nome e o mesmo país de sócio estrangeiro. Uma linha por unidade, com cidade, UF, matriz ou filial, atividade principal, ano de abertura, coordenadas da cidade e importação da cidade no último ano do Comexstat.',
    inputs: ['pv_unidade', 'empresas', 'fabricas_br', 'cnaes', 'fabricas_cnaes', 'macro_cidades'],
    fn: (pu, empresas, fab, cnaes, fabCn, cid) => {
      const u = pu[0]; if (!u) return [];
      const todas = rcEmpBR(empresas, fab);
      const raiz = String(u.cnpj).replace(/\D/g, '').slice(0, 8);
      const marca = marcaDe(u.razao_social), pais = u.pais_socio || '';
      const raizes = new Set([raiz]);
      const meus = new Set(palavras(u.razao_social));
      // mesmo grupo: mesmo país de sócio estrangeiro e o primeiro nome de um aparece no nome do outro (Robert Bosch e Bosch Rexroth)
      // Grupo por marca (forte): mesmo país de sócio; ou os dois com sócio estrangeiro e a mesma marca (a holding muda de país);
      // ou as duas primeiras palavras iguais (JOHN DEERE, GE VERNOVA, PROCTER GAMBLE). Fraco: só a primeira palavra igual,
      // marca rara e capital de R$ 10 mi ou mais: entra com aviso para confirmar. Revendas com a marca no meio do nome (DISTRIBUIDORA CUMMINS) não entram.
      const cru = (t) => rcNorm(t).replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
      if (!rcMarcaFreq || rcMarcaFreq.a !== todas) {
        const f = new Map(), q = new Map(), cap = new Map(), vis = new Set();
        todas.forEach((e) => { const b = String(e.cnpj).replace(/\D/g, '').slice(0, 8); cap.set(b, Math.max(cap.get(b) || 0, +e.capital_social || 0)); if (vis.has(b)) return; vis.add(b); const c = cru(e.razao_social); if (c[0]) f.set(c[0], (f.get(c[0]) || 0) + 1); new Set(c).forEach((t) => q.set(t, (q.get(t) || 0) + 1)); });
        rcMarcaFreq = { a: todas, f, q, cap };
      }
      const F = (t) => rcMarcaFreq.f.get(t) || 0, Q = (t) => rcMarcaFreq.q.get(t) || 0;
      // marca = palavra rara na base inteira (BOSCH, CARGILL); palavras comuns (SISTEMAS, ENERGY, EQUIPAMENTOS) não ligam empresas
      const ehMarca = (t) => !!t && t.length >= 3 && !RC_PV_STOP.has(t) && Q(t) <= 30;
      const ru = cru(u.razao_social), mult = u.capital_origem === 'Multinacional';
      const liga = new Map([[raiz, 2]]);
      if (marca && ru.length) todas.forEach((e) => {
        const b = String(e.cnpj).replace(/\D/g, '').slice(0, 8); if (liga.get(b) === 2) return;
        const w = palavras(e.razao_social), re = cru(e.razao_social); if (!w.length || !re.length) return;
        let n = 0;
        const bate = (w[0] === marca && ehMarca(marca)) || (meus.has(w[0]) && ehMarca(w[0])) || (w.includes(marca) && ehMarca(marca));
        if (pais && e.pais_socio === pais && bate) n = 2;
        else if (mult && e.capital_origem === 'Multinacional' && ehMarca(re[0]) && w[0] === re[0] && (re[0] === ru[0] || ru.includes(re[0]))) n = 2;
        else if (ru.length > 1 && re.length > 1 && ru[0] === re[0] && ru[1] === re[1] && !RC_PV_STOP.has(ru[0]) && (ru[0] + ru[1]).length >= 6 && F(ru[0]) <= 25) n = 2;
        else if (re[0] === ru[0] && ru[0] === marca && marca.length >= 4 && Q(marca) <= 12 && (rcMarcaFreq.cap.get(b) || 0) >= 1e7) n = 1;
        if (n) { raizes.add(b); liga.set(b, Math.max(liga.get(b) || 0, n)); }
      });
      const nomeCn = new Map(fabCn.concat(cnaes).map((c) => [String(c.cnae), c.descricao]));
      const col = cid.length ? Object.keys(cid[0]).filter((k) => /^imp_\d{4}$/.test(k)).sort().pop() : null;
      const geo = new Map(cid.map((c) => [c.uf + '|' + rcNorm(c.cidade), c]));
      const alvo = String(u.cnpj).replace(/\D/g, '');
      return todas.filter((e) => raizes.has(String(e.cnpj).replace(/\D/g, '').slice(0, 8))).map((e) => {
        const c14 = String(e.cnpj).replace(/\D/g, ''), b = c14.slice(0, 8), uf = e.uf || 'SP', cidade = semUF(e.cidade);
        const g = geo.get(uf + '|' + rcNorm(cidade));
        return { basico: b, cnpj: e.cnpj, cnpj14: c14, razao: titulo(e.razao_social), fantasia: e.nome_fantasia || '', tipo: e.tipo || '', cidade, uf,
          atividade: (nomeCn.get(String(e.cnae)) || '').split(/[;(]/)[0].trim(), cnae: e.cnae, desde: String(e.desde || '').slice(0, 4), capital: +e.capital_social || 0,
          origem: e.capital_origem || '', pais: e.pais_socio || '', lat: g ? +g.lat : null, lon: g ? +g.lon : null, imp_cidade: g && col ? +g[col] || 0 : null, ano_imp: col ? col.slice(4) : '',
          principal: b === raiz, sel: c14 === alvo, confirmar: (liga.get(b) || 2) < 2 };
      }).sort((a, b) => (b.principal - a.principal) || a.basico.localeCompare(b.basico) || ((b.tipo === 'Matriz') - (a.tipo === 'Matriz')) || a.uf.localeCompare(b.uf) || a.cidade.localeCompare(b.cidade));
    }
  });

  // tamanho da conta no Brasil: posição do grupo por capital social entre as empresas da base (SP: 5 setores; demais UFs: médias e grandes)
  dash.calc('conta_pos', {
    title: 'Tamanho da conta no Brasil',
    description: 'Posição do grupo da conta aberta por capital social entre todas as raízes de CNPJ da base do Radar no Brasil (SP: cinco setores; demais estados: fábricas, atacadistas e distribuidores de médio e grande porte) e entre as do mesmo setor. Capital social não é valor importado: a Receita e a Secex não divulgam importação por empresa.',
    inputs: ['conta_mapa', 'empresas', 'fabricas_br'],
    fn: (rows, empresas, fab) => {
      if (!rows || !rows.length) return [];
      const meus = new Set(rows.map((r) => r.basico));
      const capR = new Map(); rows.forEach((r) => capR.set(r.basico, Math.max(capR.get(r.basico) || 0, r.capital)));
      const cap = [...capR.values()].reduce((a, b) => a + b, 0);
      const mat = rows.find((r) => r.principal && r.tipo === 'Matriz') || rows[0];
      const setor = rcSetorCnae(mat.cnae);
      const outros = new Map();
      rcEmpBR(empresas, fab).forEach((e) => { const b = String(e.cnpj).replace(/\D/g, '').slice(0, 8); if (meus.has(b)) return; const c = +e.capital_social || 0; const o = outros.get(b); if (!o || c > o.c) outros.set(b, { c, s: o && o.c >= c ? o.s : rcSetorCnae(e.cnae) }); });
      let n = 1, k = 1, ns = 1, ks = 1;
      outros.forEach((o) => { n++; if (o.c > cap) k++; if (setor && o.s === setor) { ns++; if (o.c > cap) ks++; } });
      return [{ capital: cap, pos: k, total: n, top: k / n, setor: setor || '', pos_setor: setor ? ks : null, total_setor: setor ? ns : null }];
    }
  });

  dash.draw('pv_mapa', (box) => {
    box.replaceChildren();
    const g = dash.data('conta_mapa'), geo = dash.data('br_ufs');
    if (g.status !== 'ok' || !g.data.length) return;
    const rows = g.data, sec = el('section', 'rc-block rc-cm');
    const mb = dash.data('macro_br'); const ate = mb.status === 'ok' && String(mb.data.ano) === rows[0].ano_imp && mb.data.mes < 12 ? ' até ' + ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][mb.data.mes - 1] : '';
    sec.append(el('h2', 'rc-cm-t', nomeCurto(rows[0].razao)));
    // resumo da conta: o que um NAM precisa ter na cabeça antes de ligar
    const porRaiz = new Map(); rows.forEach((r) => { if (!porRaiz.has(r.basico)) porRaiz.set(r.basico, []); porRaiz.get(r.basico).push(r); });
    const ufs = new Set(rows.map((r) => r.uf)), cids = new Set(rows.map((r) => r.uf + r.cidade));
    const cap = [...porRaiz.values()].reduce((s, l) => s + Math.max(...l.map((x) => x.capital)), 0);
    const aberta = rows.find((r) => r.sel) || rows[0];
    const merc = dash.data('pv_mercado'), cart = dash.data('hj_busca_cart');
    const grid = el('div', 'rc-cm-res');
    const tile = (rot, val, sub, cls) => { const d = el('div', 'rc-cm-tile' + (cls ? ' ' + cls : '')); d.append(el('span', 'rc-cm-tile-r', rot), el('b', null, val)); if (sub) d.append(el('span', 'rc-cm-tile-s', sub)); grid.append(d); return d; };
    const multi = rows[0].origem === 'Multinacional';
    tile('Origem', multi ? 'Multinacional' : 'Nacional', multi ? 'sócio em ' + (rows[0].pais || 'exterior') + ' · frete pode vir nomeado' : 'frete decidido no Brasil', multi ? 'rc-cm-tile-multi' : '');
    tile('Presença', rows.length + (rows.length === 1 ? ' unidade' : ' unidades'), cids.size + (cids.size === 1 ? ' cidade' : ' cidades') + ' em ' + ufs.size + (ufs.size === 1 ? ' estado' : ' estados') + (porRaiz.size > 1 ? ' · ' + porRaiz.size + ' CNPJs' : ''));
    const pos = dash.data('conta_pos'); const ps = pos.status === 'ok' && pos.data[0];
    const nf = (v) => Math.round(v).toLocaleString('pt-BR');
    const topTxt = (t) => t <= 0.001 ? 'top 0,1%' : t < 0.01 ? 'top ' + (Math.ceil(t * 1000) / 10).toFixed(1).replace('.', ',') + '%' : 'top ' + Math.ceil(t * 100) + '%';
    if (ps && cap > 0) {
      const tt = tile('Tamanho no Brasil', 'nº ' + nf(ps.pos) + ' de ' + nf(ps.total), topTxt(ps.top) + ' por capital social (' + rcBRL(cap) + ')' + (ps.setor ? ' · nº ' + nf(ps.pos_setor) + ' de ' + nf(ps.total_setor) + ' em ' + ps.setor : ''), 'rc-cm-tile-pos');
      tt.title = 'Ranking por capital social entre as empresas médias e grandes da base do Radar. Importação por empresa não é pública (Receita e Secex não divulgam por CNPJ).';
    } else tile('Porte', rcBRL(cap), 'capital social' + (aberta.desde ? ' · unidade desde ' + aberta.desde : ''));
    const c0 = cart.status === 'ok' && cart.data[0];
    const l2 = !!window.RC_LAYOUT2;
    const tp = l2 ? tile('Acompanhamento', c0 ? '★ Salva' : 'Não salva', c0 ? (c0.proximo ? 'próximo: ' + c0.proximo : 'em Contas salvas') : 'toque para salvar', c0 ? 'rc-cm-tile-pipe' : 'rc-cm-tile-off')
      : tile('Pipeline', c0 ? (RC_ETAPA_NOME[c0.etapa] || c0.etapa) : 'Fora do pipeline', c0 && c0.proximo ? 'próximo: ' + c0.proximo : 'toque para abrir o pipeline', c0 ? 'rc-cm-tile-pipe' : 'rc-cm-tile-off');
    tp.tabIndex = 0; tp.setAttribute('role', 'button');
    tp.addEventListener('click', () => { if (l2) { const pu = dash.data('pv_unidade'); if (pu.status === 'ok' && pu.data[0]) { if (c0) { rcAbrir('carteira'); window.scrollTo({ top: 0, behavior: 'smooth' }); } else rcL2Salvar(pu.data[0], null); } return; } rcAbrir('carteira'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    tile('O que faz', aberta.atividade || '—', aberta.cidade + '/' + aberta.uf + ' · ' + (aberta.tipo || 'unidade'), 'rc-cm-tile-wide');
    if (merc.status === 'ok' && merc.data.length) {
      const m0 = merc.data[0];
      tile('Comex na cidade', String(m0.produto || '').split(/[;(]/)[0].trim().slice(0, 48), rcUSD(m0.fob_2026) + (m0.variacao != null && isFinite(m0.variacao) ? ' · ' + (m0.variacao >= 0 ? '▲ ' : '▼ ') + Math.abs(m0.variacao * 100).toFixed(1).replace('.', ',') + '%' : '') + (m0.top ? ' · ' + m0.top.split(',')[0] : ''), 'rc-cm-tile-wide');
    } else if (aberta.imp_cidade) tile('Comex na cidade', rcUSD(aberta.imp_cidade), 'importação total de ' + aberta.cidade + ' (' + aberta.ano_imp + ate + ')', 'rc-cm-tile-wide');
    sec.append(grid);
    const nm = nomeCurto(rows[0].razao);
    const acoes = el('div', 'rc-cm-acoes');
    const lk = (t, u) => { const a = el('a', 'rc-btn rc-cm-bt', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; acoes.append(a); };
    lk('Comex no LinkedIn', 'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent('comex ' + nm));
    lk('Site', 'https://www.google.com/search?q=' + encodeURIComponent(nm + ' site oficial'));
    lk('Notícias', 'https://news.google.com/search?q=' + encodeURIComponent('"' + nm + '"') + '&hl=pt-BR&gl=BR&ceid=BR:pt-419');
    // links externos ficam só na aba Contatos (busca de pessoas, site) e Comex e roteiro (notícias)
    const corpo = el('div', 'rc-cm-corpo'), colMapa = el('div', 'rc-cm-col-mapa'), colLista = el('div', 'rc-cm-col-lista');
    corpo.append(colMapa, colLista); sec.append(corpo); colLista.append(el('h3', 'rc-cm-lt', 'Unidades'));
    // mapa
    if (geo.status === 'ok') {
      const estreito = window.innerWidth < 700, W = estreito ? 360 : 520, H = estreito ? 380 : 440, feats = geo.data.features;
      const comUnid = feats.filter((f) => ufs.has(f.properties.uf));
      const ll = rows.filter((r) => r.lat != null);
      let alvo = { type: 'FeatureCollection', features: comUnid.length ? comUnid : feats };
      if (ll.length) { const xs = ll.map((r) => r.lon), ys = ll.map((r) => r.lat); let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const mx = Math.max(0, 4 - (x1 - x0)) / 2, my = Math.max(0, 3 - (y1 - y0)) / 2; x0 -= mx + 0.8; x1 += mx + 0.8; y0 -= my + 0.8; y1 += my + 0.8; alvo = { type: 'MultiPoint', coordinates: [[x0, y0], [x1, y1]] }; }
      const proj = d3.geoIdentity().reflectY(true).fitExtent([[24, 20], [W - 24, H - 20]], alvo);
      const path = d3.geoPath(proj);
      const wrap = el('div', 'rc-cm-mapa'); colMapa.append(wrap);
      const svg = d3.select(wrap).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'rc-cm-svg').attr('role', 'img').attr('aria-label', 'Unidades da conta no mapa');
      svg.append('g').selectAll('path').data(feats).join('path').attr('d', path).attr('class', (d) => 'rc-cm-uf' + (ufs.has(d.properties.uf) ? ' rc-cm-uf-on' : ''));
      svg.append('g').selectAll('text').data(feats.filter((d) => { const [x, y] = path.centroid(d); return x > 10 && x < W - 10 && y > 10 && y < H - 10; }))
        .join('text').attr('class', 'rc-cm-sig').attr('transform', (d) => 'translate(' + path.centroid(d) + ')').text((d) => d.properties.uf);
      const pts = []; const vistos = new Map();
      ll.forEach((r) => { const key = r.uf + r.cidade; const o = vistos.get(key); if (o) { o.n++; o.sel = o.sel || r.sel; o.matriz = o.matriz || r.tipo === 'Matriz'; o.outro = o.outro && !r.principal; o.lista.push(r); } else { const [x, y] = proj([r.lon, r.lat]); const p = { x, y, r, n: 1, sel: r.sel, matriz: r.tipo === 'Matriz', outro: !r.principal, lista: [r] }; vistos.set(key, p); pts.push(p); } });
      const tip = el('div', 'rc-cm-tip'); tip.hidden = true; wrap.append(tip);
      const mostra = (p) => {
        tip.replaceChildren(el('b', null, p.r.cidade + '/' + p.r.uf));
        p.lista.forEach((u) => tip.append(el('span', null, (u.tipo || 'Unidade') + ' · ' + u.razao.replace(/\s+(Ltda\.?|Limitada|S\/A|S\.A\.?)$/i, ''))));
        const bw = wrap.clientWidth / W; tip.style.left = Math.min(wrap.clientWidth - 200, Math.max(4, p.x * bw - 100)) + 'px'; tip.style.top = Math.max(4, p.y * bw - 14) + 'px'; tip.style.transform = 'translateY(-100%)'; tip.hidden = false;
      };
      const gp = svg.append('g');
      pts.sort((a, b) => a.sel - b.sel).forEach((p) => {
        const g = gp.append('g').attr('class', 'rc-cm-pt' + (p.outro ? ' rc-cm-pt-outro' : '')).attr('transform', `translate(${p.x},${p.y})`).attr('tabindex', 0).attr('role', 'button')
          .attr('aria-label', p.r.cidade + '/' + p.r.uf + (p.matriz ? ', matriz' : '') + (p.n > 1 ? ', ' + p.n + ' unidades' : ''));
        g.append('circle').attr('class', 'rc-cm-hit').attr('r', 16);
        if (p.sel) g.append('circle').attr('class', 'rc-cm-halo').attr('r', p.matriz ? 11 : 10);
        if (p.matriz) g.append('rect').attr('class', 'rc-cm-mk').attr('x', -6).attr('y', -6).attr('width', 12).attr('height', 12).attr('rx', 2);
        else g.append('circle').attr('class', 'rc-cm-mk').attr('r', 5.5);
        if (p.n > 1) g.append('text').attr('class', 'rc-cm-n').attr('y', 3.2).text(p.n);
        g.on('mouseenter', () => mostra(p)).on('mouseleave', () => { tip.hidden = true; }).on('focus', () => mostra(p)).on('blur', () => { tip.hidden = true; })
          .on('click', () => dash.setParams({ pv_u: p.r.cnpj14, vi: p.r.cnpj14 }))
          .on('keydown', (ev) => { if (ev.key === 'Enter') dash.setParams({ pv_u: p.r.cnpj14, vi: p.r.cnpj14 }); });
      });
      const rot = []; const larg = (t) => t.length * 6.6 + 12;
      pts.slice().sort((a, b) => (b.sel - a.sel) || (b.matriz - a.matriz)).forEach((p) => {
        if (rot.length >= 14) return; const t = p.r.cidade; const w = larg(t);
        for (const lado of (p.x > W - w - 12 ? [-1, 1] : [1, -1])) { const x0 = lado > 0 ? p.x + 11 : p.x - 11 - w, x1 = x0 + w; if (x0 < 2 || x1 > W - 2) continue; if (rot.some((o) => Math.abs(o.y - p.y) < 15 && x0 < o.x1 && x1 > o.x0)) continue; if (pts.some((q) => q !== p && Math.abs(q.y - p.y) < 8 && q.x > x0 && q.x < x1)) continue; rot.push({ p, t, lado, x0, x1, y: p.y }); return; }
      });
      svg.append('g').selectAll('text').data(rot).join('text').attr('class', (o) => 'rc-cm-rot' + (o.p.sel ? ' rc-cm-rot-sel' : '')).attr('text-anchor', (o) => (o.lado > 0 ? 'start' : 'end'))
        .attr('x', (o) => o.p.x + o.lado * 11).attr('y', (o) => o.p.y + 4).text((o) => o.t);
      const leg = el('div', 'rc-cm-leg');
      const item = (cls, t) => { const s = el('span', 'rc-cm-li'); s.append(el('i', cls), document.createTextNode(t)); leg.append(s); };
      item('rc-cm-li-mat', 'Matriz'); item('rc-cm-li-fil', 'Filial'); item('rc-cm-li-sel', 'Aberta agora');
      if (porRaiz.size > 1) item('rc-cm-li-out', 'Outro CNPJ do grupo');
      if (pts.some((p) => p.n > 1)) item('rc-cm-li-n', 'Número = unidades na cidade');
      colMapa.append(leg);
    }
    if (!colMapa.childNodes.length) corpo.classList.add('rc-cm-corpo-so');
    // lista por CNPJ
    porRaiz.forEach((lista, b) => {
      const r0 = lista[0], bloco = el('div', 'rc-cm-cnpj');
      const h = el('div', 'rc-cm-cnpj-h');
      h.append(el('b', null, r0.razao), el('span', null, b.replace(/^(\d{2})(\d{3})(\d{3})$/, '$1.$2.$3')), el('span', null, lista.length + (lista.length === 1 ? ' unidade' : ' unidades')));
      if (!r0.principal) h.append(el('span', 'rc-cm-tag' + (r0.confirmar ? ' rc-cm-tag-conf' : ''), r0.confirmar ? 'mesma marca: confirmar se é do grupo' : 'mesmo grupo, outro CNPJ'));
      bloco.append(h);
      if (!lista.some((x) => x.tipo === 'Matriz')) bloco.append(el('p', 'rc-hint', 'Matriz fora da base (atividade principal fora de indústria e atacado).'));
      const ul = el('ul', 'rc-cm-lista');
      lista.forEach((x) => {
        const li = el('li', 'rc-cm-item' + (x.sel ? ' rc-cm-item-sel' : '')); li.tabIndex = 0; li.setAttribute('role', 'button');
        const a = el('div', 'rc-cm-l1'); a.append(el('b', null, x.cidade + '/' + x.uf), el('span', 'rc-cm-tipo' + (x.tipo === 'Matriz' ? ' rc-cm-tipo-m' : ''), x.tipo || 'Unidade'));
        if (x.fantasia) a.append(el('span', 'rc-cm-fant', x.fantasia));
        const s = el('div', 'rc-cm-l2', [x.atividade, x.desde ? 'desde ' + x.desde : ''].filter(Boolean).join(' · '));
        li.append(a, s);
        const ir = () => dash.setParams({ pv_u: x.cnpj14, vi: x.cnpj14 });
        li.addEventListener('click', ir); li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
        ul.append(li);
      });
      bloco.append(ul); colLista.append(bloco);
    });
    box.append(sec);
  });
})();
