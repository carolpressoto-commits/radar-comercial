/* Radar Comercial · tema claro e escuro
   Botão na barra de abas; a escolha fica no navegador (localStorage) e, sem escolha, segue o sistema. */
(function () {
  const raiz = document.documentElement;
  let salvo = null; try { salvo = localStorage.getItem('rc_tema'); } catch (e) {}
  const sistema = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  const aplicar = (t) => { raiz.dataset.tema = t; raiz.style.colorScheme = t === 'escuro' ? 'dark' : 'light'; document.querySelectorAll('.rc-tema-btn').forEach((b) => { b.setAttribute('aria-pressed', String(t === 'escuro')); b.querySelector('span').textContent = t === 'escuro' ? 'Claro' : 'Escuro'; b.setAttribute('aria-label', t === 'escuro' ? 'Mudar para tema claro' : 'Mudar para tema escuro'); }); };
  window.rcTema = () => raiz.dataset.tema || 'claro';
  const bar = document.querySelector('.rc-tabs');
  if (bar && !bar.querySelector('.rc-tema-btn')) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-tema-btn';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path class="rc-tema-lua" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/><g class="rc-tema-sol"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g></svg><span></span>';
    b.addEventListener('click', () => { const t = rcTema() === 'escuro' ? 'claro' : 'escuro'; try { localStorage.setItem('rc_tema', t); } catch (e) {} aplicar(t); document.dispatchEvent(new CustomEvent('rc-tema', { detail: t })); });
    bar.append(b);
  }
  aplicar(salvo === 'escuro' || salvo === 'claro' ? salvo : sistema);
})();
