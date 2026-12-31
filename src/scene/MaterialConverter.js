import * as THREE from 'three';
import {
  EBONY_BLACK_OVERRIDES,
  HIDDEN_PLATE_PLACEHOLDER_NODES,
  HIDDEN_VFX_MATERIALS,
  MESH_MATERIAL_EXCEPTIONS
} from '../config/ns160Materials.js';
import { NumberPlateBuilder } from './NumberPlateBuilder.js';

function createPaintMicroFlakeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  let seed = 1602025;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967295;
  };

  for (let i = 0; i < data.length; i += 4) {
    const base = 64 + Math.floor((rand() - 0.5) * 18);
    const sparkle = rand() > 0.965 ? -18 : 0;
    const v = Math.max(36, Math.min(92, base + sparkle));
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Non-destructive, reversible material converter for Pulsar_NS_160_Compressed.glb.
 * Hides the overlapping showroom 'Pulsar' 3D text on both number plates in Ebony mode
 * so the HSRP 'AP 40 LM 5921' plate renders cleanly with zero overlap.
 */
export class MaterialConverter {
  constructor() {
    this.microFlakeTex = createPaintMicroFlakeTexture();
    this.plateBuilder = new NumberPlateBuilder();
    this.meshRecords = [];
    this.drlMaterials = {
      headlampOn: [],
      headlamp: [],
      lightGlow: [],
      display: [],
      redGlass: []
    };
    this.mode = 'ebony';
    this.vfxVisible = false;
    this.drlLevel = 0;
  }

  applyToModel(root) {
    const convertedCache = new Map();

    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;

      obj.castShadow = true;
      obj.receiveShadow = true;

      const origMat = obj.material;
      const matName = origMat.name || '';
      const nodeName = obj.name || '';

      const isVfx = HIDDEN_VFX_MATERIALS.has(matName);
      const isPlatePlaceholder = HIDDEN_PLATE_PLACEHOLDER_NODES.has(nodeName);

      if (isVfx) {
        obj.visible = this.vfxVisible;
        obj.castShadow = false;
        obj.receiveShadow = false;
      }

      if (isPlatePlaceholder) {
        // Hide 3D "Pulsar" showroom text sitting on top of the front & rear number plates
        obj.visible = false;
        obj.castShadow = false;
      }

      let ebonyMat = null;
      if (matName === 'number_plate') {
        ebonyMat = this.plateBuilder.applyToPlateMesh(obj);
      } else if (MESH_MATERIAL_EXCEPTIONS[nodeName]) {
        ebonyMat = this._buildMaterial(origMat, MESH_MATERIAL_EXCEPTIONS[nodeName]);
      } else if (EBONY_BLACK_OVERRIDES[matName]) {
        const cacheKey = `${matName}_${origMat.uuid}`;
        if (convertedCache.has(cacheKey)) {
          ebonyMat = convertedCache.get(cacheKey);
        } else {
          ebonyMat = this._buildMaterial(origMat, EBONY_BLACK_OVERRIDES[matName]);
          convertedCache.set(cacheKey, ebonyMat);
        }
      } else {
        ebonyMat = origMat.clone();
        if ('envMapIntensity' in ebonyMat) {
          ebonyMat.envMapIntensity = 0.9;
        }
      }

      if (matName === 'light_glow') {
        ebonyMat.transparent = true;
        ebonyMat.depthWrite = false;
        ebonyMat.blending = THREE.AdditiveBlending;
        ebonyMat.opacity = 0.0;
        ebonyMat.emissive = new THREE.Color(0xdbeafe);
        ebonyMat.emissiveIntensity = 0.0;
        obj.castShadow = false;
        obj.receiveShadow = false;
        this.drlMaterials.lightGlow.push(ebonyMat);
      } else if (matName === 'Headlamp_On') {
        ebonyMat.emissive = new THREE.Color(0xeef6ff);
        ebonyMat.emissiveIntensity = 0.0;
        this.drlMaterials.headlampOn.push(ebonyMat);
      } else if (matName === 'headlamp') {
        ebonyMat.emissive = new THREE.Color(0xdcebff);
        ebonyMat.emissiveMap = ebonyMat.map || null;
        ebonyMat.emissiveIntensity = 0.0;
        this.drlMaterials.headlamp.push(ebonyMat);
      } else if (matName === 'Display') {
        ebonyMat.emissive = new THREE.Color(0x7cc4ff);
        ebonyMat.emissiveMap = ebonyMat.map || null;
        ebonyMat.emissiveIntensity = 0.0;
        this.drlMaterials.display.push(ebonyMat);
      } else if (matName === 'RedGlass') {
        ebonyMat.emissive = new THREE.Color(0xdc1422);
        ebonyMat.emissiveIntensity = 0.0;
        this.drlMaterials.redGlass.push(ebonyMat);
      }

      this.meshRecords.push({
        mesh: obj,
        originalMaterial: origMat,
        ebonyMaterial: ebonyMat,
        isVfx,
        isPlatePlaceholder
      });

      obj.material = ebonyMat;
    });

    this.setIgnitionIntensity(0.0);
  }

  _buildMaterial(origMat, spec) {
    const baseProps = {
      name: `${origMat.name}_ebony`,
      map: origMat.map || null,
      normalMap: origMat.normalMap || null,
      roughnessMap: origMat.roughnessMap || null,
      metalnessMap: origMat.metalnessMap || null,
      aoMap: origMat.aoMap || null,
      alphaMap: origMat.alphaMap || null,
      side: origMat.side,
      transparent: spec.transparent !== undefined ? spec.transparent : origMat.transparent,
      opacity: spec.opacity !== undefined ? spec.opacity : origMat.opacity,
      depthWrite: spec.depthWrite !== undefined ? spec.depthWrite : origMat.depthWrite
    };

    const mat = spec.physical
      ? new THREE.MeshPhysicalMaterial(baseProps)
      : new THREE.MeshStandardMaterial(baseProps);

    if (spec.color !== undefined) {
      mat.color.setHex(spec.color);
    } else if (origMat.color) {
      mat.color.copy(origMat.color);
    }

    if (spec.metalness !== undefined) mat.metalness = spec.metalness;
    if (spec.roughness !== undefined) mat.roughness = spec.roughness;
    if (spec.envMapIntensity !== undefined) mat.envMapIntensity = spec.envMapIntensity;

    if (spec.normalScale !== undefined && mat.normalMap) {
      mat.normalScale.set(spec.normalScale, spec.normalScale);
    }

    if (spec.physical) {
      if (spec.clearcoat !== undefined) mat.clearcoat = spec.clearcoat;
      if (spec.clearcoatRoughness !== undefined) mat.clearcoatRoughness = spec.clearcoatRoughness;
      if (spec.ior !== undefined) mat.ior = spec.ior;
      if (spec.reflectivity !== undefined) mat.reflectivity = spec.reflectivity;
    }

    if (spec.useMicroFlake && !mat.roughnessMap) {
      mat.roughnessMap = this.microFlakeTex;
    }

    mat.needsUpdate = true;
    return mat;
  }

  setIgnitionIntensity(level) {
    const t = THREE.MathUtils.clamp(level, 0, 1);
    this.drlLevel = t;

    for (const m of this.drlMaterials.headlampOn) {
      m.emissiveIntensity = t * 1.5;
    }
    for (const m of this.drlMaterials.headlamp) {
      m.emissiveIntensity = t * 1.3;
    }
    for (const m of this.drlMaterials.lightGlow) {
      m.opacity = t * 0.14;
      m.emissiveIntensity = t * 0.65;
    }
    for (const m of this.drlMaterials.display) {
      m.emissiveIntensity = t * 0.88;
    }
    for (const m of this.drlMaterials.redGlass) {
      m.emissiveIntensity = t * 0.82;
    }
  }

  setMode(mode) {
    this.mode = mode === 'original' ? 'original' : 'ebony';
    for (const rec of this.meshRecords) {
      rec.mesh.material = this.mode === 'original' ? rec.originalMaterial : rec.ebonyMaterial;
      if (rec.isPlatePlaceholder) {
        rec.mesh.visible = this.mode === 'original';
      }
    }
    if (this.mode === 'ebony') {
      this.setIgnitionIntensity(this.drlLevel);
    }
    return this.mode;
  }

  toggleMode() {
    return this.setMode(this.mode === 'ebony' ? 'original' : 'ebony');
  }

  setVfxVisible(visible) {
    this.vfxVisible = Boolean(visible);
    for (const rec of this.meshRecords) {
      if (rec.isVfx) {
        rec.mesh.visible = this.vfxVisible;
      }
    }
    return this.vfxVisible;
  }

  dispose() {
    this.microFlakeTex.dispose();
    this.plateBuilder.dispose();
    const disposed = new Set();
    for (const rec of this.meshRecords) {
      if (rec.ebonyMaterial && !disposed.has(rec.ebonyMaterial)) {
        rec.ebonyMaterial.dispose();
        disposed.add(rec.ebonyMaterial);
      }
    }
  }
}
