"""Retarget Carnegie Mellon motion 02_07 (cgspeed BVH) to the maze rig.
Boxing: data/014/14_01.bvh in the same repository.
Source: https://mocap.cs.cmu.edu/ (NSF Grant #0196217).
BVH: https://github.com/una-dinosauria/cmu-mocap/blob/master/data/002/02_07.bvh
"""
import sys,json,struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R

boxing=Path(sys.argv[1]).stem=="14_01"
src=Path(sys.argv[1]).read_text()
header,frames=src.split('MOTION')
data=np.array([np.fromstring(row,sep=' ') for row in frames.strip().splitlines()[2:] if row.strip()])
stack=[]
pos,orient={},{}
column=3
for line in header.splitlines():
    w=line.split()
    if not w:continue
    if w[0] in ('ROOT','JOINT','End'):
        stack.append(w[1])
    if w[0]=='}':stack.pop()
    if w[0]=='OFFSET':offset=np.array(w[1:],float)
    if w[0]=='CHANNELS':
        joint=stack[-1]
        q=R.from_euler('ZYX',data[:,column:column+3],degrees=True)
        column+=3
        if len(stack)>1:
            parent=stack[-2]
            pos[joint]=pos[parent]+orient[parent].apply(offset)
            orient[joint]=orient[parent]*q
        else:
            pos[joint]=data[:,:3]
            orient[joint]=q

# Reconstruct global rotations, compensate for the BVH leg splay, then
# express the result in the local rest axes of the shipped Mixamo skeleton.
folder=Path(__file__).resolve().parents[1]/"home/games/maze/adventure/rigs"
buf=(folder/("guide.glb" if boxing else "runner.glb")).read_bytes()
nodes=json.loads(buf[20:20+struct.unpack_from("<I",buf,12)[0]])["nodes"]
parents={c:i for i,node in enumerate(nodes) for c in node.get("children",[])}
def rest(i):
    q=R.from_quat(nodes[i].get("rotation",[0,0,0,1]))
    return rest(parents[i])*q if i in parents else q
mapping={"Spine":"LowerBack","Spine1":"Spine","Spine2":"Spine1","Neck":"Neck1"}
bones={}
for i in reversed(range(len(nodes))):
    name=nodes[i]["name"].split(":")[-1]
    if name=="Armature":
        bones[i]=rest(i)
        continue
    source=mapping.get(name,name)
    if source not in orient or "Hand" in name and not name.endswith("Hand"):continue
    correction=R.identity()
    if name.endswith(("Leg","Foot","ToeBase")):
        correction=R.from_euler("z",20 if name.startswith("Left") else -20,degrees=True)
    bones[i]=orient[source]*correction*rest(i)
if boxing:
    # Turn the performer toward the target along the recorded punching line.
    facing=R.from_euler("y",41,degrees=True)
    for i in bones:
        if i in parents:bones[i]=facing*bones[i]
tracks={}
for i in bones:
    if i not in parents:continue
    name=nodes[i]["name"].split(":")[-1]
    tracks[name]=(bones[parents[i]].inv()*bones[i]).as_quat()

if boxing:
    clips=[]
    for start,impact,end in [(263,291,319),(310,338,366),(1319,1359,1399)]:
        values=np.column_stack([q[start:end+1:4] for q in tracks.values()])
        clips.append({"impact":.5,"frames":np.rint(values*32767).astype(int).tolist()})
    (folder/"boxing.json").write_text(json.dumps({"bones":list(tracks),"clips":clips},separators=(",",":")))
    sys.exit()

# Hands, sword and body use the same sample clock. The line between
# the wrists gives the axis of the two-handed grip in the source take.
direction=pos["LeftHand"]-pos["RightHand"]
direction[:,0]*=-1
direction/=np.linalg.norm(direction,axis=1)[:,None]
clips=[]
for start,impact,end in [(819,877,935),(1050,1107,1164),(92,160,228)]:
    ids=np.arange(start,end+1,4)
    # Calibrate the grip axis at contact, retaining the recorded angular speed.
    centre=direction[impact]
    axis=np.cross(centre,[0,0,1])
    align=R.from_rotvec(axis/np.linalg.norm(axis)*np.arccos(centre[2]))
    edge=align.apply(direction[ids])
    values=np.column_stack([q[ids] for q in tracks.values()]+[edge])
    clips.append({"impact":(impact-start)/(end-start),"frames":np.rint(values*32767).astype(int).tolist()})
(folder/"swordplay.json").write_text(json.dumps({"bones":list(tracks),"clips":clips},separators=(",",":")))
