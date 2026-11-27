/* =========================================================================
   Sushi Sensei Memory — game configuration
   Every tunable value lives here or in levels.js / locales.js.
   ========================================================================= */

export const GAME_CONFIG = {
  id: "sushi-memory",
  name: "Sushi Sensei Memory",
  brand: "Pipy Games",
  brandUrl: "https://pipygames.com",
  gameUrl: "https://pipygames.com/games/sushi-memory/",
  version: "1.0.0",
  saveKey: "sushi-memory.save.v1",

  locale: {
    default: "en",
    supported: ["en", "zh"],
    queryParam: "lang",
    /* Language is a deploy-time choice: no in-game switch by design. */
    allowSwitch: false,
  },

  audio: {
    music: 0.42,
    sfx: 0.8,
    fadeSeconds: 1.1,
    bgm: { counter: "assets/audio/bgm-counter.mp3", kitchen: "assets/audio/bgm-kitchen.mp3" },
    sfxBase: "assets/audio/sfx/",
  },

  scoring: {
    match: 100,
    /* A failed pair costs points, so a careless run can actually go backwards.
       The deduction never drops below the score the course started with. */
    missPenalty: 20,
    drainPerTick: 5,
    drainTickMs: 20,
    /* Streak Platter: consecutive matches without a miss multiply the
       next match's score. Index = streak count (capped at the last step). */
    streakMultipliers: [1, 1.5, 2, 3],
    /* Golden Roe Gunkan refunds seconds when matched. */
    goldBonusSeconds: 8,
  },

  stars: {
    three: { timeRatio: 0.45, turnSlack: 0.18 },
    two: { timeRatio: 0.22, turnSlack: 0.55 },
  },

  tutorial: {
    enabled: true,
    idleHintMs: 9000,
    pairHintMs: 6500,
    firstLevelOnly: true,
    bossHint: true,
  },

  hints: {
    perChapter: 3,
    revealMs: 1500,
    cooldownMs: 8000,
  },

  analytics: {
    enabled: true,
    debug: false,
    ga4MeasurementId: "",
    endpoint: "",
    flushMs: 15000,
  },

  share: {
    hashtags: "#SushiMemory #PipyGames",
    channels: ["facebook", "x", "reddit", "whatsapp", "telegram", "linkedin", "youtube", "tiktok", "instagram"],
    cardSize: { w: 1080, h: 1350 },
  },

  visuals: {
    dprCap: 2,
    ambient: true,
    sceneBlurPx: 1.5,
    cardAspect: 0.722,
  },

  boss: {
    /* The Final Order duel vs Head Chef Tanuki. Every matched plate cancels
       one order ticket. Skills are telegraphed then resolved by the engine:
       fog     -> Steam Veil        (pot steam hides part of the board)
       cackle  -> Conductor Rattle  (the counter rattles and Tanuki taunts)
       shuffle -> Conveyor Spin     (plates slide to brand-new seats) */
    fogInterval: 24,
    fogIntervalEnraged: 17,
    fogFirstAt: 14,
    cackleInterval: 31,
    cackleIntervalEnraged: 21,
    cackleFirstAt: 24,
    cackleSeconds: 6,
    shuffleAtRemaining: [18, 9],
    enrageAtRatio: 0.5,
    warnSeconds: 1.5,
    fogSeconds: 4.2,
    fogCoverage: 0.42,
    fogCoverageEnraged: 0.58,
  },

  transitions: {
    screenMs: 620,
    cardDealMs: 520,
    dealStaggerMs: 22,
    mismatchMs: 780,
    matchHoldMs: 420,
  },
};