/* Radar Comercial · Commercial Intelligence (fase 7)
   Três notas separadas por empresa (Fit, Momento, Acesso) pelo motor RC, e a carteira pessoal:
   empresas salvas com etapa, próximo passo e notas, guardadas só para quem salvou. */
window.RC_ETAPAS = [['novo', 'A abordar'], ['contato', 'Contato feito'], ['reuniao', 'Reunião'], ['proposta', 'Proposta'], ['cliente', 'Cliente'], ['descartado', 'Descartado']];
window.RC_ETAPA_NOME = Object.fromEntries(RC_ETAPAS);
window.RC_ORDENS = [['total', 'Melhores no geral'], ['fit', 'Perfil importador'], ['momento', 'Hora de abordar']];
window.RC_ALERTA_POSITIVO = new Set(['CRESCIMENTO', 'ACELERAÇÃO', 'CARGA NOVA', 'NOVA ORIGEM']);
window.rcCartAviso = '';
window.rcComLim = 15;
window.rcLiNome = (s, fantasia) => {
  // nome como a empresa aparece no LinkedIn: marca, sem forma jurídica, "Brasil" e termos genéricos
  const limpa = (x) => {
    let t = String(x || '').replace(/\([^)]*\)/g, ' ').replace(/\s+-\s+.*$/, ' ').replace(/[.,]+$/g, '').trim();
    const w = t.split(/\s+/).filter(Boolean); const out = [];
    const CORTE = /^(LTDA\.?|LIMITADA|S\/?A\.?|S\.A\.?|EIRELI|ME|EPP|BRASIL|BRAZIL|BRASILEIRA|IND[UÚ]STRIA[S]?|IND\.?|COM[EÉ]RCIO|COM\.?|IMPORTA[CÇ][AÃ]O|EXPORTA[CÇ][AÃ]O|IMP\.?|EXP\.?|PARTICIPA[CÇ][OÕ]ES|HOLDING|DO|DA|DE|DOS|DAS|E|&)$/i;
    for (const p of w) { if (CORTE.test(p) && out.length) break; if (!CORTE.test(p)) out.push(p); }
    const GEN = /^(TECNOLOGIA|SISTEMAS|SOLU[CÇ][OÕ]ES|SERVI[CÇ]OS|EQUIPAMENTOS|PRODUTOS|DISTRIBUIDORA|LOG[IÍ]STICA|EMBALAGENS|ALIMENTOS|QU[IÍ]MICA|AUTOMOTIVOS?|ENERGIA|MEDICAMENTOS|FARMACEUTICOS?|EMPREENDIMENTOS)$/i;
    while (out.length > 1 && GEN.test(out[out.length - 1])) out.pop();
    return out.join(' ');
  };
  const a = limpa(fantasia), b = limpa(s);
  return a && a.length >= 3 ? a : b || String(s || '').trim();
};
// quem decide frete: comex e logística (PT e EN, multinacional escreve perfil em inglês) e procurement de serviços; "compras" genérico fica fora (traz compradores de matéria-prima)
window.RC_LI_TERMOS = '(comex OR "comércio exterior" OR importação OR exportação OR logística OR "supply chain" OR procurement OR "compras indiretas")';
// decisores: exige um cargo de liderança E uma área que contrata frete (lista mais curta para caber no limite de 32 palavras do Google)
// cargo e empresa vão no título da página (o título do perfil é "Nome - cargo - empresa atual | LinkedIn"): corta ex-funcionários e menções soltas no texto
window.RC_LI_CHEFE = '(intitle:gerente OR intitle:head OR intitle:diretor OR intitle:coordenador OR intitle:manager OR intitle:director)';
// decisores por cargo exato (frases): mais preciso que cargo + área soltos; "head of trade" fica fora porque em bens de consumo é trade marketing
window.RC_LI_DEC_FRASES = '("gerente de comex" OR "gerente de comércio exterior" OR "gerente de importação" OR "gerente de exportação" OR "coordenador de comex" OR "comex manager" OR "foreign trade manager")';
window.RC_LI_ANALISTA = '(intitle:analista OR intitle:analyst OR intitle:especialista OR intitle:specialist OR intitle:assistente)';
window.RC_LI_AREA_ANA = '(comex OR "comércio exterior" OR importação OR exportação OR logística OR logistics OR procurement)';
window.RC_LI_AREA_DEC = '("comércio exterior" OR comex OR importação OR exportação OR "international logistics" OR "supply chain" OR procurement)';
window.rcLiGoogleUrl = (nome, fantasia, extra, decisor) => {
  const m = rcLiNome(nome, fantasia), cheio = String(nome || '').replace(/\([^)]*\)/g, ' ').replace(/\s+(LTDA\.?|LIMITADA|S\/?A|S\.A\.?|EIRELI)\s*$/i, '').replace(/\s+/g, ' ').trim();
  const v = []; const add = (x) => { x = String(x || '').trim(); if (x && !v.some((y) => y.toLowerCase() === x.toLowerCase())) v.push(x); };
  const w = m.split(/\s+/);
  if (w.length > 1 && w[0].replace(/\W/g, '').length >= 4) add(w[0]);
  const curta = cheio.split(' ').length <= 4;
  if (m.replace(/\W/g, '').length <= 3) { if (curta) add(cheio); else { add(m + ' Brasil'); add(m + ' Brazil'); } } else add(m);
  if (curta && v.length < 2) add(cheio);
  const alvo = decisor ? 'intitle:"' + (w.length > 1 && w[0].replace(/\W/g, '').length >= 4 ? w[0] : m) + '"' : v.length > 1 ? '(' + v.map((x) => '"' + x + '"').join(' OR ') + ')' : '"' + v[0] + '"';
  return 'https://www.google.com/search?q=' + encodeURIComponent('site:linkedin.com/in ' + alvo + (extra || '') + ' ' + (decisor === 'ana' ? RC_LI_ANALISTA + ' ' + RC_LI_AREA_ANA : decisor ? RC_LI_AREA_DEC + ' ' + RC_LI_CHEFE : RC_LI_TERMOS));
};
// busca direto no LinkedIn (precisa estar logada): empresa atual no campo Empresa, cargo no campo Cargo, área nas palavras-chave
window.rcLiPessoasUrl = (nome, fantasia, tipo) => {
  const m = rcLiNome(nome, fantasia), w = m.split(/\s+/);
  const emp = w.length > 1 && w[0].replace(/\W/g, '').length >= 4 ? w[0] : m;
  const cargo = tipo === 'ana' ? 'analista OR analyst OR especialista OR specialist OR assistente' : 'gerente OR manager OR head OR diretor OR director OR coordenador';
  const area = tipo === 'ana' ? '"comércio exterior" OR comex OR importação OR exportação OR logística OR logistics OR procurement' : '"comércio exterior" OR comex OR importação OR exportação OR "international logistics" OR "supply chain" OR procurement';
  return 'https://www.linkedin.com/search/results/people/?company=' + encodeURIComponent(emp) + '&title=' + encodeURIComponent(cargo) + '&keywords=' + encodeURIComponent(area) + '&origin=FACETED_SEARCH';
};
window.rcLiGoogleBtn = (nome, fantasia) => { const a = document.createElement('a'); a.className = 'rc-btn'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Decisores no LinkedIn ↗'; a.title = 'Busca no LinkedIn: empresa atual ' + rcLiNome(nome, fantasia) + ', cargo de liderança, área de comex, supply chain ou procurement'; a.href = rcLiPessoasUrl(nome, fantasia); return a; };
window.rcLiAnalistaBtn = (nome, fantasia) => { const a = document.createElement('a'); a.className = 'rc-btn rc-btn-ghost'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Analistas ↗'; a.title = 'Busca no LinkedIn: analistas e especialistas de comex, logística e procurement de ' + rcLiNome(nome, fantasia); a.href = rcLiPessoasUrl(nome, fantasia, 'ana'); return a; };
window.rcVisita = (cnpj) => { const dg = String(cnpj || '').replace(/\D/g, ''); if (!dg) return; dash.setParams({ pv: dg, pv_u: dg, vi: dg, em: dg.slice(0, 8), em_b: dg.slice(0, 8) }); rcAbrir('visita'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
window.rcUid = null;
window.rcCartSalvar = async (basico, dados) => {
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) throw new Error('indisponível');
    if (!rcUid) rcUid = await user.id();
    const ref = db.doc('data/users/' + rcUid + '/radar/carteira/' + basico);
    if (dados === null) await ref.delete(); else await ref.set({ ...dados, atualizado_em: new Date().toISOString() });
    rcCartAviso = '';
  } catch (e) { rcCartAviso = 'Não foi salvo. Tente de novo; se continuar, a carteira só funciona no artefato publicado, com você logada.'; }
  dash.draw('cart_aviso'); dash.draw('com_ranking');
};

dash.calc('com_base', {
  title: 'Notas comerciais por empresa',
  description: 'Uma linha por raiz de CNPJ com três notas de 0 a 100 e os motivos. Fit: atividade que importa (CNAE ligado a produtos importados), peso da cidade e setor na importação, porte e capital estrangeiro. Momento: importação da cidade no setor contra 2025, unidades abertas e fechadas em 24 meses, alerta de oportunidade na cidade. Acesso: número de unidades, matriz e telefone (sem distância). Geral = 40% Fit + 35% Momento + 25% Acesso.',
  inputs: ['emp_perfis', 'empresas', 'fatos', 'eventos', 'cnae_sh4', 'alertas', 'dim_municipio', 'fabricas_br', 'macro_cidades'],
  fn: (perfis, empresas, fatos, eventos, cnae_sh4, alertas, dim, fab, mcid) => {
    const p = dash.params();
    const importa = new Set(cnae_sh4.map((c) => String(c.cnae).slice(0, 4)));
    const cs = RC.agrupar(fatos.filter((r) => (r.fluxo || 'imp') === 'imp').map((r) => ({ cidade: r.cidade, setor: r.setor, fob_2026: RC.num(r.fob_2026) || 0, fob_2025: RC.num(r.fob_2025) || 0 })), (r) => r.cidade + '|' + r.setor);
    const ord = cs.map((o) => o.fob_2026).sort((a, b) => a - b);
    const pct = (v) => { if (!ord.length || !(v > 0)) return 0; let lo = 0, hi = ord.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ord[m] <= v) lo = m + 1; else hi = m; } return lo / ord.length; };
    const mapCs = new Map(cs.map((o) => [o.chave, o]));
    const ultimo = eventos.reduce((m, e) => (e.data > m ? e.data : m), '');
    const corte = ultimo ? (+ultimo.slice(0, 4) - 2) + ultimo.slice(4) : '';
    const ev = new Map();
    for (const e of eventos) { if (e.data < corte) continue; const o = ev.get(e.basico) || { ab: 0, en: 0 }; if (e.evento === 'abertura') o.ab++; else if (e.evento === 'encerramento') o.en++; ev.set(e.basico, o); }
    const alerta = new Set(alertas.filter((a) => RC_ALERTA_POSITIVO.has(a.tipo)).map((a) => a.cidade + '|' + a.setor));
    const tel = new Set(empresas.filter((e) => String(e.telefone || '').trim()).map((e) => String(e.cnpj).replace(/\D/g, '')));
    const geo = new Map(dim.map((d) => [d.cidade, { lat: RC.num(d.latitude), lon: RC.num(d.longitude) }]));
    const semDist = true; // sem cidade base: a distância não entra na nota
    const geoBR = new Map((mcid || []).map((c) => [rcNorm(c.cidade) + '/' + c.uf, { lat: +c.lat, lon: +c.lon }]));
    const baseTxt = p.base || 'Campinas';
    const base = semDist ? null : (/\/[A-Z]{2}$/.test(baseTxt) ? geoBR.get(rcNorm(baseTxt.slice(0, -3)) + baseTxt.slice(-3)) : geo.get(baseTxt)) || geo.get('Campinas');
    // demais estados: fábricas, atacadistas e distribuidores médios e grandes, notas pela cidade (todos os setores)
    const impC = (mcid || []).filter((c) => +c.imp_2026 > 0).map((c) => +c.imp_2026).sort((a, b) => a - b);
    const pctC = (v) => { if (!impC.length || !(v > 0)) return 0; let lo = 0, hi = impC.length; while (lo < hi) { const m = (lo + hi) >> 1; if (impC[m] <= v) lo = m + 1; else hi = m; } return lo / impC.length; };
    const cidBR = new Map((mcid || []).map((c) => [rcNorm(c.cidade) + '/' + c.uf, c]));
    const raizBR = new Map();
    (fab || []).forEach((f) => { if (f.uf === 'SP' || f.uf === 'EX') return; const b = String(f.cnpj).replace(/\D/g, '').slice(0, 8); const o = raizBR.get(b); const cap = +f.capital_social || 0; if (!o) raizBR.set(b, { f, n: 1, cap }); else { o.n++; if ((f.tipo === 'Matriz' && o.f.tipo !== 'Matriz') || (o.f.tipo !== 'Matriz' && cap > o.cap)) { o.f = f; o.cap = cap; } } });
    const doBR = [];
    raizBR.forEach((o, b) => {
      const f = o.f, cc = cidBR.get(rcNorm(f.cidade) + '/' + f.uf), imp26 = cc ? +cc.imp_2026 : 0, imp25 = cc ? +cc.imp_2025ytd : 0;
      const fit = RC.scoreFit({ importa: importa.has(String(f.cnae).padStart(7, '0').slice(0, 4)), pctMercado: pctC(imp26), capital: o.cap, multinacional: f.capital_origem === 'Multinacional' });
      const mo = RC.scoreMomento({ variacao: imp25 > 0 ? imp26 / imp25 - 1 : null, situacao: imp25 > 0 || !imp26 ? null : 'novo', aberturas: 0, encerramentos: 0, alerta: false });
      const km = semDist || !cc ? null : RC.distKm(base, { lat: +cc.lat, lon: +cc.lon });
      const ac = RC.scoreAcesso({ km, unidades: o.n, matriz: f.tipo === 'Matriz', telefone: false, semDistancia: semDist || km == null });
      const fx = (t) => t.replace('cidade e setor no topo da importação', 'cidade no topo da importação').replace('importação da cidade no setor em', 'importação da cidade em').replace(/ em SP/g, '');
      doBR.push({ basico: b, cnpj: f.cnpj, nome: f.razao_social, cidade: f.cidade + '/' + f.uf, cid: f.cidade, uf: f.uf, regiao: '', setor: rcSetorCnae(f.cnae) || 'Outros', cnae: f.cnae, capital: o.cap, capital_origem: f.capital_origem, pais: f.pais_socio, unidades: o.n, km: km == null ? null : Math.round(km), fit: fit.nota, momento: mo.nota, acesso: ac.nota, total: RC.scoreTotal(fit.nota, mo.nota, ac.nota), motivos_fit: fx(fit.motivos.join(' · ')), motivos_momento: fx(mo.motivos.join(' · ')), motivos_acesso: fx(ac.motivos.join(' · ')) });
    });
    if (base && !geo.has(baseTxt)) { /* base fora de SP: distância das empresas de SP pela malha nacional */ dim.forEach((d) => { const g2 = geoBR.get(rcNorm(d.cidade) + '/SP'); if (g2) geo.set(d.cidade, g2); }); }
    return perfis.map((x) => {
      const k = x.cidade + '|' + x.setor, c = mapCs.get(k), e = ev.get(x.basico) || { ab: 0, en: 0 };
      const f = RC.scoreFit({ importa: importa.has(String(x.cnae).slice(0, 4)), pctMercado: pct(c ? c.fob_2026 : 0), capital: x.capital, multinacional: x.capital_origem === 'Multinacional' });
      const m = RC.scoreMomento({ variacao: c ? c.variacao : null, situacao: c ? c.situacao : null, aberturas: e.ab, encerramentos: e.en, alerta: alerta.has(k) });
      const km = semDist ? null : RC.distKm(base, geo.get(x.cidade));
      const a = RC.scoreAcesso({ km, unidades: x.unidades, matriz: x.tipo === 'Matriz', telefone: tel.has(x.cnpj), semDistancia: semDist });
      return { basico: x.basico, cnpj: x.cnpj, nome: x.nome, cidade: x.cidade, cid: x.cidade, uf: 'SP', regiao: x.regiao, setor: x.setor, cnae: x.cnae, capital: x.capital, capital_origem: x.capital_origem, pais: x.pais, unidades: x.unidades, km: km == null ? null : Math.round(km), fit: f.nota, momento: m.nota, acesso: a.nota, total: RC.scoreTotal(f.nota, m.nota, a.nota), motivos_fit: f.motivos.join(' · '), motivos_momento: m.motivos.join(' · '), motivos_acesso: a.motivos.join(' · ') };
    }).concat(doBR);
  }
});

dash.calc('com_scores', {
  title: 'Prioridades no filtro',
  description: 'As 50 empresas com a maior nota (geral, Fit, Momento ou Acesso, como escolhido) no setor, região e cidade do filtro. País de origem e produto não se aplicam: a nota é da empresa, não do fluxo.',
  inputs: ['com_base'],
  fn: (base) => {
    const p = dash.params(); const o = ['total', 'fit', 'momento', 'acesso'].includes(p.com_ord) ? p.com_ord : 'total';
    const uf = p.com_uf || 'SP', cid = p.com_cid ? rcNorm(p.com_cid) : '';
    return base.filter((x) => (uf === 'BR' || x.uf === uf) && (!cid || (rcNorm(x.cid) === cid && (!p.com_uf_c || x.uf === p.com_uf_c))) && (!p.setor || x.setor === p.setor) && (uf !== 'SP' || (p.cidade ? x.cidade === p.cidade : (!p.regiao || x.regiao === p.regiao))) && rcOrigOk(x.capital_origem))
      .sort((a, b) => b[o] - a[o] || b.total - a.total || b.capital - a.capital).slice(0, 50);
  }
});

dash.calc('cart_lista', {
  title: 'Minha carteira',
  description: 'As empresas que você salvou, com etapa, próximo passo e notas, e as notas comerciais de hoje. Ordem: etapa, depois data do próximo passo.',
  inputs: ['carteira', 'com_base'],
  fn: (cart, base) => {
    const b = new Map(base.map((x) => [x.basico, x]));
    const ordem = Object.fromEntries(RC_ETAPAS.map(([k], i) => [k, i]));
    return cart.map((c) => { const x = b.get(c.id) || {}; return { basico: c.id, cnpj: c.cnpj || x.cnpj || '', nome: c.nome || x.nome || c.id, cidade: c.cidade || x.cidade || '', setor: c.setor || x.setor || '', etapa: RC_ETAPA_NOME[c.etapa] ? c.etapa : 'novo', proximo: c.proximo || '', data_proximo: c.data_proximo || '', nota: c.nota || '', salvo_em: c.salvo_em || '', atualizado_em: c.atualizado_em || '', fit: x.fit ?? null, momento: x.momento ?? null, acesso: x.acesso ?? null, total: x.total ?? null }; })
      .sort((a, b) => ordem[a.etapa] - ordem[b.etapa] || (a.data_proximo || '9').localeCompare(b.data_proximo || '9'));
  }
});

const rcNota = (v, rot) => { const s = document.createElement('span'); s.className = 'rc-score' + (v >= 70 ? ' rc-score-alta' : v >= 45 ? ' rc-score-media' : ''); s.title = rot; const l = document.createElement('i'); l.textContent = rot.slice(0, 1); s.append(l, document.createTextNode(v == null ? '—' : String(v))); return s; };
window.rcNota = rcNota;
// Filtro de origem do capital: todas, internacionais (filiais de estrangeiras) ou nacionais
window.rcOrigOk = (origem) => { const o = dash.params().orig; return !o || (o === 'int' ? origem === 'Multinacional' : origem !== 'Multinacional'); };
window.rcOrigSeg = () => {
  const o = dash.params().orig || '';
  const bar = document.createElement('div'); bar.className = 'rc-seg rc-orig-seg'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Origem do capital');
  [['', 'Todas'], ['int', 'Internacionais'], ['nac', 'Nacionais']].forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.title = k === 'int' ? 'Filiais de empresas estrangeiras (sócio no exterior)' : k === 'nac' ? 'Empresas de capital brasileiro' : ''; b.setAttribute('aria-pressed', String(k === o)); b.addEventListener('click', () => dash.setParams({ orig: k || null, ind_elo: null, ind_emp: null })); bar.append(b); });
  return bar;
};

dash.draw('com_controles', (el) => {
  el.replaceChildren();
  const p = dash.params(); const o = p.com_ord || 'total';
  const g = dash.data('dim_municipio');
  const lin = document.createElement('div'); lin.className = 'rc-com-ctrl';
  const bar = document.createElement('div'); bar.className = 'rc-seg'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Ordenar por');
  RC_ORDENS.forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.setAttribute('aria-pressed', String(k === o)); b.addEventListener('click', () => dash.setParams({ com_ord: k === 'total' ? null : k })); bar.append(b); });
  void g;
  const mc = dash.data('macro_cidades'); const cids = mc.status === 'ok' ? mc.data : [];
  const campo = (rot, ctl) => { const l = document.createElement('label'); l.className = 'rc-com-campo'; const s = document.createElement('span'); s.textContent = rot; l.append(s, ctl); return l; };
  // onde estão as empresas
  const uf = p.com_uf || 'SP';
  const sUf = document.createElement('select'); sUf.className = 'dash-select';
  sUf.append(new Option('Brasil inteiro', 'BR'));
  [...new Set(cids.map((c) => c.uf))].sort().forEach((u) => sUf.append(new Option(u === 'SP' ? 'SP (padrão)' : u, u)));
  sUf.value = uf; sUf.addEventListener('change', () => dash.setParams({ com_uf: sUf.value === 'SP' ? null : sUf.value, com_cid: null, cidade: null, regiao: null }));
  const dl = document.createElement('datalist'); dl.id = 'rc-com-cids';
  cids.filter((c) => uf === 'BR' || c.uf === uf).sort((a, b) => String(a.cidade).localeCompare(String(b.cidade), 'pt')).forEach((c) => { const o = document.createElement('option'); o.value = uf === 'BR' ? c.cidade + '/' + c.uf : c.cidade; dl.append(o); });
  const iCid = document.createElement('input'); iCid.type = 'search'; iCid.className = 'rc-input'; iCid.setAttribute('list', 'rc-com-cids'); iCid.placeholder = 'Todas as cidades'; iCid.value = p.com_cid ? (uf === 'BR' && p.com_uf_c ? p.com_cid + '/' + p.com_uf_c : p.com_cid) : '';
  iCid.addEventListener('change', () => { const v = iCid.value.trim(); const m = v.match(/^(.*)\/([A-Z]{2})$/); dash.setParams(m ? { com_cid: m[1], com_uf_c: m[2] } : { com_cid: v || null, com_uf_c: null }); });
  // base para a distância
  const dlB = document.createElement('datalist'); dlB.id = 'rc-com-bases';
  const ob = document.createElement('option'); ob.value = 'Brasil'; ob.label = 'sem distância'; dlB.append(ob);
  cids.slice().sort((a, b) => String(a.cidade).localeCompare(String(b.cidade), 'pt')).forEach((c) => { const o = document.createElement('option'); o.value = c.cidade + '/' + c.uf; dlB.append(o); });
  const iBase = document.createElement('input'); iBase.type = 'search'; iBase.className = 'rc-input'; iBase.setAttribute('list', 'rc-com-bases');
  const bv = p.base || 'Campinas'; iBase.value = bv === 'Brasil' ? 'Brasil' : /\/[A-Z]{2}$/.test(bv) ? bv : bv + '/SP';
  iBase.addEventListener('change', () => { const v = iBase.value.trim(); dash.setParams({ base: !v || v === 'Campinas/SP' ? null : v === 'Brasil' ? 'Brasil' : v.replace(/\/SP$/, '') }); });
  const limpar = document.createElement('button'); limpar.type = 'button'; limpar.className = 'rc-btn rc-linkbtn rc-com-limpar'; limpar.textContent = 'Remover filtros';
  limpar.addEventListener('click', () => dash.setParams({ com_ord: null, orig: null, com_uf: null, com_cid: null, com_uf_c: null, base: null, setor: null, regiao: null, cidade: null, pais: null, sh4: null }));
  const lin2 = document.createElement('div'); lin2.className = 'rc-com-ctrl rc-com-ctrl2';
  void iBase; void dlB;
  lin2.append(campo('Empresas em', sUf), campo('Cidade', iCid), limpar, dl);
  lin.append(bar, rcOrigSeg()); el.append(lin, lin2);
});

dash.draw('com_ranking', (el) => {
  el.replaceChildren();
  const g = dash.data('com_scores'), c = dash.data('carteira');
  if (g.status !== 'ok') { el.textContent = '—'; return; }
  if (!g.data.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Nenhuma empresa neste filtro.'; el.append(t); return; }
  const salvas = new Set(c.status === 'ok' ? c.data.map((x) => x.id) : []);
  const ul = document.createElement('ol'); ul.className = 'rc-com-lista';
  g.data.slice(0, rcComLim).forEach((r, i) => {
    const li = document.createElement('li'); li.className = 'rc-com-item';
    const top = document.createElement('div'); top.className = 'rc-com-topo';
    const rk = document.createElement('span'); rk.className = 'rc-com-rk'; rk.textContent = String(i + 1);
    const nm = document.createElement('div'); nm.className = 'rc-com-nome'; const b = document.createElement('b'); b.textContent = rcTitulo(r.nome); const sub = document.createElement('span'); sub.className = 'muted'; sub.textContent = r.cidade + ' · ' + r.setor + (r.capital_origem === 'Multinacional' && r.pais ? ' · sócio ' + r.pais : ''); nm.append(b, sub);
    const tot = document.createElement('div'); tot.className = 'rc-com-total'; tot.dataset.source = 'com_scores'; tot.dataset.field = 'total'; tot.dataset.row = String(i); tot.textContent = String(r.total);
    top.append(rk, nm, tot);
    const notas = document.createElement('div'); notas.className = 'rc-com-notas';
    [['fit', 'Fit', 'motivos_fit'], ['momento', 'Momento', 'motivos_momento'], ['acesso', 'Acesso', 'motivos_acesso']].forEach(([k, n, mk]) => { const d = document.createElement('div'); d.className = 'rc-com-nota'; const s = rcNota(r[k], n); s.dataset.source = 'com_scores'; s.dataset.field = k; s.dataset.row = String(i); const m = document.createElement('span'); m.className = 'muted'; m.textContent = r[mk] || 'sem sinal'; d.append(s, m); notas.append(d); });
    const acoes = document.createElement('div'); acoes.className = 'rc-com-acoes';
    const sv = document.createElement('button'); sv.type = 'button'; sv.className = 'rc-btn';
    if (salvas.has(r.basico)) { sv.textContent = '★ Conta salva'; sv.addEventListener('click', () => { dash.setParams({ cart_sel: r.basico }); rcAbrir('carteira'); window.scrollTo({ top: 0, behavior: 'smooth' }); }); }
    else { sv.textContent = '☆ Salvar conta'; sv.addEventListener('click', () => { sv.disabled = true; sv.textContent = 'Salvando…'; rcCartSalvar(r.basico, { cnpj: r.cnpj, nome: r.nome, cidade: r.cidade, setor: r.setor, etapa: 'novo', proximo: '', data_proximo: '', nota: '', salvo_em: new Date().toISOString().slice(0, 10), nota_ao_salvar: r.total }); }); }
    const pv = document.createElement('button'); pv.type = 'button'; pv.className = 'rc-btn'; pv.textContent = 'Briefing →'; pv.addEventListener('click', () => rcVisita(r.cnpj));
    acoes.append(sv, pv, rcLiGoogleBtn(r.nome), rcLiAnalistaBtn(r.nome));
    li.append(top, notas, acoes); ul.append(li);
  });
  el.append(ul);
  if (g.data.length > rcComLim) { const mais = document.createElement('button'); mais.type = 'button'; mais.className = 'rc-btn rc-com-mais'; mais.textContent = 'Ver mais ' + Math.min(15, g.data.length - rcComLim) + ' de ' + g.data.length; mais.addEventListener('click', () => { rcComLim += 15; dash.draw('com_ranking'); }); el.append(mais); }
});

dash.draw('cart_aviso', (el) => { el.replaceChildren(); if (rcCartAviso) { const p = document.createElement('p'); p.className = 'rc-erro'; p.textContent = rcCartAviso; el.append(p); } });

dash.draw('cart_resumo', (el) => {
  el.replaceChildren();
  const g = dash.data('cart_lista');
  if (g.status !== 'ok') { el.textContent = '—'; return; }
  const p = dash.params(); const hoje = new Date().toISOString().slice(0, 10);
  const box = document.createElement('div'); box.className = 'rc-cart-etapas';
  const mk = (k, n, v, extra) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-cart-etapa' + (extra || ''); b.setAttribute('aria-pressed', String((p.cart_etapa || '') === k)); const x = document.createElement('b'); x.textContent = String(v); const s = document.createElement('span'); s.textContent = n; b.append(x, s); b.addEventListener('click', () => dash.setParams({ cart_etapa: (p.cart_etapa || '') === k || !k ? null : k })); box.append(b); };
  mk('', 'Todas', g.data.length);
  RC_ETAPAS.forEach(([k, n]) => mk(k, n, g.data.filter((r) => r.etapa === k).length));
  const venc = g.data.filter((r) => r.data_proximo && r.data_proximo <= hoje && !['cliente', 'descartado'].includes(r.etapa)).length;
  mk('vencidos', 'Próximo passo para hoje ou atrasado', venc, venc ? ' rc-cart-alerta' : '');
  el.append(box);
});

dash.draw('cart_tabela', (el) => {
  el.replaceChildren();
  const g = dash.data('cart_lista');
  if (g.status !== 'ok') { el.textContent = '—'; return; }
  if (!g.data.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Nenhuma conta salva. Salve pela busca no topo ou pelo Ranking.'; const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-btn'; b.textContent = 'Ver Ranking →'; b.addEventListener('click', () => rcAbrir('prioridades')); el.append(t, b); return; }
  const p = dash.params(); const hoje = new Date().toISOString().slice(0, 10);
  const rows = g.data.filter((r) => !p.cart_etapa || (p.cart_etapa === 'vencidos' ? (r.data_proximo && r.data_proximo <= hoje && !['cliente', 'descartado'].includes(r.etapa)) : r.etapa === p.cart_etapa));
  const w = document.createElement('div'); w.className = 'rc-tablewrap';
  const t = document.createElement('table'); t.className = 'rc-table'; t.dataset.source = 'cart_lista';
  const th = t.createTHead().insertRow(); ['Empresa', 'Etapa', 'Próximo passo', 'Notas hoje'].forEach((x, j) => { const c = document.createElement('th'); c.textContent = x; if (j === 3) c.className = 'rc-hide-sm'; th.append(c); });
  const tb = t.createTBody();
  rows.forEach((r) => {
    const tr = tb.insertRow(); tr.className = 'rc-click' + (r.basico === p.cart_sel ? ' rc-sel' : ''); tr.dataset.key = r.basico;
    tr.addEventListener('click', () => dash.setParams({ cart_sel: r.basico === p.cart_sel ? null : r.basico }));
    const c1 = tr.insertCell(); const b = document.createElement('b'); b.textContent = rcTitulo(r.nome); const m = document.createElement('div'); m.className = 'muted'; m.textContent = r.cidade + ' · ' + r.setor; c1.append(b, m);
    const c2 = tr.insertCell(); const e = document.createElement('span'); e.className = 'rc-etapa rc-etapa-' + r.etapa; e.textContent = RC_ETAPA_NOME[r.etapa]; c2.append(e);
    const c3 = tr.insertCell(); c3.textContent = r.proximo || '—'; if (r.data_proximo) { const d = document.createElement('div'); d.className = 'muted' + (r.data_proximo <= hoje && !['cliente', 'descartado'].includes(r.etapa) ? ' rc-bad' : ''); d.textContent = r.data_proximo.split('-').reverse().join('/'); c3.append(d); }
    const c4 = tr.insertCell(); c4.className = 'rc-hide-sm'; const n = document.createElement('div'); n.className = 'rc-com-trio'; [['fit', 'Fit'], ['momento', 'Momento'], ['acesso', 'Acesso']].forEach(([k, l]) => n.append(rcNota(r[k], l))); c4.append(n);
  });
  w.append(t); el.append(w);
  if (!rows.length) { const h = document.createElement('p'); h.className = 'rc-hint'; h.textContent = 'Nenhuma empresa nesta etapa.'; el.append(h); }
});

dash.draw('cart_editor', {
  mount: (el) => ({ chave: null }),
  update: (el, st) => {
    const g = dash.data('cart_lista'); const p = dash.params();
    const r = g.status === 'ok' ? g.data.find((x) => x.basico === p.cart_sel) : null;
    const chave = r ? r.basico + '|' + r.atualizado_em : null;
    if (chave === st.chave) return;
    st.chave = chave; el.replaceChildren();
    if (!r) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = g.status === 'ok' && g.data.length ? 'Toque numa empresa da lista para registrar etapa, próximo passo e notas.' : ''; el.append(t); return; }
    const f = document.createElement('form'); f.className = 'rc-cart-form';
    const h = document.createElement('h3'); h.textContent = rcTitulo(r.nome); const s = document.createElement('p'); s.className = 'muted'; s.textContent = r.cidade + ' · ' + r.setor + (r.salvo_em ? ' · salva em ' + r.salvo_em.split('-').reverse().join('/') : '');
    const campo = (rot, inp) => { const l = document.createElement('label'); l.className = 'rc-campo'; const t = document.createElement('span'); t.textContent = rot; l.append(t, inp); return l; };
    const et = document.createElement('select'); et.className = 'dash-select'; RC_ETAPAS.forEach(([k, n]) => et.append(new Option(n, k))); et.value = r.etapa;
    const px = document.createElement('input'); px.type = 'text'; px.className = 'dash-input rc-input'; px.maxLength = 140; px.placeholder = 'Ex.: ligar para o comex e pedir o BID de Ásia'; px.value = r.proximo;
    const dt = document.createElement('input'); dt.type = 'date'; dt.className = 'dash-input rc-input'; dt.min = '2025-01-01'; dt.max = '2030-12-31'; dt.value = r.data_proximo;
    const nt = document.createElement('textarea'); nt.className = 'dash-input rc-input'; nt.rows = 5; nt.maxLength = 4000; nt.placeholder = 'Contatos, volumes, rotas, objeções, o que combinou.'; nt.value = r.nota;
    const linha = document.createElement('div'); linha.className = 'rc-cart-linha'; linha.append(campo('Etapa', et), campo('Data do próximo passo', dt));
    const acoes = document.createElement('div'); acoes.className = 'rc-com-acoes';
    const ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'rc-btn rc-btn-pri'; ok.textContent = 'Salvar';
    const pv = document.createElement('button'); pv.type = 'button'; pv.className = 'rc-btn'; pv.textContent = 'Briefing →'; pv.addEventListener('click', () => rcVisita(r.cnpj));
    const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'rc-btn rc-btn-ghost'; rm.textContent = 'Tirar da carteira';
    rm.addEventListener('click', () => { if (rm.dataset.conf) { rcCartSalvar(r.basico, null); dash.setParams({ cart_sel: null }); } else { rm.dataset.conf = '1'; rm.textContent = 'Toque de novo para confirmar'; } });
    acoes.append(ok, pv, rcLiGoogleBtn(r.nome), rcLiAnalistaBtn(r.nome), rm);
    f.addEventListener('submit', (ev) => { ev.preventDefault(); ok.disabled = true; ok.textContent = 'Salvando…'; rcCartSalvar(r.basico, { cnpj: r.cnpj, nome: r.nome, cidade: r.cidade, setor: r.setor, etapa: et.value, proximo: px.value.trim(), data_proximo: dt.value && dt.validity.valid ? dt.value : '', nota: nt.value, salvo_em: r.salvo_em }).then(() => { ok.disabled = false; ok.textContent = 'Salvar'; }); });
    f.append(h, s, linha, campo('Próximo passo', px), campo('Notas', nt), acoes);
    el.append(f);
  }
});
