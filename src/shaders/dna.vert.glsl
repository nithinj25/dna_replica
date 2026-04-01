uniform float uTime;
uniform float uPixelRatio;

attribute float aRandom;
attribute float aColorRandom;
varying float vColorRandom;
varying float vHeightFactor;
varying float vAlphaPulse;
varying vec2 vUv;
varying float vRandom;

void main() {
  vec3 displaced = position;
  vUv = uv;
  vRandom = aRandom;

  // Breathing motion: tiny sine-based offsets over time.
  float edge = abs(vUv.x - 0.5) * 2.0;
  float body = 1.0 - edge;

  float waveA = sin(uTime * 0.5 + vUv.y * 9.6 + aRandom * 8.0) * (0.002 + body * 0.0048);
  float waveB = cos(uTime * 0.36 + vUv.y * 7.8 + aRandom * 6.0) * (0.0018 + body * 0.0038);
  displaced.x += waveA;
  displaced.z += waveB;

  vec4 modelPosition = modelMatrix * vec4(displaced, 1.0);
  vec4 viewPosition = viewMatrix * modelPosition;
  vec4 projectedPosition = projectionMatrix * viewPosition;
  gl_Position = projectedPosition;

  // Distance attenuation: points appear smaller when farther from camera.
  float dist = -viewPosition.z;
  float knot = exp(-pow((vUv.y - 0.68) / 0.12, 2.0));
  float baseSize = mix(0.72, 1.75, aRandom) * mix(0.82, 1.12, body) * (1.0 + knot * 0.2);
  gl_PointSize = baseSize * (52.0 / dist) * uPixelRatio;

  vColorRandom = aColorRandom;

  // Height factor used in fragment shader to fade lower area softly.
  vHeightFactor = smoothstep(0.02, 0.98, vUv.y);

  // Tiny pulsation to avoid static-looking points.
  vAlphaPulse = 0.64 + 0.1 * sin(uTime * 1.1 + aRandom * 16.0 + vUv.y * 7.0);
}
