# DARK PULSE — 2025 Bajaj Pulsar NS160 (Ebony Black)

An interactive 3D cinematic web experience built with **Three.js**, **GSAP**, **Lenis**, custom **GLSL shaders**, and **Web Audio synthesis**, featuring your exact `Pulsar_NS_160_Compressed.glb` model with non-destructive, reversible material conversion to the **2025 Ebony Black** colorway.

## Quick Start (Windows)

1. Extract this ZIP archive to any folder on your PC.
2. Double-click **`setup-and-run.bat`**.
   - First run automatically runs `npm install`, copies local Three.js Draco decoders into `public/draco/`, and downloads the CC0 Poly Haven `studio_small_09_1k.hdr` environment into `public/hdri/`.
   - Launches Vite and opens `http://localhost:5173` automatically.

### Manual CLI Start
```bash
npm install
npm run dev
```

## Key Features Implemented (v1.0)

- **Non-Destructive Material Conversion (`src/config/ns160Materials.js` & `src/scene/MaterialConverter.js`)**:
  - Preserves `public/models/Pulsar_NS_160_Compressed.glb` and all 5 embedded animation clips untouched.
  - Converts `body_material` (fuel tank, shrouds, tail cowl, belly pan) to deep automotive Ebony Black (`MeshPhysicalMaterial` with controlled clearcoat & micro-flake roughness), while isolating `polySurface2140` (right handlebar kill switch) in crimson red.
  - Converts `I60STICKER` to brushed metallic silver-grey with distinct specular reflection.
  - Tunes `body_graphics`, `body_graphics head`, and `suspension_red` (Nitrox rear spring) to rich crimson accents.
  - Differentiates matte rubber tyres (`BackTyre`, `RUBBER`), textured leather/vinyl seat (`seat` with embedded normal map), dark graphite frame (`side_frame`, `Perimeter_Metal`), satin black `alloys`, and cast-metallic `metal_engin`.
  - Includes a live **EBONY BLACK / ORIGINAL RED** A/B toggle in the top bar.
- **Component-Anchored Camera Choreography (`src/scene/ComponentAnchors.js` & `src/scene/CameraRig.js`)**:
  - Computes real world-space bounding-box anchors from the loaded GLB meshes (headlight/DRLs, 160 decal, fuel tank, engine, rear Nitrox shock, front disc).
  - Deterministic scroll timeline (`0 → 1`) supports smooth forward scroll, reverse scroll, rapid scrubbing, and resize without breaking state.
- **Custom GLSL Shaders (`src/shaders/`)**:
  - Grounded studio asphalt/concrete floor with contact shadow, headlight light pool, and throttle resonance ripple.
  - Lusion-inspired liquid-metal cyclorama backdrop and cursor-reactive aerodynamic particle field.
- **Intel Iris Xe Performance Engineering (`src/utils/QualityManager.js`)**:
  - Detects integrated GPUs (`Intel` / `Iris` / `UHD`) and automatically calibrates DPR (`<= 1.5`), shadow map size, and particle count to target smooth ~60 FPS.
  - Manual quality switcher (`AUTO` / `HIGH` / `BALANCED`) in the top bar.

## Controls

- **Scroll** — Drive the 6-chapter cinematic journey (Awakening → Ignition → Form → Mechanical → Pulse Field → Garage).
- **Chapter Rail (Right Edge)** — Jump smoothly to any chapter.
- **Spacebar / Hold Button (Chapter 5)** — Rev the 160.3cc virtual throttle (with optional Web Audio exhaust synthesis).
- **Drag / Scroll in Chapter 6 (Garage)** — Unrestricted 360° orbit and zoom, camera presets, studio lighting presets, DRL toggle, and GLB FX clip toggle.

## Asset & Licensing Notes

- `public/models/Pulsar_NS_160_Compressed.glb` — User-provided model; verify rights before public commercial deployment.
- `studio_small_09_1k.hdr` — Poly Haven CC0 1.0 Public Domain (`https://polyhaven.com/a/studio_small_09`).
- Fonts — Google Fonts (`Syne`, `Inter`, `JetBrains Mono`, SIL Open Font License).
