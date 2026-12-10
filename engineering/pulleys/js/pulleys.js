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

export const TRAVEL = 7; // the most rope that can be hauled, in tens of cm
export const lift = (strands) => Math.min(2.5, TRAVEL / strands);

export const load = (weights) => weights.reduce((n, w) => n + w.kg, 0);

/** pulled: 0..1 of the way */
export function solve({ fixed, moving, weights, pulled }) {
  const r = rig(fixed, moving);
  const kg = load(weights);
  const rose = pulled * lift(r.strands);
  return { ...r, kg, effort: kg / r.strands, rose, hauled: rose * r.strands };
}

const raised = (s, r) => r.kg > 0 && s.pulled > 0.95;
export const CHALLENGES = [
  { id: "turn", title: "Lift a load by pulling down", met: (s, r) => raised(s, r) && !r.up },
  { id: "half", title: "Lift a load with half its weight in pull", met: (s, r) => raised(s, r) && r.strands === 2 },
  { id: "both", title: "Pull down, and still use only half the force", met: (s, r) => raised(s, r) && r.strands === 2 && !r.up },
  { id: "light", title: "Raise 10 kg or more with a pull of 3 kg or less", met: (s, r) => raised(s, r) && r.kg >= 10 && r.effort <= 3 },
  { id: "far", title: "Haul 6 times as much rope as the load rises", met: (s, r) => raised(s, r) && r.strands >= 6 },
];
