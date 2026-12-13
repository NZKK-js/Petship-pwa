# uso: python e2e/barra_status.py [docs/figma]
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ALTURA = 47
COR = (15, 118, 110)
FONTE = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
ESCALA = 4

def desenhar_barra(largura):
    w, h, e = largura * ESCALA, ALTURA * ESCALA, ESCALA
    barra = Image.new("RGB", (w, h), COR)
    d = ImageDraw.Draw(barra)
    try:
        fonte = ImageFont.truetype(FONTE, 17 * e)
    except OSError:
        fonte = ImageFont.load_default()
    d.text((52 * e, 24 * e), "9:41", font=fonte, fill="white", anchor="mm")
    base = 30 * e

    for i in range(4):
        x = (largura - 102 + i * 6) * e
        d.rounded_rectangle([x, base - (4 + i * 3) * e, x + 4 * e, base], radius=e, fill="white")

    cx, cy = (largura - 68) * e, base + e
    for r in (12, 8, 4):
        d.pieslice([cx - r * e, cy - r * e, cx + r * e, cy + r * e], 225, 315, fill="white")
        if r > 4:
            ri = r - 2
            d.pieslice([cx - ri * e, cy - ri * e, cx + ri * e, cy + ri * e], 225, 315, fill=COR)

    x0 = (largura - 50) * e
    d.rounded_rectangle([x0, base - 12 * e, x0 + 25 * e, base], radius=4 * e, outline="white", width=e)
    d.rounded_rectangle([x0 + 2 * e, base - 10 * e, x0 + 21 * e, base - 2 * e], radius=2 * e, fill="white")
    d.rounded_rectangle([x0 + 26 * e, base - 8 * e, x0 + 28 * e, base - 4 * e], radius=e, fill="white")
    return barra.resize((largura, ALTURA), Image.LANCZOS)

def fundo_uniforme(img, altura):
    faixa = img.crop((0, img.height - altura, img.width, img.height)).convert("RGB")
    cores = faixa.getcolors(maxcolors=4)
    return cores is not None and len(cores) == 1

def aplicar(pasta_figma):
    pasta = Path(pasta_figma)

    desenhar_barra(390).save(pasta / "barra-status.png")
    caminho_json = pasta / "hotspots.json"
    hotspots = json.loads(caminho_json.read_text(encoding="utf-8"))
    marca = pasta / "mobile" / ".barra-status-aplicada"
    if marca.exists():
        print("barra de status já aplicada")
        return
    import unicodedata
    for nome, links in hotspots["mobile"].items():
        arquivo = pasta / "mobile" / (unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode() + ".png")
        tela = Image.open(arquivo).convert("RGB")
        if tela.height >= 844 + ALTURA or not fundo_uniforme(tela, ALTURA):
            corpo = tela
        else:
            corpo = tela.crop((0, 0, tela.width, tela.height - ALTURA))
        nova = Image.new("RGB", (tela.width, corpo.height + ALTURA), COR)
        nova.paste(desenhar_barra(tela.width), (0, 0))
        nova.paste(corpo, (0, ALTURA))
        nova.save(arquivo)
        for link in links:
            link["y"] += ALTURA
    caminho_json.write_text(json.dumps(hotspots, ensure_ascii=False, indent=1), encoding="utf-8")
    marca.write_text("ok")
    print(f"barra de status aplicada em {len(hotspots['mobile'])} telas de celular")

if __name__ == "__main__":
    aplicar(sys.argv[1] if len(sys.argv) > 1 else "docs/figma")
