precision highp float;

varying float vColorRandom;
varying float vHeightFactor;
varying float vAlphaPulse;
varying vec2 vUv;
varying float vRandom;

vec3 pickThemeColor(float t) {
  vec3 c0 = vec3(0.03, 0.08, 0.38);
  vec3 c1 = vec3(0.11, 0.28, 0.84);
  vec3 c2 = vec3(0.72, 0.78, 0.98);

  vec3 base = mix(c0, c1, smoothstep(0.0, 1.0, t));
  return mix(base, c2, smoothstep(0.45, 1.0, t));
}

void main() {
  // gl_PointCoord is in [0,1], so center is (0.5,0.5).
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv);

  // Soft disc mask: negative edge produces feathered magical glow.
  float core = smoothstep(0.2, 0.0, d);
  float halo = smoothstep(0.42, 0.05, d) * 0.09;
  float disc = core + halo;

  float edge = abs(vUv.x - 0.5) * 2.0;
  float vertical = smoothstep(0.0, 1.0, vUv.y);

  float knot = exp(-pow((vUv.y - 0.68) / 0.14, 2.0));
  float paletteT = clamp(vColorRandom * 0.46 + vertical * 0.16 + edge * 0.56 + knot * 0.22, 0.0, 1.0);
  vec3 color = pickThemeColor(paletteT);
  color *= 0.62 + edge * 0.5;

  float sparkle = smoothstep(0.84, 1.0, vRandom) * 0.24;
  color += sparkle;
  color += vec3(0.25, 0.23, 0.35) * knot * (0.35 + edge * 0.3);

  // Vertical fade from top to bottom (strong fade near lower area).
  float verticalFade = smoothstep(0.08, 0.98, vHeightFactor);

  float alpha = disc * verticalFade * vAlphaPulse * (0.28 + edge * 0.22 + sparkle * 0.35 + knot * 0.32);
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(color, alpha);
}
