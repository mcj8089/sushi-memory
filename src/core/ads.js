/* =========================================================================
   Ads facade
   -------------------------------------------------------------------------
   Ships silent (ADS_CONFIG.enabled = false). The hooks below are the
   integration points a publisher needs: placements, per-channel switches,
   level cadence, session warm-up, cooldown and a rewarded-hint slot.
   Nothing here runs, and no network is touched, until ads are enabled.
   ========================================================================= */

export class AdManager {
  constructor(cfg, analytics, i18n) {
    this.cfg = cfg;
    this.analytics = analytics;
    this.i18n = i18n;
    this.sessionStart = Date.now();
    this.levelsSinceAd = 0;
    this.lastShownAt = 0;
    this.lastRewardAt = 0;
    this.activeLayer = null;
  }

  get channel() {
    if (window.self !== window.top) return "embed";
    return window.matchMedia && window.matchMedia("(pointer: coarse)").matches ? "mobile" : "desktop";
  }

  get ready() {
    if (!this.cfg.enabled) return false;
    if (!this.cfg.channels[this.channel]) return false;
    if (this.cfg.consent && this.cfg.consent.requireConsent) {
      try {
        if (!window.localStorage.getItem(this.cfg.consent.consentKey)) return false;
      } catch (err) {
        return false;
      }
    }
    return this.cfg.provider !== "none";
  }

  recordLevel() {
    this.levelsSinceAd += 1;
  }

  slotFor(placement) {
    return (this.cfg.slots && this.cfg.slots[placement]) || "";
  }

  canShowInterstitial(placement) {
    if (!this.ready) return false;
    if (!this.cfg.interstitial.enabled) return false;
    if ((this.cfg.interstitial.placements || []).indexOf(placement) < 0) return false;
    if (!this.slotFor(placement)) return false;
    const sessionSeconds = (Date.now() - this.sessionStart) / 1000;
    if (sessionSeconds < (this.cfg.interstitial.minSessionSeconds || 0)) return false;
    if (this.levelsSinceAd < (this.cfg.interstitial.skipFirstLevels || 0)) return false;
    if (this.levelsSinceAd % (this.cfg.interstitial.everyLevels || 3) !== 0) return false;
    if (Date.now() - this.lastShownAt < (this.cfg.interstitial.cooldownSeconds || 0) * 1000) return false;
    return true;
  }

  async showInterstitial(placement, context = {}) {
    if (!this.canShowInterstitial(placement)) return false;
    this.lastShownAt = Date.now();
    this.levelsSinceAd = 0;
    if (this.analytics) this.analytics.track("ad_impression", { placement, provider: this.cfg.provider });
    try {
      if (window.PipyAds && typeof window.PipyAds.show === "function") {
        return (await window.PipyAds.show({ placement, slot: this.slotFor(placement), context })) !== false;
      }
      if (this.cfg.provider === "adsense") return this.showAdSense(placement);
      return false;
    } catch (err) {
      return false;
    }
  }

  showAdSense(placement) {
    const slot = this.slotFor(placement);
    if (!slot) return false;
    const layer = document.createElement("div");
    layer.className = "ad-layer";
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-label", "Advertisement");
    layer.innerHTML =
      '<div class="ad-card">' +
      '<button class="ad-close" type="button" aria-label="Close advertisement">×</button>' +
      '<div class="ad-label">Advertisement</div>' +
      '<ins class="adsbygoogle" style="display:block;width:100%;min-height:250px" ' +
      'data-ad-client="' + (this.cfg.client || "") + '" data-ad-slot="' + slot + '"></ins>' +
      "</div>";
    document.body.appendChild(layer);
    this.activeLayer = layer;
    const close = () => {
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
      this.activeLayer = null;
    };
    layer.querySelector(".ad-close").addEventListener("click", close);
    setTimeout(close, 8000);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (err) {
      close();
      return false;
    }
    return true;
  }

  async showRewarded() {
    if (!this.cfg.enabled || !this.cfg.rewarded.enabled) return false;
    if (!this.cfg.channels[this.channel]) return false;
    if (!this.slotFor(this.cfg.rewarded.placement)) return false;
    if (Date.now() - this.lastRewardAt < (this.cfg.rewarded.cooldownSeconds || 0) * 1000) return false;
    if (!(window.PipyAds && typeof window.PipyAds.show === "function")) return false;
    const ok = await window.PipyAds.show({
      placement: this.cfg.rewarded.placement,
      slot: this.slotFor(this.cfg.rewarded.placement),
      rewarded: true,
    });
    if (ok !== false) {
      this.lastRewardAt = Date.now();
      if (this.analytics) this.analytics.track("ad_rewarded", { placement: this.cfg.rewarded.placement });
      return true;
    }
    return false;
  }

  mountBanner(container) {
    if (!this.cfg.enabled || !this.cfg.banner.enabled || !container) return null;
    if (!this.cfg.channels[this.channel]) return null;
    const slot = this.slotFor(this.cfg.banner.placement);
    if (!slot) return null;
    const wrap = document.createElement("div");
    wrap.className = "ad-banner";
    wrap.innerHTML =
      '<div class="ad-label">Advertisement</div>' +
      '<ins class="adsbygoogle" style="display:block" data-ad-client="' + (this.cfg.client || "") +
      '" data-ad-slot="' + slot + '"></ins>';
    container.appendChild(wrap);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (err) {
      wrap.remove();
      return null;
    }
    if (this.analytics) this.analytics.track("ad_banner", { placement: this.cfg.banner.placement });
    return wrap;
  }
}
