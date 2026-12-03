/* Radar Comercial · Briefing de empresa na Visão geral
   Um campo de busca que junta, para a empresa escolhida, o que o Radar tem: grupo econômico,
   ângulo comercial, mercado das cidades, alertas, status no pipeline e notícias relacionadas. */
(function () {
  dash.calc('hj_busca_cart', {
    title: 'Empresa buscada no pipeline',
    description: 'Etapa, próximo passo e nota da empresa buscada na Visão geral, se ela estiver salva no pipeline.',
    inputs: ['emp_unidades', 'cart_lista'],
    fn: (un, cart) => (un.length ? cart.filter((c) => c.basico === un[0].basico).slice(0, 1) : [])
  });

  dash.calc('hj_busca_noticias', {
    title: 'Notícias da empresa buscada',
    description: 'Notícias da base semanal que casam com a empresa buscada na Visão geral (aderência 45 ou mais): citação, atividade, produtos, país do sócio ou setor.',
    inputs: ['emp_unidades', 'empresas', 'fabricas_br', 'noticias_impacto', 'cnae_sh4', 'dim_pais'],
    fn: (un, empresas, fab, ind, cnaeSh4, dimPais) => {
      if (!un.length || !window.rcNotEmp) return [];
      const m = un.find((x) => x.tipo === 'Matriz') || un[0];
      const raw = empresas.find((e) => e.cnpj === m.cnpj) || (fab || []).find((e) => e.cnpj === m.cnpj) || {};
      return rcNotEmp({ basico: m.basico, nome: m.nome_fantasia, razao_social: m.razao_social, cnae: raw.cnae, setor: m.setor, pais: m.pais_socio }, ind, cnaeSh4, dimPais)
        .filter((n) => n.aderencia >= 45).slice(0, 4);
    }
  });

  const buscar = () => { const i = document.getElementById('hj-busca'); const v = i ? i.value.trim() : ''; dash.setParams({ em: v || null, em_b: null, pv: v || null, pv_u: null, vi: null }); };
  document.querySelectorAll('#hj-ir').forEach((b) => b.addEventListener('click', buscar));
  document.querySelectorAll('#hj-busca').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') buscar(); }));
  document.querySelectorAll('#hj-limpar').forEach((b) => b.addEventListener('click', () => { dash.setParams({ em: null, em_b: null, pv: null, pv_u: null, vi: null }); const i = document.getElementById('hj-busca'); if (i) { i.value = ''; i.focus(); } }));
  dash.onData(() => {
    const p = dash.params();
    document.querySelectorAll('#hj-busca, #rc-bg').forEach((i) => { if (document.activeElement !== i) i.value = p.em || ''; });
    document.querySelectorAll('#hj-limpar').forEach((b) => { b.hidden = !p.em; });
  });

  dash.draw('hj_emp_lista', (el) => { if (window.rcEmLista) rcEmLista(el, true); });
  dash.draw('hj_emp', (el) => { if (window.rcEmRender) rcEmRender(el); else el.replaceChildren(); });

  dash.draw('hj_emp_extra', (el) => {
    el.replaceChildren();
    const u = dash.data('emp_unidades');
    if (u.status !== 'ok' || !u.data.length) return;
    const grid = document.createElement('div'); grid.className = 'rc-em-grid';

    const pip = document.createElement('section'); pip.className = 'rc-block rc-em-sec';
    const h = document.createElement('h2'); h.textContent = 'No seu pipeline'; pip.append(h);
    const c = dash.data('hj_busca_cart');
    if (c.status === 'ok' && c.data.length) {
      const r = c.data[0]; const ul = document.createElement('ul');
      const li = (t) => { const x = document.createElement('li'); x.textContent = t; ul.append(x); };
      li('Etapa: ' + (RC_ETAPA_NOME[r.etapa] || r.etapa) + '.');
      if (r.proximo) li('Próximo passo: ' + r.proximo + (r.data_proximo ? ' (' + rcDataBR(r.data_proximo) + ')' : '') + '.');
      if (r.nota) li('Nota: ' + r.nota);
      pip.append(ul);
    } else {
      const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Ainda não está no pipeline.'; pip.append(t);
    }
    const acoes = document.createElement('div'); acoes.className = 'rc-ficha-links';
    [['Briefing de conta completo', 'visita'], ['Grupo econômico e unidades', 'empresa'], ['Abrir pipeline', 'carteira']].forEach(([t, id]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-btn rc-linkbtn'; b.textContent = t;
      b.addEventListener('click', () => { rcAbrir(id); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      acoes.append(b);
    });
    pip.append(acoes);
    grid.append(pip);

    const ns = document.createElement('section'); ns.className = 'rc-block rc-em-sec';
    const hn = document.createElement('h2'); hn.textContent = 'Notícias relacionadas'; ns.append(hn);
    const n = dash.data('hj_busca_noticias');
    if (n.status === 'ok' && n.data.length && window.rcNotCard) {
      const l = document.createElement('div'); l.className = 'rc-not-lista';
      n.data.forEach((x, i) => l.append(rcNotCard(x, 'hj_busca_noticias', i, true)));
      ns.append(l);
    } else {
      const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = n.status === 'loading' ? 'Buscando…' : 'Nenhuma notícia da semana ligada a esta empresa.'; ns.append(t);
    }
    grid.append(ns);
    el.append(grid);
  });
})();

/* Busca global no topo: abre a página da conta (Contas › Briefing de conta) com tudo da empresa */
(function () {
  const f = document.getElementById('rc-busca-global'), i = document.getElementById('rc-bg');
  if (!f || !i) return;
  f.addEventListener('submit', (e) => {
    e.preventDefault(); const v = i.value.trim(); if (!v) return;
    dash.setParams({ em: v, em_b: null, pv: v, pv_u: null, vi: null }); i.blur();
    rcAbrir('visita'); const d = document.getElementById('pv'); setTimeout(() => (d || document.body).scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  });
})();

dash.draw('pv_pipe', (el) => {
  el.replaceChildren();
  const u = dash.data('pv_unidade'); if (u.status !== 'ok' || !u.data.length) return;
  const c = dash.data('hj_busca_cart');
  if (window.RC_LAYOUT2) { // layout novo: salvar a conta em um toque
    const salva = c.status === 'ok' && c.data[0];
    const s2 = document.createElement('div'); s2.className = 'rc-l2-salvar';
    const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'rc-btn' + (salva ? ' rc-linkbtn' : '');
    bt.textContent = salva ? '★ Conta salva · remover' : '☆ Salvar conta';
    bt.addEventListener('click', () => { bt.disabled = true; bt.textContent = 'Salvando…'; rcL2Salvar(u.data[0], salva); });
    s2.append(bt);
    if (window.rcCartAviso) { const a = document.createElement('p'); a.className = 'rc-hint'; a.textContent = rcCartAviso; s2.append(a); }
    el.append(s2); return;
  }
  const s = document.createElement('section'); s.className = 'rc-block rc-em-sec';
  const h = document.createElement('h2'); h.textContent = 'Pipeline'; s.append(h);
  if (c.status === 'ok' && c.data.length) {
    const r = c.data[0]; const ul = document.createElement('ul');
    const li = (t) => { const x = document.createElement('li'); x.textContent = t; ul.append(x); };
    li('Etapa: ' + (RC_ETAPA_NOME[r.etapa] || r.etapa));
    if (r.proximo) li('Próximo passo: ' + r.proximo + (r.data_proximo ? ' (' + rcDataBR(r.data_proximo) + ')' : ''));
    if (r.nota) li('Nota: ' + r.nota);
    s.append(ul);
  } else { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Fora do pipeline.'; s.append(t); }
  const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-btn rc-linkbtn'; b.textContent = 'Abrir pipeline';
  b.addEventListener('click', () => { rcAbrir('carteira'); window.scrollTo({ top: 0, behavior: 'smooth' }); }); s.append(b);
  el.append(s);
});
