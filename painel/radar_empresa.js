/* Radar Comercial · Company Intelligence (fase 5)
   Uma empresa (raiz de CNPJ) escolhida em Preparar visita ou em Grupo e unidades:
   posição no setor e na atividade, comportamento cadastral e empresas comparáveis. */
window.rcEmpRaiz = () => { const p = dash.params(); const u = String(p.pv_u || '').replace(/\D/g, ''); return u.length >= 8 ? u.slice(0, 8) : (p.em_b || null); };
window.RC_FOCOS = [['equilibrado', 'Equilibrado'], ['atividade', 'Mesma atividade'], ['porte', 'Mesmo porte'], ['regiao', 'Mesma região'], ['origem', 'Mesma origem de capital']];

dash.calc('emp_perfis', {
  title: 'Perfil por empresa (raiz de CNPJ)',
  description: 'Uma linha por raiz de CNPJ: unidade de referência (matriz, ou a de maior capital), CNAE, setor, cidade, região, capital social, origem do capital e número de unidades em SP.',
  inputs: ['empresas', 'cidades'],
  fn: (empresas, cidades) => RC.perfis(empresas, RC.regioes(cidades))
});

dash.calc('emp_benchmark', {
  title: 'Benchmark da empresa escolhida',
  description: 'Para a empresa escolhida: posição por capital social no setor e na atividade (classe CNAE), aberturas e encerramentos de unidades nos últimos 24 meses e as 12 empresas mais parecidas, com nota de 0 a 100 e os motivos. Os pesos da nota mudam com o foco escolhido.',
  inputs: ['emp_perfis', 'eventos', 'cnaes', 'pv_unidade'],
  fn: (perfis, eventos, cnaes, pu) => {
    const p = dash.params();
    const raiz = rcEmpRaiz() || (pu[0] && pu[0].basico) || null;
    if (!raiz) return [];
    const alvo = perfis.find((x) => x.basico === raiz);
    if (!alvo) return [];
    const nome = new Map(cnaes.map((c) => [c.cnae, c.descricao]));
    const foco = RC.PESOS_SIMILARIDADE[p.sim_foco] ? p.sim_foco : 'equilibrado';
    const pesos = RC.PESOS_SIMILARIDADE[foco];
    const doSetor = perfis.filter((x) => x.setor === alvo.setor);
    const daAtividade = perfis.filter((x) => x.cnae.slice(0, 4) === alvo.cnae.slice(0, 4));
    const ultimo = eventos.reduce((m, e) => (e.data > m ? e.data : m), '');
    const corte = ultimo ? (+ultimo.slice(0, 4) - 2) + ultimo.slice(4) : '';
    const ev = eventos.filter((e) => e.basico === raiz && e.data >= corte);
    const pares = perfis.filter((x) => x.basico !== raiz).map((x) => ({ x, s: RC.similaridade(alvo, x, pesos) })).filter((o) => o.s.score >= 40).sort((a, b) => b.s.score - a.s.score || b.x.capital - a.x.capital).slice(0, 12)
      .map(({ x, s }) => ({ basico: x.basico, cnpj: x.cnpj, nome: x.nome, razao_social: x.razao_social, cidade: x.cidade, setor: x.setor, cnae: x.cnae, atividade: nome.get(x.cnae) || x.cnae, capital: x.capital, capital_origem: x.capital_origem, pais: x.pais, unidades: x.unidades, score: s.score, motivos: s.motivos.join(', ') }));
    return [{
      basico: raiz, nome: alvo.nome, setor: alvo.setor, cnae: alvo.cnae, atividade: nome.get(alvo.cnae) || alvo.cnae, capital: alvo.capital, unidades: alvo.unidades, cidades: alvo.cidades.length,
      foco, pesos,
      setor_pos: RC.posicao(doSetor, alvo, 'capital'), atividade_pos: RC.posicao(daAtividade, alvo, 'capital'),
      aberturas: ev.filter((e) => e.evento === 'abertura').length, encerramentos: ev.filter((e) => e.evento === 'encerramento').length, desde: corte,
      pares
    }];
  }
});

dash.draw('emp_bench', (el) => {
  el.replaceChildren();
  const g = dash.data('emp_benchmark');
  const s = document.createElement('section'); s.className = 'rc-block rc-an-sec'; el.append(s);
  if (g.status !== 'ok' || !g.data.length) { const h = document.createElement('h2'); h.textContent = 'Benchmark de pares'; const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Busque uma conta no topo.'; s.append(h, t); return; }
  const d = g.data[0];
  const h = document.createElement('h2'); h.textContent = 'Comparáveis de ' + rcTitulo(d.nome); s.append(h);
  const ex = document.createElement('div'); ex.className = 'rc-an-explica'; const eb = document.createElement('b'); eb.textContent = 'Por que isso importa: ';
  ex.append(eb, 'empresas parecidas com um cliente que você já atende (ou com a que vai visitar) tendem a ter a mesma operação: mesmos produtos, mesmas origens, mesmas dores. É a lista mais curta para prospectar com um caso de sucesso na mão.');
  s.append(ex);
  const cards = document.createElement('div'); cards.className = 'rc-mi-conc';
  const card = (titulo, valor, sub, field) => { const c = document.createElement('div'); c.className = 'rc-mi-ccard'; const t = document.createElement('span'); t.className = 'rc-card-label'; t.textContent = titulo; const v = document.createElement('b'); v.className = 'rc-mi-cr'; v.textContent = valor; if (field) { v.dataset.source = 'emp_benchmark'; v.dataset.row = '0'; } const u = document.createElement('span'); u.className = 'rc-card-sub'; u.textContent = sub; c.append(t, v, u); cards.append(c); };
  card('No setor ' + (d.setor || '').toLowerCase(), d.setor_pos.posicao + 'º', 'de ' + RC_FMT.format(',.0f')(d.setor_pos.total) + ' empresas por capital social');
  card('Na atividade (CNAE ' + d.cnae.slice(0, 4) + ')', d.atividade_pos.posicao + 'º', 'de ' + RC_FMT.format(',.0f')(d.atividade_pos.total) + ' · ' + d.atividade);
  card('Movimento em 24 meses', '+' + d.aberturas + ' / −' + d.encerramentos, 'unidades abertas e encerradas em SP desde ' + rcMesAno(d.desde));
  card('Presença em SP', String(d.unidades), (d.unidades === 1 ? 'unidade' : 'unidades') + ' em ' + d.cidades + (d.cidades === 1 ? ' cidade' : ' cidades'));
  s.append(cards);
  const ler = document.createElement('ul'); ler.className = 'rc-an-lista';
  const li = (t) => { const x = document.createElement('li'); x.textContent = t; ler.append(x); };
  const pct = d.setor_pos.percentil;
  li(pct >= 0.95 ? 'Está entre os 5% maiores do setor em capital: conta de porte para BID e contrato anual.' : pct >= 0.75 ? 'Está no quartil superior do setor: porte médio a grande, costuma ter comex estruturado.' : 'Está abaixo do quartil superior do setor: operação menor, mais sensível a preço e a serviço completo.');
  if (d.aberturas > d.encerramentos) li('Abriu mais unidades do que fechou: empresa em expansão, revisando operação e fornecedores.');
  else if (d.encerramentos > d.aberturas) li('Fechou mais unidades do que abriu: consolidação. Pergunte para onde foi o volume.');
  s.append(ler);
  const focos = document.createElement('div'); focos.className = 'rc-mi-trilha';
  const lab = document.createElement('span'); lab.className = 'rc-hint'; lab.textContent = 'Parecidas por: '; focos.append(lab);
  RC_FOCOS.forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-mi-passo' + (k === d.foco ? ' atual' : ''); b.textContent = n; b.addEventListener('click', () => dash.setParams({ sim_foco: k === 'equilibrado' ? null : k })); focos.append(b); });
  s.append(focos);
  const peso = document.createElement('p'); peso.className = 'rc-pv-fonte'; peso.textContent = 'Pesos da nota: atividade ' + d.pesos.atividade + ', setor ' + d.pesos.setor + ', localização ' + d.pesos.local + ', porte ' + d.pesos.porte + ', origem do capital ' + d.pesos.origem + '. Só entram empresas com nota 40 ou mais.'; s.append(peso);
  if (!d.pares.length) { const t = document.createElement('p'); t.className = 'rc-hint'; t.textContent = 'Nenhuma empresa com nota 40 ou mais neste foco.'; s.append(t); return; }
  const w = document.createElement('div'); w.className = 'rc-tablewrap';
  const t = document.createElement('table'); t.className = 'rc-table'; t.dataset.source = 'emp_benchmark';
  const th = t.createTHead().insertRow(); ['#', 'Empresa', 'Por que é parecida', 'Capital social', 'Nota', ''].forEach((x, j) => { const c = document.createElement('th'); c.textContent = x; if (j === 3 || j === 4) c.className = 'num'; if (j === 0) c.className = 'rk'; th.append(c); });
  const tb = t.createTBody();
  d.pares.forEach((r, i) => {
    const tr = tb.insertRow();
    const rk = tr.insertCell(); rk.className = 'rk'; rk.textContent = String(i + 1);
    const c1 = tr.insertCell(); c1.append(document.createTextNode(rcTitulo(r.nome))); if (r.capital_origem === 'Multinacional') { const bd = document.createElement('span'); bd.className = 'rc-badge'; bd.textContent = 'Multinacional' + (r.pais ? ' · ' + r.pais : ''); c1.append(bd); }
    const m = document.createElement('div'); m.className = 'muted'; m.textContent = r.cidade + ' · ' + r.atividade; c1.append(m);
    tr.insertCell().textContent = r.motivos || 'perfil geral';
    const c3 = tr.insertCell(); c3.className = 'num'; c3.textContent = rcBRL(r.capital);
    const c4 = tr.insertCell(); c4.className = 'num'; c4.textContent = String(r.score);
    const c5 = tr.insertCell(); const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-btn'; b.textContent = 'Briefing →';
    b.addEventListener('click', () => { const dg = String(r.cnpj).replace(/\D/g, ''); dash.setParams({ pv: dg, pv_u: dg, vi: dg, em: dg.slice(0, 8), em_b: dg.slice(0, 8) }); rcAbrir('visita'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    c5.append(b);
  });
  w.append(t); s.append(w);
  const f = document.createElement('p'); f.className = 'rc-pv-fonte'; f.textContent = 'Fonte: Receita Federal, CNPJ (médio e grande porte, 5 setores, SP). Parecida no cadastro não quer dizer que importa o mesmo: confirme os produtos na visita ou na LogComex.'; s.append(f);
});
