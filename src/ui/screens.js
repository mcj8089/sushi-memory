/* =========================================================================
   Screens, modals, HUD and result panels
   -------------------------------------------------------------------------
   All DOM painting outside the board lives here: menu vitals, the chapter
   atlas, HUD counters, boss bar, toasts, result dialogs and the modal stack.
   The engine owns rules; this class owns presentation.
   ========================================================================= */

import { $, $$, assetUrl, formatScore, formatTime, trapFocus } from "../core/utils.js";
import { ICONS, NIGIRI_SVG, CREST_WINGS, DIVIDER } from "./icons.js";
import { PLATES, scenePath } from "../art/textures.js";
import { LEVELS, TOTAL_LEVELS, getLevel, levelNameKey, levelSubKey, roman, flipBudget } from "../../config/levels.js";

export class Screens {
  constructor({ sdk, config, ambient }) {
    this.sdk = sdk;
    this.cfg = config;
    this.ambient = ambient;
    this.screenEls = {
      splash: $("#screen-splash"),
      menu: $("#screen-menu"),
      chapters: $("#screen-chapters"),
      game: $("#screen-game"),
    };
    this.current = "splash";
    this.modalRoot = $("#modal-root");
    this.modalStack = [];
    this.modalRelease = null;
    this.confirmResolve = null;
    this.onPickLevel = null;
    this.whisperTimer = 0;
    this.skillTimer = 0;
    this.hudCache = { score: -1, turns: -1, time: -1, hints: -1, urgent: null, disabled: null };

    this.el = {
      menuChapter: $("#menu-chapter"),
      playLabel: $("#play-label"),
      menuBest: $("#menu-best"),
      menuStars: $("#menu-stars"),
      menuProgress: $("#menu-progress"),
      menuSound: $("#menu-soundline"),
      chapterGrid: $("#chapter-grid"),
      chaptersProgress: $("#chapters-progress"),
      chaptersStars: $("#chapters-stars"),
      chaptersScroll: $("#chapters-scroll"),
      gameBg: $("#game-bg"),
      hudRoman: $("#hud-roman"),
      hudName: $("#hud-name"),
      hudDiff: $("#hud-difficulty"),
      hudPairs: $("#hud-pairs"),
      hudScore: $("#hud-score"),
      hudStreak: $("#hud-streak"),
      hudStreakStat: $("#hud-streak-stat"),
      hudTurns: $("#hud-turns"),
      hudTime: $("#hud-time"),
      hudTimeStat: $("#hud-time-stat"),
      hudTurnsStat: $("#hud-turns-stat"),
      wick: $("#time-wick"),
      hint: $("#btn-hint"),
      hintCount: $("#hint-count"),
      bossBar: $("#boss-bar"),
      bossFill: $("#boss-hp-fill"),
      bossSeals: $("#boss-seals"),
      bossPhase: $("#boss-phase"),
      whisper: $("#game-whisper"),
      skill: $("#skill-toast"),
      skillIcon: $("#skill-icon"),
      skillTitle: $("#skill-title"),
      skillBody: $("#skill-body"),
      toastRoot: $("#toast-root"),
      completeScene: $("#complete-scene"),
      completeEyebrow: $("#complete-eyebrow"),
      completeStars: $("#complete-stars"),
      completeScore: $("#complete-score"),
      completeTurns: $("#complete-turns"),
      completeTime: $("#complete-time"),
      completeBadge: $("#complete-badge"),
      nextLabel: $("#btn-next"),
      gameoverScene: $("#gameover-scene"),
      gameoverReason: $("#gameover-reason"),
      gameoverSubtitle: $("#gameover-subtitle"),
      gameoverScore: $("#gameover-score"),
      gameoverFlips: $("#gameover-flips"),
      victoryScene: $("#victory-scene"),
      victoryStars: $("#victory-stars"),
      victoryScore: $("#victory-score"),
      victoryPairs: $("#victory-pairs"),
      victoryTurns: $("#victory-turns"),
      setMusic: $("#set-music"),
      setSfx: $("#set-sfx"),
      setMusicVol: $("#set-music-vol"),
      setSfxVol: $("#set-sfx-vol"),
      setReduced: $("#set-reduced"),
      settingsCredits: $("#settings-credits"),
      settingsLang: $("#settings-lang"),
      resetBtn: $("#btn-reset"),
      bossImg: $("#boss-intro-img"),
      bossPortrait: $("#boss-portrait"),
      bossIntroSeals: $("#boss-intro-seals"),
    };
    this.seedArt();
  }

  /* ------------------------------------------------------------------- art */

  seedArt(root = document) {
    $$("[data-art]", root).forEach((el) => {
      const key = el.getAttribute("data-art");
      const path = PLATES[key];
      if (path && !el.style.backgroundImage) el.style.backgroundImage = "url('" + assetUrl(path) + "')";
    });
    $$("[data-nigiri]", root).forEach((el) => {
      if (el.dataset.seeded) return;
      el.innerHTML = NIGIRI_SVG;
      el.dataset.seeded = "1";
    });
    $$("[data-crest]", root).forEach((el) => {
      if (el.dataset.seeded) return;
      el.innerHTML = CREST_WINGS;
      el.dataset.seeded = "1";
    });
    $$("[data-divider]", root).forEach((el) => {
      if (el.dataset.seeded) return;
      el.innerHTML = DIVIDER;
      el.dataset.seeded = "1";
    });
    $$("[data-icon]", root).forEach((el) => {
      if (el.dataset.seeded) return;
      const name = el.getAttribute("data-icon");
      if (ICONS[name]) el.innerHTML = ICONS[name];
      el.dataset.seeded = "1";
    });
  }

  /* ---------------------------------------------------------------- screens */

  show(name) {
    if (!this.screenEls[name]) return;
    const active = document.activeElement;
    const activeScreen = active && active.closest ? active.closest(".screen") : null;
    if (activeScreen && activeScreen !== this.screenEls[name] && active.blur) active.blur();
    Object.keys(this.screenEls).forEach((key) => {
      const el = this.screenEls[key];
      el.classList.toggle("is-active", key === name);
      el.setAttribute("aria-hidden", key === name ? "false" : "true");
    });
    this.current = name;
    if (this.ambient) {
      this.ambient.setMode(name === "splash" ? "none" : name === "game" ? "game" : "menu");
      if (name !== "game") this.ambient.setBoss(false);
    }
    if (name === "menu") this.refreshMenu();
    if (name === "chapters") this.refreshChapters();
    if (name === "game") {
      this.hideSkill();
      this.whisper("");
    }
  }

  /* ----------------------------------------------------------------- modals */

  get modalOpen() {
    return this.modalStack.length > 0;
  }

  topModal() {
    return this.modalStack.length ? this.modalStack[this.modalStack.length - 1].name : null;
  }

  openModal(name, opts = {}) {
    const section = document.querySelector('[data-modal="' + name + '"]');
    if (!section) return;
    if (this.topModal() === name) return;
    if (this.modalRelease) {
      this.modalRelease();
      this.modalRelease = null;
    }
    this.modalRoot.setAttribute("aria-hidden", "false");
    $$(".modal.is-open", this.modalRoot).forEach((el) => el.classList.remove("is-open"));
    section.classList.add("is-open");
    this.modalRoot.classList.add("is-open");
    this.modalStack.push({ name, onClose: opts.onClose || null });
    this.modalRelease = trapFocus(section);
    this.sdk.audio.playSfx("click", { throttle: 120 });
  }

  /* Chrome refuses aria-hidden on an ancestor of the focused element, so the
     modal has to hand focus back before it is hidden from assistive tech. */
  blurModalFocus() {
    const el = document.activeElement;
    if (el && el !== document.body && this.modalRoot.contains(el)) el.blur();
  }

  closeModal() {
    const entry = this.modalStack.pop();
    if (this.modalRelease) {
      this.modalRelease();
      this.modalRelease = null;
    }
    $$(".modal.is-open", this.modalRoot).forEach((el) => el.classList.remove("is-open"));
    const previous = this.modalStack[this.modalStack.length - 1];
    if (previous) {
      const section = document.querySelector('[data-modal="' + previous.name + '"]');
      if (section) {
        section.classList.add("is-open");
        this.modalRelease = trapFocus(section);
      }
    } else {
      this.blurModalFocus();
      this.modalRoot.classList.remove("is-open");
      this.modalRoot.setAttribute("aria-hidden", "true");
    }
    if (entry && entry.onClose) entry.onClose();
  }

  closeAllModals() {
    while (this.modalStack.length) {
      const entry = this.modalStack.pop();
      if (entry && entry.onClose) entry.onClose();
    }
    if (this.modalRelease) {
      this.modalRelease();
      this.modalRelease = null;
    }
    $$(".modal.is-open", this.modalRoot).forEach((el) => el.classList.remove("is-open"));
    this.blurModalFocus();
    this.modalRoot.classList.remove("is-open");
    this.modalRoot.setAttribute("aria-hidden", "true");
  }

  confirm(title, body) {
    $("#confirm-title").textContent = title;
    $("#confirm-body").textContent = body;
    return new Promise((resolve) => {
      this.confirmResolve = resolve;
      this.openModal("confirm", {
        onClose: () => {
          const r = this.confirmResolve;
          this.confirmResolve = null;
          if (r) r(false);
        },
      });
    });
  }

  settleConfirm(value) {
    const r = this.confirmResolve;
    this.confirmResolve = null;
    this.closeModal();
    if (r) r(!!value);
  }

  /* ------------------------------------------------------------------ menu */

  playTarget() {
    const save = this.sdk.save;
    if (save.data.run) {
      return { levelId: save.data.run.level, carryScore: save.data.run.score, resume: true };
    }
    if (save.data.stats.bossDefeated > 0 && save.data.currentLevel >= TOTAL_LEVELS) {
      return { levelId: 1, carryScore: 0, resume: false };
    }
    return { levelId: save.data.currentLevel || 1, carryScore: 0, resume: false };
  }

  refreshMenu() {
    const save = this.sdk.save;
    const target = this.playTarget();
    const level = getLevel(target.levelId);
    if (this.el.playLabel) {
      this.el.playLabel.textContent = target.resume
        ? this.sdk.t("menu.continue")
        : save.data.stats.bossDefeated > 0 && !save.data.run
          ? this.sdk.t("menu.playAgain")
          : this.sdk.t("menu.play");
    }
    if (this.el.menuChapter) {
      this.el.menuChapter.textContent = this.sdk.t("menu.chapterLine", {
        roman: roman(level.id),
        name: this.sdk.t(levelNameKey(level.id)),
      });
    }
    if (this.el.menuBest) this.el.menuBest.textContent = formatScore(save.data.bestScore);
    if (this.el.menuStars) this.el.menuStars.textContent = save.totalStars();
    if (this.el.menuProgress) {
      this.el.menuProgress.textContent = this.sdk.t("menu.progress", {
        done: save.clearedCount(),
        total: TOTAL_LEVELS,
      });
    }
    if (this.el.menuSound) {
      const on = this.sdk.save.settings;
      this.el.menuSound.textContent =
        this.sdk.t("menu.music") + " " + this.sdk.t(on.music ? "common.on" : "common.off") +
        "  ·  " + this.sdk.t("menu.sound") + " " + this.sdk.t(on.sfx ? "common.on" : "common.off");
    }
    this.syncSoundButtons();
  }

  /* -------------------------------------------------------------- chapters */

  refreshChapters() {
    const save = this.sdk.save;
    const target = this.playTarget();
    const grid = this.el.chapterGrid;
    if (!grid) return;
    grid.innerHTML = "";
    const current = target.levelId;

    LEVELS.forEach((level) => {
      const unlocked = level.id <= save.data.maxLevel;
      const stars = save.data.stars[level.id] || 0;
      const best = save.data.levelBest[level.id] || 0;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chapter" + (level.boss ? " chapter--boss" : "");
      if (!unlocked) button.classList.add("is-locked");
      if (unlocked && level.id === current) button.classList.add("is-current");
      button.setAttribute("aria-label", this.sdk.t(levelNameKey(level.id)) + (unlocked ? "" : " — " + this.sdk.t("levels.locked")));
      button.innerHTML =
        '<span class="chapter__art"></span>' +
        '<span class="chapter__shade"></span>' +
        '<span class="chapter__num">' + roman(level.id) + "</span>" +
        '<span class="chapter__diff">' + this.sdk.t(level.boss ? "difficulty.boss" : "difficulty." + level.difficulty) + "</span>" +
        '<span class="chapter__stars">' + this.starRow(stars) + "</span>" +
        '<span class="chapter__body">' +
        '<span class="chapter__name">' + this.sdk.t(levelNameKey(level.id)) + "</span>" +
        '<span class="chapter__sub">' + this.sdk.t(levelSubKey(level.id)) + "</span>" +
        '<span class="chapter__meta">' +
        "<span>" + this.sdk.t("levels.pairs", { n: level.pairs }) + "</span>" +
        "<span>" + formatTime(level.time) + "</span>" +
        "<span>" + this.sdk.t("levels.flips", { n: level.flips || flipBudget(level) }) + "</span>" +
        (best ? "<span>" + this.sdk.t("levels.best", { score: formatScore(best) }) + "</span>" : "") +
        "</span></span>" +
        '<span class="chapter__lock">' + ICONS.lock + "<span>" + this.sdk.t("levels.locked") + "</span></span>";
      const art = $(".chapter__art", button);
      art.style.backgroundImage = "url('" + assetUrl(scenePath(level.scene)) + "')";
      if (!unlocked) art.style.filter = "";
      button.addEventListener("click", () => {
        if (!unlocked) {
          this.toast(this.sdk.t("levels.clearPrev", { roman: roman(level.id - 1) }));
          this.sdk.audio.playSfx("wrong", { throttle: 200 });
          return;
        }
        this.sdk.audio.playSfx("click", { throttle: 80 });
        if (this.onPickLevel) this.onPickLevel(level.id);
      });
      grid.appendChild(button);
    });

    this.seedArt(grid);
    if (this.el.chaptersProgress) {
      this.el.chaptersProgress.textContent = this.sdk.t("levels.progress", {
        done: save.clearedCount(),
        total: TOTAL_LEVELS,
      });
    }
    if (this.el.chaptersStars) this.el.chaptersStars.textContent = save.totalStars();
  }

  starRow(stars) {
    let html = "";
    for (let i = 0; i < 3; i++) {
      html += '<span class="' + (i < stars ? "is-on" : "") + '">' + ICONS.star + "</span>";
    }
    return html;
  }

  /* ------------------------------------------------------------------- HUD */

  setLevelHud(level) {
    this.el.hudRoman.textContent = roman(level.id);
    this.el.hudName.textContent = this.sdk.t(levelNameKey(level.id));
    this.el.hudDiff.textContent = this.sdk.t(level.boss ? "difficulty.boss" : "difficulty." + level.difficulty);
    this.el.hudPairs.textContent = this.sdk.t("levels.pairs", { n: level.pairs });
    this.hudCache = { score: -1, turns: -1, flipCap: -1, time: -1, hints: -1, urgent: null, disabled: null };
    this.el.gameBg.style.backgroundImage = "url('" + assetUrl(scenePath(level.scene)) + "')";
    this.el.bossPortrait.src = assetUrl(PLATES.boss);
    this.el.hudTimeStat.classList.remove("is-urgent");
    this.el.hudTurnsStat.classList.remove("is-low");
    this.el.wick.style.width = "100%";
    this.el.whisper.textContent = "";
    this.el.hintCount.textContent = "0";
    this.el.hint.disabled = false;
    this.hideBossBar();
  }

  updateHud({ score, turns, flipCap, streak, timeLeft, totalTime, hints, hintDisabled }) {
    if (score !== undefined && score !== this.hudCache.score) {
      this.hudCache.score = score;
      this.el.hudScore.textContent = formatScore(score);
    }
    if (streak !== undefined && streak !== this.hudCache.streak) {
      this.hudCache.streak = streak;
      const badge = Math.min(streak, 4);
      if (this.el.hudStreakStat) {
        this.el.hudStreakStat.hidden = badge < 2;
        if (badge >= 2 && this.el.hudStreak) {
          const steps = this.cfg.scoring.streakMultipliers || [1];
          const mult = steps[Math.min(badge - 1, steps.length - 1)];
          this.el.hudStreak.textContent = "×" + (Number.isInteger(mult) ? mult : mult.toFixed(1));
        }
      }
    }
    if (turns !== undefined && (turns !== this.hudCache.turns || flipCap !== this.hudCache.flipCap)) {
      this.hudCache.turns = turns;
      this.hudCache.flipCap = flipCap;
      if (flipCap) {
        this.el.hudTurns.textContent = turns + " / " + flipCap;
        const low = flipCap - turns <= Math.max(2, Math.ceil(flipCap * 0.15));
        this.el.hudTurnsStat.classList.toggle("is-low", low);
      } else {
        this.el.hudTurns.textContent = turns;
      }
    }
    if (timeLeft !== undefined) {
      const rounded = Math.ceil(timeLeft);
      if (rounded !== this.hudCache.time) {
        this.hudCache.time = rounded;
        this.el.hudTime.textContent = formatTime(rounded);
      }
      const ratio = totalTime ? Math.max(0, Math.min(1, timeLeft / totalTime)) : 0;
      this.el.wick.style.width = ratio * 100 + "%";
      const urgent = timeLeft <= 15 || ratio <= 0.16;
      if (urgent !== this.hudCache.urgent) {
        this.hudCache.urgent = urgent;
        this.el.hudTimeStat.classList.toggle("is-urgent", urgent);
      }
    }
    if (hints !== undefined && hints !== this.hudCache.hints) {
      this.hudCache.hints = hints;
      this.el.hintCount.textContent = hints;
    }
    if (hintDisabled !== undefined && hintDisabled !== this.hudCache.disabled) {
      this.hudCache.disabled = hintDisabled;
      this.el.hint.disabled = !!hintDisabled;
    }
  }

  setHintState(count, disabled) {
    this.hudCache.hints = count;
    this.hudCache.disabled = !!disabled;
    this.el.hintCount.textContent = count;
    this.el.hint.disabled = !!disabled;
    this.el.hint.classList.toggle("is-cooling", !!disabled && count > 0);
  }

  whisper(text, ms = 2800) {
    const node = this.el.whisper;
    if (!node) return;
    clearTimeout(this.whisperTimer);
    node.textContent = text || "";
    node.style.opacity = text ? "1" : "0";
    if (text) {
      this.whisperTimer = setTimeout(() => {
        node.style.opacity = "0";
      }, ms);
    }
  }

  skillToast({ icon = "crown", title, body }) {
    const node = this.el.skill;
    if (!node) return;
    clearTimeout(this.skillTimer);
    this.el.skillIcon.innerHTML = ICONS[icon] || ICONS.crown;
    this.el.skillTitle.textContent = title || "";
    this.el.skillBody.textContent = body || "";
    node.hidden = false;
    requestAnimationFrame(() => node.classList.add("is-show"));
    this.skillTimer = setTimeout(() => this.hideSkill(), 3400);
  }

  hideSkill() {
    const node = this.el.skill;
    if (!node) return;
    clearTimeout(this.skillTimer);
    node.classList.remove("is-show");
    setTimeout(() => {
      if (!node.classList.contains("is-show")) node.hidden = true;
    }, 360);
  }

  /* ------------------------------------------------------------- boss bar */

  showBossBar() {
    this.el.bossBar.hidden = false;
  }

  hideBossBar() {
    this.el.bossBar.hidden = true;
    this.el.bossBar.classList.remove("is-enraged");
    this.el.bossPhase.hidden = true;
  }

  updateBoss({ ratio, seals, enraged }) {
    this.el.bossBar.hidden = false;
    this.el.bossFill.style.width = Math.max(0, Math.min(1, ratio)) * 100 + "%";
    this.el.bossSeals.textContent = this.sdk.t("boss.seals", { n: seals });
    this.el.bossPhase.hidden = !enraged;
    this.el.bossBar.classList.toggle("is-enraged", !!enraged);
  }

  /* --------------------------------------------------------------- results */

  setResultScene(el, sceneId) {
    if (!el) return;
    el.style.backgroundImage = "url('" + assetUrl(scenePath(sceneId)) + "')";
  }

  showComplete({ level, score, turns, flipCap, timeLeft, stars, newBest }) {
    this.setResultScene(this.el.completeScene, level.scene);
    this.el.completeEyebrow.textContent = this.sdk.t("game.chapterStart", {
      roman: roman(level.id),
      name: this.sdk.t(levelNameKey(level.id)),
    });
    this.renderStars(this.el.completeStars, stars);
    this.el.completeScore.textContent = formatScore(score);
    this.el.completeTurns.textContent = flipCap ? turns + " / " + flipCap : turns;
    this.el.completeTime.textContent = formatTime(timeLeft);
    this.el.completeBadge.hidden = !newBest;
    this.el.nextLabel.textContent = this.sdk.t("complete.next");
    this.openModal("complete");
  }

  showGameover({ level, score, reason = "time", turns, flipCap }) {
    const why = reason === "flips" ? "flips" : "time";
    this.setResultScene(this.el.gameoverScene, level.scene);
    this.el.gameoverReason.textContent = this.sdk.t("gameover." + why + ".reason");
    this.el.gameoverSubtitle.textContent = this.sdk.t("gameover." + why + ".subtitle");
    this.el.gameoverScore.textContent = formatScore(score);
    this.el.gameoverFlips.textContent = flipCap ? turns + " / " + flipCap : turns;
    this.openModal("gameover");
  }

  showVictory({ score, pairs, turns, flipCap }) {
    this.setResultScene(this.el.victoryScene, 9);
    this.renderStars(this.el.victoryStars, 3);
    this.el.victoryScore.textContent = formatScore(score);
    this.el.victoryPairs.textContent = pairs;
    this.el.victoryTurns.textContent = flipCap ? turns + " / " + flipCap : turns;
    this.openModal("victory");
  }

  renderStars(container, count) {
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const star = document.createElement("span");
      star.className = "star" + (i < count ? " is-on" : "");
      star.innerHTML = ICONS.star;
      container.appendChild(star);
    }
  }

  showBossIntro(level) {
    this.el.bossImg.src = assetUrl(PLATES.boss);
    this.el.bossPortrait.src = assetUrl(PLATES.boss);
    this.el.bossIntroSeals.textContent = this.sdk.t("boss.seals", { n: level.pairs });
    this.openModal("boss");
  }

  /* -------------------------------------------------------------- settings */

  refreshSettings() {
    const s = this.sdk.save.settings;
    this.el.setMusic.checked = !!s.music;
    this.el.setSfx.checked = !!s.sfx;
    this.el.setMusicVol.value = Math.round(s.musicVolume * 100);
    this.el.setSfxVol.value = Math.round(s.sfxVolume * 100);
    this.el.setReduced.checked = !!s.reducedMotion;
    this.el.settingsCredits.textContent = this.sdk.t("settings.credits", { version: this.cfg.version });
    this.el.settingsLang.textContent = this.sdk.t("settings.language", {
      lang: this.sdk.i18n.meta.label,
    });
  }

  syncSoundButtons() {
    const s = this.sdk.save.settings;
    ["#btn-music", "#btn-music-game"].forEach((sel) => {
      const btn = $(sel);
      if (!btn) return;
      btn.classList.toggle("is-off", !s.music);
      btn.innerHTML = ICONS[s.music ? "music" : "muted"];
      btn.dataset.seeded = "1";
      btn.setAttribute("aria-pressed", s.music ? "true" : "false");
    });
    ["#btn-sfx", "#btn-sfx-game"].forEach((sel) => {
      const btn = $(sel);
      if (!btn) return;
      btn.classList.toggle("is-off", !s.sfx);
      btn.innerHTML = ICONS[s.sfx ? "sound" : "muted"];
      btn.dataset.seeded = "1";
      btn.setAttribute("aria-pressed", s.sfx ? "true" : "false");
    });
  }

  /* ----------------------------------------------------------------- toasts */

  toast(message, ms = 2600) {
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    this.el.toastRoot.appendChild(node);
    setTimeout(() => {
      node.classList.add("is-out");
      setTimeout(() => node.remove(), 320);
    }, ms);
  }
}
