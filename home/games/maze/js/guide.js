/* ============================================================================
   3D Maze — the Guide (Erika)
   ----------------------------------------------------------------------------
   A friendly companion who leads the player to the exit. She walks the maze's
   unique solution path, staying a couple of cells AHEAD of the player, and waits
   in front of any riddle gate that hasn't been solved yet. Purely cosmetic
   guidance — she never collides with the player.
   ========================================================================== */

import { CFG } from "./config.js";

const B = window.BABYLON;

const centerOf = (r, c) => new B.Vector3(c * CFG.cell, 0, r * CFG.cell);
function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function createGuide(scene, rig, path, gates, start = 0) {
  const cells = (path && path.length) ? path : [[0, 0]];
  const holder = new B.TransformNode("guide", scene);
  holder.position = centerOf(...cells[start]);
  rig.root.parent = holder;
  rig.root.position.set(0, -(rig.footOffset || 0), 0);
  rig.play("idle");

  // Only count cells the player actually entered. Adjacent corridors can be
  // close in world space and dozens of turns apart along the solution.
  const indices = new Map(cells.map(([r, c], i) => [r * CFG.cols + c, i]));
  let progress = start, waypoint = start, yaw = 0;

  function update(playerPos, active, step) {
    if (!active) { rig.play("idle"); return; }
    const row = Math.round(playerPos.z / CFG.cell);
    const col = Math.round(playerPos.x / CFG.cell);
    progress = Math.max(progress, indices.get(row * CFG.cols + col) ?? 0);
    let limit = Math.min(progress + 2, cells.length - 1);
    for (const gate of gates) {
      if (!gate.passable) limit = Math.min(limit, gate.pathIndex);
    }
    if (waypoint >= limit) { rig.play("idle"); return; }

    // Finish each segment at the exact cell centre before changing axes.
    const [r, c] = cells[waypoint + 1];
    const dx = c * CFG.cell - holder.position.x;
    const dz = r * CFG.cell - holder.position.z;
    const distance = Math.hypot(dx, dz);
    const running = limit - waypoint > 1;
    const stride = (running ? 0.125 : 0.065) * step;
    if (stride >= distance) {
      holder.position.set(c * CFG.cell, 0, r * CFG.cell);
      waypoint++;
    } else {
      holder.position.x += dx * stride / distance;
      holder.position.z += dz * stride / distance;
    }
    yaw = lerpAngle(yaw, Math.atan2(dx, dz) + CFG.modelYaw, 1 - 0.76 ** step);
    holder.rotation.y = yaw;
    rig.play(running ? "run" : "walk");
  }

  return { holder, update };
}
