// Home screen picture: a cliff that meets its own reflection, and a golden
// mirror hanging where the two halves touch. Drawn entirely with noise.
uniform vec2 uRes;
uniform float uT;

float ridge(float x, float s, float rough) {
  return fbm(vec2(x * rough + s, s * 3.1)) ;
}

void main() {
  float asp = uRes.x / uRes.y;
  vec2 p = (vUv - .5) * vec2(asp, 1.);
  float drift = uT * .006, y = abs(p.y);                         // everything is mirrored here
  vec2 q = vec2(p.x + drift, y);

  vec3 c = mix(vec3(.97, .92, .80), vec3(.86, .77, .62), smoothstep(.08, .5, y));     // dusk sky, palest near the fold

  float far = .13 + (ridge(q.x, 2., 2.2) - .5) * .36;                                // far rocks
  float haze = fbm(vec2(q.x * 5., y * 22.));
  if (y < far) c = mix(vec3(.66, .50, .42), vec3(.56, .39, .31), haze);

  // two walls closing in from the sides
  float gap = asp * .30 + (fbm(vec2(y * 5. + 9.1371, drift * 2. + sign(p.x) * 3.)) - .5) * asp * .55 + y * asp * .28;
  float into = abs(p.x) - gap;
  if (into > 0.) {
    float bend = fbm(vec2(p.x * 3. + drift, y * 2.)) * .22;
    float strata = fbm(vec2((y + bend) * 46., p.x * 2.5));
    float cracks = smoothstep(.47, .5, fbm(vec2(p.x * 11., y * 6.) + 20.)) - smoothstep(.5, .55, fbm(vec2(p.x * 11., y * 6.) + 20.));
    c = mix(vec3(.50, .24, .14), vec3(.83, .52, .32), strata);
    c = mix(c, vec3(.32, .15, .10), cracks * .5);
    c *= .62 + .5 * smoothstep(0., asp * .22, into);                                 // the edge falls into shade
  }

  // the golden mirror
  float R = min(asp * .21, .24), d = length(p);
  if (d < R) {
    vec2 m = p / R;
    float sheet = fbm(m * vec2(1.6, 5.) + vec2(uT * .05, 0.));
    float glint = smoothstep(.22, 0., abs(m.x * .75 + m.y - sin(uT * .22) * 1.7));
    c = mix(vec3(.80, .60, .30), vec3(.98, .88, .62), sheet * .8 + glint * .45);
    c *= 1. - .16 * smoothstep(.8, 1., d / R);
  }
  c += (hash(floor(vUv * uRes) + floor(uT * 12.)) - .5) * .05;                       // Super 8 grain
  gl_FragColor = vec4(c, 1.);
}
