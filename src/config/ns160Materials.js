/**
 * Material conversion specification for Pulsar_NS_160_Compressed.glb
 * Converts the original Racing Red GLB into the 2025 Bajaj Pulsar NS160 Ebony Black.
 */

export const HIDDEN_VFX_MATERIALS = new Set([
  'FRONT_SUSPENSION_GRAPHICS_01.001',
  'Disk_Blue.001',
  'Center_Suspension_ring'
]);

/**
 * 3D showroom "Pulsar" placeholder lettering meshes sitting directly on top of the
 * front ('Plane.009') and rear ('polySurface2160') number plates.
 * Hidden in Ebony Black mode so the HSRP 'AP 40 LM 5921' plate renders cleanly,
 * and restored when toggling back to the Original Red GLB.
 */
export const HIDDEN_PLATE_PLACEHOLDER_NODES = new Set([
  'polySurface1771', // Front plate 3D "Pulsar" text
  'polySurface2161'  // Rear plate 3D "Pulsar" text
]);

export const MESH_MATERIAL_EXCEPTIONS = {
  // Right handlebar red engine kill switch (shares body_material in GLB)
  polySurface2140: {
    physical: true,
    color: 0xa8121b,
    metalness: 0.05,
    roughness: 0.36,
    clearcoat: 0.25,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.9
  }
};

export const EBONY_BLACK_OVERRIDES = {
  body_material: {
    physical: true,
    useMicroFlake: true,
    color: 0x090a0d,
    metalness: 0.14,
    roughness: 0.26,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    ior: 1.52,
    reflectivity: 0.55,
    envMapIntensity: 1.05
  },
  body_graphics: {
    physical: true,
    color: 0xb8111c,
    metalness: 0.18,
    roughness: 0.25,
    clearcoat: 0.48,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.05
  },
  'body_graphics head': {
    physical: true,
    color: 0xb8111c,
    metalness: 0.18,
    roughness: 0.26,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.05
  },
  I60STICKER: {
    physical: true,
    color: 0xcfd5dd,
    metalness: 0.82,
    roughness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.15,
    transparent: false,
    opacity: 1.0,
    envMapIntensity: 1.35
  },
  'BODY GRAPHICS GREY': {
    physical: true,
    color: 0x737984,
    metalness: 0.58,
    roughness: 0.28,
    clearcoat: 0.22,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.15
  },
  'mudgaurd graphic': {
    physical: true,
    color: 0x9e121b,
    metalness: 0.24,
    roughness: 0.3,
    clearcoat: 0.3,
    envMapIntensity: 1.0
  },
  suspension_red: {
    physical: true,
    color: 0xc4141f,
    metalness: 0.16,
    roughness: 0.3,
    clearcoat: 0.32,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.05
  },
  side_frame: {
    physical: true,
    color: 0x2a2e36,
    metalness: 0.66,
    roughness: 0.36,
    clearcoat: 0.1,
    envMapIntensity: 1.05
  },
  Perimeter_Metal: {
    physical: true,
    color: 0x272b32,
    metalness: 0.64,
    roughness: 0.38,
    envMapIntensity: 1.0
  },
  alloys: {
    physical: true,
    color: 0x131519,
    metalness: 0.34,
    roughness: 0.34,
    clearcoat: 0.18,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.95
  },
  metal_engin: {
    physical: true,
    color: 0x1c1f24,
    metalness: 0.72,
    roughness: 0.42,
    envMapIntensity: 1.0
  },
  metal_hard: {
    physical: true,
    color: 0x191b20,
    metalness: 0.68,
    roughness: 0.38,
    envMapIntensity: 0.95
  },
  grey_metal_rough: {
    physical: true,
    color: 0x353942,
    metalness: 0.62,
    roughness: 0.48,
    envMapIntensity: 0.95
  },
  Black_metal: {
    physical: true,
    color: 0x17191e,
    metalness: 0.68,
    roughness: 0.36,
    envMapIntensity: 0.95
  },
  'Black_metal.002': {
    physical: true,
    color: 0x17191e,
    metalness: 0.68,
    roughness: 0.36,
    envMapIntensity: 0.95
  },
  'suspension metal': {
    physical: true,
    color: 0x1d2026,
    metalness: 0.74,
    roughness: 0.32,
    envMapIntensity: 1.1
  },
  suspension_black: {
    physical: true,
    color: 0x14161a,
    metalness: 0.58,
    roughness: 0.34,
    envMapIntensity: 1.0
  },
  suspension_chrome: {
    physical: true,
    color: 0xd0d5dc,
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.35
  },
  disk: {
    physical: true,
    color: 0x9aa0a8,
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.25
  },
  Chrome: {
    physical: true,
    color: 0xd5dae0,
    metalness: 0.95,
    roughness: 0.1,
    envMapIntensity: 1.35
  },
  chrome: {
    physical: true,
    color: 0xd5dae0,
    metalness: 0.94,
    roughness: 0.12,
    envMapIntensity: 1.3
  },
  'chrome.002': {
    physical: true,
    color: 0xd2d7de,
    metalness: 0.92,
    roughness: 0.14,
    envMapIntensity: 1.3
  },
  seat: {
    physical: false,
    color: 0x111216,
    metalness: 0.02,
    roughness: 0.82,
    normalScale: 0.9,
    envMapIntensity: 0.45
  },
  BackTyre: {
    physical: false,
    color: 0x1c1d20,
    metalness: 0.0,
    roughness: 0.88,
    normalScale: 0.95,
    envMapIntensity: 0.35
  },
  RUBBER: {
    physical: false,
    color: 0x121316,
    metalness: 0.0,
    roughness: 0.88,
    envMapIntensity: 0.35
  },
  Rubber: {
    physical: false,
    color: 0x141518,
    metalness: 0.0,
    roughness: 0.88,
    envMapIntensity: 0.35
  },
  Plastic: {
    physical: false,
    color: 0x121317,
    metalness: 0.05,
    roughness: 0.48,
    envMapIntensity: 0.65
  },
  'Plastic ROUGH': {
    physical: false,
    color: 0x131418,
    metalness: 0.02,
    roughness: 0.72,
    envMapIntensity: 0.45
  },
  plastic_shine: {
    physical: true,
    color: 0x111318,
    metalness: 0.06,
    roughness: 0.28,
    clearcoat: 0.35,
    envMapIntensity: 0.85
  },
  pasted__Plastic: {
    physical: false,
    color: 0x14151a,
    metalness: 0.04,
    roughness: 0.56,
    envMapIntensity: 0.55
  },
  pasted__Black: {
    physical: true,
    color: 0x0d0e12,
    metalness: 0.12,
    roughness: 0.28,
    clearcoat: 0.4,
    envMapIntensity: 0.9
  },
  Headlamp_On: {
    physical: true,
    color: 0xcbd5e1,
    metalness: 0.45,
    roughness: 0.22,
    envMapIntensity: 1.15
  },
  headlamp: {
    physical: false,
    metalness: 0.28,
    roughness: 0.24,
    envMapIntensity: 1.1
  },
  glass: {
    physical: true,
    color: 0xdbe6f0,
    metalness: 0.05,
    roughness: 0.06,
    clearcoat: 0.8,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    envMapIntensity: 1.35
  },
  BlackGlass: {
    physical: true,
    color: 0x0b0c10,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.62,
    envMapIntensity: 1.25
  },
  RedGlass: {
    physical: true,
    color: 0xb01018,
    metalness: 0.08,
    roughness: 0.1,
    clearcoat: 0.7,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.1
  }
};
