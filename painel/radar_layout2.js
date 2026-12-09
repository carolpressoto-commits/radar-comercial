/* Radar Comercial · layout novo (ambiente de teste)
   Liga com o botão "Testar layout novo" na barra de abas (fica salvo neste navegador) e desliga pelo aviso no topo.
   Não muda dados nem cálculos: só reorganiza abas, telas e a página da conta.
   Abas: Início · Contas · Mercado · Prospecção, e Referência discreta. Glossário sai.
   Página da conta: resumo, contatos, ficha e comex, NCM e regulatório, pares, numa página só com atalhos.
   Pipeline vira "Contas salvas": salvar uma conta é um toque, e a lista aparece no Início. */
(function () {
  const CHAVE = 'rc_layout';
  const ler = () => { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } };
  const gravar = (v) => { try { if (v) localStorage.setItem(CHAVE, v); else localStorage.removeItem(CHAVE); } catch (e) { /* sem storage: vale só nesta sessão */ } };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  const aplicar = () => {
    if (window.RC_LAYOUT2) return; window.RC_LAYOUT2 = true;
    document.documentElement.classList.add('rc-l2');
    // 1. grupos e abas
    const G = window.RC_GRUPOS;
    Object.keys(G).forEach((k) => delete G[k]);
    Object.assign(G, {
      hoje: [['hoje', 'Hoje'], ['noticias', 'Notícias']],
      conta: [['visita', 'Página da conta']],
      mercado: [['macro', 'Brasil'], ['cidades', 'Cidades'], ['geografia', 'Rotas']],
      prospectar: [['prioridades', 'Ranking'], ['alertas', 'Sinais'], ['carteira', 'Contas salvas']],
      referencia: [['setores', 'Setores'], ['fiscal', 'Regimes fiscais'], ['metodologia', 'Metodologia']]
    });
    Object.assign(window.RC_LEAD, { visita: '', carteira: 'Empresas que você salvou para acompanhar.', importacoes: 'Importação de SP por cidade, produto e país.', noticias: '' });
    const bar = document.querySelector('.rc-tabs');
    if (bar) {
      bar.querySelectorAll('.rc-tab').forEach((b) => b.remove());
      const antes = bar.querySelector('.rc-tema-btn');
      [['hoje', 'Início'], ['conta', 'Contas'], ['mercado', 'Mercado'], ['prospectar', 'Prospecção']].forEach(([k, t]) => {
        const b = el('button', 'rc-tab', t); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = k; b.setAttribute('aria-selected', 'false');
        b.addEventListener('click', () => rcAbrir(k)); bar.insertBefore(b, antes || null);
      });
      const ref = el('button', 'rc-tab', 'Referência'); ref.type = 'button'; ref.setAttribute('role', 'tab'); ref.setAttribute('aria-selected', 'false'); ref.dataset.tab = 'referencia'; ref.addEventListener('click', () => rcAbrir('referencia')); bar.insertBefore(ref, antes || null);
    }
    // 1b. abas e subabas num cabeçalho fixo único
    const nav0 = document.getElementById('rc-grupo-nav');
    if (bar && nav0 && !document.getElementById('rc-topo-nav')) {
      const topo = el('div', 'rc-topo-nav'); topo.id = 'rc-topo-nav';
      bar.parentNode.insertBefore(topo, bar); topo.append(bar, nav0);
      // menu sempre no mesmo lugar em todas as abas: primeiro elemento da página, acima do cabeçalho
      const hd = document.querySelector('.rc-head'); if (hd && hd.parentNode) hd.parentNode.insertBefore(topo, hd);
      const medir = () => document.documentElement.style.setProperty('--rc-topo-h', topo.offsetHeight + 'px');
      if (window.ResizeObserver) new ResizeObserver(medir).observe(topo); medir();
    }
    // 2. aviso de teste
    const head = document.querySelector('.rc-head');
    if (false) {
      const a = el('div', 'rc-l2-aviso'); a.append(el('span', null, 'Layout novo em teste. Os dados são os mesmos.'));
      const v = el('button', 'rc-btn rc-linkbtn', 'Voltar ao layout atual'); v.type = 'button';
      v.addEventListener('click', () => { gravar(null); location.reload(); }); a.append(v);
      head.parentNode.insertBefore(a, head);
    }
    // 3. página da conta: NCM e pares entram na mesma página, com atalhos
    const pv = document.getElementById('pv'), vis = document.getElementById('visita');
    if (pv && vis && !document.getElementById('l2-atalhos')) {
      const marca = (sel, id) => { const n = vis.querySelector(sel); if (n) n.id = id; return n; };
      marca('[data-draw="pv_mapa"]', 'l2-resumo');
      marca('[data-draw="hj_emp"]', 'l2-contatos');
      marca('[data-draw="pv_painel"]', 'l2-ficha');
      const mover = (idPainel, idNovo, titulo) => {
        const p = document.getElementById(idPainel); if (!p) return;
        const sec = el('section', 'rc-l2-sec'); sec.id = idNovo; sec.append(el('h2', 'rc-l2-h', titulo));
        while (p.firstChild) sec.append(p.firstChild);
        vis.append(sec);
      };
      mover('ncm', 'l2-ncm', 'NCM e regulatório');
      mover('comparaveis', 'l2-pares', 'Pares no setor');
      const nav = el('nav', 'rc-l2-atalhos'); nav.id = 'l2-atalhos'; nav.setAttribute('aria-label', 'Partes da conta');
      nav.setAttribute('role', 'tablist');
      // cada parte da conta vira uma aba: só a escolhida aparece
      // Resumo reúne a ficha e o briefing de comex (a antiga aba "Comex e roteiro")
      const ABAS = { resumo: ['[data-draw="pv_mapa"]', '[data-draw="pv_lista"]', '[data-draw="pv_pipe"]', '[data-draw="pv_brief"]', '#pv-lc-box', '#pv-perto'],
        contatos: ['[data-draw="pv_linkedin"]'],
        oculto: ['.rc-pv-filtros', '[data-draw="pv_painel"]', '[data-draw="pv_inter"]', '[data-draw="pv_noticias"]'],
        ncm: ['#l2-ncm'], pares: ['#l2-pares'] };
      Object.entries(ABAS).forEach(([k, sels]) => sels.forEach((q) => vis.querySelectorAll(q).forEach((n) => { n.dataset.aba = k; })));
      window.rcL2Aba = (k) => {
        if (!ABAS[k]) k = 'resumo'; window.rcL2AbaAtual = k;
        vis.querySelectorAll('[data-aba]').forEach((n) => n.classList.toggle('rc-l2-off', n.dataset.aba !== k));
        // a caixa da ficha fica vazia em NCM e Pares: esconde também
        pv.classList.toggle('rc-l2-off', k === 'ncm' || k === 'pares');
        nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.parte === k)));
      };
      [['resumo', 'Resumo'], ['contatos', 'Contatos'], ['ncm', 'NCM e regulatório'], ['pares', 'Pares']].forEach(([k, t]) => {
        const b = el('button', null, t); b.type = 'button'; b.dataset.parte = k; b.setAttribute('role', 'tab');
        b.addEventListener('click', () => { rcL2Aba(k); const top = vis.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rc-topo-h')) || 90) - 12; if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' }); });
        nav.append(b);
      });
      vis.insertBefore(nav, vis.firstChild);
      const topoN = document.getElementById('rc-topo-nav');
      if (topoN) { topoN.append(nav); const sv = () => { nav.hidden = vis.hidden; }; new MutationObserver(sv).observe(vis, { attributes: true, attributeFilter: ['hidden'] }); sv(); }
      // buscar outra conta: leva ao campo de busca do topo, limpo e com foco (atalho: tecla /)
      const nova = el('button', 'rc-l2-nova'); nova.type = 'button'; nova.setAttribute('aria-label', 'Buscar outra conta (atalho /)'); nova.title = 'Buscar outra conta (atalho: /)';
      nova.innerHTML = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Buscar outra conta</span>';
      const irBusca = () => { const i = document.getElementById('rc-bg'); if (!i) return; window.scrollTo({ top: 0, behavior: 'smooth' }); i.value = ''; setTimeout(() => { i.focus(); }, 250); };
      nova.addEventListener('click', irBusca);
      // limpar filtros (site inteiro): fica na barra principal de abas; zera tudo que foi aplicado em qualquer aba, mantendo a empresa e a unidade abertas
      const FIXOS = new Set(['em', 'em_b', 'pv', 'pv_u', 'vi', 'comp_a', 'comp_b', 'cmp_a', 'cmp_b', 'ci_modo']); // empresa, unidade, o par de cidades comparadas e o modo da aba Cidades (seleção, não filtro)
      const ativos = () => Object.entries(dash.params()).filter(([k, v]) => !FIXOS.has(k) && v != null && v !== '').map(([k]) => k);
      const limpa = el('button', 'rc-l2-limpa'); limpa.type = 'button';
      limpa.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M3 4h14l-5.5 6.5V16l-3 1.5v-7L3 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span>Remover filtros</span><b class="rc-l2-limpa-n"></b>';
      const atualiza = () => { const n = new Set(ativos().map((k) => (k.startsWith('geo_') ? 'geo' : k))).size; limpa.disabled = !n; limpa.querySelector('b').textContent = n ? String(n) : ''; const t = n ? 'Remover ' + n + (n > 1 ? ' filtros aplicados' : ' filtro aplicado') + ' (mantém a empresa selecionada)' : 'Nenhum filtro aplicado'; limpa.title = t; limpa.setAttribute('aria-label', t); };
      limpa.addEventListener('click', () => { const z = {}; ativos().forEach((k) => { z[k] = null; }); if (Object.keys(z).length) dash.setParams(z); atualiza(); });
      const setP = dash.setParams.bind(dash); dash.setParams = (o) => { const r = setP(o); setTimeout(atualiza, 0); return r; };
      atualiza();
      nav.append(nova);
      const barTop = document.querySelector('.rc-tabs'); limpa.classList.add('rc-limpa-glob');
      if (barTop) barTop.insertBefore(limpa, barTop.querySelector('.rc-tema-btn')); else nav.append(limpa);
      document.addEventListener('keydown', (e) => { if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return; e.preventDefault(); irBusca(); });
      // bloco da empresa: o cabeçalho com contatos vai para Contatos; pontos, ângulo, mercado e alertas ficam no Resumo
      const origR = window.rcEmRender;
      if (origR) window.rcEmRender = (box) => {
        origR(box);
        if (!vis.contains(box)) return;
        [...box.children].forEach((c) => { c.dataset.aba = c.classList.contains('rc-em-head') ? 'contatos' : 'resumo'; });
        rcL2Aba(window.rcL2AbaAtual || 'resumo');
      };
      rcL2Aba('resumo');
      // nova busca volta para o Resumo
      const fb = document.getElementById('rc-busca-global'); if (fb) fb.addEventListener('submit', () => rcL2Aba('resumo'));
    }
    // 4. Início: contas salvas no topo
    const hoje = document.getElementById('hoje');
    if (false) {
      const s = el('section', 'rc-block'); s.id = 'l2-salvas'; s.dataset.draw = 'l2_salvas'; s.dataset.source = 'cart_lista';
      hoje.insertBefore(s, hoje.firstChild);
      const h2 = hoje.querySelector('#hj-carteira h2'); if (h2) h2.textContent = 'Notícias das contas salvas';
    }
    // telas que viraram parte da conta ou saíram: redireciona
    const orig = window.rcAbrir;
    window.rcAbrir = (id) => {
      const alvo = { ncm: 'ncm', comparaveis: 'pares', empresa: 'contatos' }[id];
      if (alvo) { orig('visita'); if (window.rcL2Aba) rcL2Aba(alvo); return; }
      if (id === 'glossario') id = 'hoje';
      orig(id);
    };
    rcAbrir('hoje');
    ['l2_salvas', 'pv_pipe', 'pv_mapa'].forEach((n) => { try { dash.draw(n); } catch (e) { /* desenha quando os dados chegarem */ } });
  };
  window.rcLayout2 = aplicar;

  // Contas salvas no Início
  dash.draw('l2_salvas', (box) => {
    if (!window.RC_LAYOUT2) return;
    box.replaceChildren();
    box.append(el('h2', null, 'Contas salvas'));
    const g = dash.data('cart_lista');
    if (g.status !== 'ok') { box.append(el('p', 'rc-hint', 'Carregando…')); return; }
    if (!g.data.length) { box.append(el('p', 'rc-hint', 'Nenhuma conta salva. Busque uma conta no topo e toque em "Salvar conta".')); return; }
    const ul = el('ul', 'rc-l2-lista');
    g.data.slice(0, 12).forEach((r) => {
      const li = el('li'); const b = el('button', 'rc-l2-conta'); b.type = 'button';
      b.append(el('b', null, r.nome), el('span', null, [r.cidade, r.setor, r.proximo ? 'próximo: ' + r.proximo : ''].filter(Boolean).join(' · ')));
      b.addEventListener('click', () => rcVisita(r.cnpj || r.basico));
      li.append(b); ul.append(li);
    });
    box.append(ul);
    if (g.data.length > 12) { const m = el('button', 'rc-btn rc-linkbtn', 'Ver todas (' + g.data.length + ')'); m.type = 'button'; m.addEventListener('click', () => rcAbrir('carteira')); box.append(m); }
  });

  // Página da conta: salvar em um toque (no layout novo); no atual, o bloco de pipeline continua igual
  document.addEventListener('rc-l2-salvo', () => { dash.draw('pv_pipe'); dash.draw('pv_mapa'); dash.draw('l2_salvas'); });
  window.rcL2Salvar = (u, cartRow) => {
    const b = String(u.cnpj).replace(/\D/g, '').slice(0, 8);
    if (cartRow) return rcCartSalvar(b, null).then(() => document.dispatchEvent(new Event('rc-l2-salvo')));
    return rcCartSalvar(b, { cnpj: u.cnpj, nome: (u.nome_fantasia || u.razao_social), cidade: u.cidade, setor: u.setor || '', etapa: 'novo', proximo: '', data_proximo: '', nota: '', salvo_em: new Date().toISOString().slice(0, 10) })
      .then(() => document.dispatchEvent(new Event('rc-l2-salvo')));
  };

  // botão para ligar, na barra de abas do layout atual
  const botao = () => {
    const bar = document.querySelector('.rc-tabs'); if (!bar || bar.querySelector('.rc-l2-bt')) return;
    const b = el('button', 'rc-l2-bt', 'Testar layout novo'); b.type = 'button';
    b.addEventListener('click', () => { gravar('novo'); b.remove(); aplicar(); window.scrollTo({ top: 0 }); });
    bar.insertBefore(b, bar.querySelector('.rc-tema-btn'));
  };
  // layout novo é o único: aplica sempre
  gravar(null); aplicar();
})();
