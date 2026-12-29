// During the develop your strokes run again, wider, in the order you made them.
// Each one ploughs through the picture, pushing pixels ahead of it and melting
// them behind. This changes the image itself, so it is still there at the end.

const START = .12, END = .8;               // when in the develop the strokes run
const STEP = .014;                         // shortest move worth a dab, as a fraction of the plate
const MOST = 420;                          // never more dabs than this, however much you scribbled
const between = (a, b) => a + Math.random() * (b - a);

export class Wakes {
  constructor(plate, paths, exposureUsed) {
    this.plate = plate;
    this.done = 0;
    let moves = [];
    for (const { points } of paths) {
      const stroke = { width: between(.11, .2), push: between(.6, 1.1), melt: between(.5, 1.2), seed: Math.random() * 1000 };
      let prev = points[0];
      for (const pt of points) {
        if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < STEP) continue;
        moves.push({ stroke, prev, pos: pt, at: pt[2] / exposureUsed });
        prev = pt;
      }
    }
    moves.sort((a, b) => a.at - b.at);
    if (moves.length > MOST) moves = moves.filter((_, i) => i % Math.ceil(moves.length / MOST) === 0);
    this.moves = moves;
  }

  // Run every move that is due by develop progress p.
  advance(p) {
    const head = (p - START) / (END - START);
    let budget = p > .95 ? Infinity : 10;
    while (this.done < this.moves.length && this.moves[this.done].at <= Math.max(head, p > .95 ? 1.01 : 0) && budget-- > 0) {
      const { stroke, prev, pos } = this.moves[this.done++];
      const dab = { pos, prev, seed: stroke.seed, time: 0, record: false };
      this.plate.dab({ ...dab, type: 0, radius: stroke.width, strength: stroke.push });
      if (this.done % 2) this.plate.dab({ ...dab, type: 3, radius: stroke.width * .8, strength: stroke.melt });
    }
  }
}
