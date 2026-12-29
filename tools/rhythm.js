"use strict";

// One-based slots in the original generator order. Each slot takes the next
// one's board and solution, wrapping around. Unlisted slots stay put.
// Pair short boards with middle lengths, tending to keep the original climb.
// Keep this table stable: it also identifies which v46 saves can resume.
const cycles = {
  8: [[4, 5], [14, 15]],
  9: [[9, 10], [20, 22]],
  10: [[5, 7], [15, 21, 17, 20]],
  11: [[9, 10], [15, 20, 19]],
  12: [[4, 5], [15, 17]],
  13: [[10, 11], [20, 23, 21, 22]],
  14: [[4, 5], [19, 20]],
  15: [[3, 10, 14, 15, 7, 5, 4], [17, 23, 21]],
  16: [[4, 9, 5, 10], [12, 15], [19, 20]],
  17: [[4, 5], [15, 23, 16, 20]],
  18: [[2, 8, 10, 14, 15], [18, 19, 20], [22, 23]],
  19: [[2, 3, 10, 13, 7, 5, 4], [9, 12, 15, 19, 20]],
  20: [[4, 5], [8, 10, 9], [19, 23]],
  21: [[9, 10, 11], [15, 20, 21, 19]],
  22: [[4, 5, 7], [10, 11, 15], [20, 22]],
  23: [[5, 6, 10], [15, 17], [20, 21]],
  24: [[4, 10, 9, 20, 5], [19, 21]],
  25: [[2, 8, 10, 12, 20, 13], [3, 9], [15, 19]],
  26: [[2, 6, 8, 16, 4, 5], [13, 17, 22, 15, 20, 23]],
  27: [[2, 3, 10, 12, 5, 7], [6, 15, 23, 19, 20]],
  28: [[4, 20, 22, 15, 12, 11, 10, 23, 19, 7, 18, 5]],
  29: [[14, 15], [18, 19, 20]],
  30: [[2, 4, 15, 21, 11, 5], [10, 17]],
  31: [[5, 10, 9, 20, 21, 15], [6, 13]],
  32: [[3, 5, 4], [10, 20, 16], [15, 22]],
  33: [[8, 11, 15], [10, 14, 20, 23, 22, 19]],
  34: [[3, 5, 4], [6, 9, 15, 10]],
  35: [[2, 9, 11, 4, 10, 15, 16, 20, 22, 5]],
  36: [[1, 9], [5, 10, 6, 8], [15, 20, 22]],
  37: [[9, 10], [15, 18, 16], [19, 20], [22, 23]],
  38: [[4, 5, 7], [8, 13, 20, 15, 21, 11], [9, 14, 12, 17]],
  39: [[10, 20, 21, 22], [15, 16]],
  40: [[5, 6], [7, 19, 16, 15, 13, 10]],
  41: [[3, 5], [20, 22]],
  42: [[9, 10], [15, 16], [19, 21]],
  43: [[2, 4, 10, 5], [20, 21]],
  44: [[5, 6], [9, 15, 22, 13, 10], [19, 20]],
  45: [[14, 15], [20, 21]],
  47: [[10, 12], [15, 16], [19, 20]],
  48: [[4, 5], [15, 17], [20, 22]],
  49: [[8, 9, 10], [11, 14, 15]],
  50: [[2, 5], [3, 6], [4, 11], [10, 12], [15, 19, 22], [17, 20], [21, 24]],
  51: [[3, 5], [15, 17], [20, 21]],
  52: [[2, 9, 4, 5], [6, 13, 15, 21, 8, 10, 14]],
  53: [[15, 17], [20, 22]],
  54: [[4, 5], [10, 11], [15, 20, 21]],
  55: [[8, 10, 14, 15], [23, 24]],
  56: [[4, 5], [9, 10], [17, 19, 20]],
  57: [[3, 5], [7, 10, 14, 15], [19, 20, 24]],
  58: [[2, 4], [3, 15, 20, 22, 10, 19, 8, 5], [6, 9], [7, 16], [23, 24]],
  59: [[4, 5], [9, 10], [15, 16], [17, 19]],
  60: [[1, 6], [8, 13, 10, 20], [15, 23, 19]],
  62: [[5, 6], [9, 10], [14, 15]],
  64: [[4, 5, 7, 10], [14, 15], [20, 21]],
  65: [[10, 11], [15, 17, 20]],
  66: [[4, 5], [9, 10], [20, 22]],
  68: [[4, 5], [9, 10], [14, 15], [19, 20]],
  70: [[4, 5], [9, 10], [13, 15]],
  72: [[9, 10, 13, 15], [19, 20]],
};

function originalSlots(chapter, reverse = false) {
  const slots = Array.from({ length: 25 }, (_, i) => i + 1);
  for (const cycle of cycles[chapter] || []) {
    cycle.forEach((slot, i) => {
      const next = cycle[(i + 1) % cycle.length];
      if (reverse) slots[next - 1] = slot;
      else slots[slot - 1] = next;
    });
  }
  return slots;
}

function reorder(chapter, ch, reverse = false) {
  if (!cycles[chapter]) return ch;
  if (ch.levels.length !== 25 || ch.solutions.length !== 25) throw Error("Incomplete chapter " + chapter);
  const slots = originalSlots(chapter, reverse);
  return { levels: slots.map(s => ch.levels[s - 1]), solutions: slots.map(s => ch.solutions[s - 1]) };
}

module.exports = { originalSlots, reorder };

// V48, in play order. The number is the centre of a slide band. The first
// letter of the opener names the chapter lead. A star reserves a cat drawing.
// B bunk, T twins, A arrow, K lock, D tiny duo, R rail, G gate, F family,
// L long, C creaky, Y yarn, H blanket, Z zigzag, M rug. + brings all seven.
const scores = {
  73: '18B 35B 41* 47BK 21H 38B 24T 43BH 26B 39*M 45R 17B 36BK 48Z 42B 53M+ 24Y 40* 46BK 20D 37B 49TH 25B 41* 51BK',
  74: '19T 36T 40TR 23T 45* 50K+ 38T 16C 34* 47TM 43G 53T 27H 41TK 19T 37A 49* 44TM 22R 39T 52D+ 42* 26T 40TH 49TK',
  75: '17A 34A 51L+ 43* 39AR 24A 41M 46AK 18Y 36* 44A 52Z 25AR 40L 48* 38A 20K 37AM 16A 33R 47A 53G+ 27A 41* 49AK',
  76: '20K 38K 46KH 22R 36* 50KG 42C 26K 39KD 17H 34K 48* 47M+ 40KR 23B 41K 47* 19K 38Z 54F 43KG 26Y 40* 46K 51FK',
  77: '16D 34D 49DM 40* 24D 39H 52DK+ 22A 37* 46D 43DR 18B 35D 49* 25G 40DK 54M+ 44D 48DH 20D 36C 43* 26D 41DM 50DK+',
  78: '18R 46* 34R 21R 38RM 53K+ 42R 48RL 26B 40* 45RA 16R 35G 47R 52* 24RK 39Z 20Y 37R 50RM 43* 25H 41R 46T 54RK+',
  79: '19G 37G 51GK+ 44* 23G 39D 17A 34G 49* 42GR 26G 40H 46GM 53Z 38* 21K 37G 47GC 24R 41G 51L+ 46* 25G 40GB 50GK',
  80: '20F 39F 48* 25B 42FK 52M+ 40F 18R 36* 22F 44F 23G 38FR 51K+ 26Y 40F 49* 45FM 19H 37F 50* 43FG 24C 42F 55FM',
  81: '16L 33L 39LR 21A 42* 46K 52LM+ 24L 40* 17H 34L 48LG 44M 26D 41L 50* 42LK 47L 20R 38B 53L+ 25L 40* 46C 51LM',
  82: '18C 43* 36C 49R 23C 40CK 51M+ 42* 26C 39G 47C 21H 38CR 17C 34* 46D 53K+ 43CM 24C 41T 49* 26R 40C 44Z 50CK',
  83: '19T 37T 46* 24B 41TH 51M+ 42T 18T 35R 48* 40TK 26A 39T 52Z 45TM 21T 36* 48D+ 17Y 34T 45G 50* 27T 41TR 53TM',
  84: '16Y 33Y 51H+ 45* 24Y 39YK 19R 37T 48* 24Y 46M 26Y 40YR 52K+ 22C 38* 47Y 43G 18Y 36B 50Z 25Y 41* 45YK 52F',
  85: '20H 37H 41HM 24H 46* 51G+ 19B 38H 47* 43HK 52T 26H 40C 49HM 21R 37* 45H 25D 41HA 24Y 39H 17H 35* 46Z 53HM',
  86: '18Z 43* 35Z 50ZM 25Z 40R 47Z 20G 38* 51K+ 26Z 40ZH 48M 44Z 18A 34Z 46* 52D+ 24B 41Z 50ZK 42* 26Z 40C 53ZM',
  87: '17M 34M 38ML 22C 46* 51M+ 23R 49MG 26M 40* 18A 36M 47T 53MK+ 45* 25H 41M 49Z 20M 37Y 46* 51MD 26M 40L 54MG',
  88: '19B 37B 51K+ 45* 23B 40BH 47M 18B 35* 49BK 44G 27Y 41B 52L+ 42* 24BR 39B 20H 36C 47B 53* 43BK 26A 42B 55FB',
};
function score(ch, slot) {
  const token = scores[ch].split(' ')[slot - 1];
  return { aim: Number(token.slice(0, 2)), rules: token.slice(2).replace(/[+*]/g, ''),
    picture: token.includes('*'), seven: token.includes('+') };
}
function breaksFor(ch) {
  return scores[ch].split(' ').flatMap((s, i) => i && parseInt(s) <= 28 ? [i + 1] : []);
}
Object.assign(module.exports, { scores, score, breaksFor });

function chapterRange() {
  const arg = process.argv.find(a => a.startsWith("--chapters"));
  if (!arg) return null;
  const m = /^--chapters=(\d+)-(\d+)$/.exec(arg);
  if (!m || +m[1]<1 || +m[1]>+m[2] || +m[2]>88) throw Error("Use --chapters=73-88");
  return [+m[1], +m[2]];
}
module.exports.chapterRange = chapterRange;
