/**
 * Procedural Web Audio API sound engine for DARK PULSE (v2.0 sound — fixed for
 * Desktop Chrome, Mobile Chrome, laptop speakers, and phone speakers).
 *
 * Fixes:
 * - Properly applies masterGain AFTER ctx.resume() resolves (fixes silent audio in Chrome)
 * - Plays an immediate subtle ignition relay chime when SOUND is enabled so you hear it's live
 * - Keeps rich mid-bass engine idle rumble audible across ALL chapters (not just Chapter 5)
 *   and tuned to 110–350 Hz harmonics so small phone & laptop speakers reproduce it clearly.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.ambientGain = null;
    this.currentRpm = 1400;
  }

  toggle() {
    if (!this.enabled) {
      this.enable(true);
    } else {
      this.disable();
    }
    return this.enabled;
  }

  enable(playConfirmChime = false) {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this._buildGraph();
    }

    // Play a 1-sample silent buffer synchronously to unlock Mobile Chrome / Safari audio
    try {
      const silentBuf = this.ctx.createBuffer(1, 1, 22050);
      const silentSrc = this.ctx.createBufferSource();
      silentSrc.buffer = silentBuf;
      silentSrc.connect(this.ctx.destination);
      silentSrc.start(0);
    } catch {
      // Already unlocked
    }

    this.enabled = true;

    const activateGain = () => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.62, now, 0.08);
      if (this.engineGain) {
        this.engineGain.gain.cancelScheduledValues(now);
        this.engineGain.gain.setTargetAtTime(0.24, now, 0.1);
      }
      if (playConfirmChime) {
        this.playIgnitionChime();
      }
    };

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(activateGain).catch(() => {});
    } else {
      activateGain();
    }

    return true;
  }

  disable() {
    this.enabled = false;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.0, now, 0.1);
  }

  _buildGraph() {
    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(ctx.destination);

    // Subtle dark studio ambience (92 Hz audible on phone/laptop speakers)
    const drone = ctx.createOscillator();
    drone.type = 'triangle';
    drone.frequency.value = 92;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 160;
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.09;
    drone.connect(droneFilter);
    droneFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    drone.start();

    // 160.3cc single-cylinder 4-stroke v2.0 synthesis with phone/laptop-audible body resonance
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 2.8;

    const speakerBody = ctx.createBiquadFilter();
    speakerBody.type = 'peaking';
    speakerBody.frequency.value = 175;
    speakerBody.Q.value = 1.4;
    speakerBody.gain.value = 6.0;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.22;

    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 46.6;

    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 70.0;

    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'sine';
    this.engineSub.frequency.value = 23.3;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(speakerBody);
    speakerBody.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineSub.start();
  }

  playIgnitionChime() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  updateEngine(rpm, throttle01, isEngineChapter) {
    this.currentRpm = rpm;
    if (!this.enabled || !this.ctx || !this.engineOsc1) return;
    if (this.ctx.state === 'suspended') return;

    const now = this.ctx.currentTime;
    // 4-stroke single cylinder firing fundamental + audible mid-bass harmonics
    const firingHz = Math.max(12, rpm / 120);
    this.engineSub.frequency.setTargetAtTime(firingHz * 2.0, now, 0.04);
    this.engineOsc1.frequency.setTargetAtTime(firingHz * 4.0, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(firingHz * 6.0, now, 0.04);

    // Exhaust filter opens up aggressively with throttle
    const cutoff = 260 + throttle01 * 1350;
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

    // Audible idle rumble in ALL chapters, stronger in Chapter 5, roaring at WOT
    const targetVol = isEngineChapter
      ? 0.30 + throttle01 * 0.52
      : 0.17 + throttle01 * 0.48;
    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
  }
}
