/* =========================================================================
   Ambient canvas
   -------------------------------------------------------------------------
   Rising golden sesame sparks, drifting steam, falling sakura petals, paper
   cranes and (for the Final Order duel) a warm stove flash. Every particle has
   a spawn, lifetime and cleanup; the system pauses with the game and thins
   out when "Calm the counter" is enabled.
   ========================================================================= */

import { clamp, rand, randInt, prefersReducedMotion } from "../core/utils.js";

function makeGlowSprite(color, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, color);
  grd.addColorStop(0.35, color.replace(/[\d.]+\)$/, "0.45)"));
  grd.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeFogSprite(size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size / 2);
  grd.addColorStop(0, "rgba(245,238,226,0.16)");
  grd.addColorStop(0.55, "rgba(236,226,210,0.07)");
  grd.addColorStop(1, "rgba(224,214,198,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

export class AmbientSystem {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.mode = "none";
    this.reduced = opts.reduced || prefersReducedMotion();
    this.boss = false;
    this.paused = false;
    this.running = false;
    this.last = 0;
    this.raf = 0;
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    this.time = 0;
    this.embers = [];
    this.dust = [];
    this.fog = [];
    this.petals = [];
    this.cranes = [];
    this.lightning = 0;
    this.nextLightning = rand(7, 14);
    this.nextCrane = rand(2, 5);
    this.emberSprite = makeGlowSprite("rgba(255,150,55,1)");
    this.goldSprite = makeGlowSprite("rgba(255,214,130,1)");
    this.fogSprite = makeFogSprite(256);
    this.onResize = () => this.resize();
    window.addEventListener("resize", this.onResize);
    this.resize();
  }

  resize() {
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    this.dpr = dpr;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = this.w + "px";
    this.canvas.style.height = this.h + "px";
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.seedFog();
  }

  seedFog() {
    const count = this.reduced ? 3 : 6;
    this.fog = new Array(count).fill(0).map(() => ({
      x: rand(-0.2, 1.2) * this.w,
      y: rand(0.45, 1.05) * this.h,
      r: rand(0.35, 0.75) * Math.max(this.w, this.h),
      vx: rand(4, 14),
      vy: rand(-1.5, 1.5),
      a: rand(0.35, 0.9),
      phase: rand(0, 6.28),
    }));
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.embers.length = 0;
    this.dust.length = 0;
    this.petals.length = 0;
    this.cranes.length = 0;
    this.nextCrane = rand(1.5, 4);
    if (mode !== "none") this.start();
  }

  setBoss(on) {
    this.boss = !!on;
    if (on) {
      this.nextLightning = rand(3, 6);
      this.seedFog();
    }
  }

  setReducedMotion(on) {
    this.reduced = !!on;
    if (on) {
      this.cranes.length = 0;
      this.petals.length = 0;
      this.lightning = 0;
    }
    this.seedFog();
  }

  setPaused(paused) {
    this.paused = !!paused;
    if (!paused) {
      this.last = 0;
      this.start();
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    const tick = (ts) => {
      if (!this.running) return;
      const dt = this.last ? Math.min(0.05, (ts - this.last) / 1000) : 0.016;
      this.last = ts;
      if (!this.paused) this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  spawnEmber(initial = false) {
    const life = rand(3.2, 7.5);
    this.embers.push({
      x: rand(0, this.w),
      y: initial ? rand(0, this.h) : this.h + rand(5, 40),
      vx: rand(-8, 8),
      vy: -rand(10, 30),
      size: rand(2.2, 7),
      life,
      maxLife: life,
      phase: rand(0, 6.28),
      gold: Math.random() < 0.2,
      sway: rand(0.4, 1.6),
    });
  }

  spawnDust(initial = false) {
    this.dust.push({
      x: rand(0, this.w),
      y: initial ? rand(0, this.h) : rand(0, this.h),
      vx: rand(-3, 3),
      vy: rand(-5, 2),
      size: rand(0.6, 1.8),
      life: rand(4, 10),
      maxLife: 10,
      alpha: rand(0.08, 0.3),
    });
  }

  spawnPetal(initial = false) {
    this.petals.push({
      x: rand(-40, this.w),
      y: initial ? rand(0, this.h) : -30,
      vx: rand(12, 34),
      vy: rand(18, 42),
      rot: rand(0, 6.28),
      vr: rand(-1.4, 1.4),
      size: rand(7, 15),
      sway: rand(0.6, 1.8),
      phase: rand(0, 6.28),
      life: rand(8, 16),
      maxLife: 16,
      color: Math.random() < 0.5 ? "#f7b6cd" : "#f2a0be",
    });
  }

  spawnCrane() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    this.cranes.push({
      x: dir > 0 ? -60 : this.w + 60,
      y: rand(this.h * 0.08, this.h * 0.5),
      vx: dir * rand(28, 52),
      vy: rand(-10, 10),
      size: rand(11, 20),
      phase: rand(0, 6.28),
      life: rand(9, 15),
      maxLife: 15,
      dir,
    });
  }

  update(dt) {
    this.time += dt;
    const quality = this.reduced ? 0.45 : 1;
    const emberCap = Math.round((this.mode === "game" ? 34 : 55) * quality);
    const dustCap = Math.round(28 * quality);
    const petalCap = this.reduced ? 0 : this.mode === "menu" ? 9 : 4;

    while (this.embers.length < emberCap) this.spawnEmber(this.embers.length < emberCap * 0.5);
    while (this.dust.length < dustCap) this.spawnDust(this.dust.length < dustCap * 0.5);
    while (this.petals.length < leafCap) this.spawnPetal(this.petals.length < 2);

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const p = this.embers[i];
      p.life -= dt;
      if (p.life <= 0) { this.embers.splice(i, 1); continue; }
      p.phase += dt * p.sway;
      p.x += (p.vx + Math.sin(p.phase) * 12) * dt;
      p.y += p.vy * dt;
      p.vy *= 1 - 0.02 * dt;
      if (p.y < -30) { this.embers.splice(i, 1); }
    }
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.life -= dt;
      if (p.life <= 0) { this.dust.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.petals.length - 1; i >= 0; i--) {
      const p = this.petals[i];
      p.life -= dt;
      if (p.life <= 0) { this.petals.splice(i, 1); continue; }
      p.phase += dt * 2;
      p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > this.h + 40 || p.x > this.w + 60) this.petals.splice(i, 1);
    }
    this.nextCrane -= dt;
    if (this.nextCrane <= 0 && this.mode === "menu" && !this.reduced) {
      if (this.cranes.length < 2) this.spawnCrane();
      this.nextCrane = rand(4, 9);
    }
    for (let i = this.cranes.length - 1; i >= 0; i--) {
      const p = this.cranes[i];
      p.life -= dt;
      p.phase += dt * 9;
      p.x += p.vx * dt;
      p.y += (p.vy + Math.sin(p.phase * 0.35) * 8) * dt;
      if (p.life <= 0 || p.x < -90 || p.x > this.w + 90) this.cranes.splice(i, 1);
    }
    for (const f of this.fog) {
      f.x += f.vx * dt;
      f.y += Math.sin(this.time * 0.14 + f.phase) * 2 * dt;
      if (f.x - f.r > this.w + 40) f.x = -f.r - 40;
    }
    if (this.boss && !this.reduced) {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.lightning = 0.38;
        this.nextLightning = rand(8, 18);
      }
    }
    if (this.lightning > 0) this.lightning = Math.max(0, this.lightning - dt);
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.mode === "none") return;

    /* fog */
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const f of this.fog) {
      ctx.globalAlpha = clamp(f.a * 0.55, 0, 1);
      const r = f.r * (1 + Math.sin(this.time * 0.1 + f.phase) * 0.05);
      ctx.drawImage(this.fogSprite, f.x - r / 2, f.y - r / 2, r, r);
    }
    ctx.restore();

    /* dust */
    ctx.save();
    for (const p of this.dust) {
      const a = p.alpha * Math.min(1, p.life / 1.4);
      ctx.fillStyle = "rgba(230,220,190," + a + ")";
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.restore();

    /* petals */
    for (const p of this.petals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(0.55, p.life / 2.5);
      ctx.fillStyle = p.color;
      const s = p.size;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.7, s * 0.5, 0, s);
      ctx.bezierCurveTo(-s * 0.7, s * 0.5, -s * 0.9, -s * 0.6, 0, -s);
      ctx.fill();
      ctx.strokeStyle = "rgba(240,190,110,.35)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(0, s);
      ctx.stroke();
      ctx.restore();
    }

    /* embers */
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.embers) {
      const t = p.life / p.maxLife;
      const flicker = 0.65 + Math.sin(this.time * 6 + p.phase) * 0.25;
      ctx.globalAlpha = clamp(t * 0.85 * flicker, 0, 1);
      const img = p.gold ? this.goldSprite : this.emberSprite;
      const s = p.size * 4.2;
      ctx.drawImage(img, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.restore();

    /* cranes */
    if (this.cranes.length) {
      for (const b of this.cranes) {
        this.drawCrane(ctx, b);
      }
    }

    /* lightning */
    if (this.lightning > 0) {
      const a = Math.sin((1 - this.lightning / 0.38) * Math.PI) * 0.25;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = "rgba(255,176,96," + a + ")";
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();
    }
  }

  drawCrane(ctx, b) {
    const flap = Math.sin(b.phase) * 0.8 + 0.4;
    const s = b.size;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(b.dir, 1);
    ctx.globalAlpha = Math.min(1, b.life) * 0.82;
    ctx.fillStyle = "#0a0509";
    ctx.strokeStyle = "rgba(238,184,110,.18)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-s * 0.5, -s * 0.9 * flap, -s * 1.9, -s * 0.5 * flap, -s * 2.4, s * 0.25);
    ctx.bezierCurveTo(-s * 1.5, s * 0.05, -s * 0.8, s * 0.35, 0, s * 0.5);
    ctx.bezierCurveTo(s * 0.8, s * 0.35, s * 1.5, s * 0.05, s * 2.4, s * 0.25);
    ctx.bezierCurveTo(s * 1.9, -s * 0.5 * flap, s * 0.5, -s * 0.9 * flap, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -s * 0.1, s * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.35);
    ctx.lineTo(-s * 0.3, -s * 0.62);
    ctx.lineTo(-s * 0.02, -s * 0.4);
    ctx.moveTo(s * 0.2, -s * 0.35);
    ctx.lineTo(s * 0.3, -s * 0.62);
    ctx.lineTo(s * 0.02, -s * 0.4);
    ctx.fill();
    ctx.restore();
  }

  destroy() {
    this.stop();
    window.removeEventListener("resize", this.onResize);
  }
}

/* ------------------------------------------------------------------ DOM FX */

export function spawnSparkles(layer, x, y, opts = {}) {
  if (!layer) return;
  const count = opts.count || 14;
  const color = opts.color || "#ffd27a";
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.className = "fx-spark";
    const angle = rand(0, Math.PI * 2);
    const dist = rand(24, opts.radius || 92);
    s.style.setProperty("--dx", Math.cos(angle) * dist + "px");
    s.style.setProperty("--dy", Math.sin(angle) * dist + "px");
    s.style.setProperty("--size", rand(2.5, 6.5).toFixed(1) + "px");
    s.style.setProperty("--dur", rand(0.55, 1.05).toFixed(2) + "s");
    s.style.setProperty("--delay", rand(0, 0.1).toFixed(2) + "s");
    s.style.left = x + "px";
    s.style.top = y + "px";
    s.style.background = color;
    layer.appendChild(s);
    setTimeout(() => s.remove(), 1300);
  }
}

export function spawnScorePop(layer, x, y, text) {
  if (!layer) return;
  const node = document.createElement("span");
  node.className = "fx-score";
  node.textContent = text;
  node.style.left = x + "px";
  node.style.top = y + "px";
  layer.appendChild(node);
  setTimeout(() => node.remove(), 1400);
}

export function shakeScreen(el, heavy = false) {
  if (!el) return;
  el.classList.remove("is-shaking", "is-shaking-hard");
  void el.offsetWidth;
  el.classList.add(heavy ? "is-shaking-hard" : "is-shaking");
  setTimeout(() => el.classList.remove("is-shaking", "is-shaking-hard"), 650);
}
