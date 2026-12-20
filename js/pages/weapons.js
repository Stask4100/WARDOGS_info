// =====================================================================
// СТОРІНКА: зброя (weapons.html) — таблиця всієї зброї
// =====================================================================
(function () {
  const { $, esc, money } = WD;
  const CL = WD.data.classes;

  const rows = WD.weaponRows; // обчислюються в core.js

  // Колонки: [ключ, заголовок]. Щоб додати колонку — додай рядок сюди і клітинку в cell()
  const COLS = [["n", "Зброя"], ["cls", "Клас"], ["d", "Урон"], ["head", "Голова"], ["rpm", "RPM"], ["dps", "DPS"], ["stk", "Влуч."], ["ttk", "TTK"], ["range", "100% до"], ["p", "Ціна"], ["lvl", "Рівень"], ["u", "Розблок."]];
  const cell = (r, k) => {
    switch (k) {
      case "n": return `<b>${esc(r.n)}</b>`;
      case "ttk": return r.ttk == null ? "—" : WD.fmtTime(r.ttk);
      case "range": return r.range == null ? "—" : r.range + " м" + (r.ok ? ' <span class="tag c">файли</span>' : "");
      case "p": case "u": return money(r[k]);
      default: return r[k] ?? "—";
    }
  };

  let sortKey = "dps", sortDir = -1;
  $("wc").innerHTML = `<option value="">Усі класи</option>` + Object.entries(CL).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join("");

  function draw() {
    const q = $("wq").value.toLowerCase(), c = $("wc").value;
    const list = rows
      .filter(r => (!c || r.c === c) && r.n.toLowerCase().includes(q))
      .sort((a, b) => {
        const x = a[sortKey], y = b[sortKey];
        if (x == null) return 1; if (y == null) return -1;
        return (typeof x === "string" ? x.localeCompare(y) : x - y) * sortDir;
      });
    $("wt").innerHTML =
      `<thead><tr>${COLS.map(([k, l]) => `<th data-k="${k}" aria-sort="${sortKey === k ? (sortDir > 0 ? "ascending" : "descending") : "none"}">${l}${sortKey === k ? (sortDir > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}</tr></thead>` +
      `<tbody>` + list.map(r => `<tr>${COLS.map(([k]) => `<td class="${k === "n" || k === "cls" ? "" : "num"}">${cell(r, k)}</td>`).join("")}</tr>`).join("") + `</tbody>`;
  }

  $("wt").addEventListener("click", e => {
    const th = e.target.closest("th"); if (!th) return;
    const k = th.dataset.k;
    if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = typeof rows[0][k] === "string" ? 1 : -1; }
    draw();
  });
  $("wq").addEventListener("input", draw);
  $("wc").addEventListener("input", draw);
  draw();

  // ---------- Спорядження (усі предмети з equipment.js) ----------
  const ROLE_UA = { Medic: "Medic", Support: "Support", Recon: "Recon", Infantry: "піхота", "": "—" };
  const gear = WD.data.equipment.map(e => ({ n: e[0], cat: e[1], role: e[2], lvl: e[3], p: e[4], u: e[5], kg: e[6] }));
  const cats = [...new Set(gear.map(g => g.cat))];
  $("gc").innerHTML = `<option value="">Усі категорії</option>` + cats.map(c => `<option>${esc(c)}</option>`).join("");
  function drawGear() {
    const c = $("gc").value;
    $("gt").innerHTML = `<thead><tr><th>Предмет</th><th>Категорія</th><th>Роль</th><th>Рівень</th><th>Ціна</th><th>Розблок.</th><th>Вага</th></tr></thead><tbody>` +
      gear.filter(g => !c || g.cat === c).map(g => `<tr><td><b>${esc(g.n)}</b></td><td>${esc(g.cat)}</td><td>${ROLE_UA[g.role] ?? esc(g.role)}</td><td class="num">${g.lvl || "—"}</td><td class="num">${money(g.p)}</td><td class="num">${money(g.u)}</td><td class="num">${g.kg ? g.kg + " кг" : "—"}</td></tr>`).join("") + `</tbody>`;
  }
  $("gc").addEventListener("input", drawGear);
  drawGear();

  // ---------- Що стає на ствол ----------
  const guns = WD.guns;
  $("fw").innerHTML = WD.weaponOptions(guns);
  $("fw").value = guns.findIndex(w => w.n === "AK74");
  const LABELS = { vr: "верт.", hr: "гориз.", sp: "розкид", aim: "приціл.", eq: "діставання", sw: "хитання" };
  const effects = m => Object.keys(LABELS).filter(k => m[k]).map(k => {
    const good = k === "eq" ? m[k] > 0 : m[k] < 0;
    return `<span class="${good ? "good" : "bad"}">${LABELS[k]} ${m[k] > 0 ? "+" : ""}${m[k]}%</span>`;
  }).join(" ");
  function drawFit() {
    const w = guns[+$("fw").value], p = WD.partsFor(w);
    $("fwGo").href = "loadout.html?w=" + encodeURIComponent(w.n);
    const SL = [["Магазини", p.mag], ["Дульні пристрої", p.muzzle], ["Рукоятки", p.grip], ["Сошки", p.bipod], ["Прицілі", p.sight]];
    $("fitGrid").innerHTML = SL.map(([t, list]) => `<div class="card"><h3>${t} <span class="tag">${list.length}</span></h3>` +
      (list.length ? `<ul class="fitList">${list.map(m => `<li><b>${esc(m.n)}</b><small>${m.type ? esc(m.type) + " · " : ""}рів. ${m.lvl} · ${money(m.p)}</small><small>${effects(m) || "без зміни статів"}</small></li>`).join("")}</ul>` : `<p class="note">Нічого не стає.</p>`) +
      `</div>`).join("");
  }
  $("fw").addEventListener("input", drawFit);
  drawFit();
})();
