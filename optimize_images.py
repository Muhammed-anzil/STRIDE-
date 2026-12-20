from pathlib import Path
from PIL import Image

img_dir = Path("public/img")
max_size = (1200, 1200)
pngs = sorted(img_dir.glob("*.png"))
total_before = 0
total_after = 0

for path in pngs:
    before = path.stat().st_size
    total_before += before
    out = path.with_suffix(".webp")
    with Image.open(path) as im:
        if im.mode != "RGBA":
            im = im.convert("RGBA")
        im.thumbnail(max_size, Image.Resampling.LANCZOS)
        im.save(out, "WEBP", quality=82, alpha_quality=95, method=6)
    after = out.stat().st_size
    total_after += after
    print(f"{path.name:28s} {before/1024:7.1f} KB -> {out.name:28s} {after/1024:7.1f} KB")

print(f"\nTotal: {total_before/1048576:.2f} MiB -> {total_after/1048576:.2f} MiB ({len(pngs)} files)")