// terrain.js — heightfield of the Musi river valley + its coloured mesh.
import { WORLD, RUNWAY, TOWN, riverX } from './config.js';
import { fbm, clamp, smoothstep } from './random.js';
import { createMesh } from './mesh.js';

const SEED = WORLD.seed;

// Height in metres at (x, z). River carves a valley; the runway strip is flat.
export function groundHeight(x, z) {
  // Rolling valley floor, 20..160 m: never below sea level away from the river.
  let h = 20 + (fbm(x, z, SEED) + 1) * 70;
  // Mountains rise toward the map edges.
  const d = Math.max(Math.abs(x), Math.abs(z)) / (WORLD.size / 2);
  if (d > 0.62) h += (d - 0.62) * 900 * smoothstep(0.62, 1, d);
  // River valley: sink toward water level near the river line.
  const rx = riverX(z);
  const rd = Math.abs(x - rx);
  h = h * smoothstep(90, 420, rd) + 2 * (1 - smoothstep(90, 420, rd));
  // Runway plateau: flat at runway elevation near the strip.
  const rdx = Math.abs(x - RUNWAY.x);
  const rdz = Math.abs(z - RUNWAY.z);
  const near = smoothstep(700, 260, Math.max(rdx, (rdz - RUNWAY.length / 2) * 1.4));
  h = h * (1 - near) + WORLD.runwayElev * near;
  return h;
}

// Patchwork field palette: rice green, dry gold, deep green, pale green.
const FIELDS = [
  [0.32, 0.55, 0.22], [0.55, 0.62, 0.25], [0.22, 0.46, 0.20],
  [0.45, 0.58, 0.30], [0.62, 0.60, 0.28], [0.28, 0.50, 0.26],
];

function patchColour(x, z) {
  const px = Math.floor(x / 300), pz = Math.floor(z / 300);
  let h = (px * 374761393 + pz * 668265263 + SEED) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const idx = ((h ^ (h >>> 16)) >>> 0) % FIELDS.length;
  const c = FIELDS[idx];
  const v = 0.92 + 0.16 * fbm(x * 0.5, z * 0.5, SEED + 31);
  return [c[0] * v, c[1] * v, c[2] * v];
}

export function buildTerrainMesh() {
  const m = createMesh();
  const n = WORLD.grid, half = WORLD.size / 2, step = WORLD.size / n;
  // Sample heights once, then emit two triangles per cell.
  const H = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      H[j * (n + 1) + i] = groundHeight(-half + i * step, -half + j * step);
    }
  }
  const at = (i, j) => [-half + i * step, H[j * (n + 1) + i], -half + j * step];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const cx = -half + (i + 0.5) * step, cz = -half + (j + 0.5) * step;
      const h = H[j * (n + 1) + i];
      let c = patchColour(cx, cz);
      // Sandy banks hugging the river.
      const rd = Math.abs(cx - riverX(cz));
      if (rd < 130) {
        const t = 1 - rd / 130;
        c = [c[0] * (1 - t) + 0.76 * t, c[1] * (1 - t) + 0.68 * t, c[2] * (1 - t) + 0.45 * t];
      }
      // Water: low flat blue where the river runs.
      if (rd < 55 && h < 6) c = [0.16, 0.42, 0.62];
      // Town ground: dry dusty brown-grey.
      const td = Math.hypot(cx - TOWN.x, cz - TOWN.z);
      if (td < TOWN.radius) {
        const t = 1 - td / TOWN.radius;
        c = [c[0] * (1 - t) + 0.55 * t, c[1] * (1 - t) + 0.48 * t, c[2] * (1 - t) + 0.38 * t];
      }
      // Rock on steep slopes and high ground.
      const slope = Math.abs(H[j * (n + 1) + i + 1] - h) + Math.abs(H[(j + 1) * (n + 1) + i] - h);
      if (slope > 14 || h > 220) {
        const t = clamp((slope - 14) / 20 + (h - 220) / 300, 0, 1);
        c = [c[0] * (1 - t) + 0.48 * t, c[1] * (1 - t) + 0.45 * t, c[2] * (1 - t) + 0.42 * t];
      }
      const p00 = at(i, j), p10 = at(i + 1, j), p01 = at(i, j + 1), p11 = at(i + 1, j + 1);
      m.tri(p00, p10, p11, c);
      m.tri(p00, p11, p01, c);
    }
  }
  return m.arrays();
}

// The runway strip itself: dark tarmac quad + white threshold bars + centreline,
// laid a hair above the flattened plateau so it never z-fights.
export function buildRunwayMesh() {
  const m = createMesh();
  const y = WORLD.runwayElev + 0.6;
  const x0 = RUNWAY.x - RUNWAY.width / 2, x1 = RUNWAY.x + RUNWAY.width / 2;
  const z0 = RUNWAY.thresholdNorth, z1 = RUNWAY.thresholdSouth;
  m.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0.16, 0.16, 0.17]);
  // Threshold bars at both ends.
  const white = [0.92, 0.92, 0.88];
  for (const zt of [z0 + 18, z1 - 18]) {
    for (let k = -3; k <= 3; k++) {
      const bx = RUNWAY.x + k * 6;
      m.quad([bx - 2.2, y + 0.05, zt - 9], [bx + 2.2, y + 0.05, zt - 9],
        [bx + 2.2, y + 0.05, zt + 9], [bx - 2.2, y + 0.05, zt + 9], white);
    }
  }
  // Centreline dashes.
  for (let z = z0 + 90; z < z1 - 60; z += 60) {
    m.quad([RUNWAY.x - 1.6, y + 0.05, z], [RUNWAY.x + 1.6, y + 0.05, z],
      [RUNWAY.x + 1.6, y + 0.05, z + 30], [RUNWAY.x - 1.6, y + 0.05, z + 30], white);
  }
  // Touchdown zone marks.
  for (const zt of [z0 + 120, z1 - 120]) {
    m.quad([RUNWAY.x - 14, y + 0.05, zt - 4], [RUNWAY.x - 5, y + 0.05, zt - 4],
      [RUNWAY.x - 5, y + 0.05, zt + 22], [RUNWAY.x - 14, y + 0.05, zt + 22], white);
    m.quad([RUNWAY.x + 5, y + 0.05, zt - 4], [RUNWAY.x + 14, y + 0.05, zt - 4],
      [RUNWAY.x + 14, y + 0.05, zt + 22], [RUNWAY.x + 5, y + 0.05, zt + 22], white);
  }
  return m.arrays();
}
