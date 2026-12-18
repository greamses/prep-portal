// One hunter follows the open corridors and retraces them after a solved gate.
import { CFG } from "./config.js";

const B = window.BABYLON;

function cellOf(x, z, rows, cols) {
  return {
    r: Math.max(0, Math.min(rows - 1, Math.round(z / CFG.cell))),
    c: Math.max(0, Math.min(cols - 1, Math.round(x / CFG.cell))),
  };
}
function centerOf(r, c, y) { return new B.Vector3(c * CFG.cell, y, r * CFG.cell); }
function neighbours(grid, r, c) {
  const rows = grid.length, cols = grid[0].length, out = [];
  if (r > 0 && !grid[r][c].n) out.push([r - 1, c]);
  if (c < cols - 1 && !grid[r][c].e) out.push([r, c + 1]);
  if (r < rows - 1 && !grid[r][c].s) out.push([r + 1, c]);
  if (c > 0 && !grid[r][c].w) out.push([r, c - 1]);
  return out;
}
function bfsNext(grid, sr, sc, tr, tc) {
  if (sr === tr && sc === tc) return null;
  const rows = grid.length, cols = grid[0].length;
  const prev = Array.from({ length: rows }, () => Array(cols).fill(null));
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
  const q = [[sr, sc]];
  seen[sr][sc] = true;
  while (q.length) {
    const [r, c] = q.shift();
    if (r === tr && c === tc) break;
    for (const [nr, nc] of neighbours(grid, r, c)) {
      if (!seen[nr][nc]) { seen[nr][nc] = true; prev[nr][nc] = [r, c]; q.push([nr, nc]); }
    }
  }
  if (!seen[tr][tc]) return null;
  let cur = [tr, tc];
  while (prev[cur[0]][cur[1]] && !(prev[cur[0]][cur[1]][0] === sr && prev[cur[0]][cur[1]][1] === sc)) {
    cur = prev[cur[0]][cur[1]];
  }
  return cur;
}

export function createEnemies(scene, grid, { speed = 0.07, returnLimit = Infinity } = {}) {
  const rows = grid.length, cols = grid[0].length;
  const enemies = [];

  /** A rig from loadHunters. Wrapped in a holder so facing works. */
  function spawn(model, { cell = [0, 0], awake = true, wakeAt = 0, waiting = false, facing = 0 } = {}) {
    if (enemies.some(e => !e.returning && !e.dead)) return;
    const holder = new B.TransformNode("zhold", scene);
    holder.position = centerOf(cell[0], cell[1], 0);
    holder.rotation.y = facing;
    model.root.parent = holder;
    model.root.position.set(0, -model.footOffset, 0);
    enemies.push({ mesh: holder, groups: model.groups, waiting, play: model.play, target: null, awake, returning: false, wakeAt, kind: model.kind || {}, far: model.groups?.crawl ? "crawl" : "run" });
  }

  // A nearby hunter behind masonry or a locked gate cannot see or bite you.
  function inReach(e, pos, range) {
    const a = e.mesh.position;
    if (Math.hypot(a.x - pos.x, a.z - pos.z) >= range) return false;
    const from = cellOf(a.x, a.z, rows, cols);
    const to = cellOf(pos.x, pos.z, rows, cols);
    return (from.r === to.r && from.c === to.c) ||
      neighbours(grid, from.r, from.c).some(([r, c]) => r === to.r && c === to.c);
  }

  function update(playerPos, now, step, warded, onEncounter) {
    const p = cellOf(playerPos.x, playerPos.z, rows, cols);

    // Walk backwards so a retired hunter can leave the list safely.
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if(e.dead)continue;
      if (e.returning) {
        const pos = e.mesh.position;
        const cell = cellOf(pos.x, pos.z, rows, cols);
        if (!e.target) {
          if ((!cell.r && !cell.c) || Math.hypot(pos.x-playerPos.x,pos.z-playerPos.z)>returnLimit) {
            for (const group of Object.values(e.groups || {})) group.dispose();
            e.mesh.dispose();
            enemies.splice(i, 1);
            continue;
          }
          const next = bfsNext(grid, cell.r, cell.c, 0, 0);
          if (!next) continue;
          e.target = centerOf(...next, 0);
        }
        const dx = e.target.x - pos.x, dz = e.target.z - pos.z;
        const distance = Math.hypot(dx, dz);
        const stride = 0.12 * step;
        if (distance <= stride) {
          pos.copyFrom(e.target);
          e.target = null;
        } else {
          pos.x += dx * stride / distance;
          pos.z += dz * stride / distance;
        }
        if (distance > 0) e.mesh.rotation.y = Math.atan2(dx, dz) + CFG.modelYaw;
        e.play("run", e.kind.rate || 1);
        continue;
      }
      if (e.waiting) {
        // Proximity through a closed wall or gate is not an encounter.
        if (!inReach(e, playerPos, CFG.cell * 1.15)) continue;
        e.waiting = false;
        e.wakeAt = now + 1800;
        onEncounter();
      }
      if (!e.awake) {
        if (now < e.wakeAt) continue;
        e.awake = true;
      }

      if (warded && inReach(e, playerPos, 2.2)) {
        e.play("idle");
        e.target = null;
        continue;
      }
      // chase
      let moved = false;
      const ec = cellOf(e.mesh.position.x, e.mesh.position.z, rows, cols);
      if (ec.r === p.r && ec.c === p.c) {
        e.target = new B.Vector3(playerPos.x, 0, playerPos.z); // close in for the kill (corner-safe)
      } else if (!e.target || B.Vector3.Distance(e.mesh.position, e.target) < 0.12) {
        const next = bfsNext(grid, ec.r, ec.c, p.r, p.c);
        e.target = next ? centerOf(next[0], next[1], 0) : null;
      }
      if (e.target) {
        const dir = e.target.subtract(e.mesh.position);
        dir.y = 0;
        const d = dir.length(), stride = speed * (e.kind.pace || 1) * step;
        if (d > 0.001) {
          dir.normalize();
          e.mesh.position.x += dir.x * Math.min(stride, d);
          e.mesh.position.z += dir.z * Math.min(stride, d);
          e.mesh.rotation.y = Math.atan2(dir.x, dir.z) + CFG.modelYaw;
          moved = true;
        }
      }
      if (e.play) {
        const dist = Math.hypot(e.mesh.position.x - playerPos.x, e.mesh.position.z - playerPos.z);
        if (!moved) e.play("idle");
        else e.play(dist < CFG.cell * 2.5 ? "run" : e.far, e.kind.rate || 1);
      }
    }
  }

  function retreat() {
    const hunter = enemies.find(e => !e.returning && !e.dead);
    if (!hunter) return false;
    const pos = hunter.mesh.position;
    const { r, c } = cellOf(pos.x, pos.z, rows, cols);
    hunter.awake = false;
    hunter.returning = true;
    // Rejoin the centre line before routing around corners.
    hunter.target = centerOf(r, c, 0);
    hunter.play("run", hunter.kind.rate || 1);
    return true;
  }

  function caught(playerPos) {
    return enemies.some(e => e.awake && inReach(e, playerPos, e.kind.reach || 0.82));
  }

  /** Play the bite on the nearest awake zombie + freeze it (on catch). */
  function bite(playerPos) {
    let best = null, bd = Infinity;
    for (const e of enemies) {
      e.play("idle");
      if (!e.awake || !inReach(e, playerPos, e.kind.reach || 0.82)) continue;
      const d = Math.hypot(e.mesh.position.x - playerPos.x, e.mesh.position.z - playerPos.z);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) {
      best.mesh.rotation.y = Math.atan2(playerPos.x - best.mesh.position.x, playerPos.z - best.mesh.position.z) + CFG.modelYaw;
      if (best.play) best.play("bite");
    }
  }

  return { enemies, update, caught, bite, spawn, retreat, inReach };
}
