"""CC0 MakeHuman assets -> one file per teacher for the renderer. Our own code."""
import numpy as np, json, base64, sys, os, glob
D=os.path.abspath("mhdata")+"/"
def obj(path,groups=None):
    v,t,f,g=[],[],[],None
    for l in open(path,encoding="utf8",errors="ignore"):
        p=l.split()
        if not p: continue
        if p[0]=="v": v.append([float(x) for x in p[1:4]])
        elif p[0]=="vt": t.append([float(x) for x in p[1:3]])
        elif p[0]=="g": g=p[1] if len(p)>1 else None
        elif p[0]=="f" and (groups is None or g in groups):
            q=[tuple(int(x)-1 if x else 0 for x in (s.split("/")+[""])[:2]) for s in p[1:]]
            for i in range(1,len(q)-1): f.append((q[0],q[i],q[i+1]))
    return np.array(v),np.array(t) if t else np.zeros((1,2)),np.array(f)
BV,BT,BF=obj(D+"b/base.obj",{"body"})
def target(v,name,w):
    for l in open(D+f"t/{name}.target"):
        p=l.split()
        if len(p)==4 and p[0][0]!="#": v[int(p[0])]+=w*np.array([float(x) for x in p[1:]])
def proxy(folder,hum):
    mh=glob.glob(D+folder+"/*.mhclo")[0]; sc={};rows=[];mode=None;dele=set();of=None;push=0
    for l in open(mh,encoding="utf8",errors="ignore"):
        p=l.split()
        if not p or p[0][0]=="#": continue
        if p[0] in("x_scale","y_scale","z_scale"): sc[p[0][0]]=(int(p[1]),int(p[2]),float(p[3]))
        elif p[0]=="obj_file": of=p[1]
        elif p[0]=="verts": mode="v"
        elif p[0]=="delete_verts": mode="d"
        elif p[0][0].isdigit():
            if mode=="v": rows.append([float(x) for x in p])
            elif mode=="d":
                i=0
                while i<len(p):
                    if i+2<len(p) and p[i+1]=="-": dele.update(range(int(p[i]),int(p[i+2])+1)); i+=3
                    else: dele.add(int(p[i])); i+=1
        else: mode=None if p[0]=="weights" else mode
    s=np.array([abs(hum[sc[a][0]]["xyz".index(a)]-hum[sc[a][1]]["xyz".index(a)])/sc[a][2] if a in sc else 1 for a in "xyz"])
    out=np.array([hum[int(r[0])] if len(r)<9 else hum[int(r[0])]*r[3]+hum[int(r[1])]*r[4]+hum[int(r[2])]*r[5]+np.array(r[6:9])*s for r in rows])
    _,t,f=obj(os.path.dirname(mh)+"/"+of); return out,t,f,dele
# what the face does when it talks: build.py cast.json talk  (faces that talk, for talk.cjs)
TALK=len(sys.argv)>2 and sys.argv[2]=="talk"
MOVES="mouth-open mouth-compression mouth-parling mouth-part-later mouth-protusion mouth-pursing mouth-retraction mouth-depression mouth-depression-retraction mouth-eversion mouth-elevation mouth-upward-retraction mouth-corner-puller eye-left-closure eye-right-closure eyebrows-left-up eyebrows-right-up eyebrows-left-inner-up eyebrows-right-inner-up".split()
def moves(h,at):
    """How far each move takes the points of a part: at(body) says where they are."""
    a=at(h); out={}
    for m in MOVES:
        g=h.copy(); target(g,m,1); d=at(g)-a; i=np.nonzero(np.abs(d).max(1)>1e-5)[0]
        if len(i): out[m]={"i":base64.b64encode(i.astype("<u4").tobytes()).decode(),"d":base64.b64encode(d[i].astype("<f4").tobytes()).decode()}
    return out
def live(p,v,f,h,at):
    """A part whose points can move: each point once, and which point every corner of a triangle is."""
    if TALK:
        e=lambda x,t:base64.b64encode(np.asarray(x).astype(t).tobytes()).decode()
        p.update(q=e(v,"<f4"),ix=e(f.reshape(-1,2)[:,0],"<u4"),moves=moves(h,at))
    return p
def pack(v,t,f):
    n=np.zeros_like(v); a,b,c=(v[f[:,i,0]] for i in range(3)); fn=np.cross(b-a,c-a)
    for i in range(3): np.add.at(n,f[:,i,0],fn)
    n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
    ix=f.reshape(-1,2); e=lambda x:base64.b64encode(x.astype("<f4").tobytes()).decode()
    return {"p":e(v[ix[:,0]]),"n":e(n[ix[:,0]]),"u":e(t[ix[:,1]])}
CAST=json.load(open(sys.argv[1]))
def tex(folder,pat="*.png"): 
    g=[x for x in glob.glob(D+folder+"/"+pat) if "normal" not in x]; return os.path.relpath(g[0],D).replace("\\","/")
import hashlib
SELF=open(__file__,"rb").read()
for k,c in CAST.items():
    key=hashlib.sha1(SELF+json.dumps({a:b for a,b in c.items() if "Tint" not in a and a not in("glasses","hairGain")},sort_keys=True).encode()).hexdigest(); kf=D+k+".key"
    if os.path.exists(kf) and open(kf).read()==key and os.path.exists(D+k+".json") and not TALK: continue
    h=BV.copy()
    for n,w in {**{f"universal-{c['sex']}-young-averagemuscle-averageweight":1,"mouth-corner-puller":.8,"eyebrows-left-up":.25,"eyebrows-right-up":.25,"eyebrows-left-inner-up":.3,"eyebrows-right-inner-up":.3,"eye-left-slit":.12,"eye-right-slit":.12},**c["targets"]}.items(): target(h,n,w)
    parts=[]; gone=set()
    for kind,fo in [("clothes","clothes/"+c["clothes"]),("hair","hair/"+c["hair"]),("brow","eyebrows/"+c["brow"]),("lash","eyelashes/"+c.get("lash","eyelashes01")),("eye","eyes/high-poly")]+([("teeth","teeth/teeth_base"),("tongue","tongue/tongue01")] if TALK else []):
        if not c.get({"clothes":"clothes","hair":"hair"}.get(kind,"brow")): continue
        v,t,f,d=proxy(fo,h)
        if kind=="clothes": gone|=d
        part={"kind":kind,"tex":tex("eyes/materials",c["eye"]+"_eye.png") if kind=="eye" else tex(fo),**pack(v,t,f)}
        parts.append(live(part,v,f,h,lambda g,fo=fo:proxy(fo,g)[0]) if kind in("brow","lash","eye","teeth","tongue") else part)
        if TALK and kind in("teeth","tongue"):
            # "low": the lower teeth and the tongue sink behind the lower lip; "show": the upper teeth come down a little
            g=h.copy(); target(g,"mouth-open",1); down=np.abs(proxy(fo,g)[0]-v).max(1)>.05
            e=lambda i,d:{"i":base64.b64encode(np.nonzero(i)[0].astype("<u4").tobytes()).decode(),"d":base64.b64encode(np.tile(d,(int(i.sum()),1)).astype("<f4").tobytes()).decode()}
            if kind=="tongue": part["moves"]["low"]=e(np.ones(len(v),bool),[0,-1.5,-.8])
            else: part["moves"].update(low=e(down,[0,-1,-.25]),show=e(~down,[0,-1,.15]))
    keep=np.array([not any(i in gone for i in tri[:,0]) for tri in BF])
    f=BF[keep] if gone else BF
    parts.insert(0,live({"kind":"skin","tex":tex("skins/"+c["skin"]),**pack(h,BT,f)},h,f,h,lambda g:g))
    J={"eyes":[((h[14598:14670].min(0)+h[14598:14670].max(0))/2).tolist(),((h[14670:14742].min(0)+h[14670:14742].max(0))/2).tolist()],"top":float(h[:13380,1].max()),"nose":h[131].tolist(),"chin":h[791].tolist()}
    json.dump({"parts":parts,"look":c,**J},open(D+k+(".talk" if TALK else "")+".json","w")); TALK or open(kf,"w").write(key); print(k,[(p["kind"],len(p["p"])//48) for p in parts],[round(x,2) for x in J["nose"]],J["top"])
