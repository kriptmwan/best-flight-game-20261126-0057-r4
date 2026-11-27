// mesh.js — a triangle-soup builder. Flat shading: one normal per face.
import { vec3Sub, vec3Cross, vec3Normalize } from './math3.js';

export function createMesh() {
  const pos = [], nrm = [], col = [];
  function tri(p0, p1, p2, c) {
    const n = vec3Normalize(vec3Cross(vec3Sub(p1, p0), vec3Sub(p2, p0)));
    for (const p of [p0, p1, p2]) {
      pos.push(p[0], p[1], p[2]);
      nrm.push(n[0], n[1], n[2]);
      col.push(c[0], c[1], c[2]);
    }
  }
  function quad(a, b, c, d, color) { tri(a, b, c, color); tri(a, c, d, color); }
  // Axis-aligned box centred at (cx, cy, cz), size (sx, sy, sz). One colour.
  function box(cx, cy, cz, sx, sy, sz, color) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2;
    const y0 = cy - sy / 2, y1 = cy + sy / 2;
    const z0 = cz - sz / 2, z1 = cz + sz / 2;
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color); // top
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color); // bottom
    quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], color); // north
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color); // south
    quad([x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1], color); // east
    quad([x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0], color); // west
  }
  // A flat-topped pyramid (roof) on a box footprint.
  function pyramid(cx, cy, cz, sx, sz, h, color) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2;
    const z0 = cz - sz / 2, z1 = cz + sz / 2;
    const apex = [cx, cy + h, cz];
    tri([x0, cy, z1], [x1, cy, z1], apex, color);
    tri([x1, cy, z0], [x0, cy, z0], apex, color);
    tri([x1, cy, z1], [x1, cy, z0], apex, color);
    tri([x0, cy, z0], [x0, cy, z1], apex, color);
  }
  return {
    tri, quad, box, pyramid,
    count() { return pos.length / 3; },
    arrays() {
      return {
        position: new Float32Array(pos),
        normal: new Float32Array(nrm),
        color: new Float32Array(col),
      };
    },
  };
}

// A ring (torus approximated by a flat annulus pair) facing +z, at centre c.
export function ringMesh(cx, cy, cz, radius, tube, color, glow) {
  const m = createMesh();
  const seg = 28;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const p = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz];
    // Front face (bright) and back face, plus outer/inner rims for depth.
    m.tri(p(a0, radius - tube), p(a1, radius - tube), p(a1, radius + tube), glow);
    m.tri(p(a0, radius - tube), p(a1, radius + tube), p(a0, radius + tube), glow);
    m.tri(p(a0, radius + tube), p(a1, radius + tube), p(a1, radius - tube), color);
    m.tri(p(a0, radius + tube), p(a1, radius - tube), p(a0, radius - tube), color);
  }
  return m.arrays();
}
