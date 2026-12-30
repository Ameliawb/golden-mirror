// Golden Mirror: take a photo, bend it with your fingers for 30 seconds, watch it develop.
//
// The session moves through five states:
//   home → ready (photo loaded) → exposing (clock running) → developing (a different one every time) → page
// One animation loop draws whatever the current state needs.

import { CONFIG } from './config.js';
import { loadShaders } from './gl.js';
import { Plate } from './plate.js';
import { Fingers } from './fingers.js';
import { makePage, readoutColours } from './page.js';
import { pickRecipe, PACE } from './recipe.js';
import { Wakes } from './wakes.js';
import { Demo } from './demo.js';
import { canRecord, startRecording } from './recorder.js';
import { saveFile } from './save.js';
import * as song from './song.js';
import { startDesert } from './desert.js';

const $ = id => document.getElementById(id);
const { width: W, height: H, exposureSeconds, developSeconds } = CONFIG;
const RING = 94.25;                                   // circumference of the clock ring
const READOUT_SHOWN = 30;                             // a readout clock past all its typing: show every line
const NUDGE_AFTER = 2;                                // seconds of not dragging before the demo hand comes back
const SONG_FADE_MS = 1000;                            // the song fades before the video stops
const READOUT_IN_VIDEO_MS = 2000;                     // the video keeps at least this much of the finished plate

const ui = {
  canvas: $('plate'), video: $('replay'), home: $('home'), message: $('message'), bar: $('bar'),
  clock: $('clock'), ring: $('ring'), seconds: $('seconds'),
  caption: $('caption'), plateNo: $('plateNo'),
};
const say = text => { ui.message.textContent = text || ''; };

let plate, fingers, wakes, demo;
const session = {
  state: 'home',
  plateNo: '0000',
  startedAt: 0, developAt: 0, pageAt: 0,
  recorder: null, video: null,
  page: null, still: null,
};

// ---------- start-up ----------

async function boot() {
  document.fonts?.load('500 44px "Big Shoulders Display"').catch(() => {});   // fetch the readout font early, so the ending never waits for it
  let shaders;
  try {
    shaders = await loadShaders(['vertex', 'common', 'effects', 'trace', 'develop', 'page', 'desert']);
    plate = new Plate(ui.canvas, shaders, W, H);
  } catch (err) {
    say('This phone could not start the camera’s graphics. ' + (err.message || ''));
    return;
  }
  fingers = new Fingers(ui.canvas, plate);
  demo = new Demo(plate, { hint: $('demo'), hand: $('hand'), clean: $('clean'), label: $('demoText') });
  startDesert($('desert'), shaders, () => session.state === 'home');
  ui.canvas.addEventListener('pointerdown', () => { if (session.state === 'ready') startExposure(); }, true);
  new ResizeObserver(fitPlate).observe($('stage'));
  setupHome();
  setupSong();
  newPlateNumber();
  requestAnimationFrame(loop);
  if (location.hash === '#debug-develop') window.mirrorDebug = { plate, session, fingers, song, demo };
}

function setupHome() {
  $('takePhoto').onchange = e => readPhoto(e.target);
  $('choosePhoto').onchange = e => readPhoto(e.target);
}

function setupSong() {
  for (const type of ['click', 'touchend', 'pointerup']) document.addEventListener(type, song.unlock, true);
  const b = $('song'), mark = () => { b.textContent = song.isOn() ? 'Song on' : 'Song off'; b.setAttribute('aria-pressed', song.isOn()); };
  b.onclick = () => { song.toggle(); mark(); };
  mark();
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
    ready(c);
  };
  img.onerror = () => { URL.revokeObjectURL(url); say('That image could not be opened. Try a JPEG or PNG.'); };
  img.src = url;
}

// ---------- the states ----------

function ready(photo) {
  song.unlock();                                       // the camera may have paused the sound
  session.state = 'ready';
  session.video = null; session.still = null; session.page = null;
  fingers.paths = [];
  ui.home.hidden = true; ui.clock.hidden = false;
  ui.seconds.textContent = exposureSeconds; ui.ring.style.strokeDashoffset = 0;
  ui.caption.textContent = `plate no. ${session.plateNo} · exposure 0:${exposureSeconds}`;
  hideVideo(); say(`Your ${exposureSeconds} seconds start when you touch it`);
  buttons([['New photo', goHome]]);
  demo.start(performance.now(), { photo, text: 'Drag your finger to push the picture' });
  requestAnimationFrame(fitPlate);
}

function startExposure() {
  session.state = 'exposing';
  session.startedAt = performance.now();
  fingers.startedAt = session.startedAt;
  fingers.active = true;
  demo.stop(); say('');
  buttons([['Develop now', () => session.state === 'exposing' && startDevelop(), 'developNow'], ['New photo', goHome]]);
  song.play();
  if (canRecord(ui.canvas)) {
    try { session.recorder = startRecording(ui.canvas, song.track()); } catch { session.recorder = null; }
  } else say('This browser cannot record video; the image will still save.');
}

function startDevelop() {
  demo.stop();
  session.state = 'developing';
  session.developAt = performance.now();
  fingers.active = false; fingers.clear();
  plate.exposureUsed = Math.max(.02, Math.min(1, (session.developAt - session.startedAt) / 1000 / exposureSeconds));
  plate.recipe = pickRecipe(developSeconds, fingers.paths);
  wakes = new Wakes(plate, fingers.paths, plate.exposureUsed);
  ui.seconds.textContent = '0'; ui.ring.style.strokeDashoffset = RING;
  buttons([]); say('Developing…');
}

async function mountOnPage() {
  session.state = 'mounting';
  const page = await makePage(W, H, { name: CONFIG.name, plateNo: session.plateNo, colours: readoutColours(ui.canvas) });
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
  song.fadeOut(.6);
  session.recorder?.stop();
  session.recorder = null;
  session.state = 'home';
  fingers.active = false; fingers.clear();
  hideVideo(); newPlateNumber();
  demo.stop();
  ui.home.hidden = false; ui.clock.hidden = true;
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
    const left = Math.max(0, exposureSeconds - used), moved = fingers.paths.some(p => p.points.length > 4);
    if (moved) demo.stop();
    else if (used > NUDGE_AFTER && !demo.on) demo.start(now, { push: false, text: 'Keep your finger down and drag' });
    demo.step(now);
    ui.seconds.textContent = Math.ceil(left);
    ui.ring.style.strokeDashoffset = RING * (1 - left / exposureSeconds);
    if (left <= 0) startDevelop();
    plate.render(0, clock);
  } else if (s.state === 'developing') {
    const x = Math.min(1, (now - s.developAt) / (plate.recipe.seconds * 1000));
    const p = x >= 1 ? 1 : Math.min(.999, Math.max(.001, PACE[plate.recipe.pace](x)));
    wakes.advance(p);
    plate.render(p, clock);
    if (x >= 1) mountOnPage();
  } else if (s.state === 'mounting') {
    plate.render(1, clock);
  } else if (s.state === 'page') {
    plate.render(1, clock);                              // the image keeps oozing in its frame
    plate.renderPage(READOUT_SHOWN);                    // the readout appears at once, fully written
    if (s.recorder && s.recorder.seconds > CONFIG.maxVideoSeconds) finishVideo();
  } else {
    demo.step(now);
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
  say(await saveFile(`golden-mirror-${session.plateNo}.jpg`, session.still));
}

// The video keeps recording on the album page until you save it, watch it,
// or start again (or CONFIG.maxVideoSeconds passes).
async function finishVideo() {
  // make sure the video holds the finished plate, readout and all, before it stops
  const shown = performance.now() - session.pageAt;
  const wait = Math.max(SONG_FADE_MS, READOUT_IN_VIDEO_MS - shown), rec = session.recorder;
  if (rec) {
    setTimeout(() => { if (session.recorder === rec) song.fadeOut(SONG_FADE_MS / 1000 - .1); }, wait - SONG_FADE_MS);
    await new Promise(r => setTimeout(r, wait));
  }
  if (session.recorder) { const r = session.recorder; session.recorder = null; session.video = await r.stop(); }
  return session.video;
}

async function saveVideo() {
  const v = await finishVideo();
  if (v) say(await saveFile(`golden-mirror-${session.plateNo}.${v.ext}`, v.blob));
}

async function watchVideo() {
  if (!ui.video.hidden) { hideVideo(); return; }
  const v = await finishVideo();
  if (!v) return;
  ui.video.src = URL.createObjectURL(v.blob);
  ui.video.hidden = false;
  ui.video.muted = false;
  ui.video.play().catch(() => { ui.video.muted = true; ui.video.play().catch(() => {}); });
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

boot();
