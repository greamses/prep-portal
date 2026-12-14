const el = id => document.getElementById(id);
let percent = -1;

export function initLoader() {
  document.querySelectorAll(".missions, .telemetry").forEach(group => group.inert = true);
  el("retry-flight").onclick = () => location.reload();
  setProgress(0);
}

export function setProgress(fraction) {
  const next = Math.min(100, Math.round(fraction * 100));
  if (next <= percent) return;
  percent = next;
  el("dr-bar-fill").style.width = percent + "%";
  el("dr-bar").setAttribute("aria-valuenow", percent);
  el("dr-loader-pct").textContent = String(percent).padStart(2, "0") + "%";
  const status = percent < 62 ? "Loading flight engine" :
    percent < 72 ? "Preparing 3D models" :
    percent < 81 ? "Mapping Kestrel Valley" :
    percent < 94 ? "Loading aircraft" :
    percent < 100 ? "Preparing runway" : "Ready to fly";
  if (el("dr-loader-status").textContent !== status) el("dr-loader-status").textContent = status;
}

export function finishLoader(launch) {
  setProgress(1);
  const splash = el("dr-loader");
  const options = [...splash.querySelectorAll("[data-launch]")];
  function start(index) {
    if (splash.inert) return;
    launch(index);
    window.removeEventListener("keydown", shortcut);
    splash.inert = true;
    splash.classList.add("depart");
    document.querySelectorAll(".missions, .telemetry").forEach(group => group.inert = false);
    setTimeout(() => splash.remove(), 450);
  }
  function shortcut(event) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (/^Digit[1-4]$/.test(event.code)) start(Number(event.code.slice(-1)) - 1);
    if (event.code === "Enter" && document.activeElement === document.body) start(0);
  }
  options.forEach((button, i) => button.onclick = () => start(i));
  setTimeout(() => {
    el("preflight").hidden = true;
    el("launch-menu").hidden = false;
    window.addEventListener("keydown", shortcut);
  }, 260);
}

export function loaderError(message) {
  el("dr-loader-status").textContent = message;
  el("dr-loader-pct").hidden = el("dr-bar").hidden = true;
  el("retry-flight").hidden = false;
}
