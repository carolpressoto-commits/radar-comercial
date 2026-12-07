/* Radar Comercial · Mercado > Cidades
   Importação e exportação por município, Brasil inteiro (Comexstat, domicílio fiscal de quem importa ou exporta).
   Recorte geográfico em cascata: Brasil > região do país > estado > região do estado (IBGE intermediária) > cidade.
   Dois modos: Visão geral do recorte e Comparar cidades (quaisquer duas cidades do Brasil).
   Parâmetros: geo_rg, geo_uf, geo_ri, geo_cid (código IBGE), ci_modo ('cmp'), cmp_a, cmp_b; usa também fluxo, setor, sh4, pais e orig. */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n = (v) => +v || 0;
  const SET = { A: 'Automotivo', C: 'Consumo', F: 'Farmacêutico', H: 'Hi tech', I: 'Industrial', O: 'Outros' };
  const SETK = Object.fromEntries(Object.entries(SET).map(([k, v]) => [v, k]));
  const RGS = ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'];
  const UFN = { AC: 'Acre', AL: 'Alagoas', AM: 'Amazonas', AP: 'Amapá', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MG: 'Minas Gerais', MS: 'Mato Grosso do Sul', MT: 'Mato Grosso', PA: 'Pará', PB: 'Paraíba', PE: 'Pernambuco', PI: 'Piauí', PR: 'Paraná', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RO: 'Rondônia', RR: 'Roraima', RS: 'Rio Grande do Sul', SC: 'Santa Catarina', SE: 'Sergipe', SP: 'São Paulo', TO: 'Tocantins' };
  const UFRG = { AC: 'Norte', AM: 'Norte', AP: 'Norte', PA: 'Norte', RO: 'Norte', RR: 'Norte', TO: 'Norte', AL: 'Nordeste', BA: 'Nordeste', CE: 'Nordeste', MA: 'Nordeste', PB: 'Nordeste', PE: 'Nordeste', PI: 'Nordeste', RN: 'Nordeste', SE: 'Nordeste', DF: 'Centro-Oeste', GO: 'Centro-Oeste', MS: 'Centro-Oeste', MT: 'Centro-Oeste', ES: 'Sudeste', MG: 'Sudeste', RJ: 'Sudeste', SP: 'Sudeste', PR: 'Sul', RS: 'Sul', SC: 'Sul' };
  const CMP_PADRAO = ['3509502', '3552205']; // Campinas x Sorocaba
  const sector = (s) => {
    const ch = +s.slice(0, 2), h = +s;
    if (ch === 30) return 'F';
    if ([8471, 8473, 8517, 8523, 8541, 8542].includes(h)) return 'H';
    if (ch === 87 || [4011, 4013, 7007, 8407, 8408, 8409, 8511, 8512].includes(h)) return 'A';
    if ([16, 17, 18, 19, 20, 21, 22, 33, 34, 42, 61, 62, 64, 94, 95, 96].includes(ch) || [8509, 8510, 8516, 8518, 8519, 8521, 8527, 8528, 2309, 4818].includes(h)) return 'C';
    if ([39, 40, 73, 82, 83, 90, 84, 85].includes(ch)) return 'I';
    return 'O';
  };
  const setorCnae = (c) => {
    c = String(c || '').padStart(7, '0'); const d = c.slice(0, 2), cl = c.slice(0, 4);
    if (d === '21' || cl === '4644') return 'F';
    if (['2610', '2621', '2622', '2631', '2632', '2640', '4651', '4652'].includes(cl)) return 'H';
    if (d === '29' || cl === '2211' || c === '4530701' || c === '4530702') return 'A';
    if (['10', '11', '13', '14', '15', '31', '32'].includes(d) || ['2062', '2063', '1742', '4637', '4639', '4641', '4642', '4643', '4646', '4649'].includes(cl)) return 'C';
    if (['22', '24', '25', '26', '27', '28'].includes(d) || cl.slice(0, 3) === '466') return 'I';
    return 'O';
  };
  const v = (a, b) => (b > 0 ? a / b - 1 : null);
  const ord = (a, b) => b.a - a.a;
  const pctS = (x) => (x * 100).toLocaleString('pt-BR', { maximumFractionDigits: x < 0.1 ? 1 : 0 }) + '%';
  const mil_t = (kg) => (kg / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: kg < 1e7 ? 1 : 0 });

  // ---------- base: índices montados uma vez por carga de dados ----------
  let BASE = null, BASE_IN = null;
  const base = (mun, fatos, mensal, paises) => {
    if (BASE && BASE_IN[0] === mun && BASE_IN[1] === fatos && BASE_IN[2] === mensal && BASE_IN[3] === paises) return BASE;
    const M = new Map(), RI = new Map(), NOME = new Map();
    (mun || []).forEach((r) => {
      const c = String(r.ibge); const o = { c, nome: String(r.nome), uf: r.uf, rg: r.regiao_pais || UFRG[r.uf], ri: String(r.ri || ''), rim: String(r.rim || ''), cap: +r.capital === 1 };
      M.set(c, o); NOME.set(rcNorm(o.nome) + '|' + o.uf, c);
      const k = o.uf + '|' + o.ri; if (!RI.has(k)) RI.set(k, { uf: o.uf, ri: o.ri, n: 0 }); RI.get(k).n++;
    });
    const F = [];
    (fatos || []).forEach((r) => {
      const c = String(r.ibge), m = M.get(c); if (!m) return;
      let s = String(r.sh4); if (/^\d+$/.test(s)) s = s.padStart(4, '0');
      const st = s[0] === '0' && s.length === 2 ? s[1] : sector(s);
      F.push({ fx: r.fluxo, c, m, sh: s.length === 4 ? s : null, st, a: n(r.fob_a), b: n(r.fob_b), kg: n(r.kg_a) });
    });
    const MS = [];
    (mensal || []).forEach((r) => {
      const c = r.ibge != null && r.ibge !== '' ? String(r.ibge) : null; const m = c ? M.get(c) : null;
      const [y0, m0] = String(r.ini).split('-').map(Number); const vals = String(r.fob).split(' ');
      vals.forEach((x, i) => { const f = +x; if (!f) return; const t = (m0 - 1) + i; const mes = (y0 + Math.floor(t / 12)) + '-' + String((t % 12) + 1).padStart(2, '0');
        MS.push({ fx: r.fluxo, c, m, uf: m ? m.uf : r.uf, ri: m ? m.ri : String(r.ri || ''), st: r.setor, mes, fob: f }); });
    });
    const PS = (paises || []).map((r) => { const c = r.ibge != null && r.ibge !== '' ? String(r.ibge) : null; const m = c ? M.get(c) : null; return { fx: r.fluxo, c, m, uf: m ? m.uf : r.uf, ri: m ? m.ri : String(r.ri || ''), st: r.setor, pais: r.pais, a: n(r.fob_a), b: n(r.fob_b) }; });
    const COM_SERIE = new Set(MS.filter((r) => r.c).map((r) => r.fx + '|' + r.c));
    BASE = { M, RI, NOME, F, MS, PS, COM_SERIE }; BASE_IN = [mun, fatos, mensal, paises];
    return BASE;
  };
  window.rcCiIbge = (nome, uf) => (BASE ? BASE.NOME.get(rcNorm(nome) + '|' + uf) || null : null);
  // abre Mercado > Cidades já numa cidade (código IBGE), com filtros extras opcionais
  window.rcCiAbrir = (ibge, extra) => {
    const c = String(ibge || ''); const m = BASE && BASE.M.get(c);
    dash.setParams(Object.assign({ ci_modo: null, geo_rg: m ? m.rg : null, geo_uf: m ? m.uf : null, geo_ri: m ? m.ri : null, geo_cid: c || null }, extra || {}));
    rcAbrir('cidades');
  };

  // recorte geográfico a partir dos parâmetros
  const recorte = (p, B) => {
    const cid = p.geo_cid && B.M.get(String(p.geo_cid));
    const uf = cid ? cid.uf : p.geo_uf || null;
    const ri = cid ? cid.ri : (uf && p.geo_ri) || null;
    const rg = cid ? cid.rg : uf ? UFRG[uf] : p.geo_rg || null;
    const geo = (uf2, ri2, c2) => (!rg || UFRG[uf2] === rg) && (!uf || uf2 === uf) && (!ri || ri2 === ri) && (!cid || c2 === cid.c);
    const nivel = cid ? 'cid' : ri ? 'ri' : uf ? 'uf' : rg ? 'rg' : 'br';
    const nome = cid ? cid.nome + ' (' + cid.uf + ')' : ri ? 'Região de ' + ri + ' (' + uf + ')' : uf ? UFN[uf] : rg ? 'Região ' + rg : 'Brasil';
    return { cid, uf, ri, rg, geo, nivel, nome };
  };

  // ---------- visão geral ----------
  dash.calc('ci_vis', {
    title: 'Mercado por cidade, Brasil inteiro',
    description: 'Comexstat por município (domicílio fiscal), jan até o último mês do ano e mesmo período do ano anterior. Recorte: região do país, estado, região intermediária do IBGE e cidade; filtros de setor, produto (SH4) e país. Série mensal e países vêm em arquivos à parte: cidades com menos de US$ 2 mi no ano entram somadas na sua região.',
    inputs: ['br_mun', 'br_fatos', 'br_mensal', 'br_paises', 'fabricas_br', 'br_sh4', 'ncm', 'sh4_nomes'],
    fn: (mun, fatos, mensal, paises, fab) => {
      const B = base(mun, fatos, mensal, paises); const p = dash.params(); const fx = p.fluxo === 'exp' ? 'exp' : 'imp';
      const R = recorte(p, B); const stF = p.setor ? SETK[p.setor] : null; const shF = p.sh4 ? String(p.sh4).padStart(4, '0') : null; const paisF = p.pais || null;
      const okSt = (st) => !stF || st === stF;
      // linhas anuais no recorte (sem país: o arquivo por produto não abre país)
      const L = B.F.filter((r) => r.fx === fx && okSt(r.st) && (!shF || r.sh === shF));
      const LG = L.filter((r) => R.geo(r.m.uf, r.m.ri, r.c));
      // com país escolhido, o total vem do arquivo de países (cidade x setor x país)
      const PL = B.PS.filter((r) => r.fx === fx && okSt(r.st));
      const PG = PL.filter((r) => (r.c ? R.geo(r.uf, r.ri, r.c) : !R.cid && R.geo(r.uf, r.ri, null)));
      const tot = { a: 0, b: 0, kg: 0 }; const cidSet = new Set();
      if (paisF && !shF) PG.forEach((r) => { if (r.pais !== paisF) return; tot.a += r.a; tot.b += r.b; if (r.c && r.a > 0) cidSet.add(r.c); });
      else LG.forEach((r) => { tot.a += r.a; tot.b += r.b; tot.kg += r.kg; if (r.a > 0) cidSet.add(r.c); });
      const kpi = { a: tot.a, b: tot.b, var: v(tot.a, tot.b), kg: paisF && !shF ? null : tot.kg, ncid: cidSet.size, paisIgnorado: !!(paisF && shF) };
      // posição da cidade (Brasil e estado), mesma régua de filtros
      if (R.cid) {
        const porC = new Map(); L.forEach((r) => porC.set(r.c, (porC.get(r.c) || 0) + r.a));
        const lst = [...porC.entries()].filter(([, a]) => a > 0).sort((x, y) => y[1] - x[1]);
        const iB = lst.findIndex(([c]) => c === R.cid.c); const lU = lst.filter(([c]) => B.M.get(c).uf === R.cid.uf); const iU = lU.findIndex(([c]) => c === R.cid.c);
        const totU = lU.reduce((s, [, a]) => s + a, 0);
        kpi.rank = { br: iB >= 0 ? iB + 1 : null, nbr: lst.length, uf: iU >= 0 ? iU + 1 : null, nuf: lU.length, share: totU > 0 ? (porC.get(R.cid.c) || 0) / totU : null };
      }
      // um nível abaixo do recorte
      const agr = (lst, key) => { const g = new Map(); lst.forEach((r) => { const k = key(r); if (k == null) return; const o = g.get(k) || { k, a: 0, b: 0 }; o.a += r.a; o.b += r.b; g.set(k, o); }); return [...g.values()].filter((o) => o.a > 0 || o.b > 0).map((o) => ({ ...o, var: v(o.a, o.b) })).sort(ord); };
      const usaP = paisF && !shF; const src = usaP ? PG.filter((r) => r.pais === paisF) : LG;
      let abaixo = null;
      if (R.nivel === 'br') abaixo = { tit: 'Por estado', tipo: 'uf', itens: agr(src, (r) => (r.m ? r.m.uf : r.uf)) };
      else if (R.nivel === 'rg') abaixo = { tit: 'Por estado', tipo: 'uf', itens: agr(src, (r) => (r.m ? r.m.uf : r.uf)) };
      else if (R.nivel === 'uf') abaixo = { tit: 'Por região do estado (IBGE)', tipo: 'ri', itens: agr(src, (r) => (r.m ? r.m.ri : r.ri)) };
      if (abaixo) { const t = abaixo.itens.reduce((s, o) => s + o.a, 0) || 1; abaixo.itens.forEach((o) => { o.sh = o.a / t; }); }
      // cidades
      const cidades = agr(src.filter((r) => r.c), (r) => r.c).slice(0, 15).map((o) => ({ ...o, m: B.M.get(o.k) }));
      // produtos (sem país)
      const prods = agr(LG.filter((r) => r.sh), (r) => r.sh).slice(0, 15);
      const totP = LG.reduce((s, r) => s + r.a, 0) || 1; prods.forEach((o) => { o.sh = o.a / totP; });
      // setores (sem o filtro de setor, para mostrar o mix e destacar o escolhido)
      const Ls = (usaP ? B.PS.filter((r) => r.fx === fx && r.pais === paisF && (r.c ? R.geo(r.uf, r.ri, r.c) : !R.cid && R.geo(r.uf, r.ri, null)))
        : B.F.filter((r) => r.fx === fx && (!shF || r.sh === shF) && R.geo(r.m.uf, r.m.ri, r.c)));
      const setores = agr(Ls, (r) => r.st); const totS = setores.reduce((s, o) => s + o.a, 0) || 1; setores.forEach((o) => { o.sh = o.a / totS; });
      // países (sem o filtro de país, para mostrar o ranking e destacar o escolhido)
      const paisesL = agr(PG.filter((r) => r.pais !== 'Outros'), (r) => r.pais).slice(0, 12);
      const totPa = PG.reduce((s, r) => s + r.a, 0) || 1; paisesL.forEach((o) => { o.sh = o.a / totPa; });
      // mês a mês
      const semSerie = R.cid && !B.COM_SERIE.has(fx + '|' + R.cid.c);
      const mm = new Map();
      if (!semSerie) B.MS.forEach((r) => { if (r.fx !== fx || !okSt(r.st)) return; if (r.c ? !R.geo(r.uf, r.ri, r.c) : (R.cid || !R.geo(r.uf, r.ri, null))) return; mm.set(r.mes, (mm.get(r.mes) || 0) + r.fob); });
      const serie = [...mm.entries()].map(([mes, fob]) => ({ mes, ano: +mes.slice(0, 4), m: +mes.slice(5, 7), fob })).sort((x, y) => (x.mes < y.mes ? -1 : 1));
      // empresas instaladas no recorte (cadastro CNPJ, médio e grande porte)
      const emp = (fab || []).filter((e) => {
        const uf = e.uf;
        if (R.rg && UFRG[uf] !== R.rg) return false; if (R.uf && uf !== R.uf) return false;
        if (R.ri || R.cid) { const c = B.NOME.get(rcNorm(e.cidade) + '|' + uf); const m = c && B.M.get(c); if (!m) return false; if (R.cid && c !== R.cid.c) return false; if (R.ri && m.ri !== R.ri) return false; }
        if (stF && setorCnae(e.cnae) !== stF) return false;
        if (p.orig === 'int' && e.capital_origem !== 'Multinacional') return false; if (p.orig === 'nac' && e.capital_origem === 'Multinacional') return false;
        return true;
      });
      const empTop = emp.slice().sort((x, y) => n(y.capital_social) - n(x.capital_social)).slice(0, 15);
      return [{ R: { nivel: R.nivel, nome: R.nome, uf: R.uf, ri: R.ri, rg: R.rg, cid: R.cid }, fx, kpi, abaixo, cidades, prods, setores, paises: paisesL, serie, semSerie, emp: empTop, nEmp: emp.length, filtros: { stF, shF, paisF } }];
    }
  });

  // ---------- comparar ----------
  dash.calc('ci_cmp', {
    title: 'Comparar cidades',
    description: 'Duas cidades quaisquer do Brasil lado a lado: total, variação, posição, mix de setores, principais produtos e países, e mês a mês. Respeita fluxo e setor.',
    inputs: ['br_mun', 'br_fatos', 'br_mensal', 'br_paises', 'br_sh4'],
    fn: (mun, fatos, mensal, paises) => {
      const B = base(mun, fatos, mensal, paises); const p = dash.params(); const fx = p.fluxo === 'exp' ? 'exp' : 'imp';
      const stF = p.setor ? SETK[p.setor] : null; const okSt = (st) => !stF || st === stF;
      const ids = [String(p.cmp_a || CMP_PADRAO[0]), String(p.cmp_b || CMP_PADRAO[1])];
      const porC = new Map(); B.F.forEach((r) => { if (r.fx === fx && okSt(r.st)) porC.set(r.c, (porC.get(r.c) || 0) + r.a); });
      const rank = [...porC.entries()].filter(([, a]) => a > 0).sort((x, y) => y[1] - x[1]).map(([c]) => c);
      const lado = (c) => {
        const m = B.M.get(c); if (!m) return null;
        const L = B.F.filter((r) => r.fx === fx && r.c === c);
        const Lf = L.filter((r) => okSt(r.st));
        const a = Lf.reduce((s, r) => s + r.a, 0), b = Lf.reduce((s, r) => s + r.b, 0), kg = Lf.reduce((s, r) => s + r.kg, 0);
        const st = new Map(); L.forEach((r) => st.set(r.st, (st.get(r.st) || 0) + r.a)); const tS = [...st.values()].reduce((x, y) => x + y, 0) || 1;
        const pr = new Map(); Lf.forEach((r) => { if (!r.sh) return; const o = pr.get(r.sh) || { k: r.sh, a: 0, b: 0 }; o.a += r.a; o.b += r.b; pr.set(r.sh, o); });
        const pa = new Map(); B.PS.forEach((r) => { if (r.fx !== fx || r.c !== c || !okSt(r.st) || r.pais === 'Outros') return; pa.set(r.pais, (pa.get(r.pais) || 0) + r.a); });
        const tPa = [...pa.values()].reduce((x, y) => x + y, 0) || 1;
        const mm = new Map(); B.MS.forEach((r) => { if (r.fx === fx && r.c === c && okSt(r.st) && r.mes.startsWith('2026')) mm.set(r.mes, (mm.get(r.mes) || 0) + r.fob); });
        const ufRank = rank.filter((x) => B.M.get(x).uf === m.uf);
        return { c, m, a, b, var: v(a, b), kg, rbr: rank.indexOf(c) + 1 || null, nbr: rank.length, ruf: ufRank.indexOf(c) + 1 || null, nuf: ufRank.length,
          setores: [...st.entries()].map(([k, x]) => ({ k, a: x, sh: x / tS })).sort(ord),
          prods: [...pr.values()].map((o) => ({ ...o, var: v(o.a, o.b), sh: a > 0 ? o.a / a : 0 })).sort(ord).slice(0, 8),
          paises: [...pa.entries()].map(([k, x]) => ({ k, a: x, sh: x / tPa })).sort(ord).slice(0, 6),
          serie: [...mm.entries()].map(([mes, fob]) => ({ m: +mes.slice(5, 7), fob })).sort((x, y) => x.m - y.m), semSerie: !B.COM_SERIE.has(fx + '|' + c) };
      };
      return [{ fx, lados: ids.map(lado), ids }];
    }
  });

  // opções de cidade para busca (Brasil inteiro, só cidades com comércio exterior)
  dash.calc('ci_opcoes', {
    title: 'Cidades com comércio exterior',
    description: 'Lista de municípios com importação ou exportação no período, para busca e comparação.',
    inputs: ['br_mun'],
    fn: (mun) => (mun || []).map((r) => ({ c: String(r.ibge), nome: String(r.nome), uf: r.uf, ri: String(r.ri || ''), rg: r.regiao_pais })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
  });

  // ---------- desenho ----------
  const nomeSh = () => { const g = dash.data('sh4_nomes'), nc = dash.data('ncm'), br = dash.data('br_sh4'); const m = new Map(); if (br.status === 'ok' && br.data) Object.entries(br.data).forEach(([k, x]) => m.set(k, x)); if (nc.status === 'ok') nc.data.forEach((x) => m.has(String(x.sh4).padStart(4, '0')) || m.set(String(x.sh4).padStart(4, '0'), x.nome || x.descricao)); if (g.status === 'ok' && g.data) Object.entries(g.data).forEach(([k, x]) => { if (!m.has(k)) m.set(k, x); }); return m; };
  const fxT = (fx, i, e) => (fx === 'exp' ? e : i);
  const varEl = (x, cls) => { const s = el('span', 'rc-ci-var ' + (cls || '') + (x == null ? ' novo' : x > 0 ? ' up' : x < 0 ? ' dn' : '')); s.textContent = rcPct(x); return s; };
  const barra = (sh, ativo) => { const b = el('span', 'rc-ci-bar' + (ativo ? ' on' : '')); const i = el('i'); i.style.width = Math.max(1.5, Math.min(100, sh * 100)) + '%'; b.append(i); return b; };

  const setGeo = (o) => dash.setParams(Object.assign({ geo_rg: null, geo_uf: null, geo_ri: null, geo_cid: null }, o));
  const irCidade = (c) => { const m = BASE && BASE.M.get(String(c)); if (!m) return; setGeo({ geo_rg: m.rg, geo_uf: m.uf, geo_ri: m.ri, geo_cid: m.c }); };

  // seletor de cidade com busca (input + datalist), Brasil inteiro ou dentro do recorte
  const buscaCidade = (ops, valor, aoEscolher, rotulo, id) => {
    const w = el('div', 'rc-ci-busca'); const inp = el('input', 'rc-input'); inp.type = 'search'; inp.id = id; inp.placeholder = 'Digite a cidade'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', rotulo);
    const dl = el('datalist'); dl.id = id + '-dl'; inp.setAttribute('list', dl.id);
    const lab = (o) => o.nome + ' · ' + o.uf;
    const porLab = new Map(); ops.forEach((o) => { porLab.set(lab(o), o.c); });
    ops.forEach((o) => { const op = el('option'); op.value = lab(o); dl.append(op); });
    if (valor) { const o = ops.find((x) => x.c === String(valor)); if (o) inp.value = lab(o); }
    const tenta = () => { const c = porLab.get(inp.value); if (c) { aoEscolher(c); inp.blur(); } };
    inp.addEventListener('change', tenta); inp.addEventListener('input', () => { if (porLab.has(inp.value)) tenta(); });
    inp.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); if (porLab.has(inp.value)) return tenta(); const q = rcNorm(inp.value.split('·')[0].trim()); const o = ops.find((x) => rcNorm(x.nome) === q) || ops.find((x) => rcNorm(x.nome).startsWith(q)); if (o) { aoEscolher(o.c); inp.blur(); } });
    w.append(inp, dl); return w;
  };
  const campo = (rot, ctrl) => { const f = el('label', 'rc-ci-campo'); f.append(el('span', 'rc-ci-rot', rot), ctrl); return f; };
  const sel = (ops, val, on, vazio) => { const s = el('select', 'dash-select rc-ci-sel'); s.append(new Option(vazio, '')); ops.forEach(([k, t]) => s.append(new Option(t, k))); s.value = val || ''; s.addEventListener('change', () => on(s.value || null)); return s; };

  dash.draw('ci_barra', (box) => {
    box.replaceChildren();
    const O = dash.data('ci_opcoes'); if (O.status !== 'ok') { box.append(el('p', 'rc-hint', 'Carregando cidades…')); return; }
    const p = dash.params(); const ops = O.data; const modo = p.ci_modo === 'cmp' ? 'cmp' : 'vis';
    const topo = el('div', 'rc-ci-topo');
    // trilha do recorte
    const trilha = el('nav', 'rc-ci-trilha'); trilha.setAttribute('aria-label', 'Recorte geográfico');
    const B = BASE; const cid = p.geo_cid && B ? B.M.get(String(p.geo_cid)) : null;
    const uf = cid ? cid.uf : p.geo_uf; const ri = cid ? cid.ri : uf && p.geo_ri; const rg = cid ? cid.rg : uf ? UFRG[uf] : p.geo_rg;
    const passos = [['Brasil', () => setGeo({})]];
    if (rg) passos.push([rg, () => setGeo({ geo_rg: rg })]);
    if (uf) passos.push([UFN[uf] || uf, () => setGeo({ geo_rg: rg, geo_uf: uf })]);
    if (ri) passos.push(['Região de ' + ri, () => setGeo({ geo_rg: rg, geo_uf: uf, geo_ri: ri })]);
    if (cid) passos.push([cid.nome, null]);
    passos.forEach(([t, fn], i) => { if (i) trilha.append(el('span', 'rc-ci-sep', '›')); const atual = i === passos.length - 1; const b = el(atual ? 'span' : 'button', 'rc-ci-passo' + (atual ? ' atual' : ''), t); if (!atual) { b.type = 'button'; b.addEventListener('click', fn); } else b.setAttribute('aria-current', 'location'); trilha.append(b); });
    if (modo === 'cmp') { trilha.replaceChildren(el('span', 'rc-ci-passo atual', 'Comparar cidades do Brasil')); }
    const seg = el('div', 'rc-seg rc-ci-modo'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Modo');
    [['vis', 'Visão geral'], ['cmp', 'Comparar cidades']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(modo === k)); b.addEventListener('click', () => dash.setParams({ ci_modo: k === 'cmp' ? 'cmp' : null })); seg.append(b); });
    topo.append(trilha, seg); box.append(topo);
    const linha = el('div', 'rc-ci-filtros');
    if (modo === 'vis') {
      const ufs = Object.keys(UFN).filter((u) => !rg || UFRG[u] === rg).sort((a, b) => UFN[a].localeCompare(UFN[b], 'pt'));
      const ris = uf ? [...new Set(ops.filter((o) => o.uf === uf).map((o) => o.ri))].sort((a, b) => a.localeCompare(b, 'pt')) : [];
      const sRg = sel(RGS.map((r) => [r, r]), rg, (x) => setGeo({ geo_rg: x }), 'Brasil inteiro');
      const sUf = sel(ufs.map((u) => [u, UFN[u]]), uf, (x) => setGeo({ geo_rg: x ? UFRG[x] : rg, geo_uf: x }), rg ? 'Todos os estados da região' : 'Todos os estados');
      const sRi = sel(ris.map((r) => [r, r]), ri, (x) => setGeo({ geo_rg: rg, geo_uf: uf, geo_ri: x }), uf ? 'Todo o estado' : 'Escolha um estado'); sRi.disabled = !uf;
      const opsC = ops.filter((o) => (!rg || UFRG[o.uf] === rg) && (!uf || o.uf === uf) && (!ri || o.ri === ri));
      const bC = buscaCidade(opsC, cid && cid.c, irCidade, 'Cidade', 'ci-cid');
      linha.append(campo('Região do país', sRg), campo('Estado', sUf), campo('Região do estado (IBGE)', sRi), campo('Cidade', bC));
    } else {
      const a = String(p.cmp_a || CMP_PADRAO[0]), b = String(p.cmp_b || CMP_PADRAO[1]);
      const bA = buscaCidade(ops, a, (c) => dash.setParams({ cmp_a: c }), 'Cidade A', 'ci-cmp-a');
      const bB = buscaCidade(ops, b, (c) => dash.setParams({ cmp_b: c }), 'Cidade B', 'ci-cmp-b');
      const inv = el('button', 'rc-btn rc-ci-inv'); inv.type = 'button'; inv.title = 'Inverter A e B'; inv.setAttribute('aria-label', 'Inverter A e B'); inv.textContent = '⇄';
      inv.addEventListener('click', () => dash.setParams({ cmp_a: b, cmp_b: a }));
      const fA = campo('Cidade A', bA); fA.classList.add('rc-ci-a'); const fB = campo('Cidade B', bB); fB.classList.add('rc-ci-b');
      linha.append(fA, inv, fB);
    }
    const sSt = sel(Object.values(SET).map((s) => [s, s]), p.setor, (x) => dash.setParams({ setor: x }), 'Todos os setores');
    linha.append(campo('Setor', sSt));
    if (modo === 'vis') {
      const PS = BASE ? [...new Set(BASE.PS.filter((r) => r.fx === (p.fluxo === 'exp' ? 'exp' : 'imp') && r.pais !== 'Outros').map((r) => r.pais))].sort((x, y) => x.localeCompare(y, 'pt')) : [];
      const sPa = sel(PS.map((x) => [x, x]), p.pais, (x) => dash.setParams({ pais: x }), 'Todos os países');
      linha.append(campo(p.fluxo === 'exp' ? 'País de destino' : 'País de origem', sPa));
    }
    box.append(linha);
    // filtros ativos que não aparecem nos campos
    if (modo === 'vis' && p.sh4) {
      const chips = el('div', 'rc-ci-chips'); const nm = nomeSh().get(String(p.sh4).padStart(4, '0'));
      const c = el('button', 'rc-ci-chip'); c.type = 'button'; c.append(el('span', null, 'Produto: ' + String(p.sh4).padStart(4, '0') + (nm ? ' · ' + nm : '')), el('b', null, '×')); c.title = 'Tirar o filtro de produto';
      c.addEventListener('click', () => dash.setParams({ sh4: null })); chips.append(c); box.append(chips);
    }
  });

  // tabela simples de ranking
  const tabela = (cols, linhas, onClick, ativo) => {
    const w = el('div', 'rc-tablewrap'); const t = el('table', 'rc-table rc-ci-tab'); const th = el('thead'); const tr = el('tr');
    cols.forEach(([t2, c]) => { const h = el('th', c || null, t2); tr.append(h); }); th.append(tr); t.append(th);
    const tb = el('tbody');
    linhas.forEach((l, i) => { const r = el('tr'); if (onClick) { r.classList.add('rc-ci-click'); r.tabIndex = 0; r.addEventListener('click', () => onClick(l)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') onClick(l); }); } if (ativo && ativo(l)) r.classList.add('rc-ci-ativo'); l.cel.forEach((c, j) => { const td = el('td', cols[j][1] || null); if (c instanceof Node) td.append(c); else td.textContent = c; r.append(td); }); tb.append(r); void i; });
    t.append(tb); w.append(t); return w;
  };
  const bloco = (tit, sub) => { const s = el('section', 'rc-block rc-ci-bloco'); const h = el('div', 'rc-ci-bh'); h.append(el('h2', null, tit)); if (sub) h.append(el('p', 'rc-hint', sub)); s.append(h); return s; };
  const nomeCel = (t, s) => { const d = el('div', 'rc-ci-nome'); d.append(el('b', null, t)); if (s) d.append(el('span', null, s)); return d; };

  const grafMensal = (box, series, rot) => {
    const W = Math.max(rcLarg(box), 280), H = 240, m = { t: 14, r: 46, b: 26, l: 50 };
    const todos = series.flatMap((s) => s.pts); if (!todos.length) { box.append(el('p', 'rc-hint', 'Sem série mensal para este recorte.')); return; }
    const x = d3.scaleLinear().domain([1, 12]).range([m.l, W - m.r]); const y = d3.scaleLinear().domain([0, d3.max(todos, (d) => d.fob) || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', rot);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(rcAxis).tickSize(-(W - m.l - m.r)).tickPadding(8)).call((a) => a.select('.domain').remove()).call((a) => a.selectAll('line').style('stroke', 'var(--cds-chart-grid)'));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 460 ? 6 : 12).tickFormat((q) => rcMes[q - 1]).tickSize(0).tickPadding(10)).call((a) => a.select('.domain').style('stroke', 'var(--cds-chart-axis)'));
    const line = d3.line().x((d) => x(d.m)).y((d) => y(d.fob));
    series.forEach((s) => { if (!s.pts.length) return; svg.append('path').datum(s.pts).attr('fill', 'none').attr('stroke-width', s.forte ? 2.2 : 1.8).attr('stroke-linejoin', 'round').style('stroke', s.cor).attr('d', line); const l = s.pts[s.pts.length - 1]; svg.append('circle').attr('cx', x(l.m)).attr('cy', y(l.fob)).attr('r', 3.5).style('fill', s.cor).style('stroke', 'var(--color-panel)').style('stroke-width', 2); svg.append('text').attr('x', x(l.m) + 7).attr('y', y(l.fob)).attr('dy', '0.35em').attr('class', s.forte ? 'rc-strong' : null).style('font-size', '11px').text(s.rot); });
    const tip = d3.select(box).append('div').attr('class', 'rc-tip').style('display', 'none'); const guia = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('mousemove', (e) => { const [px] = d3.pointer(e); const mm = Math.max(1, Math.min(12, Math.round(x.invert(px)))); guia.attr('x1', x(mm)).attr('x2', x(mm)).style('display', null); const ls = series.map((s) => { const d = s.pts.find((q) => q.m === mm); return d ? `<div><i style="background:${s.cor}"></i>${s.rot}: <b>${rcUSD(d.fob)}</b></div>` : ''; }).join(''); const r = box.getBoundingClientRect(); tip.html(`<b>${rcMes[mm - 1]}</b>${ls}`).style('display', null).style('left', Math.min(e.clientX - r.left + 12, r.width - 170) + 'px').style('top', (e.clientY - r.top - 10) + 'px'); })
      .on('mouseleave', () => { tip.style('display', 'none'); guia.style('display', 'none'); });
  };

  dash.draw('ci_conteudo', (box) => {
    box.replaceChildren();
    const p = dash.params(); const modo = p.ci_modo === 'cmp' ? 'cmp' : 'vis';
    const g = dash.data(modo === 'cmp' ? 'ci_cmp' : 'ci_vis');
    if (g.status === 'error') { rcFail(box, 'Não foi possível carregar os dados por cidade.'); return; }
    if (g.status !== 'ok' || !g.data || !g.data[0]) { box.append(el('div', 'rc-ci-load', 'Carregando dados do Brasil inteiro…')); return; }
    const d = g.data[0]; const fx = d.fx; const NS = nomeSh();
    if (modo === 'cmp') return desenhaCmp(box, d, NS, p);
    const R = d.R, K = d.kpi;
    // KPIs
    const kp = el('div', 'rc-kpis rc-ci-kpis');
    const card = (lab, val, sub, cls) => { const c = el('div', 'rc-card'); c.append(el('span', 'rc-card-label', lab)); const vv = el('span', 'rc-card-value ' + (cls || '')); if (val instanceof Node) vv.append(val); else vv.textContent = val; c.append(vv); if (sub) c.append(el('span', 'rc-card-sub', sub)); return c; };
    const per = 'jan a out';
    kp.append(card(fxT(fx, 'Importação ', 'Exportação ') + per + ' 2026', rcUSD(K.a), R.nome));
    kp.append(card('Variação sobre ' + per + ' 2025', varEl(K.var), 'Em 2025: ' + rcUSD(K.b)));
    if (R.cid && K.rank) kp.append(card('Posição', K.rank.br ? 'nº ' + K.rank.br + ' no Brasil' : 'fora do ranking', K.rank.uf ? 'nº ' + K.rank.uf + ' de ' + K.rank.nuf + ' em ' + R.cid.uf + (K.rank.share != null ? ' · ' + pctS(K.rank.share) + ' do estado' : '') : ''));
    else kp.append(card('Cidades ' + fxT(fx, 'importadoras', 'exportadoras'), rcNum(K.ncid), 'Com operação em 2026 no recorte'));
    kp.append(card('Peso ' + fxT(fx, 'importado', 'exportado'), K.kg != null ? mil_t(K.kg) : '—', K.kg != null ? 'Mil toneladas líquidas' : 'Sem peso por país'));
    box.append(kp);
    const avisos = [];
    if (K.paisIgnorado) avisos.push('Com produto escolhido, o filtro de país não se aplica: o Comexstat por cidade não abre produto e país juntos neste painel.');
    if (avisos.length) avisos.forEach((t) => box.append(el('p', 'rc-hint rc-ci-aviso', t)));
    // linha 1: um nível abaixo + mês a mês
    const g1 = el('div', 'rc-grid2');
    if (d.abaixo && d.abaixo.itens.length) {
      const b = bloco(d.abaixo.tit, 'Toque para entrar no recorte.');
      const lst = d.abaixo.itens.slice(0, 10);
      b.append(tabela([['', 'rk'], [d.abaixo.tipo === 'uf' ? 'Estado' : 'Região'], ['2026', 'num'], ['Part.', 'num'], ['vs 2025', 'num']],
        lst.map((o, i) => ({ o, cel: [String(i + 1), nomeCel(d.abaixo.tipo === 'uf' ? UFN[o.k] || o.k : o.k, d.abaixo.tipo === 'uf' ? o.k : null), rcUSD(o.a), (() => { const w = el('div', 'rc-ci-part'); w.append(barra(o.sh), el('span', null, pctS(o.sh))); return w; })(), varEl(o.var)] })),
        (l) => (d.abaixo.tipo === 'uf' ? setGeo({ geo_rg: UFRG[l.o.k], geo_uf: l.o.k }) : setGeo({ geo_rg: R.rg, geo_uf: R.uf, geo_ri: l.o.k }))));
      g1.append(b);
    } else if (R.cid) {
      const b = bloco('Setores', 'Mix da cidade. Toque para filtrar.'); b.append(listaSetores(d, p)); g1.append(b);
    } else g1.append(el('div', 'rc-ci-slot1'));
    const bm = bloco('Mês a mês', d.semSerie ? null : (p.pais ? 'A série mensal não abre por país: ignora o filtro de país.' : null));
    if (d.semSerie) bm.append(el('p', 'rc-hint', 'Esta cidade opera menos de US$ 2 mi no ano: a série mensal dela entra somada na região. Veja a região para o mês a mês.'));
    else { const ch = el('div', 'rc-chart'); bm.append(ch); grafMensal(ch, [{ rot: '2025', cor: 'var(--cds-chart-muted)', pts: d.serie.filter((q) => q.ano === 2025) }, { rot: '2026', cor: dash.colors[0], forte: true, pts: d.serie.filter((q) => q.ano === 2026) }], 'Mês a mês 2025 e 2026'); }
    g1.append(bm); box.append(g1);
    // demais blocos: cidades, produtos, países, setores e empresas
    const bc = !R.cid ? bloco('Cidades que mais ' + fxT(fx, 'importam', 'exportam'), 'Toque para abrir a cidade.') : null;
    if (bc) bc.append(d.cidades.length ? tabela([['#', 'rk'], ['Cidade'], ['2026', 'num'], ['vs 2025', 'num']], d.cidades.map((o, i) => ({ o, cel: [String(i + 1), nomeCel(o.m.nome, R.nivel === 'ri' ? 'região imediata de ' + o.m.rim : o.m.uf + (o.m.ri ? ' · ' + o.m.ri : '')), rcUSD(o.a), varEl(o.var)] })), (l) => irCidade(l.o.k)) : el('p', 'rc-hint', 'Nenhuma cidade neste filtro.'));
    const bp = bloco('Produtos mais ' + fxT(fx, 'importados', 'exportados'), d.filtros.paisF && !d.filtros.shF ? 'Produtos não abrem por país: ranking sem o filtro de país.' : 'Toque para filtrar pelo produto.');
    bp.append(d.prods.length ? tabela([['#', 'rk'], ['Produto (SH4)'], ['2026', 'num'], ['vs 2025', 'num']], d.prods.map((o, i) => ({ o, cel: [String(i + 1), nomeCel(NS.get(o.k) || 'SH4 ' + o.k, o.k + ' · ' + pctS(o.sh)), rcUSD(o.a), varEl(o.var)] })), (l) => dash.setParams({ sh4: p.sh4 && String(p.sh4).padStart(4, '0') === l.o.k ? null : l.o.k }), (l) => p.sh4 && String(p.sh4).padStart(4, '0') === l.o.k) : el('p', 'rc-hint', 'Sem produtos acima de US$ 100 mil neste recorte.'));
    const bpa = bloco(fxT(fx, 'Países de origem', 'Países de destino'), d.filtros.shF ? 'Países não abrem por produto: ranking sem o filtro de produto.' : 'Toque para filtrar pelo país.');
    bpa.append(d.paises.length ? tabela([['#', 'rk'], ['País'], ['2026', 'num'], ['Part.', 'num'], ['vs 2025', 'num']], d.paises.map((o, i) => ({ o, cel: [String(i + 1), o.k, rcUSD(o.a), (() => { const w = el('div', 'rc-ci-part'); w.append(barra(o.sh, p.pais === o.k), el('span', null, pctS(o.sh))); return w; })(), varEl(o.var)] })), (l) => dash.setParams({ pais: p.pais === l.o.k ? null : l.o.k }), (l) => p.pais === l.o.k) : el('p', 'rc-hint', R.cid ? 'Cidade com menos de US$ 2 mi no ano: países entram somados na região.' : 'Sem dados de país neste recorte.'));
    const par = (x, y) => { const g = el('div', 'rc-grid2'); g.append(x, y); box.append(g); };
    const bs = bloco('Setores', 'Toque para filtrar.'); bs.append(listaSetores(d, p));
    const slot = box.querySelector('.rc-ci-slot1');
    if (R.cid) { par(bp, bpa); box.append(blocoEmpresas(d, p)); }
    else if (slot) { slot.replaceWith(bc); par(bp, bpa); par(bs, blocoEmpresas(d, p)); }
    else { par(bc, bp); par(bpa, bs); box.append(blocoEmpresas(d, p)); }
    box.append(el('p', 'rc-hint rc-ci-fonte', 'Fonte: Comexstat (MDIC), por município do domicílio fiscal de quem ' + fxT(fx, 'importa', 'exporta') + ', jan a out de 2026 e 2025. Mercadoria pode ser desembaraçada em outro estado. Empresas: cadastro CNPJ (Receita Federal), médio e grande porte.'));
  });

  const listaSetores = (d, p) => {
    const ul = el('div', 'rc-ci-setores');
    d.setores.forEach((o) => {
      const nm = SET[o.k]; const on = p.setor === nm;
      const b = el('button', 'rc-ci-setor' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(on));
      const t = el('div', 'rc-ci-setor-t'); t.append(el('b', null, nm), el('span', null, rcUSD(o.a)));
      const f = el('div', 'rc-ci-setor-f'); f.append(barra(o.sh, on), el('span', 'rc-ci-setor-p', pctS(o.sh)), varEl(o.var));
      b.append(t, f); b.addEventListener('click', () => dash.setParams({ setor: on ? null : nm })); ul.append(b);
    });
    if (!d.setores.length) ul.append(el('p', 'rc-hint', 'Sem dados neste recorte.'));
    return ul;
  };
  const blocoEmpresas = (d, p) => {
    const b = bloco('Empresas instaladas no recorte', d.nEmp ? rcNum(d.nEmp) + ' de médio e grande porte' + (p.setor ? ' em ' + p.setor.toLowerCase() : '') + '. Maiores por capital social; o Comexstat não informa quanto cada uma importa.' : null);
    const seg = window.rcOrigSeg ? rcOrigSeg() : null; if (seg) b.querySelector('.rc-ci-bh').append(seg);
    if (!d.emp.length) { b.append(el('p', 'rc-hint', 'Nenhuma empresa neste filtro.')); return b; }
    const ul = el('ol', 'rc-ci-emp');
    d.emp.forEach((e) => {
      const li = el('li'); const bt = el('button', 'rc-ci-emp-b'); bt.type = 'button';
      const nm = (e.nome_fantasia && String(e.nome_fantasia).trim()) || e.razao_social;
      const t = el('div', 'rc-ci-nome'); t.append(el('b', null, rcTitulo(String(nm))), el('span', null, [e.cidade + ' · ' + e.uf, e.capital_origem === 'Multinacional' ? 'Multinacional' + (e.pais_socio ? ' (' + e.pais_socio + ')' : '') : 'Nacional', SET[setorCnae(e.cnae)]].filter(Boolean).join(' · ')));
      bt.append(t, el('span', 'rc-ci-emp-cap', 'R$ ' + (n(e.capital_social) >= 1e9 ? (n(e.capital_social) / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' bi' : Math.round(n(e.capital_social) / 1e6).toLocaleString('pt-BR') + ' mi')), el('span', 'rc-ci-seta', '→'));
      bt.title = 'Abrir a conta';
      bt.addEventListener('click', () => { const dg = String(e.cnpj).replace(/\D/g, ''); dash.setParams({ pv: dg, pv_u: dg, vi: dg, em: dg.slice(0, 8), em_b: dg.slice(0, 8) }); rcAbrir('visita'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      li.append(bt); ul.append(li);
    });
    b.append(ul); return b;
  };

  const desenhaCmp = (box, d, NS, p) => {
    const fx = d.fx; const [A, Bq] = d.lados; const cores = ['var(--rc-blue, #2563eb)', 'var(--rc-amber, #f0884f)'];
    if (!A || !Bq) { box.append(el('p', 'rc-hint', 'Escolha duas cidades com comércio exterior no período.')); return; }
    // placar
    const pl = el('div', 'rc-ci-placar');
    [A, Bq].forEach((L, i) => {
      const c = el('section', 'rc-block rc-ci-lado ' + (i ? 'b' : 'a'));
      const h = el('div', 'rc-ci-lado-h'); h.append(el('span', 'rc-ci-tag', i ? 'B' : 'A'), nomeCel(L.m.nome, L.m.uf + ' · região de ' + L.m.ri));
      const ver = el('button', 'rc-btn rc-linkbtn', 'Ver cidade →'); ver.type = 'button'; ver.addEventListener('click', () => { dash.setParams({ ci_modo: null }); irCidade(L.c); }); h.append(ver);
      c.append(h);
      const kp = el('dl', 'rc-ci-kv');
      const item = (k, val) => { const w = el('div'); w.append(el('dt', null, k)); const dd = el('dd'); if (val instanceof Node) dd.append(val); else dd.textContent = val; w.append(dd); kp.append(w); };
      item(fxT(fx, 'Importação', 'Exportação') + ' jan a out 2026', rcUSD(L.a)); item('vs 2025', varEl(L.var));
      item('Posição', L.rbr ? 'nº ' + L.rbr + ' no Brasil · nº ' + L.ruf + ' em ' + L.m.uf : '—'); item('Peso (mil t)', mil_t(L.kg));
      c.append(kp);
      c.append(el('h3', 'rc-ci-h3', 'Setores'));
      const st = el('div', 'rc-ci-mini'); L.setores.slice(0, 5).forEach((o) => { const r = el('div', 'rc-ci-mini-l'); r.append(el('span', null, SET[o.k]), barra(o.sh, p.setor === SET[o.k]), el('b', null, pctS(o.sh))); st.append(r); }); c.append(st);
      c.append(el('h3', 'rc-ci-h3', 'Principais produtos'));
      c.append(L.prods.length ? tabela([['Produto'], ['2026', 'num'], ['vs 2025', 'num']], L.prods.map((o) => ({ o, cel: [nomeCel(NS.get(o.k) || 'SH4 ' + o.k, o.k + ' · ' + pctS(o.sh)), rcUSD(o.a), varEl(o.var)] }))) : el('p', 'rc-hint', 'Sem produtos acima de US$ 100 mil.'));
      c.append(el('h3', 'rc-ci-h3', fxT(fx, 'Países de origem', 'Países de destino')));
      const pa = el('div', 'rc-ci-mini'); if (L.paises.length) L.paises.forEach((o) => { const r = el('div', 'rc-ci-mini-l'); r.append(el('span', null, o.k), barra(o.sh), el('b', null, pctS(o.sh))); pa.append(r); }); else pa.append(el('p', 'rc-hint', 'Cidade pequena: países entram somados na região.')); c.append(pa);
      pl.append(c);
    });
    box.append(pl);
    // diferenças em uma linha
    const dif = el('p', 'rc-ci-dif');
    const maior = A.a >= Bq.a ? [A, Bq] : [Bq, A];
    const verbo = fxT(fx, 'importa', 'exporta'), rec = p.setor ? ' em ' + p.setor.toLowerCase() : '';
    if (maior[1].a > 0) { const r = maior[0].a / maior[1].a; dif.textContent = r < 1.1 ? A.m.nome + ' e ' + Bq.m.nome + ' têm volume parecido' + rec + ': ' + rcUSD(A.a) + ' e ' + rcUSD(Bq.a) + '.' : maior[0].m.nome + ' ' + verbo + ' ' + r.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' vezes o que ' + maior[1].m.nome + ' ' + verbo + rec + '.'; }
    if (dif.textContent) box.insertBefore(dif, pl);
    const bm = bloco('Mês a mês em 2026'); const ch = el('div', 'rc-chart'); bm.append(ch);
    const ss = [A, Bq].map((L, i) => ({ rot: L.m.nome, cor: cores[i], forte: true, pts: L.semSerie ? [] : L.serie }));
    grafMensal(ch, ss, 'Mês a mês das duas cidades');
    if (A.semSerie || Bq.semSerie) bm.append(el('p', 'rc-hint', 'Cidade com menos de US$ 2 mi no ano não tem série mensal própria.'));
    box.append(bm);
  };
  // telas antigas (São Paulo e Comparativo de cidades) agora abrem aqui, levando o filtro de cidade/região de SP para o recorte novo
  const abrir0 = window.rcAbrir;
  if (abrir0 && !abrir0.rcCi) {
    const novo = (id) => {
      if (id === 'importacoes' || id === 'comparar') {
        const p = dash.params(); const mud = {};
        if (id === 'comparar') {
          mud.ci_modo = 'cmp';
          ['comp_a', 'comp_b'].forEach((k, i) => { const c = p[k] && rcCiIbge(p[k], 'SP'); if (c) mud[i ? 'cmp_b' : 'cmp_a'] = c; });
        } else if (p.cidade || p.regiao) {
          const c = p.cidade && rcCiIbge(p.cidade, 'SP');
          Object.assign(mud, { geo_rg: 'Sudeste', geo_uf: 'SP', geo_ri: p.regiao || null, geo_cid: c || null, cidade: null, regiao: null, ci_modo: null });
          if (c) { const m = BASE.M.get(c); mud.geo_ri = m.ri; }
        }
        if (Object.keys(mud).length) dash.setParams(mud);
        return abrir0('cidades');
      }
      return abrir0(id);
    };
    novo.rcCi = true; window.rcAbrir = novo;
  }
})();
