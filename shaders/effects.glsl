// One "dab" of a finger effect. The image is read from uSrc and written,
// changed, to the other texture (ping-pong), so effects pile up on each other.
//
// uType: 0 push · 1 morph · 2 twirl · 3 melt · 4 mosh
// To add an effect: give it a number here, add its name to CONFIG.effects,
// and match its shape in trace.glsl if it is unusual.

uniform sampler2D uSrc;
uniform vec2 uRes;          // image size in pixels
uniform vec2 uPos, uPrev;   // finger now / a moment ago, 0..1
uniform float uR;           // brush radius, as a fraction of the width
uniform float uType, uK;    // which effect, and how strong (sign matters for morph/twirl)
uniform float uSeed;        // random per stroke

void main() {
  vec2 px = vUv * uRes, c = uPos * uRes, d = px - c, mv = (uPos - uPrev) * uRes;
  float r = uR * uRes.x, dist = length(d);
  float f = smoothstep(r, 0., dist);       // 1 under the finger, 0 at the brush edge
  vec2 s = px;                              // where to read the old image from

  if (uType < .5) {                         // PUSH: smear along the finger
    s = px - mv * f * uK;

  } else if (uType < 1.5) {                 // MORPH: bulge (uK > 0) or pinch (uK < 0)
    s = c + d * (1. - uK * .22 * f * f);

  } else if (uType < 2.5) {                 // TWIRL: rotate around the finger
    float a = uK * .55 * f * f;
    s = c + mat2(cos(a), -sin(a), sin(a), cos(a)) * d;

  } else if (uType < 3.5) {                 // MELT: pull pixels down in drips
    float col = noise(vec2(px.x / (r * .18), uSeed * 7.));
    float wx = smoothstep(r, 0., abs(d.x));
    float below = px.y < c.y ? 1. - clamp((c.y - px.y) / (r * 4.5), 0., 1.) : f;
    s = px + vec2(0., wx * below * (.35 + col) * r * .09 * uK);

  } else {                                  // MOSH: blocks tear and slide like broken video
    float bs = floor(mix(10., 46., hash(vec2(uSeed, 3.1))));
    vec2 b = floor(px / bs);
    if (hash(b + uSeed) < smoothstep(r * 1.5, 0., dist) * .8) {
      vec2 j = vec2(hash(b * 1.31 + uSeed) - .5, hash(b * 2.17 + uSeed) - .5) * 2.;
      s = px - floor(mv * 1.6 / bs + j) * bs;
    }
  }

  vec4 col = texture2D(uSrc, clamp(s / uRes, 0., 1.));

  if (uType > 3.5) {                        // mosh: some blocks hold one pixel, all colours still the photo's
    vec2 hold = floor(px / 14.);
    if (hash(hold + uSeed * 3.) < f * .2) col = texture2D(uSrc, clamp((s + (hold + .5) * 14. - px) / uRes, 0., 1.));
  }
  gl_FragColor = col;
}
