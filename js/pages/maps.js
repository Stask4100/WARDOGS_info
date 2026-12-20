// =====================================================================
// СТОРІНКА: карти (maps.html) — інтерактивна карта з лінійкою
// Дані карт: js/data/maps.js. Картинки: папка maps/ (див. maps/README.txt)
// Одиниці карти: 1 = 100 м, X — зліва направо, Y — знизу вгору.
// =====================================================================
(function () {
  const { $, esc } = WD;
  const MAPS = WD.data.maps;
  const SIZE = 163.84;           // уся карта в одиницях (16.384 км)
  const CELL = SIZE / 16;        // клітинка сітки 1.024 км
  const COLORS = { Valkyra: "#6cc4ff", Manticore: "#8fd16a", Lonestar: "#ffcf5a", tower: "#ff7a3d" };
  const HINTS = {
    pan: "Тягни карту мишкою, колесо — зум. На телефоні — одним пальцем тягнути, двома зумити.",
    ruler: "Клікай точки маршруту — побачиш довжину кожного відрізка і загальну. Тягнути карту можна й зараз.",
    circle: "Клікни, де стоїш, — намалюю коло вибраного радіуса (наприклад, дальність 100% урону зброї).",
    mark: "Клікни, щоб поставити мітку з назвою з поля нижче. Мітки зберігаються в цьому браузері."
  };

  const cv = $("mapCanvas"), ctx = cv.getContext("2d");
  let current = 0, tool = "pan", img = null, W = 0, H = 0, dpr = 1;
  let view = { s: 1, ox: 0, oy: 0 };          // пікселів на одиницю і зсув
  let ruler = [], circles = [], marks = [], cursor = null;

  // ---------- перетворення координат ----------
  const toScreen = (x, y) => [x * view.s + view.ox, (SIZE - y) * view.s + view.oy];
  const toWorld = (px, py) => [(px - view.ox) / view.s, SIZE - (py - view.oy) / view.s];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 100; // метри
  const fmtM = m => m >= 1000 ? (m / 1000).toFixed(2).replace(".", ",") + " км" : Math.round(m) + " м";
  const square = (x, y) => {
    const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
    return c < 0 || c > 15 || r < 0 || r > 15 ? "за межами" : String.fromCharCode(65 + c) + (r + 1);
  };

  // ---------- вибір карти ----------
  $("mapTabs").innerHTML = MAPS.map((m, i) => `<button type="button" data-i="${i}">${esc(m.n)}</button>`).join("");
  $("mRadius").innerHTML =
    `<optgroup label="Відстань">${[300, 500, 1000, 2000].map(r => `<option value="${r}">${fmtM(r)}</option>`).join("")}</optgroup>` +
    `<optgroup label="100% урону зброї">${WD.guns.filter(w => w.f >= 100).map(w => `<option value="${w.f}">${esc(w.n)} — ${w.f} м</option>`).join("")}</optgroup>`;

  function fit() {
    view.s = Math.min(W, H) / SIZE * .96;
    view.ox = (W - SIZE * view.s) / 2;
    view.oy = (H - SIZE * view.s) / 2;
  }

  // Шукає картинку maps/<key>.jpg|png|webp
  function loadImage(key) {
    img = null;
    const tryExt = ["jpg", "png", "webp"];
    const next = i => {
      if (i >= tryExt.length) { $("mapImgNote").innerHTML = `Картинки карти немає, тому видно сітку, вежі й бази на порожньому фоні. Щоб бачити саму карту, поклади скріншот у папку <b>maps/</b> з назвою <b>${key}.jpg</b> (інструкція в maps/README.txt) або вибери файл кнопкою «Своя картинка карти».`; draw(); return; }
      const im = new Image();
      im.onload = () => { if (MAPS[current].key === key) { img = im; $("mapImgNote").textContent = `Картинка: maps/${key}.${tryExt[i]}. Перевір, що вежі й бази стоять на своїх місцях — інакше обріж скріншот точно по краях карти.`; draw(); } };
      im.onerror = () => next(i + 1);
      im.src = `maps/${key}.${tryExt[i]}`;
    };
    next(0);
  }

  function selectMap(i) {
    current = i;
    const m = MAPS[i];
    $("mapTabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
    ruler = []; circles = [];
    try { marks = JSON.parse(localStorage.getItem("wardogs-marks-" + m.key) || "[]"); } catch (e) { marks = []; }
    fit(); loadImage(m.key); drawMarks(); drawInfo();
  }

  // ---------- малювання ----------
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#161d13"; ctx.fillRect(0, 0, W, H);
    const [x0, y0] = toScreen(0, SIZE), side = SIZE * view.s;
    if (img) ctx.drawImage(img, x0, y0, side, side);
    else { ctx.fillStyle = "#24301f"; ctx.fillRect(x0, y0, side, side); }
    ctx.strokeStyle = "#8f9580"; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y0, side, side);

    // сітка
    if ($("mGrid").checked) {
      ctx.strokeStyle = img ? "rgba(255,255,255,.35)" : "rgba(236,230,210,.18)"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 16; i++) {
        const p = i * CELL * view.s;
        ctx.moveTo(x0 + p, y0); ctx.lineTo(x0 + p, y0 + side);
        ctx.moveTo(x0, y0 + p); ctx.lineTo(x0 + side, y0 + p);
      }
      ctx.stroke();
      ctx.fillStyle = "#ece6d2"; ctx.font = "600 12px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const ly = Math.max(10, Math.min(H - 10, y0 + 10)), lx = Math.max(12, Math.min(W - 12, x0 + 12));
      for (let i = 0; i < 16; i++) {
        const c = x0 + (i + .5) * CELL * view.s, r = y0 + (15 - i + .5) * CELL * view.s;
        if (c > lx + 18 && c < W - 10) label(String.fromCharCode(65 + i), c, ly);
        if (r > 20 && r < H - 10) label(String(i + 1), lx, r);
      }
    }

    // кола дальності
    circles.forEach(c => {
      const [sx, sy] = toScreen(c.x, c.y), r = c.r / 100 * view.s;
      ctx.strokeStyle = "#6cc4ff"; ctx.fillStyle = "rgba(108,196,255,.08)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      dot(sx, sy, "#6cc4ff", 4);
      label(fmtM(c.r), sx, sy - r - 10, "#6cc4ff");
    });

    // вежі й бази
    if ($("mPoints").checked) MAPS[current].points.forEach(([type, name, x, y]) => {
      const [sx, sy] = toScreen(x, y), col = COLORS[type];
      if (type === "tower") {
        ctx.fillStyle = col; ctx.beginPath();
        ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 7, sy); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 7, sy); ctx.closePath(); ctx.fill();
        if (view.s > 12) label(name, sx, sy - 16, col);
      } else {
        dot(sx, sy, col, 9); ctx.strokeStyle = "#161d13"; ctx.lineWidth = 2; ctx.stroke();
        label(name, sx, sy - 20, col);
      }
    });

    // мої мітки
    marks.forEach(mk => {
      const [sx, sy] = toScreen(mk.x, mk.y);
      ctx.fillStyle = "#ff5a8a"; ctx.beginPath(); ctx.arc(sx, sy - 12, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - 5, sy - 9); ctx.lineTo(sx, sy); ctx.lineTo(sx + 5, sy - 9); ctx.fill();
      label(mk.label, sx, sy - 28, "#ff9fbd");
    });

    // лінійка
    if (ruler.length) {
      ctx.strokeStyle = "#ffcf5a"; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ruler.forEach((p, i) => { const [sx, sy] = toScreen(p[0], p[1]); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
      if (tool === "ruler" && cursor) { const [sx, sy] = toScreen(cursor[0], cursor[1]); ctx.lineTo(sx, sy); }
      ctx.stroke(); ctx.setLineDash([]);
      let total = 0;
      ruler.forEach((p, i) => {
        const [sx, sy] = toScreen(p[0], p[1]); dot(sx, sy, "#ffcf5a", 5);
        if (i) {
          const d = dist(ruler[i - 1], p); total += d;
          const [ax, ay] = toScreen(ruler[i - 1][0], ruler[i - 1][1]);
          label(fmtM(d), (ax + sx) / 2, (ay + sy) / 2 - 12, "#ffcf5a");
        }
      });
      if (ruler.length > 1) { const [sx, sy] = toScreen(...ruler[ruler.length - 1]); label("Разом " + fmtM(total), sx, sy + 20, "#ffcf5a"); }
    }

    // масштабна лінійка
    const nice = [100, 200, 500, 1000, 2000, 5000].find(m => m / 100 * view.s > 80) || 5000;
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

  // ---------- показник під курсором ----------
  function readout() {
    if (!cursor) { $("mapRead").textContent = "Наведи на карту"; return; }
    const [x, y] = cursor;
    let t = `Квадрат ${square(x, y)} · X ${(x / 10).toFixed(2)} км · Y ${(y / 10).toFixed(2)} км`;
    const base = MAPS[current].points.find(p => p[0] === $("mBase").value);
    if (base) t += ` · до бази ${fmtM(dist([base[2], base[3]], cursor))}`;
    if (tool === "ruler" && ruler.length) t += ` · від останньої точки ${fmtM(dist(ruler[ruler.length - 1], cursor))}`;
    $("mapRead").textContent = t;
  }

  // ---------- миша, дотики, колесо ----------
  const pointers = new Map();
  let drag = null, pinch = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function zoomAt(px, py, f) {
    const ns = Math.max(Math.min(W, H) / SIZE * .5, Math.min(400, view.s * f));
    const [wx, wy] = toWorld(px, py);
    view.s = ns;
    view.ox = px - wx * ns; view.oy = py - (SIZE - wy) * ns;
    draw();
  }
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, pos(e));
    if (pointers.size === 1) drag = { start: pos(e), ox: view.ox, oy: view.oy, moved: false };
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
      if (drag.moved) { view.ox = drag.ox + dx; view.oy = drag.oy + dy; }
      draw();
    } else if (tool === "ruler") draw();
    readout();
  });
  cv.addEventListener("pointerup", e => {
    const wasClick = drag && !drag.moved && pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (wasClick) click(toWorld(...pos(e)));
    drag = null;
  });
  cv.addEventListener("pointercancel", e => { pointers.delete(e.pointerId); drag = null; pinch = null; });
  cv.addEventListener("pointerleave", () => { cursor = null; readout(); draw(); });
  cv.addEventListener("wheel", e => { e.preventDefault(); const [px, py] = pos(e); zoomAt(px, py, e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  cv.addEventListener("dblclick", e => e.preventDefault());

  function click(w) {
    if (tool === "ruler") ruler.push(w);
    else if (tool === "circle") circles.push({ x: w[0], y: w[1], r: +$("mRadius").value });
    else if (tool === "mark") {
      marks.push({ x: w[0], y: w[1], label: ($("mLabel").value || "Точка").slice(0, 30) });
      saveMarks(); drawMarks();
    }
    draw(); readout();
  }

  // ---------- мітки ----------
  function saveMarks() { try { localStorage.setItem("wardogs-marks-" + MAPS[current].key, JSON.stringify(marks)); } catch (e) {} }
  function drawMarks() {
    $("mMarks").innerHTML = marks.length ? `<b>Мої мітки:</b> ` + marks.map((m, i) =>
      `<span class="tag">${esc(m.label)} · ${square(m.x, m.y)} <button type="button" data-del="${i}" aria-label="Видалити ${esc(m.label)}">✕</button></span>`).join(" ") : "";
  }
  $("mMarks").addEventListener("click", e => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    marks.splice(+b.dataset.del, 1); saveMarks(); drawMarks(); draw();
  });

  // ---------- панель інструментів ----------
  function setTool(t) {
    tool = t;
    $("mTool").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
    $("mapHint").textContent = HINTS[t];
    $("mRadiusBox").style.display = t === "circle" ? "" : "none";
    $("mLabelBox").style.display = t === "mark" ? "" : "none";
    cv.style.cursor = t === "pan" ? "grab" : "crosshair";
    draw();
  }
  $("mTool").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setTool(b.dataset.t); });
  $("mZoomIn").addEventListener("click", () => zoomAt(W / 2, H / 2, 1.4));
  $("mZoomOut").addEventListener("click", () => zoomAt(W / 2, H / 2, 1 / 1.4));
  $("mReset").addEventListener("click", () => { fit(); draw(); });
  $("mClear").addEventListener("click", () => { ruler = []; circles = []; draw(); readout(); });
  ["mGrid", "mPoints"].forEach(id => $(id).addEventListener("change", draw));
  $("mBase").addEventListener("change", readout);
  $("mFile").addEventListener("change", e => {
    const f = e.target.files[0]; if (!f) return;
    const im = new Image();
    im.onload = () => { img = im; $("mapImgNote").textContent = `Своя картинка: ${f.name}. Вона діє, поки відкрита сторінка; щоб лишилась назавжди, поклади її в папку maps/ як ${MAPS[current].key}.jpg.`; draw(); };
    im.src = URL.createObjectURL(f);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { ruler = []; draw(); readout(); }
    if (e.key === "Backspace" && tool === "ruler" && ruler.length && document.activeElement === document.body) { ruler.pop(); draw(); }
  });

  // ---------- розмір полотна ----------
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

  // ---------- опис карти під картою ----------
  function drawInfo() {
    const m = MAPS[current];
    $("mapFacts").innerHTML = `<div><b>${esc(m.towers)}</b><small>вежі</small></div><div><b>${esc(m.play)}</b><small>ігрова зона</small></div><div><b>${esc(m.range)}</b><small>дистанція боїв</small></div>`;
    $("mapZones").innerHTML = `<p class="note" style="margin-top:0">${esc(m.reg)} · ${esc(m.size)}</p>` + m.zones.map(([a, b]) => `<div class="zone"><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join("");
    $("mapTips").innerHTML = m.tips.map(t => `<p style="margin:0 0 8px">${esc(t)}</p>`).join("") +
      `<p class="note">Вежі в активній Control Zone дають по цифрі коду. Збери всі й введи код біля своєї вежі, щоб притягнути Hot Zone до себе.</p>` +
      (m.points.length ? "" : `<p class="note">Координат веж і баз для цієї карти ще немає в базах спільноти.</p>`);
    $("mapToCalc").textContent = `Показати урон на ${m.dist} м`;
    $("mapToCalc").href = `damage.html?dist=${m.dist}&scale=${m.dist <= 150 ? 150 : 600}`;
  }

  $("mapTabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) selectMap(+b.dataset.i); });
  setTool("pan");
  selectMap(0);
})();
