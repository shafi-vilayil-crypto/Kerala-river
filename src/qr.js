// A small QR code maker: bytes, error level M, versions 1 to 6. Enough for a web address of up to 106 letters.
const PLAN = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]]; // data bytes, repair bytes for each block, blocks
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function repair(data, n) { // the remainder after dividing by the generator polynomial
  let g = [1]; for (let i = 0; i < n; i++) { const q = Array(g.length + 1).fill(0); g.forEach((c, j) => { q[j] ^= c; q[j + 1] ^= mul(c, EXP[i]); }); g = q; }
  const r = Array(n).fill(0); for (const d of data) { const f = d ^ r.shift(); r.push(0); for (let i = 0; i < n; i++) r[i] ^= mul(g[i + 1], f); } return r;
}
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];

// returns rows of 0 and 1
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)], v = PLAN.findIndex((p) => p && p[0] >= bytes.length + 2); if (v < 0) throw new Error('too long for a QR code');
  const [size, fix, parts] = PLAN[v], bits = [], put = (n, l) => { for (let i = l - 1; i >= 0; i--) bits.push((n >> i) & 1); }; put(4, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8)); put(0, Math.min(4, size * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < size; i++) data.push(i % 2 ? 17 : 236);
  const each = size / parts, blocks = Array.from({ length: parts }, (_, i) => data.slice(i * each, (i + 1) * each)), fixes = blocks.map((b) => repair(b, fix)), all = []; for (let i = 0; i < each; i++) for (const b of blocks) all.push(b[i]); for (let i = 0; i < fix; i++) for (const b of fixes) all.push(b[i]);

  const N = 17 + 4 * v, m = Array.from({ length: N }, () => Array(N).fill(0)), kept = Array.from({ length: N }, () => Array(N).fill(false)), set = (x, y, on) => { if (x < 0 || y < 0 || x >= N || y >= N) return; m[y][x] = on ? 1 : 0; kept[y][x] = true; };
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  for (let i = 8; i < N - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(N - 7 + dx, N - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const label = (k) => { let r = k; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const f = ((k << 10) | r) ^ 0x5412, b = (i) => (f >> i) & 1; // level M is 00
    for (let i = 0; i < 6; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) set(N - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, b(i)); set(8, N - 8, 1); };
  label(0); let n = 0; for (let x = N - 1; x > 0; x -= 2) { if (x === 6) x = 5; for (let i = 0; i < N; i++) for (const c of [x, x - 1]) { const y = ((x + 1) & 2) === 0 ? N - 1 - i : i; if (kept[y][c]) continue; m[y][c] = n < all.length * 8 ? (all[n >> 3] >> (7 - (n & 7))) & 1 : 0; n++; } }
  const cost = () => { let s = 0, dark = 0; for (const at of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < N; a++) { let run = 0, last = -1, line = ''; for (let b = 0; b < N; b++) { const q = at(a, b); line += q; if (q === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { run = 1; last = q; } } for (const p of ['10111010000', '00001011101']) for (let i = line.indexOf(p); i >= 0; i = line.indexOf(p, i + 1)) s += 40; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) s += 3; } return s + Math.floor(Math.abs(dark * 20 - N * N * 10) / (N * N)) * 10; };
  const flip = (k) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!kept[y][x] && MASKS[k](x, y) === 0) m[y][x] ^= 1; };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { label(k); flip(k); const c = cost(); if (c < low) { low = c; best = k; } flip(k); } label(best); flip(best); return m;
}
export function qrSvg(text) { const m = qr(text), N = m.length + 8, NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); let d = ''; m.forEach((r, y) => r.forEach((q, x) => { if (q) d += `M${x + 4} ${y + 4}h1v1h-1z`; })); s.setAttribute('viewBox', `0 0 ${N} ${N}`); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('role', 'img'); p.setAttribute('d', d); p.setAttribute('fill', '#000'); s.append(p); return s; }
