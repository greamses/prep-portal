"""Build indexed glTF props in metres with trimesh and numpy."""
from pathlib import Path
import numpy as np
import trimesh as tm
from math import sin,cos,pi

rng=np.random.default_rng(217)
scene=tm.Scene()
parts=[]
steel=(119,135,151)
edge=(221,230,232)
iron=(32,37,42)
brass=(178,96,34)
hide=(42,14,8)
oak=(78,32,11)

def finish(name):
    mesh=tm.util.concatenate(parts)
    scene.add_geometry(mesh,geom_name=name,node_name=name)
    parts.clear()

def add(m,col,pos=(0,0,0),axis='y'):
    if axis=='x':m.apply_transform(tm.transformations.rotation_matrix(-pi/2,[0,0,1]))
    if axis=='z':m.apply_transform(tm.transformations.rotation_matrix(pi/2,[1,0,0]))
    m.apply_translation(pos)
    colors=np.broadcast_to(col,(len(m.vertices),3))*rng.uniform(.7,1.12,(len(m.vertices),1))
    m.visual.vertex_colors=np.column_stack((np.clip(colors,0,255),np.full(len(colors),255))).astype('uint8')
    parts.append(m)

def loft(rows,col,pos=(0,0,0),axis='y',n=16):
    # Stations contain height, major and minor radius, and optional eccentricity.
    points=[(x*cos(2*pi*i/n)+(offset or [0])[0],y,z*sin(2*pi*i/n))
            for y,x,z,*offset in rows for i in range(n)]
    faces=[]
    for base in range(0,len(points)-n,n):
        for i in range(n):
            a,b=base+i,base+(i+1)%n
            faces.extend([(a,a+n,b),(b,a+n,b+n)])
    for i in range(1,n-1):
        k=len(points)-n
        faces.extend([(0,i,i+1),(k,k+i+1,k+i)])
    add(tm.Trimesh(points,faces,process=False),col,pos,axis)

def ring(y,r,h,col,pos=(0,0,0),axis='y',n=16):
    loft([(y-h/2,r*.89,r*.89),(y-h*.32,r,r),(y+h*.32,r,r),(y+h/2,r*.89,r*.89)],col,pos,axis,n)

def stud(pos,r,col=brass):
    add(tm.creation.icosphere(subdivisions=1,radius=r),col,pos)

# Faceted cutting edges, shoulder and recessed fuller.
profile=[(1,0),(.69,.68),(.31,1),(.19,.56),(-.19,.56),(-.31,1),(-.69,.68),(-1,0)]
profile+= [(x,-z) for x,z in profile[-2:0:-1]]
stations=[(.101,.053),(.18,.053),(.207,.045),(.72,.035),(.89,.024),(1.045,.0002)]
for i,(x,z) in enumerate(profile):
    u,v=profile[(i+1)%len(profile)]
    verts=[(a*w,y,b*w*.31) for y,w in stations for a,b in [(x,z),(u,v)]]
    faces=[f for j in range(0,len(verts)-2,2) for f in ((j,j+2,j+1),(j+1,j+2,j+3))]
    add(tm.Trimesh(verts,faces,process=False),edge if max(abs(x),abs(u))==1 else iron if z==v else steel)
finish('sabre')
for i in range(15):ring(-.125+i*.015,.028+.004*sin(pi*i/15),.015,hide,n=12)
for y in [-.14,.092]:ring(y,.037,.03,brass)
loft([(-.221,.009,.009),(-.197,.047,.034),(-.166,.042,.032),(-.151,.024,.022)],brass,n=10)
loft([(x,r,r*.85,.048*(x/.215)**2) for x,r in [(-.215,.013),(-.195,.025),(-.16,.014),(-.055,.027),(0,.052),(.055,.027),(.16,.014),(.195,.025),(.215,.013)]],brass,(0,.115,0),'x',10)
for sign in (-1,1):stud((0,.115,sign*.044),.024,(98,5,3))
finish('hilt')
loft([(.09,.03,.028),(.59,.028,.027),(.87,.038,.028)],oak)
loft([(.54,.007,.004,.245),(.635,.086,.017,.156),(.715,.18,.043,.077),(.81,.18,.048,.069),(.89,.212,.018,.046),(.92,.009,.003,.242)],steel,n=12)
for y in [.62,.84]:ring(y,.044,.032,brass)
finish('hatchet')
for y,r,h,c in [(0,.312,.043,hide),(.026,.287,.016,iron),(.039,.26,.012,hide),(.047,.129,.024,brass)]:
    ring(y,r,h,c,axis='z',n=40)
loft([(.05,.112,.112),(.092,.087,.087),(.122,.045,.045),(.13,.009,.009)],steel,axis='z',n=24)
for i in range(20):
    a=i*pi/10
    stud((.278*cos(a),.278*sin(a),.036),.012)
finish('buckler')

# Socketed spring trap and single moving rack. Retract tips below the floor.
add(tm.creation.box((2.36,.045,2.36)),iron,(0,.023,0))
for side in [-1,1]:
    for i in range(7):
        stud((side*1.115,.052,i*.34-1.02),.027,steel)
        stud((i*.34-1.02,.052,side*1.115),.027,steel)
for i in range(4):
    for j in range(4):
        p=((i-1.5)*.54,0,(j-1.5)*.54)
        for y,r,c in [(.049,.19,steel),(.057,.162,iron),(.063,.102,(3,3,4))]:
            ring(y,r,.013,c,p,n=12)
finish('sockets')
for i in range(4):
    for j in range(4):
        p=((i-1.5)*.54,-rng.uniform(0,.14),(j-1.5)*.54)
        loft([(-1.3,.06,.06),(-.43,.046,.046),(-.32,.05,.05)],iron,p,n=8)
        ring(-.34,.065,.058,brass,p,n=8)
        loft([(-.32,.046,.046),(-.29,.085,.067),(-.21,.067,.052),(0,.001,.001)],steel,p,n=6)
finish('pikes')

# Barrel lid with individual oak staves, straps and rivets.
add(tm.creation.box((1,.07,.62)),oak,(0,.058,0))
add(tm.creation.box((.91,.025,.52)),hide,(0,.176,0))
for side in [-1,1]:
    add(tm.creation.box((.055,.4,.62)),oak,(side*.473,.26,0))
    for i in range(4):
        add(tm.creation.box((.9,.098,.05)),oak,(0,.11+i*.1,side*.285))
    for x in [-.465,-.31,.31,.465]:
        add(tm.creation.box((.052,.43,.028)),iron,(x,.24,side*.315))
        for y in [.075,.416]:stud((x,y,side*.33),.014)
    ring(0,.036,.16,brass,(side*.31,.46,.31),'x',12)
add(tm.creation.box((.144,.116,.034)),brass,(0,.395,-.33))
stud((0,.394,-.35),.028,iron)
finish('coffer')
for i in range(16):
    t=pi*(i+.5)/16
    for x,width,col,radius,depth in [(0,1,oak,.296,.034)]+[(x,.058,iron,.318,.016) for x in (-.465,-.31,.31,.465)]:
        slat=tm.creation.box((width,depth,.061))
        slat.apply_transform(tm.transformations.rotation_matrix(pi/2-t,[1,0,0]))
        add(slat,col,(x,.46+radius*sin(t),radius*cos(t)))
    if i%3==1:
        for x in [-.465,-.31,.31,.465]:
            stud((x,.46+.33*sin(t),.33*cos(t)),.012)
for x in [-.47,.47]:
    points=[(x,.46,0)]+[(x,.46+.3*sin(i*pi/16),.3*cos(i*pi/16)) for i in range(17)]
    cap=tm.Trimesh(points,[(0,i+1,i) for i in range(1,17)],process=False)
    if x<0:cap.invert()
    add(cap,oak)
add(tm.creation.box((.137,.09,.04)),brass,(0,.5,-.311))
finish('lid')
for i in range(65):
    x,z=rng.uniform([-.39,-.19],[.39,.19])
    ring(.197+.048*(1-abs(x)*2)+rng.uniform(0,.023),.056,.013,brass,(x,0,z),n=10)
finish('treasure')
target=Path(__file__).resolve().parents[1]/'home/games/maze/adventure/rigs/forge.glb'
target.write_bytes(scene.export(file_type='glb',include_normals=True))
print(target.stat().st_size, 'bytes')
