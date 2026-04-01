precision highp float;

varying vec3 vColor;
varying float vAlpha;
varying float vPulse;
varying float vTrail;

void main() {
  vec2 p = gl_PointCoord - vec2(0.5);
  float r2 = dot(p, p);

  // Gaussian core + wide halo for soft scientific glow.
  float gaussianCore = exp(-r2 * 22.0);
  float gaussianHalo = exp(-r2 * 5.5) * 0.52;
  float disc = gaussianCore + gaussianHalo;

  float trailFade = smoothstep(0.0, 0.96, vTrail);
  float pulseBoost = 0.72 + vPulse * 0.62;
  float alpha = disc * vAlpha * trailFade * pulseBoost;

  if (alpha < 0.02) discard;

  vec3 energyTint = mix(vec3(0.06, 0.82, 1.0), vec3(0.92, 0.97, 1.0), vPulse * 0.55);
  vec3 finalColor = vColor * (0.86 + vPulse * 0.3) + energyTint * gaussianCore * 0.38;

  gl_FragColor = vec4(finalColor, alpha);
}
