/* =========================================================================
   Sushi Sensei Memory — level curve
   -------------------------------------------------------------------------
   A tasting menu of fourteen courses. Each chapter seats the guest at a
   different corner of the shop: the deck grows with the meal and the
   countdown tightens as the kitchen gets busier.

     pairs : number of identical plates on the counter
     rows  : laying out the deck (desktop prefers wide boards on late maps)
     cols  : cards / rows
     time  : countdown in seconds
     flips : hard cap on flip turns, derived below - run out and the course is lost
     scene : which painted room backs the chapter (0 = the dusk key art)
     gold  : the chapter serves one Golden Roe Gunkan (match = +time)
     boss  : the Final Order duel vs Head Chef Tanuki
   ========================================================================= */

export const LEVELS = [
  { id: 1,  pairs: 4,  rows: 2, cols: 4,  time: 45,  scene: 1,  difficulty: "easy" },
  { id: 2,  pairs: 5,  rows: 2, cols: 5,  time: 55,  scene: 2,  difficulty: "easy" },
  { id: 3,  pairs: 6,  rows: 3, cols: 4,  time: 65,  scene: 3,  difficulty: "easy" },
  { id: 4,  pairs: 8,  rows: 4, cols: 4,  time: 75,  scene: 4,  difficulty: "medium", gold: true },
  { id: 5,  pairs: 10, rows: 4, cols: 5,  time: 95,  scene: 5,  difficulty: "medium" },
  { id: 6,  pairs: 12, rows: 4, cols: 6,  time: 110, scene: 6,  difficulty: "medium", gold: true },
  { id: 7,  pairs: 14, rows: 4, cols: 7,  time: 130, scene: 7,  difficulty: "hard" },
  { id: 8,  pairs: 16, rows: 4, cols: 8,  time: 150, scene: 8,  difficulty: "hard", gold: true },
  { id: 9,  pairs: 18, rows: 6, cols: 6,  time: 170, scene: 9,  difficulty: "hard" },
  { id: 10, pairs: 21, rows: 6, cols: 7,  time: 200, scene: 10, difficulty: "hard", gold: true },
  { id: 11, pairs: 24, rows: 6, cols: 8,  time: 230, scene: 11, difficulty: "nightmare" },
  { id: 12, pairs: 27, rows: 6, cols: 9,  time: 260, scene: 12, difficulty: "nightmare", gold: true },
  { id: 13, pairs: 30, rows: 6, cols: 10, time: 300, scene: 13, difficulty: "nightmare" },
  { id: 14, pairs: 33, rows: 6, cols: 11, time: 360, scene: 14, difficulty: "nightmare", boss: true, gold: true },
];

/* How many turns past the perfect line (one turn per pair) a course allows.
   Early courses stay generous so the cap never surprises a new guest. */
const FLIP_SLACK = { easy: 1.6, medium: 1.2, hard: 0.95, nightmare: 0.8 };

export function flipBudget(level) {
  const slack = FLIP_SLACK[level.difficulty] ?? 0.8;
  return level.pairs + Math.ceil(level.pairs * slack);
}

for (const level of LEVELS) level.flips = flipBudget(level);

export const TOTAL_LEVELS = LEVELS.length;

export function getLevel(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}

export function levelNameKey(id) {
  return "chapter." + id + ".name";
}

export function levelSubKey(id) {
  return "chapter." + id + ".sub";
}

export function roman(id) {
  const table = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let n = id;
  let out = "";
  for (const [v, s] of table) {
    while (n >= v) { out += s; n -= v; }
  }
  return out;
}