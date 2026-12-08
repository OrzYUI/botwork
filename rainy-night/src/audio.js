/* ============================================================
   Rainy Night Store — procedural soundscape
   No external samples. Everything is synthesized in the browser.
   ============================================================ */

const VOICE_PITCH = {
  '美咲': 196,
  '小春': 294,
  '佐藤': 139,
  '千代': 233
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientBus = null;
    this.sfxBus = null;
    this.rainGain = null;
    this.duckGain = null;
    this.noiseBuf = null;
    this.rainSources = [];
    this.started = false;
    this.muted = false;
    this.rainLevel = 0;
    this.lastVoice = 0;
    this.dropletTimer = null;
  }

  get ready() {
    return !!this.ctx;
  }

  async init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        try { await this.ctx.resume(); } catch (e) { /* silent */ }
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 16;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.28;
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this.ambientBus = ctx.createGain();
      this.ambientBus.gain.value = 0.85;
      this.ambientBus.connect(this.master);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.8;
      this.sfxBus.connect(this.master);

      this.duckGain = ctx.createGain();
      this.duckGain.gain.value = 1;
      this.duckGain.connect(this.ambientBus);
      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainGain.connect(this.duckGain);

      this.noiseBuf = this.makeNoise(2, 'white');
      this.buildRain();
      if (ctx.state === 'suspended') await ctx.resume();
    } catch (e) {
      this.ctx = null;
    }
  }

  makeNoise(seconds, kind = 'white') {
    const ctx = this.ctx;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let low = 0;
      let lower = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        let value;
        if (kind === 'brown') {
          low = (low + 0.022 * white) / 1.022;
          value = low * 4.2;
        } else if (kind === 'pink') {
          low = 0.985 * low + 0.015 * white;
          lower = 0.9 * lower + low * 0.1;
          value = lower * 4.0 + white * 0.16;
        } else {
          value = white * 0.52;
        }
        data[i] = Math.max(-1, Math.min(1, value));
      }
    }
    return buffer;
  }

  buildRain() {
    if (!this.ctx) return;
    const ctx = this.ctx;

    const addLayer = (buffer, filterType, frequency, q, gain, pan = 0) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      src.connect(filter).connect(g);
      if (panner) {
        panner.pan.value = pan;
        g.connect(panner).connect(this.rainGain);
      } else {
        g.connect(this.rainGain);
      }
      src.start(0, Math.random() * 2);
      this.rainSources.push(src);
    };

    const hiss = this.makeNoise(6, 'pink');
    const rumble = this.makeNoise(7, 'brown');
    const patter = this.makeNoise(5, 'white');

    // wide rain hiss
    addLayer(hiss, 'highpass', 720, 0.3, 0.38, -0.22);
    addLayer(hiss, 'lowpass', 6800, 0.2, 0.22, 0.18);
    // street rumble under it
    addLayer(rumble, 'lowpass', 310, 0.5, 0.32, 0.0);
    // near patter on the awning
    addLayer(patter, 'bandpass', 2400, 0.8, 0.045, 0.12);

    // very low store / street hum, barely there
    const hum = ctx.createOscillator();
    const humGain = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.value = 57;
    humGain.gain.value = 0.004;
    hum.connect(humGain).connect(this.ambientBus);
    hum.start();
  }

  startAmbient() {
    if (!this.ctx) return;
    this.started = true;
    this.setRain(0.74, 3.2);
    if (!this.dropletTimer) {
      this.dropletTimer = window.setInterval(() => this.dropletTick(), 760);
    }
  }

  setRain(level, ramp = 2.2) {
    if (!this.ctx) return;
    this.rainLevel = level;
    const target = Math.max(0, Math.min(1, level)) * 0.46;
    const now = this.ctx.currentTime;
    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setTargetAtTime(target, now, Math.max(0.08, ramp * 0.35));
  }

  duck(on) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.duckGain.gain.setTargetAtTime(on ? 0.62 : 1, now, 0.25);
  }

  dropletTick() {
    if (!this.ctx || !this.started || this.muted || this.rainLevel < 0.2) return;
    if (Math.random() > 0.62) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + Math.random() * 0.2;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    osc.type = 'sine';
    const f = 760 + Math.random() * 1100;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.07);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.010, now + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(gain);
    if (pan) {
      pan.pan.value = Math.random() * 1.6 - 0.8;
      gain.connect(pan).connect(this.ambientBus);
    } else {
      gain.connect(this.ambientBus);
    }
    osc.start(now);
    osc.stop(now + 0.1);
  }

  tone(freq, duration, level, type = 'sine', when = 0, pan = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      gain.connect(p).connect(this.sfxBus);
    } else {
      gain.connect(this.sfxBus);
    }
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  noiseBurst(duration, filterType, frequency, q, level, when = 0, pan = 0) {
    if (!this.ctx || !this.noiseBuf) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(gain);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      gain.connect(p).connect(this.sfxBus);
    } else {
      gain.connect(this.sfxBus);
    }
    src.start(t, Math.random() * 1.5, duration + 0.04);
  }

  chime() {
    if (!this.ctx) return;
    [784, 1046.5].forEach((f, i) => {
      this.tone(f, 1.15, 0.050, 'sine', i * 0.14, 0.08);
      this.tone(f * 2, 0.45, 0.012, 'triangle', i * 0.14, -0.1);
    });
  }

  footsteps(count = 4, spacing = 0.34) {
    if (!this.ctx) return;
    for (let i = 0; i < count; i++) {
      const t = i * spacing;
      this.noiseBurst(0.085, 'lowpass', 360 + Math.random() * 160, 0.7, 0.028, t, -0.16);
      this.noiseBurst(0.045, 'highpass', 2200, 0.5, 0.004, t + 0.015, -0.12);
    }
  }

  voice(speaker) {
    if (!this.ctx || !this.started) return;
    const now = performance.now();
    if (now - this.lastVoice < 62) return;
    this.lastVoice = now;
    const base = VOICE_PITCH[speaker] || 210;
    const f = base * (0.96 + Math.random() * 0.08);
    this.tone(f, 0.045, 0.011, 'triangle', 0, Math.random() * 0.1 - 0.05);
    this.tone(f * 2.02, 0.025, 0.004, 'sine');
  }

  hover() {
    this.tone(660, 0.055, 0.009, 'sine');
  }

  select() {
    this.tone(523.25, 0.12, 0.018, 'sine');
    this.tone(783.99, 0.18, 0.012, 'sine', 0.055);
  }

  sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'can':
        this.tone(1420, 0.11, 0.018, 'triangle');
        this.tone(2100, 0.08, 0.008, 'sine', 0.01);
        break;
      case 'fridge':
        this.tone(92, 0.32, 0.03, 'sine');
        this.noiseBurst(0.16, 'lowpass', 520, 0.6, 0.015);
        break;
      case 'umbrella':
        this.noiseBurst(0.5, 'bandpass', 1600, 0.5, 0.028, 0, 0.1);
        this.tone(420, 0.22, 0.008, 'sine', 0.06);
        break;
      case 'paper':
        this.noiseBurst(0.22, 'highpass', 2600, 0.7, 0.020, 0, 0.12);
        break;
      case 'drawer':
        this.noiseBurst(0.12, 'lowpass', 480, 0.8, 0.026);
        this.tone(128, 0.13, 0.012, 'sine', 0.01);
        break;
      case 'pour':
        this.noiseBurst(0.7, 'bandpass', 1300, 0.4, 0.022, 0, -0.08);
        break;
      case 'phone':
        this.tone(440, 0.22, 0.018, 'sine');
        this.tone(620, 0.26, 0.014, 'sine', 0.28);
        break;
      case 'chalk':
        this.noiseBurst(0.45, 'highpass', 3000, 0.6, 0.012, 0, 0.06);
        this.noiseBurst(0.18, 'bandpass', 2200, 0.4, 0.008, 0.22, -0.06);
        break;
      case 'coin':
        this.tone(2100, 0.18, 0.014, 'sine');
        break;
      case 'chapter':
        this.tone(220, 1.4, 0.026, 'sine');
        this.tone(330, 1.7, 0.015, 'sine', 0.06);
        break;
      case 'finale':
        this.setRain(0, 4.5);
        [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
          this.tone(f, 4.6, 0.026 / (i * 0.25 + 1), 'sine', i * 0.12, (i - 1.5) * 0.16);
          this.tone(f * 2, 2.2, 0.006, 'triangle', i * 0.12, (i - 1.5) * 0.2);
        });
        break;
      default:
        break;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.05);
      if (!this.muted && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    return this.muted;
  }

  setMuted(muted) {
    if (this.muted !== muted) return this.toggleMute();
    return this.muted;
  }
}

export const gameAudio = new GameAudio();
