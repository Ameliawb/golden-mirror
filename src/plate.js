// The Plate is the image engine. It owns the WebGL canvas and four things:
//   image   – the photo, as it is being bent (two textures, ping-ponged)
//   original – the photo as it was taken, so the develop can replay the change
//   trace   – what happened to every pixel and when (see shaders/trace.glsl)
//   page    – the readout that types itself at the end
//   recipe  – which develop this plate gets (recipe.js)
// Every finger dab runs two passes: effects.glsl changes the image,
// trace.glsl records it. render() draws the image or the develop to the screen.

import { createGL, createProgram, createTexture, createFramebuffer, drawRect, uploadCanvas } from './gl.js';

export class Plate {
  constructor(canvas, shaders, width, height) {
    this.canvas = canvas;
    this.w = width;
    this.h = height;
    // preserveDrawingBuffer lets the album page copy the finished frame
    const gl = this.gl = createGL(canvas, { preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL is not available');

    const make = name => createProgram(gl, shaders.vertex, shaders.common + shaders[name]);
    this.programs = { effects: make('effects'), trace: make('trace'), develop: make('develop'), page: make('page') };

    this.image = [createTexture(gl, width, height), createTexture(gl, width, height)];
    this.imageFb = this.image.map(t => createFramebuffer(gl, t));
    this.current = 0;                                   // which image texture is up to date
    this.original = createTexture(gl, width, height);   // the photo as taken, for the replay
    this.trace = createTexture(gl, width, height, gl.NEAREST);
    this.traceFb = createFramebuffer(gl, this.trace);
    this.page = { ink: createTexture(gl, width, height), lines: null };   // the readout (see page.js / page.glsl)
    this.seed = Math.random() * 100;
    this.exposureUsed = 1;                              // 0..1, set when the develop starts
    this.recipe = null;                                 // set by main.js when the develop starts
  }

  loadPhoto(canvas2d) {
    const gl = this.gl;
    uploadCanvas(gl, this.image[this.current], canvas2d);
    uploadCanvas(gl, this.original, canvas2d);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.traceFb);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.seed = Math.random() * 100;
  }

  // One dab of an effect. pos/prev are 0..1 with y up. time is 0..1 through the exposure.
  // record: false leaves the trace alone (used when the develop drags your strokes again).
  dab({ type, pos, prev, radius, strength, seed, time, record = true }) {
    const gl = this.gl, next = 1 - this.current;
    gl.viewport(0, 0, this.w, this.h);

    let { program, uniforms: u } = this.programs.effects;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.imageFb[next]);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.image[this.current]);
    gl.uniform1i(u.uSrc, 0);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform2f(u.uPos, pos[0], pos[1]);
    gl.uniform2f(u.uPrev, prev[0], prev[1]);
    gl.uniform1f(u.uR, radius);
    gl.uniform1f(u.uType, type);
    gl.uniform1f(u.uK, strength);
    gl.uniform1f(u.uSeed, seed);
    drawRect(gl, this.programs.effects);
    this.current = next;

    if (!record) return;

    ({ program, uniforms: u } = this.programs.trace);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.traceFb);
    gl.useProgram(program);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform2f(u.uPos, pos[0], pos[1]);
    gl.uniform2f(u.uPrev, prev[0], prev[1]);
    gl.uniform1f(u.uR, radius);
    gl.uniform1f(u.uType, type);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uSeed, seed);
    drawRect(gl, this.programs.trace);
  }

  // progress 0 = the live image, 0..1 = the develop, 1 = finished. clock is in seconds.
  render(progress, clock, target = null) {
    const gl = this.gl, { program, uniforms: u } = this.programs.develop;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.image[this.current]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.trace);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.original);
    gl.uniform1i(u.uImg, 0);
    gl.uniform1i(u.uTrace, 1);
    gl.uniform1i(u.uOrig, 2);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform1f(u.uP, progress);
    gl.uniform1f(u.uT, clock);
    gl.uniform1f(u.uSeed, this.seed);
    gl.uniform1f(u.uTMax, this.exposureUsed);
    const r = this.recipe;
    if (r) gl.uniform2f(u.uHand, r.hand[0], r.hand[1]);
    if (r) for (const part of ['matter', 'arrive', 'move', 'leave', 'scale', 'angle', 'soft', 'lean', 'folds'])
      gl.uniform1f(u['u' + part[0].toUpperCase() + part.slice(1)], r[part]);
    drawRect(gl, this.programs.develop);
    gl.activeTexture(gl.TEXTURE0);
  }

  // Hand the readout its layer.
  setPage({ ink, lines }) {
    uploadCanvas(this.gl, this.page.ink, ink);
    this.page.lines = lines;
  }

  // Draw the readout over whatever is on screen (or on target). clock = seconds since it began.
  renderPage(clock, target = null) {
    const gl = this.gl, pg = this.page, { program, uniforms: u } = this.programs.page;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.w, this.h);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pg.ink);
    gl.uniform1i(u.uInk, 0);
    gl.uniform1f(u.uClock, clock);
    pg.lines.forEach((line, i) => { gl.uniform4fv(u['uL' + i], line.box); gl.uniform3fv(u['uD' + i], line.when); });
    drawRect(gl, this.programs.page);
    gl.disable(gl.BLEND);
  }

  // The finished picture (a 2D canvas), rendered off-screen so the video never sees it.
  snapshotPage(clock) {
    const gl = this.gl, { w, h } = this;
    if (!this.stillFb) { this.stillTex = createTexture(gl, w, h); this.stillFb = createFramebuffer(gl, this.stillTex); }
    this.render(1, clock, this.stillFb);
    this.renderPage(30, this.stillFb);
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), img = x.createImageData(w, h), row = w * 4;
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);   // flip: WebGL rows run bottom-up
    x.putImageData(img, 0, 0);
    return c;
  }
}
