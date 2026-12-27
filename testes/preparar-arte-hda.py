# =====================================================================
# R.A.M.A. — a arte de Hora de Aventura que vem do livro
# ---------------------------------------------------------------------
# Tira do PDF de "Hora de Aventura: Roleplaying Game" (Nosolorol /
# RetroPunk, 2017; TM & © Cartoon Network) as peças que a FICHA NA TELA
# usa. Nada aqui é desenhado por script: os vetores saem como estão no
# livro, e as imagens, na resolução em que ele as traz.
#
#   python testes/preparar-arte-hda.py "<caminho do livro.pdf>"
#
#   assets/hda/emblemas/  os nove emblemas dourados dos atributos, das
#                         fichas de "Personagens ilustres" (p. 134–142),
#                         com o miolo da cor do medalhão da folha
#   assets/hda/glifos/    a silhueta de cada atributo (p. 20), numa cor
#                         só: a tela pinta com a cor do texto (mask); e
#                         o miolo da nuvem do retrato, para recortar a foto
#   assets/hda/estados/   a cena de cada carta de estado (p. 128–131)
#
# As peças da folha impressa (assets/hda/ficha) são da exportação: este
# script não toca nelas.
# =====================================================================
import io, os, re, sys
import pymupdf
from PIL import Image

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CREME = "#f5eacb"          # o miolo do medalhão da folha (assets/hda/ficha/medalhao.svg)

# atributo: (página do PDF, primeiro desenho, último desenho, o traçado que limita o miolo)
EMBLEMAS = {
    "jeitinho": (137, 58, 66, 64), "confusao": (144, 3482, 3489, 3489), "musculos": (138, 1452, 1467, 1461),
    "cachola": (137, 68, 74, 73), "contatos": (142, 1562, 1568, 1567), "esperteza": (139, 3306, 3312, 3312),
    "falastrice": (137, 163, 166, 165), "maneirice": (136, 73, 82, 81), "teimosia": (136, 50, 55, 55),
}
# o contorno da p. 20 (PDF 22), na ordem em que o livro os apresenta
GLIFOS = {"jeitinho": 6, "confusao": 7, "musculos": 8, "cachola": 9, "contatos": 10, "esperteza": 11, "falastrice": 12, "maneirice": 13, "teimosia": 14}
# a imagem de cada carta (PDF 130–133)
ESTADOS = {
    "queimando": 1854, "cansado": 1856, "concentrado": 1858, "assustado": 1860, "cegado": 1862, "credulo": 1864, "aturdido": 1866, "mancando": 1868, "confuso": 1870,
    "congelado": 1874, "deslumbrado": 1876, "ensurdecido": 1878, "para-baixo": 1880, "empanturrado": 1882, "furioso": 1884, "decepcionado": 1886, "enamorado": 1888, "esfomeado": 1890,
    "enfeiticado": 1894, "imobilizado": 1896, "morto": 1898, "inspirado": 1900, "escondido": 1902, "miolo-mole": 1904, "paralisado": 1906, "inconsciente": 1908, "impressionado": 1910,
    "doente": 1916, "surpreso": 1918, "esquisitao": 1920,
}


def n(v): return ("%.2f" % v).rstrip("0").rstrip(".") or "0"
def cor(c): return "#%02x%02x%02x" % tuple(int(round(max(0, min(1, v)) * 255)) for v in c[:3])


def subtracados(d, dx=0, dy=0):
    """Os subtraçados de um desenho do PDF, cada um em texto SVG."""
    subs, atual = [], None
    def pt(p): return n(p.x - dx) + " " + n(p.y - dy)
    for it in d["items"]:
        if it[0] == "re":
            r = it[1]; subs.append(["M%s %sH%sV%sH%s" % (n(r.x0 - dx), n(r.y0 - dy), n(r.x1 - dx), n(r.y1 - dy), n(r.x0 - dx))]); atual = None; continue
        a, b = it[1], it[-1]
        if atual is None or abs(atual.x - a.x) > 1e-3 or abs(atual.y - a.y) > 1e-3: subs.append(["M" + pt(a)])
        subs[-1].append("L" + pt(b) if it[0] == "l" else "C" + " ".join(pt(p) for p in it[2:]))
        atual = b
    return ["".join(s) + "Z" for s in subs]


def gravar(caminho, texto):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, "w", encoding="utf-8", newline="\n") as f: f.write(texto)


def main(livro):
    doc = pymupdf.open(livro); base = os.path.join(AQUI, "assets", "hda")
    for chave, (pag, de, ate, miolo) in EMBLEMAS.items():
        L = doc[pag - 1].get_drawings(extended=True)
        pecas = [q for q in L[de:ate + 1] if q["type"] in ("f", "s", "fs")]
        caixa = pymupdf.Rect(pecas[0]["rect"])
        for q in pecas: caixa |= q["rect"]
        caixa = pymupdf.Rect(caixa.x0 - .4, caixa.y0 - .4, caixa.x1 + .4, caixa.y1 + .4)
        dx, dy = caixa.x0, caixa.y0
        out = ['<path fill="%s" d="%s"/>' % (CREME, s) for s in subtracados(L[miolo], dx, dy)]
        for q in pecas:
            d = "".join(subtracados(q, dx, dy))
            if q["type"] == "s": out.append('<path fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round" d="%s"/>' % (cor(q["color"]), n(q["width"] or 1), d))
            else: out.append('<path fill="%s"%s d="%s"/>' % (cor(q["fill"]), ' fill-rule="evenodd"' if q.get("even_odd") else "", d))
        gravar(os.path.join(base, "emblemas", chave + ".svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s">%s</svg>\n' % (n(caixa.width), n(caixa.height), "".join(out)))
        print("emblema", chave, n(caixa.width), n(caixa.height))
    tracos = doc[21].get_drawings()
    for chave, i in GLIFOS.items():
        r = tracos[i]["rect"]; lado = max(r.width, r.height) + 1.6
        dx, dy = r.x0 - (lado - r.width) / 2, r.y0 - (lado - r.height) / 2
        d = "".join(subtracados(tracos[i], dx, dy))
        gravar(os.path.join(base, "glifos", chave + ".svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s"><path stroke="#000" stroke-width="1" stroke-linejoin="round" d="%s"/></svg>\n' % (n(lado), n(lado), d))
    # A nuvem do retrato: a folha traz só o contorno (assets/hda/ficha/nuvem.svg),
    # um traço que dá a volta por fora e volta por dentro. A tela recorta a
    # foto com a primeira volta dele, cheia.
    with open(os.path.join(base, "ficha", "nuvem.svg"), encoding="utf-8") as f: contorno = f.read()
    caixa = re.search(r'viewBox="([^"]+)"', contorno).group(1)
    comandos = re.findall(r"[MLC][^MLCZ]*", re.findall(r' d="([^"]+)"', contorno)[1])
    fim = lambda s: [float(v) for v in re.findall(r"-?\d+\.?\d*", s)][-2:]
    x0, y0 = fim(comandos[0])
    volta = next(i for i, s in enumerate(comandos) if i > len(comandos) // 4 and abs(fim(s)[0] - x0) + abs(fim(s)[1] - y0) < 4)
    gravar(os.path.join(base, "glifos", "nuvem.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s"><path d="%sZ"/></svg>\n' % (caixa, "".join(comandos[:volta + 1])))
    os.makedirs(os.path.join(base, "estados"), exist_ok=True)
    total = 0
    for chave, xref in ESTADOS.items():
        im = Image.open(io.BytesIO(doc.extract_image(xref)["image"])).convert("RGB")
        c = os.path.join(base, "estados", chave + ".webp"); im.save(c, "WEBP", quality=84, method=6); total += os.path.getsize(c)
    print("estados", len(ESTADOS), total // 1024, "KB")


if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit("uso: python testes/preparar-arte-hda.py <livro.pdf>")
    main(sys.argv[1])
