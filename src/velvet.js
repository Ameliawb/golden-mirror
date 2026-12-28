// The moving velvet behind the home screen. Its own small WebGL canvas.

import { createGL, createProgram, drawRect } from './gl.js';

export function startVelvet(canvas, shaders, isVisible) {
  const gl = createGL(canvas);
  if (!gl) return;
  let prog;
  try { prog = createProgram(gl, shaders.vertex, shaders.common + shaders.velvet); } catch { return; }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!isVisible()) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog.program);
    gl.uniform2f(prog.uniforms.uRes, w, h);
    gl.uniform1f(prog.uniforms.uT, now / 1000);
    drawRect(gl, prog);
  }
  requestAnimationFrame(frame);
}
