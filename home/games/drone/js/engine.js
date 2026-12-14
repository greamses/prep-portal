import { CFG } from "./config.js";

import { elevation, bank } from './terrain.js';
import { buildValley } from './valley.js';

const B = window.BABYLON;

export function createEngine(canvas) {
  const engine = new B.Engine(canvas, true, {
    preserveDrawingBuffer: false,
    stencil: true,
    antialias: true,
  });
  engine.setHardwareScalingLevel(1 / Math.min(1.5, window.devicePixelRatio || 1));
  return engine;
}

export async function createScene(engine) {
  const scene = new B.Scene(engine);
  scene.clearColor = B.Color4.FromHexString(CFG.sky + "ff");
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogColor = B.Color3.FromHexString(CFG.fog);
  scene.fogDensity = CFG.fogD;

  // ── lights + sun shadows ──────────────────────────────────────────────────
  const hemi = new B.HemisphericLight("hemi", new B.Vector3(0, 1, 0), scene);
  hemi.intensity = 0.52;
  hemi.diffuse = new B.Color3(1, 0.99, 0.95);
  hemi.groundColor = new B.Color3(0.42, 0.5, 0.4);

  const sun = new B.DirectionalLight("sun", new B.Vector3(-0.55, -1, -0.4), scene);
  sun.position = new B.Vector3(120, 200, 90);
  sun.intensity = 1.14;
  sun.diffuse = new B.Color3(1, 0.94, 0.83);

  const shadowGen = new B.ShadowGenerator(2048, sun);
  shadowGen.useBlurExponentialShadowMap = true;
  shadowGen.blurKernel = 6;
  shadowGen.getShadowMap().refreshRate = 4;
  shadowGen.darkness = 0.42;
  sun.shadowMinZ = -700;
  sun.shadowMaxZ = 1300;

  // ── grass ground ──────────────────────────────────────────────────────────
  // Poly Haven, CC0 https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
  const sky = new B.HDRCubeTexture("/home/games/drone/assets/sky.hdr", scene, 256);
  scene.environmentTexture = sky;
  scene.environmentIntensity = 0.45;
  const dome = scene.createDefaultSkybox(sky, true, 3000, 0);
  dome.applyFog = false;
  dome.material.reflectionTexture.level = 0.65;
  const image = scene.imageProcessingConfiguration;
  image.toneMappingEnabled = true;
  image.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  image.exposure = 1.15;


  const span = 1600;
  const ground = B.MeshBuilder.CreateGround("valley", { width: span, height: span, subdivisions: 320 }, scene);
  const points = ground.getVerticesData(B.VertexBuffer.PositionKind);
  const colors = [];
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i], z = points[i + 2];
    const y = points[i + 1] = elevation(x, z);
    const slope = Math.hypot(elevation(x + 1, z) - y, elevation(x, z + 1) - y);
    const shade = 0.86 + 0.1 * Math.sin(x / 22 + z / 17) + Math.random() * 0.07;
    const rock = Math.min(1, Math.max(0, slope - 0.36, (y - 55) / 42));
    if (bank(x, z) < 5) colors.push(1.5, 1.25, 1.45, 1);
    else colors.push(shade + rock * 0.33, shade + rock * 0.16, shade + rock * 1.05, 1);
  }
  const normals = [];
  B.VertexData.ComputeNormals(points, ground.getIndices(), normals);
  ground.setVerticesData(B.VertexBuffer.PositionKind, points);
  ground.setVerticesData(B.VertexBuffer.NormalKind, normals);
  ground.setVerticesData(B.VertexBuffer.ColorKind, colors);
  const gmat = new B.StandardMaterial("groundMat", scene);
  const grass = makeGrassTexture(scene);
  grass.uScale = span / 48;
  grass.vScale = span / 48;
  gmat.diffuseTexture = grass;
  gmat.specularColor = new B.Color3(0, 0, 0);
  ground.material = gmat;
  ground.receiveShadows = true;


  scene.metadata = { shadowGen, obstacles: [] };
  buildValley(scene, shadowGen);
  return scene;
}

function makeGrassTexture(scene) {
  const S = 512;
  const tex = new B.DynamicTexture("grass", { width: S, height: S }, scene, true);
  const ctx = tex.getContext();
  // Periodic multi-scale colour variation, from coarse pasture to individual blades.
  const pixels = ctx.createImageData(S, S);
  const noise = new Float32Array(S * S);
  for (let n = 4; n <= S; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, () => Math.random() - 0.5);
    const at = (x, y) => grid[(y % n) * n + x % n];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x * n / S, v = y * n / S;
      const a = Math.floor(u), b = Math.floor(v);
      const row = j => at(a, j) * (1 - u + a) + at(a + 1, j) * (u - a);
      noise[y * S + x] += (row(b) * (1 - v + b) + row(b + 1) * (v - b)) * (n === S ? 52 : 23);
    }
  }
  noise.forEach((v, i) => {
    pixels.data.set([110 + v, 125 + v * 0.78, 69 + v * 0.56, 255], i * 4);
  });
  ctx.putImageData(pixels, 0, 0);
  return wrap(tex);
}

function wrap(tex) {
  tex.wrapU = B.Texture.WRAP_ADDRESSMODE;
  tex.wrapV = B.Texture.WRAP_ADDRESSMODE;
  tex.update();
  return tex;
}
