/* The models that more than one machine uses: slotted masses, the spring
   balance and printed labels. */
export const SIZE = { 1: [1.0, 0.9], 2: [1.2, 1.2], 5: [1.35, 1.9] }; // across, tall

export function createBits(stage) {
  const put = (mesh, at, material, meta, parent) => {
    mesh.position = at;
    mesh.material = material;
    mesh.metadata = meta;
    mesh.parent = parent;
    return mesh;
  };
  const cyl = (d, h, at, material, meta, parent, tess = 32) => put(
    stage.B.MeshBuilder.CreateCylinder("c", { diameter: d, height: h, tessellation: tess }, stage.scene), at, material, meta, parent);

  const words = new Map();
  function writing(text, width, height, at, parent, paper = "#fffdf8", meta = null) {
    const { B } = stage;
    const key = `${text}|${paper}`;
    if (!words.has(key)) {
      const w = Math.round(width * 128), h = Math.round(height * 128);
      const tex = new B.DynamicTexture("words", { width: w, height: h }, stage.scene, true);
      const g = tex.getContext();
      g.fillStyle = paper;
      g.fillRect(0, 0, w, h);
      tex.drawText(text, null, h * 0.72, `700 ${Math.round(h * 0.62)}px 'JetBrains Mono', monospace`, "#17161a", null);
      const m = new B.StandardMaterial("wordsMat", stage.scene);
      m.emissiveTexture = tex;
      m.disableLighting = true;
      words.set(key, m);
    }
    const plane = put(B.MeshBuilder.CreatePlane("words", { width, height }, stage.scene), at, words.get(key), meta, parent);
    plane.isPickable = !!meta;
    return plane;
  }

  /* a slotted brass mass with its knob */
  function weight(kg, at, parent, meta) {
    const { V, models } = stage;
    const brass = models.mat("#d6a93c", { metal: 0.9, rough: 0.3 });
    const [d, h] = SIZE[kg];
    cyl(d, h, V(at.x, at.y + h / 2, at.z), brass, meta, parent);
    cyl(d * 0.86, 0.14, V(at.x, at.y + h + 0.06, at.z), brass, meta, parent);
    cyl(d * 0.22, 0.26, V(at.x, at.y + h + 0.22, at.z), brass, meta, parent);
    cyl(d * 0.42, 0.18, V(at.x, at.y + h + 0.42, at.z), brass, meta, parent);
    writing(`${kg}kg`, d * 0.82, 0.46, V(at.x, at.y + h / 2, at.z - d / 2 - 0.03), parent, "#f6dc93", meta);
    return h + 0.55;
  }

  /* a spring balance: a ring, a clear tube with its marks, and a hook */
  function balance(x, y, reading, parent, meta, tagAt = 5.4) {
    const { B, V, models } = stage;
    const steel = models.mat("#cfd3d9", { metal: 0.9, rough: 0.3 });
    const red = models.mat("#d62828", { rough: 0.35 });
    const ring = (d, at) => {
      const m = put(B.MeshBuilder.CreateTorus("ring", { diameter: d, thickness: 0.14, tessellation: 24 }, stage.scene), at, steel, meta, parent);
      m.rotation.x = Math.PI / 2;
    };
    ring(0.55, V(x, y + 0.3, 0));
    cyl(0.12, 0.9, V(x, y + 0.9, 0), steel, meta, parent);
    cyl(0.9, 2.6, V(x, y + 2.6, 0), models.mat("#eef4f8", { rough: 0.2 }), meta, parent);
    cyl(0.96, 0.3, V(x, y + 1.3, 0), red, meta, parent);
    cyl(0.96, 0.3, V(x, y + 3.9, 0), red, meta, parent);
    for (let k = 0; k <= 8; k++) put(B.MeshBuilder.CreateBox("mark", { width: k % 2 ? 0.2 : 0.36, height: 0.04, depth: 0.02 }, stage.scene), V(x, y + 1.7 + k * 0.23, -0.46), models.mat("#17161a"), meta, parent);
    ring(0.7, V(x, y + 4.35, 0));
    writing(reading, 2.3, 0.8, V(x, y + tagAt, 0), parent, "#fff3a8", meta);
  }

  return { put, cyl, writing, weight, balance };
}
