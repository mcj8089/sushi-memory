/* =========================================================================
   Versioned local save
   -------------------------------------------------------------------------
   Key: cfg.saveKey. Everything is merge-on-load, so adding fields later will
   not wipe a player's stars. No personal data is stored beyond an optional
   nickname chosen for the share card.
   ========================================================================= */

import { clamp } from "./utils.js";

function defaults(cfg) {
  return {
    version: 1,
    maxLevel: 1,
    currentLevel: 1,
    bestScore: 0,
    stars: {},
    levelBest: {},
    run: null,
    tutorialDone: false,
    nickname: "",
    settings: {
      music: true,
      sfx: true,
      musicVolume: cfg.audio.music,
      sfxVolume: cfg.audio.sfx,
      reducedMotion: false,
    },
    stats: {
      sessions: 0,
      levelsCleared: 0,
      matches: 0,
      turns: 0,
      failed: 0,
      shares: 0,
      hints: 0,
      bossDefeated: 0,
    },
    flags: {},
  };
}

function isObject(v) {
  return v && typeof v === "object" && !Array.isArray(v);
}

function merge(base, incoming) {
  if (!isObject(incoming)) return base;
  const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
  Object.keys(incoming).forEach((key) => {
    const b = out[key];
    const v = incoming[key];
    if (isObject(b) && isObject(v)) out[key] = merge(b, v);
    else if (v !== undefined) out[key] = v;
  });
  return out;
}

export class SaveStore {
  constructor(cfg) {
    this.cfg = cfg;
    this.available = true;
    this.memory = null;
    this.data = this.load();
  }

  load() {
    const fresh = defaults(this.cfg);
    try {
      const raw = window.localStorage.getItem(this.cfg.saveKey);
      if (!raw) return fresh;
      const parsed = JSON.parse(raw);
      if (!isObject(parsed)) return fresh;
      const merged = merge(fresh, parsed);
      merged.version = 1;
      merged.maxLevel = clamp(Number(merged.maxLevel) || 1, 1, 14);
      merged.currentLevel = clamp(Number(merged.currentLevel) || 1, 1, 14);
      merged.bestScore = Math.max(0, Number(merged.bestScore) || 0);
      return merged;
    } catch (err) {
      this.available = false;
      return fresh;
    }
  }

  save() {
    try {
      if (this.available) {
        window.localStorage.setItem(this.cfg.saveKey, JSON.stringify(this.data));
      }
    } catch (err) {
      this.available = false;
    }
    return this.data;
  }

  patch(partial, persist = true) {
    this.data = merge(this.data, partial);
    if (persist) this.save();
    return this.data;
  }

  get settings() {
    return this.data.settings;
  }

  get stats() {
    return this.data.stats;
  }

  get bestScore() {
    return this.data.bestScore;
  }

  get currentLevel() {
    return this.data.currentLevel;
  }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this.save();
  }

  startRun(level, score = 0) {
    this.data.run = { level, score: Math.max(0, Math.round(score)) };
    this.data.currentLevel = level;
    this.save();
    return this.data.run;
  }

  updateRun(level, score) {
    if (!this.data.run) this.data.run = { level, score };
    this.data.run.level = level;
    this.data.run.score = Math.max(0, Math.round(score));
    this.data.currentLevel = level;
    this.save();
  }

  clearRun() {
    this.data.run = null;
    this.save();
  }

  registerRun(level, score) {
    this.data.stats.levelsCleared += 1;
    this.data.bestScore = Math.max(this.data.bestScore, Math.round(score));
    this.data.maxLevel = clamp(Math.max(this.data.maxLevel, level + 1), 1, 14);
    this.data.currentLevel = clamp(level + 1, 1, 14);
    this.data.run = level >= 14 ? null : { level: Math.min(14, level + 1), score: Math.round(score) };
    this.data.levelBest[level] = Math.max(this.data.levelBest[level] || 0, Math.round(score));
    this.save();
  }

  registerStars(level, stars) {
    this.data.stars[level] = Math.max(this.data.stars[level] || 0, stars);
    this.save();
  }

  registerFailure() {
    this.data.stats.failed += 1;
    this.data.bestScore = Math.max(this.data.bestScore, Math.round((this.data.run && this.data.run.score) || 0));
    this.save();
  }

  registerMatch() {
    this.data.stats.matches += 1;
    this.save();
  }

  registerTurn() {
    this.data.stats.turns += 1;
    this.save();
  }

  registerShare() {
    this.data.stats.shares += 1;
    this.save();
  }

  registerHint() {
    this.data.stats.hints += 1;
    this.save();
  }

  registerBossDefeat() {
    this.data.stats.bossDefeated += 1;
    this.data.bestScore = Math.max(this.data.bestScore, Math.round((this.data.run && this.data.run.score) || 0));
    this.data.stars[14] = Math.max(this.data.stars[14] || 0, 3);
    this.data.maxLevel = 14;
    this.data.currentLevel = 14;
    this.data.run = null;
    this.save();
  }

  totalStars() {
    return Object.values(this.data.stars).reduce((a, b) => a + (Number(b) || 0), 0);
  }

  clearedCount() {
    return Object.keys(this.data.stars).filter((k) => this.data.stars[k] > 0).length;
  }

  resetProgress() {
    const settings = this.data.settings;
    const nickname = this.data.nickname;
    this.data = defaults(this.cfg);
    this.data.settings = settings;
    this.data.nickname = nickname;
    this.save();
    return this.data;
  }

  resetAll() {
    try {
      if (this.available) window.localStorage.removeItem(this.cfg.saveKey);
    } catch (err) {
      /* ignore */
    }
    this.data = defaults(this.cfg);
    this.save();
    return this.data;
  }
}
