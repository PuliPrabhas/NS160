/**
 * Automated post-install asset setup:
 * 1. Copies Three.js local Draco decoders into public/draco/ (zero CDN dependency).
 * 2. Downloads a verified CC0 photographic studio HDRI from Poly Haven into public/hdri/
 *    (falls back gracefully to the built-in procedural studio light-box if offline).
 */
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function copyDracoDecoders() {
  const srcDir = path.join(rootDir, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');
  const destDir = path.join(rootDir, 'public', 'draco');

  if (!fs.existsSync(srcDir)) {
    console.warn('[setup] Three.js Draco decoder directory not found yet. Run npm install first.');
    return;
  }

  fs.mkdirSync(destDir, { recursive: true });
  const files = ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'];
  let copied = 0;

  for (const file of files) {
    const src = path.join(srcDir, file);
    const dest = path.join(destDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      copied++;
    }
  }
  console.log(`[setup] Copied ${copied}/${files.length} local Draco decoder files to public/draco/.`);
}

function downloadFile(url, destPath, redirectsLeft = 4) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 15000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
        res.resume();
        return resolve(downloadFile(res.headers.location, destPath, redirectsLeft - 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      const tempPath = `${destPath}.tmp`;
      const stream = fs.createWriteStream(tempPath);
      res.pipe(stream);
      stream.on('finish', () => {
        stream.close(() => {
          fs.renameSync(tempPath, destPath);
          resolve(true);
        });
      });
      stream.on('error', (err) => {
        fs.rmSync(tempPath, { force: true });
        reject(err);
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', reject);
  });
}

async function fetchPolyHavenHDRI() {
  const hdriDir = path.join(rootDir, 'public', 'hdri');
  fs.mkdirSync(hdriDir, { recursive: true });

  // Verified CC0 Poly Haven automotive-friendly studio HDRI (1K is ~1.5MB, fast on Iris Xe)
  const targetFile = path.join(hdriDir, 'studio_small_09_1k.hdr');
  if (fs.existsSync(targetFile) && fs.statSync(targetFile).size > 100_000) {
    console.log('[setup] Photographic HDRI already present: public/hdri/studio_small_09_1k.hdr');
    return;
  }

  const url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_09_1k.hdr';
  console.log('[setup] Downloading CC0 Poly Haven studio HDRI (studio_small_09_1k.hdr)...');
  try {
    await downloadFile(url, targetFile);
    const sizeKB = Math.round(fs.statSync(targetFile).size / 1024);
    console.log(`[setup] Downloaded studio_small_09_1k.hdr (${sizeKB} KB, CC0 License).`);
  } catch (err) {
    console.warn(`[setup] Could not download Poly Haven HDRI (${err.message}).`);
    console.warn('[setup] App will automatically use the built-in procedural automotive studio PMREM environment.');
  }
}

async function main() {
  copyDracoDecoders();
  await fetchPolyHavenHDRI();
}

main();
