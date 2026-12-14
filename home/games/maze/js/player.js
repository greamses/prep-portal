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
  let yaw = 0, heading = 0, pitch = 0.12, distance = CFG.camDist;
  let pointer = null, lastX, lastY;
  const controls = new AbortController();
  const listen = (event, fn) => canvas.addEventListener(event, fn, { signal: controls.signal });
  listen("pointerdown", e => {
    if (pointer !== null || e.button !== 0) return;
    canvas.closest(".maze-stage")?.classList.remove("at-entrance");
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  listen("pointermove", e => {
    if (e.pointerId !== pointer) return;
    const sensitivity = Math.PI / Math.max(320, canvas.clientWidth * 0.65);
    heading -= (e.clientX - lastX) * sensitivity;
    pitch = clamp(pitch + (e.clientY - lastY) * sensitivity, -0.09, 0.38);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  listen("lostpointercapture", e => { if (pointer === e.pointerId) pointer = null; });
  scene.onDisposeObservable.addOnce(() => controls.abort());

  // Sweep the entire camera boom through padded wall boxes, including the
  // moving gate panels. A centre ray alone misses the edges of the near plane.
  const blockers = scene.meshes.filter(m => ["wall", "gate", "door"].includes(m.name));
  for (const mesh of blockers) mesh.computeWorldMatrix(true);
  const axes = ["x", "y", "z"];
  function clearance(origin, dir, limit) {
    const pad = 0.18;
    for (const mesh of blockers) {
      if (mesh.name !== "wall") mesh.computeWorldMatrix(true);
      const box = mesh.getBoundingInfo().boundingBox;
      let near = 0, far = limit;
      for (const axis of axes) {
        const lo = box.minimumWorld[axis] - pad - origin[axis];
        const hi = box.maximumWorld[axis] + pad - origin[axis];
        const v = dir[axis];
        if (Math.abs(v) < 1e-6) {
          if (lo > 0 || hi < 0) { far = -1; break; }
        } else {
          near = Math.max(near, (v > 0 ? lo : hi) / v);
          far = Math.min(far, (v > 0 ? hi : lo) / v);
          if (far < near) break;
        }
      }
      if (far >= near) limit = near;
    }
    return limit;
  }

  const origin = new B.Vector3(), boom = new B.Vector3();
  function followCamera(running, step) {
    origin.set(body.position.x, 1.48, body.position.z);
    const reach = CFG.camDist * (running && CFG.closeOnRun ? 0.86 : 1);
    const tilt = Math.min(pitch, Math.asin(1.28 / reach));
    boom.set(-Math.sin(heading) * Math.cos(tilt), Math.sin(tilt), -Math.cos(heading) * Math.cos(tilt));
    const safe = clearance(origin, boom, reach);
    // Contract immediately and ease back out. At very close range the view
    // becomes first person instead of rendering inside the character's head.
    distance = Math.min(safe, distance + (safe - distance) * (1 - Math.exp(-0.14 * step)));
    model.setEnabled(distance > 0.68);
    boom.scaleToRef(distance, cam.position);
    cam.position.addInPlace(origin);
    cam.rotation.set(tilt + 0.09 * Math.min(1, distance / 2), heading, 0);
  }
  followCamera(false, 1);

  function update(input, step) {
    const mag = Math.hypot(input.x, input.y);
    let moving = false, running = false;
    heading += (input.turn || 0) * 0.042 * step;
    if (mag >= 0.02) {
      const move = new B.Vector3(
        Math.sin(heading) * input.y + Math.cos(heading) * input.x, 0,
        Math.cos(heading) * input.y - Math.sin(heading) * input.x
      ).normalize();
      running = input.run || (input.stickMag || 0) > CFG.runThreshold;
      const speed = (running ? CFG.runSpeed : CFG.moveSpeed) * step;
      const count = Math.ceil(speed / 0.2);
      for (let i = 0; i < count; i++) {
        body.position.x += move.x * speed / count;
        body.position.z += move.z * speed / count;
        clampWalls(body.position);
      }
      const facing = Math.atan2(move.x, move.z);
      yaw = lerpAngle(yaw, facing + CFG.modelYaw, 1 - (1 - CFG.turnLerp) ** step);
      body.rotation.y = yaw;
      character.play(running ? "run" : "walk");
      moving = true;
    }
    if (!moving) character.play("idle");
    followCamera(running, step);
  }

  return { body, cam, model, update };
}
