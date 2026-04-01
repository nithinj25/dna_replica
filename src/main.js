import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import particleVertShader from './shaders/particle.vert.glsl?raw';
import particleFragShader from './shaders/particle.frag.glsl?raw';

const app = document.querySelector('#app');
app.innerHTML = `
  <div class="hero">
    <p class="hero-kicker">Molecular AI Platform</p>
    <h1>Reimagining Drug Discovery</h1>
    <p class="hero-subtitle">with AI-powered molecular intelligence and adaptive biological simulation</p>
    <div class="hero-actions" role="group" aria-label="Primary actions">
      <a class="cta cta-primary" href="#">Explore Platform</a>
      <a class="cta cta-secondary" href="#">View Research</a>
    </div>
  </div>
  <div class="data-overlay" aria-hidden="true">
    <div class="node n1"></div>
    <div class="node n2"></div>
    <div class="node n3"></div>
    <div class="node n4"></div>
    <div class="link l1"></div>
    <div class="link l2"></div>
    <div class="link l3"></div>
  </div>
  <div class="scroll-track"></div>
`;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x050914, 14, 68);

const camera = new THREE.PerspectiveCamera(
  40,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(6.4, 0.55, 6.6);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.appendChild(renderer.domElement);

function createSoftParticleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');
  const center = size * 0.5;
  const gradient = ctx.createRadialGradient(center, center, 1, center, center, center);
  gradient.addColorStop(0, 'rgba(255,255,255,1.0)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  gradient.addColorStop(0.75, 'rgba(255,255,255,0.14)');
  gradient.addColorStop(1, 'rgba(255,255,255,0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

const softParticleTexture = createSoftParticleTexture();

function createDnaGeometry(options = {}) {
  const {
    heightSegments = 760,
    particlesPerRing = 9,
    twists = 5.5,
    radius = 1.6,
    height = 11.0
  } = options;

  const positions = [];
  const randoms = [];
  const colors = [];
  const tValues = [];
  const strandValues = [];
  const jitterValues = [];

  const c0 = new THREE.Color(0x1a4fff);
  const c1 = new THREE.Color(0x00d4ff);
  const c2 = new THREE.Color(0xf2fbff);
  const tempColor = new THREE.Color();

  for (let strand = 0; strand < 2; strand++) {
    const phaseOffset = strand * Math.PI;
    const strandSign = strand === 0 ? -1 : 1;

    for (let i = 0; i < heightSegments; i++) {
      const t = i / (heightSegments - 1);
      const turbulence = Math.sin(t * 22.0 + strand * 0.9) * 0.025;
      const localRadius = radius + turbulence;
      const angle = t * twists * Math.PI * 2.0 + phaseOffset + turbulence * 0.38;

      const y = (t - 0.5) * height;
      const x = Math.cos(angle) * localRadius;
      const z = Math.sin(angle) * localRadius;

      for (let p = 0; p < particlesPerRing; p++) {
        const pAngle = (p / particlesPerRing) * Math.PI * 0.42 - Math.PI * 0.21;
        const px = x + Math.cos(angle + Math.PI * 0.5) * Math.cos(pAngle) * 0.25;
        const pz = z + Math.sin(angle + Math.PI * 0.5) * Math.cos(pAngle) * 0.25;
        const py = y + Math.sin(pAngle) * 0.18;

        positions.push(px, py, pz);
        randoms.push(Math.random());
        tValues.push(t);
        strandValues.push(strandSign);
        jitterValues.push(Math.random() * 2.0 - 1.0);

        tempColor.copy(c0).lerp(c1, Math.min(1.0, t * 1.25));
        tempColor.lerp(c2, Math.max(0.0, (t - 0.62) * 2.4));

        const strandTint = strand === 0 ? 1.0 : 0.94;
        const intensity = 0.7 + Math.sin(t * Math.PI) * 0.26;
        colors.push(
          tempColor.r * intensity * strandTint,
          tempColor.g * intensity,
          tempColor.b * (0.92 + t * 0.08)
        );
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('aRandom', new THREE.BufferAttribute(new Float32Array(randoms), 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(tValues), 1));
  geometry.setAttribute('aStrand', new THREE.BufferAttribute(new Float32Array(strandValues), 1));
  geometry.setAttribute('aJitter', new THREE.BufferAttribute(new Float32Array(jitterValues), 1));

  return geometry;
}

function createBasePairBridges(options = {}) {
  const {
    heightSegments = 760,
    twists = 5.5,
    radius = 1.6,
    height = 11.0,
    interval = 6
  } = options;

  const linePositions = [];
  const lineColors = [];
  
  // Alternating colors for different base pairs (A-T vs G-C)
  const colorAT = new THREE.Color(0xff6b9d); // Pink-ish for A-T
  const colorGC = new THREE.Color(0x4dd0e1); // Cyan for G-C

  for (let i = 0; i < heightSegments; i += interval) {
    const t = i / (heightSegments - 1);
    const turbulence = Math.sin(t * 22.0) * 0.025;
    const localRadius = radius + turbulence;
    const baseAngle = t * twists * Math.PI * 2.0 + turbulence * 0.38;
    const y = (t - 0.5) * height;

    // Strand 1 at angle baseAngle
    const ax = Math.cos(baseAngle) * localRadius;
    const az = Math.sin(baseAngle) * localRadius;
    
    // Strand 2 at angle baseAngle + π (opposite side of helix - natural crossing)
    const angle2 = baseAngle + Math.PI;
    const bx = Math.cos(angle2) * localRadius;
    const bz = Math.sin(angle2) * localRadius;

    linePositions.push(ax, y, az, bx, y, bz);

    // Alternate between A-T and G-C colors
    const pairType = Math.floor(i / interval) % 2;
    const color = pairType === 0 ? colorAT : colorGC;
    
    lineColors.push(
      color.r, color.g, color.b,
      color.r, color.g, color.b
    );
  }

  const bridgeGeometry = new THREE.BufferGeometry();
  bridgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
  bridgeGeometry.setAttribute('color', new THREE.Float32BufferAttribute(lineColors, 3));

  const bridgeMaterial = new THREE.LineBasicMaterial({
    transparent: true,
    opacity: 0.75,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    linewidth: 2
  });

  return new THREE.LineSegments(bridgeGeometry, bridgeMaterial);
}

function createBasePairParticles(options = {}) {
  const {
    heightSegments = 760,
    twists = 5.5,
    radius = 1.6,
    height = 11.0,
    interval = 6
  } = options;

  const positions = [];
  const colors = [];
  const randoms = [];
  
  const colorAT = new THREE.Color(0xff6b9d);
  const colorGC = new THREE.Color(0x4dd0e1);

  for (let i = 0; i < heightSegments; i += interval) {
    const t = i / (heightSegments - 1);
    const turbulence = Math.sin(t * 22.0) * 0.025;
    const localRadius = radius + turbulence;
    const baseAngle = t * twists * Math.PI * 2.0 + turbulence * 0.38;
    const y = (t - 0.5) * height;

    const pairType = Math.floor(i / interval) % 2;
    const color = pairType === 0 ? colorAT : colorGC;

    // Strand 1 at angle baseAngle
    const ax = Math.cos(baseAngle) * localRadius;
    const az = Math.sin(baseAngle) * localRadius;
    
    // Strand 2 at angle baseAngle + π (opposite side of helix)
    const angle2 = baseAngle + Math.PI;
    const bx = Math.cos(angle2) * localRadius;
    const bz = Math.sin(angle2) * localRadius;

    // Add particles at both ends and center of each base pair
    for (let p = 0; p < 3; p++) {
      const mixFactor = p / 2.0;

      const px = ax + (bx - ax) * mixFactor;
      const pz = az + (bz - az) * mixFactor;

      positions.push(px, y, pz);
      colors.push(color.r * 1.2, color.g * 1.2, color.b * 1.2);
      randoms.push(Math.random());
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aRandom', new THREE.Float32BufferAttribute(randoms, 1));

  const material = new THREE.PointsMaterial({
    size: 0.12,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    map: softParticleTexture,
    alphaMap: softParticleTexture,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  });

  return new THREE.Points(geometry, material);
}

function createParticleMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uMouse: { value: new THREE.Vector2(0.0, 0.0) },
      uScrollProgress: { value: 0.0 },
      uFlowSpeed: { value: 0.26 }
    },
    vertexShader: particleVertShader,
    fragmentShader: particleFragShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    side: THREE.DoubleSide
  });
}

const dnaOptions = {
  heightSegments: 900,
  particlesPerRing: 14,
  twists: 5.5,
  radius: 1.6,
  height: 11.0,
  interval: 5
};

const dnaGeometry = createDnaGeometry(dnaOptions);
const dnaMaterial = createParticleMaterial();
const dnaParticles = new THREE.Points(dnaGeometry, dnaMaterial);

const basePairBridges = createBasePairBridges(dnaOptions);
const basePairParticles = createBasePairParticles(dnaOptions);

const dnaRig = new THREE.Group();
dnaRig.add(dnaParticles);
dnaRig.add(basePairBridges);
dnaRig.add(basePairParticles);
dnaRig.position.set(-1.15, -0.1, 0);
dnaRig.rotation.set(0.24, -0.62, 0.05);
scene.add(dnaRig);

function createMolecularCloud() {
  const count = 760;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const colorA = new THREE.Color(0x2e6eff);
  const colorB = new THREE.Color(0x00d4ff);
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 42.0;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 30.0;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 42.0;

    color.copy(colorA).lerp(colorB, Math.random());
    const tone = 0.48 + Math.random() * 0.4;
    colors[i * 3 + 0] = color.r * tone;
    colors[i * 3 + 1] = color.g * tone;
    colors[i * 3 + 2] = color.b * tone;
  }

  const cloudGeometry = new THREE.BufferGeometry();
  cloudGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  cloudGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const cloudMaterial = new THREE.PointsMaterial({
    size: 0.08,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.34,
    map: softParticleTexture,
    alphaMap: softParticleTexture,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const cloud = new THREE.Points(cloudGeometry, cloudMaterial);
  cloud.position.set(0, 0, -8);
  return cloud;
}

function createForegroundParticles() {
  const count = 280;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const cA = new THREE.Color(0x00d4ff);
  const cB = new THREE.Color(0xf4fbff);
  const c = new THREE.Color();

  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 12.0;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7.0;
    positions[i * 3 + 2] = 1.0 + Math.random() * 4.8;

    c.copy(cA).lerp(cB, Math.random() * 0.7);
    colors[i * 3 + 0] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const fgGeometry = new THREE.BufferGeometry();
  fgGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  fgGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const fgMaterial = new THREE.PointsMaterial({
    size: 0.18,
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    sizeAttenuation: true,
    map: softParticleTexture,
    alphaMap: softParticleTexture,
    depthWrite: false
  });

  return new THREE.Points(fgGeometry, fgMaterial);
}

function createDataNetwork() {
  const nodeCount = 15;
  const nodePositions = [];

  for (let i = 0; i < nodeCount; i++) {
    const x = 2.8 + Math.random() * 3.2;
    const y = -1.8 + Math.random() * 3.5;
    const z = -2.8 + Math.random() * 1.2;
    nodePositions.push(new THREE.Vector3(x, y, z));
  }

  const linePositions = [];
  for (let i = 0; i < nodeCount; i++) {
    for (let j = i + 1; j < nodeCount; j++) {
      const a = nodePositions[i];
      const b = nodePositions[j];
      if (a.distanceTo(b) < 1.5 && Math.random() > 0.2) {
        linePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
  }

  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0x4cc8ff,
    transparent: true,
    opacity: 0.12
  });
  const lines = new THREE.LineSegments(lineGeometry, lineMaterial);

  const pointArray = new Float32Array(nodeCount * 3);
  for (let i = 0; i < nodeCount; i++) {
    pointArray[i * 3 + 0] = nodePositions[i].x;
    pointArray[i * 3 + 1] = nodePositions[i].y;
    pointArray[i * 3 + 2] = nodePositions[i].z;
  }

  const nodeGeometry = new THREE.BufferGeometry();
  nodeGeometry.setAttribute('position', new THREE.BufferAttribute(pointArray, 3));
  const nodeMaterial = new THREE.PointsMaterial({
    color: 0xa7ecff,
    size: 0.06,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.72
  });

  const nodes = new THREE.Points(nodeGeometry, nodeMaterial);
  const group = new THREE.Group();
  group.add(lines);
  group.add(nodes);
  return group;
}

function createOrbitalAtoms() {
  const group = new THREE.Group();
  const atomCount = 28;

  for (let i = 0; i < atomCount; i++) {
    const geometry = new THREE.SphereGeometry(0.022 + Math.random() * 0.022, 8, 8);
    const material = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x79d9ff : 0xbfcfff,
      transparent: true,
      opacity: 0.36
    });

    const atom = new THREE.Mesh(geometry, material);
    const angle = (i / atomCount) * Math.PI * 2.0;
    const radius = 2.2 + Math.random() * 0.8;
    atom.position.set(Math.cos(angle) * radius, (Math.random() - 0.5) * 5.0, Math.sin(angle) * radius - 1.4);
    atom.userData = {
      radius,
      angle,
      speed: 0.04 + Math.random() * 0.08,
      yBase: atom.position.y
    };

    group.add(atom);
  }

  return group;
}

const molecularCloud = createMolecularCloud();
scene.add(molecularCloud);

const foregroundParticles = createForegroundParticles();
scene.add(foregroundParticles);

const dataNetwork = createDataNetwork();
scene.add(dataNetwork);

const orbitalAtoms = createOrbitalAtoms();
scene.add(orbitalAtoms);

const composer = new EffectComposer(renderer);

const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.42,
  0.14,
  0.8
);
composer.addPass(bloomPass);

const dofPass = new BokehPass(scene, camera, {
  focus: 8.8,
  aperture: 0.00007,
  maxblur: 0.0065,
  width: window.innerWidth,
  height: window.innerHeight
});
composer.addPass(dofPass);

const chromaticShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.00055 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    varying vec2 vUv;

    void main() {
      vec2 offset = (vUv - 0.5) * 2.0;
      float dist = length(offset);
      float edge = smoothstep(0.36, 0.92, dist);

      vec2 dir = normalize(offset + 0.001);
      vec3 color = vec3(0.0);
      color.r = texture2D(tDiffuse, vUv + dir * uStrength * edge).r;
      color.g = texture2D(tDiffuse, vUv).g;
      color.b = texture2D(tDiffuse, vUv - dir * uStrength * edge).b;

      gl_FragColor = vec4(color, 1.0);
    }
  `
};

const chromaticPass = new ShaderPass(chromaticShader);
composer.addPass(chromaticPass);

const mouseNdc = new THREE.Vector2(0, 0);
const mouseSmooth = new THREE.Vector2(0, 0);
let scrollProgress = 0;

window.addEventListener('pointermove', (event) => {
  mouseNdc.x = (event.clientX / window.innerWidth) * 2.0 - 1.0;
  mouseNdc.y = -((event.clientY / window.innerHeight) * 2.0 - 1.0);
});

window.addEventListener('scroll', () => {
  const maxScroll = Math.max(1, document.body.scrollHeight - window.innerHeight);
  scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
});

const clock = new THREE.Clock();
const cameraTarget = new THREE.Vector3(-1.0, 0.15, 0);
const hero = document.querySelector('.hero');

function animate() {
  requestAnimationFrame(animate);

  const elapsedTime = clock.getElapsedTime();

  mouseSmooth.lerp(mouseNdc, 0.06);

  dnaMaterial.uniforms.uTime.value = elapsedTime;
  dnaMaterial.uniforms.uMouse.value.copy(mouseSmooth);
  dnaMaterial.uniforms.uScrollProgress.value = scrollProgress;

  const baseRadius = 8.0 - scrollProgress * 1.8;
  const orbitSpeed = 0.085;
  const yaw = elapsedTime * orbitSpeed;
  const driftX = Math.cos(yaw) * baseRadius;
  const driftZ = Math.sin(yaw) * baseRadius;
  const swayY = 0.42 + Math.sin(elapsedTime * 0.42) * 0.19 + scrollProgress * 0.28;

  camera.position.x = driftX + mouseSmooth.x * 0.35;
  camera.position.z = driftZ - 0.8 - scrollProgress * 0.95;
  camera.position.y = swayY + mouseSmooth.y * 0.16;
  camera.lookAt(
    cameraTarget.x + mouseSmooth.x * 0.18,
    cameraTarget.y + mouseSmooth.y * 0.12,
    cameraTarget.z
  );

  dnaRig.rotation.y = 0.16 + Math.sin(elapsedTime * 0.13) * 0.085 + scrollProgress * 0.28;
  dnaRig.rotation.z = Math.sin(elapsedTime * 0.08) * 0.05;
  dnaRig.position.y = Math.sin(elapsedTime * 0.18) * 0.12 - scrollProgress * 0.18;

  molecularCloud.rotation.y = elapsedTime * 0.018;
  molecularCloud.rotation.x = Math.sin(elapsedTime * 0.05) * 0.08;

  foregroundParticles.rotation.y = -elapsedTime * 0.03;
  foregroundParticles.position.x = mouseSmooth.x * 0.22;
  foregroundParticles.position.y = -0.2 + mouseSmooth.y * 0.16;

  dataNetwork.rotation.y = Math.sin(elapsedTime * 0.18) * 0.07;
  dataNetwork.position.x = 0.25 + mouseSmooth.x * 0.11;
  dataNetwork.position.y = 0.16 + Math.sin(elapsedTime * 0.22) * 0.09;

  for (let i = 0; i < orbitalAtoms.children.length; i++) {
    const atom = orbitalAtoms.children[i];
    const data = atom.userData;
    data.angle += data.speed * 0.01;
    atom.position.x = Math.cos(data.angle + elapsedTime * data.speed) * data.radius - 1.0;
    atom.position.z = Math.sin(data.angle + elapsedTime * data.speed) * data.radius - 1.5;
    atom.position.y = data.yBase + Math.sin(elapsedTime * 0.55 + i) * 0.08;
  }

  bloomPass.strength = 0.5 + Math.sin(elapsedTime * 0.7) * 0.03;
  dofPass.materialBokeh.uniforms.focus.value = 8.6 - scrollProgress * 1.05;

  const heroYOffset = scrollProgress * -95;
  hero.style.transform = `translate3d(0, ${heroYOffset}px, 0)`;
  hero.style.opacity = `${1.0 - scrollProgress * 0.85}`;

  composer.render();
}

animate();

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
  composer.setSize(width, height);

  dnaMaterial.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  dofPass.materialBokeh.uniforms.aspect.value = width / height;
});
