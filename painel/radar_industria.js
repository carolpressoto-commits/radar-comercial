/* Radar Comercial · Inteligência de setor (Aprender › Setores)
   Industry map: a cadeia de cada segmento num desenho próprio (carro, cápsula, placa, gôndola, engrenagens),
   com as empresas de SP em cada elo (pela atividade no CNPJ) e o perfil de cada uma.
   Tendências e futuro: tecnologia, geopolítica, concorrentes, o que cresce e cai, 3, 5 e 10 anos. */
window.RC_IND_TABS = [['tecnologia', 'Tecnologia e IA'], ['geopolitica', 'Geopolítica e regras'], ['concorrentes', 'Concorrentes e modelos'], ['ciclo', 'Cresce e cai'], ['futuro', '3, 5 e 10 anos'], ['frete', 'No frete']];
window.RC_IND_COR = ['#0b1b34', '#1d4fbf', '#2563eb', '#38bdf8', '#7c9cc9', '#94a3b8'];
window.rcIndLim = 12;
window.rcIndSetor = (ind) => { const p = dash.params(); const l = ind && Array.isArray(ind.setores) ? ind.setores : []; return l.find((s) => s.setor === p.ind) || l.find((s) => s.setor === p.setor) || l[0] || null; };
window.rcIndDoElo = (cnaes, cnae) => cnaes.includes(String(cnae || '').slice(0, 4));


// Base Brasil: uma linha por raiz de CNPJ (SP: cinco setores; demais: fábricas, atacado e distribuição de médio e grande porte)
window.RC_REGIOES = { Norte: ['AC', 'AM', 'AP', 'PA', 'RO', 'RR', 'TO'], Nordeste: ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'], 'Centro-Oeste': ['DF', 'GO', 'MS', 'MT'], Sudeste: ['ES', 'MG', 'RJ', 'SP'], Sul: ['PR', 'RS', 'SC'] };
let rcIndUn = null;
dash.calc('ind_base', {
  title: 'Empresas do Brasil por raiz de CNPJ',
  description: 'Unidades de médio e grande porte no Brasil (SP: cinco setores; demais estados: fábricas, atacado e distribuição), filtradas por região, estado e país do sócio estrangeiro, agrupadas por raiz de CNPJ. Notas comerciais quando a empresa está na base de SP.',
  inputs: ['empresas', 'fabricas_br', 'com_base'],
  fn: (empresas, fab, cb) => {
    if (!rcIndUn || rcIndUn.a !== empresas || rcIndUn.b !== fab) rcIndUn = { a: empresas, b: fab, v: rcEmpBR(empresas, fab) };
    const p = dash.params(); const rg = RC_REGIOES[p.ind_rg] || null;
    const ok = (u) => (!p.ind_uf || u.uf === p.ind_uf) && (!rg || rg.includes(u.uf)) && (!p.ind_pais || u.pais_socio === p.ind_pais) && rcOrigOk(u.capital_origem);
    const nota = new Map((cb || []).map((x) => [x.basico, x]));
    const g = new Map();
    rcIndUn.v.forEach((u) => {
      if (!ok(u)) return; const b = (u.cnpj || '').replace(/\D/g, '').slice(0, 8); if (!b) return;
      const o = g.get(b); if (o) { o.unidades++; if (u.tipo === 'Matriz' && o.tipo !== 'Matriz') Object.assign(o, { cnpj: u.cnpj, cidade: u.cidade, uf: u.uf, cnae: u.cnae, tipo: u.tipo }); return; }
      g.set(b, { basico: b, cnpj: u.cnpj, nome: u.nome_fantasia || u.razao_social, cidade: u.cidade, uf: u.uf, cnae: u.cnae, tipo: u.tipo, setor: u.setor, capital: +u.capital_social || 0, capital_origem: u.capital_origem || 'Brasileira', pais: u.pais_socio || '', unidades: 1 });
    });
    return [...g.values()].map((x) => { const n = nota.get(x.basico) || {}; return { ...x, total: n.total ?? null, fit: n.fit ?? null, momento: n.momento ?? null, acesso: n.acesso ?? null, motivos_fit: n.motivos_fit || '', motivos_momento: n.motivos_momento || '', motivos_acesso: n.motivos_acesso || '' }; });
  }
});
window.rcIndOnde = () => { const p = dash.params(); return p.ind_uf ? 'em ' + p.ind_uf : p.ind_rg ? 'no ' + p.ind_rg : 'no Brasil'; };

// Filtros da análise setorial: Brasil, região, estado e país de origem do sócio
dash.draw('ind_filtros', (el) => {
  el.replaceChildren();
  const p = dash.params(); const box = document.createElement('div'); box.className = 'rc-ind-filtros';
  const campo = (rot, id, ops, val, muda) => { const f = document.createElement('label'); f.className = 'rc-field'; const l = document.createElement('span'); l.textContent = rot; const s = document.createElement('select'); s.className = 'dash-select'; s.id = id; ops.forEach(([v, t]) => s.append(new Option(t, v))); s.value = val || ''; s.addEventListener('change', () => muda(s.value || null)); f.append(l, s); box.append(f); };
  campo('Região', 'ind-rg', [['', 'Brasil']].concat(Object.keys(RC_REGIOES).map((r) => [r, r])), p.ind_rg, (v) => dash.setParams({ ind_rg: v, ind_uf: null, ind_elo: null, ind_emp: null }));
  const ufs = (RC_REGIOES[p.ind_rg] || Object.values(RC_REGIOES).flat()).slice().sort();
  campo('Estado', 'ind-uf', [['', p.ind_rg ? 'Toda a região' : 'Todos os estados']].concat(ufs.map((u) => [u, u])), p.ind_uf, (v) => dash.setParams({ ind_uf: v, ind_elo: null, ind_emp: null }));
  const fab = dash.data('fabricas_br'); const paises = fab.status === 'ok' ? [...new Set(fab.data.map((x) => x.pais_socio).filter(Boolean))].sort((a, b) => a.localeCompare(b)) : [];
  if (p.ind_pais && !paises.includes(p.ind_pais)) paises.unshift(p.ind_pais);
  campo('País de origem', 'ind-pais', [['', 'Todos os países']].concat(paises.map((x) => [x, x])), p.ind_pais, (v) => dash.setParams({ ind_pais: v, ind_elo: null, ind_emp: null }));
  const fo = document.createElement('div'); fo.className = 'rc-field'; const fl = document.createElement('span'); fl.textContent = 'Empresas'; fo.append(fl, rcOrigSeg()); box.append(fo);
  if (p.ind_rg || p.ind_uf || p.ind_pais || p.orig) { const lp = document.createElement('button'); lp.type = 'button'; lp.className = 'rc-btn rc-linkbtn'; lp.textContent = 'Limpar filtros'; lp.addEventListener('click', () => dash.setParams({ ind_rg: null, ind_uf: null, ind_pais: null, orig: null, ind_elo: null, ind_emp: null })); box.append(lp); }
  el.append(box);
});

dash.calc('ind_elos', {
  title: 'Empresas por elo da cadeia',
  description: 'Para o segmento escolhido, quantas empresas de médio e grande porte de SP estão em cada elo (pela atividade principal no CNPJ), quantas têm capital estrangeiro e o capital somado.',
  inputs: ['industria', 'ind_base'],
  fn: (industria, base) => {
    const s = rcIndSetor(industria); if (!s) return [];
    return s.elos.map((e) => { const l = base.filter((x) => rcIndDoElo(e.cnae, x.cnae)); return { elo: e.id, nome: e.nome, empresas: l.length, multinacionais: l.filter((x) => x.capital_origem === 'Multinacional').length, capital: l.reduce((a, x) => a + (x.capital || 0), 0) }; });
  }
});

dash.calc('ind_empresas', {
  title: 'Empresas do elo escolhido',
  description: 'Empresas de SP do elo escolhido (atividade principal no CNPJ), ordenadas pela nota comercial geral e depois pelo capital social.',
  inputs: ['industria', 'ind_base'],
  fn: (industria, base) => {
    const s = rcIndSetor(industria); if (!s) return [];
    const p = dash.params(); const e = s.elos.find((x) => x.id === p.ind_elo); if (!e) return [];
    return base.filter((x) => rcIndDoElo(e.cnae, x.cnae)).sort((a, b) => b.capital - a.capital).slice(0, 60);
  }
});

dash.calc('ind_perfil', {
  title: 'Perfil da empresa na cadeia',
  description: 'A empresa escolhida no mapa: dados do CNPJ, notas comerciais, de qual elo compra e para qual vende, e as maiores empresas de SP no elo seguinte (clientes potenciais, não clientes confirmados).',
  inputs: ['industria', 'ind_base', 'cnaes'],
  fn: (industria, base, cnaes) => {
    const s = rcIndSetor(industria); const p = dash.params(); if (!s || !p.ind_emp) return [];
    const x = base.find((b) => b.basico === p.ind_emp); if (!x) return [];
    const elo = s.elos.find((e) => rcIndDoElo(e.cnae, x.cnae)) || null;
    const nomeE = new Map(s.elos.map((e) => [e.id, e]));
    const compra = elo ? s.ligacoes.filter((l) => l[1] === elo.id).map((l) => ({ elo: nomeE.get(l[0]), fluxo: l[2] })) : [];
    const vende = elo ? s.ligacoes.filter((l) => l[0] === elo.id).map((l) => ({ elo: nomeE.get(l[1]), fluxo: l[2] })) : [];
    const desc = new Map(cnaes.map((c) => [String(c.cnae), c.descricao]));
    const atividade = desc.get(String(x.cnae)) || [...desc.entries()].find(([k]) => k.startsWith(String(x.cnae).slice(0, 4)))?.[1] || x.cnae;
    const clientes = vende.flatMap((v) => base.filter((b) => v.elo && rcIndDoElo(v.elo.cnae, b.cnae) && b.basico !== x.basico).sort((a, b) => b.capital - a.capital).slice(0, 3).map((b) => ({ basico: b.basico, nome: b.nome, cidade: b.cidade, elo: v.elo.nome })));
    return [{ ...x, atividade, elo: elo ? elo.nome + ' · ' + elo.sub : '', elo_id: elo ? elo.id : '', importa: elo ? elo.importa : '', compra_de: compra.map((c) => (c.elo ? c.elo.nome : '') + ' (' + c.fluxo + ')').join(' · '), vende_para: vende.map((v) => (v.elo ? v.elo.nome : '') + ' (' + v.fluxo + ')').join(' · '), clientes_potenciais: clientes }];
  }
});

/* ---------- desenho ---------- */
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, at, pai) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (pai) pai.append(e); return e; };
const gearPath = (cx, cy, r, n) => { const ri = r * 0.82, pts = []; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2; const rr = (i % 4 === 0 || i % 4 === 1) ? r : ri; pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); } return 'M' + pts.join('L') + 'Z'; };

window.RC_IND_LAYOUT = {
  carro: { pos: { t3: [95, 392], t2: [270, 392], t1: [450, 392], oem: [630, 392], rep: [805, 392] }, forma: 'card' },
  capsula: { pos: { ifa: [140, 120], emb: [140, 330], hum: [450, 120], vet: [450, 330], dist: [745, 225] }, forma: 'card' },
  placa: { pos: { comp: [300, 210], cabo: [140, 360], eqp: [560, 210], dist: [790, 360] }, forma: 'chip' },
  gondola: { pos: { agro: [120, 130], emb: [120, 330], ali: [450, 118], hpc: [450, 228], moda: [450, 338], atac: [790, 230] }, forma: 'card' },
  engrenagens: { pos: { base: [130, 320], comp: [295, 200], maq: [505, 270], ele: [455, 88], dist: [745, 185] }, forma: 'gear', raio: { base: 70, comp: 82, maq: 100, ele: 58, dist: 78 } }
};

const rcIndDecor = (g, tipo) => {
  if (tipo === 'carro') {
    const c = sv('g', { class: 'rc-ind-deco' }, g);
    sv('path', { d: 'M120 250 L150 205 Q175 175 230 168 L330 160 Q380 110 470 102 L590 102 Q650 106 700 160 L760 172 Q800 180 805 215 L810 250 Z', class: 'rc-ind-carro' }, c);
    sv('path', { d: 'M350 160 Q395 122 465 116 L470 160 Z M490 116 L585 116 Q630 120 668 160 L490 160 Z', class: 'rc-ind-vidro' }, c);
    [[240, 252], [690, 252]].forEach(([x, y]) => { sv('circle', { cx: x, cy: y, r: 42, class: 'rc-ind-roda' }, c); sv('circle', { cx: x, cy: y, r: 18, class: 'rc-ind-aro' }, c); });
    sv('line', { x1: 40, y1: 296, x2: 860, y2: 296, class: 'rc-ind-chao' }, c);
  } else if (tipo === 'capsula') {
    const c = sv('g', { class: 'rc-ind-deco' }, g);
    sv('rect', { x: 60, y: 165, width: 780, height: 120, rx: 60, class: 'rc-ind-caps-a' }, c);
    sv('path', { d: 'M450 165 L780 165 A60 60 0 0 1 780 285 L450 285 Z', class: 'rc-ind-caps-b' }, c);
    for (let i = 0; i < 18; i++) sv('circle', { cx: 90 + i * 42, cy: 225 + (i % 2 ? 22 : -22), r: 4, class: 'rc-ind-grao' }, c);
    const t = sv('text', { x: 860, y: 230, class: 'rc-ind-fim', 'text-anchor': 'end' }, c); t.textContent = 'farmácia e hospital';
  } else if (tipo === 'placa') {
    const c = sv('g', { class: 'rc-ind-deco' }, g);
    sv('rect', { x: 30, y: 30, width: 840, height: 410, rx: 22, class: 'rc-ind-pcb' }, c);
    const trilhas = ['M60 80 H260 V160', 'M60 420 H200 V320', 'M340 60 V140', 'M620 60 V150 H700', 'M840 100 H700 V170', 'M840 420 H700 V320', 'M380 420 V300', 'M120 200 H230'];
    trilhas.forEach((d) => sv('path', { d, class: 'rc-ind-trilha' }, c));
    for (let i = 0; i < 26; i++) sv('circle', { cx: 50 + ((i * 97) % 800), cy: 50 + ((i * 53) % 380), r: 3, class: 'rc-ind-via' }, c);
  } else if (tipo === 'gondola') {
    const c = sv('g', { class: 'rc-ind-deco' }, g);
    sv('rect', { x: 285, y: 50, width: 330, height: 360, rx: 10, class: 'rc-ind-estante' }, c);
    [160, 270, 380].forEach((y) => sv('rect', { x: 285, y, width: 330, height: 10, class: 'rc-ind-prateleira' }, c));
    for (let n = 0; n < 3; n++) for (let i = 0; i < 9; i++) sv('rect', { x: 296 + i * 35, y: [92, 202, 312][n] + (i % 3) * 6, width: 26, height: [66, 66, 66][n] - (i % 3) * 6, rx: 4, class: 'rc-ind-produto rc-ind-p' + n }, c);
    sv('path', { d: 'M700 300 H735 L755 360 H860 L880 300 H748', class: 'rc-ind-carrinho' }, c);
    [[772, 380], [848, 380]].forEach(([x, y]) => sv('circle', { cx: x, cy: y, r: 9, class: 'rc-ind-carrinho-roda' }, c));
  }
};

dash.draw('ind_sel', (el) => {
  el.replaceChildren();
  const d = dash.data('industria'); if (d.status !== 'ok' || !d.data || !d.data.setores) { el.textContent = '—'; return; }
  const s = rcIndSetor(d.data);
  const bar = document.createElement('div'); bar.className = 'rc-seg rc-ind-seg'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Segmento');
  d.data.setores.forEach((x) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.setor; b.setAttribute('aria-pressed', String(s && x.setor === s.setor)); b.addEventListener('click', () => { rcIndLim = 12; dash.setParams({ ind: x.setor, ind_elo: null, ind_emp: null }); }); bar.append(b); });
  el.append(bar);
  if (s) { const p = document.createElement('p'); p.className = 'rc-ind-lead'; p.textContent = s.lead; el.append(p); }
});

dash.draw('ind_mapa', (el) => {
  el.replaceChildren();
  const d = dash.data('industria'), c = dash.data('ind_elos');
  if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
  const s = rcIndSetor(d.data); if (!s) return;
  const L = RC_IND_LAYOUT[s.visual] || RC_IND_LAYOUT.carro; const p = dash.params();
  const cont = new Map(c.status === 'ok' ? c.data.map((r) => [r.elo, r]) : []);
  const W = 900, H = 460;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'rc-ind-svg rc-ind-v-' + s.visual, role: 'img', 'aria-label': 'Cadeia do setor ' + s.setor });
  sv('rect', { width: W, height: H, rx: 16, class: 'rc-ind-fundo' }, svg);
  rcIndDecor(svg, s.visual);
  const tip = document.createElement('div'); tip.className = 'rc-tip'; tip.style.opacity = 0;
  const mostra = (ev, titulo, linhas) => { const r = el.getBoundingClientRect(); tip.replaceChildren(); const b = document.createElement('b'); b.textContent = titulo; tip.append(b); linhas.forEach((t) => { const x = document.createElement('div'); x.textContent = t; tip.append(x); }); tip.style.left = Math.min(ev.clientX - r.left + 12, r.width - 230) + 'px'; tip.style.top = (ev.clientY - r.top + 12) + 'px'; tip.style.opacity = 1; };
  const some = () => { tip.style.opacity = 0; };
  const elos = new Map(s.elos.map((e, i) => [e.id, { ...e, i }]));
  const escolhe = (id) => { rcIndLim = 12; dash.setParams({ ind_elo: p.ind_elo === id ? null : id, ind_emp: null }); };
  /* ligações */
  const gl = sv('g', { class: 'rc-ind-ligs' }, svg);
  s.ligacoes.forEach(([a, b, fluxo]) => {
    const A = L.pos[a], B = L.pos[b]; if (!A || !B) return;
    const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2 - (Math.abs(A[1] - B[1]) < 10 ? 46 : 0);
    const ativo = p.ind_elo && (p.ind_elo === a || p.ind_elo === b);
    const path = sv('path', { d: 'M' + A[0] + ' ' + A[1] + ' Q' + mx + ' ' + my + ' ' + B[0] + ' ' + B[1], class: 'rc-ind-lig' + (ativo ? ' rc-ind-lig-on' : '') }, gl);
    path.addEventListener('mousemove', (ev) => mostra(ev, (elos.get(a) || {}).nome + ' → ' + (elos.get(b) || {}).nome, [fluxo]));
    path.addEventListener('mouseleave', some);
  });
  /* hotspots do carro */
  if (s.visual === 'carro' && Array.isArray(s.hotspots)) {
    const gh = sv('g', { class: 'rc-ind-hots' }, svg);
    s.hotspots.forEach(([id, rot, fx, fy], i) => {
      const x = 40 + fx * 820, y = 40 + fy * 300; const on = p.ind_elo === id;
      const h = sv('g', { class: 'rc-ind-hot' + (on ? ' rc-ind-hot-on' : ''), tabindex: '0', role: 'button', 'aria-label': rot }, gh);
      sv('circle', { cx: x, cy: y, r: 13, class: 'rc-ind-hot-pulso' }, h); sv('circle', { cx: x, cy: y, r: 7 }, h);
      const t = sv('text', { x: x + 12, y: y - 12, class: 'rc-ind-hot-rot' }, h); t.textContent = rot;
      h.addEventListener('click', () => escolhe(id)); h.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); escolhe(id); } });
      h.addEventListener('mousemove', (ev) => mostra(ev, rot, [(elos.get(id) || {}).nome + ' · ' + (elos.get(id) || {}).sub]));
      h.addEventListener('mouseleave', some);
    });
  }
  /* nós */
  const gn = sv('g', { class: 'rc-ind-nos' }, svg);
  s.elos.forEach((e, i) => {
    const P = L.pos[e.id]; if (!P) return;
    const on = p.ind_elo === e.id, k = cont.get(e.id);
    const g = sv('g', { class: 'rc-ind-no' + (on ? ' rc-ind-no-on' : ''), tabindex: '0', role: 'button', 'aria-pressed': String(on), 'aria-label': e.nome + ', ' + e.sub }, gn);
    g.dataset.source = 'ind_elos'; g.dataset.field = 'empresas'; g.dataset.where = 'elo=' + encodeURIComponent(e.id);
    const [x, y] = P;
    if (L.forma === 'gear') {
      const r = (L.raio && L.raio[e.id]) || 70;
      const rot = sv('g', { class: 'rc-ind-gira ' + (i % 2 ? 'rc-ind-anti' : ''), style: 'transform-origin:' + x + 'px ' + y + 'px' }, g);
      sv('path', { d: gearPath(x, y, r, Math.max(10, Math.round(r / 7))), class: 'rc-ind-gear' }, rot);
      sv('circle', { cx: x, cy: y, r: r * 0.62, class: 'rc-ind-gear-miolo' }, g);
      const t1 = sv('text', { x, y: y - 4, 'text-anchor': 'middle', class: 'rc-ind-no-nome' }, g); t1.textContent = e.nome;
      const t2 = sv('text', { x, y: y + 14, 'text-anchor': 'middle', class: 'rc-ind-no-n' }, g); t2.textContent = k ? k.empresas + ' ' + rcIndOnde() : '';
    } else {
      const w = L.forma === 'chip' ? 150 : 158, h = L.forma === 'chip' ? 92 : 62;
      if (L.forma === 'chip') for (let j = 0; j < 6; j++) { sv('rect', { x: x - w / 2 + 14 + j * 22, y: y - h / 2 - 8, width: 8, height: 8, class: 'rc-ind-pino' }, g); sv('rect', { x: x - w / 2 + 14 + j * 22, y: y + h / 2, width: 8, height: 8, class: 'rc-ind-pino' }, g); }
      sv('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: L.forma === 'chip' ? 8 : 14, class: 'rc-ind-card', style: '--rc-ind-c:' + RC_IND_COR[i % RC_IND_COR.length] }, g);
      const t1 = sv('text', { x, y: y - (L.forma === 'chip' ? 14 : 8), 'text-anchor': 'middle', class: 'rc-ind-no-nome' }, g); t1.textContent = e.nome;
      const t3 = sv('text', { x, y: y + (L.forma === 'chip' ? 4 : 9), 'text-anchor': 'middle', class: 'rc-ind-no-sub' }, g); t3.textContent = e.sub.length > 24 ? e.sub.slice(0, 23) + '…' : e.sub;
      const t2 = sv('text', { x, y: y + (L.forma === 'chip' ? 24 : 25), 'text-anchor': 'middle', class: 'rc-ind-no-n' }, g); t2.textContent = k ? k.empresas + ' empresas ' + rcIndOnde() : '';
    }
    g.addEventListener('click', () => escolhe(e.id));
    g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); escolhe(e.id); } });
    g.addEventListener('mousemove', (ev) => mostra(ev, e.nome + ' · ' + e.sub, [e.desc, k ? k.empresas + ' empresas ' + rcIndOnde() + ', ' + k.multinacionais + ' com capital estrangeiro' : '']));
    g.addEventListener('mouseleave', some);
  });
  el.append(svg, tip);
  const dica = document.createElement('p'); dica.className = 'rc-ind-dica'; dica.textContent = p.ind_elo ? 'Empresas do elo ao lado.' : 'Selecione um elo para ver atividade, importação e empresas.';
  el.append(dica);
});

dash.draw('ind_elo_det', (el) => {
  el.replaceChildren();
  const d = dash.data('industria'); if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
  const s = rcIndSetor(d.data); const p = dash.params();
  const e = s && s.elos.find((x) => x.id === p.ind_elo);
  if (!e) {
    const h = document.createElement('h3'); h.textContent = 'Cadeia: ' + (s ? s.setor : '');
    const ol = document.createElement('ol'); ol.className = 'rc-ind-elos';
    (s ? s.elos : []).forEach((x) => { const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-ind-elo-btn'; const n = document.createElement('b'); n.textContent = x.nome; const t = document.createElement('span'); t.textContent = x.sub; b.append(n, t); b.addEventListener('click', () => dash.setParams({ ind_elo: x.id, ind_emp: null })); li.append(b); ol.append(li); });
    el.append(h, ol); return;
  }
  const h = document.createElement('h3'); h.textContent = e.nome + ' · ' + e.sub;
  const ds = document.createElement('p'); ds.textContent = e.desc;
  const dl = document.createElement('dl'); dl.className = 'rc-ind-dl';
  [['Produz', e.produtos], ['Costuma importar', e.importa]].forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); });
  el.append(h, ds, dl);
  const g = dash.data('ind_empresas');
  if (g.status !== 'ok') { const x = document.createElement('p'); x.textContent = '—'; el.append(x); return; }
  const t = document.createElement('h4'); t.textContent = g.data.length ? 'Maiores empresas deste elo ' + rcIndOnde() : 'Nenhuma empresa de médio ou grande porte deste elo ' + rcIndOnde() + '.'; el.append(t);
  const ul = document.createElement('ul'); ul.className = 'rc-ind-emps';
  g.data.slice(0, rcIndLim).forEach((r, i) => {
    const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-ind-emp' + (p.ind_emp === r.basico ? ' rc-sel' : '');
    const n = document.createElement('b'); n.textContent = rcTitulo(r.nome); const m = document.createElement('span'); m.className = 'muted'; m.textContent = r.cidade + (r.capital_origem === 'Multinacional' && r.pais ? ' · sócio ' + r.pais : '') + ' · ' + rcBRL(r.capital);
    const tx = document.createElement('span'); tx.className = 'rc-ind-emp-tx'; tx.append(n, m);
    b.append(tx); if (r.total != null) { const sc = rcNota(r.total, 'Geral'); sc.dataset.source = 'ind_empresas'; sc.dataset.field = 'total'; sc.dataset.row = String(i); b.append(sc); } b.addEventListener('click', () => dash.setParams({ ind_emp: p.ind_emp === r.basico ? null : r.basico })); li.append(b); ul.append(li);
  });
  el.append(ul);
  if (g.data.length > rcIndLim) { const mais = document.createElement('button'); mais.type = 'button'; mais.className = 'rc-btn rc-com-mais'; mais.textContent = 'Ver mais ' + Math.min(12, g.data.length - rcIndLim); mais.addEventListener('click', () => { rcIndLim += 12; dash.draw('ind_elo_det'); }); el.append(mais); }
});

dash.draw('ind_perfil', (el) => {
  el.replaceChildren();
  const g = dash.data('ind_perfil'); if (g.status !== 'ok' || !g.data.length) return;
  const r = g.data[0]; const cart = dash.data('carteira'); const salva = cart.status === 'ok' && cart.data.some((x) => x.id === r.basico);
  const box = document.createElement('article'); box.className = 'rc-ind-perfil'; box.id = 'ind-perfil';
  const top = document.createElement('div'); top.className = 'rc-ind-perfil-topo';
  const tt = document.createElement('div'); const h = document.createElement('h3'); h.textContent = rcTitulo(r.nome); const sub = document.createElement('p'); sub.className = 'muted'; sub.textContent = r.elo + ' · ' + r.cidade; tt.append(h, sub);
  const fecha = document.createElement('button'); fecha.type = 'button'; fecha.className = 'rc-btn rc-btn-ghost'; fecha.textContent = 'Fechar'; fecha.addEventListener('click', () => dash.setParams({ ind_emp: null }));
  top.append(tt, fecha); box.append(top);
  const dl = document.createElement('dl'); dl.className = 'rc-ind-dl rc-ind-dl-2';
  [['Atividade', r.atividade], ['Capital social', rcBRL(r.capital)], ['Origem do capital', r.capital_origem + (r.pais ? ' · sócio ' + r.pais : '')], ['Unidades', String(r.unidades)], ['Compra de', r.compra_de || 'início da cadeia'], ['Vende para', r.vende_para || 'consumidor final e outros setores'], ['Costuma importar', r.importa]].forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v || '—'; dl.append(dt, dd); });
  box.append(dl);
  const notas = document.createElement('div'); notas.className = 'rc-com-notas';
  [['fit', 'Fit', 'motivos_fit'], ['momento', 'Momento', 'motivos_momento'], ['acesso', 'Acesso', 'motivos_acesso']].forEach(([k, n, mk]) => { const d = document.createElement('div'); d.className = 'rc-com-nota'; const s = rcNota(r[k], n); s.dataset.source = 'ind_perfil'; s.dataset.field = k; s.dataset.row = '0'; const m = document.createElement('span'); m.className = 'muted'; m.textContent = r[mk] || 'sem sinal'; d.append(s, m); notas.append(d); });
  if (r.total != null) box.append(notas);
  if (r.clientes_potenciais && r.clientes_potenciais.length) {
    const h4 = document.createElement('h4'); h4.textContent = 'Maiores empresas do elo seguinte (clientes potenciais)';
    const ul = document.createElement('ul'); ul.className = 'rc-ind-cli';
    r.clientes_potenciais.forEach((c) => { const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-link'; b.textContent = rcTitulo(c.nome) + ' · ' + c.cidade + ' (' + c.elo + ')'; b.addEventListener('click', () => { const s = rcIndSetor(dash.data('industria').data); const e = s && s.elos.find((x) => x.nome === c.elo); dash.setParams({ ind_elo: e ? e.id : null, ind_emp: c.basico }); }); li.append(b); ul.append(li); });
    box.append(h4, ul);
  }
  const ac = document.createElement('div'); ac.className = 'rc-com-acoes';
  const sv1 = document.createElement('button'); sv1.type = 'button'; sv1.className = 'rc-btn';
  if (salva) { sv1.textContent = '★ Conta salva'; sv1.addEventListener('click', () => { dash.setParams({ cart_sel: r.basico }); rcAbrir('carteira'); }); }
  else { sv1.textContent = '☆ Salvar conta'; sv1.addEventListener('click', () => { sv1.disabled = true; sv1.textContent = 'Salvando…'; rcCartSalvar(r.basico, { cnpj: r.cnpj, nome: r.nome, cidade: r.cidade, setor: r.setor, etapa: 'novo', proximo: '', data_proximo: '', nota: '', salvo_em: new Date().toISOString().slice(0, 10), nota_ao_salvar: r.total }).then(() => dash.draw('ind_perfil')); }); }
  const pv = document.createElement('button'); pv.type = 'button'; pv.className = 'rc-btn rc-btn-pri'; pv.textContent = 'Briefing →'; pv.addEventListener('click', () => rcVisita(r.cnpj));
  ac.append(pv, sv1); box.append(ac);
  el.append(box);
});

dash.draw('ind_tend', (el) => {
  el.replaceChildren();
  const d = dash.data('industria'); if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
  const s = rcIndSetor(d.data); if (!s) return; const T = s.tendencias || {};
  const p = dash.params(); const aba = RC_IND_TABS.some(([k]) => k === p.ind_tab) ? p.ind_tab : 'tecnologia';
  const bar = document.createElement('div'); bar.className = 'rc-ind-abas'; bar.setAttribute('role', 'tablist');
  RC_IND_TABS.forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === aba)); b.textContent = n; b.addEventListener('click', () => dash.setParams({ ind_tab: k === 'tecnologia' ? null : k })); bar.append(b); });
  el.append(bar);
  if (d.data.atualizado) { const at = document.createElement('p'); at.className = 'rc-hint rc-ind-atual'; at.textContent = 'Atualizado em ' + d.data.atualizado.split('-').reverse().join('/') + ' · revisão semanal'; el.append(at); }
  const corpo = document.createElement('div'); corpo.className = 'rc-ind-corpo';
  const lista = (itens, cls) => { const ul = document.createElement('ul'); ul.className = 'rc-an-lista ' + (cls || ''); (itens || []).forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); }); return ul; };
  if (aba === 'ciclo') {
    const g = document.createElement('div'); g.className = 'rc-ind-ciclo';
    [['Cresce', T.crescendo, 'rc-ind-up'], ['Perde espaço', T.declinando, 'rc-ind-down']].forEach(([n, it, c]) => { const col = document.createElement('div'); col.className = 'rc-ind-col ' + c; const h = document.createElement('h4'); h.textContent = n; col.append(h); (it || []).forEach((t) => { const x = document.createElement('span'); x.className = 'rc-ind-tag'; x.textContent = t; col.append(x); }); g.append(col); });
    corpo.append(g);
  } else if (aba === 'futuro') {
    const g = document.createElement('div'); g.className = 'rc-ind-futuro';
    [['3', 'Em 3 anos'], ['5', 'Em 5 anos'], ['10', 'Em 10 anos']].forEach(([k, n], i) => { const c = document.createElement('div'); c.className = 'rc-ind-hz'; const b = document.createElement('b'); b.textContent = n; const t = document.createElement('p'); t.textContent = (T.perspectivas || {})[k] || '—'; const bar2 = document.createElement('i'); bar2.style.width = (34 + i * 33) + '%'; c.append(b, bar2, t); g.append(c); });
    const nota = document.createElement('p'); nota.className = 'rc-hint'; nota.textContent = 'Cenário provável a partir das fontes listadas, não previsão.';
    corpo.append(g, nota);
  } else {
    corpo.append(lista(T[aba]));
  }
  el.append(corpo);
  if (Array.isArray(s.fontes) && s.fontes.length) {
    const det = document.createElement('details'); det.className = 'rc-ind-fontes'; const sm = document.createElement('summary'); sm.textContent = 'Fontes (' + s.fontes.length + ')'; det.append(sm);
    const ul = document.createElement('ul');
    s.fontes.forEach(([n, u]) => { const li = document.createElement('li'); if (/^https:\/\//.test(u)) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = n; li.append(a); } else li.textContent = n; ul.append(li); });
    det.append(ul); el.append(det);
  }
});
