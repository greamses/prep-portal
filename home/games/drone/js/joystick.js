/* ============================================================================
   Bearing Courier — analog thumbstick
   ----------------------------------------------------------------------------
   The same soft thumbstick used across our games (maze / Cartesian Art), here
   reused for touch flight. Reports a continuous vector { x, y } (each -1..1);
   screen-up is -y, screen-right is +x. Releasing snaps the knob back to centre.
   Two of these drive the drone on mobile: a LEFT stick (turn + throttle) and a
   RIGHT stick (altitude).
   ========================================================================== */

export function createJoystick(ring, knob) {
  const RADIUS = 40; // px the knob can travel from centre
  const DEAD = 5; // px before movement registers
  const vec = { x: 0, y: 0 };
  let pointer = null;

  const recenter = () => { knob.style.transform = "translate(0px, 0px)"; };

  const reset = () => {
    pointer = null;
    vec.x = 0;
    vec.y = 0;
    ring.classList.remove("dr-dragging");
    recenter();
  };

  const onMove = (e) => {
    if (pointer !== e.pointerId) return;
    const r = ring.getBoundingClientRect();
    const vx = e.clientX - (r.left + r.width / 2);
    const vy = e.clientY - (r.top + r.height / 2);
    const dist = Math.hypot(vx, vy);
    const k = Math.min(1, RADIUS / (dist || 1));
    knob.style.transform = `translate(${vx * k}px, ${vy * k}px)`;
    if (dist < DEAD) { vec.x = 0; vec.y = 0; return; }
    const amount = Math.min(1, (dist - DEAD) / (RADIUS - DEAD));
    vec.x = amount * vx / dist;
    vec.y = amount * vy / dist;
  };

  const onDown = (e) => {
    e.preventDefault();
    if (pointer !== null) return;
    pointer = e.pointerId;
    ring.classList.add("dr-dragging");
    ring.setPointerCapture?.(e.pointerId);
    onMove(e);
  };

  const release = (e) => { if (pointer === e.pointerId) reset(); };
  ring.addEventListener("pointerdown", onDown);
  ring.addEventListener("pointermove", onMove);
  ring.addEventListener("pointerup", release);
  ring.addEventListener("pointercancel", release);
  ring.addEventListener("lostpointercapture", release);

  return { value: vec, reset };
}
