import glob,os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
def go(f):
    o=f.replace("mhdata","mhsmall"); 
    if os.path.exists(o): return
    a=Image.open(f); os.makedirs(os.path.dirname(o),exist_ok=True)
    m=1024 if "skins" in f else 512 if "clothes" in f else 1024
    if a.mode=="P": a=a.convert("RGBA")
    if max(a.size)>m: a=a.resize((a.width*m//max(a.size),a.height*m//max(a.size)),Image.LANCZOS)
    a.save(o)
fs=[f for f in glob.glob("mhdata/**/*.png",recursive=True) if "normal" not in f and "glasses" not in f]
list(ThreadPoolExecutor(2).map(go,fs)); print(len(fs))
