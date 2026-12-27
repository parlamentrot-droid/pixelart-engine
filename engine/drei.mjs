// PIXELART ENGINE, part 2: real 3D bodies, drawn like pixel art.
// Build meshes -> put them on the stage -> shade (colour ramps + dithering) -> draw outlines.
import { W, H, N, klemm, mix, ton, bay } from "./pixel.mjs";

// ---------- vectors and matrices (3x4, row by row) ----------
export const v = { plus: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], minus: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mal: (a, s) => [a[0] * s, a[1] * s, a[2] * s], punkt: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], kreuz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lang: (a) => Math.hypot(a[0], a[1], a[2]), eins: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)] };
export const EINS = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export const mal = (A, B) => { const r = new Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j] + (j === 3 ? A[i * 4 + 3] : 0); return r; };
export const schieb = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const skal = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
export const drehX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; };
export const drehY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; };
export const drehZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
export const kette = (...m) => m.reduce(mal);
export const wende = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3], M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7], M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11]];

// ---------- meshes ----------
export const netz = () => ({ p: [], n: [], t: [], m: [], q: [] });          // points, normals, triangles, material, part
export const fest = (g) => ({ p: new Float32Array(g.p), n: new Float32Array(g.n), t: new Uint32Array(g.t), m: new Uint8Array(g.m), q: new Uint16Array(g.q) });
const flaeche = (g, pts, mat, teil, nn) => {                                // flat convex polygon
  const o = g.p.length / 3, n = nn || v.eins(v.kreuz(v.minus(pts[1], pts[0]), v.minus(pts[2], pts[0])));
  for (const q of pts) { g.p.push(...q); g.n.push(...n); }
  for (let i = 1; i + 1 < pts.length; i++) { g.t.push(o, o + i, o + i + 1); g.m.push(mat); g.q.push(teil); }
};
// body of revolution around the Y axis. profil: [[radius, height], ...] from bottom to top; one material per section
export const dreh = (g, profil, seg, mat, teil, { glattW = 0.6, a0 = 0, a1 = Math.PI * 2 } = {}) => {
  const k = profil.length - 1, ri = [];
  for (let i = 0; i < k; i++) { const dr = profil[i + 1][0] - profil[i][0], dy = profil[i + 1][1] - profil[i][1], l = Math.hypot(dr, dy) || 1; ri.push([dy / l, -dr / l]); }
  for (let i = 0; i < k; i++) {
    const m = Array.isArray(mat) ? mat[i] : mat, o = g.p.length / 3, na = i > 0 && ri[i][0] * ri[i - 1][0] + ri[i][1] * ri[i - 1][1] > glattW ? [ri[i][0] + ri[i - 1][0], ri[i][1] + ri[i - 1][1]] : ri[i], nb = i < k - 1 && ri[i][0] * ri[i + 1][0] + ri[i][1] * ri[i + 1][1] > glattW ? [ri[i][0] + ri[i + 1][0], ri[i][1] + ri[i + 1][1]] : ri[i];
    for (let s = 0; s <= seg; s++) { const a = mix(a0, a1, s / seg), ca = Math.cos(a), sa = Math.sin(a); for (const [q, n] of [[profil[i], na], [profil[i + 1], nb]]) { g.p.push(q[0] * ca, q[1], q[0] * sa); const e = v.eins([n[0] * ca, n[1], n[0] * sa]); g.n.push(...e); } }
    for (let s = 0; s < seg; s++) { const a = o + s * 2; g.t.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); g.m.push(m, m); g.q.push(teil, teil); }
  }
  return g;
};
export const kugel = (g, r, seg, mat, teil, oben = [0, 0, 0], stauch = 1) => { const pr = []; for (let i = 0; i <= seg / 2; i++) { const a = -Math.PI / 2 + Math.PI * i / (seg / 2); pr.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * stauch]); } const h = netz(); dreh(h, pr, seg, mat, teil, { glattW: -1 }); return dazu(g, h, schieb(...oben)); };
export const quader = (g, sx, sy, sz, f, mat, teil) => {                      // box with bevel f, half edge lengths
  const X = [-1, 1], P = (x, y, z, a) => [x * (sx - (a === 0 ? 0 : f)), y * (sy - (a === 1 ? 0 : f)), z * (sz - (a === 2 ? 0 : f))];
  for (const s of X) {
    flaeche(g, s > 0 ? [P(1, -1, -1, 0), P(1, 1, -1, 0), P(1, 1, 1, 0), P(1, -1, 1, 0)] : [P(-1, -1, 1, 0), P(-1, 1, 1, 0), P(-1, 1, -1, 0), P(-1, -1, -1, 0)], mat, teil);
    flaeche(g, s > 0 ? [P(-1, 1, -1, 1), P(-1, 1, 1, 1), P(1, 1, 1, 1), P(1, 1, -1, 1)] : [P(-1, -1, 1, 1), P(-1, -1, -1, 1), P(1, -1, -1, 1), P(1, -1, 1, 1)], mat, teil);
    flaeche(g, s > 0 ? [P(-1, -1, 1, 2), P(1, -1, 1, 2), P(1, 1, 1, 2), P(-1, 1, 1, 2)] : [P(1, -1, -1, 2), P(-1, -1, -1, 2), P(-1, 1, -1, 2), P(1, 1, -1, 2)], mat, teil);
  }
  if (f > 0) for (const a of X) for (const b of X) {
    const k = (A, B, C, D) => { const n = v.eins(v.kreuz(v.minus(B, A), v.minus(C, A))), m = v.mal(v.plus(v.plus(A, B), v.plus(C, D)), .25); flaeche(g, v.punkt(n, m) > 0 ? [A, B, C, D] : [D, C, B, A], mat, teil); };
    k(P(a, b, -1, 0), P(a, b, 1, 0), P(a, b, 1, 1), P(a, b, -1, 1)); k(P(a, -1, b, 0), P(a, 1, b, 0), P(a, 1, b, 2), P(a, -1, b, 2)); k(P(-1, a, b, 1), P(1, a, b, 1), P(1, a, b, 2), P(-1, a, b, 2));
  }
  return g;
};
export const rohr = (g, pfad, r, seg, mat, teil, kappe = true) => {          // tube along a path, round ends
  const L = pfad.length, T = pfad.map((q, i) => v.eins(v.minus(pfad[Math.min(L - 1, i + 1)], pfad[Math.max(0, i - 1)]))); let u = v.eins(v.kreuz(T[0], Math.abs(T[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
  const ring = (c, t, rr, neig) => { const w = v.kreuz(t, u); for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, d = v.plus(v.mal(u, Math.cos(a)), v.mal(w, Math.sin(a))); g.p.push(...v.plus(c, v.mal(d, rr))); g.n.push(...v.eins(v.plus(v.mal(d, Math.cos(neig)), v.mal(t, Math.sin(neig))))); } };
  const o = g.p.length / 3; let n = 0; const R = typeof r === "function" ? r : () => r;
  const kap = 4; if (kappe) for (let i = 0; i < kap; i++) { const a = -Math.PI / 2 * (1 - i / kap); ring(v.plus(pfad[0], v.mal(T[0], Math.sin(a) * R(0))), T[0], Math.cos(a) * R(0), a); n++; }
  for (let i = 0; i < L; i++) { if (i > 0) u = v.eins(v.minus(u, v.mal(T[i], v.punkt(u, T[i])))); ring(pfad[i], T[i], R(i / (L - 1)), 0); n++; }
  if (kappe) for (let i = 1; i <= kap; i++) { const a = Math.PI / 2 * i / kap; ring(v.plus(pfad[L - 1], v.mal(T[L - 1], Math.sin(a) * R(1))), T[L - 1], Math.cos(a) * R(1), a); n++; }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) { const a = o + i * (seg + 1) + s, b = a + seg + 1; g.t.push(a, a + 1, b, a + 1, b + 1, b); g.m.push(mat, mat); g.q.push(teil, teil); }
  return g;
};
// arc around the X axis (like a bracelet). quer: polygon in (x, distance), ellipse ry/rz, angles th0..th1 (0 = top, + = towards the front)
export const bogen = (g, quer, ry, rz, th0, th1, seg, mat, teil, rund = false) => {
  const P = (x, o, a) => [x, (ry + o) * Math.cos(a), (rz + o) * Math.sin(a)], K = quer.length;
  for (let s = 0; s < seg; s++) {
    const a = mix(th0, th1, s / seg), b = mix(th0, th1, (s + 1) / seg);
    for (let i = 0; i < K; i++) {
      const [x0, o0] = quer[i], [x1, o1] = quer[(i + 1) % K], A = P(x0, o0, a), B = P(x1, o1, a), C = P(x1, o1, b), D = P(x0, o0, b);
      if (!rund) { const n = v.eins(v.kreuz(v.minus(B, A), v.minus(D, A))); flaeche(g, [A, B, C, D], mat, teil, v.mal(n, v.lang(n) ? 1 : 1)); } else {
        const nn = (w) => { const dx = x1 - x0, dO = o1 - o0, l = Math.hypot(dx, dO) || 1, nx = dO / l, no = -dx / l; return v.eins([nx, no * Math.cos(w) / ry * 1, no * Math.sin(w) / rz * 1]); }, o = g.p.length / 3, na = nn(a), nb = nn(b);
        g.p.push(...A, ...B, ...C, ...D); g.n.push(...na, ...na, ...nb, ...nb); g.t.push(o, o + 1, o + 2, o, o + 2, o + 3); g.m.push(mat, mat); g.q.push(teil, teil);
      }
    }
  }
  for (const [w, um] of [[th0, 1], [th1, 0]]) { const pt = quer.map(([x, o]) => P(x, o, w)); flaeche(g, um ? pt.reverse() : pt, mat, teil); }
  return g;
};
export const dazu = (g, h, M = EINS, teil = -1) => { // append mesh h to g, moved by matrix M
  const o = g.p.length / 3; for (let i = 0; i < h.p.length; i += 3) { g.p.push(...wende(M, [h.p[i], h.p[i + 1], h.p[i + 2]])); g.n.push(...v.eins([M[0] * h.n[i] + M[1] * h.n[i + 1] + M[2] * h.n[i + 2], M[4] * h.n[i] + M[5] * h.n[i + 1] + M[6] * h.n[i + 2], M[8] * h.n[i] + M[9] * h.n[i + 1] + M[10] * h.n[i + 2]])); }
  for (const t of h.t) g.t.push(o + t); for (const m of h.m) g.m.push(m); for (const q of h.q) g.q.push(teil >= 0 ? teil : q); return g;
};

// ---------- soft bodies (hands, arms, characters): distance function -> mesh ----------
export const kap = (p, a, b, ra, rb = ra) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = p[0] - a[0], q = p[1] - a[1], w = p[2] - a[2], h = klemm((u * x + q * y + w * z) / (x * x + y * y + z * z || 1)); return Math.hypot(u - x * h, q - y * h, w - z * h) - mix(ra, rb, h); };
export const weichmin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const rbox = (p, m, s, r) => { const x = Math.abs(p[0] - m[0]) - s[0] + r, y = Math.abs(p[1] - m[1]) - s[1] + r, z = Math.abs(p[2] - m[2]) - s[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
export const ausAbstand = (sdf, von, bis, schritt, teilVon = () => [0, 1]) => { // surface nets; teilVon(p) => [material, part]
  const nx = Math.ceil((bis[0] - von[0]) / schritt) + 1, ny = Math.ceil((bis[1] - von[1]) / schritt) + 1, nz = Math.ceil((bis[2] - von[2]) / schritt) + 1, D = new Float32Array(nx * ny * nz), I = new Int32Array(nx * ny * nz).fill(-1);
  const ix = (x, y, z) => (z * ny + y) * nx + x, pos = (x, y, z) => [von[0] + x * schritt, von[1] + y * schritt, von[2] + z * schritt], g = netz();
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) D[ix(x, y, z)] = sdf(pos(x, y, z));
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = schritt * 0.5;
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const w = [], pr = []; let m = 0; for (let k = 0; k < 8; k++) { const q = D[ix(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2))]; w.push(q); if (q < 0) m |= 1 << k; }
    if (m === 0 || m === 255) continue; let s = [0, 0, 0], n = 0;
    for (const [a, b] of E) if ((w[a] < 0) !== (w[b] < 0)) { const t = w[a] / (w[a] - w[b]); for (let c = 0; c < 3; c++) s[c] += mix((a >> c) & 1, (b >> c) & 1, t); n++; }
    const q = [von[0] + (x + s[0] / n) * schritt, von[1] + (y + s[1] / n) * schritt, von[2] + (z + s[2] / n) * schritt]; I[ix(x, y, z)] = g.p.length / 3; g.p.push(...q);
    g.n.push(...v.eins([sdf([q[0] + e, q[1], q[2]]) - sdf([q[0] - e, q[1], q[2]]), sdf([q[0], q[1] + e, q[2]]) - sdf([q[0], q[1] - e, q[2]]), sdf([q[0], q[1], q[2] + e]) - sdf([q[0], q[1], q[2] - e])]));
  }
  const vier = (a, b, c, d, um) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const mi = [0, 1, 2].map((k) => (g.p[a * 3 + k] + g.p[c * 3 + k]) / 2), [m, q] = teilVon(mi); if (um) g.t.push(a, c, b, a, d, c); else g.t.push(a, b, c, a, c, d); g.m.push(m, m); g.q.push(q, q); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const d0 = D[ix(x, y, z)] < 0;
    if (d0 !== D[ix(x + 1, y, z)] < 0) vier(I[ix(x, y - 1, z - 1)], I[ix(x, y, z - 1)], I[ix(x, y, z)], I[ix(x, y - 1, z)], !d0);
    if (d0 !== D[ix(x, y + 1, z)] < 0) vier(I[ix(x - 1, y, z - 1)], I[ix(x - 1, y, z)], I[ix(x, y, z)], I[ix(x, y, z - 1)], !d0);
    if (d0 !== D[ix(x, y, z + 1)] < 0) vier(I[ix(x - 1, y - 1, z)], I[ix(x, y - 1, z)], I[ix(x, y, z)], I[ix(x - 1, y, z)], !d0);
  }
  return fest(g);
};

// ---------- stage ----------
const SK = 384;                                                              // size of the shadow map
export class Buehne {
  constructor() { this.z = new Float32Array(N); this.id = new Uint32Array(N); this.m = new Uint8Array(N); this.n = new Float32Array(N * 3); this.l = new Float32Array(N * 3); this.o = new Uint16Array(N); this.sz = new Float32Array(SK * SK); this.liste = []; this.kam({}); }
  leer() { this.z.fill(1e9); this.id.fill(0); this.liste = []; }
  kam({ pos = [0, 4, 6], ziel = [0, 0, 0], oben = [0, 1, 0], brenn = 600, cx = W / 2, cy = 240, roll = 0 }) {
    const f = v.eins(v.minus(ziel, pos)); let r = v.eins(v.kreuz(f, oben)), u = v.kreuz(r, f);
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll), r2 = v.plus(v.mal(r, c), v.mal(u, s)); u = v.minus(v.mal(u, c), v.mal(r, s)); r = r2; }
    this.k = { pos, r, u, f, brenn, cx, cy, ziel };
  }
  punkt(p) { const k = this.k, d = v.minus(p, k.pos), z = v.punkt(d, k.f); return [k.cx + k.brenn * v.punkt(d, k.r) / z, k.cy - k.brenn * v.punkt(d, k.u) / z, z]; }
  stell(netzX, M = EINS, opt = {}) { this.liste.push({ g: netzX, M, nr: this.liste.length, ...opt }); }
  zeichne({ licht = [-.5, .8, .6], schatten = 2.6 } = {}) {
    this.L = v.eins(licht); const kk = this.k;
    this.mitSchatten = schatten > 0;
    if (schatten > 0) { // shadow map seen from the light
      this.sz.fill(1e9); const f = v.mal(this.L, -1), r = v.eins(v.kreuz(f, Math.abs(f[1]) < .95 ? [0, 1, 0] : [1, 0, 0])), u = v.kreuz(r, f); this.sk = { r, u, f, c: kk.ziel, s: SK / (2 * schatten) };
      for (const o of this.liste) if (!o.ohneSchatten) this.#tiefe(o);
    }
    for (const o of this.liste) this.#dreiecke(o);
  }
  #tiefe({ g, M }) {
    const { r, u, f, c, s } = this.sk, nv = g.p.length / 3, X = new Float32Array(nv), Y = new Float32Array(nv), Z = new Float32Array(nv);
    for (let i = 0; i < nv; i++) { const a = g.p[i * 3], b = g.p[i * 3 + 1], d = g.p[i * 3 + 2], x = M[0] * a + M[1] * b + M[2] * d + M[3] - c[0], y = M[4] * a + M[5] * b + M[6] * d + M[7] - c[1], z = M[8] * a + M[9] * b + M[10] * d + M[11] - c[2]; X[i] = SK / 2 + s * (x * r[0] + y * r[1] + z * r[2]); Y[i] = SK / 2 - s * (x * u[0] + y * u[1] + z * u[2]); Z[i] = x * f[0] + y * f[1] + z * f[2]; }
    const t = g.t, sz = this.sz;
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i], b = t[i + 1], d = t[i + 2], ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[d], cy = Y[d], fl = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(fl) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(SK - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(SK - 1, Math.ceil(Math.max(ay, by, cy))), k = 1 / fl;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5, py = y + .5, w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * k, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * k, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * Z[a] + w1 * Z[b] + w2 * Z[d], q = y * SK + x; if (z < sz[q]) sz[q] = z; }
    }
  }
  imSchatten(p, n) { // 0 = lit, 1 = in shadow (4 samples)
    const { r, u, f, c, s } = this.sk, x = p[0] + n[0] * .03 - c[0], y = p[1] + n[1] * .03 - c[1], z = p[2] + n[2] * .03 - c[2], X = SK / 2 + s * (x * r[0] + y * r[1] + z * r[2]), Y = SK / 2 - s * (x * u[0] + y * u[1] + z * u[2]), Z = x * f[0] + y * f[1] + z * f[2] - .035;
    let k = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = Math.floor(X - .5) + i, b = Math.floor(Y - .5) + j; if (a >= 0 && b >= 0 && a < SK && b < SK && this.sz[b * SK + a] < Z) k++; } return k / 4;
  }
  #dreiecke(o) {
    const { g, M, nr } = o, k = this.k, nv = g.p.length / 3, X = new Float32Array(nv), Y = new Float32Array(nv), Z = new Float32Array(nv), Q = new Float32Array(nv * 3), { r, u, f, pos: c, brenn } = k;
    for (let i = 0; i < nv; i++) {
      const a = g.p[i * 3], b = g.p[i * 3 + 1], d = g.p[i * 3 + 2], x = M[0] * a + M[1] * b + M[2] * d + M[3] - c[0], y = M[4] * a + M[5] * b + M[6] * d + M[7] - c[1], z = M[8] * a + M[9] * b + M[10] * d + M[11] - c[2], q = x * f[0] + y * f[1] + z * f[2]; Z[i] = q; X[i] = k.cx + brenn * (x * r[0] + y * r[1] + z * r[2]) / q; Y[i] = k.cy - brenn * (x * u[0] + y * u[1] + z * u[2]) / q;
      const e = g.n[i * 3], h = g.n[i * 3 + 1], j = g.n[i * 3 + 2]; Q[i * 3] = M[0] * e + M[1] * h + M[2] * j; Q[i * 3 + 1] = M[4] * e + M[5] * h + M[6] * j; Q[i * 3 + 2] = M[8] * e + M[9] * h + M[10] * j;
    }
    const t = g.t, { z: zb, id, m, n: nb, l: lb, o: ob } = this, basis = (nr + 1) << 8, beide = o.beidseitig, LP = o.ruhe || g.p; // ruhe: points before bending, so that patterns do not swim
    for (let i = 0, d3 = 0; i < t.length; i += 3, d3++) {
      const a = t[i], b = t[i + 1], d = t[i + 2]; if (Z[a] < .1 || Z[b] < .1 || Z[d] < .1) continue;
      const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[d], cy = Y[d], fl = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (fl === 0 || (!beide && fl > 0 === !o.um && o.einseitig)) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - .5)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx) - .5)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - .5)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy) - .5)); if (x0 > x1 || y0 > y1) continue;
      const q = 1 / fl, za = 1 / Z[a], zb1 = 1 / Z[b], zc = 1 / Z[d], mt = g.m[d3], tl = g.q[d3];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + .5, py = y + .5, w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * q, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * q, w2 = 1 - w0 - w1; if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const iz = w0 * za + w1 * zb1 + w2 * zc, zz = 1 / iz, s = y * W + x; if (zz >= zb[s]) continue;
        if (o.schnitt || o.raster !== undefined) { const u0 = w0 * za * zz, u1 = w1 * zb1 * zz, u2 = w2 * zc * zz, lx = u0 * g.p[a * 3] + u1 * g.p[b * 3] + u2 * g.p[d * 3], ly = u0 * g.p[a * 3 + 1] + u1 * g.p[b * 3 + 1] + u2 * g.p[d * 3 + 1], lz = u0 * g.p[a * 3 + 2] + u1 * g.p[b * 3 + 2] + u2 * g.p[d * 3 + 2]; if (o.schnitt && o.schnitt(lx, ly, lz)) continue; if (o.raster !== undefined && (typeof o.raster === "function" ? o.raster(lx, ly, lz) : o.raster) < bay(x, y)) continue; }
        const u0 = w0 * za * zz, u1 = w1 * zb1 * zz, u2 = w2 * zc * zz, s3 = s * 3; zb[s] = zz; id[s] = basis | (tl & 255); m[s] = mt; ob[s] = nr;
        let A = u0 * Q[a * 3] + u1 * Q[b * 3] + u2 * Q[d * 3], B = u0 * Q[a * 3 + 1] + u1 * Q[b * 3 + 1] + u2 * Q[d * 3 + 1], C = u0 * Q[a * 3 + 2] + u1 * Q[b * 3 + 2] + u2 * Q[d * 3 + 2]; const l = 1 / (Math.hypot(A, B, C) || 1); nb[s3] = A * l; nb[s3 + 1] = B * l; nb[s3 + 2] = C * l;
        lb[s3] = u0 * LP[a * 3] + u1 * LP[b * 3] + u2 * LP[d * 3]; lb[s3 + 1] = u0 * LP[a * 3 + 1] + u1 * LP[b * 3 + 1] + u2 * LP[d * 3 + 1]; lb[s3 + 2] = u0 * LP[a * 3 + 2] + u1 * LP[b * 3 + 2] + u2 * LP[d * 3 + 2];
      }
    }
  }
  // materials: { farben:[...], hell, glanz, raster, eigen(ctx) => {farbe}|{farben,plus}|null, leucht }
  male(bild, stoffe, { fuell = 0.30, gegen = [.7, .1, .3], gegenS = 0.22, umriss = 0x05070a, innen = 0.45, zusatz = [] } = {}) {
    const { z, id, m, n, l, k, L } = this, aus = bild.c, geg = v.eins(gegen), ctx = { x: 0, y: 0, l: [0, 0, 0], n: [0, 0, 0], w: [0, 0, 0], v: 0, z: 0, bild };
    this.f ||= new Uint32Array(N); const fb = this.f;
    for (let y = 0, s = 0; y < H; y++) for (let x = 0; x < W; x++, s++) {
      if (!id[s]) continue; const o = this.liste[this.o[s]], st = (o.stoffe || stoffe)[m[s]], s3 = s * 3; let a = n[s3], b = n[s3 + 1], c = n[s3 + 2]; const zz = z[s], dx = (x + .5 - k.cx) / k.brenn, dy = -(y + .5 - k.cy) / k.brenn, wx = k.pos[0] + zz * (k.f[0] + k.r[0] * dx + k.u[0] * dy), wy = k.pos[1] + zz * (k.f[1] + k.r[1] * dx + k.u[1] * dy), wz = k.pos[2] + zz * (k.f[2] + k.r[2] * dx + k.u[2] * dy);
      let vx = k.pos[0] - wx, vy = k.pos[1] - wy, vz = k.pos[2] - wz; const vl = 1 / Math.hypot(vx, vy, vz); vx *= vl; vy *= vl; vz *= vl; if (a * vx + b * vy + c * vz < 0) { a = -a; b = -b; c = -c; }
      const nl = a * L[0] + b * L[1] + c * L[2], sch = this.mitSchatten && !o.ohneSchatten && nl > 0 ? this.imSchatten([wx, wy, wz], [a, b, c]) : 0;
      let w = fuell * (.6 + .4 * b) + Math.max(0, nl) * (1 - sch * .8) * (1 - fuell) + Math.max(0, a * geg[0] + b * geg[1] + c * geg[2]) * gegenS;
      const hx = L[0] + vx, hy = L[1] + vy, hz = L[2] + vz, hl = 1 / Math.hypot(hx, hy, hz), sp = Math.max(0, (a * hx + b * hy + c * hz) * hl) * (1 - sch); w = w * (st.hell ?? 1) + (st.plus || 0);
      if (st.glanz) w += Math.pow(sp, st.schaerfe || 24) * st.glanz;
      for (const li of zusatz) { const qx = li.pos[0] - wx, qy = li.pos[1] - wy, qz = li.pos[2] - wz, q = Math.hypot(qx, qy, qz), kk = Math.max(0, 1 - q / li.r) * Math.max(0.15, (a * qx + b * qy + c * qz) / q); if (kk > 0) w += kk * li.s * .5; }
      let fr = st.farben, eig = null;
      if (st.eigen) { ctx.x = x; ctx.y = y; ctx.s = s; ctx.l[0] = l[s3]; ctx.l[1] = l[s3 + 1]; ctx.l[2] = l[s3 + 2]; ctx.n[0] = a; ctx.n[1] = b; ctx.n[2] = c; ctx.w[0] = wx; ctx.w[1] = wy; ctx.w[2] = wz; ctx.v = w; ctx.o = o; eig = st.eigen(ctx); if (eig) { if (eig.farben) fr = eig.farben; if (eig.v !== undefined) w = eig.v; } }
      let farbe = eig && eig.farbe !== undefined ? eig.farbe : ton(fr, w, x, y, st.raster ?? .9);
      for (const li of zusatz) if (li.farbe !== undefined) { const q = Math.hypot(li.pos[0] - wx, li.pos[1] - wy, li.pos[2] - wz), kk = Math.pow(Math.max(0, 1 - q / li.r), 1.6) * li.s * Math.max(.1, (a * (li.pos[0] - wx) + b * (li.pos[1] - wy) + c * (li.pos[2] - wz)) / q); if (kk > 0) { const i3 = s3; bild.a[i3] += ((li.farbe >> 16) & 255) * kk * .6; bild.a[i3 + 1] += ((li.farbe >> 8) & 255) * kk * .6; bild.a[i3 + 2] += (li.farbe & 255) * kk * .6; } }
      fb[s] = farbe; const le = eig && eig.leucht !== undefined ? eig.leucht : st.leucht; if (le) bild.gl(x, y, farbe, le);
    }
    // outlines: a dark line wherever another part lies in front
    for (let y = 0, s = 0; y < H; y++) for (let x = 0; x < W; x++, s++) {
      const me = id[s]; let kante = 0; const zz = z[s];
      for (let q = 0; q < 4; q++) { const nx = x + (q === 0) - (q === 1), ny = y + (q === 2) - (q === 3); if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const t = ny * W + nx, ot = id[t]; if (!ot || ot === me) { if (ot && z[t] < zz - .22) kante = Math.max(kante, 2); continue; } const naht = me && (ot >> 8) === (me >> 8) && this.liste[this.o[s]].naht; if (naht && !naht(me & 255, ot & 255) && Math.abs(z[t] - zz) < .3) continue; if (z[t] < zz - .004) kante = Math.max(kante, me === 0 || (ot >> 8) !== (me >> 8) || z[t] < zz - .1 ? 3 : 2); else if (z[t] <= zz + .004 && ot > me) kante = Math.max(kante, 1); }
      if (me) { const st = (this.liste[this.o[s]].stoffe || stoffe)[m[s]]; if (st.ohneStrich && kante < 3) kante = 0; let f = fb[s]; if (kante === 3) f = umriss; else if (kante) { const g = kante === 2 ? 1 - innen : 1 - innen * .7; f = (Math.round(((f >> 16) & 255) * g * .75) << 16) | (Math.round(((f >> 8) & 255) * g * .75) << 8) | Math.round((f & 255) * g * .8); } aus[s] = f; } else if (kante === 3) aus[s] = umriss;
    }
  }
}
