import * as THREE from 'three';

/**
 * Generates realistic 3D-EMB0SSED Indian HSRP (High Security Registration Plate)
 * PBR maps (Albedo + Sobel Tangent-Space Normal Map + Per-Pixel Roughness Map)
 * matched to the EXACT physical aspect ratios of the NS160 GLB plates:
 * - Front plate ('Plane.009'): 0.2719m x 0.0464m (5.86:1) -> 1172 x 200 px
 * - Rear plate  ('polySurface2160'): 0.1713m x 0.0788m (2.17:1) -> 868 x 400 px
 */

const PLATE_LINE_1 = 'AP 40';
const PLATE_LINE_2 = 'LM 5921';
const PLATE_FULL = `${PLATE_LINE_1} ${PLATE_LINE_2}`;

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitTextFontSize(ctx, text, maxWidth, startSize, fontFamily) {
  let size = startSize;
  while (size > 20) {
    ctx.font = `800 ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return size;
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB Normal Map
 * using a 3x3 Sobel kernel so embossed HSRP letters & borders catch 3D directional
 * studio light with crisp beveled edges.
 */
function buildSobelNormalTexture(heightCanvas, strength = 4.2) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d');
  const outImg = nCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    return src[(cy * w + cx) * 4] / 255.0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
      const dy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);

      let nx = -dx * strength;
      let ny = dy * strength; // Flip Y for Three.js OpenGL normal convention
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1.0;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(outImg, 0, 0);
  const normalTex = new THREE.CanvasTexture(normalCanvas);
  normalTex.colorSpace = THREE.NoColorSpace;
  normalTex.anisotropy = 8;
  normalTex.needsUpdate = true;
  return normalTex;
}

function drawHsrpMaps({ width, height, twoLine }) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d');

  // Heightmap canvas (blurred slightly to produce smooth 3D stamped bevel shoulders)
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = width;
  heightCanvas.height = height;
  const hctx = heightCanvas.getContext('2d');

  // Roughness map canvas (satin aluminum ~0.42 vs glossy embossed black letters ~0.16)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext('2d');

  // 1. Base brushed reflective aluminum plate
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#d8dde5');
  bgGrad.addColorStop(0.45, '#e8ecf2');
  bgGrad.addColorStop(1, '#c8cfd9');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.025)';
  for (let y = 0; y < height; y += 3) {
    ctx.fillRect(0, y, width, 1);
  }

  hctx.fillStyle = '#000000';
  hctx.fillRect(0, 0, width, height);

  rctx.fillStyle = '#6e6e6e'; // ~0.43 satin aluminum roughness
  rctx.fillRect(0, 0, width, height);

  // 2. Outer 3D stamped black HSRP border
  const pad = Math.round(height * 0.075);
  const borderW = Math.max(5, Math.round(height * 0.034));
  const radius = Math.round(height * 0.075);

  // Soft pressed drop-shadow under outer border
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = Math.round(height * 0.024);
  ctx.shadowOffsetX = Math.round(height * 0.010);
  ctx.shadowOffsetY = Math.round(height * 0.014);
  roundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, radius);
  ctx.strokeStyle = '#14161b';
  ctx.lineWidth = borderW;
  ctx.stroke();
  ctx.restore();

  // Height & glossy roughness for raised border
  hctx.save();
  hctx.filter = `blur(${Math.max(1.5, height * 0.008).toFixed(1)}px)`;
  roundedRect(hctx, pad, pad, width - pad * 2, height - pad * 2, radius);
  hctx.strokeStyle = '#e0e0e0';
  hctx.lineWidth = borderW + 3;
  hctx.stroke();
  hctx.restore();

  roundedRect(rctx, pad, pad, width - pad * 2, height - pad * 2, radius);
  rctx.strokeStyle = '#282828';
  rctx.lineWidth = borderW;
  rctx.stroke();

  // 3. Authentic left blue HSRP 'IND' band + hologram
  const innerX = pad + borderW * 0.65;
  const innerY = pad + borderW * 0.65;
  const innerW = width - innerX * 2;
  const innerH = height - innerY * 2;
  const bandW = Math.round(twoLine ? width * 0.115 : width * 0.072);

  ctx.save();
  roundedRect(ctx, innerX, innerY, innerW, innerH, Math.max(2, radius - 3));
  ctx.clip();

  ctx.fillStyle = '#103b9a';
  ctx.fillRect(innerX, innerY, bandW, innerH);

  // Ashoka Chakra hologram
  const holoX = innerX + bandW * 0.5;
  const holoY = innerY + innerH * 0.34;
  const holoR = Math.min(bandW * 0.25, innerH * 0.14);
  const holoGrad = ctx.createRadialGradient(holoX, holoY, 1, holoX, holoY, holoR);
  holoGrad.addColorStop(0, '#ffffff');
  holoGrad.addColorStop(0.55, '#9ec5ff');
  holoGrad.addColorStop(1, '#3b6fd8');
  ctx.fillStyle = holoGrad;
  ctx.beginPath();
  ctx.arc(holoX, holoY, holoR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f5f8ff';
  ctx.font = `700 ${Math.round(bandW * 0.34)}px "Inter", "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IND', holoX, innerY + innerH * 0.72);
  ctx.restore();

  // 4. 3D Stamped & Embossed Registration Characters: AP 40 LM 5921
  const textAreaLeft = innerX + bandW + Math.round(width * 0.032);
  const textAreaRight = width - innerX - Math.round(width * 0.036);
  const maxTextW = textAreaRight - textAreaLeft;
  const textCenterX = (textAreaLeft + textAreaRight) * 0.5;

  const fontFamily = '"Inter", "Segoe UI", "Roboto", Arial, sans-serif';

  const drawEmbossedText = (text, cx, cy, fontSize) => {
    const fontStr = `800 ${fontSize}px ${fontFamily}`;

    // A) Heightmap: smooth beveled dome per character stroke
    hctx.save();
    hctx.font = fontStr;
    hctx.textAlign = 'center';
    hctx.textBaseline = 'middle';
    hctx.filter = `blur(${Math.max(2.0, height * 0.011).toFixed(1)}px)`;
    hctx.fillStyle = '#ffffff';
    hctx.fillText(text, cx, cy);
    hctx.restore();

    // B) Roughness: raised black hot-stamped foil is glossier than aluminum sheet
    rctx.save();
    rctx.font = fontStr;
    rctx.textAlign = 'center';
    rctx.textBaseline = 'middle';
    rctx.fillStyle = '#242424'; // ~0.14 glossy black stamped foil
    rctx.fillText(text, cx, cy);
    rctx.restore();

    // C) Albedo with realistic 3D bevel highlight (top-left) + ambient occlusion drop shadow (bottom-right)
    ctx.save();
    ctx.font = fontStr;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp aluminum rim highlight on upper-left shoulder of raised emboss
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillText(text, cx - Math.max(1.5, height * 0.006), cy - Math.max(1.5, height * 0.007));

    // Pressed 3D drop shadow on lower-right side
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = Math.max(3, height * 0.018);
    ctx.shadowOffsetX = Math.max(2, height * 0.009);
    ctx.shadowOffsetY = Math.max(2.5, height * 0.013);
    ctx.fillStyle = '#0d0f14';
    ctx.fillText(text, cx, cy);
    ctx.restore();
  };

  if (twoLine) {
    const size1 = fitTextFontSize(ctx, PLATE_LINE_1, maxTextW * 0.88, Math.round(height * 0.36), fontFamily);
    const size2 = fitTextFontSize(ctx, PLATE_LINE_2, maxTextW * 0.94, Math.round(height * 0.36), fontFamily);
    const finalSize = Math.min(size1, size2);
    drawEmbossedText(PLATE_LINE_1, textCenterX, innerY + innerH * 0.30, finalSize);
    drawEmbossedText(PLATE_LINE_2, textCenterX, innerY + innerH * 0.73, finalSize);
  } else {
    const finalSize = fitTextFontSize(ctx, PLATE_FULL, maxTextW * 0.94, Math.round(height * 0.58), fontFamily);
    drawEmbossedText(PLATE_FULL, textCenterX, innerY + innerH * 0.53, finalSize);
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 8;
  colorTex.needsUpdate = true;

  const normalTex = buildSobelNormalTexture(heightCanvas, 4.8);

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.colorSpace = THREE.NoColorSpace;
  roughTex.anisotropy = 4;
  roughTex.needsUpdate = true;

  return { colorTex, normalTex, roughTex };
}

function applyPlanarPlateUVs(mesh, isRear) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  if (!pos) return;

  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const minX = box.min.x;
  const maxX = box.max.x;
  const minY = box.min.y;
  const maxY = box.max.y;
  const spanX = Math.max(0.0001, maxX - minX);
  const spanY = Math.max(0.0001, maxY - minY);

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const rawU = (x - minX) / spanX;
    const u = isRear ? 1.0 - rawU : rawU;
    const v = (y - minY) / spanY;
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.attributes.uv.needsUpdate = true;
}

export class NumberPlateBuilder {
  constructor() {
    this.frontMaps = drawHsrpMaps({ width: 1172, height: 200, twoLine: false });
    this.rearMaps = drawHsrpMaps({ width: 868, height: 400, twoLine: true });

    this.frontMaterial = new THREE.MeshPhysicalMaterial({
      name: 'number_plate_front_hsrp',
      map: this.frontMaps.colorTex,
      normalMap: this.frontMaps.normalTex,
      normalScale: new THREE.Vector2(2.4, 2.4),
      roughnessMap: this.frontMaps.roughTex,
      metalness: 0.26,
      roughness: 1.0,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.95
    });

    this.rearMaterial = new THREE.MeshPhysicalMaterial({
      name: 'number_plate_rear_hsrp',
      map: this.rearMaps.colorTex,
      normalMap: this.rearMaps.normalTex,
      normalScale: new THREE.Vector2(2.6, 2.6),
      roughnessMap: this.rearMaps.roughTex,
      metalness: 0.26,
      roughness: 1.0,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.95
    });
  }

  applyToPlateMesh(mesh) {
    mesh.geometry.computeBoundingBox();
    const center = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    const isRear = mesh.name === 'polySurface2160' || center.z < 0;

    applyPlanarPlateUVs(mesh, isRear);
    return isRear ? this.rearMaterial : this.frontMaterial;
  }

  dispose() {
    this.frontMaps.colorTex.dispose();
    this.frontMaps.normalTex.dispose();
    this.frontMaps.roughTex.dispose();
    this.rearMaps.colorTex.dispose();
    this.rearMaps.normalTex.dispose();
    this.rearMaps.roughTex.dispose();
    this.frontMaterial.dispose();
    this.rearMaterial.dispose();
  }
}
