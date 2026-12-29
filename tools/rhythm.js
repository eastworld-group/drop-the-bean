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

// Original pacing targets in play order. V49 caps them at 45. The first
// letter of the opener names the chapter lead. A star reserves a cat drawing.
// B bunk, T twins, A arrow, K lock, D tiny duo, R rail, G gate, F family,
// L long, C creaky, Y yarn, H blanket, Z zigzag, M rug. + brings all seven.
const scores = {
  73: '18B 35B 41* 35B 21H 38B 24T 43BH 26B 39*M 45R 17B 36BK 48Z 42B 53M+ 24Y 40* 46BK 20D 37B 49TH 25B 41* 47BK',
  74: '19T 36T 40TR 23T 45* 50K+ 38T 16C 34* 47TM 40G 53T 27H 41TK 19T 35A 49* 44TM 22R 39T 52D+ 42* 26T 40TH 49TK',
  75: '17A 34A 51L+ 43* 36AR 24A 41M 38AK 18Y 36* 36A 52Z 25AR 40L 48* 38A 20K 37AM 16A 33R 47A 53G+ 24A 41* 49AK',
  76: '20K 38K 46KH 22R 36* 50KG 42C 26K 39KD 17H 34K 48* 47M+ 40KR 23B 41K 47* 19K 38Z 54F 43KG 26Y 40* 46K 51FK',
  77: '16D 33D 49DM 39* 24D 39H 52DK+ 22A 37* 46D 43DR 18B 35D 49* 25G 38DK 54M+ 44D 48DH 20D 36C 43* 26D 41DM 50DK+',
  78: '18R 46* 34R 21R 38RM 39K 42R 48RL 26B 40* 37RA 16R 35G 47R 52* 24RK 39Z 20Y 37R 50RM 43* 25H 41R 46T 48RK',
  79: '19G 37G 51GK+ 44* 23G 39D 17A 34G 39* 42GR 26G 40H 46GM 53Z 38* 21K 37G 41GC 24R 41G 51L+ 40* 25G 40GB 50GK',
  80: '20F 39F 48* 25B 42FK 52M+ 40F 18R 36* 22F 44F 23G 38FR 51K+ 26Y 38F 38* 45FM 19H 32F 50* 43FG 24C 42F 55FM',
  81: '16L 33L 34LR 19A 33* 35K 37LM 24L 40* 17H 34L 42LG 44M 26D 41L 50* 42LK 47L 20R 38B 53L+ 25L 40* 46C 51LM',
  82: '18C 38* 36C 49R 23C 40CK 39M+ 42* 26C 39G 47C 21H 34CR 17C 34* 46D 53K+ 43CM 24C 41T 49* 26R 39C 44Z 48CK',
  83: '19T 37T 46* 24B 41TH 51M+ 42T 18T 35R 48* 40TK 26A 39T 52Z 45TM 21T 36* 48D+ 17Y 34T 45G 50* 27T 41TR 53TM',
  84: '16Y 33Y 51H+ 45* 24Y 39YK 19R 37T 48* 24Y 46M 26Y 40YR 52K+ 22C 38* 47Y 43G 18Y 36B 50Z 25Y 41* 45YK 52F',
  85: '20H 37H 41HM 22H 46* 51G+ 19B 38H 47* 43HK 52T 26H 40C 49HM 21R 37* 45H 25D 36HA 24Y 39H 17H 35* 46Z 53HM',
  86: '18Z 43* 35Z 50ZM 25Z 40R 47Z 20G 38* 51K+ 26Z 40ZH 48M 44Z 18A 34Z 46* 52D+ 24B 41Z 45ZK 42* 26Z 40C 53ZM',
  87: '17M 34M 38ML 22C 46* 51M+ 23R 49MG 26M 40* 18A 36M 47T 53MK+ 45* 25H 41M 49Z 20M 37Y 46* 51MD 26M 40L 54MG',
  88: '19B 37B 51K+ 45* 23B 40BH 47M 18B 35* 49BK 44G 27Y 41B 52L+ 42* 24BR 39B 20H 36C 47B 34* 43BK 26A 42B 55FB',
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


// V49. Each quoted group is one idea or part of one. See the numbered
// sentences in PROGRESSION.md. quality.required removes each event in
// turn. Positions are zero-based row-major indices. Sweep and last
// arguments are cat bit masks in compile() order. Push uses a signed
// offset. A timeout never counts as proof.
module.exports.signatures = {
  1802: ["step.2.12.18 pass.3.2.12"],
  1803: ["visit.3.27 visit.0.21", "sweep.2.96"],
  1812: ["wake.0.15 step.3.15.10"],
  1817: ["push.4.-1", "sweep.0.6"],
  1823: ["step.2.2.1 pass.1.2.2", "visit.1.2 visit.2.7"],
  1825: ["visit.3.14 visit.0.26", "split.0.3"],
  1827: ["step.3.7.2 pass.2.3.12", "visit.2.12 visit.3.17"],
  1828: ["step.2.26.25 pass.5.2.27", "sweep.3.3072"],
  1834: ["split.2.3", "sweep.2.192"],
  1840: ["step.2.5.10 pass.0.2.6", "visit.0.6 visit.0.12"],
  1843: ["empty.5.46", "visit.2.22 visit.0.21"],
  1850: ["split.0.2", "sweep.3.768"],
  1852: ["empty.3.24", "sweep.1.40"],
  1856: ["empty.2.9", "sweep.2.48"],
  1859: ["push.1.1", "visit.1.15 visit.0.2"],
  1863: ["empty.0.22", "visit.3.7 visit.3.18"],
  1871: ["visit.4.14 visit.4.33", "sweep.3.768"],
  1875: ["split.4.2", "visit.0.20 visit.0.21"],
  1877: ["sweep.2.192", "visit.1.26 visit.2.31"],
  1880: ["last.3.3648"],
  1886: ["step.4.15.21 pass.5.4.16", "sweep.4.192"],
  1889: ["step.1.27.26", "visit.5.34 visit.5.39"],
  1897: ["step.1.13.8 pass.2.1.13", "push.0.5"],
  1900: ["visit.2.25 visit.2.21", "sweep.2.192"],
  1906: ["step.5.31.30 pass.2.5.32", "split.2.0"],
  1907: ["sweep.2.28", "last.2.476"],
  1911: ["step.3.6.11 pass.5.3.6", "visit.5.6 visit.3.1"],
  1914: ["last.3.5760", "sweep.4.1536"],
  1916: ["step.4.18.24 pass.1.4.20", "split.3.2"],
  1925: ["visit.6.27 visit.6.33", "visit.3.19 visit.6.9"],
  1927: ["last.1.2256", "sweep.0.3"],
  1928: ["step.2.19.13 pass.3.2.26", "visit.3.26 visit.3.15"],
  1932: ["sweep.3.192"],
  1937: ["split.2.1", "sweep.2.384"],
  1943: ["push.2.5", "last.3.60"],
  1950: ["split.4.0", "visit.4.14 visit.4.20"],
  1951: ["last.0.24 last.1.16"],
  1955: ["step.0.8.9 pass.2.0.8", "sweep.3.96"],
  1960: ["split.2.4", "sweep.1.24"],
  1963: ["empty.2.37", "split.1.2"],
  1971: ["visit.4.15 visit.5.13", "visit.5.28 visit.5.33"],
  1975: ["step.3.39.40 pass.4.3.39", "sweep.4.224"],
  1977: ["step.3.7.8", "sweep.3.384"],
  1980: ["step.4.7.1 pass.3.4.7", "split.3.0"],
  1985: ["visit.1.33 visit.0.23"],
  1988: ["sweep.3.1792"],
  1990: ["push.4.-6", "sweep.4.1280"],
  2000: ["step.1.9.3 pass.6.1.15", "empty.6.26", "sweep.6.12288"],
  2001: ["sweep.0.5"],
  2008: ["step.1.19.13 pass.0.1.19", "sweep.0.7"],
  2011: ["step.0.37.36", "sweep.0.3"],
  2017: ["split.0.2", "visit.0.31 visit.0.29"],
  2020: ["wake.4.0 step.5.0.5"],
  2025: ["empty.0.2", "visit.2.27 visit.1.32"],
  2026: ["last.0.209"],
  2030: ["empty.0.10", "visit.1.7 visit.1.0"],
  2035: ["step.2.8.9 pass.0.2.8", "last.2.32"],
  2039: ["step.0.18.19 pass.2.0.18", "split.2.0"],
  2044: ["step.1.16.17 pass.3.1.16", "empty.3.20"],
  2050: ["visit.3.25 visit.1.18", "sweep.3.640"],
  2052: ["split.1.3"],
  2057: ["visit.1.23 visit.1.19", "sweep.2.48"],
  2058: ["split.1.3", "sweep.1.24"],
  2066: ["visit.1.15 visit.3.11", "sweep.1.24"],
  2069: ["push.2.1", "last.1.54"],
  2075: ["empty.5.29", "visit.2.13 visit.1.15"],
  2076: ["push.1.6", "sweep.1.96"],
  2080: ["push.2.-1", "step.2.2.1 pass.0.2.2"],
  2081: ["step.0.38.39 pass.1.0.38", "push.1.-6"],
  2088: ["push.2.6", "split.1.2"],
  2094: ["push.2.6", "sweep.2.96"],
  2100: ["visit.3.2 visit.1.7", "sweep.1.48"],
  2102: ["step.3.17.12 pass.4.3.17", "visit.4.17 visit.3.22"],
  2107: ["step.0.8.13 pass.1.0.8", "wake.1.7 step.4.7.12"],
  2110: ["step.1.18.24 pass.3.1.19", "visit.3.26 visit.3.14"],
  2116: ["step.1.33.39 pass.2.1.33"],
  2119: ["split.4.0", "sweep.2.192"],
  2125: ["visit.5.27 visit.5.19", "visit.1.15 visit.5.18"],
  2126: ["sweep.0.3"],
  2129: ["step.1.14.8 pass.0.1.20", "visit.0.20 visit.1.26"],
  2133: ["last.1.27", "sweep.0.3"],
  2141: ["visit.0.15 visit.0.9", "sweep.0.12"],
  2146: ["split.0.5", "sweep.0.12"],
  2150: ["empty.3.38", "split.3.0"],
  2156: ["step.3.20.14 pass.2.3.21", "empty.3.14"],
  2158: ["visit.2.14 visit.3.8", "sweep.4.384"],
  2160: ["step.3.22.16 pass.1.3.22", "visit.1.22 visit.3.21"],
  2167: ["visit.1.25 visit.1.26", "empty.3.1"],
  2173: ["empty.1.8", "visit.4.21 visit.4.23"],
  2175: ["empty.0.2", "split.0.1"],
  2176: ["visit.2.13 visit.1.11", "sweep.2.48"],
  2185: ["last.6.2272"],
  2191: ["wake.3.10 step.4.10.15", "sweep.4.384"],
  2195: ["wake.1.9 step.4.9.3", "split.1.0"],
  2196: ["step.2.34.40 pass.0.2.40"],
  2200: ["step.3.16.10 pass.6.3.16", "visit.5.9 visit.5.32", "sweep.5.3072"],
};
