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
      conta: [['visita', 'Página da conta'], ['carteira', 'Contas salvas']],
      mercado: [['macro', 'Brasil'], ['importacoes', 'São Paulo'], ['geografia', 'Rotas'], ['comparar', 'Cidades']],
      prospectar: [['prioridades', 'Ranking'], ['alertas', 'Sinais']],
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
      const ref = el('button', 'rc-tab rc-l2-ref', 'Referência'); ref.type = 'button'; ref.dataset.tab = 'referencia'; ref.addEventListener('click', () => rcAbrir('referencia')); bar.insertBefore(ref, antes || null);
    }
    // 2. aviso de teste
    const head = document.querySelector('.rc-head');
    if (head && !document.querySelector('.rc-l2-aviso')) {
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
      mover('ncm', 'l2-ncm', 'NCM, regulatório e fiscal');
      mover('comparaveis', 'l2-pares', 'Pares no setor');
      const nav = el('nav', 'rc-l2-atalhos'); nav.id = 'l2-atalhos'; nav.setAttribute('aria-label', 'Partes da conta');
      [['l2-resumo', 'Resumo'], ['l2-contatos', 'Contatos'], ['l2-ficha', 'Comex e roteiro'], ['l2-ncm', 'NCM e regulatório'], ['l2-pares', 'Pares']].forEach(([id, t]) => {
        const b = el('button', null, t); b.type = 'button';
        b.addEventListener('click', () => { const d = document.getElementById(id); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
        nav.append(b);
      });
      vis.insertBefore(nav, vis.firstChild);
    }
    // 4. Início: contas salvas no topo
    const hoje = document.getElementById('hoje');
    if (hoje && !document.getElementById('l2-salvas')) {
      const s = el('section', 'rc-block'); s.id = 'l2-salvas'; s.dataset.draw = 'l2_salvas'; s.dataset.source = 'cart_lista';
      hoje.insertBefore(s, hoje.firstChild);
      const h2 = hoje.querySelector('#hj-carteira h2'); if (h2) h2.textContent = 'Notícias das contas salvas';
    }
    // telas que viraram parte da conta ou saíram: redireciona
    const orig = window.rcAbrir;
    window.rcAbrir = (id) => {
      const alvo = { ncm: 'l2-ncm', comparaveis: 'l2-pares', empresa: 'l2-contatos' }[id];
      if (alvo) { orig('visita'); setTimeout(() => { const d = document.getElementById(alvo); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); return; }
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
  const ligado = ler() === 'novo' || /teste|novo/.test(location.hash);
  if (ligado) aplicar(); else botao();
})();
