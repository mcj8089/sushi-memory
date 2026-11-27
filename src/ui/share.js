/* =========================================================================
   Share studio
   -------------------------------------------------------------------------
   Builds a 1080 x 1350 painted card from the game's own art: a scene plate,
   three fanned monster faces, the player's score, an ornamental gold frame
   and the pipygames.com QR plate. Social networks get the official intent
   URLs; YouTube, TikTok and Instagram receive the card as a download and we
   open their upload page.
   ========================================================================= */

import { canvasToBlob, copyText, debounce, downloadCanvas, safeNickname } from "../core/utils.js";
import { getImage, preloadImage, PLATES, scenePath } from "../art/textures.js";
import { CARD_TYPES, cardArt } from "../game/cards.js";
import { roman, getLevel } from "../../config/levels.js";
import { SOCIAL_ICONS } from "./social-icons.js";

const CARD_FAN = [3, 14, 25];
const CARD_CHANNELS = { youtube: true, tiktok: true, instagram: true };

export class ShareStudio {
  constructor({ sdk, config, canvas, elements, openModal, onToast }) {
    this.sdk = sdk;
    this.cfg = config;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.el = elements;
    this.openModal = openModal || function () {};
    this.onToast = onToast || function () {};

    this.context = { kind: "menu" };
    this.caption = "";
    this.renderToken = 0;
    this.images = null;
    this.lastBlob = null;

    this.repaint = debounce(() => this.render(), 260);
    this.bind();
  }

  bind() {
    this.el.nickname.addEventListener("input", () => {
      const name = safeNickname(this.el.nickname.value);
      this.sdk.save.patch({ nickname: name });
      this.repaint();
    });
    this.el.caption.addEventListener("input", () => {
      this.caption = this.el.caption.value;
    });
    this.el.download.addEventListener("click", () => this.download());
    this.el.native.addEventListener("click", () => this.native());
    this.el.copyCaption.addEventListener("click", () => this.copyCaption());
    this.el.copyLink.addEventListener("click", () => this.copyLink());
  }

  async open(context) {
    const save = this.sdk.save;
    const levelId = context.levelId || save.currentLevel || 1;
    this.images = null;
    this.context = {
      kind: context.kind || "menu",
      levelId,
      score: Math.round(context.score || 0),
      best: Math.round(context.best !== undefined ? context.best : save.bestScore),
      pairs: context.pairs || 0,
      turns: context.turns || 0,
      stars: context.stars || 0,
    };
    this.caption = this.captionFor();
    this.el.nickname.value = save.data.nickname || "";
    this.el.caption.value = this.caption;
    this.el.native.hidden = !this.sdk.canNativeShare();
    this.buildChannels();
    this.openModal();
    this.sdk.track("share_open", { kind: this.context.kind, level: levelId });
    await this.render();
  }

  captionFor() {
    const c = this.context;
    if (c.kind === "victory") return this.sdk.t("share.textVictory", { score: this.format(c.score) });
    if (c.kind === "level" || c.kind === "gameover") {
      return this.sdk.t("share.textLevel", { roman: roman(c.levelId), score: this.format(c.score) });
    }
    return this.sdk.t("share.textMenu");
  }

  titleFor() {
    const c = this.context;
    if (c.kind === "victory") return this.sdk.t("victory.title");
    if (c.kind === "level") return this.sdk.t("complete.title");
    if (c.kind === "gameover") return this.sdk.t("gameover.title");
    return this.sdk.t("app.name");
  }

  format(n) {
    return Number(n || 0).toLocaleString("en-US");
  }

  buildChannels() {
    const box = this.el.channels;
    box.innerHTML = "";
    this.cfg.share.channels.forEach((channel) => {
      const name = this.sdk.t("share.channel." + channel);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "share__channel";
      button.title = name;
      button.innerHTML = (SOCIAL_ICONS[channel] || "") + "<span>" + name + "</span>";
      button.addEventListener("click", () => this.shareTo(channel, name));
      box.appendChild(button);
    });
  }

  async shareTo(channel, name) {
    this.sdk.audio.playSfx("share", { throttle: 300 });
    this.sdk.track("share_click", { channel });
    this.sdk.save.registerShare();
    if (CARD_CHANNELS[channel]) {
      const ok = await this.download(true);
      if (ok) this.onToast(this.sdk.t("share.downloaded", { app: name }));
      const target = this.sdk.cardChannelTarget(channel);
      if (target) this.sdk.openExternal(target);
      return;
    }
    const url = this.sdk.shareUrlFor(channel, this.caption, this.cfg.gameUrl);
    if (!url || !this.sdk.openExternal(url)) {
      this.onToast(this.sdk.t("share.popupBlocked"));
    }
  }

  async ensureImages() {
    if (this.images) return this.images;
    const scene = this.context.kind === "menu" ? PLATES.hero : scenePath(getLevel(this.context.levelId).scene);
    const load = (path) => (getImage(path) ? Promise.resolve(getImage(path)) : preloadImage(path).catch(() => null));
    const [background, crest, qr, ...faces] = await Promise.all([
      load(scene),
      load(PLATES.icon),
      load(PLATES.qr),
      ...CARD_FAN.map((index) => load(cardArt(CARD_TYPES[index]))),
    ]);
    this.images = { background, crest, qr, faces: faces.filter(Boolean) };
    return this.images;
  }

  async render() {
    const token = ++this.renderToken;
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0a0607";
    ctx.fillRect(0, 0, W, H);

    const images = await this.ensureImages();
    if (token !== this.renderToken) return;

    const c = this.context;
    const level = getLevel(c.levelId);
    const isVictory = c.kind === "victory";
    const isMenu = c.kind === "menu";

    if (images.background) this.drawCover(ctx, images.background, 0, 0, W, H);
    else {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#2a1010");
      g.addColorStop(1, "#0a0506");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    let shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "rgba(6,3,4,.86)");
    shade.addColorStop(0.28, "rgba(6,3,4,.34)");
    shade.addColorStop(0.55, "rgba(6,3,4,.2)");
    shade.addColorStop(0.82, "rgba(6,3,4,.78)");
    shade.addColorStop(1, "rgba(5,2,3,.97)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    const vignette = ctx.createRadialGradient(W / 2, H * 0.42, W * 0.18, W / 2, H * 0.48, W * 0.78);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(0.68, "rgba(0,0,0,.12)");
    vignette.addColorStop(1, "rgba(0,0,0,.66)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    this.drawFrame(ctx, W, H, isVictory);

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (images.crest) {
      const size = 116;
      ctx.save();
      ctx.shadowColor = "rgba(255,150,50,.45)";
      ctx.shadowBlur = 34;
      ctx.drawImage(images.crest, W / 2 - size / 2, 92, size, size);
      ctx.restore();
    }
    this.goldText(ctx, this.sdk.t("app.brand").toUpperCase(), W / 2, 246, '600 24px "Nunito", sans-serif', "rgba(232,200,144,.62)", 10);

    const title = isMenu ? this.sdk.t("app.name") : this.titleFor();
    this.goldText(ctx, title.toUpperCase(), W / 2, 320, '700 62px "Cinzel Decorative", "Songti SC", serif', "#f2b866", 4, 1020);
    this.goldText(ctx, this.sdk.t("share.cardTagline").toUpperCase(), W / 2, 380, '600 22px "Nunito", sans-serif', "rgba(238,215,176,.6)", 8, 940);

    const nickname = safeNickname(this.el.nickname ? this.el.nickname.value : "");
    if (nickname) {
      this.goldText(ctx, "“" + nickname + "”", W / 2, 440, '400 34px "Grenze Gotisch", "Songti SC", serif', "rgba(255,226,170,.9)", 2, 900);
    } else if (!isMenu) {
      this.goldText(ctx, this.sdk.t("boss.duel").toUpperCase(), W / 2, 440, '600 17px "Nunito", sans-serif', "rgba(226,196,150,.42)", 8);
    }

    if (images.faces.length) this.drawFan(ctx, images.faces, W, 610);
    else ctx.restore();

    const statsTop = 940;
    ctx.strokeStyle = "rgba(216,172,90,.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(150, statsTop - 42);
    ctx.lineTo(W - 150, statsTop - 42);
    ctx.stroke();

    if (isMenu) {
      this.goldText(ctx, this.sdk.t("menu.highscore").toUpperCase(), W / 2, statsTop + 6, '600 20px "Nunito", sans-serif', "rgba(226,196,150,.5)", 6);
      this.goldText(ctx, this.format(this.sdk.save.bestScore), W / 2, statsTop + 68, '700 74px "Cinzel Decorative", serif', "#ffe3a6", 2);
      const earned = Math.min(3, this.sdk.save.totalStars());
      let glyphs = "";
      for (let i = 0; i < 3; i++) glyphs += i < earned ? "★ " : "☆ ";
      this.goldText(ctx, glyphs.trim(), W / 2, statsTop + 138, '400 34px "Nunito", serif', "rgba(255,208,120,.72)", 4);
    } else {
      const labels = [this.sdk.t("share.cardChapter"), this.sdk.t("share.cardScore"), this.sdk.t("share.cardBest")];
      const values = [
        roman(c.levelId),
        this.format(c.score),
        this.format(Math.max(c.best, c.score)),
      ];
      const xs = [W * 0.24, W * 0.5, W * 0.76];
      xs.forEach((x, i) => {
        this.goldText(ctx, labels[i].toUpperCase(), x, statsTop + 2, '600 18px "Nunito", sans-serif', "rgba(222,190,144,.5)", 5);
        this.goldText(ctx, values[i], x, statsTop + 66, '700 62px "Cinzel Decorative", serif', "#ffe3a6", 1);
      });
      const stars = (isVictory ? 3 : c.stars) || 0;
      let glyphs = "";
      for (let i = 0; i < 3; i++) glyphs += i < stars ? "★ " : "☆ ";
      this.goldText(ctx, glyphs.trim(), W / 2, statsTop + 132, '400 30px "Nunito", serif', "rgba(255,208,120,.72)", 4);
    }

    const qrY = 1120;
    if (images.qr) {
      const plate = 196;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.6)";
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = "rgba(244,232,208,.94)";
      ctx.fillRect(118, qrY - 96, plate, plate);
      ctx.restore();
      ctx.drawImage(images.qr, 130, qrY - 84, plate - 24, plate - 24);
    }
    ctx.textAlign = "left";
    this.goldText(ctx, this.sdk.t("share.cardCta"), 356, qrY - 8, '700 31px "Nunito", sans-serif', "#f0d3a0", 2, 590);
    this.goldText(ctx, "pipygames.com", 356, qrY + 44, '600 22px "Nunito", sans-serif', "rgba(226,196,150,.5)", 4, 590);
    ctx.textAlign = "center";
    this.goldText(ctx, "SUSHI SENSEI MEMORY", W / 2, H - 62, '600 15px "Nunito", sans-serif', "rgba(214,184,138,.38)", 7);
    ctx.restore();

    this.lastBlob = null;
    this.el.canvas.setAttribute("aria-label", this.sdk.t("share.cardAlt"));
  }

  drawFrame(ctx, W, H, victory) {
    const inset = 46;
    ctx.save();
    ctx.strokeStyle = victory ? "rgba(255,208,128,.48)" : "rgba(214,172,90,.34)";
    ctx.lineWidth = 3;
    ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
    ctx.strokeStyle = "rgba(216,172,90,.16)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(inset + 12, inset + 12, W - (inset + 12) * 2, H - (inset + 12) * 2);
    const corners = [
      [inset, inset, 1, 1],
      [W - inset, inset, -1, 1],
      [inset, H - inset, 1, -1],
      [W - inset, H - inset, -1, -1],
    ];
    ctx.strokeStyle = "rgba(255,214,140,.6)";
    ctx.lineWidth = 4;
    corners.forEach(([x, y, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(x + sx * 18, y);
      ctx.lineTo(x + sx * 62, y);
      ctx.moveTo(x, y + sy * 18);
      ctx.lineTo(x, y + sy * 62);
      ctx.stroke();
    });
    ctx.restore();
  }

  drawFan(ctx, faces, W, y) {
    const cardW = 252;
    const cardH = Math.round(cardW / 0.715);
    const configs = [
      { dx: -212, rot: -0.17, depth: 0 },
      { dx: 0, rot: -0.015, depth: 1 },
      { dx: 212, rot: 0.15, depth: 0 },
    ];
    const order = [0, 2, 1];
    order.forEach((index) => {
      const face = faces[index];
      const cfg = configs[index];
      if (!face) return;
      ctx.save();
      ctx.translate(W / 2 + cfg.dx, y + (cfg.depth ? 0 : 14));
      ctx.rotate(cfg.rot);
      ctx.shadowColor = "rgba(0,0,0,.7)";
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = "#efe2c6";
      ctx.fillRect(-cardW / 2 - 6, -cardH / 2 - 6, cardW + 12, cardH + 12);
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#160d0d";
      ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
      this.drawCover(ctx, face, -cardW / 2, -cardH / 2, cardW, cardH);
      const rim = ctx.createLinearGradient(-cardW / 2, 0, cardW / 2, 0);
      rim.addColorStop(0, "rgba(255,220,150,.35)");
      rim.addColorStop(0.5, "rgba(120,70,26,.2)");
      rim.addColorStop(1, "rgba(255,220,150,.35)");
      ctx.strokeStyle = rim;
      ctx.lineWidth = 3;
      ctx.strokeRect(-cardW / 2 - 2, -cardH / 2 - 2, cardW + 4, cardH + 4);
      ctx.restore();
    });
  }

  drawCover(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.max(w / iw, h / ih);
    const sw = iw * scale;
    const sh = ih * scale;
    ctx.drawImage(img, x + (w - sw) / 2, y + (h - sh) / 2, sw, sh);
  }

  goldText(ctx, text, x, y, font, color, spacing = 0, maxWidth = 0) {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    try { ctx.letterSpacing = spacing + "px"; } catch (err) { /* older canvas */ }
    if (maxWidth) ctx.fillText(String(text), x, y, maxWidth);
    else ctx.fillText(String(text), x, y);
    ctx.restore();
  }

  async download(fromChannel = false) {
    await this.render();
    const ok = await downloadCanvas(this.canvas, "sushi-memory-share.png");
    if (ok && !fromChannel) this.onToast(this.sdk.t("share.cardSaved"));
    if (ok) this.sdk.track("share_download", { kind: this.context.kind });
    return ok;
  }

  async native() {
    await this.render();
    const text = this.el.caption.value || this.caption;
    const payload = {
      title: this.sdk.t("app.name"),
      text: text + " " + this.cfg.gameUrl,
    };
    if (navigator.canShare && this.canvas.toBlob) {
      const blob = await canvasToBlob(this.canvas);
      if (blob) {
        const file = new File([blob], "sushi-memory-share.png", { type: "image/png" });
        if (this.sdk.canShareFile(file)) payload.files = [file];
      }
    }
    const result = await this.sdk.nativeShare(payload);
    if (result === "unsupported") this.onToast(this.sdk.t("share.unavailable"));
    else if (result === "shared") {
      this.sdk.save.registerShare();
      this.sdk.track("share_click", { channel: "native" });
    }
  }

  async copyCaption() {
    const ok = await copyText(this.el.caption.value || this.caption);
    this.onToast(ok ? this.sdk.t("share.copiedText") : this.sdk.t("share.popupBlocked"));
  }

  async copyLink() {
    const ok = await copyText(this.cfg.gameUrl);
    this.onToast(ok ? this.sdk.t("share.copiedLink") : this.sdk.t("share.popupBlocked"));
  }
}
