// RealCam: take a photo, bend it with your fingers for 30 seconds, watch it develop.
//
// The session moves through five states:
//   home → ready (photo loaded) → exposing (clock running) → developing (3 s) → page
// One animation loop draws whatever the current state needs.

import { CONFIG } from './config.js';
import { loadShaders } from './gl.js';
import { Plate } from './plate.js';
import { Fingers } from './fingers.js';
import { makePage } from './page.js';
import { canRecord, startRecording } from './recorder.js';
import { saveFile } from './save.js';
import { startVelvet } from './velvet.js';

const $ = id => document.getElementById(id);
const { width: W, height: H, exposureSeconds, developSeconds } = CONFIG;
const RING = 94.25;                                   // circumference of the clock ring
const READOUT_SHOWN = 30;                             // a readout clock past all its typing: show every line
const READOUT_IN_VIDEO_MS = 2000;                     // the video keeps at least this much of the finished plate

const ui = {
  canvas: $('plate'), video: $('replay'), home: $('home'), message: $('message'), bar: $('bar'),
  clock: $('clock'), ring: $('ring'), seconds: $('seconds'), flash: $('flash'), tapHint: $('tapHint'),
  caption: $('caption'), plateNo: $('plateNo'), modes: $('modes'),
};
const say = text => { ui.message.textContent = text || ''; };

let plate, fingers;
const session = {
  state: 'home',
  plateNo: '0000',
  mode: 'stroke',
  startedAt: 0, developAt: 0, pageAt: 0,
  recorder: null, video: null,
  page: null, still: null,
};
try { session.mode = localStorage.getItem('realcam-mode') || 'stroke'; } catch {}

// ---------- start-up ----------

async function boot() {
  document.fonts?.load('500 44px "Big Shoulders Display"').catch(() => {});   // fetch the readout font early, so the ending never waits for it
  let shaders;
  try {
    shaders = await loadShaders(['vertex', 'common', 'effects', 'trace', 'develop', 'page', 'velvet', 'trails.vert', 'trails']);
    plate = new Plate(ui.canvas, shaders, W, H);
  } catch (err) {
    say('This phone could not start the camera’s graphics. ' + (err.message || ''));
    return;
  }
  fingers = new Fingers(ui.canvas, plate, { onEffect: flashEffect });
  startVelvet($('velvet'), shaders, () => session.state === 'home');
  ui.canvas.addEventListener('pointerdown', () => { if (session.state === 'ready') startExposure(); }, true);
  new ResizeObserver(fitPlate).observe($('stage'));
  setupHome();
  newPlateNumber();
  requestAnimationFrame(loop);
  if (location.hash === '#debug-develop') window.realcamDebug = { plate, session, fingers };
}

function setupHome() {
  const mark = () => ui.modes.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.mode === session.mode));
  ui.modes.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    session.mode = b.dataset.mode; mark();
    try { localStorage.setItem('realcam-mode', session.mode); } catch {}
  });
  mark();
  $('takePhoto').onchange = e => readPhoto(e.target);
  $('choosePhoto').onchange = e => readPhoto(e.target);
}

function newPlateNumber() {
  session.plateNo = String(Math.floor(1 + Math.random() * 9998)).padStart(4, '0');
  ui.plateNo.textContent = `plate no. ${session.plateNo}`;
}

function fitPlate() {
  const r = $('stage').getBoundingClientRect();
  let w = r.width - 24, h = r.height - 30;
  if (w <= 0 || h <= 0) return;
  if (w / h > W / H) w = h * W / H; else h = w * H / W;
  for (const el of [ui.canvas, ui.video]) { el.style.width = `${w}px`; el.style.height = `${h}px`; }
}

// Crop the photo to fill the 4:5 plate.
function readPhoto(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    c.getContext('2d').drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    URL.revokeObjectURL(url);
    plate.loadPhoto(c);
    ready();
  };
  img.onerror = () => { URL.revokeObjectURL(url); say('That image could not be opened. Try a JPEG or PNG.'); };
  img.src = url;
}

// ---------- the states ----------

function ready() {
  session.state = 'ready';
  session.video = null; session.still = null; session.page = null;
  fingers.mode = session.mode;
  fingers.paths = [];
  ui.home.hidden = true; ui.tapHint.hidden = false; ui.clock.hidden = false;
  ui.seconds.textContent = exposureSeconds; ui.ring.style.strokeDashoffset = 0;
  ui.caption.textContent = `plate no. ${session.plateNo} · exposure 0:${exposureSeconds} · ${CONFIG.randomModes[session.mode].toLowerCase()}`;
  hideVideo(); say('');
  buttons([['Develop now', () => session.state === 'exposing' && startDevelop(), 'developNow'], ['New photo', goHome]]);
  $('developNow').disabled = true;
  requestAnimationFrame(fitPlate);
}

function startExposure() {
  session.state = 'exposing';
  session.startedAt = performance.now();
  fingers.startedAt = session.startedAt;
  fingers.active = true;
  ui.tapHint.hidden = true;
  $('developNow').disabled = false;
  if (canRecord(ui.canvas)) {
    try { session.recorder = startRecording(ui.canvas); } catch { session.recorder = null; }
  } else say('This browser cannot record video; the image will still save.');
}

function startDevelop() {
  session.state = 'developing';
  session.developAt = performance.now();
  fingers.active = false; fingers.clear();
  plate.exposureUsed = Math.max(.02, Math.min(1, (session.developAt - session.startedAt) / 1000 / exposureSeconds));
  plate.trails.setPaths(fingers.paths);
  ui.seconds.textContent = '0'; ui.ring.style.strokeDashoffset = RING;
  buttons([]); say('Developing…');
}

async function mountOnPage() {
  session.state = 'mounting';
  const page = await makePage(W, H, { name: CONFIG.name, plateNo: session.plateNo });
  if (session.state !== 'mounting') return;
  session.page = page;
  plate.setPage(page);
  session.state = 'page';
  session.pageAt = performance.now();
  updateStill();
  say('');
  buttons([
    ['Save image', saveImage, 'saveImage', 'primary'],
    ['Save video', saveVideo, 'saveVideo'],
    ['Watch', watchVideo, 'watch'],
    ['New photo', goHome],
  ]);
  if (!session.recorder) { $('saveVideo').disabled = true; $('watch').disabled = true; }
}

function goHome() {
  session.recorder?.stop();
  session.recorder = null;
  session.state = 'home';
  fingers.active = false; fingers.clear();
  hideVideo(); newPlateNumber();
  ui.home.hidden = false; ui.tapHint.hidden = true; ui.clock.hidden = true;
  buttons([]); say('');
}

// ---------- the loop ----------

function loop(now) {
  requestAnimationFrame(loop);
  const clock = now / 1000, s = session;
  if (s.state === 'home' || s.state === 'test') return;   // 'test' = paused for debugging

  if (s.state === 'exposing') {
    const used = (now - s.startedAt) / 1000;
    fingers.apply(Math.min(1, used / exposureSeconds));
    const left = Math.max(0, exposureSeconds - used);
    ui.seconds.textContent = Math.ceil(left);
    ui.ring.style.strokeDashoffset = RING * (1 - left / exposureSeconds);
    if (left <= 0) startDevelop();
    plate.render(0, clock);
  } else if (s.state === 'developing') {
    const p = (now - s.developAt) / (developSeconds * 1000);
    plate.render(Math.min(1, p), clock);
    if (p >= 1) mountOnPage();
  } else if (s.state === 'mounting') {
    plate.render(1, clock);
  } else if (s.state === 'page') {
    plate.render(1, clock);                              // the image keeps oozing in its frame
    plate.renderPage(READOUT_SHOWN);                    // the readout appears at once, fully written
    if (s.recorder && s.recorder.seconds > CONFIG.maxVideoSeconds) finishVideo();
  } else {
    plate.render(0, clock);
  }
}

// ---------- saving ----------

function updateStill() {
  session.still = null;
  plate.snapshotPage(performance.now() / 1000).toBlob(b => { session.still = b; }, 'image/jpeg', .93);
}


async function saveImage() {
  if (!session.still) return;
  say(await saveFile(`realcam-${session.plateNo}.jpg`, session.still));
}

// The video keeps recording on the album page until you save it, watch it,
// or start again (or CONFIG.maxVideoSeconds passes).
async function finishVideo() {
  // make sure the video holds the finished plate, readout and all, before it stops
  const shown = performance.now() - session.pageAt;
  if (session.recorder && shown < READOUT_IN_VIDEO_MS) await new Promise(r => setTimeout(r, READOUT_IN_VIDEO_MS - shown));
  if (session.recorder) { const r = session.recorder; session.recorder = null; session.video = await r.stop(); }
  return session.video;
}

async function saveVideo() {
  const v = await finishVideo();
  if (v) say(await saveFile(`realcam-${session.plateNo}.${v.ext}`, v.blob));
}

async function watchVideo() {
  if (!ui.video.hidden) { hideVideo(); return; }
  const v = await finishVideo();
  if (!v) return;
  ui.video.src = URL.createObjectURL(v.blob);
  ui.video.hidden = false;
  ui.video.play().catch(() => {});
  $('watch').textContent = 'Show page';
}

function hideVideo() {
  ui.video.pause(); ui.video.hidden = true;
  const w = $('watch'); if (w) w.textContent = 'Watch';
}

// ---------- small UI helpers ----------

function buttons(list) {
  ui.bar.textContent = '';
  for (const [text, onClick, id, cls] of list) {
    const b = document.createElement('button');
    b.textContent = text; b.onclick = onClick;
    if (id) b.id = id;
    if (cls) b.className = cls;
    ui.bar.append(b);
  }
}

function flashEffect(name) {
  ui.flash.textContent = name;
  ui.flash.classList.add('show');
  clearTimeout(flashEffect.timer);
  flashEffect.timer = setTimeout(() => ui.flash.classList.remove('show'), 650);
}

boot();
