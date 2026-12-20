// =====================================================================
// СТОРІНКА: зброя (weapons.html) — тір-лист і рейтинги
// =====================================================================
(function () {
  const { $, esc, money } = WD;

  $("tierList").innerHTML = WD.data.tiers.map(([t, color, items]) =>
    `<div class="tier"><b style="background:${color}">${t}</b><div class="items">${items.map(([n, d]) => `<div class="chip"><strong>${esc(n)}</strong><span>${esc(d)}</span></div>`).join("")}</div></div>`
  ).join("");

  // Стрілецька зброя без гранатометів, дробовиків і лука
  const shoot = WD.weaponRows.filter(r => !["LAU", "SG", "BOW"].includes(r.c));

  // Урон за долар: тільки основна зброя, без безкоштовної
  const value = shoot.filter(r => r.p > 0 && r.c !== "PIS")
    .map(r => ({ ...r, v: r.dps / r.p * 1000 }))
    .sort((a, b) => b.v - a.v).slice(0, 8);
  $("valueT").innerHTML = `<tr><th>Зброя</th><th>DPS</th><th>Ціна</th><th>DPS на $1000</th></tr>` +
    value.map(r => `<tr><td>${esc(r.n)}</td><td class="num">${r.dps}</td><td class="num">${money(r.p)}</td><td class="num"><b>${r.v.toFixed(0)}</b></td></tr>`).join("");

  // Найшвидше вбивство (без ваншотів)
  const fast = shoot.filter(r => r.ttk > 0).sort((a, b) => a.ttk - b.ttk).slice(0, 8);
  $("ttkT").innerHTML = `<tr><th>Зброя</th><th>Влучань</th><th>TTK</th><th>Ціна</th></tr>` +
    fast.map(r => `<tr><td>${esc(r.n)}</td><td class="num">${r.stk}</td><td class="num"><b>${WD.fmtTime(r.ttk)}</b></td><td class="num">${money(r.p)}</td></tr>`).join("");
})();
