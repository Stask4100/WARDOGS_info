// =====================================================================
// ЯДРО: перетворення даних, модель урону, спільні функції
// =====================================================================
(function () {
  const D = WD.data;

  // ---------- Перетворення масивів з data/*.js в об'єкти ----------
  WD.weapons = D.weapons.map(a => ({
    n: a[0], c: a[1], d: a[2], rpm: a[3], lvl: a[4], p: a[5], u: a[6],
    f: a[7], m: a[8], e: a[9], fl: a[10], ok: !!a[11], mags: a[12]
  }));
  WD.guns = WD.weapons.filter(w => w.c !== "LAU"); // без гранатометів
  // «fits»: назва групи з fitGroups або назви зброї через |
  const fits = f => (D.fitGroups[f] || f).split("|");
  WD.mags = D.mags.map(a => ({ k: a[0], n: a[1], aim: a[2], vr: a[3], hr: a[4], eq: a[5], sw: a[6], sp: 0, kg: a[7], lvl: a[8], p: a[9] }));
  WD.muzzles = D.muzzles.map(a => ({ n: a[0], type: a[1], vr: a[2], hr: a[3], sp: a[4], aim: a[5], eq: 0, sw: 0, kg: a[6], lvl: a[7], p: a[8], fits: fits(a[9]) }));
  WD.grips = D.grips.map(a => ({ n: a[0], vr: a[1], hr: a[2], sp: a[3], aim: a[4], eq: a[5], sw: a[6], kg: a[7], lvl: a[8], p: a[9], fits: fits(a[10]) }));
  WD.bipods = D.bipods.map(a => ({ n: a[0], vr: 0, hr: 0, sp: 0, aim: 0, eq: 0, sw: 0, kg: a[1], lvl: a[2], p: a[3], fits: fits(a[4]) }));
  WD.sights = D.sights.map(a => ({ n: a[0] + " · " + a[1], name: a[0], zoom: a[1], aim: a[2], vr: 0, hr: 0, eq: 0, sw: 0, sp: 0, kg: a[3], lvl: a[4], p: a[5], fits: fits(a[6]) }));

  // Усі модулі, що ставляться на конкретний ствол, по слотах
  WD.partsFor = function (w) {
    const keys = w.mags ? w.mags.split("|") : [];
    const ok = list => list.filter(m => m.fits.includes(w.n));
    return {
      mag: WD.mags.filter(m => keys.includes(m.k)),
      muzzle: ok(WD.muzzles),
      grip: ok(WD.grips),
      bipod: ok(WD.bipods),
      sight: ok(WD.sights)
    };
  };

  // ---------- Утиліти ----------
  WD.$ = id => document.getElementById(id);
  WD.money = v => v ? "$" + v.toLocaleString("uk-UA") : "безкошт.";
  WD.esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  WD.options = list => list.map((w, i) => `<option value="${i}">${WD.esc(w.n)}</option>`).join("");
  // Випадний список зброї, згрупований за класами. value = індекс у list
  WD.weaponOptions = list => Object.entries(D.classes).map(([k, c]) => {
    const items = list.map((w, i) => [w, i]).filter(([w]) => w.c === k);
    return items.length ? `<optgroup label="${c.g} · ${c.r}">${items.map(([w, i]) => `<option value="${i}">${WD.esc(w.n)}</option>`).join("")}</optgroup>` : "";
  }).join("");
  WD.fmtTime = t => t === Infinity ? "—" : t === 0 ? "миттєво" : t.toFixed(2) + " с";

  // ---------- Модель урону ----------
  const HP = 100; // здоров'я гравця

  // Частка урону, що лишилась на дистанції d (1 = 100%)
  WD.falloff = function (w, d) {
    if (d <= w.f) return 1;
    if (w.m) { // двоступенева крива (ПП): 100% → 60% → мінімум
      if (d <= w.m) return 1 - .4 * (d - w.f) / (w.m - w.f);
      if (d >= w.e) return w.fl;
      return .6 - (.6 - w.fl) * (d - w.m) / (w.e - w.m);
    }
    if (d >= w.e) return w.fl;
    return 1 - (1 - w.fl) * (d - w.f) / (w.e - w.f);
  };

  // ---------- Зони тіла, броня і набої (дані в js/data/ballistics.js) ----------
  const B = D;
  // Калібр зброї для бронебійних набоїв: high / mid / low
  WD.caliber = w => (B.caliberByName || {})[w.n] || (B.caliberByClass || {})[w.c] || "mid";
  // Множник зони відносно верху грудей. Старі ключі: belly = середина торсу, limb = плече/стегно
  const ALIAS = { belly: "midT", limb: "uarm" };
  WD.zoneMul = function (w, zone) {
    const head = D.classes[w.c].h;
    zone = ALIAS[zone] || zone;
    if (zone === "head") return head;
    if (zone === "neck") return head * (B.neckFromHead || .75);
    const z = (B.bodyZones || []).find(x => x[0] === zone);
    return z ? z[2] : 1;
  };
  // Урон після броні. raw — урон влучання без набоїв і броні, red — захист броні (0.3 = 30%),
  // isHelm — влучання в шолом, cal — калібр. Якщо броні немає або вона зламана — red = 0.
  WD.armorDamage = function (raw, ammo, red, isHelm, cal) {
    const R = (B.ammoRules || {})[ammo] || { dmg: 1 };
    if (!red) return raw * R.dmg;
    if (ammo === "ap") return raw * R.dmg * (1 - red * (1 - ((B.apIgnore || {})[cal] || .4)));
    if (ammo === "hp") {
      const h = B.hpArmor;
      return raw * R.dmg * (1 - (isHelm ? h.helm : h.vest)) * (1 - h.extra) * (1 - Math.min(.9, red * h.armorMul));
    }
    return raw * (1 - red);
  };

  // Урон одного влучання. vest/helm — відсоток броні (0, 30, 40, 50, 60)
  WD.hit = function (w, d, zone, ammoKey, vest, helm) {
    const raw = w.d * WD.zoneMul(w, zone) * WD.falloff(w, d);
    const armor = zone === "head" ? helm : zone === "limb" ? 0 : vest;
    return WD.armorDamage(raw, ammoKey, armor / 100, zone === "head", WD.caliber(w));
  };
  WD.shotsToKill = dmg => dmg > 0 ? Math.ceil(HP / dmg - 1e-9) : Infinity;
  WD.ttk = (w, n) => n === Infinity ? Infinity : (n - 1) * 60 / w.rpm;

  // Таблиця зброї з обчисленими колонками (DPS, влучання, TTK...)
  WD.weaponRows = WD.weapons.map(w => {
    const launcher = w.c === "LAU";
    const n = launcher ? null : WD.shotsToKill(w.d);
    return {
      ...w,
      cls: D.classes[w.c].n,
      head: launcher || w.c === "SG" ? null : Math.round(w.d * D.classes[w.c].h),
      dps: launcher ? null : Math.round(w.d * w.rpm / 60),
      stk: n,
      ttk: n ? WD.ttk(w, n) : null,
      range: launcher ? null : w.f
    };
  });

  // Параметр з адреси сторінки: damage.html?dist=150 → WD.param("dist") = "150"
  WD.param = name => new URLSearchParams(location.search).get(name);

  // Спільний стан калькулятора урону
  WD.state = { zone: "chest", ammo: "fmj", scale: 600 };

  // Мобільні таблиці (.stack): підписує клітинки назвами колонок
  new MutationObserver(() => {
    for (const c of document.querySelectorAll(".stack td:not([data-l])")) {
      let i = 0, p = c;
      while ((p = p.previousElementSibling)) i += p.colSpan;
      c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || "";
    }
  }).observe(document, { childList: true, subtree: true });
})();
