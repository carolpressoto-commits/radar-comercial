/* Radar Comercial · Notícias que podem impactar cada empresa
   Base semanal de notícias (atualizada por tarefa agendada) casada com a empresa pelo motor RC:
   CNPJ citado, nome, atividade (CNAE), produtos ligados à atividade (SH4), país do sócio e setor. */
window.RC_IMPACTO = { risco: ['Risco', 'rc-imp-risco'], oportunidade: ['Oportunidade', 'rc-imp-op'], atencao: ['Atenção', 'rc-imp-at'] };
window.rcDataBR = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
window.rcNotLista = (ind) => (ind && Array.isArray(ind.noticias) ? ind.noticias : []);
window.rcNotEmp = (emp, ind, cnaeSh4, dimPais) => {
  const idx = RC.indicePaises(dimPais || []);
  const e = { ...emp, pais: emp.pais ? RC.paisCanonico(emp.pais, idx) : '' };
  return RC.impacto(e, rcNotLista(ind), { sh4: RC.sh4DaAtividade(e.cnae, cnaeSh4) });
};

dash.calc('pv_noticias', {
  title: 'Notícias que podem impactar a empresa em Preparar visita',
  description: 'Notícias da base semanal que casam com a empresa escolhida: CNPJ ou nome citado, atividade (CNAE), produtos ligados à atividade (SH4), país do sócio ou setor. Aderência de 0 a 100 e o motivo.',
  inputs: ['pv_unidade', 'noticias_impacto', 'cnae_sh4', 'dim_pais'],
  fn: (u, ind, cnaeSh4, dimPais) => {
    if (!u.length) return [];
    const x = u[0];
    return rcNotEmp({ basico: x.basico, nome: x.nome_fantasia, razao_social: x.razao_social, cnae: x.cnae, setor: x.setor, pais: x.pais_socio }, ind, cnaeSh4, dimPais).slice(0, 6);
  }
});

dash.calc('ind_noticias', {
  title: 'Notícias que podem impactar a empresa do mapa da cadeia',
  description: 'Mesmo casamento de Preparar visita, para a empresa aberta no mapa da cadeia em Aprender › Setores.',
  inputs: ['ind_perfil', 'noticias_impacto', 'cnae_sh4', 'dim_pais'],
  fn: (pf, ind, cnaeSh4, dimPais) => (pf.length ? rcNotEmp(pf[0], ind, cnaeSh4, dimPais).slice(0, 5) : [])
});

dash.calc('cart_noticias', {
  title: 'Notícias que podem impactar a sua carteira',
  description: 'Para cada empresa salva na carteira, as notícias da base semanal que casam com ela (aderência 45 ou mais), mais recentes primeiro.',
  inputs: ['cart_lista', 'com_base', 'noticias_impacto', 'cnae_sh4', 'dim_pais'],
  fn: (cart, base, ind, cnaeSh4, dimPais) => {
    const b = new Map(base.map((x) => [x.basico, x]));
    const out = [];
    cart.forEach((c) => {
      const x = b.get(c.basico); if (!x) return;
      rcNotEmp(x, ind, cnaeSh4, dimPais).filter((n) => n.aderencia >= 45).forEach((n) => out.push({ basico: c.basico, empresa: c.nome, etapa: c.etapa, id: n.id, titulo: n.titulo, impacto: n.impacto, tema: n.tema, data: n.data, motivos: n.motivos, acao: n.acao, fonte: n.fonte, link: n.link, aderencia: n.aderencia }));
    });
    return out.sort((a, z) => String(z.data).localeCompare(String(a.data)) || z.aderencia - a.aderencia);
  }
});

const rcNotCard = (n, fonte, i, compacto) => {
  const c = document.createElement('article'); c.className = 'rc-not';
  const top = document.createElement('div'); top.className = 'rc-not-topo';
  const [rot, cls] = RC_IMPACTO[n.impacto] || RC_IMPACTO.atencao;
  const bd = document.createElement('span'); bd.className = 'rc-imp ' + cls; bd.textContent = rot;
  const tm = document.createElement('span'); tm.className = 'muted'; tm.textContent = (n.tema || '') + (n.data ? ' · ' + rcDataBR(n.data) : '');
  top.append(bd, tm);
  const h = document.createElement('h4'); h.textContent = n.titulo;
  c.append(top, h);
  if (!compacto && n.resumo) { const r = document.createElement('p'); r.textContent = n.resumo; c.append(r); }
  if (n.motivos) { const m = document.createElement('p'); m.className = 'rc-not-por'; const b = document.createElement('b'); b.textContent = 'Por que esta empresa: '; m.append(b, n.motivos); if (fonte) { m.dataset.source = fonte; m.dataset.field = 'motivos'; m.dataset.row = String(i); } c.append(m); }
  if (n.acao) { const a = document.createElement('p'); a.className = 'rc-not-acao'; const b = document.createElement('b'); b.textContent = 'Use na conversa: '; a.append(b, n.acao); c.append(a); }
  if (n.link && /^https:\/\//.test(n.link)) { const f = document.createElement('a'); f.className = 'rc-not-fonte'; f.href = n.link; f.target = '_blank'; f.rel = 'noopener'; f.textContent = (n.fonte || 'Fonte') + ' ↗'; c.append(f); }
  return c;
};
window.rcNotCard = rcNotCard;

const rcNotBloco = (el, fonte, titulo, vazio) => {
  el.replaceChildren();
  const g = dash.data(fonte); const base = dash.data('noticias_impacto');
  if (g.status !== 'ok') return;
  const s = document.createElement('section'); s.className = 'rc-block rc-not-bloco';
  const h = document.createElement('h3'); h.textContent = titulo;
  const sub = document.createElement('p'); sub.className = 'rc-hint'; sub.textContent = 'Correspondência por atividade, produto, país do sócio e citação' + (base.status === 'ok' && base.data && base.data.atualizado ? ' · base de ' + rcDataBR(base.data.atualizado) : '');
  s.append(h, sub);
  if (!g.data.length) { const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = vazio; s.append(p); el.append(s); return; }
  const l = document.createElement('div'); l.className = 'rc-not-lista';
  g.data.forEach((n, i) => l.append(rcNotCard(n, fonte, i)));
  s.append(l); el.append(s);
};

dash.draw('pv_noticias', (el) => rcNotBloco(el, 'pv_noticias', 'Notícias relacionadas', 'Sem notícias relacionadas.'));
dash.draw('ind_noticias', (el) => rcNotBloco(el, 'ind_noticias', 'Notícias relacionadas', 'Sem notícias relacionadas.'));

dash.draw('hj_cart_news', (el) => {
  el.replaceChildren();
  const g = dash.data('cart_noticias'), c = dash.data('cart_lista');
  if (g.status !== 'ok' || c.status !== 'ok') { el.textContent = '—'; return; }
  if (!c.data.length) { const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = 'Nenhuma conta salva ainda. Salve contas pela busca ou pelo Ranking.'; el.append(p); return; }
  if (!g.data.length) { const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = 'Sem notícias relacionadas às contas salvas.'; el.append(p); return; }
  const porEmp = new Map(); g.data.forEach((n, i) => { const l = porEmp.get(n.basico) || []; l.push([n, i]); porEmp.set(n.basico, l); });
  const ul = document.createElement('div'); ul.className = 'rc-hj-lista';
  [...porEmp.values()].slice(0, 6).forEach((l) => {
    const n0 = l[0][0];
    const it = document.createElement('button'); it.type = 'button'; it.className = 'rc-hj-cart';
    const b = document.createElement('b'); b.textContent = rcTitulo(n0.empresa);
    const t = document.createElement('span'); t.textContent = l.map(([n]) => (RC_IMPACTO[n.impacto] || RC_IMPACTO.atencao)[0] + ': ' + n.tema).join(' · ');
    t.dataset.source = 'cart_noticias'; t.dataset.field = 'tema'; t.dataset.row = String(l[0][1]);
    it.append(b, t); it.addEventListener('click', () => { dash.setParams({ cart_sel: n0.basico }); rcAbrir('carteira'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    ul.append(it);
  });
  el.append(ul);
});

dash.draw('cart_not_sel', (el) => {
  el.replaceChildren();
  const g = dash.data('cart_noticias'); const p = dash.params();
  if (g.status !== 'ok' || !p.cart_sel) return;
  const rows = g.data.map((n, i) => [n, i]).filter(([n]) => n.basico === p.cart_sel);
  const h = document.createElement('h4'); h.className = 'rc-not-h'; h.textContent = rows.length ? 'Notícias que podem impactar esta conta' : 'Nenhuma notícia da base casa com esta conta.';
  el.append(h);
  rows.forEach(([n, i]) => el.append(rcNotCard(n, 'cart_noticias', i, true)));
});

/* Aba Notícias: filtro por setor e busca por texto.
   O setor é o filtro global do Radar (param setor), então escolher aqui também filtra as outras telas, e vice-versa.
   n_q = texto buscado em título, tema, resumo, ação e atividades citadas. */
const RC_NF_SETORES = ['Automotivo', 'Consumo', 'Farmacêutico', 'Hi tech', 'Industrial'];
const rcNfNorm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const rcNfBate = (q, partes) => { if (!q) return true; const t = rcNfNorm(partes.join(' ')); return rcNfNorm(q).split(/\s+/).filter(Boolean).every((w) => t.includes(w)); };

dash.calc('n_setor_lista', {
  title: 'Notícias por setor',
  description: 'Notícias da base semanal de impacto filtradas pelo setor do filtro global e pelo texto buscado. Uma notícia entra no setor quando ele está entre os setores-alvo dela; as que citam só uma empresa aparecem em Todos os setores.',
  inputs: ['noticias_impacto'],
  fn: (ind) => {
    const p = dash.params(), s = p.setor || '', q = p.n_q || '';
    return rcNotLista(ind).filter((n) => {
      const a = n.alvo || {}; const set = a.setores || [];
      if (s && !set.includes(s)) return false;
      return rcNfBate(q, [n.titulo, n.tema, n.resumo, n.acao, set.join(' '), (a.cnae || []).map((c) => c[1]).join(' '), (a.paises || []).join(' ')]);
    }).sort((x, y) => String(y.data).localeCompare(String(x.data)))
      .map((n) => ({ id: n.id, data: n.data, tema: n.tema, impacto: n.impacto, titulo: n.titulo, resumo: n.resumo, acao: n.acao, fonte: n.fonte, link: n.link, setores: ((n.alvo || {}).setores || []).join(', '), atividades: ((n.alvo || {}).cnae || []).filter((c) => String(c[1]).includes(':')).slice(0, 3).map((c) => c[1].split(':')[0]).join('; ') }));
  }
});

dash.draw('n_filtro', (el) => {
  const p = dash.params(), s = p.setor || '';
  if (!el.dataset.ok) {
    el.dataset.ok = '1'; el.className = 'rc-block rc-nf';
    const h = document.createElement('h2'); h.textContent = 'Notícias por setor';
    const chips = document.createElement('div'); chips.className = 'rc-nf-chips'; chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Setor');
    [['', 'Todos os setores']].concat(RC_NF_SETORES.map((x) => [x, x])).forEach(([v, t]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-nf-chip'; b.dataset.v = v; b.textContent = t;
      b.addEventListener('click', () => dash.setParams({ setor: v || null })); chips.append(b);
    });
    const busca = document.createElement('input'); busca.type = 'search'; busca.className = 'dash-input rc-nf-busca'; busca.placeholder = 'Buscar: frete, China, cosméticos, tarifa…'; busca.setAttribute('aria-label', 'Buscar nas notícias');
    busca.value = p.n_q || '';
    let t; busca.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => dash.setParams({ n_q: busca.value.trim() || null }), 250); });
    const lista = document.createElement('div'); lista.className = 'rc-not-lista rc-nf-lista';
    el.append(h, chips, busca, lista);
  }
  el.querySelectorAll('.rc-nf-chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === s)));
  const lista = el.querySelector('.rc-nf-lista'); lista.replaceChildren();
  const g = dash.data('n_setor_lista');
  if (g.status !== 'ok') { const x = document.createElement('p'); x.className = 'rc-hint'; x.textContent = 'Carregando…'; lista.append(x); return; }
  el.querySelector('.rc-nf-cont')?.remove();
  const cont = document.createElement('p'); cont.className = 'rc-hint rc-nf-cont';
  cont.textContent = g.data.length ? g.data.length + (g.data.length === 1 ? ' notícia' : ' notícias') + (s ? ' que afetam ' + s : '') + (p.n_q ? ' com "' + p.n_q + '"' : '') + '.' : 'Nenhuma notícia' + (s ? ' de ' + s : '') + (p.n_q ? ' com "' + p.n_q + '"' : '') + ' nesta semana. Tente outro setor ou outra palavra.';
  lista.before(cont);
  g.data.forEach((n, i) => {
    const c = rcNotCard(n, 'n_setor_lista', i);
    if (n.setores || n.atividades) { const tg = document.createElement('p'); tg.className = 'rc-nf-tags'; tg.textContent = [n.setores && 'Setores: ' + n.setores, n.atividades && 'Quem sente: ' + n.atividades].filter(Boolean).join(' · '); c.insertBefore(tg, c.querySelector('.rc-not-acao') || null); }
    lista.append(c);
  });
});
