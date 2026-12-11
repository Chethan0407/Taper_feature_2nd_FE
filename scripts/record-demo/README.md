# Recording the landing-page demo video

Produces `public/product/demo.mp4` (+ `demo-poster.jpg`): a ~2½-minute captioned walkthrough of
the sales demo (backend `docs/SALES_DEMO.md` §4) on sample data. Only the browser page is
captured, via Chrome's DevTools screencast, never the desktop. Encoding uses macOS AVFoundation
(`encode.swift`), so no ffmpeg is needed.

```bash
# 1. backend on :8000 and `npm run dev` on :5177
# 2. a fresh demo org — each recording uses its project up (pick a new take number each time)
cd ../Taper_BE_staging_2
DEMO_PASSWORD='…' PYTHONPATH=. python3 scripts/seed_demo.py --domain take7.demo.tapeoutops.com   # prints project #N
# 3. record (Chrome must be installed) and encode
cd ../Taper_feature_2nd_FE
REC_PW='…' node scripts/record-demo/record.mjs take7.demo.tapeoutops.com N /tmp/take7
swiftc -O scripts/record-demo/encode.swift -o /tmp/encode && /tmp/encode /tmp/take7/frames public/product/demo.mp4 25 1400000
```

If a step fails, the script saves `<outDir>/failure.png` and names the step. Captions, cursor and
title cards are overlays added for the video; the app itself is unmodified.
