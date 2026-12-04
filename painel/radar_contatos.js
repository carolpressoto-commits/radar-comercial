/* Radar Comercial · contatos de comex
   Buscas por cargo que abrem no LinkedIn da usuária e ajudante de formato de e-mail corporativo.
   O painel não guarda pessoas: só o domínio da empresa, no navegador. */
(function () {
  const CARGOS = [
    ['Comex', 'comex OR "comércio exterior"'],
    ['Importação', 'importação OR import'],
    ['Supply chain', '"supply chain" OR logística'],
    ['Compras', 'compras OR procurement']
  ];
  const limpaDom = (v) => String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').replace(/^.*@/, '');
  const valido = (d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d);
  const ler = (k) => { try { return localStorage.getItem('rc_dom_' + k) || ''; } catch (e) { return ''; } };
  const gravar = (k, v) => { try { v ? localStorage.setItem('rc_dom_' + k, v) : localStorage.removeItem('rc_dom_' + k); } catch (e) {} };
  const CARGOS_PAG = [['Comex', 'comex'], ['Comércio exterior', 'comércio exterior'], ['Importação', 'importação'], ['Supply chain', 'supply chain'], ['Logística', 'logística'], ['Compras', 'compras'], ['Procurement', 'procurement']];
  const slugLi = (v) => { const m = String(v || '').trim().match(/linkedin\.com\/(?:company|showcase)\/([^\/?#\s]+)/i) || String(v || '').trim().match(/^([a-z0-9][a-z0-9-_%.]*)$/i); return m ? decodeURIComponent(m[1]).toLowerCase() : ''; };
  const lerLi = (k) => { const s = (() => { try { return localStorage.getItem('rc_li_' + k) || ''; } catch (e) { return ''; } })(); return s ? 'linkedin.com/company/' + s : ''; };
  const gravarLi = (k, v) => { try { v ? localStorage.setItem('rc_li_' + k, v) : localStorage.removeItem('rc_li_' + k); } catch (e) {} };
  const PART = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'di', 'del', 'van', 'von', 'la', 'le']);
  const semAc = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nomeDe = (v) => {
    const t = String(v || '').trim(); const m = t.match(/linkedin\.com\/in\/([^\/?#\s]+)/i);
    const base = m ? decodeURIComponent(m[1]).replace(/[-_]+/g, ' ') : t;
    return semAc(base).replace(/[^a-z ]+/g, ' ').split(/\s+/).filter((w) => w && !PART.has(w) && !(m && /^[a-z]{1,2}$/.test(w) && w !== base.split(' ')[0]));
  };
  const emailsDe = (toks, d) => {
    if (!toks.length) return [];
    const f = toks[0], l = toks.length > 1 ? toks[toks.length - 1] : '', m = toks.length > 2 ? toks[1] : '';
    const v = l ? [f + '.' + l, f[0] + l, f + l, f, f + '_' + l, f[0] + '.' + l, f + '.' + l[0], l + '.' + f, l] : [f];
    if (m) v.splice(2, 0, f + '.' + m, f[0] + m);
    return [...new Set(v)].map((x) => x + '@' + d);
  };
  const link = (u, t) => { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.className = 'rc-btn rc-linkbtn'; a.textContent = t; a.addEventListener('click', (e) => e.stopPropagation()); return a; };

  window.rcContatos = (nome, chave, onde) => {
    const cid = onde && onde.cidade ? onde.cidade : '';
    const fant = (onde && onde.fantasia) || '';
    let soCidade = !!cid;
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const box = el('div', 'rc-ct rc-ct2');
    box.addEventListener('click', (e) => e.stopPropagation());

    // ---------- cartão 1: pessoas ----------
    const c1 = el('section', 'rc-ct-card');
    const h1 = el('div', 'rc-ct-h'); h1.append(el('h3', null, 'Pessoas na empresa'));
    if (cid) {
      const sw = el('label', 'rc-ct-sw'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = true;
      cb.addEventListener('change', () => { soCidade = cb.checked; pintarBuscas(); });
      sw.append(cb, el('span', 'rc-ct-sw-ui'), el('span', null, 'Só ' + cid + (onde.uf ? '/' + onde.uf : '')));
      h1.append(sw);
    }
    c1.append(h1);
    const gLi = el('div', 'rc-ct-grupo'); const gLiT = el('span', 'rc-ct-rot', 'No LinkedIn'); const gLiB = el('div', 'rc-ct-btns'); gLi.append(gLiT, gLiB);
    const gGo = el('div', 'rc-ct-grupo'); gGo.append(el('span', 'rc-ct-rot', 'Pelo Google, sem login')); const gGoB = el('div', 'rc-ct-btns'); gGo.append(gGoB);
    const aviso = el('p', 'rc-ct-nota');
    c1.append(gLi, gGo);
    // página da empresa (melhora a busca)
    const pg = el('div', 'rc-ct-pg');
    const liId = 'rc-li-' + String(chave).replace(/\W/g, '');
    const liLab = el('label', 'rc-ct-rot', 'Página da empresa no LinkedIn'); liLab.htmlFor = liId;
    const liRow = el('div', 'rc-ct-row');
    const liInp = el('input', 'rc-input rc-ct-inp-li'); liInp.type = 'text'; liInp.placeholder = 'linkedin.com/company/nome-da-empresa'; liInp.autocomplete = 'off'; liInp.spellcheck = false; liInp.id = liId;
    liInp.value = lerLi(chave);
    const liAchar = link('https://www.linkedin.com/search/results/companies/?keywords=' + encodeURIComponent(rcLiNome(nome, fant)), 'Achar página ↗');
    liRow.append(liInp, liAchar); pg.append(liLab, liRow, aviso); c1.append(pg);
    const pintarBuscas = () => {
      gLiB.replaceChildren(); gGoB.replaceChildren();
      const slug = slugLi(liInp.value);
      const kc = soCidade ? ' ' + cid : '', gc = soCidade ? ' "' + cid + '"' : '';
      if (slug) {
        CARGOS_PAG.forEach(([rot, termo]) => gLiB.append(link('https://www.linkedin.com/company/' + encodeURIComponent(slug) + '/people/?keywords=' + encodeURIComponent(termo + kc), rot)));
        gLiB.append(link('https://www.linkedin.com/company/' + encodeURIComponent(slug) + '/people/' + (kc ? '?keywords=' + encodeURIComponent(cid) : ''), 'Todos'));
        gLiT.textContent = 'No LinkedIn · página da empresa';
        aviso.textContent = 'Página conectada: as buscas mostram só quem trabalha lá hoje. Precisa estar logada no LinkedIn.';
        pg.classList.add('rc-ct-pg-ok');
      } else {
        const q = '"' + rcLiNome(nome, fant) + '"';
        CARGOS.forEach(([rot, termos]) => gLiB.append(link('https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(q + kc + ' ' + termos), rot)));
        gLiT.textContent = 'No LinkedIn · busca pelo nome';
        aviso.textContent = 'Cole o link da página da empresa para buscar só quem trabalha lá hoje. Sem ele, a busca é pelo nome e pode trazer outras empresas.';
        pg.classList.remove('rc-ct-pg-ok');
      }
      gGoB.append(link(rcLiGoogleUrl(nome, fant, gc, true), 'Decisores'), link(rcLiGoogleUrl(nome, fant, gc, 'ana'), 'Analistas'));
    };
    liInp.addEventListener('change', () => { const sl = slugLi(liInp.value); if (liInp.value.trim() && !sl) { aviso.textContent = 'Link não reconhecido. Use o endereço da página da empresa, por exemplo linkedin.com/company/nome-da-empresa'; return; } liInp.value = sl ? 'linkedin.com/company/' + sl : ''; gravarLi(chave, sl); pintarBuscas(); });
    liInp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') liInp.dispatchEvent(new Event('change')); });
    pintarBuscas();
    box.append(c1);

    // ---------- cartão 2: e-mail ----------
    const c2 = el('section', 'rc-ct-card');
    const h2 = el('div', 'rc-ct-h'); h2.append(el('h3', null, 'E-mail corporativo')); c2.append(h2);
    const id = 'rc-ct-' + String(chave).replace(/\W/g, '');
    const lab = el('label', 'rc-ct-rot', 'Domínio da empresa'); lab.htmlFor = id;
    const row = el('div', 'rc-ct-row');
    const inp = el('input', 'rc-input'); inp.type = 'text'; inp.placeholder = 'empresa.com.br'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.id = id;
    inp.value = ler(chave);
    row.append(inp, link('https://www.google.com/search?q=' + encodeURIComponent(rcLiNome(nome, fant) + ' site oficial'), 'Achar site ↗'));
    c2.append(lab, row);
    const fmt = el('div', 'rc-ct-fmt'); c2.append(fmt);
    const pintar = () => {
      const d = limpaDom(inp.value); fmt.replaceChildren();
      if (!d) { fmt.append(el('p', 'rc-ct-nota', 'Informe o domínio do site para ver os formatos de e-mail mais usados.')); return; }
      if (!valido(d)) { fmt.append(el('p', 'rc-ct-nota', 'Domínio inválido. Exemplo: empresa.com.br')); return; }
      const tb = el('table', 'rc-ct-tab'); const tbody = el('tbody');
      [['nome.sobrenome', 'joao.silva', 'mais comum'], ['nome', 'joao', ''], ['inicial + sobrenome', 'jsilva', ''], ['nome.inicial', 'joao.s', '']].forEach(([f, ex, tag]) => {
        const tr = el('tr'); const a = el('td'); a.append(el('span', null, f)); if (tag) a.append(el('span', 'rc-ct-tag', tag));
        const b = el('td'); b.append(el('code', null, ex + '@' + d)); tr.append(a, b); tbody.append(tr);
      });
      tb.append(tbody); fmt.append(tb);
      const acoes = el('div', 'rc-ct-btns'); acoes.append(link('https://www.google.com/search?q=' + encodeURIComponent('"@' + d + '"'), 'Ver formato usado ↗')); fmt.append(acoes);
      const sid = 'rc-sim-' + String(chave).replace(/\W/g, '');
      const sl = el('label', 'rc-ct-rot', 'Simular e-mail de uma pessoa'); sl.htmlFor = sid;
      const si = el('input', 'rc-input'); si.type = 'text'; si.placeholder = 'Nome ou link do perfil (linkedin.com/in/...)'; si.autocomplete = 'off'; si.spellcheck = false; si.id = sid;
      const res = el('div', 'rc-ct-res');
      const simular = () => {
        res.replaceChildren(); const toks = nomeDe(si.value); if (!toks.length) return;
        const lista = emailsDe(toks, d);
        const ol = el('ol'); lista.forEach((e) => { const li = el('li'); li.append(el('code', null, e)); ol.append(li); });
        const cp = el('button', 'rc-btn', 'Copiar todos'); cp.type = 'button';
        cp.addEventListener('click', (ev) => { ev.stopPropagation(); const txt = lista.join('; '); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { cp.textContent = 'Copiado'; setTimeout(() => { cp.textContent = 'Copiar todos'; }, 1500); }).catch(() => { cp.textContent = 'Selecione e copie'; }); });
        res.append(ol, cp, el('p', 'rc-ct-nota', 'Do mais provável ao menos provável. Se o "Ver formato usado" mostrar o padrão da empresa, fique só com o que segue esse padrão.'));
      };
      si.addEventListener('input', simular); si.addEventListener('keydown', (e) => e.stopPropagation());
      const sim = el('div', 'rc-ct-sim'); sim.append(sl, si, res); fmt.append(sim);
      fmt.append(el('p', 'rc-ct-nota', 'O formato é hipótese. Confirme antes de enviar: e-mail que volta prejudica a entrega dos próximos.'));
    };
    inp.addEventListener('change', () => { const d = limpaDom(inp.value); inp.value = d; gravar(chave, valido(d) ? d : ''); pintar(); });
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.dispatchEvent(new Event('change')); });
    pintar();
    box.append(c2);
    return box;
  };
})();
