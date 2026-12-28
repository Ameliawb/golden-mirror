// The trace map remembers, for every pixel, which effect touched it last,
// when (0..1 through the exposure) and in which direction the finger moved.
// The develop reads it to replay your strokes in order.
//   r = effect type · g = time · b = direction · a = strength

uniform vec2 uRes, uPos, uPrev;
uniform float uR, uType, uTime, uSeed;

void main() {
  vec2 px = vUv * uRes, c = uPos * uRes, d = px - c;
  float r = uR * uRes.x, dist = length(d), m;

  if (uType > 2.5 && uType < 3.5) {        // melt reaches down below the finger
    float wx = smoothstep(r, 0., abs(d.x));
    m = wx * (px.y < c.y ? 1. - clamp((c.y - px.y) / (r * 4.5), 0., 1.) : smoothstep(r, 0., dist));
  } else if (uType > 3.5) {                // mosh touches whole blocks
    float bs = floor(mix(10., 46., hash(vec2(uSeed, 3.1))));
    m = hash(floor(px / bs) + uSeed) < smoothstep(r * 1.5, 0., dist) * .8 ? 1. : 0.;
  } else {
    m = smoothstep(r, 0., dist);
  }
  if (m < .08) discard;

  vec2 mv = uPos - uPrev;
  float ang = length(mv) > 0. ? atan(mv.y, mv.x) / 6.2831 + .5 : fract(uSeed);
  gl_FragColor = vec4((uType + .5) / 5., uTime, ang, m);
}
