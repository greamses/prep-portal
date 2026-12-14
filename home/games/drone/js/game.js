import { createEngine, createScene } from "./engine.js";
import { createDrone } from "./drone.js";
import { createControls } from "./controls.js";
import { createJoystick } from "./joystick.js";
import { createMission, createMarkers, modes } from "./mission.js";
import { createHud } from "./hud.js";
import { initGameViewport } from "/utils/components/game-viewport.js";

const $ = id => document.getElementById(id);

export async function startGame(progress = () => {}) {
  const engine = createEngine($("dr-canvas"));
  const scene = await createScene(engine);
  progress(0.81);
  const drone = await createDrone(scene);
  progress(0.94);
  let flying = false;
  const stick = side => createJoystick($("dr-joy-" + side + "-ring"), $("dr-joy-" + side + "-knob"));
  const controls = createControls({ left: stick("l"), right: stick("r") });
  const markers = createMarkers(scene);
  const hud = createHud(scene, drone);
  let state, energy = 1, held = false, depleted = false;
  const choices = [...document.querySelectorAll("[data-flight]")];
  function select(mode, reset = false) {
    state = createMission(mode, hud.notify);
    choices.forEach((button, i) => button.setAttribute("aria-pressed", String(i === mode)));
    if (reset || mode === 1) {
      drone.reset();
      energy = 1;
      depleted = false;
    }
    hud.notify(modes[mode]);
  }
  choices.forEach((button, i) => button.onclick = () => select(i));
  $("home-flight").onclick = () => select(state.mode, true);
  const boost = $("power");
  boost.onpointerdown = e => {
    boost.setPointerCapture(e.pointerId);
    held = true;
  };
  boost.onlostpointercapture = boost.onpointerup = boost.onpointercancel = () => { held = false; };
  window.addEventListener("blur", () => { held = false; });
  window.addEventListener("keydown", e => {
    if (!flying || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^Digit[1-4]$/.test(e.code)) select(Number(e.code.slice(-1)) - 1);
    if (e.code === "KeyR") select(state.mode, true);
    if (e.code === "KeyH") document.querySelector(".drone-stage").classList.toggle("clean");
  });
  function launch(mode) {
    select(mode, true);
    flying = true;
  }
  initGameViewport({ stage: ".drone-stage", onResize: () => engine.resize() });
  const previous = drone.position.clone();
  engine.runRenderLoop(() => {
    if (!flying) {
      scene.render();
      return;
    }
    const dt = Math.min(0.15, engine.getDeltaTime() / 1000);
    const intent = controls.sample();
    if (energy >= 0.32) depleted = false;
    intent.boost = (held || intent.boost) && intent.thrust > 0 && !depleted;
    energy = Math.min(1, Math.max(0, energy + dt * (intent.boost ? -0.29 : 0.105)));
    if (energy === 0) depleted = true;
    previous.copyFrom(drone.position);
    drone.update(intent, dt);
    state.tick(dt, previous, drone.position, drone.speed);
    markers(state);
    scene.render();
    hud.draw(state, energy, intent.boost);
  });
  await new Promise(resolve => scene.executeWhenReady(resolve));
  return { scene, engine, drone, launch };
}
