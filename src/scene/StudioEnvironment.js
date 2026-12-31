import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

/**
 * Builds an automotive photography cyclorama light-box PMREM environment
 * (inspired by real overhead softbox rigs used for black motorcycles),
 * plus optional Poly Haven CC0 photographic HDRI loading.
 */
function buildProceduralStudioEnv(pmremGenerator) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050608);

  const addPanel = (w, h, color, intensity, pos, lookAtPos) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAtPos);
    envScene.add(mesh);
  };

  // Long overhead automotive softbox strip (creates crisp specular line along tank & tail)
  addPanel(2.4, 9.0, 0xf6f8ff, 3.6, [0, 5.2, 0.2], [0, 0.5, 0]);
  // Right-side rim strip (sculpts the Ebony Black tank shroud & 160 decal)
  addPanel(5.5, 1.35, 0xdce6ff, 2.4, [5.4, 2.3, 1.2], [0, 0.6, 0]);
  // Left-side subtle cool fill strip
  addPanel(5.2, 1.4, 0x9ab0d8, 1.5, [-5.5, 2.1, -0.5], [0, 0.6, 0]);
  // Subtle warm low rear kicker (highlights rear Nitrox spring & exhaust edge)
  addPanel(3.0, 1.1, 0xffd2b8, 1.3, [-2.2, 1.4, -5.2], [0, 0.5, -0.3]);
  // Front crisp fill above headlight
  addPanel(3.2, 1.0, 0xf0f4ff, 1.8, [0.4, 2.6, 5.2], [0, 0.7, 0.3]);
  // Soft dark floor bounce so undersides of engine/frame aren't crushed pure black
  addPanel(10, 10, 0x161920, 0.7, [0, -2.5, 0], [0, 0, 0]);

  const rt = pmremGenerator.fromScene(envScene, 0.035);
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  return rt.texture;
}

export class StudioEnvironment {
  constructor(renderer, scene, qualityProfile) {
    this.renderer = renderer;
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    this.studioEnvMap = buildProceduralStudioEnv(this.pmrem);
    this.hdriEnvMap = null;
    this.activePreset = 'studio';

    this.scene.environment = this.studioEnvMap;
    this.scene.environmentIntensity = 0.95;

    // 1. Overhead Key SpotLight (casts grounded shadow under bike)
    this.keyLight = new THREE.SpotLight(0xf5f8ff, 3.8, 16, Math.PI * 0.28, 0.65, 1.2);
    this.keyLight.position.set(2.4, 4.4, 2.2);
    this.keyLight.target.position.set(0, 0.45, -0.1);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(qualityProfile.shadowSize, qualityProfile.shadowSize);
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.camera.near = 1.0;
    this.keyLight.shadow.camera.far = 11.0;
    this.scene.add(this.keyLight, this.keyLight.target);

    // 2. Cool Rim Light (traces obsidian silhouette from rear-left)
    this.rimLight = new THREE.DirectionalLight(0xc2d8ff, 1.65);
    this.rimLight.position.set(-3.2, 2.2, -3.4);
    this.scene.add(this.rimLight);

    // 3. Subtle Crimson Accent Edge Light (very restrained — echoes red graphics/spring)
    this.accentLight = new THREE.PointLight(0xdc1e2e, 0.45, 5.5, 2.0);
    this.accentLight.position.set(-1.3, 0.55, -1.35);
    this.scene.add(this.accentLight);

    // 4. Soft Front Fill for Engine & Headlight Depth
    this.fillLight = new THREE.DirectionalLight(0xeef2fa, 0.55);
    this.fillLight.position.set(1.5, 1.2, 3.6);
    this.scene.add(this.fillLight);

    // 5. Real Headlight Beam SpotLight (projects crisp pool onto studio floor when DRLs ignite)
    this.headlampBeam = new THREE.SpotLight(0xeaf4ff, 0.0, 7.5, Math.PI * 0.24, 0.72, 1.5);
    this.headlampBeam.position.set(0, 0.72, 0.42);
    this.headlampBeam.target.position.set(0, 0.0, 3.2);
    this.scene.add(this.headlampBeam, this.headlampBeam.target);

    // Load Poly Haven CC0 photographic HDRI asynchronously if present in public/hdri/
    this._loadPhotoHDRI();
  }

  _loadPhotoHDRI() {
    const loader = new RGBELoader();
    loader.load(
      '/hdri/studio_small_09_1k.hdr',
      (hdrTex) => {
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        const rt = this.pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        this.hdriEnvMap = rt.texture;
        // Upgrade default environment to photographic HDRI once ready if still on studio/hdri
        if (this.activePreset === 'hdri') {
          this.scene.environment = this.hdriEnvMap;
        }
      },
      undefined,
      () => {
        // Offline or HDRI not downloaded yet — procedural studio light-box remains active seamlessly
      }
    );
  }

  setHeadlightBeam(intensity01) {
    this.headlampBeam.intensity = THREE.MathUtils.clamp(intensity01, 0, 1) * 4.2;
  }

  /**
   * Modulates lighting smoothly along the scroll timeline (Chapter 1 dark reveal -> bright studio -> pulse).
   */
  applyTimelineMood(scrollProgress, pulseEnergy = 0) {
    if (this.activePreset !== 'studio') return;

    // Awakening ramp (0.0 -> 0.14): emerge dramatically from low-key shadow
    const awake = THREE.MathUtils.smoothstep(scrollProgress, 0.0, 0.14);
    const pulseBoost = pulseEnergy * 0.9;

    this.scene.environmentIntensity = 0.48 + awake * 0.52 + pulseBoost * 0.15;
    this.keyLight.intensity = 1.6 + awake * 2.4;
    this.rimLight.intensity = 0.9 + awake * 0.85 + pulseBoost * 0.6;
    this.accentLight.intensity = 0.25 + awake * 0.3 + pulseBoost * 1.1;
  }

  /**
   * Interactive Garage lighting presets.
   */
  setPreset(preset) {
    this.activePreset = preset;

    if (preset === 'hdri') {
      this.scene.environment = this.hdriEnvMap || this.studioEnvMap;
      this.scene.environmentIntensity = this.hdriEnvMap ? 1.12 : 1.05;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 3.2;
      this.rimLight.color.setHex(0xdbe8ff);
      this.rimLight.intensity = 1.25;
      this.accentLight.intensity = 0.3;
      this.fillLight.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.08;
    } else if (preset === 'sunset') {
      this.scene.environment = this.hdriEnvMap || this.studioEnvMap;
      this.scene.environmentIntensity = 0.88;
      this.keyLight.color.setHex(0xffc99e);
      this.keyLight.intensity = 4.2;
      this.rimLight.color.setHex(0xff6b4a);
      this.rimLight.intensity = 2.1;
      this.accentLight.intensity = 0.95;
      this.fillLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.04;
    } else if (preset === 'daylight') {
      this.scene.environment = this.hdriEnvMap || this.studioEnvMap;
      this.scene.environmentIntensity = 1.38;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 4.6;
      this.rimLight.color.setHex(0xe8f0ff);
      this.rimLight.intensity = 1.8;
      this.accentLight.intensity = 0.2;
      this.fillLight.intensity = 1.15;
      this.renderer.toneMappingExposure = 1.16;
    } else {
      // 'studio' — Ducati-inspired high-contrast obsidian automotive studio
      this.scene.environment = this.studioEnvMap;
      this.scene.environmentIntensity = 1.0;
      this.keyLight.color.setHex(0xf5f8ff);
      this.keyLight.intensity = 4.0;
      this.rimLight.color.setHex(0xc2d8ff);
      this.rimLight.intensity = 1.75;
      this.accentLight.intensity = 0.55;
      this.fillLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.05;
    }
  }

  updateShadowResolution(size) {
    if (this.keyLight.shadow.mapSize.x === size) return;
    this.keyLight.shadow.mapSize.set(size, size);
    if (this.keyLight.shadow.map) {
      this.keyLight.shadow.map.dispose();
      this.keyLight.shadow.map = null;
    }
  }

  dispose() {
    this.studioEnvMap.dispose();
    if (this.hdriEnvMap) this.hdriEnvMap.dispose();
    this.pmrem.dispose();
  }
}
