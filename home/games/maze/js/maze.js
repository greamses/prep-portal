import { stoneTexture } from "./engine.js";
/* ============================================================================
   3D Maze — generation + build
   ----------------------------------------------------------------------------
   generateMaze() carves a perfect maze with a recursive-backtracker (DFS),
   returning a grid of cells each knowing which of its 4 walls remain.
   buildMaze() turns that grid into thin box walls in the scene, and reports the
   player start (cell 0,0) and the goal (far corner) positions.

   World layout: column c → +x, row r → +z. Cell (r,c) centre = (c*cell, r*cell).
   ========================================================================== */

import { CFG } from "./config.js";

const B = window.BABYLON;

/** Carve a perfect maze. Returns grid[r][c] = { n,e,s,w } booleans (wall present). */
export function generateMaze(cols, rows) {
  const grid = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({ r, c, n: true, e: true, s: true, w: true, v: false }))
  );

  const opp = { n: "s", e: "w", s: "n", w: "e" };
  const unvisitedNeighbours = (cell) => {
    const { r, c } = cell;
    const out = [];
    if (r > 0 && !grid[r - 1][c].v) out.push(["n", grid[r - 1][c]]);
    if (c < cols - 1 && !grid[r][c + 1].v) out.push(["e", grid[r][c + 1]]);
    if (r < rows - 1 && !grid[r + 1][c].v) out.push(["s", grid[r + 1][c]]);
    if (c > 0 && !grid[r][c - 1].v) out.push(["w", grid[r][c - 1]]);
    return out;
  };

  const stack = [];
  let cur = grid[0][0];
  cur.v = true;
  let visited = 1;
  const total = rows * cols;

  while (visited < total) {
    const ns = unvisitedNeighbours(cur);
    if (ns.length) {
      const [dir, next] = ns[(Math.random() * ns.length) | 0];
      cur[dir] = false;
      next[opp[dir]] = false; // knock the shared wall down on both sides
      stack.push(cur);
      cur = next;
      cur.v = true;
      visited++;
    } else if (stack.length) {
      cur = stack.pop();
    } else {
      break;
    }
  }
  return grid;
}

// Use explicit non-looping animations for both the entry and riddle doors.
export function moveGate(mesh, height) {
  const lift = new B.Animation("lift", "position.y", 60, B.Animation.ANIMATIONTYPE_FLOAT);
  lift.setKeys([{ frame: 0, value: mesh.position.y }, { frame: 55, value: height }]);
  const scene = mesh.getScene();
  scene.stopAnimation(mesh);
  scene.beginDirectAnimation(mesh, [lift], 0, 55, false);
}

/** Build wall meshes for a grid. Returns { root, startPos, goalPos }. */
export function buildMaze(scene, grid) {
  const { cell, wallH, wallT } = CFG;
  const rows = grid.length;
  const cols = grid[0].length;
  const root = new B.TransformNode("maze", scene);

  const mat = new B.StandardMaterial("wall", scene);
  mat.diffuseTexture = stoneTexture(scene, true, CFG.theme().wallTint);
  mat.specularColor = new B.Color3(0.06, 0.06, 0.08);

  const wall = (x, z, w, d) => {
    const front = new B.Vector4(0, 0, w / cell, 1);
    const side = new B.Vector4(0, 0, d / cell, 1);
    const cap = new B.Vector4(0, 0, w / cell, d / wallH);
    const m = B.MeshBuilder.CreateBox("wall", {
      width: w, height: wallH, depth: d,
      faceUV: [front, front, side, side, cap, cap],
    }, scene);
    m.position.set(x, wallH / 2, z);
    m.material = mat;
    m.checkCollisions = true;
    m.parent = root;
    return m;
  };

  // Carve a doorway in the north boundary of the start cell (0,0).
  grid[0][0].n = false;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = c * cell;
      const cz = r * cell;
      if (grid[r][c].n) wall(cx, cz - cell / 2, cell + wallT, wallT); // north (–z)
      if (grid[r][c].w) wall(cx - cell / 2, cz, wallT, cell + wallT); // west  (–x)
      if (r === rows - 1 && grid[r][c].s) wall(cx, cz + cell / 2, cell + wallT, wallT); // outer south
      if (c === cols - 1 && grid[r][c].e) wall(cx + cell / 2, cz, wallT, cell + wallT); // outer east
    }
  }

  // ── entrance: a straight approach corridor outside the doorway + a door ────
  const h = cell / 2;
  const doorZ = -h;               // doorway sits on the north boundary
  const approachLen = cell * 2;   // straight path length
  const backZ = doorZ - approachLen;
  const midZ = (doorZ + backZ) / 2;
  wall(-h, midZ, wallT, approachLen); // left corridor wall
  wall(h, midZ, wallT, approachLen);  // right corridor wall
  wall(0, backZ, cell + wallT, wallT); // back wall (closed end)

  const door = B.MeshBuilder.CreateBox("door", { width: cell - 0.1, height: wallH, depth: wallT * 1.3 }, scene);
  door.position.set(0, wallH / 2, doorZ);
  const dmat = new B.StandardMaterial("doorMat", scene);
  dmat.diffuseTexture = makeWoodTexture(scene);
  dmat.specularColor = new B.Color3(0.08, 0.08, 0.08);
  door.material = dmat;
  door.parent = root;
  buildEntrance(scene, door, backZ, doorZ, mat);

  const startPos = new B.Vector3(0, CFG.eyeH, backZ + cell * 0.7); // outside, facing the door
  const goalPos = new B.Vector3((cols - 1) * cell, 0, (rows - 1) * cell);
  const path = solutionPath(grid); // the correct route (before gates block it) — for the Guide
  const gates = placeGates(scene, grid, root, cell, wallH, wallT);
  return { root, startPos, goalPos, door, gates, deadEnds: deadEnds(grid), path, entrance: { doorZ, backZ, halfX: h } };
}

/** Dead-end cells (exactly one open side), away from the start — ambush spots. */
function deadEnds(grid) {
  const rows = grid.length, cols = grid[0].length, out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r + c < 3) continue; // not right at the entrance
      const k = grid[r][c];
      const open = (k.n ? 0 : 1) + (k.e ? 0 : 1) + (k.s ? 0 : 1) + (k.w ? 0 : 1);
      if (open === 1) out.push([r, c]);
    }
  }
  return out;
}

/** Procedural aged-wood texture (vertical planks, grain, iron bands + rivets). */
function makeWoodTexture(scene) {
  const S = 256;
  const tex = new B.DynamicTexture("wood", { width: S, height: S }, scene, true);
  const ctx = tex.getContext();
  ctx.fillStyle = "#4a3119";
  ctx.fillRect(0, 0, S, S);
  const planks = 8, pw = S / planks;
  for (let i = 0; i < planks; i++) {
    const v = 0.8 + Math.random() * 0.35;
    ctx.fillStyle = `rgb(${Math.min(255, 153 * v) | 0}, ${Math.min(255, 93 * v) | 0}, ${Math.min(255, 49 * v) | 0})`;
    ctx.fillRect(i * pw + 1, 0, pw - 2, S);
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 1;
    for (let g = 0; g < 5; g++) {
      const x = i * pw + 4 + Math.random() * (pw - 8);
      ctx.beginPath();
      for (let y = 0; y <= S; y += 14) ctx.lineTo(x + Math.sin(y * 0.05 + i) * 2.2, y);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(i * pw, 0, 2, S); // seam shadow
  }
  // iron bands + rivets
  ctx.fillStyle = "#26262b";
  ctx.fillRect(0, S * 0.16, S, 11);
  ctx.fillRect(0, S * 0.74, S, 11);
  ctx.fillStyle = "#d5ab68";
  for (let i = 0; i < planks; i++) {
    const cx = i * pw + pw / 2;
    [S * 0.16 + 5.5, S * 0.74 + 5.5].forEach((cy) => { ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill(); });
  }
  // The carved ward matches the eye on the riddle panel.
  ctx.translate(S / 2, S / 2);
  ctx.fillStyle = "#190f0b";
  ctx.strokeStyle = "#bd8044";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.quadraticCurveTo(0, -38, 36, 0);
  ctx.quadraticCurveTo(0, 38, -36, 0);
  ctx.stroke();
  ctx.fillStyle = "#e74a19";
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  tex.update();
  tex.wrapU = B.Texture.WRAP_ADDRESSMODE;
  tex.wrapV = B.Texture.WRAP_ADDRESSMODE;
  return tex;
}

/* ── riddle gates: block 3 passages along the unique solution path ──────────── */
function setWall(grid, [ar, ac], [br, bc], closed) {
  if (bc === ac + 1) { grid[ar][ac].e = closed; grid[br][bc].w = closed; }
  else if (bc === ac - 1) { grid[ar][ac].w = closed; grid[br][bc].e = closed; }
  else if (br === ar + 1) { grid[ar][ac].s = closed; grid[br][bc].n = closed; }
  else if (br === ar - 1) { grid[ar][ac].n = closed; grid[br][bc].s = closed; }
}

function solutionPath(grid) {
  const rows = grid.length, cols = grid[0].length;
  const open = (r, c, nr, nc) =>
    nr === r - 1 ? !grid[r][c].n : nr === r + 1 ? !grid[r][c].s
      : nc === c + 1 ? !grid[r][c].e : !grid[r][c].w;
  const prev = Array.from({ length: rows }, () => Array(cols).fill(null));
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
  const q = [[0, 0]];
  seen[0][0] = true;
  const dirs = [[-1, 0], [1, 0], [0, 1], [0, -1]];
  while (q.length) {
    const [r, c] = q.shift();
    if (r === rows - 1 && c === cols - 1) break;
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || seen[nr][nc] || !open(r, c, nr, nc)) continue;
      seen[nr][nc] = true; prev[nr][nc] = [r, c]; q.push([nr, nc]);
    }
  }
  if (!seen[rows - 1][cols - 1]) return [];
  const path = [];
  let cur = [rows - 1, cols - 1];
  while (cur) { path.push(cur); cur = prev[cur[0]][cur[1]]; }
  return path.reverse();
}

function placeGates(scene, grid, root, cell, wallH, wallT) {
  const n = Math.max(0, CFG.gateCount | 0);
  if (n === 0) return [];
  const path = solutionPath(grid);
  const edges = path.length - 1;
  if (edges < n + 1) return [];

  const mat = new B.StandardMaterial("gateMat", scene);
  mat.diffuseTexture = makeWoodTexture(scene);
  mat.specularColor = new B.Color3(0.05, 0.04, 0.03);

  // evenly spaced positions along the solution path
  const fracs = [];
  for (let g = 1; g <= n; g++) fracs.push(g / (n + 1));
  const gates = [];
  const used = new Set();
  for (const f of fracs) {
    let i = Math.max(1, Math.min(edges - 1, Math.round(edges * f)));
    while (used.has(i) && i < edges - 1) i++;
    used.add(i);
    const A = path[i], B2 = path[i + 1];
    if (!A || !B2) continue;
    setWall(grid, A, B2, true); // block the passage

    const sameRow = A[0] === B2[0];
    const mx = ((A[1] + B2[1]) / 2) * cell;
    const mz = ((A[0] + B2[0]) / 2) * cell;
    const mesh = B.MeshBuilder.CreateBox("gate", {
      width: sameRow ? wallT * 1.6 : cell,
      height: wallH,
      depth: sameRow ? cell : wallT * 1.6,
    }, scene);
    mesh.position.set(mx, wallH / 2, mz);
    mesh.material = mat;
    mesh.parent = root;

    const gate = {
      pos: { x: mx, z: mz },
      solved: false,
      active: false,
      mesh,
      open() {
        // Keep the physical barrier until the panel clears the player's head.
        const checkHeight = scene.onBeforeRenderObservable.add(() => {
          if (mesh.position.y < wallH / 2 + 2.1) return;
          setWall(grid, A, B2, false);
          scene.onBeforeRenderObservable.remove(checkHeight);
        });
        this.solved = true;
        moveGate(mesh, wallH * 1.8);
      },
    };
    gates.push(gate);
  }
  return gates;
}

// The portcullis trim moves with the door. The lamps and vault stay fixed.
function buildEntrance(scene, door, back, front, stone) {
  const iron = new B.StandardMaterial("iron", scene);
  iron.diffuseColor = B.Color3.FromHexString("#332e32");
  iron.specularColor = new B.Color3(0.32, 0.24, 0.2);
  const hot = new B.StandardMaterial("coals", scene);
  hot.disableLighting = true;
  hot.emissiveColor = new B.Color3(1, 0.29, 0.045);
  const box = (mat, x, y, z, width, height, depth, parent = null) => {
    const m = B.MeshBuilder.CreateBox("trim", { width, height, depth }, scene);
    m.material = mat;
    m.parent = parent;
    m.position.set(x, y, z);
    m.isPickable = false;
    return m;
  };
  const top = CFG.wallH;
  box(stone, 0, top + 0.08, (front + back) / 2, 4, 0.16, front - back);
  const ribs = [];
  for (let z = front - 0.4; z > back; z -= 2.35) {
    ribs.push(box(iron, 0, top - 0.1, z, 4, 0.2, 0.22));
    for (const side of [-1, 1]) {
      ribs.push(box(iron, side * 1.77, top / 2, z, 0.16, top, 0.22));
      const brace = box(iron, side * 1.43, top - 0.47, z, 0.17, 1.16, 0.22);
      brace.rotation.z = -side * Math.PI / 4;
      ribs.push(brace);
    }
  }
  B.Mesh.MergeMeshes(ribs, true);
  for (const side of [-1, 1]) {
    box(iron, side * 0.07, 0, -0.25, 0.14, top, 0.08, door);
    const brace = box(iron, side * 0.88, 0, -0.26, 0.16, 2.68, 0.09, door);
    brace.rotation.z = -side * 0.65;
    box(hot, side * 0.022, 0, -0.3, 0.018, top, 0.02, door);
  }
  const ring = B.MeshBuilder.CreateTorus("seal", { diameter: 0.78, thickness: 0.055 }, scene);
  ring.parent = door;
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.48, -0.35);
  ring.material = hot;
  box(iron, 0, 0.48, -0.32, 0.51, 0.51, 0.05, door).rotation.z = Math.PI / 4;
  box(hot, 0, 0.48, -0.37, 0.17, 0.17, 0.03, door).rotation.z = Math.PI / 4;
  const fire = new B.PointLight("fire", new B.Vector3(0, 2.4, front - 1.5), scene);
  fire.diffuse = new B.Color3(1, 0.22, 0.055);
  fire.range = 5;
  for (const side of [-1, 1]) {
    const x = side * 1.59, z = front - 1.45;
    box(iron, x, 1.65, z, 0.16, 0.6, 0.17);
    box(iron, x, 1.92, z, 0.32, 0.12, 0.32);
    const flame = B.MeshBuilder.CreateLathe("flame", {
      shape: [[0, -0.13], [0.09, -0.09], [0.11, -0.03], [0.06, 0.05], [0, 0.18]]
        .map(([r, y]) => new B.Vector3(r, y, 0)),
      tessellation: 10, sideOrientation: B.Mesh.DOUBLESIDE,
    }, scene);
    flame.material = hot;
    flame.position.set(x, 2.16, z);
    scene.onBeforeRenderObservable.add(() => {
      const t = performance.now() / 1000;
      flame.scaling.y = 1.85 + Math.sin(18 * t + side) * 0.3;
      flame.rotation.z = Math.sin(9 * t + side) * 0.17;
    });
  }
  scene.onBeforeRenderObservable.add(() => {
    const t = performance.now() / 1000;
    fire.intensity = 2.1 + 0.18 * Math.sin(t * 7) + 0.07 * Math.sin(t * 17);
  });
}
