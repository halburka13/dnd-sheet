// Draws the land and the town once, in plain daylight colours. app.js tints it and adds everything that moves.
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

function buildScene(g, W, town, env) {
  const r = rng(77), cx = W * 0.6, lights = [], smokes = [], beacons = [];
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const pick = a => a[Math.floor(r() * a.length)];
  const land = (c, f, c2) => { const gr = g.createLinearGradient(0, 520, 0, 1000); gr.addColorStop(0, c); gr.addColorStop(1, c2 || c); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 1000); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, f(x)); g.lineTo(W + 8, 1000); g.fill(); };
  const win = (x, y, w, h) => { rect(x, y, w, h, "#3b4152"); lights.push({ x, y, w, h, k: r(), p: r() * 7 }); };
  const snow = env.snow, m = env.month;
  const leaf = snow ? ["#7f958f", "#93a8a3", "#6f8884"] : m >= 8 && m <= 10 ? ["#b7793a", "#a4582f", "#9b8b3f", "#6f7f45"] : m === 11 || m < 2 ? ["#5b7358", "#6b7c5c", "#52694f"] : ["#4f8050", "#62945a", "#437148"];
  const grass = snow ? ["#d8e1ea", "#c3d0dd"] : m === 11 || m < 2 ? ["#8b9b69", "#66794f"] : ["#85ab63", "#527f47"];

  // Mountains and far hills
  const ridge = (base, amp, s, o) => x => base - amp * (Math.abs(Math.sin(x / s + o)) * .55 + Math.abs(Math.sin(x / s * 2.3 + o * 2)) * .3 + Math.abs(Math.sin(x / s * 5.1 + o)) * .15);
  const far = ridge(640, 230, 250, 1.2), near = ridge(680, 150, 170, 4);
  land("#a9b9d2", far, "#c4cfdf");
  g.save(); g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, far(x) + 34 + 14 * Math.sin(x / 9)); g.lineTo(W + 8, 0); g.closePath(); g.clip(); land("#eef3fa", far); g.restore();
  land("#8398b0", near, "#9fb0bf");
  land(snow ? "#b9c8d3" : "#7f9c82", x => 650 + 24 * Math.sin(x / 210 + 1) + 10 * Math.sin(x / 70), snow ? "#c9d5df" : "#8aa77a");
  const pine = (x, y, h, c) => { rect(x - h * .04, y - h * .12, h * .08, h * .14, "#5a4634"); for (let i = 0; i < 4; i++) { const t = y - h * (.1 + i * .2), w = h * (.27 - i * .05); poly(c, x - w, t, x + w, t, x, t - h * .36); if (snow) poly("#eef4f8", x - w * .5, t - h * .18, x + w * .5, t - h * .18, x, t - h * .36); } };
  const oak = (x, y, h, c) => { rect(x - h * .05, y - h * .4, h * .1, h * .42, "#5f4a37"); g.fillStyle = c; for (const [a, b, q] of [[0, .72, .27], [-.2, .55, .22], [.2, .55, .22], [0, .5, .24]]) { g.beginPath(); g.arc(x + a * h, y - b * h, q * h, 0, 7); g.fill(); } g.fillStyle = snow ? "#f3f7facc" : "#ffffff18"; g.beginPath(); g.arc(x - h * .07, y - h * .82, h * .15, 0, 7); g.fill(); };
  Array.from({ length: Math.round(W / 6) }, () => [r() * W, r()]).sort((a, b) => a[1] - b[1]).forEach(([x, d]) => pine(x, 664 + 22 * Math.sin(x / 210 + 1) * (1 - d) + d * 44, 24 + d * 14 + r() * 14, pick(leaf)));

  // Valley floor. The valley runs left to right; y 700 is its far side and y 960 its near side.
  const mixn = (a, b, t) => a + (b - a) * t, depth = y => mixn(.56, 1, Math.min(1, Math.max(0, (y - 715) / 200)));
  land(grass[0], x => 706 + 5 * Math.sin(x / 120), grass[1]);
  const dirt = snow ? "#b9b4ae" : "#c2a77c"; g.lineCap = "round";
  // Fields
  for (const [fx, y, w, h, c1] of [[.33, 752, 130, 24, "#c9b35f"], [.175, 782, 95, 22, "#a8a354"], [.865, 808, 100, 24, "#c9b35f"], [.73, 930, 160, 28, "#a8a354"], [.43, 938, 130, 24, "#c9b35f"]]) {
    const x = fx * W; poly(snow ? "#cfd8df" : c1, x - w / 2 + 16, y - h / 2, x + w / 2 + 16, y - h / 2, x + w / 2 - 16, y + h / 2, x - w / 2 - 16, y + h / 2);
    for (let i = 1; i < 9; i++) { const a = x - w / 2 + w * i / 9; line(snow ? "#aebbc6" : "#7d763f", 2, a + 16, y - h / 2, a - 16, y + h / 2); }
  }
  // Lake with a jetty and a boat
  const water = { x: W * .27, y: 832, rx: 150, ry: 31 }, lake = new Path2D();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * 2 * Math.PI, k = 1 + .07 * Math.sin(a * 3 + 1) + .04 * Math.sin(a * 5); lake.lineTo(water.x + Math.cos(a) * water.rx * k, water.y + Math.sin(a) * water.ry * k); }
  lake.closePath(); g.lineJoin = "round"; g.strokeStyle = snow ? "#eef4f8" : "#d3c596"; g.lineWidth = 7; g.stroke(lake); g.fillStyle = "#6fa3c4"; g.fill(lake);
  line("#7a5a3e", 5, water.x + 158, water.y + 4, water.x + 104, water.y + 6); for (let i = 0; i < 3; i++) line("#5d432e", 3, water.x + 108 + i * 18, water.y + 6, water.x + 108 + i * 18, water.y + 14);
  poly("#6b4830", water.x - 46, water.y - 4, water.x - 10, water.y - 4, water.x - 17, water.y + 5, water.x - 39, water.y + 5); line("#5d432e", 2, water.x - 28, water.y - 4, water.x - 28, water.y - 30); poly("#efe6d0", water.x - 26, water.y - 30, water.x - 26, water.y - 8, water.x - 10, water.y - 9);
  // Valley road, from one gate to the other, passing in front of the lake and the hill
  const roadY = x => 888 + 12 * Math.sin(x / 230 + 1);
  g.strokeStyle = dirt; g.lineWidth = 13; g.beginPath(); for (let x = -10; x <= W + 10; x += 10) g.lineTo(x, roadY(x)); g.stroke();
  // The hill: row 0 is the crest, row 4 the foot
  const hw = Math.min(430, W * .3), foot = x => 772 + 56 * Math.sqrt(Math.max(0, 1 - ((x - cx) / hw) ** 2));
  const crest = x => 772 - 222 * Math.exp(-((Math.abs(x - cx) / (hw * .64)) ** 3));
  const rowY = (x, t) => mixn(crest(x), foot(x) - 4, t / 4);
  const hg = g.createLinearGradient(0, 550, 0, 830); hg.addColorStop(0, snow ? "#e6edf3" : grass[0]); hg.addColorStop(1, snow ? "#c9d5e0" : grass[1]);
  g.fillStyle = hg; g.beginPath(); for (let x = cx - hw; x <= cx + hw; x += 5) g.lineTo(x, crest(x)); for (let x = cx + hw; x >= cx - hw; x -= 5) g.lineTo(x, foot(x)); g.fill();
  const road = t => [cx + Math.sin(t * 5.6) * 75 * (1 - t), rowY(cx, 4 * t)];
  g.strokeStyle = dirt; for (let i = 0; i < 60; i++) { const a = road(i / 60), b = road((i + 1) / 60); g.lineWidth = 7 + 7 * i / 60; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  g.lineWidth = 14; g.beginPath(); g.moveTo(cx, foot(cx) - 4); g.lineTo(cx, roadY(cx)); g.stroke();

  const roofs = ["#a5503c", "#8f4436", "#b2643f", "#6d5a74", "#50687d"], plaster = ["#eadfc6", "#dfcfae", "#e6d5bd", "#d3c6b2"];
  const roof = (x, y, w, h, c) => { poly(c, x - w * .58, y, x - w * .36, y - h, x + w * .36, y - h, x + w * .58, y); if (snow) poly("#f2f6fa", x - w * .5, y - h * .35, x - w * .36, y - h, x + w * .36, y - h, x + w * .5, y - h * .35); else for (let i = 1; i < 4; i++) line("#00000022", 1, x - w * (.36 + .055 * (4 - i)), y - h * i / 4, x + w * (.36 + .055 * (4 - i)), y - h * i / 4); };
  const gable = (x, y, w, h, c) => { poly(c, x - w * .6, y, x, y - h, x + w * .6, y); if (snow) poly("#f2f6fa", x - w * .4, y - h * .33, x, y - h, x + w * .4, y - h * .33); };
  const chimney = (x, y, h) => { rect(x - 3.5, y - h, 7, h, "#75655c"); smokes.push({ x, y: y - h, p: r() * 9 }); };
  const door = (x, y, w, h) => { g.fillStyle = "#5b3d28"; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h + w / 2); g.arc(x, y - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w / 2, y); g.fill(); };
  const shade = (x, y, w, h) => rect(x + w * .18, y - h, w * .32, h, "#30204018");
  function house(x, y, w, s) {
    const h = (28 + r() * 16) * s, rh = (22 + r() * 12) * s, front = r() < .45, c = pick(roofs);
    if (r() < .4) chimney(x + w * .22, y - h - rh * .3, rh * .95);
    rect(x - w / 2, y - h, w, h + 8, pick(plaster)); shade(x, y, w, h);
    const t = "#76533a"; line(t, 2, x - w / 2, y, x - w / 2, y - h, x + w / 2, y - h, x + w / 2, y); line(t, 1.5, x - w / 2, y - h * .5, x + w / 2, y - h * .5);
    if (front) { poly("#e2d3b4", x - w / 2, y - h, x, y - h - rh, x + w / 2, y - h); win(x - 3, y - h - rh * .5, 6, 8); gable(x, y - h, w, rh * 1.2, c); poly("#e2d3b4", x - w * .4, y - h, x, y - h - rh * .85, x + w * .4, y - h); rect(x - 3, y - h - rh * .5, 6, 8, "#3b4152"); }
    else roof(x, y - h, w, rh, c);
    win(x - w * .34, y - h * .88, 7 * s, 9 * s); win(x + w * .18, y - h * .88, 7 * s, 9 * s); if (r() < .6) win(x + w * .2, y - h * .4, 7 * s, 9 * s);
    door(x - w * .08, y, 9 * s, h * .42);
  }
  const stone = (x, y, w, h, c = "#aaa6a5") => { rect(x - w / 2, y - h, w, h + 6, c); g.save(); g.beginPath(); g.rect(x - w / 2, y - h, w, h); g.clip(); for (let j = 0; j < h; j += 9) for (let i = (j / 9 % 2) * 8; i < w; i += 16) if (r() < .5) rect(x - w / 2 + i, y - j - 8, 14, 7, r() < .5 ? "#ffffff18" : "#2a223c14"); g.restore(); shade(x, y, w, h); };
  const teeth = (x, y, w, c = "#aaa6a5") => { for (let i = 0; i + 7 <= w; i += 13) { rect(x - w / 2 + i, y - 9, 8, 9, c); if (snow) rect(x - w / 2 + i, y - 11, 8, 3, "#f2f6fa"); } };
  const flag = (x, y, c) => { line("#5b4a3c", 2, x, y, x, y - 28); poly(c, x, y - 28, x + 20, y - 23, x, y - 16); };

  // Every building fits in a box; "h" is used for the scaffolding while it is being built.
  const B = {
    tower: { w: 66, h: 235, d(x, y) { stone(x, y, 50, 165, "#a7a2b4"); stone(x + 30, y, 26, 70, "#9d98ac"); gable(x + 30, y - 70, 30, 34, "#59468a"); poly("#8f8aa0", x - 25, y - 165, x - 34, y - 178, x + 34, y - 178, x + 25, y - 165); rect(x - 34, y - 200, 68, 23, "#b5b0c2"); gable(x, y - 199, 70, 72, "#59468a"); for (const [a, b] of [[-12, 40], [6, 72], [-12, 104], [4, 136], [-22, 184], [-4, 184], [14, 184]]) win(x + a, y - b - 10, 8, 14); door(x - 2, y, 15, 27); beacons.push({ x, y: y - 282 }); } },
    temple: { w: 100, h: 120, d(x, y) { stone(x + 12, y, 76, 46, "#d5cdbd"); roof(x + 12, y - 46, 76, 32, "#4d6d80"); stone(x - 32, y, 30, 82, "#ded6c6"); gable(x - 32, y - 82, 32, 48, "#4d6d80"); line("#e3bd5a", 3, x - 32, y - 126, x - 32, y - 142); line("#e3bd5a", 3, x - 38, y - 136, x - 26, y - 136); win(x - 37, y - 66, 10, 20); for (let i = 0; i < 3; i++) win(x - 6 + i * 20, y - 36, 9, 22); door(x - 32, y, 14, 25); } },
    tavern: { w: 96, h: 98, d(x, y) { chimney(x + 28, y - 78, 34); rect(x - 44, y - 58, 88, 64, "#e2cda3"); shade(x, y, 88, 58); line("#6b4830", 3, x - 44, y, x - 44, y - 58, x + 44, y - 58, x + 44, y); line("#6b4830", 3, x - 46, y - 30, x + 46, y - 30); roof(x, y - 58, 92, 38, "#9c4631"); for (const a of [-36, -16, 8, 28]) { win(x + a, y - 51, 10, 13); if (a !== -16) win(x + a, y - 22, 10, 12); } door(x - 11, y, 14, 25); rect(x - 62, y - 34, 14, 12, "#c99b3f"); line("#4d3828", 2, x - 44, y - 38, x - 62, y - 38); } },
    market: { w: 120, h: 46, d(x, y) { ["#b94a48", "#3f7a8c", "#c58b34"].forEach((c, i) => { const a = x - 42 + i * 42; line("#6b4f38", 3, a - 16, y, a - 16, y - 28); line("#6b4f38", 3, a + 16, y, a + 16, y - 28); rect(a - 16, y - 13, 32, 13, "#94704b"); for (let j = 0; j < 4; j++) poly(j % 2 ? "#f0e6d2" : c, a - 20 + j * 10, y - 26, a - 15 + j * 7.5, y - 40, a - 7.5 + j * 7.5, y - 40, a - 10 + j * 10, y - 26); lights.push({ x: a - 3, y: y - 24, w: 6, h: 6, k: 0, p: r() * 7 }); }); } },
    forge: { w: 84, h: 84, d(x, y) { chimney(x + 24, y, 88); stone(x, y, 72, 38, "#8e8580"); roof(x, y - 38, 76, 28, "#4b4a55"); rect(x - 24, y - 26, 26, 26, "#33272a"); lights.push({ x: x - 20, y: y - 17, w: 18, h: 13, k: 0, p: 2 }); win(x + 16, y - 28, 9, 11); } },
    mill: { w: 70, h: 120, d(x, y) { poly("#e6dcc6", x - 25, y + 5, x - 17, y - 76, x + 17, y - 76, x + 25, y + 5); gable(x, y - 74, 42, 28, "#8c4d38"); win(x - 4, y - 50, 8, 11); door(x, y, 13, 23); for (let i = 0; i < 4; i++) { const a = .5 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); line("#6b4f38", 3, x, y - 76, x + c * 48, y - 76 + s * 48); poly("#f0e8d6", x + c * 12, y - 76 + s * 12, x + c * 47, y - 76 + s * 47, x + c * 47 - s * 11, y - 76 + s * 47 + c * 11, x + c * 12 - s * 11, y - 76 + s * 12 + c * 11); } } },
    keep: { w: 112, h: 130, d(x, y) { stone(x, y, 70, 92, "#a19c9b"); teeth(x, y - 92, 70, "#a19c9b"); for (const s of [-1, 1]) { stone(x + s * 42, y, 28, 112, "#b0abaa"); teeth(x + s * 42, y - 112, 32, "#b0abaa"); win(x + s * 42 - 3, y - 88, 6, 14); } for (const a of [-20, -4, 12]) win(x + a, y - 68, 8, 14); door(x, y, 22, 34); flag(x, y - 92, "#a8344a"); } },
    farm: { w: 110, h: 64, d(x, y) { rect(x - 38, y - 34, 60, 40, "#9a4538"); gable(x - 8, y - 33, 66, 32, "#6b4a3c"); door(x - 8, y, 20, 27); win(x - 12, y - 48, 8, 8); for (let i = 0; i < 6; i++) line("#d2ae55", 4, x + 30 + i * 6, y + 2, x + 30 + i * 6, y - 12); } },
    hall: { w: 96, h: 92, d(x, y) { stone(x, y, 82, 48, "#cbbda5"); roof(x, y - 48, 88, 32, "#50687d"); rect(x - 9, y - 94, 18, 20, "#cbbda5"); gable(x, y - 93, 20, 18, "#50687d"); for (const a of [-32, -16, 12, 28]) win(x + a - 3, y - 38, 9, 18); door(x, y, 16, 27); } }
  };
  function scaffold(x, y, w, h) {
    const c = "#8d6a45"; for (let i = 0; i <= 3; i++) line(c, 3, x - w / 2 + w * i / 3, y + 3, x - w / 2 + w * i / 3, y - h);
    for (let j = 22; j < h; j += 26) { line("#ad8557", 4, x - w / 2 - 5, y - j, x + w / 2 + 5, y - j); line(c, 1.5, x - w / 2, y - j, x - w / 6, y - j - 24); }
    lights.push({ x: x - w / 2 - 3, y: y - h + 6, w: 6, h: 8, k: 0, p: 1 });
  }
  function crane(x, y, h, dir) { line("#75553a", 5, x, y, x, y - h); line("#75553a", 4, x - dir * 16, y - h + 14, x + dir * 52, y - h - 22); line("#4b4038", 1.5, x + dir * 50, y - h - 21, x + dir * 50, y - h + 24); rect(x + dir * 50 - 7, y - h + 24, 14, 10, "#b3afb0"); }
  function project(kind, status, x, y) {
    const b = B[kind];
    if (status === "Planned") { for (const s of [-1, 1]) { rect(x + s * b.w / 2 - 2, y - 13, 4, 17, "#8d6a45"); poly("#d9a441", x + s * b.w / 2, y - 13, x + s * b.w / 2 + 10, y - 10, x + s * b.w / 2, y - 6); } line("#efe5cf", 1.5, x - b.w / 2, y - 8, x + b.w / 2, y - 8); return; }
    if (status === "Done") return b.d(x, y);
    const top = y - b.h * .56, n = [lights.length, smokes.length, beacons.length];
    g.save(); g.beginPath(); g.moveTo(x - 100, y + 12); for (let i = 0; i <= 14; i++) g.lineTo(x - 100 + i * 200 / 14, top + (i % 2 ? 7 : -5)); g.lineTo(x + 100, y + 12); g.clip(); b.d(x, y); g.restore();
    const keep = lights.splice(n[0]).filter(l => l.y > top + 10); lights.push(...keep); smokes.length = n[1]; beacons.length = n[2];
    scaffold(x, y, b.w + 10, b.h * .68); crane(x + b.w / 2 + 20, y, b.h * .8, -1);
  }

  // Give each project a place: farms and mills in the valley, everything else on the hill.
  // "Walls" are the wooden palisades at both ends of the valley. The fort always stands on the hill,
  // unless a project named fort, keep or castle says otherwise.
  const hill = [[-150, 1.5], [165, 1.5], [-60, 2.3], [250, 2.6], [-255, 2.6], [105, 3.2], [-150, 3.4], [310, 3.5], [-330, 3.5]];
  const valley = [[.35, 800], [.8, 868], [.2, 930], [.89, 768], [.5, 868]];
  const placed = [], fort = { k: "keep", st: "Done", x: cx - 48, y: rowY(cx - 48, .25) }; let wall = null, crestTaken = false;
  for (const p of (town.projects || [])) {
    const kind = kindOf(p.name), st = ["Planned", "Building", "Done"].includes(p.status) ? p.status : "Planned";
    if (kind === "wall" && !wall) wall = st;
    else if (kind === "keep" && !fort.set && /fort|keep|castle/i.test(p.name)) { fort.st = st; fort.set = true; }
    else if (kind === "tower" && !crestTaken) { crestTaken = true; placed.push({ k: kind, st, x: cx + 78, y: rowY(cx + 78, .1) }); }
    else { const k = kind === "wall" || kind === "keep" ? "hall" : kind, out = /farm|mill/.test(k), q = out ? valley : hill, s = q.shift(); if (s) placed.push({ k, st, x: out ? s[0] * W : cx + s[0], y: out ? s[1] : rowY(cx + s[0], s[1]) }); }
  }
  placed.push(fort); wall = wall || "Done";
  const items = placed.map(p => ({ y: p.y, f: () => project(p.k, p.st, p.x, p.y) }));
  const wet = (x, y) => ((x - water.x) / (water.rx + 34)) ** 2 + ((y - water.y) / (water.ry + 14)) ** 2 < 1;
  const clearOf = (x, y, w) => !wet(x, y) && placed.every(p => Math.abs(p.x - x) > (B[p.k].w + w) / 2 + 4 || p.y - y > 34 || y - p.y > 36);
  // Town centre on the hill
  for (let t = 0; t < 4; t++) {
    const half = Math.min(hw - 30, 185 + t * 62);
    for (let x = cx - half; x < cx + half; ) {
      const w = 31 + r() * 15, hx = x + w / 2, ty = t + .3 + r() * .28, y = rowY(hx, ty), rx = road(ty / 4)[0];
      if (Math.abs(hx - rx) > w / 2 + 11 && clearOf(hx, y, w)) items.push(r() < .14 ? { y, f: () => oak(hx, y, 42, pick(leaf)) } : { y, f: () => house(hx, y, w, .86) });
      x += w + 5 + r() * 14;
    }
  }
  // Hamlets on the valley floor
  for (const [hx, hy, n] of [[.245, 742, 7], [.165, 846, 4], [.385, 862, 5], [.815, 738, 6], [.855, 872, 6], [.57, 936, 6], [.29, 936, 5]]) {
    const k = depth(hy); for (let i = 0; i < n; i++) { const x = hx * W + (i - (n - 1) / 2) * 50 * k + (r() - .5) * 14, y = hy + (i % 2 ? 13 : -9) * k + (r() - .5) * 5, w = (33 + r() * 13) * k; if (Math.abs(y - roadY(x)) > 9 && clearOf(x, y, w)) items.push({ y, f: () => house(x, y, w, k * .92) }); }
    for (let i = 0; i < 3; i++) { const x = hx * W + (r() - .5) * n * 64 * k, y = hy - 17 * k; items.push({ y, f: () => oak(x, y, 44 * k, pick(leaf)) }); }
  }
  // Palisades: each closes one end of the valley, from the far slope to the near one, with a gate on the road
  const wood = ["#8a6642", "#7a5838", "#96714b"];
  const post = (x, y, k, h) => { const w = 8.5 * k, H = 56 * k * h; g.fillStyle = pick(wood); g.beginPath(); g.moveTo(x - w / 2, y + 3); g.lineTo(x - w / 2, y - H); g.lineTo(x, y - H - 9 * k); g.lineTo(x + w / 2, y - H); g.lineTo(x + w / 2, y + 3); g.fill(); rect(x + w * .15, y - H, w * .35, H + 3, "#2a183022"); if (snow) poly("#f2f6fa", x - w * .35, y - H - 3 * k, x, y - H - 9 * k, x + w * .35, y - H - 3 * k); };
  const watch = (x, y, k) => { const w = 34 * k, H = 88 * k; for (const a of [-1, 1]) line("#6b4c31", 5 * k, x + a * w * .5, y + 3, x + a * w * .4, y - H); line("#6b4c31", 3 * k, x - w * .5, y - 4, x + w * .42, y - H * .6); line("#6b4c31", 3 * k, x + w * .5, y - 4, x - w * .42, y - H * .6); rect(x - w * .6, y - H * .78, w * 1.2, 17 * k, "#86623f"); gable(x, y - H, w * 1.2, 22 * k, "#6d4a35"); lights.push({ x: x - 3 * k, y: y - H * .93, w: 6 * k, h: 8 * k, k: 0, p: x }); };
  for (const [x0, x1, built] of [[.165, .03, .62], [.87, .985, .42]]) {
    const at = t => [mixn(x0, x1, t) * W, mixn(706, 968, t)]; let gate = 0; for (let t = 0; t < 1; t += .002) { const [x, y] = at(t); if (y >= roadY(x)) { gate = t; break; } }
    for (let t = 0; t < 1; ) {
      const [x, y] = at(t), k = depth(y), d = Math.abs(t - gate);
      if (wall === "Planned") { items.push({ y, f: () => { rect(x - 2, y - 14 * k, 4 * k, 17 * k, "#8d6a45"); poly("#d9a441", x, y - 14 * k, x + 10 * k, y - 11 * k, x, y - 7 * k); } }); t += .07; continue; }
      if (d > .075) { const done = wall === "Done" || t < built || d < .13; const h = done ? .95 + r() * .1 : r() < .45 ? .3 + r() * .25 : 0; if (h) items.push({ y, f: () => post(x, y, k, h) }); }
      t += .0115 + .006 * k;
    }
    if (wall !== "Planned") for (const o of [-.085, .085]) { const [x, y] = at(gate + o); items.push({ y: y + 2, f: () => watch(x, y, depth(y)) }); }
    if (wall === "Building") { const [x, y] = at(built + (built < gate ? .1 : -.02)); items.push({ y: y + 1, f: () => { scaffold(x, y, 62 * depth(y), 62 * depth(y)); } }); }
  }
  // A few loose trees in the valley, then draw everything from back to front
  for (let i = 0; i < 26; i++) { const x = (.17 + r() * .7) * W, y = 722 + r() * 225, k = depth(y); const onHill = Math.abs(x - cx) < hw + 12 && y < foot(x) + 14; if (wet(x, y) || onHill || Math.abs(y - roadY(x)) < 16) continue; items.push({ y, f: () => (i % 3 ? oak : pine)(x, y, 46 * k, pick(leaf)) }); }
  items.sort((a, b) => a.y - b.y).forEach(i => i.f());
  // Near slope of the valley, with trees framing the picture
  const nearY = x => 992 - 34 * (Math.abs(x / W - .5) * 2) ** 3 + 5 * Math.sin(x / 60);
  land(snow ? "#c6d2dd" : grass[1], nearY, snow ? "#b4c2cf" : "#3f6339");
  Array.from({ length: Math.round(W / 26) }, () => r() * W).forEach(x => { const e = Math.abs(x / W - .5) * 2, h = 34 + 62 * e ** 3 + r() * 18; (r() < .65 ? pine : oak)(x, nearY(x) + 14 + r() * 16, h, pick(leaf)); });
  // Keep only windows that can be seen: one covered by a house in front no longer has the window colour (#3b4152)
  const z = g.getTransform().a, cw = g.canvas.width, ch = g.canvas.height, px = g.getImageData(0, 0, cw, ch).data;
  const seen = lights.filter(l => { if (!l.k) return true; const X = Math.floor((l.x + l.w / 2) * z), Y = Math.floor((l.y + l.h / 2) * z), i = (Y * cw + X) * 4; return X >= 0 && X < cw && Y >= 0 && Y < ch && Math.abs(px[i] - 59) < 16 && Math.abs(px[i + 1] - 65) < 16 && Math.abs(px[i + 2] - 82) < 16; });
  return { lights: seen, smokes, beacons, lake, water, cx };
}
