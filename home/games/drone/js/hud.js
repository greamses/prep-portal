import { bearingFromTo, norm360 } from "./bearing.js";
import { distance, route, sites } from "./mission.js";
import { river, elevation } from "./terrain.js";

const $ = id => document.getElementById(id);
const mint = "#63ffce";
const amber = "#ffd285";
const bearing = n => String(Math.round(norm360(n)) % 360).padStart(3, "0") + "°";

function chart() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 300;
  const c = tile.getContext("2d");
  c.translate(150, 150);
  c.scale(0.3, -0.3);
  for (let x = -500; x < 500; x += 5) for (let z = -500; z < 500; z += 5) {
    const h = elevation(x, z);
    c.fillStyle = "hsl(168 23% " + (14 + h / 5 + Math.floor(h / 15) * 2) + "%)";
    c.fillRect(x, z, 5.2, 5.2);
  }
  c.strokeStyle = "#509aac";
  c.lineWidth = 39;
  c.beginPath();
  for (let z = -500; z <= 500; z += 5) c.lineTo(river(z), z);
  c.stroke();
  c.fillStyle = "#e7e6d6";
  c.fillRect(-7, -90, 14, 180);
  c.fillStyle = "#b1c4c6";
  for (let i = 0; i < 5; i++) c.fillRect(-215 - i * 41, 115 - i * 69, 15, 15);
  return tile;
}

export function createHud(scene, drone) {
  const B = window.BABYLON, canvas = $("instruments"), c = canvas.getContext("2d");
  const map = chart();
  const text = (s, x, y, size, color = "white") => {
    c.font = "bold " + size + "px monospace";
    c.fillStyle = color;
    c.fillText(s, x, y);
  };
  function circle(x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    else c.stroke();
  }
  let deadline = 0;
  function notify(message) {
    $("notice").textContent = message;
    deadline = performance.now() + 1700;
  }

  function draw(state, energy, boosting) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, w, h);
    c.textAlign = "center";
    c.shadowColor = "#06141c";
    c.shadowBlur = 4;
    const compact = w < 850 || h < 480;
    const p = drone.position, heading = drone.bearing, target = state.target;
    const edge = Math.max(Math.abs(p.x), Math.abs(p.z)) > 445;
    $("objective").textContent = state.status;
    $("guide").textContent = edge ? "Boundary • Turn back toward the runway" : state.hint;
    $("notice").hidden = performance.now() > deadline;
    $("velocity").textContent = Math.round(drone.speed * 2);
    $("height").textContent = drone.altitudeM;
    $("fuel").style.transform = "scaleX(" + energy + ")";
    $("power").classList.toggle("active", boosting);

    const mid = w / 2;
    if (w > 520) {
      const spacing = compact ? 2 : 3.2;
      for (let n = Math.ceil((heading - 38) / 5) * 5; n <= heading + 38; n += 5) {
        const x = mid + (n - heading) * spacing;
        c.fillStyle = "#ffffffc9";
        c.fillRect(x, 14, 1, n % 15 ? 4 : 9);
        if (!(n % 15)) text(["N", "E", "S", "W"][norm360(n) / 90] || norm360(n), x, 35, 10);
      }
      text("▼", mid, 13, 13, mint);
      text(bearing(heading), mid, 55, 16);
    }
    const size = compact ? 86 : 146, k = size / 1000;
    c.save();
    c.translate(w - size / 2 - 17, size / 2 + 16);
    c.beginPath();
    c.roundRect(-size / 2, -size / 2, size, size, 14);
    c.clip();
    c.globalAlpha = 0.91;
    c.drawImage(map, -size / 2, -size / 2, size, size);
    c.globalAlpha = 1;
    c.strokeStyle = "#c4fff477";
    c.lineWidth = 2;
    c.stroke();
    text("N", 0, -size / 2 + 12, 10);
    if (state.mode === 1) {
      c.beginPath();
      for (const g of route) c.lineTo(g.x * k, -g.z * k);
      c.lineWidth = 1;
      c.stroke();
    }
    if (state.mode === 2) for (const s of sites) if (!state.found.has(s)) circle(s.x * k, -s.z * k, 2, amber);
    if (target) circle(target.x * k, -target.z * k, 4, mint);
    c.translate(p.x * k, -p.z * k);
    c.rotate(heading * Math.PI / 180);
    c.fillStyle = "white";
    c.beginPath();
    c.moveTo(0, -8); c.lineTo(5, 6); c.lineTo(0, 3); c.lineTo(-5, 6);
    c.fill();
    c.restore();

    if (!target) return;
    const delta = norm360(bearingFromTo(p.x, p.z, target.x, target.z) - heading + 180) - 180;
    const screen = B.Vector3.Project(new B.Vector3(target.x, target.y, target.z), B.Matrix.Identity(),
      scene.getTransformMatrix(), new B.Viewport(0, 0, w, h));
    const behind = screen.z > 1 || screen.z < 0;
    const x = Math.min(w * 0.82, Math.max(w * 0.18, behind ? (delta < 0 ? 0 : w) : screen.x));
    const y = Math.min(h * 0.68, Math.max(h * 0.27, behind ? h / 2 : screen.y));
    const off = behind || Math.abs(screen.x - x) > 2 || Math.abs(screen.y - y) > 2;
    const dy = Math.round((target.y - p.y) * 2);
    const meters = Math.round(distance(p, target) * 2);
    if (off) text(behind || Math.abs(screen.x - x) > 2 ? (delta < 0 ? "◀" : "▶") : (dy > 0 ? "▲" : "▼"), x, y, 22, mint);
    else if (meters > 120) text("◇", x, y, 22, mint);
    const label = meters + "m" + (Math.abs(dy) > 9 ? "  " + (dy > 0 ? "↑" : "↓") + Math.abs(dy) + "m" : "");
    text(label, x, y - (meters < 85 ? 39 : 19), 13);
  }
  return { draw, notify };
}
