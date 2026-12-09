/* Todo bloco com título pode ser minimizado (toque no título). Abertos por padrão só os principais de cada tela. */
(function () {
  const ABERTOS = /^(Mapa do Brasil|Cidades em crescimento|Ranking de prospects|Contas salvas$|Análise setorial|Pontos relevantes|Ângulo comercial|Mercado em volta da empresa|Rotas internacionais|Novas fábricas grandes|Notícias por setor|Mercado$|Principais variações|Comparação|Métricas e fórmulas|Como o ICMS entra|Sinais|Alertas de oportunidade|Visão internacional|Comparáveis)/;
  const estado = new Map();
  const titulo = (h) => (h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.textContent : h.textContent).trim().replace(/[:·].*$/, '').trim();
  const prepara = (raiz) => raiz.querySelectorAll('.rc-block, .rc-an-sec, .rc-em-sec').forEach((b) => {
    if (b.matches('details, #pv, .rc-em-head, .rc-l2-sec') || b.closest('.rc-ab')) return;
    const h = b.querySelector(':scope > h2'); if (!h || !h.textContent.trim()) return;
    const k = titulo(h); if (!k) return;
    if (b.dataset.dobra === k) return;
    b.dataset.dobra = k; b.classList.add('rc-dobra');
    h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', 'true');
    const aplica = (aberto) => { b.classList.toggle('rc-fechado', !aberto); h.setAttribute('aria-expanded', String(aberto)); };
    aplica(estado.has(k) ? estado.get(k) : (ABERTOS.test(k) || !!b.closest('[data-draw="pv_mapa"], #comparar, .rc-setores-um')));
    if (!h.dataset.dobraOk) {
      h.dataset.dobraOk = '1';
      const alterna = () => { const ab = b.classList.contains('rc-fechado'); estado.set(b.dataset.dobra, ab); aplica(ab); };
      h.addEventListener('click', (e) => { if (e.target.closest('button, a, select, input')) return; alterna(); });
      h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alterna(); } });
    }
  });
  const r = document.querySelector('.rc'); if (!r) return;
  let t = null; const roda = () => { clearTimeout(t); t = setTimeout(() => prepara(r), 30); };
  prepara(r); new MutationObserver(roda).observe(r, { childList: true, subtree: true });
})();
