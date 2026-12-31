import * as THREE from 'three';

/**
 * Custom GLSL reflective dark studio floor (v2.0):
 * - Grounded contact shadow under the exact NS160 wheelbase
 * - Travelling studio light-bar reflection scanline (Chapters 1–2)
 * - Forward headlight reflection pool synced with Thunder DRLs
 * - High-speed moving dyno light streaks + expanding shockwave pulse ring on throttle/tap!
 */
export function createStudioFloor(groundY = 0) {
  const uniforms = {
    uTime: { value: 0 },
    uHeadlight: { value: 0 },
    uPulseEnergy: { value: 0 },
    uChapterPulse: { value: 0 },
    uScanZ: { value: 0 },
    uScanStrength: { value: 1 },
    uShockwave: { value: 0 },
    uMouseWorld: { value: new THREE.Vector2(0, 0) }
  };

  const vertexShader = /* glsl */ `
    varying vec3 vWorldPos;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPos.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform float uHeadlight;
    uniform float uPulseEnergy;
    uniform float uChapterPulse;
    uniform float uScanZ;
    uniform float uScanStrength;
    uniform float uShockwave;
    uniform vec2 uMouseWorld;

    varying vec3 vWorldPos;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    void main() {
      vec2 xz = vWorldPos.xz;
      float dist = length(xz - vec2(0.0, -0.08));

      // Scrolling micro-grain when revving (high-speed dyno road sensation!)
      vec2 grainUV = xz;
      grainUV.y += uTime * uPulseEnergy * 5.2;
      float grain = noise(grainUV * 26.0) * 0.55 + noise(grainUV * 74.0) * 0.45;

      float stageMask = 1.0 - smoothstep(1.2, 6.4, dist);
      vec3 baseCol = vec3(0.020, 0.022, 0.028) + (grain - 0.5) * 0.008;

      // Overhead studio spotlight pool
      float spotPool = exp(-dist * dist * 0.28);
      baseCol += vec3(0.032, 0.036, 0.048) * spotPool;

      // Travelling overhead light-bar reflection on floor (Chapter 1-2)
      float scanLine = exp(-pow((xz.y - uScanZ) * 4.5, 2.0)) * exp(-abs(xz.x) * 0.65);
      baseCol += vec3(0.09, 0.11, 0.16) * scanLine * uScanStrength * stageMask;

      // Grounded contact shadow matched to NS160 wheelbase
      vec2 shadowUV = vec2(xz.x / 0.36, (xz.y + 0.10) / 0.92);
      float contactShadow = 1.0 - smoothstep(0.32, 1.25, length(shadowUV));
      float frontTyreShadow = exp(-dot(xz - vec2(0.0, 0.48), xz - vec2(0.0, 0.48)) * 18.0);
      float rearTyreShadow = exp(-dot(xz - vec2(0.0, -0.66), xz - vec2(0.0, -0.66)) * 16.0);
      float shadowFactor = clamp(contactShadow * 0.68 + (frontTyreShadow + rearTyreShadow) * 0.45, 0.0, 0.88);
      baseCol *= (1.0 - shadowFactor);

      // Headlight beam reflection pool (+Z)
      vec2 beamPos = xz - vec2(0.0, 1.45);
      beamPos.x *= 1.85;
      float beamPool = exp(-dot(beamPos, beamPos) * 0.72) * smoothstep(0.25, 0.7, xz.y);
      baseCol += vec3(0.17, 0.22, 0.30) * beamPool * uHeadlight * (0.88 + grain * 0.24);

      // Precision studio floor rings
      float ringDist = abs(fract(dist * 0.65) - 0.5);
      float ringLine = 1.0 - smoothstep(0.0, 0.008, ringDist);
      baseCol += vec3(0.055, 0.062, 0.08) * ringLine * stageMask * 0.35;

      // High-speed kinetic streaks & resonance waves in Chapter 5 / Throttle
      float energy = clamp(uChapterPulse * 0.4 + uPulseEnergy * 0.95, 0.0, 1.0);
      if (energy > 0.01) {
        float wave = sin(dist * 9.0 - uTime * (4.5 + uPulseEnergy * 10.0));
        float waveMask = smoothstep(0.72, 1.0, wave) * exp(-dist * 0.45) * smoothstep(0.28, 0.85, dist);
        vec3 waveCol = mix(vec3(0.40, 0.48, 0.64), vec3(0.92, 0.11, 0.18), uPulseEnergy);
        baseCol += waveCol * waveMask * energy * 0.34;

        // Longitudinal speed-tunnel lane lines rushing backward during rev
        if (uPulseEnergy > 0.05) {
          float laneX = abs(fract(xz.x * 1.4) - 0.5);
          float laneLine = (1.0 - smoothstep(0.0, 0.02, laneX)) * smoothstep(0.45, 0.9, abs(xz.x));
          float dash = smoothstep(0.35, 0.85, sin(xz.y * 5.0 + uTime * 22.0));
          baseCol += vec3(0.85, 0.14, 0.20) * laneLine * dash * uPulseEnergy * stageMask * 0.42;
        }

        float mouseDist = length(xz - uMouseWorld);
        float mouseGlow = exp(-mouseDist * mouseDist * 1.8) * energy * 0.18;
        baseCol += vec3(0.48, 0.58, 0.78) * mouseGlow;
      }

      // Expanding kinetic shockwave ring triggered on throttle surge or tap
      if (uShockwave > 0.005) {
        float radius = (1.0 - uShockwave) * 4.8 + 0.35;
        float ring = exp(-pow((dist - radius) * 9.0, 2.0));
        baseCol += vec3(0.96, 0.18, 0.26) * ring * uShockwave * 0.75;
      }

      float alpha = smoothstep(6.8, 1.6, dist);
      gl_FragColor = vec4(baseCol, alpha);
    }
  `;

  const geo = new THREE.PlaneGeometry(16, 16, 1, 1);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false
  });

  const floorMesh = new THREE.Mesh(geo, mat);
  floorMesh.position.y = groundY - 0.002;
  floorMesh.renderOrder = -1;

  const shadowGeo = new THREE.PlaneGeometry(6, 6);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.ShadowMaterial({ opacity: 0.44 });
  const shadowCatcher = new THREE.Mesh(shadowGeo, shadowMat);
  shadowCatcher.position.y = groundY - 0.001;
  shadowCatcher.receiveShadow = true;

  const group = new THREE.Group();
  group.add(floorMesh, shadowCatcher);

  return {
    group,
    uniforms,
    dispose() {
      geo.dispose();
      mat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    }
  };
}
