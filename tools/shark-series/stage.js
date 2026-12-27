// The set for episodes 6 to 10: the bigger cage with a door on each side.
const CS=1.3,GX=.91; // cage scale, how far each door is from the middle
const LID=l=>[[0,0,0,0],[0,0,0,0],[0,0,0,l],[0,0,0,0]];
// room(place, tilt, right door, left door, orca) : objects and extras for ALL
const RM=(c,tilt,or=NO)=>PQ({cage:2.2,cs:[c[0],c[1],0,tilt]},or,14);
const RX=(g,g2,x={})=>({gate:g,room:[g2||0,CS,0,0],bub:1,...x});
const SHK=(p,yaw,ph,am,jaw,roll,pitch,cage=0,cs=[0,0,0,0],or=NO)=>{const q=PP({s:SH(p,yaw,ph,am,jaw,roll,pitch),cage,cs});return[...q,...or]}; // shark, with cage and orca
// shark with the whole cage in the picture
const SRM=(sh,c,tilt,or=NO)=>{const q=PP({s:sh,cage:2.2,cs:[c[0],c[1],0,tilt]});q[2]=[sh[2],2.2,14,1];return[...q,...or]};
const HP=u=>{const sl=.17*E(.55,1,u),an=-.95+1.7*E(0,.5,u);return[-.116-sl,Math.sin(an)*.09-.010,.045+Math.cos(an)*.068,-1]};
const DH=(a,y=-.165)=>[.95-.778*Math.cos(a),y,.778*Math.sin(a),1]; // a hand on the door's own bar in the close-up latch
// Maya leaning out of the right door of a cage at c, reaching down by r (0..1)
const LEAN=(c,r,y=0)=>({maya:[c[0]+mix(.25,.72,r),c[1]+mix(.12,-.12,r)+y,0,-1.5],mp:[mix(.25,1.30,r),1,.3]});
