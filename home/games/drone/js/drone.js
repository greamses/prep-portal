/* ============================================================================
   Bearing Courier — the aircraft
   ----------------------------------------------------------------------------
   A GLB aircraft (HVN4B Global Hawk drone, CC-BY, via Sketchfab) loaded onto a
   root TransformNode that carries position + yaw (yaw == bearing), and a body
   group that banks and pitches with motion. Also owns the chase camera that
   trails behind it.

   update(intent) integrates simple flight physics from the control intent:
     intent.turn   -1 | 0 | +1   (A / D)  → yaw (banked turns)
     intent.thrust -1 | 0 | +1   (S / W)  → forward/back
     intent.climb  -1 | 0 | +1   (↓ / ↑)  → altitude
   ========================================================================== */

import { CFG } from "./config.js";
import { yawToBearing } from "./bearing.js";
import { cartonMat } from "./mission.js";

const B = window.BABYLON;

const MODEL_DIR = "/home/games/drone/assets/aircraft/";
const MODEL_FILE = "global-hawk.glb";

export async function createDrone(scene) {
  const root = new B.TransformNode("airplane", scene);

  // body group (banks and pitches with motion; separate from root so yaw stays clean)
  const body = new B.TransformNode("airplaneBody", scene);
  body.parent = root;
  const shadowGen = scene.metadata && scene.metadata.shadowGen;

  // Load + auto-fit the model before placing the root at altitude, so the
  // hierarchy's world-space bounding box (used to centre it) isn't thrown
  // off by root already sitting CFG.startAlt units up.
  const { bottomY, lengthZ } = await loadAircraft(scene, body, shadowGen);
  root.position.set(0, CFG.startAlt, 0);

  // Carton (shown only while carrying a package) — hung under the fuselage.
  const carton = B.MeshBuilder.CreateBox("carton", { width: 1.0, height: 0.9, depth: 1.0 }, scene);
  carton.position.set(0, bottomY - 0.3, -lengthZ * 0.15);
  carton.material = cartonMat(scene);
  carton.parent = body;
  if (shadowGen) shadowGen.addShadowCaster(carton);
  carton.setEnabled(false);

  // ── Chase Camera ────────────────────────────────────────────────────────
  const cam = new B.UniversalCamera(
    "chase",
    new B.Vector3(0, CFG.startAlt + CFG.camHeight, -CFG.camDist),
    scene,
  );
  cam.fov = 0.9;
  cam.minZ = 0.4;
  cam.maxZ = CFG.worldSize * 2;
  scene.activeCamera = cam;

  const vel = B.Vector3.Zero();
  let yawSpeed = 0;
  const blend = (rate, dt) => -Math.expm1(-rate * dt);

  // Resolve momentum along the current heading. Lateral damping provides
  // turn grip while the speed controller brakes to a hover on release.
  function step({ turn, thrust, climb }, dt) {
    const targetYaw = turn * CFG.yawRate * Math.PI / 180;
    yawSpeed += (targetYaw - yawSpeed) * blend(turn ? 8 : 16, dt);
    root.rotation.y += yawSpeed * dt;
    const x = Math.sin(root.rotation.y), z = Math.cos(root.rotation.y);
    let forward = vel.x * x + vel.z * z;
    const slip = (vel.x * z - vel.z * x) * Math.exp(-5 * dt);
    const desired = thrust * CFG.maxSpeed * (thrust < 0 ? 0.45 : 1);
    forward += (desired - forward) * blend(thrust * forward > 0 ? 2.6 : 5, dt);
    vel.x = forward * x + slip * z;
    vel.z = forward * z - slip * x;
    vel.y += (climb * CFG.climbRate - vel.y) * blend(6, dt);

    const limit = CFG.worldSize / 2 - CFG.aircraftSize / 2;
    for (const axis of ["x", "y", "z"]) {
      const p = root.position[axis] + vel[axis] * dt;
      root.position[axis] = axis === "y"
        ? clamp(p, CFG.minAlt, CFG.maxAlt) : clamp(p, -limit, limit);
      if (p !== root.position[axis]) vel[axis] = 0;
    }

    const bank = -Math.atan(yawSpeed * forward / 100);
    const pitch = -Math.atan2(vel.y, Math.max(24, Math.abs(forward)));
    body.rotation.z += (bank - body.rotation.z) * blend(6, dt);
    body.rotation.x += (clamp(pitch, -CFG.tiltMax, CFG.tiltMax) - body.rotation.x) * blend(7, dt);

    const distance = CFG.camDist + Math.abs(forward) * 0.07;
    const follow = blend(10, dt);
    cam.position.x += (root.position.x - x * distance - cam.position.x) * follow;
    cam.position.z += (root.position.z - z * distance - cam.position.z) * follow;
    cam.position.y += (root.position.y + CFG.camHeight - cam.position.y) * follow;
  }

  function update(intent, elapsed) {
    // Bound catch-up after a hidden tab or a long shader compilation.
    const dt = Math.min(elapsed, 0.15);
    const steps = Math.ceil(dt * 120);
    for (let i = 0; i < steps; i++) step(intent, dt / steps);
    cam.setTarget(root.position);
  }

  return {
    root,
    camera: cam,
    update,
    get position() {
      return root.position;
    },
    get bearing() {
      return yawToBearing(root.rotation.y);
    },
    get altitudeM() {
      return Math.round((root.position.y - CFG.minAlt) * CFG.metresPerUnit);
    },
    setCarrying(on) {
      carton.setEnabled(!!on);
    },
    reset() {
      root.position.set(0, CFG.startAlt, 0);
      root.rotation.y = 0;
      body.rotation.set(0, 0, 0);
      vel.set(0, 0, 0);
      yawSpeed = 0;
      cam.position.set(0, CFG.startAlt + CFG.camHeight, -CFG.camDist);
      cam.setTarget(root.position);
    },
  };
}

/** Loads the aircraft GLB, auto-fits + centres it under `body`, and starts its
    built-in animation (control surfaces / gear) looping for a bit of life.
    Returns the model's ground clearance (bottomY) and length (lengthZ), both
    in body-local units, so callers can hang props (e.g. the cargo carton)
    off it without hardcoding the model's real-world scale. */
async function loadAircraft(scene, body, shadowGen) {
  const res = await B.SceneLoader.ImportMeshAsync("", MODEL_DIR, MODEL_FILE, scene);

  const modelRoot = new B.TransformNode("aircraftModel", scene);
  modelRoot.parent = body;
  res.meshes.forEach((m) => {
    if (!m.parent) m.parent = modelRoot;
  });

  // This GLB's nose already faces +Z, which matches the game's forward — no
  // yaw correction needed (confirmed by checking the rudder/tail nodes sit
  // on the -Z side of the model).

  res.meshes.forEach((m) => m.computeWorldMatrix(true));
  let bb = modelRoot.getHierarchyBoundingVectors(true);
  const size = bb.max.subtract(bb.min);
  const largest = Math.max(size.x, size.y, size.z) || 1;
  const scale = CFG.aircraftSize / largest;
  modelRoot.scaling.setAll(scale);

  res.meshes.forEach((m) => m.computeWorldMatrix(true));
  bb = modelRoot.getHierarchyBoundingVectors(true);
  const center = bb.max.add(bb.min).scale(0.5);
  // Centre the model on body's origin in X/Z; keep its own vertical centre
  // (rather than snapping the belly to y=0) so it sits mid-frame like the
  // old procedural plane did.
  modelRoot.position.x -= center.x;
  modelRoot.position.z -= center.z;
  modelRoot.position.y -= center.y;

  res.meshes.forEach((m) => m.computeWorldMatrix(true));
  bb = modelRoot.getHierarchyBoundingVectors(true);

  res.meshes.forEach((m) => {
    if (shadowGen && (m.getTotalVertices?.() || 0) > 0) shadowGen.addShadowCaster(m);
  });

  // Loop the model's built-in clip (ailerons/gear) for a bit of ambient life.
  res.animationGroups?.forEach((g) => g.play(true));

  return { modelRoot, bottomY: bb.min.y, lengthZ: bb.max.z - bb.min.z };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
