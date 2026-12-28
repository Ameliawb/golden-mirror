// Shared by every fragment shader: precision, the uv coming from the vertex
// shader, and a few small noise helpers.
precision highp float;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; }
  return v;
}

// Oil-slick sheen in a tight palette: burgundy, rose silver, midnight blue, round and round.
vec3 film(float t) {
  vec3 burgundy = vec3(.42, .05, .1), silver = vec3(.82, .78, .84), midnight = vec3(.12, .16, .32);
  float x = fract(t) * 3.;
  vec3 c = x < 1. ? mix(burgundy, silver, smoothstep(0., 1., x))
         : x < 2. ? mix(silver, midnight, smoothstep(1., 2., x))
         :          mix(midnight, burgundy, smoothstep(2., 3., x));
  return c;
}

// ---------- shared looks (home screen, develop, ending) ----------

// The home screen's velvet: oxblood folds, mirrored, with an oil-slick sheen.
vec3 velvet(vec2 uv, float time, float aspect) {
  vec2 p = uv - .5;
  p.x *= aspect;
  vec2 m = vec2(abs(p.x), p.y);
  float ca = cos(.62), sa = sin(.62);
  vec2 q = mat2(ca, -sa, sa, ca) * m;
  float w = fbm(q * vec2(1.1, 2.2) + vec2(time * .03, -time * .02));
  float folds = sin(q.x * 26. + w * 7. + time * .2);
  vec3 c = mix(vec3(.02, .003, .008), vec3(.42, .06, .09), pow(smoothstep(-1., 1., folds), 1.6));
  c += pow(max(folds, 0.), 14.) * film(w * 2. + time * .04 + q.y) * .28;
  return c * (1. - .7 * smoothstep(.3, 1.2, length(p)));
}

// Liquid black chrome with oil-slick light running along its folds.
vec3 liquid(vec2 uv, float time) {
  vec2 p = uv * vec2(2.6, 3.2);
  vec2 q = vec2(fbm(p + time * .05), fbm(p + 5.2 - time * .04));
  float h = fbm(p + 3.5 * q + vec2(1.7, 9.2) + time * .03);
  float ridge = pow(smoothstep(.42, .78, h), 2.2);
  float shine = pow(smoothstep(.7, .78, h) * (1. - smoothstep(.78, .86, h)), 1.5);
  return film(h * 3.2 + q.x * 1.5 + time * .02) * ridge * .9 + vec3(1.) * shine * .5;
}
