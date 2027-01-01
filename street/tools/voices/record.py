# Records lines.json with Kokoro (Apache 2.0) into assets/voices/*.mp3 and the list shared/spoken.js.  python record.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> <worker> <of>   then once more with "pack"
import sys, json, re, os, hashlib, subprocess, collections
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); K = sys.argv[1]; WAV = os.path.join(K, 'wav'); os.makedirs(WAV, exist_ok=True)
L = json.load(open(os.path.join(HERE, 'lines.json')))
# one voice for each person; people who also have an ElevenLabs voice in shared/voice.js (CAST) get one of the same kind here
CAST = {'Amara': 'af_heart', 'Folake': 'bf_alice', 'Ngozi': 'af_sarah', 'Amina': 'bf_lily', 'Nneka': 'af_jessica', 'Ife': 'af_bella', 'Ify': 'af_nova', 'Halima': 'bf_emma', 'Ireti': 'bf_isabella', 'Zainab': 'af_alloy', 'Simi': 'af_aoede', 'Bukola': 'af_kore', 'Ada': 'af_river',
  'Tunde': 'am_michael', 'Dr Bello': 'bm_george', 'Dr Cole': 'bm_daniel', 'Dr Mensah': 'bm_lewis', 'Baba Tunde': 'am_onyx', 'Mr Adeyemi': 'bm_fable', 'Seun': 'am_echo', 'Dayo': 'am_liam', 'Wale': 'am_eric', 'Tayo': 'bm_daniel', 'Rotimi': 'am_fenrir', 'Musa': 'am_adam',
  'Bisi': 'bf_isabella', 'Emeka': 'bm_lewis', 'Sade': 'af_nova', 'Chidi': 'bm_fable', 'Tobe': 'am_liam', 'Jide': 'am_adam', 'Sola': 'af_river', 'Bayo': 'bm_lewis', 'Kofi': 'am_puck', 'Lanre': 'bm_george'}
def voice(q): return {'girl': 'af_sky', 'boy': 'am_puck'}.get(q['kind']) or CAST[q['who']]
# the way the words are said here
SAY = [(r'\bIre\b', 'Eereh'), (r'\bIfe\b', 'Eefeh'), (r'\bIfy\b', 'Eefee'), (r'\bIreti\b', 'Eerehtee'), (r'\bIJI\b', 'Eejee'), (r'\bAAFIN\b', 'Aahfin'), (r'\bAFEFE\b', 'Ahfehfeh'), (r'\bSeun\b', 'Sheh-oon'), (r'\bSade\b', 'Shah-day'), (r'\bKene\b', 'Kehneh'), (r'\bTobe\b', 'Tohbeh'), (r'\bMensah\b', 'Mensa'), (r'\bTayo\b', 'Tie-oh'), (r'\bDayo\b', 'Die-oh'), (r'\bBayo\b', 'Bye-oh'), (r'\bWale\b', 'Wah-leh'), ('\u20a6([\\d.,]+)(?<![.,])( (?:million|billion))?', r'\1\2 naira')]
key = lambda q: hashlib.sha1((voice(q) + '|' + q['text']).encode()).hexdigest()[:16]
if sys.argv[2] != 'pack':
    import soundfile as sf, numpy as np; from kokoro_onnx import Kokoro; import onnxruntime as rt
    o = rt.SessionOptions(); o.intra_op_num_threads = 1; k = Kokoro.from_session(rt.InferenceSession(os.path.join(K, 'kokoro-v1.0.onnx'), o), os.path.join(K, 'voices-v1.0.bin')); w, of = int(sys.argv[2]), int(sys.argv[3])
    for i, q in enumerate(L):
        f = os.path.join(WAV, key(q) + '.mp3')
        if i % of != w or os.path.exists(f): continue
        t = q['text'].replace('\u2019', "'").replace('\u2026', '...')
        for a, b in SAY: t = re.sub(a, b, t)
        v = voice(q); a, sr = k.create(t, voice=v, speed=1.0, lang='en-gb' if v[0] == 'b' else 'en-us'); a = a / max(.05, np.abs(a).max()) * .82; sf.write(f + '.wav', a, sr)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f + '.wav', '-ac', '1', '-ar', '24000', '-codec:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', f + '.part.mp3'], check=True); os.replace(f + '.part.mp3', f); os.remove(f + '.wav')
else:
    out = os.path.join(ROOT, 'assets/voices'); os.makedirs(out, exist_ok=True); by = collections.OrderedDict()
    for q in L: by.setdefault(q['who'], []).append(q)
    for f in os.listdir(out): os.remove(os.path.join(out, f))
    T = {}; total = 0
    for who, Q in by.items():
        name = re.sub(r'\W+', '-', who.lower()); data = b''; S = {}
        for q in Q:
            b = open(os.path.join(WAV, key(q) + '.mp3'), 'rb').read(); S[q['text']] = [len(data), len(b)]; data += b
        v = hashlib.sha1(data).hexdigest()[:8]; open(os.path.join(out, name + '.mp3'), 'wb').write(data); T[who] = [name + '.mp3?v=' + v, S]; total += len(data)
    open(os.path.join(ROOT, 'shared/spoken.js'), 'w').write('// Written by tools/voices/record.py: where in assets/voices each recorded line lies, [start, length] in bytes.\nexport const SPOKEN = ' + json.dumps(T, ensure_ascii=False, separators=(',', ':')) + ';\n'); print(len(L), 'lines', total / 1e6, 'MB')
