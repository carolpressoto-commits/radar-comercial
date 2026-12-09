#!/usr/bin/env python3
# Gera um HTML único do Radar Comercial, que abre direto no navegador (sem o Claude).
# Junta a página (painel/index.html), o d3 e todos os dados (comprimidos em gzip e base64).
# Uso: python3 scripts/build_html.py scripts/d3.min.js radar-comercial.html
import base64, gzip, json, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D3 = sys.argv[1] if len(sys.argv) > 1 else 'd3.min.js'
SAIDA = sys.argv[2] if len(sys.argv) > 2 else os.path.join(RAIZ, 'radar-comercial.html')

DADOS = [  # nome do dataset na página, arquivo, formato
    ('fatos', 'data/fatos.csv', 'csv'), ('cidades', 'data/cidades.csv', 'csv'), ('mensal', 'data/mensal.csv', 'csv'),
    ('ncm', 'data/ncm.json', 'json'), ('empresas', 'data/empresas.txt', 'tsv'), ('cnaes', 'data/cnaes.txt', 'tsv'), ('fabricas_br', 'data/fabricas_br.txt', 'tsv'), ('origem_br', 'data/origem_br.txt', 'tsv'), ('macro_cidades', 'data/macro_cidades.csv', 'csv'), ('macro_br', 'analise/macro_br.json', 'json'), ('br_ufs', 'analise/br_ufs.json', 'json'), ('fabricas_cnaes', 'data/fabricas_cnaes.txt', 'tsv'),
    ('paises', 'data/paises.csv', 'csv'), ('origem', 'data/origem_painel.csv' if os.path.exists(os.path.join(RAIZ, 'data/origem_painel.csv')) else 'data/origem.csv', 'csv'),
    ('alertas', 'data/alertas.csv', 'csv'), ('alertas_ctx', 'analise/alertas_contexto.json', 'json'), ('eventos', 'data/eventos.txt', 'tsv'), ('cnae_sh4', 'analise/cnae_sh4.json', 'json'), ('cnae_perfil', 'analise/cnae_perfil.json', 'json'), ('cidade_sh4', 'data/cidade_sh4.txt', 'tsv'), ('br_mun', 'data/br_mun.txt', 'tsv'), ('br_fatos', 'data/br_fatos.txt', 'tsv'), ('br_mensal', 'data/br_mensal.txt', 'tsv'), ('br_paises', 'data/br_paises.txt', 'tsv'), ('br_sh4', 'data/br_sh4.json', 'json'), ('alertas_br', 'data/alertas_br.csv', 'csv'), ('logistica_br', 'data/logistica_br.csv', 'csv'), ('frete_asia', 'data/frete_asia.json', 'json'), ('frete_rotas', 'data/frete_rotas.txt', 'tsv'), ('sh4_nomes', 'data/sh4_nomes.json', 'json'), ('alertas_regulatorios', 'analise/alertas_regulatorios.csv', 'csv'), ('regulatorio_semanal', 'analise/regulatorio_semanal.csv', 'csv'), ('ncm8_sp', 'data/ncm8_sp.csv', 'csv'), ('beneficios', 'analise/beneficios.json', 'json'), ('dim_municipio', 'analise/dim_municipio.csv', 'csv'), ('dim_pais', 'analise/dim_pais.csv', 'csv'), ('metricas', 'analise/metricas.json', 'json'), ('logistica_sp', 'data/logistica_sp.csv', 'csv'), ('industria', 'analise/industria.json', 'json'), ('noticias_impacto', 'analise/noticias_impacto.json', 'json'), ('rotas', 'data/rotas.csv', 'csv'), ('rotas_uf', 'data/rotas_uf.csv', 'csv'), ('capitulos', 'data/capitulos.json', 'json'), ('mundo', 'analise/mundo.json', 'json'), ('mundo_geo', 'analise/mundo_geo.json', 'json'),
    ('setores', 'analise/setores.json', 'json'), ('aula', 'analise/aula.json', 'json'),
    ('noticias', 'analise/noticias.json', 'json'), ('mercado', 'analise/mercado.json', 'json'),
]

pagina = open(os.path.join(RAIZ, 'painel/index.html'), encoding='utf-8').read()
pagina = pagina.replace('<meta name="dash-one-writer">', '')
import re as _re
import base64 as _b64
def _css(m):
    f = os.path.join(RAIZ, 'painel', m.group(1))
    if not os.path.exists(f): return m.group(0)
    c = open(f, encoding='utf-8').read()
    fontes = {'34f2a68c9968f299509be42bc137749a': '/tmp/fonts/fontsource-variable-geist-5.3.0/package/files/geist-latin-wght-normal.woff2', '404108a5410a1f9356f11201b8f81ec0': '/tmp/fonts/fontsource-variable-geist-mono-5.3.0/package/files/geist-mono-latin-wght-normal.woff2'}
    for k, v in fontes.items():
        loc = os.path.join(RAIZ, 'painel', 'fonts', k + '.woff2')
        src = loc if os.path.exists(loc) else v
        if os.path.exists(src): c = c.replace("url('/_blob/" + k + "')", "url(data:font/woff2;base64," + _b64.b64encode(open(src, 'rb').read()).decode() + ")")
    return '<style>\n' + c + '</style>'
pagina = _re.sub(r'<link rel="stylesheet" href="([\w.-]+\.css)">', _css, pagina)
pagina = _re.sub(r'<script src="([\w.-]+\.js)"></script>', lambda m: '<script>\n' + open(os.path.join(RAIZ, 'painel', m.group(1)), encoding='utf-8').read() + '</script>' if os.path.exists(os.path.join(RAIZ, 'painel', m.group(1))) else m.group(0), pagina)

TEMA = """
:root {
  --font-anthropic-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --color-fg: #1b2230; --color-fg-muted: #5f6776; --color-bg: #f4f6f9; --color-panel: #ffffff;
  --color-border-line: #e1e5ec; --color-ok: #1f7a4d; --color-bad: #b4442c;
  --cds-gap-sm: 8px; --cds-gap-md: 12px; --cds-gap-lg: 16px; --cds-gap-xl: 24px;
  --cds-pad-md: 12px; --cds-pad-lg: 18px; --cds-radius: 10px;
  --cds-font-size-caption: 12.5px; --cds-font-size-body: 14.5px; --cds-font-size-heading: 17px; --cds-font-size-title: 30px;
  --cds-text-secondary: #5f6776; --cds-surface-popover: #ffffff; --cds-border: #d5dcd8; --cds-shadow-popover: 0 6px 20px rgba(0,0,0,.12);
  --cds-chart-muted: #c3ccc8; --cds-chart-grid: #eceff0; --cds-chart-axis: #b7c0bc; --cds-chart-reference: #8a9590;
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--color-bg); color: var(--color-fg); font-family: var(--font-anthropic-sans); -webkit-text-size-adjust: 100%; }
body > .rc { max-width: 1240px; margin: 0 auto; padding: 16px 16px 48px; }
a { color: inherit; }
.dash-select { min-height: 40px; width: 100%; padding: 0 10px; border: 1px solid var(--color-border-line); border-radius: var(--cds-radius); background-color: var(--color-panel); color: var(--color-fg); font: inherit; font-size: var(--cds-font-size-body); }
.dash-skeleton { color: transparent !important; background: linear-gradient(90deg, #eef1ef, #f7f9f8, #eef1ef); background-size: 200% 100%; border-radius: 6px; animation: rcsk 1.2s infinite; }
@keyframes rcsk { from { background-position: 200% 0; } to { background-position: -200% 0; } }
#rc-carregando { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); background: #12305a; color: #fff; padding: 10px 16px; border-radius: 999px; font-size: 13px; z-index: 99; box-shadow: 0 4px 14px rgba(0,0,0,.2); }
#rc-carregando[hidden] { display: none; }
"""

RUNTIME = r"""
(function () {
  const PADRAO = { comp_a: 'Campinas', comp_b: 'Sorocaba' };
  const P = Object.assign({}, PADRAO);
  const calcs = {}, draws = {}, cbs = [], D = {};
  let pronto = false, falha = null, memo = {}, agendado = null, limpar = true; const estados = new WeakMap();
  /* Carregamento sob demanda: cada base só é descompactada e lida quando uma parte visível do painel pede por ela */
  const brutos = {}, carregando = {}, erros = {};
  let pendentes = 0;
  window.__rcParsed = new Set();
  /* Carteira no arquivo: fica no navegador (localStorage); no artefato fica na conta de quem salvou */
  const CK = 'radar_carteira';
  const lerCart = () => { try { const o = JSON.parse(localStorage.getItem(CK) || '{}'); return Object.entries(o).map(([id, v]) => ({ id, ...v })); } catch (e) { return []; } };
  D.carteira = lerCart();
  if (!window.claude) window.claude = { use: async (n) => n === 'user' ? { id: async () => 'local' } : n === 'db' ? { doc: (path) => { const id = path.split('/').pop(); const mexe = (fn) => { const o = JSON.parse(localStorage.getItem(CK) || '{}'); fn(o); localStorage.setItem(CK, JSON.stringify(o)); D.carteira = lerCart(); agenda(true); }; return { set: async (d) => mexe((o) => { o[id] = d; }), delete: async () => mexe((o) => { delete o[id]; }) }; } } : null };
  const AGUARDA = { status: 'loading' };
  function aviso() {
    const a = document.getElementById('rc-carregando'); if (!a) return;
    if (falha) { a.hidden = false; a.textContent = 'Não foi possível abrir os dados: ' + falha.message; return; }
    a.hidden = pendentes === 0;
  }
  function pede(n) {
    if (carregando[n]) return;
    const s = brutos[n];
    pendentes++; aviso();
    carregando[n] = carregaUm(s).then((v) => { D[n] = v; window.__rcParsed.add(n); })
      .catch((e) => { console.error('dados', n, e); erros[n] = e; falha = falha || e; })
      .finally(() => { pendentes--; aviso(); agenda(false); });
  }
  function data(n) {
    if (D[n] !== undefined) return { status: 'ok', data: D[n] };
    if (brutos[n]) { if (erros[n]) return { status: 'error', error: String(erros[n]) }; pede(n); return AGUARDA; }
    if (calcs[n]) {
      if (!pronto) return AGUARDA;
      if (!(n in memo)) {
        const c = calcs[n];
        const args = []; let espera = false, erro = null;
        for (const i of (c.inputs || [])) { const r = data(i); if (r.status === 'ok') args.push(r.data); else if (r.status === 'loading') espera = true; else erro = erro || i; }
        if (erro) { memo[n] = { status: 'error', error: 'entrada ' + erro + ' indisponível' }; }
        else if (espera) return AGUARDA;
        else {
          try { memo[n] = { status: 'ok', data: c.fn(...args) }; }
          catch (e) { console.error('calc', n, e); memo[n] = { status: 'error', error: String(e) }; }
        }
      }
      return memo[n];
    }
    return { status: pronto ? 'error' : 'loading' };
  }
  /* Só desenha o que está na aba aberta; o resto é desenhado quando a aba for aberta */
  const oculto = (el) => { const p = el.closest('.rc-panel'); return !!(p && p.hidden); };
  /* Os cálculos só são refeitos quando os filtros mudam; a chegada de uma base apenas redesenha a aba aberta */
  function desenha(n, forca) {
    const f = draws[n]; if (!f) return;
    document.querySelectorAll('[data-draw="' + n + '"]').forEach((el) => {
      if (!forca && oculto(el)) return;
      try {
        if (typeof f === 'function') f(el);
        else {
          if (!estados.has(el)) { el.replaceChildren(); estados.set(el, f.mount ? f.mount(el) : undefined); }
          if (f.update) f.update(el, estados.get(el));
        }
      } catch (e) { console.error('draw', n, e); }
    });
  }
  function render() {
    if (limpar) { memo = {}; limpar = false; }
    Object.keys(draws).forEach((n) => desenha(n));
    cbs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }
  function agenda(limpa) { if (limpa !== false) limpar = true; if (agendado) return; agendado = requestAnimationFrame(() => { agendado = null; render(); }); }
  window.dash = {
    calc: (n, c) => { calcs[n] = c; },
    draw: (n, f) => { if (f) draws[n] = f; else { if (!pronto) return; desenha(n, true); } },
    data,
    params: () => Object.assign({}, P),
    setParams: (o) => { for (const k in o) { if (o[k] == null || o[k] === '') delete P[k]; else P[k] = o[k]; } agenda(); },
    resetParams: () => { for (const k in P) delete P[k]; Object.assign(P, PADRAO); agenda(); },
    onData: (f) => { cbs.push(f); },
    colors: ['#1e4f8a', '#d9774b', '#5b6b9a', '#b5884a'],
    setLink: (id) => { try { history.replaceState(null, '', '#' + id); } catch (e) {} },
  };
  async function bytes(b64) {
    if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(b64);
    try { return new Uint8Array(await (await fetch('data:application/octet-stream;base64,' + b64)).arrayBuffer()); }
    catch (e) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  }
  async function carregaUm(s) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não descompacta os dados. Abra no Chrome, Edge, Firefox ou Safari atualizado.');
    const b64 = s.textContent.trim(); const f = s.dataset.formato;
    s.textContent = ''; /* libera a cópia em texto */
    const u = await bytes(b64);
    const t = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    await new Promise((r) => setTimeout(r, 0)); /* devolve a vez à tela antes de ler a tabela */
    return f === 'json' ? JSON.parse(t) : f === 'tsv' ? d3.tsvParse(t) : d3.csvParse(t);
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('script[type="application/x-radar-dados"]').forEach((s) => { brutos[s.dataset.nome] = s; });
    pronto = true;
    /* quando uma aba aparece, desenha o que ficou pendente nela */
    const mo = new MutationObserver((ms) => { if (ms.some((m) => m.target.classList && m.target.classList.contains('rc-panel') && !m.target.hidden)) { agenda(false); setTimeout(() => agenda(false), 60); } });
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    render(); aviso();
    /* depois que a primeira tela está pronta, lê as demais bases em segundo plano, das menores para as maiores, para as outras abas abrirem na hora */
    const ocioso = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 50 }), 200));
    const fila = () => Object.keys(brutos).filter((n) => !carregando[n]).sort((x, y) => brutos[x].textContent.length - brutos[y].textContent.length);
    const proximo = () => ocioso(() => {
      if (pendentes > 0) return setTimeout(proximo, 300);
      const n = fila()[0]; if (!n) return;
      pede(n); carregando[n].then(() => setTimeout(proximo, 50));
    }, { timeout: 3000 });
    setTimeout(proximo, 800);
  });
})();
"""

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from limpa_pf import limpa_bytes

blocos = []
for nome, arq, fmt in DADOS:
    b = limpa_bytes(arq, open(os.path.join(RAIZ, arq), 'rb').read())  # LGPD: nunca embute CPF nem contato de pessoa física
    z = base64.b64encode(gzip.compress(b, 9)).decode('ascii')
    blocos.append(f'<script type="application/x-radar-dados" data-nome="{nome}" data-formato="{fmt}">{z}</script>')

meta = json.load(open(os.path.join(RAIZ, 'data/meta.json')))
d3js = open(D3, encoding='utf-8').read()
html = f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Radar Comercial: comércio exterior de SP</title>
<style>{TEMA}</style>
<script>{d3js}</script>
<script>{RUNTIME}</script>
{''.join(blocos)}
</head>
<body>
<div id="rc-carregando">Carregando dados do Comexstat e da Receita…</div>
{pagina}
{open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'acabamento.html'), encoding='utf-8').read()}</body>
</html>
"""
open(SAIDA, 'w', encoding='utf-8').write(html)
print('Gerado', SAIDA, round(len(html) / 1e6, 1), 'MB; Comexstat até', meta.get('mes_fim'), '/', meta.get('ano'))
