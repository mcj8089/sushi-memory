/* =========================================================================
   Chef Tanuki’s Final Order duel
   -------------------------------------------------------------------------
   A duel scheduler, not an AI: every seal broken by the player shortens the
   King's patience. Skills are telegraphed with a warning, then resolved by
   the engine so the board, HUD and sound stay in sync. Time is accumulated
   from the main loop instead of wall-clock timers, which keeps the duel
   frozen while the game is paused or a modal is open.
   ========================================================================= */

export class BossDuel {
  constructor({ config, sdk, onWarn, onSkill, onEnrage, onTaunt }) {
    this.cfg = config.boss;
    this.sdk = sdk;
    this.onWarn = onWarn || function () {};
    this.onSkill = onSkill || function () {};
    this.onEnrage = onEnrage || function () {};
    this.onTaunt = onTaunt || function () {};

    this.total = 0;
    this.sealsLeft = 0;
    this.clock = 0;
    this.nextFog = 0;
    this.nextCackle = 0;
    this.queue = [];
    this.current = null;
    this.thresholds = [];
    this.enraged = false;
    this.running = false;
    this.tauntIndex = 0;
  }

  configure(totalPairs) {
    this.total = Math.max(1, totalPairs);
    this.sealsLeft = this.total;
    this.clock = 0;
    this.nextFog = this.cfg.fogFirstAt;
    this.nextCackle = this.cfg.cackleFirstAt;
    this.queue = [];
    this.current = null;
    this.enraged = false;
    this.thresholds = (this.cfg.shuffleAtRemaining || []).slice();
    this.tauntIndex = 0;
  }

  start() {
    this.running = true;
    this.nextFog = Math.max(4, this.cfg.fogFirstAt * 0.72);
    this.nextCackle = Math.max(8, this.cfg.cackleFirstAt * 0.72);
  }

  stop() {
    this.running = false;
    this.queue = [];
    this.current = null;
  }

  get hpRatio() {
    return this.total ? Math.max(0, this.sealsLeft / this.total) : 0;
  }

  get progress() {
    return this.total ? 1 - this.sealsLeft / this.total : 0;
  }

  get fogInterval() {
    return this.enraged ? this.cfg.fogIntervalEnraged : this.cfg.fogInterval;
  }

  get cackleInterval() {
    return this.enraged ? this.cfg.cackleIntervalEnraged : this.cfg.cackleInterval;
  }

  enqueue(skill, warn = 0.9) {
    this.queue.push({ skill, warn });
  }

  registerMatch(pairsLeft) {
    if (!this.running) return;
    this.sealsLeft = Math.max(0, pairsLeft);

    while (this.thresholds.length && pairsLeft <= this.thresholds[0]) {
      this.thresholds.shift();
      this.enqueue("shuffle", 1.1);
    }

    if (!this.enraged && this.sealsLeft <= this.total * this.cfg.enrageAtRatio) {
      this.enraged = true;
      this.onEnrage();
      this.nextFog = Math.min(this.nextFog, this.clock + 4);
      this.nextCackle = Math.min(this.nextCackle, this.clock + 7);
      this.enqueue("fog", 1.2);
    }

    if (this.sealsLeft <= 0) this.running = false;
  }

  tick(dt, canAct) {
    if (!this.running) return;
    this.clock += dt;

    if (this.current) {
      this.current.left -= dt;
      if (this.current.left > 0) return;
      if (!canAct) {
        this.current.left = 0;
        return;
      }
      const skill = this.current.skill;
      this.current = null;
      this.fire(skill);
      return;
    }

    if (this.queue.length) {
      const next = this.queue.shift();
      this.current = { skill: next.skill, left: next.warn };
      if (next.warn > 0) this.onWarn(next.skill, next.warn);
      if (next.warn <= 0) {
        this.current = null;
        this.fire(next.skill);
      }
      return;
    }

    if (this.clock >= this.nextFog) {
      this.nextFog = this.clock + this.fogInterval;
      this.enqueue("fog", this.cfg.warnSeconds);
    } else if (this.clock >= this.nextCackle) {
      this.nextCackle = this.clock + this.cackleInterval;
      this.enqueue("cackle", this.cfg.warnSeconds);
    }
  }

  fire(skill) {
    if (skill === "fog") {
      this.onSkill("fog", {
        seconds: this.cfg.fogSeconds,
        coverage: this.enraged ? this.cfg.fogCoverageEnraged : this.cfg.fogCoverage,
      });
      return;
    }
    if (skill === "cackle") {
      this.onSkill("cackle", { seconds: this.cfg.cackleSeconds });
      this.onTaunt(this.tauntIndex);
      this.tauntIndex = (this.tauntIndex + 1) % 3;
      return;
    }
    if (skill === "shuffle") {
      this.onSkill("shuffle", {});
    }
  }
}
