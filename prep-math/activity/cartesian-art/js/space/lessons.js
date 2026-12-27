import { fir } from "./fir.js";
import { realistic } from "./realistic.js";
import { jellyfish } from "./jellyfish.js";
import { peacock } from "./peacock.js";
import { butterfly, drum, pineapple, rose, shell } from "./still-life.js";
import { balloon, clownfish, cupcake, lamp, parasol } from "./carnival.js";
import { dahlia, hibiscus, lotus, orchid, tulips } from "./garden.js";
import { daffodils, flamelily, frangipani, morningglory, passionflower, strelitzia } from "./bouquet.js";
import { crane, flamingo, hummingbird, owl, toucan } from "./aviary.js";
import { elephant, giraffe, lion, panda, treefrog, zebra } from "./savanna.js";
import { candelabra, crystal, glassgarden } from "./chandeliers.js";
import { manta, octopus, seahorse, turtle, whale } from "./reef.js";
import { eye } from "./eye.js";
import { heart } from "./heart.js";
import { kidney } from "./kidney.js";
import { lungs } from "./lungs.js";
import { ear } from "./ear.js";
import { gut } from "./gut.js";
import { cell, plant, tooth, volcano, earth } from "./cutaways.js";
import { carousel, danfo, gumballs, planets, xylophone } from "./playthings.js";
import { chameleon, ferris, fruit, macaw, tops } from "./fairground.js";
import { watch } from "./watch.js";

// Every lesson uses exactly the same editable patches and transforms as a new drawing.
// Coordinates have z up. Surface angles are radians, pose controls are degrees.
export const cone = "F(u,v) = ((1-v) cos(u), (1-v) sin(u), 2v)";
const sphere = "(cos(u) sin(pi v), sin(u) sin(pi v), -cos(pi v))";
const cylinder = "(cos(u), sin(u), v)";
const box = "(B(cos(u)) B(sin(pi v)), B(sin(u)) B(sin(pi v)), -B(cos(pi v)))";
const boxFunction = "B(q) = sign(q) abs(q)^0.22";
const gold = "#f9b52c",
  red = "#ca263e";
const shiny = { metal: 0.78, rough: 0.18 };
const part = (id, name, stage, eq, color, move, scale, more = {}) => ({
  id,
  name,
  stage,
  eq,
  color,
  ...(move && { move }),
  ...(scale && { scale }),
  ...more,
});
const ball = (id, name, stage, color, move, scale, more) => part(id, name, stage, sphere, color, move, scale, more);
const group = (id, name, stage, more) => ({ id, name, stage, ...more });

function starter() {
  return {
    view: { size: 3.6, z: 1, yaw: 26, pitch: 20, zoom: 1 },
    vars: { r: [1, 0.2, 2, 0.05], h: [2, 0.2, 4, 0.05] },
    steps: [["A tapered surface", "Turn the cone. Change $r$ for radius and $h$ for height. The tip is at $v = 1$."]],
    functions: "",
    nodes: [part("cone", "Cone", 0, cone, "mix(#14649d, #63e6bf, v)", null, "r, r, h/2")],
  };
}

/* Seeds by the golden angle, as a real flower head packs them. Everything here is a formula: the
   small sines of i are what keeps one petal from being the twin of the next. */
function flower() {
  const head = { parent: "head" };
  const petal = "(.8+1.12v, (.055+.17abs(sin(pi v^.72))^.8)(1-v^9) u, .34v-.42v^2 + .07(1-v)u^2 - .05v u^2 + .007cos(19u) + .03v sin(3u+5v))";
  const sepal = "(.55+.75v, .23(1-v^1.6)u, -.16+.1v^2-.09u^2)";
  const leaf = "(.16v+1.3v, .56abs(sin(pi v^.62))^.85*u*(1+.035sin(34v)), .5v-.72v^2+.13abs(u)-.028abs(sin(17(v-.32abs(u)))))";
  const nodes = [
    group("head", "Flower head", 0, { move: "0,-.12,3.62", turn: "56,0,8" }),
    part("petal", "Petal", 0, petal, "hsv(37+13v+3sin(9i)-5abs(u)^6, .97-.1v, .8+.17v+.03sin(5i))", ".02sin(3i),.02sin(8i),.03",
      "1+.07sin(4i),1+.12sin(7i),1", {
        ...head, repeat: 21, repeatFrom: 1, range: ["-1", "1", "0", "1"],
        turn: "7sin(11i),-b+7sin(5i),360i/21+3sin(13i)", rough: 0.62, thin: 0.75, bump: 0.18,
      }),
    part("behind", "Petals behind", 1, petal, "hsv(34+12v+3sin(6i), .98-.07v, .74+.19v)", "0,0,-.05", "1.05+.08sin(6i),1.1,1", {
      ...head, repeat: 23, range: ["-1", "1", "0", "1"], turn: "8sin(3i),8-b+8sin(7i),360i/23+7+3sin(2i)", rough: 0.65, thin: 0.75, bump: 0.18,
    }),
    part("dome", "Dome", 2, sphere, "#3b2513", "0,0,-.05", ".9,.9,.2", { ...head, rough: 0.95, bump: 0.6 }),
    part("seed", "Seed", 2, "(abs(sin(pi v))^.75*cos(u)*(1-.35v), abs(sin(pi v))^.75*sin(u)*(1-.35v), -cos(pi v))",
      "hsv(27+36exp(-9i/n)+8max(0,z), .76-.12max(0,z), .15+.36exp(-9i/n)+max(0,z-.3)(.25+.75abs(i/n-.3)))",
      "R(i)cos(a i pi/180), R(i)sin(a i pi/180), .17sqrt(1-.9R(i)^2)-.02", ".93/sqrt(n), .93/sqrt(n), .035+.06R(i)+.9/n^.75", {
        ...head, repeat: "n", turn: "0, 12+34R(i)^3, a i", rough: 0.5, bump: 0.3,
      }),
    part("cup", "Cup", 3, sphere, "hsv(88,.55,.42)", "0,0,-.16", ".78,.78,.2", { ...head, rough: 0.8, bump: 0.5 }),
    part("sepal", "Sepals", 3, sepal, "mix(#4d7a2c,#86a843,v)", null, "1+.1sin(5i),1,1", {
      ...head, repeat: 26, range: ["-1", "1", "0", "1"], turn: "0,14+9sin(4i),360*.382i", rough: 0.75, thin: 0.35, bump: 0.4,
    }),
    part("stem", "Stem", 4, "((.105-.035v+.05v^14)cos(u), S(v)+(.105-.035v+.05v^14)sin(u), 3.56v)", "hsv(92-14v,.6,.4+.12v+.03sin(5u))", null, null, {
      rough: 0.75, thin: 0.12, bump: 0.35,
    }),
    part("leaf", "Leaves", 4, leaf, "mix(#2f6626,#7da844, .15+.35v+.5exp(-9abs(u))+.25exp(-9abs(sin(17(v-.32abs(u))))))", "0,S((.7+.44i)/3.56),.7+.44i",
      "1-.09i,1-.08i,1", {
        repeat: 5, range: ["-1", "1", "0", "1"], turn: "5sin(7i),-8+6sin(3i),137.5i+200", rough: 0.55, thin: 0.45, bump: 0.35,
      }),
  ];
  return {
    view: { size: 6.5, z: 2.5, yaw: 14, pitch: 12, zoom: 1, detail: "3" },
    vars: { n: [900, 256, 2000, 1], a: [137.508, 136, 139, 0.001], b: [14, -20, 60, 1] },
    functions: "R(q) = .9sqrt((q+.5)/n)\nS(q) = .3+.25sin(pi q)-.36q^7",
    steps: [
      ["Shape one petal", "$v$ runs from the root to the tip and $u$ across. The sine makes the petal swell and close."],
      ["Ring them twice", "Each copy is turned a little differently by a sine of $i$, so no two match. Change $b$ to open the flower."],
      ["Pack the seeds", "Seed $i$ is turned by $a i$. At $137.508°$, the golden angle, no gap is left. Move $a$ a little and spokes appear."],
      ["Hold the flower", "Turn the graph to see the cup and its green sepals from behind."],
      ["Grow the plant", "Slide $n$ from $256$ seeds to $2000$. Each leaf stands a golden angle from the last."],
    ],
    nodes,
  };
}
function freePlot() {
  return {
    view: { size: 11, z: 0, yaw: 30, pitch: 27, zoom: 1 },
    vars: { a: [1, -3, 3, 0.05] },
    functions: "",
    steps: [["My graph", "Edit the wave, or remove it and add your own surfaces. Changes stay in this browser."]],
    nodes: [
      part("wave", "Wave", 0, "z = a sin(x) cos(y)", "mix(#5142a8,#ffad42,(z+1)/2)", null, null, {
        custom: true,
        range: ["-pi", "pi", "-pi", "pi"],
      }),
    ],
  };
}
export const lessons = { cone: starter, tree: fir, real: realistic, flower, rose, butterfly, shell, pineapple, drum, watch, peacock, jellyfish, balloon, cupcake, clownfish, lamp, parasol, ferris, macaw, chameleon, fruit, tops, danfo, carousel, gumballs, xylophone, planets, heart, eye, cell, plant, tooth, kidney, lungs, ear, gut, volcano, earth, lotus, hibiscus, dahlia, orchid, tulips, frangipani, flamelily, strelitzia, passionflower, daffodils, morningglory, flamingo, toucan, hummingbird, owl, crane, elephant, giraffe, zebra, lion, panda, treefrog, crystal, candelabra, glassgarden, turtle, octopus, seahorse, manta, whale, free: freePlot };
export function lesson(name) {
  const doc = lessons[name]();
  doc.step = doc.steps.length - 1;
  return doc;
}
