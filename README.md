# pixelart-engine

Turns code into vertical pixel art videos with sound.

![Two gears that move one tooth per beat](example/example.gif)

The picture is drawn with plain Node.js, the sound is computed in Python. Both follow the same timeline, so every hit lands on its frame.

## Try it

Needs Node.js, Python and ffmpeg.

```bash
pip install -r requirements.txt
python example/music.py out/example.wav
node engine/rendern.mjs example/film.mjs out/example.mp4 --ton out/example.wav
```

Early version, function names are still German. MIT license.
