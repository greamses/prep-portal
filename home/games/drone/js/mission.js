import { floor, river } from "./terrain.js";

export const modes = ["Free flight", "River rush", "Signal hunt", "Slipstream"];
const point = ([x, z, height]) => ({ x, z, y: floor(x, z) + height });
export const route = [
  [0, 68, 10], [26, 146, 24], [95, 202, 36], [168, 224, 25],
  [river(146), 146, 19], [river(60), 60, 13], [river(-24), -24, 11],
  [river(-118), -118, 17], [river(-202), -202, 28],
  [28, -207, 35], [-30, -134, 22], [0, -54, 12],
].map(point);
export const sites = [[-234, 80, 23], [330, 288, 24], [128, -300, 23],
  [-313, -278, 26], [-94, 381, 25]].map(point);

export function glider(t) {
  const a = t * 0.125;
  const x = 156 * Math.sin(a), z = 192 * Math.cos(a);
  return { x, z, y: 61 + 17 * Math.sin(2 * a), yaw: Math.atan2(156 * Math.cos(a), -192 * Math.sin(a)) };
}

export function gateNormal(i) {
  const a = route[i - 1] || { x: 0, z: 0 };
  const b = route[i + 1] || { x: 0, z: 0 };
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
}

// Intersect the actual flight segment with the hoop plane, even on slow frames.
export function crossed(a, b, i) {
  const g = route[i], n = gateNormal(i);
  const side = p => (p.x - g.x) * n.x + (p.z - g.z) * n.z;
  const from = side(a), to = side(b);
  if (from * to > 0 || from === to) return false;
  const t = from / (from - to);
  return Math.hypot(...["x", "y", "z"].map(k => a[k] + t * (b[k] - a[k]) - g[k])) < 10;
}

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function createMission(mode, notify) {
  const found = new Set();
  const state = { mode, target: null, index: 0, elapsed: 0, charge: 0, done: false, found };
  function finish(message) {
    state.done = true;
    state.target = null;
    state.hint = "Choose another flight or replay";
    state.status = message;
    notify(message);
  }
  state.tick = (dt, prev, p, speed) => {
    if (state.done) return;
    if (mode === 0) {
      state.status = "Kestrel Valley";
      state.hint = "Explore or choose a challenge";
      return;
    }
    if (mode === 1) {
      if (state.index) state.elapsed += dt;
      if (crossed(prev, p, state.index)) {
        state.index++;
        if (state.index === route.length) {
          const time = state.elapsed.toFixed(2);
          let best = state.elapsed;
          try {
            best = Math.min(Number(localStorage.getItem("valley.lap")) || Infinity, best);
            localStorage.setItem("valley.lap", String(best));
          } catch {}
          return finish(time + "s  /  Best " + best.toFixed(2) + "s");
        }
        notify(state.index === 1 ? "Clock started" : "Gate " + state.index + " clear");
      }
      state.target = route[state.index];
      state.status = "Gate " + (state.index + 1) + " / " + route.length;
      state.hint = state.index ? state.elapsed.toFixed(1) + "s   ·   Beat 38 seconds" : "Fly through the first ring to start";
    }
    if (mode === 2) {
      const remaining = sites.filter(site => !found.has(site));
      const target = remaining.sort((a, b) => distance(p, a) - distance(p, b))[0];
      const near = distance(p, target) < 16;
      state.target = target;
      state.charge = near && speed < 5 ? state.charge + dt : 0;
      state.status = "Signals " + found.size + " / " + sites.length;
      state.hint = near ? speed < 5 ? "Scanning " + Math.floor(state.charge * 50) + "%" : "Release thrust to scan" : "Hover within 32 m for 2 seconds";
      if (state.charge >= 2) {
        found.add(target);
        state.charge = 0;
        if (found.size === sites.length) return finish("All signals recovered");
        notify("Signal recovered");
      }
    }
    if (mode === 3) {
      state.elapsed += dt;
      const lead = glider(state.elapsed);
      state.target = { x: lead.x - 23 * Math.sin(lead.yaw), y: lead.y, z: lead.z - 23 * Math.cos(lead.yaw) };
      const locked = distance(p, state.target) < 18;
      state.charge = Math.max(0, state.charge + dt * (locked ? 1 : -0.25));
      state.status = "Formation " + Math.floor(state.charge / 12 * 100) + "%";
      state.hint = locked ? "Hold formation" : "Follow the glider inside its wake";
      if (state.charge >= 12) finish("Formation mastered");
    }
  };
  return state;
}

export function createMarkers(scene) {
  const B = window.BABYLON;
  function glow(hex) {
    const m = new B.StandardMaterial("signal", scene);
    m.disableLighting = true;
    m.emissiveColor = B.Color3.FromHexString(hex).scale(1.8);
    return m;
  }
  const mint = glow("#42ffce"), gold = glow("#ff9a36"), white = glow("#ffffff");
  const rings = [0, 1].map(i => {
    const m = B.MeshBuilder.CreateTorus("gate", { thickness: i ? 0.32 : 0.66, diameter: 20, tessellation: 64 }, scene);
    m.material = i ? white : mint;
    m.rotation.x = Math.PI / 2;
    return m;
  });
  const signals = sites.map(site => {
    const m = B.MeshBuilder.CreatePolyhedron("beacon", { type: 1, size: 3 }, scene);
    m.position.set(site.x, site.y, site.z);
    m.scaling.y = 1.7;
    m.material = gold;
    return m;
  });
  const plane = new B.TransformNode("sailplane", scene);
  for (const [width, depth, z, y, height] of [[18, 1.4, 1, 0, 0.3], [1, 9, 0, 0, 1], [4, 1, -4, 0.9, 0.24], [0.24, 1, -4, 0.6, 1.8]]) {
    const part = B.MeshBuilder.CreateBox("glider", { width, height, depth }, scene);
    part.material = width > 1 ? white : gold;
    part.position.set(0, y, z);
    part.parent = plane;
  }
  return state => {
    const chase = state.mode === 3 && !state.done;
    plane.setEnabled(chase);
    if (chase) {
      const lead = glider(state.elapsed);
      plane.position.set(lead.x, lead.y, lead.z);
      plane.rotation.set(-0.16 * Math.cos(state.elapsed * 0.25), lead.yaw, -0.24);
    }
    rings.forEach((ring, i) => {
      const index = state.index + i;
      const race = state.mode === 1 && !state.done && index < route.length;
      ring.setEnabled(race || (chase && !i));
      if (race) {
        ring.position.set(route[index].x, route[index].y, route[index].z);
        const n = gateNormal(index);
        ring.rotation.y = Math.atan2(n.x, n.z);
      } else if (chase && !i) {
        ring.position.set(state.target.x, state.target.y, state.target.z);
        ring.rotation.y = plane.rotation.y;
      }
    });
    signals.forEach((m, i) => {
      m.setEnabled(state.mode === 2 && !state.found.has(sites[i]));
      m.rotation.y = performance.now() * 0.001;
    });
  };
}
