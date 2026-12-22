// The realistic Evermore: a 3D valley rendered with soft shadows, sky light, lake reflections and lamplight.
// The camera never moves, so each kind of light is rendered once from many slightly different samples, averaged and kept.
// app.js then only mixes those layers for the time of day, which is cheap. Units: metres, x right, y up, z towards us.
"use strict";
const Real = (() => {
  const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => V.mul(a, 1 / (Math.hypot(...a) || 1)) };
  const mat = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const lookAt = (e, t, up) => { const z = V.norm(V.sub(e, t)), x = V.norm(V.cross(up, z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); };
  const persp = (ty, asp, n, f) => new Float32Array([1 / (ty * asp), 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  const ortho = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
  const lerp = (a, b, t) => a + (b - a) * t, sat = v => Math.min(1, Math.max(0, v)), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------- The land ---------- */
  const EYE = [0, 73, 385], PITCH = -2.9 * Math.PI / 180, LAKE = { x: -84, z: 10, rx: 37, rz: 18, y: .15 }, HILL = { x: 40, z: -22 };
  const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b); };
  const fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2 + 7.3; x = t; a *= .5; } return s; };
  const ridge = (x, y, o) => { let s = 0, a = .55, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(2 * noise(x, y) - 1); n *= n * w; w = sat(n * 1.7); s += n * a; const t = x * 1.65 + y * 1.1; y = y * 1.65 - x * 1.1 + 3.1; x = t; a *= .48; } return s; };
  const lakeR = (x, z) => { const a = Math.atan2(z - LAKE.z, x - LAKE.x); return Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) / (1 + .1 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 7)); };
  const roadZ = x => 48 + 5 * Math.sin(x / 38);
  function ground(x, z) {
    let y = 1.3 + 1.6 * fbm(x / 45 + 9, z / 45, 3);
    const far = Math.max(0, -126 - z + 14 * Math.sin(x / 70) + 8 * Math.sin(x / 23)), near = Math.max(0, z - 116 + 8 * Math.sin(x / 40 + 2));
    if (far) y += 24 * (1 - Math.exp(-far * far / 60000)) + smooth(0, 160, far) * 34 * fbm(x / 120, z / 120, 4) * (1 + .5 * Math.sin(x / 210 + 1));
    if (z < -520) { const k = smooth(-520, -1900, z); y += k * (50 + 350 * ridge(x / 900 + 4.2, z / 900 + 1.7, 7) * (1 - .3 * Math.exp(-(((x - 60) / 420) ** 2)))); }
    if (near) y += 42 * (1 - Math.exp(-near * near / 26000)) + smooth(0, 60, near) * 6 * (fbm(x / 40, z / 40, 3) - .4);
    const d = Math.hypot(x - HILL.x, (z - HILL.z) * 1.08), a = Math.atan2(z - HILL.z, x - HILL.x); y += 43 * Math.exp(-((d / (64 + 4 * Math.sin(a * 3) + 3 * Math.sin(a * 5 + 1))) ** 3)) * (1 + .05 * (noise(x / 9, z / 9) - .5));
    const l = lakeR(x, z); if (l < 1.5) y = lerp(-3.5 + 3.4 * Math.min(1, l * l), y, smooth(.92, 1.5, l));
    return y;
  }
  const spiral = Array.from({ length: 70 }, (_, i) => { const t = i / 69, a = .95 * Math.sin(t * 5.4) * (1 - t * .35), r = lerp(76, 15, t); return [HILL.x + Math.sin(a) * r, HILL.z + Math.cos(a) * r]; });
  const roadD = (x, z) => { let d = Math.abs(z - roadZ(x)) - .6; if (Math.abs(x - HILL.x) < 90 && Math.abs(z - HILL.z) < 90) for (const p of spiral) d = Math.min(d, Math.hypot(x - p[0], z - p[1])); return d; };
  const FIELDS = [[-58, -72, 20, 10, .2], [-118, -34, 13, 10, -.1], [128, 4, 11, 12, .1], [104, 76, 17, 9, -.1], [-62, 90, 17, 7, .1], [8, -106, 26, 8, .05], [-10, 78, 9, 9, 0]];
  const inField = (x, z, m = 0) => FIELDS.some(f => { const c = Math.cos(f[4]), s = Math.sin(f[4]), a = x - f[0], b = z - f[1]; return Math.abs(a * c + b * s) < f[2] + m && Math.abs(b * c - a * s) < f[3] + m; });
  const fenceX = (side, z) => side * lerp(182, 126, (z + 132) / 240);

  /* ---------- Mesh building ---------- */
  const PLASTER = 1, WOOD = 2, TILE = 3, STONE = 4, PINE = 5, LEAF = 6, WINDOW = 7, WATER = 8, FLAT = 9;
  class Mesh {
    constructor() { this.f = new Float32Array(3e5); this.n = 0; this.at(0, 0, 0, 0); this.cut = Infinity; }
    at(x, y, z, r) { this.o = [x, y, z]; this.c = Math.cos(r); this.s = Math.sin(r); }
    p(a) { return [this.o[0] + a[0] * this.c + a[2] * this.s, this.o[1] + Math.min(a[1], this.cut), this.o[2] - a[0] * this.s + a[2] * this.c]; }
    raw(p, n, c, m) { if (this.n + 10 > this.f.length) { const b = new Float32Array(this.f.length * 2); b.set(this.f); this.f = b; } const f = this.f; let i = this.n; f[i] = p[0]; f[i + 1] = p[1]; f[i + 2] = p[2]; f[i + 3] = n[0]; f[i + 4] = n[1]; f[i + 5] = n[2]; f[i + 6] = c[0]; f[i + 7] = c[1]; f[i + 8] = c[2]; f[i + 9] = m; this.n += 10; }
    tri(a, b, c, col, m, n) { if (Math.min(a[1], b[1], c[1]) >= this.cut) return; n = n || V.norm(V.cross(V.sub(b, a), V.sub(c, a))); const w = [n[0] * this.c + n[2] * this.s, n[1], -n[0] * this.s + n[2] * this.c]; this.raw(this.p(a), w, col, m); this.raw(this.p(b), w, col, m); this.raw(this.p(c), w, col, m); }
    quad(a, b, c, d, col, m, n) { this.tri(a, b, c, col, m, n); this.tri(a, c, d, col, m, n); }
    box(x, y, z, w, h, d, col, m) { const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h; if (y >= this.cut) return; this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], col, m, [0, 0, 1]); this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], col, m, [0, 0, -1]); this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], col, m, [1, 0, 0]); this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], col, m, [-1, 0, 0]); const T = Math.min(t, this.cut) - 1e-4; this.quad([a, T, f], [b, T, f], [b, T, e], [a, T, e], col, m, [0, 1, 0]); }
    cyl(x, y, z, r0, r1, h, k, col, m, cap = true) { for (let i = 0; i < k; i++) { const a = i / k * 2 * Math.PI, b = (i + 1) / k * 2 * Math.PI, g = (a + b) / 2, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)], n = V.norm([Math.cos(g), (r0 - r1) / h, Math.sin(g)]), T = y + h; this.quad([x + A[0] * r0, y, z + A[1] * r0], [x + B[0] * r0, y, z + B[1] * r0], [x + B[0] * r1, T, z + B[1] * r1], [x + A[0] * r1, T, z + A[1] * r1], col, m, n); if (cap && r1 > .01) { const Q = Math.min(T, this.cut) - 1e-4; this.tri([x, Q, z], [x + A[0] * r1, Q, z + A[1] * r1], [x + B[0] * r1, Q, z + B[1] * r1], col, m, [0, 1, 0]); } } }
    beam(a, b, t, col, m = WOOD) { const d = V.norm(V.sub(b, a)), u = V.norm(V.cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = V.cross(d, u), k = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(q => V.add(V.mul(u, q[0] * t / 2), V.mul(v, q[1] * t / 2))); for (let i = 0; i < 4; i++) { const p = k[i], q = k[(i + 1) % 4]; this.quad(V.add(a, p), V.add(a, q), V.add(b, q), V.add(b, p), col, m, V.norm(V.add(p, q))); } }
    // Gabled roof with its ridge along x, thick eaves and filled gable ends
    roof(x, y, z, w, d, h, o, col, wall, wm = PLASTER) { const a = x - w / 2 - o, b = x + w / 2 + o, k = o * h / (d / 2), E = d / 2 + o, t = .32; for (const s of [1, -1]) { const n = V.norm([0, d / 2, s * h]), e = [y - k, z + s * E], r = [y + h, z]; this.quad([a, e[0] + t, e[1]], [b, e[0] + t, e[1]], [b, r[0] + t, r[1]], [a, r[0] + t, r[1]], col, TILE, n); this.quad([a, e[0], e[1]], [b, e[0], e[1]], [b, r[0], r[1]], [a, r[0], r[1]], [70, 52, 40], WOOD, V.mul(n, -1)); this.quad([a, e[0], e[1]], [b, e[0], e[1]], [b, e[0] + t, e[1]], [a, e[0] + t, e[1]], [84, 62, 46], WOOD, [0, 0, s]); for (const q of [a, b]) this.quad([q, e[0], e[1]], [q, r[0], r[1]], [q, r[0] + t, r[1]], [q, e[0] + t, e[1]], [84, 62, 46], WOOD, [q === a ? -1 : 1, 0, 0]); } for (const s of [-1, 1]) this.tri([x + s * w / 2, y, z - d / 2], [x + s * w / 2, y, z + d / 2], [x + s * w / 2, y + h, z], wall, wm, [s, 0, 0]); }
    data() { return this.f.subarray(0, this.n); }
  }

  /* ---------- Buildings. Each is drawn around its own origin, facing +z ---------- */
  function buildTown(town, r) {
    const m = new Mesh(), lamps = [], smokes = [], beacons = [], spots = [];
    const pick = a => a[Math.floor(r() * a.length)], TIMBER = [82, 60, 44];
    const roofs = [[124, 78, 62], [112, 68, 56], [130, 88, 68], [102, 74, 64], [88, 82, 80], [108, 86, 70], [94, 72, 62]], walls = [[204, 192, 168], [192, 178, 150], [208, 199, 180], [184, 166, 138], [196, 186, 172]];
    const lamp = (x, y, z, k, power = 1) => { if (y < m.cut) lamps.push({ p: m.p([x, y, z]), k, power }); };
    const smoke = (x, y, z) => { if (m.cut > 1e3) smokes.push({ p: m.p([x, y, z]), t: r() * 9 }); };
    // side: 0 front, 1 right, 2 back, 3 left; u along the wall, dist from the middle
    const win = (side, u, y, dist, w = .95, h = 1.25, shutters = true) => {
      const k = r(), n = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][side], t = [n[2], 0, -n[0]], P = (a, b, c) => [n[0] * (dist + c) + t[0] * (u + a), b, n[2] * (dist + c) + t[2] * (u + a)];
      m.quad(P(-w / 2, y, .07), P(w / 2, y, .07), P(w / 2, y + h, .07), P(-w / 2, y + h, .07), [k * 255, 0, 0], WINDOW, n);
      const bar = (a0, b0, a1, b1, c = .1) => m.quad(P(a0, b0, c), P(a1, b0, c), P(a1, b1, c), P(a0, b1, c), TIMBER, WOOD, n), q = .13;
      bar(-w / 2 - q, y - q, w / 2 + q, y); bar(-w / 2 - q, y + h, w / 2 + q, y + h + q); bar(-w / 2 - q, y, -w / 2, y + h); bar(w / 2, y, w / 2 + q, y + h); bar(-.045, y, .045, y + h); bar(-w / 2, y + h * .55, w / 2, y + h * .55 + .08);
      if (shutters) { const c = pick([[92, 104, 84], [112, 72, 52], [84, 96, 110]]); for (const s of [-1, 1]) m.quad(P(s * (w / 2 + .15), y, .09), P(s * (w / 2 + .62), y, .16), P(s * (w / 2 + .62), y + h, .16), P(s * (w / 2 + .15), y + h, .09), c, WOOD, n); }
      if (side === 0 ? r() < .55 : side !== 2 && r() < .16) lamp(...P(0, y + h * .4, 1.1), k, 1.8); return k;
    };
    const door = (u, y, dist, w = 1.15, h = 2.1) => { m.box(u, y, dist, w + .3, h + .2, .14, TIMBER, WOOD); m.box(u, y, dist + .05, w, h, .14, [106, 74, 50], WOOD); m.box(u, y - .35, dist + .5, w + .6, .35, .9, [150, 146, 140], STONE); };
    const base = (x, z, rot, w, d) => { let lo = 1e9, hi = -1e9; const c = Math.cos(rot), s = Math.sin(rot); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const g = ground(x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c); lo = Math.min(lo, g); hi = Math.max(hi, g); } const y = lerp(lo, hi, .7); m.at(x, y, z, rot); return lo - y - .4; };
    const plinth = (w, d, lo, h = .55) => m.box(0, lo, 0, w + .3, h - lo, d + .3, [152, 146, 138], STONE);
    const chimney = (x, z, y, h) => { m.box(x, y, z, .95, h, .95, [138, 112, 96], STONE); m.box(x, y + h, z, 1.2, .25, 1.2, [120, 100, 88], STONE); smoke(x, y + h + .4, z); };
    const frame = (w, d, y0, y1, diag) => { const e = .13, b = (x, y, z, W, H, D) => m.box(x, y, z, W, H, D, TIMBER, WOOD); for (const s of [-1, 1]) { for (const t of [-1, 1]) b(s * w / 2, y0, t * d / 2, .3, y1 - y0, .3); b(0, y0, s * d / 2, w, .24, e * 2); b(0, y1 - .26, s * d / 2, w, .26, e * 2); b(s * w / 2, y0, 0, e * 2, .24, d); b(s * w / 2, y1 - .26, 0, e * 2, .26, d); if (w > 7) b(0, y0, s * d / 2, .22, y1 - y0, e * 2); } if (diag) for (const s of [-1, 1]) m.beam([s * (w / 2 - .1), y0 + .2, d / 2 + .06], [s * (w / 2 - 1.1), y1 - .2, d / 2 + .06], .2, TIMBER); };
    function house(x, z, rot, big) {
      const w = 6.2 + r() * 2.8 + big, d = 5 + r() * 1.4 + big * .5, two = r() < .5 + big, h1 = 2.7 + r() * .3, wall = pick(walls), tile = pick(roofs), lo = base(x, z, rot, w, d), stoneLow = two && r() < .4;
      plinth(w, d, lo); m.box(0, 0, 0, w, h1, d, stoneLow ? [172, 164, 152] : wall, stoneLow ? STONE : PLASTER); if (!stoneLow) frame(w, d, .5, h1, r() < .5);
      let W = w, D = d, H = h1; if (two) { W = w + .6; D = d + .6; H = h1 + 2.5; m.box(0, h1, 0, W, 2.5, D, wall, PLASTER); frame(W, D, h1, H, r() < .7); }
      const rh = D * (.62 + r() * .16), turned = r() < .42;
      if (turned) { const o = m.o, c = m.c, s = m.s; m.at(...o, rot + Math.PI / 2); m.roof(0, H, 0, D, W, W * .6, .5, tile, wall); m.o = o; m.c = c; m.s = s; win(0, 0, H + W * .14, D / 2, .8, 1, false); m.beam([-W / 2, H + .02, D / 2 + .05], [0, H + W * .6, D / 2 + .05], .22, TIMBER); m.beam([W / 2, H + .02, D / 2 + .05], [0, H + W * .6, D / 2 + .05], .22, TIMBER); }
      else { m.roof(0, H, 0, W, D, rh, .5, tile, wall); if (r() < .35) { m.box(0, H + .3, D * .27, 1.5, 1.5, 1.6, wall, PLASTER); const o = m.o, c = m.c, s = m.s; win(0, 0, H + .55, D * .27 + .8, .8, .9, false); m.o = m.p([0, H + 1.8, D * .27 - .5]); m.c = Math.cos(rot + Math.PI / 2); m.s = Math.sin(rot + Math.PI / 2); m.roof(0, 0, 0, 2.6, 1.5, .9, .2, tile, wall); m.o = o; m.c = c; m.s = s; } }
      const du = (r() - .5) * w * .3; door(du, .35, d / 2); for (const u of [-w * .33, w * .33]) if (Math.abs(u - du) > 1.5) win(0, u, 1.15, d / 2); win(1, 0, 1.15, w / 2); win(3, 0, 1.15, w / 2);
      if (two) { for (const u of [-W * .3, 0, W * .3]) if (r() < .85) win(0, u, h1 + .7, D / 2); win(1, 0, h1 + .7, W / 2); win(3, 0, h1 + .7, W / 2); }
      if (r() < .75) chimney(W * (r() < .5 ? -.28 : .28), turned ? -D * .15 : -D * .12, H + .3, (turned ? W * .6 : rh) * .9 + .7);
      if (r() < .4) m.box(w / 2 + .8, lo, -d * .1, 1.1, 1.3 - lo, 1.8, [112, 84, 58], WOOD);
      if (r() < .3) m.cyl(-w / 2 - .7, lo, d * .3, .42, .4, 1.1 - lo, 8, [104, 76, 50], WOOD);
    }
    const GREY = [164, 158, 150], teeth = (R, y, z0, x0, n, col) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; const o = m.p([x0 + Math.cos(a) * R, y, z0 + Math.sin(a) * R]); const s = [m.o, m.c, m.s], cut = m.cut; if (y < cut) { m.cut = Math.min(1.15, cut - y); m.o = o; const rot = Math.atan2(s[2], s[1]) - a; m.c = Math.cos(rot); m.s = Math.sin(rot); m.box(0, 0, 0, .7, 1.15, 2 * Math.PI * R / n * .58, col, STONE); } [m.o, m.c, m.s] = s; m.cut = cut; } };
    const wallTeeth = (x0, x1, z, y, col) => { const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 1.7)); for (let i = 0; i < n; i++) m.box(lerp(x0, x1, (i + .5) / n), y, z, .95, 1.05, .7, col, STONE); };
    const roundTower = (x, z, R, h, lo, col = GREY) => { m.cyl(x, lo, z, R * 1.08, R, h - lo, 18, col, STONE); m.cyl(x, h, z, R, R * 1.18, .9, 18, col, STONE); m.cyl(x, h + .9, z, R * 1.18, R * 1.18, .5, 18, col, STONE); teeth(R * 1.08, h + 1.4, z, x, 11, col); };
    const flag = (x, y, z, c) => { if (y > m.cut) return; m.beam([x, y, z], [x, y + 6, z], .14, [90, 74, 60]); for (let i = 0; i < 6; i++) { const f = q => [x + .1 + q * .5, y + 5.9 - q * .05, z + .28 * Math.sin(q * 1.3)], a = f(i), b = f(i + 1); m.quad([a[0], a[1] - 1.7, a[2]], [b[0], b[1] - 1.7, b[2]], b, a, c, FLAT, V.norm([-.2 * Math.cos(i * 1.3), .1, 1])); } };
    const slit = (x, y, z, k = r()) => { m.box(x, y, z, .75, 1.7, .12, [k * 255, 0, 0], WINDOW); lamp(x, y + .8, z + 1.3, k); };
    const B = {
      keep: { w: 40, d: 34, h: 22, d3(lo) { // the fort: curtain wall, corner towers, gatehouse and an inner keep
        for (const [a, b] of [[-15, 10], [15, 10]]) m.box(a * .62, lo, b, 14, 7 - lo, 2, GREY, STONE), wallTeeth(a * .62 - 6.5, a * .62 + 6.5, b + .6, 7, GREY); m.box(0, lo, -13, 32, 7.5 - lo, 2, GREY, STONE); for (const s of [-1, 1]) m.box(s * 16, lo, -1.5, 2, 7 - lo, 23, GREY, STONE);
        for (const [x, z, h] of [[-16, 10, 11], [16, 10, 11], [-16, -13, 12], [16, -13, 12]]) { roundTower(x, z, 3, h, lo); if (z > 0) slit(x, 6.5, z + 2.95); } for (const s of [-1, 1]) { roundTower(s * 3.4, 11, 2.1, 9.5, lo); slit(s * 3.4, 5.6, 13.05, 0); } m.box(0, lo, 10.6, 5, 8 - lo, 3, GREY, STONE); m.box(0, lo, 12.1, 3, 3.9 - lo, .3, [72, 50, 34], WOOD); wallTeeth(-2, 2, 11.7, 8, GREY);
        m.box(0, lo, -4, 14, 16 - lo, 11, [172, 165, 156], STONE); wallTeeth(-6.6, 6.6, 1.2, 16, GREY); wallTeeth(-6.6, 6.6, -9.2, 16, GREY); for (const s of [-1, 1]) for (let z = -8; z < 1; z += 1.8) m.box(s * 6.7, 16, z, .7, 1.05, .95, GREY, STONE); m.roof(0, 16, -4, 11, 8, 4.6, .2, [98, 88, 90], GREY, STONE); for (const x of [-4.4, -1.5, 1.5, 4.4]) { slit(x, 11.2, 1.55); if (Math.abs(x) > 2) slit(x, 7.9, 1.55); } flag(-16, 12, 10, [112, 34, 40]); flag(5, 17, 0, [74, 54, 104]); } },
      tower: { w: 13, d: 13, h: 40, d3(lo) { const c = [158, 152, 162], sl = [74, 66, 112]; m.cyl(0, lo, 0, 5.4, 4.5, 3 - lo, 20, [140, 134, 142], STONE); m.cyl(0, 3, 0, 4.3, 3.5, 22, 20, c, STONE); m.cyl(0, 25, 0, 3.5, 5, 2, 20, c, STONE); m.cyl(0, 27, 0, 5, 5, 4.2, 20, [172, 166, 176], STONE); m.cyl(0, 30.8, 0, 5.9, .15, 11, 20, sl, TILE); m.cyl(5, lo, 1.2, 2.2, 2, 13 - lo, 14, c, STONE); m.cyl(5, 12.8, 1.2, 2.7, .1, 5.4, 14, sl, TILE); m.cyl(-3.4, 14, 1.5, .5, 1.7, 1.8, 12, c, STONE); m.cyl(-3.4, 15.8, 1.5, 1.7, 1.7, 3.4, 12, c, STONE); m.cyl(-3.4, 19, 1.5, 2.1, .1, 4, 12, sl, TILE);
        for (const y of [6.5, 12, 19.5]) slit(.4 - y * .03, y, 4.35 - y * .038); for (const a of [-.9, -.3, .3, .9]) { const k = r() * .6; const q = m.o, cc = m.c, s = m.s, rot = Math.atan2(s, cc) + a; m.c = Math.cos(rot); m.s = Math.sin(rot); m.box(0, 28, 4.97, 1, 2, .16, [k * 255, 0, 0], WINDOW); lamp(0, 29, 6.2, k); m.o = q; m.c = cc; m.s = s; } slit(5.2, 7.5, 3.3); slit(-3.5, 16.5, 3.15); door(0, 0, 4.75, 1.8, 3); if (m.cut > 1e3) { beacons.push({ p: m.p([0, 45, 0]) }); lamps.push({ p: m.p([0, 45, 0]), k: 0, power: -7 }); } } },
      temple: { w: 20, d: 12, h: 24, d3(lo) { const c = [214, 206, 190], sl = [92, 104, 112]; plinth(19, 10, lo); m.box(2.5, 0, 0, 14, 7, 8.5, c, STONE); m.roof(2.5, 7, 0, 14, 8.5, 6, .5, sl, c, STONE); m.box(-6.5, 0, 0, 5.4, 15, 5.4, c, STONE); m.box(-6.5, 15, 0, 6, .5, 6, c, STONE); m.cyl(-6.5, 15.5, 0, 4, .1, 9.5, 4, sl, TILE); m.beam([-6.5, 24.8, 0], [-6.5, 27, 0], .16, [200, 164, 80], FLAT); m.beam([-7.2, 26.2, 0], [-5.8, 26.2, 0], .16, [200, 164, 80], FLAT); for (let i = 0; i < 4; i++) { win(0, -2 + i * 3.1, 2.4, 4.25, 1.2, 3.2, false); m.box(-3.6 + i * 3.1 + .05, 0, 4.6, .7, 5.6, .9, c, STONE); } m.box(-6.5, 11, 2.7, 1.5, 2.6, .14, [40, 36, 40], WOOD); win(0, -6.5, 6.5, 2.7, 1, 2.4, false); door(-6.5, .4, 2.75, 1.7, 3); } },
      tavern: { w: 16, d: 10, h: 13, d3(lo) { const c = [220, 196, 152]; plinth(14, 8, lo); m.box(0, 0, 0, 14, 3.2, 8, [176, 166, 150], STONE); m.box(0, 3.2, 0, 14.8, 2.9, 8.8, c, PLASTER); frame(14.8, 8.8, 3.2, 6.1, true); m.roof(0, 6.1, 0, 14.8, 8.8, 5.8, .7, [146, 72, 50], c); for (const x of [-5.2, -2.6, 2.6, 5.2]) { win(0, x, 1.1, 4, 1.3, 1.4); win(0, x, 4, 4.4, 1.1, 1.3); } win(1, 0, 4, 7.4); win(3, 0, 4, 7.4); door(0, .35, 4.05, 1.7, 2.4); chimney(4.6, -1, 6.5, 6.8); chimney(-5, -1, 6.5, 6.4); m.beam([-7.4, 3.6, 4.4], [-7.4, 3.6, 6.3], .16, TIMBER); m.box(-7.4, 2.2, 5.6, .12, 1.2, 1.2, [190, 144, 60], WOOD); lamp(0, 2.8, 5.6, 0, 1.6); for (const x of [3.4, 4.4]) m.cyl(x, lo, 5.2, .5, .5, 1.2 - lo, 10, [110, 80, 52], WOOD); } },
      market: { w: 20, d: 9, h: 4, d3(lo) { [[-6.5, 0, [170, 60, 54]], [0, 1, [60, 108, 128]], [6.5, -.3, [196, 142, 60]]].forEach(([x, z, c]) => { for (const a of [-2, 2]) for (const b of [-1.3, 1.3]) m.beam([x + a, lo, z + b], [x + a, 2.9 - b * .35, z + b], .16, TIMBER); m.box(x, lo, z + .9, 4.2, 1 - lo, 1.1, [140, 106, 72], WOOD); for (let i = 0; i < 6; i++) { const a = x - 2.4 + i * .8; m.quad([a, 2.3, z + 1.9], [a + .8, 2.3, z + 1.9], [a + .8, 3.5, z - 1.7], [a, 3.5, z - 1.7], i % 2 ? [226, 216, 194] : c, FLAT, [0, .95, .3]); } for (let i = 0; i < 8; i++) m.box(x - 1.7 + i * .48, 1, z + .9, .36, .3, .7, pick([[180, 70, 40], [190, 160, 60], [90, 130, 60], [170, 120, 70]]), FLAT); lamp(x, 2, z + 1.6, 0, .9); }); } },
      forge: { w: 14, d: 10, h: 11, d3(lo) { const c = [138, 130, 124]; plinth(12, 8, lo); m.box(1.5, 0, 0, 9, 4, 8, c, STONE); m.roof(1.5, 4, 0, 9, 8, 4.2, .6, [82, 80, 86], c, STONE); m.box(3.4, 0, -3, 2.2, 11, 2.2, [118, 108, 102], STONE); smoke(3.4, 11.4, -3); for (const z of [-3, 3]) m.beam([-6.2, lo, z], [-6.2, 3, z], .3, TIMBER); m.quad([-6.8, 2.9, 3.8], [-3, 3.9, 3.8], [-3, 3.9, -3.8], [-6.8, 2.9, -3.8], [90, 84, 84], TILE, [-.25, .97, 0]); m.box(-4.6, 0, 0, 1.4, 1, 1.4, c, STONE); m.box(-4.6, 1, 0, 1, .25, 1, [0, 0, 0], WINDOW); lamp(-4.8, 1.8, 1, 0, 2.5); door(0, .3, 4.05); win(0, 3.5, 1.3, 4); } },
      mill: { w: 11, d: 11, h: 18, d3(lo) { const c = [222, 212, 190]; m.cyl(0, lo, 0, 4.7, 4.4, 2 - lo, 16, [150, 144, 136], STONE); m.cyl(0, 2, 0, 4.2, 2.9, 10, 16, c, PLASTER); m.cyl(0, 12, 0, 3.5, .1, 3.8, 16, [118, 72, 52], TILE); door(0, .1, 4.4); slit(0, 6, 3.75); if (12.4 < m.cut) { m.beam([0, 12.4, 0], [0, 12.4, 4.6], .5, TIMBER); for (let i = 0; i < 4; i++) { const a = .5 + i * Math.PI / 2, u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], P = (s, t) => [u[0] * s + v[0] * t, 12.4 + u[1] * s + v[1] * t, 4.4]; m.beam(P(0, 0), P(8.6, 0), .24, TIMBER); m.quad(P(1.6, .1), P(8.4, .1), P(8.4, 1.8), P(1.6, 1.8), [224, 214, 192], FLAT, [0, 0, 1]); for (let j = 0; j < 7; j++) m.beam(P(1.6 + j * 1.13, 0), P(1.6 + j * 1.13, 1.8), .08, TIMBER); } } } },
      farm: { w: 16, d: 11, h: 9, d3(lo) { const c = [128, 62, 48]; plinth(12, 8, lo); m.box(0, 0, 0, 12, 4.2, 8, c, WOOD); const o = m.o, k = m.c, s = m.s; m.roof(0, 4.2, 0, 12, 8, 4.8, .6, [96, 80, 70], c, WOOD); m.box(0, 0, 4.05, 3.4, 3.3, .2, [92, 62, 44], WOOD); for (const x of [-1.8, 1.8]) m.box(x, 0, 4.12, .2, 3.4, .2, [220, 210, 190], WOOD); win(0, -4.2, 1.4, 4); win(0, 4.2, 1.4, 4); for (let i = 0; i < 5; i++) m.cyl(8 + (i % 3) * 1.6, lo, 1.5 + Math.floor(i / 3) * 1.8, .8, .7, 1.4 - lo, 9, [196, 164, 92], FLAT); m.o = o; m.c = k; m.s = s; } },
      hall: { w: 17, d: 11, h: 15, d3(lo) { const c = [196, 184, 162]; plinth(15, 9, lo); m.box(0, 0, 0, 15, 6.2, 9, c, STONE); m.roof(0, 6.2, 0, 15, 9, 5.2, .6, [88, 92, 104], c, STONE); m.box(0, 9.6, 0, 2.8, 4, 2.8, c, STONE); m.cyl(0, 13.6, 0, 2.4, .1, 3.4, 4, [88, 92, 104], TILE); for (const x of [-5.6, -3, 3, 5.6]) { win(0, x, 1.4, 4.5, 1.1, 1.8, false); win(0, x, 4, 4.5, 1.1, 1.4, false); } door(0, .4, 4.55, 2, 3); lamp(0, 3.8, 6, 0, 1.4); } }
    };
    const scaffold = (w, d, h, lo) => { const c = [98, 83, 67]; for (const s of [-1, 1]) for (let i = 0; i <= 3; i++) m.beam([lerp(-w / 2, w / 2, i / 3), lo, s * d / 2], [lerp(-w / 2, w / 2, i / 3), h, s * d / 2], .22, c); for (let y = 2.6; y < h; y += 2.8) for (const s of [-1, 1]) { m.box(0, y, s * d / 2, w + .8, .14, 1.1, [112, 96, 77], WOOD); m.beam([-w / 2, y + 1.1, s * (d / 2 + .5)], [w / 2, y + 1.1, s * (d / 2 + .5)], .1, c); m.beam([-w / 2, y, s * d / 2], [-w / 6, Math.min(h, y + 2.6), s * d / 2], .12, c); m.beam([s * w / 2, y, -d / 2], [s * w / 2, y, d / 2], .14, c); } lamp(-w / 2, h - .5, d / 2 + .9, 0, 1.2); };
    const crane = (x, z, h, lo) => { const c = [94, 78, 62]; m.beam([x, lo, z], [x, h, z], .5, c); m.beam([x + 2.5, h - 1.4, z], [x - 7, h + 2.6, z], .36, c); m.beam([x, h - 4, z], [x - 3.4, h + 1, z], .24, c); m.beam([x - 6.7, h + 2.4, z], [x - 6.7, h - 5, z], .07, [70, 62, 54], FLAT); m.box(x - 6.7, h - 6, z, 1.3, 1, 1, GREY, STONE); };
    function project(kind, st, x, z, rot) {
      const b = B[kind], lo = base(x, z, rot, b.w * .8, b.d * .8); spots.push([x, z, Math.max(b.w, b.d) / 2 + 1.5]);
      if (st === "Planned") { const k = []; for (const [s, t] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const a = [s * b.w / 2, 1.5, t * b.d / 2]; k.push(a); m.beam([a[0], lo - 1, a[2]], [a[0], 1.9, a[2]], .2, [98, 83, 67]); m.tri([a[0], 1.9, a[2]], [a[0] + .9, 1.6, a[2]], [a[0], 1.2, a[2]], [214, 150, 50], FLAT, [0, 0, 1]); } k.forEach((a, i) => m.beam(a, k[(i + 1) % 4], .06, [220, 210, 180], FLAT)); return; }
      if (st === "Building") { m.cut = b.h * .52; b.d3(lo); m.cut = Infinity; scaffold(b.w * .82, b.d * .86, b.h * .64, lo); crane(b.w / 2 + 2.6, 0, b.h * .8, lo); for (let i = 0; i < 5; i++) m.box(-b.w / 2 - 2 + (i % 3) * 1.1, lo, b.d / 2 + 1.5 + (i > 2 ? 1 : 0), .9, .8 - lo, .8, GREY, STONE); return; }
      b.d3(lo);
    }
    // Where each project goes: same rules as the drawn version
    const hill = [[8, 12], [74, 6], [14, -28], [86, -30], [-2, 26], [62, 30], [30, 34], [92, 12], [-14, 4]], valley = [[-36, 26], [112, 38], [-104, 66], [134, -34], [2, 60]];
    const fort = { k: "keep", st: "Done", x: HILL.x - 5, z: HILL.z - 8, rot: 0 }, list = [fort]; let wall = null, crest = false;
    for (const p of town.projects || []) {
      const kind = kindOf(p.name), st = ["Planned", "Building", "Done"].includes(p.status) ? p.status : "Planned";
      if (kind === "wall" && !wall) wall = st;
      else if (kind === "keep" && !fort.set && /fort|keep|castle/i.test(p.name)) { fort.st = st; fort.set = true; }
      else if (kind === "tower" && !crest) { crest = true; list.push({ k: kind, st, x: HILL.x + 27, z: HILL.z + 3, rot: -.1 }); }
      else { const k = kind === "wall" || kind === "keep" ? "hall" : kind, q = /farm|mill/.test(k) ? valley : hill, s = q.shift(); if (s) list.push({ k, st, x: s[0], z: s[1], rot: (r() - .5) * .3 - (q === hill ? (HILL.x - s[0]) * .004 : 0) }); }
    }
    for (const p of list) project(p.k, p.st, p.x, p.z, p.rot);
    const free = (x, z, R) => spots.every(s => Math.hypot(s[0] - x, s[1] - z) > s[2] + R) && lakeR(x, z) > 1.3 && !inField(x, z, R);
    const tryHouse = (x, z, rot, big = 0) => { if (z > LAKE.z && z < 74 && Math.abs(x - LAKE.x + (z - LAKE.z) * -.2) < 40 || !free(x, z, 4.4) || roadD(x, z) < 5.6) return false; house(x, z, rot, big); spots.push([x, z, 4.6]); return true; };
    // Town centre: rings of houses around the hill, facing outwards and downhill
    for (const R of [27, 37, 47, 57, 66]) for (let a = r() * .2; a < 2 * Math.PI; a += 11.6 / R) { if (r() < .1) continue; const q = a + (r() - .5) * .08, x = HILL.x + Math.sin(q) * (R + r() * 2.5), z = HILL.z + Math.cos(q) * (R + r() * 2.5), f = Math.atan2(Math.sin(q), Math.cos(q)); tryHouse(x, z, f * .55 + (r() - .5) * .25, r() < .2 ? .8 : 0); }
    // Hamlets on the valley floor
    for (const [hx, hz, n] of [[-104, -76, 9], [-126, 26, 5], [-38, 60, 7], [-98, 78, 7], [40, 76, 8], [120, 40, 7], [128, -66, 9], [-28, -98, 7], [76, 88, 5], [-34, -24, 4]]) for (let i = 0, t = 0; i < n && t < 60; t++) { const a = r() * 6.28, R = 5 + Math.sqrt(r()) * (9 + n * 1.5); if (tryHouse(hx + Math.cos(a) * R * 1.35, hz + Math.sin(a) * R * .8, (r() - .5) * 1.5)) i++; }
    // Palisades with a gate and two watchtowers where the road passes
    wall = wall || "Done"; const logs = [[98, 80, 63], [88, 72, 57], [108, 89, 70], [80, 66, 54]];
    const watch = (x, z, face) => { m.at(x, ground(x, z), z, 0); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.beam([a * 1.9, -1, b * 1.9], [a * 1.5, 12, b * 1.5], .38, logs[1]); for (const s of [-1, 1]) { m.beam([-1.85, .4, s * 1.85], [1.6, 7, s * 1.6], .18, logs[0]); m.beam([s * 1.85, .4, -1.85], [s * 1.6, 7, 1.6], .18, logs[0]); } m.box(0, 7.4, 0, 4.6, .3, 4.6, logs[2], WOOD); for (const s of [-1, 1]) { m.box(0, 7.7, s * 2.15, 4.6, 1.2, .16, logs[0], WOOD); m.box(s * 2.15, 7.7, 0, .16, 1.2, 4.6, logs[0], WOOD); } m.cyl(0, 11.4, 0, 3.9, .1, 3, 4, [104, 82, 62], TILE); m.box(0, 9.9, 0, .4, .5, .4, [0, 0, 0], WINDOW); lamp(0, 9.7, 2.6, 0, 2); lamp(face * 2.6, 9.7, 0, 0, 1.4); spots.push([x, z, 4]); };
    for (const side of [-1, 1]) {
      let gz = 48; for (let z = -132; z < 112; z += .5) if (z > roadZ(fenceX(side, z))) { gz = z; break; }
      for (let z = -138; z < 110; z += .74) {
        const x = fenceX(side, z), t = (z + 138) / 248, d = Math.abs(z - gz);
        if (wall === "Planned") { if (Math.round(z / .74) % 12 === 0) { m.at(x, ground(x, z), z, 0); m.beam([0, -.5, 0], [0, 2, 0], .22, logs[2]); m.tri([0, 2, 0], [1.1, 1.6, 0], [0, 1.2, 0], [214, 150, 50], FLAT, [0, 0, 1]); } continue; }
        if (d < 4.4) continue; const done = wall === "Done" || t < (side < 0 ? .62 : .42) || d < 14; let h = 6.2 + r() * .7; if (!done) { if (r() < .5) continue; h = 1.2 + r() * 2.2; }
        const c = pick(logs), R = .4 + r() * .07; m.at(x, ground(x, z), z, r() * 6); m.cyl(0, -1, 0, R, R * .92, h + 1, 7, c, WOOD, false); m.cyl(0, h, 0, R * .92, .02, .95, 7, [128, 108, 86], WOOD, false);
        if (done && Math.round(z / .74) % 5 === 0) { const x2 = fenceX(side, z + 3.7); m.at(0, 0, 0, 0); for (const y of [2, 4.6]) m.beam([x - side * .5, ground(x, z) + y, z], [x2 - side * .5, ground(x2, z + 3.7) + y, z + 3.7], .26, logs[1]); }
      }
      if (wall !== "Planned") { watch(fenceX(side, gz - 7), gz - 7, -side); watch(fenceX(side, gz + 7), gz + 7, -side); const x = fenceX(side, gz); m.at(0, 0, 0, 0); const y = ground(x, gz); m.beam([fenceX(side, gz - 5), y + 6.2, gz - 5], [fenceX(side, gz + 5), y + 6.2, gz + 5], .6, logs[1]); }
      if (wall === "Building") { const z = lerp(-138, 110, side < 0 ? .74 : .56), x = fenceX(side, z); m.at(x, ground(x, z), z, Math.PI / 2); scaffold(9, 3, 6.4, -1); for (let i = 0; i < 6; i++) { m.at(x - side * (5 + (i % 3) * .9), ground(x, z) + .4 + (i > 2 ? .8 : 0), z, 0); m.beam([0, 0, -4], [0, 0, 4], .8, pick(logs)); } }
    }
    // Jetty and boat, fences round the fields, a bridge of stepping stones for fun
    m.at(LAKE.x + LAKE.rx * .98, LAKE.y, LAKE.z + 3, 0); m.box(-4, .55, 0, 12, .18, 1.8, [140, 112, 82], WOOD); for (const x of [-9.4, -6, -2.5]) for (const s of [-1, 1]) m.cyl(x, -3, s * .85, .16, .16, 4.4, 6, logs[1], WOOD); lamp(-9.4, 2.4, 0, 0, .8);
    m.at(LAKE.x - 6, LAKE.y - .1, LAKE.z + 1, .35); for (const s of [-1, 1]) { m.quad([-2.6, .75, s * .8], [1.8, .7, s * .85], [1.6, -.2, s * .45], [-2.2, -.2, s * .4], [112, 78, 52], WOOD, [0, .2, s]); m.quad([1.8, .7, s * .85], [3.4, .95, 0], [2.8, -.2, 0], [1.6, -.2, s * .45], [112, 78, 52], WOOD, V.norm([.5, .2, s])); } m.box(-.4, .15, 0, 4, .1, 1.3, [132, 98, 66], WOOD); m.beam([.4, 0, 0], [.4, 6.4, 0], .14, TIMBER); m.quad([.25, 1.4, 0], [-3, 1.5, .5], [-1.6, 3.6, .5], [.25, 6.2, 0], [222, 212, 192], FLAT, [.1, .1, .99]);
    for (const f of FIELDS) { m.at(0, 0, 0, 0); const c = Math.cos(f[4]), s = Math.sin(f[4]), P = (a, b) => { const x = f[0] + a * c - b * s, z = f[1] + a * s + b * c; return [x, ground(x, z), z]; }, K = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = K[i], b = K[(i + 1) % 4], L = Math.hypot((a[0] - b[0]) * f[2], (a[1] - b[1]) * f[3]), n = Math.round(L / 3); for (let j = 0; j < n; j++) { const q = t => P(lerp(a[0], b[0], t / n) * (f[2] + 1), lerp(a[1], b[1], t / n) * (f[3] + 1)), u = q(j), v = q(j + 1); m.beam(V.add(u, [0, -.3, 0]), V.add(u, [0, 1.2, 0]), .16, logs[0]); if (j % 9 !== 4) m.beam(V.add(u, [0, .9, 0]), V.add(v, [0, .9, 0]), .1, logs[2]); } } }
    return { mesh: m, lamps, smokes, beacons, free };
  }

  // One mesh for the whole land: fine squares in the valley, larger ones with distance
  function buildLand() {
    const axis = (lo, hi, a, b, max) => { const o = []; for (let v = lo; v <= hi; v += 1.6) o.push(v); let s = 1.6, v = o[o.length - 1]; while (v < b) { s = Math.min(max, s * 1.075); v += s; o.push(v); } s = 1.6; v = lo; const l = []; while (v > a) { s = Math.min(max, s * 1.075); v -= s; l.push(v); } return Float64Array.from([...l.reverse(), ...o]); };
    const X = axis(-190, 190, -2300, 2300, 30), Z = axis(-140, 120, -3000, 420, 26), nx = X.length, nz = Z.length, H = new Float32Array(nx * nz), N = new Float32Array(nx * nz * 3), C = new Float32Array(nx * nz * 3);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = ground(X[i], Z[j]);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = Math.max(0, i - 1), b = Math.min(nx - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(nz - 1, j + 1), n = V.norm([-(H[j * nx + b] - H[j * nx + a]) / (X[b] - X[a]), 1, -(H[d * nx + i] - H[c * nx + i]) / (Z[d] - Z[c])]), k = (j * nx + i) * 3, x = X[i], z = Z[j], inner = Math.abs(x) < 400 && z > -140; N.set(n, k); C[k] = inner ? 255 * sat(1.1 - roadD(x, z) / 3.6) : 0; C[k + 1] = inner && inField(x, z) ? 255 : 0; C[k + 2] = 255 * sat(Math.max((-z - 122) / 30, (z - 112) / 30)); }
    const f = new Float32Array(nx * nz * 10), x = new Uint32Array((nx - 1) * (nz - 1) * 6); let o = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; f.set([X[i], H[k], Z[j], N[k * 3], N[k * 3 + 1], N[k * 3 + 2], C[k * 3], C[k * 3 + 1], C[k * 3 + 2], 0], k * 10); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; x.set([k, k + nx, k + nx + 1, k, k + nx + 1, k + 1], o); o += 6; }
    return { f, x };
  }
  const waterMesh = () => { const m = new Mesh(), a = LAKE.rx * 1.35, b = LAKE.rz * 1.35; m.quad([LAKE.x - a, LAKE.y, LAKE.z + b], [LAKE.x + a, LAKE.y, LAKE.z + b], [LAKE.x + a, LAKE.y, LAKE.z - b], [LAKE.x - a, LAKE.y, LAKE.z - b], [0, 0, 0], WATER, [0, 1, 0]); return m.data(); };

  // Trees are one unit high and copied thousands of times
  function pine(r, layers, seg) { const m = new Mesh(); m.cyl(0, 0, 0, .022, .008, .9, 5, [92, 70, 54], WOOD, false); for (let i = 0; i < layers; i++) { const t = i / layers, y = .1 + t * .84, R = (.23 * (1 - t) ** .85 + .018) * (.88 + r() * .24), h = (1.9 - t) / layers, off = r() * 6; for (let k = 0; k < seg; k++) { const p = q => { const a = off + q / seg * 6.2832, long = q % 2 ? .62 : 1 + (hash2(i, q % seg) - .5) * .3; return [Math.cos(a) * R * long, y - R * (.34 * long), Math.sin(a) * R * long]; }, a = p(k), b = p((k + 1) % seg), c = [0, y + h * .75, 0], g = V.norm([a[0] + b[0], R * 1.5, a[2] + b[2]]), s = 40 + r() * 22; m.tri(c, a, b, [s * .84, s * 1.08, s * .72], PINE, g); } } return m.data(); }
  function broad(r) { const m = new Mesh(); m.cyl(0, 0, 0, .04, .025, .45, 6, [98, 80, 64], WOOD, false); for (const s of [-1, 1]) m.beam([0, .34, 0], [s * .2, .62, .08 * s], .028, [98, 80, 64]); const g = (1 + Math.sqrt(5)) / 2, iv = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(V.norm), fc = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]; for (let b = 0; b < 7; b++) { const q = b * 2.4, R = b ? .15 + r() * .07 : .24, c = b ? [Math.cos(q) * .21, .5 + r() * .34, Math.sin(q) * .21] : [0, .68, 0], P = v => { const k = R * (.86 + .3 * noise(v[0] * 2.2 + b * 7 + 20, v[1] * 2.2 + v[2] * 3 + 20)); return V.add(c, V.mul(v, k)); }; for (const f of fc) { const [A, B, C] = f.map(i => iv[i]), ab = V.norm(V.add(A, B)), bc = V.norm(V.add(B, C)), ca = V.norm(V.add(C, A)); for (const t of [[A, ab, ca], [ab, B, bc], [ca, bc, C], [ab, bc, ca]]) for (const v of t) { const p = P(v), s = 62 + 16 * v[1]; m.raw(p, V.norm(V.add(v, V.mul(V.norm(V.sub(p, [0, .5, 0])), .8))), [s * .95, s * 1.25, s * .5], LEAF); } } } return m.data(); }
  function plantTrees(r, free) {
    const far = [], mid = [], leaf = [], put = (a, x, z, h, w) => { const q = r() * 6.28; a.push(x, ground(x, z) - .25, z, h, Math.cos(q), Math.sin(q), r(), w); };
    for (let i = 0; i < 15000; i++) { const z = -132 - r() ** 1.35 * 460, x = (r() - .5) * 2 * (260 + (385 - z) * .62); if (fbm(x / 60 + 3, z / 60, 3) + smooth(-130, -190, z) * .4 < .52 || -126 - z + 14 * Math.sin(x / 70) + 8 * Math.sin(x / 23) < 8) continue; r() < .13 && z > -260 ? put(leaf, x, z, 8 + r() * 5, 1) : put(z > -215 ? mid : far, x, z, 10 + r() * 9, .95 + r() * .35); }
    for (let i = 0; i < 1500; i++) { const z = 118 + r() * 150, x = (r() - .5) * 2 * 240, edge = Math.abs(x) / Math.max(40, (385 - z) * .48); if (r() > .12 + .75 * edge * edge || ground(x, z) + 15 > EYE[1] - (385 - z) * lerp(.235, .15, sat(edge))) continue; r() < .55 ? put(mid, x, z, 8 + r() * 6, 1.1) : put(leaf, x, z, 6 + r() * 4, 1); }
    for (let i = 0; i < 620; i++) { const x = (r() - .5) * 340, z = -122 + r() * 232; if (Math.abs(x) > Math.abs(fenceX(1, z)) - 4 || !free(x, z, 2.2) || roadD(x, z) < 4 || fbm(x / 26 + 30, z / 26, 2) < .36) continue; r() < .3 ? put(mid, x, z, 6 + r() * 5, 1.1) : put(leaf, x, z, 4.5 + r() * 4, 1); }
    for (let i = 0; i < 700; i++) { const s = r() < .5 ? -1 : 1, z = -128 + r() * 250, x = s * (Math.abs(fenceX(1, z)) + 6 + r() * 170); if (fbm(x / 40 + 8, z / 40, 2) < .38 || roadD(x, z) < 5) continue; r() < .5 ? put(mid, x, z, 8 + r() * 6, 1.1) : put(leaf, x, z, 6 + r() * 4, 1); }
    return { far, mid, leaf };
  }

  /* ---------- Shaders ---------- */
  const NOISE = `float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  uniform highp sampler3D uNoise;float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uNoise,(i+f+.5)/64.,0.).r;}
  float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+5.1;a*=.5;}return s/.9375;}`;
  const VS = `#version 300 es
  precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 iT;layout(location=4)in vec4 iR;
  uniform mat4 uVP;uniform float uFlip;out vec3 vP;out vec3 vN;out vec4 vC;out float vT;invariant gl_Position;
  void main(){vec3 p=aP*iT.w;p.xz*=iR.w;p=vec3(p.x*iR.x+p.z*iR.y,p.y,p.z*iR.x-p.x*iR.y)+iT.xyz;vP=p;vN=vec3(aN.x*iR.x+aN.z*iR.y,aN.y,aN.z*iR.x-aN.x*iR.y);vC=aC;vT=iR.z;if(uFlip>.5)p.y=2.*${LAKE.y}-p.y;gl_Position=uVP*vec4(p,1.);}`;
  const LEAFY = `bool gap(int m,vec3 p){if(m==5)return n3(p*2.6)<.3;if(m==6)return n3(p*2.4)*.65+n3(p*6.)*.35<mix(.36,.53,uBare);return false;}`;
  const FS_SHADOW = `#version 300 es
  precision highp float;in vec3 vP;in vec4 vC;uniform float uBare,uAll;${NOISE}${LEAFY}
  void main(){int m=int(vC.a+.5);if(uAll<.5&&(m==8||m==7)||gap(m,vP))discard;}`;
  const FS = `#version 300 es
  precision highp float;precision highp sampler2DShadow;in vec3 vP;in vec3 vN;in vec4 vC;in float vT;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
  uniform int uMode;uniform vec3 uL;uniform mat4 uSM;uniform sampler2DShadow uShadow;uniform sampler2D uRefl;uniform vec2 uRes;uniform vec3 uEye;uniform float uFlip,uSnow,uBare,uAutumn,uDry,uN;uniform vec2 uLate;uniform vec4 uLamp[24];uniform int uLamps;
  ${NOISE}${LEAFY}
  float shade(vec3 p,vec3 n){vec4 q=uSM*vec4(p+n*.35+uL*.25,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998))))return 1.;return texture(uShadow,s);}
  void main(){
    int m=int(vC.a+.5);vec3 p=vP,n=normalize(vN);if(uFlip>.5&&p.y<${LAKE.y}+.02)discard;if(gap(m,p))discard;
    vec3 c=pow(vC.rgb/255.,vec3(2.2)),alb,t=normalize(cross(vec3(0,1,0),n)+vec3(1e-4,0,0));float dist=length(p-uEye),wrap=0.;
    if(m==0){
      float a=fb(p*.06),b=fb(p*.9),d=n3(p*5.),e=fb(p*.22+9.);
      vec3 g=mix(mix(vec3(.058,.092,.024),vec3(.125,.145,.045),a),mix(vec3(.11,.105,.045),vec3(.17,.15,.075),a),uDry);g*=.55+.65*b+.3*d*e;
      g=mix(g,vec3(.16,.125,.08)*(.6+.6*b),smoothstep(.6,.75,e)*.45);
      float fo=vC.b/255.;g=mix(g,mix(vec3(.05,.052,.026),vec3(.085,.07,.04),b),fo*.75);
      vec3 rock=mix(vec3(.17,.16,.15),vec3(.3,.285,.265),fb(p*vec3(.03,.11,.03)))*(.5+.75*fb(p*.25));
      float hi=smoothstep(-430.,-640.,p.z);g=mix(g,vec3(.028,.042,.02)*(.45+1.1*fb(p*vec3(.12,.05,.12))),hi*(1.-smoothstep(85.,150.,p.y+60.*(a-.5))));
      g=mix(g,rock,smoothstep(mix(.68,.84,hi),mix(.5,.66,hi),n.y+(b-.5)*.16));
      if(vC.g>127.){float s=dot(p.xz,vec2(.985,.17));float w=h3(vec3(floor(p.x/24.),floor(p.z/30.),3.));float rw=.5+.5*sin(s*3.3);vec3 crop=mix(mix(vec3(.33,.25,.09),vec3(.12,.15,.04),w),vec3(.13,.09,.055),max(uDry*.7,.15));g=mix(crop,vec3(.1,.07,.045),rw*.6)*(.65+.6*b);}
      float rd=smoothstep(.3,.62,vC.r/255.+(b-.5)*.5);g=mix(g,mix(vec3(.2,.15,.1),vec3(.29,.23,.165),d)*(.6+.6*b),rd);
      g=mix(g,vec3(.17,.14,.095)*(.6+.6*b),smoothstep(1.,.35,p.y));alb=g;
      float sn=smoothstep(118.,190.,p.y+90.*(a-.5)+30.*(b-.5))*smoothstep(.6,.84,n.y+(b-.5)*.3+(fb(p*vec3(.02,.07,.02))-.5)*.35);
      sn=max(sn,uSnow*smoothstep(.6,.78,n.y+(b-.5)*.2)*(1.-rd*.55)*smoothstep(.3,.7,p.y)*(1.-hi*.45*(1.-smoothstep(85.,150.,p.y))));alb=mix(alb,vec3(.78,.81,.86)*(.88+.14*b),sn);
      float bs=dist<700.?1.6:.18;n=normalize(n+(vec3(n3(p*bs),.5,n3(p*bs+31.))-.5)*mix(.5,1.1,hi)*(1.-sn*.35));
    }else if(m==1){alb=c*(.72+.4*fb(p*.8))*(.93+.12*n3(p*9.));alb*=mix(vec3(.8,.72,.62),vec3(1),smoothstep(.25,.6,fb(p*vec3(1.6,.4,1.6))));}
    else if(m==2){float g=n3(vec3(dot(p,t)*7.,p.y*(abs(n.y)>.7?7.:1.1),p.z*3.));alb=c*(.5+.75*g)*(.8+.35*n3(p*1.3));}
    else if(m==3){float v=p.y*3.4,rw=floor(v),u=dot(p,t)*2.3+.5*mod(rw,2.),q=h3(vec3(rw,floor(u),dot(floor(p.xz*.12),vec2(3,7))));alb=c*(.5+.75*q)*(.45+.55*smoothstep(0.,.3,fract(v)))*(.8+.2*smoothstep(0.,.12,fract(u)));alb=mix(alb,vec3(.07,.085,.035),smoothstep(.55,.75,fb(p*.9))*.5);n=normalize(n+t*(q-.5)*.25);}
    else if(m==4){float v=p.y*1.75,rw=floor(v),u=dot(p,t)*1.05+.5*mod(rw,2.),q=h3(vec3(rw,floor(u),1.));float mo=smoothstep(0.,.1,fract(v))*smoothstep(0.,.07,fract(u));if(abs(n.y)>.6){mo=1.;q=n3(p*1.5);}alb=c*(.6+.5*q)*(.6+.4*mo)*(.65+.55*fb(p*.6));alb=mix(alb,vec3(.075,.085,.04),smoothstep(.58,.8,fb(p*.5+4.))*.45);n=normalize(n+t*(q-.5)*.22);}
    else if(m==5){alb=c*(.55+.9*n3(p*1.7))*mix(vec3(.75,.85,.8),vec3(1.3,1.12,.8),vT);n=normalize(n+(vec3(n3(p*3.),n3(p*3.+9.),n3(p*3.+21.))-.5)*1.1);wrap=.35;}
    else if(m==6){vec3 au=mix(vec3(.36,.17,.035),vec3(.3,.07,.025),smoothstep(.45,.9,vT));au=mix(au,vec3(.28,.23,.05),smoothstep(.35,.1,vT));alb=mix(c*mix(vec3(.8,.9,.9),vec3(1.3,1.1,.8),vT),au,uAutumn);alb=mix(alb,vec3(.088,.077,.062),uBare);alb*=.5+.95*n3(p*1.9);n=normalize(n+(vec3(n3(p*3.),n3(p*3.+9.),n3(p*3.+21.))-.5)*1.2);wrap=.45;}
    else if(m==9)alb=c*(.85+.2*n3(p*2.));else alb=vec3(.02,.024,.03);
    if(m!=0&&m!=7&&m!=8){float up=m>4&&m<7?smoothstep(.1,.6,n.y+(n3(p*1.6)-.5)*.7)*.85:smoothstep(.35,.6,n.y+(n3(p*1.1)-.5)*.3);alb=mix(alb,vec3(.8,.83,.88),uSnow*up);}
    vec3 L=vec3(0);
    if(m==8){
      vec2 uv=gl_FragCoord.xy/uRes;float r1=n3(vec3(p.x*.7,p.z*2.4,1.))-.5,r2=n3(vec3(p.x*2.3,p.z*7.,5.))-.5;vec4 rf=texture(uRefl,uv+vec2(r1*.004+r2*.002,r1*.012+r2*.008));
      vec3 v=normalize(uEye-p);float fr=clamp(.1+.95*pow(1.-max(v.y,0.),4.),0.,.75);vec3 deep=vec3(.012,.03,.034);
      if(uMode==1){vec3 wn=normalize(vec3(r1*.12+r2*.1,1.,r1*.1+r2*.12));L=deep*max(uL.y,0.)+vec3(1.)*pow(max(dot(reflect(-v,wn),uL),0.),420.)*5.*shade(p,n);}
      else if(uMode==0)L=deep;else L=vec3(0);
      o0=vec4(L+rf.rgb*fr,1.);o1=vec4(exp(-dist/2600.),fr*(1.-rf.a),exp(-max(p.y,0.)/16.)*(1.-exp(-dist/700.)),1.);return;}
    float nl=dot(n,uL);nl=mix(max(nl,0.),max((nl+.6)/1.6,0.)*.8,wrap);
    if(uMode==0){L=alb*(nl*2.*shade(p,n)*(m==5||m==6?.85:1.)+.1*(.6-.4*n.y));if(m==7)L=vec3(.03,.036,.045);}
    else if(uMode==1){float s=nl>0.?shade(p,n):0.;L=alb*nl*s;if(m==7)L+=vec3(.25)*pow(max(dot(reflect(normalize(p-uEye),n),uL),0.),12.)*s;}
    else{float k=vC.r/255.;bool on=(k>=uLate.x&&k<=uLate.y)||k>.93||k<.004;if(m==7){float w=.6+.6*n3(p*1.7);L=on?vec3(1.,.56,.2)*2.1*w:vec3(.004);}
      else{for(int i=0;i<uLamps;i++){vec3 d=uLamp[i].xyz-p;float d2=dot(d,d),R=uLamp[i].w;if(d2>900.)continue;float f=(max(dot(n,normalize(d)),0.)*.85+.15)/(d2+1.6)*(1.-d2/900.);L+=(R<0.?vec3(.5,.36,1.)*-R*2.5:vec3(1.,.5,.17)*R)*f;}L*=alb*uN*7.;}}
    o0=vec4(L,1.);o1=vec4(exp(-dist/2600.),0.,exp(-max(p.y,0.)/16.)*(1.-exp(-dist/700.)),1.);}`;
  const VQ = `#version 300 es
  out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;
  const FADD = `#version 300 es
  precision highp float;uniform sampler2D a,b;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;void main(){ivec2 p=ivec2(gl_FragCoord.xy);o0=min(texelFetch(a,p,0),vec4(12.));o1=texelFetch(b,p,0);}`;
  const FMIX = `#version 300 es
  precision highp float;in vec2 uv;out vec4 o;uniform sampler2D tSky,tSun,tLamp,tAux;uniform vec3 nS,cSky,cSun,cFog,cSkyR;uniform float uLampI,uFog,uMist,uExp,uSatu;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec4 s=texture(tSky,uv)/nS.x,d=texture(tSun,uv)/nS.y,l=texture(tLamp,uv)/nS.z,x=texture(tAux,uv)/nS.x;float a=clamp(s.a,0.,1.);if(a<.004){vec3 g=vec3(0);for(int i=3;i<6;i++)g+=textureLod(tLamp,uv,float(i)).rgb/nS.z*.03;g=pow(aces(g*uLampI*uExp),vec3(1./2.2));o=vec4(g,max(g.r,max(g.g,g.b))*.6);return;}
    vec3 bl=vec3(0);for(int i=2;i<6;i++)bl+=textureLod(tLamp,uv,float(i)).rgb/nS.z*.045;
    vec3 c=(s.rgb*cSky+d.rgb*cSun+(l.rgb+bl)*uLampI)/a+cSkyR*x.g/a;c=pow(aces(c*uExp),vec3(1./2.2));float lu=dot(c,vec3(.3,.59,.11));c=mix(vec3(lu),c,uSatu);
    float f=pow(clamp(x.r/a,0.,1.),uFog);c=mix(cFog,c,f);c=mix(c,cFog,clamp(uMist*x.b/a,0.,.85)*(1.-.6*min(1.,dot(l.rgb,vec3(.4))*uLampI)));o=vec4(c*a,a);}`;
  const FSKY = `#version 300 es
  precision highp float;in vec2 uv;out vec4 o;uniform vec3 cTop,cHor,cSunC,uSun,uMoon;uniform vec4 uCam;uniform float uT,uCloud,uDark,uNight,uPhase,uWind,uAsp;${NOISE}
  float cl(vec2 q){float w=fb(vec3(q*.5,uT*.004));return fb(vec3(q+w*1.6,uT*.008))*.6+w*.34+fb(vec3(q*4.3+w*2.,uT*.012))*.2;}
  void main(){vec2 q=(uv*2.-1.)*uCam.xy;float cp=cos(uCam.z),sp=sin(uCam.z);vec3 d=normalize(vec3(q.x,q.y*cp+sp,q.y*sp-cp));float e=max(d.y,0.);
    vec3 c=mix(cHor,cTop,1.-exp(-e*9.));float sd=distance(normalize(uSun),d);float low=smoothstep(.45,.0,abs(uSun.y));
    c+=cSunC*(.55*exp(-sd*sd*7.)*low+.35*exp(-sd*sd*60.))*(1.-uDark*.8);
    vec2 g=uv*vec2(uAsp,1.);if(uNight>.05){vec2 k=g*150.;vec2 id=floor(k);float h=h3(vec3(id,7.));if(h>.965){vec2 of=vec2(h3(vec3(id,1.)),h3(vec3(id,2.)))*.6+.2;float r=length(fract(k)-of);c+=vec3(.85,.9,1.)*smoothstep(.16,.0,r)*uNight*pow((h-.965)/.035,2.)*(.65+.35*sin(uT*1.5+h*900.));}
      if(uMoon.z>0.){vec2 v=(g-uMoon.xy)/.034;float r=length(v);c+=vec3(.3,.36,.5)*exp(-r*r*.05)*.35*uMoon.z*uNight;if(r<1.){vec3 n=vec3(v,sqrt(1.-r*r));float a=uPhase*6.2832;float lit=smoothstep(-.05,.12,dot(n,vec3(sin(a),0.,-cos(a))));float cr=fb(n*2.2+3.)*.5+fb(n*6.)*.3;vec3 mo=vec3(.97,.94,.86)*(.55+.62*smoothstep(.25,.6,cr))*lit;c=mix(c,max(mo,c),smoothstep(1.,.94,r)*uMoon.z*uNight);}}}
    if(uSun.z<0.&&uSun.y>-.1){float s=smoothstep(.0135,.0115,sd);c=mix(c,vec3(1.,.95,.84),s*(1.-uDark));}
    vec2 w=d.xz/(d.y+.1)*1.25+vec2(uT*.006*(.4+uWind*.06),0.);float cov=mix(.78,.34,uCloud),v=cl(w),den=smoothstep(cov,cov+.26,v);
    vec2 ld=normalize(uSun.xz+1e-3)*.3;float th=smoothstep(cov,cov+.4,cl(w+ld));float li=clamp(1.-th*.75+.12,0.,1.);
    vec3 lt=mix(mix(cHor,vec3(1.),.55*(1.-uNight)),cSunC*1.05+cHor*.3,.5*low*(1.-uNight)),dk=mix(cTop,cHor,.55)*mix(.86,.62,uDark);
    vec3 cc=mix(dk,lt,li*mix(1.,.45,uDark));cc=mix(cc,mix(cTop,cHor,.6)*1.12+.012,uNight*.85);c=mix(c,cc,den*mix(.93,.97,uDark)*smoothstep(-.01,.05,d.y+.02));
    c+=(h3(vec3(gl_FragCoord.xy,1.))-.5)/255.;o=vec4(c,1.);}`;

  /* ---------- GPU plumbing ---------- */
  const SM = 4096, N_SKY = 72, N_SUN = 18, N_LAMP = 14;
  function program(gl, v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace("[0]", "")] = gl.getUniformLocation(p, a); } return { p, u }; }

  const noiseTex = g => { const d = new Uint8Array(64 ** 3), r = rng(31); for (let i = 0; i < d.length; i++) d[i] = r() * 256; const t = g.createTexture(); g.bindTexture(g.TEXTURE_3D, t); g.texImage3D(g.TEXTURE_3D, 0, g.R8, 64, 64, 64, 0, g.RED, g.UNSIGNED_BYTE, d); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MAG_FILTER, g.LINEAR); return t; };
  function create() {
    const cv = document.createElement("canvas"), gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null; gl.getExtension("OES_texture_float_linear");
    const sc = document.createElement("canvas"), gs = sc.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true }); if (!gs) return null;
    const P = program(gl, VS, FS), PS = program(gl, VS, FS_SHADOW), PA = program(gl, VQ, FADD), PM = program(gl, VQ, FMIX), PK = program(gs, VQ, FSKY);
    gl.activeTexture(gl.TEXTURE5); noiseTex(gl); for (const q of [P, PS]) { gl.useProgram(q.p); gl.uniform1i(q.u.uNoise, 5); } gl.activeTexture(gl.TEXTURE0); noiseTex(gs); // unit 5 is kept for the noise
    const empty = gl.createVertexArray(); let w = 0, h = 0, tgt = null, draws = [], view, proj, ty, asp, info = null, env = {}, jobs = [], done = {}, sunDir = [0, 1, 0], late = [0, 1], order = [], lakeBox = [0, 0, 1, 1];
    const tex = (iw, ih, fmt, a, b, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? 7 : 1, fmt, iw, ih); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : a); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, b); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const fbo = (cols, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); return f; };
    const shT = tex(SM, SM, gl.DEPTH_COMPONENT24, gl.LINEAR, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); const shF = fbo([], shT);
    function resize(nw, nh) {
      if (nw === w && nh === h) return false; if (tgt) { tgt.all.forEach(t => gl.deleteTexture(t)); tgt.f.forEach(f => gl.deleteFramebuffer(f)); } w = cv.width = nw; h = cv.height = nh; const F = gl.RGBA16F, N = gl.NEAREST, Li = gl.LINEAR, dt = () => tex(w, h, gl.DEPTH_COMPONENT24, N, N);
      const a = tex(w, h, F, N, N), b = tex(w, h, F, N, N), d = dt(), r = tex(w, h, F, Li, Li), r1 = tex(w, h, F, N, N), rd = dt(), sky = tex(w, h, F, Li, Li), aux = tex(w, h, F, Li, Li), sun = tex(w, h, F, Li, Li), sunB = tex(w, h, F, Li, Li), lamp = tex(w, h, F, Li, Li, true), lampB = tex(w, h, F, Li, Li, true), junk = tex(w, h, F, N, N);
      const f = [fbo([a, b], d), fbo([r, r1], rd), fbo([sky, aux]), fbo([sun, junk]), fbo([sunB, junk]), fbo([lamp, junk]), fbo([lampB, junk])];
      tgt = { a, b, r, sky, aux, sun: [sun, sunB], lamp: [lamp, lampB], fT: f[0], fR: f[1], fSky: f[2], fSun: [f[3], f[4]], fLamp: [f[5], f[6]], f, all: [a, b, d, r, r1, rd, sky, aux, sun, sunB, lamp, lampB, junk] };
      asp = w / h; ty = Math.tan(15 * Math.PI / 180) * Math.max(1, 1.55 / asp); const dir = [0, Math.sin(PITCH), -Math.cos(PITCH)]; view = lookAt(EYE, V.add(EYE, dir), [0, 1, 0]); proj = persp(ty, asp, 30, 4200); const ps = shore(), bx = ps.map(p => p[0] * w), by = ps.map(p => (1 - p[1]) * h), x0 = Math.floor(Math.min(...bx)) - 20, y0 = Math.floor(Math.min(...by)) - 20; lakeBox = [Math.max(0, x0), Math.max(0, y0), Math.ceil(Math.max(...bx)) + 40 - x0, Math.ceil(Math.max(...by)) + 40 - y0]; return true;
    }
    function upload(f, inst, index) { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }); let c = null; if (inst) { c = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, c); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst), gl.STATIC_DRAW); [[3, 0], [4, 16]].forEach(([i, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); }); } let e = null; if (index) { e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); } gl.bindVertexArray(null); draws.push({ v, b, c, e, n: index ? index.length : f.length / 10, k: inst ? inst.length / 8 : 0 }); }
    function build(town) { for (const d of draws) { gl.deleteVertexArray(d.v); gl.deleteBuffer(d.b); if (d.c) gl.deleteBuffer(d.c); if (d.e) gl.deleteBuffer(d.e); } draws = []; const r = rng(4242); info = buildTown(town, r); const t = plantTrees(rng(99), info.free); const land = buildLand(); upload(land.f, null, land.x); upload(info.mesh.data()); upload(waterMesh()); upload(pine(rng(1), 6, 8), t.far); upload(pine(rng(2), 13, 12), t.mid); upload(broad(rng(3)), t.leaf); info.mesh = null; const q = rng(8); order = info.lamps.map(l => [q(), l]).sort((a, b) => a[0] - b[0]).map(a => a[1]); }
    const drawAll = () => { gl.vertexAttrib4f(3, 0, 0, 0, 1); gl.vertexAttrib4f(4, 1, 0, .5, 1); for (const d of draws) { gl.bindVertexArray(d.v); if (d.k) gl.drawArraysInstanced(gl.TRIANGLES, 0, d.n, d.k); else if (d.e) gl.drawElements(gl.TRIANGLES, d.n, gl.UNSIGNED_INT, 0); else if (!d.c) gl.drawArrays(gl.TRIANGLES, 0, d.n); } gl.bindVertexArray(null); };
    const lit = l => !l.k || l.k >= late[0] && l.k <= late[1] || l.k > .93;
    function sample(job, i) {
      const kind = job.kind, mode = { sky: 0, sun: 1, lamp: 2 }[kind]; let L = [0, 1, 0];
      if (mode === 0) { const y = (i + .5) / N_SKY * .97 + .03, a = i * 2.399963, s = Math.sqrt(1 - y * y); L = [Math.cos(a) * s, y, Math.sin(a) * s]; }
      if (mode === 1) { const a = i * 2.399963, R = .017 * Math.sqrt((i + .5) / N_SUN), u = V.norm(V.cross(sunDir, [0, 1, .01])), v = V.cross(sunDir, u); L = V.norm(V.add(sunDir, V.add(V.mul(u, Math.cos(a) * R), V.mul(v, Math.sin(a) * R)))); L[1] = Math.max(L[1], .02); L = V.norm(L); }
      const C = [0, 10, -45], sm = mat(ortho(330, 1, 1500), lookAt(V.add(C, V.mul(L, 700)), C, Math.abs(L[1]) > .95 ? [0, 0, 1] : [0, 1, 0]));
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      if (mode < 2) { gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.uVP, false, sm); gl.uniform1f(PS.u.uFlip, 0); gl.uniform1f(PS.u.uBare, env.bare); gl.uniform1f(PS.u.uAll, 0); drawAll(); gl.disable(gl.POLYGON_OFFSET_FILL); }
      const jx = ((i * .754877666 + .5) % 1 - .5) * 1.3, jy = ((i * .569840291 + .5) % 1 - .5) * 1.3, pj = proj.slice(); pj[8] += 2 * jx / w; pj[9] += 2 * jy / h; const u = P.u; gl.useProgram(P.p); gl.viewport(0, 0, w, h);
      const VP = mat(pj, view); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSM, false, sm); gl.uniform3fv(u.uL, L); gl.uniform3fv(u.uEye, EYE); gl.uniform2f(u.uRes, w, h); gl.uniform1i(u.uMode, mode); gl.uniform1f(u.uSnow, env.snow); gl.uniform1f(u.uBare, env.bare); gl.uniform1f(u.uAutumn, env.autumn); gl.uniform1f(u.uDry, env.dry); gl.uniform2fv(u.uLate, late); gl.uniform1i(u.uShadow, 0); gl.uniform1i(u.uRefl, 1);
      if (mode === 2) { const on = job.on, per = Math.min(24, Math.ceil(on.length / N_LAMP)), a = new Float32Array(96); let k = 0; for (let j = i; j < on.length && k < per; j += N_LAMP) { a.set([...on[j].p, on[j].power], k * 4); k++; } gl.uniform4fv(u.uLamp, a); gl.uniform1i(u.uLamps, k); gl.uniform1f(u.uN, N_LAMP); } else gl.uniform1i(u.uLamps, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.clearColor(0, 0, 0, 0);
      if (i % (mode ? 8 : 4) === 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.fR); gl.enable(gl.SCISSOR_TEST); gl.scissor(...lakeBox); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.uFlip, 1); drawAll(); gl.disable(gl.SCISSOR_TEST); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.fT); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.uVP, false, VP); gl.uniform1f(PS.u.uFlip, 0); gl.uniform1f(PS.u.uBare, env.bare); gl.uniform1f(PS.u.uAll, 1); gl.colorMask(false, false, false, false); drawAll(); gl.colorMask(true, true, true, true);
      gl.useProgram(P.p); gl.bindTexture(gl.TEXTURE_2D, tgt.r); gl.uniform1f(u.uFlip, 0); gl.depthMask(false); gl.depthFunc(gl.EQUAL); drawAll(); gl.depthFunc(gl.LESS); gl.depthMask(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, job.f); if (!i) gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(PA.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tgt.a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tgt.b); gl.uniform1i(PA.u.a, 0); gl.uniform1i(PA.u.b, 1); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.disable(gl.BLEND);
    }
    let sideSun = 0, sideLamp = 0, count = { sky: 0, sun: 0, lamp: 0 };
    const mips = () => { gl.bindTexture(gl.TEXTURE_2D, tgt.lamp[sideLamp]); gl.generateMipmap(gl.TEXTURE_2D); };
    function queue(kind) { jobs = jobs.filter(j => j.kind !== kind); const first = !done[kind], j = { kind, i: 0, n: { sky: N_SKY, sun: N_SUN, lamp: N_LAMP }[kind], first }; if (first) count[kind] = 0; if (kind === "sky") j.f = tgt.fSky; if (kind === "sun") j.f = tgt.fSun[first ? sideSun : 1 - sideSun]; if (kind === "lamp") { j.f = tgt.fLamp[first ? sideLamp : 1 - sideLamp]; j.on = order.filter(lit); } jobs.push(j); }
    // One sample at a time, and only once the graphics card has finished the last one, so the PC stays responsive.
    // Returns true when the picture should be mixed again. The first picture appears early and sharpens; later ones swap in when ready.
    let fence = null, t0 = 0, cost = 0, total = 0;
    function step(wait) {
      if (fence) { const s = gl.clientWaitSync(fence, 0, 0); if (!wait && s === gl.TIMEOUT_EXPIRED) return false; gl.deleteSync(fence); fence = null; cost = cost * .8 + (performance.now() - t0) * .2; }
      if (!jobs.length) return false; let fresh = false; const j = jobs.reduce((a, b) => b.i / b.n < a.i / a.n ? b : a); t0 = performance.now(); sample(j, j.i++); total++; if (j.first) count[j.kind] = j.i;
      if (j.i >= j.n) { jobs = jobs.filter(q => q !== j); if (!j.first) { if (j.kind === "sun") sideSun = 1 - sideSun; if (j.kind === "lamp") sideLamp = 1 - sideLamp; } count[j.kind] = j.n; done[j.kind] = true; fresh = true; } else if (j.first && total % 12 === 0) fresh = true;
      if (fresh && (j.kind === "lamp" || j.first)) mips(); if (wait) { gl.bindFramebuffer(gl.FRAMEBUFFER, j.f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); } else { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } return fresh;
    }
    function setLight(dir, on) { if (!done.sun && !jobs.some(j => j.kind === "sun") || V.dot(dir, sunDir) < .99994) { sunDir = dir; queue("sun"); } if (!done.lamp && !jobs.some(j => j.kind === "lamp") || on[0] !== late[0] || on[1] !== late[1]) { late = on; queue("lamp"); } }
    function setScene(town, e, nw, nh) { const k = JSON.stringify([town, e]), big = resize(nw, nh); if (k !== setScene.k) { setScene.k = k; env = e; build(town); } else if (!big) return false; done = {}; jobs = []; count = { sky: 0, sun: 0, lamp: 0 }; queue("sky"); return true; }
    function mixDown(m) {
      if (count.sky < 6 || !count.sun || !count.lamp) return null; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(PM.p); const u = PM.u; [["tSky", tgt.sky], ["tSun", tgt.sun[sideSun]], ["tLamp", tgt.lamp[sideLamp]], ["tAux", tgt.aux]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); });
      gl.uniform3f(u.nS, count.sky, count.sun, count.lamp); for (const k of ["cSky", "cSun", "cFog", "cSkyR"]) gl.uniform3fv(u[k], m[k]); for (const k of ["uLampI", "uFog", "uMist", "uExp", "uSatu"]) gl.uniform1f(u[k], m[k]); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); return cv;
    }
    function sky(s) { const sw = Math.min(900, Math.round(w * .42)), sh = Math.round(sw * h / w); if (sc.width !== sw || sc.height !== sh) { sc.width = sw; sc.height = sh; } gs.viewport(0, 0, sw, sh); gs.useProgram(PK.p); const u = PK.u; gs.uniform4f(u.uCam, ty * asp, ty, PITCH, 0); gs.uniform1f(u.uAsp, asp); for (const k in s) if (u[k]) Array.isArray(s[k]) ? gs.uniform3fv(u[k], s[k]) : gs.uniform1f(u[k], s[k]); gs.drawArrays(gs.TRIANGLES, 0, 3); return sc; }
    function project(p) { const m = mat(proj, view), x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(x / q * .5 + .5), (.5 - y / q * .5), 1000 / (2 * ty * q)]; }
    const shore = () => Array.from({ length: 72 }, (_, i) => { const a = i / 72 * 2 * Math.PI, k = (1 + .1 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 7)) * 1.0; return project([LAKE.x + Math.cos(a) * LAKE.rx * k, LAKE.y, LAKE.z + Math.sin(a) * LAKE.rz * k]); });
    return { setScene, setLight, step, mixDown, sky, project, shore, busy: () => jobs.length, cost: () => cost, parts: () => draws.map(d => [d.n, d.k]), finish: () => gl.finish(), get info() { return info; }, lost: () => gl.isContextLost() || gs.isContextLost(), lit };
  }
  return { create };
})();
