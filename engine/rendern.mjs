// PIXELART ENGINE, part 3: draw all frames on several cores and hand them straight to ffmpeg.
// Video:  node engine/rendern.mjs example/film.mjs out.mp4 [--von 0] [--bis 384] [--kerne 12] [--ton sound.wav] [--crf 12] [--halb]
// Sheet:  node engine/rendern.mjs example/film.mjs sheet.png --bilder 0,24,72 [--spalten 6] [--mal 1]
// von = from, bis = to, kerne = cores, ton = sound, halb = half frame rate, bilder = frames, spalten = columns, mal = scale
import { Worker, isMainThread, parentPort, workerData } from "worker_threads";
import { spawn, spawnSync } from "child_process";
import { pathToFileURL, fileURLToPath } from "url";
import path from "path";
const W = 270, H = 480, G = W * H * 3;
if (!isMainThread) {
  const film = await import(workerData.film); const out = new Uint8Array(G);
  parentPort.on("message", (f) => { if (f < 0) process.exit(0); film.zeichne(f, out); const k = Uint8Array.from(out); parentPort.postMessage({ f, k }, [k.buffer]); }); parentPort.postMessage({ bereit: 1 });
} else {
  const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf("--" + n); return i < 0 ? d : a[i + 1]; }, film = pathToFileURL(path.resolve(a[0])).href, ziel = a[1], F = await import(film);
  const liste = opt("bilder") ? opt("bilder").split(",").flatMap((q) => { if (!q.includes("-") || q.startsWith("-")) return [+q]; const [v, r] = q.split("-"), [b, s] = r.split(":"); const o = []; for (let i = +v; i <= +b; i += +(s || 1)) o.push(i); return o; }) : Array.from({ length: +opt("bis", F.LAENGE) - +opt("von", 0) }, (_, i) => i + +opt("von", 0));
  const halb = a.includes("--halb"), L = halb ? liste.filter((_, i) => i % 2 === 0) : liste, kerne = Math.min(+opt("kerne", 12), L.length), t0 = Date.now(), fertig = new Map(); let naechst = 0, schreib = 0, ff = null, tafel = null; const sp = +opt("spalten", Math.min(8, L.length)), ze = Math.ceil(L.length / sp);
  if (opt("bilder")) tafel = Buffer.alloc(W * sp * H * ze * 3); else {
    const ton = opt("ton"), n = L.length, args = ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", String(halb ? F.FPS / 2 : F.FPS), "-i", "-", ...(ton ? ["-i", ton] : []), "-map", "0:v", ...(ton ? ["-map", "1:a", "-c:a", "aac", "-b:a", "320k", "-cutoff", "18000", "-ar", "48000"] : []), "-vf", "scale=1080:1920:flags=neighbor,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", opt("preset", "medium"), "-crf", opt("crf", "12"), "-tune", "animation", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-t", String(n / (halb ? F.FPS / 2 : F.FPS)), ziel];
    ff = spawn("ffmpeg", args, { stdio: ["pipe", "inherit", "inherit"] });
  }
  await new Promise((gut) => {
    let ende = 0; const raus = async () => { while (fertig.has(schreib)) { const k = fertig.get(schreib); fertig.delete(schreib); if (tafel) { const x = schreib % sp, y = Math.floor(schreib / sp); for (let j = 0; j < H; j++) Buffer.from(k.buffer, j * W * 3, W * 3).copy(tafel, ((y * H + j) * W * sp + x * W) * 3); } else ff.stdin.write(Buffer.from(k.buffer)); schreib++; } if (schreib === L.length && !ende) { ende = 1; gut(); } };
    for (let i = 0; i < kerne; i++) { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { film } }), los = () => { if (naechst < L.length) { const n = naechst++; w.once("message", (m) => { fertig.set(n, m.k); raus(); los(); }); w.postMessage(L[n]); } else w.postMessage(-1); }; w.on("error", (e) => { console.error("ERROR", e); process.exit(1); }); w.once("message", los); }
  });
  if (ff) { ff.stdin.end(); await new Promise((r) => ff.on("close", r)); } else { const m = +opt("mal", 1); spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W * sp}x${H * ze}`, "-i", "-", "-vf", `scale=iw*${m}:ih*${m}:flags=${m >= 1 ? "neighbor" : "area"}`, ziel], { input: tafel, maxBuffer: 1e9 }); }
  console.log(`${path.basename(ziel)}: ${L.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
