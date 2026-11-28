#!/usr/bin/env python3
"""Radar Comercial: valida e junta a atualização semanal de tendências e de notícias de impacto.

Uso:
  python3 semanal_radar.py noticias   ANTIGO.json NOVO.json SAIDA.json --hoje AAAA-MM-DD
  python3 semanal_radar.py tendencias ANTIGO.json NOVO.json SAIDA.json --hoje AAAA-MM-DD

noticias: NOVO = {"noticias": [itens]}. Itens novos substituem os de mesmo id (ou mesmo link e tema); saem os vencidos
(validade < hoje) e os sem validade com mais de 180 dias; ordena por data e guarda até 60.
tendencias: NOVO = {"setores": {"<setor>": {"tendencias": {...}, "fontes": [[nome, url], ...]}}}.
Troca só tendencias e fontes dos setores enviados; elos, ligações e o resto ficam como estão.
Sai com código 1 e a lista de problemas se algo não passar na validação (nada é gravado).
"""
import json, re, sys, datetime

IMPACTOS = {"risco", "oportunidade", "atencao"}
CHAVES_T = ["tecnologia", "geopolitica", "concorrentes", "crescendo", "declinando", "perspectivas", "frete"]
TRACO = re.compile(r"[–—]|\s-\s")
DATA = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def texto_ok(s, onde, erros, maximo=600):
    if not isinstance(s, str) or not s.strip():
        erros.append(f"{onde}: texto vazio")
    elif len(s) > maximo:
        erros.append(f"{onde}: passa de {maximo} caracteres")
    elif TRACO.search(s):
        erros.append(f"{onde}: usa hífen ou travessão como pontuação")


def valida_noticia(n, i, erros):
    w = f"noticias[{i}] ({n.get('id', '?')})"
    for k in ["id", "data", "tema", "impacto", "titulo", "resumo", "acao", "fonte", "link"]:
        if k not in n:
            erros.append(f"{w}: falta {k}")
    if not DATA.match(str(n.get("data", ""))):
        erros.append(f"{w}: data fora do formato AAAA-MM-DD")
    if n.get("validade") and not DATA.match(str(n["validade"])):
        erros.append(f"{w}: validade fora do formato")
    if n.get("impacto") not in IMPACTOS:
        erros.append(f"{w}: impacto deve ser risco, oportunidade ou atencao")
    if not str(n.get("link", "")).startswith("https://"):
        erros.append(f"{w}: link precisa começar com https://")
    texto_ok(n.get("titulo"), w + ".titulo", erros, 160)
    texto_ok(n.get("resumo"), w + ".resumo", erros, 480)
    texto_ok(n.get("acao"), w + ".acao", erros, 320)
    a = n.get("alvo")
    if not isinstance(a, dict):
        erros.append(f"{w}: falta alvo"); return
    for k in ["setores", "cnae", "sh4", "paises", "empresas", "nomes"]:
        if k in a and not isinstance(a[k], list):
            erros.append(f"{w}: alvo.{k} precisa ser lista")
    for c in a.get("cnae", []):
        pre = c[0] if isinstance(c, list) else c
        if not re.fullmatch(r"\d{2,7}", str(pre)):
            erros.append(f"{w}: CNAE inválido {pre}")
    for s in a.get("sh4", []):
        if not re.fullmatch(r"\d{2,4}", str(s)):
            erros.append(f"{w}: SH inválido {s}")
    for e in a.get("empresas", []):
        if not re.fullmatch(r"\d{8}", str(e)):
            erros.append(f"{w}: raiz de CNPJ precisa de 8 dígitos ({e})")
    if not any(a.get(k) for k in ["setores", "cnae", "sh4", "paises", "empresas", "nomes"]):
        erros.append(f"{w}: alvo sem nenhum critério")


def noticias(antigo, novo, hoje):
    erros = []
    itens = novo.get("noticias")
    if not isinstance(itens, list):
        return None, ["NOVO precisa ter a lista noticias"]
    for i, n in enumerate(itens):
        valida_noticia(n, i, erros)
    if erros:
        return None, erros
    lim = (datetime.date.fromisoformat(hoje) - datetime.timedelta(days=180)).isoformat()
    por = {}
    for n in antigo.get("noticias", []) + itens:
        chave = n["id"]
        for k, v in list(por.items()):
            if v["link"] == n["link"] and v.get("tema") == n.get("tema") and k != chave:
                del por[k]
        por[chave] = n
    vivos = [n for n in por.values() if (n.get("validade") or "9999") >= hoje and (n.get("validade") or n["data"] >= lim)]
    vivos.sort(key=lambda n: n["data"], reverse=True)
    return {"atualizado": hoje, "noticias": vivos[:60]}, []


def tendencias(antigo, novo, hoje):
    erros = []
    setores = {s["setor"]: s for s in antigo.get("setores", [])}
    env = novo.get("setores")
    if not isinstance(env, dict) or not env:
        return None, ["NOVO precisa ter setores como objeto {setor: {...}}"]
    for nome, blk in env.items():
        if nome not in setores:
            erros.append(f"setor desconhecido: {nome}"); continue
        t = blk.get("tendencias", {})
        for k in CHAVES_T:
            if k not in t:
                erros.append(f"{nome}: falta tendencias.{k}")
        for k in ["tecnologia", "geopolitica", "concorrentes", "frete"]:
            v = t.get(k, [])
            if not isinstance(v, list) or not (1 <= len(v) <= 5):
                erros.append(f"{nome}.{k}: lista de 1 a 5 itens")
            for j, s in enumerate(v if isinstance(v, list) else []):
                texto_ok(s, f"{nome}.{k}[{j}]", erros, 320)
        for k in ["crescendo", "declinando"]:
            v = t.get(k, [])
            if not isinstance(v, list) or not (1 <= len(v) <= 6):
                erros.append(f"{nome}.{k}: lista de 1 a 6 itens")
            for j, s in enumerate(v if isinstance(v, list) else []):
                texto_ok(s, f"{nome}.{k}[{j}]", erros, 80)
        p = t.get("perspectivas", {})
        for h in ["3", "5", "10"]:
            texto_ok(p.get(h), f"{nome}.perspectivas.{h}", erros, 320)
        f = blk.get("fontes", [])
        if not isinstance(f, list) or len(f) < 2:
            erros.append(f"{nome}: pelo menos 2 fontes")
        for j, x in enumerate(f if isinstance(f, list) else []):
            if not (isinstance(x, list) and len(x) == 2 and str(x[1]).startswith("https://")):
                erros.append(f"{nome}.fontes[{j}]: use [nome, url https]")
    if erros:
        return None, erros
    for nome, blk in env.items():
        setores[nome]["tendencias"] = blk["tendencias"]
        setores[nome]["fontes"] = blk["fontes"]
    out = dict(antigo)
    out["atualizado"] = hoje
    out["setores"] = [setores[s["setor"]] for s in antigo["setores"]]
    return out, []


def main():
    a = sys.argv[1:]
    if len(a) < 6 or a[4] != "--hoje" or a[0] not in ("noticias", "tendencias"):
        print(__doc__); sys.exit(2)
    modo, f_ant, f_novo, f_out, _, hoje = a[:6]
    antigo = json.load(open(f_ant, encoding="utf-8"))
    novo = json.load(open(f_novo, encoding="utf-8"))
    out, erros = (noticias if modo == "noticias" else tendencias)(antigo, novo, hoje)
    if erros:
        print("ERRO DE VALIDAÇÃO:"); [print(" •", e) for e in erros]; sys.exit(1)
    json.dump(out, open(f_out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if modo == "noticias":
        ids_ant = {n["id"] for n in antigo.get("noticias", [])}
        novos = [n for n in out["noticias"] if n["id"] not in ids_ant]
        print(f"OK noticias: {len(out['noticias'])} no arquivo, {len(novos)} novas, {len(antigo.get('noticias', [])) + len(novos) - len(out['noticias'])} saíram")
    else:
        print(f"OK tendencias: {len(novo['setores'])} setores atualizados em {hoje}")


if __name__ == "__main__":
    main()
