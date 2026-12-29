// THE DEVELOP AND ENDING, one continuous thing (uP goes 0 → 1, then holds at 1).
//
// One rule: every colour comes from the photo. Nothing here adds a colour, a
// tint, a glow or white. Each pixel only decides WHERE in the photo to read.
//
// A develop is a recipe of four parts, picked at random in src/recipe.js:
//   uMatter  what the photo turns into before it develops (matter)
//   uArrive  the order in which the picture comes back (arrival)
//   uMove    how the picture moves while it settles (motion)
//   uLeave   what the develop does to the picture for good (leaves, prism)
// uScale, uAngle and uSeed change the size, direction and pattern of all four.
// Meanwhile src/wakes.js drags your strokes through the picture again, wider,
// pushing and melting it. So what comes out is not what went in.

uniform sampler2D uImg, uTrace, uOrig;  // what you made · where and when you touched · the photo
uniform vec2 uRes;
uniform float uP, uT, uSeed, uTMax;     // progress, clock, random, how much of the exposure was used
uniform float uMatter, uArrive, uMove, uLeave, uScale, uAngle, uSoft, uLean, uFolds;
uniform vec2 uHand;

const vec3 LUMA = vec3(.299, .587, .114);

mat2 rot(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
vec2 fold(vec2 p) { return abs(mod(p + 1., 2.) - 1.); }          // off the edge? mirror back in
vec3 photo(vec2 p) { return texture2D(uOrig, fold(p)).rgb; }
vec3 made(vec2 p) { return texture2D(uImg, fold(p)).rgb; }

// ---------- 1. matter: what the photo turns into ----------

vec3 matter(vec2 uv, float t) {
  vec2 s = vec2(uSeed, uSeed * 1.7);
  vec2 q = (uv - .5) * vec2(uRes.x / uRes.y, 1.);

  if (uMatter < .5) {                                            // MARBLE: poured, folded paint
    vec2 a = vec2(fbm(q * 2.2 * uScale + s + t * .06), fbm(q * 2.2 * uScale + s + 5.2 - t * .05));
    float h = fbm(q * 2. * uScale + a * 3.2 + s);
    return made(uv + (a - .5) * 1.1 + (h - .5) * .7);
  }
  if (uMatter < 1.5) {                                           // CRYSTAL: facets, each one a colour of the photo
    vec2 g = q * 9. * uScale, best = vec2(0.); float d1 = 9., d2 = 9.;
    vec2 cell = floor(g);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = cell + vec2(float(x), float(y));
      vec2 o = c + .5 + .42 * sin(t * .5 + 6.283 * vec2(hash(c + s), hash(c + s + 9.)));
      float d = length(o - g);
      if (d < d1) { d2 = d1; d1 = d; best = o; } else if (d < d2) d2 = d;
    }
    vec2 centre = best / (9. * uScale) / vec2(uRes.x / uRes.y, 1.) + .5;
    return made(centre + (uv - centre) * .25 + (d2 - d1 < .07 ? .18 : 0.));   // the seams read from further away
  }
  if (uMatter < 2.5) {                                           // THREADS: long pulled lines, like a slit-scan
    vec2 r = rot(uAngle) * q;
    float lane = floor(r.x * 220. * uScale);
    float along = r.y * .06 + noise(vec2(lane * .05, t * .25 + uSeed)) * 1.1;
    return made(rot(-uAngle) * vec2(r.x, along - .5) + .5);
  }
  if (uMatter < 3.5) {                                           // MIST: the photo breathed out of focus
    vec3 c = vec3(0.);
    float w = .1 + .12 * fbm(q * 2. * uScale + s + t * .1);
    for (int i = 0; i < 10; i++) {
      float a = float(i) * 2.4 + hash(uv * uRes + float(i)) * .9;
      c += made(uv + vec2(cos(a), sin(a)) * w * sqrt((float(i) + .5) / 10.) + (fbm(q * 3. + t * .08) - .5) * .25);
    }
    return c / 10.;
  }
  if (uMatter < 4.5) {                                           // SAND: every grain blown somewhere else
    vec2 px = floor(uv * uRes / 3.);
    vec2 j = vec2(hash(px + s), hash(px + s + 31.)) - .5;
    float wind = fbm(q * 3. * uScale + s + vec2(t * .3, 0.));
    return made(px * 3. / uRes + j * (.08 + .5 * wind) + rot(uAngle) * vec2(wind * .35, 0.));
  }
  if (uMatter < 5.5) {                                           // MIRRORS: folded round a turning centre
    vec2 c = q - (vec2(hash(s), hash(s + 4.)) - .5) * .35;
    float n = 3. + floor(hash(s + 8.) * 6.), a = atan(c.y, c.x) + t * .12, w = 3.14159 / n;
    a = abs(mod(a, 2. * w) - w);
    return made(vec2(cos(a), sin(a)) * length(c) * 1.3 * uScale + .5 + vec2(sin(t * .17), cos(t * .13)) * .12);
  }
  // SHREDS: cut in strips, shuffled
  vec2 r = rot(uAngle) * q;
  float id = floor(r.x * 16. * uScale), h = hash(vec2(id, uSeed));
  r.y += (h - .5) * 1.6 + sin(t * (.3 + h) + h * 40.) * .12;
  r.x += (hash(vec2(id, uSeed + 2.)) - .5) * .5;
  return made(rot(-uAngle) * r + .5);
}

// ---------- 2. arrival: when each pixel comes back, 0 = first, 1 = last ----------

float arrival(vec2 uv) {
  vec2 s = vec2(uSeed * 1.3, uSeed);
  vec2 q = (uv - .5) * vec2(uRes.x / uRes.y, 1.);
  float n = fbm(uv * 4. * uScale + s);
  if (uArrive < .5) return length(q) * 1.15 + (n - .5) * .5;                                 // from the middle
  if (uArrive < 1.5) return 1. - length(q) * 1.25 + (n - .5) * .5;                           // from the edges
  if (uArrive < 2.5) {                                                                       // along your strokes, then the rest
    vec4 tr = texture2D(uTrace, uv);
    float mine = clamp(tr.g / max(uTMax, .001), 0., 1.) * .6;
    return mix(.6 + n * .45, mine + (n - .5) * .12, smoothstep(.04, .3, tr.a));
  }
  vec2 r = rot(uAngle) * q;
  if (uArrive < 3.5) return hash(vec2(floor(r.x * 13. * uScale), uSeed)) * .7 + (r.y + .5) * .3;   // slice by slice
  if (uArrive < 4.5) return (1. - uv.y) * .62 + noise(vec2(uv.x * 22. * uScale, uSeed)) * .3 + noise(vec2(uv.x * 80., uSeed)) * .08;  // dripping down
  float l = dot(texture2D(uOrig, uv).rgb, LUMA);
  if (uArrive < 5.5) return (1. - l) * .85 + n * .2;                                         // the light first
  if (uArrive < 6.5) return l * .85 + n * .2;                                                // the dark first
  if (uArrive < 7.5) return smoothstep(.2, .8, n);                                           // in patches, like damp
  return hash(floor(uv * uRes / (40. / uScale)) + uSeed) * .75 + n * .25;                    // tile by tile
}

// ---------- 3. motion: how the picture moves while it settles. k: 1 → 0 ----------

vec2 motion(vec2 uv, float k, float t) {
  if (uMove < .5) {                                                                          // taffy
    vec2 f = vec2(fbm(uv * 1.6 + t * .25), fbm(uv * 1.6 + 4.3 - t * .2)) - .5;
    return uv + (f * .3 + vec2(sin(uv.y * 3. - t) * .04, sin(uv.x * 5. + t * 1.4) * .06)) * k;
  }
  if (uMove < 1.5) {                                                                         // ripples
    vec2 c = uv - .5; float d = length(c);
    return uv + c / max(d, .01) * sin(d * 34. * uScale - t * 5.) * .035 * k;
  }
  if (uMove < 2.5) {                                                                         // jolts: rows slip sideways
    float row = floor(uv.y * 26. * uScale);
    return uv + vec2((hash(vec2(row, floor(t * 7.) + uSeed)) - .5) * .28 * k * step(.45, hash(vec2(row, floor(t * 5.)))), 0.);
  }
  if (uMove < 3.5) return rot(.7 * k * sign(uAngle)) * (uv - .5) * (1. - .35 * k) + .5;      // a slow turn
  if (uMove < 4.5) return uv + vec2(0., (.05 + noise(vec2(uv.x * 40., uSeed)) * .22) * k);   // sagging
  return uv;                                                                                 // perfectly still
}

// ---------- 4. the fold: what the picture becomes for good. amt: 0 → 1 ----------
//
// Your hands decide it (src/recipe.js): uHand is where you worked most, uLean the
// way you were moving, uFolds how many strokes you made.

bool turned(vec2 uv, float amt) {
  float reach = amt * amt * 1.7 - .02;
  return amt >= 1. || length((uv - uHand) * vec2(uRes.x / uRes.y, 1.)) + (noise(uv * 7. + uSeed) - .5) * .14 < reach;
}

vec2 leaves(vec2 uv, float amt) {
  vec2 asp = vec2(uRes.x / uRes.y, 1.), h = (uHand - .5) * asp, q = (uv - .5) * asp;
  float far = mix(-1.5, 0., amt);                                // a mirror slides in from outside the picture

  if (uLeave < .5) {                                             // TWO BODIES: one mirror
    vec2 r = rot(uLean) * (q - h);
    r.x = far + abs(r.x - far);
    return (rot(-uLean) * r + h) / asp + .5;
  }
  if (uLeave < 1.5) {                                            // FOUR: a mirror each way
    vec2 r = rot(uLean) * (q - h);
    r = far + abs(r - far);
    return (rot(-uLean) * r + h) / asp + .5;
  }
  if (!turned(uv, amt)) return uv;                               // the other folds open outward from your hands
  if (uLeave < 2.5) {                                            // KALEIDOSCOPE: turned round your centre
    vec2 r = q - h * .5;
    float w = 3.14159 / uFolds, a = atan(r.y, r.x) + uLean;
    a = abs(mod(a + w, 2. * w) - w) - uLean + uAngle;
    vec2 k = vec2(cos(a), sin(a)) * length(r) * mix(.8, 1.15, uScale * .5) + h;
    return k / asp + .5;
  }
  if (uLeave < 3.5) {                                            // FRACTAL: folded, and the fold folded again
    vec2 r = q - h * .4; float size = 1.;
    vec2 at = vec2(.2, .26) * mix(.75, 1.2, hash(vec2(uSeed)));
    for (int i = 0; i < 5; i++) {
      r = abs(r) - at / size;
      r = rot(uAngle * .5) * r;
      size *= 1.4;
    }
    return (r * 3.4 + h) / asp + .5;
  }
  if (uLeave < 4.5) {                                            // CHAMBER: the photo lines the inside of a round shell
    vec3 ray = normalize(vec3(q * 2.1, 1.));
    vec3 eye = vec3(-h * .7, -.72);
    float b = dot(eye, ray), hit = -b + sqrt(max(b * b - dot(eye, eye) + 1., 0.));
    vec3 p = eye + ray * hit;
    p.xy = rot(uLean + uAngle * .4) * p.xy;
    vec2 k = vec2(atan(p.x, p.z), asin(clamp(p.y, -1., 1.))) * vec2(.95, .95);
    return k + uHand;
  }
  // SPIRAL: wound like a nautilus, each turn a smaller mirror of the last
  vec2 r = q - h * .6;
  float turn = atan(r.y, r.x) / 3.14159, deep = log(max(length(r), .002));
  float n = floor(uFolds * .5 + .5);
  vec2 k = vec2(turn * n + deep * .55, deep * n / 3.14159 * 1.25 + turn);
  return k + uHand;
}

// PRISM: a cut-glass lens. The whole picture repeats in every facet, and the
// facets melt into each other at their edges.
vec3 prism(vec2 uv, float amt) {
  vec2 asp = vec2(uRes.x / uRes.y, 1.), q = (uv - .5) * asp;
  if (!turned(uv, amt)) return made(uv);
  float size = 1.4 + uFolds * .1;
  vec2 g = rot(uAngle * .3) * q * size, cell = floor(g), one = vec2(0.), two = vec2(0.);
  float d1 = 9., d2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = cell + vec2(float(x), float(y));
    vec2 o = c + .5 + vec2(mod(c.y, 2.) * .5 - .25, 0.) + (vec2(hash(c + uSeed), hash(c + uSeed + 9.)) - .5) * .35;
    float d = length(o - g);
    if (d < d1) { d2 = d1; two = one; d1 = d; one = o; } else if (d < d2) { d2 = d; two = o; }
  }
  vec2 a = rot(-uAngle * .3) * one / size, b = rot(-uAngle * .3) * two / size;
  vec3 ca = made((q - a) * 1.2 / asp + uHand), cb = made((q - b) * 1.2 / asp + uHand);
  return mix(cb, ca, .5 + .5 * smoothstep(0., .16, d2 - d1));
}

// The finished look: dark lines grow a little by borrowing the darkest
// neighbour at their edge.
vec3 finalLook(vec2 uv) {
  uv = fold(uv);
  vec3 c = texture2D(uImg, uv).rgb, darkest = c;
  float l = dot(c, LUMA), dl = l;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7854;
    vec3 n = texture2D(uImg, uv + vec2(cos(a), sin(a)) * 3. / uRes).rgb;
    float nl = dot(n, LUMA);
    if (nl < dl) { dl = nl; darkest = n; }
  }
  return mix(c, darkest, smoothstep(.5, .15, dl) * step(dl, l - .03));
}

void main() {
  vec2 uv = vUv;
  if (uP >= 1.) { gl_FragColor = vec4(uLeave > 5.5 ? prism(uv, 1.) : finalLook(leaves(uv, 1.)), 1.); return; }
  if (uP <= 0.) { gl_FragColor = vec4(texture2D(uImg, uv).rgb, 1.); return; }
  float p = clamp(uP, 0., 1.);

  // the picture comes back in the order arrival() gives; the last few pixels are home by p = .9
  float turn = clamp(arrival(uv), 0., 1.);
  float front = smoothstep(.1, .9, p) * (1. + uSoft * 2.) - uSoft;
  float clear = smoothstep(turn - uSoft, turn + uSoft, front);
  if (p >= .9) clear = max(clear, smoothstep(.9, .97, p));

  // it goes under at the start: the photo gives way to matter grain by grain
  float under = step(hash(floor(uv * uRes / 4.) + uSeed), smoothstep(0., .1, p));

  float k = 1. - smoothstep(.45, .97, p);
  float amt = smoothstep(.3, .95, p);
  vec2 at = motion(uv, k, uT);
  vec3 img;
  if (uLeave > 5.5) img = prism(at, amt);
  else {
    vec2 from = leaves(at, amt);
    img = made(from);
    if (p > .9) img = mix(img, finalLook(from), smoothstep(.9, 1., p));
  }
  vec3 col = clear > .999 ? img : mix(matter(uv, uT), img, max(clear, 1. - under));
  gl_FragColor = vec4(col, 1.);
}
