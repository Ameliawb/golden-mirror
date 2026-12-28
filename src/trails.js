// Replays your finger paths during the develop: a laser retraces each stroke
// in the order you made it, leaving a fingertip-wide pearly smear that fades. Timing matches develop.glsl, so it arrives just as the picture under
// it starts to change.

import { createProgram } from './gl.js';
import { CONFIG } from './config.js';

const PEARL = [.85, .9, 1], ROSE = [1, .62, .85];   // oil-slick whites, to match develop.glsl
const REPLAY_START = .16, REPLAY_LENGTH = .58;   // develop.glsl: a = .16 + when * .58
const TAIL = .08;                                 // how much of the exposure stays lit behind the cursor
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export class Trails {
  constructor(gl, shaders) {
    this.gl = gl;
    this.prog = createProgram(gl, shaders['trails.vert'], shaders.trails);
    this.buffer = gl.createBuffer();
    this.paths = [];
  }

  setPaths(paths) { this.paths = paths; }

  // A plate point (0..1, y up) → screen pixels.
  project(u, v) { return [u * CONFIG.width, v * CONFIG.height]; }

  draw(p, clock, exposureUsed) {
    const fade = smooth(.12, .18, p) * (1 - smooth(.76, .82, p));
    if (fade <= 0) return;
    const head = (p - REPLAY_START) / REPLAY_LENGTH;
    const W = CONFIG.width, H = CONFIG.height, verts = [];
    const clip = ([x, y]) => [x / W * 2 - 1, y / H * 2 - 1];
    const quad = (c, l, color, alpha, kind) => {
      for (const i of [0, 1, 2, 0, 2, 3]) verts.push(...clip(c[i]), ...l[i], ...color, alpha, kind);
    };
    const box = ([x, y], rx, ry, color, alpha, kind) =>
      quad([[x - rx, y - ry], [x + rx, y - ry], [x + rx, y + ry], [x - rx, y + ry]], [[-1, -1], [1, -1], [1, 1], [-1, 1]], color, alpha, kind);

    for (const path of this.paths) {
      const pts = path.points.map(([u, v, t]) => [...this.project(u, v), t / exposureUsed]);
      let prev = null, last = null;
      for (const pt of pts) {
        const age = (head - pt[2]) / TAIL;
        if (pt[2] <= head) last = pt;
        if (age < 0 || age > 1) { prev = null; continue; }
        if (prev) {
          const ex = pt[0] - prev[0], ey = pt[1] - prev[1], len = Math.hypot(ex, ey) || 1;
          const fw = 30 * (1 - age * .5);                     // as wide as a fingertip
          const nx = -ey / len * fw, ny = ex / len * fw;
          quad([[prev[0] - nx, prev[1] - ny], [prev[0] + nx, prev[1] + ny], [pt[0] + nx, pt[1] + ny], [pt[0] - nx, pt[1] - ny]],
               [[-1, 0], [1, 0], [1, 0], [-1, 0]], mix(ROSE, PEARL, age), fade * (1 - age), 0);
        }
        prev = pt;
      }
      // the laser, while this stroke is replaying: a beam down from the top of the
      // frame, a blazing point, and a cross of light flaring out from it
      if (last && head - last[2] < TAIL * .2) {
        const pulse = .85 + .15 * Math.sin(clock * 40);
        quad([[last[0] - 5, last[1]], [last[0] + 5, last[1]], [last[0] + 5, H], [last[0] - 5, H]], [[-1, 0], [1, 0], [1, 0], [-1, 0]], ROSE, fade * .7 * pulse, 0);
        box(last, 110, 110, ROSE, fade * pulse, 1);
        box(last, 48, 48, PEARL, fade, 1);
        box(last, 420, 7, PEARL, fade * .9 * pulse, 1);
        box(last, 7, 300, PEARL, fade * .7 * pulse, 1);
      }
    }
    if (!verts.length) return;

    const gl = this.gl, { program } = this.prog;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    const stride = 9 * 4, attr = (name, size, offset) => {
      const loc = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset * 4);
      return loc;
    };
    const locs = [attr('aPos', 2, 0), attr('aLocal', 2, 2), attr('aColor', 4, 4), attr('aKind', 1, 8)];
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.TRIANGLES, 0, verts.length / 9);
    gl.disable(gl.BLEND);
    for (const l of locs) if (l > 0) gl.disableVertexAttribArray(l);
  }
}
