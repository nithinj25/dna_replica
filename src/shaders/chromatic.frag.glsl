precision highp float;

uniform sampler2D tDiffuse;
uniform float uStrength;
uniform vec2 uResolution;

varying vec2 vUv;

void main() {
  vec2 uv = vUv;

  // Use radial distance from screen center so edges split more than center.
  vec2 center = vec2(0.5);
  vec2 dir = uv - center;
  float dist = length(dir);

  float edgeMask = smoothstep(0.26, 0.78, dist);
  vec2 aberration = normalize(dir + 1e-6) * uStrength * dist * edgeMask;

  float r = texture2D(tDiffuse, uv + aberration).r;
  float g = texture2D(tDiffuse, uv).g;
  float b = texture2D(tDiffuse, uv - aberration).b;

  gl_FragColor = vec4(r, g, b, 1.0);
}
