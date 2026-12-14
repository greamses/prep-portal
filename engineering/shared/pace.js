/* On a computer with a slow graphics chip the picture is drawn coarser while things move,
   and sharp again as soon as they stop: smooth when it matters, crisp when it is read.
   Call the function it gives just before each scene.render(). */
export function createPace(engine) {
  const sharp = engine.getHardwareScalingLevel(), steps = [1, 1.3, 1.6];
  let slow = 0, level = 0, now = 0, last = 0, steady = 0;
  const set = (k) => { if (k !== now) { now = k; engine.setHardwareScalingLevel(sharp * steps[k]); steady = 0; } };
  return (moving) => {
    const t = performance.now(), took = t - last;
    last = t;
    if (!moving) return set(0);
    if (level) set(level);
    if (took > 400 || ++steady < 4) return; // the first frames after a rest say nothing
    slow = slow * 0.8 + took * 0.2;
    if (slow > 58 && level < 2) { level++; slow = 30; set(level); }
    else if (slow < 22 && level && steady > 150) { level--; slow = 30; set(level); }
  };
}
