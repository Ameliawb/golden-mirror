// THE DEVELOP AND ENDING, one continuous thing (uP goes 0 → 1, then holds at 1).
//
// 1. the screen is black ooze, its surface liquid oil-slick chrome; your
//    original photo shows through it only as a dark reflection
// 2. your original and what you made show together, like a double exposure;
//    your strokes replay in the order you made them: wherever a stroke touched
//    (read from the trace map), the picture pushes, morphs, twirls, melts or
//    moshes from your original into what you made, and the ooze above it
//    lights up in oil-slick colour
// 3. meanwhile the image emerges: the ooze pulls back from the middle in a
//    soft, uneven edge, and settles as a living frame around the finished image.
//    While it emerges the whole picture is worked like taffy (pulled and
//    stretched), goes chalky, and has plasma moving through it, then settles.
//
// The palette is tight: black oil with burgundy, rose silver and midnight blue (film() in common.glsl).

uniform sampler2D uImg, uTrace, uOrig;
uniform vec2 uRes;
uniform float uP, uT, uSeed, uTMax;   // progress, clock, random, how much of the exposure was used

const vec3 LUMA = vec3(.299, .587, .114);
const float CELL = 12.;                 // block size for the mosh replay, in pixels

mat2 rot(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }

// The finished image's own look: every dark line grows a little (about 4%, by
// borrowing the darkest neighbour at its edge) and the contrast goes up a touch.
vec3 finalLook(vec2 uv) {
  vec3 c = texture2D(uImg, uv).rgb;
  float l = dot(c, LUMA), dl = l;
  vec3 darkest = c;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7854;
    vec3 n = texture2D(uImg, uv + vec2(cos(a), sin(a)) * 3. / uRes).rgb;
    float nl = dot(n, LUMA);
    if (nl < dl) { dl = nl; darkest = n; }
  }
  c = mix(c, darkest, smoothstep(.5, .15, dl) * step(dl, l - .03));
  return (c - .5) * 1.08 + .5;
}

vec3 finalGrade(vec3 c, vec2 uv) {
  float l = dot(c, LUMA);
  c = mix(c, c * vec3(.92, .9, 1.08) + vec3(.02, 0., .04), (1. - l) * .8);
  c = mix(c, c * vec3(1.04, 1., .96), smoothstep(.5, 1., l));
  c = (c - .5) * 1.06 + .5;
  c += (hash(uv * uRes + uSeed) - .5) * .035;
  return clamp(c, 0., 1.);
}

// The original and what you made, seen together like a double exposure. As a
// stroke replays (e: 0 → 1) the original fades back and the result comes forward.
vec3 both(vec3 original, vec3 made, float e) {
  vec3 a = original * mix(.8, .4, e), b = made * mix(.5, .9, e);
  return 1. - (1. - a) * (1. - b);                 // screen blend
}

// What the plate shows at uv during the replay: both pictures at once, the
// change happening where a stroke replays. active = how stirred it is now.
vec3 replay(vec2 uv, float p, out float active) {
  active = 0.;
  vec4 tr = texture2D(uTrace, uv);
  if (tr.a < .04) return texture2D(uImg, uv).rgb;
  float type = floor(tr.r * 5.);
  float when = clamp(tr.g / max(uTMax, .001), 0., 1.);
  float a = .14 + when * .56;                       // this pixel's turn in the replay
  float e = clamp((p - a) / .14, 0., 1.);
  if (e <= 0.) return both(texture2D(uOrig, uv).rgb, texture2D(uImg, uv).rgb, 0.);

  float ang = (tr.b - .5) * 6.2831;
  vec2 dir = vec2(cos(ang), sin(ang)), off;
  float k = 1. - e;
  if (type < .5)      off = -dir * .06 * k;                                                         // push
  else if (type < 1.5) off = (vec2(noise(uv * 30.), noise(uv * 30. + 7.)) - .5) * .08 * k * sin(e * 9.);  // morph
  else if (type < 2.5) off = rot(e * 7.) * vec2(.03 * k, 0.);                                       // twirl
  else if (type < 3.5) off = vec2(0., .09 * k * (.3 + noise(vec2(uv.x * 60., 1.))));                // melt
  else                 off = floor((vec2(hash(floor(uv * 40.) + uSeed), hash(floor(uv * 40.) + uSeed + 3.)) - .5) * 5.) * CELL / uRes * k;  // mosh
  vec3 before = texture2D(uOrig, clamp(uv + off, 0., 1.)).rgb;
  vec3 after = texture2D(uImg, clamp(uv + off, 0., 1.)).rgb;
  active = sin(e * 3.14159);
  return both(before, after, smoothstep(0., 1., e));
}

void main() {
  vec2 uv = vUv;
  if (uP <= 0.) { gl_FragColor = vec4(texture2D(uImg, uv).rgb, 1.); return; }
  float p = clamp(uP, 0., 1.), t = uT;

  // how far the ooze has pulled back from the middle (holds at the end as a frame)
  float reach = smoothstep(.1, .88, p) * .52;
  float d = length((uv - .5) * vec2(1., .82)) + (fbm(uv * 3. + vec2(t * .05, -t * .04)) - .5) * .2;
  float clear = smoothstep(reach + .015, reach - .015, d);
  float lip = smoothstep(.02, 0., abs(d - reach)) * step(.01, reach);

  // while it emerges, the whole picture is worked like taffy: pulled, stretched and folded,
  // easing off as it settles
  float work = smoothstep(.04, .2, p) * (1. - smoothstep(.62, .95, p));
  vec2 flow = vec2(fbm(uv * 1.6 + vec2(t * .25, 0.)), fbm(uv * 1.6 + vec2(4.3, -t * .2))) - .5;
  vec2 pulled = uv + flow * .22 * work;
  pulled.y += sin(uv.x * 5. + t * 1.4 + flow.x * 6.) * .05 * work;          // long taffy pulls
  pulled.x += sin(uv.y * 3. - t * 1.1) * .03 * work;
  pulled = clamp(pulled, 0., 1.);

  float active;
  vec3 img = replay(pulled, p, active);

  // chalk: the picture goes dry and powdery while it is worked, then the colour comes back
  float lum = dot(img, LUMA);
  float dust = hash(floor(uv * uRes * .5) + floor(t * 14.));
  img = mix(img, vec3(lum) * vec3(1.02, .98, 1.) * 1.05, work * .45);
  img += (dust - .5) * .16 * work;
  img += smoothstep(.93, 1., dust) * .18 * work;

  // plasma: slow currents of light moving through it, in the tight palette
  float plasma = sin(uv.x * 9. + t * 1.7) + sin(uv.y * 11. - t * 1.3) + sin((uv.x + uv.y) * 7. + t * .9) + sin(length(uv - .5) * 14. - t * 2.);
  img += film(plasma * .12 + t * .05) * (.5 + .5 * sin(plasma * 1.5)) * .35 * work;
  img = mix(img, finalGrade(finalLook(uv), uv), smoothstep(.85, 1., p));   // it settles into the finished look

  // the ooze: black oil, liquid chrome on top, the picture as a dark reflection, stirred where strokes replay
  vec3 ooze = img * .22 * vec3(.85, .8, 1.) + liquid(uv * 1.3 + vec2(0., t * .015), t) * .8 + vec3(.012, .004, .008);
  ooze += film(uv.x * 1.5 + uv.y + t * .1 + active) * active * .7;
  vec3 col = mix(ooze, img, clear);
  col += mix(vec3(.85, .82, .88), film(d * 6. + t * .15), .5) * lip * .7;   // the wet edge where it emerges
  col *= 1. - .25 * smoothstep(.0, .3, -(d - reach)) * (1. - clear);        // the ooze is darker further in
  gl_FragColor = vec4(col, 1.);
}
