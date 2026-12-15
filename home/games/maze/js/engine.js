/* ============================================================================
   3D Maze — engine + scene
   ----------------------------------------------------------------------------
   Creates the Babylon engine and a fresh scene (lights, ground, sky colour,
   collisions + gravity enabled). Babylon is loaded as the global `BABYLON` from
   the CDN <script> in index.html, so we read it off `window` here.
   ========================================================================== */

import { CFG } from "./config.js";

const B = window.BABYLON;

export function createEngine(canvas) {
  return new B.Engine(canvas, true, {
    preserveDrawingBuffer: true,
    stencil: true,
    antialias: true,
    adaptToDeviceRatio: true,
  });
}

export function createScene(engine) {
  const TH = CFG.theme();
  const scene = new B.Scene(engine);
  scene.clearColor = B.Color4.FromHexString(TH.sky + "ff");
  scene.collisionsEnabled = true;
  scene.gravity = new B.Vector3(0, -0.45, 0);
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogColor = B.Color3.FromHexString(TH.fog);
  scene.fogDensity = TH.fogD;

  // ── lights ──────────────────────────────────────────────────────────────
  const hemi = new B.HemisphericLight("hemi", new B.Vector3(0, 1, 0), scene);
  hemi.intensity = CFG.scene === "dungeon" ? 0.43 : 0.76;
  hemi.groundColor = new B.Color3(0.32, 0.38, 0.52);

  const dir = new B.DirectionalLight("dir", new B.Vector3(-0.5, -1, -0.45), scene);
  dir.position = new B.Vector3(20, 40, 20);
  dir.intensity = CFG.scene === "dungeon" ? 0.23 : 0.46;
  dir.diffuse = new B.Color3(1, 0.91, 0.79);

  // ── ground (procedural flagstone texture) ────────────────────────────────
  const span = Math.max(CFG.cols, CFG.rows) * CFG.cell * 1.6;
  const ground = B.MeshBuilder.CreateGround("ground", { width: span, height: span }, scene);
  ground.position.set(((CFG.cols - 1) * CFG.cell) / 2, 0, ((CFG.rows - 1) * CFG.cell) / 2);
  const gmat = new B.StandardMaterial("groundMat", scene);
  const ftex = stoneTexture(scene, false, TH.ground);
  ftex.uScale = span / 4;
  ftex.vScale = span / 4;
  gmat.diffuseTexture = ftex;
  gmat.specularColor = new B.Color3(0, 0, 0);
  ground.material = gmat;
  ground.checkCollisions = true;

  return scene;
}

/** Bevels and weathering are baked once into each shared material. */
export function stoneTexture(scene, wall, color) {
  const size = 512;
  const tex = new B.DynamicTexture(wall ? "masonry" : "slate", size, scene, true);
  const ctx = tex.getContext();
  const base = B.Color3.FromHexString(color);
  const w = size / 4, h = wall ? 64 : 128;
  ctx.fillStyle = "#343943";
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += h) {
    const offset = wall && (y / h) % 2 ? w / 2 : 0;
    for (let col = 0; col < 4; col++) {
      const shade = 0.85 + Math.random() * 0.15;
      // Repeat the split block at the opposite edge with identical shading.
      for (let x = col * w - offset; x < size; x += size) {
        ctx.fillStyle = base.scale(shade).toHexString();
        ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
        const bevel = ctx.createLinearGradient(0, y, 0, y + h);
        bevel.addColorStop(0, "#ffffff70");
        bevel.addColorStop(0.06, "#ffffff09");
        bevel.addColorStop(0.91, "#10162712");
        bevel.addColorStop(1, "#10162799");
        ctx.fillStyle = bevel;
        ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
        ctx.fillStyle = "#11172640";
        ctx.fillRect(x + 1, y + 1, 3, h - 2);
      }
    }
  }
  const pixels = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grit = (Math.random() - 0.5) * 16;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += grit;
  }
  ctx.putImageData(pixels, 0, 0);
  if (wall) {
    const shade = ctx.createLinearGradient(0, 0, 0, size);
    shade.addColorStop(0, "#fff1cf33");
    shade.addColorStop(0.12, "#10182d00");
    shade.addColorStop(0.7, "#10182d15");
    shade.addColorStop(1, "#0a1123aa");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
  }
  tex.wrapU = tex.wrapV = B.Texture.WRAP_ADDRESSMODE;
  tex.update();
  return tex;
}

// Low-cost, camera-facing embers with soft edges. The depth buffer hides
// particles on the far side of a wall.
export function addAsh(scene, body) {
  if (CFG.scene !== "dungeon") return;
  const motes = new B.ParticleSystem("cinders", 125, scene);
  const sprite = new B.DynamicTexture("ember", 32, scene, false);
  const ctx = sprite.getContext();
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(0.22, "#fff9");
  glow.addColorStop(1, "#fff0");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 32, 32);
  sprite.hasAlpha = true;
  sprite.update();
  motes.particleTexture = sprite;
  motes.emitter = body;
  motes.minEmitBox = new B.Vector3(-4, -0.8, -4);
  motes.maxEmitBox = new B.Vector3(4, 1.3, 4);
  motes.direction1 = new B.Vector3(-0.15, 0.14, -0.1);
  motes.direction2 = new B.Vector3(0.12, 0.48, 0.14);
  motes.color1 = new B.Color4(1, 0.38, 0.1, 0.74);
  motes.color2 = new B.Color4(1, 0.77, 0.42, 0.44);
  motes.colorDead = new B.Color4(0.45, 0.06, 0, 0);
  motes.minSize = 0.012;
  motes.maxSize = 0.047;
  motes.minLifeTime = 1.2;
  motes.maxLifeTime = 3.6;
  motes.emitRate = 52;
  motes.updateSpeed = 0.016;
  motes.start();
}
