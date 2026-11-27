// aircraft.js — the low-poly courier plane, built from triangles in local space.
// Forward is -z, up is +y, right is +x. Length ~8.6 m, span 14 m.
import { createMesh } from './mesh.js';

const CREAM = [0.93, 0.88, 0.76];
const RED = [0.78, 0.17, 0.12];
const GLASS = [0.36, 0.56, 0.78];
const GREY = [0.52, 0.53, 0.55];
const DARK = [0.12, 0.12, 0.13];
const WHITE = [0.95, 0.95, 0.93];

// Stations along the fuselage: [z, halfWidth, halfHeight, centreY].
const STATIONS = [
  [-4.6, 0.03, 0.03, 0.05],
  [-4.1, 0.42, 0.45, 0.10],
  [-2.6, 0.62, 0.62, 0.12],
  [-0.8, 0.66, 0.64, 0.14],
  [1.2, 0.58, 0.55, 0.16],
  [2.8, 0.34, 0.36, 0.30],
  [3.9, 0.16, 0.18, 0.42],
  [4.2, 0.03, 0.03, 0.45],
];

function taperedBody(m) {
  for (let s = 0; s < STATIONS.length - 1; s++) {
    const [z0, w0, h0, y0] = STATIONS[s];
    const [z1, w1, h1, y1] = STATIONS[s + 1];
    const c = s < 2 ? RED : CREAM; // red nose, cream body
    // Four sides: top, bottom, left, right.
    m.quad([-w0, y0 + h0, z0], [w0, y0 + h0, z0], [w1, y1 + h1, z1], [-w1, y1 + h1, z1], c);
    m.quad([w0, y0 - h0, z0], [-w0, y0 - h0, z0], [-w1, y1 - h1, z1], [w1, y1 - h1, z1], c);
    m.quad([-w0, y0 - h0, z0], [-w0, y0 + h0, z0], [-w1, y1 + h1, z1], [-w1, y1 - h1, z1], c);
    m.quad([w0, y0 + h0, z0], [w0, y0 - h0, z0], [w1, y1 - h1, z1], [w1, y1 + h1, z1], c);
  }
}

export function buildAircraftMesh() {
  const m = createMesh();
  taperedBody(m);
  // Canopy: glass hump over the cockpit.
  m.box(0, 0.78, -1.7, 0.9, 0.55, 2.2, GLASS);
  m.box(0, 0.72, -1.7, 1.0, 0.12, 2.4, GREY);
  // Main wing (slight sweep back) + red tips.
  m.box(0, 0.05, -0.4, 12.4, 0.16, 1.9, CREAM);
  m.box(-6.55, 0.05, -0.4, 0.9, 0.17, 1.9, RED);
  m.box(6.55, 0.05, -0.4, 0.9, 0.17, 1.9, RED);
  // Tailplane + fin (a thin solid box, so the fin reads from behind too).
  m.box(0, 0.42, 3.5, 3.4, 0.13, 1.1, CREAM);
  m.box(0, 1.25, 3.5, 0.18, 1.5, 1.1, RED);
  // Wingtip navigation lights.
  m.box(-7.05, 0.05, -0.4, 0.14, 0.14, 0.3, [1.0, 0.15, 0.1]);
  m.box(7.05, 0.05, -0.4, 0.14, 0.14, 0.3, [0.15, 1.0, 0.25]);
  // Tail stripe + registration text band (painted as a thin red band).
  m.box(0, 0.30, 2.75, 0.72, 0.1, 0.3, RED);
  return m.arrays();
}

// Two-blade propeller, spun around the local z axis by the renderer.
export function buildPropMesh() {
  const m = createMesh();
  const BLADE = [0.62, 0.62, 0.65]; // light metal, so the blades read as a prop, not a black pole
  m.box(0, 0, -4.75, 0.5, 0.5, 0.3, DARK);
  m.box(0, 1.35, -4.85, 0.22, 2.9, 0.08, BLADE);
  m.box(0, -1.35, -4.85, 0.22, 2.9, 0.08, BLADE);
  m.box(0, 0, -4.85, 0.5, 0.5, 0.1, [0.9, 0.85, 0.2]);
  return m.arrays();
}

// Spinning-prop blur: a translucent disc at the nose, drawn over the blades.
export function buildPropDiscMesh() {
  const m = createMesh();
  const r = 2.9, seg = 24, z = -4.9;
  const c = [0.85, 0.85, 0.88];
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    m.tri([0, 0, z],
      [Math.cos(a0) * r, Math.sin(a0) * r, z],
      [Math.cos(a1) * r, Math.sin(a1) * r, z], c);
  }
  return m.arrays();
}

// Fixed tricycle gear, drawn only when the gear is down.
export function buildGearMesh() {
  const m = createMesh();
  for (const sx of [-1, 1]) {
    m.box(sx * 1.6, -0.75, -0.4, 0.14, 1.1, 0.14, GREY);
    m.box(sx * 1.6, -1.25, -0.4, 0.34, 0.5, 0.5, DARK);
  }
  m.box(0, -0.7, -3.6, 0.12, 0.9, 0.12, GREY);
  m.box(0, -1.1, -3.6, 0.28, 0.42, 0.42, DARK);
  return m.arrays();
}

// Soft blob shadow: a dark quad the renderer lays on the ground under the plane.
export function buildShadowMesh() {
  const m = createMesh();
  m.quad([-6, 0, -4], [6, 0, -4], [6, 0, 4], [-6, 0, 4], [0, 0, 0]);
  return m.arrays();
}
