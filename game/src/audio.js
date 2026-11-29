// Synthesized sound: every effect is generated at runtime with WebAudio.
// No audio files, no network. All calls are guarded so the game still runs
// (and screenshots) where no audio device exists, such as headless Chrome.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ready = false;
  }

  // Call from a user gesture (Enter / first keypress). Safe to call repeatedly.
  ensure() {
    if (this.ready || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // Headless and mobile browsers often start suspended: resume on the
      // gesture that created the context, or sound stays silent.
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.ready = true;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ready || this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(amp).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  noise(dur, gain, lowpass) {
    if (!this.ready || this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const amp = this.ctx.createGain();
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      let node = src;
      if (lowpass) {
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = lowpass;
        src.connect(filt);
        node = filt;
      }
      node.connect(amp).connect(this.ctx.destination);
      src.start(t0);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  play(name) {
    if (!this.ready || this.muted) return;
    switch (name) {
      case 'hitLight':
        this.noise(0.08, 0.5, 1800);
        this.tone(180, 0.08, 'square', 0.25, 90);
        break;
      case 'hitHeavy':
        this.noise(0.16, 0.7, 900);
        this.tone(120, 0.16, 'square', 0.35, 55);
        break;
      case 'hitSuper':
        this.noise(0.3, 0.8, 700);
        this.tone(90, 0.3, 'sawtooth', 0.4, 40);
        this.tone(660, 0.12, 'sine', 0.2, 1320);
        break;
      case 'block':
        this.tone(880, 0.07, 'triangle', 0.25, 660);
        this.noise(0.05, 0.2, 4000);
        break;
      case 'armour':
        this.tone(320, 0.1, 'sawtooth', 0.2, 240);
        break;
      case 'jump':
        this.noise(0.12, 0.15, 1200);
        this.tone(300, 0.12, 'sine', 0.12, 520);
        break;
      case 'whiff':
        this.noise(0.07, 0.12, 2400);
        break;
      case 'count':
        this.tone(440, 0.12, 'sine', 0.3);
        break;
      case 'fight':
        this.tone(660, 0.1, 'sine', 0.3);
        this.tone(880, 0.22, 'sine', 0.3);
        break;
      case 'ko':
        this.tone(220, 0.5, 'sawtooth', 0.35, 55);
        this.noise(0.4, 0.5, 500);
        break;
      case 'select':
        this.tone(520, 0.08, 'triangle', 0.25, 780);
        break;
      default:
        break;
    }
  }
}
