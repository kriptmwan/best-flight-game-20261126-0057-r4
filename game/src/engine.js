// engine.js — one-program WebGL renderer: per-vertex colour, Lambert sun, fog.
// Meshes are plain {position, normal, color} Float32Arrays; buffers are cached.
import { mat4Perspective, mat4LookAt, mat4Multiply, mat4Identity } from './math3.js';

const VS = `
attribute vec3 aPos; attribute vec3 aNormal; attribute vec3 aColor; attribute vec2 aUV;
uniform mat4 uProj; uniform mat4 uView; uniform mat4 uModel;
uniform vec3 uLightDir; uniform float uEmissive;
varying vec3 vColor; varying float vDepth; varying vec2 vUV;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vec4 vp = uView * wp;
  gl_Position = uProj * vp;
  float diff = 0.55 + 0.45 * max(dot(normalize(mat3(uModel) * aNormal), uLightDir), 0.0);
  vColor = aColor * (uEmissive > 0.5 ? 1.0 : diff);
  vDepth = -vp.z;
  vUV = aUV;
}`;

const FS = `
precision mediump float;
uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uAlpha;
uniform sampler2D uTex; uniform float uTextured;
varying vec3 vColor; varying float vDepth; varying vec2 vUV;
void main() {
  float f = clamp((vDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  float a = uAlpha;
  if (uTextured > 0.5) a *= texture2D(uTex, vUV).a;
  gl_FragColor = vec4(mix(vColor, uFogColor, f), a);
}`;

export function createEngine(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) throw new Error('WebGL unavailable');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  const loc = {};
  for (const n of ['aPos', 'aNormal', 'aColor', 'aUV']) loc[n] = gl.getAttribLocation(prog, n);
  for (const n of ['uProj', 'uView', 'uModel', 'uLightDir', 'uEmissive', 'uFogColor', 'uFogNear', 'uFogFar', 'uAlpha', 'uTex', 'uTextured']) {
    loc[n] = gl.getUniformLocation(prog, n);
  }

  // Soft round sprite: a radial-gradient alpha texture for clouds and the sun,
  // so billboards have no hard rectangular edge.
  const softTex = gl.createTexture();
  {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    gl.bindTexture(gl.TEXTURE_2D, softTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, softTex);
  gl.uniform1i(loc.uTex, 0);

  const cache = new WeakMap();
  function buffersFor(mesh) {
    let b = cache.get(mesh);
    if (b) return b;
    b = { count: mesh.position.length / 3 };
    for (const [attr, key] of [['aPos', 'position'], ['aNormal', 'normal'], ['aColor', 'color']]) {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh[key], gl.STATIC_DRAW);
      b[attr] = buf;
    }
    if (mesh.uv) {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.STATIC_DRAW);
      b.aUV = buf;
    }
    cache.set(mesh, b);
    return b;
  }

  const state = {
    proj: mat4Identity(), view: mat4Identity(),
    fogColor: [0.98, 0.72, 0.45], fogNear: 900, fogFar: 9000,
    lightDir: [0.45, 0.62, 0.35],
    camRight: [1, 0, 0], camUp: [0, 1, 0],
  };

  return {
    gl,
    resize(w, h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
      state.proj = mat4Perspective(1.05, w / h, 0.5, 20000);
    },
    // Set the camera; also caches its basis for billboards.
    setCamera(eye, target) {
      state.view = mat4LookAt(eye, target, [0, 1, 0]);
      const fwd = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]];
      const fl = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
      const f = [fwd[0] / fl, fwd[1] / fl, fwd[2] / fl];
      // right = normalize(cross(forward, up))
      const up = [0, 1, 0];
      const r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
      const rl = Math.hypot(r[0], r[1], r[2]) || 1;
      state.camRight = [r[0] / rl, r[1] / rl, r[2] / rl];
      // up = cross(right, forward)
      const cr = state.camRight;
      state.camUp = [cr[1] * f[2] - cr[2] * f[1], cr[2] * f[0] - cr[0] * f[2], cr[0] * f[1] - cr[1] * f[0]];
    },
    setFog(color, near, far) { state.fogColor = color; state.fogNear = near; state.fogFar = far; },
    setLight(dir) { state.lightDir = dir; },
    beginFrame(clearColor) {
      gl.clearColor(clearColor[0], clearColor[1], clearColor[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(loc.uProj, false, state.proj);
      gl.uniformMatrix4fv(loc.uView, false, state.view);
      gl.uniform3fv(loc.uLightDir, state.lightDir);
      gl.uniform3fv(loc.uFogColor, state.fogColor);
      gl.uniform1f(loc.uFogNear, state.fogNear);
      gl.uniform1f(loc.uFogFar, state.fogFar);
    },
    draw(mesh, model, opts = {}) {
      const b = buffersFor(mesh);
      gl.uniformMatrix4fv(loc.uModel, false, model);
      gl.uniform1f(loc.uEmissive, opts.emissive ? 1 : 0);
      gl.uniform1f(loc.uAlpha, opts.alpha === undefined ? 1 : opts.alpha);
      gl.uniform1f(loc.uTextured, opts.textured ? 1 : 0);
      if (opts.noFog) {
        gl.uniform1f(loc.uFogNear, 0);
        gl.uniform1f(loc.uFogFar, 1e9);
      } else {
        gl.uniform1f(loc.uFogNear, state.fogNear);
        gl.uniform1f(loc.uFogFar, state.fogFar);
      }
      gl.depthMask(opts.depthWrite === undefined ? true : opts.depthWrite);
      if (opts.noDepthTest) gl.disable(gl.DEPTH_TEST);
      for (const [attr, key] of [['aPos', 'position'], ['aNormal', 'normal'], ['aColor', 'color']]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b[attr]);
        gl.enableVertexAttribArray(loc[attr]);
        gl.vertexAttribPointer(loc[attr], 3, gl.FLOAT, false, 0, 0);
      }
      if (b.aUV) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.aUV);
        gl.enableVertexAttribArray(loc.aUV);
        gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 0, 0);
      } else {
        gl.disableVertexAttribArray(loc.aUV);
        gl.vertexAttrib2f(loc.aUV, 0, 0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, b.count);
      if (opts.noDepthTest) gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    },
    // A camera-facing quad centred at `c`, size w x h, coloured `color`.
    // opts.textured uses the soft radial sprite (no hard rectangle edge).
    billboard(mesh, c, w, h, color, alpha, opts = {}) {
      const r = state.camRight, u = state.camUp;
      const hw = w / 2, hh = h / 2;
      const corner = (sr, su) => [
        c[0] + r[0] * hw * sr + u[0] * hh * su,
        c[1] + r[1] * hw * sr + u[1] * hh * su,
        c[2] + r[2] * hw * sr + u[2] * hh * su,
      ];
      const p = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      const n = [0, 0, 1];
      const arrays = {
        position: new Float32Array([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]]),
        normal: new Float32Array([...n, ...n, ...n, ...n, ...n, ...n]),
        color: new Float32Array([...color, ...color, ...color, ...color, ...color, ...color]),
        uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]),
      };
      this.draw(arrays, mat4Identity(), { emissive: true, alpha, depthWrite: false, ...opts });
    },
  };
}
