// THE READOUT, drawn over the finished image: the lettering alone, in colours
// taken from the photo (see page.js).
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
  vec4 ink = texture2D(uInk, uv);
  float w = max(max(typed(uL0, uD0, uv), typed(uL1, uD1, uv)), typed(uL2, uD2, uv));
  gl_FragColor = vec4(ink.rgb / max(ink.a, .001), ink.a * w);
}
