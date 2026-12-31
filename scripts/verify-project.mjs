/**
 * Automated regression & structural verification script (v2.0).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const requiredFiles = [
  'package.json',
  'vite.config.js',
  'index.html',
  'setup-and-run.bat',
  'README.md',
  'public/models/Pulsar_NS_160_Compressed.glb',
  'scripts/setup-assets.mjs',
  'src/main.js',
  'src/config/ns160Materials.js',
  'src/scene/MaterialConverter.js',
  'src/scene/NumberPlateBuilder.js',
  'src/scene/ComponentAnchors.js',
  'src/scene/StudioEnvironment.js',
  'src/scene/CameraRig.js',
  'src/shaders/StudioFloor.js',
  'src/shaders/PulseField.js',
  'src/audio/SoundEngine.js',
  'src/ui/CalloutOverlay.js',
  'src/utils/QualityManager.js',
  'src/styles/main.css'
];

let failed = false;

console.log('=== DARK PULSE NS160 v2.0 — Structural Verification ===');
for (const rel of requiredFiles) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    console.error(`[FAIL] Missing file: ${rel}`);
    failed = true;
  }
}

const glbPath = path.join(root, 'public/models/Pulsar_NS_160_Compressed.glb');
if (fs.existsSync(glbPath)) {
  const buf = fs.readFileSync(glbPath).subarray(0, 12);
  const magic = buf.toString('utf8', 0, 4);
  const version = buf.readUInt32LE(4);
  if (magic !== 'glTF' || version !== 2) {
    console.error(`[FAIL] Invalid GLB header: magic=${magic}, version=${version}`);
    failed = true;
  } else {
    console.log(`[OK] GLB header verified (glTF v2, ${fs.statSync(glbPath).size} bytes).`);
  }
}

const jsFiles = requiredFiles.filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
for (const rel of jsFiles) {
  const full = path.join(root, rel);
  try {
    execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
  } catch (err) {
    console.error(`[FAIL] Syntax error in ${rel}:\n${err.stderr?.toString() || err.message}`);
    failed = true;
  }
}
console.log(`[OK] Syntax verified across ${jsFiles.length} JS/MJS modules.`);

const plateCode = fs.readFileSync(path.join(root, 'src/scene/NumberPlateBuilder.js'), 'utf8');
if (!plateCode.includes('AP 40') || !plateCode.includes('LM 5921')) {
  console.error('[FAIL] Registration number AP 40 LM 5921 missing from NumberPlateBuilder.js');
  failed = true;
} else {
  console.log('[OK] HSRP plate AP 40 LM 5921 verified in NumberPlateBuilder.js.');
}

if (failed) process.exit(1);
console.log('[PASS] All v2.0 automated checks succeeded.');
