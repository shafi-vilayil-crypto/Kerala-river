"""Turns the raw CC0 scans (Poly Haven) into the small files the game loads from assets/.
Usage: python3 tools/build_assets.py <folder of raw scans>
Needs numpy and Pillow. You only need this to change the art; playing needs nothing but the browser."""
import sys, os, json, math, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gltf_read import load
RAW, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
ONLY = set(sys.argv[2:]); do = lambda k: not ONLY or k in ONLY
rng = np.random.default_rng(5); os.makedirs(OUT, exist_ok=True)
rgb = lambda p: Image.open(os.path.join(RAW, p)).convert('RGB')
grey = lambda p, size: Image.open(os.path.join(RAW, p)).convert('L').resize(size, Image.LANCZOS)
def cut(p, a, size=None):
    im = rgb(p); im = im.resize((size, size), Image.LANCZOS) if size else im; im.putalpha(grey(a, im.size)); return im
def bleed(im):  # spread leaf colour into the empty area, so far-off mip levels do not turn dark
    a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255; lv = [(a[..., :3] * al, al)]
    while lv[-1][0].shape[0] > 4 and lv[-1][0].shape[1] > 4:
        half = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4
        lv.append(tuple(half(x) for x in lv[-1]))
    c, w = lv[-1]; col = np.where(w > 1e-3, c / np.maximum(w, 1e-3), a[..., :3][al[..., 0] > 0.5].mean(0))
    for c, w in lv[-2::-1]: up = col.repeat(2, 0).repeat(2, 1); k = np.clip(w * 4, 0, 1); col = c / np.maximum(w, 1e-3) * k + up * (1 - k)
    return Image.fromarray(np.dstack([col, a[..., 3]]).clip(0, 255).astype(np.uint8), 'RGBA')

# ---------------------------------------------------------------- leaves and sprigs
def pieces(im, least):  # each separate leaf on a sheet
    s = 4; a = np.asarray(im)[::s, ::s, 3] > 100; lab = np.zeros(a.shape, int); out = []; n = 0
    for y, x in zip(*np.nonzero(a)):
        if lab[y, x]: continue
        n += 1; st = [(y, x)]; lab[y, x] = n; b = [y, x, y, x]; c = 0
        while st:
            v, u = st.pop(); c += 1; b = [min(b[0], v), min(b[1], u), max(b[2], v), max(b[3], u)]
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q, w = v + dy, u + dx
                if 0 <= q < a.shape[0] and 0 <= w < a.shape[1] and a[q, w] and not lab[q, w]: lab[q, w] = n; st.append((q, w))
        if c > least: out.append(im.crop((max(b[1] * s - 4, 0), max(b[0] * s - 4, 0), b[3] * s + 8, b[2] * s + 8)))
    return out
def tidy(im, slack=1.12):  # the scan masks carry stray blocks beside some leaves: keep to the leaf's own smooth outline
    a = np.asarray(im).copy(); al = a[..., 3] > 100; al &= a[..., :3].max(-1) > 22; n, w = al.shape; mid = np.full(n, np.nan); wide = np.zeros(n); at = None
    L, R = np.full(n, np.nan), np.full(n, np.nan)
    for y in range(n):
        x = np.nonzero(al[y])[0]
        if len(x): L[y], R[y] = np.percentile(x, 2), np.percentile(x, 98)
    k = max(6, n // 9); out = np.zeros_like(al)
    for y in range(n):
        seg = slice(max(0, y - k), y + k + 1); l, r = L[seg], R[seg]; ok = ~np.isnan(l)
        if not al[y].any() or ok.sum() < 3: continue
        wd = np.nanpercentile(r - l, 42); c = np.nanmedian((l + r) / 2) if wd > 0 else (L[y] + R[y]) / 2; t = np.arange(max(0, y - k), min(n, y + k + 1))[ok]; m = (l + r)[ok] / 2; keep = np.abs((r - l)[ok] - wd) <= max(3, wd * 0.35)
        if keep.sum() > 4: c = np.polyval(np.polyfit(t[keep] - y, m[keep], 1), 0)
        h = wd / 2 * slack + 2; x0, x1 = int(max(0, c - h)), int(min(w, c + h + 1)); out[y, x0:x1] = al[y, x0:x1]
    m = np.asarray(Image.fromarray((out * 255).astype(np.uint8)).resize((w, n))); a[..., 3] = np.minimum(a[..., 3], m); return Image.fromarray(a, 'RGBA')
def tint(im, target, amount, gain):  # pull the leaf's average colour toward a living green, keep its veins
    a = np.asarray(im).astype(np.float32); m = a[..., 3] > 128; av = a[..., :3][m].mean(0); lum = a[..., :3].mean(-1, keepdims=True) / av.mean()
    a[..., :3] = (a[..., :3] * (1 - amount) + np.array(target) * lum * amount) * gain; return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')
def sprig(S, leaves, kind):
    """One leafy branchlet, grown from the bottom middle of the picture upward, painted back to front."""
    can = Image.new('RGBA', (S, S)); jobs = []; twigs = []
    def grow(x, y, a, L, depth):
        n = 26; w0 = (5.5, 3.2, 2)[depth] * S / 1024; pts = [(x, y)]
        for i in range(n):
            a += rng.normal(0, 0.035) + (0.012 * math.sin(a) if kind != 'bamboo' else 0.018 * np.sign(math.sin(a) + 1e-3)); x += math.sin(a) * L / n; y -= math.cos(a) * L / n; pts.append((x, y)); u = i / n
            if depth < 1 and i in (4, 7, 10, 13, 16, 19): grow(x, y, a + (1 if (i // 3) % 2 else -1) * rng.uniform(0.5, 0.95), L * rng.uniform(0.40, 0.62) * (1 - u * 0.45), depth + 1)
            step = {'broad': 2, 'mango': 2, 'bamboo': 3}[kind]
            if u > (0.45 if depth == 0 else 0.12) and i % step == 0:
                for s in (-1, 1): jobs.append((x, y, a + s * rng.uniform(0.35, 1.15), depth, u))
        jobs.append((x, y, a, depth, 1)); twigs.append((pts, w0))
    grow(S * 0.5, S * 0.995, rng.normal(0, 0.04), S * 0.72, 0)
    from PIL import ImageDraw
    dr = ImageDraw.Draw(can)
    for pts, w in twigs:
        for i in range(len(pts) - 1): dr.line([pts[i], pts[i + 1]], fill=(92, 74, 50, 255), width=max(2, round(w * (1.25 - i / len(pts)))))
    order = rng.permutation(len(jobs)); size = {'broad': 0.150, 'mango': 0.165, 'bamboo': 0.20}[kind] * S
    for j, k in enumerate(order):
        x, y, a, dp, u = jobs[k]; near = j / len(order); lf = leaves[rng.integers(len(leaves))]; L = size * rng.uniform(0.65, 1.1) * (0.75 if u == 1 else 1); w = max(3, int(L * lf.width / lf.height * rng.uniform(0.45, 1.05)))
        if kind == 'bamboo': a = a * 0.55 + (math.pi if math.sin(a) * 0 + rng.random() < 0.35 else math.pi * 0.5 * np.sign(math.sin(a) + 1e-3)) * 0.45
        im = lf.resize((w, int(L)), Image.LANCZOS); v = np.asarray(im).astype(np.float32); sh = 0.42 + 0.62 * near; half = np.where(np.arange(w)[None, :, None] < w / 2, 1.10, 0.90) ** rng.choice([-1, 1]); v[..., :3] *= sh * rng.uniform(0.85, 1.15) * half; v[..., 0] *= rng.uniform(0.85, 1.2)
        im = Image.fromarray(v.clip(0, 255).astype(np.uint8), 'RGBA'); base = Image.new('RGBA', (w + 4, 2 * int(L) + 4)); base.paste(im, (2, 0)); r = base.rotate(-math.degrees(a), expand=True, resample=Image.BICUBIC); can.alpha_composite(r, (0, 0)) if False else paste(can, r, x - r.width / 2, y - r.height / 2)
    return can
def paste(can, im, x, y):
    x, y = int(x), int(y); x0, y0 = max(0, -x), max(0, -y); x1, y1 = min(im.width, can.width - x), min(im.height, can.height - y)
    if x1 > x0 and y1 > y0: can.alpha_composite(im.crop((x0, y0, x1, y1)), (x + x0, y + y0))
if do('sprigs'):
    broad = pieces(cut('island_tree_02/textures/island_tree_02_leaves_diff_1k.jpg', 'island_tree_02/alpha.png'), 60)
    broad = [tidy(s) for s in broad if np.asarray(s)[..., 1][np.asarray(s)[..., 3] > 128].mean() > 60]
    sear = pieces(cut('searsia_lucida/textures/searsia_lucida_diff_1k.jpg', 'searsia_lucida/alpha.png'), 60)
    sear = [s for s in sear if 0.2 < s.width / s.height < 4 and np.mean(np.asarray(s)[..., 3] > 128) > 0.3 and max(s.size) < 330]
    sheet = rgb('shrub_02/textures/shrub_02_diff_2k.jpg').convert('RGBA'); long = []  # four long leaves, stood upright and cut to a clean lance shape
    for (x0, y0), (x1, y1), w in [((118, 157), (134, 408), 60), ((283, 163), (284, 418), 44), ((344, 207), (392, 405), 40), ((416, 187), (464, 405), 38)]:
        k = 4.096; ang = math.degrees(math.atan2(x1 - x0, y1 - y0)); cx, cy = (x0 + x1) / 2 * k, (y0 + y1) / 2 * k; L, W = int(math.hypot(x1 - x0, y1 - y0) * k), int(w * k)
        im = np.asarray(sheet.rotate(-ang, center=(cx, cy), resample=Image.BICUBIC).crop((int(cx - W / 2), int(cy - L / 2), int(cx - W / 2) + W, int(cy - L / 2) + L))).copy(); t = (np.arange(L) + .5) / L
        half = W / 2 * np.sin(np.pi * t ** 0.80) ** 0.85 * 0.90; im[..., 3] = (np.clip(half[:, None] - np.abs(np.arange(W)[None] - W / 2) + .5, 0, 1) * 255).astype(np.uint8); long.append(Image.fromarray(im, 'RGBA'))
    up = lambda s: s if s.height > s.width else s.rotate(90, expand=True)
    print('leaves', len(broad), len(sear), len(long))
    A = [tint(s, (112, 148, 50), 0.62, 1.12) for s in broad]; M = [tint(s, (74, 118, 44), 0.75, 1.05) for s in broad[:2] + long[:2]]; B = [tint(s, (134, 162, 66), 0.8, 1.08) for s in long]
    pal = cut('pachira_aquatica_01/textures/pachira_aquatica_01_leaves_diff_2k.jpg', 'pachira_aquatica_01/alpha.png').crop((0, 0, 1700, 2000)); hands = [h for h in pieces(pal, 3000)]; print('hands', [h.size for h in hands])
    C = 1024; at = Image.new('RGBA', (2 * C, 2 * C)); at.paste(sprig(C, A, 'broad'), (0, 0)); at.paste(sprig(C, M, 'mango'), (C, 0)); at.paste(sprig(C, B, 'bamboo'), (0, C))
    can = Image.new('RGBA', (C, C)); from PIL import ImageDraw; dr = ImageDraw.Draw(can); H = [tint(h, (96, 140, 48), 0.6, 1.25) for h in hands]
    tips = [(0.5 + 0.36 * math.sin(a) * r, 0.50 - 0.36 * math.cos(a) * r) for a, r in [(k / 9 * 6.283 + rng.normal(0, .15), rng.uniform(.55, .85)) for k in range(9)] + [(k / 5 * 6.283, .3) for k in range(5)]]
    for x, y in tips: dr.line([(C * 0.5, C * 0.995), (C * (0.5 + (x - 0.5) * 0.3), C * 0.66), (x * C, y * C)], fill=(96, 104, 56, 255), width=5)
    for j, (x, y) in enumerate(tips):
        h = H[rng.integers(len(H))]; k = C * rng.uniform(0.27, 0.33) / max(h.size); v = np.asarray(h.resize((int(h.width * k), int(h.height * k)), Image.LANCZOS)).astype(np.float32); v[..., :3] *= 0.55 + 0.6 * j / len(tips); im = Image.fromarray(v.clip(0, 255).astype(np.uint8), 'RGBA').rotate(rng.uniform(0, 360), expand=True, resample=Image.BICUBIC); paste(can, im, x * C - im.width / 2, y * C - im.height / 2)
    edge = np.asarray(can).copy(); edge[:6, :, 3] = 0; edge[:, :6, 3] = 0; edge[:, -6:, 3] = 0; can = Image.fromarray(edge, 'RGBA')
    at.paste(can, (C, C)); bleed(at).save(f'{OUT}/sprigs.webp', quality=84, method=6)
    # a coconut frond, its leaflets cut from the long scanned leaves; u runs from the stem to the tip
    w, h = 2048, 512; can = Image.new('RGBA', (w, h)); P = [tint(s, (122, 150, 58), 0.8, 1.05) for s in long]
    for i in range(96):
        u = i / 96; x = 30 + u * (w - 150); L = h * 0.62 * math.sin(math.pi * min(1, 0.17 + u * 0.80)) ** 0.8 * rng.uniform(0.9, 1.05)
        for s in (-1, 1):
            lf = P[rng.integers(len(P))]; im = lf.resize((17, max(8, int(L))), Image.LANCZOS); v = np.asarray(im).astype(np.float32); v[..., :3] *= rng.uniform(0.62, 1.15); im = Image.fromarray(v.clip(0, 255).astype(np.uint8), 'RGBA'); base = Image.new('RGBA', (21, 2 * im.height)); base.paste(im, (2, 0)); r = base.rotate(-(90 - s * rng.uniform(44, 58) * (1 - 0.35 * u)), expand=True, resample=Image.BICUBIC); paste(can, r, x - r.width / 2, h / 2 - r.height / 2)
    dr = ImageDraw.Draw(can); dr.polygon([(0, h / 2 - 9), (w - 60, h / 2 - 2), (w - 60, h / 2 + 2), (0, h / 2 + 9)], fill=(150, 146, 78, 255)); bleed(can).save(f'{OUT}/frond.webp', quality=84, method=6)

# ---------------------------------------------------------------- plain textures
def save(p, name, size=1024, q=80): rgb(p).resize((size, size), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=q, method=6)
if do('ground'):
    for a, b in [('forest_leaves_03', 'litter'), ('leafy_grass', 'leafy'), ('brown_mud_leaves_01', 'mud'), ('coast_sand_04', 'sand'), ('rock_pitted_mossy', 'rock'), ('ganges_river_pebbles', 'pebbles'), ('japanese_camphor_bark', 'bark'), ('palm_bark', 'palmbark'), ('red_laterite_soil_stones', 'laterite')]:
        save(f'tex/{a}_Diffuse.jpg', b)
        if b in ('rock', 'bark', 'sand', 'litter', 'laterite'): save(f'tex/{a}_nor_gl.jpg', b + '_n', q=88)
if do('ripple'):  # a tiling patch of wind ripples: random waves with a real sea-like spread of lengths
    N = 512; k = np.fft.fftfreq(N, 1 / N); kx, ky = np.meshgrid(k, k); K = np.hypot(kx, ky); K[0, 0] = 1; th = np.arctan2(ky, kx)
    amp = K ** -2.1 * np.exp(-(3.0 / K) ** 2) * np.exp(-(K / 95) ** 2) * (0.25 + np.cos(th - 1.1) ** 2); H = np.fft.ifft2(amp * np.exp(2j * np.pi * rng.random((N, N)))).real; H = H / H.std()
    gx, gy = (np.roll(H, -1, 1) - np.roll(H, 1, 1)), (np.roll(H, -1, 0) - np.roll(H, 1, 0)); s = 0.30 / np.sqrt(gx.var() + gy.var()); Image.fromarray((np.dstack([gx * s * .5 + .5, gy * s * .5 + .5, H * .14 + .5]).clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/ripple.png')

# ---------------------------------------------------------------- models: fewer triangles, one packed file
def simplify(m, cell, leafy=False, keep=1.0, grow=1.0):
    P, N, U, I = m['pos'], m['nor'], m['uv'], m['idx']
    par = np.arange(len(P))  # connected pieces, joined through shared vertices
    while True:
        lo = np.minimum.reduce([par[I[:, 0]], par[I[:, 1]], par[I[:, 2]]]); q = par.copy()
        for c in range(3): np.minimum.at(q, I[:, c], lo)
        q = q[q]
        if (q == par).all(): break
        par = q
    if leafy and keep < 1:
        ids = np.unique(par); on = rng.random(len(ids)) < keep; ok = np.zeros(len(P), bool); ok[ids] = on; mask = ok[par]; I = I[mask[I[:, 0]]]
        cen = np.zeros((len(P), 3)); cnt = np.bincount(par, minlength=len(P))[:, None]
        for a in range(3): cen[:, a] = np.bincount(par, P[:, a], len(P))
        c = (cen / np.maximum(cnt, 1))[par]; P = (c + (P - c) * grow).astype(np.float32)
    g = np.floor((P - P.min(0)) / cell).astype(np.int64); key = g[:, 0] * 73856093 ^ g[:, 1] * 19349663 ^ g[:, 2] * 83492791
    if leafy: key = key ^ (par * 2654435761)
    _, pi = np.unique(key, return_inverse=True); n = pi.max() + 1; cnt = np.bincount(pi, minlength=n)
    avg = lambda A, i, k, c: np.stack([np.bincount(i, A[:, a], k) / c for a in range(A.shape[1])], 1)
    pc = avg(P, pi, n, cnt); _, vi = np.unique(np.stack([pi, par], 1), axis=0, return_inverse=True); vi = vi.reshape(-1); k = vi.max() + 1; vc = np.bincount(vi, minlength=k)
    v2p = np.zeros(k, int); v2p[vi] = pi; T = vi[I]; Q = v2p[T]; T = T[(Q[:, 0] != Q[:, 1]) & (Q[:, 1] != Q[:, 2]) & (Q[:, 0] != Q[:, 2])]
    T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]; used = np.unique(T); re = np.zeros(k, int); re[used] = np.arange(len(used))
    nn = avg(N, vi, k, vc)[used]; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6); return dict(pos=pc[v2p[used]], nor=nn, uv=avg(U, vi, k, vc)[used], idx=re[T])
def fit(m, tris, **k):  # find the cell size that gives about this many triangles
    lo, hi = 1e-4, float(np.ptp(m['pos'], 0).max()) / 3; best = None
    for _ in range(13):
        c = math.sqrt(lo * hi); best = simplify(m, c, **k)
        if len(best['idx']) > tris: lo = c
        else: hi = c
    return best
if do('models'):
    man, blob = {}, bytearray()
    def put(name, m, ground=True):
        p = m['pos'].copy(); c = (p.min(0) + p.max(0)) / 2; c[1] = 0 if ground else c[1]; p -= c; s = float(np.abs(p).max()); e = {'v': len(p), 'i': int(m['idx'].size), 's': s, 'at': len(blob)}
        for a in ((p / s * 32767).round().astype('<i2'), ):
            blob.extend(np.pad(a, ((0, 0), (0, 1))).astype('<i2').tobytes())
        blob.extend(np.pad((m['nor'] * 127).round().astype('i1'), ((0, 0), (0, 1))).tobytes()); blob.extend((m['uv'].clip(0, 1) * 65535).round().astype('<u2').tobytes()); blob.extend(m['idx'].astype('<u4').tobytes()); man[name] = e; print(name, e['v'], e['i'] // 3, 'size', np.ptp(p, 0).round(2))
    G = lambda i: load(f'{RAW}/{i}/{i}.gltf')
    for i, m in enumerate(G('rock_moss_set_01')): put(f'rock{i}', fit(m, 1500), False)
    for i, m in enumerate(G('rock_face_01') + G('rock_face_02')): put(f'cliff{i}', fit(m, 4200), False)
    put('driftwood', fit(G('dead_tree_trunk_02')[0], 5200), False); put('roots', fit(G('root_cluster_01')[0], 7000), False)
    F = {m['node']: m for m in G('fern_02')}; put('fern0', F['fern_02_a']); put('fern1', F['fern_02_b'] if False else F['fern_02_d'])
    for i, m in enumerate(G('shrub_02')[:3]): put(f'shrub{i}', fit(m, 1900, leafy=True, keep=0.6, grow=1.35))
    for i, m in enumerate(G('anthurium_botany_01')[:2]): put(f'broadleaf{i}', fit(m, 1500, leafy=True))
    for i, m in enumerate(G('calathea_orbifolia_01')[:2]): put(f'calathea{i}', fit(m, 900, leafy=True))
    X = {m['node']: m for m in G('grass_medium_01')}
    for i, k in enumerate(['tall_a', 'tall_b', 'mid_a', 'tall_c']): put(f'grass{i}', fit(X[f'grass_medium_01_{k}_LOD0'], 420, leafy=True))
    open(f'{OUT}/models.bin', 'wb').write(blob); json.dump(man, open(f'{OUT}/models.json', 'w'))
if do('skins'):
    for i in ('fern_02', 'shrub_02', 'anthurium_botany_01', 'calathea_orbifolia_01', 'grass_medium_01'):
        k = '2k' if i == 'shrub_02' else '1k'; im = np.asarray(cut(f'{i}/textures/{i}_diff_{k}.jpg', f'{i}/alpha.png', 1024)).astype(np.float32)
        if i.startswith('grass'): im[..., 3] *= np.clip((im[..., :3].max(-1) - 26) / 24, 0, 1)
        if i.startswith('shrub'): im[..., :3] = im[..., :3] * .35 + np.array([92, 122, 52]) * (im[..., :3].mean(-1, keepdims=True) / 95) * .65
        bleed(Image.fromarray(im.clip(0, 255).astype(np.uint8), 'RGBA')).save(f'{OUT}/{i.split("_")[0]}.webp', quality=82, method=6)
    for i, n, k in [('rock_moss_set_01', 'rocks', '2k'), ('rock_face_01', 'cliff0', '1k'), ('rock_face_02', 'cliff1', '1k'), ('dead_tree_trunk_02', 'driftwood', '1k'), ('root_cluster_01', 'roots', '1k')]:
        z = 2048 if k == '2k' else 1024; save(f'{i}/textures/{i}_diff_{k}.jpg', n, z); save(f'{i}/textures/{i}_nor_gl_{k}.jpg', n + '_n', z, 86)
