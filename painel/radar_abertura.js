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
    box.append(el('h2', 'rc-ab-t', 'Qual conta você quer conhecer?'), el('p', 'rc-ab-s', 'Unidades, contatos de comex, mercado e notícias de qualquer empresa do Brasil.'));
    const fm = el('form', 'rc-ab-busca'); fm.setAttribute('role', 'search');
    const inp = el('input', 'rc-ab-inp'); inp.type = 'search'; inp.placeholder = 'Buscar conta por nome ou CNPJ'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Buscar conta por nome ou CNPJ');
    const bt = el('button', 'rc-btn rc-btn-pri rc-ab-bt', 'Buscar'); bt.type = 'submit';
    fm.append(inp, bt); fm.addEventListener('submit', (e) => { e.preventDefault(); buscar(inp.value.trim()); });
    box.append(fm);
    if (mem.length) { const r = el('div', 'rc-ab-rec'); r.append(el('span', 'rc-ab-rot', 'Recentes:')); mem.forEach((q) => { const c = el('button', 'rc-btn', q); c.type = 'button'; c.addEventListener('click', () => buscar(q)); r.append(c); }); box.append(r); }
    const g = dash.data('cart_lista');
    if (g.status === 'ok' && g.data.length) {
      const grid = el('div', 'rc-ab-salvas');
      g.data.slice(0, 8).forEach((r) => { const c = el('button', 'rc-ab-conta'); c.type = 'button'; c.append(el('span', 'rc-ab-rot', '★ Conta salva'), el('b', null, r.nome), el('span', null, [r.cidade, r.setor].filter(Boolean).join(' · '))); c.addEventListener('click', () => rcVisita(r.cnpj || r.basico)); grid.append(c); });
      box.append(grid);
      if (g.data.length > 8) { const m = el('button', 'rc-btn rc-ab-mais', 'Ver todas as ' + g.data.length + ' contas salvas'); m.type = 'button'; m.addEventListener('click', () => rcAbrir('carteira')); box.append(m); }
    }
  });

  // No Início a busca grande substitui a do topo; nas outras telas a do topo continua
  const hoje = document.getElementById('hoje');
  const sync = () => document.documentElement.classList.toggle('rc-no-inicio', !!hoje && !hoje.hidden);
  if (hoje) { sync(); new MutationObserver(sync).observe(hoje, { attributes: true, attributeFilter: ['hidden'] }); }
  // ao abrir o Radar no Início, começa do topo (o endereço #hoje não deve rolar a página)
  if (hoje && !hoje.hidden) [0, 400, 1200].forEach((t) => setTimeout(() => { if (!hoje.hidden && window.scrollY < 400) window.scrollTo(0, 0); }, t));
})();
