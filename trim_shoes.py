from pathlib import Path
from PIL import Image

img_dir = Path("public/img")
for path in sorted(img_dir.glob("*.png")):
    with Image.open(path) as im:
        rgba = im.convert("RGBA")
        bbox = rgba.convert("RGBa").getbbox()
        if not bbox:
            continue
        cropped = rgba.crop(bbox)
        pad = max(12, int(max(cropped.size) * 0.03))
        canvas = Image.new("RGBA", (cropped.width + pad * 2, cropped.height + pad * 2), (0, 0, 0, 0))
        canvas.paste(cropped, (pad, pad))
        canvas.save(path)
        print(f"{path.name:28s} {rgba.size} -> {canvas.size}")