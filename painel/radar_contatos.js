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
    let soCidade = !!cid;
    const box = document.createElement('div'); box.className = 'rc-ct';
    box.addEventListener('click', (e) => e.stopPropagation());
    const t = document.createElement('span'); t.className = 'rc-sec-t'; t.textContent = 'Contatos de comex'; box.append(t);
    // Página da empresa no LinkedIn: com ela, as buscas abrem a aba Pessoas da própria empresa
    const liLinha = document.createElement('div'); liLinha.className = 'rc-ct-dom';
    const liLab = document.createElement('label'); liLab.textContent = 'Página no LinkedIn';
    const liInp = document.createElement('input'); liInp.type = 'text'; liInp.placeholder = 'linkedin.com/company/nome-da-empresa'; liInp.className = 'rc-ct-inp rc-ct-inp-li'; liInp.autocomplete = 'off'; liInp.spellcheck = false;
    const liId = 'rc-li-' + String(chave).replace(/\W/g, ''); liInp.id = liId; liLab.htmlFor = liId;
    liInp.value = lerLi(chave);
    const liAchar = link('https://www.linkedin.com/search/results/companies/?keywords=' + encodeURIComponent(nome), 'Achar página');
    liLinha.append(liLab, liInp, liAchar); box.append(liLinha);
    if (cid) {
      const f = document.createElement('label'); f.className = 'rc-ct-onde';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = true;
      cb.addEventListener('change', () => { soCidade = cb.checked; pintarBuscas(); });
      f.append(cb, ' Só quem está em ' + cid + (onde.uf ? '/' + onde.uf : '')); box.append(f);
    }
    const buscas = document.createElement('div'); buscas.className = 'rc-ficha-links'; box.append(buscas);
    const aviso = document.createElement('p'); aviso.className = 'rc-hint'; box.append(aviso);
    const pintarBuscas = () => {
      buscas.replaceChildren();
      const slug = slugLi(liInp.value);
      const kc = soCidade ? ' ' + cid : '', gc = soCidade ? ' "' + cid + '"' : '';
      if (slug) {
        CARGOS_PAG.forEach(([rot, termo]) => buscas.append(link('https://www.linkedin.com/company/' + encodeURIComponent(slug) + '/people/?keywords=' + encodeURIComponent(termo + kc), rot)));
        buscas.append(link('https://www.linkedin.com/company/' + encodeURIComponent(slug) + '/people/' + (kc ? '?keywords=' + encodeURIComponent(cid) : ''), 'Todos'));
        buscas.append(link('https://www.google.com/search?q=' + encodeURIComponent('site:linkedin.com/in "' + nome + '"' + gc + ' (comex OR "comércio exterior" OR importação OR "supply chain" OR compras OR procurement)'), 'Pelo Google (sem login)'));
        aviso.textContent = 'Os botões abrem a aba Pessoas da empresa no LinkedIn, só com quem trabalha lá hoje. Exigem estar logada no LinkedIn no navegador que abrir; se não carregar, use "Pelo Google".';
      } else {
        const q = '"' + nome + '"';
        CARGOS.forEach(([rot, termos]) => buscas.append(link('https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(q + kc + ' ' + termos), rot)));
        buscas.append(link('https://www.google.com/search?q=' + encodeURIComponent('site:linkedin.com/in ' + q + gc + ' (comex OR "comércio exterior" OR importação OR "supply chain" OR compras OR procurement)'), 'Google + LinkedIn'));
        aviso.textContent = 'Sem a página da empresa, a busca é por nome e pode trazer gente de outras empresas. Clique em "Achar página", copie o link da empresa e cole acima.';
      }
    };
    liInp.addEventListener('change', () => { const sl = slugLi(liInp.value); if (liInp.value.trim() && !sl) { aviso.textContent = 'Link não reconhecido. Use o endereço da página da empresa, por exemplo linkedin.com/company/nome-da-empresa'; return; } liInp.value = sl ? 'linkedin.com/company/' + sl : ''; gravarLi(chave, sl); pintarBuscas(); });
    liInp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') liInp.dispatchEvent(new Event('change')); });
    pintarBuscas();

    const linha = document.createElement('div'); linha.className = 'rc-ct-dom';
    const lab = document.createElement('label'); lab.textContent = 'Domínio de e-mail';
    const inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = 'empresa.com.br'; inp.className = 'rc-ct-inp'; inp.autocomplete = 'off'; inp.spellcheck = false;
    const id = 'rc-ct-' + String(chave).replace(/\W/g, ''); inp.id = id; lab.htmlFor = id;
    inp.value = ler(chave);
    const achar = link('https://www.google.com/search?q=' + encodeURIComponent(nome + ' site oficial'), 'Achar site');
    linha.append(lab, inp, achar); box.append(linha);

    const fmt = document.createElement('div'); fmt.className = 'rc-ct-fmt'; box.append(fmt);
    const pintar = () => {
      const d = limpaDom(inp.value); fmt.replaceChildren();
      if (!d) { const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = 'Informe o domínio do site da empresa para ver os formatos de e-mail mais usados.'; fmt.append(p); return; }
      if (!valido(d)) { const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = 'Domínio inválido. Exemplo: empresa.com.br'; fmt.append(p); return; }
      const ul = document.createElement('ul');
      [['nome.sobrenome@', 'o mais comum em multinacionais'], ['nome@', ''], ['inicialsobrenome@', 'ex.: jsilva@'], ['nome.inicial@', 'ex.: joao.s@']].forEach(([f, obs]) => { const li = document.createElement('li'); const c = document.createElement('code'); c.textContent = f + d; li.append(c); if (obs) li.append(' ' + obs); ul.append(li); });
      fmt.append(ul);
      const lk = document.createElement('div'); lk.className = 'rc-ficha-links';
      lk.append(link('https://www.google.com/search?q=' + encodeURIComponent('"@' + d + '"'), 'Ver formato usado'));
      fmt.append(lk);
      const sim = document.createElement('div'); sim.className = 'rc-ct-sim';
      const sl = document.createElement('label'); sl.textContent = 'Simular e-mail da pessoa';
      const si = document.createElement('input'); si.type = 'text'; si.className = 'rc-ct-inp rc-ct-inp-li'; si.placeholder = 'Nome ou link do perfil (linkedin.com/in/...)'; si.autocomplete = 'off'; si.spellcheck = false;
      const sid = 'rc-sim-' + String(chave).replace(/\W/g, ''); si.id = sid; sl.htmlFor = sid;
      const res = document.createElement('div'); res.className = 'rc-ct-res';
      const simular = () => {
        res.replaceChildren(); const toks = nomeDe(si.value); if (!toks.length) return;
        const lista = emailsDe(toks, d);
        const ol = document.createElement('ol'); lista.forEach((e) => { const li = document.createElement('li'); const c = document.createElement('code'); c.textContent = e; li.append(c); ol.append(li); });
        const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'rc-btn rc-linkbtn'; cp.textContent = 'Copiar todos';
        cp.addEventListener('click', (ev) => { ev.stopPropagation(); const txt = lista.join('; '); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { cp.textContent = 'Copiado'; setTimeout(() => { cp.textContent = 'Copiar todos'; }, 1500); }).catch(() => { cp.textContent = 'Selecione e copie'; }); });
        const h = document.createElement('p'); h.className = 'rc-hint'; h.textContent = 'Ordem do mais provável para o menos provável. Se o "Ver formato usado" mostrar o padrão da empresa, use só o que segue esse padrão.';
        res.append(ol, cp, h);
      };
      si.addEventListener('input', simular);
      si.addEventListener('keydown', (e) => e.stopPropagation());
      sim.append(sl, si); fmt.append(sim, res);
      const p = document.createElement('p'); p.className = 'rc-hint'; p.textContent = 'O formato é uma hipótese. Confirme com o "Ver formato usado" ou num verificador antes de enviar: e-mail que volta prejudica a entrega dos próximos.';
      fmt.append(p);
    };
    inp.addEventListener('change', () => { const d = limpaDom(inp.value); inp.value = d; gravar(chave, valido(d) ? d : ''); pintar(); });
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.dispatchEvent(new Event('change')); });
    pintar();
    return box;
  };
})();
