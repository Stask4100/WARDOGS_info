// =====================================================================
// ВІДЖЕТ: конструктор лоадауту
// Використання: WD.mountLoadout(елемент, { guns: [...], start: "M4", params: true })
//   guns   — які стволи показувати (за замовчуванням уся стрілецька зброя)
//   start  — зброя, вибрана на старті
//   params — читати ?w=...&p=... з адреси (так сюди ведуть збірки зі сторінок ролей)
// =====================================================================
(function () {
  const TEMPLATE = `
    <div class="ldGrid">
      <div class="card slots">
        <label>Зброя<select id="lw"></select></label>
        <label>Магазин<select id="lmag"></select></label>
        <label>Дуло<select id="lmuz"></select></label>
        <label>Рукоятка<select id="lgrip"></select></label>
        <label>Сошки<select id="lbipod"></select></label>
        <label>Приціл<select id="lsight"></select></label>
        <div class="row2">
          <label>Бронежилет<select id="larmor"></select></label>
          <label>Положення<select id="lstance"><option value="1">Стоячи</option><option value=".85">Присівши (−15% віддачі)</option><option value=".7">Лежачи (−30% віддачі)</option></select></label>
        </div>
        <p class="note" style="margin:0" id="lFit"></p>
      </div>
      <div class="card">
        <h3 id="lTitle">Результат</h3>
        <div id="lStats"></div>
        <div class="sum" id="lSum"></div>
        <label>Дистанція для розрахунку урону: <b id="distOut">100 м</b><input id="dist" type="range" min="0" max="1500" step="25" value="100"></label>
        <div id="lDmg" class="note" style="margin-top:6px"></div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
          <input id="lname" placeholder="Назва білду" aria-label="Назва білду" style="flex:1 1 160px">
          <button id="lsave">Зберегти</button><button id="lcopy">Скопіювати текстом</button>
        </div>
        <div class="saved" id="lSaved"></div>
        <p class="note" id="lMsg" style="min-height:1.5em;margin:6px 0 0"></p>
      </div>
    </div>
`;

  WD.mountLoadout = function (root, opts = {}) {
    const guns = opts.guns || WD.guns;
    const { esc, money } = WD;
    root.innerHTML = TEMPLATE;
    const $ = id => root.querySelector("#" + id);
    const STORAGE = "wardogs-builds-v1";
    let builds = [];
    try { builds = JSON.parse(localStorage.getItem(STORAGE) || "[]"); } catch (e) { builds = []; }
    const saveBuilds = () => { try { localStorage.setItem(STORAGE, JSON.stringify(builds)); } catch (e) {} };

    $("lw").innerHTML = WD.weaponOptions(guns);
    $("lw").value = Math.max(0, guns.findIndex(w => w.n === (opts.start || "M4")));
    $("larmor").innerHTML = WD.data.armor.map(a => `<option value="${a[1]}">${a[0]}${a[1] ? " · " + money(a[1]) : ""}</option>`).join("");

    // Слоти: [id випадного списку, ключ у WD.partsFor, текст «нічого»]
    const SLOTS = [["lmag", "mag", "Стандартний"], ["lmuz", "muzzle", "Без дульного пристрою"], ["lgrip", "grip", "Без рукоятки"], ["lbipod", "bipod", "Без сошок"], ["lsight", "sight", "Механічний / штатний"]];
    let cur = {}; // модулі, доступні для поточної зброї
    const opt = (m, i) => `<option value="${i}">${esc(m.n)} · ${money(m.p)} · рів. ${m.lvl}</option>`;

    // Заповнює слоти тільки сумісними модулями
    function fillSlots() {
      const w = guns[+$("lw").value];
      cur = WD.partsFor(w);
      for (const [id, key, none] of SLOTS) {
        const list = cur[key], el = $(id);
        el.disabled = !list.length;
        let html = `<option value="-1">${list.length ? none : "Немає сумісних"}</option>`;
        if (key === "muzzle") { // групуємо дула за типом
          const types = [...new Set(list.map(m => m.type))];
          html += types.map(t => `<optgroup label="${t}">${list.map((m, i) => [m, i]).filter(([m]) => m.type === t).map(([m, i]) => opt(m, i)).join("")}</optgroup>`).join("");
        } else html += list.map(opt).join("");
        el.innerHTML = html;
      }
      if (cur.mag.length) { const def = cur.mag.findIndex(m => !m.aim && !m.vr); $("lmag").value = def >= 0 ? def : 0; }
      const counts = SLOTS.map(([, k]) => cur[k].length);
      $("lFit").textContent = `На ${w.n} стає: магазинів ${counts[0]}, дульних пристроїв ${counts[1]}, рукояток ${counts[2]}, сошок ${counts[3]}, прицілів ${counts[4]}. Сошки працюють тільки розкладені, точних відсотків для них у базах немає.`;
    }

    function parts() {
      return SLOTS.map(([id, key]) => { const i = +$(id).value; return i >= 0 ? cur[key][i] : null; }).filter(Boolean);
    }

    // [ключ, підпис, напрям: -1 = мінус це добре, 1 = плюс це добре]
    const STATS = [["vr", "Вертикальна віддача", -1], ["hr", "Горизонтальна віддача", -1], ["sp", "Розкид", -1], ["aim", "Час прицілювання", -1], ["sw", "Хитання прицілу", -1], ["eq", "Швидкість діставання", 1]];

    function draw() {
      const w = guns[+$("lw").value], ps = parts(), stance = +$("lstance").value, armor = +$("larmor").value;
      $("lTitle").textContent = w.n + " · " + WD.data.classes[w.c].n;
      $("lStats").innerHTML = STATS.map(([k, label, dir]) => {
        let m = ps.reduce((a, p) => a * (1 + (p[k] || 0) / 100), 1); // модифікатори множаться
        if (k === "vr" || k === "hr") m *= stance;
        const pct = (m - 1) * 100, good = dir < 0 ? pct < 0 : pct > 0, width = Math.min(50, Math.abs(pct));
        const col = Math.abs(pct) < .5 ? "var(--mute)" : good ? "var(--good)" : "var(--bad)";
        return `<div class="stat"><span>${label}</span><div class="bar"><span style="left:${pct < 0 ? 50 - width : 50}%;width:${width}%;background:${col}"></span><span style="left:50%;width:1px;background:var(--mute)"></span></div><b class="num" style="color:${col};text-align:right">${pct > 0 ? "+" : ""}${pct.toFixed(0)}%</b></div>`;
      }).join("");
      const cost = w.p + ps.reduce((a, p) => a + p.p, 0) + armor;
      const kg = ps.reduce((a, p) => a + p.kg, 0);
      const lvl = Math.max(w.lvl, ...ps.map(p => p.lvl));
      $("lSum").innerHTML = `<div><b>${money(cost)}</b><small>за одне життя</small></div><div><b>${kg.toFixed(2)} кг</b><small>вага модулів</small></div><div><b>${lvl}</b><small>макс. рівень для доступу</small></div>`;
      const d = +$("dist").value, v = WD.hit(w, d, "chest", "fmj", 0, 0), n = WD.shotsToKill(v);
      $("lDmg").textContent = `На ${d} м у груди без броні: ${v.toFixed(1)} урону, ${n} влуч., TTK ${WD.fmtTime(WD.ttk(w, n))}. Мінус — краще, крім швидкості діставання.`;
      drawSaved();
    }

    function buildText() {
      const w = guns[+$("lw").value];
      return [($("lname").value || "Білд") + ": " + w.n, ...parts().map(p => "• " + p.n), "• " + $("larmor").selectedOptions[0].text, $("lSum").innerText.replace(/\n+/g, " ")].join("\n");
    }
    function drawSaved() {
      $("lSaved").innerHTML = builds.map((b, i) => `<button type="button" data-i="${i}">${esc(b.name)}</button><button type="button" data-del="${i}" aria-label="Видалити ${esc(b.name)}">✕</button>`).join("");
    }

    $("lsave").addEventListener("click", () => {
      const b = { name: $("lname").value.trim() || guns[+$("lw").value].n, w: guns[+$("lw").value].n, mag: $("lmag").value, muz: $("lmuz").value, grip: $("lgrip").value, bipod: $("lbipod").value, sight: $("lsight").value, armor: $("larmor").value, stance: $("lstance").value };
      builds = builds.filter(x => x.name !== b.name);
      builds.push(b); saveBuilds();
      $("lMsg").textContent = "Збережено в цьому браузері.";
      drawSaved();
    });
    $("lSaved").addEventListener("click", e => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.del !== undefined) { builds.splice(+t.dataset.del, 1); saveBuilds(); drawSaved(); return; }
      const b = builds[+t.dataset.i], wi = guns.findIndex(w => w.n === b.w);
      if (wi < 0) return;
      $("lw").value = wi; fillSlots();
      ["mag", "muz", "grip", "bipod", "sight", "armor", "stance"].forEach(k => { const el = $("l" + k); if ([...el.options].some(o => o.value === b[k])) el.value = b[k]; });
      $("lname").value = b.name; draw();
      $("lMsg").textContent = "Завантажено: " + b.name;
    });
    $("lcopy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(buildText()); $("lMsg").textContent = "Скопійовано, можна вставити в Discord."; }
      catch (e) { $("lMsg").textContent = "Не вдалося скопіювати, виділи текст вручну."; }
    });
    $("lw").addEventListener("input", () => { fillSlots(); draw(); });
    ["lmag", "lmuz", "lgrip", "lbipod", "lsight", "larmor", "lstance"].forEach(id => $(id).addEventListener("input", draw));
    $("dist").addEventListener("input", () => { $("distOut").textContent = $("dist").value + " м"; draw(); });

    // Завантажити збірку: зброя + модулі (назви або їх початок)
    function load(wName, partNames, name) {
      const wi = guns.findIndex(w => w.n === wName);
      if (wi < 0) return false;
      $("lw").value = wi;
      fillSlots();
      (partNames || []).forEach(part => {
        for (const [id, key] of SLOTS) {
          const i = cur[key].findIndex(m => m.n.startsWith(part));
          if (i >= 0) { $(id).value = i; break; }
        }
      });
      $("lname").value = name || wName;
      draw();
      return true;
    }

    // ?w=M4&p=STANAG 20|TDG Vertical — так сюди ведуть збірки зі сторінок ролей
    const wParam = opts.params ? WD.param("w") : null;
    if (!(wParam && load(wParam, (WD.param("p") || "").split("|").filter(Boolean)))) { fillSlots(); draw(); }
    return { load };

  };
})();
