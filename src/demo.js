// The demo finger. While a new photo waits, a drawn hand drags across it and really pushes
// the pixels, then the photo heals and it goes again, until you touch the picture yourself.
// It never leaves a mark: the first touch puts the clean photo back. The hand is drawn on
// the page, not on the plate, so it is never in the image or the video.

const DRAG = 1900, HOLD = 450, HEAL = 500, REST = 350;      // milliseconds in one turn
const TURN = DRAG + HOLD + HEAL + REST;
const ease = x => x * x * (3 - 2 * x);

// Where the fingertip goes, for x = 0..1. Fractions of the plate, y down.
const STROKES = [
  x => [.24 + .5 * x, .6 - .26 * Math.sin(Math.PI * x)],
  x => { const a = 2.4 + x * 7; return [.5 + .19 * Math.cos(a), .46 + .15 * Math.sin(a)]; },
  x => [.5 + .24 * Math.sin(x * 6.3), .26 + .42 * x],
];

export class Demo {
  constructor(plate, { hint, hand, clean, label }) {
    Object.assign(this, { plate, hint, hand, clean, label });
    this.photo = null;
    this.on = false;
  }

  // push: true bends the waiting photo; false only shows the hand (used once the clock runs).
  start(now, { photo = this.photo, push = true, text }) {
    this.photo = photo; this.push = push; this.on = true;
    this.began = now; this.turn = -1; this.dirty = false;
    this.label.textContent = text;
    this.clean.style.opacity = 0;
    if (push) this.clean.getContext('2d').drawImage(photo, 0, 0, this.clean.width, this.clean.height);
    this.hint.hidden = false;
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    this.hint.hidden = true;
    if (this.dirty) this.plate.loadPhoto(this.photo);
  }

  // Called once per frame.
  step(now) {
    if (!this.on) return;
    const t = Math.max(0, now - this.began), turn = Math.floor(t / TURN), ms = t - turn * TURN;
    if (turn !== this.turn) {
      this.turn = turn; this.last = null;
      this.clean.style.opacity = 0;
      if (this.dirty) { this.plate.loadPhoto(this.photo); this.dirty = false; }
    }
    const stroke = STROKES[turn % STROKES.length], pos = stroke(ease(Math.min(1, ms / DRAG)));
    const down = ms < DRAG;
    this.hand.style.left = `${pos[0] * 100}%`;
    this.hand.style.top = `${pos[1] * 100}%`;
    this.hand.style.opacity = Math.min(1, ms / 200, Math.max(0, (DRAG + HOLD - ms) / 250));
    this.hand.classList.toggle('down', down);
    if (!this.push) return;

    if (down) {
      const uv = [pos[0], 1 - pos[1]];
      if (this.last) {
        const steps = Math.min(5, Math.ceil(Math.hypot(uv[0] - this.last[0], uv[1] - this.last[1]) / .012));
        let prev = this.last;
        for (let i = 1; i <= steps; i++) {
          const to = [this.last[0] + (uv[0] - this.last[0]) * i / steps, this.last[1] + (uv[1] - this.last[1]) * i / steps];
          this.plate.dab({ type: 0, pos: to, prev, radius: .13, strength: 1, seed: 1, time: 0, record: false });
          prev = to;
        }
        this.dirty = true;
      }
      this.last = uv;
    } else if (ms > DRAG + HOLD) {
      this.clean.style.opacity = Math.min(1, (ms - DRAG - HOLD) / HEAL);      // the photo heals
    }
  }
}
