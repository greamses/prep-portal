/* ============================================================================
   3D Maze — the hunters
   ----------------------------------------------------------------------------
   One line each: how tall, how fast (times CFG.enemySpeed), how long it takes to
   wake when you pass, how far its arms reach, and the glow that lets you pick it out in the dark. A fast
   one always outpaces your walk and never your run. To add one: a folder in
   assets/hunters with body, idle, run and attack, and a line here.
   ========================================================================== */

const own = { idle: "idle.glb", run: "run.glb", bite: "attack.glb" };
export const CAST = {
  yaku:     { name: "Zombie",       dir: "zombie/", body: "zombie.glb", clips: { idle: "idle.glb", run: "run.glb", crawl: "crawl.glb", bite: "bite.glb" }, height: 1.85, pace: 1, wake: 1400, glow: [0.48, 0.19, 0.14] },
  ghoul:    { name: "Ghoul",        clips: own, height: 1.8,  pace: 1.08, rate: 1,    wake: 1200, glow: [0.34, 0.36, 0.42] },
  vampire:  { name: "Vampire",      clips: own, height: 1.85, pace: 1.35, rate: 0.85, wake: 900,  glow: [0.42, 0.3, 0.36] },
  mutant:   { name: "Mutant",       clips: own, height: 2.1,  pace: 1.15, rate: 0.9,  wake: 1300, glow: [0.34, 0.36, 0.36], reach: 1.15 },
  parasite: { name: "Parasite",     clips: own, height: 1.85, pace: 0.82, rate: 1.5,  wake: 700,  glow: [0.42, 0.34, 0.28] },
  warrok:   { name: "Warrok",       clips: own, height: 2.4,  pace: 0.72, rate: 1.2,  wake: 1800, glow: [0.36, 0.38, 0.3], reach: 1.35 },
  pumpkin:  { name: "Pumpkin Hulk", clips: own, height: 2.3,  pace: 0.95, rate: 0.8,  wake: 1600, glow: [0.5, 0.34, 0.16], reach: 1.3 },
};

/** Which kinds are in this maze: the one chosen in Settings, or a few of them. */
export function pickKinds(choice, few = 3) {
  if (CAST[choice]) return [choice];
  const all = Object.keys(CAST);
  for (let i = all.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, few);
}
