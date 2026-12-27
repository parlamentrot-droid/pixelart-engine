"""Music for the example. Reads the same plan.json as film.mjs, so every tick sits on the frame where the gears land.
Usage: python example/music.py out/example.wav"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "engine"))
from instrumente import *

plan = json.load(open(os.path.join(HERE, "plan.json"))); N, B = plan["frames"], plan["beat"]
beats = list(range(0, N, B)); chords = ["Em", "C", "G", "D"]; roots = ["E2", "C2", "G2", "D2"]; S = B / 4   # S: one sixteenth
drums, tonal, room = Spur(N), Spur(N), Spur(N)

for i, f in enumerate(beats):
    bar, z = divmod(i, 4)
    drums.dazu(f, kickhart(), -1)
    if z % 2: drums.dazu(f, clap(), -6)
    drums.dazu(f + 2 * S, hat(1), -7)
    for k in (1, 3): drums.dazu(f + k * S, hat(), -12)
    tick = zaehltick("B6" if z == 0 else "E6", b=4)                       # the gears land
    drums.dazu(f, tick, -1); room.dazu(f, tick, -10)
    for k in (1, 2, 3): tonal.dazu(f + k * S, basspuck(roots[bar], S * .9), -5 if k == 2 else -8)

for bar, ch in enumerate(chords):
    tonal.dazu(bar * 4 * B, flaeche(ch, 4 * B, an=.05, aus=.2), -5)
    notes = AK[ch][1:]
    for s, n in enumerate([0, 2, 3, 1, 3, 2, 0, 3, 1, 2, 3, 2, 0, 3, 2, 1]):
        a = arpton(hz(notes[n]) * 2, 6); tonal.dazu(bar * 4 * B + s * S, a, -3, .45 * (-1) ** s); room.dazu(bar * 4 * B + s * S, a, -9)

x = tonal.x * pumpe(len(tonal.x), beats, .55) + drums.x + hall(room.x, 1.2) * db(-5)
out = sys.argv[1] if len(sys.argv) > 1 else "out/example.wav"
print(abmischen(x, ziel=-14., decke=-1.5, p=out)[1])
