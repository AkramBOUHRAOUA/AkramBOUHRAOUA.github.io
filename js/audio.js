/* Generative space ambience with the Web Audio API: no audio files. */
export class SpaceAudio {
  constructor() { this.ctx = null; this.on = false; }

  _build() {
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = this.master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);

    // Reverb from a generated impulse response
    const len = ctx.sampleRate * 4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const verb = this.verb = ctx.createConvolver(); verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    verb.connect(wet).connect(master);

    // Deep drone
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.8;
    const drone = ctx.createGain(); drone.gain.value = 0.32;
    lp.connect(drone); drone.connect(master); drone.connect(verb);
    [[55, 'sine', 0.5], [55.4, 'sine', 0.45], [110, 'triangle', 0.09], [164.8, 'sine', 0.05], [82.4, 'sine', 0.12]].forEach(([f, type, g]) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const gg = ctx.createGain(); gg.gain.value = g;
      o.connect(gg).connect(lp); o.start();
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.045;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(lp.frequency); lfo.start();

    // High shimmer
    const shimmer = ctx.createGain(); shimmer.gain.value = 0.0;
    [659.25, 987.77, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.012 / (i + 1);
      const trem = ctx.createOscillator(); trem.frequency.value = 0.07 + i * 0.05;
      const tg = ctx.createGain(); tg.gain.value = 0.01 / (i + 1);
      trem.connect(tg).connect(g.gain); trem.start();
      o.connect(g).connect(shimmer); o.start();
    });
    shimmer.connect(verb);
    shimmer.gain.setTargetAtTime(1, ctx.currentTime + 3, 4);

    // Wind: filtered noise that follows the ship's speed
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    const noise = ctx.createBufferSource(); noise.buffer = nb; noise.loop = true;
    const bp = this.windFilter = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.7;
    const wind = this.wind = ctx.createGain(); wind.gain.value = 0.02;
    noise.connect(bp).connect(wind); wind.connect(master); wind.connect(verb); noise.start();
  }

  start() {
    if (!this.ctx) this._build();
    this.ctx.resume();
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.8);
    this.on = true;
  }

  stop() {
    if (!this.ctx) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    this.on = false;
  }

  toggle() { this.on ? this.stop() : this.start(); return this.on; }

  /** v in [0, 1]: how fast the ship travels */
  setSpeed(v) {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.wind.gain.setTargetAtTime(0.02 + v * 0.3, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(450 + v * 2600, t, 0.2);
  }

  blip() {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(2100, t + 0.06);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(this.master); g.connect(this.verb);
    o.start(t); o.stop(t + 0.16);
  }

  chime(i = 0) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const scale = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    [scale[i % scale.length], scale[(i + 2) % scale.length] * 2].forEach((f, k) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f / (k ? 2 : 1);
      g.gain.setValueAtTime(0.0001, t + k * 0.09);
      g.gain.exponentialRampToValueAtTime(0.05, t + k * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.09 + 2.2);
      o.connect(g); g.connect(this.verb); g.connect(this.master);
      o.start(t + k * 0.09); o.stop(t + k * 0.09 + 2.3);
    });
  }

  whoosh() {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(180, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 1.4); bp.frequency.exponentialRampToValueAtTime(300, t + 3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    src.connect(bp).connect(g); g.connect(this.master); g.connect(this.verb);
    src.start(t); src.stop(t + 3.3);
    const sub = ctx.createOscillator(), sg = ctx.createGain();
    sub.frequency.setValueAtTime(90, t); sub.frequency.exponentialRampToValueAtTime(32, t + 2.6);
    sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.35, t + 0.3); sg.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    sub.connect(sg).connect(this.master); sub.start(t); sub.stop(t + 2.9);
  }
}
