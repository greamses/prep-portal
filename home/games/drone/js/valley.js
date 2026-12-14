import { river, bank, elevation } from "./terrain.js";

const B = window.BABYLON;
const V = B.Vector3;
const tau = Math.PI * 2;

// A repeatable forest keeps racing lines and clearings consistent between visits.
function seeded(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

// Each spruce has a tapered bole and irregular, drooping sprays of needles.
// Bake the branch fans once per species, then draw whole groves as instances.
function spruce(scene, random, species) {
  const positions = [], indices = [], colors = [];
  function vertex(x, y, z, rgb) {
    positions.push(x, y, z);
    colors.push(...rgb, 1);
    return positions.length / 3 - 1;
  }
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6, b = a + tau / 6;
    const n = vertex(0, 0.98, 0, [0.17, 0.12, 0.09]);
    for (const t of [a, b]) vertex(0.017 * Math.cos(t), 0, 0.017 * Math.sin(t), [0.26, 0.2, 0.13]);
    indices.push(n, n + 1, n + 2);
  }
  for (let j = 0; j < 65; j++) {
    const t = j / 65, y = 0.17 + t * 0.83;
    const angle = j * 2.4 + random() * 0.6;
    const c = Math.cos(angle), s = Math.sin(angle);
    const reach = (0.15 + species * 0.025) * (0.64 + random() * 0.52) * (1 - t) ** 0.7;
    const light = (0.48 + t * 0.37 + random() * 0.32);
    const point = (u, v, h, k) => {
      const f = k * light;
      return vertex(reach * (u * c - v * s), y + h, reach * (u * s + v * c),
        [(0.19 + species * 0.027) * f, 0.35 * f, (0.26 - species * 0.045) * f]);
    };
    const base = point(0, 0, 0, 0.53);
    const spine = point(0.52, 0, -reach * 0.17, 0.87);
    for (const side of [-1, 1]) {
      let prev = base;
      for (let i = 1; i <= 7; i++) {
        const u = i / 7;
        const tip = i % 2 ? 0.21 : 0;
        const next = point(u + tip, side * (1 - u) * (0.27 + tip),
          -reach * (0.27 * u + random() * 0.28 + tip * 0.6), 1 + random() * 0.34);
        indices.push(spine, prev, next);
        prev = next;
      }
    }
  }
  const data = new B.VertexData();
  data.positions = positions;
  data.indices = indices;
  data.colors = colors;
  data.normals = [];
  B.VertexData.ComputeNormals(positions, indices, data.normals);
  const mesh = new B.Mesh("mountain spruce", scene);
  data.applyToMesh(mesh);
  const mat = new B.StandardMaterial("needles", scene);
  mat.backFaceCulling = false;
  mat.twoSidedLighting = true;
  mat.specularColor = B.Color3.Black();
  mesh.material = mat;
  mesh.receiveShadows = true;
  return mesh;
}

export function buildValley(scene, shadows) {
  const random = seeded(47);
  const materials = new Map(), batches = new Map();
  function material(hex, glow = 0) {
    const key = hex + glow;
    if (!materials.has(key)) {
      const m = new B.StandardMaterial(key, scene);
      m.diffuseColor = B.Color3.FromHexString(hex);
      m.specularColor = new B.Color3(0.08, 0.08, 0.08);
      m.emissiveColor = m.diffuseColor.scale(glow);
      materials.set(key, m);
    }
    return materials.get(key);
  }
  function box(x, y, z, width, height, depth, color, glow = 0) {
    const mesh = B.MeshBuilder.CreateBox("structure", { width, height, depth }, scene);
    mesh.position.set(x, y, z);
    mesh.material = material(color, glow);
    if (!batches.has(mesh.material)) batches.set(mesh.material, []);
    batches.get(mesh.material).push(mesh);
    return mesh;
  }

  // Runway 36, threshold stripes, approach lights and a pair of open hangars.
  box(0, 0.01, 0, 25, 0.1, 182, "#41454a");
  for (let i = -8; i <= 8; i++) {
    box(0, 0.09, i * 10, 0.38, 0.04, 5, "#f2e9d2");
    for (const side of [-1, 1]) box(side * 12.3, 0.18, i * 10, 0.35, 0.3, 0.55, "#6de9fc", 2);
  }
  for (const side of [-1, 1]) {
    box(side * 11, 0.09, 0, 0.23, 0.04, 180, "#ede3d2");
    for (let j = 1; j <= 6; j++) for (const end of [-84, 84])
      box(side * (1 + j * 1.38), 0.1, end, 0.8, 0.04, 9, "#fff7e9");
  }
  box(-32, 0, 17, 40, 0.08, 74, "#777878");
  for (const z of [0, 34]) {
    box(-57, 5, z, 0.6, 10, 26, "#34444b");
    for (const side of [-1, 1]) box(-46, 5, z + side * 13, 22, 10, 0.6, "#5b6869");
    box(-46, 10, z, 24, 0.8, 28, "#a3afb0");
    box(-34, 9.4, z, 0.6, 1.2, 28, "#d88037");
    for (let i = -12; i <= 12; i += 3) box(-46, 10.45, z + i, 24, 0.16, 0.22, "#728182");
    scene.metadata.obstacles.push([-46, z, 14, 11]);
  }

  const water = B.MeshBuilder.CreateGround("river", { width: 1600, height: 1600 }, scene);
  water.position.y = -1;
  const surface = new B.PBRMaterial("glacial water", scene);
  surface.albedoColor = B.Color3.FromHexString("#12464f");
  surface.roughness = 0.24;
  surface.metallic = 0.28;
  const ripples = new B.DynamicTexture("ripples", 256, scene, true);
  const ctx = ripples.getContext();
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = "rgb(" + (115 + random() * 24) + "," + (94 + random() * 65) + ",250)";
    ctx.fillRect(x, y, 4, 1);
  }
  ripples.update();
  ripples.uScale = ripples.vScale = 36;
  surface.bumpTexture = ripples;
  water.material = surface;
  water.receiveShadows = true;

  const rotors = [];
  for (const [x, z] of [[-215, 115], [-270, 55], [-315, -12], [-348, -88], [-377, -162]]) {
    const y = elevation(x, z);
    const mast = B.MeshBuilder.CreateCylinder("wind turbine", { height: 46, diameterTop: 1.5, diameterBottom: 3.4 }, scene);
    mast.position.set(x, y + 22, z);
    mast.material = material("#eeeae2");
    shadows.addShadowCaster(mast);
    box(x, y + 45, z, 3, 3, 6, "#faf7ee");
    const hub = new B.TransformNode("rotor", scene);
    hub.position.set(x, y + 45, z - 3.5);
    hub.rotation.z = random() * tau;
    rotors.push(hub);
    for (let i = 0; i < 3; i++) {
      const blade = B.MeshBuilder.CreateCylinder("blade", { diameterTop: 0.28, diameterBottom: 1.6, height: 19, tessellation: 5 }, scene);
      blade.parent = hub;
      const a = i * tau / 3;
      blade.rotation.z = a;
      blade.position.set(-9.5 * Math.sin(a), 9.5 * Math.cos(a), 0);
      blade.material = mast.material;
      shadows.addShadowCaster(blade);
    }
    scene.metadata.obstacles.push([x, z, 3, y + 46]);
  }
  for (const z of [-160, 146]) {
    const x = river(z);
    box(x, 6, z, 124, 1, 9, "#52595e");
    for (const side of [-1, 1]) {
      box(x, 7, z + 4 * side, 124, 1.4, 0.32, "#bf6337");
      for (const offset of [15, 36, 57]) box(x + offset * side, 1, z, 2, 10, 8, "#888477");
      box(x + side * 68, 3, z, 16, 1, 9, "#52595e").rotation.z = -side * 0.39;
    }
    for (let i = -58; i <= 58; i += 8) box(x + i, 6.55, z, 4, 0.05, 0.2, "#f2c971");
  }
  for (const meshes of batches.values()) {
    const merged = B.Mesh.MergeMeshes(meshes, true, true);
    merged.receiveShadows = true;
    shadows.addShadowCaster(merged);
  }
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.1, scene.getEngine().getDeltaTime() / 1000);
    for (const hub of rotors) hub.rotation.z += 0.78 * dt;
    ripples.vOffset += dt * 0.014;
  });

  const groves = new Map();
  const foothills = [[42, 65], [-34, 100], [74, 76], [-66, 135], [54, 182], [-98, 230], [106, -40]];
  for (let i = 0; i < 103; i++) {
    const [cx, cz] = foothills[i] || [random() * 980 - 490, random() * 980 - 490];
    for (let j = 0; j < 14; j++) {
      const x = cx + (random() - 0.5) * 94, z = cz + (random() - 0.5) * 94;
      if (bank(x, z) < 6 || (x > -70 && x < 22 && Math.abs(z) < 104)) continue;
      if (Math.abs(x - river(z)) < 92 && Math.min(Math.abs(z - 146), Math.abs(z + 160)) < 10) continue;
      if (Math.abs(x) < 17 && Math.abs(z) < 165) continue;
      if (Math.hypot(x - 26, z - 146) < 15 || Math.hypot(x + 30, z + 134) < 15) continue;
      const y = elevation(x, z);
      if (y > 64) continue;
      const h = 7 + random() * 13;
      const m = B.Matrix.Compose(new V(h, h, h), B.Quaternion.RotationYawPitchRoll(random() * tau, 0, 0), new V(x, y - 0.5, z));
      const cell = Math.floor((x + 600) / 150) + 10 * Math.floor((z + 600) / 150);
      if (!groves.has(cell)) groves.set(cell, []);
      groves.get(cell).push(...m.asArray());
      scene.metadata.obstacles.push([x, z, h * 0.14, y + h]);
    }
  }
  const species = [0, 1, 2].map(i => spruce(scene, random, i));
  for (const tree of species) tree.setEnabled(false);
  groves.forEach((matrices, i) => {
    const mesh = species[i % 3].clone("grove" + i);
    // Each grove owns its instance matrix vertex buffers.
    mesh.makeGeometryUnique();
    mesh.setEnabled(true);
    mesh.thinInstanceSetBuffer("matrix", new Float32Array(matrices), 16);
    shadows.addShadowCaster(mesh);
  });
}
