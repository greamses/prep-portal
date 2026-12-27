"""Packs the orchestra that plays under the 3D graph's videos.

Every sound is from VSCO 2 Community Edition (github.com/sgossner/VSCO-2-CE), which is public domain (CC0).
Each instrument becomes one mono MP3: a click, then its notes one after another. index.json says where each
note is, what pitch it really has (measured, not read off its name) and how long it takes to speak.

    pip install numpy lameenc
    python tools/orchestra/pack.py prep-math/activity/cartesian-art/music
"""
import io, json, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, lameenc

RATE, OUT = 44100, sys.argv[1]
ONLY = set(sys.argv[2:])
PC = dict(zip(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"], range(12)))
WEB = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/"
# name: (path with {} for the note, notes, seconds kept, octave of the names: 2 where C3 is middle C)
PITCHED = {
    "violins": ("Strings/Violin Section/susVib/VlnEns_susVib_{}_v2", "G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5", 4.4, 2),
    "violas": ("Strings/Viola Section/susvib/ViolaEns_susvib_{}_v2_1", "C2 E2 G2 B2 D3 F3 A3 C4 E4", 4.4, 2),
    "cellos": ("Strings/Cello Section/susvib/susvib_{}_v3_1", "C1 E1 G1 B1 D2 F2 A2 C3 E3 G3", 4.4, 2),
    "basses": ("Strings/Solo Contrabass/SusVib/BKCtbss_SusVib_{}_v3_rr1", "F#0 A#0 D1 F#1 A1 C#2", 4.4, 2),
    "spiccato": ("Strings/Violin Section/Spic/VlnEns_Spic_{}_v2_rr1", "G2 B2 D3 F#3 A3 C4 E4 G4 B4", 0.7, 2),
    "lowspiccato": ("Strings/Cello Section/spic/spic_{}_v2_RR1", "C1 E1 B1 D2 F2 A2 C3 E3 B3", 0.9, 2),
    "pizzicato": ("Strings/Violin Section/Pizz/VlnEns_Pizz_{}_v2_rr1", "G2 B2 D3 F#3 A3 C4 E4 G4 B4", 0.9, 2),
    "lowpizzicato": ("Strings/Cello Section/pizzT/pizzT_{}_v2_RR1", "C1 E1 B1 D2 F2 A2 C3 E3 B3", 1.5, 2),
    "flute": ("Woodwinds/Flute/susvib/LDFlute_susvib_{}_v1_1", "C3 E3 A3 C4 E4 A4 C5 E5 A5", 4.2, 2),
    "oboe": ("Woodwinds/Oboe/Vib/Oboe_Vib_{}_v3_Main", "A#2 D3 F3 A#3 D4 F4 A#4 D5", 4.2, 2),
    "clarinet": ("Woodwinds/Clarinet/susLong/DCClar_susLong_{}_v2_rr1_sum", "D2 F2 A#2 D3 F3 A#3 D4 F4 A#4 D5", 4.2, 2),
    "bassoon": ("Woodwinds/Bassoon/vib/PSBassoon_{}_v2_1", "G1 C2 G2 C3 E3 G3 C4", 3.6, 2),
    "horns": ("Brass/F Horn/sus/MOHorn_sus_{}", "A#1_v2_1 D2_v3_1 F2_v2_1 A2_v2_1 C3_v3_1 D4_v1_1 F4_v1_1", 4.2, 2),
    "trumpets": ("Brass/Trumpet/susvib/Sum_SHTrumpet_susvib_{}_v2_rr1", "F2 A2 C3 D#3 G3 A#3 D4 F4 A4", 3.2, 2),
    "trombones": ("Brass/Tenor Trombone/sus/tenortbn_sus_{}_v2_1", "A#0 D#1 F1 A#1 D2 F2 C3 F3", 3.6, 2),
    "harp": ("Strings/Harp/KSHarp_{}_mf", "D2 A2 E3 B3 F4 C5 G5 D6 A6", 2.8, 1),
    "glockenspiel": ("Percussion/Glock/glock_medium_{}", "G4 C5 G5 C6 G6 C7", 2.0, 2),
    "marimba": ("Percussion/Marimba/Marimba_hit_Outrigger_{}_loud_01", "F1 C2 G2 B2 F3 C4 G4 B4 F5", 1.1, 2),
    "timpani": ("Percussion/Timpani/Timpani{}_Hit_v3_rr1_Sum", "1 2 3 4 5", 2.4, None),
}
# read from their spectra: the loudest tone of a kettledrum is often a fifth above its note
KETTLES = [41.55, 46.8, 49.49, 52.42, 54.58]
ROLL = 49.0
DRUMS = {
    "roll": ("Percussion/Timpani/Rolls/Timpani3_Roll_v3_rr1_Sum", 4.0),
    "crash": ("VSCO 1 Percussion/varMetal/Cymbals/clash/crash_hit_ff_loose", 4.0),
    "swell": ("VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc", 5.0),
    "ride": ("VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_p", 2.0),
    "triangle": ("VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp", 2.0),
    "bell": ("VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_mp_muted1", 0.5),
    "shaker": ("VSCO 1 Percussion/varWood/Camo's Shaker/shake3", 0.3),
    "shaker2": ("VSCO 1 Percussion/varWood/Camo's Shaker/shake6", 0.3),
    "snare": ("VSCO 1 Percussion/drums/snare/drum1/snare1_f_1", 0.6),
    "tap": ("VSCO 1 Percussion/drums/snare/drum1/snare1_p_1", 0.5),
}

def fetch(path):
    with urllib.request.urlopen(WEB + urllib.parse.quote(path + ".wav"), timeout=60) as r:
        raw = r.read()
    at, kind = 12, None
    while at + 8 <= len(raw):
        tag, size = raw[at:at + 4], int.from_bytes(raw[at + 4:at + 8], "little")
        if tag == b"fmt ":
            kind = np.frombuffer(raw, "<u2", 8, at + 8)
        if tag == b"data":
            body = raw[at + 8:at + 8 + size]
            break
        at += 8 + size + size % 2
    channels, rate, bits = int(kind[1]), int(kind[2]) + 65536 * int(kind[3]), int(kind[7])
    if bits == 24:
        b = np.frombuffer(body[:len(body) // 3 * 3], np.uint8).reshape(-1, 3).astype(np.int32)
        x = ((b[:, 0] << 8 | b[:, 1] << 16 | b[:, 2] << 24) >> 8) / 2 ** 23
    elif bits == 16:
        x = np.frombuffer(body, "<i2") / 32768
    else:
        x = np.frombuffer(body, "<f4").astype(float) if int(kind[0]) == 3 else np.frombuffer(body, "<i4") / 2 ** 31
    x = x[:len(x) // channels * channels].reshape(-1, channels).mean(1)
    if rate != RATE:
        x = np.interp(np.arange(int(len(x) * RATE / rate)) * rate / RATE, np.arange(len(x)), x)
    return x

def trimmed(x, seconds):
    """From just before it speaks; faded at the end."""
    top = np.abs(x).max()
    start = max(0, int(np.argmax(np.abs(x) > top * 0.03)) - 200)
    x = x[start:start + int(seconds * RATE)].copy()
    x[:100] *= np.linspace(0, 1, 100)
    tail = min(len(x), int(min(0.5, seconds * 0.3) * RATE))
    x[-tail:] *= np.linspace(1, 0, tail) ** 1.5
    return x

def pitch(x, guess, spread=1.6):
    """Its pitch as a MIDI number, near `guess`: the best match of the wave with itself, moved along."""
    seg = x[int(0.12 * RATE):int(0.12 * RATE) + 32768] if len(x) > 0.5 * RATE else x[2000:26000]
    seg = (seg - seg.mean()) * np.hanning(len(seg))
    n = 1 << (len(seg) * 2 - 1).bit_length()
    f = np.fft.rfft(seg, n)
    r = np.fft.irfft(np.abs(f) ** 2, n)
    lo, hi = (RATE / (440 * 2 ** ((guess + s - 69) / 12)) for s in (spread, -spread))
    a, b = max(2, int(lo)), int(hi) + 2
    k = a + int(np.argmax(r[a:b]))
    d = r[k - 1] - 2 * r[k] + r[k + 1]
    k += 0.5 * (r[k - 1] - r[k + 1]) / d if d else 0
    return 69 + 12 * np.log2(RATE / k / 440), r[int(round(k))] / r[0]

def lead(x):
    """How long it takes to speak: to half of its early loudness."""
    env = np.sqrt(np.convolve(x[:RATE] ** 2, np.ones(400) / 400, "same"))
    return round(float(np.argmax(env > env.max() * 0.5)) / RATE, 3)

def write(name, sounds, index, kbps=64):
    """One file: a click at 0.1 s to measure the player's own delay by, then every sound."""
    out, at, notes = [np.zeros(int(0.5 * RATE))], 0.5, []
    out[0][int(0.1 * RATE):int(0.1 * RATE) + 40] = 0.9
    for info, x in sounds:
        notes.append({**info, "at": round(at, 4), "long": round(len(x) / RATE, 3)})
        gap = np.zeros(int(0.08 * RATE))
        out += [x, gap]
        at += (len(x) + len(gap)) / RATE
    enc = lameenc.Encoder()
    enc.set_bit_rate(kbps); enc.set_in_sample_rate(RATE); enc.set_channels(1); enc.set_quality(2); enc.silence()
    data = (np.clip(np.concatenate(out), -1, 1) * 32767).astype("<i2").tobytes()
    with open(f"{OUT}/{name}.mp3", "wb") as f:
        f.write(enc.encode(data) + enc.flush())
    index[name] = notes

try:
    index = json.load(open(f"{OUT}/index.json"))
except OSError:
    index = {}
pool = ThreadPoolExecutor(8)
for name, (path, notes, seconds, octave) in PITCHED.items():
    if ONLY and name not in ONLY:
        continue
    names, sounds = notes.split(), []
    for note, x in zip(names, pool.map(lambda n: fetch(path.format(n)), names)):
        x = trimmed(x, seconds)
        if octave is None:
            midi = KETTLES[int(note) - 1]
        else:
            word = note.split("_")[0]
            guess = 12 * (int(word[-1]) + octave) + PC[word[:-1]]
            midi, how = pitch(x, guess)
            if abs(midi - guess) > 0.6 or how < 0.5:
                print("  look:", name, note, "guess", guess, "found", round(midi, 2), "sure", round(float(how), 2))
        early = x[:int(min(1.2, seconds) * RATE)]
        x = x * min(0.13 / np.sqrt(np.mean(early ** 2)), 0.95 / np.abs(x).max())
        sounds.append(({"midi": round(float(midi), 2), "lead": lead(x)}, x))
    write(name, sounds, index)
    print(name, [s[0]["midi"] for s in sounds], "lead", [s[0]["lead"] for s in sounds])
if not ONLY or "drums" in ONLY:
    got = list(pool.map(lambda d: fetch(d[0]), DRUMS.values()))
    sounds = []
    for (name, (_, seconds)), x in zip(DRUMS.items(), got):
        x = trimmed(x, seconds)
        sounds.append(({"name": name, **({"midi": ROLL} if name == "roll" else {}), "lead": round(float(np.argmax(np.abs(x))) / RATE, 3)}, x * 0.9 / np.abs(x).max()))
    write("drums", sounds, index, 96)
    print("drums", [s[0] for s in sounds])
json.dump(index, open(f"{OUT}/index.json", "w", newline="\n"), separators=(",", ":"))
