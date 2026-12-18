import {closingWalls} from "./seals.js";
const portrait=matchMedia("(orientation: portrait) and (pointer: coarse)");
import {immersive,onFirstPlay} from "./display.js";
import { setupAudio, cue, footfalls } from "./audio.js";
/* ============================================================================
   3D Maze — game logic (third-person)
   ----------------------------------------------------------------------------
   Builds the engine, a random maze, the Mixamo character (third-person), the
   glowing exit and the hunters. COD-style controls: left stick / WASD move
   relative to the camera, drag or Q/E orbits the camera, the character
   turns to face movement. Imported by main.js after Babylon + glTF loader exist.
   ========================================================================== */

import { createEngine, createScene } from "./engine.js";
import { generateMaze, buildMaze, moveGate } from "./maze.js";
import { createPlayer } from "./player.js";
import { loadCharacter, loadHunters, loadGuide, placeholderCharacter } from "./character.js";
import { createJoystick } from "./joystick.js";
import { initMinimap } from "./minimap.js";
import { createEnemies } from "./enemy.js";
import { createGuide } from "./guide.js";
import { initRiddles, openRiddle, isRiddleOpen, closeRiddle } from "./riddles.js";
import { initSettings } from "./settings.js";
import { CFG } from "./config.js";
import { pickKinds } from "./cast.js";

const B = window.BABYLON;
const $ = (s) => document.querySelector(s);

const canvas = $("#maze-canvas");
let engine, scene, goal, goalPos, won, lost, joy, map, enemies, player;
let alerted = false, alertTimer = null;
let door = null, doorState = "shut", doorBaseY = 0, entranceDoorZ = 0;
let gates = [];
let zombieReady = false;
let playerChar = null;
let guide = null, guidePath = []; // the Erika guide who leads to the exit
let ready = false; // scene fully built (camera exists) — gate the render loop

const keys = new Set();

/* ── input: keyboard + stick → { x: strafe, y: forward, run } ─────────────── */
function readInput() {
  let x = 0, y = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) y += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) y -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
  let stickMag = 0;
  if (joy) { x += joy.value.x; y += -joy.value.y; stickMag = Math.hypot(joy.value.x, joy.value.y); }
  x = Math.max(-1, Math.min(1, x));
  y = Math.max(-1, Math.min(1, y));
  return { x, y, turn: Number(keys.has("KeyE")) - Number(keys.has("KeyQ")), run: keys.has("ShiftLeft") || keys.has("ShiftRight"), stickMag };
}

/* ── grace-period HUD ─────────────────────────────────────────────────────── */
function showGrace(sec) {
  const el = $("#maze-grace");
  if (!el) return;
  el.hidden = false;
  el.classList.remove("is-alert");
  el.textContent = `HUNTER WAKES IN ${sec}`;
}
function flashAlert(message = "HUNTER ACTIVE") {
  const el = $("#maze-grace");
  if (!el) return;
  el.hidden = false;
  el.classList.add("is-alert");
  el.textContent = message;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { el.hidden = true; }, 1300);
}
function hideGrace() {
  clearTimeout(alertTimer);
  const el = $("#maze-grace");
  if (el) el.hidden = true;
}

function endGame(overlayId) {
  $("#" + overlayId).hidden = false;
  $("#maze-hint").hidden = true;
  hideGrace();
  closeRiddle();
}

async function prepareHunters(world, factories) {
  // The first rig is enough to start. Cache alternatives for later encounters.
  zombieReady = false;
  for (const id of pickKinds(CFG.hunter)) {
    try {
      const make = await loadHunters(world, id);
      if (world !== scene) return;
      factories.push(make);
      zombieReady = true;
      if (factories.length > gates.length) break;
    } catch (err) {
      if (world !== scene) return;
      console.warn("Hunter unavailable:", id, err);
    }
  }
  if (!factories.length && world === scene) {
    const hint = $("#maze-hint");
    hint.textContent = "Hunter unavailable. Start a new maze to retry.";
    hint.hidden = false;
  }
}

/** Load the Erika guide in the background; she starts leading once loaded. */
function prewarmGuide() {
  guide = null;
  const s = scene, pth = guidePath;
  loadGuide(s)
    .then((rig) => {
      if (s !== scene) { rig.root?.dispose?.(); return; } // maze changed during load
      guide = createGuide(s, rig, pth, gates);
    })
    .catch((e) => { console.warn("[maze] guide load failed:", e); guide = null; });
}

/* ── glowing exit pillar ──────────────────────────────────────────────────── */
function buildGoal(scn, pos) {
  const m = B.MeshBuilder.CreateCylinder("goal", { diameter: 1.7, height: CFG.wallH * 0.9, tessellation: 24 }, scn);
  m.position.set(pos.x, (CFG.wallH * 0.9) / 2, pos.z);
  const mat = new B.StandardMaterial("goalMat", scn);
  const c = B.Color3.FromHexString(CFG.goalColor);
  mat.diffuseColor = c;
  mat.emissiveColor = c.scale(0.55);
  m.material = mat;
  // The emissive pillar uses the normal depth buffer. An isolated glow pass
  // would reveal its location through every intervening wall.
  return m;
}

/* ── build / rebuild a maze ───────────────────────────────────────────────── */
async function start() {
  ready = false;
  clearTimeout(alertTimer);
  closeRiddle();
  keys.clear();
  const stage = $(".maze-stage");
  stage.classList.add("at-entrance");
  if (scene) scene.dispose();
  won = false;
  lost = false;
  alerted = false;
  footfalls(0, Infinity);


  $("#maze-win").hidden = true;
  $("#maze-lose").hidden = true;
  $("#maze-hint").hidden = true;
  hideGrace();

  scene = createScene(engine);
  const grid = generateMaze(CFG.cols, CFG.rows);
  const info = buildMaze(scene, grid);
  goalPos = info.goalPos;
  goal = buildGoal(scene, goalPos);
  guidePath = info.path || [];

  const world = scene;
  let character;
  try { character = await loadCharacter(scene); }
  catch (e) { if (world !== scene) return; character = placeholderCharacter(scene); }
  if (world !== scene) return;
  playerChar = character;

  player = createPlayer(scene, canvas, info.startPos, character, grid, info.entrance, () => doorState === "lifting" ? "shut" : doorState);
  enemies = createEnemies(scene, grid, { speed: CFG.enemySpeed }); // chaser spawned later
  gates = info.gates || [];
  const factories = [];
  prepareHunters(world, factories);
  let section = 0, spawned = false, lastFactory;
  function failSeal(){
    if(scene!==world||lost||won)return;
    lost=true;keys.clear();player.stop();hideGrace();
    footfalls(0,Infinity);cue("gate");
    const close=closingWalls(world,player);
    let elapsed=0,hit=false;
    const observer=world.onBeforeRenderObservable.add(()=>{
      elapsed+=Math.min(engine.getDeltaTime(),80)/1000;
      close(elapsed);
      if(!hit&&elapsed>1.45){
        hit=true;cue("death");playerChar?.play("death");
      }
      if(elapsed>2.5){
        world.onBeforeRenderObservable.remove(observer);
        endGame("maze-lose");
      }
    });
  }
  function spawnHunter(options) {
    const make = factories.find(factory => factory !== lastFactory) || factories[0];
    enemies.spawn(make(), options);
    lastFactory = make;
    spawned = true;
  }
  prewarmGuide(); // load Erika; she leads once the player is inside
  closeRiddle();
  if (map) map.setMaze(grid, CFG.cell);
  if (CFG.scene === "dungeon") {
    const lantern = new B.PointLight("lantern", new B.Vector3(0, 1.7, 0), scene);
    lantern.diffuse = new B.Color3(1, 0.48, 0.25);
    lantern.intensity = 0.64;
    lantern.range = 6;
    scene.onBeforeRenderObservable.add(() => {
      lantern.position.x = player.body.position.x;
      lantern.position.z = player.body.position.z;
    });
  }

  let chaserWakeAt = 0;

  // one-way gate: shut until she reaches it, opens to enter, seals behind her
  door = info.door;
  doorState = "shut";
  doorBaseY = door ? door.position.y : 0;
  entranceDoorZ = info.entrance ? info.entrance.doorZ : 0;

  let now = 0, safeUntil = 0;
  scene.registerBeforeRender(() => {
    if (won || lost) return;
    const body = player.body;
    if (!$("#maze-settings").hidden || document.hidden || portrait.matches) {
      player.stop();
      return;
    }
    const dt = Math.min(engine.getDeltaTime(), 80);
    now += dt;
    const step = dt * 0.06;
    const reading = isRiddleOpen();
    let travel = 0;
    if (reading) player.stop();
    else {
      const input = readInput();
      if (input.x || input.y || input.turn) stage.classList.remove("at-entrance");
      travel = player.update(input, step);
    }

    const hunting = doorState === "sealed";
    if (hunting && zombieReady && !spawned) {
      if (section === 0) {
        if (Math.hypot(body.position.x, body.position.z) > CFG.cell * 0.8) {
          chaserWakeAt = now + CFG.graceMs;
          spawnHunter({ awake: false, wakeAt: chaserWakeAt });
        }
      } else {
        // Place the next guard on the open route, before the next seal or exit.
        const start = gates[section - 1].pathIndex + 1;
        const end = gates[section]?.pathIndex ?? guidePath.length - 2;
        const index = Math.max(start, Math.min(end, start + 3));
        const [r, c] = guidePath[index], [pr, pc] = guidePath[index - 1];
        spawnHunter({ cell: [r, c], awake: false, waiting: true,
          facing: Math.atan2(pc - c, pr - r) + CFG.modelYaw });
      }
    }
    const protectedBySeal = reading || now < safeUntil;
    if (hunting) {
      enemies.update(body.position, now, step, protectedBySeal, () => {
        chaserWakeAt = now + 1800;
        alerted = false;
        hideGrace();
      });
    }
    if (chaserWakeAt) {
      if (now < chaserWakeAt) showGrace(Math.ceil((chaserWakeAt - now) / 1000));
      else if (!alerted) { alerted = true; flashAlert(); cue("hunt"); }
    }
    let nearest = Infinity;
    for (const e of enemies.enemies) {
      player.frameActor(e.mesh);
      if (e.awake) nearest = Math.min(nearest, Math.hypot(e.mesh.position.x - body.position.x, e.mesh.position.z - body.position.z));
    }
    footfalls(travel, nearest);
    stage.style.setProperty("--threat", String(Math.max(0, 1 - nearest / 6)));
    if (guide) {
      guide.update(body.position, doorState === "sealed", step);
      player.frameActor(guide.holder);
    }
    if (map) {
      const pts = enemies ? enemies.enemies.map((e) => ({ x: e.mesh.position.x, z: e.mesh.position.z })) : [];
      map.update(body.position.x, body.position.z, body.rotation.y - CFG.modelYaw, pts);
    }
    if (goal) goal.rotation.y += 0.012 * step;

    if (reading) return;
    for (const g of gates) {
      if (g.solved || g.active) continue;
      if (Math.hypot(body.position.x - g.pos.x, body.position.z - g.pos.z) < 1.7) {
        g.active = true;
        keys.clear();
        player.stop();
        openRiddle(() => {
          cue("gate");
          g.open();
          chaserWakeAt = 0;
          hideGrace();
          if (enemies.retreat()) flashAlert("HUNTER RETREATING");
          section = gates.indexOf(g) + 1;
          spawned = false;
          g.active = false;
          safeUntil = now + 2000;
        }, gates.indexOf(g) + 1, failSeal);
        return;
      }
    }

    // gate: open when she walks up to it, seal it once she's inside
    if (door) {
      const z = body.position.z;
      if (doorState === "shut" && z > entranceDoorZ - 0.95) {
        doorState = "lifting";
        cue("gate");
        moveGate(door, doorBaseY + CFG.wallH * 1.3);
      } else if (doorState === "lifting" && door.position.y > doorBaseY + 2.1) {
        doorState = "open";
      } else if (doorState === "open" && z > entranceDoorZ + 1.6) {
        doorState = "sealed";
        cue("gate");
        moveGate(door, doorBaseY);
      }
    }

    // caught → zombie bites, she plays her death, then the defeat screen
    if (hunting && !protectedBySeal && enemies.caught(body.position)) {
      lost = true;
      footfalls(0, Infinity);
      cue("death");
      enemies.bite(body.position);
      if (playerChar) playerChar.play("death");
      hideGrace();
      const defeat = setTimeout(() => {
        if (world === scene && lost) endGame("maze-lose");
      }, 2200);
      world.onDisposeObservable.addOnce(() => clearTimeout(defeat));
      return;
    }
    const dx = body.position.x - goalPos.x;
    const dz = body.position.z - goalPos.z;
    if (section===gates.length && Math.hypot(dx, dz) < CFG.cell * 0.55) {
      won = true;
      keys.clear();
      player.stop();
      guide?.update(body.position, false, 0);
      for (const hunter of enemies.enemies) hunter.play("idle");
      footfalls(0, Infinity);
      cue("win");
      endGame("maze-win");
    }
  });

  ready = true;
}

/* ── fullscreen toggle ────────────────────────────────────────────────────── */
function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}
function initFullscreen() {
  const stage = $(".maze-stage");
  const btn = $("#maze-fs");
  if (!stage || !btn) return;
  onFirstPlay(stage);
  const exitFs = () => (document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen)?.call(document);
  btn.addEventListener("click", () => {
    try { fsElement() ? exitFs() : immersive(stage); } catch (e) {}
  });
  const onChange = () => {
    const on = !!fsElement();
    btn.querySelector(".mz-fs-enter") && (btn.querySelector(".mz-fs-enter").hidden = on);
    btn.querySelector(".mz-fs-exit") && (btn.querySelector(".mz-fs-exit").hidden = !on);
    setTimeout(() => engine && engine.resize(), 80);
  };
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);
}

/* ── boot. Resolves once the first scene is ready. ────────────────────────── */
export async function startGame() {
  engine = createEngine(canvas);
  joy = createJoystick($("#mz-joy-ring"), $("#mz-joy-knob"));
  map = initMinimap($("#maze-map"));
  setupAudio();
  initRiddles();
  initSettings(() => start());

  const MOVE = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
  window.addEventListener("keydown", (e) => {
    if (e.target && e.target.tagName === "INPUT") return; // let the riddle input type
    keys.add(e.code);
    if (MOVE.includes(e.code)) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  await start();

  engine.runRenderLoop(() => { if (ready && scene && scene.activeCamera) scene.render(); });
  window.addEventListener("resize", () => engine.resize());

  initFullscreen();
  $("#maze-new")?.addEventListener("click", start);
  $("#maze-again")?.addEventListener("click", start);
  $("#maze-retry")?.addEventListener("click", start);

  return new Promise((resolve) => {
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(); } };
    scene.executeWhenReady(fin);
    setTimeout(fin, 6000);
  });
}
