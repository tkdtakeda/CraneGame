/**
 * Synthesised sound effects via Web Audio (no audio files needed, so the
 * game works offline from file://). The context starts on first user input.
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.motor = null;
    const unlock = () => {
      this.ensure();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) this.motorOff();
  }

  tone({ freq = 440, type = 'sine', dur = 0.15, gain = 0.4, slideTo, delay = 0 }) {
    if (!this.enabled || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Continuous gantry/winch hum. */
  motorOn(pitch = 1) {
    if (!this.enabled || !this.ensure()) return;
    if (!this.motor) {
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      lfo.frequency.value = 18;
      lfoGain.gain.value = 6;
      lfo.connect(lfoGain).connect(osc.frequency);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;
      g.gain.value = 0.0001;
      osc.connect(filter).connect(g).connect(this.master);
      osc.start();
      lfo.start();
      this.motor = { osc, lfo, g };
    }
    this.motor.osc.frequency.setTargetAtTime(90 * pitch, this.ctx.currentTime, 0.05);
    this.motor.g.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.05);
  }

  motorOff() {
    if (this.motor && this.ctx) this.motor.g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
  }

  start() { this.tone({ freq: 660, type: 'square', dur: 0.08, gain: 0.15 }); this.tone({ freq: 990, type: 'square', dur: 0.1, gain: 0.15, delay: 0.09 }); }
  drop() { this.tone({ freq: 500, type: 'triangle', dur: 0.25, gain: 0.2, slideTo: 250 }); }
  clunk() { this.tone({ freq: 140, type: 'square', dur: 0.09, gain: 0.25, slideTo: 70 }); }
  tick() { this.tone({ freq: 1200, type: 'square', dur: 0.04, gain: 0.08 }); }
  click() { this.tone({ freq: 880, type: 'sine', dur: 0.05, gain: 0.1 }); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.22, gain: 0.3, delay: i * 0.11 }));
  }
}
