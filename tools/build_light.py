"""Makes the small first-visit files in assets/light/ from the full ones in assets/. Run it after changing any picture
or model:  python3 tools/build_light.py
Pictures: half the size and lighter, shown first; the game swaps the full ones in while you fly (src/assets.js).
Models: the very same bytes, only packed: each number is written as its step from the one before it, bytes of one
kind lie together, then gzip. Needs numpy and Pillow."""
import glob, gzip, io, json, os, struct, numpy as np
from PIL import Image
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); OUT = os.path.join(HERE, 'light'); os.makedirs(OUT, exist_ok=True)

for f in glob.glob(f'{OUT}/*'): os.remove(f)
sizes = {}
for f in sorted(glob.glob(f'{HERE}/*.webp')) + [f'{HERE}/ripple.png']:
    name = os.path.splitext(os.path.basename(f))[0]; im = Image.open(f); water = name == 'ripple'
    half = lambda c: c.resize((im.width // 2, im.height // 2), Image.LANCZOS); b = io.BytesIO()
    small = im if water else half(im)
    if im.mode == 'RGBA': small = half(im.convert('RGB')); small.putalpha(half(im.getchannel('A'))) # apart, or the empty places turn black and every leaf gets a dark rim
    small.save(b, 'WEBP', quality=90 if water else 62, method=6, exact=True)
    if len(b.getvalue()) < 0.6 * os.path.getsize(f): open(f'{OUT}/{name}.webp', 'wb').write(b.getvalue()); sizes[name] = len(b.getvalue())
    else: print(name, 'has no light version: the full one is small already')

def pack(name, raw, runs):  # runs: [first byte, how many numbers, bytes in a number, step to the one before]
    out = bytearray(raw)
    for at, n, size, step in runs:
        a = np.frombuffer(raw, f'<i{size}', n, at).copy(); d = a.copy(); d[step:] = a[step:] - a[:-step]
        d = (d << 1) ^ (d >> (size * 8 - 1)); out[at:at + n * size] = np.frombuffer(d.tobytes(), np.uint8).reshape(n, size).T.tobytes()
    h = json.dumps(dict(size=len(raw), runs=runs), separators=(',', ':')).encode(); z = gzip.compress(struct.pack('<I', len(h)) + h + bytes(out), 9, mtime=0)
    open(f'{OUT}/{name}.pack', 'wb').write(z); sizes[name] = len(z); print(name, len(raw), '->', len(z))

raw = open(f'{HERE}/models.bin', 'rb').read(); runs = []
for e in json.load(open(f'{HERE}/models.json')).values():
    o, v = e['at'], e['v']; runs += [[o, v * 4, 2, 4], [o + v * 8, v * 4, 1, 4], [o + v * 12, v * 2, 2, 2], [o + v * 16, e['i'], 4, 3]]
pack('models', raw, runs)
raw = open(f'{HERE}/man.bin', 'rb').read(); n = struct.unpack('<I', raw[:4])[0]; at = (n + 7) & ~3; runs = []
for e in json.loads(raw[4:4 + n])['parts'].values():
    v = e['v']; runs += [[at + e['p'], v * 3, 2, 3], [at + e['n'], v * 3, 1, 3], [at + e['w'], v * 7, 1, 7], [at + e['t'], e['i'], 2, 3]]
pack('man', raw, runs)
Image.open(f'{HERE}/icon-192.png').resize((48, 48), Image.LANCZOS).save(f'{HERE}/icon-48.png', optimize=True)
print('in all', sum(sizes.values()))
