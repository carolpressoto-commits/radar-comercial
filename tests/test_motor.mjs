// Testes das regras do motor analítico com dados controlados e resultados conhecidos.
// Rodar: node tests/test_motor.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx = { globalThis: {} }; ctx.globalThis = ctx;
vm.runInNewContext(readFileSync(new URL('../painel/radar_engine.js', import.meta.url), 'utf8'), ctx);
const RC = ctx.RC;
let ok = 0; const t = (nome, fn) => { fn(); ok += 1; console.log('ok  ' + nome); };
const perto = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

const cidades = [{ cidade: 'A', regiao: 'R1' }, { cidade: 'B', regiao: 'R1' }, { cidade: 'C', regiao: 'R2' }];
const reg = RC.regioes(cidades);
const fatos = [
  { fluxo: 'imp', cidade: 'A', setor: 'Hi tech', sh4: '8471', fob_2026: '100', fob_2025: '50', kg_2026: '10', kg_2025: '5' },
  { fluxo: 'imp', cidade: 'B', setor: 'Hi tech', sh4: '8471', fob_2026: '50', fob_2025: '50', kg_2026: '0', kg_2025: '4' },
  { fluxo: 'imp', cidade: 'C', setor: 'Automotivo', sh4: '8708', fob_2026: '30', fob_2025: '0', kg_2026: '3', kg_2025: '0' },
  { fluxo: 'exp', cidade: 'A', setor: 'Hi tech', sh4: '8471', fob_2026: '999', fob_2025: '1', kg_2026: '1', kg_2025: '1' },
];
const origem = [
  { cidade: 'A', setor: 'Hi tech', sh4: '8471', pais: 'China', fob_ano_atual: '80', fob_ano_anterior: '40', kg_ano_atual: '8', kg_ano_anterior: '4' },
  { cidade: 'A', setor: 'Hi tech', sh4: '8471', pais: 'Espanha', fob_ano_atual: '20', fob_ano_anterior: '10', kg_ano_atual: '2', kg_ano_anterior: '1' },
  { cidade: 'C', setor: 'Automotivo', sh4: '8708', pais: 'China', fob_ano_atual: '30', fob_ano_anterior: '0', kg_ano_atual: '3', kg_ano_anterior: '0' },
  { cidade: 'B', setor: 'Hi tech', sh4: '8471', pais: 'Outros', fob_ano_atual: '50', fob_ano_anterior: '50', kg_ano_atual: '0', kg_ano_anterior: '4' },
];

t('ausente não vira zero', () => { assert.equal(RC.num(''), null); assert.equal(RC.num(undefined), null); assert.equal(RC.num('0'), 0); });
t('peso 0 com valor > 0 é não informado', () => { assert.equal(RC.kg('0', '50'), null); assert.equal(RC.kg('0', '0'), 0); assert.equal(RC.kg('7', '50'), 7); });
t('variação só com base > 0', () => { perto(RC.variacao(100, 50), 1); assert.equal(RC.variacao(30, 0), null); assert.equal(RC.variacao(30, null), null); });
t('situação distingue novo de sem dado', () => { assert.equal(RC.situacao(30, 0), 'novo'); assert.equal(RC.situacao(30, null), 'sem_dado'); assert.equal(RC.situacao(0, 0), 'zero'); assert.equal(RC.situacao(1, 2), 'comparavel'); });
t('share com universo correto', () => { perto(RC.share(30, 180), 1 / 6); assert.equal(RC.share(1, 0), null); });
t('concentração CR2 e HHI', () => { perto(RC.concentracao([50, 30, 20], 2), 0.8); perto(RC.hhi([50, 50]), 5000); perto(RC.hhi([100]), 10000); assert.equal(RC.hhi([]), null); });
t('ranking por valor', () => { const r = RC.ranking([{ k: 'a', v: 1 }, { k: 'b', v: 3 }, { k: 'c', v: 2 }], 'v'); assert.equal(r.map((x) => x.k).join(), 'b,c,a'); assert.equal(r[0].posicao, 1); });
t('fonte sem país usa base total e respeita o fluxo', () => { const l = RC.linhas(fatos, origem, {}); assert.equal(l.length, 3); assert.equal(RC.soma(l, 'fob_2026'), 180); });
t('fonte com país usa base por país', () => { const l = RC.linhas(fatos, origem, { pais: 'China' }); assert.equal(RC.soma(l, 'fob_2026'), 110); });
t('filtro por setor', () => { assert.equal(RC.soma(RC.filtrar(RC.linhas(fatos, origem, {}), { setor: 'Hi tech' }, reg), 'fob_2026'), 150); });
t('filtro por região e cidade (cidade vence região)', () => { const l = RC.linhas(fatos, origem, {}); assert.equal(RC.soma(RC.filtrar(l, { regiao: 'R1' }, reg), 'fob_2026'), 150); assert.equal(RC.soma(RC.filtrar(l, { regiao: 'R2', cidade: 'A' }, reg), 'fob_2026'), 100); });
t('ignorar filtro declarado', () => { const l = RC.linhas(fatos, origem, {}); assert.equal(RC.soma(RC.filtrar(l, { setor: 'Hi tech' }, reg, ['setor']), 'fob_2026'), 180); });
t('agrupar soma e calcula variação; peso ausente fica fora', () => { const g = RC.agrupar(RC.linhas(fatos, origem, {}), 'sh4'); const h = g.find((x) => x.chave === '8471'); assert.equal(h.fob_2026, 150); perto(h.variacao, 0.5); assert.equal(h.kg_2026, 10); assert.equal(h.kg_2025, 9); const a = g.find((x) => x.chave === '8708'); assert.equal(a.situacao, 'novo'); assert.equal(a.variacao, null); });
t('países: ranking sem filtro de país, total inclui Outros', () => { const l = RC.filtrar(RC.linhasPais(origem, [], {}), { pais: 'China' }, reg, ['pais']); assert.equal(RC.soma(l, 'fob_2026'), 180); const g = RC.agrupar(l.filter((r) => r.pais !== 'Outros'), 'pais'); assert.equal(g.find((x) => x.chave === 'China').fob_2026, 110); });
t('país canônico por apelido', () => { const idx = RC.indicePaises([{ pais: 'Países Baixos (Holanda)', apelidos: 'Países Baixos' }, { pais: 'Rússia', apelidos: 'Russia, Federacao Da' }]); assert.equal(RC.paisCanonico('Países Baixos', idx), 'Países Baixos (Holanda)'); assert.equal(RC.paisCanonico('RUSSIA, FEDERACAO DA', idx), 'Rússia'); assert.equal(RC.paisCanonico('Japão', idx), 'Japão'); });
t('filtro por produto (SH4) e produto ignorado no ranking', () => { const l = RC.linhas(fatos, origem, {}); assert.equal(RC.soma(RC.filtrar(l, { sh4: '8708' }, reg), 'fob_2026'), 30); assert.equal(RC.soma(RC.filtrar(l, { sh4: '8708' }, reg, ['sh4']), 'fob_2026'), 180); });
t('linhas sem SH4 (série mensal) não são cortadas pelo filtro de produto', () => { assert.equal(RC.passa({ cidade: 'A', setor: 'Hi tech' }, { sh4: '8471' }, reg), true); });
t('concentração de cidades no recorte', () => { const g = RC.agrupar(RC.linhas(fatos, origem, {}), 'cidade'); perto(RC.concentracao(g.map((o) => o.fob_2026), 1), 100 / 180); perto(RC.hhi(g.map((o) => o.fob_2026)), Math.pow(100 * 100 / 180, 2) + Math.pow(100 * 50 / 180, 2) + Math.pow(100 * 30 / 180, 2)); });
const emp = [
  { cnpj: '11.111.111/0001-01', tipo: 'Matriz', razao_social: 'ALFA', nome_fantasia: 'Alfa', cnae: '2941700', setor: 'Automotivo', cidade: 'A', capital_social: '1000000', capital_origem: 'Multinacional', pais_socio: 'Alemanha' },
  { cnpj: '11.111.111/0002-01', tipo: 'Filial', razao_social: 'ALFA', nome_fantasia: '', cnae: '4530701', setor: 'Automotivo', cidade: 'C', capital_social: '1000000', capital_origem: 'Multinacional', pais_socio: 'Alemanha' },
  { cnpj: '22.222.222/0001-02', tipo: 'Matriz', razao_social: 'BETA', nome_fantasia: '', cnae: '2941700', setor: 'Automotivo', cidade: 'B', capital_social: '900000', capital_origem: 'Multinacional', pais_socio: 'Alemanha' },
  { cnpj: '33.333.333/0001-03', tipo: 'Matriz', razao_social: 'GAMA', nome_fantasia: '', cnae: '1091100', setor: 'Consumo', cidade: 'C', capital_social: '1000', capital_origem: 'Brasileira', pais_socio: '' },
];
t('perfil por raiz usa a matriz e conta unidades', () => { const p = RC.perfis(emp, reg); assert.equal(p.length, 3); const a = p.find((x) => x.basico === '11111111'); assert.equal(a.tipo, 'Matriz'); assert.equal(a.cidade, 'A'); assert.equal(a.unidades, 2); assert.equal(a.cidades.length, 2); });
t('similaridade: mesma atividade, região, porte e país pontua alto; empresa diferente pontua baixo', () => { const p = RC.perfis(emp, reg); const a = p[0], b = p.find((x) => x.basico === '22222222'), c = p.find((x) => x.basico === '33333333'); const sb = RC.similaridade(a, b), sc = RC.similaridade(a, c); assert.ok(sb.score >= 85, String(sb.score)); assert.ok(sc.score <= 15, String(sc.score)); assert.ok(sb.motivos.includes('mesma atividade')); assert.ok(sb.motivos.includes('mesma região')); });
t('pesos mudam a nota', () => { const p = RC.perfis(emp, reg); const a = p[0], c = p.find((x) => x.basico === '33333333'); assert.ok(RC.similaridade(a, c, RC.PESOS_SIMILARIDADE.regiao).score >= RC.similaridade(a, c, RC.PESOS_SIMILARIDADE.atividade).score); });
t('posição por capital', () => { const l = [{ v: 10 }, { v: 30 }, { v: 20 }]; const r = RC.posicao(l, { v: 20 }, 'v'); assert.equal(r.posicao, 2); assert.equal(r.total, 3); });
t('fit: perfil importador grande e estrangeiro chega a 100', () => { assert.equal(RC.scoreFit({ importa: true, pctMercado: 1, capital: 1e9, multinacional: true }).nota, 100); assert.equal(RC.scoreFit({ importa: false, pctMercado: 0, capital: 0, multinacional: false }).nota, 0); });
t('momento: queda e fechamento não ficam negativos', () => { const r = RC.scoreMomento({ variacao: -0.5, encerramentos: 3 }); assert.equal(r.nota, 0); assert.ok(r.motivos.some((m) => m.includes('fechad'))); });
t('momento: novo, aberturas e alerta somam 100', () => { assert.equal(RC.scoreMomento({ situacao: 'novo', aberturas: 2, alerta: true }).nota, 100); });
t('acesso: distância pesa e some longe', () => { const perto = RC.scoreAcesso({ km: 10, unidades: 1 }).nota, longe = RC.scoreAcesso({ km: 400, unidades: 1 }).nota; assert.equal(perto, 40); assert.equal(longe, 0); });
t('distância Campinas a São Paulo perto de 85 km', () => { const d = RC.distKm({ lat: -22.9056, lon: -47.0608 }, { lat: -23.5505, lon: -46.6333 }); assert.ok(d > 80 && d < 90, String(d)); });
t('total ponderado 40/35/25', () => { assert.equal(RC.scoreTotal(100, 0, 0), 40); assert.equal(RC.scoreTotal(100, 100, 100), 100); });
const NOT = [
  { id: 'a', data: '2026-11-01', alvo: { empresas: ['71673990'] } },
  { id: 'b', data: '2026-10-01', alvo: { cnae: [['4646', 'cosméticos usam derivados de dendê']], setores: ['Consumo'] } },
  { id: 'c', data: '2026-09-01', alvo: { sh4: ['3304'] } },
  { id: 'd', data: '2026-09-01', alvo: { setores: ['Consumo'], amplo: true } },
  { id: 'e', data: '2026-09-01', alvo: { setores: ['Consumo'] } },
  { id: 'f', data: '2026-01-01', validade: '2026-06-30', alvo: { empresas: ['71673990'] } },
  { id: 'g', data: '2026-08-01', alvo: { nomes: ['Natura Cosméticos'] } }
];
const NAT = { basico: '71673990', nome: 'NATURA', razao_social: 'NATURA COSMETICOS S/A', cnae: '4646001', setor: 'Consumo', pais: '' };
t('impacto: CNPJ citado vem primeiro, vencida fica fora', () => { const r = RC.impacto(NAT, NOT, { hoje: '2026-11-24', sh4: ['3304', '3305'] }); assert.equal(r[0].id, 'a'); assert.ok(!r.some((x) => x.id === 'f')); });
t('impacto: CNAE, SH4, nome e setor amplo entram; setor sem amplo não', () => { const ids = RC.impacto(NAT, NOT, { hoje: '2026-11-24', sh4: ['3304'] }).map((x) => x.id); ['b', 'c', 'd', 'g'].forEach((i) => assert.ok(ids.includes(i), i)); assert.ok(!ids.includes('e')); });
t('impacto: motivo do CNAE aparece', () => { const r = RC.impacto(NAT, NOT, { hoje: '2026-11-24' }); assert.ok(r.find((x) => x.id === 'b').motivos.includes('dendê')); });
t('sh4 da atividade pelo CNAE', () => { assert.equal(RC.sh4DaAtividade('2063100', [{ cnae: '2063', prefixos: '3303 3304' }]).join(','), '3303,3304'); });
console.log(`\n${ok} testes passaram`);
