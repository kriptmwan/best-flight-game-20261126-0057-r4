// main.js — boot, game loop, cameras, rendering, screenshot staging.
import { MISSIONS, SHOTS, WORLD } from './config.js';
import { mulberry32, clamp } from './random.js';
import { mat4Compose, mat4Translate, mat4RotateY, mat4RotateZ, mat4Multiply, mat4Identity, mat4Scale } from './math3.js';
import { createInput } from './input.js';
import { freshFlight, stepFlight } from './flight.js';
import { groundHeight } from './terrain.js';
import { buildAircraftMesh, buildPropMesh, buildPropDiscMesh, buildGearMesh, buildShadowMesh } from './aircraft.js';
import { buildStaticWorld, buildMissionParts } from './world.js';
import { createEngine } from './engine.js';
import { createMissionState, updateMissions, nextRing, ringDistance } from './missions.js';
import { drawHUD, drawTitle, drawResults } from './hud.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shot = shotName ? SHOTS[shotName] : null;
const seed = parseInt(params.get('seed') || '7', 10);

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');

const engine = createEngine(glCanvas);
const input = createInput(glCanvas);
const audio = createAudio();

const aircraftMesh = buildAircraftMesh();
const propMesh = buildPropMesh();
const propDiscMesh = buildPropDiscMesh();
const gearMesh = buildGearMesh();
const shadowMesh = buildShadowMesh();

// Static meshes are built once; only sky/rings/clouds change per mission.
let world = null;
const staticWorld = buildStaticWorld();
function loadWorld(mission) {
  world = { ...staticWorld, ...buildMissionParts(mission) };
}

let missionIdx = 0;
let mission = MISSIONS[missionIdx];
let flight = null;
let ms = null;
let state = 'title'; // title | flying | done
let cameraMode = 'chase';
let propAngle = 0;
let time = 0;
let camEye = [0, 500, 3600];
let camTarget = [0, 400, 3000];
let rainDrops = [];
let doneAt = 0;

function startMission(idx) {
  missionIdx = idx;
  mission = MISSIONS[idx];
  loadWorld(mission);
  flight = freshFlight(mission.start);
  ms = createMissionState(mission);
  state = 'flying';
  time = 0;
  camEye = [flight.x, flight.y + 40, flight.z + 120];
  camTarget = [flight.x, flight.y, flight.z - 100];
  audio.unlock();
  audio.click();
}

function stageShot() {
  missionIdx = MISSIONS.findIndex((m) => m.id === shot.mission);
  mission = MISSIONS[missionIdx];
  loadWorld(mission);
  const ring = mission.rings[shot.ring];
  flight = freshFlight(mission.start);
  ms = createMissionState(mission);
  if (shotName === 'landing') {
    // Short final: 100 m south of the threshold, runway big ahead-left, gear down.
    flight.x = 40; flight.y = 62; flight.z = 560;
    flight.heading = 0.0; flight.pitch = -0.05; flight.speed = 62;
    flight.throttle = 0.45; flight.gear = true;
    ms.ringsPassed = ms.ringsPassed.map(() => true);
    ms.ringsDone = mission.rings.length;
  } else {
    flight.x = ring.x - 60; flight.y = ring.y + 25; flight.z = ring.z + 240 * shot.dist;
    flight.heading = 0; flight.pitch = 0.02; flight.bank = 0.08;
    flight.speed = 88; flight.throttle = 0.72;
    if (shotName === 'rings') { flight.z = ring.z + 42; flight.y = ring.y; flight.x = ring.x - 8; }
    if (shotName === 'rings' && shot.cam === 'cockpit') {
      // Cockpit standoff: ring radius is 46 m, so at the chase standoff (42 m)
      // the camera sits inside the ring and only an arc shows. 132 m puts the
      // whole ring in frame with the valley behind it.
      flight.z = ring.z + 240 * shot.dist;
    }
  }
  state = 'flying';
  cameraMode = shot.cam || 'chase'; // staged shot's own camera: cockpit shots get the canopy frame + CAM COCKPIT HUD label
  time = 12; // frozen clock: deterministic frames
  const rng = mulberry32(seed);
  rainDrops = Array.from({ length: 260 }, () => ({ x: rng() * 1280, y: rng() * 800, s: 0.7 + rng() * 0.6 }));
}

function resize() {
  const w = glCanvas.clientWidth || 1280, h = glCanvas.clientHeight || 800;
  engine.resize(w, h);
  hudCanvas.width = w; hudCanvas.height = h;
}
window.addEventListener('resize', resize);
resize();

if (shot) {
  stageShot();
} else {
  loadWorld(mission);
  // Park the plane at the selected mission's start so the title has a live backdrop.
  flight = freshFlight(mission.start);
  ms = createMissionState(mission);
  const rng = mulberry32(seed);
  rainDrops = Array.from({ length: 260 }, () => ({ x: rng() * 1280, y: rng() * 800, s: 0.7 + rng() * 0.6 }));
}

// Title-screen mission picking by click.
hudCanvas.addEventListener('click', (e) => {
  if (state !== 'title') return;
  const r = hudCanvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (hudCanvas.width / r.width);
  const y = (e.clientY - r.top) * (hudCanvas.height / r.height);
  const cw = 300, gap = 26;
  const x0 = hudCanvas.width / 2 - (cw * 3 + gap * 2) / 2;
  for (let i = 0; i < 3; i++) {
    if (x >= x0 + i * (cw + gap) && x <= x0 + i * (cw + gap) + cw && y >= 210 && y <= 360) {
      startMission(i);
      return;
    }
  }
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shot) dt = 0; // staged frames never advance
  time += dt;

  // --- Input / state ---
  if (state === 'title') {
    if (input.hit('Digit1')) startMission(0);
    if (input.hit('Digit2')) startMission(1);
    if (input.hit('Digit3')) startMission(2);
  } else if (state === 'flying' && !shot) {
    if (input.hit('KeyG')) { flight.gear = !flight.gear; audio.click(); }
    if (input.hit('KeyC')) { cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase'; audio.click(); }
    if (input.hit('KeyM')) audio.toggleMute();
    if (input.hit('KeyR')) startMission(missionIdx);
    if (input.hit('Digit1')) startMission(0);
    if (input.hit('Digit2')) startMission(1);
    if (input.hit('Digit3')) startMission(2);
    const axes = input.axes();
    const ringsBefore = ms.ringsDone;
    const events = stepFlight(flight, dt, {
      pitch: axes.pitch, bank: axes.bank,
      throttleDelta: input.throttleDelta(), wheel: input.takeWheel(),
    }, mission.wind, groundHeight);
    updateMissions(ms, flight, dt, events);
    if (ms.ringsDone > ringsBefore) audio.chime();
    if (events.includes('landed')) audio.thud();
    if (events.includes('crash') || events.includes('crash-gear-up')) audio.crash();
    audio.setEngine(flight.throttle, flight.speed);
    if (ms.done) { state = 'done'; doneAt = time; }
  } else if (state === 'done') {
    if (input.hit('KeyR')) startMission(missionIdx);
    if (input.hit('Digit1')) startMission(0);
    if (input.hit('Digit2')) startMission(1);
    if (input.hit('Digit3')) startMission(2);
    if (time - doneAt > 0.4 && input.hit('Enter')) startMission(missionIdx);
  }
  if (input.hit('KeyM')) audio.toggleMute();

  propAngle += dt * (12 + flight.throttle * 42);

  // --- Camera ---
  const fwd = [-Math.sin(flight.heading), 0, -Math.cos(flight.heading)];
  const right = [-fwd[2], 0, fwd[0]];
  let desiredEye, desiredTarget;
  if (cameraMode === 'cockpit' || (shot && shot.cam === 'cockpit')) {
    desiredEye = [flight.x + fwd[0] * 1.6, flight.y + 1.1, flight.z + fwd[2] * 1.6];
    desiredTarget = [flight.x + fwd[0] * 140, flight.y + Math.sin(flight.pitch) * 60 - 6, flight.z + fwd[2] * 140];
  } else {
    const dist = 26 * (shot ? shot.dist : 1);
    const lat = shotName === 'landing' ? 0 : 0;
    desiredEye = [
      flight.x - fwd[0] * dist + right[0] * lat,
      flight.y + 7.5 + Math.abs(Math.sin(flight.bank)) * 2,
      flight.z - fwd[2] * dist + right[2] * lat,
    ];
    desiredTarget = [flight.x + fwd[0] * 55, flight.y + Math.sin(flight.pitch) * 22, flight.z + fwd[2] * 55];
  }
  const k = shot ? 1 : 1 - Math.exp(-dt * 5);
  camEye = camEye.map((v, i) => v + (desiredEye[i] - v) * k);
  camTarget = camTarget.map((v, i) => v + (desiredTarget[i] - v) * k);
  engine.setCamera(camEye, camTarget);

  // --- Render 3D ---
  const storm = mission.storm;
  engine.setFog(
    storm ? [0.46, 0.49, 0.56] : [0.98, 0.72, 0.45],
    storm ? 450 : 900, storm ? 4200 : 9000);
  engine.setLight(world.sunDir);
  engine.beginFrame(storm ? [0.42, 0.44, 0.52] : [0.98, 0.72, 0.45]);

  // Sky dome follows the camera (unfogged, so the blue zenith survives).
  const skyModel = mat4Multiply(mat4Translate(camEye[0], camEye[1], camEye[2]), mat4Scale(8500, 8500, 8500));
  engine.draw(world.sky, skyModel, { emissive: true, depthWrite: false, noFog: true });
  // Sun billboard, soft glow, unfogged.
  const sunPos = [
    camEye[0] + world.sunDir[0] * 7000,
    camEye[1] + world.sunDir[1] * 7000,
    camEye[2] + world.sunDir[2] * 7000,
  ];
  engine.billboard(null, sunPos, 1500, 1500, [1.0, 0.82, 0.5], 0.95, { textured: true, noFog: true });

  engine.draw(world.terrain, mat4Identity());
  engine.draw(world.water, mat4Identity(), { emissive: true, alpha: 0.82, depthWrite: false });
  engine.draw(world.runway, mat4Identity());
  engine.draw(world.town, mat4Identity());
  engine.draw(world.bridge, mat4Identity());
  engine.draw(world.trees, mat4Identity());
  engine.draw(world.props, mat4Identity(), { emissive: true });

  // Rings: passed ones glow green.
  mission.rings.forEach((r, i) => {
    const passed = ms.ringsPassed[i];
    if (passed) {
      engine.draw(world.rings[i], mat4Identity(), { emissive: true, alpha: 0.45 });
    } else {
      engine.draw(world.rings[i], mat4Identity(), { emissive: true, alpha: 0.92 + 0.08 * Math.sin(time * 3) });
    }
  });

  // Aircraft — hidden in cockpit view: the camera sits inside the fuselage,
  // so drawing it fills the frame with the interior of its own mesh.
  if (cameraMode !== 'cockpit') {
    const planeModel = mat4Compose([flight.x, flight.y, flight.z], flight.heading, flight.pitch, -flight.bank);
    engine.draw(aircraftMesh, planeModel);
    const propModel = mat4Multiply(planeModel, mat4RotateZ(propAngle));
    engine.draw(propMesh, propModel, { emissive: true, alpha: 0.9 });
    engine.draw(propDiscMesh, planeModel, { emissive: true, alpha: 0.28, depthWrite: false });
    if (flight.gear) engine.draw(gearMesh, planeModel);
  }
  // Blob shadow on the ground below.
  const gy = groundHeight(flight.x, flight.z);
  const shadowAlpha = clamp(1 - (flight.y - gy) / 420, 0, 1) * 0.32;
  if (shadowAlpha > 0.02 && cameraMode === 'chase') {
    const shadowModel = mat4Multiply(mat4Translate(flight.x, gy + 0.8, flight.z), mat4RotateY(flight.heading));
    engine.draw(shadowMesh, shadowModel, { emissive: true, alpha: shadowAlpha, depthWrite: false });
  }

  // Clouds as billboards (far to near so near ones overdraw far ones).
  const sorted = [...world.clouds].sort((a, b) => {
    const da = (a.x - camEye[0]) ** 2 + (a.z - camEye[2]) ** 2;
    const db = (b.x - camEye[0]) ** 2 + (b.z - camEye[2]) ** 2;
    return db - da;
  });
  for (const c of sorted) {
    const shade = c.shade;
    const col = [shade, shade, shade * 1.02];
    // A cloud is a cluster of soft puffs, so its silhouette is lumpy, not a card.
    engine.billboard(null, [c.x, c.y, c.z], c.s, c.s * 0.42, col, 0.75, { textured: true });
    engine.billboard(null, [c.x - c.s * 0.3, c.y + c.s * 0.05, c.z], c.s * 0.62, c.s * 0.3, col, 0.7, { textured: true });
    engine.billboard(null, [c.x + c.s * 0.3, c.y + c.s * 0.04, c.z], c.s * 0.66, c.s * 0.32, col, 0.7, { textured: true });
  }

  // --- Render HUD ---
  const W = hudCanvas.width, H = hudCanvas.height;
  hudCtx.clearRect(0, 0, W, H);
  if (state === 'title') {
    drawTitle(hudCtx, W, H, missionIdx, time);
  } else {
    const nr = nextRing(ms);
    const nextRingDist = nr >= 0 ? ringDistance(flight, mission, nr) : 0;
    drawHUD(hudCtx, W, H, flight, ms, {
      time, camera: cameraMode, wind: mission.wind,
      nextRingDist, rain: mission.rain, rainDrops,
    });
    if (cameraMode === 'cockpit') {
      // Canopy frame: dark pillars + glareshield strip.
      hudCtx.fillStyle = 'rgba(10, 14, 22, 0.9)';
      hudCtx.beginPath();
      hudCtx.moveTo(0, 0); hudCtx.lineTo(W * 0.16, 0); hudCtx.lineTo(W * 0.10, H * 0.34); hudCtx.lineTo(0, H * 0.30);
      hudCtx.closePath(); hudCtx.fill();
      hudCtx.beginPath();
      hudCtx.moveTo(W, 0); hudCtx.lineTo(W * 0.84, 0); hudCtx.lineTo(W * 0.90, H * 0.34); hudCtx.lineTo(W, H * 0.30);
      hudCtx.closePath(); hudCtx.fill();
      hudCtx.fillRect(0, 0, W, 26);
    }
    if (state === 'done') drawResults(hudCtx, W, H, ms);
  }
}

requestAnimationFrame(frame);
