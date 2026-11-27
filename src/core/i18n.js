/* =========================================================================
   i18n
   -------------------------------------------------------------------------
   Default language comes from game.config.js. `?lang=zh` is supported for
   QA and for a host that wants to serve the Chinese build. There is no
   in-game language switch by design.
   ========================================================================= */

import { LOCALES, LOCALE_META } from "../../config/locales.js";
import { getParam, $$ } from "./utils.js";

function interpolate(text, vars) {
  if (!vars) return text;
  return String(text).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
  );
}

export class I18n {
  constructor(cfg) {
    this.cfg = cfg;
    const requested = getParam(cfg.locale.queryParam);
    const supported = cfg.locale.supported || ["en"];
    this.locale = supported.indexOf(requested) >= 0 ? requested : cfg.locale.default;
    if (!LOCALES[this.locale]) this.locale = "en";
    this.meta = LOCALE_META[this.locale] || { label: this.locale, htmlLang: this.locale };
    this.applyDocument();
  }

  applyDocument() {
    const html = document.documentElement;
    html.lang = this.meta.htmlLang;
    const title = document.querySelector("title");
    if (title) title.textContent = this.t("meta.title");
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", this.t("meta.description"));
  }

  t(key, vars) {
    const pack = LOCALES[this.locale] || LOCALES.en;
    let value = pack[key];
    if (value === undefined) value = LOCALES.en[key];
    if (value === undefined) return key;
    if (Array.isArray(value)) return value;
    return interpolate(value, vars);
  }

  has(key) {
    return (LOCALES[this.locale] && LOCALES[this.locale][key] !== undefined) || LOCALES.en[key] !== undefined;
  }

  list(key) {
    const value = this.t(key);
    return Array.isArray(value) ? value : [];
  }

  apply(root = document) {
    $$("[data-i18n]", root).forEach((el) => {
      const text = this.t(el.getAttribute("data-i18n"));
      /* Buttons such as #btn-resume carry both an icon and a label. Replace
         only the text node so a previously injected SVG survives a re-apply. */
      if (el.hasAttribute("data-icon") || el.querySelector("svg, [data-icon]")) {
        const node = Array.prototype.find.call(
          el.childNodes,
          (child) => child.nodeType === 3 && child.nodeValue.trim()
        );
        if (node) node.nodeValue = text;
        else el.appendChild(document.createTextNode(text));
      } else {
        el.textContent = text;
      }
    });
    $$("[data-i18n-aria]", root).forEach((el) => {
      el.setAttribute("aria-label", this.t(el.getAttribute("data-i18n-aria")));
    });
    $$("[data-i18n-title]", root).forEach((el) => {
      el.setAttribute("title", this.t(el.getAttribute("data-i18n-title")));
    });
    $$("[data-i18n-placeholder]", root).forEach((el) => {
      el.setAttribute("placeholder", this.t(el.getAttribute("data-i18n-placeholder")));
    });
    return this;
  }
}
