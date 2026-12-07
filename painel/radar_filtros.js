/* Radar Comercial · filtros globais
   A barra de filtros vale para o Radar inteiro. Telas que não usam um filtro ativo ficam esmaecidas,
   com um atalho para a tela que usa. Sincroniza Rotas (país e fluxo), Setores e Alertas com os filtros. */
(function () {
  const CHAVES = ['setor', 'regiao', 'cidade', 'pais', 'sh4'];
  const APLICA = { hoje: [], alertas: ['setor', 'cidade', 'pais'], importacoes: CHAVES, prioridades: CHAVES, geografia: ['setor', 'pais'], comparar: ['setor'], setores: ['setor'], noticias: ['setor'], cidades: ['setor', 'pais', 'sh4'] };
  const SEM_BARRA = new Set(['hoje', 'setores', 'macro', 'carteira', 'visita', 'ncm', 'empresa', 'comparaveis', 'fiscal', 'metodologia', 'glossario', 'comparar', 'noticias', 'cidades', 'geografia', 'prioridades', 'alertas']);
  const bar = document.getElementById('rc-gfiltros');
  let ant = {};

  const aplicar = () => {
    const p = dash.params();
    const atual = [...document.querySelectorAll('.rc-panel')].find((x) => !x.hidden);
    if (bar) bar.hidden = !!atual && SEM_BARRA.has(atual.id);
    const ativos = CHAVES.filter((k) => p[k]);
    document.querySelectorAll('.rc-panel').forEach((sec) => {
      const ok = APLICA[sec.id];
      const fora = ok ? ativos.filter((k) => !ok.includes(k)) : [];
      sec.classList.toggle('rc-esmaecido', fora.length > 0);
      let at = sec.querySelector(':scope > .rc-atalho-filtro');
      if (!fora.length) { if (at) at.remove(); return; }
      if (!at) { at = document.createElement('div'); at.className = 'rc-atalho-filtro'; sec.prepend(at); }
      const destino = fora.every((k) => k === 'pais') ? ['geografia', 'Rotas e geografia'] : ['cidades', 'Mercado › Cidades'];
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-btn rc-linkbtn';
      b.textContent = 'Abrir ' + destino[1] + ' com estes filtros →';
      b.addEventListener('click', () => { rcAbrir(destino[0]); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      at.replaceChildren(b);
    });
  };

  const mudou = (p, k) => (p[k] || '') !== (ant[k] || '');

  dash.onData(() => {
    const p = dash.params(); const mud = {};
    if (mudou(p, 'pais')) {
      let sel = (window.rtSel ? rtSel() : []).filter((x) => x !== ant.pais);
      if (p.pais && !sel.includes(p.pais)) sel = [p.pais, ...sel].slice(0, 4);
      mud.rt_sel = sel.length ? sel.join('|') : null;
      mud.rt_origem = p.pais || null;
    }
    if (mudou(p, 'fluxo')) mud.rt_fluxo = p.fluxo || null;
    if (mudou(p, 'setor')) {
      Object.assign(mud, { ind: null, ind_elo: null, ind_emp: null });
      if (window.rcAl) { rcAl.setor = p.setor || ''; document.querySelectorAll('#al-setor').forEach((s) => { s.value = rcAl.setor; }); }
    }
    if (mudou(p, 'cidade') && window.rcAl) rcAl.cidade = p.cidade || '';
    const redesenhaAl = ['setor', 'cidade', 'pais'].some((k) => mudou(p, k));
    ant = { ...p };
    if (Object.keys(mud).length) dash.setParams(mud);
    if (redesenhaAl && window.rcAl) { rcAl.limite = 50; ['al_resumo', 'al_lista', 'al_sel_cidade'].forEach((d) => dash.draw(d)); }
    aplicar();
  });

  const obs = new MutationObserver(aplicar);
  document.querySelectorAll('.rc-panel').forEach((s) => obs.observe(s, { attributes: true, attributeFilter: ['hidden'] }));
  aplicar();
})();

/* Esconde notas longas de explicação (o usuário é especialista). Ficam fonte, avisos curtos e contagens. */
(function () {
  const marca = (raiz) => raiz.querySelectorAll('p.rc-hint:not([data-ok])').forEach((p) => {
    p.dataset.ok = '1'; const t = p.textContent || '';
    if (t.length > 170 && !/^(Fonte|Atualizado)/.test(t.trim())) p.classList.add('rc-explica-longa');
  });
  // linhas de fonte ("Fonte: ...") ficam ocultas
  const fonte = (raiz) => raiz.querySelectorAll('p, li, small, .rc-hint, .rc-pv-sub, .rc-card-sub').forEach((e) => {
    if (e.dataset.fo === (e.textContent || '').length + '') return; const t = (e.textContent || '').trim(); e.dataset.fo = (e.textContent || '').length + '';
    e.classList.toggle('rc-fonte-oculta', /^Fontes?:/i.test(t) && t.length < 600);
  });
  const r = document.querySelector('.rc'); if (!r) return;
  marca(r); fonte(r); new MutationObserver(() => { marca(r); fonte(r); }).observe(r, { childList: true, subtree: true });
})();
