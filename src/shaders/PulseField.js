import * as THREE from 'three';

/**
 * Lusion-inspired experimental 3D visual layer (v3.0):
 * 1. GPU cursor/gyro-reactive aerodynamic particle field.
 * 2. Curved liquid-metal interference cyclorama backdrop with chapter color moods.
 * 3. 3D Sculpted Aerodynamic Slipstream Ribbons wrapping around the NS160 silhouette.
 * 4. Overhead Studio Laser Light-Bar Scan (Chapters 1–2).
 * 5. Floating Architectural Light Pillars / Monoliths in deep studio background.
 * 6. Dual 3D Orbital Kinetic Halo Rings accelerating with RPM.
 */
export class PulseField {
  constructor(particleCount = 480, ribbonCount = 6) {
    this.group = new THREE.Group();
    this.particleCount = particleCount;
    this.ribbonCount = ribbonCount;
    this.rideModeAccent = new THREE.Color(0xd81826); // Default Road Crimson

    this._buildBackdrop();
    this._buildParticles(particleCount);
    this._buildAeroRibbons(ribbonCount);
    this._buildStudioScanner();
    this._buildLightMonoliths();
    this._buildOrbitalRings();
  }

  setRideModeAccent(hex) {
    this.rideModeAccent.setHex(hex);
    if (this.backdropUniforms) this.backdropUniforms.uAccent.value.copy(this.rideModeAccent);
    if (this.ribbonUniforms) this.ribbonUniforms.uAccent.value.copy(this.rideModeAccent);
    if (this.ringUniforms) this.ringUniforms.uAccent.value.copy(this.rideModeAccent);
  }

  _buildBackdrop() {
    this.backdropUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uThrottle: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uAccent: { value: this.rideModeAccent.clone() }
    };

    const vertexShader = /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uThrottle;
      uniform vec2 uMouse;
      uniform vec3 uAccent;

      varying vec2 vUv;

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float t = uTime * (0.5 + uThrottle * 1.65);

        vec2 p = uv * vec2(2.8, 1.6) + uMouse * 0.34;
        float w1 = sin(p.x * 3.0 + t + cos(p.y * 2.6 - t * 0.9));
        float w2 = cos(p.y * 3.6 - t * 1.2 + sin(p.x * 2.4 + t * 0.7));
        float w3 = sin((p.x - p.y) * 4.2 + t * 1.4);
        float metal = 0.5 + 0.5 * sin((w1 + w2 + w3 * 0.45) * 2.1);
        float ridge = pow(metal, 4.2);

        vec3 liquidSilver = vec3(0.08, 0.11, 0.17) * ridge;
        vec3 accentCore = uAccent * pow(ridge, 2.0) * (0.30 + uThrottle * 1.35);

        float vFade = smoothstep(1.0, 0.12, abs(uv.y)) * smoothstep(1.0, 0.16, abs(uv.x));
        vec3 col = (liquidSilver + accentCore) * vFade * uIntensity;

        gl_FragColor = vec4(col, vFade * uIntensity * 0.8);
      }
    `;

    const geo = new THREE.CylinderGeometry(7.8, 7.8, 5.4, 48, 1, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.backdropUniforms,
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.backdrop = new THREE.Mesh(geo, mat);
    this.backdrop.position.y = 2.0;
    this.group.add(this.backdrop);
  }

  _buildParticles(count) {
    this.particleUniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uPulse: { value: 0 },
      uThrottle: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.4) }
    };

    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.72 + Math.random() * 3.4;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.06 + Math.random() * 2.2;
      positions[i * 3 + 2] = Math.sin(angle) * radius - 0.1;

      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = 0.45 + Math.random() * 0.95;
      seeds[i * 3 + 2] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

    const vertexShader = /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uPulse;
      uniform float uThrottle;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vColorMix;

      void main() {
        vec3 pos = position;
        float phase = aSeed.x * 6.2831;
        float spd = aSeed.y;

        float streamSpeed = 0.08 + uPulse * 0.38 + uThrottle * 2.45;
        pos.z = mod(pos.z - uTime * streamSpeed * spd + 3.5, 7.0) - 3.5;
        pos.y += sin(uTime * 0.7 * spd + phase) * (0.08 + uThrottle * 0.05);
        pos.x += cos(uTime * 0.5 * spd + phase) * 0.07;

        vec2 mouseOffset = pos.xy - vec2(uMouse.x * 1.9, uMouse.y * 0.95 + 0.7);
        float mDist = length(mouseOffset);
        float repel = exp(-mDist * mDist * 1.5) * (0.14 + uPulse * 0.34);
        pos.xy += normalize(mouseOffset + 0.001) * repel;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float baseSize = (1.8 + aSeed.y * 2.3) * (1.0 + uPulse * 0.5 + uThrottle * 0.78);
        gl_PointSize = clamp(baseSize * uPixelRatio * (2.6 / max(-mvPosition.z, 0.5)), 1.2, 10.5);

        float distFade = 1.0 - smoothstep(1.5, 4.4, length(pos.xz));
        vAlpha = distFade * (0.28 + uPulse * 0.48 + uThrottle * 0.42);
        vColorMix = aSeed.z;
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform float uThrottle;
      varying float vAlpha;
      varying float vColorMix;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.04, d);

        vec3 silver = vec3(0.80, 0.86, 0.96);
        vec3 crimson = vec3(0.96, 0.14, 0.22);
        float isEmber = step(0.82 - uThrottle * 0.38, vColorMix);
        vec3 col = mix(silver, crimson, isEmber);

        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `;

    const mat = new THREE.ShaderMaterial({
      uniforms: this.particleUniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.points = new THREE.Points(geo, mat);
    this.group.add(this.points);
  }

  _buildAeroRibbons(count) {
    this.ribbonUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uThrottle: { value: 0 },
      uAccent: { value: this.rideModeAccent.clone() }
    };

    const vertexShader = /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uThrottle;
      uniform vec3 uAccent;
      varying vec2 vUv;

      void main() {
        float speed = 0.85 + uThrottle * 3.2;
        float flow1 = fract(vUv.x * 2.5 - uTime * speed);
        float flow2 = fract(vUv.x * 4.0 - uTime * speed * 1.4 + 0.4);

        float streak = smoothstep(0.0, 0.18, flow1) * smoothstep(0.55, 0.18, flow1);
        streak += smoothstep(0.0, 0.12, flow2) * smoothstep(0.38, 0.12, flow2) * 0.65;

        float endFade = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);

        vec3 silver = vec3(0.76, 0.85, 0.98);
        vec3 col = mix(silver, uAccent * 1.25, clamp(uThrottle * 1.15, 0.0, 1.0));

        float alpha = streak * endFade * uIntensity * (0.4 + uThrottle * 0.62);
        gl_FragColor = vec4(col * (1.0 + uThrottle * 0.75), alpha);
      }
    `;

    this.ribbonMat = new THREE.ShaderMaterial({
      uniforms: this.ribbonUniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.ribbons = [];
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const tier = Math.floor(i / 2);
      const xBase = side * (0.34 + tier * 0.14);
      const yBase = 0.36 + tier * 0.22;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(xBase * 0.45, yBase - 0.08, 1.55),
        new THREE.Vector3(xBase * 0.92, yBase + 0.18, 0.52),
        new THREE.Vector3(xBase * 1.15, yBase + 0.28, -0.08),
        new THREE.Vector3(xBase * 0.88, yBase + 0.14, -0.78),
        new THREE.Vector3(xBase * 1.32, yBase - 0.06, -1.85)
      ]);

      const tubeGeo = new THREE.TubeGeometry(curve, 52, 0.0055, 5, false);
      const mesh = new THREE.Mesh(tubeGeo, this.ribbonMat);
      this.ribbons.push(mesh);
      this.group.add(mesh);
    }
  }

  _buildStudioScanner() {
    const barGeo = new THREE.BoxGeometry(1.45, 0.008, 0.018);
    const barMat = new THREE.MeshBasicMaterial({
      color: 0xeef5ff,
      transparent: true,
      opacity: 0.0
    });
    this.scanBar = new THREE.Mesh(barGeo, barMat);
    this.scanBar.position.set(0, 1.48, 0.8);

    this.scanLight = new THREE.PointLight(0xdcebff, 0.0, 3.8, 2.0);
    this.scanLight.position.set(0, 1.42, 0.8);

    this.group.add(this.scanBar, this.scanLight);
  }

  _buildLightMonoliths() {
    // 6 tall minimalist studio light-pillars in the deep background
    this.monolithGroup = new THREE.Group();
    this.monoliths = [];
    const pillarGeo = new THREE.BoxGeometry(0.025, 3.4, 0.025);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.4;
      const radius = 4.6;
      const mat = new THREE.MeshBasicMaterial({
        color: 0x3a4254,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(pillarGeo, mat);
      mesh.position.set(Math.cos(angle) * radius, 1.7, Math.sin(angle) * radius - 0.1);
      mesh.userData = { baseAngle: angle, phase: i * 1.1 };
      this.monoliths.push(mesh);
      this.monolithGroup.add(mesh);
    }
    this.group.add(this.monolithGroup);
  }

  _buildOrbitalRings() {
    this.ringUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uThrottle: { value: 0 },
      uAccent: { value: this.rideModeAccent.clone() }
    };

    const vertexShader = /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uThrottle;
      uniform vec3 uAccent;
      varying vec2 vUv;

      void main() {
        float arc = smoothstep(0.0, 0.25, sin(vUv.x * 12.566 - uTime * (1.8 + uThrottle * 5.0)));
        vec3 col = mix(vec3(0.65, 0.74, 0.88), uAccent * 1.3, 0.35 + uThrottle * 0.65);
        gl_FragColor = vec4(col, arc * uIntensity * 0.55);
      }
    `;

    this.ringMat = new THREE.ShaderMaterial({
      uniforms: this.ringUniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const ringGeo1 = new THREE.TorusGeometry(2.15, 0.0055, 6, 96);
    const ringGeo2 = new THREE.TorusGeometry(2.65, 0.0045, 6, 96);

    this.haloRing1 = new THREE.Mesh(ringGeo1, this.ringMat);
    this.haloRing1.position.set(0, 0.75, -0.1);
    this.haloRing1.rotation.set(Math.PI * 0.42, 0.22, 0);

    this.haloRing2 = new THREE.Mesh(ringGeo2, this.ringMat);
    this.haloRing2.position.set(0, 0.85, -0.1);
    this.haloRing2.rotation.set(Math.PI * 0.56, -0.28, 0);

    this.group.add(this.haloRing1, this.haloRing2);
  }

  update(elapsed, mouseNdc, chapterPulse01, throttle01, scrollProgress = 0) {
    this.backdropUniforms.uTime.value = elapsed;
    // Keep subtle ambient liquid-metal shimmer alive across chapters, peaking in Chapter 5
    const ambientBackdrop = 0.14 + chapterPulse01 * 0.86 + throttle01 * 0.55;
    this.backdropUniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.backdropUniforms.uIntensity.value,
      ambientBackdrop,
      0.08
    );
    this.backdropUniforms.uThrottle.value = throttle01;
    this.backdropUniforms.uMouse.value.lerp(mouseNdc, 0.08);

    this.particleUniforms.uTime.value = elapsed;
    this.particleUniforms.uMouse.value.lerp(mouseNdc, 0.08);
    this.particleUniforms.uPulse.value = chapterPulse01;
    this.particleUniforms.uThrottle.value = throttle01;

    this.ribbonUniforms.uTime.value = elapsed;
    const targetRibbon = Math.max(chapterPulse01 * 0.95, throttle01);
    this.ribbonUniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.ribbonUniforms.uIntensity.value,
      targetRibbon,
      0.08
    );
    this.ribbonUniforms.uThrottle.value = throttle01;

    // Monoliths breathe and flare with throttle
    for (const m of this.monoliths) {
      const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.1 + m.userData.phase);
      m.material.opacity = 0.14 + breath * 0.16 + throttle01 * 0.45;
      m.material.color.lerpColors(
        new THREE.Color(0x4c5a75),
        this.rideModeAccent,
        throttle01 * 0.85
      );
    }
    this.monolithGroup.rotation.y = elapsed * (0.035 + throttle01 * 0.22);

    // Orbital kinetic halo rings
    this.ringUniforms.uTime.value = elapsed;
    this.ringUniforms.uThrottle.value = throttle01;
    const ringVis = THREE.MathUtils.clamp(0.18 + chapterPulse01 * 0.82 + throttle01 * 0.5, 0, 1);
    this.ringUniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.ringUniforms.uIntensity.value,
      ringVis,
      0.08
    );
    this.haloRing1.rotation.z = elapsed * (0.12 + throttle01 * 0.9);
    this.haloRing2.rotation.z = -elapsed * (0.09 + throttle01 * 0.7);

    // Chapter 1–2 overhead studio light-bar scan sweep
    const scanWindow = 1.0 - THREE.MathUtils.smoothstep(scrollProgress, 0.22, 0.34);
    const sweepZ = Math.sin(elapsed * 0.75) * 0.92 - 0.1;
    this.scanBar.position.z = sweepZ;
    this.scanLight.position.z = sweepZ;
    this.scanBar.material.opacity = scanWindow * 0.78;
    this.scanLight.intensity = scanWindow * 2.5;

    return sweepZ;
  }

  setPixelRatio(dpr) {
    this.particleUniforms.uPixelRatio.value = dpr;
  }

  dispose() {
    this.backdrop.geometry.dispose();
    this.backdrop.material.dispose();
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.ribbonMat.dispose();
    for (const r of this.ribbons) r.geometry.dispose();
    this.scanBar.geometry.dispose();
    this.scanBar.material.dispose();
    this.ringMat.dispose();
    this.haloRing1.geometry.dispose();
    this.haloRing2.geometry.dispose();
    for (const m of this.monoliths) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
