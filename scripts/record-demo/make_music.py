"""
Original background music for the demo video — synthesized here, so there are no licensing
questions. Calm, confident electronic bed: Am–F–C–G at 96 BPM.

  python3 scripts/record-demo/make_music.py <seconds> <out.wav>

Structure (follows the video): pads under the opening cards, arpeggio when the product appears,
soft drums once the story is moving, drums out and a long fade over the end card.
Needs only numpy.
"""
import sys
import wave

import numpy as np

SR = 44100
BPM = 96
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(7)

dur = float(sys.argv[1]) if len(sys.argv) > 1 else 140.0
out = sys.argv[2] if len(sys.argv) > 2 else "music.wav"
N = int(dur * SR)
L = np.zeros(N)
R = np.zeros(N)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def onepole_lp(x, cutoff):
    """Cheap one-pole low-pass, vectorised in blocks via cumulative filtering per chunk."""
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    # chunked loop keeps it fast enough without scipy
    for i in range(0, len(x), 4096):
        seg = x[i:i + 4096]
        out_seg = np.empty_like(seg)
        for j, v in enumerate(seg):
            acc = (1 - a) * v + a * acc
            out_seg[j] = acc
        y[i:i + 4096] = out_seg
    return y


def env_adsr(n, a, d, s, r):
    e = np.ones(n) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = min(na, n)
    e[:na] = np.linspace(0, 1, na, endpoint=False)
    nd = min(nd, n - na)
    e[na:na + nd] = np.linspace(1, s, nd, endpoint=False)
    if nr and n > nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def add(buf_l, buf_r, start, sig, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    buf_l[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 - pan))
    buf_r[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 + pan))


# Am – F – C – G   (each one bar), voiced warm and close
CHORDS = [
    (57, [57, 60, 64, 69]),   # Am
    (53, [53, 57, 60, 65]),   # F
    (48, [55, 60, 64, 67]),   # C
    (55, [55, 59, 62, 67]),   # G
]
bars = int(dur / BAR) + 1

# intensity per section (seconds): pad / arp / drums / bass
# Section boundaries scale with the video: pads under the opening cards, drums once the story
# is moving (0:30 in the 2-minute cut, ~0:12 in the 1-minute cut), quiet over the end card.
INTRO = 6.4 if dur < 90 else 7.6
DRUMS_AT = min(30.0, max(12.0, dur * 0.22))


def level(t):
    if t < INTRO:
        return dict(pad=1.0, arp=0.0, drums=0.0, bass=0.4)
    if t < DRUMS_AT:
        return dict(pad=0.9, arp=0.8, drums=0.0, bass=0.8)
    if t < dur - 9:
        return dict(pad=0.8, arp=0.9, drums=1.0, bass=1.0)
    return dict(pad=1.0, arp=0.5, drums=0.0, bass=0.6)


pad_l = np.zeros(N)
pad_r = np.zeros(N)
for b in range(bars):
    t0 = b * BAR
    if t0 >= dur:
        break
    root, notes = CHORDS[b % 4]
    lv = level(t0)
    n = int((BAR + 0.6) * SR)
    t = np.arange(n) / SR
    e = env_adsr(n, 0.6, 0.4, 0.8, 0.7)
    for k, m in enumerate(notes):
        f = hz(m)
        for det, pan in ((-0.12, -0.6), (0.12, 0.6)):
            ff = f * 2 ** (det / 12)
            ph = rng.uniform(0, 2 * np.pi)
            # soft saw: a few harmonics only
            s = sum(np.sin(2 * np.pi * ff * h * t + ph) / h for h in range(1, 6))
            add(pad_l, pad_r, t0, s * e, pan=pan, gain=0.035 * lv["pad"])
    # sub bass: root, sine + a little 2nd harmonic, gentle pulse on beats 1 and 3
    for beat in (0, 2):
        bn = int(1.8 * BEAT * SR)
        bt = np.arange(bn) / SR
        f = hz(root - 12)
        s = np.sin(2 * np.pi * f * bt) + 0.25 * np.sin(4 * np.pi * f * bt)
        add(L, R, t0 + beat * BEAT, s * env_adsr(bn, 0.01, 0.3, 0.6, 0.25), gain=0.16 * lv["bass"])

pad_l = onepole_lp(pad_l, 1400)
pad_r = onepole_lp(pad_r, 1400)
L += pad_l
R += pad_r

# arpeggio: 8th notes up through the chord + octave, plucked
ARP = [0, 1, 2, 3, 2, 1, 3, 2]
step = BEAT / 2
for b in range(bars):
    t0 = b * BAR
    root, notes = CHORDS[b % 4]
    tones = notes + [notes[0] + 12]
    for i in range(8):
        ts = t0 + i * step
        lv = level(ts)
        if lv["arp"] == 0 or ts >= dur:
            continue
        m = tones[ARP[i]] + 12
        n = int(0.5 * SR)
        t = np.arange(n) / SR
        f = hz(m)
        s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t))
        s *= np.exp(-t * 7.5)
        pan = -0.35 if i % 2 == 0 else 0.35
        accent = 1.0 if i % 4 == 0 else 0.75
        add(L, R, ts, s, pan=pan, gain=0.05 * lv["arp"] * accent)
        # soft echo (dotted 8th)
        add(L, R, ts + 0.75 * BEAT, s, pan=-pan, gain=0.018 * lv["arp"] * accent)

# drums: kick on 1 & 3, closed hat on 8ths, light clap on 2 & 4
kick_n = int(0.35 * SR)
kt = np.arange(kick_n) / SR
kick = np.sin(2 * np.pi * (48 + 90 * np.exp(-kt * 30)) * kt) * np.exp(-kt * 9)
hat_n = int(0.06 * SR)
hat = rng.standard_normal(hat_n) * np.exp(-np.arange(hat_n) / SR * 70)
hat = np.diff(np.concatenate([[0], hat]))  # crude high-pass
clap_n = int(0.18 * SR)
clap = rng.standard_normal(clap_n) * np.exp(-np.arange(clap_n) / SR * 22)
clap = onepole_lp(clap, 3000)
beats = int(dur / BEAT) + 1
for i in range(beats):
    ts = i * BEAT
    lv = level(ts)
    if lv["drums"] == 0:
        continue
    if i % 2 == 0:
        add(L, R, ts, kick, gain=0.32 * lv["drums"])
    else:
        add(L, R, ts, clap, gain=0.05 * lv["drums"])
    add(L, R, ts + BEAT / 2, hat, pan=0.25, gain=0.05 * lv["drums"])
    add(L, R, ts, hat, pan=-0.25, gain=0.03 * lv["drums"])

# master: gentle fades, normalise to -3 dBFS peak, soft saturation
fade_in = int(2.0 * SR)
fade_out = int(7.0 * SR)
mix = np.stack([L, R])
mix[:, :fade_in] *= np.linspace(0, 1, fade_in)
mix[:, -fade_out:] *= np.linspace(1, 0, fade_out) ** 1.5
mix = np.tanh(mix * 1.4) / np.tanh(1.4)
mix /= np.abs(mix).max() / 0.7
pcm = (mix.T * 32767).astype("<i2")
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f"wrote {out}: {dur:.1f}s")
