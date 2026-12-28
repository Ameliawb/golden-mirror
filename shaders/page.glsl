// THE READOUT, drawn over the finished image (which keeps oozing underneath,
// see develop.glsl). A dark strip fades in along the bottom, then the robot
// types each line, one letter at a time.
//
// uL*: where each line is (x0, x1, y0, y1) · uD*: when it types (start, seconds, letters)

uniform sampler2D uInk;
uniform float uClock;                       // seconds since the image finished emerging
uniform vec4 uL0, uL1, uL2;
uniform vec3 uD0, uD1, uD2;

float typed(vec4 box, vec3 when, vec2 uv) {
  float r = clamp((uClock - when.x) / when.y, 0., 1.);
  float letters = floor(r * when.z + .001) / when.z;           // one letter at a time
  float inside = step(box.z, uv.y) * step(uv.y, box.w);
  return inside * step(uv.x, box.x + (box.y - box.x) * letters) * step(.001, r);
}

void main() {
  vec2 uv = vUv;
  float strip = smoothstep(.077, .058, uv.y) * smoothstep(0., .6, uClock) * .9;
  vec4 ink = texture2D(uInk, uv);
  float w = max(max(typed(uL0, uD0, uv), typed(uL1, uD1, uv)), typed(uL2, uD2, uv));
  float a = max(strip, ink.a * w);
  vec3 col = mix(vec3(.02, .005, .01), ink.rgb, ink.a * w / max(a, .001));
  gl_FragColor = vec4(col, a);
}
