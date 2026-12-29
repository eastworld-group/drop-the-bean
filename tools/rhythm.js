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

// Optimal slide counts in play order. The ceiling is 58. The first
// letter of the opener names the chapter lead. A star reserves a cat drawing.
// B bunk, T twins, A arrow, K lock, D tiny duo, R rail, G gate, F family,
// L long, C creaky, Y yarn, H blanket, Z zigzag, M rug. + brings all seven.
const scores = {
  73: '21B 37B 43* 39B 21H 41B 25T 35BH 24B 42*M 50R 18B 43BK 45Z 38B 41M+ 28Y 43* 45BK 19D 38B 44TH 23B 44* 46BK',
  74: '20T 44T 39TR 27T 45* 46K+ 43T 17C 37*+ 41TM 37G 47T 24H 35TK 20T 40A 47* 44TM 22R 41T 43D+ 44* 28T 50TH 47TK',
  75: '18A 40A 47L+ 42* 33AR 24A 38M 41AK 19Y 39* 36A 45Z 25AR 39L 46* 35A 22K 40AM 18A 45R 35A 49G+ 21A 39* 43AK',
  76: '15K 36K 41KH 26R 41* 41KG 40C 28K 38KD 16H 44K 42* 44M+ 39KR 22B 39K 42* 24K 39Z 38F 42KG 23Y 38* 38K 48FK',
  77: '18D 40D 37DM 42* 16D 42H 45DK+ 21A 39* 45D 41DR 22B 37D 45* 27G 40DK 43M+ 41D 45DH 26D 38C 52* 24D 37DM 50DK+',
  78: '17R 40* 43R 28R 43RM 52K 47R 45RL 26B 50* 42RA 15R 39G 39R 45* 27RK 40Z 25Y 38R 47RM 45*+ 27H 47R 44T 38RK',
  79: '21G 46G+ 53GK+ 41* 22G 50D+ 25A 41G+ 45*+ 50GR+ 26G 40H+ 41GM 46Z+ 53* 17K 45G 38GC 27R 47G+ 45L+ 45* 28G 50GB 43GK+',
  80: '22F 45F 49* 28B 50FK+ 42M+ 43F+ 26R 39* 14F 38F 24G 49FR+ 45K+ 28Y 55F+ 46* 50FM 24H 43F+ 39* 55FG 27C 45F 55FM+',
  81: '17L 45L+ 49LR+ 26A 45* 41K 41LM+ 25L 42* 17H 37L+ 50LG+ 51M+ 28D 45L+ 49* 56LK+ 50L 24R 33B 45L+ 23L 45* 50GL+ 53LM+',
  82: '22C 40*K 41CM 55RH+ 22C 36CK 55M+ 45* 23C 50GH+ 47CK 21H 35CR 17C 45*K 46D+ 57K+ 46CM 25C 47TK 54*K 27R 54KG+ 50Z+ 43CK',
  83: '21T 45TK 52*G 27B 40TH 58M+ 50T 18T 45R+ 52*K 43TK 27A 46TG 48ZK+ 52TM 28T 41*K+ 52D+ 17Y 41T 53G+ 46*M 25T 47TR 45TM',
  84: '20Y 39Y 50H+ 49*G 25Y 47YK 15R 41TG 50*G 27Y 46M+ 45YK+ 40YR 54K+ 24C 45*G 38YH 55GH+ 23Y 41BG 48ZH+ 21Y 46*M 50YK 53F+',
  85: '15H 42H 43HM+ 28H 56*M 48G+ 23B 50HG+ 58*M+ 44HK+ 54TM 27H 50C+ 53HM+ 26R 45*K 50H+ 42D+ 39HA 27Y 55H+ 20H 45*+ 54Z+ 41HM+',
  86: '15Z 37*GM 38Z+ 52ZM+ 27Z 52R+ 49ZG+ 16G 44*+ 55K+ 27Z 55ZH+ 46MG+ 58ZH+ 28A 48ZG+ 46*KM 50D+ 28B 51ZG+ 50ZK+ 50*GM 23Z 49KR+ 50ZM+',
  87: '18M 45M+ 49ML 25C 41*GM 50MH+ 50R+ 58MG+ 28M 50*M 27A 44M 41TK 58MK+ 50*K 27H 53MG+ 47ZG+ 21M 49Y+ 54*GM 41MD+ 26M 54LG+ 50MG+',
  88: '17B 45BK 53K+ 45*G 28B 52BH 47MG+ 28B 55*K 49BK 58G+ 27Y 49BH 50L+ 56*GM 26BR 49BH 17H 45CM+ 53BG 36*M 55BK 27A 50BG 58FK+',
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
  1825: ["step.2.15.9", "visit.0.15 visit.2.13", "sweep.4.1536"],
  1827: ["step.3.7.2 pass.2.3.12", "visit.2.12 visit.3.17"],
  1828: ["step.2.26.25 pass.5.2.27", "sweep.3.3072"],
  1834: ["split.2.3", "sweep.2.192"],
  1840: ["step.2.5.10 pass.0.2.6", "visit.0.6 visit.0.12"],
  1843: ["empty.5.46", "visit.2.22 visit.0.21"],
  1850: ["step.0.32.33 pass.3.0.38", "sweep.1.48"],
  1852: ["visit.1.22 visit.0.26", "empty.3.24"],
  1856: ["empty.2.9", "sweep.2.48"],
  1859: ["push.1.1", "visit.1.15 visit.0.2"],
  1863: ["empty.0.22", "visit.3.7 visit.3.18"],
  1871: ["visit.4.14 visit.4.33", "sweep.3.768"],
  1875: ["step.0.32.38", "visit.1.32 visit.1.13", "split.1.0"],
  1877: ["sweep.2.192", "visit.1.26 visit.2.31"],
  1880: ["last.3.3648"],
  1886: ["step.5.14.8 pass.4.5.15", "visit.4.15 visit.5.16"],
  1889: ["step.1.27.26", "visit.5.34 visit.5.39"],
  1897: ["step.1.13.8 pass.2.1.13", "push.0.5"],
  1900: ["split.2.4", "sweep.2.384"],
  1906: ["step.5.31.30 pass.2.5.32", "split.2.0"],
  1907: ["sweep.2.28", "last.2.476"],
  1911: ["step.3.6.11 pass.5.3.6", "visit.5.6 visit.3.1"],
  1914: ["last.3.5760", "sweep.4.1536"],
  1916: ["step.4.18.24 pass.1.4.20", "split.3.2"],
  1925: ["visit.2.22 visit.2.16", "visit.2.16 visit.3.27", "sweep.6.1536"],
  1927: ["last.1.2256", "sweep.0.3"],
  1928: ["step.2.19.13 pass.3.2.26", "visit.3.26 visit.3.15"],
  1932: ["step.0.13.14 pass.2.0.19", "visit.2.19 visit.0.18", "sweep.5.7168"],
  1937: ["split.2.1", "sweep.2.384"],
  1943: ["push.2.5", "sweep.2.12"],
  1950: ["split.4.0", "visit.4.14 visit.4.20"],
  1951: ["last.0.24 last.1.16"],
  1955: ["step.0.8.9 pass.2.0.8", "sweep.3.96"],
  1958: ["last.4.2560 last.5.2048"],
  1960: ["sweep.4.20480", "split.2.4"],
  1963: ["empty.2.37", "split.1.2"],
  1971: ["visit.4.15 visit.5.13", "visit.5.28 visit.5.33"],
  1975: ["sweep.4.224", "step.5.26.32 pass.2.5.27"],
  1977: ["step.3.7.8", "sweep.3.384"],
  1980: ["step.4.7.1 pass.3.4.7", "split.3.0"],
  1985: ["visit.1.33 visit.0.23"],
  1988: ["step.1.21.15 pass.2.1.21", "visit.1.15 visit.0.21"],
  1990: ["push.4.-6", "sweep.4.1280"],
  2000: ["step.4.8.7 pass.3.4.8", "visit.3.8 visit.4.2", "split.6.0"],
  2001: ["sweep.0.5"],
  2008: ["visit.0.33 visit.0.19", "split.0.1"],
  2011: ["step.3.40.41 pass.6.3.40", "visit.6.40 visit.3.34"],
  2017: ["step.4.16.11", "visit.0.21 visit.4.27"],
  2020: ["wake.4.0 step.5.0.5"],
  2025: ["empty.0.2", "sweep.0.12"],
  2026: ["last.0.209"],
  2030: ["empty.0.10", "visit.1.7 visit.1.0"],
  2035: ["step.4.10.4 pass.6.4.10", "visit.6.10 visit.4.16"],
  2039: ["step.0.18.19 pass.2.0.18", "split.2.0"],
  2044: ["step.1.16.17 pass.3.1.16", "empty.3.20"],
  2050: ["visit.3.25 visit.1.18", "sweep.3.640"],
  2052: ["visit.5.13 visit.0.18", "split.1.5"],
  2057: ["visit.5.9 visit.4.8", "step.5.8.14 pass.4.5.8"],
  2058: ["split.1.3", "sweep.1.24"],
  2066: ["visit.2.23 visit.0.19", "visit.2.23 visit.2.21"],
  2069: ["push.2.1", "last.1.54"],
  2075: ["step.0.13.12 pass.1.0.14", "visit.1.14 visit.0.15", "split.0.1"],
  2076: ["push.1.6", "sweep.1.96"],
  2080: ["push.2.-1", "step.2.2.1 pass.0.2.2"],
  2081: ["split.3.2", "sweep.1.48", "push.1.-6"],
  2088: ["push.2.6", "sweep.0.3"],
  2094: ["push.2.6", "sweep.2.96"],
  2100: ["step.3.31.30 pass.0.3.31", "visit.0.31 visit.0.26"],
  2102: ["step.3.17.12 pass.4.3.17", "visit.3.12 visit.1.17"],
  2110: ["visit.1.15 visit.0.10", "split.0.3"],
  2114: ["empty.4.27", "sweep.4.3072"],
  2116: ["step.2.28.34 pass.1.2.34", "visit.2.47 visit.1.34", "sweep.2.96"],
  2119: ["split.4.0", "sweep.2.192"],
  2121: ["step.5.25.24 pass.0.5.31", "sweep.3.192"],
  2125: ["visit.5.27 visit.5.19", "split.5.6"],
  2126: ["sweep.0.3"],
  2129: ["step.3.7.1 pass.5.3.8", "empty.3.2"],
  2130: ["split.4.3", "sweep.0.12"],
  2133: ["last.1.27", "sweep.0.3"],
  2141: ["step.1.15.9 pass.0.1.15", "visit.0.15 visit.0.26", "split.2.0"],
  2146: ["step.6.21.22", "visit.6.35 visit.4.21"],
  2150: ["split.6.1", "visit.5.26 visit.6.31"],
  2156: ["empty.3.14", "sweep.2.48"],
  2158: ["visit.3.16 visit.5.13", "visit.3.16 visit.3.8"],
  2159: ["empty.3.25", "last.4.368"],
  2160: ["empty.3.5", "sweep.5.3072"],
  2167: ["step.0.20.21 pass.4.0.20", "split.3.4"],
  2173: ["visit.2.20 visit.2.26", "split.2.1"],
  2175: ["step.6.20.19 pass.0.6.21", "visit.0.21 visit.6.27", "visit.0.21 visit.0.25"],
  2176: ["visit.2.13 visit.1.11", "sweep.2.48"],
  2183: ["wake.2.16 step.4.16.15", "split.1.2"],
  2185: ["step.1.15.21 pass.2.1.15", "visit.2.15 visit.1.14", "sweep.1.6"],
  2191: ["step.2.18.19 pass.0.2.18", "step.2.18.19", "split.0.2"],
  2195: ["visit.4.23 visit.1.17", "sweep.1.6"],
  2196: ["step.4.44.43 pass.2.4.45", "empty.4.27"],
  2200: ["step.5.34.35 pass.1.5.34", "visit.1.34 visit.5.21", "split.1.5", "sweep.1.12"],
};
