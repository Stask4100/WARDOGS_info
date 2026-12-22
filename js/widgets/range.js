// =====================================================================
// ВІДЖЕТ «ТИР»: модель людини, клік по зоні тіла → урон, влучання, час
// Використання: WD.mountRange(document.getElementById("range"))
// Дані: js/data/ballistics.js, модель урону: js/core.js
// =====================================================================
(function () {
  const { $, esc } = WD;
  const D = WD.data, HP = 100, MAX_SHOTS = 60;

  // Обриси зон (ліва половина тіла; права — дзеркальна копія)
  const SHAPES = {
    head:   `<ellipse cx="120" cy="48" rx="27" ry="33"/>`,
    neck:   `<rect x="106" y="79" width="28" height="22" rx="7"/>`,
    chest:  `<path d="M80 101 Q120 90 160 101 Q169 105 167 117 L162 160 L78 160 L73 117 Q71 105 80 101 Z"/>`,
    midT:   `<path d="M78 163 L162 163 L159 207 L81 207 Z"/>`,
    lowT:   `<path d="M81 210 L159 210 L157 246 L83 246 Z"/>`,
    pelvis: `<path d="M83 249 L157 249 L161 286 Q140 293 120 293 Q100 293 79 286 Z"/>`
  };
  const SIDE = {
    uarm:  `<path d="M55 110 Q63 99 72 106 L74 112 L72 190 Q63 194 53 190 Z"/>`,
    farm:  `<path d="M53 194 Q63 198 72 194 L69 268 Q61 272 54 268 Z"/>`,
    hand:  `<ellipse cx="61" cy="287" rx="10" ry="15"/>`,
    thigh: `<path d="M81 296 Q100 300 117 297 L113 390 Q102 394 90 390 Z"/>`,
    shin:  `<path d="M90 394 Q102 398 113 394 L110 482 Q102 486 94 482 Z"/>`,
    foot:  `<path d="M93 486 Q102 490 110 486 L116 507 Q103 514 86 509 Z"/>`
  };
  // Де писати число влучань: [x, y] (для парних зон — ліва сторона, права дзеркально)
  const LABEL = {
    head: [120, 54], neck: [120, 94], chest: [120, 134], midT: [120, 189], lowT: [120, 232], pelvis: [120, 272],
    uarm: [63, 152], farm: [62, 234], hand: [61, 291], thigh: [101, 346], shin: [102, 440], foot: [101, 503]
  };
  const PRESETS = [["Без броні", 0, 0], ["Легкий 1+1", 1, 1], ["Середній 2+2", 2, 2], ["Важкий 3+3", 3, 3], ["Танк 4+4", 4, 4]];
  const DISTS = [10, 50, 100, 200, 300, 500, 800, 1200];

  // Колір зони за кількістю влучань до смерті
  function stkColor(n) {
    if (n === Infinity) return "#4a4f45";
    return n <= 1 ? "#e5383b" : n === 2 ? "#ff6b35" : n === 3 ? "#ff9f1c" : n === 4 ? "#ffd23f" : n <= 6 ? "#b5cf5a" : n <= 9 ? "#79b35d" : "#4f8a58";
  }

  WD.mountRange = function (root) {
    const guns = WD.guns.filter(w => w.c !== "LAU");
    const st = { w: guns.findIndex(w => w.n === "M4"), dist: 100, ammo: "fmj", vest: 2, helm: 2, cond: 100, wear: true, zone: "chest" };
    try { Object.assign(st, JSON.parse(localStorage.getItem("wardogs-range") || "{}")); } catch (e) {}
    if (!guns[st.w]) st.w = 0;
    const save = () => { try { localStorage.setItem("wardogs-range", JSON.stringify(st)); } catch (e) {} };

    root.innerHTML = `
      <div class="rgGrid">
        <div class="rgBody">
          <svg viewBox="0 0 240 520" id="rgSvg" role="group" aria-label="Модель людини: вибери зону тіла"></svg>
          <div class="rgLegend">
            <span><i style="background:#e5383b"></i>1</span><span><i style="background:#ff6b35"></i>2</span><span><i style="background:#ff9f1c"></i>3</span>
            <span><i style="background:#ffd23f"></i>4</span><span><i style="background:#b5cf5a"></i>5–6</span><span><i style="background:#79b35d"></i>7–9</span><span><i style="background:#4f8a58"></i>10+</span>
            <span class="rgArm"><i></i>під бронею</span>
          </div>
          <p class="note">Число на зоні — скільки влучань треба, щоб убити (100 HP).</p>
        </div>
        <div class="rgSide">
          <div class="card ctrls">
            <label>Зброя<select id="rgW">${WD.weaponOptions(guns)}</select></label>
            <label>Дистанція: <b id="rgDistOut"></b><input id="rgDist" type="range" min="0" max="1500" step="5"></label>
            <div class="seg rgDists" id="rgDists">${DISTS.map(d => `<button type="button" data-d="${d}">${d} м</button>`).join("")}</div>
            <label>Набої<div class="seg" id="rgAmmo">${Object.entries(D.ammoRules).map(([k, a]) => `<button type="button" data-v="${k}">${a.n.split(" ")[0]}</button>`).join("")}</div></label>
            <div class="row2">
              <label>Бронежилет<div class="seg" id="rgVest">${[0, 1, 2, 3, 4].map(l => `<button type="button" data-v="${l}">${l || "—"}</button>`).join("")}</div></label>
              <label>Шолом<div class="seg" id="rgHelm">${[0, 1, 2, 3, 4].map(l => `<button type="button" data-v="${l}">${l || "—"}</button>`).join("")}</div></label>
            </div>
            <div class="seg rgPresets" id="rgPresets">${PRESETS.map((p, i) => `<button type="button" data-i="${i}">${p[0]}</button>`).join("")}</div>
            <label>Стан броні на старті: <b id="rgCondOut"></b><input id="rgCond" type="range" min="0" max="100" step="5"></label>
            <label class="chk"><input type="checkbox" id="rgWear"> Броня зношується від кожного влучання</label>
          </div>
          <div class="card rgOut" id="rgOut" aria-live="polite"></div>
        </div>
      </div>
      <div class="card rgLogBox">
        <h3 id="rgLogTitle">Постріл за пострілом</h3>
        <div id="rgLog"></div>
      </div>
      <div class="card">
        <h3>Усі зони для цих налаштувань</h3>
        <div class="scroll"><table id="rgTable"></table></div>
      </div>`;

    // ---- модель людини ----
    const zoneByKey = Object.fromEntries(D.bodyZones.map(z => [z[0], z]));
    const shape = (k, html, mirror) => `<g class="rgZone" data-z="${k}" tabindex="0" role="button" aria-label="${esc(zoneByKey[k][1])}"${mirror ? ` transform="translate(240 0) scale(-1 1)"` : ""}>${html}</g>`;
    let svg = `<defs><pattern id="rgHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(108,196,255,.55)" stroke-width="2"/></pattern></defs>`;
    Object.entries(SHAPES).forEach(([k, h]) => svg += shape(k, h));
    Object.entries(SIDE).forEach(([k, h]) => { svg += shape(k, h) + shape(k, h, true); });
    svg += `<g id="rgLabels" pointer-events="none"></g>`;
    $("rgSvg").innerHTML = svg;

    // ---- розрахунок ----
    // Яка броня захищає зону: {red, dur, helm} або null
    function protection(zone) {
      const c = zoneByKey[zone][3];
      if ((c === "helm" && st.helm) || (c === "helm3" && st.helm >= 3)) { const h = D.helmets[st.helm]; return { red: h[0], dur: h[1], helm: true, lvl: st.helm }; }
      if ((c === "vest" && st.vest) || (c === "vest4" && st.vest >= 4)) { const v = D.vests[st.vest]; return { red: v[0], dur: v[1], helm: false, lvl: st.vest }; }
      return null;
    }
    // Стріляємо в одну зону до смерті: список пострілів
    function simulate(w, zone) {
      const raw = w.d * WD.zoneMul(w, zone) * WD.falloff(w, st.dist);
      const pr = protection(zone), cal = WD.caliber(w), wearK = D.ammoRules[st.ammo].wear;
      let hp = HP, dur = pr ? pr.dur * st.cond / 100 : 0;
      const shots = [];
      while (hp > 1e-9 && shots.length < MAX_SHOTS) {
        const covered = pr && dur > 0;
        const dmg = WD.armorDamage(raw, st.ammo, covered ? pr.red : 0, pr && pr.helm, cal);
        const durBefore = dur;
        if (covered && st.wear) dur = Math.max(0, dur - raw * wearK);
        hp -= dmg;
        shots.push({ dmg, hp: Math.max(0, hp), covered, durBefore, dur });
        if (dmg <= 0) break;
      }
      const n = hp > 1e-9 ? Infinity : shots.length;
      return { raw, pr, shots, n, ttk: WD.ttk(w, n) };
    }

    const f1 = v => (Math.round(v * 10) / 10).toLocaleString("uk-UA");
    function protText(pr) {
      if (!pr) return "броня тут не захищає";
      return `${pr.helm ? "шолом" : "жилет"} ${pr.lvl} рівня, −${Math.round(pr.red * 100)}%`;
    }

    function draw() {
      const w = guns[st.w], res = {};
      D.bodyZones.forEach(z => res[z[0]] = simulate(w, z[0]));

      // UI-стан
      $("rgW").value = st.w; $("rgDist").value = st.dist; $("rgDistOut").textContent = st.dist + " м";
      $("rgCond").value = st.cond; $("rgCondOut").textContent = st.cond + "%"; $("rgWear").checked = st.wear;
      const on = (id, key) => $(id).querySelectorAll("button").forEach(b => b.classList.toggle("on", String(st[key]) === b.dataset.v));
      on("rgAmmo", "ammo"); on("rgVest", "vest"); on("rgHelm", "helm");
      $("rgDists").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.d === st.dist));
      $("rgPresets").querySelectorAll("button").forEach(b => { const p = PRESETS[+b.dataset.i]; b.classList.toggle("on", p[1] === st.vest && p[2] === st.helm); });

      // Модель: кольори, броня, підписи
      $("rgSvg").querySelectorAll(".rgZone").forEach(g => {
        const k = g.dataset.z, r = res[k], el = g.firstElementChild;
        el.setAttribute("fill", stkColor(r.n));
        g.classList.toggle("sel", k === st.zone);
        g.classList.toggle("armored", !!r.pr);
        g.setAttribute("aria-label", `${zoneByKey[k][1]}: ${r.n === Infinity ? "не вбити" : r.n + " влуч."}`);
        g.setAttribute("aria-pressed", k === st.zone);
        let hatch = g.querySelector(".hatch");
        if (r.pr && !hatch) { hatch = el.cloneNode(); hatch.setAttribute("class", "hatch"); hatch.setAttribute("fill", "url(#rgHatch)"); g.appendChild(hatch); }
        if (!r.pr && hatch) hatch.remove();
      });
      let lab = "";
      Object.entries(LABEL).forEach(([k, [x, y]]) => {
        const n = res[k].n, t = n === Infinity ? "∞" : n, small = ["hand", "neck", "foot"].includes(k) ? 11 : 14;
        const one = xx => `<text x="${xx}" y="${y}" font-size="${small}" text-anchor="middle" dominant-baseline="middle">${t}</text>`;
        lab += one(x) + (SIDE[k] ? one(240 - x) : "");
      });
      $("rgLabels").innerHTML = lab;

      // Обрана зона
      const z = zoneByKey[st.zone], r = res[st.zone], first = r.shots[0] || { dmg: 0 };
      const mul = WD.zoneMul(w, st.zone);
      $("rgOut").innerHTML = `
        <div class="rgZoneName">${esc(z[1])} <small>× ${mul.toFixed(2)}</small></div>
        <div class="rgBig"><b>${r.n === Infinity ? "не вбити" : r.n}</b><span>${r.n === Infinity ? `за ${MAX_SHOTS} пострілів` : r.n === 1 ? "влучання — ваншот" : "влучань до смерті"}</span></div>
        <div class="rgStats">
          <div><span>Час на вбивство</span><b>${WD.fmtTime(r.ttk)}</b></div>
          <div><span>Урон без броні</span><b>${f1(r.raw * D.ammoRules[st.ammo].dmg)}</b></div>
          <div><span>Перше влучання</span><b>${f1(first.dmg)}</b></div>
          <div><span>Падіння урону</span><b>${Math.round(WD.falloff(w, st.dist) * 100)}%</b></div>
        </div>
        <p class="note">${esc(w.n)} · ${esc(D.classes[w.c].n.toLowerCase())}, ${WD.caliber(w) === "high" ? "великий" : WD.caliber(w) === "mid" ? "середній" : "малий"} калібр · ${w.rpm} пострілів/хв. Тут: ${protText(r.pr)}${r.pr && st.wear ? `, міцність ${Math.round(r.pr.dur * st.cond / 100)}` : ""}.</p>`;

      // Постріл за пострілом
      $("rgLogTitle").textContent = `Постріл за пострілом: ${z[1].toLowerCase()}`;
      const rows = r.shots.slice(0, 30).map((s, i) => {
        const pct = r.pr ? Math.round(s.dur / r.pr.dur * 100) : 0;
        const armor = !r.pr ? `<span class="muted">без броні</span>` : s.covered
          ? `<span class="rgDur"><i style="width:${pct}%"></i></span> ${Math.round(s.durBefore)} → ${Math.round(s.dur)}${s.dur === 0 && s.durBefore > 0 ? ` <b class="bad">зламано</b>` : ""}`
          : `<b class="bad">зламана — повний урон</b>`;
        return `<tr><td>${i + 1}</td><td>−${f1(s.dmg)}</td><td><span class="rgHp"><i style="width:${s.hp}%"></i></span> ${f1(s.hp)}</td><td>${armor}</td></tr>`;
      }).join("");
      $("rgLog").innerHTML = r.shots.length ? `<div class="scroll"><table><thead><tr><th>#</th><th>Урон</th><th>Здоров'я</th><th>Броня (міцність)</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${r.shots.length > 30 ? `<p class="note">Показано перші 30 пострілів із ${r.shots.length}.</p>` : ""}` : `<p class="note">Цей ствол не дістає на таку відстань.</p>`;

      // Таблиця всіх зон
      $("rgTable").innerHTML = `<thead><tr><th>Зона</th><th>Множник</th><th>Захист</th><th>1-ше влучання</th><th>Влучань</th><th>Час</th></tr></thead><tbody>` +
        D.bodyZones.map(zz => {
          const rr = res[zz[0]];
          return `<tr data-z="${zz[0]}"${zz[0] === st.zone ? ` class="on"` : ""}><td><i class="rgDot" style="background:${stkColor(rr.n)}"></i>${esc(zz[1])}</td><td>× ${WD.zoneMul(w, zz[0]).toFixed(2)}</td><td>${rr.pr ? `${rr.pr.helm ? "шолом" : "жилет"} ${rr.pr.lvl}` : "—"}</td><td>${f1((rr.shots[0] || { dmg: 0 }).dmg)}</td><td><b>${rr.n === Infinity ? "∞" : rr.n}</b></td><td>${WD.fmtTime(rr.ttk)}</td></tr>`;
        }).join("") + `</tbody>`;
      save();
    }

    // ---- події ----
    const pick = k => { st.zone = k; draw(); };
    $("rgSvg").addEventListener("click", e => { const g = e.target.closest(".rgZone"); if (g) pick(g.dataset.z); });
    $("rgSvg").addEventListener("keydown", e => { const g = e.target.closest(".rgZone"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(g.dataset.z); } });
    $("rgTable").addEventListener("click", e => { const tr = e.target.closest("tr[data-z]"); if (tr) pick(tr.dataset.z); });
    $("rgW").addEventListener("input", e => { st.w = +e.target.value; draw(); });
    $("rgDist").addEventListener("input", e => { st.dist = +e.target.value; draw(); });
    $("rgDists").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { st.dist = +b.dataset.d; draw(); } });
    const seg = (id, key, num) => $(id).addEventListener("click", e => { const b = e.target.closest("button"); if (b) { st[key] = num ? +b.dataset.v : b.dataset.v; draw(); } });
    seg("rgAmmo", "ammo"); seg("rgVest", "vest", 1); seg("rgHelm", "helm", 1);
    $("rgPresets").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { const p = PRESETS[+b.dataset.i]; st.vest = p[1]; st.helm = p[2]; draw(); } });
    $("rgCond").addEventListener("input", e => { st.cond = +e.target.value; draw(); });
    $("rgWear").addEventListener("change", e => { st.wear = e.target.checked; draw(); });

    // посилання damage.html?w=FAL&dist=300
    const qw = WD.param("w"); if (qw) { const i = guns.findIndex(w => w.n === qw); if (i >= 0) st.w = i; }
    if (WD.param("dist")) st.dist = Math.min(1500, Math.max(0, +WD.param("dist") || 0));
    draw();
    return { draw, state: st };
  };
})();
