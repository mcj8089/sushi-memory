/* =========================================================================
   The cast: 39 original kawaii sushi plates from the Sushi Sensei universe,
   painted as lacquer-tray card tiles. A chapter draws N unique plates and
   deals each one twice. The Golden Roe plate (#40) never joins the normal
   pool: chapters flagged `gold` swap one plate for it and matching it
   refunds seconds on the clock.
   ========================================================================= */

import { mulberry32, shuffle } from "../core/utils.js";

export const CARD_TYPES = [
  { id: 1, art: "card-01", en: "Salmon Nigiri", zh: "三文鱼握寿司" },
  { id: 2, art: "card-02", en: "Tuna Nigiri", zh: "金枪鱼握寿司" },
  { id: 3, art: "card-03", en: "Yellowtail Nigiri", zh: "鰤鱼握寿司" },
  { id: 4, art: "card-04", en: "Tamago Nigiri", zh: "玉子握寿司" },
  { id: 5, art: "card-05", en: "Sweet Shrimp Nigiri", zh: "甜虾握寿司" },
  { id: 6, art: "card-06", en: "Grilled Eel Nigiri", zh: "烤鳗鱼握寿司" },
  { id: 7, art: "card-07", en: "Sea Urchin Gunkan", zh: "海胆军舰" },
  { id: 8, art: "card-08", en: "Salmon Roe Gunkan", zh: "鲑鱼籽军舰" },
  { id: 9, art: "card-09", en: "Tobiko Gunkan", zh: "飞鱼籽军舰" },
  { id: 10, art: "card-10", en: "California Roll", zh: "加州卷" },
  { id: 11, art: "card-11", en: "Cucumber Roll", zh: "河童卷" },
  { id: 12, art: "card-12", en: "Tuna Roll", zh: "铁火卷" },
  { id: 13, art: "card-13", en: "Salmon Skin Roll", zh: "三文鱼皮卷" },
  { id: 14, art: "card-14", en: "Dragon Roll", zh: "龙卷" },
  { id: 15, art: "card-15", en: "Rainbow Roll", zh: "彩虹卷" },
  { id: 16, art: "card-16", en: "Tempura Roll", zh: "天妇罗卷" },
  { id: 17, art: "card-17", en: "Spider Roll", zh: "软壳蟹蜘蛛卷" },
  { id: 18, art: "card-18", en: "Avocado Roll", zh: "牛油果卷" },
  { id: 19, art: "card-19", en: "Oshinko Roll", zh: "腌萝卜卷" },
  { id: 20, art: "card-20", en: "Salmon Avocado Roll", zh: "三文鱼牛油果卷" },
  { id: 21, art: "card-21", en: "Shrimp Tempura", zh: "炸虾天妇罗" },
  { id: 22, art: "card-22", en: "Garden Tempura", zh: "蔬菜天妇罗" },
  { id: 23, art: "card-23", en: "Gyoza Dumplings", zh: "日式锅贴" },
  { id: 24, art: "card-24", en: "Yakitori Skewer", zh: "烤鸡肉串" },
  { id: 25, art: "card-25", en: "Tamagoyaki", zh: "日式蛋卷" },
  { id: 26, art: "card-26", en: "Edamame", zh: "盐水毛豆" },
  { id: 27, art: "card-27", en: "Miso Soup", zh: "味增汤" },
  { id: 28, art: "card-28", en: "Sashimi Platter", zh: "刺身拼盘" },
  { id: 29, art: "card-29", en: "Chirashi Bowl", zh: "散寿司饭" },
  { id: 30, art: "card-30", en: "Poke Bowl", zh: "夏威夷盖饭" },
  { id: 31, art: "card-31", en: "Inari Sushi", zh: "稻荷寿司" },
  { id: 32, art: "card-32", en: "Nigiri Flight", zh: "握寿司拼盘" },
  { id: 33, art: "card-33", en: "Uni Toast", zh: "海胆吐司" },
  { id: 34, art: "card-34", en: "Wagyu Nigiri", zh: "和牛握寿司" },
  { id: 35, art: "card-35", en: "Scallop Nigiri", zh: "扇贝握寿司" },
  { id: 36, art: "card-36", en: "Octopus Plate", zh: "章鱼小盘" },
  { id: 37, art: "card-37", en: "Mango Roll", zh: "芒果卷" },
  { id: 38, art: "card-38", en: "Matcha Mochi", zh: "抹茶大福" },
  { id: 39, art: "card-39", en: "Dango Skewer", zh: "三色团子串" },
  /* Bonus plate: card-40 art, dealt only on `gold` chapters. */
  { id: 40, art: "card-40", en: "Golden Roe Gunkan", zh: "金籽军舰", gold: true },
];

const FIRST_COURSE = [4, 1, 14, 10];
const SECOND_COURSE = [4, 1, 14, 10, 6];

export const GOLD_TYPE = CARD_TYPES[CARD_TYPES.length - 1];
export const NORMAL_POOL = CARD_TYPES.filter((t) => !t.gold);

export function cardArt(type) {
  return "assets/images/cards/" + type.art + ".webp";
}

export function cardName(type, locale = "en") {
  if (!type) return "";
  return locale === "zh" ? type.zh : type.en;
}

export function pickCardTypes(pairs, levelId, level = null) {
  let pool;
  if (levelId === 1) {
    pool = FIRST_COURSE.slice(0, pairs).map(byId);
  } else if (levelId === 2) {
    pool = SECOND_COURSE.slice(0, pairs).map(byId);
  } else {
    const rng = mulberry32(levelId * 7919 + 17);
    pool = shuffle(NORMAL_POOL, rng).slice(0, pairs);
  }
  /* Golden chapters swap their last plate for the bonus roe gunkan. */
  if (level && level.gold && pairs > 1 && levelId > 2) {
    pool = pool.slice(0, pairs - 1).concat(GOLD_TYPE);
  }
  return pool;
}

function byId(id) {
  return CARD_TYPES.find((t) => t.id === id) || CARD_TYPES[0];
}

/* Deal two of each type, then shuffle the physical table. The cast is stable
   per chapter; the layout is fresh every attempt so replays stay honest. */
export function buildDeck(pairs, levelId, level = null) {
  const types = pickCardTypes(pairs, levelId, level);
  const deck = [];
  types.forEach((type) => {
    for (let i = 0; i < 2; i++) deck.push({ type, matched: false, faceUp: false });
  });
  return shuffle(deck);
}
