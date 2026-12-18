// Third-person camera and grid movement share the same heading.
import { CFG } from "./config.js";

const B = window.BABYLON;
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function createPlayer(scene, canvas, startPos, character, grid, entrance, getDoorState) {
  const rows = grid.length, cols = grid[0].length;
  const R = 0.62, h = CFG.cell / 2; // collision clearance from walls + half cell


  // ── physics body (radius = R so the debug capsule shows the real clearance) ─
  const body = B.MeshBuilder.CreateCapsule("playerBody", { height: 1.7, radius: R }, scene);
  body.position.set(startPos.x, 0.9, startPos.z);
  body.isVisible = false;
  if (CFG.debugCollision) {
    body.isVisible = true;
    const dm = new B.StandardMaterial("dbgMat", scene);
    dm.diffuseColor = new B.Color3(1, 0.25, 0.25);
    dm.emissiveColor = new B.Color3(0.4, 0.05, 0.05);
    dm.alpha = 0.3;
    body.material = dm;
  }

  // Grid-based wall collision + one-way entrance gate.
  function clampWalls(p) {
    const c = Math.round(p.x / CFG.cell), r = Math.round(p.z / CFG.cell);
    if (r >= 0 && c >= 0 && r < rows && c < cols) {
      const cx = c * CFG.cell, cz = r * CFG.cell, k = grid[r][c];
      if (k.w) p.x = Math.max(p.x, cx - h + R);
      if (k.e) p.x = Math.min(p.x, cx + h - R);
      if (k.n) p.z = Math.max(p.z, cz - h + R);
      if (k.s) p.z = Math.min(p.z, cz + h - R);
    } else if (entrance) {
      p.x = clamp(p.x, -h + R, h - R);
      p.z = Math.max(p.z, entrance.backZ + R);
    }
    if (Math.abs(p.x - c * CFG.cell) > h - R && Math.abs(p.z - r * CFG.cell) > h - R) {
      const dx = p.x - c * CFG.cell, dz = p.z - r * CFG.cell;
      if (Math.abs(dx) < Math.abs(dz)) p.x = c * CFG.cell + Math.sign(dx) * (h - R);
      else p.z = r * CFG.cell + Math.sign(dz) * (h - R);
    }
    if (entrance && getDoorState) {
      const s = getDoorState();
      if (s === "shut") p.z = Math.min(p.z, entrance.doorZ - R);      // can't enter yet
      else if (s === "sealed") p.z = Math.max(p.z, entrance.doorZ + R); // can't go back out
    }
  }

  // ── character model under the body ───────────────────────────────────────
  const model = character.root;
  model.parent = body;
  model.position.set(0, -0.85 - (character.footOffset || 0), 0);

  const shadow = B.MeshBuilder.CreateGround("footShadow", { width: 1.5, height: 1.1 }, scene);
  shadow.parent = body;
  shadow.position.y = -0.89;
  const ink = new B.DynamicTexture("shadow", 64, scene, false);
  const ctx = ink.getContext();
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(0,0,0,0.9)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  ink.hasAlpha = true;
  ink.update();
  shadow.material = new B.StandardMaterial("shade", scene);
  shadow.material.opacityTexture = ink;
  shadow.material.disableLighting = true;

  const cam = new B.FreeCamera("follow", B.Vector3.Zero(), scene);
  scene.activeCamera = cam;
  cam.minZ = 0.035;
  cam.fov = 1.02;
  cam.inputs.clear();
  let yaw = 0, heading = 0, orbit = 0;
  let pointer = null, lastX;
  const controls = new AbortController();
  const listen = (event, fn) => canvas.addEventListener(event, fn, { signal: controls.signal });
  listen("pointerdown", e => {
    if (pointer !== null || e.button !== 0) return;
    canvas.closest(".maze-stage")?.classList.remove("at-entrance");
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    lastX = e.clientX;
  });
  listen("pointermove", e => {
    if (e.pointerId !== pointer) return;
    const sensitivity = Math.PI / Math.max(320, canvas.clientWidth * 0.65);
    orbit -= (e.clientX - lastX) * sensitivity;
    lastX = e.clientX;
  });
  listen("lostpointercapture", e => { if (pointer === e.pointerId) pointer = null; });
  scene.onDisposeObservable.addOnce(() => controls.abort());

  // Keep a fixed third-person frame. Cut away only foreground geometry
  // behind the runner, so a wall never pushes the camera up or into the rig.
  const distance = CFG.camDist;
  const height = 1.85;
  const tilt = Math.atan2(height - 1.12, distance);
  const foreground = new B.Plane(0, 0, -1, 0);
  for (const mesh of scene.meshes) {
    if (!mesh.material || mesh.name === "ground" || mesh === shadow || mesh.isDescendantOf(body)) continue;
    mesh.material.clipPlane = foreground;
  }
  // Continue the two cut wall edges back to the camera. This seals off
  // neighbouring rooms without hiding any opening ahead of the runner.
  const walls = scene.meshes.filter(m => ["wall", "door", "gate"].includes(m.name));
  for (const wall of walls) wall.computeWorldMatrix(true);
  const stone = walls.find(m => m.name === "wall").material;
  const masonry = new B.StandardMaterial("foregroundStone", scene);
  masonry.diffuseTexture = stone.diffuseTexture;
  masonry.specularColor = stone.specularColor;
  const sides = [-1, 1].map(sign => {
    const panel = B.MeshBuilder.CreatePlane("corridorSide", {
      width: distance, height: CFG.wallH, sideOrientation: B.Mesh.DOUBLESIDE,
    }, scene);
    panel.material = masonry;
    panel.isPickable = false;
    return { sign, panel };
  });

  function extendWalls(p, x, z) {
    const ox = p.x - x * 0.28, oz = p.z - z * 0.28;
    let left = Infinity, right = Infinity;
    for (const wall of walls) {
      if (wall.name !== "wall") wall.computeWorldMatrix(true);
      const { minimumWorld: lo, maximumWorld: hi } = wall.getBoundingInfo().boundingBox;
      if (lo.y > height || hi.x < ox - 12 || lo.x > ox + 12 || hi.z < oz - 12 || lo.z > oz + 12) continue;
      // Intersect the horizontal line along the cut with this wall's footprint.
      let near = -Infinity, far = Infinity;
      if (Math.abs(z) < 1e-6) {
        if (ox < lo.x || ox > hi.x) continue;
      } else {
        near = ((z > 0 ? lo.x : hi.x) - ox) / z;
        far = ((z > 0 ? hi.x : lo.x) - ox) / z;
      }
      if (Math.abs(x) < 1e-6) {
        if (oz < lo.z || oz > hi.z) continue;
      } else {
        near = Math.max(near, (oz - (x > 0 ? hi.z : lo.z)) / x);
        far = Math.min(far, (oz - (x > 0 ? lo.z : hi.z)) / x);
      }
      if (near > far) continue;
      if (near > 0) right = Math.min(right, near);
      if (far < 0) left = Math.min(left, -far);
    }
    for (const { sign, panel } of sides) {
      const offset = sign * (sign < 0 ? left : right);
      panel.isVisible = Number.isFinite(offset);
      if (!panel.isVisible) continue;
      const back = distance / 2 - 0.005;
      panel.position.set(ox + offset * z - back * x, CFG.wallH / 2, oz - offset * x - back * z);
      panel.rotation.y = heading + Math.PI / 2;
    }
  }
  let vx = 0, vz = 0;
  function followCamera() {
    const x = Math.sin(heading), z = Math.cos(heading);
    const p = body.position;
    cam.position.set(p.x - x * distance, height, p.z - z * distance);
    cam.rotation.set(tilt, heading, 0);
    foreground.normal.set(-x, 0, -z);
    foreground.d = p.x * x + p.z * z - 0.28;
    extendWalls(p, x, z);
  }
  followCamera();

  function stop() {
    vx = vz = 0;
    character.play("idle");
  }

  function update(input, step) {
    const dt = step / 60;
    orbit += (input.turn || 0) * 2.45 * dt;
    heading = orbit + (heading - orbit) * Math.exp(-18 * dt);
    const mag = Math.hypot(input.x, input.y);
    const sprint = input.run || input.stickMag > CFG.runThreshold;
    const top = input.speed ?? (sprint ? CFG.runSpeed : CFG.moveSpeed);
    const scale = mag < 0.04 ? 0 : top / Math.max(1, mag);
    const dx = (Math.sin(heading) * input.y + Math.cos(heading) * input.x) * scale;
    const dz = (Math.cos(heading) * input.y - Math.sin(heading) * input.x) * scale;
    const braking = !scale || vx * dx + vz * dz < 0;
    const gain = 1 - Math.exp(-(braking ? 20 : 11) * dt);
    vx += (dx - vx) * gain;
    vz += (dz - vz) * gain;
    const p = body.position, x = p.x, z = p.z;
    const count = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.12));
    for (let i = 0; i < count; i++) {
      p.x += vx * dt / count;
      p.z += vz * dt / count;
      clampWalls(p);
    }
    // Use displacement after collision so pushing into a wall doesn't run in place.
    const travel = Math.hypot(p.x - x, p.z - z);
    const speed = dt ? travel / dt : 0;
    if (speed > 0.12) {
      const facing = Math.atan2(p.x - x, p.z - z);
      yaw = lerpAngle(yaw, facing + CFG.modelYaw, 1 - Math.exp(-15 * dt));
      body.rotation.y = yaw;
      const running = speed > CFG.moveSpeed * 1.23;
      character.play(running ? "run" : "walk", clamp(speed / (running ? 6 : 2.9), 0.48, 1.35));
    } else character.play("idle");
    if (input.face != null) {
      yaw = lerpAngle(yaw, input.face, 1 - Math.exp(-24 * dt));
      body.rotation.y = yaw;
    }
    followCamera();
    return travel;
  }

  // A chasing actor can fill the whole view as it passes the lens.
  // Fade only the part of its approach aligned with the runner.
  const actorMeshes = new WeakMap();
  function frameActor(holder) {
    if (!actorMeshes.has(holder)) actorMeshes.set(holder, holder.getChildMeshes());
    const dx = holder.position.x - body.position.x;
    const dz = holder.position.z - body.position.z;
    const x = Math.sin(heading), z = Math.cos(heading);
    const behind = -(dx * x + dz * z);
    const side = Math.abs(dx * z - dz * x);
    const overlap = clamp((0.95 - side) / 0.48, 0, 1);
    const depth = clamp((behind + 0.1) / 0.5, 0, 1) * clamp(distance + 1 - behind, 0, 1);
    for (const mesh of actorMeshes.get(holder)) mesh.visibility = 1 - 0.82 * overlap * depth;
  }

  function face(angle) {
    heading = orbit = yaw = body.rotation.y = angle;
    followCamera();
  }

  return { body, cam, model, update, stop, frameActor, face };
}
