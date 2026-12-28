// Fingers → dabs. Each finger on the plate becomes a stroke with its own random
// effect, size and strength. Moves are turned into evenly spaced dabs; a finger
// held still keeps deepening a morph, twirl or melt.

import { CONFIG } from './config.js';

const randomEffect = () => Math.floor(Math.random() * CONFIG.effects.length);

// Random size and strength for a stroke of a given effect.
function strokeSettings(type) {
  const radius = 0.05 + Math.random() * 0.12;               // fraction of the image width
  const flip = () => (Math.random() < .5 ? -1 : 1);
  const strength = [
    .85 + Math.random() * .3,                               // push
    flip() * (.5 + Math.random() * .5),                     // morph: bulge or pinch
    flip() * (.6 + Math.random() * .6),                     // twirl: either direction
    .7 + Math.random() * .8,                                // melt
    1,                                                      // mosh
  ][type];
  return { radius, strength, seed: Math.random() * 1000 };
}

export class Fingers {
  constructor(canvas, plate, { onEffect }) {
    this.canvas = canvas;
    this.plate = plate;
    this.onEffect = onEffect;        // called with an effect name, for the on-screen flash
    this.mode = 'stroke';
    this.active = false;
    this.strokes = new Map();        // pointerId → stroke
    this.shift = { type: 0, until: 0 };
    this.paths = [];                 // every stroke's path, for the develop: { type, points: [[u, v, seconds]] }
    this.startedAt = 0;              // when the exposure clock started

    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.strokes.delete(e.pointerId));
    canvas.addEventListener('pointercancel', e => this.strokes.delete(e.pointerId));
  }

  toUv(e) {
    const r = this.canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
  }

  pickEffect() {
    if (this.mode !== 'shift') return randomEffect();
    const now = performance.now();
    if (now > this.shift.until) {
      this.shift = { type: randomEffect(), until: now + 1500 + Math.random() * 1500 };
      this.onEffect(CONFIG.effects[this.shift.type]);
    }
    return this.shift.type;
  }

  down(e) {
    e.preventDefault();
    if (!this.active) return;
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    const type = this.pickEffect(), uv = this.toUv(e);
    const path = { type, points: [[...uv, this.seconds()]] };
    this.paths.push(path);
    this.strokes.set(e.pointerId, { type, ...strokeSettings(type), last: uv, pending: [], path });
    if (this.mode === 'stroke') this.onEffect(CONFIG.effects[type]);
  }

  move(e) {
    const stroke = this.strokes.get(e.pointerId);
    if (!stroke) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events) stroke.pending.push(this.toUv(ev));
    const uv = stroke.pending[stroke.pending.length - 1], pts = stroke.path.points, lastPt = pts[pts.length - 1];
    if (Math.hypot(uv[0] - lastPt[0], uv[1] - lastPt[1]) > .004) pts.push([...uv, this.seconds()]);
  }

  clear() { this.strokes.clear(); }

  // seconds into the exposure, as a fraction of the full exposure (0..1)
  seconds() { return (performance.now() - this.startedAt) / 1000 / CONFIG.exposureSeconds; }

  // Called once per frame while the clock runs. time = 0..1 through the exposure.
  apply(time) {
    let budget = 12;                                        // max dabs per frame, keeps phones smooth
    const { width: W, height: H } = CONFIG;
    for (const s of this.strokes.values()) {
      if (this.mode === 'shift') {
        const type = this.pickEffect();
        if (type !== s.type) Object.assign(s, { type }, strokeSettings(type));
      }
      if (!s.pending.length) {                              // finger held still
        if (s.type !== 0 && s.type !== 4 && budget-- > 0)
          this.plate.dab({ type: s.type, pos: s.last, prev: s.last, radius: s.radius, strength: s.strength * .22, seed: s.seed, time });
        continue;
      }
      for (const to of s.pending) {
        const dist = Math.hypot((to[0] - s.last[0]) * W, (to[1] - s.last[1]) * H);
        const steps = Math.min(6, Math.max(1, Math.ceil(dist / Math.max(3, s.radius * W * .18))));
        let prev = s.last;
        for (let i = 1; i <= steps && budget > 0; i++, budget--) {
          const pos = [s.last[0] + (to[0] - s.last[0]) * i / steps, s.last[1] + (to[1] - s.last[1]) * i / steps];
          if (this.mode === 'storm') {
            const type = randomEffect(), r = strokeSettings(type);
            this.plate.dab({ type, pos, prev, radius: r.radius * .8, strength: r.strength * .6, seed: s.seed, time });
            if (Math.random() < .04) this.onEffect(CONFIG.effects[type]);
          } else {
            const strength = s.type === 0 ? s.strength : s.strength * .5;
            this.plate.dab({ type: s.type, pos, prev, radius: s.radius, strength, seed: s.seed, time });
          }
          prev = pos;
        }
        s.last = to;
      }
      s.pending.length = 0;
    }
  }
}
