// Draws the land and the town once, in plain daylight colours, like an inked and tinted town view from an old chronicle.
// The layout is traced from the campaign map (1056 x 792 pixels, north at the top). app.js tints it and adds everything that moves.
// Units: the picture is always 1000 high and W wide.
"use strict";
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const KINDS = [
  ["wall", /\bwalls?\b|palisade|rampart|gate/i], ["tower", /tower|wizard|mage|arcane|observatory|spire/i],
  ["temple", /temple|church|shrine|chapel|cathedral|monastery/i], ["tavern", /tavern|\binn\b|pub|brewery/i],
  ["market", /market|bazaar|shop|store|trade/i], ["forge", /forge|smith|foundry|workshop/i],
  ["mill", /mill\b|bakery|granary/i], ["keep", /keep|castle|barrack|fort|garrison|armou?ry|guard/i],
  ["farm", /farm|field|stable|barn|ranch/i]
];
const kindOf = name => (KINDS.find(k => k[1].test(name || "")) || ["hall"])[0];
const INK = "#2b2019";

/* ---------- The map ---------- */
const WIDE = (() => {
  const L = (...a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  return {
    valley: L(-20, -900, 40, 0, 98, 66, 133, 82, 156, 112, 159, 150, 136, 187, 90, 206, 0, 212, -300, 230, -300, 600, 0, 602, 58, 616, 92, 650, 126, 673, 182, 666, 242, 642, 300, 609, 350, 592, 420, 597, 485, 588, 552, 562, 596, 572, 614, 608, 602, 652, 574, 705, 552, 765, 500, 1000, 1100, 1000, 892, 632, 864, 594, 846, 548, 847, 497, 872, 450, 908, 430, 948, 442, 982, 452, 1012, 438, 1022, 390, 1005, 330, 965, 270, 942, 212, 924, 165, 876, 116, 858, 62, 840, 22, 795, 11, 745, 26, 716, 62, 690, 110, 640, 126, 590, 98, 563, 46, 590, -60, 700, -900),
    cliffs: [L(-420, 236, -200, 214, 0, 212, 90, 206, 136, 187, 159, 150, 156, 112, 133, 82, 98, 66), L(563, 46, 590, 98, 640, 126, 690, 110, 716, 62, 745, 26, 795, 11, 840, 22, 858, 62, 876, 116, 924, 165, 942, 212, 965, 270, 1005, 330, 1022, 390, 1012, 438, 982, 452, 948, 442, 908, 430, 872, 450, 847, 497, 846, 548, 864, 594, 892, 632)], // the high ground is on the left hand, walking along
    bank: L(-420, 612, -200, 598, 0, 602, 58, 616, 92, 650, 126, 673, 182, 666, 242, 642, 300, 609, 350, 592, 420, 597, 485, 588, 552, 562, 596, 572, 614, 608, 602, 652, 574, 705, 552, 765),
    rise: L(628, 298, 607, 252, 614, 214, 652, 181, 712, 165, 775, 168, 822, 180, 872, 202, 905, 232, 916, 272, 906, 314, 880, 352, 836, 385, 780, 397, 740, 412, 692, 405, 662, 382, 640, 342), rampTo: [[638, 340, 34], [796, 174, 20]],
    city: L(28, 320, 158, 290, 200, 328, 210, 372, 285, 368, 368, 416, 402, 467, 322, 550, 242, 600, 105, 598, 55, 565, 15, 525, 12, 468, 25, 415), keep: L(56, 462, 82, 422, 134, 411, 188, 415, 218, 452, 212, 504, 168, 538, 100, 538, 62, 508),
    // The inn's gates are the stretches between corners 1-2 (to the cottages) and 6-7 (to the main road)
    inn: L(705, 208, 765, 221, 791, 236, 822, 295, 768, 348, 732, 366, 696, 364, 665, 346, 654, 275, 668, 240), innYard: L(690, 322, 692, 290, 698, 268, 722, 262, 750, 262, 752, 274, 732, 284, 720, 304, 712, 328, 698, 336),
    // Branches start and end on a corner of the road they join, so the junctions close
    roads: [[7, 200, -400, 205, -200, 215, -60, 232, 10, 262, 55, 330, 150, 400, 228, 450, 275, 520, 340, 590, 420, 645, 475, 700, 530, 740, 580, 790, 645, 830, 710, 850, 800, 860, 1000], [5, 330, 150, 322, 215, 280, 290, 232, 330, 216, 352, 208, 374], [4, 186, 232, 206, 241, 225, 290, 232, 330], [5, 232, 330, 300, 325, 360, 322, 405, 322, 480, 325, 560, 332, 632, 340], [4, 450, 275, 500, 308, 560, 332], [4, 632, 340, 640, 420, 645, 475], [4, 405, 322, 403, 350, 396, 374], [4, 500, 308, 497, 284, 496, 244], [4, 322, 215, 285, 226, 240, 240, 206, 241], [5, 632, 340, 650, 351, 667, 360, 680.5, 354, 691, 337, 700, 312, 706, 286, 724, 270, 750, 264, 768, 250, 778, 228.5, 786, 204, 790, 180, 780, 162, 762, 156, 744, 160, 726, 154]].map(a => ({ w: a[0], p: L(...a.slice(1)) })),
    streets: [[212, 372, 195, 392, 150, 398, 100, 392, 32, 400], [212, 372, 222, 420, 240, 455, 244, 500, 222, 545, 165, 568, 100, 562, 52, 532, 34, 480, 48, 430, 95, 398], [222, 412, 270, 440, 300, 480, 292, 530, 250, 575], [100, 392, 92, 345, 110, 312], [235, 392, 325, 392, 368, 430], [165, 395, 172, 345, 150, 310], [134, 540, 134, 566]].map(a => L(...a)),
    fields: [[230, 152, 41, 50, -.16], [475, 153, 80, 70, -.2], [464, 440, 66, 58, .06]], yards: [[110, 236, 50, 18, -.06], [598, 215, 40, 40, .5], [476, 357, 18, 15, 0]],
    lake: [350, 470, 31, 33], north: L(158, 118, 174, 94, 192, 72, 250, 37, 290, 20, 345, 28, 440, 27, 530, 26, 563, 53), south: L(620, 596, 642, 603, 690, 592, 738, 578, 785, 566, 820, 557, 847, 548),
    trees: [[25, 100, 9, 34], [292, 115, 3, 14], [342, 182, 4, 18], [428, 232, 4, 18], [445, 72, 1, 0], [362, 96, 1, 0], [276, 46, 1, 0], [655, 82, 1, 0], [788, 100, 17, 42], [965, 388, 7, 24], [845, 200, 1, 0], [862, 266, 1, 0], [604, 376, 1, 0], [467, 304, 2, 8], [552, 490, 4, 20], [770, 502, 6, 26], [650, 545, 1, 0], [646, 646, 1, 0], [410, 646, 2, 8], [492, 630, 5, 28], [120, 627, 1, 0], [192, 646, 1, 0], [922, 474, 1, 0], [436, 290, 1, 0], [234, 206, 1, 0], [243, 268, 1, 0], [586, 400, 1, 0], [700, 437, 1, 0], [325, 505, 5, 14], [392, 492, 2, 8], [178, 536, 5, 14], [95, 566, 3, 12], [205, 505, 3, 10], [262, 398, 2, 6], [800, 250, 3, 12], [748, 330, 2, 9]]
  };
})();

function buildScene(g, W, town, env) {
  let r = rng(77), nib = 1; const lights = [], smokes = [], items = [], pick = a => a[Math.floor(r() * a.length)], lerp = (a, b, t) => a + (b - a) * t, sat = v => Math.min(1, Math.max(0, v)), snow = env.snow, m = env.month, winter = m === 11 || m < 2, autumn = m > 7 && m < 11;
  /* ---------- From map to picture ---------- */
  // Tall screens look east-north-east from the west gate, so the city is near and the inn far; wide screens look north
  const tall = W < 1000, sa = Math.sin(.44), ca = Math.cos(.44), M = tall ? (x, y) => [x * sa + y * ca + 28, 720 - x * ca + y * sa] : (x, y) => [x, y], mapY = tall ? (x, y) => (x - 28) * ca + (y - 720) * sa : (x, y) => y;
  const ML = Q => Q.map(p => M(...p)), MB = f => [...M(f[0], f[1]), f[2], f[3], f[4] - (tall ? Math.PI / 2 - .44 : 0)], G0 = tall ? 215 : 262;
  const MAP = !tall ? WIDE : { ...Object.fromEntries(["valley", "bank", "rise", "city", "keep", "inn", "innYard", "north", "south"].map(k => [k, ML(WIDE[k])])), cliffs: WIDE.cliffs.map(ML), streets: WIDE.streets.map(ML), roads: WIDE.roads.map(q => ({ w: q.w, p: ML(q.p) })), fields: WIDE.fields.map(MB), yards: WIDE.yards.map(MB), lake: [...M(WIDE.lake[0], WIDE.lake[1]), 31, 31], trees: WIDE.trees.map(q => [...M(q[0], q[1]), q[2], q[3]]) };
  const segD = (x, y, a, b) => { const p = b[0] - a[0], q = b[1] - a[1], t = sat(((x - a[0]) * p + (y - a[1]) * q) / (p * p + q * q || 1)); return Math.hypot(x - a[0] - p * t, y - a[1] - q * t); };
  const pathD = (P, x, y) => { let d = 1e9; for (let i = 1; i < P.length; i++) d = Math.min(d, segD(x, y, P[i - 1], P[i])); return d; };
  const polyD = (P, x, y) => { let on = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) on = !on; } const d = Math.min(pathD(P, x, y), segD(x, y, P[0], P[P.length - 1])); return on ? -d : d; };
  const fit = tall ? W / 1000 : Math.min(1, W / 1700), S = y => (tall ? lerp(1.2, 1.76, sat(y / 930)) : lerp(1.16, 1.74, sat(y / 640))) * fit + Math.min(0, y) * .0011;
  const high = (x, y) => { let h = 0; if (mapY(x, y) < 470 && polyD(MAP.valley, x, y) > 0) h = 27; const k = polyD(MAP.keep, x, y); if (k < 30) h += 12 * (1 - sat(k / 30)) ** 1.4; const i = polyD(MAP.rise, x, y); if (i < 0) h += 13 * sat(-i / 9); return h; };
  const flat = (x, y) => [W / 2 + (x - 508) * S(y), tall ? 352 + y * .45 + Math.max(0, y) * y * .00011 : y < 0 ? 398 + y * .52 : 398 + y * .62 + y * y * .00029], P = (x, y) => { const p = flat(x, y); return [p[0], p[1] - high(x, y) * S(y)]; };

  /* ---------- Pen and wash ---------- */
  let ox = 0, oy = 0, ok = 1;
  const at = (x, y, k, f) => { const o = [ox, oy, ok]; g.save(); g.translate(x, y); g.scale(k, k); ox += x * ok; oy += y * ok; ok *= k; f(); g.restore(); [ox, oy, ok] = o; };
  const pen = (w = 1.15, a = 1) => { g.strokeStyle = `rgba(43,32,25,${a})`; g.lineWidth = w * nib / ok; }, trace = (p, close) => { g.beginPath(); for (const q of p) g.lineTo(q[0], q[1]); if (close) g.closePath(); };
  const shape = (p, fill, w = 1.15) => { trace(p, true); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { pen(w); g.stroke(); } }, line = (w, a, ...p) => { pen(w, a); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const hatch = (p, gap = 3, a = .5, sl = .7) => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), h = y1 - y0; g.save(); trace(p, true); g.clip(); pen(.7, a); g.beginPath(); for (let x = x0 - h * sl; x < x1; x += gap / ok) { g.moveTo(x, y1); g.lineTo(x + h * sl, y0); } g.stroke(); g.restore(); };
  const win = (x, y, w, h) => { g.fillStyle = "#3b4152"; g.fillRect(x, y, w, h); pen(.8); g.strokeRect(x, y, w, h); lights.push({ x: ox + x * ok, y: oy + y * ok, w: w * ok, h: h * ok, k: r(), p: r() * 7 }); };
  const lamp = (x, y) => lights.push({ x: ox + (x - 1.5) * ok, y: oy + (y - 1.5) * ok, w: 3 * ok, h: 3 * ok, k: 0, p: r() * 7 });
  g.lineJoin = "round"; g.lineCap = "round";
  const C = snow ? { land: "#e9e7df", land2: "#d9d9d4", high: "#e2e1da", dirt: "#c9bfae", rock: "#b9ae9c", field: "#dcd8cb", pave: "#d9d2c3" } : winter ? { land: "#b7b083", land2: "#a19c6c", high: "#a9a577", dirt: "#d0b88c", rock: "#bfae8f", field: "#a98d5f", pave: "#d3c4a2" } : { land: "#b0b478", land2: "#959f62", high: "#a1a86c", dirt: "#d3ba8a", rock: "#c1af8d", field: autumn ? "#b39459" : "#cdb064", pave: "#d5c6a3" };
  const LEAF = snow ? ["#aab0a2", "#b9bdb0", "#9aa294"] : autumn ? ["#b0793f", "#a2603a", "#a08a48", "#7f8450"] : winter ? ["#7c7f55", "#8a8559", "#6d7450", "#94815a"] : ["#74854d", "#85935a", "#667a48"], FIR = snow ? ["#8f9c90", "#a3ada1"] : ["#5d6f4c", "#677a55", "#536545"];
  const ROOF = ["#a9573e", "#9a4a35", "#b7694a", "#8f5142", "#a86048", "#7d6656"], WALL = ["#eadbb9", "#e2cfa6", "#efe3c6", "#dac69e"], STONE = "#cfc2a7", STONE2 = "#b9ab90", WOOD = ["#a98761", "#967551", "#b5946d"], WHITE = "#f7f5ee";

  // Mountains, drawn one by one as on old charts: a jagged outline, a crooked ridge and a hatched shadow side
  const mountain = (x, y, w, h, c) => {
    const edge = (a, b, n, j) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = i && i < n ? (r() - .5) * j : 0; return [lerp(a[0], b[0], t) + q, lerp(a[1], b[1], t ** 1.12) + q * .5]; }), top = [x + (r() - .5) * w * .12, y - h];
    const l = edge(top, [x - w / 2, y], 9, w * .05), q = edge(top, [x + w / 2, y], 9, w * .05), mid = edge(top, [x + w * .1, y], 8, w * .11), body = [...l.slice().reverse(), ...q.slice(1)], dark = [...mid, ...q.slice().reverse()];
    shape(body, c, 0); g.save(); trace(body, true); g.clip(); const cap = y - h * (snow ? .35 : winter ? .7 : .86); g.fillStyle = WHITE; g.beginPath(); g.moveTo(x - w, y - h - 9); for (let i = 0; i <= 16; i++) g.lineTo(x - w / 2 + w * i / 16, cap + (i % 2 ? h * .09 : -h * .05) + (r() - .5) * h * .07); g.lineTo(x + w, y - h - 9); g.fill();
    trace(dark, true); g.fillStyle = "rgba(74,66,70,.2)"; g.fill(); g.restore(); hatch(dark, 4.2, .42, -.55); line(1, .8, ...mid.flat());
    for (let i = 1; i < 6; i++) { const a = l[i + 2], k = h * (.1 + r() * .1); line(.8, .55, a[0] + w * .03, a[1] + 2, a[0] + w * .06 + k * .25, a[1] + k); } pen(1.7); trace(body); g.stroke();
  };
  // The land itself, with tufts of grass and long contour strokes
  const gr = g.createLinearGradient(0, G0 - 8, 0, 1000);
  { gr.addColorStop(0, C.high); gr.addColorStop(.35, C.land); gr.addColorStop(1, C.land2); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 1000); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, G0 + 3 * Math.sin(x / 130 + 1) + 1.5 * Math.sin(x / 47)); g.lineTo(W + 12, 1000); g.fill(); pen(1.3); g.beginPath(); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, G0 + 3 * Math.sin(x / 130 + 1) + 1.5 * Math.sin(x / 47)); g.stroke(); }
  for (let i = 0; i < 70; i++) { const y = G0 + 82 + r() * (580 + 338 - G0), x = r() * W, w = 40 + r() * 120; line(.8, .22, x, y, x + w * .3, y - 4, x + w * .7, y - 5, x + w, y - 1); }
  for (let i = 0; i < W * .9; i++) { const y = G0 + 22 + r() * (978 - G0), x = r() * W, k = .5 + (y - 360) / 800; line(.8, .42, x - 3 * k, y - 3 * k, x - k, y); line(.8, .42, x, y - 5 * k, x, y); line(.8, .42, x + 3 * k, y - 3.5 * k, x + k, y); }

  const X = f => f * W, curve = (Q, n = 14) => { const o = []; for (let i = 0; i < Q.length - 1; i++) { const a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(Q.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n; o.push([0, 1, 2].map(k => k === 2 ? lerp(b[2], c[2], t) : .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } } o.push(Q[Q.length - 1]); return o; };

  // Hill under the inn
  { const O = MAP.rise, base = curve([O[O.length - 1], ...O, O[0], O[1]].map(p => [...p, 0]), 8).slice(8, -8).map(p => flat(p[0] + (r() - .5) * 2, p[1] + (r() - .5) * 2)), top = base.map(p => [p[0], p[1] - 19 * fit]), ramps = WIDE.rampTo.map(([x, y, d]) => { const p = M(x, y), q = flat(...p); return [q[0], q[1], d * S(p[1])]; });
    const edge = p => sat(Math.min(...ramps.map(q => Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.5) / q[2])) * 1.6 - 1.6); shape(top, gr, 0); // the edge fades out where a road goes up
    for (let i = 0; i < base.length - 1; i++) { const a = top[i], b = top[i + 1], e = edge(base[i]); if (e < .05) continue; line(1.3, Math.min(1, e * 1.5), ...a, ...b); if (b[0] < a[0] && i > base.length * .3) for (let k = 0; k < 4; k++) { const t = k / 4, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t); line(.9, .6 * e, x, y, x + (r() - .5) * 3, y + (10 + r() * 9) * e); } } }


  /* ---------- The country around, from the area map: ground, water and roads ---------- */
  // Wide screens look north: the mountains and Evermore Swamp lie west, Griffon's Peak east. Tall screens look at Griffon's Peak
  // Roads and rivers run on to the skyline and go over it, so nothing may be drawn above it
  const under = () => { g.save(); g.beginPath(); g.moveTo(0, 1000); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, G0 + 3 * Math.sin(x / 130 + 1) + 1.5 * Math.sin(x / 47)); g.lineTo(W + 12, 1000); g.clip(); };
  const ribbons = (list, c, edge, pass) => { g.strokeStyle = pass ? c : INK; for (const o of list) for (let i = 1; i < o.length; i++) { g.lineWidth = o[i][2] + (pass ? 0 : edge * Math.min(1, .15 + o[i][2] / 4)); g.beginPath(); g.moveTo(o[i - 1][0], o[i - 1][1]); g.lineTo(o[i][0], o[i][1]); g.stroke(); } };
  const soil = (x, y, rx, ry, c, n = 26) => { for (const [q, a] of [[1.22, .35], [1, .55], [.76, .8]]) { g.beginPath(); for (let i = 0; i <= n; i++) { const t = i % n / n * 6.2832, k = q * (1 + .1 * Math.sin(t * 5 + x) + .07 * Math.sin(t * 9 + y)); g.lineTo(x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k); } g.globalAlpha = a; g.fillStyle = c; g.fill(); } g.globalAlpha = 1; };
  const rivers = [], lakes = [], bare = snow ? "#cdc4b4" : "#a98f66";
  // In the water, or on a road? h is the height of what stands there, so that it does not hide them either
  const wet = (x, y, h = 0) => lakes.some(p => Math.hypot((x - p[0]) / (p[2] * 1.1 + 3), (y - p[1]) / (p[3] * 1.15 + 2 + (y > p[1] ? h : 0))) < 1) || along(rivers, x, y, h), along = (L, x, y, h = 0) => L.some(o => o.some(q => Math.abs(q[0] - x) < q[2] * .6 + 5 && y > q[1] - q[2] * .5 - 2 && y < q[1] + q[2] * .5 + 2 + h));
  const rocks = (x, y, w, h, n) => { for (let i = 0; i < n; i++) { const a = x + (r() - .5) * w, b = y + r() * h, k = 1.2 + r() * 3.4; shape([[a - k, b], [a - k * .4, b - k], [a + k * .6, b - k * .8], [a + k, b]], "#b39c80", .8); } };
  const roads = MAP.roads.map(q => curve(q.p.map(p => [...p, q.w])).filter(q => q[1] > (tall ? -90 : -186)).map(q => [...P(q[0], q[1]), q[2] * S(q[1]) * .8])), north = roads[0][0], bridges = [];
  {
    const near = r, pools = [], pool = (x, y, rx, ry) => { lakes.push([x, y, rx, ry]); const q = new Path2D(); for (let i = 0; i <= 30; i++) { const t = i % 30 / 30 * 6.2832, k = 1 + .09 * Math.sin(t * 3 + x) + .05 * Math.sin(t * 7); q.lineTo(x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k); } q.closePath(); pools.push(q); }, river = (...Q) => rivers.push(curve(Q)), road = (...Q) => roads.push(curve(Q)); r = rng(31); nib = .72;
    if (tall) {
      river([X(-.03), G0 + 58, 9], [X(.07), G0 + 50, 8], [X(.13), G0 + 40, 6], [X(.22), G0 + 35, 4.4], [X(.27), G0 + 26, 3], [X(.215), G0 + 15, 1.8], [X(.25), G0 + 6, 1], [X(.235), G0 - 6, .4]);
      road([X(-.04), G0 + 122, 7], [X(.12), G0 + 108, 6.6], [X(.25), G0 + 86, 5.8], [X(.34), G0 + 70, 5.2], [X(.39), G0 + 56, 4.5], [X(.4), G0 + 40, 3.4], [X(.33), G0 + 24, 2.4], [X(.365), G0 + 11, 1.4], [X(.345), G0 + 3, .8], [X(.355), G0 - 6, .4]); road([X(.39), G0 + 56, 4.4], [X(.5), G0 + 45, 3.8], [X(.6), G0 + 30, 2.6], [X(.72), G0 + 12, 1.4]);
    } else {
      const c = Math.min(1.15, W / 1778), [rx, ry] = north, fork = P(215, -60);
      for (const [x, y, w, h] of [[.13, 12, 210, 88], [.035, 16, 280, 150], [.18, 20, 170, 58], [.085, 30, 270, 168], [-.005, 40, 300, 196], [.142, 38, 200, 84], [.05, 56, 230, 98]]) { soil(X(x), G0 + y - 1, w * c * .56, 9, bare); mountain(X(x), G0 + y, w * c, h, "#bda384"); soil(X(x), G0 + y + 3, w * c * .53, 5, bare); rocks(X(x), G0 + y + 1, w * c * 1.08, 9, 20); }
      soil(X(.13), G0 + 62, X(.15), 22, C.high); soil(X(.15), G0 + 68, X(.125), 24, snow ? "#c3c4b4" : "#86825a"); pool(X(.203), G0 + 69, X(.034), 8); pool(X(.1), G0 + 80, X(.02), 5);
      river([X(.21), G0 + 66, 8], [X(.236), G0 + 52, 6.4], [X(.258), G0 + 38, 4.8], [X(.25), G0 + 21, 3], [X(.264), G0 + 10, 1.7], [X(.255), G0 + 3, .9], [X(.26), G0 - 6, .4]);
      river([X(.215), G0 + 70, 10], [X(.255), G0 + 74, 11], [X(.29), G0 + 66, 10], [rx - 46, G0 + 43, 8.5], [rx + 6, G0 + 33, 7.4], [rx + 90, G0 + 34, 6.4], [rx + 170, G0 + 28, 5], [X(.5), G0 + 25, 3.8], [X(.545), G0 + 18, 2.6], [X(.525), G0 + 10, 1.6], [X(.545), G0 + 3, .9], [X(.538), G0 - 6, .4]);
      pool(X(.41), G0 + 9, X(.012), 2.6);
      // North over the river; a branch along the river's far side to the swamp tower; and the road east past Griffon's Peak
      road([rx, ry, north[2]], [rx - 4, G0 + 47, 5], [rx, G0 + 33, 4.4], [rx + 10, G0 + 21, 3], [rx + 7, G0 + 11, 1.8], [rx + 14, G0 + 3, .9], [rx + 10, G0 - 6, .4]); bridges.push([rx - 1, G0 + 33, 5, 7]);
      road([rx + 10, G0 + 21, 2.8], [X(.29), G0 + 22, 2.6], [X(.254), G0 + 28, 2.6], [X(.196), G0 + 41, 2.6]); bridges.push([X(.2535), G0 + 28, 8, 3.4, 1]);
      road([...fork, 6], [X(.41), G0 + 106, 6.2], [X(.5), G0 + 98, 6], [X(.575), G0 + 84, 5.6], [X(.63), G0 + 67, 5], [X(.68), G0 + 52, 4.2], [X(.7), G0 + 38, 3.4], [X(.69), G0 + 24, 2.6], [X(.635), G0 + 13, 1.7], [X(.645), G0 + 4, .9], [X(.638), G0 - 6, .4]); road([X(.68), G0 + 52, 4.2], [X(.74), G0 + 44, 3.6], [X(.8), G0 + 30, 2.6], [X(.86), G0 + 10, 1.4]);
    }
    under();
    // Soft washes of colour over the meadows, and low knolls outside the valley
    for (let i = 0; i < 44; i++) { const y = G0 + 14 + Math.sqrt(r()) * 700, k = .35 + (y - G0) / 620, x = r() * W, rx = (70 + r() * 130) * k, ry = (9 + r() * 15) * k; g.fillStyle = i % 3 ? (snow ? "#b9bcae" : "#7f8a4e") : (snow ? "#ffffff" : "#d3c78f"); for (const q of [1.25, 1, .7]) { g.globalAlpha = .06; g.beginPath(); for (let j = 0; j <= 28; j++) { const t = j % 28 / 28 * 6.2832, e = q * (1 + .13 * Math.sin(t * 3 + i) + .07 * Math.sin(t * 7 + i * 2)); g.lineTo(x + Math.cos(t) * rx * e, y + Math.sin(t) * ry * e); } g.fill(); } } g.globalAlpha = 1;
    for (let i = 0, n = 0; i < 400 && n < 34; i++) { const [mx, my] = [508 + (r() - .5) * W * 1.1, -190 + r() * 960], k = S(my), [x, y] = flat(mx, my), w = (46 + r() * 60) * k, h = (6 + r() * 7) * k; if (polyD(MAP.valley, mx, my) < 45 || y < G0 + 70 || [-.5, -.25, 0, .25, .5].some(e => wet(x + e * w, y, 12) || along(roads, x + e * w, y, 16))) continue; n++;
      const o = []; for (let j = 0; j <= 12; j++) { const t = j / 12; o.push([x + (t - .5) * w, y - h * Math.sin(t * 3.1416) ** 1.3 * (1 + .25 * Math.sin(t * 5 + i))]); } pen(1, .6); trace(o); g.stroke(); for (let j = 6; j < 12; j++) for (const e of [0, .5]) { const a = o[j], b = o[j + 1], u = lerp(a[0], b[0], e), v = lerp(a[1], b[1], e); line(.8, .4, u, v + 1, u + 2 * k, v + 2 + (y - v) * .55); } }
    // Strip fields around the far villages
    const plots = (x, y, k, n, m) => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const w = 25 * k, h = 8 * k, a = x + (i - n / 2) * w * 1.08 - j * 5 * k + (r() - .5) * 2, b = y + (j - m / 2) * h * 1.15, q = [[a + 4 * k, b], [a + 4 * k + w, b - k], [a + w, b + h], [a, b + h + k]]; if (r() < .12 || q.some(e => wet(...e, 3) || along(roads, ...e, 3))) continue; g.globalAlpha = .8; shape(q, pick([C.field, "#b99b68", snow ? C.land : "#a3a35f"]), 0); g.globalAlpha = 1; shape(q, null, .8); for (let l = 1; l < 5; l++) line(.55, .45, lerp(q[0][0], q[1][0], l / 5), lerp(q[0][1], q[1][1], l / 5), lerp(q[3][0], q[2][0], l / 5), lerp(q[3][1], q[2][1], l / 5)); } };
    for (const a of tall ? [[.09, 80, .5, 3, 2], [.55, 20, .26, 4, 2], [.44, 82, .5, 3, 2]] : [[.412, 60, .5, 3, 3], [.49, 72, .6, 4, 3], [.41, 27, .32, 3, 1], [.54, 48, .46, 4, 3], [.612, 45, .46, 3, 2], [.7, 13, .28, 4, 2], [.752, 27, .32, 3, 2]]) plots(X(a[0]), G0 + a[1], a[2], a[3], a[4]);
    const WATER = snow ? "#a9bfc0" : "#93b0ab"; for (const pass of [0, 1]) { ribbons(rivers, WATER, 1.8, pass); for (const q of pools) if (pass) { g.fillStyle = WATER; g.fill(q); } else { g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(q); } }
    for (const o of rivers) for (let i = 3; i < o.length; i += 4) if (o[i][2] > 3.6) { const [x, y, w] = o[i], e = (r() - .5) * w * .5; line(.7, .45, x - w * .7, y + e, x - w * .2, y + e - 1, x + w * .4, y + e); }
    for (const [x, y, a, b] of lakes) for (let i = 0; i < a * 1.1; i++) { const t = r() * 6.2832, u = x + Math.cos(t) * a * 1.04, v = y + Math.sin(t) * b * 1.05, h = 1.5 + r() * (1.5 + b * .45); if (!along(rivers, u, v)) line(.6, .7, u, v + .5, u + r() - .5, v - h); }
    g.restore(); r = near; nib = 1;
  }
  // Every road is inked first and filled after, so all the junctions are open
  under(); for (const pass of [0, 1]) ribbons(roads, C.dirt, 2, pass); g.restore();
  for (const o of roads) for (let i = 4; i < o.length; i += 6) if (o[i][2] > 3.5) { const x = o[i][0] + (r() - .5) * 3, y = o[i][1] + (r() - .5) * 2; line(.8, .32, x, y, x + 5, y - .6); }
  for (const [x, y, w, h, flatways] of bridges) { shape([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], WOOD[2], .9); if (flatways) { for (let i = -2; i < 3; i++) line(.6, .6, x + i * w * .35, y - h, x + i * w * .35, y + h); for (const e of [-1, 1]) line(1.2, 1, x - w, y + e * h, x - w, y + e * h - 2.5, x + w, y + e * h - 2.5, x + w, y + e * h); } else { for (let i = -2; i < 3; i++) line(.6, .6, x - w, y + i * h * .35, x + w, y + i * h * .35); for (const e of [-1, 1]) line(1.3, 1, x + e * w, y + h, x + e * w, y + h - 4, x + e * w, y - h - 3, x + e * w, y - h); } }

  // Fields with furrows and a cross path, and fenced yards
  const box = f => { const c = Math.cos(f[4]), s = Math.sin(f[4]); return (a, b) => P(f[0] + a * f[2] * c - b * f[3] * s, f[1] + a * f[2] * s + b * f[3] * c); };
  const inBox = (L, x, y, d) => L.some(f => { const c = Math.cos(f[4]), s = Math.sin(f[4]), a = x - f[0], b = y - f[1]; return Math.abs(a * c + b * s) < f[2] + d && Math.abs(b * c - a * s) < f[3] + d; });
  MAP.fields.forEach((f, n) => { const q = box(f); for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const e = .05, a = i + (i ? .03 : e), b = i + 1 - (i ? e : .03), c = j + (j ? .03 : e), d = j + 1 - (j ? e : .03); shape([q(a, c), q(b, c), q(b, d), q(a, d)], (i + j + n) % 2 ? C.field : snow ? C.land : "#b99b68", 1); for (let k = 1; k < 9; k++) { const t = lerp(a, b, k / 9), u = q(t, c), v = q(t, d); line(.85, .55, ...u, ...v); } } });
  const fence = f => { const q = box(f), K = [[-1.05, -1.07], [1.05, -1.07], [1.05, 1.07], [-1.05, 1.07]]; for (let i = 0; i < 4; i++) { const a = K[i], b = K[(i + 1) % 4], n = 9; for (let j = 0; j < n; j++) { const u = q(lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)), v = q(lerp(a[0], b[0], (j + 1) / n), lerp(a[1], b[1], (j + 1) / n)); items.push({ y: u[1], f: () => { line(1.5, .95, u[0], u[1], u[0], u[1] - 8); if (j !== 4) { line(1, .9, u[0], u[1] - 6.5, v[0], v[1] - 6.5); line(1, .9, u[0], u[1] - 3, v[0], v[1] - 3); } } }); } } };
  for (const f of MAP.yards) { const q = box(f); shape([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], C.dirt, 0); fence(f); }

  { const Q = MAP.innYard, n = Q.length; shape(curve([Q[n - 1], ...Q, Q[0], Q[1]].map(p => [...p, 0]), 6).slice(6, -6).map(p => P(p[0], p[1])), C.dirt, 0); }

  // Ground inside the city, the keep hill, and the lake
  shape(MAP.city.map(p => flat(...p)), C.pave, 1.2); for (let i = 0; i < 700; i++) { const [x, y] = M(10 + r() * 390, 290 + r() * 310); if (polyD(MAP.city, x, y) > -4) continue; const p = P(x, y); pen(.7, .4); g.beginPath(); g.arc(p[0], p[1], 2.2, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  // The castle courtyard: paved, open, and entered through its gate
  const spire = tall ? M(142, 442) : [164, 462]; // where the wizard tower stands
  { const yard = MAP.keep.map(p => P(...p)), gate = tall ? M(59, 485) : [134, 538], mid = (town.projects || []).some(p => kindOf(p.name) === "tower") ? spire : M(134, 480); shape(yard, snow ? "#e4dfd2" : "#ddcfae", 1); for (let i = 0; i < 330; i++) { const [x, y] = M(50 + r() * 175, 408 + r() * 135); if (polyD(MAP.keep, x, y) > -5) continue; const p = P(x, y); line(.7, .32, p[0] - 2.6, p[1], p[0] + 2.6, p[1]); } const way = [0, .2, .4, .6, .8, 1].map(t => P(lerp(gate[0], mid[0], t), lerp(gate[1], mid[1], t))); for (const [w, c] of [[13, "rgba(43,32,25,.35)"], [11.4, C.dirt]]) { g.strokeStyle = c; g.lineWidth = w * fit; trace(way); g.stroke(); } }
  const [lx, ly] = flat(MAP.lake[0], MAP.lake[1]), lk = S(MAP.lake[1]), water = { x: lx, y: ly, rx: MAP.lake[2] * lk, ry: MAP.lake[3] * .86 }, lake = new Path2D();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * 2 * Math.PI, k = 1 + .07 * Math.sin(a * 3 + 1) + .04 * Math.sin(a * 5); lake.lineTo(water.x + Math.cos(a) * water.rx * k, water.y + Math.sin(a) * water.ry * k); }
  lake.closePath(); g.fillStyle = snow ? "#a9bfc0" : "#93b0ab"; g.fill(lake); pen(1.7); g.stroke(lake); g.save(); g.clip(lake); for (let i = 0; i < 46; i++) { const x = lx + (r() - .5) * water.rx * 2, y = ly + (r() - .5) * water.ry * 2, w = 6 + r() * 16; line(.8, .5, x, y, x + w * .25, y - 1.3, x + w * .5, y, x + w * .75, y - 1.3, x + w, y); } g.restore();
  for (let i = 0; i < 26; i++) { const a = (i < 15 ? 2.5 + i * .09 : 5.3 + (i - 15) * .07), x = lx + Math.cos(a) * water.rx * .97, y = ly + Math.sin(a) * water.ry * .97, h = 6 + r() * 6; line(1, .8, x, y + 1, x + (r() - .5) * 3, y - h); if (i % 3 === 0) line(2.2, .8, x, y - h * .8, x, y - h - 1); }

  /* ---------- Buildings ---------- */
  const mirror = (p, d) => p.map(q => [q[0] * d, q[1]]);
  // A gabled block seen from a corner: gable end a wide, long side b, walls h, roof rh
  const block = (a, b, h, rh, d, wall, tile, o = {}) => {
    const G = .2, L = .27, A = [0, 0], B2 = [-a, -a * G], D = [b, -b * L], up = (p, q) => [p[0], p[1] - q], ap = [-a / 2, -a * G / 2 - h - rh], ar = [b - a / 2, ap[1] - b * L], q = p => mirror(p, d), ov = 1.6;
    shape(q([A, B2, up(B2, h), ap, up(A, h)]), wall); shape(q([A, D, up(D, h), up(A, h)]), wall, 0); trace(q([A, D, up(D, h), up(A, h)]), true); g.fillStyle = "rgba(84,62,44,.2)"; g.fill(); pen(); g.stroke();
    if (o.stone) { for (let i = 1; i * 5 < h; i++) { line(.7, .4, ...q([[0, -i * 5]]).flat(), ...q([[b, -b * L - i * 5]]).flat()); line(.7, .4, 0, -i * 5, -a * d, -a * G - i * 5); } hatch(q([A, D, up(D, h), up(A, h)]), 4, .28); }
    else { const t = h * .52; line(1, .85, -a * d, -a * G - t, 0, -t, b * d, -b * L - t); for (const u of o.posts || [.33, .66]) line(1, .85, b * u * d, -b * u * L, b * u * d, -b * u * L - h); line(1, .85, -a / 2 * d, -a * G / 2, -a / 2 * d, ap[1] + rh * .15); line(1, .85, -a * d, -a * G - h, 0, -h); if (a > 9) { line(.9, .75, -a * d, -a * G - t, -a / 2 * d, -a * G / 2 - h); line(.9, .75, 0, -t, -a / 2 * d, -a * G / 2 - h); } }
    // roof: far slope edge, then the near slope with its courses
    const e0 = [ov, -h + ov * 1.1], e1 = [b + ov, -b * L - h + ov * .8], r0 = [ap[0] - ov * .3, ap[1] - .6], r1 = [ar[0] + ov, ar[1] - .8], near = q([e0, e1, r1, r0]); shape(q([r0, [-a - ov, -a * G - h + ov * 1.4], [-a - ov * .2, -a * G - h + ov * 2], [ap[0], ap[1] + 1.8]]), tile); shape(near, snow ? WHITE : tile, 1.25);
    const n = o.rows || 4; if (!snow) for (let i = 1; i < n; i++) { const t = i / n; line(.75, .5, ...q([[lerp(e0[0], r0[0], t), lerp(e0[1], r0[1], t)]]).flat(), ...q([[lerp(e1[0], r1[0], t), lerp(e1[1], r1[1], t)]]).flat()); } if (!snow) for (let i = 0; i < b / 2.4; i++) { const u = r(), t = Math.floor(r() * n) / n, w = 1 / n, X = (u2, v) => q([[lerp(lerp(e0[0], e1[0], u2), lerp(r0[0], r1[0], u2), v), lerp(lerp(e0[1], e1[1], u2), lerp(r0[1], r1[1], u2), v)]])[0]; line(.7, .45, ...X(u, t), ...X(u, t + w)); }
    const wn = (u, v, w = 2.6, k = 3.4) => win((b * u - w / 2) * d - (d < 0 ? w * 0 : 0) - (d < 0 ? w : 0) + (d < 0 ? w / 1 : 0), -b * u * L - h * v - k, w, k), gn = (u, v, w = 2.6, k = 3.4) => win(-a * u * d - w / 2, -a * u * G - h * v - k, w, k);
    return { wn, gn, ap: q([ap])[0], ar: q([ar])[0], top: ap[1] };
  };
  const doorAt = (x, y, w, h) => { g.fillStyle = "#6a4a32"; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h * .65); g.quadraticCurveTo(x, y - h * 1.2, x + w / 2, y - h * .65); g.lineTo(x + w / 2, y); g.closePath(); g.fill(); pen(1); g.stroke(); };
  const chimney = (x, y, h) => { shape([[x - 1.6, y], [x + 1.6, y], [x + 1.6, y - h], [x - 1.6, y - h]], "#b59a7f", 1); smokes.push({ x: ox + x * ok, y: oy + (y - h) * ok, p: r() * 9 }); };
  const house = big => { const d = r() < .5 ? 1 : -1, a = 9 + r() * 3 + big * 2, b = 11 + r() * 6 + big * 4, h = (r() < .55 ? 13 : 8.5) + big * 2, q = block(a, b, h, 7.5 + r() * 4 + big, d, pick(WALL), pick(ROOF)); if (r() < .6) chimney(q.ap[0] + b * .55 * d, q.top - b * .55 * .27 + 3, 6.5); if (h > 11) { q.wn(.25, .56); q.wn(.72, .56); q.gn(.5, .58); } if (r() < .7) q.wn(.75, .12); doorAt(b * .4 * d, -b * .4 * .27, 3.4, 5.4); };
  // Round tower with battlements or a tiled cap
  const round = (R, h, o = {}) => { const e = R * .3, c = o.c || STONE; g.beginPath(); g.moveTo(-R, -h); g.lineTo(-R * 1.05, 0); g.ellipse(0, 0, R * 1.05, e, 0, Math.PI, 0, true); g.lineTo(R, -h); g.closePath(); g.fillStyle = c; g.fill(); pen(1.25); g.stroke(); pen(.75, .5); for (let i = 0; i < 6; i++) { const x = R * (.3 + i * .125); g.beginPath(); g.moveTo(x, -h); g.lineTo(x, e * Math.sqrt(1 - (x / R / 1.05) ** 2)); g.stroke(); } for (let i = 0; i < h * R / 26; i++) { const x = (r() - .75) * R, y = -r() * h * .95; line(.7, .45, x, y, x + 2.4, y); }
    const w = R * 1.2, H = o.crown || 5; shape([[-R, -h], [-w, -h - 2.4], [-w, -h - H - 2], [w, -h - H - 2], [w, -h - 2.4], [R, -h]], c, 1.1); if (o.cap) { const k = o.cap, y = -h - H - 1.5; shape([[-w * 1.16, y], [0, y - k], [w * 1.16, y]], snow ? WHITE : o.tile || ROOF[0], 1.3); if (!snow) { for (let i = 1; i < 5; i++) { const t = i / 5; line(.75, .5, -w * 1.16 * (1 - t), y - k * t, 0, y - k * t + 1.6, w * 1.16 * (1 - t), y - k * t); } hatch([[0, y - k], [w * 1.16, y], [w * .2, y]], 2.6, .5, -.5); } line(1.1, 1, 0, y - k, 0, y - k - 4); } else for (let i = 0; i < 5; i++) { const x = -w + i * w * .44; shape([[x, -h - H - 2], [x, -h - H - 5], [x + w * .24, -h - H - 5], [x + w * .24, -h - H - 2]], snow ? WHITE : c, 1); } for (const [x, y] of o.win || [[-1.2, h * .6]]) win(x, -y - 4, 2.4, 4.6); };
  const flag = (x, y, c) => { line(1.2, 1, x, y, x, y - 17); shape([[x, y - 17], [x + 13, y - 14.5], [x + 9, y - 12.5], [x + 13, y - 10], [x, y - 9]], c, 1); };
  const teeth = (p, q, h, n, c) => { for (let i = 0; i < n; i++) { const a = (i + .2) / n, b = (i + .75) / n, x = t => lerp(p[0], q[0], t), y = t => lerp(p[1], q[1], t) - h; shape([[x(a), y(a)], [x(a), y(a) - 3.6], [x(b), y(b) - 3.6], [x(b), y(b)]], snow ? WHITE : c, 1); } };
  const cube = (a, b, h, c) => { const A = [0, 0], B2 = [-a, -a * .2], D = [b, -b * .27], up = p => [p[0], p[1] - h]; shape([A, B2, up(B2), up(A)], c, 1.25); shape([A, D, up(D), up(A)], c, 0); shape([A, D, up(D), up(A)], "rgba(84,62,44,.2)", 1.25); hatch([A, D, up(D), up(A)], 3.4, .4); for (let i = 0; i < h * a / 40; i++) { const x = -r() * a, y = x * .2 - r() * h; line(.7, .45, x, y, x + 3, y + .6); } teeth(B2, A, h, Math.round(a / 5), c); teeth(A, D, h, Math.round(b / 5), c); };

  // Every kind of project, with its height for the scaffolding
  const B = {
    tower: { w: 46, h: 132, d() {
      const c = "#c6bba6", t = "#6f6877"; for (const a of [-1, 1]) { shape([[a * 13, 3], [a * 20, 4], [a * 13, -22]], STONE2, 1.1); hatch([[a * 13, 3], [a * 20, 4], [a * 13, -22]], 2.6, .4); }
      at(12, -26, 1, () => round(4.6, 40, { c, cap: 17, tile: t, crown: 4, win: [[-1.2, 12], [-1.2, 27]] })); at(-13, -24, 1, () => round(3.8, 20, { c, cap: 13, tile: t, crown: 3, win: [[-1.2, 9]] }));
      round(10, 88, { c, cap: 34, tile: t, crown: 9, win: [[-3, 38], [1, 50], [-4, 62], [-6, 89], [0, 89]] }); for (const y of [34, 58]) { shape([[-11.4, -y], [11.4, -y], [10.8, -y - 3], [-10.8, -y - 3]], STONE, 1); }
      round(15, 24, { c, crown: 4, win: [[-9, 10], [6, 10]] }); doorAt(-1, 4, 7.5, 13); g.fillStyle = "#9fc4d8"; g.beginPath(); g.arc(0, -137, 2.6, 0, 7); g.fill(); pen(1); g.stroke(); lamp(0, -137); lamp(-7, -12);
    } },
    temple: { w: 48, h: 62, d() { at(3, 0, 1, () => { const q = block(15, 27, 14, 11, 1, STONE, "#7d6656", { stone: true }); for (const u of [.2, .45, .7]) q.wn(u, .25, 2.4, 6.5); }); at(-12, 1, 1, () => { shape([[-5, 0], [5, 0], [5, -34], [-5, -34]], STONE, 1.25); hatch([[1, 0], [5, 0], [5, -34], [1, -34]], 2.6, .45); shape([[-6.4, -34], [0, -57], [6.4, -34]], snow ? WHITE : "#7d6656", 1.3); if (!snow) hatch([[0, -57], [6.4, -34], [1, -34]], 2.4, .5, -.4); line(1.3, 1, 0, -57, 0, -64); line(1.3, 1, -2.4, -61, 2.4, -61); win(-1.6, -30, 3.2, 6); doorAt(0, 0, 5, 9); }); } },
    tavern: { w: 44, h: 38, d() { const q = block(16, 27, 16, 13, 1, "#e6d0a0", ROOF[1], { posts: [.2, .4, .6, .8], rows: 6 }); for (const u of [.12, .5, .88]) q.wn(u, .58); q.wn(.7, .1); q.gn(.3, .58); q.gn(.7, .58); doorAt(8, -2, 4.4, 7); chimney(q.ap[0] + 18, q.top - 2, 8); line(1.2, 1, 0, -11, -6, -9); shape([[-8, -8.5], [-3.5, -10], [-3.5, -4.5], [-8, -3]], "#c39a4a", 1); lamp(8, -10); } },
    market: { w: 50, h: 16, d() { ["#a5493a", "#66786f", "#b98a43"].forEach((c, i) => at(-17 + i * 17, i % 2 ? -3 : 1, 1, () => { for (const x of [-6, 6]) line(1.3, 1, x, 0, x, -10); shape([[-6, 0], [6, 0], [6, -4], [-6, -4]], WOOD[0], 1); for (let j = 0; j < 4; j++) shape([[-8 + j * 4, -9], [-6 + j * 3, -14.5], [-3 + j * 3, -14.5], [-4 + j * 4, -9]], j % 2 ? "#eee2c4" : c, 1); lamp(0, -7); })); } },
    forge: { w: 38, h: 34, d() { const q = block(14, 19, 10, 9, -1, STONE2, "#6f625a", { stone: true }); q.wn(.75, .3); shape([[3, 0], [3, -7], [10, -5.6], [10, 2 - .4]], "#4a3930", 1); lamp(6, -2); chimney(-15, q.top + 6, 13); } },
    mill: { w: 34, h: 46, d() { shape([[-9, 0], [-6, -27], [6, -27], [9, 0]], "#e6d8b6", 1.25); hatch([[2, 0], [1.5, -27], [6, -27], [9, 0]], 3, .45); shape([[-7.6, -26.5], [0, -37], [7.6, -26.5]], snow ? WHITE : ROOF[3], 1.25); win(-1.4, -18, 2.8, 4); doorAt(-1, 0, 4.4, 7); for (let i = 0; i < 4; i++) { const a = .5 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), q = (u, v) => [c * u - s * v, -28 + s * u + c * v]; shape([q(5, 0), q(20, 0), q(20, 5), q(5, 5)], "#eee3c8", .9); for (let j = 1; j < 5; j++) line(.7, .8, ...q(5 + j * 3, 0), ...q(5 + j * 3, 5)); line(1.6, 1, ...q(0, 0), ...q(20, 0)); } } },
    farm: { w: 40, h: 26, d() { const q = block(15, 22, 10, 11, 1, "#a07a55", "#8a7157", { posts: [.15, .3, .45, .6, .75, .9] }); shape([[-10, -2], [-5, -1], [-5, -8], [-10, -9]], "#5a4130", 1); } },
    hall: { w: 46, h: 46, d() { const q = block(16, 28, 17, 12, -1, STONE, ROOF[3], { stone: true, rows: 5 }); for (const u of [.15, .38, .62, .85]) { q.wn(u, .55); q.wn(u, .12); } doorAt(-8, -2, 5, 8); at(q.ap[0] - 11, q.top - 3, 1, () => { shape([[-4, 3], [4, 3], [4, -8], [-4, -8]], STONE, 1.1); shape([[-5.4, -8], [0, -17], [5.4, -8]], snow ? WHITE : ROOF[3], 1.2); }); } },
    keep: { w: 74, h: 74, d() { at(-26, -9, 1, () => round(7, 40, { win: [[-1, 26]] })); at(27, -13, 1, () => round(7, 42, { win: [[-1, 28]] })); at(2, -4, 1, () => { cube(25, 23, 46, "#d6cab0"); for (const [x, y] of [[-18, 33], [-9, 32], [-18, 19], [-9, 18]]) win(x, -y - 6, 3, 6); for (const [x, y] of [[6, 35], [14, 37]]) win(x, -y - 6, 2.6, 5.4); doorAt(-12, -2, 6.4, 10); }); at(-6, -56, 1, () => { cube(10, 9, 13, "#d6cab0"); flag(0, -14, "#9c3b30"); }); at(-20, 2, 1, () => round(5.4, 27, { win: [[-1, 15]] })); at(24, 0, 1, () => round(5.4, 29, { win: [[-1, 16]] })); } }
  };
  const scaffold = (w, h) => { const y0 = h > 40 ? h * .42 : 0; for (let i = 0; i <= 2; i++) line(1.3, 1, -w / 2 + w * i / 2, 2, -w / 2 + w * i / 2, -h); for (let j = y0 + 8; j < h; j += 13) { shape([[-w / 2 - 2, -j], [w / 2 + 2, -j], [w / 2 + 2, -j - 1.6], [-w / 2 - 2, -j - 1.6]], WOOD[2], .9); line(.9, .8, -w / 2, -j, 0, -j - 12); line(.9, .8, w / 2, -j, 0, -j - 12); } lamp(-w / 2, -h - 2); };
  const crane = (x, h) => { line(2.4, 1, x, 2, x, -h); line(2, 1, x + 6, -h + 5, x - 18, -h - 8); line(1.3, 1, x, -h * .7, x - 10, -h - 4); line(.9, 1, x - 17, -h - 7.5, x - 17, -h + 12); shape([[x - 20, -h + 12], [x - 14, -h + 12], [x - 14, -h + 16], [x - 20, -h + 16]], STONE, 1); };
  const pennant = (x, y) => { line(1.4, 1, x, y + 1, x, y - 9); shape([[x, y - 9], [x + 7, y - 7], [x, y - 4.6]], "#c08a3a", .9); };
  const project = (kind, st) => {
    const b = B[kind]; if (st === "Planned") { for (const [x, y] of [[-b.w / 2, 0], [b.w / 2, -3], [-b.w / 3, -9], [b.w / 1.6, -11]]) pennant(x, y); line(.8, .9, -b.w / 2, -4, b.w / 2, -7); return; }
    if (st === "Done") return b.d();
    const top = -b.h * .56, n = [lights.length, smokes.length]; g.save(); g.beginPath(); g.moveTo(-90, 14); for (let i = 0; i <= 24; i++) g.lineTo(-90 + i * 7.5, top + (i % 2 ? 3 : -2)); g.lineTo(90, 14); g.clip(); b.d(); g.restore(); lights.push(...lights.splice(n[0]).filter(l => l.y > oy + (top + 6) * ok)); smokes.length = n[1]; scaffold(b.w * .8, b.h * .68); crane(b.w * .62, Math.min(92, b.h * .85));
  };
  const place = (x, y, f, k = 1) => { const p = P(x, y); items.push({ y: p[1] + high(x, y) * S(y) , f: () => at(p[0], p[1], S(y) * k, f) }); };

  // Trees: a scalloped crown with a few pen curls, or a ragged fir
  const oak = (h, c) => { const bare = winter && !snow && r() < .35; line(2, 1, 0, 1, 0, -h * .4); if (bare) { for (const [a, b] of [[-.32, .85], [-.14, 1], [.1, .98], [.3, .82], [-.22, .62], [.24, .6]]) { line(1.1, 1, 0, -h * .35, a * h * .6, -h * b * .75, a * h, -h * b); line(.8, .9, a * h * .6, -h * b * .75, a * h * .9 + h * .06, -h * b * .8); } return; } const n = 9, R = h * .34; g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + .3, b = (i + 1) / n * 6.2832 + .3, m2 = (a + b) / 2, q = t => [Math.cos(t) * R * 1.08, -h * .64 + Math.sin(t) * R], o = [Math.cos(m2) * R * 1.55, -h * .64 + Math.sin(m2) * R * 1.45]; if (!i) g.moveTo(...q(a)); g.quadraticCurveTo(...o, ...q(b)); } g.closePath(); g.fillStyle = c; g.fill(); pen(1.3); g.stroke(); g.save(); g.clip(); if (snow) { g.fillStyle = WHITE; g.beginPath(); g.ellipse(-R * .2, -h * .98, R * 1.3, R * .8, 0, 0, 7); g.fill(); } pen(.75, .5); g.beginPath(); for (let i = 0; i < 7; i++) { const x = R * (.15 + i * .2); g.moveTo(x, -h * .3); g.lineTo(x + R * .35, -h * .85); } g.stroke(); g.restore(); pen(.8, .7); for (const [x, y] of [[-.4, -.75], [0, -.9], [-.15, -.58], [.35, -.7]]) { g.beginPath(); g.arc(x * R, y * h, R * .24, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); } };
  const fir = (h, c) => { line(1.8, 1, 0, 1, 0, -h * .15); const l = [], q = [], n = 5; for (let i = 0; i < n; i++) { const t = i / n, w = h * .25 * (1 - t * .86); l.push([-w * .55, -h * (.1 + t * .82) - h * .04], [-w, -h * (.1 + t * .82) + h * .03]); q.push([w * .55, -h * (.1 + t * .82) - h * .04], [w, -h * (.1 + t * .82) + h * .03]); } const path = [[0, -h * .1], ...l.map((_, i) => l[i % 2 ? i - 1 : i + 1]), [0, -h], ...q.map((_, i) => q[i % 2 ? i - 1 : i + 1]).reverse()]; shape(path, c, 1.05); if (snow) shape([[-h * .07, -h * .72], [0, -h], [h * .07, -h * .72]], WHITE, .8); if (ok * h > 26) hatch([[0, -h], ...q, [0, -h * .1]], 2.6, .55, .3); };

  /* ---------- What stands where ---------- */
  const spots = [], free = (x, y, d) => spots.every(s => Math.hypot(s[0] - x, (s[1] - y) * 1.15) > s[2] + d) && Math.hypot((x - MAP.lake[0]) / (MAP.lake[2] + d), (y - MAP.lake[1]) / (MAP.lake[3] + d + (y > MAP.lake[1] ? 36 : 0))) > 1 && !inBox(MAP.fields, x, y, d) && !inBox(MAP.yards, x, y, d), roadD = (x, y) => Math.min(...MAP.roads.map(q => pathD(q.p, x, y) - q.w / 2)), streetD = (x, y) => Math.min(...MAP.streets.map(q => pathD(q, x, y)));
  const cityD = (x, y) => polyD(MAP.city, x, y), keepD = (x, y) => polyD(MAP.keep, x, y), innD = (x, y) => polyD(MAP.inn, x, y);
  const steps = (Q, closed, d, f) => { for (let i = 0; i < Q.length - (closed ? 0 : 1); i++) { const a = Q[i], b = Q[(i + 1) % Q.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let j = 0; j < n; j++) f([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)], [lerp(a[0], b[0], (j + 1) / n), lerp(a[1], b[1], (j + 1) / n)], i, j, n); } };
  // Stone walls with towers
  const curtain = (Q, h, R, gates, cap) => {
    steps(Q, true, 17, (a, b) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (gates.some(q => Math.hypot(q[0] - mx, q[1] - my) < 10)) return; const p = P(...a), q = P(...b), k = S(my), H = h * k; items.push({ y: flat(mx, my)[1], f: () => { const s = [p, q, [q[0], q[1] - H], [p[0], p[1] - H]]; shape(s, STONE, 1.2); if (q[0] < p[0] ? a[1] < b[1] : a[1] > b[1]) hatch(s, 4, .3); for (let i = 1; i < 4; i++) { const t = i / 4; line(.7, .38, p[0], p[1] - H * t, q[0], q[1] - H * t); } for (let i = 0; i < 5; i++) { const u = r(), v = Math.floor(r() * 4) / 4, x = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u) - H * v; line(.7, .38, x, y, x, y - H / 4); } teeth(p, q, H, Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 7)), STONE); } }); });
    for (const q of Q) { place(q[0], q[1] + 1.5, () => round(R, h + 7, { cap, tile: ROOF[1], win: [[-1.1, h * .55]] })); spots.push([q[0], q[1], 9]); }
    for (const q of gates) { place(q[0], q[1] + 2, () => { for (const s of [-1, 1]) at(s * 8, 0, 1, () => round(4.6, h + 9, { cap, tile: ROOF[1], win: [[-1.1, h * .6]] })); shape([[-5, 0], [5, 0], [5, -h - 3], [-5, -h - 3]], STONE, 1.2); teeth([-5, 0], [5, 0], h + 3, 3, STONE); doorAt(0, 0, 7, h * .62); lamp(0, -h * .85); }); spots.push([q[0], q[1], 17]); }
  };
  curtain(MAP.city, 13, 4.6, [M(209, 358), ...(tall ? [M(18, 495)] : [])], 9); curtain(MAP.keep, 10, 3.6, [tall ? M(59, 485) : [134, 538]]);
  const inCity = [[150, 424], [262, 545], [60, 350], [300, 452], [205, 580], [72, 545], [258, 478], [170, 340]].map(q => M(...q)), estates = [[430, 384], [560, 300], [330, 262]].map(q => M(...q)), site = tall ? M(126, 502) : [102, 484], fort = { k: "keep", st: "Done", x: site[0], y: site[1] }, list = []; let wall = null, high1 = false;
  for (const p of town.projects || []) {
    const kind = kindOf(p.name), st = ["Planned", "Building", "Done"].includes(p.status) ? p.status : "Planned";
    if (kind === "wall" && !wall) wall = st; else if (kind === "keep" && !fort.set && /fort|keep|castle/i.test(p.name)) { fort.st = st; fort.set = true; }
    else if (kind === "tower" && !high1) { high1 = true; list.push({ k: kind, st, x: spire[0], y: spire[1], main: 1 }); }
    else { const k = kind === "wall" || kind === "keep" ? "hall" : kind, q = /farm|mill/.test(k) ? estates : inCity, s = q.shift(); if (s) list.push({ k, st, x: s[0], y: s[1] }); }
  }
  // The palace and the wizard tower stand side by side in the courtyard; without a tower the palace has the middle
  if (!high1) [fort.x, fort.y] = M(134, 480); list.push(fort);
  for (const p of list) { place(p.x, p.y, () => project(p.k, p.st), p.main ? 1.12 : p.k === "keep" ? .84 : 1.05); spots.push([p.x, p.y, p.main || p.k === "keep" ? 26 : 15]); }
  // Around the courtyard: barracks and stable against the wall, a well, and room to drill
  place(...(tall ? M(186, 446) : [82, 516]), () => { const q = block(11, 25, 10, 8, -1, STONE, ROOF[3], { stone: true }); for (const u of [.2, .5, .8]) q.wn(u, .4); }, .9); place(...M(188, 498), () => { const q = block(11, 22, 8, 8, -1, "#a07a55", "#8a7157", { posts: [.2, .4, .6, .8] }); doorAt(-9, -2, 5, 6); }, .85);
  const well = () => { shape([[-4.5, 0], [4.5, 0], [4.5, -4], [-4.5, -4]], STONE, 1.1); for (const a of [-4, 4]) line(1.2, 1, a, -4, a, -12); shape([[-6.5, -11.5], [0, -16], [6.5, -11.5]], snow ? WHITE : ROOF[3], 1); }; place(...M(172, 512), well); for (const [x, y] of (tall ? [[84, 446], [92, 520]] : [[76, 440], [196, 440], [116, 522]])) place(...M(x, y), () => oak(16, pick(LEAF)));
  // The great round hall by the lake, and the market cross
  place(...M(300, 416), () => { round(17, 17, { crown: 3, cap: 13, tile: ROOF[2], win: [[-11, 7], [-4, 6], [3, 6]] }); at(0, -33, 1, () => round(5, 6, { crown: 2, cap: 8, tile: ROOF[2], win: [[-1, 2]] })); doorAt(-1, 5, 5, 8); }); spots.push([...M(300, 414), 25]);
  place(...M(148, 397), () => { shape([[-6, 1], [6, 1], [4, -2], [-4, -2]], STONE, 1); line(1.8, 1, 0, -2, 0, -15); line(1.5, 1, -3, -12, 3, -12); }); spots.push([...M(148, 397), 6]);
  const home = (x, y, d = 8.4, big = 0) => { if (!free(x, y, d)) return false; place(x, y, () => house(big), .98); spots.push([x, y, d]); return true; };
  for (const o of [11, 27, 43]) for (const s of MAP.streets) for (const side of [1, -1]) steps(s, false, 17.5, (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (a[0] + b[0]) / 2 - (b[1] - a[1]) / L * o * side, y = (a[1] + b[1]) / 2 + (b[0] - a[0]) / L * o * side; if (cityD(x, y) < -11 && keepD(x, y) > 12 && streetD(x, y) > 8) home(x, y, 8.4, r() < .15 ? 1 : 0); });
  for (let i = 0; i < 1300; i++) { const [x, y] = M(10 + r() * 390, 290 + r() * 310); if (cityD(x, y) < -11 && keepD(x, y) > 12 && streetD(x, y) > 8) home(x, y); }
  // The inn and its village behind their palisade
  place(...M(722, 252), () => { at(9, -5, 1, () => { const q = block(17, 32, 18, 14, 1, "#e6d0a0", ROOF[1], { posts: [.17, .34, .5, .67, .84], rows: 6 }); for (const u of [.1, .42, .75]) { q.wn(u, .58); q.wn(u, .1); } chimney(q.ap[0] + 24, q.top - 4, 9); }); at(-9, 2, 1, () => { const q = block(17, 20, 17, 13, -1, "#e6d0a0", ROOF[0], { posts: [.25, .5, .75], rows: 6 }); q.wn(.25, .58); q.wn(.75, .58); q.gn(.3, .58); q.gn(.7, .58); doorAt(8, -1.8, 5, 8); chimney(q.ap[0] - 12, q.top - 1, 8); line(1.3, 1, 0, -12, 5, -11); shape([[2, -10.6], [7, -9.6], [7, -4], [2, -5]], "#c39a4a", 1); lamp(8, -11); }); }); spots.push([...M(722, 246), 27]);
  // Houses keep clear of the gates and the yard, and do not stand where they would hide the road behind them
  const innGates = [[1, 2], [6, 7]].map(q => q.map(i => MAP.inn[i])); for (const [a, b] of innGates) spots.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 28]);
  const hides = (x, y) => [0, 9, 18].some(d => roadD(x, y - d) < 6 || polyD(MAP.innYard, x, y - d) < 5);
  place(...M(727, 276), well); spots.push([...M(727, 276), 6]);
  for (const o of [17, 36]) steps(MAP.inn, true, 19, (a, b) => { const x0 = (a[0] + b[0]) / 2, y0 = (a[1] + b[1]) / 2, [ix, iy] = M(738, 288), L = Math.hypot(ix - x0, iy - y0), x = x0 + (ix - x0) / L * o, y = y0 + (iy - y0) / L * o; if (innD(x, y) < -11 && !hides(x, y)) home(x, y); });
  // Three estates: the landowner's manor, a barn, and the servants' cottages
  const manor = () => { at(-12, -7, 1, () => { const q = block(12, 14, 12, 9, 1, WALL[2], ROOF[0]); q.gn(.5, .4); }); at(4, -4, 1, () => { const q = block(14, 27, 15, 11, 1, WALL[2], ROOF[0], { posts: [.2, .4, .6, .8], rows: 5 }); for (const u of [.12, .5, .88]) q.wn(u, .56); q.wn(.75, .1); q.gn(.5, .56); doorAt(8, -2, 4.6, 7); chimney(q.ap[0] + 20, q.top - 3, 8); }); };
  for (const [a, b, cots] of [[[262, 248], [186, 228], [[205, 270], [302, 284], [345, 235], [318, 260]]], [[492, 250], [545, 238], [[372, 262], [548, 276], [580, 264], [396, 292]]], [[388, 378], [442, 362], [[420, 400], [500, 374], [530, 398]]]].map(q => [M(...q[0]), M(...q[1]), ML(q[2])])) { place(...a, manor); spots.push([...a, 24]); place(...b, B.farm.d); spots.push([...b, 13]); for (const c of cots) if (roadD(...c) > 9) home(...c); }
  if (free(...M(284, 172), 6)) { place(...M(286, 174), B.mill.d); spots.push([...M(286, 172), 13]); } for (const c of [[708, 146], [735, 136], [690, 152]]) home(...M(...c));
  // Hay ricks and a few beasts in the yards
  for (const f of MAP.yards) for (let i = 0; i < 6; i++) { const x = f[0] + (r() - .5) * f[2] * 1.3, y = f[1] + (r() - .5) * f[3] * 1.3; place(x, y, i < 2 ? () => { shape([[-4, 0], [-3.4, -5], [0, -9], [3.4, -5], [4, 0]], "#cdaa5c", 1); line(.7, .6, -1.5, -1, -.6, -7); line(.7, .6, 1.4, -1, .6, -6); } : () => { shape([[-3.4, -2], [-3, -4.6], [2, -4.6], [3, -6], [4.8, -5], [3.4, -2]], pick(["#8d6b4c", "#e4d9bf", "#5d4636"]), .9); for (const a of [-2.8, -1.8, 1.6, 2.6]) line(.9, 1, a, -2, a, 0); }); }

  // Palisades and wooden watchtowers
  const pale = (h, c) => { shape([[-1.9, 1], [-1.9, -h], [0, -h - 3.4], [1.9, -h], [1.9, 1]], snow ? "#a99a86" : c, .95); line(.7, .5, .9, 0, .9, -h + 1); };
  const watch = () => { for (const a of [-1, 1]) line(2, 1, a * 5.4, 1, a * 4.4, -21); line(1.1, 1, -5, -1, 4.4, -13); line(1.1, 1, 5, -1, -4.4, -13); shape([[-6.6, -14], [6.6, -14], [6.6, -20], [-6.6, -20]], WOOD[1], 1.1); for (const x of [-3.3, 0, 3.3]) line(.7, .7, x, -14, x, -20); for (const a of [-1, 1]) line(1.4, 1, a * 5, -20, a * 5, -26); shape([[-8, -25.5], [0, -33], [8, -25.5]], snow ? WHITE : "#8a7157", 1.2); if (!snow) hatch([[0, -33], [8, -25.5], [1, -25.5]], 2.4, .5, -.5); lamp(0, -23); };
  // While the walls are being built, the unfinished stretch is a closed row of shorter stakes
  const pales = (Q, closed, h, gaps, st = "Done", from = 99) => steps(Q, closed, 3.5, (a, b, i, j, n) => { const [x, y] = a; if (gaps.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2])) return; if (st === "Planned") { if (j % 9 === 0) place(x, y, () => pennant(0, 0)); return; } const done = st === "Done" || i < from; const H = done ? h + r() * 1.6 : h * lerp(.62, .34, sat((i - from + j / n) / (Q.length - 1 - from))) + r() * 1.2, c = pick(WOOD); place(x, y, () => pale(H, c)); });
  // Open gate leaves under a beam, between two watchtowers; the inn's gates also carry a small roof
  const gateway = (A, B, roof) => { const a = P(...A), b = P(...B), k = S((A[1] + B[1]) / 2), up = (p, h) => [p[0], p[1] - h * k]; items.push({ y: Math.min(flat(...A)[1], flat(...B)[1]) - 1, f: () => {
    for (const [e, t] of [[a, b], [b, a]]) { const u = roof ? .26 : .2, x = lerp(e[0], t[0], u), y = lerp(e[1], t[1], u); shape([[e[0], e[1]], [x, y - 3 * k], [x, y - 14 * k], [e[0], e[1] - 13 * k]], WOOD[0], 1); if (roof) line(.8, .7, e[0], e[1] - 2 * k, x, y - 12 * k); }
    shape([up(a, 17), up(b, 17), up(b, 21), up(a, 21)], WOOD[1], 1.1);
    if (roof) { const c = [lerp(a[0], b[0], .1), lerp(a[1], b[1], .1)], d = [lerp(a[0], b[0], .9), lerp(a[1], b[1], .9)]; shape([up(a, 20), up(b, 20), up(d, 28), up(c, 28)], snow ? WHITE : ROOF[1], 1.2); if (!snow) for (let i = 1; i < 6; i++) { const t = i / 6; line(.7, .5, ...up([lerp(a[0], b[0], t), lerp(a[1], b[1], t)], 20), ...up([lerp(c[0], d[0], t), lerp(c[1], d[1], t)], 28)); } }
  } }); };
  for (const q of innGates) gateway(...q, true);
  pales(MAP.inn, true, 10.5, innGates.map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 - .5])); for (const p of MAP.inn) { place(p[0], p[1] + 1, watch); spots.push([...p, 6]); }
  wall = wall || "Done"; for (const [Q, n, from] of [[MAP.north, 3, 6], [MAP.south, 3, 5]]) {
    const q = Q[n], u = Q[n + 1], L = Math.hypot(u[0] - q[0], u[1] - q[1]), d = [(u[0] - q[0]) / L, (u[1] - q[1]) / L], posts = [-1, 1].map(e => [q[0] + d[0] * 13 * e, q[1] + d[1] * 13 * e]);
    pales(Q, false, 12, [[...q, 12]], wall, from); if (wall === "Planned") continue;
    Q.forEach((p, i) => { if ((wall === "Done" ? i < Q.length - 1 : i < from) && i && Math.hypot(p[0] - q[0], p[1] - q[1]) > 26) place(p[0], p[1] + 1, watch); }); for (const e of posts) place(e[0], e[1] + 1, watch);
    gateway(...posts);
    if (wall === "Building") { const e = Q[from]; place(e[0] + 4, e[1] + 9, () => { for (const [x, y] of [[0, 0], [4, 0], [8, 0], [2, -3], [6, -3], [4, -6]]) { shape([[x, y], [x + 17, y - 2], [x + 17, y - 5], [x, y - 3]], WOOD[1], .9); g.fillStyle = "#d8bd8e"; g.beginPath(); g.arc(x, y - 1.5, 1.7, 0, 7); g.fill(); pen(.8); g.stroke(); } }); } }

  // Cliffs: a slope that leans back from its foot. Rock shows where it faces us; where it faces away only the grassy rim does
  for (const [Q, high, lean, hard] of [...MAP.cliffs.map(q => [q, 23, 15, 1]), [MAP.bank, 14, 11, .5]]) { // the bank under the city is lower and grassier
    const e = []; for (const p of curve(Q.map(p => [...p, 0]), 24)) if (!e.length || Math.hypot(p[0] - e[e.length - 1][0], p[1] - e[e.length - 1][1]) > 8) e.push([p[0], p[1]]);
    const N = e.length - 1, foot = [], rim = [];
    e.forEach((p, i) => { const a = e[Math.max(0, i - 3)], b = e[Math.min(N, i + 3)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(1, i / 5, (N - i) / 7) ** .7, k = S(p[1]), q = flat(p[0] + (b[1] - a[1]) / L * lean * t, p[1] - (b[0] - a[0]) / L * lean * t); foot.push(flat(p[0] + (r() - .5) * 2, p[1] + (r() - .5) * 2)); rim.push([q[0], q[1] - high * k * t * (.94 + r() * .12)]); });
    for (let i = 1; i <= N; i++) {
      const a = foot[i - 1], b = foot[i], c = rim[i], d = rim[i - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, face = ((b[0] - a[0]) * (a[1] - d[1]) + (b[1] - a[1]) * (d[0] - a[0])) / L / S(e[i][1]), v = sat((face - 1) / high / .56), n = Math.max(2, Math.round(L / 4));
      items.push({ y: Math.min(a[1], b[1]) - 2, f: () => {
        const s = [a, b, c, d]; if (v > 0) { shape(s, gr, 0); g.globalAlpha = v * hard; shape(s, C.rock, 0); if (i % 4 === 0) { trace(s, true); g.fillStyle = "rgba(84,66,50,.16)"; g.fill(); } g.globalAlpha = 1; } else shape(s, gr, 0);
        for (let j = 0; j < n; j++) { const t = (j + r() * .6) / n, x0 = lerp(d[0], c[0], t), y0 = lerp(d[1], c[1], t), x1 = lerp(a[0], b[0], t), y1 = lerp(a[1], b[1], t), u = r() * .3, w = .5 + r() * .45; if (v > 0) line(.9, .25 + .45 * v, lerp(x0, x1, u), lerp(y0, y1, u), lerp(x0, x1, (u + w) / 2) + (r() - .5) * 3, lerp(y0, y1, (u + w) / 2), lerp(x0, x1, w), lerp(y0, y1, w)); else line(.9, .5, x0, y0, x0 + (r() - .5) * 2, y0 + 5 + r() * 7); }
        line(1.5, 1, ...d, ...c); if (v > .15) line(1, .8 * v * hard, ...a, ...b);
      } });
    }
  }

  // No tree may stand in the town's lake or hang over it
  const overLake = (x, y) => { const [a, b] = P(x, y), k = S(y); return Math.abs(a - water.x) < water.rx + 15 * k && b > water.y - water.ry - 2 && b < water.y + water.ry + 32 * k; };
  // Trees from the map, then woods on the high ground and along the near edge
  for (const [x0, y0, n, R] of MAP.trees) for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R, x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d; if (!free(x, y, 3) || roadD(x, y) < 11 || keepD(x, y) < 9 || pathD(MAP.bank, x, y) < 24 || overLake(x, y)) continue; const h = 17 + r() * 8, c = pick(LEAF), f = r() < .14; place(x, y, () => f ? fir(h * 1.15, pick(FIR)) : oak(h, c)); spots.push([x, y, 3]); }
  for (let i = 0; i < 2600; i++) { const y = tall ? -110 + r() * 900 : -200 + Math.sqrt(r()) * 640, x = 508 + (r() - .5) * W / S(y) * 1.02, d = polyD(MAP.valley, x, y), n = Math.sin(x / 61 + y / 43) + Math.sin(x / 27 - y / 35) * .7 + Math.sin(x / 140) * .6; if (!tall && y < -72 || d < 20 || roadD(x, y) < 9 || n < (.05 - d / 260) || !free(x, y, 1) || P(x, y)[1] < G0 + 14 || wet(...P(x, y), 24 * S(y)) || along(roads, ...P(x, y), 14 * S(y))) continue; const h = 17 + r() * 9, f = r() < .8; place(x, y, () => f ? fir(h, pick(FIR)) : oak(h * .9, pick(LEAF))); spots.length < 1500 && spots.push([x, y, 3.2]); }
  for (let i = 0; i < 60; i++) { const [x, y] = M(-60 + r() * 1150, 30 + r() * 600); if (polyD(MAP.valley, x, y) > -12 || cityD(x, y) < 14 || innD(x, y) < 14 || roadD(x, y) < 5 || !free(x, y, 7) || overLake(x, y)) continue; const c = pick(LEAF), h = 7 + r() * 5; place(x, y, () => oak(h, c)); }
  for (let i = 0; i < 90; i++) { const x = r() * W, e = Math.abs(x / W - .46) * 2, y = 1004 - e * e * 64 + r() * 34, h = (32 + e * 34 + r() * 18) * (tall ? .75 : 1); if (r() > .25 + e * .8 || !tall && Math.abs(x - flat(815, 700)[0]) < 60) continue; items.push({ y, f: () => at(x, y, 1, () => r() < .45 ? fir(h * 1.2, pick(FIR)) : oak(h, pick(LEAF))) }); }
  /* ---------- The country around: woods, villages, towers and Griffon's Peak ---------- */
  {
    const near = r, keepL = lights.length, keepS = smokes.length, glow = []; r = rng(31); nib = .72;
    const small = (x, y, k, f) => at(x, y, k * fit ** .5, f);
    const wood = (x, y, rx, ry, n, k, p = .6) => { const o = Array.from({ length: n }, () => { const a = r() * 6.2832, d = Math.sqrt(r()); return [x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry]; }).filter(q => !wet(q[0], q[1], 22 * k) && !along(roads, q[0], q[1], 12 * k)).sort((a, b) => a[1] - b[1]); for (const q of o) small(q[0], q[1], k * (.85 + r() * .3), () => r() < p ? fir(24, pick(FIR)) : oak(21, pick(LEAF))); };
    const village = (x, y, k, n = 6) => { const o = Array.from({ length: n }, (_, i) => [x + ((i + .5) / n - .5) * n * 17 * k + (r() - .5) * 8 * k, y + ((i * 3 % n) / n - .5) * 24 * k]).filter(q => !wet(q[0], q[1], 12 * k) && !along(roads, q[0], q[1], 8 * k)).sort((a, b) => a[1] - b[1]); for (const q of o) { small(q[0], q[1], k, () => house(0)); if (r() < .8) glow.push([q[0] + 2, q[1] - 5 * k, .32 + r() * .6]); } };
    const tower = (x, y, k) => { small(x, y, k, () => round(7.5, 34, { cap: 0, crown: 6 })); glow.push([x, y - 27 * k, .95]); };
    const peak = (x, y, w, h) => { soil(x, y - 6, w * .66, 26, bare); mountain(x - w * .3, y - 9, w * .46, h * .4, "#a88e6f"); mountain(x + w * .32, y - 8, w * .44, h * .46, "#a88e6f"); mountain(x, y, w, h, "#b0967a");
      for (const e of [-.4, -.3, -.2, -.08, .16, .26, .36]) { let a = x + e * w * .16, b = y - h * (.84 - Math.abs(e) * .5), k = .7; for (let i = 0; i < 6; i++) { const u = a + e * w * .13 + (r() - .5) * w * .035, v = b + h * .115; line(1, k, a, b, u, v); line(.8, k * .7, u, v, u - Math.sign(e) * w * .025, v + h * .05); a = u; b = v; k -= .06; } } // ridges running down from the summit
      mountain(x - w * .17, y + 5, w * .36, h * .27, "#a88e6f"); mountain(x + w * .2, y + 6, w * .3, h * .2, "#a88e6f"); soil(x, y + 8, w * .6, 7, bare); rocks(x, y + 1, w * 1.25, 16, 90); };
    if (tall) {
      wood(X(.08), G0 + 14, X(.09), 6, 22, .3); village(X(.47), G0 + 16, .3, 5);
      peak(X(.76), G0 + 62, 330 * fit ** .3, 225); village(X(.2), G0 + 62, .46, 6); wood(X(.27), G0 + 70, X(.05), 6, 9, .42); wood(X(.5), G0 + 66, X(.06), 7, 9, .4); village(X(.53), G0 + 86, .5, 5); tower(X(.42), G0 + 30, .42);
    } else {
      const c = Math.min(1.15, W / 1778), rx = north[0];
      wood(X(.14), G0 + 60, X(.075), 17, 95, .5, .85); wood(X(.185), G0 + 84, X(.04), 5, 14, .5, .85); for (let i = 0; i < 70; i++) { const a = X(.05 + r() * .19), b = G0 + 58 + r() * 32; line(.7, .6, a, b, a - 1, b - 5); line(.7, .6, a + 2, b, a + 3, b - 4); } tower(X(.196), G0 + 40, .5);
      // North: the road over the river, its watchtower, and villages on the plain
      wood(X(.38), G0 + 12, X(.03), 5, 16, .3); wood(X(.455), G0 + 13, X(.035), 5, 18, .3); village(X(.372), G0 + 53, .42, 5); village(X(.375), G0 + 21, .3, 5); tower(rx + 42, G0 + 24, .5); village(X(.452), G0 + 60, .52, 7); wood(X(.505), G0 + 58, X(.02), 7, 9, .42);
      wood(X(.63), G0 + 36, X(.03), 7, 18, .38); village(X(.575), G0 + 38, .42, 6); village(X(.725), G0 + 20, .32, 6); wood(X(.77), G0 + 13, X(.04), 5, 14, .3); wood(X(.655), G0 + 82, X(.02), 5, 8, .45); village(X(.715), G0 + 72, .5, 6); peak(X(.875), G0 + 64, 400 * c, 232);
    }
    lights.length = keepL; smokes.length = keepS; for (const [x, y, k] of glow) lights.push({ x: x - 1, y: y - 1, w: 2, h: 2, k, p: 0, far: 1 }); r = near; nib = 1;
  }
  items.sort((a, b) => a.y - b.y).forEach(i => i.f());

  // Keep only windows that can be seen: one covered by something in front no longer has the window colour (#3b4152)
  const z = g.getTransform().a, cw = g.canvas.width, ch = g.canvas.height, px = g.getImageData(0, 0, cw, ch).data;
  const seen = lights.filter(l => { const X = Math.floor((l.x + l.w / 2) * z), Y = Math.floor((l.y + l.h / 2) * z), i = (Y * cw + X) * 4; if (X < 0 || X >= cw || Y < 0 || Y >= ch) return false; return !l.k || l.far || Math.abs(px[i] - 59) < 20 && Math.abs(px[i + 1] - 65) < 20 && Math.abs(px[i + 2] - 82) < 20; });
  return { lights: seen, smokes, lake, water, horizon: G0 };
}
