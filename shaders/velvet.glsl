// Home screen background: the velvet from common.glsl.
uniform vec2 uRes;
uniform float uT;

void main() {
  gl_FragColor = vec4(velvet(vUv, uT, uRes.x / uRes.y), 1.);
}
