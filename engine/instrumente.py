"""PIXELART ENGINE, part 5: instruments, all of them computed, no recordings. Lengths in frames (60 per second), notes as a name ("E4") or in Hz.
Each one returns a sound for Spur.dazu(frame, sound, dB, pan)."""
from klang import *
AK = dict(Am=["A2", "E3", "A3", "C4", "E4"], Am9=["A2", "E3", "G3", "B3", "C4", "E4"], F=["F2", "C3", "A3", "C4", "F4"], G=["G2", "D3", "G3", "B3", "D4"], C=["C3", "G3", "C4", "E4", "G4"], Cmaj7=["C3", "G3", "B3", "E4", "G4"], D=["D3", "A3", "D4", "F#4", "A4"], Dm=["D3", "A3", "D4", "F4", "A4"], Bm=["B2", "F#3", "B3", "D4", "F#4"], Bm7=["B2", "F#3", "A3", "D4", "F#4"], B7=["B2", "F#3", "A3", "D#4", "F#4"], Bsus=["B2", "F#3", "A3", "E4", "F#4"], Em=["E3", "B3", "E4", "G4", "B4"], Em9=["E3", "B3", "D4", "F#4", "G4", "B4"], E=["E2", "B2", "G#3", "B3", "E4"], A=["A2", "E3", "A3", "C#4", "E4"])
n_ = lambda b: int(b * BILD); zeit = lambda n: np.arange(n) / SR
# ---------- instruments ----------
def kick(g=1., tiefe=45): n = n_(20); t = zeit(n); y = sinus(tiefe + 165 * np.exp(-t * 36), n) * np.exp(-t * 10.5) + rausch(n) * np.exp(-t * 900) * .5; return st(saettige(y, 1.8)) * .9 * g
def snare(g=1.): n = n_(16); t = zeit(n); y = hoch(rausch(n, 3), 900) * np.exp(-t * 19) * .55 + sinus(185 + 90 * np.exp(-t * 60), n) * np.exp(-t * 24) * .6; return st(y) * .85 * g
def hat(offen=0, g=1.): n = n_(16 if offen else 5); t = zeit(n); y = hoch(rausch(n, 1), 7200) * np.exp(-t * (15 if offen else 75)); return st(y * .30 * g, .18)
def clap(g=1.): n = n_(16); t = zeit(n); e = sum(np.where(t >= a, np.exp(-(t - a) * 320), 0) for a in (0, .011, .023)) * .7 + np.where(t >= .032, np.exp(-(t - .032) * 26), 0); return st(band(rausch(n), 900, 5200, 1) * e * huelle(n, .0005, .01, 1, .02)) * .7 * g
def crash(g=1., lang=2.2): n = int(lang * SR); t = zeit(n); return hoch(np.stack([rausch(n), rausch(n)], 1), 3800) * (np.exp(-t * 2.2) * huelle(n, .002, .01, 1, .2))[:, None] * .34 * g
def tonlead(f, b, g=1., duty=.25, gleit=None): # singing 8-bit voice with vibrato
    n = n_(b); t = zeit(n); f = hz(f); w = f * 2 ** (np.sin(2 * np.pi * 5.6 * t) * .16 * np.clip((t - .12) * 6, 0, 1) / 12); 
    if gleit: w = w * (hz(gleit) / f) ** np.exp(-t * 34)
    e = huelle(n, .003, .10, .62, .035); y = puls(w, n, duty) * .5 + puls(w * 1.004, n, duty + .08) * .28 + sinus(w, n) * .3; b_ = np.roll(y, 190) * .40; return np.stack([y * .92 + b_, y * .92 - b_], 1) * e[:, None] * .34 * g   # width as a side signal: in mono (phone) it cancels itself instead of wiping out single notes
def arpton(f, b=5.5, g=1., duty=.125): n = n_(b); t = zeit(n); return puls(hz(f), n, duty) * np.exp(-t * 17) * huelle(n, .001, .01, 1, .008) * .26 * g
def basston(f, b, g=1., auf=900, zu=170, biss=1.): n = n_(b); t = zeit(n); f = hz(f); y = saege(f, n) * .5 + puls(f, n, .5) * .35 + saege(f * 1.006, n) * .25; y = fahrt(y, zu + (auf - zu) * np.exp(-t * 11), q=1.3); z = saettige(y * 1.4 * biss, 1.6) * .62 + dreieck(f, n) * .34 + sinus(f, n) * .30; return z * huelle(n, .003, .2, .9, .02) * .6 * g
def acht08(f, b, g=1.): n = n_(b); t = zeit(n); f = hz(f); y = sinus(f * (1 + 1.6 * np.exp(-t * 34)), n) * np.exp(-t * 60 / b * 1.1); return saettige(y, 2.2) * huelle(n, .002, .1, 1, .05) * .8 * g
def flaeche(ak, b, g=1., von=500, bis=1700, an=.18, aus=.3):
    n = n_(b) + int(aus * SR); out = np.zeros((n, 2))
    for i, q in enumerate(AK[ak] if isinstance(ak, str) else ak):
        f = hz(q)
        for d, p in ((-.09, -.8), (0, 0), (.08, .8)): out += st(saege(f * 2 ** (d / 12), n, rng.uniform()), p) * (.6 if d == 0 else .5)
    gr = np.linspace(von, bis, n); e = huelle(n, an, .1, 1, aus); return np.stack([fahrt(out[:, c], gr, .8) for c in (0, 1)], 1) * e[:, None] * .060 * g
def stab(ak, b=12, g=1., hell=5200): # short chord stab
    n = n_(b); t = zeit(n); out = np.zeros((n, 2)); no = AK[ak] if isinstance(ak, str) else ak
    for i, q in enumerate(no + [no[-1]]):
        f = hz(q) * (2 if i == len(no) else 1); out += st(saege(f * 1.003, n, rng.uniform()) * .5 + puls(f, n, .25, rng.uniform()) * .5, -.7 + 1.4 * i / len(no))
    gr = 420 + hell * np.exp(-t * 13); return np.stack([fahrt(out[:, c], gr, 1.1) for c in (0, 1)], 1) * (np.exp(-t * 6.5) * huelle(n, .002, .01, 1, .03))[:, None] * .125 * g
def glocke(f, b=46, g=1., hart=1.): n = n_(b); t = zeit(n); f = hz(f); i = 2.6 * hart * np.exp(-t * 11); y = np.sin(2 * np.pi * f * t + i * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 4.6) + .35 * np.sin(2 * np.pi * 2 * f * t + 1.2 * np.exp(-t * 20) * np.sin(2 * np.pi * 7.01 * f * t)) * np.exp(-t * 8); y += puls(f, n, .125) * np.exp(-t * 15) * .38; return y * huelle(n, .001, .01, 1, .05) * .36 * g
def steiger(b, g=1., f0=220, f1=880, luft=1.): # riser: noise and tone
    n = n_(b); u = np.arange(n) / n; y = hoch(np.stack([rausch(n), rausch(n)], 1), 500); gr = 500 * (18 ** u); y = np.stack([fahrt(y[:, c], gr, 1.6) for c in (0, 1)], 1) * .30 * luft; w = f0 * (f1 / f0) ** u; y += st(puls(w, n, .25) * .10 + saege(w * 1.005, n) * .08) * (.5 + .5 * np.sin(2 * np.pi * (6 + 14 * u) * u * b / 60))[:, None]; return y * (u ** 2.1)[:, None] * huelle(n, .01, .1, 1, .004)[:, None] * g
def fall(b, g=1., f0=900, f1=55): n = n_(b); u = np.arange(n) / n; w = f0 * (f1 / f0) ** (u ** .7); return (puls(w, n, .25) * .22 + sinus(w * .5, n) * .4) * (1 - u) ** .8 * g
def boom(b=70, g=1., f=38, kn=1.): n = n_(b); t = zeit(n); y = saettige(sinus(f + 95 * np.exp(-t * 15), n) * np.exp(-t * 3.0), 2.6) * .9 + tief(rausch(n), 380) * np.exp(-t * 8) * 1.6 * kn; return y * huelle(n, .001, .01, 1, .1) * g
def knistern(b, g=1., dichte=90, f=(1600, 8000)): # electricity: crackle and hum
    n = n_(b); y = np.zeros(n); k = rng.integers(0, n, int(dichte * n / SR)); y[k] = rng.uniform(-1, 1, len(k)) * rng.uniform(.3, 1, len(k)) ** 2; y = band(y, *f, 1) * 9; t = zeit(n); s = saege(110 * (1 + .01 * rausch(n, 900)), n) * (np.abs(tief(rausch(n), 24)) * 7) * .16; y += band(s, 500, 5200, 1) * 1.6; return np.stack([y, np.roll(y, 310) * .8 + band(rausch(n) * (rausch(n, 700) > .82), 3000, 9000, 1) * .25], 1) * g
def piep(f, b=5, g=1.): n = n_(b); return (puls(hz(f), n, .5) * .5 + puls(hz(f) * 2, n, .25) * .18) * huelle(n, .001, .01, 1, .006) * .5 * g
def servo(b, f0, f1, g=1.): n = n_(b); u = np.arange(n) / n; w = f0 * (f1 / f0) ** (3 * u * u - 2 * u ** 3); return band(puls(w, n, .3) * .5 + saege(w * 2.01, n) * .3, 300, 5200, 1) * np.sin(np.pi * u) ** .5 * .4 * g
# ---------- for rhythmic films ----------
def kickhart(g=1., f=41.2, lang=17, biss=3.2): # hard kick with a tuned body: click (2-5 kHz), knock (150-450 Hz, audible on a phone), belly on the root note
    n = n_(lang); t = zeit(n); w = f + 210 * np.exp(-t * 52) + 60 * np.exp(-t * 16); y = np.tanh(sinus(w, n) * biss * np.exp(-t * 5.2)) * np.exp(-t * 7.5); tok = np.tanh(sinus(170 + 260 * np.exp(-t * 60), n) * 2.5) * np.exp(-t * 34) * .42; kl = hoch(rausch(n), 2200) * np.exp(-t * 420) * .55; return st((y * .85 + tok + kl) * huelle(n, .0006, .01, 1, .02)) * .85 * g
def basspuck(f, b=8, g=1., auf=1500, biss=1.5): # short, throaty bass for the off-beat
    n = n_(b); t = zeit(n); f = hz(f); y = saege(f, n) * .55 + puls(f, n, .35) * .45 + saege(f * 2.003, n) * .22; y = fahrt(y, 190 + auf * np.exp(-t * 14), q=1.6); return saettige(y * biss, 1.8) * huelle(n, .002, .06, .72, .018) * .50 * g + sinus(f, n) * huelle(n, .003, .05, .7, .02) * .26 * g
def zaehltick(f, g=1., b=2.6, mech=1.): # one step of a counter: mechanical click plus tone
    n = n_(b); t = zeit(n); y = puls(hz(f), n, .25) * np.exp(-t * 60) * .34 + sinus(hz(f) * 2, n) * np.exp(-t * 90) * .16; k = band(rausch(n), 2600, 9000, 1) * np.exp(-t * 700) * 1.1 * mech; return (y + k) * huelle(n, .0004, .01, 1, .004) * .62 * g
def raster_(f, g=1.): # something snaps into place
    n = n_(5); t = zeit(n); y = puls(hz(f), n, .5) * np.exp(-t * 38) * .34 + band(rausch(n), 1500, 6000, 1) * np.exp(-t * 260) * .9; return y * huelle(n, .0005, .01, 1, .008) * .6 * g
def pieper(f, b=5, g=1., duty=.5): # dry beeper: hard on, hard off
    n = n_(b); t = zeit(n); w = hz(f); y = puls(w, n, duty) * .52 + puls(w * 2.002, n, .25) * .16 + sinus(w, n) * .22; return y * huelle(n, .0012, .03, .82, .010) * .42 * g
def scherben(b=70, g=1., n_st=90, s=5, von=2300, bis=9500): # breaking glass: many small tuned splinters plus noise
    r = np.random.default_rng(s); n = n_(b); out = np.zeros((n, 2)); t = zeit(n)
    for i in range(n_st):
        a = int(min(.86, r.exponential(.16)) * SR) if i > 10 else int(r.uniform(0, .012) * SR); f = r.uniform(von, bis) ** 1.; d = r.uniform(16, 60); m = min(n - a, int(.5 * SR))
        if m < 200: continue
        q = zeit(m); y = (np.sin(2 * np.pi * f * q) + .5 * np.sin(2 * np.pi * f * r.uniform(1.4, 1.9) * q)) * np.exp(-q * d) * r.uniform(.25, 1) ** 1.6; out[a:a + m] += st(y, r.uniform(-.85, .85)) * .10
    br = hoch(np.stack([rausch(n), rausch(n)], 1), 1800) * (np.exp(-t * 26) * .75 + np.exp(-t * 7) * .10)[:, None]; return (out + br) * huelle(n, .0004, .01, 1, .2)[:, None] * .8 * g
def riss(g=1., s=1): # a crack runs through glass: three to five dry snaps
    r = np.random.default_rng(s); n = n_(12); y = np.zeros(n); t = zeit(n)
    for i in range(r.integers(3, 6)):
        a = 0 if i == 0 else int(r.uniform(.006, .09) * SR); m = n - a; q = zeit(m); y[a:] += (rausch(m) * np.exp(-q * 900) + np.sin(2 * np.pi * r.uniform(2800, 6500) * q) * np.exp(-q * 210) * .5) * (1 if i == 0 else r.uniform(.3, .8))
    return st(hoch(y, 1200), r.uniform(-.4, .4)) * .7 * g
def scratch(b, richtung=1, g=1.): # needle on a record: a noise band whose pitch follows the hand
    n = n_(b); u = np.arange(n) / n; v = np.sin(np.pi * u) ** .7; y = rausch(n, 2); w = 500 + 3800 * v if richtung > 0 else 3600 - 2700 * u; z = fahrt(y, w, 2.6) - fahrt(y, w * .45, 1.2); return z * v * .55 * g
