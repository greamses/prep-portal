/* =========================================================================
   SANTA, ONE EQUATION AT A TIME
   -------------------------------------------------------------------------
   The equations follow TheMathFlow's 3D graphing-calculator Santa, read off
   the video and rebuilt for our own grapher.

   Each step either adds a row or rewrites one:
     [id, text, colour?, before?]   a new row (colour = how to paint it,
                                    before = id of the row to insert above)
     { set: id, src?, color? }      edit a row that already exists
     { say, view }                  caption + camera for the next stretch
   view: [target x,y,z, distance, turn, tilt]
========================================================================= */
export const CREDIT = "Santa design after TheMathFlow";

export const SANTA = [
  { say: "Start with a ball", view: [0, 0, 2.4, 9.5, -0.25, 0.22], box: [2.6, 4.6] },
  ["s", "s(u,v) = (cos(2piu) sin(piv), sin(2piu) sin(piv), cos(piv))"],
  ["N", "N(p) = (0,0,2.5) + p"],
  ["head", "N(1.3s(u,v))"],

  { say: "T is a half-turn. It tips the ball so its poles sit front to back" },
  ["T", "T(p,b) = (2p*b)/(b*b) b - p", null, "N"],
  ["B", "B(u,v) = e^(-20(sin(piv)-0.52)^2) e^(-10.4sin(piv) sin(2piu)^2)", null, "head"],
  { set: "head", src: "N((1.28+0.16sqrt(B(u,v))-0.7v^3) T(s(u,v),(0,-1,1)))" },
  ["Cskin", "C_skin = hsv(26-24B(u,v), {v<0.6: 0.35+0.2B(u,v), 0}, 0.95-0.2v)", null, "head"],
  { set: "head", color: "C_skin" },

  { say: "A list makes copies: three small balls become a nose" },
  ["k", "k = 0"],
  ["nose", "N((0.18k,-1.46+0.1|k|,-0.06-0.05|k|)+(0.3-0.13|k|)s(u,v))"],
  { set: "k", src: "k = [-1...1]" },
  ["Cnose", "C_nose = hsv(20,0.4,0.87)", null, "nose"],
  { set: "nose", color: "C_nose" },

  { say: "Mirror one ear with m = −1 and 1" },
  ["m", "m = 1"],
  ["O", "O(c,d,u,v) = cs(u,0.5)+ds(u,2v)"],
  ["ear", "N((1.42m,-0.1,-0.13)+T(O(0.2,0.19,u,v),(0.7m,-0.5,1)))", "C_nose"],
  { set: "m", src: "m = [-1,1]" },

  { say: "K is a bendy tube. L makes it taper like a strand of hair" },
  ["J", "J(d,u) = T(s(u,0.5), d-(0,0,|d|))"],
  ["K", "K(a,b,d,r,u,v) = a+bv+dv^2+rJ(b+2dv,u)"],
  ["L", "L(a,b,d,c,u,v) = K(a,b,d,c sqrt(v)(1-v)(1+0.08cos(12piu)),u,v)"],
  ["Cblack", "C_black = hsv(207,0.42,0.17)"],
  ["eyes", "N(L((0.74m,-1.13,0.28),(-0.54m,0.45,1.25),(0,-0.6,-1.2),0.16,u,v))", "C_black"],
  ["l", "l = [-1,-0.95,0.95,1]"],
  ["lash", "N(L((0.72l,-1.13,1.3-|l|),(0.25l,0.2,2-2|l|),(0,0.1,0.1),0.06,u,v))", "C_black"],
  ["brow", "N(L((0.18m,-0.98,0.8),(0.75m,0.3,0.4),(0,0.05,-0.65),0.55,u,v))"],
  ["E", "E(g) = hsv(205,0.02+0.16g,1-0.24g)", null, "brow"],
  ["Chair", "C_hair = E(0.6(1-|cos(6piu)|)^2+0.4(1-v)^3)", null, "brow"],
  { set: "brow", color: "C_hair" },
  ["j", "j(u,v) = 0.2v+0.25e^(-60(p.x^2-0.15)^2) e^(-12(p.y+0.6)^2) with p = s(u,v)", null, "Cskin"],
  { set: "Cskin", src: "C_skin = hsv(26-24B(u,v), {v<0.6: 0.35+0.2B(u,v), 0}, 0.95-j(u,v))" },

  { say: "A laughing mouth: colour bands draw the teeth" },
  ["mouth", "N((0,-1.35,-0.86)+0.4s(u,v))"],
  ["Cmouth", "C_mouth = hsv(3, {v<0.46: 0, 0.7}, {v<0.46: 1, v<0.56: 0.22, 0.85})", null, "mouth"],
  { set: "mouth", color: "C_mouth" },
  ["Cred", "C_red = hsv(1,0.78,0.73)"],
  ["lip", "N((0,-1.52,-0.88)+T(O(0.32,0.08,u,v),(0,-1,1)))", "C_red"],

  { say: "The same strand, stretched into a moustache and copied into a beard", view: [0, 0, 1.9, 10.5, 0.2, 0.16] },
  ["tache", "N(L((-0.1m,-1.5,-0.3),(1.65m,-0.2,-1.2),(0,0.5,1.6),0.85,u,v))", "C_hair"],
  ["w", "w = 0"],
  ["Z", "Z(v) = (0.1sin(7v+6w),0,0)"],
  ["back", "N(L(p,0.6p-(0,0,1.6),0p,0.8,u,v)+Z(v)) with p = s([0...18]/36,0.5)", "C_hair"],
  ["P", "P(a) = (1.2sin(a),-0.95cos(a),0.6a^2-0.75)"],
  ["Q", "Q(a) = (1.55sin(a),-0.8cos(a),0.1a^2-1.6)"],
  ["S", "S(a) = (-0.95sin(a),0.5,-0.1)"],
  ["beard", "N(L(P(w),Q(w),S(w),1.1cos(0.95w),u,v)+Z(v))", "C_hair"],
  { set: "w", src: "w = [-1.35,-1.2...1.35]" },
  ["beard2", "N(L(0.95P(w)-(0,0.3,0.45),0.6Q(w),0.6S(w),0.6,u,v)+Z(v))", "C_hair"],

  { say: "Fur is a ring with ripples: smooth first, then ruffled", view: [0.3, 0, 2.6, 11.5, -0.1, 0.2] },
  ["q", "q = 1"],
  ["f", "f(u,v) = 1"],
  ["U", "U(u,v) = qu"],
  ["V", "V(u,v) = qv"],
  ["F", "F(c,d,w,n,u,v) = O(c,d(0.8+0.2f(u,v)),w(n+U(u,v)),V(u,v))"],
  ["fur", "N((0,0.38,0.48)+T(F(1.4,0.47,1/6,[0...5],u,v),(0.06,0.41,1)))"],
  { set: "f", src: "f(u,v) = 1-(1-|sin(13piqu) sin(2piqv)|)^2" },
  ["Cfur", "C_fur = E(0.5(1-f(u,v))^2)", null, "fur"],
  { set: "fur", color: "C_fur" },
  { set: "U", src: "U(u,v) = qu+0.04sin(8piqv+4piqu)" },
  { set: "V", src: "V(u,v) = qv+0.1+0.04sin(6piqu)+0.1(|cos(13piqu)|-1)cos(2piqv)" },

  { say: "A hat that flops along a curve" , view: [0.5, 0, 2.8, 12.5, -0.3, 0.2] },
  ["H", "H(v) = (2.9v^1.2, 0.3+1.2v-1.2v^2, 0.7+0.6cos(4.7v-1.8))"],
  ["I", "I(v) = (9v, 2.6-2.6v, 2.8sin(1.8-4.7v))"],
  ["G", "G(n,u) = (1-|sin(npiqu)|)^4"],
  ["D", "D(v) = 0.17+0.85(1-v)+0.55(1-v)^4"],
  ["Chat", "C_hat = hsv(1,0.8,0.74-0.2vG(3,u))"],
  ["hat", "N(H(v)+D(v)(1-0.2vG(3,u)) J(I(v),qu+0.4v+0.2))", "C_hat"],
  ["pom", "N(H(1)+(0.2,0,0)+T(F(0.1,0.5,1/2,m/2,u,v),(1,0.6,0.2)))", "C_fur"],

  { say: "Everything sits inside N, so one edit lifts the whole head and makes it nod", view: [0, 0, 4.9, 24, -0.1, 0.14], box: [5.4, 10.4] },
  { set: "N", src: "N(p) = (0.4,-0.7,7.6) + p" },
  ["time", "t_ime = 0", null, "N"],
  { set: "N", src: "N(p) = (0.4,-0.7,7.6) + T(T(p,(0,0,1)),(3+sin(2t_ime),3,50))" },

  { say: "R(h) is the outline of his coat. Spin it round to get the body" },
  ["R", "R(h) = 0.76sqrt(9-(h-4)^2)"],
  ["A", "A(d,a,h) = ((R(h)+d)sin(a),-(R(h)+d)cos(a),h)"],
  ["coat", "A(0,2piu,2.7+4.3v)", "C_red"],
  { set: "R", src: "R(h) = 0.76sqrt(9-(h-4)^2)-0.2e^(-40(h-4.1)^4)" },
  { set: "coat", src: "A(0.09cos(24piu)e^(-9(4.3v-1.4)^2),2piu,2.7+4.3v)" },
  ["hem", "(p.x,p.y,p.z+3+(0.4-p.z)/(1.1+16p.x^2)) with p = F(2.2,0.4,1/8,[0...7],u,v)", "C_fur"],
  ["trim", "A(0.7p.x,p.z,[3.2,4.5]+1.3U(u,v)) with p = F(0,0.2,0,0,u,v)", "C_fur"],

  { say: "Belt, loops and a gold buckle" },
  ["Cbelt", "C_belt = hsv(207,0.42,{|2v-1|>0.8: 0.38, 0.28})"],
  ["belt", "A(0.2-0.2(2v-1)^12,2piu,3.65+0.9v)", "C_belt"],
  ["loops", "A(0.25(1-(2u-1)^8-(2v-1)^8),[-2.2,-0.8,0.6,2]+0.2u,3.6+v)", "C_red"],
  ["holes", "A(0.21,0.5l^9+0.04vcos(2piu),4.1+0.09vsin(2piu))", "C_black"],
  ["X", "X(n,p) = p(|p.x|^n+|p.y|^n+|p.z|^n)^(-1/n)"],
  ["Cgold", "C_gold = hsv(36,0.72,0.9)"],
  ["buckle", "(0,-2.35,4.1)+T(0.46X(8,s(u,0.5))+0.1s(u,2v),(0,1,1))", "C_gold"],
  ["M", "M(a,b,d,c,u,v) = K(a,b,d,c sqrt(1-cos(piv)^6),u,(1-cos(piv))/2)"],
  ["prong", "M((0.42m,-2.42,4.1),(-0.2m,0,0),(0,0,0),0.05,u,v)", "C_gold"],

  { say: "Trousers and boots, mirrored with m", view: [0, 0, 4.4, 24, 0.25, 0.12] },
  ["W", "W(u,v) = 0.6+0.03sin(9piv+3cos(2piu))"],
  ["legs", "(m,0,1.2+2v)+(W(u,v)+0.4sin(2.2v))s(u,0.5)", "C_red"],
  ["cuffs", "([-1,-1,1,1],0,1.5)+F(0.55,0.35,1/2,[0,1,0,1],u,v)", "C_fur"],
  ["Boot", "B_oot(c,u,v) = M((0.9m,0,1.6),(-0.4m,1.8,-3.4),(1.3m,-3,2.2),c,u,v)"],
  ["boots", "(p.x,p.y,max(p.z,0.1)) with p = B_oot(0.45+0.03cos(25v),u,v)", "C_black"],
  ["Flat", "F_lat(p) = (p.x,p.y,0.1+0.8p.z/sqrt(1+64p.z^2))"],
  ["soles", "F_lat(M((1.8m,-1.2,0),(-0.9m,1.6,0),(0,0,0),0.48,u,v))", "C_black"],

  { say: "One arm waves, the other holds on", view: [0, 0, 5, 24, 0.2, 0.14] },
  ["armL", "M((-3.05,-0.4,6.1),(-0.1,0.2,-3.2),(1.75,0.3,2.7),W(u,v),u,v)", "C_red"],
  ["Arm", "A_rm(p) = (-3.15,-0.4,6.15)+T(T(p,(0,0,1)),(-1,0,6))"],
  ["cuffL", "A_rm(F(0.42,0.38,1/2,m/2,u,v))", "C_fur"],
  ["mitt", "A_rm((0.55p.x(1+0.18p.z),0.36p.y,0.78p.z+0.9)) with p = s(u,v)", "C_red"],
  ["thumb", "A_rm(M((0.2,0,0.3),(1,-0.05,0.2),(-0.2,0,0.6),0.27-0.06v,u,v))", "C_red"],
  ["armR", "M((1.4,0.2,5.5),(2.9,-0.6,-0.9),(-1.9,-1.7,0.3),1.1W(u,v),u,v)", "C_red"],
  ["cuffR", "(2.4,-2.1,4.95)+T(F(0.42,0.4,1/2,m/2,u,v),(-3,-7,9))", "C_fur"],
  ["fist", "(2,-2.8,5.1)+(0.6+0.01(1-p.x)^2 cos(13p.z))p with p = X(3,s(u,v))", "C_red"],

  { say: "A sack with pleats, pinched and folded", view: [0.4, 0, 4.8, 25, 0.45, 0.16] },
  ["Sag", "S_ag(u,v) = -0.2v^(2(1.5+sin(6piqu))) G(13,u)-0.07v^4 G(26,u)"],
  ["Sack", "S_ack(u,v) = 1.3+0.75sin(piv^0.7)+0.5(1-v)^6 G(2,u)+S_ag(u,v)"],
  ["Csack", "C_sack = hsv(31,0.5,0.76+S_ag(u,v))"],
  ["sack", "(2.85,2.75,4v)+S_ack(u,v)T(s(qu+0.05sin(5v),0.5),(v,-v,6))", "C_sack"],
  ["Cbrown", "C_brown = hsv(31,0.5,0.75)"],
  ["Rim", "R_im(p) = (1-0.15p.z)(p.x,p.y,1.8p.z)"],
  ["rim", "(2.95,2.8,3.9)+T(R_im(O(1.45-0.1G(13,u),0.3,qu,v)),(1,-1,6))", "C_brown"],
  ["Cdark", "C_dark = hsv(25,0.5,0.25)"],
  ["hole", "(2.95,2.8,4.1)+1.35vT(s(u,0.5),(1,-1,6))", "C_dark"],
  ["strap", "M((2,-2.7,5),(2.4,5.3,6),(-2,0,-7),0.3+0.4v-0.1G(6,u),qu,v)", "C_brown"],
  ["tail", "(1.7-0.5v,-3,5-1.4v)+(0.15+0.3v)(1+0.4|sin(6piqu)|)s(qu,0.5)", "C_brown"],

  { say: "Fill it with presents: boxes are balls with a big power" },
  ["Y", "Y(p) = ([3.1,4.1,3.4],[3.2,2.85,1.8],[4.6,4.6,4.3])+0.44T(p,(k,1,5))"],
  ["Cgift", "C_gift = hsv([265,28,200],[0.4,0.7,0.65],0.8)"],
  ["gifts", "Y(X(8,s(u,v)))", "C_gift"],
  ["rib1", "Y(1.02T(X(8,s(u,0.5))+(0,0,0.4v-0.2),(1,0,1)))", "C_gold"],
  ["rib2", "Y(1.02T(X(8,s(u,0.5))+(0,0,0.4v-0.2),(0,1,1)))", "C_gold"],
  ["bow", "Y((0,0,1+0.4v)+0.75|cos(4piu)|s(u,0.5))", "C_gold"],
  ["Cball", "C_ball = hsv([200,42,350],[0.7,0.65,0.75],0.85)"],
  ["balls", "([3.6,3.3,4],[2.9,2.5,2.3],[5.4,4.95,4])+[0.34,0.34,0.27]s(u,v)", "C_ball"],
  ["h", "h(t) = (16sin(t)^3,0,13cos(t)-5cos(2t)-2cos(3t)-cos(4t))"],
  ["Cheart", "C_heart = hsv(312,0.45,0.75)"],
  ["heart", "(4.25,3.6,5.48)+T(0.04h(2piu)sin(piv)+(0,0.3cos(piv),0),(0,1,6))", "C_heart"],
  ["Ccane", "C_cane = hsv(355,{sin(2pi(6v+u))>0: 0.8, 0},0.95)"],
  ["cane", "M((3.7,3.35,4),(1.3,2,5.2),(-0.2,-0.6,-4),0.11,u,v)", "C_cane"],

  { say: "Holly, berries and a star that twinkles with time" },
  ["Leaf", "L_eaf(u,v) = (p,|p|/2,1.4u) with p = (v-0.5)sin(piu)(1-0.6|sin(4piu)|)"],
  ["Cgreen", "C_green = hsv(110,0.5,0.6-0.1G(4,u-0.5|v-0.5|))"],
  ["holly", "(3.4,3.15,5.6)+T(L_eaf(u,v),([-0.85,-0.1,0.42],[0.05,0.1,0.2],1))", "C_green"],
  ["berry", "([3.1,2.8,2.95],[2.8,2.9,2.8],[5.4,5.4,5.15])+0.15s(u,v)", "C_red"],
  ["Cstar", "C_star = hsv(38,{v(1+|2u-1|)<0.65+0.1sin(3t_ime): 0.1, 0.72},0.95)"],
  ["star", "(-2.7,0.2v,8.7)+vT((0.34u-0.17,0,1-0.6|2u-1|),s(0,[1...8]/8))", "C_star"],
  ["string", "(-2.7,0.2,9.6+0.4v)+0.02s(u,0.5)", "C_gold"],
  { say: "Merry Christmas! Now drag him round", view: [0.4, 0, 4.9, 24.5, 0.42, 0.15] },
];

/* The finished list of rows, with every edit already applied. */
export function finished(steps = SANTA) {
  const rows = [];
  for (const s of steps) {
    if (Array.isArray(s)) {
      const r = { id: s[0], src: s[1], color: s[2] || "" };
      const at = s[3] ? rows.findIndex((x) => x.id === s[3]) : rows.length;
      rows.splice(at, 0, r);
    } else if (s.set) {
      const r = rows.find((x) => x.id === s.set);
      if (s.src) r.src = s.src;
      if (s.color) r.color = s.color;
    }
  }
  return rows;
}
