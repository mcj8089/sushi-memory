/* =========================================================================
   Ad SDK reservation
   -------------------------------------------------------------------------
   No ads ship enabled in this build. The shared SDK reads this file and
   exposes frequency-capped hooks, so a publisher can switch on a channel,
   paste slot IDs and go live without touching game code.

   provider:
     "none"       – silence (default)
     "adsense"    – Google AdSense / Ad Manager
     "gamemonetize" / "gamepix" – HTML5 portal SDKs
     "house"      – internal promo card, no external network
   ========================================================================= */

export const ADS_CONFIG = {
  enabled: false,
  provider: "none",
  testMode: true,
  debug: false,

  slots: {
    menuBanner: "",
    levelComplete: "",
    gameOver: "",
    pause: "",
    rewardedHint: "",
  },

  channels: {
    desktop: true,
    mobile: true,
    embed: false,
  },

  interstitial: {
    enabled: true,
    everyLevels: 3,
    skipFirstLevels: 2,
    minSessionSeconds: 120,
    cooldownSeconds: 90,
    placements: ["levelComplete", "gameOver"],
  },

  banner: {
    enabled: false,
    placement: "menuBanner",
    refreshSeconds: 45,
  },

  rewarded: {
    enabled: false,
    placement: "rewardedHint",
    cooldownSeconds: 120,
    rewardHints: 1,
  },

  consent: {
    requireConsent: false,
    consentKey: "sushi-memory.ads-consent",
  },
};