#!/usr/bin/env python3
"""Cápsulas RASCUNHO da página Steam a partir da arte de conceito.

Estado honesto (PAGINA-STEAM §5): arte de conceito não é gameplay e não
entra como cápsula final sem ser refeita como arte de loja declarada.
Estes arquivos servem para montar a página em rascunho no Steamworks,
conferir legibilidade do título em miniatura e dar referência de
composição — todos etiquetados "rascunho-conceito-nao-publicar" no
manifesto. A cápsula final deve nascer de captura da build (GPU real,
enquadramento em desktop/lib/title-framing.cjs) ou de arte de loja
encomendada/declarada.

Uso: python3 desktop/scripts/make-capsules.py   (requer Pillow)
Fonte: concepts/arca/arca-concept-v1.png (ilustração principal, topo).

Sem argumentos: qualquer argumento é erro de uso (exit 2) antes de
escrever — `--check`/`--plan` digitado achando que só confere não
pode regenerar cápsulas e manifesto por cima (mesma classe dos
geradores desktop estritos, Agente 4 2026-12-16; este era o único
script desktop que ainda ignorava argv).
"""
import json
import sys
from pathlib import Path

if len(sys.argv) > 1:
    print(
        "uso: python3 desktop/scripts/make-capsules.py"
        f" (sem argumentos; recebido: {' '.join(sys.argv[1:])})",
        file=sys.stderr,
    )
    sys.exit(2)

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "concepts" / "arca" / "arca-concept-v1.png"
OUT = ROOT / "desktop" / "press-kit" / "capsules"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"

TITLE = "Arca de Noé"
SUBTITLE = "GÊNESIS 6–7 · RECONSTRUÇÃO INTERPRETATIVA"

# Recortes da ilustração principal (1536x1024): casco inteiro e
# extremidade oeste com porta/rampa. Rótulos técnicos do conceito ficam
# fora do recorte sempre que o formato permite.
CROP_WIDE = (25, 118, 1515, 448)
CROP_WEST = (25, 122, 640, 430)

CAPSULES = [
    # arquivo, largura, altura, recorte, título embaixo?
    ("header-920x430.png", 920, 430, CROP_WIDE, True),
    ("small-462x174.png", 462, 174, CROP_WIDE, True),
    ("main-1232x706.png", 1232, 706, CROP_WIDE, True),
    ("hero-1232x706.png", 1232, 706, CROP_WIDE, False),
    ("vertical-748x896.png", 748, 896, CROP_WEST, True),
    ("library-600x900.png", 600, 900, CROP_WEST, True),
]


def cover(im, w, h):
    """Redimensiona cobrindo w x h e corta o excesso no centro."""
    scale = max(w / im.width, h / im.height)
    resized = im.resize((round(im.width * scale), round(im.height * scale)),
                        Image.LANCZOS)
    x = (resized.width - w) // 2
    y = (resized.height - h) // 2
    return resized.crop((x, y, x + w, y + h))


def add_title(im, with_subtitle=True):
    w, h = im.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    band = int(h * 0.42)
    for i in range(band):
        alpha = int(215 * (i / band) ** 1.4)
        draw.line([(0, h - band + i), (w, h - band + i)],
                  fill=(16, 14, 10, alpha))
    im = Image.alpha_composite(im.convert("RGBA"), overlay)
    draw = ImageDraw.Draw(im)
    size = max(28, int(w * 0.085))
    font = ImageFont.truetype(FONT_BOLD, size)
    while draw.textlength(TITLE, font=font) > w * 0.92 and size > 18:
        size -= 4
        font = ImageFont.truetype(FONT_BOLD, size)
    margin = int(w * 0.045)
    sub_size = max(11, int(size * 0.24))
    sub_font = ImageFont.truetype(FONT, sub_size)
    title_y = h - margin - size - (sub_size + 10 if with_subtitle else 0)
    draw.text((margin + 2, title_y + 2), TITLE, font=font, fill=(0, 0, 0, 200))
    draw.text((margin, title_y), TITLE, font=font, fill=(243, 234, 216, 255))
    if with_subtitle:
        draw.text((margin + 2, title_y + size + 8), SUBTITLE,
                  font=sub_font, fill=(214, 196, 158, 255))
    return im.convert("RGB")


def make_logo():
    w, h = 1280, 720
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    size = 150
    font = ImageFont.truetype(FONT_BOLD, size)
    while draw.textlength(TITLE, font=font) > w * 0.94 and size > 40:
        size -= 6
        font = ImageFont.truetype(FONT_BOLD, size)
    tw = draw.textlength(TITLE, font=font)
    x, y = (w - tw) / 2, (h - size) / 2 - 30
    draw.text((x + 3, y + 3), TITLE, font=font, fill=(0, 0, 0, 180))
    draw.text((x, y), TITLE, font=font, fill=(243, 234, 216, 255))
    sub_font = ImageFont.truetype(FONT, 34)
    sw = draw.textlength(SUBTITLE, font=sub_font)
    draw.text(((w - sw) / 2, y + size + 24), SUBTITLE,
              font=sub_font, fill=(214, 196, 158, 255))
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    source = Image.open(SOURCE).convert("RGB")
    entries = []
    for file, w, h, crop, titled in CAPSULES:
        im = cover(source.crop(crop), w, h)
        if titled:
            im = add_title(im, with_subtitle=h >= 300)
        im.save(OUT / file, optimize=True)
        entries.append({
            "file": file, "width": w, "height": h,
            "status": "rascunho-conceito-nao-publicar",
            "fonte": "concepts/arca/arca-concept-v1.png (arte de conceito)",
        })
        print(file, w, h)
    make_logo().save(OUT / "logo-1280x720.png", optimize=True)
    entries.append({
        "file": "logo-1280x720.png", "width": 1280, "height": 720,
        "status": "rascunho-conceito-nao-publicar",
        "fonte": "tipografia provisória sobre transparente",
    })
    print("logo-1280x720.png", 1280, 720)
    manifesto = {
        "status": "rascunho-conceito-nao-publicar",
        "animalsTemporary": True,
        "finalArtClaimAllowed": False,
        "ressalva": (
            "Cápsulas derivadas da arte de conceito para montar a página "
            "em rascunho e conferir legibilidade. Não é gameplay, não é "
            "captura da build e não deve ser publicada como cápsula "
            "final. Final: captura da build em GPU real ou arte de loja "
            "declarada (docs/PAGINA-STEAM.md §5). Animais atuais "
            "temporários (dono, 2026-12-16): cápsula final com animal "
            "prova cena/legibilidade, sem anunciar a modelagem atual "
            "como arte final."
        ),
        "geradoPor": "python3 desktop/scripts/make-capsules.py",
        "capsulas": entries,
    }
    (OUT / "manifesto.json").write_text(
        json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    print("manifesto.json")


if __name__ == "__main__":
    main()
