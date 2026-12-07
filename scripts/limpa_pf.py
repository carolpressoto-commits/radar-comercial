"""Radar Comercial · limpeza de dados de pessoa física (LGPD)

Regra (dez/2026):
1. Cadastro com CPF na razão social (ou no nome fantasia de empresário individual): a linha sai inteira.
   Empresa com forma jurídica e número solto no nome fantasia: só o nome fantasia some.
2. Razão social sem forma jurídica de empresa (LTDA, S.A., EIRELI, SLU, cooperativa,
   consórcio, empresa estrangeira etc.) é tratada como empresário individual, isto é,
   nome de pessoa: telefone, endereço e CEP ficam em branco. Cidade e bairro ficam.
   A regra é propositalmente larga: apagar o telefone de uma empresa a mais custa pouco.

Uso: python3 scripts/limpa_pf.py  (limpa os arquivos de data/ no lugar)
O build_html.py também aplica a limpeza ao embutir, para nada passar sem ela.
"""
import os, re, sys

ARQS = ['empresas.txt', 'eventos.txt', 'fabricas_br.txt']
CPF = re.compile(r'\bCPF\b|(?<!\d)\d{11}(?!\d)|\d{3}\.\d{3}\.\d{3}-\d{2}', re.I)
FORMA = re.compile(
    r'L\.?\s?T\.?\s?D\.?\s?A|LIMITADA|\bS\.?\s?/?\s?A\b|\bS\.A\.?|SOCIEDADE|COMPANHIA|\bCIA\b|EIRELI|\bSLU\b|\bSPE\b|\bSCP\b|'
    r'COOPERATIVA|CONSORCIO|ASSOCIACAO|FUNDACAO|INSTITUTO|SINDICATO|FEDERACAO|CONFEDERACAO|SERVICO SOCIAL|SERVICO NACIONAL|'
    r'MINISTERIO|SECRETARIA|PREFEITURA|MUNICIPIO|ESTADO D|UNIVERSIDADE|EMPRESA BRASILEIRA|BANCO|CAIXA|PETROLEO BRASILEIRO|'
    r'\bCO\b|CORP|\bINC\b|\bLLC\b|\bLTD\b|LIMITED|GMBH|\bAG\b|\bSRL\b|\bSPA\b|\bS\.?P\.?A\b|\bB\.?V\b|\bN\.?V\b|\bSAS\b|\bSARL\b|\bSE\b|'
    r'\bPLC\b|\bKG\b|\bOY\b|\bAB\b|\bAS\b|\bPTE\b|\bPTY\b|\bKK\b|DMCC|\bFZE\b|\bFZCO\b|\bLLP\b|\bLP\b|\bSL\b|\bSA\b|\bLDA\b|\bS DE R',
    re.I)


def eh_pessoa(razao):
    return not FORMA.search(razao or '')


def limpa_texto(nome, texto):
    """Recebe o conteúdo TSV de um dos ARQS e devolve (texto_limpo, removidos, apagados).
    Trabalha linha a linha, sem reescrever aspas nem a ordem das colunas."""
    linhas = texto.split('\n')
    cab = linhas[0].split('\t')
    ix = {c: i for i, c in enumerate(cab)}
    fica, rem, apag = [linhas[0]], 0, 0
    for ln in linhas[1:]:
        if not ln:
            fica.append(ln)
            continue
        v = ln.split('\t')
        get = lambda c: v[ix[c]] if c in ix and ix[c] < len(v) else ''
        if CPF.search(get('razao_social')) or (CPF.search(get('nome_fantasia')) and eh_pessoa(get('razao_social'))):
            rem += 1
            continue
        if CPF.search(get('nome_fantasia')):  # empresa de verdade com número solto no nome fantasia: só apaga o campo
            v[ix['nome_fantasia']] = ''
        if eh_pessoa(get('razao_social')):
            mudou = False
            for c in ('telefone', 'endereco', 'cep'):
                if c in ix and ix[c] < len(v) and v[ix[c]]:
                    v[ix[c]] = ''
                    mudou = True
            apag += mudou
        fica.append('\t'.join(v))
    return '\n'.join(fica), rem, apag


def limpa_bytes(arq, b):
    if os.path.basename(arq) not in ARQS:
        return b
    t, _, _ = limpa_texto(arq, b.decode('utf-8'))
    return t.encode('utf-8')


if __name__ == '__main__':
    raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
    for a in ARQS:
        p = os.path.join(raiz, a)
        t, rem, apag = limpa_texto(a, open(p, encoding='utf-8').read())
        open(p, 'w', encoding='utf-8').write(t)
        print(a, 'removidos (CPF):', rem, '| contato apagado (pessoa):', apag)
    sys.exit(0)
