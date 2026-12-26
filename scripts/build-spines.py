"""Bake jacket-derived binding art. Run from the repo root with Pillow and Windows fonts."""
from pathlib import Path
from io import BytesIO
import hashlib
import json
import colorsys
import textwrap
from PIL import Image, ImageDraw, ImageFont

public = Path("frontend/public")
manifest = Path("frontend/src/shared/jackets.json")
jackets = json.loads(manifest.read_text(encoding="utf-8"))
out = public / "bindings"
out.mkdir(exist_ok=True)
fonts = Path("C:/Windows/Fonts")
# Hand-set the display shelf and frequently read titles. Widths are visual.
directed = {
    "Shoe Dog": ("#c63b2d", "#fff4dc", "#291d19", "ARIALNBI", 29),
    "Atomic Habits": ("#f4ebd7", "#755321", "#b48b4b", "georgiab", 25),
    "A Brief History of Time": ("#102b3b", "#f4f0df", "#799fad", "ARIALNB", 22),
    "Meditations": ("#211f21", "#eeebe2", "#b12628", "georgia", 23),
    "Deep Work": ("#f2be25", "#252323", "#a53e30", "impact", 26),
    "The Daily Laws": ("#30316a", "#f2df96", "#eee6cf", "palab", 35),
    "100M Offers": ("#512279", "#fff5de", "#edbb42", "impact", 24),
    "The Millionaire Fastlane": ("#16223a", "#fff4d8", "#b79b55", "ARIALNBI", 34),
    "The Startup of You": ("#eeeae0", "#2d3439", "#4491a3", "bahnschrift", 22),
    "The Lessons of History": ("#171718", "#74c9e8", "#efc36a", "georgiab", 12),
}

# Simon & Schuster's matching Story of Civilization jackets use numbered roundels.
volumes = {
    "9781451646689": "I", "9781451647587": "II", "9781451647600": "III",
    "9781451647617": "IV", "9781451647624": "V", "9781451647631": "VI",
    "9781451647648": "VII", "9781451647655": "VIII", "9781451647662": "IX",
    "9781451647679": "X", "9781451647686": "XI",
}

def luminance(rgb):
    vals = [(x / 255 / 12.92 if x < 11 else ((x / 255 + .055) / 1.055) ** 2.4) for x in rgb]
    return sum(v * w for v, w in zip(vals, (.2126, .7152, .0722)))

def palette(image):
    reduced = image.resize((70, 100)).quantize(10).convert("RGB")
    colors = [color for count, color in sorted(reduced.getcolors(), reverse=True)]
    base = colors[0]
    l = luminance(base)
    contrast = lambda c: (max(l, luminance(c)) + .05) / (min(l, luminance(c)) + .05)
    ink = next((c for c in colors[1:] if contrast(c) >= 4.5), max([(252,249,240),(21,18,16)],key=contrast))
    accent = max(colors, key=lambda c: colorsys.rgb_to_hsv(*[v/255 for v in c])[1] * min(contrast(c),4))
    return base, ink, accent

def fitted(text, font, size, max_width):
    while size > 11:
        f = ImageFont.truetype(str(fonts / (font + ".ttf")), size)
        if f.getlength(text) <= max_width: return f
        size -= 1
    return ImageFont.truetype(str(fonts / (font + ".ttf")), size)

for key, jacket in jackets.items():
    title, author = key.split("|", 1)
    cover = Image.open(public / jacket["file"][1:]).convert("RGB")
    seed = int(hashlib.sha256(jacket["file"].encode()).hexdigest()[:8],16)
    base, ink, accent = palette(cover)
    font = ("georgiab","ARIALNB","bahnschrift","palab","impact","georgiai")[seed % 6]
    depth = 20 + seed % 16
    if title in directed: base, ink, accent, font, depth = directed[title]
    volume = volumes.get(Path(jacket["file"]).stem.split("-")[0])
    if volume:
        base, ink, font = jacket["cloth"], "#121012", "georgiab"
        accent = ink
    # The shelf derives physical thickness from page count and height from
    # the edition scale. Typeset at that aspect ratio before mapping the
    # finished binding edge-to-edge onto its 3D face.
    depth = jacket.get("depth", depth)
    pages = jacket.get("pages")
    thickness = min(62, max(10, int(5 + pages * .057 + .5))) if pages else depth
    w = 760
    h = round(w * thickness / (190 * jacket.get("heightScale", 1)))
    art = Image.new("RGB",(w,h),base)
    draw = ImageDraw.Draw(art)
    # Two small foil rules finish the foot without printing a cropped jacket fragment.
    cap = 126 if volume else 24 + seed % 23
    margin = max(5, round(h * .12))
    draw.line((w-cap, margin, w-cap, h-margin), fill=ink, width=2)
    draw.line((w-cap+6, margin, w-cap+6, h-margin), fill=accent, width=3)
    if volume:
        center = (w - 58, h // 2)
        draw.ellipse((w - 104, center[1] - 46, w - 12, center[1] + 46), fill=ink)
        draw.text(center, volume, fill="#fff6df", font=fitted(volume, "georgia", 43, 75), anchor="mm")
        draw.rectangle((0, 0, 8, h), fill=ink)
    elif seed % 3 == 0:
        draw.rectangle((0,0,9,h),fill=accent)
    elif seed % 3 == 1:
        draw.line((18,10,w-cap-18,10),fill=accent,width=2)
    label = title.upper() if font in ("impact","ARIALNB","ARIALNBI") else title
    lines = textwrap.wrap(label, width=36,break_long_words=False) if len(label)>42 else [label]
    text = "\n".join(lines)
    fs = min(68, int(h*.54)) if len(lines)==1 else min(38,int(h*.34))
    # Fit every line, including italic overhang and multi-line descenders.
    while True:
        f = ImageFont.truetype(str(fonts / (font + ".ttf")), fs)
        bounds = draw.multiline_textbbox((20, h*.39), text, font=f, anchor="lm", spacing=0)
        if bounds[0] >= 8 and bounds[1] >= 3 and bounds[2] <= w-cap-12 and bounds[3] <= h*.70:
            break
        fs -= 1
        if fs < 8:
            raise ValueError(f"Title does not fit: {title}")
    draw.multiline_text((20,h*.39),text,fill=ink,font=f,anchor="lm",spacing=0)
    by = author.upper()
    draw.text((22,h*.83),by,fill=ink,font=fitted(by,"ARIALNB",min(21,int(h*.20)),w-cap-48),anchor="lm")
    data = BytesIO()
    art.transpose(Image.Transpose.ROTATE_270).save(data,"WEBP",quality=94,method=6)
    raw = data.getvalue()
    filename = hashlib.sha256(raw).hexdigest()[:16]+".webp"
    (out/filename).write_bytes(raw)
    jacket.update(spine="/bindings/"+filename, depth=depth)
manifest.write_text(json.dumps(jackets,indent=2,sort_keys=True,ensure_ascii=False)+"\n",encoding="utf-8")
