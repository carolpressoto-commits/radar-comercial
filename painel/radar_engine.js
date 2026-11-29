/* Radar Comercial · motor analítico (fase 3)
   Uma única definição de filtro, de fonte e de métrica, usada por todos os cálculos.
   Regras: todo indicador respeita o contexto de filtros; quem ignora um filtro declara qual
   (ex.: a lista de cidades ignora a própria cidade); ausente não vira zero; variação só com base > 0. */
(function (G) {
  const RC = {};

  /* Números: '' ou inválido é ausente (null), nunca zero */
  RC.num = (v) => { if (v === null || v === undefined || v === '') return null; const n = +v; return Number.isFinite(n) ? n : null; };

  /* Peso: Comexstat registra 0 kg quando a mercadoria não informa peso líquido. Com valor > 0 e peso 0, o peso é ausente. */
  RC.kg = (kg, fob) => { const k = RC.num(kg), f = RC.num(fob); if (k === null) return null; if (k === 0 && f > 0) return null; return k; };

  /* Medidas */
  RC.variacao = (a, b) => (RC.num(b) > 0 && RC.num(a) !== null ? a / b - 1 : null);
  RC.situacao = (a, b) => { const x = RC.num(a), y = RC.num(b); if (y === null || x === null) return 'sem_dado'; if (y === 0) return x > 0 ? 'novo' : 'zero'; return 'comparavel'; };
  RC.share = (x, total) => (RC.num(total) > 0 && RC.num(x) !== null ? x / total : null);
  RC.soma = (rows, f) => { let s = 0, n = 0; for (const r of rows) { const v = RC.num(typeof f === 'function' ? f(r) : r[f]); if (v !== null) { s += v; n += 1; } } return n ? s : null; };
  RC.concentracao = (valores, n) => { const v = valores.map(RC.num).filter((x) => x !== null && x > 0).sort((a, b) => b - a); const t = v.reduce((s, x) => s + x, 0); if (!t) return null; return v.slice(0, n).reduce((s, x) => s + x, 0) / t; };
  RC.hhi = (valores) => { const v = valores.map(RC.num).filter((x) => x !== null && x > 0); const t = v.reduce((s, x) => s + x, 0); if (!t) return null; return v.reduce((s, x) => s + Math.pow(100 * x / t, 2), 0); };
  RC.ranking = (rows, campo) => [...rows].sort((a, b) => (RC.num(b[campo]) || 0) - (RC.num(a[campo]) || 0)).map((r, i) => ({ ...r, posicao: i + 1 }));

  /* Fonte única de linhas de mercado: com país escolhido (importação), usa a base por país de origem; senão, a base total.
     Linhas uniformes: { fluxo, cidade, setor, sh4, pais, fob_2026, fob_2025, kg_2026, kg_2025 } */
  RC.linhas = (fatos, origem, p) => {
    const fx = (p && p.fluxo) || 'imp';
    if (p && p.pais && fx === 'imp') return origem.filter((o) => o.pais === p.pais).map((o) => ({ fluxo: 'imp', cidade: o.cidade, setor: o.setor, sh4: o.sh4, pais: o.pais, fob_2026: RC.num(o.fob_ano_atual), fob_2025: RC.num(o.fob_ano_anterior), kg_2026: RC.kg(o.kg_ano_atual, o.fob_ano_atual), kg_2025: RC.kg(o.kg_ano_anterior, o.fob_ano_anterior) }));
    return fatos.filter((r) => (r.fluxo || 'imp') === fx).map((r) => ({ fluxo: r.fluxo || 'imp', cidade: r.cidade, setor: r.setor, sh4: r.sh4, pais: null, fob_2026: RC.num(r.fob_2026), fob_2025: RC.num(r.fob_2025), kg_2026: RC.kg(r.kg_2026, r.fob_2026), kg_2025: RC.kg(r.kg_2025, r.fob_2025) }));
  };

  /* Linhas por país (sem filtro de país aplicado na fonte): para rankings de países e listas de países */
  RC.linhasPais = (origem, paises, p) => {
    const fx = (p && p.fluxo) || 'imp';
    if (fx === 'imp') return origem.map((o) => ({ fluxo: 'imp', cidade: o.cidade, setor: o.setor, sh4: o.sh4, pais: o.pais, fob_2026: RC.num(o.fob_ano_atual), fob_2025: RC.num(o.fob_ano_anterior) }));
    return paises.filter((r) => r.fluxo === fx).map((r) => ({ fluxo: r.fluxo, cidade: r.cidade, setor: r.setor, sh4: null, pais: r.pais, fob_2026: RC.num(r.fob_2026), fob_2025: RC.num(r.fob_2025) }));
  };

  /* Mapa cidade -> região, a partir da dimensão de municípios (ou de cidades.csv) */
  RC.regioes = (cidades) => new Map(cidades.map((c) => [c.cidade, c.regiao]));

  /* O contexto de filtros: uma única regra. `ignorar` lista os filtros que o cálculo não aplica, de propósito. */
  RC.passa = (r, p, reg, ignorar) => {
    const ig = new Set(ignorar || []);
    if (!ig.has('setor') && p.setor && r.setor !== p.setor) return false;
    if (!ig.has('cidade') && p.cidade) { if (r.cidade !== p.cidade) return false; }
    else if (!ig.has('regiao') && p.regiao && reg && reg.get(r.cidade) !== p.regiao) return false;
    if (!ig.has('pais') && p.pais && r.pais && r.pais !== p.pais) return false;
    if (!ig.has('sh4') && p.sh4 && r.sh4 && r.sh4 !== p.sh4) return false;
    return true;
  };
  RC.filtrar = (rows, p, reg, ignorar) => rows.filter((r) => RC.passa(r, p, reg, ignorar));

  /* Agregação padrão por uma ou mais chaves, com variação calculada no motor */
  RC.agrupar = (rows, chave, extra) => {
    const k = typeof chave === 'function' ? chave : (r) => r[chave];
    const m = new Map();
    for (const r of rows) {
      const id = k(r); if (id === null || id === undefined || id === '') continue;
      let o = m.get(id);
      if (!o) { o = { chave: id, fob_2026: 0, fob_2025: 0, kg_2026: null, kg_2025: null, ...(extra ? extra(r) : {}) }; m.set(id, o); }
      o.fob_2026 += r.fob_2026 || 0; o.fob_2025 += r.fob_2025 || 0;
      if (r.kg_2026 !== null && r.kg_2026 !== undefined) o.kg_2026 = (o.kg_2026 || 0) + r.kg_2026;
      if (r.kg_2025 !== null && r.kg_2025 !== undefined) o.kg_2025 = (o.kg_2025 || 0) + r.kg_2025;
    }
    return [...m.values()].map((o) => ({ ...o, variacao: RC.variacao(o.fob_2026, o.fob_2025), situacao: RC.situacao(o.fob_2026, o.fob_2025) }));
  };

  /* País: nome canônico a partir de qualquer grafia (Receita, Comexstat), pela dimensão de países */
  RC.norm = (s) => String(s || '').replace(/\s*\(.*\)\s*$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
  RC.indicePaises = (dim) => { const m = new Map(); for (const d of dim || []) { m.set(RC.norm(d.pais), d.pais); String(d.apelidos || '').split('|').filter(Boolean).forEach((a) => m.set(RC.norm(a), d.pais)); } return m; };
  RC.paisCanonico = (nome, indice) => (indice && indice.get(RC.norm(nome))) || nome || '';

  /* Empresas: perfil por raiz de CNPJ (matriz, ou a unidade de maior capital) */
  RC.perfis = (empresas, reg) => {
    const m = new Map();
    for (const e of empresas) {
      const d = String(e.cnpj || '').replace(/\D/g, ''); if (d.length < 8) continue;
      const b = d.slice(0, 8); const cap = RC.num(e.capital_social) || 0;
      let o = m.get(b);
      if (!o) { o = { basico: b, unidades: 0, cidades: new Set() }; m.set(b, o); }
      o.unidades += 1; o.cidades.add(e.cidade);
      const melhor = !o.cnpj || (e.tipo === 'Matriz' && o.tipo !== 'Matriz') || (e.tipo === o.tipo && cap > o.capital);
      if (melhor) Object.assign(o, { cnpj: d, tipo: e.tipo, nome: (String(e.nome_fantasia || '').replace(/[*\s.]/g, '') ? e.nome_fantasia : '') || e.razao_social, razao_social: e.razao_social, cnae: String(e.cnae || ''), setor: e.setor, cidade: e.cidade, regiao: reg ? reg.get(e.cidade) : null, capital: cap, capital_origem: e.capital_origem || 'Brasileira', pais: e.pais_socio || '' });
    }
    return [...m.values()].map((o) => ({ ...o, cidades: [...o.cidades] }));
  };

  /* Similaridade entre duas empresas (0 a 100), com pesos configuráveis e os motivos */
  RC.PESOS_SIMILARIDADE = {
    equilibrado: { atividade: 35, setor: 10, local: 15, porte: 25, origem: 15 },
    atividade: { atividade: 60, setor: 10, local: 5, porte: 15, origem: 10 },
    porte: { atividade: 25, setor: 10, local: 5, porte: 50, origem: 10 },
    regiao: { atividade: 30, setor: 5, local: 45, porte: 15, origem: 5 },
    origem: { atividade: 30, setor: 5, local: 5, porte: 15, origem: 45 }
  };
  RC.similaridade = (a, b, pesos) => {
    const w = pesos || RC.PESOS_SIMILARIDADE.equilibrado; const tot = Object.values(w).reduce((s, x) => s + x, 0) || 1;
    let s = 0; const motivos = [];
    if (a.cnae && b.cnae && a.cnae.slice(0, 4) === b.cnae.slice(0, 4)) { s += w.atividade; motivos.push('mesma atividade'); }
    else if (a.cnae && b.cnae && a.cnae.slice(0, 2) === b.cnae.slice(0, 2)) { s += w.atividade / 2; motivos.push('atividade próxima'); }
    if (a.setor && a.setor === b.setor) s += w.setor;
    if (a.cidade && a.cidade === b.cidade) { s += w.local; motivos.push('mesma cidade'); }
    else if (a.regiao && a.regiao === b.regiao) { s += w.local / 2; motivos.push('mesma região'); }
    if (a.capital > 0 && b.capital > 0) { const f = Math.max(0, 1 - Math.abs(Math.log10(a.capital / b.capital)) / 2); s += w.porte * f; if (f >= 0.75) motivos.push('porte parecido'); }
    if (a.capital_origem === 'Multinacional' && b.capital_origem === 'Multinacional' && a.pais && a.pais === b.pais) { s += w.origem; motivos.push('sócio no mesmo país (' + a.pais + ')'); }
    else if (a.capital_origem === b.capital_origem) { s += w.origem / 2; if (a.capital_origem === 'Multinacional') motivos.push('também multinacional'); }
    return { score: Math.round(100 * s / tot), motivos };
  };

  /* Posição por capital social dentro de um grupo (1 = maior) */
  RC.posicao = (lista, alvo, campo) => { const v = lista.map((x) => x[campo] || 0).sort((x, y) => y - x); const pos = v.findIndex((x) => x <= (alvo[campo] || 0)) + 1; return { posicao: pos || v.length, total: v.length, percentil: v.length ? 1 - (pos - 1) / v.length : null }; };

  /* Comercial (fase 7): três notas separadas de 0 a 100, cada uma com os motivos.
     Fit = quanto a empresa tem o perfil de quem importa; Momento = sinais recentes de
     movimento; Acesso = quão fácil é chegar nela. Pesos fixos e documentados no registro de métricas. */
  RC.clamp01 = (x) => Math.max(0, Math.min(1, x));
  RC.distKm = (a, b) => {
    if (!a || !b || a.lat == null || b.lat == null) return null;
    const r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(h));
  };
  RC.PESOS_SCORE = {
    fit: { importa: 35, mercado: 25, porte: 25, multinacional: 15 },
    momento: { tendencia: 45, aberturas: 35, alerta: 20, encerramentos: 15 },
    acesso: { distancia: 40, unidades: 25, matriz: 20, telefone: 15 },
    total: { fit: 0.4, momento: 0.35, acesso: 0.25 }
  };
  RC.scoreFit = (x) => {
    const w = RC.PESOS_SCORE.fit; const m = []; let s = 0;
    if (x.importa) { s += w.importa; m.push('atividade que importa'); }
    const pm = RC.clamp01(x.pctMercado || 0); s += w.mercado * pm; if (pm >= 0.8) m.push('cidade e setor no topo da importação');
    const pp = x.capital > 0 ? RC.clamp01((Math.log10(x.capital) - 5) / 4) : 0; s += w.porte * pp; if (pp >= 0.75) m.push('porte grande');
    if (x.multinacional) { s += w.multinacional; m.push('capital estrangeiro'); }
    return { nota: Math.round(s), motivos: m };
  };
  RC.scoreMomento = (x) => {
    const w = RC.PESOS_SCORE.momento; const m = []; let s = 0;
    const t = x.situacao === 'novo' ? 1 : x.variacao == null ? 0.33 : RC.clamp01((x.variacao + 0.2) / 0.6);
    s += w.tendencia * t; if (t >= 0.75) m.push('importação da cidade no setor em alta'); else if (t <= 0.15) m.push('importação da cidade no setor em queda');
    const ab = Math.min(x.aberturas || 0, 2); s += w.aberturas * ab / 2; if (ab) m.push((x.aberturas > 1 ? x.aberturas + ' unidades abertas' : 'unidade aberta') + ' em 24 meses');
    if (x.alerta) { s += w.alerta; m.push('alerta de oportunidade na cidade'); }
    const en = Math.min(x.encerramentos || 0, 2); s -= w.encerramentos * en / 2; if (en) m.push((x.encerramentos > 1 ? x.encerramentos + ' unidades fechadas' : 'unidade fechada') + ' em 24 meses');
    return { nota: Math.round(Math.max(0, Math.min(100, s))), motivos: m };
  };
  RC.scoreAcesso = (x) => {
    const w = RC.PESOS_SCORE.acesso; const m = []; let s = 0;
    if (x.km != null) { const d = RC.clamp01(1 - (x.km - 30) / 170); s += w.distancia * d; m.push(x.km < 1 ? 'na sua cidade base' : Math.round(x.km) + ' km da base'); }
    const u = RC.clamp01(((x.unidades || 1) - 1) / 3); s += w.unidades * u; if ((x.unidades || 1) > 1) m.push(x.unidades + ' unidades em SP');
    if (x.matriz) { s += w.matriz; m.push('matriz em SP'); }
    if (x.telefone) s += w.telefone;
    if (x.semDistancia) s = s * 100 / (100 - w.distancia);
    return { nota: Math.round(s), motivos: m };
  };
  RC.scoreTotal = (f, mo, a) => { const w = RC.PESOS_SCORE.total; return Math.round(w.fit * f + w.momento * mo + w.acesso * a); };

  /* Notícias que podem impactar uma empresa: casa a notícia com a empresa pelo CNPJ citado, pelo nome,
     pela atividade (CNAE), pelos produtos ligados à atividade (SH4), pelo país do sócio e pelo setor.
     Devolve as notícias com nota de aderência e os motivos, mais fortes primeiro. */
  RC.normNome = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  RC.impacto = (emp, noticias, op) => {
    const o = op || {}; const hoje = o.hoje || new Date().toISOString().slice(0, 10);
    const nome = RC.normNome((emp.nome || '') + ' ' + (emp.razao_social || ''));
    const cnae = String(emp.cnae || ''); const sh4 = o.sh4 || []; const pais = emp.pais || '';
    const out = [];
    for (const n of noticias || []) {
      if (n.validade && n.validade < hoje) continue;
      const a = n.alvo || {}; const mot = []; let s = 0;
      if ((a.empresas || []).includes(emp.basico)) { s = Math.max(s, 100); mot.push('empresa citada na notícia'); }
      const nm = (a.nomes || []).find((k) => k && nome.includes(RC.normNome(k)));
      if (nm && !mot.length) { s = Math.max(s, 90); mot.push('nome citado na notícia'); }
      for (const c of a.cnae || []) { const [pre, txt] = Array.isArray(c) ? c : [c, '']; if (pre && cnae.startsWith(String(pre))) { s = Math.max(s, 60); mot.push(txt || 'atividade ligada ao tema'); break; } }
      const ps = (a.sh4 || []).find((x) => sh4.some((y) => String(y).startsWith(String(x)) || String(x).startsWith(String(y))));
      if (ps) { s = Math.max(s, 45); mot.push('produtos da atividade ligados ao tema (SH ' + ps + ')'); }
      if (pais && (a.paises || []).includes(pais)) { s = Math.max(s, s ? s + 5 : 25); mot.push('sócio em ' + pais); }
      if ((a.setores || []).includes(emp.setor)) { if (!s && a.amplo) { s = 30; mot.push('notícia que afeta todo o setor ' + emp.setor); } else if (s) s += 5; }
      if (s >= 25) out.push({ ...n, aderencia: Math.min(100, s), motivos: mot.join(' · ') });
    }
    return out.sort((x, y) => y.aderencia - x.aderencia || String(y.data).localeCompare(String(x.data)));
  };
  RC.sh4DaAtividade = (cnae, cnaeSh4) => { const c = (cnaeSh4 || []).find((x) => String(x.cnae) === String(cnae || '').slice(0, 4)); return c ? String(c.prefixos || '').split(/\s+/).filter(Boolean) : []; };

  G.RC = RC;
})(typeof window !== 'undefined' ? window : globalThis);
