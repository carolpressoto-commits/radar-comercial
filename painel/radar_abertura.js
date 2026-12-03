/* Abertura: busca no centro do Início, com buscas recentes e contas salvas. O resto do Início continua abaixo. */
(function () {
  const CH = 'rc_recentes';
  const ler = () => { try { return JSON.parse(localStorage.getItem(CH) || '[]'); } catch (e) { return []; } };
  const gravar = (l) => { try { localStorage.setItem(CH, JSON.stringify(l.slice(0, 6))); } catch (e) { /* sem storage: vale só nesta sessão */ } };
  let mem = ler();
  const f = document.getElementById('rc-busca-global'), i = document.getElementById('rc-bg');
  const buscar = (q) => { if (!f || !i || !q) return; i.value = q; if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true })); };
  if (f && i) f.addEventListener('submit', () => { const q = i.value.trim(); if (!q) return; mem = [q].concat(mem.filter((x) => x.toLowerCase() !== q.toLowerCase())).slice(0, 6); gravar(mem); setTimeout(() => dash.draw('ab_hero'), 0); });
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

  dash.draw('ab_hero', (box) => {
    box.replaceChildren(); box.className = 'rc-ab';
    // coluna da busca
    const esq = el('div', 'rc-ab-esq');
    const topo = el('div', 'rc-ab-topo'); topo.append(el('span', 'rc-ab-marca', 'Radar Comercial'));
    const fx = dash.params().fluxo === 'exp' ? 'exp' : 'imp';
    const seg = el('div', 'rc-ab-fx'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Importação ou exportação');
    [['imp', 'Importação'], ['exp', 'Exportação']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(fx === k)); b.addEventListener('click', () => { dash.setParams({ fluxo: k === 'exp' ? 'exp' : null }); seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }); seg.append(b); });
    topo.append(seg); esq.append(topo);
    esq.append(el('h1', 'rc-ab-t', 'Qual conta você quer conhecer?'), el('p', 'rc-ab-s', 'Unidades no Brasil, contatos de comex, mercado da cidade e notícias, a partir do nome ou do CNPJ.'));
    const fm = el('form', 'rc-ab-busca'); fm.setAttribute('role', 'search');
    const inp = el('input', 'rc-ab-inp'); inp.type = 'search'; inp.placeholder = 'Nome da empresa ou CNPJ'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Buscar conta por nome ou CNPJ');
    const bt = el('button', 'rc-ab-bt', 'Buscar conta'); bt.type = 'submit';
    fm.append(inp, bt); fm.addEventListener('submit', (e) => { e.preventDefault(); buscar(inp.value.trim()); });
    esq.append(fm);
    const rec = el('div', 'rc-ab-rec');
    if (mem.length) { rec.append(el('span', 'rc-ab-rot', 'Recentes')); mem.forEach((q) => { const c = el('button', 'rc-ab-chip', q); c.type = 'button'; c.addEventListener('click', () => buscar(q)); rec.append(c); }); }
    else rec.append(el('span', 'rc-ab-rot', 'Ex.: Eaton, Valeo ou 54.625.819'));
    esq.append(rec);
    // coluna das contas salvas
    const dir = el('aside', 'rc-ab-dir'); dir.setAttribute('aria-label', 'Contas salvas');
    const g = dash.data('cart_lista'); const lista = g.status === 'ok' ? g.data : [];
    const h = el('div', 'rc-ab-dir-h'); h.append(el('span', null, 'Contas salvas'), el('b', null, String(lista.length))); dir.append(h);
    if (!lista.length) {
      dir.append(el('p', 'rc-ab-vazio', 'Nenhuma conta salva. Salve contas na busca ou no Ranking para acompanhar notícias e sinais delas aqui.'));
      const r = el('button', 'rc-ab-mais', 'Abrir Ranking de prospects →'); r.type = 'button'; r.addEventListener('click', () => rcAbrir('prioridades')); dir.append(r);
    }
    else {
      const ul = el('ul', 'rc-ab-salvas');
      lista.slice(0, 6).forEach((r) => { const li = el('li'); const c = el('button', 'rc-ab-conta'); c.type = 'button'; const t = el('span', 'rc-ab-conta-t'); t.append(el('b', null, (window.rcTitulo ? rcTitulo(r.nome) : r.nome)), el('span', null, [r.cidade, r.setor].filter(Boolean).join(' · '))); c.append(t, el('span', 'rc-ab-seta', '→')); c.addEventListener('click', () => rcVisita(r.cnpj || r.basico)); li.append(c); ul.append(li); });
      dir.append(ul);
      const m = el('button', 'rc-ab-mais', lista.length > 6 ? 'Ver todas as ' + lista.length + ' →' : 'Abrir contas salvas →'); m.type = 'button'; m.addEventListener('click', () => rcAbrir('carteira')); dir.append(m);
    }
    box.append(esq, dir);
  });

  // No Início a busca grande substitui a do topo; nas outras telas a do topo continua
  const hoje = document.getElementById('hoje');
  const sync = () => document.documentElement.classList.toggle('rc-no-inicio', !!hoje && !hoje.hidden);
  if (hoje) { sync(); new MutationObserver(sync).observe(hoje, { attributes: true, attributeFilter: ['hidden'] }); }
  // ao abrir o Radar no Início, começa do topo (o endereço #hoje não deve rolar a página)
  if (hoje && !hoje.hidden) [0, 400, 1200].forEach((t) => setTimeout(() => { if (!hoje.hidden && window.scrollY < 400) window.scrollTo(0, 0); }, t));
})();
