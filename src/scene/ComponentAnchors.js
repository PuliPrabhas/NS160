import * as THREE from 'three';
import { HIDDEN_VFX_MATERIALS } from '../config/ns160Materials.js';

/**
 * Computes true world-space anchors directly from the loaded Pulsar NS160 GLB meshes,
 * including both front and rear AP 40 LM 5921 number plates.
 */
export function computeComponentAnchors(modelRoot) {
  modelRoot.updateMatrixWorld(true);

  const buckets = {
    overall: new THREE.Box3(),
    headlight: new THREE.Box3(),
    decal160Right: new THREE.Box3(),
    tank: new THREE.Box3(),
    engine: new THREE.Box3(),
    rearShock: new THREE.Box3(),
    frontBrake: new THREE.Box3(),
    display: new THREE.Box3(),
    rearTail: new THREE.Box3(),
    rearPlate: new THREE.Box3(),
    frontPlate: new THREE.Box3()
  };

  const tempBox = new THREE.Box3();

  modelRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const matName = (obj.material.name || '').replace(/_(ebony|front_hsrp|rear_hsrp)$/, '');
    if (HIDDEN_VFX_MATERIALS.has(matName)) return;

    tempBox.setFromObject(obj);
    if (tempBox.isEmpty()) return;

    buckets.overall.union(tempBox);

    if (matName === 'Headlamp_On' || matName === 'headlamp' || matName === 'Headlight_Mesh') {
      buckets.headlight.union(tempBox);
    }
    if (matName === 'I60STICKER' && obj.name === 'polySurface6135') {
      buckets.decal160Right.union(tempBox);
    }
    if (matName === 'body_material' && (obj.name === 'polySurface864.003' || obj.name === 'polySurface5856')) {
      buckets.tank.union(tempBox);
    }
    if (matName === 'metal_engin' || matName === 'side_frame') {
      buckets.engine.union(tempBox);
    }
    if (matName === 'suspension_red') {
      buckets.rearShock.union(tempBox);
    }
    if (matName === 'disk' && tempBox.getCenter(new THREE.Vector3()).z > 0.1) {
      buckets.frontBrake.union(tempBox);
    }
    if (matName === 'Display') {
      buckets.display.union(tempBox);
    }
    if (matName === 'body_material' && obj.name === 'polySurface5428') {
      buckets.rearTail.union(tempBox);
    }
    if (obj.name === 'polySurface2160') {
      buckets.rearPlate.union(tempBox);
    }
    if (obj.name === 'Plane.009') {
      buckets.frontPlate.union(tempBox);
    }
  });

  const centerOf = (box, fallback) => {
    if (box.isEmpty()) return fallback.clone();
    return box.getCenter(new THREE.Vector3());
  };

  const overallCenter = centerOf(buckets.overall, new THREE.Vector3(0, 0.53, -0.1));
  const overallSize = buckets.overall.isEmpty()
    ? new THREE.Vector3(0.78, 1.06, 1.67)
    : buckets.overall.getSize(new THREE.Vector3());

  return {
    overallCenter,
    overallSize,
    groundY: buckets.overall.isEmpty() ? 0 : buckets.overall.min.y,
    headlight: centerOf(buckets.headlight, new THREE.Vector3(0.0, 0.72, 0.38)),
    decal160Right: centerOf(buckets.decal160Right, new THREE.Vector3(0.16, 0.61, 0.14)),
    tank: centerOf(buckets.tank, new THREE.Vector3(0.0, 0.70, 0.05)),
    engine: centerOf(buckets.engine, new THREE.Vector3(0.0, 0.44, -0.05)),
    rearShock: centerOf(buckets.rearShock, new THREE.Vector3(0.0, 0.45, -0.33)),
    frontBrake: centerOf(buckets.frontBrake, new THREE.Vector3(-0.06, 0.27, 0.41)),
    display: centerOf(buckets.display, new THREE.Vector3(0.01, 0.83, 0.26)),
    rearTail: centerOf(buckets.rearTail, new THREE.Vector3(0.0, 0.66, -0.62)),
    rearPlate: centerOf(buckets.rearPlate, new THREE.Vector3(-0.005, 0.577, -0.911)),
    frontPlate: centerOf(buckets.frontPlate, new THREE.Vector3(0.001, 0.623, 0.451))
  };
}
