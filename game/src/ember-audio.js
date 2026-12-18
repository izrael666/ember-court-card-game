// ember-audio.js — synthesized WebAudio sound: card slides, clashes, a slow ember waltz.
// No audio files; everything is oscillators and filtered noise. M toggles mute.

export class EmberAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
  tone(freq, dur, type = "sine", vol = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.12, freq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }
  select() { this.tone(660, 0.08, "triangle", 0.08); }
  playCard() { this.noise(0.16, 0.14, 900); this.tone(220, 0.14, "triangle", 0.12, 330, 0.02); }
  spell() { this.tone(880, 0.35, "sine", 0.14, 1760); this.noise(0.3, 0.06, 3200); }
  clash(big) { this.noise(0.22, big ? 0.3 : 0.18, 420); this.tone(big ? 90 : 120, 0.3, "sine", 0.28, 45); }
  hurt() { this.tone(196, 0.25, "sawtooth", 0.1, 98); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.3, "sine", 0.1, null, i * 0.09)); }
  freeze() { this.tone(1568, 0.4, "sine", 0.1, 784); this.noise(0.35, 0.05, 5200); }
  drawCard() { this.noise(0.1, 0.07, 1600); }
  illegal() { this.tone(147, 0.16, "square", 0.06); }
  win() { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.55, "triangle", 0.16, null, i * 0.13)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.6, "triangle", 0.14, null, i * 0.18)); }
  startMusic() {
    this.ensure();
    if (!this.ctx || this.musicTimer) return;
    // A slow D-minor ember waltz: root, fifth, colour note, breathing.
    const chords = [[146.8, 220, 349.2], [130.8, 196, 329.6], [174.6, 261.6, 440], [110, 164.8, 293.7]];
    const tick = () => {
      if (!this.muted && this.ctx) {
        const bar = Math.floor(this.step / 3) % chords.length;
        const beat = this.step % 3;
        const notes = chords[bar];
        this.tone(notes[beat], 1.5, "triangle", beat === 0 ? 0.07 : 0.045);
        if (beat === 0) this.tone(notes[0] / 2, 2.2, "sine", 0.06);
      }
      this.step++;
    };
    tick();
    this.musicTimer = setInterval(tick, 720);
  }
}
