"""PIXELART ENGINE, part 4: sound. 8-bit voices, filters, room, everything counted in frames (60 per second).
A track is a circle: whatever rings past the end continues at the start, so the loop has no seam."""
import numpy as np, scipy.signal as sg, soundfile as sf, subprocess, re, os
SR = 48000; BILD = SR // 60
rng = np.random.default_rng(11)
db = lambda x: 10 ** (x / 20)
STUFE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
def hz(n):
    if not isinstance(n, str): return float(n)
    m = STUFE[n[0]]; i = 1
    if n[1] in "#b": m += 1 if n[1] == "#" else -1; i = 2
    return 440 * 2 ** ((m + 12 * (int(n[i:]) + 1) - 69) / 12)
def huelle(n, a=.002, d=.08, s=.6, r=.05):
    a, d, r = max(1, int(a * SR)), max(1, int(d * SR)), max(1, int(r * SR)); e = np.ones(n) * s; k = min(a, n); e[:k] = np.linspace(0, 1, a)[:k]; j = min(n, a + d)
    if j > a: e[a:j] = s + (1 - s) * np.exp(-np.linspace(0, 4.5, d))[: j - a]
    r = min(r, n); e[-r:] *= np.linspace(1, 0, r) ** 1.5; return e
def _blep(t, dt):
    y = np.zeros_like(t); m = t < dt; x = t[m] / dt[m]; y[m] = x + x - x * x - 1; m = t > 1 - dt; x = (t[m] - 1) / dt[m]; y[m] = x * x + x + x + 1; return y
def _phase(f, n, ph=0.): f = np.broadcast_to(np.asarray(f, float), (n,)); dt = f / SR; return (ph + np.cumsum(dt)) % 1, dt
def puls(f, n, duty=.5, ph=0.):
    p, dt = _phase(f, n, ph); return np.where(p < duty, 1., -1.) + _blep(p, dt) - _blep((p + 1 - duty) % 1, dt) - (2 * duty - 1)
def saege(f, n, ph=0.): p, dt = _phase(f, n, ph); return 2 * p - 1 - _blep(p, dt)
def dreieck(f, n, ph=0., bits=4): p, _ = _phase(f, n, ph); y = 4 * np.abs(p - .5) - 1; q = 2 ** bits / 2; return np.round(y * q) / q if bits else y
def sinus(f, n, ph=0.): p, _ = _phase(f, n, ph); return np.sin(2 * np.pi * p)
def rausch(n, halte=1): # halte > 1: coarse 8-bit noise
    return np.repeat(rng.uniform(-1, 1, n // halte + 2), halte)[:n]
def tief(x, f, ord=2): return sg.sosfilt(sg.butter(ord, min(f, SR * .45), "low", fs=SR, output="sos"), x, axis=0)
def hoch(x, f, ord=2): return sg.sosfilt(sg.butter(ord, f, "high", fs=SR, output="sos"), x, axis=0)
def band(x, a, b, ord=2): return sg.sosfilt(sg.butter(ord, [a, min(b, SR * .45)], "band", fs=SR, output="sos"), x, axis=0)
def kreis(fn, x, rand=.5): # filter across the seam: the other end is added on both sides and cut off afterwards
    m = int(rand * SR); return fn(np.concatenate([x[-m:], x, x[:m]]))[m:-m]
def fahrt(x, fs, q=.9, block=96): # low-pass with a moving cutoff (fs: curve in Hz, same length as x)
    n = len(x); y = np.empty(n); z = np.zeros(2); fs = np.broadcast_to(fs, (n,))
    for i in range(0, n, block):
        w = 2 * np.pi * min(max(fs[i], 25), SR * .42) / SR; al = np.sin(w) / (2 * q); c = np.cos(w); b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2]) / (1 + al); a = np.array([1, -2 * c / (1 + al), (1 - al) / (1 + al)]); y[i:i + block], z = sg.lfilter(b, a, x[i:i + block], zi=z)
    return y
def saettige(x, k=1.5): return np.tanh(x * k) / np.tanh(k)
def st(x, pan=0.): x = np.asarray(x); return x if x.ndim == 2 else np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.41
_lad = {}
def lade(p, ab=0., laenge=None, tempo=1., rueck=False, auf0=True): # file -> stereo 48k; auf0: trim silence at the start
    k = (p, tempo)
    if k not in _lad:
        x, r = sf.read(p, always_2d=True); x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]
        if r != SR or tempo != 1.: g = np.gcd(int(SR * 1000), int(r * tempo * 1000)); x = sg.resample_poly(x, int(SR * 1000) // g, int(r * tempo * 1000) // g, axis=0) if max(int(SR * 1000) // g, int(r * tempo * 1000) // g) < 4000 else np.stack([np.interp(np.arange(0, len(x), r * tempo / SR), np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
        _lad[k] = x / (np.abs(x).max() + 1e-9)
    x = _lad[k]
    if auf0: m = np.abs(x).max(1); i = int(np.argmax(m > .06)); x = x[max(0, i - 48):]
    x = x[int(ab * SR):]; x = x[: int(laenge * SR)].copy() if laenge else x.copy(); r = min(len(x), 480); x[-r:] *= np.linspace(1, 0, r)[:, None]
    if ab > 0: x[:96] *= np.linspace(0, 1, 96)[:, None]
    return x[::-1] if rueck else x
class Spur:
    def __init__(s, bilder): s.n = bilder * BILD; s.x = np.zeros((s.n, 2))
    def dazu(s, f, y, g=0., pan=0.): # f: frame number (may be negative or fractional), g: dB
        y = st(y, pan) * db(g); p = int(round(f * BILD)) % s.n; i = 0
        while i < len(y): k = min(len(y) - i, s.n - p); s.x[p:p + k] += y[i:i + k]; i += k; p = 0
        return s
def hall(x, sek=1.4, dunkel=5200, vor=.012, s=3): # room as circular convolution: seamless
    n = len(x); r = np.random.default_rng(s); m = int(sek * SR * 1.3); e = np.exp(-6.9 * np.arange(m) / (sek * SR)); ir = np.zeros((n, 2)); w = tief(r.standard_normal((m, 2)), dunkel) * e[:, None]; w = hoch(w, 220); o = int(vor * SR); ir[o:o + m] = w[: n - o]; ir /= np.sqrt((ir ** 2).sum(0)); return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(ir, axis=0), n, axis=0)
def echo(x, bilder, rueck=.42, n=5, hell=3800): # wandering echoes, circular as well
    y = np.zeros_like(x); q = kreis(lambda z: tief(z, hell), x)
    for i in range(1, n + 1): z = np.roll(q, int(i * bilder * BILD), axis=0) * rueck ** i; y += z[:, ::-1] if i % 2 else z
    return y
def pumpe(n, bilder, tiefe=.6, sek=.16): # volume ducks under the kick
    g = np.ones(n); m = int(sek * 5 * SR); k = 1 - tiefe * np.exp(-np.arange(m) / (sek * SR)); k[:120] = np.linspace(1, k[120], 120)
    for f in bilder: i = (int(f * BILD) + np.arange(m)) % n; g[i] = np.minimum(g[i], k)
    return g[:, None]
def kurve(n, punkte): # [(frame, value), ...] -> curve
    f, w = zip(*punkte); return np.interp(np.arange(n) / BILD, f, w)[:, None]
def messen(p):
    o = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, errors="ignore").stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", o)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", o)[-1]), float(re.findall(r"LRA:\s+(-?[\d.]+) LU", o)[-1])
def begrenze(x, decke=-1.2, vor=.004, nach=.09): # look-ahead limiter, circular
    c = db(decke); y = sg.resample_poly(x, 4, 1, axis=0); p = np.abs(y).max(1)[: len(x) * 4].reshape(-1, 4).max(1); g = np.minimum(1, c / (p + 1e-9)); v = int(vor * SR); from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(g, 2 * v + 1, mode="wrap"); e = np.empty_like(g); a = np.exp(-1 / (nach * SR)); z = 1.
    for r in range(2):
        for i in range(len(g)): z = g[i] if g[i] < z else a * z + (1 - a) * g[i]; e[i] = z
    return x * np.minimum(uniform_filter1d(e, v, mode="wrap"), g)[:, None]
def schreib(p, x, bits="PCM_24"): os.makedirs(os.path.dirname(p) or ".", exist_ok=True); sf.write(p, np.clip(x, -1, 1), SR, subtype=bits)
def abmischen(x, ziel=-14., decke=-1.2, p="tmp.wav", runden=4): # bring to target loudness, limit peaks
    g = 0.
    for _ in range(runden):
        y = begrenze(x * db(g), decke); schreib(p, y); l, sp, lra = messen(p)
        if abs(l - ziel) < .08: break
        g += (ziel - l) * 1.05
    return y, dict(lufs=l, spitze=sp, lra=lra, gain=round(g, 2))
