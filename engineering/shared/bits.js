/* The models that more than one machine uses: slotted masses, the spring
   balance and printed labels. */
export const SIZE = { 1: [1.0, 0.9], 2: [1.2, 1.2], 5: [1.35, 1.9] }; // across, tall
export const stackOf = (kg) => SIZE[kg][1] + 0.55; // a mass and its knob

/* The spring balance: its hand ring to the bottom of its hook, unstretched; how
   stiff its spring is (kg for each unit it stretches); and how far it can go. */
export const SPRING = { rest: 5.45, stiff: 5, most: 3 };

/* varnished beech: a warm base, fine grain lines running the length of the timber
   ("v": up the picture, for an upright post; "h": across it, for a beam or a foot),
   and on an upright, a knot or two */
export function woodPaint(along, seed0) {
  return (g, W, H) => {
    let seed = seed0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const base = g.createLinearGradient(0, 0, W, H);
    base.addColorStop(0, "#d1a26a");
    base.addColorStop(0.5, "#c4915a");
    base.addColorStop(1, "#b98550");
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    const up = along === "v", across = up ? W : H, L = up ? H : W;
    // broad bands of slightly darker and lighter wood first, then the fine lines
    for (let i = 0; i < 14; i++) {
      const at = rnd() * across, wide = 8 + rnd() * 40;
      g.fillStyle = rnd() < 0.5 ? `rgba(120, 72, 32, ${0.04 + rnd() * 0.07})` : `rgba(255, 226, 180, ${0.04 + rnd() * 0.06})`;
      if (up) g.fillRect(at, 0, wide, H); else g.fillRect(0, at, W, wide);
    }
    for (let i = 0; i < 150; i++) {
      const at = rnd() * across, wave = 1 + rnd() * 6, phase = rnd() * 6, k = 1 + rnd() * 2;
      g.strokeStyle = `rgba(104, 60, 26, ${0.05 + rnd() * 0.2})`;
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath();
      for (let t = 0; t <= L; t += 12) {
        const off = Math.sin((t / L) * Math.PI * k + phase) * wave;
        if (up) (t ? g.lineTo(at + off, t) : g.moveTo(at + off, t));
        else (t ? g.lineTo(t, at + off) : g.moveTo(t, at + off));
      }
      g.stroke();
    }
    if (up) {
      for (let n = 0; n < 2; n++) {
        const x = rnd() * W, y = 0.2 * H + rnd() * 0.6 * H;
        for (let r = 3; r < 30; r += 4) {
          g.strokeStyle = `rgba(86, 46, 18, ${0.32 - r / 110})`;
          g.lineWidth = 1.6;
          g.beginPath();
          g.ellipse(x, y, r * 0.7, r * 2.4, 0, 0, 7);
          g.stroke();
        }
      }
    }
  };
}

export function createBits(stage) {
  const { B, V, models } = stage;
  const put = (mesh, at, material, meta, parent) => {
    mesh.position = at;
    mesh.material = material;
    mesh.metadata = meta;
    mesh.parent = parent;
    return mesh;
  };
  const cyl = (d, h, at, material, meta, parent, tess = 32) => put(
    B.MeshBuilder.CreateCylinder("c", { diameter: d, height: h, tessellation: tess }, stage.scene), at, material, meta, parent);

  const paint = (tex, text, w, h, paper) => {
    const g = tex.getContext();
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    tex.drawText(text, null, h * 0.72, `700 ${Math.round(h * 0.62)}px 'JetBrains Mono', monospace`, "#17161a", null);
  };

  /* printed words that never change: one material for each */
  const words = new Map();
  function writing(text, width, height, at, parent, paper = "#fffdf8", meta = null) {
    const key = `${text}|${paper}|${width}`;
    if (!words.has(key)) {
      const w = Math.round(width * 128), h = Math.round(height * 128);
      const tex = new B.DynamicTexture("words", { width: w, height: h }, stage.scene, true);
      paint(tex, text, w, h, paper);
      const m = new B.StandardMaterial("wordsMat", stage.scene);
      m.emissiveTexture = tex;
      m.disableLighting = true;
      words.set(key, m);
    }
    const plane = put(B.MeshBuilder.CreatePlane("words", { width, height }, stage.scene), at, words.get(key), meta, parent);
    plane.isPickable = !!meta;
    return plane;
  }

  /* a label that is rewritten as its reading changes; it always faces you */
  function dial(width, height, parent, paper = "#fff3a8") {
    const w = Math.round(width * 128), h = Math.round(height * 128);
    const tex = new B.DynamicTexture("dial", { width: w, height: h }, stage.scene, true);
    const m = new B.StandardMaterial("dialMat", stage.scene);
    m.emissiveTexture = tex;
    m.disableLighting = true;
    const plane = put(B.MeshBuilder.CreatePlane("dial", { width, height }, stage.scene), V(0, 0, 0), m, null, parent);
    plane.isPickable = false;
    plane.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
    plane.renderingGroupId = 1;
    let shown = null;
    return {
      plane,
      set(text) {
        if (text === shown) return;
        shown = text;
        paint(tex, text, w, h, paper);
      },
    };
  }

  /* a slotted brass mass with its knob */
  function weight(kg, at, parent, meta) {
    const brass = models.mat("#d6a93c", { metal: 0.9, rough: 0.3 });
    const [d, h] = SIZE[kg];
    cyl(d, h, V(at.x, at.y + h / 2, at.z), brass, meta, parent);
    cyl(d * 0.86, 0.14, V(at.x, at.y + h + 0.06, at.z), brass, meta, parent);
    cyl(d * 0.22, 0.26, V(at.x, at.y + h + 0.22, at.z), brass, meta, parent);
    cyl(d * 0.42, 0.18, V(at.x, at.y + h + 0.42, at.z), brass, meta, parent);
    writing(`${kg}kg`, d * 0.82, 0.46, V(at.x, at.y + h / 2, at.z - d / 2 - 0.03), parent, "#f6dc93", meta);
    return stackOf(kg);
  }

  /* A spring balance hung from the hand: a ring, a clear tube with its scale (one
     mark a kilogram), and inside it the spring and a red pointer on a rod that
     comes out at the bottom as the hook. Pull the hook and the spring stretches. */
  function springBalance(parent, meta, words = (kg) => `${kg < 0.05 ? "0" : kg.toFixed(1)} kg`) {
    const steel = models.mat("#cfd3d9", { metal: 0.9, rough: 0.3 });
    const red = models.mat("#d62828", { rough: 0.35 });
    const root = new B.TransformNode("balance", stage.scene);
    root.parent = parent;
    const body = new B.TransformNode("body", stage.scene);
    body.parent = root;
    const ring = (d, at, into) => {
      const m = put(B.MeshBuilder.CreateTorus("ring", { diameter: d, thickness: 0.14, tessellation: 24 }, stage.scene), at, steel, meta, into);
      m.rotation.x = Math.PI / 2;
      return m;
    };
    ring(0.7, V(0, -0.35, 0), body);
    cyl(0.98, 0.26, V(0, -0.82, 0), red, meta, body);
    cyl(0.9, 3.7, V(0, -2.8, 0), models.mat("#eef4f8", { rough: 0.1, alpha: 0.45 }), meta, body);
    cyl(0.98, 0.26, V(0, -4.75, 0), red, meta, body);
    for (let k = 0; k <= 15; k++) {
      put(B.MeshBuilder.CreateBox("mark", { width: k % 5 ? 0.18 : 0.4, height: 0.035, depth: 0.02 }, stage.scene),
        V(-0.12, -1.25 - k / SPRING.stiff, -0.46), models.mat("#17161a"), meta, body);
    }
    // the spring, from the top cap down to the pointer; it is stretched by scaling
    const coil = [];
    for (let k = 0; k <= 160; k++) coil.push(V(Math.cos(k * 0.5) * 0.26, -k / 160, Math.sin(k * 0.5) * 0.26));
    const spring = B.MeshBuilder.CreateTube("spring", { path: coil, radius: 0.035, tessellation: 6 }, stage.scene);
    put(spring, V(0, -0.95, 0), steel, meta, body);
    const slider = new B.TransformNode("slider", stage.scene);
    slider.parent = root;
    const pointer = cyl(0.62, 0.1, V(0, -1.25, 0), red, meta, slider);
    pointer.scaling.z = 0.4;
    cyl(0.1, 3.95, V(0, -3.2, 0), steel, meta, slider);
    ring(0.55, V(0, -5.25, 0), slider);
    const label = dial(2.2, 0.75, parent);
    let flip = 1;
    return {
      root,
      /** hand: where the ring is held; stretch: how far the spring is pulled; up: the
       *  balance points up from its hook (1) or hangs down to it (-1). */
      set(hand, stretch, kg, up = -1) {
        flip = up;
        root.position.copyFrom(hand);
        root.rotation.z = up > 0 ? Math.PI : 0;
        const e = Math.max(0, Math.min(SPRING.most, stretch));
        slider.position.y = -e;
        spring.scaling.y = 0.3 + e; // 0.3 units long at rest
        label.plane.position.set(hand.x + 1.6, hand.y + (up > 0 ? 1.2 : -1.4), hand.z - 0.6);
        label.set(words(kg));
      },
      label: label.plane,
      dispose() { root.dispose(false, false); label.plane.dispose(); },
      get up() { return flip; },
    };
  }

  return { put, cyl, writing, dial, weight, springBalance };
}
