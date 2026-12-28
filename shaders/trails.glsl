// Pearly light for the replayed finger paths. Additive, so overlaps burn brighter.
//   kind 0: a line (glows across its width) · kind 1: a round glow · kind 2: a block cursor
precision mediump float;
varying vec2 vLocal;
varying vec4 vColor;
varying float vKind;
void main() {
  vec3 c;
  if (vKind > 1.5) {
    float d = max(abs(vLocal.x), abs(vLocal.y));
    c = vColor.rgb * (smoothstep(1., .8, d) * .9 + .25) + vec3(1., .97, 1.) * smoothstep(.7, .3, d) * .5;
  } else {
    float d = vKind < .5 ? abs(vLocal.x) : length(vLocal);
    c = vColor.rgb * exp(-d * d * 3.2) * .85 + vec3(1., .97, 1.) * exp(-d * d * 30.);
  }
  gl_FragColor = vec4(c * vColor.a, 1.);
}
