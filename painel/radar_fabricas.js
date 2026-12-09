/* Radar Comercial · Prospecção > Sinais: novas fábricas grandes no Brasil
   Estabelecimentos industriais (CNAE 10 a 33) de médio e grande porte abertos no ano, pelo cadastro da Receita.
   Capital social é da empresa inteira, então uma filial nova de um grupo grande aparece com o capital do grupo: os selos
   dizem o que é sinal de verdade (empresa nova, primeira unidade do grupo no estado, capital estrangeiro). */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const ind = (c) => { const d = +String(c).slice(0, 2); return d >= 10 && d <= 33; };
  const bas = (c) => String(c).replace(/\D/g, '').slice(0, 8);
  const LIM = 10e6; let lim = 12, filtro = '';
  dash.calc('al_fab', {
    inputs: ['fabricas_br'],
    fn: (rows) => {
      const Y = String(rows.reduce((m, e) => Math.max(m, +e.desde || 0), 0));
      const porGrupo = new Map(); rows.forEach((e) => { const b = bas(e.cnpj); if (!porGrupo.has(b)) porGrupo.set(b, []); porGrupo.get(b).push(e); });
      const out = [];
      rows.forEach((e) => {
        if (String(e.desde) !== Y || !ind(e.cnae)) return; const cap = +e.capital_social || 0; if (cap < LIM) return;
        const g = porGrupo.get(bas(e.cnpj)) || [];
        const nova = e.tipo === 'Matriz' || g.every((x) => String(x.desde) >= Y);
        const primUF = !g.some((x) => x !== e && x.uf === e.uf && String(x.desde) < Y);
        const estr = e.capital_origem === 'Multinacional';
        const novasGrupo = g.filter((x) => String(x.desde) === Y).length;
        // nota: empresa nova e primeira unidade no estado valem mais; grupo abrindo muitas filiais no ano (cadastro) vale menos
        const nota = (nova ? 3 : 0) + (primUF ? 2 : 0) + (estr ? 1 : 0) + Math.min(2, Math.log10(cap / LIM)) - (novasGrupo > 3 ? 2 : 0);
        out.push({ Y, e, cap, nova, primUF, estr, novasGrupo, nota });
      });
      return out.sort((a, b) => b.nota - a.nota || b.cap - a.cap);
    },
  });
  dash.draw('al_fabricas', (box) => {
    box.replaceChildren();
    box.append(el('h2', null, 'Novas fábricas grandes'));
    const g = dash.data('al_fab'); const cn = dash.data('fabricas_cnaes');
    if (g.status !== 'ok') { box.append(el('p', 'rc-hint', g.status === 'error' ? 'Não foi possível carregar o cadastro.' : 'Carregando o cadastro de fábricas…')); return; }
    const uf = (window.rcAl && rcAl.uf) || '';
    const desc = new Map(cn.status === 'ok' ? cn.data.map((c) => [String(c.cnae), c.descricao]) : []);
    const seg = el('div', 'rc-seg'); [['', 'Todas'], ['nova', 'Empresas novas'], ['uf', 'Primeira no estado'], ['estr', 'Capital estrangeiro']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(filtro === k)); b.addEventListener('click', () => { filtro = k; lim = 12; dash.draw('al_fabricas'); }); seg.append(b); });
    box.append(seg);
    const rows = g.data.filter((r) => (!uf || r.e.uf === uf) && (!filtro || (filtro === 'nova' ? r.nova : filtro === 'uf' ? r.primUF : r.estr)));
    box.append(el('p', 'rc-hint', rcNum(rows.length) + ' fábricas abertas em ' + (g.data[0] ? g.data[0].Y : '') + (uf ? ' em ' + uf : ' no Brasil') + ', capital social a partir de R$ 10 mi. Mais relevantes primeiro.'));
    if (!rows.length) return;
    const ul = el('ul', 'rc-fab-lista');
    rows.slice(0, lim).forEach((r) => {
      const e = r.e; const li = el('li', 'rc-fab');
      const nm = el('button', 'rc-mc-emp-bt', rcTitulo((String(e.nome_fantasia || '').replace(/[*\s.]/g, '') ? e.nome_fantasia : '') || e.razao_social)); nm.type = 'button'; nm.title = 'Abrir o briefing da empresa';
      nm.addEventListener('click', () => { const b = bas(e.cnpj); dash.setParams({ em: b, em_b: b, pv: b, pv_u: null }); rcAbrir('visita'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      const tags = el('span', 'rc-fab-tags');
      if (r.nova) tags.append(el('span', 'rc-badge rc-fab-nova', 'Empresa nova'));
      if (r.primUF) tags.append(el('span', 'rc-badge', 'Primeira no estado'));
      if (r.estr) tags.append(el('span', 'rc-badge', 'Estrangeira' + (e.pais_socio ? ' · ' + e.pais_socio : '')));
      if (r.novasGrupo > 3) tags.append(el('span', 'rc-badge rc-fab-fraco', r.novasGrupo + ' unidades do grupo no ano'));
      const l1 = el('div', 'rc-fab-l1'); l1.append(nm, tags);
      const l2 = el('div', 'rc-hint', [e.cidade + '/' + e.uf, e.tipo, (desc.get(String(e.cnae)) || 'CNAE ' + e.cnae), 'capital ' + rcUSD(r.cap).replace('US$', 'R$')].join(' · '));
      li.append(l1, l2); ul.append(li);
    });
    box.append(ul);
    if (rows.length > lim) { const m = el('button', 'rc-btn rc-linkbtn', 'Ver mais ' + Math.min(12, rows.length - lim)); m.type = 'button'; m.addEventListener('click', () => { lim += 12; dash.draw('al_fabricas'); }); box.append(m); }
    box.append(el('p', 'rc-hint', 'Fonte: cadastro de CNPJ da Receita, estabelecimentos ativos de médio e grande porte. O capital social é o da empresa inteira; numa filial nova de um grupo grande ele não mede o tamanho da fábrica. Data de abertura: ano.'));
  });
})();
