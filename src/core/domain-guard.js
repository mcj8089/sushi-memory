/* =========================================================================
   Domain lock
   -------------------------------------------------------------------------
   Hosts outside config/domains.config.js get a three-second notice and are
   then sent to the official game URL. localhost, 127.0.0.1 and the offline
   file:// single build are allowed so development and purchased downloads
   still work.
   ========================================================================= */

export class DomainGuard {
  constructor(cfg) {
    this.cfg = cfg;
    this.host = (window.location.hostname || "").toLowerCase().replace(/\.$/, "");
    this.protocol = window.location.protocol;
    this.state = this.check();
  }

  matchesHost(host) {
    if (!host) return false;
    if ((this.cfg.allowedHosts || []).indexOf(host) >= 0) return true;
    const subdomains = this.cfg.allowSubdomainsOf || [];
    return subdomains.some((base) => host === base || host.endsWith("." + base));
  }

  check() {
    if (!this.cfg.enabled) return { allowed: true, reason: "disabled" };
    if (this.protocol === "file:" && this.cfg.allowFileProtocol) {
      return { allowed: true, reason: "file" };
    }
    if ((this.cfg.allowedProtocols || []).indexOf(this.protocol) < 0) {
      return { allowed: false, reason: "protocol" };
    }
    if (this.matchesHost(this.host)) return { allowed: true, reason: "allowed" };
    return { allowed: false, reason: "host" };
  }

  get allowed() {
    return this.state.allowed;
  }

  startRedirect(onTick) {
    const total = Math.max(1, Math.round((this.cfg.redirectDelay || 3000) / 1000));
    let left = total;
    if (onTick) onTick(left, total);
    return new Promise((resolve) => {
      const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          if (onTick) onTick(0, total);
          resolve(true);
          try {
            window.location.replace(this.cfg.redirectUrl);
          } catch (err) {
            /* If navigation is blocked the notice stays on screen. */
          }
          return;
        }
        if (onTick) onTick(left, total);
      }, 1000);
    });
  }
}
