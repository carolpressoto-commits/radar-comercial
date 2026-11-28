dash.calc('cidades_opcoes', {
  title: 'Cidades com importação no filtro',
  description: 'Cidades com comércio em 2026 no contexto de filtros, sem aplicar região e cidade (são as opções desses filtros), com a região.',
  inputs: ['fatos', 'origem', 'cidades'],
  fn: (fatos, origem, cidades) => {
    const p = dash.params();
    const reg = RC.regioes(cidades);
    const rows = RC.filtrar(RC.linhas(fatos, origem, p), p, reg, ['regiao', 'cidade']).filter((r) => r.fob_2026 > 0 && reg.has(r.cidade));
    return RC.agrupar(rows, 'cidade').map((o) => ({ cidade: o.chave, regiao: reg.get(o.chave), fob_2026: o.fob_2026 })).sort((a, b) => a.cidade.localeCompare(b.cidade, 'pt'));
  }
});

dash.calc('drivers', {
  title: 'O que explica a variação',
  description: 'Cidades e produtos (SH4) que mais somaram ou tiraram da importação no filtro, jan a out 2026 contra jan a out 2025, com o motivo provável dos alertas quando houver e a participação do país de origem no total.',
  inputs: ['filtrado', 'fatos', 'cidades', 'ncm', 'alertas'],
  fn: (linhas, fatos, cidades, ncm, alertas) => {
    const p = dash.params(), fx = p.fluxo || 'imp';
    const nome = new Map(ncm.map((n) => [n.sh4, n.nome || n.descricao]));
    const m = new Map();
    for (const r of linhas) { if (r.sh4 === '0000') continue; const k = r.cidade + '|' + r.sh4; const o = m.get(k) || { cidade: r.cidade, sh4: r.sh4, setor: r.setor, fob_2026: 0, fob_2025: 0 }; o.fob_2026 += r.fob_2026; o.fob_2025 += r.fob_2025; m.set(k, o); }
    const itens = [...m.values()].map((o) => ({ ...o, produto: nome.get(o.sh4) || o.sh4, delta: o.fob_2026 - o.fob_2025, variacao: o.fob_2025 > 0 ? o.fob_2026 / o.fob_2025 - 1 : null }));
    const a = d3.sum(itens, (o) => o.fob_2026), b = d3.sum(itens, (o) => o.fob_2025), delta = a - b;
    const mot = (o) => { const x = alertas.find((al) => al.cidade === o.cidade && al.sh4 === o.sh4 && al.motivo); return x ? x.motivo : ''; };
    const sobe = itens.filter((o) => o.delta > 0).sort((x, y) => y.delta - x.delta).slice(0, 3).map((o) => ({ ...o, lado: 'alta', motivo: mot(o) }));
    const desce = itens.filter((o) => o.delta < 0).sort((x, y) => x.delta - y.delta).slice(0, 3).map((o) => ({ ...o, lado: 'queda', motivo: mot(o) }));
    const bruto = d3.sum(itens, (o) => Math.abs(o.delta)) || 1;
    const lado = itens.filter((o) => delta >= 0 ? o.delta > 0 : o.delta < 0), totLado = d3.sum(lado, (o) => Math.abs(o.delta)) || 1;
    const top3 = (delta >= 0 ? sobe : desce).reduce((s, o) => s + Math.abs(o.delta), 0);
    let share = null;
    if (p.pais && fx === 'imp') {
      const tot = RC.filtrar(RC.linhas(fatos, [], { ...p, pais: null }), p, RC.regioes(cidades), ['pais']);
      const t26 = RC.soma(tot, 'fob_2026') || 0, t25 = RC.soma(tot, 'fob_2025') || 0;
      share = { pais: p.pais, part_2026: t26 > 0 ? a / t26 : null, part_2025: t25 > 0 ? b / t25 : null, total_variacao: t25 > 0 ? t26 / t25 - 1 : null };
    }
    return [{ fob_2026: a, fob_2025: b, delta, variacao: RC.variacao(a, b), concentracao: top3 / totLado, n_lado: lado.length, giro: bruto, share, itens: [...sobe, ...desce] }];
  }
});

dash.draw('k_porque', (el) => {
  el.replaceChildren();
  const g = dash.data('drivers'); if (g.status !== 'ok' || !g.data.length) return;
  const d = g.data[0], p = dash.params();
  const h = document.createElement('h2'); h.textContent = 'Principais variações'; el.append(h);
  if (!(d.fob_2025 > 0)) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Sem base em 2025 para comparar neste filtro.'; el.append(t); return; }
  const alvo = [p.pais ? 'vinda de ' + p.pais : null, p.setor ? 'em ' + p.setor.toLowerCase() : null, p.cidade ? 'em ' + p.cidade : p.regiao ? 'na região de ' + p.regiao : null].filter(Boolean).join(' ');
  const r = document.createElement('p'); r.className = 'rc-an-resposta';
  r.textContent = 'A importação' + (alvo ? ' ' + alvo : ' do estado') + (d.delta >= 0 ? ' subiu ' : ' caiu ') + rcPct(Math.abs(d.variacao)).replace(/[▲▼] /, '') + ': ' + rcUSD(Math.abs(d.delta)) + (d.delta >= 0 ? ' a mais' : ' a menos') + ' que em jan a out 2025.';
  el.append(r);
  const ul = document.createElement('ul'); ul.className = 'rc-an-lista';
  const li = (t) => { const x = document.createElement('li'); x.textContent = t; ul.append(x); return x; };
  if (d.share && d.share.part_2026 != null && d.share.part_2025 != null) {
    const subiuPart = d.share.part_2026 > d.share.part_2025;
    li(p.pais + ' respondia por ' + RC_FMT.format(',.1f')(d.share.part_2025 * 100) + '% dessa importação em 2025 e agora responde por ' + RC_FMT.format(',.1f')(d.share.part_2026 * 100) + '%, enquanto o total ' + (d.share.total_variacao >= 0 ? 'subiu ' : 'caiu ') + RC_FMT.format(',.1f')(Math.abs(d.share.total_variacao) * 100) + '%. ' + (subiuPart ? p.pais + ' está ganhando espaço de outras origens: rota em expansão, bom momento para oferecer capacidade e agente na origem.' : 'O comprador está trocando ' + p.pais + ' por outras origens. Veja em "Cidades e produtos" quais países cresceram: é para lá que o frete está indo.'));
  }
  const conc = d.concentracao;
  const lad = d.delta >= 0 ? 'altas' : 'quedas';
  li(conc >= 0.6 ? 'Movimento concentrado: de ' + d.n_lado + ' ' + lad + ' por cidade e produto, as 3 maiores somam ' + RC_FMT.format(',.0f')(conc * 100) + '% do total das ' + lad + '. Isso costuma ser decisão de poucas empresas (projeto, fábrica nova, troca de fornecedor ou de cidade), não tendência do mercado. Vale descobrir quem está por trás.' : 'Movimento espalhado: de ' + d.n_lado + ' ' + lad + ' por cidade e produto, as 3 maiores somam só ' + RC_FMT.format(',.0f')(conc * 100) + '% do total das ' + lad + '. Isso indica tendência de mercado (demanda, câmbio, preço, frete), não um caso isolado.');
  el.append(ul);
  const bloco = (titulo, lista) => {
    if (!lista.length) return;
    const t = document.createElement('h3'); t.className = 'rc-an-sh4'; t.textContent = titulo; el.append(t);
    lista.forEach((o) => {
      const c = document.createElement('div'); c.className = 'rc-an-card';
      const pp = document.createElement('p'); const b = document.createElement('b'); b.textContent = o.cidade + ' · ' + o.produto; pp.append(b, ' (SH4 ' + o.sh4 + '): ' + (o.delta >= 0 ? '+' : '−') + rcUSD(Math.abs(o.delta)) + (o.variacao == null ? ', carga nova' : ', ' + rcPct(o.variacao)) + '. Agora ' + rcUSD(o.fob_2026) + '.'); c.append(pp);
      if (o.motivo) { const m = document.createElement('p'); m.className = 'rc-pv-sub'; m.textContent = 'Contexto: ' + o.motivo; c.append(m); }
      const ac = document.createElement('button'); ac.type = 'button'; ac.className = 'rc-btn'; ac.textContent = 'Ver empresas →';
      ac.addEventListener('click', () => { dash.setParams({ cidade: o.cidade, setor: o.setor }); rcSub('empresas'); });
      c.append(ac); el.append(c);
    });
  };
  bloco('Maiores altas', d.itens.filter((o) => o.lado === 'alta'));
  bloco('Maiores quedas', d.itens.filter((o) => o.lado === 'queda'));
  const v = document.createElement('div');
  v.className = 'rc-an-explica'; const vb = document.createElement('b'); vb.textContent = 'Na venda: ';
  v.append(vb, d.delta >= 0 ? 'quem cresce precisa de capacidade e costuma rever fornecedor de frete. Comece pelas cidades que mais somaram.' : 'queda não é só má notícia: o volume foi para outro lugar (outra origem, outra cidade ou outro modal). Pergunte ao cliente o que mudou e leve proposta de custo.');
  el.append(v);
  const f = document.createElement('p'); f.className = 'rc-pv-fonte'; f.textContent = 'Fonte: Comexstat, jan a out 2026 contra jan a out 2025. Motivo provável a partir do cadastro de CNPJ (unidades abertas e fechadas), não é confirmação da empresa.'; el.append(f);
});

dash.draw('pais_raiox', (el) => {
  el.replaceChildren();
  const p = dash.params(), sec = el.closest('section');
  const ativo = p.pais && (p.fluxo || 'imp') === 'imp';
  if (sec) sec.hidden = !ativo;
  if (!ativo) return;
  const F = dash.data('filtrado'), E = dash.data('empresas_cidade'), N = dash.data('ncm');
  if (F.status !== 'ok') return;
  const nome = N.status === 'ok' ? new Map(N.data.map((n) => [n.sh4, n.nome || n.descricao])) : new Map();
  const soma = (chave) => { const m = new Map(); F.data.forEach((r) => { const k = r[chave]; if (!k || k === '0000') return; m.set(k, (m.get(k) || 0) + r.fob_2026); }); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5); };
  const tot = d3.sum(F.data, (r) => r.fob_2026) || 1;
  const h = document.createElement('h2'); h.textContent = 'Raio-x de ' + p.pais; el.append(h);
  const lead = document.createElement('p'); lead.className = 'rc-hint'; lead.textContent = 'Quem em SP compra de ' + p.pais + (p.setor ? ' em ' + p.setor.toLowerCase() : '') + ', jan a out 2026 · Comexstat'; el.append(lead);
  const grid = document.createElement('div'); grid.className = 'rc-rx-grid';
  const col = (titulo, linhas) => { const c = document.createElement('div'); c.className = 'rc-rx-col'; const t = document.createElement('h3'); t.textContent = titulo; c.append(t); const ol = document.createElement('ol'); linhas.forEach((l) => ol.append(l)); c.append(ol); grid.append(c); };
  const item = (txt, val, fn) => { const li = document.createElement('li'); const s = document.createElement('span'); s.textContent = txt; const b = document.createElement('b'); b.textContent = val; li.append(s, b); if (fn) { li.classList.add('rc-click'); li.addEventListener('click', fn); } return li; };
  const pct = (v) => rcUSD(v) + ' · ' + RC_FMT.format(',.0f')(v / tot * 100) + '%';
  col('Regiões', soma('regiao').map(([k, v]) => item(k, pct(v), () => dash.setParams({ regiao: k, cidade: null }))));
  col('Cidades', soma('cidade').map(([k, v]) => item(k, pct(v), () => dash.setParams({ cidade: k }))));
  col('Produtos', soma('sh4').map(([k, v]) => item((nome.get(k) || k) + ' (' + k + ')', pct(v))));
  const emps = E.status === 'ok' ? E.data.slice(0, 5) : [];
  col('Empresas prováveis', emps.map((e) => item((e.nome_fantasia || rcTitulo(e.razao_social)) + ' · ' + e.cidade, e.socio_pais ? 'sócio em ' + p.pais : (e.produto_provavel || ''), () => { rcSub('empresas'); })));
  el.append(grid);
  const nota = document.createElement('p'); nota.className = 'rc-pv-fonte'; nota.textContent = 'A base pública não diz qual empresa importa de qual país. "Empresas prováveis" junta duas pistas: sócio estrangeiro de ' + p.pais + ' no CNPJ e cidade que importa de ' + p.pais + ' os produtos ligados à atividade da empresa. Confirme na conversa ou na LogComex.'; el.append(nota);
});

dash.draw('ap_metodologia', (el) => {
  el.replaceChildren();
  const g = dash.data('metricas'); if (g.status !== 'ok' || !g.data || !g.data.metricas) return;
  const s = document.createElement('section'); s.className = 'rc-block rc-an-sec';
  const h = document.createElement('h2'); h.textContent = 'Métricas e fórmulas'; s.append(h);
  const lead = document.createElement('p'); lead.className = 'rc-hint'; lead.textContent = 'Regras de filtro e fórmulas comuns a todas as telas. Exceções indicadas em cada métrica.'; s.append(lead);
  const w = document.createElement('div'); w.className = 'rc-tablewrap';
  const t = document.createElement('table'); t.className = 'rc-table rc-pv-regt'; t.dataset.source = 'metricas';
  const th = t.createTHead().insertRow(); ['Indicador', 'Fórmula', 'Filtros que não aplica', 'Validade'].forEach((x) => { const c = document.createElement('th'); c.textContent = x; th.append(c); });
  const tb = t.createTBody();
  g.data.metricas.forEach((m) => {
    const tr = tb.insertRow();
    const c0 = tr.insertCell(); const b = document.createElement('b'); b.textContent = m.nome; const d = document.createElement('div'); d.className = 'muted'; d.textContent = m.definicao; c0.append(b, d);
    tr.insertCell().textContent = m.formula;
    tr.insertCell().textContent = m.ignora || 'nenhum';
    tr.insertCell().textContent = m.validade;
  });
  w.append(t); s.append(w); el.append(s);
  const sg = g.data.segmentos;
  if (sg) {
    const s2 = document.createElement('section'); s2.className = 'rc-block rc-an-sec';
    const h2 = document.createElement('h2'); h2.textContent = 'Definição de segmento'; s2.append(h2);
    const p0 = document.createElement('p'); p0.className = 'rc-ap-texto'; p0.textContent = sg.metodo + ' ' + sg.ordem; s2.append(p0);
    [['Pelo produto (SH4)', sg.por_sh4], ['Pela empresa (CNAE principal)', sg.por_cnae]].forEach(([tit, l]) => {
      const h3 = document.createElement('h3'); h3.className = 'rc-an-sh4'; h3.textContent = tit; s2.append(h3);
      const ul = document.createElement('ul'); ul.className = 'rc-an-lista';
      l.forEach((x) => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = x.setor + ': '; li.append(b, x.regra); ul.append(li); });
      s2.append(ul);
    });
    el.append(s2);
  }
});
