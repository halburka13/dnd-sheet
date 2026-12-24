// Time, weather, town data and everything that moves.
// Test with ?hour=22&weather=rain|storm|snow|fog|cloud|clear&status=Done&demo=all&dragon=1&still=1
"use strict";
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
// Three layers: the sky (clouds, sun, stars), the land (drawn once, then left alone) and whatever moves in front of it
const skyC = $("sky"), landC = $("land"), fxC = $("fx"), soft = { willReadFrequently: true }, /* keeps the rarely drawn layers in ordinary memory, which saves graphics buffers; #fx stays on the graphics card, or rain costs four times the processor */ skyG = skyC.getContext("2d", { alpha: false, ...soft }), landG = landC.getContext("2d", soft), fxG = fxC.getContext("2d"); let c = skyG;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("evermore-wp-" + k)) ?? d; } catch { return d; } }, set(k, v) { localStorage.setItem("evermore-wp-" + k, JSON.stringify(v)); } };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, rgb = (a, o = 1) => `rgba(${a.map(Math.round)},${o})`;

/* ---------- Where the sun and moon are ---------- */
let place = store.get("place", null), wx = store.get("wx", { code: 1, cloud: 25, wind: 8, temp: null, snow: 0 });
const now = () => { const d = new Date(); if (Q.has("hour")) { const h = +Q.get("hour") || 0; d.setHours(Math.floor(h), h % 1 * 60, 0, 0); } return d; };
function sky(d) {
  const lat = (place?.lat ?? 40) * Math.PI / 180, lon = place?.lon ?? -d.getTimezoneOffset() / 4;
  const n = d / 864e5 + 2440587.5 - 2451545, g = (357.529 + .98560028 * n) * Math.PI / 180, q = 280.459 + .98564736 * n;
  const lam = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * Math.PI / 180, e = 23.439 * Math.PI / 180;
  const at = l => { const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), de = Math.asin(Math.sin(e) * Math.sin(l)); let ha = ((280.46062 + 360.98564737 * n + lon) * Math.PI / 180 - ra) % (2 * Math.PI); if (ha > Math.PI) ha -= 2 * Math.PI; if (ha < -Math.PI) ha += 2 * Math.PI; return { ha, set: Math.acos(clamp(-Math.tan(lat) * Math.tan(de), -1, 1)), alt: Math.asin(Math.sin(lat) * Math.sin(de) + Math.cos(lat) * Math.cos(de) * Math.cos(ha)) * 180 / Math.PI }; };
  const phase = ((n - 5.597661) / 29.530588 % 1 + 1) % 1; // 0 new, .5 full
  return { sun: at(lam), moon: at(lam + phase * 2 * Math.PI), phase };
}
const SKY = [ // sun height, top, horizon, light on the land
  [-14, [16, 21, 40], [44, 52, 78], [84, 98, 146]], [-7, [34, 40, 70], [104, 88, 112], [100, 98, 138]], [-2, [78, 82, 112], [214, 146, 108], [178, 140, 140]],
  [3, [122, 142, 164], [236, 196, 140], [240, 204, 168]], [12, [138, 168, 184], [230, 222, 196], [252, 244, 226]], [40, [122, 160, 182], [226, 222, 200], [255, 252, 242]]];
function light(alt) { let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0])); return [1, 2, 3].map(k => a[k].map((v, j) => mix(v, b[k][j], t))); }

/* ---------- Weather ---------- */
function weather() {
  const p = Q.get("weather"), w = p ? { clear: { code: 0, cloud: 5 }, cloud: { code: 3, cloud: 90 }, rain: { code: 63, cloud: 95 }, storm: { code: 95, cloud: 100 }, snow: { code: 73, cloud: 95, snow: .1 }, fog: { code: 45, cloud: 80 } }[p] || {} : {};
  const o = { wind: 10, snow: 0, temp: null, ...(p ? {} : wx), ...w }, k = o.code;
  o.storm = k >= 95; o.isSnow = k >= 71 && k <= 77 || k === 85 || k === 86; o.fog = k === 45 || k === 48;
  o.rain = o.storm || k === 65 || k === 82 ? 1 : k >= 51 && k <= 57 ? .3 : k >= 61 && k <= 67 || k >= 80 && k <= 82 ? .65 : 0;
  o.ground = o.isSnow || o.snow > .01;
  o.name = o.storm ? "Thunderstorm" : o.isSnow ? "Snow" : o.rain ? "Rain" : o.fog ? "Fog" : o.cloud > 60 ? "Cloudy" : o.cloud > 25 ? "Partly cloudy" : "Clear";
  return o;
}
async function findCity(name) {
  const j = await (await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(name))).json();
  const f = j.results?.[0]; if (!f) throw Error("City not found");
  place = { name: f.name + (f.country ? ", " + f.country : ""), lat: +f.latitude.toFixed(1), lon: +f.longitude.toFixed(1) }; store.set("place", place);
}
let wxTime = -1e9;
async function loadWeather() {
  wxTime = performance.now();
  try {
    if (!place) await findCity(Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop().replace(/_/g, " "));
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=weather_code,cloud_cover,wind_speed_10m,temperature_2m,snow_depth`);
    if (!r.ok) throw Error("Weather " + r.status);
    const u = (await r.json()).current;
    wx = { code: u.weather_code, cloud: u.cloud_cover, wind: u.wind_speed_10m, temp: u.temperature_2m, snow: u.snow_depth || 0 }; store.set("wx", wx);
  } catch (e) { console.warn("Weather not updated:", e.message); }
  refresh();
}

/* ---------- Town (read only: this page never writes to the town) ---------- */
const START = { name: "Evermore", projects: [{ name: "Wizard tower", status: "Building" }, { name: "Walls", status: "Building" }] };
let town = store.get("town", START), sb = null, towns = [];
if (Q.has("demo")) town = { name: "Evermore", projects: ["Wizard tower", "Walls", "Temple", "Tavern", "Market", "Smithy", "Windmill", "Barracks", "Farm", "Town hall"].map(name => ({ name, status: "Done" })) };
if (Q.has("status")) town = { ...town, projects: town.projects.map(p => ({ ...p, status: Q.get("status") })) };
const testTown = Q.has("demo") || Q.has("status");
function useTown() {
  const t = towns.find(x => x.id === store.get("pick", null)) || towns[0]; if (!t || testTown) return;
  town = { name: t.data.name, projects: (t.data.projects || []).map(p => ({ name: String(p.name || ""), status: p.status })) }; store.set("town", town); refresh();
}
async function loadTown() {
  if (!sb) return;
  const { data: { session } } = await sb.auth.getSession(); $("login").hidden = !!session; $("signed").hidden = !session; if (!session) return;
  const { data, error } = await sb.from("towns").select("id,data"); if (error) { $("syncmsg").textContent = "Could not load the town: " + error.message; return; }
  towns = data; $("pick").replaceChildren(...towns.map(t => new Option(t.data.name, t.id, false, t.id === store.get("pick", null))));
  $("syncmsg").textContent = towns.length ? "Buildings are up to date." : "This account has no towns."; useTown();
}

/* ---------- Picture ---------- */
let W = 1778, S = 1, scene, S0, L, w0, key = "", tintKey = "", full = true, dirty = true;
const SKY_H = 400, setSize = (k, w, h) => { if (k.width !== w || k.height !== h) { k.width = w; k.height = h; } };
function refresh() {
  w0 = weather(); const d = now(), q = Math.min(devicePixelRatio || 1, 2560 / Math.max(innerWidth, innerHeight)), pw = Math.max(100, Math.round(innerWidth * q) || 0), ph = Math.max(100, Math.round(innerHeight * q) || 0); // Android can start the page before it has a size
  const k = [pw, ph].join(); if (k !== key) { key = k; tintKey = ""; S = ph / 1000; W = pw / S; setSize(skyC, pw, Math.ceil(SKY_H * S)); skyC.style.height = SKY_H / 10 + "%"; setSize(landC, pw, ph); makeClouds(); }
  full = !!(w0.rain || w0.isSnow || w0.fog);
  S0 = sky(d); L = light(S0.sun.alt);
  const grey = clamp(w0.cloud / 100 * .55 + w0.rain * .3), bright = clamp((S0.sun.alt + 10) / 22);
  const dull = (a, f) => { const m = a[0] * .3 + a[1] * .5 + a[2] * .2; return a.map((v, i) => mix(v, (m * .82 + [0, 3, 9][i]) * (1 - w0.rain * .22), f)); };
  L = [dull(L[0], grey), dull(L[1], grey), dull(L[2], grey * .8)]; L.bright = bright; dirty = true;
  const h = d.getHours() + d.getMinutes() / 60, tk = JSON.stringify([L.flat().map(v => Math.round(v / 4)), Math.floor(h * 4), town, w0.ground, d.getMonth()]);
  if (tk !== tintKey) { tintKey = tk; paintLand(h, { snow: w0.ground, month: d.getMonth() }); }
  fitFront(pw, ph);
  $("tname").textContent = town.name; $("wx").textContent = `${place?.name || "Location not set"}: ${w0.name}${w0.temp == null ? "" : `, ${Math.round(w0.temp)} °C`}`;
}
// The front layer only covers the part where something moves. Rain, snow and fog need the whole screen, but not its full sharpness
let box = [0, 0, 1, 1], FS = 1;
function fitFront(pw, ph) {
  let b = [0, 0, W, 1000]; FS = full ? S * Math.min(1, Math.max(.6, 700 / Math.min(pw, ph))) : S;
  if (!full) { const w = scene.water, blow = 14 + (w0.wind || 5) * 1.1, P = [[w.x - w.rx * 1.2, w.y - w.ry * 1.2], [w.x + w.rx * 1.2, w.y + w.ry * 1.2]]; for (const q of scene.smokes) P.push([q.x - 6, q.y - 32], [q.x + blow, q.y + 4]); for (const l of scene.flicker) P.push([l.x - 2, l.y - 2], [l.x + l.w + 2, l.y + l.h + 2]); const X = P.map(q => q[0]), Y = P.map(q => q[1]); b = [Math.max(0, Math.min(...X)), Math.max(0, Math.min(...Y)), Math.min(W, Math.max(...X)), Math.min(1000, Math.max(...Y))].map((v, i) => (i < 2 ? Math.floor(v * S) : Math.ceil(v * S)) / S); } // whole pixels, so it stays sharp
  box = b; setSize(fxC, Math.max(1, Math.round((b[2] - b[0]) * FS)), Math.max(1, Math.round((b[3] - b[1]) * FS))); Object.assign(fxC.style, { left: b[0] / W * 100 + "%", top: b[1] / 10 + "%", width: (b[2] - b[0]) / W * 100 + "%", height: (b[3] - b[1]) / 10 + "%" });
}
// Draws the land in daylight colours on a spare canvas, tints it for the hour, adds the lamplight, and lets the spare one go
function paintLand(h, env) {
  const day = document.createElement("canvas"); day.width = landC.width; day.height = landC.height; const a = day.getContext("2d", { willReadFrequently: true }); a.scale(S, S); scene = buildScene(a, W, town, env);
  const g = landG, night = 1 - L.bright, all = () => g.drawImage(day, 0, 0, W, 1000); g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "copy"; all();
  g.globalCompositeOperation = "multiply"; g.fillStyle = rgb(L[2]); g.fillRect(0, 0, W, 1000);
  g.globalCompositeOperation = "source-over"; const hz = g.createLinearGradient(0, 150, 0, 560); hz.addColorStop(0, rgb(L[1], .42)); hz.addColorStop(1, rgb(L[1], 0)); g.fillStyle = hz; g.fillRect(0, 0, W, 560);
  g.globalCompositeOperation = "destination-in"; all(); day.width = day.height = 0;
  // Lamps: people go to bed between 21:00 and 02:00 and get up between 05:00 and 08:00
  const late = h < 12 ? h + 24 : h; scene.on = scene.lights.filter(l => !l.k || (h >= 12 || h < 3 ? late < 21 + l.k * 5 : h > 5 + l.k * 3) || l.k > .93); scene.lamp = clamp(night * 1.25 - .1 + (w0.rain + (w0.fog ? .5 : 0)) * .3); if (scene.lamp < .02) scene.on = [];
  g.globalAlpha = scene.lamp; for (const l of scene.on) { const x = l.x + l.w / 2, y = l.y + l.h / 2, R = l.k ? Math.max(9, l.w * 2.6) : Math.min(30, l.w * 5), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, "rgba(255,178,84,.42)"); q.addColorStop(1, "rgba(255,150,60,0)"); g.globalCompositeOperation = "lighter"; g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); g.globalCompositeOperation = "source-over"; g.fillStyle = "#ffd98c"; g.fillRect(l.x, l.y, l.w, l.h); }
  g.globalAlpha = 1; scene.flicker = scene.on.filter(l => l.k <= .3);
}
let clouds = [], stars = [], drops = [];
function makeClouds() {
  const r = rng(5); stars = Array.from({ length: 260 }, () => [r() * W, r() * 620, .5 + r() * 1.3, r() * 7]);
  drops = Array.from({ length: 420 }, () => [r(), r(), .6 + r() * .6]);
  clouds = Array.from({ length: 15 }, (_, i) => { // flat-bottomed banks of cloud with scalloped tops and pen curls
    const w = 170 + r() * 240, h = w * (.2 + r() * .1), n = 5 + Math.floor(r() * 4), top = [], curls = []; for (let a = 0; a <= n; a++) top.push([w * a / n, h - Math.sin(Math.PI * a / n) ** .7 * h * (.62 + r() * .38)]);
    for (let a = 0; a < 7; a++) curls.push([w * (.14 + r() * .7), h * (.55 + r() * .4), 7 + r() * 13]); return { w, h, top, curls, tint: "", k: document.createElement("canvas"), x: r() * (W + 700), y: 26 + r() * 200, v: .5 + r(), need: 4 + i * 6 };
  });
}
// East is on the right: the sun and moon rise by Griffon's Peak and set over the western mountains
const orb = b => [W * (.5 - b.ha / Math.PI * .84), (scene.horizon + 7) - Math.sign(b.alt) * Math.sqrt(Math.abs(Math.sin(b.alt * Math.PI / 180))) * (scene.horizon - 43)];
function inkCloud(k, tint, edge) {
  const P = 14; k.tint = tint; k.k.width = (k.w + P * 2) * S; k.k.height = (k.h + P * 3) * S; const g = k.k.getContext("2d"); g.scale(S, S); g.translate(P, P * 2); g.lineJoin = g.lineCap = "round"; g.beginPath(); g.moveTo(...k.top[0]);
  for (let i = 1; i < k.top.length; i++) { const a = k.top[i - 1], b = k.top[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * .5, Math.max(-P * 1.6, (a[1] + b[1]) / 2 - d * .62), ...b); } g.quadraticCurveTo(k.w * .75, k.h + 7, k.w * .5, k.h + 2); g.quadraticCurveTo(k.w * .25, k.h + 7, ...k.top[0]); g.closePath(); g.fillStyle = tint; g.fill(); g.strokeStyle = edge; g.lineWidth = 1.5; g.stroke();
  g.save(); g.clip(); g.lineWidth = 1; for (const q of k.curls) { g.beginPath(); g.arc(q[0], q[1], q[2], Math.PI * 1.05, Math.PI * 1.9); g.stroke(); } g.globalAlpha = .5; g.lineWidth = .8; for (let y = 0; y < 4; y++) { g.beginPath(); g.moveTo(k.w * (.3 + y * .04), k.h - 1 - y * 3.4); g.lineTo(k.w * (.9 - y * .07), k.h - 1 - y * 3.4); g.stroke(); } g.restore();
}
let flash = 0, nextFlash = 3, last = 0, lastSky = -1e9, timer = 0, paused = !!window.wpPause, started = false;
// Drawn at the pace of old hand animation: 8 pictures a second, 12 while something flies past, 20 in rain or snow, and the sky only 3. Nothing runs while paused.
function tick() {
  timer = 0; const ms = performance.now(), dt = Math.min(.5, (ms - last) / 1000); last = ms;
  try { draw(ms / 1000, dt); } finally { if (!paused) timer = setTimeout(tick, w0.rain || w0.isSnow ? 50 : dragonAt(ms / 1000) != null || birdsAt(ms / 1000) != null ? 83 : 125); } // one failed picture must not stop the rest
}
function setPaused(on) { on = !!on; if (on === paused) return; paused = on; clearTimeout(timer); timer = 0; if (!on && started) { refresh(); if (performance.now() - wxTime > 15 * 60e3) loadWeather(); tick(); } }
Object.defineProperty(window, "wpPause", { get: () => paused, set: setPaused }); // the Windows and Android apps set this while the wallpaper can't be seen
function draw(t, dt) {
  const flying = dragonAt(t) != null || birdsAt(t) != null, sinceSky = t - lastSky;
  if (dirty || flying || sinceSky > .33 || sinceSky < 0) { lastSky = t; dirty = false; c = skyG; c.setTransform(S, 0, 0, S, 0, 0); c.globalAlpha = 1; drawSky(t, Math.min(1, Math.max(0, sinceSky))); }
  c = fxG; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fxC.width, fxC.height); c.setTransform(FS, 0, 0, FS, -box[0] * FS, -box[1] * FS); drawFront(t); drawWeather(t, dt);
}
function drawSky(t, dt) {
  const night = 1 - L.bright, clear = 1 - clamp(w0.cloud / 110), wind = w0.wind || 5;
  let q = c.createLinearGradient(0, 0, 0, 690); q.addColorStop(0, rgb(L[0])); q.addColorStop(1, rgb(L[1])); c.fillStyle = q; c.fillRect(0, 0, W, SKY_H);
  if (night > .3) { c.fillStyle = "#fff"; for (const s of stars) { if (s[1] > SKY_H) continue; c.globalAlpha = (night - .3) * 1.3 * clear * (.55 + .4 * Math.sin(t * 1.3 + s[3])); if (c.globalAlpha > .02) { const q = s[2] * 1.7; c.fillRect(s[0] - q, s[1] - .45, q * 2, .9); c.fillRect(s[0] - .45, s[1] - q, .9, q * 2); } } c.globalAlpha = 1; }
  const halo = (x, y, R, col, a) => { const h = c.createRadialGradient(x, y, 0, x, y, R); h.addColorStop(0, rgb(col, a)); h.addColorStop(1, rgb(col, 0)); c.fillStyle = h; c.fillRect(x - R, y - R, 2 * R, 2 * R); };
  const veil = clamp(1.25 - w0.cloud / 76);
  if (S0.moon.alt > -4 && night > .12) {
    const [x, y] = orb(S0.moon), f = S0.phase; c.globalAlpha = night * veil; halo(x, y, 150, [190, 205, 255], .22 * Math.sin(f * Math.PI));
    c.fillStyle = "#f4f0dc"; c.beginPath(); const R = 26, right = f < .5, k = Math.cos(f * 2 * Math.PI); // lit half plus the curved edge between light and dark
    c.arc(x, y, R, -Math.PI / 2, Math.PI / 2, !right); c.ellipse(x, y, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, right ? k > 0 : k < 0); c.fill(); c.strokeStyle = "rgba(43,32,25,.8)"; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); c.globalAlpha = 1;
  }
  if (S0.sun.alt > -5) { // a woodcut sun: a ring of straight and wavy rays
    const [x, y] = orb(S0.sun), low = clamp(1 - S0.sun.alt / 14), col = rgb([mix(238, 226, low), mix(200, 142, low), mix(112, 78, low)]); c.globalAlpha = veil; halo(x, y, 210, [250, mix(230, 176, low), mix(180, 110, low)], .4); c.save(); c.translate(x, y); c.rotate(t * .01); c.fillStyle = col; c.strokeStyle = "#4a3422"; c.lineWidth = 1.2; c.lineJoin = "round";
    for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(33, -4.6); if (i % 2) { c.quadraticCurveTo(44, -9, 50, -2); c.quadraticCurveTo(56, 3, 66, 0); c.quadraticCurveTo(54, 9, 47, 4); c.quadraticCurveTo(41, 0, 33, 4.6); } else { c.lineTo(58, 0); c.lineTo(33, 4.6); } c.closePath(); c.fill(); c.stroke(); } c.beginPath(); c.arc(0, 0, 29, 0, 7); c.fill(); c.stroke(); c.lineWidth = .8; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.stroke(); c.restore(); c.globalAlpha = 1; }
  // Clouds
  const cc = [0, 1, 2].map(i => mix(L[1][i], [250, 244, 228][i] - w0.rain * 95, .8 * L.bright)), tint = rgb(cc.map(v => Math.round(v / 6) * 6));
  const edge = rgb([0, 1, 2].map(i => mix([20, 22, 36][i], [70, 58, 50][i], L.bright))); for (const k of clouds) { if (k.need > w0.cloud) continue; k.x = (k.x + dt * (1.5 + wind * .25) * k.v) % (W + 900); if (k.tint !== tint) inkCloud(k, tint, edge); c.drawImage(k.k, k.x - 460, k.y, k.k.width / S, k.k.height / S); }
  c.globalAlpha = 1;
  dragon(t); birds(t);
}
function drawFront(t) {
  const wind = w0.wind || 5;
  // Lake: thin moving ripples, brighter where the sun or moon shines on it
  const wa = scene.water; c.save(); c.clip(scene.lake); c.lineWidth = 1.1; c.strokeStyle = rgb(L[1].map(v => mix(v, 255, .45)), .75); for (let i = 0; i < 18; i++) { const y = wa.y - wa.ry + (i * .618 % 1) * wa.ry * 2, x = wa.x - wa.rx - 10 + (i * 47.5 + t * 2.4) % (wa.rx * 2.2), w = 8 + 5 * Math.sin(t * .8 + i); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 2, x + w, y); c.stroke(); } c.restore();
  // A few lamps flicker
  c.fillStyle = "#ff9c3c"; for (const l of scene.flicker) { c.globalAlpha = scene.lamp * .3 * (1 + Math.sin(t * 6 + l.p) * Math.sin(t * 2.3 + l.p * 3)); c.fillRect(l.x - 1, l.y - 1, l.w + 2, l.h + 2); } c.globalAlpha = 1;
  // Chimney smoke: a thin curling line that fades as it rises
  const sm = L[2].map(v => v * .5 + 74 * L.bright + 18); c.lineCap = "round"; for (const s of scene.smokes) { if (Math.sin(t * .05 + s.p * 3) < -.35) continue; let px = s.x, py = s.y; for (let i = 1; i < 8; i++) { const a = i / 8, x = s.x + a * a * (5 + wind * 1.1) + 3.4 * a * Math.sin(a * 9 - t * 1.1 + s.p * 2), y = s.y - a * 27; c.strokeStyle = rgb(sm, .62 * (1 - a)); c.lineWidth = 1.1 + a * 1.5; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); px = x; py = y; } }
}
function drawWeather(t, dt) {
  const wind = w0.wind || 5;
  if (w0.fog || w0.rain > .5) for (let i = 0; i < 8; i++) { const y = 330 + i * 82, x = Math.sin(t * .03 + i * 2) * 200, a = (w0.fog ? .62 - i * .035 : .12), h = c.createLinearGradient(0, y - 90, 0, y + 90); h.addColorStop(0, rgb(L[1], 0)); h.addColorStop(.5, rgb(L[1].map(v => mix(v, 215, .25 * L.bright)), a * (.8 + .2 * Math.sin(x / 60)))); h.addColorStop(1, rgb(L[1], 0)); c.fillStyle = h; c.fillRect(0, y - 90, W, 180); }
  if (w0.isSnow) { c.fillStyle = rgb([mix(170, 255, L.bright), mix(180, 255, L.bright), mix(215, 255, L.bright)], .9); c.beginPath(); for (const d of drops) { const y = (d[1] + t * .055 * d[2]) % 1 * 1020, x = ((d[0] * W + Math.sin(t * .7 + d[1] * 40) * 18 + t * wind * 1.5) % W + W) % W; c.moveTo(x + 3, y); c.arc(x, y, (1.2 + d[2] * 1.6) * .7, 0, 7); } c.fill(); }
  else if (w0.rain) { const n = drops.length * w0.rain, sl = 4 + wind * .5; c.strokeStyle = rgb([mix(130, 215, L.bright), mix(150, 228, L.bright), mix(200, 245, L.bright)], .42); c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < n; i++) { const d = drops[i], a = (d[1] + t * 1.05 * d[2]) % 1, y = a * 1060 - 30, x = (d[0] * (W + 200) + a * sl * 34) % (W + 200) - 100; c.moveTo(x, y); c.lineTo(x + sl * .8, y + 25 * d[2]); } c.stroke(); }
  if (w0.storm) { if (t > nextFlash) { flash = .42; nextFlash = t + 14 + Math.random() * 40; } if (flash > .01) { c.fillStyle = `rgba(215,222,255,${flash})`; c.fillRect(0, 0, W, 1000); flash *= Math.pow(.02, dt); } }
}
const birdsAt = t => { const u = t % 95 / 40; return u > 1 || L.bright <= .6 || w0.rain || w0.isSnow ? null : u; };
function birds(t) { const u = birdsAt(t); if (u == null) return; c.strokeStyle = rgb(L[0].map(v => v * .4), .7); c.lineWidth = 1.4; for (let i = 0; i < 7; i++) { const x = W * (1.1 - u * 1.25) + Math.abs(i - 3) * 13, y = scene.horizon - 48 + (i - 3) * 8 + 20 * Math.sin(u * 7), f = 3.4 * Math.sin(t * 7 + i); c.beginPath(); c.moveTo(x - 5.4, y - f); c.quadraticCurveTo(x - 1.8, y - 1.8, x, y); c.quadraticCurveTo(x + 1.8, y - 1.8, x + 5.4, y - f); c.stroke(); } }
const dragonAt = t => { const u = Q.has("dragon") ? (t % 30) / 30 : (t % 600 - 240) / 34; return u < 0 || u > 1 ? null : u; };
function dragon(t) { // crosses the sky about once every ten minutes
  const u = dragonAt(t); if (u == null) return;
  const x = -120 + u * (W + 240), y = scene.horizon - 100 + 50 * Math.sin(u * 6), f = Math.sin(t * 3.2); c.save(); c.translate(x, y); c.rotate(Math.cos(u * 6) * .14); c.scale(.36, .36); c.fillStyle = rgb(L[0].map(v => v * .3)); c.beginPath();
  c.moveTo(66, -11); c.lineTo(50, -19); c.lineTo(36, -29); c.lineTo(42, -16); c.quadraticCurveTo(28, -6, 12, -8); c.quadraticCurveTo(-22, -10, -78, 8); c.lineTo(-92, 2); c.lineTo(-88, 16); c.lineTo(-74, 13); c.quadraticCurveTo(-16, 12, 14, 6); c.quadraticCurveTo(34, 4, 46, -8); c.closePath(); c.fill();
  for (const [o, k] of [[6, 1], [-4, .8]]) { c.beginPath(); c.moveTo(o + 12, -4); c.lineTo(o + 2, -58 * f * k - 10); c.lineTo(o - 46, -44 * f * k); c.quadraticCurveTo(o - 34, -18 * f, o - 27, -20 * f * k); c.quadraticCurveTo(o - 20, -6 * f, o - 14, 2); c.closePath(); c.fill(); } c.restore();
}

/* ---------- Settings ---------- */
let sleep; addEventListener("pointermove", () => { document.body.classList.add("awake"); clearTimeout(sleep); sleep = setTimeout(() => document.body.classList.remove("awake"), 2500); });
$("gear").onclick = () => { $("panel").hidden = !$("panel").hidden; startSync(); };
addEventListener("keydown", e => { if (e.key === "Escape") $("panel").hidden = true; });
$("cityf").onsubmit = async e => { e.preventDefault(); $("citymsg").textContent = "Looking…"; try { await findCity($("city").value.trim()); await loadWeather(); $("citymsg").textContent = "Now showing " + place.name + "."; } catch (x) { $("citymsg").textContent = x.message; } };
$("login").onsubmit = async e => { e.preventDefault(); if (!sb) { $("syncmsg").textContent = "Sync is not available."; return; } $("syncmsg").textContent = "Signing in…"; const { error } = await sb.auth.signInWithPassword({ email: $("email").value, password: $("pw").value }); $("pw").value = ""; if (error) $("syncmsg").textContent = error.message; else loadTown(); };
$("out").onclick = async () => { await sb.auth.signOut({ scope: "local" }); $("syncmsg").textContent = "Signed out. The last known buildings stay on screen."; loadTown(); };
$("pick").onchange = () => { store.set("pick", $("pick").value); useTown(); };

/* ---------- Start ---------- */
const still = Q.has("still") && (() => draw(+Q.get("still") || 12, .03)), redraw = still || (() => { clearTimeout(timer); tick(); });
refresh(); started = true; redraw(); if (still) setInterval(still, 500); // while paused this draws one picture and stops
addEventListener("resize", () => { refresh(); redraw(); }); // resizing wipes the layers, so draw again before anything is shown
setInterval(() => { if (!paused) refresh(); }, 30e3);
loadWeather().then(() => { if (paused) tick(); }); setInterval(() => { if (!paused) loadWeather(); }, 15 * 60e3);
// Same sign-in as the character and town apps. The sync library is only loaded once it is needed: when signed in, or when the settings are used
let syncing = false;
function startSync() {
  if (syncing || testTown || !window.SYNC_CONFIG) return; syncing = true; const j = document.createElement("script"); j.src = "../supabase.js"; document.head.append(j);
  j.onerror = () => { syncing = false; }; j.onload = () => { sb = supabase.createClient(SYNC_CONFIG.url, SYNC_CONFIG.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "dnd-sync-auth" } }); const go = () => loadTown().catch(e => console.warn("Town not updated:", e.message)); go(); setInterval(() => { if (!paused) go(); }, 5 * 60e3); };
}
if (localStorage.getItem("dnd-sync-auth")) startSync(); $("panel").addEventListener("focusin", startSync);
if (Q.has("settings")) { $("panel").hidden = false; document.body.classList.add("settings"); startSync(); }
if ("serviceWorker" in navigator && location.hostname !== "localhost") navigator.serviceWorker.register("sw.js").catch(() => {});
