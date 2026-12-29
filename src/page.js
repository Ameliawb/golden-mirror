// The robot's readout that types itself along the bottom once the image has
// developed: the name and plate number, then the date, in Big Shoulders
// Display and in the photo's own lightest and darkest colours. Drawn with the 2D canvas onto a transparent layer;
// shaders/page.glsl reveals it one letter at a time.

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

// One line of lettering. Returns its left and right edges.
function readoutLine(x, text, px, py, size, { ink, back }) {
  x.save();
  x.font = `500 ${size}px "Big Shoulders Display", "Arial Narrow", sans-serif`;
  x.textBaseline = 'middle'; x.textAlign = 'left';
  x.shadowColor = back; x.shadowBlur = size * .35; x.fillStyle = ink;                 // a soft halo keeps it readable on any picture
  for (let i = 0; i < 4; i++) x.fillText(text, px, py);
  x.shadowBlur = 0; x.fillText(text, px, py);
  const w = x.measureText(text).width;
  x.restore();
  return [px, px + w];
}

export async function makePage(W, H, { name, plateNo, colours }) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  try { await Promise.race([document.fonts.load('500 44px "Big Shoulders Display"'), wait(1500)]); } catch {}

  const ink = document.createElement('canvas'); ink.width = W; ink.height = H;
  const x = ink.getContext('2d'), d = new Date();
  const line1 = `${name} · plate no. ${plateNo}`;
  const line2 = `received the ${ordinal(d.getDate())} of ${MONTH_NAMES[d.getMonth()]}, ${d.getFullYear()}`;
  const e1 = readoutLine(x, line1, 64, H - 54, 44, colours);
  const e2 = readoutLine(x, line2, 64, H - 18, 28, colours);

  // where each line is (shader uv: 0..1, y up), when it types (seconds) and how many letters it has
  const box = ([x0, x1], cy, half) => [x0 / W - .005, x1 / W + .01, 1 - (cy + half) / H, 1 - (cy - half) / H];
  const lines = [
    { box: box(e1, H - 54, 28), when: [.6, 1.1, line1.length] },
    { box: box(e2, H - 18, 17), when: [1.8, 1.3, line2.length] },
    { box: [0, 0, 0, 0], when: [99, 1, 1] },                                // spare line, unused
  ];
  return { ink, lines };
}

// The photo's lightest and darkest colours. The lettering takes whichever stands
// out from the bottom of the picture; the other one is its halo.
export function readoutColours(canvas) {
  const c = document.createElement('canvas'); c.width = 40; c.height = 50;
  const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, 40, 50);
  const d = x.getImageData(0, 0, 40, 50).data, px = [];
  for (let i = 0; i < d.length; i += 4) px.push({ rgb: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, l: d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, y: i / 160 | 0 });
  const base = px.filter(p => p.y > 45).reduce((s, p, _, a) => s + p.l / a.length, 0);
  px.sort((a, b) => a.l - b.l);
  const dark = px[10].rgb, light = px[px.length - 11].rgb;
  // on a dark photo, lift its lightest colour until it reads easily
  const [r, g, b] = light.match(/\d+/g).map(Number), lift = Math.max(0, Math.min(1, (205 - (r * .3 + g * .59 + b * .11)) / 120));
  const bright = `rgb(${[r, g, b].map(v => Math.round(v + (255 - v) * lift)).join(',')})`;
  return base > 135 ? { ink: dark, back: light } : { ink: bright, back: dark };
}
