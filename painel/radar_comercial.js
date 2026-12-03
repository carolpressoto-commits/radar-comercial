/* Radar Comercial · Commercial Intelligence (fase 7)
   Três notas separadas por empresa (Fit, Momento, Acesso) pelo motor RC, e a carteira pessoal:
   empresas salvas com etapa, próximo passo e notas, guardadas só para quem salvou. */
window.RC_ETAPAS = [['novo', 'A abordar'], ['contato', 'Contato feito'], ['reuniao', 'Reunião'], ['proposta', 'Proposta'], ['cliente', 'Cliente'], ['descartado', 'Descartado']];
window.RC_ETAPA_NOME = Object.fromEntries(RC_ETAPAS);
window.RC_ORDENS = [['total', 'Melhores no geral'], ['fit', 'Perfil importador'], ['momento', 'Hora de abordar'], ['acesso', 'Mais perto de você']];
window.RC_ALERTA_POSITIVO = new Set(['CRESCIMENTO', 'ACELERAÇÃO', 'CARGA NOVA', 'NOVA ORIGEM']);
window.rcCartAviso = '';
window.rcComLim = 15;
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
  description: 'Uma linha por raiz de CNPJ com três notas de 0 a 100 e os motivos. Fit: atividade que importa (CNAE ligado a produtos importados), peso da cidade e setor na importação, porte e capital estrangeiro. Momento: importação da cidade no setor contra 2025, unidades abertas e fechadas em 24 meses, alerta de oportunidade na cidade. Acesso: distância até a sua cidade base, unidades em SP, matriz em SP e telefone. Geral = 40% Fit + 35% Momento + 25% Acesso.',
  inputs: ['emp_perfis', 'empresas', 'fatos', 'eventos', 'cnae_sh4', 'alertas', 'dim_municipio'],
  fn: (perfis, empresas, fatos, eventos, cnae_sh4, alertas, dim) => {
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
    const semDist = p.base === 'Brasil';
    const base = semDist ? null : (geo.get(p.base || 'Campinas') || geo.get('Campinas'));
    return perfis.map((x) => {
      const k = x.cidade + '|' + x.setor, c = mapCs.get(k), e = ev.get(x.basico) || { ab: 0, en: 0 };
      const f = RC.scoreFit({ importa: importa.has(String(x.cnae).slice(0, 4)), pctMercado: pct(c ? c.fob_2026 : 0), capital: x.capital, multinacional: x.capital_origem === 'Multinacional' });
      const m = RC.scoreMomento({ variacao: c ? c.variacao : null, situacao: c ? c.situacao : null, aberturas: e.ab, encerramentos: e.en, alerta: alerta.has(k) });
      const km = semDist ? null : RC.distKm(base, geo.get(x.cidade));
      const a = RC.scoreAcesso({ km, unidades: x.unidades, matriz: x.tipo === 'Matriz', telefone: tel.has(x.cnpj), semDistancia: semDist });
      return { basico: x.basico, cnpj: x.cnpj, nome: x.nome, cidade: x.cidade, regiao: x.regiao, setor: x.setor, cnae: x.cnae, capital: x.capital, capital_origem: x.capital_origem, pais: x.pais, unidades: x.unidades, km: km == null ? null : Math.round(km), fit: f.nota, momento: m.nota, acesso: a.nota, total: RC.scoreTotal(f.nota, m.nota, a.nota), motivos_fit: f.motivos.join(' · '), motivos_momento: m.motivos.join(' · '), motivos_acesso: a.motivos.join(' · ') };
    });
  }
});

dash.calc('com_scores', {
  title: 'Prioridades no filtro',
  description: 'As 50 empresas com a maior nota (geral, Fit, Momento ou Acesso, como escolhido) no setor, região e cidade do filtro. País de origem e produto não se aplicam: a nota é da empresa, não do fluxo.',
  inputs: ['com_base'],
  fn: (base) => {
    const p = dash.params(); const o = ['total', 'fit', 'momento', 'acesso'].includes(p.com_ord) ? p.com_ord : 'total';
    return base.filter((x) => (!p.setor || x.setor === p.setor) && (p.cidade ? x.cidade === p.cidade : (!p.regiao || x.regiao === p.regiao)) && rcOrigOk(x.capital_origem))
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
  const lab = document.createElement('label'); lab.className = 'rc-com-base'; lab.append('Base: ');
  const sel = document.createElement('select'); sel.className = 'dash-select'; sel.setAttribute('aria-label', 'Cidade base para a distância');
  const cid = g.status === 'ok' ? g.data.map((d) => d.cidade).sort((a, b) => a.localeCompare(b, 'pt')) : ['Campinas'];
  sel.append(new Option('Brasil (sem distância)', 'Brasil'));
  cid.forEach((c) => sel.append(new Option(c, c)));
  sel.value = p.base || 'Campinas';
  sel.addEventListener('change', () => dash.setParams({ base: sel.value === 'Campinas' ? null : sel.value }));
  lab.append(sel); lin.append(bar, rcOrigSeg(), lab); el.append(lin);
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
    acoes.append(sv, pv);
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
    acoes.append(ok, pv, rm);
    f.addEventListener('submit', (ev) => { ev.preventDefault(); ok.disabled = true; ok.textContent = 'Salvando…'; rcCartSalvar(r.basico, { cnpj: r.cnpj, nome: r.nome, cidade: r.cidade, setor: r.setor, etapa: et.value, proximo: px.value.trim(), data_proximo: dt.value && dt.validity.valid ? dt.value : '', nota: nt.value, salvo_em: r.salvo_em }).then(() => { ok.disabled = false; ok.textContent = 'Salvar'; }); });
    f.append(h, s, linha, campo('Próximo passo', px), campo('Notas', nt), acoes);
    el.append(f);
  }
});
