/* How the rope runs through the pulleys. No DOM and no 3D, so node can test it.

   One rope goes through every wheel, up and down in turn. Wheels on the beam are
   "fixed", wheels that ride with the load are "moving". The load is shared by
   every length of rope that holds the moving block up. */

export const MOST = 3;
export const HEAVIEST = 3; // weights on the hook at once

/** Can the rope be threaded through this many of each? */
export const fits = (fixed, moving) => fixed >= 0 && moving >= 0 && fixed <= MOST && moving <= MOST
  && Math.abs(fixed - moving) <= 1;

/** wheels: in the order the rope meets them; tie: where its far end is made fast;
 *  strands: lengths holding the load; up: whether you pull upwards. */
export function rig(fixed, moving) {
  const tie = moving && fixed <= moving ? "beam" : "load";
  const wheels = [];
  let next = tie === "beam" ? "moving" : "fixed";
  for (let i = 0; i < fixed + moving; i++) {
    wheels.push(next);
    next = next === "moving" ? "fixed" : "moving";
  }
  const strands = 2 * moving + (tie === "load" ? 1 : 0);
  const up = !wheels.length || wheels[wheels.length - 1] === "moving";
  return { tie, wheels, strands, up };
}

export const TRAVEL = 5; // the most rope that can be hauled, in tens of cm
export const BLOCK = 0.25; // kg: each moving pulley and its strap; the hook bar weighs 0.1
export const PLATE_KG = 0.2; // the plate the masses sit on, with its strings
export const SHEAVE = 0.95; // each wheel loses a little to friction as the rope runs over it

export const load = (weights) => weights.reduce((n, w) => n + w.kg, 0);

/** What a steady haul takes: every kilogram the rope lifts, shared between the
 *  lengths holding it, and a little more for each wheel the rope has to turn. */
export function solve({ fixed, moving, weights }) {
  const r = rig(fixed, moving);
  const kg = load(weights);
  const lifted = kg + moving * BLOCK + 0.1 + PLATE_KG;
  const ideal = lifted / r.strands;
  const effort = ideal / SHEAVE ** r.wheels.length;
  return { ...r, kg, lifted, ideal, effort };
}

const raised = (s, r) => r.kg > 0 && s.pulled > 0.9; // pulled: how far up, 0..1
export const CHALLENGES = [
  { id: "turn", title: "Lift a load by pulling down", met: (s, r) => raised(s, r) && !r.up },
  { id: "half", title: "Lift a load with about half its weight in pull", met: (s, r) => raised(s, r) && r.strands === 2 },
  { id: "both", title: "Pull down, and still use about half the force", met: (s, r) => raised(s, r) && r.strands === 2 && !r.up },
  { id: "light", title: "Raise 10 kg or more with a pull of 3 kg or less", met: (s, r) => raised(s, r) && r.kg >= 10 && r.effort <= 3 },
  { id: "far", title: "Haul 6 times as much rope as the load rises", met: (s, r) => raised(s, r) && r.strands >= 6 },
];
