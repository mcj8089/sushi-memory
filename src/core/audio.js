/* =========================================================================
   Web Audio engine
   -------------------------------------------------------------------------
   Two looping original themes with cross-fade, plus decoded SFX. Nothing is
   fetched until the player takes a seat at the counter (a real gesture), which keeps
   mobile browsers happy and avoids wasting bandwidth on the splash.
   ========================================================================= */

import { assetUrl } from "./utils.js";

export class AudioEngine {
  constructor(cfg) {
    this.cfg = cfg;
    this.ctx = null;
    this.unlocked = false;
    this.ready = false;
    this.buffers = new Map();
    this.pendingMusic = null;
    this.current = null;
    this.settings = { music: true, sfx: true, musicVolume: cfg.audio.music, sfxVolume: cfg.audio.sfx };
    this.lastPlayed = new Map();
    this.loading = null;
    this.unavailable = false;
  }

  setSettings(settings) {
    if (!settings) return;
    this.settings = Object.assign({}, this.settings, settings);
    if (this.musicGain) this.musicGain.gain.value = this.settings.music ? this.settings.musicVolume : 0;
    if (this.sfxGain) this.sfxGain.gain.value = this.settings.sfx ? this.settings.sfxVolume : 0;
  }

  buildGraph() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      this.unavailable = true;
      return;
    }
    try {
      this.ctx = new Ctx({ sampleRate: 44100 });
    } catch (err) {
      try { this.ctx = new Ctx(); } catch (err2) { this.unavailable = true; return; }
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 1;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.settings.music ? this.settings.musicVolume : 0;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.settings.sfx ? this.settings.sfxVolume : 0;
    this.sfxGain.connect(this.master);
  }

  async unlock() {
    if (this.unavailable) return false;
    this.buildGraph();
    if (!this.ctx) return false;
    try {
      await this.ctx.resume();
      this.unlocked = this.ctx.state === "running";
    } catch (err) {
      this.unlocked = false;
    }
    if (this.unlocked) {
      this.ready = true;
      /* Warm the counter theme first; the kitchen-rush theme waits until needed. */
      this.loadBuffer("assets/audio/bgm-counter.mp3", "counter").then(() => {
        if (this.pendingMusic) {
          const name = this.pendingMusic;
          this.pendingMusic = null;
          this.playMusic(name);
        }
      });
    }
    return this.unlocked;
  }

  bufferKey(path) {
    return path;
  }

  async loadBuffer(path, name = path) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    if (this.unavailable) return null;
    if (!this.ctx) this.buildGraph();
    if (!this.ctx) return null;
    try {
      const res = await fetch(assetUrl(path));
      const raw = await res.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(raw);
      this.buffers.set(name, buf);
      if (name === "counter") this.buffers.set(path, buf);
      return buf;
    } catch (err) {
      console.warn("audio: could not load", path, err);
      return null;
    }
  }

  async preloadBgm(name) {
    const path = this.cfg.audio.bgm[name];
    if (!path) return null;
    return this.loadBuffer(path, name);
  }

  /* Warm the most-used effects after the first gesture so the first flip or
     match lands on time instead of waiting for a fetch + decode. */
  preloadSfx(names) {
    if (!this.unlocked) return Promise.resolve([]);
    return Promise.all(
      names.map((name) => {
        const path = this.cfg.audio.sfxBase + name + ".mp3";
        return this.loadBuffer(path, path).catch(() => null);
      })
    );
  }

  async playMusic(name, opts = {}) {
    if (this.unavailable) return;
    if (!this.unlocked) {
      this.pendingMusic = name;
      return;
    }
    if (this.current && this.current.name === name && this.current.source) return;
    const path = this.cfg.audio.bgm[name];
    if (!path) return;
    let buf = this.buffers.get(name);
    if (!buf) {
      if (!opts.quiet) {
        buf = await this.loadBuffer(path, name);
      } else {
        return;
      }
    }
    if (!buf) return;
    const fade = opts.fade === undefined ? this.cfg.audio.fadeSeconds : opts.fade;
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.musicGain);
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    source.connect(gain);
    const start = ctx.currentTime;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(this.settings.music ? 0.96 : 0, start + Math.max(0.05, fade));
    source.start(start);
    const old = this.current;
    this.current = { name, source, gain };
    if (old) {
      const oldGain = old.gain;
      const oldSource = old.source;
      oldGain.gain.cancelScheduledValues(start);
      oldGain.gain.setValueAtTime(oldGain.gain.value, start);
      oldGain.gain.linearRampToValueAtTime(0, start + Math.max(0.05, fade));
      setTimeout(() => {
        try { oldSource.stop(); } catch (err) { /* already stopped */ }
        try { oldSource.disconnect(); oldGain.disconnect(); } catch (err) { /* noop */ }
      }, Math.ceil(fade * 1000) + 80);
    }
  }

  stopMusic(fade = this.cfg.audio.fadeSeconds) {
    if (!this.ctx || !this.current) return;
    const { source, gain } = this.current;
    const t = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + Math.max(0.05, fade));
    setTimeout(() => {
      try { source.stop(); } catch (err) { /* noop */ }
      try { source.disconnect(); gain.disconnect(); } catch (err) { /* noop */ }
    }, Math.ceil(fade * 1000) + 80);
    this.current = null;
  }

  async playSfx(name, opts = {}) {
    if (this.unavailable || !this.unlocked || !this.settings.sfx) return;
    const now = performance.now();
    const throttle = opts.throttle === undefined ? 35 : opts.throttle;
    const last = this.lastPlayed.get(name) || 0;
    if (now - last < throttle) return;
    this.lastPlayed.set(name, now);
    const path = this.cfg.audio.sfxBase + name + ".mp3";
    let buf = this.buffers.get(path);
    if (!buf) {
      buf = await this.loadBuffer(path, path);
      if (!buf || !this.settings.sfx) return;
    }
    try {
      const source = this.ctx.createBufferSource();
      source.buffer = buf;
      source.playbackRate.value = opts.rate || 1;
      const gain = this.ctx.createGain();
      gain.gain.value = opts.volume === undefined ? 1 : opts.volume;
      source.connect(gain);
      gain.connect(this.sfxGain);
      source.start();
      source.onended = () => {
        try { source.disconnect(); gain.disconnect(); } catch (err) { /* noop */ }
      };
    } catch (err) {
      /* no-op */
    }
  }

  setMusicEnabled(on) {
    this.settings.music = !!on;
    if (this.musicGain) {
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.musicGain.gain.cancelScheduledValues(t);
      if (this.ctx) this.musicGain.gain.linearRampToValueAtTime(on ? this.settings.musicVolume : 0, t + 0.25);
      else this.musicGain.gain.value = on ? this.settings.musicVolume : 0;
    }
  }

  setSfxEnabled(on) {
    this.settings.sfx = !!on;
    if (this.sfxGain) this.sfxGain.gain.value = on ? this.settings.sfxVolume : 0;
  }

  setMusicVolume(v) {
    this.settings.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicGain && this.settings.music) this.musicGain.gain.value = this.settings.musicVolume;
  }

  setSfxVolume(v) {
    this.settings.sfxVolume = Math.max(0, Math.min(1, v));
    if (this.sfxGain && this.settings.sfx) this.sfxGain.gain.value = this.settings.sfxVolume;
  }

  suspend() {
    if (this.ctx && this.ctx.state === "running") {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }
}
