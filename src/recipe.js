// Picks a new develop for every plate. The parts live in shaders/develop.glsl;
// their place in each list is their number there. Every colour comes from the
// photo, so the same recipe never looks the same twice either.

export const MATTER = ['marble', 'crystal', 'threads', 'mist', 'sand', 'mirrors', 'shreds'];
export const ARRIVAL = ['from the middle', 'from the edges', 'along your strokes', 'in slices', 'in drips', 'light first', 'dark first', 'in patches', 'in tiles'];
export const MOTION = ['taffy', 'ripples', 'jolts', 'a slow turn', 'sagging', 'still'];
export const LEAVE = ['two bodies', 'four', 'kaleidoscope', 'fractal', 'chamber', 'spiral', 'prism'];

// Pace: how progress (0..1) runs over time.
export const PACE = {
  steady: x => x,
  slow: x => x * x * (3 - 2 * x),
  burst: x => 1 - Math.pow(1 - x, 2.6),
  held: x => Math.pow(x, 1.9),
  stutter: x => x >= 1 ? 1 : (Math.floor(x * 9) + Math.pow(x * 9 % 1, 5)) / 9,
  hesitant: x => x + Math.sin(x * Math.PI * 4) * .07,          // goes back a little, twice
};

const KEY = 'golden-mirror-recent';
const between = (a, b) => a + Math.random() * (b - a);

// A random number that has not come up lately, so plates in a row never match.
function fresh(count, recent) {
  const open = [...Array(count).keys()].filter(i => !recent.includes(i));
  return open[Math.floor(Math.random() * open.length)];
}

// Read the hands: where you worked most, the way you were moving, how many strokes.
export function readHands(paths) {
  const pts = paths.flatMap(p => p.points);
  if (!pts.length) return { hand: [.5, .5], lean: 0, folds: 4 };
  const mean = i => pts.reduce((s, p) => s + p[i], 0) / pts.length;
  const mx = mean(0), my = mean(1);
  let xx = 0, yy = 0, xy = 0;
  for (const [u, v] of pts) { xx += (u - mx) ** 2; yy += (v - my) ** 2; xy += (u - mx) * (v - my); }
  const clamp = v => Math.min(.72, Math.max(.28, v));
  return { hand: [clamp(mx), clamp(my)], lean: .5 * Math.atan2(2 * xy, xx - yy), folds: Math.min(9, 2 + paths.length) };
}

export function pickRecipe([shortest, longest], paths) {
  let recent = { matter: [], arrive: [], move: [], leave: [], pace: [] };
  try { recent = { ...recent, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  const paces = Object.keys(PACE);
  const picked = {
    matter: fresh(MATTER.length, recent.matter), arrive: fresh(ARRIVAL.length, recent.arrive),
    move: fresh(MOTION.length, recent.move), leave: fresh(LEAVE.length, recent.leave), pace: fresh(paces.length, recent.pace),
  };
  const keep = { matter: 5, arrive: 5, move: 3, leave: 4, pace: 3 };
  for (const part in keep) recent[part] = [picked[part], ...recent[part]].slice(0, keep[part]);
  try { localStorage.setItem(KEY, JSON.stringify(recent)); } catch {}
  // a mirror mostly stands upright or lies flat; sometimes it follows your hand
  const hands = readHands(paths), way = Math.random(), quarter = Math.PI / 2;
  if (picked.leave < 2) hands.lean = (way < .42 ? 0 : way < .84 ? quarter : hands.lean) + (Math.random() < .5 ? Math.PI : 0);
  return {
    ...hands, matter: picked.matter, arrive: picked.arrive, move: picked.move, leave: picked.leave, pace: paces[picked.pace],
    scale: Math.exp(between(-.6, .75)),                          // fine to coarse
    angle: between(-1.5, 1.5),
    soft: Math.random() < .5 ? .015 : between(.05, .22),         // a cut edge or a slow fade
    seconds: between(shortest, longest),
  };
}

export const describe = r => `${MATTER[r.matter]}, ${ARRIVAL[r.arrive]}, ${MOTION[r.move]}, ${r.pace}, leaves ${LEAVE[r.leave]}`;
