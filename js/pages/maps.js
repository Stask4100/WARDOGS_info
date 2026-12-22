// =====================================================================
// СТОРІНКА: карти (maps.html) — інтерактивна карта з рельєфом і лінійкою
// Опис карт: js/data/maps.js. Геодані (будівлі, бази, зони, висоти): js/data/geo.js
// Ігрова карта: тайли maps/tiles/<key>/{z}/{x}/{y}.webp (з відкритого архіву github.com/warpuppies/wardogs-data)
// Для карти без тайлів можна покласти свій скріншот maps/<key>.jpg або .png
// Одиниці карти: 1 = 100 м, X — зі заходу на схід, Y — з півдня на північ.
// =====================================================================
(function () {
  const { $, esc } = WD;
  const MAPS = WD.data.maps, GEO = WD.data.geo || {};
  const FCOL = { Valkyra: "#6cc4ff", Manticore: "#8fd16a", Lonestar: "#ffcf5a" };
  const MARK = {
    veh:   ["Т", "Продаж техніки", "#e8e6e0"],
    gar:   ["Г", "Гараж", "#e8e6e0"],
    eq:    ["С", "Спорядження", "#e8e6e0"],
    fuel:  ["П", "Заправка", "#ffb347"],
    board: ["Д", "Дошка розгортання", "#c9cbb4"]
  };
  // Шари: [id, назва, увімкнено за замовчуванням]
  const LAYERS = [["relief", "Ігрова карта", 1], ["grid", "Сітка 1 км", 1], ["zones", "Control Zone", 1], ["bases", "Штаби фракцій", 1],
    ["towers", "Вежі", 1], ["spawns", "Додаткові точки спавну", 0], ["fuel", "Заправки", 0], ["vendors", "Вендори й гаражі", 0], ["buildings", "Контури будівель", 0]];
  // Головний штаб кожної фракції (за qrts.ru); решта точок спавну фракції — окремий шар
  const HQ = {
    bakurani:  { Valkyra: [118.37, 70.49], Manticore: [39.68, 77.48], Lonestar: [87.06, 32.72] },
    ozeti:     { Valkyra: [137.88, 67.26], Manticore: [68.42, 87.86], Lonestar: [83.68, 31.04] },
    zestafona: { Valkyra: [38.90, 124.86], Manticore: [105.05, 115.29], Lonestar: [68.24, 66.32] }
  };
  let hq = [], spawns = [];
  const HINTS = {
    pan: "Тягни карту мишкою, колесо — зум. На телефоні — одним пальцем тягнути, двома зумити.",
    ruler: "Клікай точки маршруту — побачиш довжину кожного відрізка, загальну і профіль висот під картою. Esc — скинути.",
    circle: "Клікни, де стоїш, — намалюю коло вибраного радіуса (наприклад, дальність 100% урону зброї).",
    mark: "Вибери тип мітки в панелі й клікни на карту. Мітки зберігаються в браузері; «Поділитися» дає посилання для друга.",
    art: "Перший клік — де стоїть міномет або SPH-2, далі клікай цілі. Точки можна перетягувати, правий клік прибирає останню ціль."
  };

  const cv = $("mapCanvas"), ctx = cv.getContext("2d");
  let current = 0, tool = "pan", img = null, W = 0, H = 0, dpr = 1, SIZE = 163.84, geo = null, heights = null;
  let view = { s: 1, ox: 0, oy: 0 };
  let ruler = [], circles = [], marks = [], cursor = null;
  // Артилерія: гармата, цілі, зброя (зберігається окремо для кожної карти)
  const ART = WD.data.artillery || {};
  let art = { w: "mortar", gun: null, targets: [] };
  // Типи міток: [назва, колір, літера]
  const MTYPES = { point: ["Точка", "#ff5a8a", "•"], target: ["Ціль", "#ff3b30", "Ц"], enemy: ["Ворог", "#ff9500", "В"], fob: ["FOB", "#34c759", "F"], rally: ["Збір", "#5ac8fa", "З"], vehicle: ["Техніка", "#ffd60a", "Т"] };
  const layer = {};
  LAYERS.forEach(([id, , on]) => layer[id] = !!on);

  // ---------- координати ----------
  const toScreen = (x, y) => [x * view.s + view.ox, (SIZE - y) * view.s + view.oy];
  const toWorld = (px, py) => [(px - view.ox) / view.s, SIZE - (py - view.oy) / view.s];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 100;
  const fmtM = m => m >= 1000 ? (m / 1000).toFixed(2).replace(".", ",") + " км" : Math.round(m) + " м";
  const square = (x, y) => {
    const cell = SIZE / 16, c = Math.floor(x / cell), r = Math.floor(y / cell);
    return c < 0 || c > 15 || r < 0 || r > 15 ? "за межами" : String.fromCharCode(65 + c) + (r + 1);
  };
  // Азимут від a до b: 0° — північ, за годинниковою стрілкою
  const azimuth = (a, b) => (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360;
  // Кут у мілах з таблиці стрільби (лінійна інтерполяція), або null поза дальністю
  function milFor(wid, arc, d) {
    const w = ART[wid]; if (!w || d < w.min || d > w.max) return null;
    const rows = w.arcs[arc]; if (!rows) return null;
    for (let i = 1; i < rows.length; i++) {
      const [r1, m1] = rows[i - 1], [r2, m2] = rows[i];
      if ((d >= Math.min(r1, r2) && d <= Math.max(r1, r2)) && r1 !== r2) return Math.round(m1 + (d - r1) * (m2 - m1) / (r2 - r1));
    }
    return null;
  }

  // Висота в точці (білінійно по сітці 256×256), метри
  function heightAt(x, y) {
    if (!heights) return null;
    const n = 256, fx = x / SIZE * (n - 1), fy = (SIZE - y) / SIZE * (n - 1);
    if (fx < 0 || fy < 0 || fx > n - 1 || fy > n - 1) return null;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(n - 1, x0 + 1), y1 = Math.min(n - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    const h = (cx, cy) => heights[cy * n + cx];
    // від найнижчої точки карти, бо абсолютні висоти в грі відʼємні
    return (h(x0, y0) * (1 - tx) + h(x1, y0) * tx) * (1 - ty) + (h(x0, y1) * (1 - tx) + h(x1, y1) * tx) * ty - geo.zmin;
  }
  function decodeHeights(b64) {
    const bin = atob(b64), buf = new ArrayBuffer(bin.length), u8 = new Uint8Array(buf);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Int16Array(buf);
  }

  // ---------- панель шарів і радіусів ----------
  $("mLayers").innerHTML = LAYERS.map(([id, name]) => `<label class="chk"><input type="checkbox" data-l="${id}"${layer[id] ? " checked" : ""}> ${name}</label>`).join("");
  $("mLegend").innerHTML = `<span><i style="background:#6cc4ff"></i>Valkyra</span><span><i style="background:#8fd16a"></i>Manticore</span><span><i style="background:#ffcf5a"></i>Lonestar</span><span><i class="dia"></i>Вежа</span>` +
    Object.values(MARK).map(([l, n, c]) => `<span><b style="color:${c}">${l}</b>${n}</span>`).join("");
  // колір і затемнення карти (запамʼятовується)
  try { const t = JSON.parse(localStorage.getItem("wardogs-map-tint") || "null"); if (t) { $("mSat").value = t[0]; $("mDark").value = t[1]; } } catch (e) {}
  function tintLabels() {
    const v = +$("mSat").value;
    $("mSatOut").textContent = v <= 20 ? "сіра, як у грі" : v >= 95 ? "повний колір" : v + "%";
    $("mDarkOut").textContent = $("mDark").value + "%";
  }
  ["mSat", "mDark"].forEach(id => $(id).addEventListener("input", () => {
    tintLabels(); draw();
    try { localStorage.setItem("wardogs-map-tint", JSON.stringify([$("mSat").value, $("mDark").value])); } catch (e) {}
  }));
  tintLabels();
  $("mLayers").addEventListener("change", e => { const l = e.target.dataset.l; if (l) { layer[l] = e.target.checked; draw(); } });
  $("mRadius").innerHTML =
    `<optgroup label="Відстань">${[300, 500, 1000, 2000].map(r => `<option value="${r}">${fmtM(r)}</option>`).join("")}</optgroup>` +
    `<optgroup label="100% урону зброї">${WD.guns.filter(w => w.f >= 100).map(w => `<option value="${w.f}">${esc(w.n)} — ${w.f} м</option>`).join("")}</optgroup>`;
  $("mapTabs").innerHTML = MAPS.map((m, i) => `<button type="button" data-i="${i}">${esc(m.n)}</button>`).join("");

  function fit() {
    // на широкому екрані — між панеллю інструментів зліва і панеллю шарів справа
    const left = W > 900 ? 100 : 0, right = W > 900 ? 310 : 0, top = W > 700 ? 56 : 60, bottom = W > 700 ? 10 : 150;
    const aw = W - left - right, ah = H - top - bottom;
    view.s = Math.min(aw, ah) / SIZE * .98;
    view.ox = left + (aw - SIZE * view.s) / 2;
    view.oy = top + (ah - SIZE * view.s) / 2;
  }

  // ---------- тайли ігрової карти ----------
  const tileCache = new Map();
  let redrawQueued = false;
  const queueDraw = () => { if (!redrawQueued) { redrawQueued = true; requestAnimationFrame(() => { redrawQueued = false; draw(); }); } };
  function tile(key, z, x, y) {
    const id = `${key}/${z}/${x}/${y}`;
    let t = tileCache.get(id);
    if (!t) {
      t = new Image();
      t.onload = queueDraw;
      t.onerror = () => { t.failed = true; };
      t.src = `maps/tiles/${id}.webp`;
      tileCache.set(id, t);
    }
    return t.complete && t.naturalWidth && !t.failed ? t : null;
  }
  // Малює видимі тайли рівня z (і грубіші рівні як підкладку, поки вантажиться)
  function drawTiles() {
    const T = geo.tiles, key = MAPS[current].key;
    const pxPerTile0 = T.span * view.s * dpr;                     // розмір усієї карти в пікселях екрана
    const zWant = Math.max(0, Math.min(T.maxZoom, Math.ceil(Math.log2(pxPerTile0 / T.size))));
    const levels = [0, Math.max(0, zWant - 2), zWant].filter((v, i, a) => a.indexOf(v) === i);
    for (const z of levels) {
      const n = 2 ** z, span = T.span / n;
      // видимі індекси тайлів
      const [wx0, wy0] = toWorld(0, 0), [wx1, wy1] = toWorld(W, H);
      const ix0 = Math.max(0, Math.floor((wx0 - T.x0) / span)), ix1 = Math.min(n - 1, Math.floor((wx1 - T.x0) / span));
      const iy0 = Math.max(0, Math.floor((T.top - wy0) / span)), iy1 = Math.min(n - 1, Math.floor((T.top - wy1) / span));
      if (ix1 < ix0 || iy1 < iy0 || (ix1 - ix0 + 1) * (iy1 - iy0 + 1) > 400) continue;
      for (let ix = ix0; ix <= ix1; ix++) for (let iy = iy0; iy <= iy1; iy++) {
        const im = tile(key, z, ix, iy);
        if (!im) continue;
        const [sx, sy] = toScreen(T.x0 + ix * span, T.top - iy * span), sz = span * view.s;
        ctx.drawImage(im, Math.floor(sx), Math.floor(sy), Math.ceil(sz) + 1, Math.ceil(sz) + 1);
      }
    }
  }

  // Своя картинка (для карт без тайлів): maps/<key>.jpg або .png
  function loadImage(key) {
    img = null;
    const ext = ["jpg", "png"];
    const next = i => {
      if (i >= ext.length) {
        $("mapImgNote").textContent = geo ? "" : "Для цієї карти ще немає відкритих даних рельєфу, тому видно тільки сітку. Можна покласти свій скріншот карти в папку maps/ (інструкція в maps/README.txt).";
        draw(); return;
      }
      const im = new Image();
      im.onload = () => { if (MAPS[current].key === key) { img = im; draw(); } };
      im.onerror = () => next(i + 1);
      im.src = `maps/${key}.${ext[i]}`;
    };
    next(0);
  }

  function selectMap(i) {
    current = i;
    const m = MAPS[i];
    geo = GEO[m.key] || null;
    SIZE = geo ? geo.size : 163.84;
    heights = geo ? decodeHeights(geo.heights) : null;
    hq = []; spawns = [];
    if (geo) {
      const ref = HQ[m.key] || {};
      for (const f of ["Valkyra", "Manticore", "Lonestar"]) {
        const list = geo.bases.filter(b => b[0] === f);
        if (!list.length) continue;
        const r = ref[f], best = r ? list.reduce((a, b) => Math.hypot(b[1] - r[0], b[2] - r[1]) < Math.hypot(a[1] - r[0], a[2] - r[1]) ? b : a) : list[0];
        hq.push(best); list.filter(b => b !== best).forEach(b => spawns.push(b));
      }
    }
    $("mapTabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
    ruler = []; circles = [];
    try { marks = JSON.parse(localStorage.getItem("wardogs-marks-" + m.key) || "[]"); } catch (e) { marks = []; }
    try { art = Object.assign({ w: "mortar", gun: null, targets: [] }, JSON.parse(localStorage.getItem("wardogs-art-" + m.key) || "{}")); } catch (e) { art = { w: "mortar", gun: null, targets: [] }; }
    try { localStorage.setItem("wardogs-map-last", m.key); } catch (e) {}
    $("mapImgNote").textContent = geo ? `Ігрова тактична карта, будівлі, бази, вендори й місця Control Zone — з відкритого архіву даних гри (збірка 26615518, github.com/warpuppies/wardogs-data). Зображення карти © BULKHEAD. Перепад висот ${Math.round(geo.zmax - geo.zmin)} м; висота під курсором рахується від найнижчої точки карти.` : "";
    img = null;
    if (!(geo && geo.tiles)) loadImage(m.key);
    fit(); draw(); drawMarks(); drawInfo(); drawProfile(); drawArt();
  }

  // ---------- малювання ----------
  function draw() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#161d13"; ctx.fillRect(0, 0, W, H);
    const [x0, y0] = toScreen(0, SIZE), side = SIZE * view.s;
    ctx.fillStyle = "#24301f"; ctx.fillRect(x0, y0, side, side);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, side, side); ctx.clip(); // тайли трохи ширші за карту — обрізаю по її краю
    if (layer.relief && geo && geo.tiles) { ctx.imageSmoothingQuality = "high"; drawTiles(); }
    else if (img && layer.relief) { ctx.imageSmoothingQuality = "high"; ctx.drawImage(img, x0, y0, side, side); }
    if (layer.relief && (img || (geo && geo.tiles))) {
      // знебарвлення (як сіра карта в грі) і затемнення
      const gray = 1 - $("mSat").value / 100, dark = $("mDark").value / 100;
      if (gray > 0) { ctx.globalCompositeOperation = "saturation"; ctx.globalAlpha = gray; ctx.fillStyle = "#808080"; ctx.fillRect(x0, y0, side, side); }
      if (dark > 0) { ctx.globalCompositeOperation = "multiply"; ctx.globalAlpha = dark; ctx.fillStyle = "#000"; ctx.fillRect(x0, y0, side, side); }
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.strokeStyle = "#8f9580"; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y0, side, side);

    if (layer.grid) {
      const cell = SIZE / 16;
      ctx.strokeStyle = layer.relief && (img || (geo && geo.tiles)) ? "rgba(20,20,16,.45)" : "rgba(236,230,210,.18)"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 16; i++) {
        const p = i * cell * view.s;
        ctx.moveTo(x0 + p, y0); ctx.lineTo(x0 + p, y0 + side);
        ctx.moveTo(x0, y0 + p); ctx.lineTo(x0 + side, y0 + p);
      }
      ctx.stroke();
      const ly = Math.max(10, Math.min(H - 10, y0 + 10)), lx = Math.max(12, Math.min(W - 12, x0 + 12));
      for (let i = 0; i < 16; i++) {
        const c = x0 + (i + .5) * cell * view.s, r = y0 + (15 - i + .5) * cell * view.s;
        if (c > 10 && c < W - 10) label(String.fromCharCode(65 + i), c, ly);
        if (r > ly + 18 && r < H - 10) label(String(i + 1), lx, r);
      }
    }

    // будівлі (видно, коли наближено)
    if (geo && layer.buildings && view.s > 4) {
      ctx.fillStyle = "rgba(255,90,138,.18)"; ctx.strokeStyle = "rgba(255,90,138,.9)"; ctx.lineWidth = 1.5;
      geo.buildings.forEach(b => {
        ctx.beginPath();
        for (let i = 0; i < b.length; i += 2) { const [sx, sy] = toScreen(b[i], b[i + 1]); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
    } else if (geo && layer.buildings) { // далеко: крапки
      ctx.fillStyle = "rgba(255,90,138,.9)";
      geo.buildings.forEach(b => { const [sx, sy] = toScreen(b[0], b[1]); ctx.fillRect(sx - 1, sy - 1, 2, 2); });
    }

    // місця Control Zone
    const activeZones = geo ? geo.zones.filter(z => z[1] > 0) : [];
    if (geo && layer.zones) activeZones.forEach(([name, weight, x, y, r, hr], zi) => {
      const [sx, sy] = toScreen(x, y);
      ctx.setLineDash(weight ? [] : [6, 6]);
      ctx.strokeStyle = weight ? "rgba(255,90,60,.95)" : "rgba(255,90,60,.5)"; ctx.lineWidth = 2;
      ctx.fillStyle = "rgba(255,90,60,.07)";
      ctx.beginPath(); ctx.arc(sx, sy, r * view.s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      if (view.s > 6) { ctx.beginPath(); ctx.arc(sx, sy, hr * view.s, 0, Math.PI * 2); ctx.stroke(); }
      if (view.s > 14) { // підписи розкладаю по верхній дузі, щоб не накладались
        const ang = -Math.PI / 2 + (zi - (activeZones.length - 1) / 2) * .55;
        label(name, sx + Math.cos(ang) * r * view.s, sy + Math.sin(ang) * r * view.s - 12, "#ff9a85");
      }
    });

    if (geo && layer.zones && view.s <= 14 && activeZones.length) {
      const z = activeZones[0], [sx, sy] = toScreen(z[2], z[3]);
      label(`Control Zone · ${activeZones.length} можливі місця`, sx, sy - (z[4] + 1.5) * view.s - 10, "#ff9a85");
    }

    // кола дальності
    circles.forEach(c => {
      const [sx, sy] = toScreen(c.x, c.y), r = c.r / 100 * view.s;
      ctx.strokeStyle = "#6cc4ff"; ctx.fillStyle = "rgba(108,196,255,.1)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      dot(sx, sy, "#6cc4ff", 4);
      label(fmtM(c.r), sx, sy - r - 10, "#6cc4ff");
    });

    // вендори, гаражі, заправки
    if (geo) geo.marks.forEach(([k, x, y]) => {
      if (k === "fuel" ? !layer.fuel : !layer.vendors) return;
      if (view.s < 3) return;
      const [sx, sy] = toScreen(x, y), [l, , c] = MARK[k];
      ctx.fillStyle = "rgba(22,29,19,.85)"; ctx.fillRect(sx - 8, sy - 8, 16, 16);
      ctx.fillStyle = c; ctx.font = "700 11px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(l, sx, sy + .5);
    });

    // вежі
    if (layer.towers) MAPS[current].points.forEach(([, name, x, y]) => {
      const [sx, sy] = toScreen(x, y);
      ctx.fillStyle = "#ff7a3d"; ctx.strokeStyle = "#161d13"; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 7, sy); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 7, sy); ctx.closePath(); ctx.stroke(); ctx.fill();
      if (view.s > 12) label(name, sx, sy - 16, "#ffb38a");
    });

    // бази
    if (layer.spawns) spawns.forEach(([f, x, y]) => {
      const [sx, sy] = toScreen(x, y);
      dot(sx, sy, "#161d13", 6); dot(sx, sy, FCOL[f], 4.5);
      if (view.s > 8) label("спавн " + f, sx, sy - 14, FCOL[f]);
    });
    if (layer.bases) hq.forEach(([f, x, y]) => {
      const [sx, sy] = toScreen(x, y);
      ctx.fillStyle = "#161d13"; ctx.fillRect(sx - 10, sy - 10, 20, 20);
      ctx.fillStyle = FCOL[f]; ctx.fillRect(sx - 8, sy - 8, 16, 16);
      label("Штаб " + f, sx, sy - 22, FCOL[f]);
    });

    // мої мітки
    marks.forEach(mk => {
      const [sx, sy] = toScreen(mk.x, mk.y), [tn, col, ch] = MTYPES[mk.type] || MTYPES.point;
      ctx.fillStyle = "#161d13"; ctx.beginPath(); ctx.arc(sx, sy - 13, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx, sy - 13, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - 5, sy - 8); ctx.lineTo(sx, sy); ctx.lineTo(sx + 5, sy - 8); ctx.fill();
      ctx.fillStyle = "#161d13"; ctx.font = "700 10px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ch, sx, sy - 12.5);
      if (mk.label || view.s > 6) label(mk.label || tn, sx, sy - 32, col);
    });

    // артилерія: кільця дальності, гармата, цілі
    if (art.gun) {
      const w = ART[art.w], [gx, gy] = toScreen(art.gun[0], art.gun[1]);
      if (w) {
        const ring = (m, dash, a) => { ctx.setLineDash(dash); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gx, gy, m / 100 * view.s, 0, Math.PI * 2); ctx.stroke(); };
        ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.arc(gx, gy, w.max / 100 * view.s, 0, Math.PI * 2); ctx.arc(gx, gy, w.min / 100 * view.s, 0, Math.PI * 2, true); ctx.fill();
        ring(w.max, [], .9); ring(w.min, [6, 5], .8);
        if (w.arcs.low) ring(w.arcs.low[0][0], [2, 5], .55);
        ctx.setLineDash([]);
        label(`${w.name}: ${fmtM(w.min)}–${fmtM(w.max)}`, gx, gy - w.max / 100 * view.s - 12, "#ffffff");
      }
      art.targets.forEach((t, i) => {
        const [tx, ty] = toScreen(t[0], t[1]), d = dist(art.gun, t);
        const ok = w && d >= w.min && d <= w.max;
        ctx.strokeStyle = ok ? "rgba(255,255,255,.85)" : "rgba(255,80,60,.85)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = ok ? "#ff3b30" : "#888"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(tx, ty, 9, 0, Math.PI * 2); ctx.moveTo(tx - 14, ty); ctx.lineTo(tx + 14, ty); ctx.moveTo(tx, ty - 14); ctx.lineTo(tx, ty + 14); ctx.stroke();
        const sol = solution(t);
        label(`${i + 1}: ${fmtM(d)} · ${sol.mils.length ? sol.mils.map(m => m[1] + " mil").join(" / ") : "поза дальністю"}`, tx, ty + 24, ok ? "#ffffff" : "#ff9a85");
      });
      ctx.fillStyle = "#161d13"; ctx.beginPath(); ctx.arc(gx, gy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(gx, gy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#161d13"; ctx.font = "700 10px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(art.w === "mortar" ? "М" : "А", gx, gy + .5);
    }

    // лінійка
    if (ruler.length) {
      ctx.strokeStyle = "#ffe14a"; ctx.lineWidth = 3; ctx.setLineDash([9, 5]);
      ctx.beginPath();
      ruler.forEach((p, i) => { const [sx, sy] = toScreen(p[0], p[1]); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
      if (tool === "ruler" && cursor) { const [sx, sy] = toScreen(cursor[0], cursor[1]); ctx.lineTo(sx, sy); }
      ctx.stroke(); ctx.setLineDash([]);
      let total = 0;
      ruler.forEach((p, i) => {
        const [sx, sy] = toScreen(p[0], p[1]); dot(sx, sy, "#161d13", 6); dot(sx, sy, "#ffe14a", 4.5);
        if (i) {
          const d = dist(ruler[i - 1], p); total += d;
          const [ax, ay] = toScreen(ruler[i - 1][0], ruler[i - 1][1]);
          label(`${fmtM(d)} · ${Math.round(azimuth(ruler[i - 1], p))}°`, (ax + sx) / 2, (ay + sy) / 2 - 12, "#ffe14a");
        }
      });
      if (ruler.length > 1) { const [sx, sy] = toScreen(...ruler[ruler.length - 1]); label("Разом " + fmtM(total), sx, sy + 20, "#ffe14a"); }
    }

    // масштаб
    const nice = [50, 100, 200, 500, 1000, 2000, 5000].find(m => m / 100 * view.s > 80) || 5000;
    const len = nice / 100 * view.s;
    ctx.fillStyle = "rgba(22,29,19,.8)"; ctx.fillRect(10, H - 34, len + 20, 24);
    ctx.strokeStyle = "#ece6d2"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, H - 18); ctx.lineTo(20 + len, H - 18); ctx.stroke();
    ctx.fillStyle = "#ece6d2"; ctx.textAlign = "center"; ctx.font = "600 11px Inter, sans-serif"; ctx.fillText(fmtM(nice), 20 + len / 2, H - 27);
  }
  function dot(x, y, col, r) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function label(t, x, y, col = "#ece6d2") {
    ctx.font = "600 12px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const w = ctx.measureText(t).width + 10;
    ctx.fillStyle = "rgba(22,29,19,.82)"; ctx.fillRect(x - w / 2, y - 9, w, 18);
    ctx.fillStyle = col; ctx.fillText(t, x, y);
  }

  // ---------- вогнева задача ----------
  function solution(t) {
    const d = dist(art.gun, t), az = azimuth(art.gun, t), hg = heightAt(...art.gun), ht = heightAt(...t);
    const w = ART[art.w], mils = [];
    if (w) for (const arc of Object.keys(w.arcs)) { const m = milFor(art.w, arc, d); if (m != null) mils.push([arc, m]); }
    return { d, az, azMil: Math.round(az / 360 * 6400) % 6400, dh: hg != null && ht != null ? ht - hg : null, mils };
  }
  const ARC_UA = { single: "", low: "настильна", high: "навісна" };
  function saveArt() { try { localStorage.setItem("wardogs-art-" + MAPS[current].key, JSON.stringify(art)); } catch (e) {} }
  function drawArt() {
    const box = $("mArt");
    if (tool !== "art" && !art.gun) { box.hidden = true; return; }
    box.hidden = false;
    const wsel = `<select id="mArtW" aria-label="Зброя">${Object.entries(ART).map(([k, w]) => `<option value="${k}"${k === art.w ? " selected" : ""}>${esc(w.name)} (${w.min}–${w.max} м)</option>`).join("")}</select>`;
    let rows = "";
    if (!art.gun) rows = `<p class="note">Клікни на карту, де стоїть гармата.</p>`;
    else if (!art.targets.length) rows = `<p class="note">Гармата в квадраті ${square(...art.gun)}. Тепер клікни ціль.</p>`;
    else rows = art.targets.map((t, i) => {
      const s = solution(t);
      const m = s.mils.length ? s.mils.map(([a, v]) => `<b>${v}</b> mil${ARC_UA[a] ? " " + ARC_UA[a] : ""}`).join(" · ") : `<span class="bad">поза дальністю</span>`;
      return `<div class="artRow"><span class="n">${i + 1}</span><div><div>${m}</div><small>${fmtM(s.d)} · азимут ${s.az.toFixed(1)}° (${s.azMil} mil)${s.dh != null ? ` · ціль ${s.dh >= 0 ? "вище" : "нижче"} на ${Math.abs(Math.round(s.dh))} м` : ""} · ${square(...t)}</small></div><button type="button" data-del-t="${i}" aria-label="Прибрати ціль ${i + 1}">✕</button></div>`;
    }).join("");
    box.innerHTML = `<div class="artHead"><b>Вогнева задача</b>${wsel}</div>${rows}
      <div class="artBtns"><button type="button" id="mArtClearT">Прибрати цілі</button><button type="button" id="mArtClearG">Прибрати гармату</button></div>
      <p class="note">Таблиці стрільби спільноти для рівної місцевості. Якщо ціль вище за гармату, снаряд не долетить — бери ближчий кут і роби пристрілювальний постріл.</p>`;
  }
  $("mArt").addEventListener("change", e => { if (e.target.id === "mArtW") { art.w = e.target.value; saveArt(); drawArt(); draw(); } });
  $("mArt").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.delT !== undefined) art.targets.splice(+b.dataset.delT, 1);
    else if (b.id === "mArtClearT") art.targets = [];
    else if (b.id === "mArtClearG") { art.gun = null; art.targets = []; }
    saveArt(); drawArt(); draw();
  });

  // ---------- показник під курсором ----------
  function readout() {
    if (!cursor) { $("mapRead").textContent = "Наведи на карту"; return; }
    const [x, y] = cursor, h = heightAt(x, y);
    let t = `Квадрат ${square(x, y)} · X ${(x / 10).toFixed(2)} км · Y ${(y / 10).toFixed(2)} км`;
    if (h != null) t += ` · висота ${Math.round(h)} м`;
    const f = $("mBase").value;
    if (f && geo) {
      const near = hq.filter(b => b[0] === f).map(b => dist([b[1], b[2]], cursor));
      if (near.length) t += ` · до штабу ${fmtM(Math.min(...near))}`;
    }
    if (art.gun && tool === "art") {
      const d = dist(art.gun, cursor), m = Object.keys((ART[art.w] || { arcs: {} }).arcs).map(a => milFor(art.w, a, d)).filter(v => v != null);
      t += ` · від гармати ${fmtM(d)}, ${Math.round(azimuth(art.gun, cursor))}°${m.length ? ", " + m.join("/") + " mil" : ", поза дальністю"}`;
    }
    if (tool === "ruler" && ruler.length) {
      const last = ruler[ruler.length - 1], hl = heightAt(...last);
      t += ` · від останньої точки ${fmtM(dist(last, cursor))}`;
      if (h != null && hl != null) t += ` (${h - hl >= 0 ? "+" : ""}${Math.round(h - hl)} м)`;
    }
    $("mapRead").textContent = t;
  }

  // ---------- профіль висот під лінійкою ----------
  function drawProfile() {
    const box = $("mProfile");
    if (ruler.length < 2 || !heights) { box.hidden = true; return; }
    const samples = [], N = 160;
    const segs = ruler.slice(1).map((p, i) => [ruler[i], p, dist(ruler[i], p)]);
    const total = segs.reduce((a, s) => a + s[2], 0);
    for (let k = 0; k <= N; k++) {
      let d = total * k / N, acc = 0;
      for (const [a, b, len] of segs) {
        if (d <= acc + len || b === ruler[ruler.length - 1]) {
          const t = len ? Math.min(1, (d - acc) / len) : 0;
          samples.push([d, heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)]); break;
        }
        acc += len;
      }
    }
    const hs = samples.map(s => s[1]), lo = Math.min(...hs), hi = Math.max(...hs), rng = Math.max(10, hi - lo);
    let up = 0, down = 0;
    for (let i = 1; i < hs.length; i++) { const d = hs[i] - hs[i - 1]; d > 0 ? up += d : down -= d; }
    const w = 1000, h = 140, pts = samples.map(([d, z]) => `${(d / total * w).toFixed(1)},${(h - 10 - (z - lo) / rng * (h - 30)).toFixed(1)}`).join(" ");
    box.hidden = false;
    box.innerHTML = `<div class="profHead"><b>Профіль висот</b><span>Довжина ${fmtM(total)} · старт ${Math.round(hs[0])} м → фініш ${Math.round(hs[hs.length - 1])} м · підйоми +${Math.round(up)} м, спуски −${Math.round(down)} м · найвища точка ${Math.round(hi)} м</span></div>
      <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Профіль висот маршруту"><polygon points="0,${h} ${pts} ${w},${h}" fill="rgba(255,225,74,.18)"/><polyline points="${pts}" fill="none" stroke="#ffe14a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  // ---------- миша, дотики, колесо ----------
  const pointers = new Map();
  let drag = null, pinch = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function zoomAt(px, py, f) {
    const ns = Math.max(Math.min(W, H) / SIZE * .5, Math.min(800, view.s * f));
    const [wx, wy] = toWorld(px, py);
    view.s = ns; view.ox = px - wx * ns; view.oy = py - (SIZE - wy) * ns;
    draw();
  }
  // Точка під курсором, яку можна тягнути: гармата, цілі, точки лінійки, кола, мітки
  function hitPoint(px, py) {
    const near = (p, r = 14) => { if (!p) return false; const [sx, sy] = toScreen(p[0], p[1]); return Math.hypot(sx - px, sy - py) < r; };
    for (let i = art.targets.length - 1; i >= 0; i--) if (near(art.targets[i])) return { arr: art.targets, i, save: saveArt };
    if (near(art.gun)) return { obj: art, key: "gun", save: saveArt };
    for (let i = ruler.length - 1; i >= 0; i--) if (near(ruler[i])) return { arr: ruler, i, after: drawProfile };
    for (let i = marks.length - 1; i >= 0; i--) { const [sx, sy] = toScreen(marks[i].x, marks[i].y); if (Math.hypot(sx - px, sy + 13 - py) < 14 || Math.hypot(sx - px, sy - py) < 10) return { mark: marks[i] }; }
    for (let i = circles.length - 1; i >= 0; i--) { const [sx, sy] = toScreen(circles[i].x, circles[i].y); if (Math.hypot(sx - px, sy - py) < 12) return { circle: circles[i] }; }
    return null;
  }
  function movePoint(hp, w) {
    if (hp.arr) hp.arr[hp.i] = w;
    else if (hp.obj) hp.obj[hp.key] = w;
    else if (hp.mark) { hp.mark.x = w[0]; hp.mark.y = w[1]; }
    else if (hp.circle) { hp.circle.x = w[0]; hp.circle.y = w[1]; }
    if (hp.after) hp.after();
    if (hp.save) { hp.save(); drawArt(); }
  }
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, pos(e));
    if (e.button === 2) return;
    if (pointers.size === 1) drag = { start: pos(e), ox: view.ox, oy: view.oy, moved: false, point: hitPoint(...pos(e)) };
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: view.s }; drag = null; }
  });
  cv.addEventListener("pointermove", e => {
    const p = pos(e);
    cursor = toWorld(...p);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (pinch.s * d / pinch.d) / view.s);
    } else if (drag) {
      const dx = p[0] - drag.start[0], dy = p[1] - drag.start[1];
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved && drag.point) movePoint(drag.point, cursor);
      else if (drag.moved) { view.ox = drag.ox + dx; view.oy = drag.oy + dy; }
      draw();
    } else if (tool === "ruler") draw();
    readout();
  });
  cv.addEventListener("pointerup", e => {
    const wasClick = drag && !drag.moved && pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (wasClick && !drag.point) click(toWorld(...pos(e)));
    if (drag && drag.moved && drag.point && drag.point.mark) saveMarks();
    drag = null;
  });
  cv.addEventListener("pointercancel", e => { pointers.delete(e.pointerId); drag = null; pinch = null; });
  cv.addEventListener("pointerleave", () => { cursor = null; readout(); draw(); });
  cv.addEventListener("contextmenu", e => { e.preventDefault(); undo(); });
  cv.addEventListener("dblclick", e => { e.preventDefault(); if (tool === "pan") { const [px, py] = pos(e); zoomAt(px, py, 2); } });
  cv.addEventListener("wheel", e => { e.preventDefault(); const [px, py] = pos(e); zoomAt(px, py, e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });

  function click(w) {
    if (tool === "ruler") { ruler.push(w); drawProfile(); }
    else if (tool === "circle") circles.push({ x: w[0], y: w[1], r: +$("mRadius").value });
    else if (tool === "mark") { marks.push({ x: w[0], y: w[1], type: $("mType").value, label: $("mLabel").value.trim().slice(0, 30) }); saveMarks(); drawMarks(); }
    else if (tool === "art") { if (!art.gun) art.gun = w; else if (art.targets.length < 8) art.targets.push(w); saveArt(); drawArt(); }
    draw(); readout();
  }

  // ---------- мітки ----------
  function saveMarks() { try { localStorage.setItem("wardogs-marks-" + MAPS[current].key, JSON.stringify(marks)); } catch (e) {} }
  function drawMarks() {
    $("mMarks").innerHTML = marks.length ? `<b>Мої мітки:</b> ` + marks.map((m, i) => {
      const [tn, col] = MTYPES[m.type] || MTYPES.point, name = m.label || tn;
      return `<span class="tag"><i style="background:${col}"></i>${esc(name)} · ${square(m.x, m.y)} <button type="button" data-del="${i}" aria-label="Видалити ${esc(name)}">✕</button></span>`;
    }).join(" ") + ` <button type="button" class="btnLine" id="mDelAll">Видалити всі</button>` : "";
  }
  $("mMarks").addEventListener("click", e => {
    if (e.target.id === "mDelAll") { marks = []; saveMarks(); drawMarks(); draw(); return; }
    const b = e.target.closest("[data-del]"); if (!b) return;
    marks.splice(+b.dataset.del, 1); saveMarks(); drawMarks(); draw();
  });

  // ---------- інструменти ----------
  function setTool(t) {
    tool = t;
    $("mTool").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
    $("mapHint").textContent = HINTS[t];
    $("mRadiusBox").style.display = t === "circle" ? "" : "none";
    $("mLabelBox").style.display = t === "mark" ? "" : "none";
    $("mTypeBox").style.display = t === "mark" ? "" : "none";
    drawArt();
    cv.style.cursor = t === "pan" ? "grab" : "crosshair";
    draw();
  }
  $("mTool").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setTool(b.dataset.t); });
  $("mZoomIn").addEventListener("click", () => zoomAt(W / 2, H / 2, 1.4));
  $("mZoomOut").addEventListener("click", () => zoomAt(W / 2, H / 2, 1 / 1.4));
  $("mReset").addEventListener("click", () => { fit(); draw(); });
  $("mClear").addEventListener("click", () => { ruler = []; circles = []; drawProfile(); draw(); readout(); });
  $("mBase").addEventListener("change", readout);
  $("mFull").addEventListener("click", async () => {
    const el = $("mapWrap");
    try { document.fullscreenElement ? await document.exitFullscreen() : await el.requestFullscreen(); } catch (e) { el.classList.toggle("pseudoFull"); }
  });
  // скасувати останню дію інструмента
  function undo() {
    if (tool === "art" && art.targets.length) { art.targets.pop(); saveArt(); drawArt(); }
    else if (tool === "art" && art.gun) { art.gun = null; saveArt(); drawArt(); }
    else if (tool === "circle" && circles.length) circles.pop();
    else if (tool === "mark" && marks.length) { marks.pop(); saveMarks(); drawMarks(); }
    else if (ruler.length) { ruler.pop(); drawProfile(); }
    draw(); readout();
  }
  document.addEventListener("keydown", e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(), tools = { "1": "pan", "2": "ruler", "3": "circle", "4": "mark", "5": "art" };
    if (tools[k]) setTool(tools[k]);
    else if (k === "escape") { ruler = []; drawProfile(); draw(); readout(); }
    else if (k === "z" || k === "backspace") { e.preventDefault(); undo(); }
    else if (k === "f" || k === "а") $("mFull").click();
    else if (k === "+" || k === "=") zoomAt(W / 2, H / 2, 1.4);
    else if (k === "-") zoomAt(W / 2, H / 2, 1 / 1.4);
    else if (k === "0") { fit(); draw(); }
  });

  // ---------- пошук: квадрат, зона, вежа, штаб ----------
  function flyTo(x, y, s) { view.s = Math.max(view.s, s); view.ox = W / 2 - x * view.s; view.oy = H / 2 - (SIZE - y) * view.s; draw(); }
  $("mSearch").addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = e.target.value.trim().toLowerCase(); if (!q) return;
    const g = q.match(/^([a-p])\s*(\d{1,2})$/i);
    if (g && +g[2] >= 1 && +g[2] <= 16) { const cell = SIZE / 16; flyTo((g[1].charCodeAt(0) - 97 + .5) * cell, (+g[2] - .5) * cell, Math.min(W, H) / cell / 1.6); return; }
    const cands = [];
    if (geo) geo.zones.filter(z => z[1] > 0).forEach(z => cands.push([z[0], z[2], z[3], 30]));
    MAPS[current].points.forEach(p => cands.push([p[1], p[2], p[3], 40]));
    hq.forEach(b => cands.push(["штаб " + b[0], b[1], b[2], 20]));
    marks.forEach(m => cands.push([m.label || (MTYPES[m.type] || MTYPES.point)[0], m.x, m.y, 30]));
    const hit = cands.find(c => c[0].toLowerCase().includes(q));
    if (hit) flyTo(hit[1], hit[2], hit[3]);
    else { $("mapHint").textContent = `Не знайшов «${e.target.value}». Спробуй квадрат (H8), назву зони чи «Вежа 2».`; }
  });

  // ---------- поділитися: посилання з мітками, гарматою і цілями ----------
  const r1 = v => Math.round(v * 100) / 100;
  $("mShare").addEventListener("click", async () => {
    const data = { m: MAPS[current].key, k: marks.map(m => [r1(m.x), r1(m.y), m.type || "point", m.label || ""]), w: art.w, g: art.gun && art.gun.map(r1), t: art.targets.map(t => t.map(r1)) };
    const enc = btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const url = location.href.split("#")[0] + "#plan=" + enc;
    try { await navigator.clipboard.writeText(url); $("mapHint").textContent = "Посилання скопійовано — кинь другу, у нього відкриються ця карта, мітки й цілі."; }
    catch (e) { history.replaceState(null, "", url); $("mapHint").textContent = "Посилання в адресному рядку — скопіюй його звідти."; }
  });
  function loadShared() {
    const m = location.hash.match(/plan=([\w-]+)/); if (!m) return false;
    try {
      const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")))));
      const i = MAPS.findIndex(x => x.key === d.m); if (i < 0) return false;
      selectMap(i);
      marks = (d.k || []).map(([x, y, type, label]) => ({ x, y, type, label }));
      art = { w: d.w || "mortar", gun: d.g || null, targets: d.t || [] };
      saveMarks(); saveArt(); drawMarks(); drawArt(); draw();
      $("mapHint").textContent = "Відкрито план із посилання.";
      return true;
    } catch (e) { return false; }
  }

  // ---------- розмір ----------
  function resize() {
    const r = cv.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    const first = !W;
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
    if (first) fit();
    draw();
  }
  new ResizeObserver(resize).observe(cv.parentElement);

  // ---------- опис карти ----------
  function drawInfo() {
    const m = MAPS[current];
    $("mapFacts").innerHTML = `<div><b>${esc(m.towers)}</b><small>вежі</small></div><div><b>${esc(m.play)}</b><small>ігрова зона</small></div><div><b>${esc(m.range)}</b><small>дистанція боїв</small></div>`;
    $("mapZones").innerHTML = `<p class="note" style="margin-top:0">${esc(m.reg)} · ${esc(m.size)}</p>` + m.zones.map(([a, b]) => `<div class="zone"><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join("");
    const zl = geo ? `<p class="note">Червоні кола — місця, де може зʼявитись Control Zone (з файлів гри), маленьке коло всередині — Hot Zone. Квадрати — штаби фракцій; додаткові точки спавну, заправки й гаражі вмикаються в панелі «Шари».</p>` : "";
    $("mapTips").innerHTML = m.tips.map(t => `<p style="margin:0 0 8px">${esc(t)}</p>`).join("") + zl +
      `<p class="note">Вежі в активній Control Zone дають по цифрі коду. Збери всі й введи код біля своєї вежі, щоб притягнути Hot Zone до себе.</p>`;
    $("mapToCalc").textContent = `Показати урон на ${m.dist} м`;
    $("mapToCalc").href = `damage.html?dist=${m.dist}&scale=${m.dist <= 150 ? 150 : 600}`;
  }

  // на телефоні панель шарів спочатку згорнута, щоб не закривати карту
  if (window.innerWidth < 760) $("mPanel").open = false;
  $("mType").innerHTML = Object.entries(MTYPES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join("");
  $("mapTabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) selectMap(+b.dataset.i); });
  setTool("pan");
  if (!loadShared()) {
    let last = 0;
    try { last = Math.max(0, MAPS.findIndex(m => m.key === localStorage.getItem("wardogs-map-last"))); } catch (e) {}
    selectMap(last);
  }
})();
