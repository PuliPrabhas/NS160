import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Portrait-First Mobile + Desktop Responsive Deterministic Camera Rig (v4.0):
 * - Uses camera.setViewOffset() on portrait screens to position the entire 3D
 *   motorcycle cleanly in the unobstructed upper 56% showcase window, completely
 *   above the pinned mobile bottom drawer & chapter nav bar.
 * - Scales portrait distance cleanly so the full bike fits left-to-right.
 */
export class CameraRig {
  constructor(camera, domElement, anchors) {
    this.camera = camera;
    this.anchors = anchors;

    this.orbit = new OrbitControls(camera, domElement);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.065;
    this.orbit.enablePan = false;
    this.orbit.minDistance = 0.9;
    this.orbit.maxDistance = 6.2;
    this.orbit.maxPolarAngle = Math.PI * 0.495;
    this.orbit.minPolarAngle = 0.14;
    this.orbit.rotateSpeed = 0.85;
    this.orbit.zoomSpeed = 0.9;
    this.orbit.enabled = false;
    domElement.style.touchAction = 'pan-y';

    this.isGarageMode = false;
    this.garageTransitioning = false;
    this.garageGoalPos = new THREE.Vector3();
    this.garageGoalTarget = new THREE.Vector3();

    this.currentPos = new THREE.Vector3();
    this.currentTarget = new THREE.Vector3();
    this.desiredPos = new THREE.Vector3();
    this.desiredTarget = new THREE.Vector3();
    this.tempOffset = new THREE.Vector3();

    this._buildKeyframes();
    this.updateViewportOffset();

    const first = this.keyframes[0];
    this._applyPortraitAdaptation(first.pos, first.target, first.fov);
    this.currentPos.copy(this.desiredPos);
    this.currentTarget.copy(this.desiredTarget);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
    this.camera.fov = this._getAdaptedFov(first.fov);
    this.camera.updateProjectionMatrix();
  }

  _isPortrait() {
    return window.innerWidth / Math.max(1, window.innerHeight) < 0.85;
  }

  _getPortraitFactor() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect >= 0.95) return 0;
    return THREE.MathUtils.clamp((0.95 - aspect) / 0.48, 0, 1);
  }

  /**
   * Shifts the 3D optical center UP into the clear top 56% window on portrait phones
   * so the pinned bottom sheet and tab bar NEVER overlap the motorcycle.
   */
  updateViewportOffset() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const p = this._getPortraitFactor();
    if (p > 0.05) {
      const yOffset = Math.round(h * 0.20 * p);
      this.camera.setViewOffset(w, h, 0, yOffset, w, h);
    } else {
      this.camera.clearViewOffset();
    }
  }

  _getAdaptedFov(baseFov) {
    return baseFov + this._getPortraitFactor() * 6.0;
  }

  _applyPortraitAdaptation(rawPos, rawTarget, baseFov) {
    const p = this._getPortraitFactor();
    this.desiredTarget.copy(rawTarget);

    this.tempOffset.subVectors(rawPos, rawTarget);
    // Pull back on tall portrait phones so full motorcycle width stays cleanly inside frame
    const distScale = 1.0 + p * 0.78;
    this.tempOffset.multiplyScalar(distScale);
    this.tempOffset.y += p * 0.14;

    this.desiredPos.copy(this.desiredTarget).add(this.tempOffset);
    return this._getAdaptedFov(baseFov);
  }

  _buildKeyframes() {
    const a = this.anchors;
    const c = a.overallCenter;

    this.keyframes = [
      {
        t: 0.0,
        pos: new THREE.Vector3(c.x + 1.85, c.y + 0.22, c.z + 1.85),
        target: new THREE.Vector3(c.x - 0.04, c.y + 0.04, c.z + 0.06),
        fov: 36
      },
      {
        t: 0.19,
        pos: new THREE.Vector3(a.headlight.x + 0.52, a.headlight.y - 0.03, a.headlight.z + 1.18),
        target: new THREE.Vector3(a.headlight.x - 0.04, a.headlight.y - 0.03, a.headlight.z),
        fov: 32
      },
      {
        t: 0.38,
        pos: new THREE.Vector3(a.decal160Right.x + 1.16, a.decal160Right.y + 0.26, a.decal160Right.z + 0.62),
        target: new THREE.Vector3(a.decal160Right.x - 0.06, a.decal160Right.y + 0.02, a.decal160Right.z - 0.05),
        fov: 33
      },
      {
        t: 0.54,
        pos: new THREE.Vector3(a.engine.x + 1.28, a.engine.y + 0.06, a.engine.z + 0.26),
        target: new THREE.Vector3(a.engine.x, a.engine.y - 0.02, a.engine.z - 0.04),
        fov: 32
      },
      {
        t: 0.67,
        pos: new THREE.Vector3(a.rearShock.x + 1.02, a.rearShock.y + 0.18, a.rearShock.z - 0.92),
        target: new THREE.Vector3(a.rearShock.x, a.rearShock.y + 0.05, a.rearShock.z - 0.15),
        fov: 34
      },
      {
        t: 0.81,
        pos: new THREE.Vector3(c.x - 2.02, c.y + 0.26, c.z + 1.48),
        target: new THREE.Vector3(c.x, c.y + 0.03, c.z),
        fov: 38
      },
      {
        t: 1.0,
        pos: new THREE.Vector3(c.x + 1.95, c.y + 0.50, c.z + 1.75),
        target: new THREE.Vector3(c.x, c.y + 0.02, c.z),
        fov: 38
      }
    ];

    this.garagePresets = {
      hero: {
        pos: new THREE.Vector3(c.x + 1.95, c.y + 0.50, c.z + 1.75),
        target: new THREE.Vector3(c.x, c.y + 0.02, c.z)
      },
      headlight: {
        pos: new THREE.Vector3(a.headlight.x + 0.36, a.headlight.y - 0.02, a.headlight.z + 1.02),
        target: new THREE.Vector3(a.headlight.x, a.headlight.y - 0.04, a.headlight.z)
      },
      decal160: {
        pos: new THREE.Vector3(a.decal160Right.x + 0.96, a.decal160Right.y + 0.16, a.decal160Right.z + 0.46),
        target: a.decal160Right.clone()
      },
      engine: {
        pos: new THREE.Vector3(a.engine.x + 1.15, a.engine.y + 0.04, a.engine.z + 0.18),
        target: a.engine.clone()
      },
      shock: {
        pos: new THREE.Vector3(a.rearShock.x + 0.88, a.rearShock.y + 0.14, a.rearShock.z - 0.65),
        target: a.rearShock.clone()
      },
      plate: {
        pos: new THREE.Vector3(a.rearPlate.x - 0.18, a.rearPlate.y + 0.08, a.rearPlate.z - 0.78),
        target: a.rearPlate.clone()
      }
    };
  }

  _sampleTimeline(progress) {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    const kfs = this.keyframes;

    let i = 0;
    while (i < kfs.length - 2 && t > kfs[i + 1].t) {
      i++;
    }

    const k0 = kfs[i];
    const k1 = kfs[i + 1];
    const span = Math.max(0.0001, k1.t - k0.t);
    const rawAlpha = THREE.MathUtils.clamp((t - k0.t) / span, 0, 1);
    const alpha = rawAlpha * rawAlpha * rawAlpha * (rawAlpha * (rawAlpha * 6 - 15) + 10);

    const rawPos = new THREE.Vector3().lerpVectors(k0.pos, k1.pos, alpha);
    const rawTarget = new THREE.Vector3().lerpVectors(k0.target, k1.target, alpha);
    const baseFov = THREE.MathUtils.lerp(k0.fov, k1.fov, alpha);

    return this._applyPortraitAdaptation(rawPos, rawTarget, baseFov);
  }

  setGarageMode(enabled) {
    if (this.isGarageMode === enabled) return;
    this.isGarageMode = enabled;
    this.orbit.enabled = enabled;
    this.orbit.domElement.style.touchAction = enabled ? 'none' : 'pan-y';

    if (enabled) {
      this.orbit.target.copy(this.currentTarget);
      this.orbit.update();
    } else {
      this.garageTransitioning = false;
      this.currentPos.copy(this.camera.position);
      this.currentTarget.copy(this.orbit.target);
    }
  }

  flyToPreset(presetName) {
    const preset = this.garagePresets[presetName];
    if (!preset) return;
    const p = this._getPortraitFactor();
    this.garageGoalTarget.copy(preset.target);
    const offset = new THREE.Vector3().subVectors(preset.pos, preset.target);
    offset.multiplyScalar(1.0 + p * 0.62);
    this.garageGoalPos.copy(this.garageGoalTarget).add(offset);
    this.garageTransitioning = true;
  }

  cancelPresetTransition() {
    this.garageTransitioning = false;
  }

  update(dt, scrollProgress, pointerNdc, throttle01 = 0) {
    const damp = 1 - Math.exp(-6.0 * dt);

    if (this.isGarageMode) {
      if (this.garageTransitioning) {
        this.camera.position.lerp(this.garageGoalPos, damp * 1.15);
        this.orbit.target.lerp(this.garageGoalTarget, damp * 1.15);
        if (
          this.camera.position.distanceTo(this.garageGoalPos) < 0.015 &&
          this.orbit.target.distanceTo(this.garageGoalTarget) < 0.015
        ) {
          this.garageTransitioning = false;
        }
      }
      this.orbit.update();
      return;
    }

    const adaptedFov = this._sampleTimeline(scrollProgress);
    const targetFov = adaptedFov + throttle01 * 6.5;

    const parallaxX = pointerNdc.x * (this._isPortrait() ? 0.07 : 0.09);
    const parallaxY = pointerNdc.y * 0.04;

    const revShake = throttle01 * throttle01 * 0.011;
    const shakeX = (Math.random() - 0.5) * revShake;
    const shakeY = (Math.random() - 0.5) * revShake;

    this.desiredPos.x += parallaxX + shakeX;
    this.desiredPos.y += parallaxY + shakeY;

    this.currentPos.lerp(this.desiredPos, damp);
    this.currentTarget.lerp(this.desiredTarget, damp);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);

    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, damp);
      this.camera.updateProjectionMatrix();
    }
  }

  dispose() {
    this.orbit.dispose();
  }
}
