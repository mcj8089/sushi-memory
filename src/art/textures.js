/* =========================================================================
   Art manifest + preloader
   ========================================================================= */

import { CARD_TYPES, cardArt } from "../game/cards.js";
import { assetUrl, loadImage } from "../core/utils.js";

export const PLATES = {
  hero: "assets/images/hero.webp",
  boss: "assets/images/boss.webp",
  cardBack: "assets/images/card-back.webp",
  table: "assets/images/table.webp",
  tablePortrait: "assets/images/table-portrait.webp",
  framePortrait: "assets/images/frame-portrait.webp",
  parchment: "assets/images/parchment.webp",
  qr: "assets/images/qr.png",
  lanternOut: "assets/images/lantern-out.webp",
  icon: "assets/images/icon-192.png",
  og: "assets/images/og-cover.jpg",
};

export const SCENES = Array.from({ length: 16 }, (_, i) =>
  "assets/images/scenes/scene-" + String(i + 1).padStart(2, "0") + ".webp"
);

export function scenePath(id) {
  if (!id || id < 1 || id > SCENES.length) return PLATES.hero;
  return SCENES[id - 1];
}

export const CARD_IMAGES = CARD_TYPES.map(cardArt);

export const CRITICAL_IMAGES = [
  PLATES.hero,
  PLATES.cardBack,
  PLATES.table,
  PLATES.tablePortrait,
  PLATES.framePortrait,
  PLATES.parchment,
  PLATES.lanternOut,
  PLATES.boss,
  PLATES.icon,
];

const cache = new Map();

export function allImages() {
  return CRITICAL_IMAGES.concat(CARD_IMAGES, SCENES, [PLATES.qr]);
}

export function getImage(path) {
  return cache.get(path) || null;
}

export async function preloadArt(onProgress) {
  const list = allImages();
  let done = 0;
  const tick = (path, img) => {
    if (img) cache.set(path, img);
    done += 1;
    if (onProgress) onProgress(done, list.length);
  };
  /* Six at a time is enough to saturate a local server without starving the
     splash screen's own paint. */
  const queue = list.slice();
  const workers = new Array(6).fill(0).map(async () => {
    while (queue.length) {
      const path = queue.shift();
      if (!path) return;
      const img = await loadImage(assetUrl(path)).catch(() => null);
      tick(path, img);
    }
  });
  await Promise.all(workers);
  return cache;
}

export async function preloadFonts() {
  if (!document.fonts || !document.fonts.load) return;
  const loads = [
    '400 32px "Cinzel Decorative"',
    '700 32px "Cinzel Decorative"',
    '400 32px "Grenze Gotisch"',
    '600 32px "Grenze Gotisch"',
    '400 16px "Nunito"',
    '600 16px "Nunito"',
    '800 16px "Nunito"',
  ].map((font) => document.fonts.load(font).catch(() => null));
  await Promise.all(loads);
  await document.fonts.ready;
}

export function preloadImage(path) {
  const key = path;
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  return loadImage(assetUrl(path)).then((img) => {
    cache.set(key, img);
    return img;
  });
}
