// The robot's readout that types itself along the bottom once the image has
// emerged from the ooze: the name and plate number, then the date, in silver
// Big Shoulders Display. Drawn with the 2D canvas onto a transparent layer;
// shaders/page.glsl reveals it one letter at a time.

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

// One line in brushed silver. Returns its left and right edges.
function readoutLine(x, text, px, py, size) {
  x.save();
  x.font = `500 ${size}px "Big Shoulders Display", "Arial Narrow", sans-serif`;
  x.textBaseline = 'middle'; x.textAlign = 'left';
  x.fillStyle = 'rgba(0,0,0,.85)'; x.fillText(text, px + 1, py + 2);                  // shadow
  const g = x.createLinearGradient(0, py - size / 2, 0, py + size / 2);
  g.addColorStop(0, '#8a8590'); g.addColorStop(.35, '#f6f5f8'); g.addColorStop(.6, '#9a95a0'); g.addColorStop(.85, '#ffffff'); g.addColorStop(1, '#6d6a72');
  x.fillStyle = g; x.fillText(text, px, py);
  const w = x.measureText(text).width;
  x.restore();
  return [px, px + w];
}

export async function makePage(W, H, { name, plateNo }) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  try { await Promise.race([document.fonts.load('500 44px "Big Shoulders Display"'), wait(1500)]); } catch {}

  const ink = document.createElement('canvas'); ink.width = W; ink.height = H;
  const x = ink.getContext('2d'), d = new Date();
  const line1 = `${name} · plate no. ${plateNo}`;
  const line2 = `received the ${ordinal(d.getDate())} of ${MONTH_NAMES[d.getMonth()]}, ${d.getFullYear()}`;
  const e1 = readoutLine(x, line1, 64, H - 54, 44);
  const e2 = readoutLine(x, line2, 64, H - 18, 28);

  // where each line is (shader uv: 0..1, y up), when it types (seconds) and how many letters it has
  const box = ([x0, x1], cy, half) => [x0 / W - .005, x1 / W + .01, 1 - (cy + half) / H, 1 - (cy - half) / H];
  const lines = [
    { box: box(e1, H - 54, 28), when: [.6, 1.1, line1.length] },
    { box: box(e2, H - 18, 17), when: [1.8, 1.3, line2.length] },
    { box: [0, 0, 0, 0], when: [99, 1, 1] },                                // spare line, unused
  ];
  return { ink, lines };
}
