uniform float uTime;
uniform float uPixelRatio;
uniform vec2 uMouse;
uniform float uScrollProgress;
uniform float uFlowSpeed;

attribute float aRandom;
attribute vec3 aColor;
attribute float aT;
attribute float aStrand;
attribute float aJitter;

varying vec3 vColor;
varying float vAlpha;
varying float vPulse;
varying float vTrail;

void main() {
  vec3 pos = position;

  // Flow pulse travels along the helix from bottom to top.
  float pulseWave = sin((aT - uTime * uFlowSpeed) * 30.0 + aRandom * 6.2831853);
  vPulse = smoothstep(-0.15, 0.95, pulseWave);

  float waveX = sin(uTime * 0.55 + pos.y * 0.26 + aRandom * 6.2831853) * 0.055;
  float waveZ = cos(uTime * 0.44 + pos.y * 0.24 + aRandom * 6.2831853) * 0.05;
  pos.x += waveX;
  pos.z += waveZ;

  // Mouse distortion field for subtle interactive helix bending.
  vec2 mouseField = uMouse * vec2(2.4, 2.1);
  float mouseDist = length(pos.xy - mouseField);
  float mouseInfluence = exp(-mouseDist * 1.45);
  pos.x += aStrand * mouseInfluence * 0.18;
  pos.z += mouseInfluence * 0.12;

  // Scroll reveals a controlled dispersion for storytelling transitions.
  float disperse = uScrollProgress * (0.14 + aRandom * 0.45);
  vec3 radial = normalize(vec3(pos.x + 0.0001, aJitter, pos.z + 0.0001));
  pos += radial * disperse;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  // Smaller particles with controlled range for an elegant energy stream.
  float baseSize = mix(0.6, 1.2, aRandom);
  float distAttenuation = 48.0 / (-mvPos.z);
  gl_PointSize = baseSize * distAttenuation * uPixelRatio;

  vColor = aColor;
  vTrail = 1.0 - aT;
  vAlpha = 0.58 + aRandom * 0.34;
}
