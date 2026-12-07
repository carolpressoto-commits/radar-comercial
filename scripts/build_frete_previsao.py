#!/usr/bin/env python3
"""Radar Comercial: previsão do frete China x Brasil declarado no Comexstat a partir do spot de mercado.

Uso:
  python3 build_frete_previsao.py FRETE_ASIA.json SPOT.csv CENARIO.json SAIDA.json

FRETE_ASIA.json  série mensal do Comexstat (serie.china com frete, kg e fob por mês)
SPOT.csv         pontos semanais do SCFI Xangai x Santos (data, usd_teu, obs, fonte)
CENARIO.json     spot mensal esperado para os meses ainda sem dado: {"meses": {"AAAA-MM": [baixo, base, alto]}, "fontes": [...]}
SAIDA.json       cópia de FRETE_ASIA.json com a chave previsao_china

Método: o Comexstat registra o frete no desembaraço, um a dois meses depois do embarque. O frete declarado
do mês m é ajustado por mínimos quadrados contra a média do spot de m-1 e m-2. A previsão aplica o ajuste ao
spot observado e, onde ainda não há spot, ao cenário (baixo, base e alto); a faixa soma o erro médio do
ajuste. O % do FOB usa o FOB por kg médio
dos últimos 6 meses.
"""
import csv, datetime as dt, json, sys


def mes_add(m, k):
    a, b = int(m[:4]), int(m[5:]) - 1 + k
    return f"{a + b // 12}-{b % 12 + 1:02d}"


def spot_mensal(pontos):
    """Média mensal do spot com interpolação linear diária entre os pontos semanais."""
    pts = sorted((dt.date.fromisoformat(d), v) for d, v in pontos)
    dias = {}
    for (d0, v0), (d1, v1) in zip(pts, pts[1:]):
        n = (d1 - d0).days
        for i in range(n):
            dias[d0 + dt.timedelta(days=i)] = v0 + (v1 - v0) * i / n
    dias[pts[-1][0]] = pts[-1][1]
    acc = {}
    for d, v in dias.items():
        acc.setdefault(d.strftime("%Y-%m"), []).append(v)
    # só meses com pelo menos 20 dias cobertos contam como observados
    return {m: sum(v) / len(v) for m, v in acc.items() if len(v) >= 20}


def main():
    f_fa, f_spot, f_cen, f_out = sys.argv[1:5]
    fa = json.load(open(f_fa, encoding="utf-8"))
    cen = json.load(open(f_cen, encoding="utf-8"))
    pontos = [(r["data"], float(r["usd_teu"])) for r in csv.DictReader(open(f_spot, encoding="utf-8"))]
    sm = spot_mensal(pontos)
    china = {r["mes"]: r for r in fa["serie"]["china"]}
    t = {m: r["frete"] / r["kg"] * 1000 for m, r in china.items() if r["kg"] > 0}
    ult = max(china)

    # ajuste: declarado(m) = a + b * media(spot m-1, m-2)
    X, Y = [], []
    for m in sorted(t):
        s1, s2 = sm.get(mes_add(m, -1)), sm.get(mes_add(m, -2))
        if s1 and s2:
            X.append((s1 + s2) / 2); Y.append(t[m])
    n = len(X)
    if n < 6:
        sys.exit(f"poucos meses para o ajuste ({n})")
    mx, my = sum(X) / n, sum(Y) / n
    b = sum((x - mx) * (y - my) for x, y in zip(X, Y)) / sum((x - mx) ** 2 for x in X)
    a = my - b * mx
    res = [y - (a + b * x) for x, y in zip(X, Y)]
    r2 = 1 - sum(e * e for e in res) / sum((y - my) ** 2 for y in Y)
    erro = (sum(e * e for e in res) / n) ** 0.5

    fob_kg = [china[mes_add(ult, -k)]["fob"] / china[mes_add(ult, -k)]["kg"] for k in range(6)]
    fob_kg = sum(fob_kg) / len(fob_kg)

    def spot(m, i):
        if m in sm:
            return sm[m]
        c = cen["meses"].get(m)
        return c[i] if c else None

    prev = []
    k = 1
    while True:
        m = mes_add(ult, k)
        vals = []
        for i in range(3):
            s1, s2 = spot(mes_add(m, -1), i), spot(mes_add(m, -2), i)
            vals.append(None if s1 is None or s2 is None else a + b * (s1 + s2) / 2)
        if vals[1] is None:
            break
        lo, base, hi = sorted(vals)
        lo, hi = max(lo - erro, 0), hi + erro  # faixa soma o erro do ajuste ao cenário
        prev.append({"mes": m, "t": round(base), "t_min": round(lo), "t_max": round(hi),
                     "p": round(base / 1000 / fob_kg, 4), "p_min": round(lo / 1000 / fob_kg, 4), "p_max": round(hi / 1000 / fob_kg, 4),
                     "spot_base": [round(spot(mes_add(m, -2), 1)), round(spot(mes_add(m, -1), 1))]})
        k += 1

    out = dict(fa)
    out["previsao_china"] = {
        "gerado": dt.date.today().isoformat(),
        "base": ult,
        "metodo": "Frete declarado da China (US$ por tonelada) ajustado contra a média do spot SCFI Xangai x Santos dos dois meses anteriores; previsão com o spot observado e, à frente, cenário baixo, base e alto.",
        "ajuste": {"a": round(a, 2), "b": round(b, 5), "r2": round(r2, 3), "erro_t": round(erro, 1), "meses": n},
        "fob_kg": round(fob_kg, 3),
        "spot_mensal": {m: round(v) for m, v in sorted(sm.items())},
        "cenario": cen["meses"],
        "fontes": cen.get("fontes", []),
        "meses": prev,
    }
    json.dump(out, open(f_out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"ajuste a={a:.1f} b={b:.4f} R2={r2:.2f} erro={erro:.0f} US$/t ({n} meses)")
    for p in prev:
        print(p["mes"], p["t_min"], p["t"], p["t_max"], f"{p['p']*100:.1f}%", p["spot_base"])


if __name__ == "__main__":
    main()
