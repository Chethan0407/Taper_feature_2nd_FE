# The landing-page demo video

`public/product/demo.mp4` (76 s, 1920×1080, with music) is composed, not screen-recorded: `film.html` places
sharp stills of the real app (`shots/`, 1440×900 at 2x) beside the titles, and moves the camera and cursor over them.

- **Change a title, timing or camera move:** edit the `SC` list in `film.html`.
- **Change a screen:** replace its still in `shots/` with a new 1440×900 screenshot at device scale 2, from a demo
  company (`scripts/seed_demo.py` in the backend). Never use a customer's data.
- **Change the music:** edit `music.py` (original, 100 BPM; scene changes fall on bar lines, every 2.4 s).

```bash
for k in 0 1 2; do node scripts/record-demo/render.mjs /tmp/film $k 3 & done; wait
swiftc -O scripts/record-demo/encode.swift -o /tmp/encode && /tmp/encode /tmp/film/frames /tmp/film/silent.mp4 30 2400000
(cd /tmp/film && python3 "$OLDPWD/scripts/record-demo/music.py" && afconvert -f m4af -d aac -b 192000 music.wav music.m4a)
swiftc -O scripts/record-demo/mux.swift -o /tmp/mux && /tmp/mux /tmp/film/silent.mp4 /tmp/film/music.m4a public/product/demo.mp4
```

Needs macOS and Chrome; no ffmpeg. Keep the file under 25 MB. When it changes, raise `?v=` in `LandingPage.vue`
so browsers do not show the old one. `demo-poster.jpg` is a frame of the video.
