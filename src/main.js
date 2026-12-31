import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import gsap from 'gsap';
import Lenis from 'lenis';

import { MaterialConverter } from './scene/MaterialConverter.js';
import { computeComponentAnchors } from './scene/ComponentAnchors.js';
import { StudioEnvironment } from './scene/StudioEnvironment.js';
import { CameraRig } from './scene/CameraRig.js';
import { createStudioFloor } from './shaders/StudioFloor.js';
import { PulseField } from './shaders/PulseField.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { CalloutOverlay } from './ui/CalloutOverlay.js';
import {
  detectInitialQuality,
  isTouchPrimaryDevice,
  QUALITY_PROFILES
} from './utils/QualityManager.js';

const MODEL_URL = '/models/Pulsar_NS_160_Compressed.glb';

const RIDE_MODES = {
  road: { accent: 0xd81826, css: '#d81826' },
  rain: { accent: 0x3b82f6, css: '#3b82f6' },
  offroad: { accent: 0xf59e0b, css: '#f59e0b' }
};

class DarkPulseApp {
  constructor() {
    this.canvas = document.getElementById('scene-canvas');
    this.stageEl = document.getElementById('webgl-stage');
    this.scrollContainerEl = document.getElementById('scroll-container');
    this.preloaderEl = document.getElementById('preloader');
    this.preloaderBar = document.getElementById('preloader-bar');
    this.preloaderStatus = document.getElementById('preloader-status');
    this.preloaderPct = document.getElementById('preloader-pct');

    this.isTouchDevice = isTouchPrimaryDevice();
    this.scrollProgress = 0;
    this.activeChapter = 0;
    this.mouseNdc = new THREE.Vector2(0, 0);
    this.tiltNdc = new THREE.Vector2(0, 0);
    this.combinedPointer = new THREE.Vector2(0, 0);
    this.mouseWorld = new THREE.Vector2(0, 0);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.rayHit = new THREE.Vector3();

    this.drlManualOverride = null;
    this.ignitionPlayed = false;
    this.isThrottling = false;
    this.throttleEnergy = 0;
    this.shockwaveEnergy = 0;
    this.currentRpm = 1400;
    this.glbFxEnabled = false;
    this.autoSpinEnabled = false;

    this.mixer = null;
    this.actions = {};

    this.fpsFrames = 0;
    this.fpsLastTime = performance.now();
    this.fpsEl = document.getElementById('fps-readout');

    this.clock = new THREE.Clock();
    this.sound = new SoundEngine();

    this._initRenderer();
    this._initScene();
    this._initScroll();
    this._bindEvents();
    this._loadMotorcycle();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
      alpha: false
    });

    const detected = detectInitialQuality(this.renderer);
    this.qualityProfile = detected.profile;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.qualityProfile.maxDpr));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const qualityLabel = document.getElementById('quality-label');
    if (qualityLabel) {
      qualityLabel.textContent = this.qualityProfile.label;
    }
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050608);
    this.scene.fog = new THREE.FogExp2(0x050608, 0.082);

    this.camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / window.innerHeight,
      0.08,
      42
    );

    this.studioEnv = new StudioEnvironment(this.renderer, this.scene, this.qualityProfile);
    this.pulseField = new PulseField(
      this.qualityProfile.particleCount,
      this.qualityProfile.ribbonCount
    );
    this.scene.add(this.pulseField.group);

    this.materialConverter = new MaterialConverter();
    this.bikeGroup = new THREE.Group();
    this.scene.add(this.bikeGroup);
  }

  _initScroll() {
    this.chapters = Array.from(document.querySelectorAll('.chapter'));
    this.railButtons = Array.from(document.querySelectorAll('.chapter-rail__item'));
    this.mobileNavButtons = Array.from(document.querySelectorAll('.mobile-nav__btn'));
    this.progressBar = document.getElementById('scroll-progress-bar');
    this.mobileProgressFill = document.getElementById('mobile-progress-fill');

    if (!this.isTouchDevice && window.innerWidth >= 840) {
      this.lenis = new Lenis({
        duration: 1.12,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true
      });
      this.lenis.on('scroll', () => this._updateScrollMetrics());
    } else {
      this.lenis = null;
      window.addEventListener('scroll', () => this._updateScrollMetrics(), { passive: true });
    }
  }

  _scrollToTarget(targetOrTop) {
    if (this.lenis) {
      this.lenis.scrollTo(targetOrTop, { duration: 1.35 });
    } else if (typeof targetOrTop === 'number') {
      window.scrollTo({ top: targetOrTop, behavior: 'smooth' });
    } else if (targetOrTop && typeof targetOrTop.scrollIntoView === 'function') {
      targetOrTop.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  _updateScrollMetrics() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    this.scrollProgress = THREE.MathUtils.clamp(y / maxScroll, 0, 1);

    if (this.progressBar) {
      this.progressBar.style.transform = `scaleY(${this.scrollProgress.toFixed(4)})`;
    }
    if (this.mobileProgressFill) {
      this.mobileProgressFill.style.transform = `scaleX(${this.scrollProgress.toFixed(4)})`;
    }

    const mid = window.innerHeight * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;
    this.chapters.forEach((sec, idx) => {
      const rect = sec.getBoundingClientRect();
      const center = rect.top + rect.height * 0.5;
      const dist = Math.abs(center - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    if (bestIdx !== this.activeChapter) {
      this.activeChapter = bestIdx;
      this._onChapterChange(bestIdx);
    }

    const inGarage = this.scrollProgress > 0.90;
    if (this.cameraRig) {
      this.cameraRig.setGarageMode(inGarage);
      this.stageEl.classList.toggle('is-interactive', inGarage);
      this.scrollContainerEl?.classList.toggle('is-garage-passthrough', inGarage);
      if (!inGarage) {
        this.cameraRig.orbit.autoRotate = false;
      } else {
        this.cameraRig.orbit.autoRotate = this.autoSpinEnabled;
      }
    }
  }

  _onChapterChange(idx) {
    this.railButtons.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === idx);
    });

    this.mobileNavButtons.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === idx);
    });

    this.chapters.forEach((sec, i) => {
      sec.classList.toggle('is-current', i === idx);
    });

    if (idx === 1 && !this.ignitionPlayed) {
      this.ignitionPlayed = true;
      this.sound.playIgnitionChime();
      this.triggerShockwave();
      if (this.actions.key_anim) {
        this.actions.key_anim.reset();
        this.actions.key_anim.setLoop(THREE.LoopOnce, 1);
        this.actions.key_anim.clampWhenFinished = true;
        this.actions.key_anim.play();
      }
    }
  }

  triggerShockwave() {
    this.shockwaveEnergy = 1.0;
  }

  _loadMotorcycle() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    this._setPreloader(8, 'Loading Pulsar NS160 Draco geometry');

    gltfLoader.load(
      MODEL_URL,
      (gltf) => {
        this._setPreloader(86, 'Embossing AP 40 LM 5921 & Ebony Black PBR');
        const model = gltf.scene;
        this.bikeGroup.add(model);

        this.materialConverter.applyToModel(model);
        this.anchors = computeComponentAnchors(model);

        this.studioFloor = createStudioFloor(this.anchors.groundY);
        this.scene.add(this.studioFloor.group);

        this.studioEnv.headlampBeam.position.set(
          this.anchors.headlight.x,
          this.anchors.headlight.y,
          this.anchors.headlight.z + 0.05
        );
        this.studioEnv.headlampBeam.target.position.set(
          this.anchors.headlight.x,
          this.anchors.groundY,
          this.anchors.headlight.z + 2.8
        );

        if (gltf.animations && gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(model);
          for (const clip of gltf.animations) {
            this.actions[clip.name] = this.mixer.clipAction(clip);
          }
        }

        this.cameraRig = new CameraRig(this.camera, this.canvas, this.anchors);
        this.cameraRig.orbit.autoRotateSpeed = 1.35;
        this.cameraRig.orbit.addEventListener('start', () => {
          this.cameraRig.cancelPresetTransition();
        });

        const calloutLayer = document.getElementById('callout-layer');
        this.callouts = new CalloutOverlay(calloutLayer, this.anchors);

        this._setPreloader(100, 'Studio ready');
        this._revealExperience();
        this._startLoop();
      },
      (xhr) => {
        if (xhr.total > 0) {
          const pct = Math.min(82, Math.round((xhr.loaded / xhr.total) * 80) + 5);
          this._setPreloader(pct, 'Streaming 607K-triangle mesh');
        }
      },
      (err) => {
        console.error('[DARK PULSE] Failed to load GLB:', err);
        this._setPreloader(100, 'Error loading GLB — check public/models/ and public/draco/');
      }
    );
  }

  _setPreloader(pct, statusText) {
    if (this.preloaderBar) this.preloaderBar.style.width = `${pct}%`;
    if (this.preloaderPct) this.preloaderPct.textContent = `${pct}%`;
    if (this.preloaderStatus) this.preloaderStatus.textContent = statusText;
  }

  _revealExperience() {
    this.chapters[0]?.classList.add('is-current');
    gsap.to(this.preloaderEl, {
      opacity: 0,
      duration: 0.85,
      delay: 0.2,
      ease: 'power3.out',
      onComplete: () => {
        this.preloaderEl.style.display = 'none';
      }
    });
  }

  _captureSnapshot() {
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `DARK-PULSE-NS160-AP40LM5921.png`;
    a.click();
  }

  _bindEvents() {
    const handleResize = () => {
      this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      if (this.cameraRig) this.cameraRig.updateViewportOffset();
      this.camera.updateProjectionMatrix();
      const dpr = Math.min(window.devicePixelRatio, this.qualityProfile.maxDpr);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.pulseField.setPixelRatio(dpr);
      this._updateScrollMetrics();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => setTimeout(handleResize, 120));

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    }, { passive: true });

    if (window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientation', (e) => {
        if (e.gamma == null || e.beta == null) return;
        this.tiltNdc.x = THREE.MathUtils.clamp(e.gamma / 35, -1, 1);
        this.tiltNdc.y = THREE.MathUtils.clamp((e.beta - 45) / 35, -1, 1);
      }, { passive: true });
    }

    // Desktop Chapter Rail + Mobile Bottom Nav Bar
    const jumpToChapter = (idx) => {
      const target = this.chapters[idx];
      if (!target) return;
      if (idx === this.chapters.length - 1) {
        this._scrollToTarget(document.documentElement.scrollHeight);
      } else {
        this._scrollToTarget(target);
      }
    };

    this.railButtons.forEach((btn) => {
      btn.addEventListener('click', () => jumpToChapter(Number(btn.dataset.chapter)));
    });

    this.mobileNavButtons.forEach((btn) => {
      btn.addEventListener('click', () => jumpToChapter(Number(btn.dataset.chapter)));
    });

    // Mobile Garage Segmented Tab Switcher (CAMERA / LIGHT / STUDIO)
    const garageTabs = document.getElementById('garage-tabs');
    garageTabs?.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('button[data-tab]');
      if (!tabBtn) return;
      const targetTab = tabBtn.dataset.tab;
      garageTabs.querySelectorAll('.garage-tab').forEach((b) => {
        b.classList.toggle('is-active', b === tabBtn);
      });
      document.querySelectorAll('#garage-dock [data-tab-panel]').forEach((panel) => {
        panel.classList.toggle('is-tab-active', panel.dataset.tabPanel === targetTab);
      });
    });

    // Synchronous Audio Toggle
    const btnAudio = document.getElementById('btn-audio');
    const audioDot = document.getElementById('audio-dot');
    btnAudio?.addEventListener('click', () => {
      const on = this.sound.toggle();
      audioDot?.classList.toggle('is-on', on);
    });

    const btnQuality = document.getElementById('btn-quality');
    const qualityLabel = document.getElementById('quality-label');
    const order = ['mobile', 'balanced', 'high'];
    btnQuality?.addEventListener('click', () => {
      const curIdx = order.indexOf(this.qualityProfile.id);
      const nextKey = order[(curIdx + 1) % order.length];
      this.qualityProfile = QUALITY_PROFILES[nextKey];
      const dpr = Math.min(window.devicePixelRatio, this.qualityProfile.maxDpr);
      this.renderer.setPixelRatio(dpr);
      this.pulseField.setPixelRatio(dpr);
      this.studioEnv.updateShadowResolution(this.qualityProfile.shadowSize);
      if (qualityLabel) qualityLabel.textContent = this.qualityProfile.label;
    });

    const btnCompare = document.getElementById('btn-compare');
    btnCompare?.addEventListener('click', () => {
      const mode = this.materialConverter.toggleMode();
      btnCompare.querySelector('span').textContent = mode === 'ebony' ? 'EBONY' : 'RED GLB';
      btnCompare.classList.toggle('hud-pill--accent', mode === 'ebony');
    });

    // 2025 NS160 ABS Ride Mode Selector
    const absModes = document.getElementById('abs-modes');
    absModes?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-mode]');
      if (!btn) return;
      const cfg = RIDE_MODES[btn.dataset.mode];
      if (!cfg) return;
      absModes.querySelectorAll('.mode-chip').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      this.pulseField.setRideModeAccent(cfg.accent);
      this.studioEnv.accentLight.color.setHex(cfg.accent);
      this.triggerShockwave();
    });

    // Virtual Throttle (auto-enables audio on press)
    const btnThrottle = document.getElementById('btn-throttle');
    const startRev = (e) => {
      if (e && e.cancelable) e.preventDefault();
      if (!this.sound.enabled) {
        this.sound.enable(false);
        audioDot?.classList.add('is-on');
      }
      if (!this.isThrottling) {
        this.triggerShockwave();
        if (navigator.vibrate) navigator.vibrate([18, 25, 35]);
      }
      this.isThrottling = true;
      btnThrottle?.classList.add('is-active');
    };
    const stopRev = () => {
      this.isThrottling = false;
      btnThrottle?.classList.remove('is-active');
    };

    btnThrottle?.addEventListener('pointerdown', startRev);
    btnThrottle?.addEventListener('touchstart', startRev, { passive: false });
    window.addEventListener('pointerup', stopRev);
    window.addEventListener('pointercancel', stopRev);
    window.addEventListener('touchend', stopRev, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && this.activeChapter === 4) {
        e.preventDefault();
        startRev();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') stopRev();
    });

    // Garage Camera Presets
    const presetContainer = document.getElementById('camera-presets');
    presetContainer?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-preset]');
      if (!btn || !this.cameraRig) return;
      presetContainer.querySelectorAll('.dock-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      this.cameraRig.flyToPreset(btn.dataset.preset);
    });

    // Garage Lighting Presets
    const lightContainer = document.getElementById('lighting-presets');
    lightContainer?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-light]');
      if (!btn) return;
      lightContainer.querySelectorAll('.dock-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      this.studioEnv.setPreset(btn.dataset.light);
    });

    // Garage 360° Auto-Turntable Spin
    const btnSpin = document.getElementById('btn-spin-toggle');
    btnSpin?.addEventListener('click', () => {
      this.autoSpinEnabled = !this.autoSpinEnabled;
      if (this.cameraRig) this.cameraRig.orbit.autoRotate = this.autoSpinEnabled;
      btnSpin.textContent = this.autoSpinEnabled ? '360° Spin: ON' : '360° Spin: OFF';
      btnSpin.classList.toggle('is-active', this.autoSpinEnabled);
    });

    // Garage DRL Toggle
    const btnDrl = document.getElementById('btn-drl-toggle');
    btnDrl?.addEventListener('click', () => {
      const next = this.drlManualOverride === false ? true : false;
      this.drlManualOverride = next;
      btnDrl.textContent = next ? 'DRLs: ON' : 'DRLs: OFF';
      btnDrl.classList.toggle('is-active', next);
    });

    // Garage GLB FX Toggle
    const btnAnim = document.getElementById('btn-anim-toggle');
    btnAnim?.addEventListener('click', () => {
      this.glbFxEnabled = !this.glbFxEnabled;
      this.materialConverter.setVfxVisible(this.glbFxEnabled);
      btnAnim.textContent = this.glbFxEnabled ? 'GLB FX: ON' : 'GLB FX: OFF';
      btnAnim.classList.toggle('is-active', this.glbFxEnabled);

      for (const clipName of ['front_fork', 'back_fx', 'front_fx']) {
        const action = this.actions[clipName];
        if (!action) continue;
        if (this.glbFxEnabled) {
          action.reset().play();
        } else {
          action.stop();
        }
      }
    });

    // Garage Photo Mode PNG Snapshot
    document.getElementById('btn-snapshot')?.addEventListener('click', () => {
      this._captureSnapshot();
    });

    // Replay Experience
    document.getElementById('btn-replay')?.addEventListener('click', () => {
      this.drlManualOverride = null;
      this.ignitionPlayed = false;
      this.autoSpinEnabled = false;
      if (this.cameraRig) this.cameraRig.orbit.autoRotate = false;
      if (btnSpin) {
        btnSpin.textContent = '360° Spin: OFF';
        btnSpin.classList.remove('is-active');
      }
      this.studioEnv.setPreset('studio');
      lightContainer?.querySelectorAll('.dock-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.light === 'studio');
      });
      this._scrollToTarget(0);
    });
  }

  _startLoop() {
    const rpmValEl = document.getElementById('rpm-value');
    const rpmBarEl = document.getElementById('rpm-bar-fill');

    const tick = (now) => {
      requestAnimationFrame(tick);

      if (this.lenis) this.lenis.raf(now);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      if (this.mixer) this.mixer.update(dt);

      const throttleTarget = this.isThrottling ? 1.0 : 0.0;
      const throttleRate = this.isThrottling ? 5.2 : 2.6;
      this.throttleEnergy = THREE.MathUtils.lerp(
        this.throttleEnergy,
        throttleTarget,
        1 - Math.exp(-throttleRate * dt)
      );
      this.currentRpm = Math.round(1400 + this.throttleEnergy * 8800);

      if (this.shockwaveEnergy > 0.001) {
        this.shockwaveEnergy = Math.max(0, this.shockwaveEnergy - dt * 1.35);
      }

      if (rpmValEl) rpmValEl.textContent = this.currentRpm.toLocaleString();
      if (rpmBarEl) rpmBarEl.style.width = `${(12 + this.throttleEnergy * 88).toFixed(1)}%`;

      this.sound.updateEngine(
        this.currentRpm,
        this.throttleEnergy,
        this.activeChapter === 4
      );

      if (this.throttleEnergy > 0.02) {
        const amp = this.throttleEnergy * 0.0028;
        this.bikeGroup.position.y = Math.sin(elapsed * 78) * amp;
      } else {
        this.bikeGroup.position.y = 0;
      }

      this.combinedPointer.set(
        THREE.MathUtils.clamp(this.mouseNdc.x + this.tiltNdc.x, -1, 1),
        THREE.MathUtils.clamp(this.mouseNdc.y + this.tiltNdc.y, -1, 1)
      );

      let drlLevel = THREE.MathUtils.smoothstep(this.scrollProgress, 0.09, 0.19);
      if (this.drlManualOverride !== null) {
        drlLevel = this.drlManualOverride ? 1.0 : 0.0;
      }
      this.materialConverter.setIgnitionIntensity(drlLevel);
      this.studioEnv.setHeadlightBeam(drlLevel);

      const pulseIn = THREE.MathUtils.smoothstep(this.scrollProgress, 0.67, 0.77);
      const pulseOut = 1.0 - THREE.MathUtils.smoothstep(this.scrollProgress, 0.86, 0.94);
      const chapterPulse = pulseIn * pulseOut;

      this.studioEnv.applyTimelineMood(this.scrollProgress, this.throttleEnergy);

      if (this.cameraRig) {
        this.cameraRig.update(dt, this.scrollProgress, this.combinedPointer, this.throttleEnergy);
      }

      this.raycaster.setFromCamera(this.combinedPointer, this.camera);
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit)) {
        this.mouseWorld.set(this.rayHit.x, this.rayHit.z);
      }

      const scanZ = this.pulseField.update(
        elapsed,
        this.combinedPointer,
        chapterPulse,
        this.throttleEnergy,
        this.scrollProgress
      );

      if (this.studioFloor) {
        const scanStrength = 1.0 - THREE.MathUtils.smoothstep(this.scrollProgress, 0.22, 0.34);
        this.studioFloor.uniforms.uTime.value = elapsed;
        this.studioFloor.uniforms.uHeadlight.value = drlLevel;
        this.studioFloor.uniforms.uPulseEnergy.value = this.throttleEnergy;
        this.studioFloor.uniforms.uChapterPulse.value = chapterPulse;
        this.studioFloor.uniforms.uScanZ.value = scanZ;
        this.studioFloor.uniforms.uScanStrength.value = scanStrength;
        this.studioFloor.uniforms.uShockwave.value = this.shockwaveEnergy;
        this.studioFloor.uniforms.uMouseWorld.value.lerp(this.mouseWorld, 0.1);
      }

      if (this.callouts) {
        const callIn = THREE.MathUtils.smoothstep(this.scrollProgress, 0.46, 0.52);
        const callOut = 1.0 - THREE.MathUtils.smoothstep(this.scrollProgress, 0.64, 0.70);
        this.callouts.update(this.camera, callIn * callOut);
      }

      this.renderer.render(this.scene, this.camera);

      this.fpsFrames++;
      if (now - this.fpsLastTime >= 500) {
        const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastTime));
        if (this.fpsEl) this.fpsEl.textContent = `${fps} FPS`;
        this.fpsFrames = 0;
        this.fpsLastTime = now;
      }
    };

    requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new DarkPulseApp();
});
