/* Radar Comercial · Briefing de comex da conta (aba "Comex e roteiro")
   Com uma unidade escolhida no mapa: o que ela faz, o que compra, o que a cidade importa nesses produtos,
   mercado dos insumos, onde entrar no frete e perguntas para a reunião.
   Sem unidade escolhida: uma linha por unidade do grupo e um resumo de como o grupo compra frete.
   Regra: perfil da atividade (CNAE) é hipótese; números do Comexstat são dado, mas da cidade ou do Brasil, nunca da empresa. */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n = (v) => +v || 0;
  const MERCOSUL = new Set(['Argentina', 'Uruguai', 'Paraguai', 'Chile', 'Bolívia']);
  const VIA = { MARITIMA: 'Marítimo', AEREA: 'Aéreo', RODOVIARIA: 'Rodoviário' };
  const GRUPO_AEREO = new Set(['211', '212', '261', '262', '263', '265', '266', '267', '304', '325']);
  const tonel = (kg) => kg >= 1e9 ? (kg / 1e9).toFixed(1).replace('.', ',') + ' mi t' : kg >= 1e6 ? Math.round(kg / 1e3).toLocaleString('pt-BR') + ' t' : Math.round(kg / 1e3).toLocaleString('pt-BR') + ' t';
  const pct = (v) => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(0) + '%';
  const curto = (s, m) => { s = String(s || '').split(/[;(]/)[0].trim(); return s.length > m ? s.slice(0, m - 1) + '…' : s; };

  const perfilDe = (P, cnae) => {
    const c = String(cnae || '').padStart(7, '0'), g = c.slice(0, 3);
    if (P.grupos[g]) return { tipo: 'ind', g, ...P.grupos[g] };
    if (P.atacado[g]) return { tipo: 'atac', g, p: P.atacado[g] + ' (revenda)', u: ['varejo', 'indústria', 'revendas'], i: [], x: 0, q: P.atacado_q };
    return null;
  };

  dash.calc('brief', {
    title: 'Briefing de comex da conta',
    description: 'Para cada unidade do grupo: perfil típico da atividade (produtos, clientes, matérias-primas e SH4 dos insumos, por CNAE, feito pelo Radar), importação e exportação da cidade nesses SH4 (Comexstat, só SP), mercado brasileiro dos insumos por capítulo (volume, preço médio US$/kg 2026 x 2025, origens, modal), oportunidades de frete e perguntas. Perfil é hipótese; dados de cidade e Brasil não são da empresa.',
    inputs: ['conta_mapa', 'cnae_perfil', 'cnae_sh4', 'fatos', 'origem', 'rotas', 'ncm', 'pv_noticias', 'ncm8_sp'],
    fn: (rows, P, cs, fatos, origem, rotas, ncm, notic, n8) => {
      if (!rows || !rows.length || !P || !P.grupos) return [];
      const p = dash.params();
      const nomeSh4 = new Map((ncm || []).map((x) => [String(x.sh4), x.nome]));
      const prodSh4 = new Map((cs || []).map((x) => [String(x.cnae), String(x.prefixos || '').split(/\s+/).filter(Boolean)]));
      // mercado Brasil por capítulo (importação)
      const cap = new Map();
      (rotas || []).forEach((r) => {
        if (r.fluxo !== 'imp' || r.dest !== 'BR') return;
        const k = String(r.cap).padStart(2, '0'); let c = cap.get(k); if (!c) { c = { kg: 0, kg25: 0, fob: 0, fob25: 0, pais: new Map(), via: new Map() }; cap.set(k, c); }
        c.kg += n(r.kg_2026); c.kg25 += n(r.kg_2025); c.fob += n(r.fob_2026); c.fob25 += n(r.fob_2025);
        c.pais.set(r.pais, (c.pais.get(r.pais) || 0) + n(r.fob_2026)); c.via.set(r.via, (c.via.get(r.via) || 0) + n(r.fob_2026));
      });
      // SP por SH4 (mais preciso que o capítulo): volume, preço e origens do estado
      const spSh = new Map(); (n8 || []).forEach((r) => { const k = String(r.sh4); const o = spSh.get(k) || { kg: 0, kg25: 0, fob: 0, fob25: 0 }; o.kg += n(r.kg_2026); o.kg25 += n(r.kg_2025); o.fob += n(r.fob_2026); o.fob25 += n(r.fob_2025); spSh.set(k, o); });
      const spOr = new Map(); (origem || []).forEach((o) => { const k = String(o.sh4); const m = spOr.get(k) || new Map(); m.set(o.pais, (m.get(o.pais) || 0) + n(o.fob_ano_atual)); spOr.set(k, m); });
      const mercadoSP = (sh4s) => {
        const ks = sh4s.filter((k) => spSh.has(k) && spSh.get(k).fob > 0); if (!ks.length) return null;
        const t = { kg: 0, kg25: 0, fob: 0, fob25: 0 }, pais = new Map();
        ks.forEach((k) => { const o = spSh.get(k); t.kg += o.kg; t.kg25 += o.kg25; t.fob += o.fob; t.fob25 += o.fob25; (spOr.get(k) || new Map()).forEach((v, q) => pais.set(q, (pais.get(q) || 0) + v)); });
        const pt = [...pais.values()].reduce((a, b) => a + b, 0) || 1;
        const pr = t.kg > 0 ? t.fob / t.kg : null, pr25 = t.kg25 > 0 ? t.fob25 / t.kg25 : null;
        return { escopo: 'SP', sh: ks, kg: t.kg, fob: t.fob, vol: t.kg25 > 0 ? t.kg / t.kg25 - 1 : null, preco: pr, dpreco: pr && pr25 ? pr / pr25 - 1 : null, origens: [...pais.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([q, v]) => ({ pais: q, share: v / pt })) };
      };
      const mercado = (sh4s) => {
        const caps = [...new Set(sh4s.map((s) => s.slice(0, 2)))];
        const t = { kg: 0, kg25: 0, fob: 0, fob25: 0, pais: new Map(), via: new Map() };
        caps.forEach((k) => { const c = cap.get(k); if (!c) return; t.kg += c.kg; t.kg25 += c.kg25; t.fob += c.fob; t.fob25 += c.fob25; c.pais.forEach((v, q) => t.pais.set(q, (t.pais.get(q) || 0) + v)); c.via.forEach((v, q) => t.via.set(q, (t.via.get(q) || 0) + v)); });
        if (!t.fob) return null;
        const vt = [...t.via.values()].reduce((a, b) => a + b, 0) || 1;
        const pr = t.kg > 0 ? t.fob / t.kg : null, pr25 = t.kg25 > 0 ? t.fob25 / t.kg25 : null;
        const sp = mercadoSP(sh4s);
        if (sp) return { ...sp, caps, mar: (t.via.get('MARITIMA') || 0) / vt, aer: (t.via.get('AEREA') || 0) / vt, rod: (t.via.get('RODOVIARIA') || 0) / vt };
        return { escopo: 'BR', caps, kg: t.kg, fob: t.fob, vol: t.kg25 > 0 ? t.kg / t.kg25 - 1 : null, preco: pr, dpreco: pr && pr25 ? pr / pr25 - 1 : null,
          origens: [...t.pais.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([q, v]) => ({ pais: q, share: v / (t.fob || 1) })),
          mar: (t.via.get('MARITIMA') || 0) / vt, aer: (t.via.get('AEREA') || 0) / vt, rod: (t.via.get('RODOVIARIA') || 0) / vt };
      };
      const cidades = new Set(rows.map((r) => r.uf + '|' + r.cidade));
      const analisa = (u) => {
        const pf = perfilDe(P, u.cnae);
        const ins = pf ? pf.i.map(([nome, sh, imp]) => ({ nome, sh4: String(sh).split(/\s+/), imp: !!imp })) : [];
        const prods = prodSh4.get(String(u.cnae).padStart(7, '0').slice(0, 4)) || [];
        const alvo = new Set(ins.flatMap((x) => x.sh4).concat(prods));
        const sp = u.uf === 'SP', cn = rcNorm(u.cidade);
        const doSh = (sh) => ins.find((x) => x.sh4.includes(sh)) || (prods.includes(sh) ? { nome: nomeSh4.get(sh) || 'SH ' + sh, prod: true } : null);
        let imp = [], exp = [];
        if (sp && alvo.size) {
          const ag = (fl) => { const m = new Map(); (fatos || []).forEach((f) => { if (f.fluxo !== fl || rcNorm(f.cidade) !== cn || !alvo.has(String(f.sh4))) return; const k = String(f.sh4); const o = m.get(k) || { sh4: k, fob: 0, fob25: 0, kg: 0 }; o.fob += n(f.fob_2026); o.fob25 += n(f.fob_2025); o.kg += n(f.kg_2026); m.set(k, o); }); return [...m.values()].filter((x) => x.fob >= 50000).sort((a, b) => b.fob - a.fob).slice(0, 5); };
          imp = ag('imp'); exp = ag('exp');
          const og = new Map(); (origem || []).forEach((o) => { if (rcNorm(o.cidade) !== cn) return; const k = String(o.sh4); if (!imp.some((x) => x.sh4 === k)) return; const l = og.get(k) || new Map(); l.set(o.pais, (l.get(o.pais) || 0) + n(o.fob_ano_atual)); og.set(k, l); });
          imp.forEach((x) => { const l = og.get(x.sh4); const tot = l ? [...l.values()].reduce((a, b) => a + b, 0) : 0; x.origens = l ? [...l.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([q, v]) => ({ pais: q, share: tot ? v / tot : 0 })) : []; const d = doSh(x.sh4); x.nome = nomeSh4.get(x.sh4) || (d && d.nome) || 'SH ' + x.sh4; x.insumo = !!(d && !d.prod); x.var = x.fob25 > 0 ? x.fob / x.fob25 - 1 : null; x.ukg = x.kg > 0 ? x.fob / x.kg : null; });
          exp.forEach((x) => { x.nome = nomeSh4.get(x.sh4) || 'SH ' + x.sh4; x.var = x.fob25 > 0 ? x.fob / x.fob25 - 1 : null; });
        }
        const merc = ins.filter((x) => x.imp).slice(0, 4).map((x) => ({ ...x, m: mercado(x.sh4) })).filter((x) => x.m);
        // oportunidades
        const ops = [];
        const top = imp.find((x) => x.insumo) || imp[0];
        const mar = merc.find((x) => x.m.mar >= 0.5);
        if (top && top.origens && top.origens[0]) {
          const o = top.origens[0].pais, viaRod = MERCOSUL.has(o);
          ops.push({ modal: viaRod ? 'Rodoviário' : 'Marítimo', txt: 'Importação de ' + curto(top.nome, 40).toLowerCase() + ' vinda de ' + o + (viaRod ? ': rodoviário internacional pelo Mercosul' : ': FCL ou LCL até ' + u.cidade), base: 'dado', porque: u.cidade + ' importou ' + rcUSD(top.fob) + ' nesse item em 2026' });
        } else if (mar) ops.push({ modal: 'Marítimo', txt: 'Importação de ' + mar.nome.toLowerCase() + (mar.m.origens[0] ? ' (Brasil compra mais de ' + mar.m.origens.slice(0, 2).map((o) => o.pais).join(' e ') + ')' : ''), base: 'hipótese', porque: Math.round(mar.m.mar * 100) + '% da importação brasileira desses produtos chega por navio' });
        const aerI = merc.find((x) => x.m.aer >= 0.25 || (x.m.preco && x.m.preco >= 40));
        if (aerI) ops.push({ modal: 'Aéreo', txt: 'Aéreo para ' + aerI.nome.toLowerCase(), base: 'hipótese', porque: Math.round(aerI.m.aer * 100) + '% do valor importado pelo Brasil vem de avião' + (aerI.m.preco ? ' · US$ ' + aerI.m.preco.toFixed(0) + '/kg' : '') });
        else if (pf && pf.tipo === 'ind') ops.push({ modal: 'Aéreo', txt: GRUPO_AEREO.has(pf.g) ? 'Aéreo regular de componentes e insumos de alto valor' : 'Aéreo de urgência para peças de máquinas e moldes', base: 'hipótese', porque: GRUPO_AEREO.has(pf.g) ? 'atividade de alto valor por quilo' : 'linha parada por peça importada costuma virar aéreo' });
        if ((exp[0] && exp[0].fob >= 200000) || (pf && pf.x >= 2)) ops.push({ modal: 'Marítimo', txt: 'Exportação de ' + (exp[0] ? curto(exp[0].nome, 40).toLowerCase() : pf.p), base: exp[0] ? 'dado' : 'hipótese', porque: exp[0] ? u.cidade + ' exportou ' + rcUSD(exp[0].fob) + ' nesse item em 2026' : 'atividade com vocação exportadora' });
        if (cidades.size > 1) ops.push({ modal: 'Rodoviário', txt: 'Transferências entre unidades e distribuição doméstica', base: 'hipótese', porque: 'o grupo tem unidades em ' + cidades.size + ' cidades' });
        // perguntas
        const q = [];
        if (top && top.origens && top.origens[0]) q.push('A importação de ' + curto(top.nome, 36).toLowerCase() + ' em ' + u.cidade + ' vem principalmente de ' + top.origens[0].pais + '. Vocês compram de lá? Em FCL ou LCL e com qual Incoterm?');
        else if (mar) q.push('Vocês importam ' + mar.nome.toLowerCase() + '? De ' + (mar.m.origens[0] ? mar.m.origens[0].pais : 'qual origem') + ', em FCL ou LCL e com qual Incoterm?');
        (pf ? pf.q : []).forEach((x) => q.push(x));
        q.push('O frete internacional desta unidade é decidido aqui ou pela matriz?');
        return { u, pf, ins, prods, imp, exp, merc, ops: ops.slice(0, 4), q: [...new Set(q)].slice(0, 5), sp,
          relev: Math.min(2, Math.max(0, ins.filter((x) => x.imp).length - 1)) + (pf && pf.x >= 1 ? 1 : 0) + (imp.length || exp.length ? 1 : 0) + (pf && GRUPO_AEREO.has(pf.g) ? 1 : 0) };
      };
      // unidades distintas (cidade + atividade)
      const vistos = new Set(); const unid = [];
      rows.forEach((r) => { const k = r.uf + '|' + r.cidade + '|' + r.cnae; if (vistos.has(k)) return; vistos.add(k); unid.push(r); });
      const sel = p.pv_u ? rows.find((r) => r.cnpj14 === String(p.pv_u)) : null;
      return [{ modo: sel ? 'unidade' : 'grupo', sel: sel ? analisa(sel) : null, lista: sel ? [] : unid.slice(0, 40).map(analisa), total: rows.length, unicas: unid.length, cidades: cidades.size,
        multi: rows[0].origem === 'Multinacional', pais: rows[0].pais, cnpjs: new Set(rows.map((r) => r.basico)).size,
        matriz: rows.find((r) => r.principal && r.tipo === 'Matriz') || rows[0], noticias: (notic || []).slice(0, 3), opcoes: unid.map((r) => ({ id: r.cnpj14, t: r.cidade + '/' + r.uf + ' · ' + curto(r.atividade, 38) })) }];
    }
  });

  // ---------- desenho ----------
  const selo = (base) => el('span', 'rc-bf-selo rc-bf-' + (base === 'dado' ? 'dado' : 'hip'), base === 'dado' ? 'Dado' : 'Hipótese');
  const card = (titulo, base, extra) => { const c = el('section', 'rc-bf-card'); const h = el('div', 'rc-bf-h'); h.append(el('h3', null, titulo)); if (base) h.append(selo(base)); c.append(h); if (extra) c.append(el('p', 'rc-bf-nota', extra)); return c; };
  const chips = (l) => { const d = el('div', 'rc-bf-chips'); l.forEach((x) => d.append(el('span', 'rc-bf-chip', x))); return d; };
  const tabela = (cab, linhas, cls) => { const t = el('table', 'rc-bf-tab' + (cls ? ' ' + cls : '')); const tr = el('tr'); cab.forEach((c) => tr.append(el('th', null, c))); const th = el('thead'); th.append(tr); t.append(th); const tb = el('tbody'); linhas.forEach((l) => { const r = el('tr'); l.forEach((c) => { const td = el('td'); if (c instanceof Node) td.append(c); else td.textContent = c == null ? '—' : c; r.append(td); }); tb.append(r); }); t.append(tb); return t; };
  const varEl = (v) => { if (v == null || !isFinite(v)) return el('span', 'rc-bf-mute', 'novo'); const s = el('span', v >= 0 ? 'rc-bf-up' : 'rc-bf-down', (v >= 0 ? '▲ ' : '▼ ') + Math.abs(v * 100).toFixed(0) + '%'); return s; };
  const modalBar = (m) => { const d = el('div', 'rc-bf-modal'); [['mar', 'Marítimo'], ['aer', 'Aéreo'], ['rod', 'Rodoviário']].forEach(([k, t]) => { if (m[k] < 0.01) return; const i = el('i', 'rc-bf-m-' + k); i.style.width = (m[k] * 100) + '%'; i.title = t + ' ' + Math.round(m[k] * 100) + '%'; d.append(i); }); const leg = el('span', 'rc-bf-modal-l', 'Mar ' + Math.round(m.mar * 100) + '% · Aéreo ' + Math.round(m.aer * 100) + '%' + (m.rod >= 0.01 ? ' · Rod ' + Math.round(m.rod * 100) + '%' : '')); const w = el('div', 'rc-bf-modal-w'); w.append(d, leg); return w; };
  const tagModal = (m) => el('span', 'rc-bf-tag rc-bf-tag-' + m.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase(), m);

  const seletor = (d) => {
    const bar = el('div', 'rc-bf-sel');
    const todas = el('button', 'rc-btn' + (d.modo === 'grupo' ? ' rc-btn-pri' : ''), 'Todas as unidades (' + d.unicas + ')'); todas.type = 'button';
    todas.addEventListener('click', () => dash.setParams({ pv_u: null, vi: null }));
    const s = el('select', 'dash-select rc-bf-select'); s.setAttribute('aria-label', 'Escolher unidade');
    s.append(new Option(d.modo === 'grupo' ? 'Escolher uma unidade…' : 'Trocar de unidade…', ''));
    d.opcoes.forEach((o) => s.append(new Option(o.t, o.id)));
    if (d.sel) s.value = d.sel.u.cnpj14;
    s.addEventListener('change', () => { if (s.value) dash.setParams({ pv_u: s.value, vi: s.value }); });
    bar.append(todas, s); return bar;
  };

  const unidade = (box, a, d) => {
    const u = a.u, pf = a.pf;
    const topo = el('div', 'rc-bf-topo');
    topo.append(el('b', null, u.cidade + '/' + u.uf), el('span', 'rc-bf-mute', ' · ' + (u.tipo || 'unidade') + (u.desde ? ' desde ' + u.desde : '') + ' · CNPJ ' + (u.cnpj || '')));
    box.append(topo);
    const g = el('div', 'rc-bf-grid');
    // 1 o que faz
    const c1 = card('1. O que faz', 'hip', 'Pela atividade registrada (CNAE). Confirme na reunião.');
    const dl = el('dl', 'rc-bf-dl');
    const linha = (k, v) => { dl.append(el('dt', null, k)); const dd = el('dd'); if (v instanceof Node) dd.append(v); else dd.textContent = v; dl.append(dd); };
    linha('Atividade', curto(u.atividade, 90) || '—');
    if (pf) { linha(pf.tipo === 'atac' ? 'Distribui' : 'Produtos', pf.p); linha('Atende', chips(pf.u)); }
    else linha('Produtos', 'Sem perfil para esta atividade.');
    c1.append(dl); g.append(c1);
    // 2 matérias-primas
    const c2 = card(pf && pf.tipo === 'atac' ? '2. O que compra para revender' : '2. Matérias-primas', 'hip');
    if (a.ins.length) c2.append(tabela(['Insumo', 'SH4', 'Importação'], a.ins.map((x) => [x.nome, x.sh4.join(' · '), el('span', x.imp ? 'rc-bf-sim' : 'rc-bf-mute', x.imp ? 'costuma importar' : 'mais nacional')])));
    else if (a.prods.length) c2.append(el('p', null, 'Mercadorias ligadas à atividade: SH ' + a.prods.slice(0, 6).join(', ') + '.'));
    else c2.append(el('p', 'rc-bf-mute', 'Sem insumos mapeados para esta atividade.'));
    g.append(c2);
    // 3 comércio exterior
    const c3 = card('3. Comércio exterior', a.imp.length || a.exp.length ? 'dado' : null, a.sp ? 'Importação e exportação de ' + u.cidade + ' nos produtos da atividade (Comexstat, jan a out 2026). É da cidade, não só da empresa.' : null);
    if (!a.sp) c3.append(el('p', 'rc-bf-mute', 'O Comexstat abre produto por cidade só para SP na base do Radar. Para esta unidade, use o mercado dos insumos ao lado e confirme na conversa.'));
    else if (!a.imp.length && !a.exp.length) c3.append(el('p', 'rc-bf-mute', u.cidade + ' não registrou importação nem exportação relevante nesses produtos em 2026. Pode comprar via trading ou por outra unidade: pergunte.'));
    if (a.imp.length) { c3.append(el('h4', null, 'Importação')); c3.append(tabela(['Produto', 'US$ 2026', 'vs 2025', 'Origem'], a.imp.map((x) => [curto(x.nome, 38) + (x.insumo ? '' : ' *'), rcUSD(x.fob), varEl(x.var), x.origens.map((o) => o.pais + ' ' + Math.round(o.share * 100) + '%').join(' · ') || '—']))); if (a.imp.some((x) => !x.insumo)) c3.append(el('p', 'rc-bf-nota', '* produto da própria atividade (pode ser revenda ou concorrente importado).')); }
    if (a.exp.length) { c3.append(el('h4', null, 'Exportação')); c3.append(tabela(['Produto', 'US$ 2026', 'vs 2025'], a.exp.map((x) => [curto(x.nome, 38), rcUSD(x.fob), varEl(x.var)]))); }
    g.append(c3);
    // 4 inteligência de mercado
    const c4 = card('4. Mercado dos insumos', a.merc.length ? 'dado' : null, 'Comexstat, jan a out 2026 x 2025: por SH4 no estado de SP quando houver, senão por capítulo no Brasil. Modal sempre do Brasil, por capítulo.');
    if (a.merc.length) {
      a.merc.forEach((x) => {
        const it = el('div', 'rc-bf-mi');
        const h = el('div', 'rc-bf-mi-h'); h.append(el('b', null, x.nome), el('span', 'rc-bf-mute', x.m.escopo === 'SP' ? ' importação de SP · SH ' + x.m.sh.join(', ') : ' importação do Brasil · cap. ' + x.m.caps.join(', ')));
        const kp = el('div', 'rc-bf-mi-k');
        const k = (r, v, s) => { const d = el('span'); d.append(el('small', null, r), v instanceof Node ? v : el('b', null, v)); if (s) d.append(s); kp.append(d); };
        k(x.m.escopo === 'SP' ? 'Volume SP' : 'Volume Brasil', tonel(x.m.kg), x.m.vol != null ? varEl(x.m.vol) : null);
        k('Preço médio', x.m.preco ? 'US$ ' + x.m.preco.toFixed(x.m.preco < 10 ? 2 : 0).replace('.', ',') + '/kg' : '—', x.m.dpreco != null ? varEl(x.m.dpreco) : null);
        k('Origens', x.m.origens.map((o) => o.pais).join(', '));
        it.append(h, kp, modalBar(x.m)); c4.append(it);
      });
    } else c4.append(el('p', 'rc-bf-mute', 'Sem insumo importável mapeado para esta atividade.'));
    if (d.noticias.length) { c4.append(el('h4', null, 'Notícias que tocam a conta')); const ul = el('ul', 'rc-bf-news'); d.noticias.forEach((nt) => { const li = el('li'); const a2 = el('a', null, nt.titulo); if (nt.link) { a2.href = nt.link; a2.target = '_blank'; a2.rel = 'noopener'; } li.append(a2, el('span', 'rc-bf-mute', ' · ' + String(nt.data || '').split('-').reverse().join('/'))); ul.append(li); }); c4.append(ul); }
    g.append(c4);
    box.append(g);
    // 5 oportunidades + 6 perguntas
    const g2 = el('div', 'rc-bf-grid');
    const c5 = card('5. Onde entrar no frete');
    if (a.ops.length) { const ul = el('ul', 'rc-bf-ops'); a.ops.forEach((o) => { const li = el('li'); const t = el('div'); t.append(tagModal(o.modal), el('b', null, o.txt), selo(o.base)); li.append(t, el('span', 'rc-bf-mute', o.porque)); ul.append(li); }); c5.append(ul); }
    else c5.append(el('p', 'rc-bf-mute', 'Sem sinal claro. Use as perguntas para descobrir.'));
    g2.append(c5);
    const c6 = card('6. Perguntas para a reunião');
    const ol = el('ol', 'rc-bf-q'); a.q.forEach((x) => ol.append(el('li', null, x))); c6.append(ol);
    const cp = el('button', 'rc-btn', 'Copiar perguntas'); cp.type = 'button';
    cp.addEventListener('click', () => { const t = a.q.map((x, i) => (i + 1) + '. ' + x).join('\n'); try { navigator.clipboard.writeText(t); cp.textContent = 'Copiado'; setTimeout(() => { cp.textContent = 'Copiar perguntas'; }, 1600); } catch (e) { /* sem clipboard */ } });
    c6.append(cp); g2.append(c6);
    box.append(g2);
  };

  const grupo = (box, d) => {
    const c = card('Unidades do grupo', 'hip', 'O que cada unidade faz e compra vem da atividade registrada (CNAE). Toque numa linha para abrir o briefing dela.');
    const nivel = (r) => { const e = el('span', 'rc-bf-rel rc-bf-rel-' + (r >= 3 ? 'a' : r >= 2 ? 'm' : 'b'), r >= 3 ? 'Alta' : r >= 2 ? 'Média' : 'Baixa'); return e; };
    const t = tabela(['Unidade', 'O que faz', 'Produtos', 'Insumos-chave', 'Comex', 'Oportunidade'], d.lista.map((a) => {
      const un = el('div'); un.append(el('b', null, a.u.cidade + '/' + a.u.uf), el('small', 'rc-bf-mute', (a.u.tipo || '').toLowerCase()));
      const op = a.ops[0]; const ope = el('div'); if (op) ope.append(tagModal(op.modal), el('span', null, ' ' + curto(op.txt, 46))); else ope.textContent = '—';
      return [un, curto(a.u.atividade, 60), a.pf ? a.pf.p : '—', a.ins.filter((x) => x.imp).slice(0, 2).map((x) => x.nome).join(' · ') || '—', nivel(a.relev), ope];
    }), 'rc-bf-tab-un');
    t.querySelectorAll('tbody tr').forEach((tr, i) => { tr.tabIndex = 0; tr.setAttribute('role', 'button'); const go = () => dash.setParams({ pv_u: d.lista[i].u.cnpj14, vi: d.lista[i].u.cnpj14 }); tr.addEventListener('click', go); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); });
    const wrap = el('div', 'rc-bf-scroll'); wrap.append(t); c.append(wrap);
    if (d.unicas > d.lista.length) c.append(el('p', 'rc-bf-nota', 'Mostrando ' + d.lista.length + ' de ' + d.unicas + ' unidades distintas.'));
    box.append(c);
    // resumo estratégico
    const g = el('div', 'rc-bf-grid');
    const mercados = new Map(); d.lista.forEach((a) => (a.pf ? a.pf.u : []).forEach((x) => mercados.set(x, (mercados.get(x) || 0) + 1)));
    const c1 = card('Estrutura e mercados', 'hip');
    const dl = el('dl', 'rc-bf-dl');
    const linha = (k, v) => { dl.append(el('dt', null, k)); const dd = el('dd'); if (v instanceof Node) dd.append(v); else dd.textContent = v; dl.append(dd); };
    const ativ = new Set(d.lista.map((a) => a.pf ? a.pf.p : a.u.atividade));
    linha('Estrutura', (d.multi ? 'Filial de grupo estrangeiro (sócio em ' + (d.pais || 'exterior') + ')' : 'Grupo de capital nacional') + ', ' + ativ.size + (ativ.size === 1 ? ' linha de atividade' : ' linhas de atividade') + ' em ' + d.cidades + (d.cidades === 1 ? ' cidade' : ' cidades'));
    linha('Mercados', chips([...mercados.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([x]) => x)));
    const fortes = d.lista.filter((a) => a.relev >= 3).map((a) => a.u.cidade);
    if (fortes.length) linha('Mais comex', [...new Set(fortes)].slice(0, 4).join(', '));
    c1.append(dl); g.append(c1);
    const c2 = card('Como o frete deve ser comprado', 'hip');
    const ul = el('ul', 'rc-bf-lista');
    const mat = d.matriz ? d.matriz.cidade + '/' + d.matriz.uf : 'a matriz';
    if (d.multi) {
      ul.append(el('li', null, 'Frete internacional principal provavelmente em BID global ou regional, conduzido pela matriz no exterior ou por procurement LATAM, com agente nomeado.'));
      ul.append(el('li', null, 'No Brasil costumam ficar: spot e urgências, exportação, cargas fora do contrato, transferências e frete doméstico.'));
      ul.append(el('li', null, 'Descubra quem participa do BID, quando ele abre e se o Brasil pode indicar fornecedor.'));
    } else if (d.cnpjs > 1 || d.cidades > 1) {
      ul.append(el('li', null, 'Grupo nacional com várias unidades: compra de frete tende a ser centralizada em ' + mat + ' (compras ou supply chain), com cotação spot pelas unidades.'));
      ul.append(el('li', null, 'Unidades com comex próprio podem ter autonomia: confirme quem aprova.'));
    } else {
      ul.append(el('li', null, 'Unidade única: decisão de frete local, em geral entre comex, compras e diretoria.'));
    }
    c2.append(ul); g.append(c2);
    const c3 = card('Quem deve participar da decisão', 'hip');
    const pap = d.multi ? ['Comex e importação (analista, coordenador)', 'Supply chain ou logística (gerente)', 'Procurement de serviços logísticos', 'Procurement regional LATAM ou global logistics'] : ['Comex e importação (analista, coordenador)', 'Logística ou supply chain (gerente)', 'Compras ou procurement', 'Diretoria industrial ou financeira (contratos maiores)'];
    const ul3 = el('ul', 'rc-bf-lista'); pap.forEach((x) => ul3.append(el('li', null, x))); c3.append(ul3);
    const bt = el('button', 'rc-btn', 'Buscar contatos →'); bt.type = 'button'; bt.addEventListener('click', () => { if (window.rcL2Aba) rcL2Aba('contatos'); window.scrollTo({ top: 0, behavior: 'smooth' }); }); c3.append(bt);
    g.append(c3);
    const c4 = card('Notícias recentes', d.noticias.length ? 'dado' : null);
    if (d.noticias.length) { const ul4 = el('ul', 'rc-bf-news'); d.noticias.forEach((nt) => { const li = el('li'); const a2 = el('a', null, nt.titulo); if (nt.link) { a2.href = nt.link; a2.target = '_blank'; a2.rel = 'noopener'; } li.append(a2, el('span', 'rc-bf-mute', ' · ' + String(nt.data || '').split('-').reverse().join('/') + (nt.motivos ? ' · ' + curto(nt.motivos, 80) : ''))); ul4.append(li); }); c4.append(ul4); }
    else c4.append(el('p', 'rc-bf-mute', 'Nenhuma notícia da base semanal casa com esta conta.'));
    g.append(c4);
    box.append(g);
  };

  dash.draw('pv_brief', (box) => {
    box.replaceChildren(); box.className = 'rc-bf';
    const g = dash.data('brief');
    if (g.status === 'error') { box.append(el('p', 'rc-hint', 'Não foi possível montar o briefing.')); return; }
    if (g.status !== 'ok' || !g.data.length) return;
    const d = g.data[0];
    box.append(seletor(d));
    if (d.modo === 'unidade') unidade(box, d.sel, d); else grupo(box, d);
  });
})();
