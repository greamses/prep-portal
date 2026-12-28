"""f-<name>.png (13 turned pictures side by side) -> faces/<name>.webp and <name>-turn.webp"""
import json, sys
from PIL import Image
OUT, F = sys.argv[1], 128
for k in json.load(open("cast.json")):
    a = Image.open(f"f-{k}.png").convert("RGBa"); s = a.height; n = a.width // s
    strip = Image.new("RGBa", (F * n, F))
    for i in range(n): strip.paste(a.crop((i * s, 0, i * s + s, s)).resize((F, F), Image.LANCZOS), (i * F, 0))
    strip = strip.convert("RGBA"); strip.save(f"{OUT}/{k}-turn.webp", quality=72, method=6, alpha_quality=80)
    m = n // 2; strip.crop((F * m, 0, F * m + F, F)).save(f"{OUT}/{k}.webp", quality=84, method=6)
