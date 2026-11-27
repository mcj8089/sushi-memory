/* =========================================================================
   Boot
   -------------------------------------------------------------------------
   Builds the SDK, paints the shell, checks the domain lock, preloads the
   painted plates, then wires every button, modal and keyboard shortcut.
   The engine owns the rules; this file only translates intent into calls.
   ========================================================================= */

import { $, $$, getParam, prefersReducedMotion } from "./core/utils.js";
import { getLevel } from "../config/levels.js";
import { AmbientSystem } from "./art/effects.js";
import { preloadArt, preloadFonts, allImages } from "./art/textures.js";
import { GameSDK } from "./sdk/sdk.js";
import { Screens } from "./ui/screens.js";
import { ShareStudio } from "./ui/share.js";
import { Board } from "./game/board.js";
import { GameEngine } from "./game/engine.js";

const sdk = new GameSDK().init();
const app = $("#app");

const ambient = new AmbientSystem($("#ambient"), { reduced: sdk.save.settings.reducedMotion });
const screens = new Screens({ sdk, config: sdk.game, ambient });
sdk.i18n.apply(document);
applyMotion(sdk.save.settings.reducedMotion);

let board = null;
let engine = null;
let share = null;

function applyMotion(on) {
  const reduce = !!on || prefersReducedMotion();
  document.documentElement.classList.toggle("reduce-motion", reduce);
  ambient.setReducedMotion(reduce);
}

/* ------------------------------------------------------------------ domain */

if (!sdk.canPlay()) {
  lockDomain();
} else {
  boot();
}

function lockDomain() {
  const node = $("#domain-screen");
  node.hidden = false;
  sdk.i18n.apply(node);
  const count = $("#domain-countdown");
  sdk.analytics.init();
  sdk.track("domain_blocked", {
    host: window.location.hostname || "",
    reason: sdk.guard.state.reason,
  });
  sdk.guard.startRedirect((left) => {
    count.textContent = left > 0 ? sdk.t("domain.countdown", { n: left }) : sdk.t("domain.redirecting");
  });
}

/* -------------------------------------------------------------------- boot */

function boot() {
  screens.show("splash");
  sdk.analytics.init();
  buildGame();
  bindDomainLinks();
  setupSplash();
}

function buildGame() {
  board = new Board({
    board: $("#board"),
    frame: $("#board-frame"),
    stage: $("#stage"),
    fxLayer: $("#fx-layer"),
    sdk,
    config: sdk.game,
  });

  engine = new GameEngine({
    sdk,
    config: sdk.game,
    screens,
    board,
    ambient,
    fogEl: $("#board-fog"),
    tutorialLayer: $("#tutorial-layer"),
  });

  share = new ShareStudio({
    sdk,
    config: sdk.game,
    canvas: $("#share-canvas"),
    openModal: () => screens.openModal("share"),
    onToast: (message) => screens.toast(message),
    elements: {
      nickname: $("#share-nickname"),
      caption: $("#share-caption"),
      channels: $("#share-channels"),
      download: $("#btn-download-card"),
      native: $("#btn-native-share"),
      copyCaption: $("#btn-copy-caption"),
      copyLink: $("#btn-copy-link"),
      canvas: $("#share-canvas"),
    },
  });

  screens.onPickLevel = (id) => {
    engine.requestLevel(id, { carryScore: 0, origin: "chapters" });
  };

  bindUI();
  bindKeyboard();

  if (getParam("debug") === "1") {
    window.__HM__ = { sdk, screens, engine, board, share, ambient };
    setupShotMode();
  }
}

/* ------------------------------------------------------- marketing shots
   Debug-only (?debug=1&shot=...) so a headless browser can capture real
   frames of each screen without a human in the loop. */

function setupShotMode() {
  const shot = getParam("shot");
  if (!shot) return;
  const enter = $("#btn-enter");
  const go = () => {
    if (enter.disabled) { setTimeout(go, 200); return; }
    enter.click();
    setTimeout(run, 700);
  };
  const run = () => {
    if (shot === "menu") return;
    if (shot === "chapters") { screens.show("chapters"); return; }
    if (shot === "complete") {
      screens.show("game");
      screens.showComplete({ level: getLevel(6), score: 2450, turns: 11, flipCap: getLevel(6).flips, timeLeft: 96, stars: 3, newBest: true });
      return;
    }
    const levelId = shot === "boss" ? 14 : parseInt((shot.match(/\d+/) || ["1"])[0], 10);
    engine.requestLevel(levelId, { carryScore: 0, origin: "chapters", skipBossIntro: shot !== "boss" });
  };
  go();
}

/* ------------------------------------------------------------------ splash */

function setupSplash() {
  const wax = $("#splash-fill");
  const percent = $("#splash-percent");
  const track = $("#splash-track");
  const line = $("#splash-line");
  const enter = $("#btn-enter");
  const total = allImages().length;
  const started = performance.now();
  let painted = 0;

  const paint = (done) => {
    painted = Math.max(painted, done);
    const pct = Math.round((painted / total) * 100);
    wax.style.width = pct + "%";
    percent.textContent = pct + "%";
    track.setAttribute("aria-valuenow", String(pct));
  };
  paint(0);

  const ready = () => {
    if (enter.dataset.ready === "1") return;
    enter.dataset.ready = "1";
    app.classList.add("is-ready");
    enter.disabled = false;
    paint(total);
    line.textContent = sdk.t("splash.ready");
    sdk.track("game_ready", { ms: Math.round(performance.now() - started), assets: total });
    enter.focus({ preventScroll: true });
  };

  const floor = new Promise((resolve) => setTimeout(resolve, 900));
  const art = preloadArt((done) => paint(done));
  const fonts = preloadFonts();
  Promise.all([art, fonts, floor])
    .then(ready)
    .catch(ready);

  enter.addEventListener("click", enterCounter);
}

function enterCounter() {
  if (!share) return;
  const enter = $("#btn-enter");
  if (enter.disabled) return;
  enter.disabled = true;
  screens.show("menu");
  sdk.save.patch({ stats: { sessions: (sdk.save.stats.sessions || 0) + 1 } });
  sdk.track("session_enter", { resumed: !!sdk.save.data.run });
  sdk.audio.unlock().then((ok) => {
    if (!ok) return;
    sdk.audio.playSfx("unlock", { throttle: 0 });
    sdk.audio.playMusic("counter");
    sdk.audio.preloadSfx(["flip", "match", "wrong", "hint", "click", "shuffle", "tick"]);
  });
}

/* --------------------------------------------------------------- buttons */

function bindDomainLinks() {
  $$("a[data-external]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      sdk.openExternal(link.href);
    });
  });
}

function bindUI() {
  $("#btn-play").addEventListener("click", startFromMenu);
  $("#btn-chapters").addEventListener("click", () => {
    screens.show("chapters");
    sdk.track("chapters_open");
  });
  $("#btn-chapters-back").addEventListener("click", () => screens.show("menu"));

  $("#btn-howto").addEventListener("click", () => screens.openModal("howto"));
  $("#btn-howto-start").addEventListener("click", () => {
    screens.closeAllModals();
    startFromMenu();
  });
  $("#btn-howto-replay").addEventListener("click", () => engine.replayTutorial());

  $("#btn-settings").addEventListener("click", () => {
    screens.refreshSettings();
    screens.openModal("settings");
  });
  $("#btn-pause-settings").addEventListener("click", () => {
    screens.refreshSettings();
    screens.openModal("settings");
  });

  $("#btn-share-menu").addEventListener("click", () => share.open({ kind: "menu" }));
  $("#btn-complete-share").addEventListener("click", () => share.open(shareContext()));
  $("#btn-gameover-share").addEventListener("click", () => share.open(shareContext()));
  $("#btn-victory-share").addEventListener("click", () => share.open(shareContext()));

  $("#btn-music").addEventListener("click", () => toggleMusic());
  $("#btn-music-game").addEventListener("click", () => toggleMusic());
  $("#btn-sfx").addEventListener("click", () => toggleSfx());
  $("#btn-sfx-game").addEventListener("click", () => toggleSfx());

  $("#btn-pause").addEventListener("click", () => engine.pause());
  $("#btn-hint").addEventListener("click", () => engine.hint());
  $("#btn-resume").addEventListener("click", () => engine.resume());

  $("#btn-restart").addEventListener("click", async () => {
    const ok = await screens.confirm(sdk.t("pause.restart"), sdk.t("pause.confirmQuitBody"));
    if (ok) engine.restartLevel();
  });
  $("#btn-quit").addEventListener("click", async () => {
    const ok = await screens.confirm(sdk.t("pause.confirmQuitTitle"), sdk.t("pause.confirmQuitBody"));
    if (ok) engine.quitToMenu();
  });

  $("#btn-next").addEventListener("click", () => engine.nextLevel());
  $("#btn-complete-chapters").addEventListener("click", () => engine.exitTo("chapters"));
  $("#btn-retry").addEventListener("click", () => engine.retry());
  $("#btn-gameover-chapters").addEventListener("click", () => engine.exitTo("chapters"));
  $("#btn-victory-again").addEventListener("click", () => engine.playAgain());
  $("#btn-victory-chapters").addEventListener("click", () => engine.exitTo("chapters"));

  $("#btn-begin-duel").addEventListener("click", () => engine.beginPending());
  $("#btn-boss-back").addEventListener("click", () => engine.cancelPending());

  $("#btn-confirm-yes").addEventListener("click", () => screens.settleConfirm(true));
  $("#btn-confirm-no").addEventListener("click", () => screens.settleConfirm(false));

  $$("[data-close]").forEach((button) => {
    button.addEventListener("click", () => screens.closeModal());
  });
  $("#modal-backdrop").addEventListener("click", () => {
    const top = screens.topModal();
    if (!top) return;
    if (top === "pause" || top === "settings" || top === "howto" || top === "share") screens.closeModal();
  });

  bindSettings();

  window.addEventListener("beforeunload", () => {
    if (engine && engine.inGame) sdk.audio.stopMusic(0.3);
  });
}

function startFromMenu() {
  const target = screens.playTarget();
  engine.requestLevel(target.levelId, {
    carryScore: target.carryScore,
    origin: "menu",
  });
}

function shareContext() {
  const outcome = engine.lastOutcome;
  if (outcome && (outcome.kind === "level" || outcome.kind === "gameover" || outcome.kind === "victory")) {
    return outcome;
  }
  return { kind: "menu" };
}

function toggleMusic() {
  const on = !sdk.save.settings.music;
  sdk.save.setSetting("music", on);
  sdk.audio.setMusicEnabled(on);
  screens.refreshMenu();
  sdk.track("setting_change", { key: "music", value: on });
}

function toggleSfx() {
  const on = !sdk.save.settings.sfx;
  sdk.save.setSetting("sfx", on);
  sdk.audio.setSfxEnabled(on);
  screens.refreshMenu();
  if (on) sdk.audio.playSfx("click", { throttle: 0 });
  sdk.track("setting_change", { key: "sfx", value: on });
}

/* --------------------------------------------------------------- settings */

function bindSettings() {
  $("#set-music").addEventListener("change", (event) => {
    const on = event.target.checked;
    sdk.save.setSetting("music", on);
    sdk.audio.setMusicEnabled(on);
    screens.refreshMenu();
    sdk.track("setting_change", { key: "music", value: on });
  });

  $("#set-sfx").addEventListener("change", (event) => {
    const on = event.target.checked;
    sdk.save.setSetting("sfx", on);
    sdk.audio.setSfxEnabled(on);
    screens.refreshMenu();
    if (on) sdk.audio.playSfx("click", { throttle: 0 });
    sdk.track("setting_change", { key: "sfx", value: on });
  });

  const musicVol = $("#set-music-vol");
  musicVol.addEventListener("input", () => {
    const value = Number(musicVol.value) / 100;
    sdk.audio.setMusicVolume(value);
    sdk.audio.setMusicEnabled(true);
    $("#set-music").checked = true;
    screens.refreshMenu();
  });
  musicVol.addEventListener("change", () => {
    sdk.save.setSetting("musicVolume", Number(musicVol.value) / 100);
    sdk.save.setSetting("music", true);
  });

  const sfxVol = $("#set-sfx-vol");
  sfxVol.addEventListener("input", () => {
    const value = Number(sfxVol.value) / 100;
    sdk.audio.setSfxVolume(value);
    sdk.audio.setSfxEnabled(true);
    $("#set-sfx").checked = true;
  });
  sfxVol.addEventListener("change", () => {
    sdk.save.setSetting("sfxVolume", Number(sfxVol.value) / 100);
    sdk.save.setSetting("sfx", true);
    screens.refreshMenu();
    sdk.audio.playSfx("click", { throttle: 0 });
  });

  $("#set-reduced").addEventListener("change", (event) => {
    const on = event.target.checked;
    sdk.save.setSetting("reducedMotion", on);
    applyMotion(on);
    sdk.track("setting_change", { key: "reducedMotion", value: on });
  });

  $("#btn-replay-tutorial").addEventListener("click", () => {
    engine.replayTutorial();
  });

  $("#btn-reset").addEventListener("click", async () => {
    const ok = await screens.confirm(sdk.t("settings.reset"), sdk.t("settings.resetHint"));
    if (!ok) return;
    sdk.save.resetProgress();
    sdk.syncAudioFromSave();
    screens.refreshSettings();
    screens.syncSoundButtons();
    screens.closeAllModals();
    applyMotion(sdk.save.settings.reducedMotion);
    if (engine.inGame) engine.exitTo("menu");
    else screens.show("menu");
    screens.refreshMenu();
    screens.toast(sdk.t("toast.resetDone"));
    sdk.track("progress_reset");
  });
}

/* --------------------------------------------------------------- keyboard */

function bindKeyboard() {
  document.addEventListener("keydown", (event) => {
    if (screens.current === "splash") {
      const enter = $("#btn-enter");
      if (!enter.disabled && (event.key === "Enter" || event.key === " ")) {
        const onButton = document.activeElement === enter;
        if (!onButton) {
          event.preventDefault();
          enterCounter();
        }
      }
      return;
    }

    if (event.key === "Escape") {
      escape();
      return;
    }

    if (screens.current !== "game" || screens.modalOpen) return;
    if (engine.tutorialActive) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = (event.target && event.target.tagName ? event.target.tagName : "").toLowerCase();
    if (tag === "input" || tag === "textarea") return;

    const direction = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" }[event.key];
    if (direction) {
      event.preventDefault();
      board.focusDirection(direction);
      return;
    }
    if (event.key === "h" || event.key === "H") {
      event.preventDefault();
      engine.hint();
      return;
    }
    if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      toggleMusic();
      return;
    }
    if (event.key === "p" || event.key === "P") {
      event.preventDefault();
      if (engine.state === "playing") engine.pause();
      return;
    }
  });
}

function escape() {
  const top = screens.topModal();
  if (top === "confirm") {
    screens.settleConfirm(false);
    return;
  }
  if (top === "boss") {
    engine.cancelPending();
    return;
  }
  if (top === "pause" || top === "settings" || top === "howto" || top === "share") {
    screens.closeModal();
    return;
  }
  if (top) return;
  if (engine.state === "playing" && !engine.tutorialActive) engine.pause();
}

/* ----------------------------------------------------------- tab visibility */

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    ambient.setPaused(true);
    if (engine && engine.state === "playing" && !screens.modalOpen && !engine.tutorialActive) {
      engine.pause();
    }
    return;
  }
  ambient.setPaused(false);
  if (engine) engine.lastTs = performance.now();
});
