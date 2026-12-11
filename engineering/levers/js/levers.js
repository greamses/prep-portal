/* The moments on a lever. No DOM and no 3D, so node can test it.

   The beam has marks -10..10. weights: [{ id, kg, at }], pivot: the mark the beam
   rests on, scale: the mark a spring balance pulls up at, or null. The beam is
   a uniform plank, so its own weight pulls down at its middle, mark 0. */

export const END = 10;
export const BEAM = 1; // kg

export function solve({ weights, pivot, scale }) {
  let left = 0, right = 0;
  for (const w of [...weights, { kg: BEAM, at: 0 }]) {
    const turn = w.kg * (w.at - pivot);
    if (turn < 0) left -= turn; else right += turn;
  }
  const turning = right - left;
  // the pull that would hold it level; a balance can pull but cannot push
  const need = scale === null || scale === pivot ? null : turning / (scale - pivot);
  const holds = need !== null && need >= 0 && (need > 0 || !turning);
  const tilt = holds ? 0 : Math.sign(turning); // 1: the right end goes down
  return { left, right, need, holds, pull: holds ? need : 0, tilt };
}

/** Which kind of lever: where the load and the pull are, seen from the pivot. */
export function kind({ weights, pivot, scale }) {
  if (scale === null || scale === pivot || !weights.length) return null;
  const sides = weights.map((w) => (w.at - pivot) * (scale - pivot));
  if (sides.every((s) => s < 0)) return 1;
  if (!sides.every((s) => s > 0)) return null;
  const far = Math.abs(scale - pivot);
  if (weights.every((w) => Math.abs(w.at - pivot) < far)) return 2;
  if (weights.every((w) => Math.abs(w.at - pivot) > far)) return 3;
  return null;
}

const total = (state) => state.weights.reduce((n, w) => n + w.kg, 0);
const level = (state, res) => state.weights.length > 1 && state.scale === null && Math.abs(res.left - res.right) < 1e-9 && res.left > 0;
export const CHALLENGES = [
  { id: "level", title: "Balance the beam with a weight on each side", met: (s, r) => level(s, r) },
  { id: "unequal", title: "Balance a 5 kg weight with a 1 kg weight", met: (s, r) => level(s, r) && s.weights.length === 2 && [1, 5].every((kg) => s.weights.some((w) => w.kg === kg)) },
  { id: "easy", title: "Hold up a load with less pull than it weighs", met: (s, r) => r.holds && r.pull > 0 && r.pull < total(s) },
  { id: "second", title: "Make a wheelbarrow: load between the pivot and the pull", met: (s, r) => r.holds && kind(s) === 2 },
  { id: "third", title: "Make a fishing rod: pull between the pivot and the load", met: (s, r) => r.holds && kind(s) === 3 },
];
