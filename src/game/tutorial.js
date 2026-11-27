/* =========================================================================
   First-run tutorial
   -------------------------------------------------------------------------
   Five illustrated steps: a welcome card, two guided taps on real cards,
   then pointers at the timer and turn counters. The overlay lets only the
   highlighted card receive input, so a new player cannot wander off the
   script. Skipping or replaying is handled by the engine and settings.
   ========================================================================= */

import { $, clamp } from "../core/utils.js";
import { GUIDE_HAND, GUIDE_CURSOR } from "../ui/icons.js";

const FINE_POINTER = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

export class Tutorial {
  constructor({ layer, board, sdk, config, onDone, onStep }) {
    this.layer = layer;
    this.board = board;
    this.sdk = sdk;
    this.cfg = config.tutorial;
    this.onDone = onDone || function () {};
    this.onStep = onStep || function () {};

    this.active = false;
    this.suspended = false;
    this.index = 0;
    this.steps = [];
    this.firstCard = null;
    this.target = null;
    this.targetEl = null;
    this.timers = new Set();
    this.dom = null;

    this.onGuardClick = (event) => this.guard(event, "click");
    this.onGuardKey = (event) => this.guard(event, "key");
    this.onResize = () => this.reposition();
  }

  get step() {
    return this.steps[this.index] || null;
  }

  buildSteps() {
    return [
      { id: "intro", title: "tutorial.startTitle", body: "tutorial.startBody", next: "tutorial.startButton", center: true },
      { id: "flip", title: "tutorial.step1Title", body: "tutorial.step1Body", prompt: "tutorial.tapFirst", interactive: true },
      { id: "twin", title: "tutorial.step2Title", body: "tutorial.step2Body", prompt: "tutorial.tapTwin", interactive: true },
      { id: "timer", title: "tutorial.step3Title", body: "tutorial.step3Body", targetSel: "#hud-time-stat", next: "common.next" },
      { id: "turns", title: "tutorial.step4Title", body: "tutorial.step4Body", targetSel: "#hud-turns-stat", next: "tutorial.finish" },
    ];
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.suspended = false;
    this.index = 0;
    this.firstCard = null;
    this.steps = this.buildSteps();
    this.board.freeze(true);
    this.board.clearFocus();
    this.build();
    this.layer.hidden = false;
    this.addGuards();
    this.render();
    this.sdk.audio.playSfx("tutorial", { throttle: 0 });
    this.sdk.track("tutorial_start");
  }

  build() {
    const t = this.sdk.t;
    this.layer.innerHTML =
      '<div class="tut__veil"></div>' +
      '<div class="tut__ring" hidden></div>' +
      '<div class="tut__prompt" hidden></div>' +
      '<div class="tut__guide" hidden>' + (FINE_POINTER ? GUIDE_CURSOR : GUIDE_HAND) + "</div>" +
      '<div class="tut__bubble" role="dialog" aria-modal="false" aria-labelledby="tut-title">' +
      '<div class="tut__step"><span>' + t("howto.title") + '</span><span class="tut__count"></span></div>' +
      '<h3 class="tut__title" id="tut-title"></h3>' +
      '<p class="tut__body"></p>' +
      '<div class="tut__keys"></div>' +
      '<div class="tut__foot">' +
      '<button class="tut__skip" type="button">' + t("tutorial.skip") + "</button>" +
      '<button class="tut__next" type="button"></button>' +
      "</div></div>";

    this.dom = {
      veil: $(".tut__veil", this.layer),
      ring: $(".tut__ring", this.layer),
      prompt: $(".tut__prompt", this.layer),
      guide: $(".tut__guide", this.layer),
      bubble: $(".tut__bubble", this.layer),
      count: $(".tut__count", this.layer),
      title: $(".tut__title", this.layer),
      body: $(".tut__body", this.layer),
      keys: $(".tut__keys", this.layer),
      next: $(".tut__next", this.layer),
      skip: $(".tut__skip", this.layer),
    };
    this.dom.guide.className = FINE_POINTER ? "tut__cursor" : "tut__hand";

    this.dom.next.addEventListener("click", () => this.next());
    this.dom.skip.addEventListener("click", () => this.finish(true));
    window.addEventListener("resize", this.onResize);
  }

  addGuards() {
    window.addEventListener("click", this.onGuardClick, true);
    window.addEventListener("keydown", this.onGuardKey, true);
  }

  removeGuards() {
    window.removeEventListener("click", this.onGuardClick, true);
    window.removeEventListener("keydown", this.onGuardKey, true);
  }

  guard(event, kind) {
    if (!this.active || this.suspended || !this.dom) return;
    const step = this.step;
    if (!step) return;
    const inBubble = event.target && event.target.closest && event.target.closest(".tut__bubble");
    if (inBubble) return;

    if (!step.interactive) {
      if (this.layer.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (kind === "key") {
      if (event.key !== "Enter" && event.key !== " ") return;
      const active = document.activeElement;
      const card = active && active.closest ? active.closest(".card") : null;
      if (card && this.target && card === this.target.el) return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const card = event.target && event.target.closest ? event.target.closest(".card") : null;
    if (card && this.target && card === this.target.el) return;
    event.preventDefault();
    event.stopPropagation();
  }

  pickFirstTarget() {
    const pool = this.board.faceDownCards().filter((card) => this.board.twinOf(card));
    if (!pool.length) return null;
    return pool[Math.floor(pool.length / 2)];
  }

  interactiveTarget(step) {
    if (step.id === "twin" && this.firstCard) {
      const twin = this.board.twinOf(this.firstCard);
      if (twin && !twin.matched && !twin.faceUp) return twin;
    }
    return this.pickFirstTarget();
  }

  render() {
    const step = this.step;
    if (!step) return this.finish(false);
    const t = this.sdk.t;
    this.board.clearFocus();
    this.target = null;
    this.targetEl = null;
    this.dom.ring.hidden = true;
    this.dom.prompt.hidden = true;
    this.dom.guide.hidden = true;
    this.dom.keys.innerHTML = "";
    this.dom.bubble.classList.remove("is-center", "is-above");
    this.dom.count.textContent = t("tutorial.step", { current: this.index + 1, total: this.steps.length });
    this.dom.title.textContent = t(step.title);
    this.dom.body.textContent = t(step.body);

    if (step.interactive) {
      this.target = this.interactiveTarget(step);
      if (!this.target) return this.finish(false);
      this.board.freeze(false);
      this.board.focusCard(this.target);
      this.targetEl = this.target.el;
      this.dom.ring.hidden = false;
      this.dom.prompt.hidden = false;
      this.dom.prompt.textContent = t(
        FINE_POINTER
          ? step.id === "twin" ? "tutorial.clickTwin" : "tutorial.clickFirst"
          : step.prompt
      );
      this.dom.guide.hidden = false;
      this.dom.next.hidden = true;
      this.dom.keys.innerHTML = FINE_POINTER
        ? "<kbd>Tab</kbd><kbd>Enter</kbd><kbd>Space</kbd>"
        : "<kbd>" + t("common.tap") + "</kbd>";
    } else {
      this.board.freeze(true);
      this.dom.next.hidden = false;
      this.dom.next.textContent = t(step.next || "common.next");
      if (step.targetSel) {
        this.targetEl = $(step.targetSel);
        if (this.targetEl) {
          this.dom.ring.hidden = false;
          this.dom.bubble.classList.add("is-above");
        }
      }
      this.board.clearFocus();
    }

    requestAnimationFrame(() => {
      this.reposition();
      this.dom.bubble.classList.add("is-show");
    });
    this.onStep(step.id, this.index);
  }

  reposition() {
    if (!this.active || !this.dom) return;
    const step = this.step;
    if (!step || !this.targetEl) {
      this.dom.bubble.classList.add("is-center");
      this.dom.bubble.style.left = "50%";
      this.dom.bubble.style.top = "50%";
      return;
    }
    const lr = this.layer.getBoundingClientRect();
    const r = this.targetEl.getBoundingClientRect();
    if (!r.width || !lr.width) return;
    const cx = clamp(r.left - lr.left + r.width / 2, 60, lr.width - 60);
    const cy = r.top - lr.top + r.height / 2;
    const ringW = r.width + 10;
    const ringH = r.height + 10;

    this.dom.ring.style.left = cx + "px";
    this.dom.ring.style.top = cy + "px";
    this.dom.ring.style.width = ringW + "px";
    this.dom.ring.style.height = ringH + "px";
    this.dom.ring.style.transform = "translate(-50%, -50%)";

    const isCard = this.styleIsCard();
    if (!this.dom.prompt.hidden) {
      this.dom.prompt.style.left = cx + "px";
      this.dom.prompt.style.top = cy - ringH / 2 - 26 + "px";
    }
    if (!this.dom.guide.hidden) {
      const gw = isCard ? (FINE_POINTER ? 54 : 88) : 0;
      const tipX = FINE_POINTER ? 11 : 45;
      const tipY = FINE_POINTER ? 5 : 18;
      this.dom.guide.style.left = cx - tipX + (isCard ? 12 : 0) + "px";
      this.dom.guide.style.top = cy - tipY + "px";
      void gw;
    }

    const bubbleW = Math.min(340, lr.width * 0.86);
    const bubbleH = this.dom.bubble.offsetHeight || 210;
    const aboveSpace = cy - ringH / 2;
    let top;
    if (aboveSpace > bubbleH + 46) {
      top = cy - ringH / 2 - bubbleH / 2 - 28;
      this.dom.bubble.classList.remove("is-above");
    } else {
      top = cy + ringH / 2 + bubbleH / 2 + 28;
      this.dom.bubble.classList.add("is-above");
    }
    top = clamp(top, bubbleH / 2 + 14, lr.height - bubbleH / 2 - 14);
    this.dom.bubble.classList.remove("is-center");
    this.dom.bubble.style.left = clamp(cx, bubbleW / 2 + 14, lr.width - bubbleW / 2 - 14) + "px";
    this.dom.bubble.style.top = top + "px";
  }

  styleIsCard() {
    return !!(this.targetEl && this.targetEl.classList && this.targetEl.classList.contains("card"));
  }

  later(fn, ms) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      fn();
    }, ms);
    this.timers.add(timer);
  }

  notifyFlip(card) {
    if (!this.active || this.suspended) return;
    const step = this.step;
    if (!step || step.id !== "flip") return;
    if (!this.target || card !== this.target) return;
    this.firstCard = card;
    this.dom.bubble.classList.remove("is-show");
    this.later(() => {
      this.index = 2;
      this.render();
    }, 420);
  }

  notifyMatch() {
    if (!this.active || this.suspended) return;
    const step = this.step;
    if (!step || step.id !== "twin") return;
    this.dom.bubble.classList.remove("is-show");
    this.dom.title.textContent = this.sdk.t("tutorial.nice");
    this.later(() => {
      this.index = 3;
      this.render();
    }, 800);
  }

  next() {
    if (!this.active) return;
    this.sdk.audio.playSfx("click", { throttle: 80 });
    this.dom.bubble.classList.remove("is-show");
    if (this.index >= this.steps.length - 1) {
      this.later(() => this.finish(false), 220);
      return;
    }
    this.later(() => {
      this.index += 1;
      this.render();
    }, 220);
  }

  setSuspended(on) {
    if (!this.active) return;
    this.suspended = !!on;
    this.layer.hidden = !!on;
    if (on) this.board.freeze(true);
    else {
      this.layer.hidden = false;
      if (this.step && this.step.interactive) this.board.freeze(false);
      this.reposition();
    }
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.suspended = false;
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.removeGuards();
    window.removeEventListener("resize", this.onResize);
    this.board.clearFocus();
    this.board.freeze(false);
    this.layer.hidden = true;
    this.layer.innerHTML = "";
    this.dom = null;
    this.firstCard = null;
    this.target = null;
    this.targetEl = null;
  }

  finish(skipped) {
    if (!this.active) return;
    this.stop();
    this.sdk.save.patch({ tutorialDone: true });
    this.sdk.track("tutorial_done", { skipped: !!skipped });
    this.onDone({ skipped: !!skipped });
  }

  destroy() {
    this.stop();
  }
}
