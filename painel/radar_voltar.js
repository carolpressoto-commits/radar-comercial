// Seta de voltar: guarda a tela, os filtros e a rolagem antes de cada navegação
(() => {
  const pilha = [];
  const atual = () => { const p = [...document.querySelectorAll('.rc-panel')].find((s) => !s.hidden); return p ? p.id : null; };
  const bt = document.createElement('button');
  bt.type = 'button'; bt.className = 'rc-voltar'; bt.hidden = true; bt.setAttribute('aria-label', 'Voltar para a tela anterior');
  bt.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Voltar</span>';
  (document.querySelector('.rc') || document.body).append(bt);
  const sync = () => { bt.hidden = !pilha.length; if (pilha.length) bt.title = 'Voltar para ' + (pilha[pilha.length - 1].nome || 'a tela anterior'); };
  let voltando = false;
  const embrulha = (fn) => (id) => {
    const antes = atual(), snap = { ...dash.params() }, y = window.scrollY;
    const nomeAntes = (document.querySelector('.rc-tab[aria-selected="true"]') || {}).textContent;
    fn(id);
    if (!voltando && antes && atual() !== antes) { pilha.push({ painel: antes, params: snap, y, nome: nomeAntes }); if (pilha.length > 30) pilha.shift(); sync(); }
  };
  window.rcAbrir = embrulha(window.rcAbrir);
  bt.addEventListener('click', () => {
    const s = pilha.pop(); if (!s) return;
    voltando = true;
    const limpa = {}; Object.keys(dash.params()).forEach((k) => { if (!(k in s.params)) limpa[k] = null; });
    dash.setParams({ ...limpa, ...s.params });
    window.rcAbrir(s.painel);
    voltando = false; sync();
    setTimeout(() => window.scrollTo({ top: s.y, behavior: 'instant' }), 80);
  });
})();
