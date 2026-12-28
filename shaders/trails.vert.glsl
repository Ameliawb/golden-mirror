// Light trails drawn over the develop: ribbons, glowing heads, lens flares, sparks.
// Every vertex carries its own shape coordinates and colour; see src/trails.js.
attribute vec2 aPos;      // clip space
attribute vec2 aLocal;    // -1..1 across the shape, for the glow falloff
attribute vec4 aColor;    // rgb + alpha
attribute float aKind;    // 0 ribbon (glow across), 1 sprite (glow from centre)
varying vec2 vLocal;
varying vec4 vColor;
varying float vKind;
void main() {
  vLocal = aLocal; vColor = aColor; vKind = aKind;
  gl_Position = vec4(aPos, 0., 1.);
}
