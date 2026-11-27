/* =========================================================================
   Board
   -------------------------------------------------------------------------
   Absolute-positioned card table. Positions are computed from the free stage
   area instead of a fixed grid, so every chapter gets the largest possible
   card on both a 4K monitor and a 360 px phone (including the 72-card duel).
   The board owns flips, matches, fog and the physical shuffle; the engine
   owns score, time and boss pacing.
   ========================================================================= */

import { assetUrl, clamp, wait, shuffle } from "../core/utils.js";
import { cardArt, cardName } from "./cards.js";
import { PLATES } from "../art/textures.js";
import { spawnSparkles, spawnScorePop } from "../art/effects.js";

const ASPECT = 0.722;

export class Board {
  constructor({ board, frame, stage, fxLayer, sdk, config }) {
    this.boardEl = board;
    this.frame = frame;
    this.stage = stage;
    this.fxLayer = fxLayer;
    this.sdk = sdk;
    this.cfg = config;
    this.cards = [];
    this.level = null;
    this.pending = null;
    this.locked = true;
    this.busy = false;
    this.frozen = false;
    this.tutorialTarget = null;
    this.size = { w: 0, h: 0 };
    this.timers = new Set();
    this.generation = 0;

    /* Single callback surface, wired once by the engine. */
    this.onFlip = null;
    this.onAttempt = null;
    this.onMatch = null;
    this.onMismatch = null;
    this.onComplete = null;
    this.onDealDone = null;

    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(this.stage);
    this.onResize = () => this.layout();
    window.addEventListener("orientationchange", this.onResize);
  }

  /* ------------------------------------------------------------------ setup */

  start(level, deck) {
    this.reset();
    this.level = level;
    this.cards = deck.map((card, i) => ({ ...card, index: i, faceUp: false, matched: false, fogged: false }));
    this.boardEl.innerHTML = "";
    const back = "url('" + assetUrl(PLATES.cardBack) + "')";

    this.cards.forEach((card, i) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "card is-dealing";
      el.setAttribute("role", "gridcell");
      el.setAttribute("aria-label", this.sdk.t("a11y.flip", { n: i + 1 }));
      el.innerHTML =
        '<span class="card__inner">' +
        '<span class="card__face card__face--back"></span>' +
        '<span class="card__face card__face--front"></span>' +
        "</span>" +
        '<span class="card__fog"></span>';
      el.querySelector(".card__face--back").style.backgroundImage = back;
      el.querySelector(".card__face--front").style.backgroundImage =
        "url('" + assetUrl(cardArt(card.type)) + "')";
      const face = el.querySelector(".card__face--front");
      face.setAttribute("role", "img");
      face.setAttribute("aria-label", cardName(card.type, this.sdk.i18n.locale));
      el.addEventListener("click", () => this.click(card));
      el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          this.click(card);
        }
      });
      card.el = el;
      this.boardEl.appendChild(el);
    });

    this.layout();
    this.boardEl.classList.add("is-dealing");
    this.deal();
  }

  async deal() {
    const generation = this.generation;
    const n = this.cards.length;
    const stagger = clamp(680 / Math.max(1, n), 4, 22);
    const watchdog = setTimeout(() => {
      this.timers.delete(watchdog);
      if (generation === this.generation) this.finishDeal();
    }, n * stagger + 1600);
    this.timers.add(watchdog);
    const anims = this.cards.map((card, i) =>
      card.el.animate(
        [
          { opacity: 0, transform: "translateY(-26px) rotate(-5deg) scale(.86)" },
          { opacity: 1, transform: "translateY(0) rotate(0deg) scale(1)" },
        ],
        { duration: 400, delay: i * stagger, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }
      )
    );
    await Promise.all(anims.map((a) => a.finished.catch(() => null)));
    if (generation !== this.generation) return;
    this.finishDeal();
  }

  finishDeal() {
    if (!this.locked) return;
    this.cards.forEach((card) => {
      card.el.classList.remove("is-dealing");
      card.el.getAnimations().forEach((a) => a.cancel());
      card.el.style.opacity = "";
    });
    this.boardEl.classList.remove("is-dealing");
    this.locked = false;
    if (this.onDealDone) this.onDealDone();
  }

  reset() {
    this.generation += 1;
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    this.cards.forEach((c) => c.el && c.el.remove());
    this.cards = [];
    this.pending = null;
    this.busy = false;
    this.locked = true;
    this.frozen = false;
    this.boardEl.innerHTML = "";
    this.boardEl.classList.remove("is-dealing", "is-shuffling");
    if (this.fxLayer) this.fxLayer.innerHTML = "";
    this.tutorialTarget = null;
  }

  destroy() {
    this.reset();
    this.ro.disconnect();
    window.removeEventListener("orientationchange", this.onResize);
  }

  /* ----------------------------------------------------------------- layout */

  layout() {
    if (!this.cards.length) return;
    const rect = this.stage.getBoundingClientRect();
    const stageW = rect.width;
    const stageH = rect.height;
    if (stageW < 40 || stageH < 40) return;

    const portrait = stageH > stageW * 1.02 || stageW < 620;
    let fw;
    let fh;
    let inset;
    if (portrait) {
      fw = stageW;
      fh = stageH;
      inset = { l: 0.052, r: 0.052, t: 0.03, b: 0.03 };
    } else {
      fw = stageW;
      fh = fw / 1.8349;
      if (fh > stageH) {
        fh = stageH;
        fw = fh * 1.8349;
      }
      inset = { l: 0.052, r: 0.048, t: 0.055, b: 0.108 };
    }

    const fl = (stageW - fw) / 2;
    const ft = (stageH - fh) / 2;
    this.frame.style.width = fw + "px";
    this.frame.style.height = fh + "px";
    this.frame.style.left = fl + "px";
    this.frame.style.top = ft + "px";
    this.frame.style.backgroundImage =
      "url('" + assetUrl(portrait ? PLATES.tablePortrait : PLATES.table) + "')";

    const innerX = fw * inset.l;
    const innerY = fh * inset.t;
    const innerW = fw * (1 - inset.l - inset.r);
    const innerH = fh * (1 - inset.t - inset.b);
    const n = this.cards.length;

    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const gap = clamp(Math.min(innerW, innerH) * 0.014, 3, 10);
      const cw = (innerW - gap * (cols - 1)) / cols;
      const ch = (innerH - gap * (rows - 1)) / rows;
      const w = Math.min(cw, ch * ASPECT);
      if (!best || w > best.w + 0.05) best = { cols, rows, w, h: w / ASPECT, gap };
    }

    const { cols, rows, w, h, gap } = best;
    const totalH = rows * h + (rows - 1) * gap;
    const y0 = innerY + (innerH - totalH) / 2;
    this.size = { w, h, gap, frameW: fw, frameH: fh, innerW, innerH };

    this.cards.forEach((card, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const inRow = Math.min(cols, n - r * cols);
      const rowW = inRow * w + (inRow - 1) * gap;
      const x0 = innerX + (innerW - rowW) / 2;
      const el = card.el;
      if (!el) return;
      el.style.left = x0 + c * (w + gap) + "px";
      el.style.top = y0 + r * (h + gap) + "px";
      el.style.width = w + "px";
      el.style.height = h + "px";
    });
  }

  /* -------------------------------------------------------------- interaction */

  get canClick() {
    return !this.locked && !this.busy && !this.frozen;
  }

  click(card) {
    if (!this.canClick || !card || card.matched || card.faceUp || card.fogged) return;
    this.flipUp(card);
    if (!this.pending) {
      this.pending = card;
      if (this.onFlip) this.onFlip(card);
      return;
    }
    const first = this.pending;
    this.pending = null;
    if (this.onAttempt) this.onAttempt();

    if (first.type.id === card.type.id) {
      this.busy = true;
      this.match(first, card);
    } else {
      this.busy = true;
      this.mismatch(first, card);
    }
  }

  flipUp(card) {
    card.faceUp = true;
    card.el.classList.add("is-up");
    card.el.setAttribute("aria-label", this.sdk.t("a11y.flip", { n: card.index + 1 }));
    this.sdk.audio.playSfx("flip", { throttle: 60, rate: 0.96 + Math.random() * 0.08 });
  }

  flipDown(card) {
    card.faceUp = false;
    card.el.classList.remove("is-up");
    card.el.setAttribute("aria-label", this.sdk.t("a11y.faceDown", { n: card.index + 1 }));
  }

  async match(a, b) {
    const generation = this.generation;
    await wait(this.cfg.transitions.matchHoldMs);
    if (generation !== this.generation) return;
    a.matched = true;
    b.matched = true;
    a.el.classList.add("is-matched");
    b.el.classList.add("is-matched");
    a.el.setAttribute("aria-label", this.sdk.t("a11y.matched", { name: cardName(a.type, this.sdk.i18n.locale) }));
    b.el.setAttribute("aria-label", this.sdk.t("a11y.matched", { name: cardName(b.type, this.sdk.i18n.locale) }));
    this.sparkleCard(a);
    this.sparkleCard(b);
    this.sdk.audio.playSfx("match", { throttle: 0 });
    const pairsLeft = this.cards.filter((c) => !c.matched).length / 2;
    this.popScore(a, b);
    this.busy = false;
    if (this.onMatch) this.onMatch(a, b, pairsLeft);
    if (pairsLeft === 0) {
      this.locked = true;
      await wait(420);
      if (generation !== this.generation) return;
      if (this.onComplete) this.onComplete();
    }
  }

  async mismatch(a, b) {
    const generation = this.generation;
    a.el.classList.add("is-wrong");
    b.el.classList.add("is-wrong");
    this.sdk.audio.playSfx("wrong", { throttle: 100 });
    await wait(this.cfg.transitions.mismatchMs);
    if (generation !== this.generation) return;
    a.el.classList.remove("is-wrong");
    b.el.classList.remove("is-wrong");
    this.flipDown(a);
    this.flipDown(b);
    this.busy = false;
    if (this.onMismatch) this.onMismatch(a, b);
  }

  focusDirection(dir) {
    const pool = this.cards.filter((card) => card.el && !card.matched);
    if (!pool.length) return;
    const active = document.activeElement && document.activeElement.closest
      ? document.activeElement.closest(".card")
      : null;
    const current = pool.find((card) => card.el === active);
    if (!current) {
      pool[0].el.focus({ preventScroll: true });
      return;
    }
    const a = current.el.getBoundingClientRect();
    const ax = a.left + a.width / 2;
    const ay = a.top + a.height / 2;
    let best = null;
    let bestCost = Infinity;
    pool.forEach((card) => {
      if (card === current) return;
      const r = card.el.getBoundingClientRect();
      const dx = r.left + r.width / 2 - ax;
      const dy = r.top + r.height / 2 - ay;
      const along = dir === "left" ? -dx : dir === "right" ? dx : dir === "up" ? -dy : dy;
      if (along < Math.min(6, a.width * 0.3)) return;
      const across = Math.abs(dir === "left" || dir === "right" ? dy : dx);
      const cost = along + across * 1.8;
      if (cost < bestCost) {
        bestCost = cost;
        best = card;
      }
    });
    if (best) best.el.focus({ preventScroll: true });
  }

  sparkleCard(card, count = 12) {
    const point = this.centerOf(card);
    spawnSparkles(this.fxLayer, point.x, point.y, { count, radius: Math.max(40, this.size.w * 0.8) });
  }

  popScore(a, b) {
    const ca = this.centerOf(a);
    const cb = this.centerOf(b);
    const text = this.sdk.t("game.scorePop", { n: this.cfg.scoring.match });
    spawnScorePop(this.fxLayer, (ca.x + cb.x) / 2, (ca.y + cb.y) / 2, text);
  }

  centerOf(card) {
    const r = card.el.getBoundingClientRect();
    const l = this.stage.getBoundingClientRect();
    return { x: r.left - l.left + r.width / 2, y: r.top - l.top + r.height / 2, rect: r };
  }

  /* -------------------------------------------------------------------- hints */

  revealPair(typeId) {
    const pool = this.cards.filter((c) => !c.matched && c.type.id === typeId && !c.fogged);
    if (pool.length < 2) return false;
    const pair = pool.slice(0, 2);
    this.busy = true;
    pair.forEach((c) => {
      if (!c.faceUp) this.flipUp(c);
      c.el.classList.add("is-hinted");
    });
    const timer = setTimeout(() => {
      pair.forEach((c) => {
        c.el.classList.remove("is-hinted");
        if (!c.matched && c.faceUp) this.flipDown(c);
      });
      this.busy = false;
      this.timers.delete(timer);
      if (this.onHintDone) this.onHintDone();
    }, this.cfg.hints.revealMs);
    this.timers.add(timer);
    return true;
  }

  hintTarget() {
    const unmatched = this.cards.filter((c) => !c.matched);
    if (unmatched.length < 2) return null;
    const byType = new Map();
    unmatched.forEach((c) => {
      const list = byType.get(c.type.id) || [];
      list.push(c);
      byType.set(c.type.id, list);
    });
    const options = [];
    byType.forEach((list) => {
      if (list.length === 2) options.push(list);
    });
    if (!options.length) return null;
    return options[Math.floor(Math.random() * options.length)];
  }

  twinOf(card) {
    return this.cards.find((c) => c !== card && c.type.id === card.type.id && !c.matched) || null;
  }

  /* --------------------------------------------------------------------- fog */

  fog(ms, coverage) {
    const candidates = this.cards.filter((c) => !c.matched && !c.faceUp && !c.fogged);
    if (!candidates.length) return 0;
    const count = Math.max(1, Math.round(candidates.length * coverage));
    const chosen = shuffle(candidates).slice(0, count);
    chosen.forEach((c) => {
      c.fogged = true;
      c.el.classList.add("is-fogged");
      c.el.setAttribute("aria-label", this.sdk.t("a11y.fogged"));
    });
    const timer = setTimeout(() => {
      chosen.forEach((c) => {
        c.fogged = false;
        c.el.classList.remove("is-fogged");
        c.el.setAttribute("aria-label", c.faceUp ? this.sdk.t("a11y.flip", { n: c.index + 1 }) : this.sdk.t("a11y.faceDown", { n: c.index + 1 }));
      });
      this.timers.delete(timer);
    }, ms);
    this.timers.add(timer);
    return chosen.length;
  }

  clearFog() {
    this.cards.forEach((c) => {
      if (!c.fogged) return;
      c.fogged = false;
      c.el.classList.remove("is-fogged");
    });
  }

  /* ----------------------------------------------------------------- shuffle */

  shuffleUnmatched() {
    const indices = [];
    this.cards.forEach((c, i) => {
      if (!c.matched) indices.push(i);
    });
    if (indices.length < 4) return false;

    const before = new Map();
    indices.forEach((i) => before.set(this.cards[i], this.cards[i].el.getBoundingClientRect()));

    const items = indices.map((i) => this.cards[i]);
    const mixed = shuffle(items);
    indices.forEach((i, k) => {
      this.cards[i] = mixed[k];
    });

    this.boardEl.classList.add("is-shuffling");
    this.cards.forEach((c) => this.boardEl.appendChild(c.el));
    this.layout();

    const row = this.cards[0];
    if (row) void row.el.offsetWidth;

    indices.forEach((i) => {
      const card = this.cards[i];
      const prev = before.get(card);
      const next = card.el.getBoundingClientRect();
      if (!prev) return;
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      card.el.animate(
        [
          { transform: "translate(" + dx + "px," + dy + "px) rotate(" + (Math.random() * 14 - 7) + "deg)", zIndex: 3 },
          { transform: "translate(0,0) rotate(0)", zIndex: 0 },
        ],
        { duration: 620, easing: "cubic-bezier(.2,.8,.2,1)" }
      );
    });

    setTimeout(() => this.boardEl.classList.remove("is-shuffling"), 640);
    this.sdk.audio.playSfx("shuffle", { throttle: 0 });
    return true;
  }

  /* ------------------------------------------------------------------ tutorial */

  focusCard(card) {
    if (this.tutorialTarget && this.tutorialTarget !== card) {
      this.tutorialTarget.el.classList.remove("is-tutorial-target");
    }
    this.tutorialTarget = card;
    if (card) card.el.classList.add("is-tutorial-target");
  }

  clearFocus() {
    if (this.tutorialTarget) this.tutorialTarget.el.classList.remove("is-tutorial-target");
    this.tutorialTarget = null;
  }

  faceDownCards() {
    return this.cards.filter((c) => !c.matched && !c.faceUp);
  }

  freeze(on) {
    this.frozen = !!on;
  }

  celebrate() {
    if (!this.fxLayer) return;
    const l = this.stage.getBoundingClientRect();
    this.cards.forEach((c) => {
      if (Math.random() < 0.55) {
        const p = this.centerOf(c);
        spawnSparkles(this.fxLayer, p.x, p.y, { count: 4, radius: 50 });
      }
    });
    void l;
  }

  remainingPairs() {
    return this.cards.filter((c) => !c.matched).length / 2;
  }
}
