/* =========================================================================
   Game engine
   -------------------------------------------------------------------------
   Owns the rules: the lantern timer, cumulative score and its count-up,
   chapter progression, the Streak Platter combo, hints, pause/visibility,
   the tutorial gate and Chef Tanuki's Final Order duel. Presentation is
   delegated to Screens, the counter layout to Board, boss pacing to BossDuel.
   ========================================================================= */

import { $, formatScore, formatTime } from "../core/utils.js";
import { buildDeck } from "./cards.js";
import { shakeScreen } from "../art/effects.js";
import { BossDuel } from "./boss.js";
import { Tutorial } from "./tutorial.js";
import { getLevel, levelNameKey, roman, TOTAL_LEVELS, flipBudget } from "../../config/levels.js";

const BOSS_ICONS = { fog: "eye", shuffle: "sparkle", cackle: "lantern" };

export class GameEngine {
  constructor({ sdk, config, screens, board, ambient, fogEl, tutorialLayer }) {
    this.sdk = sdk;
    this.cfg = config;
    this.screens = screens;
    this.board = board;
    this.ambient = ambient;
    this.fogEl = fogEl;

    this.level = null;
    this.levelId = 0;
    this.state = "idle";
    this.runScore = 0;
    this.displayScore = 0;
    this.levelStartScore = 0;
    this.turns = 0;
    this.streak = 0;
    this.timeLeft = 0;
    this.totalTime = 0;
    this.hints = 0;
    this.hintLockedUntil = 0;
    this.timerRunning = false;
    this.tutorialActive = false;
    this.forceTutorial = false;
    this.expired = false;
    this.lastOutcome = null;
    this.pending = null;
    this.pendingOrigin = "menu";

    this.hurryShown = false;
    this.lastPairShown = false;
    this.missStreak = 0;
    this.lastAction = 0;
    this.lastNudge = 0;
    this.lastLanternSecond = -1;
    this.lastTs = 0;
    this.raf = 0;
    this.timers = new Set();
    this.scoreRate = this.cfg.scoring.drainPerTick / Math.max(1, this.cfg.scoring.drainTickMs / 1000);

    this.tutorial = new Tutorial({
      layer: tutorialLayer,
      board,
      sdk,
      config: this.cfg,
      onDone: () => this.tutorialFinished(),
      onStep: (id, index) => this.sdk.track("tutorial_step", { id, index }),
    });

    this.boss = new BossDuel({
      config: this.cfg,
      sdk,
      onWarn: (skill) => this.warnBossSkill(skill),
      onSkill: (skill, data) => this.applyBossSkill(skill, data),
      onEnrage: () => this.bossEnraged(),
      onTaunt: (index) => this.bossTaunt(index),
    });

    board.onFlip = (card) => this.handleFlip(card);
    board.onAttempt = () => this.handleAttempt();
    board.onMatch = (a, b, pairsLeft) => this.handleMatch(a, b, pairsLeft);
    board.onMismatch = () => this.handleMismatch();
    board.onComplete = () => this.handleComplete();
    board.onDealDone = () => this.handleDealDone();
    board.onHintDone = () => this.handleHintDone();

    this.onVisibility = () => {
      if (document.hidden) {
        this.hiddenAt = Date.now();
      } else {
        this.lastTs = performance.now();
        if (this.hiddenAt && Date.now() - this.hiddenAt > 2000 && this.state === "playing") {
          this.screens.whisper(this.sdk.t("game.pausedAuto"));
          this.lastAction = Date.now();
        }
        this.hiddenAt = 0;
      }
    };
    document.addEventListener("visibilitychange", this.onVisibility);

    this.tick = this.tick.bind(this);
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /* --------------------------------------------------------------- queries */

  get inGame() {
    return this.state === "playing" || this.state === "paused";
  }

  get busy() {
    return this.state !== "playing";
  }

  activeNow() {
    return (
      this.state === "playing" &&
      this.timerRunning &&
      !this.tutorialActive &&
      !document.hidden &&
      !this.screens.modalOpen
    );
  }

  hintDisabled() {
    return this.hints <= 0 || Date.now() < this.hintLockedUntil || this.board.busy || this.board.locked;
  }

  /* --------------------------------------------------------------- flow */

  requestLevel(levelId, opts = {}) {
    const level = getLevel(levelId);
    const carryScore = Math.max(0, Math.round(opts.carryScore || 0));
    this.pending = {
      levelId: level.id,
      carryScore,
      tutorial: !!opts.tutorial,
      origin: opts.origin || "menu",
    };
    this.pendingOrigin = this.pending.origin;
    if (level.boss && !opts.skipBossIntro) {
      this.screens.closeAllModals();
      this.screens.showBossIntro(level);
      this.sdk.audio.playSfx("boss-roar", { throttle: 0 });
      this.sdk.audio.playMusic("kitchen");
      this.sdk.track("boss_intro", { level: level.id });
      return;
    }
    this.pending = null;
    this.startLevel(level.id, { carryScore, tutorial: opts.tutorial, origin: opts.origin });
  }

  beginPending() {
    const request = this.pending;
    if (!request) return;
    this.pending = null;
    this.screens.closeModal();
    this.startLevel(request.levelId, {
      carryScore: request.carryScore,
      tutorial: request.tutorial,
      origin: request.origin,
    });
  }

  cancelPending() {
    const origin = this.pending ? this.pending.origin : this.pendingOrigin;
    this.pending = null;
    this.screens.closeModal();
    this.sdk.audio.playMusic("counter");
    this.screens.show(origin === "chapters" ? "chapters" : "menu");
    this.sdk.track("boss_intro_cancel");
  }

  startLevel(levelId, opts = {}) {
    const level = getLevel(levelId);
    this.state = "idle";
    this.timerRunning = false;
    this.screens.closeAllModals();
    this.tutorial.stop();
    this.boss.stop();
    this.clearTimers();
    if (this.fogEl) this.fogEl.classList.remove("is-active");
    this.ambient.setBoss(false);

    this.level = level;
    this.levelId = level.id;
    this.state = "playing";
    this.runScore = Math.max(0, Math.round(opts.carryScore || 0));
    this.displayScore = this.runScore;
    this.levelStartScore = this.runScore;
    this.turns = 0;
    this.flipCap = level.flips || flipBudget(level);
    this.outOfFlips = false;
    this.streak = 0;
    this.hints = this.cfg.hints.perChapter;
    this.hintLockedUntil = 0;
    this.timeLeft = level.time;
    this.totalTime = level.time;
    this.expired = false;
    this.hurryShown = false;
    this.flipsShown = false;
    this.lastPairShown = false;
    this.missStreak = 0;
    this.lastLanternSecond = -1;
    this.lastAction = Date.now();
    this.lastNudge = this.lastAction;
    this.forceTutorial = !!opts.tutorial;
    this.tutorialActive = false;
    this.lastTs = performance.now();

    this.screens.show("game");
    this.screens.setLevelHud(level);
    this.ambient.setMode("game");
    this.ambient.setBoss(!!level.boss);
    if (level.boss) {
      this.boss.configure(level.pairs);
      this.screens.showBossBar();
      this.refreshBossBar();
    }
    this.screens.updateHud({
      score: this.runScore,
      turns: 0,
      flipCap: this.flipCap,
      streak: 0,
      timeLeft: this.timeLeft,
      totalTime: this.totalTime,
      hints: this.hints,
      hintDisabled: false,
    });
    this.sdk.save.startRun(level.id, this.runScore);
    this.board.start(level, buildDeck(level.pairs, level.id, level));
    this.audioForLevel(level);
    this.sdk.track("level_start", {
      level: level.id,
      pairs: level.pairs,
      boss: !!level.boss,
      carry: this.runScore,
    });
  }

  audioForLevel(level) {
    if (level.boss) this.sdk.audio.playMusic("kitchen");
    else this.sdk.audio.playMusic("counter");
  }

  /* ---------------------------------------------------------- board events */

  handleDealDone() {
    if (this.state !== "playing") return;
    this.timerRunning = true;
    this.lastAction = Date.now();
    this.lastNudge = this.lastAction;
    if (this.level && this.level.boss) {
      this.boss.start();
      this.refreshBossBar();
      if (this.cfg.tutorial.bossHint && !this.sdk.save.data.flags.bossTip) {
        this.sdk.save.patch({ flags: { bossTip: true } });
        this.setEngineTimer(() => {
          if (this.state !== "playing") return;
          this.screens.skillToast({
            icon: "crown",
            title: this.sdk.t("tutorial.bossTitle"),
            body: this.sdk.t("tutorial.bossBody"),
          });
        }, 900);
      }
    }
    const wantsTutorial =
      this.forceTutorial ||
      (this.level.id === 1 &&
        this.cfg.tutorial.enabled &&
        this.cfg.tutorial.firstLevelOnly &&
        !this.sdk.save.data.tutorialDone);
    if (wantsTutorial) this.startTutorial();
  }

  handleFlip(card) {
    this.lastAction = Date.now();
    this.tutorial.notifyFlip(card);
  }

  handleAttempt() {
    if (this.state !== "playing" && this.state !== "paused") return;
    this.turns += 1;
    this.outOfFlips = this.turns >= this.flipCap;
    this.sdk.save.registerTurn();
    this.lastAction = Date.now();
  }

  handleMatch(a, b, pairsLeft) {
    if (this.state !== "playing" && this.state !== "paused") return;
    this.streak += 1;
    this.missStreak = 0;
    const steps = this.cfg.scoring.streakMultipliers || [1];
    const mult = steps[Math.min(this.streak - 1, steps.length - 1)];
    const gained = Math.round(this.cfg.scoring.match * mult);
    this.runScore += gained;
    if (this.streak >= 2) {
      this.screens.skillToast({
        icon: "flame",
        title: this.sdk.t("combo.title"),
        body: this.sdk.t("combo.body", { mult: this.fmtMult(mult), gained }),
      });
    }
    if (a.type.gold || b.type.gold) {
      const bonus = this.cfg.scoring.goldBonusSeconds || 0;
      if (bonus) {
        this.timeLeft += bonus;
        this.lastLanternSecond = -1;
        this.sdk.audio.playSfx("unlock", { throttle: 0 });
        this.screens.whisper(this.sdk.t("combo.gold", { n: bonus }), 3200);
        this.sdk.track("gold_plate", { level: this.levelId, seconds: bonus });
      }
    }
    this.lastAction = Date.now();
    this.sdk.save.registerMatch();
    this.tutorial.notifyMatch();
    if (this.level.boss) {
      this.boss.registerMatch(pairsLeft);
      this.refreshBossBar();
    }
    if (pairsLeft === 1 && !this.lastPairShown) {
      this.lastPairShown = true;
      this.screens.whisper(this.sdk.t("game.lastPair"));
    }
    this.sdk.track("pair_match", { level: this.levelId, pairsLeft, streak: this.streak });
    if (pairsLeft > 0 && (this.expired || this.outOfFlips)) {
      this.gameOver(this.expired ? "time" : "flips");
    }
  }

  fmtMult(mult) {
    return Number.isInteger(mult) ? String(mult) : mult.toFixed(1);
  }

  handleMismatch() {
    if (this.state !== "playing" && this.state !== "paused") return;
    if (this.streak >= 2) this.screens.whisper(this.sdk.t("combo.broken"));
    this.streak = 0;
    this.missStreak += 1;
    const penalty = this.cfg.scoring.missPenalty || 0;
    if (penalty) this.runScore = Math.max(this.levelStartScore, this.runScore - penalty);
    this.lastAction = Date.now();
    if (this.missStreak === 2) this.screens.whisper(this.sdk.t("game.matchHint"));
    if (this.outOfFlips) this.gameOver("flips");
    else if (this.expired) this.gameOver("time");
  }

  handleComplete() {
    if (this.state !== "playing" && this.state !== "paused") return;
    this.finishLevel();
  }

  handleHintDone() {
    this.lastAction = Date.now();
    if (this.expired) this.gameOver();
  }

  /* --------------------------------------------------------------- tutorial */

  startTutorial() {
    this.tutorialActive = true;
    this.forceTutorial = false;
    this.screens.whisper("");
    this.tutorial.start();
  }

  tutorialFinished() {
    this.tutorialActive = false;
    this.forceTutorial = false;
    this.lastAction = Date.now();
    this.lastNudge = this.lastAction;
    this.lastTs = performance.now();
    this.screens.toast(this.sdk.t("toast.tutorialDone"), 1600);
  }

  replayTutorial() {
    if (this.state === "playing" || this.state === "paused") {
      if (this.tutorialActive) return true;
      if (this.board.busy || this.board.pending || this.board.remainingPairs() < 1) {
        this.screens.toast(this.sdk.t("tutorial.busy"));
        return false;
      }
      this.screens.closeAllModals();
      this.screens.hideSkill();
      this.startTutorial();
      this.sdk.track("tutorial_replay", { level: this.levelId });
      return true;
    }
    this.screens.closeAllModals();
    this.requestLevel(1, { carryScore: 0, tutorial: true, origin: "menu" });
    return true;
  }

  /* ------------------------------------------------------------------ hints */

  hint() {
    if (this.state !== "playing" || this.tutorialActive || this.screens.modalOpen) return;
    if (!this.board.canClick || this.board.pending) return;
    if (this.hints <= 0) {
      this.screens.toast(this.sdk.t("game.noHints"));
      return;
    }
    if (Date.now() < this.hintLockedUntil) return;
    const pair = this.board.hintTarget();
    if (!pair) {
      this.screens.toast(this.sdk.t("game.noHints"));
      return;
    }
    if (!this.board.revealPair(pair[0].type.id)) return;
    this.hints -= 1;
    this.hintLockedUntil = Date.now() + this.cfg.hints.revealMs + this.cfg.hints.cooldownMs;
    this.lastAction = Date.now();
    this.sdk.save.registerHint();
    this.sdk.audio.playSfx("hint", { throttle: 0 });
    this.screens.whisper(this.sdk.t("game.hintUsed"));
    this.sdk.track("hint_used", { level: this.levelId, left: this.hints });
  }

  /* -------------------------------------------------------------------- boss */

  refreshBossBar() {
    this.screens.updateBoss({
      ratio: this.boss.hpRatio,
      seals: this.boss.sealsLeft,
      enraged: this.boss.enraged,
    });
  }

  warnBossSkill(skill) {
    const seconds = this.cfg.boss.cackleSeconds;
    const body = skill === "cackle" ? this.sdk.t("game.cackle", { n: seconds }) : this.sdk.t("game." + skill);
    this.screens.skillToast({
      icon: BOSS_ICONS[skill] || "crown",
      title: this.sdk.t("boss." + skill),
      body,
    });
    this.sdk.audio.playSfx("click", { throttle: 140 });
    this.sdk.track("boss_warning", { skill });
  }

  applyBossSkill(skill, data) {
    if (!this.level || !this.level.boss) return;
    if (skill === "fog") {
      const count = this.board.fog(Math.round(data.seconds * 1000), data.coverage);
      if (count && this.fogEl) {
        this.fogEl.classList.add("is-active");
        this.setEngineTimer(() => this.fogEl.classList.remove("is-active"), Math.round(data.seconds * 1000));
      }
      this.sdk.audio.playSfx("fog", { throttle: 0 });
      this.screens.whisper(this.sdk.t("game.fog"));
    } else if (skill === "shuffle") {
      if (this.board.shuffleUnmatched()) {
        this.screens.whisper(this.sdk.t("game.shuffle"));
      }
    } else if (skill === "cackle") {
      this.timeLeft = Math.max(0, this.timeLeft - data.seconds);
      this.lastLanternSecond = -1;
      this.sdk.audio.playSfx("cackle", { throttle: 0 });
      shakeScreen(this.board.stage, true);
      this.screens.updateHud({ timeLeft: this.timeLeft, totalTime: this.totalTime });
    }
    this.sdk.track("boss_skill", { skill, level: this.levelId });
    if (this.timeLeft <= 0) this.gameOver();
  }

  bossEnraged() {
    this.refreshBossBar();
    this.screens.skillToast({
      icon: "flame",
      title: this.sdk.t("boss.enraged"),
      body: this.sdk.t("game.enraged"),
    });
    this.sdk.audio.playSfx("boss-roar", { throttle: 0 });
    shakeScreen(this.board.stage, true);
    this.sdk.track("boss_enraged", { level: this.levelId });
  }

  bossTaunt(index) {
    if (this.state !== "playing") return;
    this.screens.whisper(this.sdk.t("boss.taunt" + (index + 1)), 4200);
  }

  /* ---------------------------------------------------------------- results */

  starsFor(level) {
    const ratio = this.totalTime ? this.timeLeft / this.totalTime : 0;
    const three = this.cfg.stars.three;
    const two = this.cfg.stars.two;
    const pairs = level.pairs;
    if (ratio >= three.timeRatio && this.turns <= pairs + Math.ceil(pairs * three.turnSlack)) return 3;
    if (ratio >= two.timeRatio && this.turns <= pairs + Math.ceil(pairs * two.turnSlack)) return 2;
    return 1;
  }

  finishLevel() {
    if (this.level.boss) {
      this.finishBoss();
      return;
    }
    const level = this.level;
    const stars = this.starsFor(level);
    const timeLeft = Math.max(0, this.timeLeft);
    this.state = "complete";
    this.timerRunning = false;
    this.displayScore = this.runScore;
    this.boss.stop();
    this.tutorial.stop();
    this.board.freeze(true);
    this.ambient.setBoss(false);
    if (this.fogEl) this.fogEl.classList.remove("is-active");
    this.screens.closeAllModals();
    this.screens.hideBossBar();
    this.screens.hideSkill();
    this.screens.whisper("");

    const previousBest = this.sdk.save.data.levelBest[level.id] || 0;
    this.sdk.save.registerStars(level.id, stars);
    this.sdk.save.registerRun(level.id, this.runScore);
    this.lastOutcome = {
      kind: "level",
      levelId: level.id,
      score: this.runScore,
      best: this.sdk.save.bestScore,
      stars,
      turns: this.turns,
      timeLeft,
      pairs: level.pairs,
    };
    this.sdk.audio.playSfx("level-win", { throttle: 0 });
    this.sdk.audio.playMusic("counter");
    this.screens.showComplete({
      level,
      score: this.runScore,
      turns: this.turns,
      flipCap: this.flipCap,
      timeLeft,
      stars,
      newBest: this.runScore > previousBest,
    });
    this.sdk.track("level_complete", {
      level: level.id,
      score: this.runScore,
      turns: this.turns,
      timeLeft: Math.round(timeLeft),
      stars,
    });
  }

  finishBoss() {
    const level = this.level;
    const timeLeft = Math.max(0, this.timeLeft);
    this.state = "victory";
    this.timerRunning = false;
    this.displayScore = this.runScore;
    this.boss.stop();
    this.tutorial.stop();
    this.board.freeze(true);
    this.ambient.setBoss(false);
    if (this.fogEl) this.fogEl.classList.remove("is-active");
    this.screens.closeAllModals();
    this.screens.hideBossBar();
    this.screens.hideSkill();
    this.screens.whisper("");

    this.sdk.save.updateRun(level.id, this.runScore);
    this.sdk.save.registerBossDefeat();
    this.sdk.save.registerStars(level.id, 3);
    this.sdk.save.registerRun(level.id, this.runScore);
    this.lastOutcome = {
      kind: "victory",
      levelId: level.id,
      score: this.runScore,
      best: this.sdk.save.bestScore,
      stars: 3,
      turns: this.turns,
      timeLeft,
      pairs: level.pairs,
    };
    this.sdk.audio.playSfx("victory", { throttle: 0 });
    this.sdk.audio.playMusic("counter");
    this.board.celebrate();
    this.screens.showVictory({ score: this.runScore, pairs: level.pairs, turns: this.turns, flipCap: this.flipCap });
    this.sdk.track("boss_defeated", {
      level: level.id,
      score: this.runScore,
      turns: this.turns,
      timeLeft: Math.round(timeLeft),
    });
  }

  gameOver(reason = "time") {
    if (this.state !== "playing" && this.state !== "paused") return;
    const level = this.level;
    const attempt = this.runScore;
    this.state = "over";
    this.timerRunning = false;
    this.boss.stop();
    this.tutorial.stop();
    this.board.freeze(true);
    this.ambient.setBoss(false);
    if (this.fogEl) this.fogEl.classList.remove("is-active");
    this.screens.closeAllModals();
    this.screens.hideBossBar();
    this.screens.hideSkill();
    this.screens.whisper("");

    if (level) {
      this.sdk.save.updateRun(level.id, attempt);
      this.sdk.save.registerFailure();
      this.sdk.save.updateRun(level.id, this.levelStartScore);
    }
    this.lastOutcome = {
      kind: "gameover",
      levelId: level ? level.id : 1,
      score: attempt,
      best: this.sdk.save.bestScore,
      stars: 0,
      turns: this.turns,
      timeLeft: 0,
      pairs: level ? level.pairs : 0,
    };
    this.sdk.audio.playSfx("game-over", { throttle: 0 });
    this.sdk.audio.playMusic("counter");
    if (level) this.screens.showGameover({ level, score: attempt, reason, turns: this.turns, flipCap: this.flipCap });
    this.sdk.track("level_fail", {
      level: this.levelId,
      score: attempt,
      turns: this.turns,
      reason,
    });
  }

  /* -------------------------------------------------------------- navigation */

  pause() {
    if (this.state !== "playing" || this.tutorialActive || this.screens.modalOpen) return;
    this.state = "paused";
    this.board.freeze(true);
    this.screens.whisper("");
    const score = $("#pause-score");
    const turns = $("#pause-turns");
    const time = $("#pause-time");
    const eyebrow = $("#pause-eyebrow");
    if (score) score.textContent = formatScore(Math.round(this.displayScore));
    if (turns) turns.textContent = this.turns + " / " + this.flipCap;
    if (time) time.textContent = formatTime(this.timeLeft);
    if (eyebrow && this.level) {
      eyebrow.textContent = this.sdk.t("game.chapterStart", {
        roman: roman(this.level.id),
        name: this.sdk.t(levelNameKey(this.level.id)),
      });
    }
    this.screens.openModal("pause", {
      onClose: () => this.resumeFromModal(),
    });
    this.sdk.track("pause", { level: this.levelId });
  }

  resumeFromModal() {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.board.freeze(false);
    this.lastTs = performance.now();
    this.lastAction = Date.now();
    this.sdk.track("resume", { level: this.levelId });
  }

  resume() {
    if (this.state !== "paused") return;
    this.screens.closeModal();
  }

  restartLevel() {
    if (!this.level) return;
    this.startLevel(this.level.id, { carryScore: this.levelStartScore, origin: "game" });
  }

  retry() {
    if (!this.level) {
      this.screens.closeAllModals();
      this.screens.show("menu");
      return;
    }
    this.startLevel(this.level.id, { carryScore: this.levelStartScore, origin: "game" });
  }

  nextLevel() {
    const next = this.levelId + 1;
    if (next > TOTAL_LEVELS) {
      this.exitTo("chapters");
      return;
    }
    const carry = this.runScore;
    this.screens.closeAllModals();
    this.requestLevel(next, { carryScore: carry, origin: "chapters" });
  }

  playAgain() {
    this.screens.closeAllModals();
    this.startLevel(1, { carryScore: 0, origin: "game" });
  }

  quitToMenu() {
    this.exitTo("menu");
  }

  exitTo(screen) {
    this.state = "idle";
    this.timerRunning = false;
    this.tutorial.stop();
    this.boss.stop();
    this.clearTimers();
    this.board.freeze(true);
    this.ambient.setBoss(false);
    if (this.fogEl) this.fogEl.classList.remove("is-active");
    this.screens.hideBossBar();
    this.screens.hideSkill();
    this.screens.closeAllModals();
    this.screens.show(screen);
    this.sdk.audio.playMusic("counter");
    this.sdk.track("exit_to", { screen, level: this.levelId });
  }

  /* ------------------------------------------------------------------- loop */

  tick(ts) {
    const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0;
    this.lastTs = ts;

    if (this.activeNow()) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.level && this.level.boss) this.boss.tick(dt, this.board.canClick);
      if (this.displayScore < this.runScore) {
        this.displayScore = Math.min(this.runScore, this.displayScore + dt * this.scoreRate);
      } else if (this.displayScore > this.runScore) {
        this.displayScore = this.runScore;
      }
      this.screens.updateHud({
        score: Math.round(this.displayScore),
        turns: this.turns,
        flipCap: this.flipCap,
        streak: this.streak,
        timeLeft: this.timeLeft,
        totalTime: this.totalTime,
        hints: this.hints,
        hintDisabled: this.hintDisabled(),
      });
      this.contextHints();
      this.lanternTicks();
      if (this.timeLeft <= 0 && this.state === "playing") {
        if (this.board.busy) {
          this.expired = true;
        } else {
          this.gameOver();
        }
      }
    }

    this.raf = requestAnimationFrame(this.tick);
  }

  contextHints() {
    if (!this.board.canClick) return;
    const now = Date.now();
    if (this.board.remainingPairs() === 1 && !this.lastPairShown) {
      this.lastPairShown = true;
      this.screens.whisper(this.sdk.t("game.lastPair"));
    }
    if (this.timeLeft <= 15 && !this.hurryShown) {
      this.hurryShown = true;
      this.screens.whisper(this.sdk.t("game.hurry"));
    }
    const flipsLeft = this.flipCap - this.turns;
    if (flipsLeft <= 2 && !this.flipsShown) {
      this.flipsShown = true;
      this.screens.whisper(this.sdk.t("game.flipsLow", { n: Math.max(0, flipsLeft) }), 3400);
    }
    if (now - this.lastAction >= this.cfg.tutorial.idleHintMs && now - this.lastNudge >= this.cfg.tutorial.idleHintMs) {
      this.lastNudge = now;
      this.screens.whisper(this.sdk.t("game.idleHint"));
    }
  }

  lanternTicks() {
    if (this.timeLeft > 10) return;
    const second = Math.ceil(this.timeLeft);
    if (second <= 0 || second === this.lastLanternSecond) return;
    this.lastLanternSecond = second;
    this.sdk.audio.playSfx("tick", { throttle: 850, volume: 0.5 });
  }

  /* ---------------------------------------------------------------- helpers */

  setEngineTimer(fn, ms) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      fn();
    }, ms);
    this.timers.add(timer);
  }

  clearTimers() {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.clearTimers();
    this.tutorial.destroy();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.board.destroy();
  }
}
