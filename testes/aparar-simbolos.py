"""R.A.M.A. — margem transparente dos símbolos de ritual
-----------------------------------------------------------------------
    python testes/aparar-simbolos.py              mede e só relata
    python testes/aparar-simbolos.py --aplicar    recorta os que sobram margem

O símbolo aparece numa caixa pequena (24 a 96 px), com a imagem INTEIRA
dentro dela. Uma arte com metade da largura vazia sai com metade do
tamanho — e aumentar a caixa não resolve. Este script mede quanto da
imagem o desenho ocupa (o maior lado da área não transparente) e, abaixo
de 90%, recorta a margem que sobra: o resultado continua quadrado, com o
desenho no centro e 3% de respiro.

Nada é redimensionado nem recomprimido com perda: os pixels do desenho são
os mesmos, conferidos um a um antes de gravar. Quem já ocupa a caixa não é
tocado. Só assets/rituais (arte oficial); as imagens das contas ficam fora.
"""
import glob, io, os, sys
import numpy as np
from PIL import Image

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MINIMO = 0.90
RESPIRO = 0.03


def area(arr):
    """A caixa do que se vê, ou None."""
    ys, xs = np.nonzero(arr[..., 3])
    return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1) if len(xs) else None


def ocupacao(arr):
    c = area(arr)
    return max(c[2] - c[0], c[3] - c[1]) / max(arr.shape[:2]) if c else 1.0


def aparar(arr):
    caixa = area(arr)
    if caixa is None:  # imagem toda transparente: nada a aparar
        return arr, (0, 0, arr.shape[1], arr.shape[0], 0, 0)
    x0, y0, x1, y1 = caixa
    w, h = x1 - x0, y1 - y0
    lado = max(w, h) + 2 * max(1, round(max(w, h) * RESPIRO))
    saida = np.zeros((lado, lado, 4), dtype=np.uint8)
    ox, oy = (lado - w) // 2, (lado - h) // 2
    saida[oy:oy + h, ox:ox + w] = arr[y0:y1, x0:x1]
    return saida, (ox, oy, w, h, x0, y0)


def main():
    aplicar = "--aplicar" in sys.argv
    sobrando = 0
    for caminho in sorted(glob.glob(os.path.join(RAIZ, "assets", "rituais", "**", "simbolo.webp"), recursive=True)):
        im = Image.open(caminho)
        im.load()
        arr = np.asarray(im.convert("RGBA"), dtype=np.uint8)
        antes = ocupacao(arr)
        if antes >= MINIMO:
            continue
        novo, (ox, oy, w, h, x0, y0) = aparar(arr)
        rel = os.path.relpath(caminho, RAIZ).replace(os.sep, "/")
        print("%-52s %d px, %d%% -> %d px, %d%%" % (rel, arr.shape[1], round(antes * 100), novo.shape[1], round(ocupacao(novo) * 100)))
        if not aplicar:
            sobrando += 1
            continue
        icc = im.info.get("icc_profile")
        b = io.BytesIO()
        Image.fromarray(novo, "RGBA").save(b, "WEBP", lossless=True, quality=100, method=6, exact=True, **({"icc_profile": icc} if icc else {}))
        lido = np.asarray(Image.open(io.BytesIO(b.getvalue())).convert("RGBA"), dtype=np.uint8)
        if not np.array_equal(lido[oy:oy + h, ox:ox + w], arr[y0:y0 + h, x0:x0 + w]):
            sys.exit("O desenho mudou ao gravar: " + rel)
        with open(caminho, "wb") as f:
            f.write(b.getvalue())
    if sobrando:
        sys.exit("%d símbolo(s) com margem sobrando: rode com --aplicar." % sobrando)


if __name__ == "__main__":
    main()
