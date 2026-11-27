/* =========================================================================
   Anonymous analytics
   -------------------------------------------------------------------------
   Buffers lightweight gameplay events and flushes them to an optional
   endpoint with sendBeacon. No cookies, no fingerprints, no personal data.
   If no endpoint is configured the events only exist in memory (and in the
   console when debug is on), which is the default.
   ========================================================================= */

import { getParam } from "./utils.js";

export class Analytics {
  constructor(cfg, i18n) {
    this.cfg = cfg;
    this.i18n = i18n;
    this.enabled = !!cfg.analytics.enabled;
    this.debug = !!cfg.analytics.debug;
    this.endpoint = cfg.analytics.endpoint || "";
    this.ga4 = cfg.analytics.ga4MeasurementId || "";
    this.queue = [];
    this.session = this.makeSession();
    this.startedAt = Date.now();
    this.context = {};
    this.bound = false;
  }

  makeSession() {
    const arr = new Uint32Array(2);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
    return "hm-" + Date.now().toString(36) + "-" + (arr[0] || Math.random() * 1e9).toString(36);
  }

  init() {
    if (this.bound) return;
    this.bound = true;
    const flush = () => this.flush(true);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
    setInterval(() => this.flush(), this.cfg.analytics.flushMs || 15000);
    this.track("session_start", {
      embedded: window.self !== window.top,
      language: this.i18n ? this.i18n.locale : "en",
    });
  }

  setContext(patch) {
    this.context = Object.assign({}, this.context, patch);
  }

  track(name, props = {}) {
    if (!this.enabled) return;
    const event = {
      name,
      ts: Date.now(),
      session: this.session,
      lang: this.i18n ? this.i18n.locale : "en",
      path: (window.location && window.location.pathname) || "",
      debug: getParam("analytics") === "1" ? true : undefined,
      props: Object.assign({}, this.context, props),
    };
    this.queue.push(event);
    if (this.queue.length > 120) this.queue.shift();
    if (this.debug) console.info("[analytics]", name, event.props);
    if (this.ga4 && window.gtag && name !== "score_tick") {
      try { window.gtag("event", name, event.props); } catch (err) { /* noop */ }
    }
    if (name === "level_complete" || name === "boss_defeated" || name === "share") {
      this.flush();
    }
  }

  flush(useBeacon = false) {
    if (!this.queue.length) return;
    if (!this.endpoint) {
      this.queue.length = 0;
      return;
    }
    const body = JSON.stringify({ session: this.session, events: this.queue });
    this.queue.length = 0;
    try {
      if (useBeacon && navigator.sendBeacon) {
        navigator.sendBeacon(this.endpoint, new Blob([body], { type: "application/json" }));
        return;
      }
      fetch(this.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    } catch (err) {
      /* analytics must never break the game */
    }
  }
}
