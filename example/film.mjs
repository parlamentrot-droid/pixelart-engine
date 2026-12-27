// Two gears that move one tooth per beat. Picture and sound both read plan.json,
// so the gears land on exactly the frame where the tick is heard. The film is a seamless loop.
import { readFileSync } from "fs";
import { Bild, W, H, F, reihe, strecke, rein, zuf, ton } from "../engine/pixel.mjs";
import { Buehne, netz, fest, dreh, quader, kugel, dazu, kette, schieb, drehX, drehY, drehZ } from "../engine/drei.mjs";

const plan = JSON.parse(readFileSync(new URL("./plan.json", import.meta.url)));
export const FPS = plan.fps, LAENGE = plan.frames;
const BEAT = plan.beat, BEATS = LAENGE / BEAT, PI = Math.PI;

// ---------- models ----------
const STEEL = 0, BRASS = 1, COPPER = 2, DARK = 3, LAMP = 4;
const gear = (teeth, radius, mat) => {
  const g = netz(), root = radius - 0.15, rim = Math.max(0.38, root - 0.34), box = (r, a, x, y, z, m, part) => dazu(g, quader(netz(), x, y, z, 0.03, m, part), kette(drehY(a), schieb(r, 0, 0)));
  dreh(g, [[rim, -0.18], [root, -0.18], [root, 0.18], [rim, 0.18], [rim, -0.18]], 48, mat, 1);
  dreh(g, [[0, -0.2], [0.34, -0.2], [0.34, 0.26], [0.26, 0.32], [0, 0.32]], 24, mat, 2);
  for (let i = 0; i < teeth; i++) box(radius - 0.02, (i / teeth) * 2 * PI, 0.17, 0.18, 0.135, mat, 3);
  if (rim > 0.5) for (let i = 0; i < 4; i++) box((rim + 0.3) / 2, (i / 4) * 2 * PI + PI / 8, (rim - 0.2) / 2, 0.1, 0.12, mat, 4);
  dreh(g, [[0, 0.32], [0.15, 0.32], [0.15, 0.4], [0, 0.4]], 16, LAMP, 5);
  return fest(g);
};
const plate = netz(); quader(plate, 2.08, 2.98, 0.1, 0.06, STEEL, 1);
for (const x of [-1.78, 1.78]) for (const y of [-2.68, 2.68]) kugel(plate, 0.13, 12, DARK, 2, [x, y, 0.1], 0.7);
const PLATE = fest(plate), BIG = gear(16, 1.6, BRASS), SMALL = gear(8, 0.8, COPPER);

const material = [
  { farben: reihe("#0c1020", "#151c33", "#222c4d", "#33426d", "#4b6092"), hell: 0.8, raster: 0.7 },
  { farben: reihe("#2a1608", "#5a3212", "#8f5a1c", "#c98a2b", "#f0c04e", "#fff0a8"), glanz: 0.5, schaerfe: 18 },
  { farben: reihe("#2b0f12", "#5e2420", "#994030", "#d06a45", "#f2a06b", "#ffdcb0"), glanz: 0.5, schaerfe: 18 },
  { farben: reihe("#0a0c14", "#1a2136", "#3b4766", "#8593b8"), glanz: 0.6, schaerfe: 12 },
  { farben: reihe("#0e5c66", "#24b5b0", "#7ff5dc", "#eafff6"), plus: 0.1 },
];

// ---------- background ----------
const SKY = reihe("#080a18", "#0d1026", "#171538", "#261b4b", "#3a235c"), sky = new Uint32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sky[y * W + x] = ton(SKY, 0.1 + 0.8 * (y / H), x, y);

// ---------- one frame ----------
const b = new Bild(), stage = new Buehne();
export function zeichne(f, out) {
  const beat = Math.floor(f / BEAT), t = f % BEAT, flash = Math.exp(-t / 5);
  const step = beat + rein(strecke(t, BEAT - 7, BEAT), 2);                                    // the last 7 frames of a beat: move, then land on the next one
  const angle = (step + 0.10 * Math.exp(-t / 2.5) * Math.sin(t * 1.5)) * (2 * PI / 16);        // a short shake after landing

  b.leer(); b.c.set(sky);
  for (let i = 0; i < 46; i++) { const x = Math.floor(zuf(i) * W), y = Math.floor(zuf(i + 99) * H); b.gl(x, y, F("#9fb4ff"), 0.35 + 0.35 * Math.sin(2 * PI * (f / LAENGE * (1 + i % 3) + zuf(i + 7)))); }
  b.schein(W / 2, 262, 170, F("#3f4bd0"), 0.20 + 0.20 * flash);

  stage.leer(); stage.kam({ pos: [2.2, 1.9, 10.4], ziel: [0, 0.05, 0], brenn: 505, cy: 262 });
  const face = drehX(PI / 2);
  stage.stell(PLATE, schieb(0, 0, -0.42));
  stage.stell(BIG, kette(schieb(0, -0.95, 0), drehZ(-angle), face));
  stage.stell(SMALL, kette(schieb(0, 1.45, 0), drehZ(PI / 8 + 2 * angle), face));
  material[LAMP].leucht = 0.25 + 1.3 * flash; material[LAMP].hell = 0.7 + 0.6 * flash;
  stage.zeichne({ licht: [-0.55, 0.75, 0.75], schatten: 3.4 });
  stage.male(b, material, { zusatz: [{ pos: [0, 0.65, 0.9], r: 2.2, s: 1.1 * flash, farbe: F("#ffb45a") }] });

  const [mx, my] = stage.punkt([0, 0.65, 0.25]);                                               // sparks where the teeth meet
  for (let i = 0; i < 16; i++) {
    const n = beat * 31 + i, a = zuf(n) * 2 * PI, v = 1.2 + 2.6 * zuf(n + 500), life = 7 + 9 * zuf(n + 900); if (t >= life) continue;
    const x = mx + Math.cos(a) * v * t, y = my + Math.sin(a) * v * t * 0.7 + 0.10 * t * t; b.p(Math.round(x), Math.round(y), t < life * 0.5 ? F("#fff3c4") : F("#ff9a3c")); b.gl(x, y, F("#ff9a3c"), 1.6 * (1 - t / life));
  }

  b.text(W / 2, 34, "PIXELART", { font: "riesig", farbe: (x, y, j) => (j < 9 ? F("#fff0a8") : F("#f0b04a")), rand: F("#1a0f1e"), mitte: true });
  b.text(W / 2, 62, "ENGINE", { font: "gross", farbe: F("#7ff5dc"), rand: F("#0b1a26"), mitte: true });
  const x0 = Math.round(W / 2 - (BEATS * 11 - 3) / 2);
  for (let i = 0; i < BEATS; i++) { const on = i === beat, h = on ? Math.round(4 + 5 * flash) : 3; b.r(x0 + i * 11, 440 - h, 8, h, i <= beat ? F("#7ff5dc") : F("#2c3560")); if (on) for (let k = 0; k < 8; k++) b.gl(x0 + i * 11 + k, 437, F("#7ff5dc"), 1.4 * flash); }
  b.text(W / 2, 450, "PICTURE AND SOUND: ONE TIMELINE", { font: "klein", farbe: F("#8f9bd0"), mitte: true });
  b.fertig(out);
}
