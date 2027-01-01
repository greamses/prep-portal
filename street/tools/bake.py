# Path-traces the shop: one lightmap for every surface, one small panorama for reflections.
import mitsuba as mi, numpy as np, json, sys, time, os
mi.set_variant('llvm_ad_rgb'); import drjit as dr
D=sys.argv[1]; OUT=sys.argv[2]; BUDGET=float(sys.argv[3]); J=json.load(open(D+'/scene.json')); N=J['size']
lin=lambda h:[((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in (1,3,5)]
calm=lambda c:[.45*v+.55*(.3*c[0]+.6*c[1]+.1*c[2]) for v in c] # bounced light keeps a neutral white, as a camera would set it
T=mi.ScalarTransform4f; scene={'type':'scene','integrator':{'type':'path','max_depth':7}}
for m in J['meshes']:
    P=np.fromfile(f'{D}/{m}.p','<f4').reshape(-1,3); I=np.fromfile(f'{D}/{m}.i','<u4').reshape(-1,3)
    k=m; c=calm(lin(J['mats'][k][0])) if k in J['mats'] else [[.06]*3,[.22,.2,.18],[.45,.42,.38],[.6]*3][min(3,int(k[5:]))]
    f=f'{D}/{m}.ply'
    with open(f,'wb') as o:
        o.write(f'ply\nformat binary_little_endian 1.0\nelement vertex {len(P)}\nproperty float x\nproperty float y\nproperty float z\nelement face {len(I)}\nproperty list uchar uint vertex_indices\nend_header\n'.encode()); o.write(P.tobytes())
        a=np.zeros(len(I),dtype=[('n','u1'),('v','<u4',3)]); a['n']=3; a['v']=I; o.write(a.tobytes())
    scene['m_'+m]={'type':'ply','filename':f,'face_normals':True,'b':{'type':'twosided','b':{'type':'diffuse','reflectance':{'type':'rgb','value':c}}}}
solid=dict(scene)
for i,l in enumerate(J['lamps']): # soft lamps: a glowing disc, plus a beam from four points so shadows fade
    K=l.get('k',1); p=np.array(l['p']); d=np.array(l['d']); a=np.cross(d,[0,0,1]); b=np.array([0,0,1.])
    for q in range(4): o=p+(a*[1,-1,0,0][q]+b*[0,0,1,-1][q])*.05; scene[f'l{i}_{q}']={'type':'spot','to_world':T().look_at(origin=list(o),target=list(o+d),up=[0,0,1]),'intensity':{'type':'rgb','value':[K*v for v in ([2.6,2.42,2.2] if l['wall'] else [2.2,2.05,1.86])]},'cutoff_angle':50,'beam_width':14}
    scene[f'e{i}']={'type':'disk','to_world':T().look_at(origin=list(p),target=list(p+d),up=[0,0,1])@T().scale(.075),'emitter':{'type':'area','radiance':{'type':'rgb','value':[K*760,K*712,K*650]}}}
sd=np.array([-.62,.95,.5]); sd=sd/np.linalg.norm(sd)
try:
    sky={'type':'sunsky','turbidity':3.2,'albedo':.3,'sun_scale':1.,'sky_scale':1.,'to_world':T().rotate([1,0,0],-90)}
    R=np.array([[1,0,0],[0,0,-1],[0,1,0]]); sky['sun_direction']=[float(v) for v in sd]
    sky['sun_aperture']=1.2
    mi.load_dict({k:v for k,v in sky.items()})
except Exception as e:
    print('sunsky fallback:',str(e)[:300]); sky={'type':'constant','radiance':{'type':'rgb','value':[1.3,1.6,2.1]}}; scene['sun']={'type':'directional','direction':list(-sd),'irradiance':{'type':'rgb','value':[9,8,6.6]}}
# measure the sky, then set it so a sunlit pavement is about five times brighter than the shop
if sky['type']=='sunsky':
    t=mi.load_dict({'type':'scene','integrator':{'type':'path','max_depth':2},'s':sky,'g':{'type':'rectangle','to_world':T().rotate([1,0,0],-90)}}); r=mi.Ray3f(mi.Point3f(0,1,0),mi.Vector3f(0,-1,0))
    sm=mi.load_dict({'type':'independent'}); sm.seed(1,200000); L=t.integrator().sample(t,sm,dr.gather(mi.Ray3f,r,dr.zeros(mi.UInt32,200000)))[0]; E=np.array(L).mean(1)/.5*np.pi; print('sunlit ground irradiance',E); k=11/E.mean(); sky['sun_scale']=float(k); sky['sky_scale']=float(k*2.1)
# lamps and daylight are worked out one after the other and added up: far less grain than guessing between three hundred lamps and one sun
lit=mi.load_dict(scene); t0=time.time(); sc=mi.load_dict({**solid,'sky':sky}); integ=sc.integrator(); print('scene',time.time()-t0)
def srgb(x): x=np.clip(x,0,1); return np.where(x<.0031308,12.92*x,1.055*x**(1/2.4)-.055)
from PIL import Image
mode=sys.argv[4]; DOTS={w:int((np.abs(np.fromfile(f'{D}/{w}.nor','<f4').reshape(-1,3)).sum(1)>.5).sum()) for w in J['maps']}; print(DOTS,flush=True)
if mode=='map':
  for W,H in sorted(J['maps'].items(),key=lambda q:-q[1]):
    if len(sys.argv)>6 and W not in sys.argv[6].split(','): continue
    pos=np.fromfile(f'{D}/{W}.pos','<f4').reshape(-1,3); nor=np.fromfile(f'{D}/{W}.nor','<f4').reshape(-1,3); ok=np.flatnonzero(np.abs(nor).sum(1)>.5); print('dots',len(ok))
    n=nor[ok]; o=pos[ok]+n*.0025; ray=mi.Ray3f(mi.Point3f(o.T),mi.Vector3f(-n.T)); ray.maxt=mi.Float(.02); si=sc.ray_intersect(ray); hit=np.array(si.is_valid()); A=np.array(si.bsdf().eval(mi.BSDFContext(),si,mi.Vector3f(0,0,1))).T*np.pi; ray.maxt=mi.Float(1e9)
    shut=np.ones(len(ok),bool); t1=np.cross(n,np.where(np.abs(n[:,1:2])>.9,[[1.,0,0]],[[0,1.,0]])); t1/=np.maximum(np.linalg.norm(t1,axis=1,keepdims=True),1e-6); t2=np.cross(n,t1)
    for a,b in ((0,0),(1,0),(-1,0),(0,1),(0,-1)):
        d=(n+t1*a+t2*b); d/=np.linalg.norm(d,axis=1,keepdims=True); r2=mi.Ray3f(mi.Point3f(o.T),mi.Vector3f(d.astype('f4').T)); s2=sc.ray_intersect(r2); shut&=np.array(s2.is_valid())&(np.array(s2.t)<1.5)&(np.array(dr.dot(s2.n,r2.d))>0)
    print(W,'dots',len(ok),'shut in',shut.mean(),flush=True)
    if W=='home': # the house: daylight, the lamps of each room, the two by the bed and the fire are measured apart, so that each can be switched
        q=o-np.array([-15.5,0,25.5]); inn=(np.abs(q[:,0])<5.3)&(np.abs(q[:,2])<4.1)&(q[:,1]<5.68)&(q[:,1]>-.01); up=q[:,1]>2.95; hall=q[:,0]>1.85; stair=inn&(q[:,0]>4.18)
        room=[inn&(~up|stair),inn&up&~hall&(q[:,2]>-.75),inn&up&~hall&(q[:,2]<=-.75),inn&(up&hall|stair)]; own=lambda p:3 if p[1]>2.95 and p[0]+15.5>1.85 else 0 if p[1]<2.95 else 2 if p[2]-25.5<-.75 else 1
        HL=[l for l in J['lamps'] if l.get('of')=='home']; disc=lambda l:{'type':'disk','to_world':T().look_at(origin=list(l['p']),target=list(np.array(l['p'])+[0,-1,0]),up=[0,0,1])@T().scale(.13),'emitter':{'type':'area','radiance':{'type':'rgb','value':[l['k']*45]*3}}}
        with_=lambda L:mi.load_dict({**solid,**{f'z{i}':disc(l) for i,l in enumerate(L)}}); seed=int(sys.argv[5]); Au=np.maximum(A,.02)
        def trace(scn,sel,sec,cap):
            k=np.flatnonzero(sel); acc=np.zeros((len(k),3)); c=0; t0=time.time(); r=dr.gather(mi.Ray3f,ray,mi.UInt32(np.repeat(k,2).astype('u4')))
            while time.time()-t0<sec or c==0: sm=mi.load_dict({'type':'independent'}); sm.seed(seed*1000+c,len(k)*2); acc+=np.minimum(np.array(integ.sample(scn,sm,r)[0]).T,cap).reshape(-1,2,3).sum(1); c+=1
            print('dots',len(k),'paths per dot',c*2,flush=True); return k,acc/(c*2)/Au[k]*np.pi
        def keep(tag,jobs):
            E=np.zeros((len(ok),3))
            for scn,sel,sec,cap in jobs: k,e=trace(scn,sel,sec,cap); E[k]+=e
            full=np.zeros((N*H,3),'f4'); full[ok]=E; full[ok[shut]]=-1; np.save(f'{D}/home{tag}{seed}.npy',full.reshape(H,N,3))
        fire=mi.load_dict({**solid,'fire':{'type':'sphere','center':[-15.5+.95,.36,25.5+3.78],'radius':.1,'emitter':{'type':'area','radiance':{'type':'rgb','value':[200,200,200]}}}}); b=BUDGET
        keep('L',[(with_([l for l in HL if not l.get('bed') and own(l['p'])==r]),room[r],b*[.05,.017,.017,.017][r],30) for r in range(4)]); keep('B',[(with_([l for l in HL if l.get('bed')]),room[1],b*.017,30)]); keep('F',[(fire,room[0],b*.05,30)])
        keep('',[(sc,~inn,b*.12,60),(sc,inn,b*.7,60)]); continue
    S=2; idx=dr.repeat(dr.arange(mi.UInt32,len(ok)),S); R=dr.gather(mi.Ray3f,ray,idx); seed=int(sys.argv[5]); E=0; mine=BUDGET*len(ok)/sum(DOTS.values())
    for part,share in ((lit,1.),) if len(sys.argv)>7 and sys.argv[7]=='lamps' else ((sc,1.),) if W=='street' else ((sc,.6),(lit,.4)) if W=='park' else ((sc,.45),(lit,.55)):
        acc=np.zeros((len(ok),3)); c=0; t0=time.time()
        while time.time()-t0<mine*share:
            sm=mi.load_dict({'type':'independent'}); sm.seed(seed*1000+c,len(ok)*S); L=integ.sample(part,sm,R)[0]; L=np.minimum(np.array(L).T,60).reshape(-1,S,3).sum(1); acc+=L; c+=1
        G=acc/(c*S)/np.maximum(A,.02)*np.pi
        E=E+G; print('paths per dot',c*S,flush=True)
    full=np.zeros((N*H,3),'f4'); full[ok]=E; full[ok[shut]]=-1; np.save(f'{D}/{W}{seed}.npy',full.reshape(H,N,3))
else:
    cam=lambda o,t,f,w,h,s:np.array(mi.render(mi.load_dict(scene) if False else sc,sensor=mi.load_dict({'type':'perspective','fov':f,'to_world':T().look_at(origin=o,target=t,up=[0,1,0]),'film':{'type':'hdrfilm','width':w,'height':h,'pixel_format':'rgb'}}),spp=s))
    for i,(o,t,f) in enumerate([([0,1.6,6.2],[0,1.35,-2],78),([0,1.6,12.6],[0,2,7],62)]): a=cam(o,t,f,900,560,96); Image.fromarray((srgb(a/(1+a*.35)*1.15)*255).astype('uint8')).save(f'{D}/ref{i}.png')
    w,h,sp=512,256,192; rs=np.random.default_rng(3); e=np.zeros((h*w,3)) # rows run from straight up to straight down, the way three.js reads a panorama
    yy,xx=np.mgrid[0:h,0:w]
    for k in range(sp//32):
        a=((np.repeat(xx.ravel(),32)+rs.random(w*h*32))/w-.5)*2*np.pi; b=(.5-(np.repeat(yy.ravel(),32)+rs.random(w*h*32))/h)*np.pi
        r=mi.Ray3f(mi.Point3f(0,1.5,-.4),mi.Vector3f(np.stack([np.cos(b)*np.cos(a),np.sin(b),np.cos(b)*np.sin(a)]).astype('f4'))); sm=mi.load_dict({'type':'independent'}); sm.seed(k,w*h*32); e+=np.minimum(np.array(integ.sample(sc,sm,r)[0]).T,60).reshape(-1,32,3).mean(1)
    e=(e/(sp//32)).reshape(h,w,3); np.save(f'{D}/env.npy',e); Image.fromarray((srgb(e/(1+e*.35))*255).astype('uint8')).save(f'{D}/env.png'); print('env',e.mean((0,1)),np.percentile(e,[50,90,99,99.9]))
