// One full-screen rectangle. Every pass draws it; the fragment shader does the work.
attribute vec2 aP;
varying vec2 vUv;
void main() {
  vUv = aP * .5 + .5;
  gl_Position = vec4(aP, 0., 1.);
}
