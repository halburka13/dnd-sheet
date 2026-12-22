// Time, weather, town data and everything that moves.
// Test with ?hour=22&weather=rain|storm|snow|fog|cloud|clear&status=Done&demo=all&dragon=1&still=1
"use strict";
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const cv = $("c"), c = cv.getContext("2d", { alpha: false });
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
  [-14, [9, 13, 38], [29, 38, 78], [52, 62, 112]], [-7, [24, 30, 74], [92, 76, 122], [84, 84, 142]], [-2, [52, 62, 122], [226, 132, 106], [170, 128, 152]],
  [3, [92, 128, 184], [250, 190, 132], [246, 198, 166]], [12, [92, 156, 216], [206, 226, 236], [255, 246, 230]], [40, [62, 134, 208], [188, 220, 240], [255, 255, 255]]];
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
async function loadWeather() {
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
let real = null; try { real = Q.get("style") === "drawn" ? null : Real.create(); } catch (e) { console.warn("3D is not available, using the drawn version:", e.message); }
let W = 1778, S = 1, scene, day, lit, glow, S0, L, w0, key = "", tintKey = "";
const canvas = () => { const k = document.createElement("canvas"); k.width = cv.width; k.height = cv.height; const g = k.getContext("2d"); g.scale(S, S); return [k, g]; };
function refresh() {
  w0 = weather(); const d = now(), env = { snow: w0.ground, month: d.getMonth() };
  const k = JSON.stringify([innerWidth, innerHeight, devicePixelRatio, town, env]);
  if (k !== key) {
    key = k; tintKey = ""; const q = Math.min(devicePixelRatio || 1, 2560 / innerWidth);
    cv.width = Math.max(1, Math.round(innerWidth * q)); cv.height = Math.max(1, Math.round(innerHeight * q)); S = cv.height / 1000; W = cv.width / S;
    if (!real) { const [a, g] = canvas(); day = a; scene = buildScene(g, W, town, env); } makeClouds();
  }
  S0 = sky(d); L = light(S0.sun.alt);
  const grey = clamp(w0.cloud / 100 * .55 + w0.rain * .3), bright = clamp((S0.sun.alt + 10) / 22);
  const dull = (a, f) => { const m = a[0] * .3 + a[1] * .5 + a[2] * .2; return a.map((v, i) => mix(v, (m * .82 + [0, 3, 9][i]) * (1 - w0.rain * .22), f)); };
  L = [dull(L[0], grey), dull(L[1], grey), dull(L[2], grey * .8)]; L.bright = bright;
  const h = d.getHours() + d.getMinutes() / 60, tk = L.flat().map(v => v | 0) + "|" + Math.floor(h * 6);
  if (real) lightReal(h, env);
  else if (tk !== tintKey) {
    tintKey = tk; let g; [lit, g] = canvas(); const all = () => g.drawImage(day, 0, 0, W, 1000);
    all(); g.globalCompositeOperation = "multiply"; g.fillStyle = rgb(L[2]); g.fillRect(0, 0, W, 1000);
    g.globalCompositeOperation = "source-over"; const hz = g.createLinearGradient(0, 380, 0, 740); hz.addColorStop(0, rgb(L[1], .5)); hz.addColorStop(1, rgb(L[1], 0)); g.fillStyle = hz; g.fillRect(0, 0, W, 760);
    g.globalCompositeOperation = "destination-in"; all();
    // Lamps: people go to bed between 21:00 and 02:00 and get up between 05:00 and 08:00
    [glow, g] = canvas(); const late = h < 12 ? h + 24 : h; scene.on = scene.lights.filter(l => !l.k || (h >= 12 || h < 3 ? late < 21 + l.k * 5 : h > 5 + l.k * 3) || l.k > .93);
    for (const l of scene.on) { const x = l.x + l.w / 2, y = l.y + l.h / 2, R = l.k ? Math.max(12, l.w * 3.3) : Math.min(46, l.w * 6), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, "rgba(255,178,84,.42)"); q.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); g.fillStyle = "#ffd98c"; g.fillRect(l.x, l.y, l.w, l.h); }
  }
  $("tname").textContent = town.name; $("wx").textContent = `${place?.name || "Location not set"}: ${w0.name}${w0.temp == null ? "" : `, ${Math.round(w0.temp)} °C`}`;
}
let clouds = [], stars = [], drops = [];
function makeClouds() {
  const r = rng(5); stars = Array.from({ length: 260 }, () => [r() * W, r() * 620, .5 + r() * 1.3, r() * 7]);
  drops = Array.from({ length: 420 }, () => [r(), r(), .6 + r() * .6]);
  clouds = Array.from({ length: 16 }, (_, i) => { const k = document.createElement("canvas"); k.width = 420; k.height = 170; const g = k.getContext("2d"); for (let j = 0; j < 26; j++) { const x = 80 + r() * 260, y = 112 - r() * 62 * (1 - Math.abs(x - 210) / 190), R = 24 + r() * 32, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, "rgba(255,255,255,.5)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); } return { k, tint: "", x: r() * (W + 700), y: 20 + r() * 330, s: .8 + r() * 1.5, v: .5 + r(), need: i * 6 }; });
}
const orb = b => [W * (.5 + b.ha / Math.PI * .84), 655 - Math.sin(b.alt * Math.PI / 180) * 640];
let flash = 0, nextFlash = 3, last = 0;
function frame(ms) {
  requestAnimationFrame(frame); if (window.wpPause) { if (real?.busy()) { if (real.step()) dirtyMix = true; } else if (real && dirtyMix) draw(ms / 1000, 0); return; } // finish and show the picture even while paused
  if (ms - last < 32) return; /* the Windows app sets wpPause while a window covers the desktop */ const dt = Math.min(.1, (ms - last) / 1000); last = ms; draw(ms / 1000, dt);
}
function draw(t, dt) { c.setTransform(S, 0, 0, S, 0, 0); c.globalAlpha = 1; real ? drawReal(t) : drawFlat(t, dt); drawWeather(t, dt); }
function drawFlat(t, dt) {
  const night = 1 - L.bright, clear = 1 - clamp(w0.cloud / 110), wind = w0.wind || 5;
  let q = c.createLinearGradient(0, 0, 0, 690); q.addColorStop(0, rgb(L[0])); q.addColorStop(1, rgb(L[1])); c.fillStyle = q; c.fillRect(0, 0, W, 1000);
  if (night > .3) { c.fillStyle = "#fff"; for (const s of stars) { c.globalAlpha = (night - .3) * 1.3 * clear * (.55 + .4 * Math.sin(t * 1.3 + s[3])); if (c.globalAlpha > .02) c.fillRect(s[0], s[1], s[2] * 1.5, s[2] * 1.5); } c.globalAlpha = 1; }
  const halo = (x, y, R, col, a) => { const h = c.createRadialGradient(x, y, 0, x, y, R); h.addColorStop(0, rgb(col, a)); h.addColorStop(1, rgb(col, 0)); c.fillStyle = h; c.fillRect(x - R, y - R, 2 * R, 2 * R); };
  const veil = clamp(1.25 - w0.cloud / 95, .06, 1);
  if (S0.moon.alt > -4 && night > .12) {
    const [x, y] = orb(S0.moon), f = S0.phase; c.globalAlpha = night * veil; halo(x, y, 150, [190, 205, 255], .22 * Math.sin(f * Math.PI));
    c.fillStyle = "#f4f0dc"; c.beginPath(); const R = 26, right = f < .5, k = Math.cos(f * 2 * Math.PI); // lit half plus the curved edge between light and dark
    c.arc(x, y, R, -Math.PI / 2, Math.PI / 2, !right); c.ellipse(x, y, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, right ? k > 0 : k < 0); c.fill(); c.globalAlpha = 1;
  }
  if (S0.sun.alt > -5) { const [x, y] = orb(S0.sun), low = clamp(1 - S0.sun.alt / 14); c.globalAlpha = veil; halo(x, y, 330, [255, mix(240, 176, low), mix(200, 100, low)], .55); c.fillStyle = rgb([255, mix(250, 214, low), mix(226, 150, low)]); c.beginPath(); c.arc(x, y, 34, 0, 7); c.fill(); c.globalAlpha = 1; }
  // Clouds
  const cc = [0, 1, 2].map(i => mix(L[1][i], 255, .62 * L.bright * (1 - w0.rain * .55))), tint = rgb(cc.map(v => Math.round(v / 6) * 6));
  for (const k of clouds) { if (k.need > w0.cloud) continue; k.x -= 0; k.x = (k.x + dt * (2 + wind * .35) * k.v) % (W + 1100); if (k.tint !== tint) { k.tint = tint; const g = k.k.getContext("2d"); g.globalCompositeOperation = "source-in"; g.fillStyle = tint; g.fillRect(0, 0, 420, 170); } c.globalAlpha = .88; c.drawImage(k.k, k.x - 1000, k.y - 40, 420 * k.s, 170 * k.s); }
  c.globalAlpha = 1;
  dragon(t); if (L.bright > .6 && !w0.rain && !w0.isSnow) birds(t);
  c.drawImage(lit, 0, 0, W, 1000);
  // Lake: slow ripples, and the moon or sun shining on it
  const wa = scene.water; c.save(); c.clip(scene.lake); c.fillStyle = rgb(L[1].map(v => mix(v, 255, .3)), .45); for (let i = 0; i < 16; i++) { const y = wa.y - wa.ry + i * 4.2, x = wa.x - wa.rx + (i * 97.5 + t * 5) % (wa.rx * 2.1) - 15; c.fillRect(x, y, 20 + 14 * Math.sin(t * .8 + i), 1.5); }
  c.fillStyle = rgb(night > .5 ? [225, 228, 245] : [255, 236, 200], .5 * veil * (S0.sun.alt > 0 || S0.moon.alt > 5 ? 1 : 0)); for (let i = 0; i < 9; i++) { const w = 26 + 14 * Math.sin(t * 1.4 + i * 1.9); c.fillRect(wa.x + 40 - w / 2 + 4 * Math.sin(t + i), wa.y - wa.ry + 4 + i * 6.5, w, 1.8); } c.restore();
  // Lamps, with a slow shared breath and a few that flicker
  const lamp = clamp(night * 1.25 - .1 + (w0.rain + (w0.fog ? .5 : 0)) * .3);
  if (lamp > .01) { c.globalCompositeOperation = "lighter"; c.globalAlpha = lamp * (.93 + .07 * Math.sin(t * 1.7)); c.drawImage(glow, 0, 0, W, 1000); c.fillStyle = "#ff9c3c"; for (const l of scene.on) { if (l.k > .3) continue; c.globalAlpha = lamp * .22 * (1 + Math.sin(t * 6 + l.p) * Math.sin(t * 2.3 + l.p * 3)); c.fillRect(l.x - 1, l.y - 1, l.w + 2, l.h + 2); } c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; }
  for (const b of scene.beacons) { const y = b.y + 5 * Math.sin(t); c.globalCompositeOperation = "lighter"; halo(b.x, y, 62 + 6 * Math.sin(t * 2), [140, 110, 255], .3 + night * .35); c.globalCompositeOperation = "source-over"; c.fillStyle = "#cbbcff"; c.beginPath(); c.moveTo(b.x, y - 13); c.lineTo(b.x + 7, y); c.lineTo(b.x, y + 13); c.lineTo(b.x - 7, y); c.fill(); }
  // Chimney smoke
  const sm = L[2].map(v => v * .86 + 12); for (const s of scene.smokes) for (let i = 0; i < 6; i++) { const a = (t * .13 + s.p + i / 6) % 1; c.fillStyle = rgb(sm, .3 * (1 - a) * Math.min(1, a * 8)); c.beginPath(); c.arc(s.x + a * a * (12 + wind * 2.4) + 3 * Math.sin(t + i * 2 + s.p), s.y - a * 62, 3 + a * 10, 0, 7); c.fill(); }
}
function drawWeather(t, dt) {
  const wind = w0.wind || 5;
  if (w0.fog || w0.rain > .5) for (let i = 0; i < 5; i++) { const y = 610 + i * 72, x = Math.sin(t * .03 + i * 2) * 200, a = (w0.fog ? .36 : .1) * (real ? .45 : 1), h = c.createLinearGradient(0, y - 90, 0, y + 90); h.addColorStop(0, rgb(L[1], 0)); h.addColorStop(.5, rgb(L[1].map(v => mix(v, 215, .25 * L.bright)), a * (.8 + .2 * Math.sin(x / 60)))); h.addColorStop(1, rgb(L[1], 0)); c.fillStyle = h; c.fillRect(0, y - 90, W, 180); }
  if (w0.isSnow) { c.fillStyle = rgb([mix(170, 255, L.bright), mix(180, 255, L.bright), mix(215, 255, L.bright)], .9); c.beginPath(); for (const d of drops) { const y = (d[1] + t * .055 * d[2]) % 1 * 1020, x = ((d[0] * W + Math.sin(t * .7 + d[1] * 40) * 18 + t * wind * 1.5) % W + W) % W; c.moveTo(x + 3, y); c.arc(x, y, (1.2 + d[2] * 1.6) * (real ? .62 : 1), 0, 7); } c.fill(); }
  else if (w0.rain) { const n = drops.length * w0.rain, sl = 4 + wind * .5; c.strokeStyle = rgb([mix(130, 215, L.bright), mix(150, 228, L.bright), mix(200, 245, L.bright)], .42); c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < n; i++) { const d = drops[i], a = (d[1] + t * 1.05 * d[2]) % 1, y = a * 1060 - 30, x = (d[0] * (W + 200) + a * sl * 34) % (W + 200) - 100; c.moveTo(x, y); c.lineTo(x + sl * .8, y + 25 * d[2]); } c.stroke(); }
  if (w0.storm) { if (t > nextFlash) { flash = .42; nextFlash = t + 14 + Math.random() * 40; } if (flash > .01) { c.fillStyle = `rgba(215,222,255,${flash})`; c.fillRect(0, 0, W, 1000); flash *= Math.pow(.02, dt); } }
}
function birds(t) { c.strokeStyle = rgb(L[0].map(v => v * .4), .7); c.lineWidth = 2; const u = t % 95 / 40; if (u > 1) return; for (let i = 0; i < 7; i++) { const x = W * (1.1 - u * 1.25) + Math.abs(i - 3) * 22, y = 300 + (i - 3) * 13 + 20 * Math.sin(u * 7), f = 6 * Math.sin(t * 7 + i); c.beginPath(); c.moveTo(x - 9, y - f); c.quadraticCurveTo(x - 3, y - 3, x, y); c.quadraticCurveTo(x + 3, y - 3, x + 9, y - f); c.stroke(); } }
function dragon(t) { // crosses the sky about every four minutes
  const u = Q.has("dragon") ? (t % 30) / 30 : (t % 240 - 60) / 34; if (u < 0 || u > 1) return;
  const x = -120 + u * (W + 240), y = 250 + 60 * Math.sin(u * 6), f = Math.sin(t * 3.2); c.save(); c.translate(x, y); c.rotate(Math.cos(u * 6) * .14); c.fillStyle = rgb(L[0].map(v => v * .3)); c.beginPath();
  c.moveTo(62, -12); c.lineTo(44, -17); c.quadraticCurveTo(28, -6, 12, -8); c.quadraticCurveTo(-22, -10, -78, 8); c.lineTo(-92, 2); c.lineTo(-88, 16); c.lineTo(-74, 13); c.quadraticCurveTo(-16, 12, 14, 6); c.quadraticCurveTo(34, 4, 46, -8); c.closePath(); c.fill();
  for (const [o, k] of [[6, 1], [-4, .8]]) { c.beginPath(); c.moveTo(o + 12, -4); c.lineTo(o + 2, -58 * f * k - 10); c.lineTo(o - 46, -44 * f * k); c.quadraticCurveTo(o - 34, -18 * f, o - 27, -20 * f * k); c.quadraticCurveTo(o - 20, -6 * f, o - 14, 2); c.closePath(); c.fill(); } c.restore();
}

/* ---------- The realistic version (real.js) ---------- */
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), times = (a, k) => a.map(v => v * k);
let mixing = null, skyArgs = {}, land3d = null, dirtyMix = true, skyCv = null, tick = 0;
// We look north: the sun rises on the left, passes behind our left shoulder at noon (so shadows give depth) and sets on the right
function sunDir(b) { const u = Math.pow((clamp(b.ha / (b.set || 1), -1, 1) + 1) / 2, 1.35), p = -(17 + 326 * u) * Math.PI / 180, a = b.alt * Math.PI / 180; return [Math.sin(p) * Math.cos(a), Math.sin(a), -Math.cos(p) * Math.cos(a)]; }
function lightReal(h, e) {
  if (real.lost()) { if (Date.now() - store.get("lost", 0) > 60e3) { store.set("lost", Date.now()); location.reload(); } return; }
  const env = { snow: e.snow ? 1 : 0, bare: 0, autumn: 0, dry: 0 };
  if (real.setScene(town, env, cv.width, cv.height)) {
    land3d = null; const at = p => { const q = real.project(p); return { x: q[0] * W, y: q[1] * 1000, s: q[2] }; }, ring = real.shore(), lake = new Path2D(); ring.forEach(q => lake.lineTo(q[0] * W, q[1] * 1000)); lake.closePath();
    const xs = ring.map(q => q[0] * W), ys = ring.map(q => q[1] * 1000), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    scene = { on: [], lights: [], lake, water: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 }, smokes: real.info.smokes.map(s => ({ ...at(s.p), p: s.t })), beacons: real.info.beacons.map(b => at(b.p)), falls: real.info.falls.map(f => ({ ...at(f.p), h: f.h, w: f.w })), glints: real.info.glints.map(g => ({ ...at(g.p), c: g.c })), lamps: real.info.lamps.map(l => ({ ...at(l.p), l, p: l.p[0] * 7 })) };
  }
  const alt = S0.sun.alt, cloud = w0.cloud / 100, open = (1 - ramp(.35, .98, cloud) * .9) * (1 - w0.rain * .75) * (w0.fog ? .25 : 1), moonUp = S0.moon.alt > 2, bySun = alt > -3 || !moonUp;
  const late = h < 12 ? h + 24 : h, step5 = v => Math.round(clamp(v) * 20) / 20, on = h >= 12 || h < 3 ? [step5((late - 21) / 5), 1] : [0, h < 5 ? -1 : step5((h - 5) / 3)];
  const side = S0.moon.ha < 0 ? -1 : 1, ma = Math.max(12, S0.moon.alt) * Math.PI / 180, dir = bySun ? sunDir({ ...S0.sun, alt: Math.max(alt, 1.2) }) : [side * .85 * Math.cos(ma), Math.sin(ma), .52 * Math.cos(ma)];
  real.setLight(dir, on);
  const w = Math.sqrt(clamp(alt / 28)), sunC = bySun ? times([1, mix(.45, .93, w), mix(.17, .8, w)], mix(2.6, 1.5, ramp(6, 24, alt)) * ramp(-1.8, 9, alt) * open) : times([.42, .56, 1], .34 * open * Math.sin(S0.phase * Math.PI) * ramp(-3, -9, alt));
  const dusk = mix3([.04, .06, .16], [.2, .18, .27], ramp(-13, -1, alt)), dayC = mix3([.24, .31, .52], [.42, .47, .58], ramp(.3, .9, cloud)), skyC = times(mix3(dusk, dayC, ramp(-3, 15, alt)), (1 - w0.rain * .35) * (w0.fog ? 1.1 : 1));
  // Storybook sky: richer blue overhead, and a horizon that turns peach by day and rose or violet at dusk
  const night = 1 - L.bright, low = ramp(-12, -1, alt) * ramp(20, 5, alt) * (1 - cloud * .55) * (w0.fog ? .35 : 1), rich = (a, k) => { const m = (a[0] + a[1] + a[2]) / 3; return a.map(v => clamp(m + (v - m) * k)); };
  const hor = mix3(mix3(rich(L[1].map(v => v / 255), 1.25), [.99, .87, .8], .4 * L.bright * (1 - cloud * .6)), [1, .55, .6], low * .55), topC = mix3(rich(L[0].map(v => v / 255), 1.45), [.36, .22, .62], low * .55);
  mixing = { cSky: skyC, cSun: sunC, cFog: mix3(hor, times([.74, .72, .92], .35 + .65 * L.bright), w0.fog ? .7 * L.bright : 0), cSkyR: hor.map(v => Math.pow(v, 2.2) * .95), uLampI: clamp(night * 1.25 - .1 + (w0.rain + (w0.fog ? .5 : 0)) * .3) * .85, uFog: w0.fog ? 5.5 : .6 + w0.rain * 1.4 + (w0.isSnow ? 1.6 : 0) + cloud * .2, uMist: w0.fog ? .95 : .03 + .32 * ramp(12, 2, alt) * ramp(-8, 0, alt) + w0.rain * .15, uExp: mix(1.5, 1.02, L.bright), uSatu: mix(1.1, 1.04, cloud) };
  dirtyMix = true;
  const moonY = .69 + .235 * clamp(Math.sin(S0.moon.alt * Math.PI / 180) / .9), veil = clamp(1.3 - cloud, .12, 1);
  skyArgs = { cTop: topC, cHor: hor, cSunC: times([1, mix(.55, .95, w), mix(.24, .85, w)], ramp(-9, 1, alt) * mix(1, .25, cloud)), uSun: sunDir(S0.sun), uMoon: [(.5 + clamp(S0.moon.ha / Math.PI, -.5, .5) * .8) * W / 1000, moonY, S0.moon.alt > -2 ? veil : 0], uCloud: cloud, uDark: clamp(w0.rain * .9 + (cloud > .85 ? .25 : 0)), uNight: ramp(2, -9, alt), uPhase: S0.phase, uWind: w0.wind || 5 };
}
function drawReal(t) {
  if (!mixing) return; const night = 1 - L.bright, wind = w0.wind || 5;
  if (real.step()) dirtyMix = true;
  if (dirtyMix) { const m = real.mixDown(mixing); if (m) { if (!land3d || land3d.width !== cv.width || land3d.height !== cv.height) { land3d = document.createElement("canvas"); land3d.width = cv.width; land3d.height = cv.height; } const g = land3d.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(m, 0, 0); dirtyMix = false; } }
  if (!skyCv || tick++ % 2 === 0) skyCv = real.sky({ ...skyArgs, uT: t }); // clouds move slowly, so half the frames are enough
  c.drawImage(skyCv, 0, 0, W, 1000); c.save(); c.globalAlpha = .85; c.translate(W * .1, 20); c.scale(.62, .62); dragon(t); c.restore(); if (L.bright > .6 && !w0.rain && !w0.isSnow) { c.save(); c.translate(0, 30); c.scale(.7, .7); birds(t); c.restore(); }
  if (!land3d) return; c.drawImage(land3d, 0, 0, W, 1000);
  // Moving glints on the lake
  const wa = scene.water, hi = L[1].map(v => mix(v, 255, .35)); c.save(); c.clip(scene.lake); c.lineCap = "round"; for (let i = 0; i < 34; i++) { const y = wa.y - wa.ry + (i * .618 % 1) * wa.ry * 2, x = wa.x - wa.rx + ((i * 97.5 + t * (2 + wind * .25)) % (wa.rx * 2)), a = Math.sin(t * .9 + i * 2.4); if (a <= 0) continue; c.strokeStyle = rgb(hi, .2 * a); c.lineWidth = .9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 7 + 9 * a, y); c.stroke(); } c.restore();
  // Lamps breathe a little; a few flicker
  const glowA = mixing.uLampI; c.globalCompositeOperation = "lighter"; if (glowA > .05) for (const q of scene.lamps) { if (!real.lit(q.l) || q.l.k > .22 || q.l.power < 0) continue; const R = 2.6 * q.s, a = glowA * .3 * clamp(.5 + .5 * Math.sin(t * 5 + q.p) * Math.sin(t * 2.1 + q.p * 3)); soft(q.x, q.y, R, [255, 150, 60], a); }
  for (const b of scene.beacons) { const y = b.y + 2.5 * Math.sin(t); soft(b.x, y, 34 + 4 * Math.sin(t * 2), [130, 100, 255], .28 + night * .4); soft(b.x, y, 7, [225, 215, 255], .95); } c.globalCompositeOperation = "source-over";
  // Magic: falling water, glinting crystals, fireflies by night and drifting motes by day
  for (const f of scene.falls) for (let i = 0; i < 12; i++) { const a = (t * .22 + i / 12) % 1, H = f.h * f.s; soft(f.x + Math.sin(i * 5 + t) * f.w * f.s * .5, f.y + a * H * 1.12, f.w * f.s * (.7 + a * 1.9), [225, 242, 255], (.12 + .3 * a) * (1 - a * a) * mix(.35, 1, L.bright) * 1.3); }
  c.globalCompositeOperation = "lighter"; for (const [i, g] of scene.glints.entries()) { const p = .5 + .5 * Math.sin(t * .9 + i * 2.1); soft(g.x, g.y, 11 * g.s, g.c, (.05 + night * .22) * (.6 + .4 * p)); const a = (t * .16 + i * .37) % 1; soft(g.x + Math.sin(i * 7 + t * .5) * 9, g.y - a * 34, 2.4, g.c, .75 * Math.sin(a * Math.PI)); }
  for (let i = 0; i < 60; i++) { const x = (i * 137.5 + 30 * Math.sin(t * .21 + i) + t * 1.6) % W, y = 560 + (i * 61.8) % 420 + 16 * Math.sin(t * .33 + i * 1.7), a = Math.max(0, Math.sin(t * .8 + i * 2.7)); soft(x, y, 3 + i % 3, night > .5 ? [190, 255, 130] : [255, 240, 190], a * (night > .5 ? .8 : .3) * (1 - w0.rain)); } c.globalCompositeOperation = "source-over";
  // Chimney smoke: soft puffs that widen and drift with the wind
  const sm = L[2].map(v => v * .8 + 22 * L.bright + 6); for (const s of scene.smokes) for (let i = 0; i < 7; i++) { const a = (t * .07 + s.p + i / 7) % 1; soft(s.x + a * a * (8 + wind * 1.7) + 1 * Math.sin(t * .8 + i * 2 + s.p), s.y - a * 30, 1 + a * 6, sm, .2 * (1 - a) * Math.min(1, a * 9)); }
}
const puffs = new Map(); // one small blurred dot per colour, reused
function soft(x, y, R, col, a) { const k = col.map(v => Math.round(v / 8) * 8).join(); let p = puffs.get(k); if (!p) { if (puffs.size > 40) puffs.clear(); p = document.createElement("canvas"); p.width = p.height = 64; const g = p.getContext("2d"), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${k},1)`); q.addColorStop(.4, `rgba(${k},.42)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); puffs.set(k, p); } c.globalAlpha = clamp(a); c.drawImage(p, x - R, y - R, 2 * R, 2 * R); c.globalAlpha = 1; }

/* ---------- Settings ---------- */
let sleep; addEventListener("pointermove", () => { document.body.classList.add("awake"); clearTimeout(sleep); sleep = setTimeout(() => document.body.classList.remove("awake"), 2500); });
$("gear").onclick = () => { $("panel").hidden = !$("panel").hidden; };
addEventListener("keydown", e => { if (e.key === "Escape") $("panel").hidden = true; });
$("cityf").onsubmit = async e => { e.preventDefault(); $("citymsg").textContent = "Looking…"; try { await findCity($("city").value.trim()); await loadWeather(); $("citymsg").textContent = "Now showing " + place.name + "."; } catch (x) { $("citymsg").textContent = x.message; } };
$("login").onsubmit = async e => { e.preventDefault(); if (!sb) { $("syncmsg").textContent = "Sync is not available."; return; } $("syncmsg").textContent = "Signing in…"; const { error } = await sb.auth.signInWithPassword({ email: $("email").value, password: $("pw").value }); $("pw").value = ""; if (error) $("syncmsg").textContent = error.message; else loadTown(); };
$("out").onclick = async () => { await sb.auth.signOut({ scope: "local" }); $("syncmsg").textContent = "Signed out. The last known buildings stay on screen."; loadTown(); };
$("pick").onchange = () => { store.set("pick", $("pick").value); useTown(); };

/* ---------- Start ---------- */
refresh(); addEventListener("resize", refresh); setInterval(refresh, 30e3);
if (Q.has("still")) { while (real?.busy()) real.step(true); draw(+Q.get("still") || 12, .03); } else requestAnimationFrame(frame);
loadWeather(); setInterval(loadWeather, 15 * 60e3);
// Same sign-in as the character and town apps
if (window.supabase && window.SYNC_CONFIG && !testTown) { sb = supabase.createClient(SYNC_CONFIG.url, SYNC_CONFIG.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "dnd-sync-auth" } }); const go = () => loadTown().catch(e => console.warn("Town not updated:", e.message)); go(); setInterval(go, 5 * 60e3); }
if ("serviceWorker" in navigator && location.hostname !== "localhost") navigator.serviceWorker.register("sw.js").catch(() => {});
