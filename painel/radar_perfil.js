/* Radar Comercial · perfil da empresa buscado na hora
   1. Matriz e CNPJ de qualquer setor: cadastro da Receita pela BrasilAPI (reserva: minhareceita.org), para empresas
      e matrizes fora da base do Radar (a base só tem indústria e atacado de médio e grande porte).
   2. País de origem, ano de fundação e uma história curta: Wikidata e Wikipedia, só quando o item é de fato uma
      empresa com o mesmo nome. Tudo fica guardado no navegador para não repetir a consulta. */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const ler = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const jget = async (url, ms) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 9000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } };

  // ---------- CNPJ ----------
  const dv = (base) => { const calc = (s, w) => { const t = s.split('').reduce((a, d, i) => a + +d * w[i], 0) % 11; return t < 2 ? 0 : 11 - t; };
    const d1 = calc(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]); const d2 = calc(base + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]); return '' + d1 + d2; };
  window.rcCnpjMatriz = (raiz) => { const b = String(raiz).replace(/\D/g, '').slice(0, 8).padStart(8, '0') + '0001'; return b + dv(b); };
  const paisBR = (x) => { const t = rcTitulo(String(x || '')); const m = t.match(/^([^,]+),\s*(.+)$/); return m ? m[2].charAt(0).toUpperCase() + m[2].slice(1) + ' ' + m[1] : t; };
  const fmtCnpj = (c) => c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  window.rcCnpjFicha = async (cnpj) => {
    const c = String(cnpj).replace(/\D/g, ''); const k = 'rc_cnpj_' + c; const cx = ler(k); if (cx && Date.now() - cx.t < 30 * 864e5) return cx.d;
    let d = null;
    try { const r = await jget('https://brasilapi.com.br/api/cnpj/v1/' + c); d = { cnpj: c, razao: r.razao_social, fantasia: r.nome_fantasia, cidade: r.municipio, uf: r.uf, cnae: r.cnae_fiscal, atividade: r.cnae_fiscal_descricao, capital: +r.capital_social || 0, abertura: r.data_inicio_atividade, situacao: r.descricao_situacao_cadastral, porte: r.porte, socios: (r.qsa || []).map((s) => ({ nome: s.nome_socio, pais: s.pais, pj: /Jur[ií]dica/i.test(s.qualificacao_socio || '') })), fonte: 'BrasilAPI (Receita Federal)' }; }
    catch (e) {
      try { const r = await jget('https://minhareceita.org/' + c); d = { cnpj: c, razao: r.razao_social, fantasia: r.nome_fantasia, cidade: r.municipio, uf: r.uf, cnae: r.cnae_fiscal, atividade: r.cnae_fiscal_descricao, capital: +r.capital_social || 0, abertura: r.data_inicio_atividade, situacao: r.descricao_situacao_cadastral, porte: r.porte, socios: (r.qsa || []).map((s) => ({ nome: s.nome_socio, pais: s.pais, pj: /Jur[ií]dica/i.test(s.qualificacao_socio || '') })), fonte: 'Minha Receita (Receita Federal)' }; }
      catch (e2) { d = null; }
    }
    if (d) gravar(k, { t: Date.now(), d });
    return d;
  };

  // ---------- origem e história ----------
  const EMPRESA = new Set(['Q4830453', 'Q6881511', 'Q891723', 'Q783794', 'Q167037', 'Q658255', 'Q1589009', 'Q219577', 'Q18388277', 'Q1058914', 'Q21980538', 'Q431289', 'Q13235160', 'Q936518', 'Q786820']); // empresa, sociedade, S.A. aberta, companhia, corporação, subsidiária, fechada, holding, tecnologia, software, organização comercial, marca, fabricante, aeroespacial, montadora
  const WD = 'https://www.wikidata.org/w/api.php?origin=*&format=json&';
  const val = (ent, p) => { const c = ent.claims && ent.claims[p]; return c && c[0] && c[0].mainsnak && c[0].mainsnak.datavalue ? c[0].mainsnak.datavalue.value : null; };
  window.rcEmpresaOrigem = async (nome) => {
    const q = String(nome || '').trim(); if (q.length < 3) return null;
    const k = 'rc_origem_' + norm(q); const cx = ler(k); if (cx && Date.now() - cx.t < 60 * 864e5) return cx.d;
    let d = null;
    try {
      const ids = [];
      for (const lg of ['pt', 'en']) { const s = await jget(WD + 'action=wbsearchentities&type=item&limit=7&language=' + lg + '&search=' + encodeURIComponent(q)); (s.search || []).forEach((x) => { if (!ids.includes(x.id)) ids.push(x.id); }); }
      if (ids.length) {
        const g = await jget(WD + 'action=wbgetentities&props=claims|sitelinks|labels&languages=pt|en&ids=' + ids.slice(0, 12).join('|'));
        const alvo = norm(q).split(' ')[0];
        const ent = ids.map((i) => g.entities[i]).find((e) => {
          if (!e || !e.claims) return false;
          const tipos = (e.claims.P31 || []).map((c) => c.mainsnak.datavalue && c.mainsnak.datavalue.value.id);
          const rot = norm((e.labels.pt || e.labels.en || {}).value);
          return tipos.some((t) => EMPRESA.has(t)) && rot.split(' ').includes(alvo);
        });
        if (ent) {
          const inc = val(ent, 'P571'); const ano = inc && inc.time ? +inc.time.slice(1, 5) : null;
          const pais = val(ent, 'P495') || val(ent, 'P17'); const loc = val(ent, 'P740'); const sede = val(ent, 'P159');
          const precisa = [pais, loc, sede].filter(Boolean).map((v) => v.id);
          const L = precisa.length ? await jget(WD + 'action=wbgetentities&props=labels|claims&languages=pt|en&ids=' + [...new Set(precisa)].join('|')) : { entities: {} };
          const lab = (v) => (v && L.entities[v.id] ? (L.entities[v.id].labels.pt || L.entities[v.id].labels.en || {}).value : null);
          // país onde a empresa nasceu: local de fundação (país dele), senão país do item
          let paisOrigem = null;
          if (loc && L.entities[loc.id]) { const pl = val(L.entities[loc.id], 'P17'); if (pl) { const l2 = await jget(WD + 'action=wbgetentities&props=labels&languages=pt|en&ids=' + pl.id); const e2 = l2.entities[pl.id]; paisOrigem = e2 ? (e2.labels.pt || e2.labels.en || {}).value : null; } }
          if (!paisOrigem) paisOrigem = lab(pais);
          const sl = ent.sitelinks || {}; const wiki = sl.ptwiki ? ['pt', sl.ptwiki.title] : sl.enwiki ? ['en', sl.enwiki.title] : null;
          let hist = null, url = null;
          if (wiki) { const s = await jget('https://' + wiki[0] + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(wiki[1].replace(/ /g, '_'))); hist = s.extract || null; url = s.content_urls && s.content_urls.desktop ? s.content_urls.desktop.page : null; }
          if (hist) { const fr = hist.match(/[^.!?]+[.!?]+/g) || [hist]; hist = fr.slice(0, 3).join('').trim(); if (hist.length > 420) hist = hist.slice(0, 417).replace(/\s+\S*$/, '') + '…'; }
          d = { nome: (ent.labels.pt || ent.labels.en || {}).value, pais: paisOrigem, ano, local: lab(loc), sede: lab(sede), hist, lingua: wiki && wiki[0], url, wd: 'https://www.wikidata.org/wiki/' + ent.id };
        }
      }
    } catch (e) { d = null; }
    gravar(k, { t: Date.now(), d });
    return d;
  };

  // ---------- enriquecer "Pontos relevantes" ----------
  window.rcPerfilPontos = (ul, info) => {
    if (!ul || ul.dataset.perfil === info.basico) return; ul.dataset.perfil = info.basico;
    const topo = (li) => ul.prepend(li);
    const carregando = el('li', 'rc-perfil-load', 'Buscando país de origem e história…'); ul.append(carregando);
    window.rcEmpresaOrigem(info.nome).then((o) => {
      carregando.remove();
      if (!o || (!o.pais && !o.hist)) return;
      if (o.hist) {
        const li = el('li', 'rc-perfil-hist'); li.append(el('b', null, 'História: '), o.hist + ' ');
        if (o.url) { const a = el('a', null, 'Wikipedia' + (o.lingua === 'en' ? ' (em inglês)' : '') + ' ↗'); a.href = o.url; a.target = '_blank'; a.rel = 'noopener'; li.append(a); }
        topo(li);
      }
      if (o.pais) {
        const li = el('li', 'rc-perfil-origem'); li.append(el('b', null, 'Origem: '), o.pais + (o.local && o.local !== o.pais ? ' (' + o.local + ')' : '') + (o.ano ? ', fundada em ' + o.ano : '') + (o.sede && o.sede !== o.local ? '. Sede: ' + o.sede : '') + '. ');
        const a = el('a', null, 'Wikidata ↗'); a.href = o.wd; a.target = '_blank'; a.rel = 'noopener'; li.append(a); topo(li);
      }
    }).catch(() => carregando.remove());
    // matriz na Receita: completa a matriz que não está na base e mostra os sócios empresa no exterior (quem controla o grupo)
    const liM = [...ul.querySelectorAll('li')].find((x) => /A matriz não está na base/.test(x.textContent));
    const liS = [...ul.querySelectorAll('li')].find((x) => /^Multinacional, com sócio/.test(x.textContent));
    const cn = window.rcCnpjMatriz(info.basico);
    window.rcCnpjFicha(cn).then((f) => {
      if (!f) return;
      if (liM) liM.textContent = 'Matriz em ' + rcTitulo(f.cidade || '') + '/' + f.uf + ', CNPJ ' + fmtCnpj(cn) + ': ' + (f.atividade || 'atividade não informada').toLowerCase() + (f.capital ? ', capital social de ' + rcBRL(f.capital) : '') + '.';
      const ext = (f.socios || []).filter((x) => x.pj && x.pais && !/brasil/i.test(x.pais));
      if (ext.length && liS) liS.textContent = 'Controle no exterior: ' + ext.slice(0, 3).map((x) => rcTitulo(x.nome) + ' (' + paisBR(x.pais) + ')').join('; ') + '. País do sócio nem sempre é a origem do grupo: holdings costumam ficar em paraísos fiscais.';
    });
  };

  // ---------- busca por CNPJ fora da base ----------
  window.rcCnpjFora = (box, digitos) => {
    const d = String(digitos).replace(/\D/g, ''); if (d.length < 8) return;
    const cn = d.length >= 14 ? d.slice(0, 14) : window.rcCnpjMatriz(d);
    const card = el('div', 'rc-block rc-fora'); card.append(el('p', 'rc-hint', 'Buscando o CNPJ na Receita…')); box.append(card);
    window.rcCnpjFicha(cn).then((f) => {
      card.replaceChildren();
      if (!f) { card.append(el('p', 'rc-hint', 'CNPJ ' + fmtCnpj(cn) + ' não encontrado na Receita.')); return; }
      const h = el('h2', null, rcTitulo(f.fantasia || f.razao || '')); card.append(h);
      card.append(el('p', 'rc-card-sub', [f.fantasia ? rcTitulo(f.razao) : null, 'CNPJ ' + fmtCnpj(cn), rcTitulo(f.cidade || '') + '/' + f.uf].filter(Boolean).join(' · ')));
      const ul = el('ul'); const li = (t) => ul.append(el('li', null, t));
      li('Atividade principal: ' + (f.atividade || '—') + (f.cnae ? ' (CNAE ' + f.cnae + ')' : '') + '.');
      li([f.situacao ? 'Situação ' + String(f.situacao).toLowerCase() : null, f.abertura ? 'aberta em ' + String(f.abertura).split('-').reverse().join('/') : null, f.capital ? 'capital social de ' + rcBRL(f.capital) : null, f.porte ? 'porte ' + String(f.porte).toLowerCase() : null].filter(Boolean).join(', ') + '.');
      const ext = (f.socios || []).filter((s) => s.pj && s.pais && !/brasil/i.test(s.pais)); if (ext.length) li('Controle no exterior: ' + ext.slice(0, 3).map((s) => rcTitulo(s.nome) + ' (' + paisBR(s.pais) + ')').join('; ') + '.');
      card.append(ul);
      const nota = el('p', 'rc-hint', 'Fora da base do Radar: sem unidades, mercado da cidade e briefing. Fonte: ' + f.fonte + '.'); card.append(nota);
      const o = el('ul', 'rc-fora-perfil'); card.append(o); window.rcPerfilPontos(o, { basico: cn.slice(0, 8), nome: f.fantasia || f.razao, temMatriz: true });
    });
  };
})();
