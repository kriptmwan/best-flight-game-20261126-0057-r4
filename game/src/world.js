// world.js — assembles the valley scene: sky, town, bridge, trees, water, rings, clouds.
import { WORLD, TOWN, BRIDGE, riverX, RUNWAY } from './config.js';
import { groundHeight, buildTerrainMesh, buildRunwayMesh } from './terrain.js';
import { createMesh, ringMesh } from './mesh.js';
import { mulberry32 } from './random.js';

// Sky dome: unit sphere, vertex colours grade from warm horizon to blue zenith.
export function buildSkyDome(storm) {
  const m = createMesh();
  const horizon = storm ? [0.42, 0.44, 0.52] : [1.0, 0.64, 0.34];
  const mid = storm ? [0.38, 0.42, 0.52] : [0.62, 0.66, 0.80];
  const zenith = storm ? [0.22, 0.26, 0.38] : [0.20, 0.40, 0.72];
  const lat = 16, lon = 28;
  const pt = (i, j) => {
    const th = (i / lon) * Math.PI * 2;
    const ph = (j / lat) * Math.PI * 0.52 - 0.06; // slightly below horizon
    return [Math.cos(ph) * Math.sin(th), Math.sin(ph), Math.cos(ph) * Math.cos(th)];
  };
  const col = (y) => {
    const t = Math.max(0, Math.min(1, y * 1.6));
    const a = t < 0.5 ? horizon.map((v, k) => v + (mid[k] - v) * (t * 2))
      : mid.map((v, k) => v + (zenith[k] - v) * ((t - 0.5) * 2));
    return a;
  };
  for (let j = 0; j < lat; j++) {
    for (let i = 0; i < lon; i++) {
      const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
      const ca = col(a[1]), cb = col(b[1]), cc = col(c[1]), cd = col(d[1]);
      // Per-vertex colour: average the corners for each triangle.
      const avg = (x, y) => x.map((v, k) => (v + y[k]) / 2);
      m.tri(a, b, c, avg(avg(ca, cb), cc));
      m.tri(a, c, d, avg(avg(ca, cc), cd));
    }
  }
  return m.arrays();
}

// Riverside town: seeded houses with terracotta and cream roofs.
export function buildTownMesh() {
  const m = createMesh();
  const rng = mulberry32(WORLD.seed + 101);
  const roofs = [[0.72, 0.35, 0.22], [0.85, 0.78, 0.62], [0.55, 0.55, 0.58], [0.78, 0.55, 0.30]];
  const walls = [[0.88, 0.82, 0.68], [0.92, 0.88, 0.78], [0.75, 0.70, 0.62], [0.85, 0.72, 0.58]];
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * TOWN.radius;
    const x = TOWN.x + Math.cos(a) * r, z = TOWN.z + Math.sin(a) * r;
    if (Math.abs(x - RUNWAY.x) < 120 && z > RUNWAY.thresholdNorth - 100 && z < RUNWAY.thresholdSouth + 100) continue;
    const y = groundHeight(x, z);
    const w = 14 + rng() * 22, d = 12 + rng() * 18, h = 6 + rng() * 10;
    const wi = Math.floor(rng() * walls.length);
    m.box(x, y + h / 2, z, w, h, d, walls[wi]);
    m.pyramid(x, y + h, z, w + 2, d + 2, 3 + rng() * 4, roofs[Math.floor(rng() * roofs.length)]);
  }
  // A riverside mosque dome + minaret, the town's landmark.
  const mx = TOWN.x - 260, mz = TOWN.z + 120, my = groundHeight(mx, mz);
  m.box(mx, my + 7, mz, 30, 14, 30, [0.9, 0.87, 0.75]);
  m.pyramid(mx, my + 14, mz, 32, 32, 12, [0.25, 0.55, 0.45]);
  m.box(mx + 24, my + 16, mz, 5, 32, 5, [0.88, 0.85, 0.72]);
  return m.arrays();
}

// Ampera Bridge: red deck across the river with two towers and a lift span.
export function buildBridgeMesh() {
  const m = createMesh();
  const rx = riverX(BRIDGE.z), y = BRIDGE.deckY;
  const red = [0.72, 0.16, 0.12], steel = [0.45, 0.45, 0.48];
  m.box(rx, y, BRIDGE.z, 420, 4, 14, red); // deck
  for (const sx of [-1, 1]) {
    m.box(rx + sx * 60, y + 22, BRIDGE.z, 8, 44, 10, red); // towers
    m.box(rx + sx * 60, y + 46, BRIDGE.z, 128, 5, 8, steel); // crossbeam
  }
  // Approach roads on both banks.
  m.box(rx - 260, groundHeight(rx - 260, BRIDGE.z) + 2, BRIDGE.z, 120, 3, 12, [0.3, 0.3, 0.32]);
  m.box(rx + 260, groundHeight(rx + 260, BRIDGE.z) + 2, BRIDGE.z, 120, 3, 12, [0.3, 0.3, 0.32]);
  return m.arrays();
}

// Scattered palms and shade trees, kept clear of runway, river and town.
export function buildTreesMesh() {
  const m = createMesh();
  const rng = mulberry32(WORLD.seed + 202);
  const greens = [[0.16, 0.42, 0.16], [0.22, 0.5, 0.2], [0.3, 0.46, 0.18]];
  let placed = 0, tries = 0;
  while (placed < 420 && tries < 4000) {
    tries++;
    const x = (rng() * 2 - 1) * 5200, z = (rng() * 2 - 1) * 5200;
    const y = groundHeight(x, z);
    if (y > 150 || y < 8) continue;
    if (Math.abs(x - RUNWAY.x) < 160 && z > RUNWAY.thresholdNorth - 200 && z < RUNWAY.thresholdSouth + 200) continue;
    if (Math.abs(x - riverX(z)) < 90) continue;
    const td = Math.hypot(x - TOWN.x, z - TOWN.z);
    if (td < TOWN.radius) continue;
    const s = 6 + rng() * 9;
    m.box(x, y + s * 0.5, z, 1.2, s, 1.2, [0.45, 0.32, 0.18]);
    m.pyramid(x, y + s, z, s * 1.1, s * 1.1, s * 1.4, greens[Math.floor(rng() * greens.length)]);
    placed++;
  }
  return m.arrays();
}

// A glassy water ribbon following the river, laid just above the valley floor.
export function buildWaterMesh() {
  const m = createMesh();
  const water = [0.20, 0.48, 0.66];
  for (let z = -5600; z < 5600; z += 200) {
    const rx0 = riverX(z), rx1 = riverX(z + 200);
    const y = 4.5;
    m.quad([rx0 - 48, y, z], [rx0 + 48, y, z], [rx1 + 48, y, z + 200], [rx1 - 48, y, z + 200], water);
  }
  return m.arrays();
}

// PAPI lights + windsock by the runway threshold.
export function buildAirfieldPropsMesh() {
  const m = createMesh();
  const y = WORLD.runwayElev + 1;
  // PAPI: four boxes, two red two white, left of the northern threshold.
  const papi = [[1, 0.1, 0.1], [1, 0.1, 0.1], [0.95, 0.95, 0.9], [0.95, 0.95, 0.9]];
  papi.forEach((c, i) => {
    m.box(RUNWAY.x - 34 - i * 7, y + 1, RUNWAY.thresholdNorth + 120, 3, 2, 3, c);
  });
  // Windsock pole + orange cone.
  m.box(RUNWAY.x + 40, y + 5, RUNWAY.thresholdNorth + 60, 1, 10, 1, [0.7, 0.7, 0.72]);
  m.box(RUNWAY.x + 40, y + 10.5, RUNWAY.thresholdNorth + 60, 5, 1.6, 1.6, [1.0, 0.5, 0.1]);
  return m.arrays();
}

// Meshes that never change between missions: built once, shared.
export function buildStaticWorld() {
  return {
    terrain: buildTerrainMesh(),
    runway: buildRunwayMesh(),
    town: buildTownMesh(),
    bridge: buildBridgeMesh(),
    trees: buildTreesMesh(),
    water: buildWaterMesh(),
    props: buildAirfieldPropsMesh(),
  };
}

// Per-mission parts: sky mood, ring course, clouds.
export function buildMissionParts(mission) {
  const rng = mulberry32(WORLD.seed + 303);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      x: (rng() * 2 - 1) * 5200,
      y: mission.storm ? 620 + rng() * 260 : 780 + rng() * 420,
      z: (rng() * 2 - 1) * 5200,
      s: 320 + rng() * 420,
      shade: mission.storm ? 0.45 + rng() * 0.15 : 0.92 + rng() * 0.08,
    });
  }
  return {
    sky: buildSkyDome(mission.storm),
    rings: mission.rings.map((r) => ringMesh(r.x, r.y, r.z, mission.ringRadius, 3.2,
      [0.55, 0.38, 0.08], [1.0, 0.78, 0.22])),
    clouds,
    sunDir: mission.storm ? [-0.3, 0.5, -0.8] : [-0.55, 0.38, -0.74],
  };
}

export function buildWorld(mission) {
  return { ...buildStaticWorld(), ...buildMissionParts(mission) };
}
