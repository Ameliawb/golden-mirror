// Songs from TWO BODIES, mixed new for every session. One voice leads; one or two more
// come in behind it, sometimes the same song following itself, like a round.
// The mix starts with your first touch and goes into the saved video. The voices are never
// sped up, slowed or retuned; only who sings, where they come in and when is chosen.
//
// Phones only allow sound after a tap, so unlock() runs on every tap until it takes.

import { CONFIG } from './config.js';

const { stems, volume } = CONFIG.song;
const between = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];

const files = stems.map(s => fetch(s.file).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
files.forEach(f => f.catch(() => {}));

let ctx, bus, tape, buffers = [], voices = [], wanted = false;
let on = true;
try { on = localStorage.getItem('golden-mirror-song') !== 'off'; } catch {}

export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9; limiter.ratio.value = 12; limiter.attack.value = .004; limiter.release.value = .25;
    bus = ctx.createGain(); bus.gain.value = 0;
    limiter.connect(bus); bus.connect(ctx.destination); bus.input = limiter;
    if (ctx.createMediaStreamDestination) { tape = ctx.createMediaStreamDestination(); bus.connect(tape); }
    Promise.all(files.map(f => f.then(b => new Promise((yes, no) => ctx.decodeAudioData(b, yes, no))).catch(err => { console.warn('A song could not load', err); return null; })))
      .then(list => { buffers = list; if (wanted) begin(); });
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

// Who sings, from which phrase, how loud, on which side, and how long after the start.
function newMix() {
  const ready = stems.map((s, i) => i).filter(i => buffers[i]);
  if (!ready.length) return [];
  const voice = (stem, enter, level, pan, avoid) => ({ stem, phrase: pick(stems[stem].phrases.filter(p => p !== avoid)) ?? 0, enter, level, pan });
  const side = Math.random() < .5 ? -1 : 1;
  const lead = voice(pick(ready), 0, 1, side * between(0, .15));
  const others = ready.filter(i => i !== lead.stem);
  const second = Math.random() < .7 && others.length ? pick(others) : lead.stem;
  const mix = [lead, voice(second, between(3, 9), between(.45, .65), -side * between(.35, .7), lead.phrase)];
  if (Math.random() < .6) mix.push(voice(pick(ready), between(11, 20), between(.3, .5), side * between(.5, .85), lead.phrase));
  return mix;
}

export let lastMix = [];

function begin() {
  if (voices.length || !buffers.length) return;
  lastMix = newMix();
  const t = ctx.currentTime + .03;
  voices = lastMix.map(v => {
    const src = ctx.createBufferSource(), gain = ctx.createGain(), s = stems[v.stem];
    src.buffer = buffers[v.stem]; src.loop = true;
    if (s.loop) { src.loopStart = s.loop[0]; src.loopEnd = s.loop[1]; }
    gain.gain.setValueAtTime(0, t + v.enter);
    gain.gain.linearRampToValueAtTime(v.level, t + v.enter + .25);
    src.connect(gain);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = v.pan; gain.connect(p); p.connect(bus.input); }
    else gain.connect(bus.input);
    src.start(t + v.enter, v.phrase);
    return src;
  });
  fade(on ? volume : 0, .3);
}

function fade(to, seconds) {
  const t = ctx.currentTime, g = bus.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + seconds);
}

export function play() {
  unlock();
  if (!ctx) return;
  voices.forEach(v => { v.stop(); v.disconnect(); }); voices = [];
  bus.gain.cancelScheduledValues(0); bus.gain.value = 0;
  wanted = true; begin();
}

export function fadeOut(seconds) {
  wanted = false;
  if (!voices.length) return;
  fade(0, seconds);
  voices.forEach(v => v.stop(ctx.currentTime + seconds + .1));
  voices = [];
}

export function toggle() {
  on = !on;
  try { localStorage.setItem('golden-mirror-song', on ? 'on' : 'off'); } catch {}
  if (voices.length) fade(on ? volume : 0, .3);
  return on;
}
export const isOn = () => on;

// The sound for the video, or null when there is none to record.
export const track = () => (on && tape && ctx.state === 'running' ? tape.stream.getAudioTracks()[0].clone() : null);
