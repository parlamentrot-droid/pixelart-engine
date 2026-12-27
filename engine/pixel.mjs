// PIXELART ENGINE, part 1: canvas, colours, dithering, lettering, glow.
// Everything is drawn at 270 x 480 and scaled up exactly four times at the end (1080 x 1920).
export const W = 270, H = 480, N = W * H;

// ---------- number helpers ----------
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const BAY = new Float32Array(16).map((_, i) => (B4[i] + 0.5) / 16);
export const bay = (x, y) => BAY[((y & 3) << 2) | (x & 3)];
export const klemm = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const strecke = (f, a, b) => klemm((f - a) / (b - a));           // 0..1 between frame a and b
export const glatt = (t) => { t = klemm(t); return t * t * (3 - 2 * t); };
export const raus = (t, p = 3) => 1 - Math.pow(1 - klemm(t), p);         // ease out: fast start, soft stop
export const rein = (t, p = 3) => Math.pow(klemm(t), p);                 // ease in: slow start, hard landing
export const feder = (t, s = 1.7) => { t = klemm(t); const u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
export const zuf = (n) => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const zz = (x, y, s) => zuf(Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177));
export const rausch = (x, y, s = 0) => {                                 // smooth noise 0..1
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(zz(i, j, s), zz(i + 1, j, s), a), mix(zz(i, j + 1, s), zz(i + 1, j + 1, s), a), b);
};
export const wolke = (x, y, s = 0) => (rausch(x, y, s) * 4 + rausch(x * 2.1, y * 2.1, s + 1) * 2 + rausch(x * 4.3, y * 4.3, s + 2)) / 7;
// cell pattern: nearest core (d1), second nearest (d2), cell number
export const zellen = (x, y, s = 0, unruhe = 0.8) => {
  const i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, nr = 0, zx = 0, zy = 0;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const p = i + a + 0.5 + (zz(i + a, j + b, s) - 0.5) * unruhe, q = j + b + 0.5 + (zz(i + a, j + b, s + 7) - 0.5) * unruhe;
    const d = Math.hypot(x - p, y - q);
    if (d < d1) { d2 = d1; d1 = d; nr = Math.imul(i + a, 73856093) ^ Math.imul(j + b, 19349663); zx = p; zy = q; } else if (d < d2) d2 = d;
  }
  return { d1, d2, nr, zx, zy };
};

// ---------- colours ----------
export const F = (s) => parseInt(s.replace("#", ""), 16);
export const reihe = (...s) => s.map(F);
export const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const farbmix = (a, b, t) => {
  const A = rgb(a), B = rgb(b); t = klemm(t);
  return (Math.round(mix(A[0], B[0], t)) << 16) | (Math.round(mix(A[1], B[1], t)) << 8) | Math.round(mix(A[2], B[2], t));
};
// shade from a colour ramp, dithered between two steps instead of blended
export const ton = (reiheX, v, x, y, raster = 1) => {
  const n = reiheX.length - 1, w = klemm(v) * n + (bay(x, y) - 0.5) * raster;
  return reiheX[klemm(Math.round(w), 0, n)];
};

// ---------- lettering ----------
// klein (small): 5x7, one pixel strokes. The larger sizes are built from strokes.
const K57 = {
  A: "01110 10001 10001 11111 10001 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110", C: "01110 10001 10000 10000 10000 10001 01110",
  D: "11110 10001 10001 10001 10001 10001 11110", E: "11111 10000 10000 11110 10000 10000 11111", F: "11111 10000 10000 11110 10000 10000 10000",
  G: "01110 10001 10000 10111 10001 10001 01110", H: "10001 10001 10001 11111 10001 10001 10001", I: "111 010 010 010 010 010 111",
  J: "00111 00010 00010 00010 00010 10010 01100", K: "10001 10010 10100 11000 10100 10010 10001", L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001", N: "10001 11001 11001 10101 10011 10011 10001", O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000", Q: "01110 10001 10001 10001 10101 10010 01101", R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100", U: "10001 10001 10001 10001 10001 10001 01110",
  V: "10001 10001 10001 10001 10001 01010 00100", W: "10001 10001 10001 10101 10101 11011 10001", X: "10001 10001 01010 00100 01010 10001 10001",
  Y: "10001 10001 01010 00100 00100 00100 00100", Z: "11111 00001 00010 00100 01000 10000 11111",
  0: "01110 10001 10011 10101 11001 10001 01110", 1: "010 110 010 010 010 010 111", 2: "01110 10001 00001 00110 01000 10000 11111",
  3: "11110 00001 00001 01110 00001 00001 11110", 4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110",
  6: "01110 10000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00100 01000 01000 01000", 8: "01110 10001 10001 01110 10001 10001 01110",
  9: "01110 10001 10001 01111 00001 00001 01110", ".": "0 0 0 0 0 0 1", ",": "00 00 00 00 00 01 10", ":": "0 0 1 0 1 0 0", "!": "1 1 1 1 1 0 1",
  "?": "01110 10001 00001 00110 00100 00000 00100", "-": "000 000 000 111 000 000 000", "+": "00000 00100 00100 11111 00100 00100 00000",
  "/": "00001 00001 00010 00100 01000 10000 10000", "'": "1 1 0 0 0 0 0", "%": "11001 11010 00010 00100 01000 01011 10011", "=": "000 000 111 000 111 000 000",
  "@": "01110 10001 10111 10101 10111 10000 01110", "(": "01 10 10 10 10 10 01", ")": "10 01 01 01 01 01 10", "_": "00000 00000 00000 00000 00000 00000 11111",
  "<": "001 010 100 010 001 000 000", ">": "100 010 001 010 100 000 000", x: "000 000 101 010 101 000 000",
};
const c = 0.2, d = 0.15;
const STR = {
  A: [[[0, 1], [0, d], [c, 0], [1 - c, 0], [1, d], [1, 1]], [[0, .58], [1, .58]]],
  B: [[[0, .5], [1 - c, .5], [1, .5 - d], [1, d], [1 - c, 0], [0, 0], [0, 1], [1 - c, 1], [1, 1 - d], [1, .5 + d], [1 - c, .5]]],
  C: [[[1, d], [1 - c, 0], [c, 0], [0, d], [0, 1 - d], [c, 1], [1 - c, 1], [1, 1 - d]]],
  D: [[[0, 0], [1 - c, 0], [1, d], [1, 1 - d], [1 - c, 1], [0, 1], [0, 0]]],
  E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, .5], [.75, .5]]], F: [[[1, 0], [0, 0], [0, 1]], [[0, .5], [.75, .5]]],
  G: [[[1, 0], [c, 0], [0, d], [0, 1 - d], [c, 1], [1, 1], [1, .60], [.55, .60]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .5], [1, .5]]], I: [[[0, 0], [0, 1]]],
  J: [[[1, 0], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d], [0, .72]]], K: [[[0, 0], [0, 1]], [[1, 0], [1, .12], [.3, .5], [1, .88], [1, 1]]],
  L: [[[0, 0], [0, 1], [1, 1]]], M: [[[0, 1], [0, 0], [.5, .45], [1, 0], [1, 1]]], N: [[[0, 1], [0, 0], [1, 1], [1, 0]]],
  O: [[[c, 0], [1 - c, 0], [1, d], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d], [0, d], [c, 0]]],
  P: [[[0, 1], [0, 0], [1 - c, 0], [1, d], [1, .58 - d], [1 - c, .58], [0, .58]]],
  Q: [[[c, 0], [1 - c, 0], [1, d], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d], [0, d], [c, 0]], [[.6, .7], [1, 1]]],
  R: [[[0, 1], [0, 0], [1 - c, 0], [1, d], [1, .55 - d], [1 - c, .55], [0, .55]], [[.5, .55], [1, .95], [1, 1]]],
  S: [[[1, .22], [1, d], [1 - c, 0], [c, 0], [0, d], [0, .5 - d], [c, .5], [1 - c, .5], [1, .5 + d], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d], [0, .78]]],
  T: [[[0, 0], [1, 0]], [[.5, 0], [.5, 1]]], U: [[[0, 0], [0, 1 - d], [c, 1], [1 - c, 1], [1, 1 - d], [1, 0]]],
  V: [[[0, 0], [0, .5], [.5, 1], [1, .5], [1, 0]]], W: [[[0, 0], [0, 1], [.5, .55], [1, 1], [1, 0]]],
  X: [[[0, 0], [0, .12], [1, .88], [1, 1]], [[1, 0], [1, .12], [0, .88], [0, 1]]], Y: [[[0, 0], [0, .28], [.5, .56], [1, .28], [1, 0]], [[.5, .56], [.5, 1]]],
  Z: [[[0, 0], [1, 0], [1, .12], [0, .88], [0, 1], [1, 1]]],
  0: [[[c, 0], [1 - c, 0], [1, d], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d], [0, d], [c, 0]]], 1: [[[0, .18], [.5, 0], [.5, 1]], [[0, 1], [1, 1]]],
  2: [[[0, .22], [0, d], [c, 0], [1 - c, 0], [1, d], [1, .42], [0, .88], [0, 1], [1, 1]]],
  3: [[[0, d], [c, 0], [1 - c, 0], [1, d], [1, .5 - d], [1 - c, .5], [1, .5 + d], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d]], [[.35, .5], [1 - c, .5]]],
  4: [[[.75, 1], [.75, 0], [0, .62], [0, .68], [1, .68]]], 5: [[[1, 0], [0, 0], [0, .42], [1 - c, .42], [1, .42 + d], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d]]],
  6: [[[1, d], [1 - c, 0], [c, 0], [0, d], [0, 1 - d], [c, 1], [1 - c, 1], [1, 1 - d], [1, .48 + d], [1 - c, .48], [0, .48]]], 7: [[[0, 0], [1, 0], [1, .14], [.4, .62], [.4, 1]]],
  8: [[[c, .5], [0, .5 - d], [0, d], [c, 0], [1 - c, 0], [1, d], [1, .5 - d], [1 - c, .5], [1, .5 + d], [1, 1 - d], [1 - c, 1], [c, 1], [0, 1 - d], [0, .5 + d], [c, .5], [1 - c, .5]]],
  9: [[[0, 1 - d], [c, 1], [1 - c, 1], [1, 1 - d], [1, d], [1 - c, 0], [c, 0], [0, d], [0, .52 - d], [c, .52], [1, .52]]],
  "?": [[[0, .22], [0, d], [c, 0], [1 - c, 0], [1, d], [1, .34], [.5, .52], [.5, .68]], [[.5, 1], [.5, 1]]], "!": [[[0, 0], [0, .68]], [[0, 1], [0, 1]]],
  ".": [[[0, 1], [0, 1]]], ":": [[[0, .3], [0, .3]], [[0, .8], [0, .8]]], "'": [[[0, 0], [0, .2]]], "-": [[[0, .5], [1, .5]]], "+": [[[0, .5], [1, .5]], [[.5, .2], [.5, .8]]],
  "/": [[[1, 0], [0, 1]]], ",": [[[0, 1], [0, 1.1]]], "%": [[[1, 0], [0, 1]], [[0, .1], [0, .1]], [[1, .9], [1, .9]]], "=": [[[0, .32], [1, .32]], [[0, .7], [1, .7]]], x: [[[0, .42], [1, 1]], [[1, .42], [0, 1]]],
};
const schmal = { I: 0, "!": 0, ".": 0, ":": 0, "'": 0, ",": 0, "-": .55, "+": .8, 1: .7, M: 1.35, W: 1.35 };
const strichSchrift = (w, h, bw, bh, luft) => {
  const g = {};
  for (const [z, linien] of Object.entries(STR)) {
    const f = z in schmal ? schmal[z] : 1, iw = Math.round((w - bw) * f), br = iw + bw, bild = new Uint8Array(br * (h + 2));
    const stempel = (x, y) => { for (let b = 0; b < bh; b++) for (let a = 0; a < bw; a++) if (y + b >= 0 && y + b < h + 2) bild[(y + b) * br + x + a] = 1; };
    for (const l of linien) for (let i = 0; i < l.length - 1 || i === 0; i++) {
      const [u0, v0] = l[i], [u1, v1] = l[i + 1] || l[i], x0 = Math.round(u0 * iw), y0 = Math.round(v0 * (h - bh)), x1 = Math.round(u1 * iw), y1 = Math.round(v1 * (h - bh));
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let k = 0; k <= n; k++) stempel(Math.round(mix(x0, x1, k / n)), Math.round(mix(y0, y1, k / n)));
    }
    g[z] = { b: br, h: h + 2, d: bild };
  }
  return { g, h, luft, leer: Math.round(w * 0.6) };
};
const kleinSchrift = () => {
  const g = {};
  for (const [z, s] of Object.entries(K57)) { const r = s.split(" "), b = r[0].length, D = new Uint8Array(b * 7); r.forEach((q, y) => [...q].forEach((v, x) => { D[y * b + x] = +v; })); g[z] = { b, h: 7, d: D }; }
  return { g, h: 7, luft: 1, leer: 3 };
};
// Set by hand, because the stroke versions of G/C, S/8, W/H, 3/9 and 5/6 look alike at small sizes
const HAND_MITTEL = { "A": ".####. ##..## ##..## ##..## ###### ##..## ##..## ##..##", "B": "#####. ##..## ##..## #####. ##..## ##..## ##..## #####.", "C": ".####. ##..## ##.... ##.... ##.... ##.... ##..## .####.", "D": "#####. ##..## ##..## ##..## ##..## ##..## ##..## #####.", "E": "###### ##.... ##.... #####. ##.... ##.... ##.... ######", "F": "###### ##.... ##.... #####. ##.... ##.... ##.... ##....", "G": ".####. ##..## ##.... ##.... ##.### ##..## ##..## .#####", "H": "##..## ##..## ##..## ###### ##..## ##..## ##..## ##..##", "I": "## ## ## ## ## ## ## ##", "J": "....## ....## ....## ....## ....## ##..## ##..## .####.", "K": "##..## ##..## ##.##. ####.. ####.. ##.##. ##..## ##..##", "L": "##.... ##.... ##.... ##.... ##.... ##.... ##.... ######", "M": "##....## ###..### ######## ##.##.## ##.##.## ##....## ##....## ##....##", "N": "##..## ###.## ###.## ###### ##.### ##.### ##..## ##..##", "O": ".####. ##..## ##..## ##..## ##..## ##..## ##..## .####.", "P": "#####. ##..## ##..## ##..## #####. ##.... ##.... ##....", "Q": ".####. ##..## ##..## ##..## ##..## ##.### ##..## .###.#", "R": "#####. ##..## ##..## ##..## #####. ##.##. ##..## ##..##", "S": ".##### ##.... ##.... .####. ....## ....## ....## #####.", "T": "###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##..", "U": "##..## ##..## ##..## ##..## ##..## ##..## ##..## .####.", "V": "##..## ##..## ##..## ##..## ##..## ##..## .####. ..##..", "W": "##....## ##....## ##....## ##.##.## ##.##.## ######## ###..### ##....##", "X": "##..## ##..## .####. ..##.. ..##.. .####. ##..## ##..##", "Y": "##..## ##..## ##..## .####. ..##.. ..##.. ..##.. ..##..", "Z": "###### ....## ...##. ..##.. .##... ##.... ##.... ######", "0": ".####. ##..## ##..## ##..## ##..## ##..## ##..## .####.", "1": ".##. ###. .##. .##. .##. .##. .##. ####", "2": ".####. ##..## ....## ...##. ..##.. .##... ##.... ######", "3": "#####. ....## ....## .####. ....## ....## ....## #####.", "4": "...### ..#### .##.## ##..## ###### ....## ....## ....##", "5": "###### ##.... ##.... #####. ....## ....## ....## #####.", "6": "..###. .##... ##.... #####. ##..## ##..## ##..## .####.", "7": "###### ....## ....## ...##. ..##.. ..##.. ..##.. ..##..", "8": ".####. ##..## ##..## .####. ##..## ##..## ##..## .####.", "9": ".####. ##..## ##..## ##..## .##### ....## ...##. .###..", "?": ".####. ##..## ....## ...##. ..##.. ..##.. ...... ..##..", "!": "## ## ## ## ## .. ## ##", ":": ".. .. ## ## .. ## ## ..", ".": ".. .. .. .. .. .. ## ##", ",": ".. .. .. .. .. .. ## ## .# #.", "'": "## ## #.", "-": "..... ..... ..... ##### #####", "+": "...... ..##.. ..##.. ###### ###### ..##.. ..##.." };
const HAND_GROSS = { "C": ".#######. ######### ###...### ###...... ###...... ###...... ###...... ###...... ###...... ###...### ######### .#######.", "G": ".#######. ######### ###...### ###...... ###...... ###...... ###..#### ###..#### ###...### ###...### ######### .########", "S": ".######## ######### ###...... ###...... ###...... ########. .######## ......### ......### ......### ######### ########.", "W": "###.......### ###.......### ###.......### ###.......### ###..###..### ###..###..### ###..###..### ###.#####.### ############# ######.###### #####...##### ####.....####", "3": "########. ######### ......### ......### ......### ..######. ..######. ......### ......### ......### ######### ########." };
const vonHand = (f, zeichen) => { for (const [z, s] of Object.entries(zeichen)) { const r = s.split(" "), b = r[0].length, D = new Uint8Array(b * (f.h + 2)); r.forEach((q, y) => [...q].forEach((v, x) => { if (v === "#") D[y * b + x] = 1; })); f.g[z] = { b, h: f.h + 2, d: D }; } return f; };
export const SCHRIFT = { klein: kleinSchrift(), mittel: vonHand(strichSchrift(6, 8, 2, 2, 1), HAND_MITTEL), gross: vonHand(strichSchrift(9, 12, 3, 2, 2), HAND_GROSS), riesig: strichSchrift(14, 20, 4, 4, 2), zahl: strichSchrift(20, 30, 6, 5, 3) };
{ const d = new Uint8Array(8 * 32), r = (x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) d[y * 8 + x] = 1; }; r(1, 6, 24, 28); r(3, 6, 29, 30); r(1, 4, 31, 31); SCHRIFT.zahl.g[","] = { b: 8, h: 32, d }; const e = new Uint8Array(4 * 14); for (const [x, y] of [[1, 9], [2, 9], [3, 9], [1, 10], [2, 10], [3, 10], [1, 11], [2, 11], [3, 11], [2, 12], [3, 12], [1, 13], [2, 13]]) e[y * 4 + x] = 1; SCHRIFT.gross.g[","] = { b: 4, h: 14, d: e }; }   // a real comma with a tail, so that it does not read as a point
export const breite = (s, font = "mittel") => {
  const f = SCHRIFT[font]; let x = 0;
  for (const z of String(s)) x += (z === " " ? f.leer : (f.g[z] || f.g["?"]).b) + f.luft;
  return x - f.luft;
};

// ---------- canvas ----------
export class Bild {
  constructor() { this.c = new Uint32Array(N); this.g = new Float32Array(N * 3); this.a = new Float32Array(N * 3); this.b = new Float32Array(N * 3); }
  leer(f = 0) { this.c.fill(f); this.g.fill(0); }
  p(x, y, f) { if (x >= 0 && y >= 0 && x < W && y < H) this.c[y * W + x] = f; }
  pa(x, y, f, a) { if (x >= 0 && y >= 0 && x < W && y < H && a > bay(x, y)) this.c[y * W + x] = f; }        // dithered transparency
  hol(x, y) { return this.c[klemm(y, 0, H - 1) * W + klemm(x, 0, W - 1)]; }
  r(x, y, w, h, f, a = 1) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) if (a >= 1 || a > bay(i, j)) this.c[j * W + i] = f;
  }
  rahmen(x, y, w, h, f) { this.r(x, y, w, 1, f); this.r(x, y + h - 1, w, 1, f); this.r(x, y, 1, h, f); this.r(x + w - 1, y, 1, h, f); }
  linie(x0, y0, x1, y1, f, a = 1, dick = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) { const x = Math.round(mix(x0, x1, k / n)), y = Math.round(mix(y0, y1, k / n)); for (let q = 0; q < dick; q++) for (let w = 0; w < dick; w++) this.pa(x + w, y + q, f, a >= 1 ? 2 : a); }
  }
  kreis(cx, cy, r, f, a = 1) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.pa(x, y, f, a >= 1 ? 2 : a);
  }
  ring(cx, cy, r, dicke, f, a = 1) {
    const r0 = Math.max(0, r - dicke);
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, cx + r); x++) {
      const q = (x - cx) ** 2 + (y - cy) ** 2; if (q <= r * r && q >= r0 * r0) this.pa(x, y, f, a >= 1 ? 2 : a);
    }
  }
  vieleck(pt, f, a = 1) {                                                    // f: colour or function (x,y) => colour | -1
    let y0 = H, y1 = 0; for (const q of pt) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    for (let y = Math.max(0, Math.ceil(y0 - .5)); y <= Math.min(H - 1, Math.floor(y1 - .5)); y++) {
      const s = [], m = y + .5;
      for (let i = 0; i < pt.length; i++) { const A = pt[i], B = pt[(i + 1) % pt.length]; if ((A[1] <= m && B[1] > m) || (B[1] <= m && A[1] > m)) s.push(A[0] + (m - A[1]) / (B[1] - A[1]) * (B[0] - A[0])); }
      s.sort((u, v) => u - v);
      for (let i = 0; i + 1 < s.length; i += 2) for (let x = Math.max(0, Math.ceil(s[i] - .5)); x <= Math.min(W - 1, Math.floor(s[i + 1] - .5)); x++) {
        const q = typeof f === "function" ? f(x, y) : f; if (q >= 0) this.pa(x, y, q, a >= 1 ? 2 : a);
      }
    }
  }
  // glow: softened, dithered and added to the picture
  gl(x, y, f, s = 1) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; this.g[i] += ((f >> 16) & 255) * s; this.g[i + 1] += ((f >> 8) & 255) * s; this.g[i + 2] += (f & 255) * s; }
  schein(cx, cy, r, f, s = 1, form = 2) {                                     // round light, added directly (not blurred)
    const R = ((f >> 16) & 255) * s, G = ((f >> 8) & 255) * s, B = (f & 255) * s;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, cx + r); x++) {
      const q = 1 - Math.hypot(x - cx, y - cy) / r; if (q <= 0) continue; const k = Math.pow(q, form), i = (y * W + x) * 3; this.a[i] += R * k; this.a[i + 1] += G * k; this.a[i + 2] += B * k;
    }
  }
  text(x, y, s, { font = "mittel", farbe = 0xffffff, rand = -1, mitte = false, rechts = false, bis = 1e9, a = 1 } = {}) {
    const f = SCHRIFT[font]; s = String(s); if (mitte) x -= Math.floor(breite(s, font) / 2); if (rechts) x -= breite(s, font);
    x = Math.round(x); y = Math.round(y);
    for (let pass = rand >= 0 ? 0 : 1; pass < 2; pass++) {
      let q = x, n = 0;
      for (const z of s) {
        if (n++ >= bis) break;
        if (z === " ") { q += f.leer + f.luft; continue; }
        const g = f.g[z] || f.g["?"];
        for (let j = 0; j < g.h; j++) for (let i = 0; i < g.b; i++) if (g.d[j * g.b + i]) {
          if (pass === 0) { for (let b = -1; b <= 1; b++) for (let k = -1; k <= 1; k++) this.p(q + i + k, y + j + b, rand); } else this.pa(q + i, y + j, typeof farbe === "function" ? farbe(q + i, y + j, j) : farbe, a >= 1 ? 2 : a);
        }
        q += g.b + f.luft;
      }
    }
  }
  // blur the glow buffer and put everything together. stufe: height of one dither step
  fertig(out, { klein = 2, gross = 9, sk = 0.9, sg = 0.55, stufe = 13 } = {}) {
    const { g, a, b, c } = this, weich = (q, z, r) => {
      const t = b, k = 1 / (2 * r + 1);
      for (let y = 0; y < H; y++) for (let ch = 0; ch < 3; ch++) { let s = 0; const o = y * W; for (let x = -r; x <= r; x++) s += q[(o + klemm(x, 0, W - 1)) * 3 + ch]; for (let x = 0; x < W; x++) { t[(o + x) * 3 + ch] = s * k; s += q[(o + Math.min(W - 1, x + r + 1)) * 3 + ch] - q[(o + Math.max(0, x - r)) * 3 + ch]; } }
      for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) { let s = 0; for (let y = -r; y <= r; y++) s += t[(klemm(y, 0, H - 1) * W + x) * 3 + ch]; for (let y = 0; y < H; y++) { z[(y * W + x) * 3 + ch] = s * k; s += t[(Math.min(H - 1, y + r + 1) * W + x) * 3 + ch] - t[(Math.max(0, y - r) * W + x) * 3 + ch]; } }
    };
    this.w1 ||= new Float32Array(N * 3); this.w2 ||= new Float32Array(N * 3);
    const { w1, w2 } = this; weich(g, w1, klein); weich(w1, w1, klein); weich(w1, w2, gross); weich(w2, w2, gross);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const q = c[i], u = bay(x, y);
      for (let ch = 0; ch < 3; ch++) {
        const grund = ch === 0 ? (q >> 16) & 255 : ch === 1 ? (q >> 8) & 255 : q & 255;
        const plus = w1[i * 3 + ch] * sk + w2[i * 3 + ch] * sg * 3 + a[i * 3 + ch];
        out[i * 3 + ch] = klemm(grund + Math.floor(plus * (1 - grund / 420) / stufe + u) * stufe, 0, 255);
      }
    }
    a.fill(0); g.fill(0);
  }
}
