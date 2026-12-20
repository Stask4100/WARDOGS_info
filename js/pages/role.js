// =====================================================================
// СТОРІНКА РОЛІ (assault.html, medic.html, support.html, recon.html,
// driver.html, pilot.html). Роль береться з <body data-page="...">
// Весь вміст — з js/data/roles.js, vehicles.js, equipment.js, weapons.js
// =====================================================================
(function () {
  const { $, esc, money } = WD;
  const role = WD.data.roles.find(r => r.key === document.body.dataset.page);
  if (!role) return;
  document.documentElement.style.setProperty("--rc", role.color);

  // Зброя, техніка і спорядження цієї ролі
  const weapons = WD.weaponRows.filter(w => role.classes.includes(w.c));
  const vehicles = WD.data.vehicles
    .map(v => ({ n: v[0], type: v[1], seats: v[2], p: v[3], role: v[4], lvl: v[5], u: v[6], gun: v[7], speed: v[8], hp: v[9] }))
    .filter(v => v.role === role.n);
  const gear = WD.data.equipment
    .map(e => ({ n: e[0], cat: e[1], role: e[2], lvl: e[3], p: e[4], u: e[5], kg: e[6] }))
    // Assault показує ще й загальнопіхотне спорядження (броня, C4, Молотов)
    .filter(e => e.role === role.n || (role.key === "assault" && e.role === "Infantry"));

  // ---------- Шапка ролі ----------
  const topXp = role.xp.slice().sort((a, b) => b[1] - a[1])[0];
  const items = weapons.length || vehicles.length;
  $("roleHero").innerHTML = `
    <div class="wrap heroGrid">
      <div>
        <p class="kicker">${esc(role.ua)}</p>
        <h1>${esc(role.n)}</h1>
        <p class="heroText">${esc(role.about)}</p>
      </div>
      <div class="heroFacts">
        <div><b>${topXp[1]} XP</b><small>${esc(topXp[0])}</small></div>
        <div><b>${items}</b><small>${weapons.length ? "стволів у ролі" : "одиниць техніки"}</small></div>
        ${gear.length ? `<div><b>${gear.length}</b><small>предметів спорядження</small></div>` : `<div><b>${Math.max(...vehicles.map(v => v.seats))}</b><small>макс. місць у техніці</small></div>`}
      </div>
    </div>`;
  document.title = `${role.n} · WARDOGS шпаргалка`;

  // ---------- Як качати ----------
  const maxXp = Math.max(...role.xp.map(x => x[1]));
  $("roleXp").innerHTML = role.xp.map(([a, v]) =>
    `<div class="xprow"><span>${esc(a)}</span><div class="bar"><span style="left:0;width:${v / maxXp * 100}%;background:var(--rc)"></span></div><b class="num" style="text-align:right">${v}</b></div>`
  ).join("") + `<p class="note">Усередині Control Zone корисні дії дають подвійний XP. На повних серверах XP більше.</p>`;
  $("roleTips").innerHTML = role.tips.map(t => `<li>${esc(t)}</li>`).join("");

  // ---------- Збірки ----------
  // Перевірка: чи стає модуль із roles.js на зброю (підказка, якщо помилилися в даних)
  const fitsPart = (w, part) => !w.n || Object.values(WD.partsFor(w)).some(list => list.some(m => m.n.startsWith(part)));
  $("roleBuilds").innerHTML = role.builds.map(b => {
    if (b.vehicle) {
      const v = vehicles.find(x => x.n === b.vehicle) || {};
      return `<div class="card build"><p class="kicker">${esc(b.n)}</p><h3>${esc(b.vehicle)}</h3>
        <p class="specs">${v.seats ?? "?"} місць · ${v.speed ?? "?"} км/год · ${v.hp ?? "?"} HP · ${money(v.p)} · ${v.lvl ? "рів. " + v.lvl : "одразу"}</p><p>${esc(b.why)}</p></div>`;
    }
    const w = weapons.find(x => x.n === b.w) || WD.weaponRows.find(x => x.n === b.w) || {};
    const q = "loadout.html?w=" + encodeURIComponent(b.w) + (b.parts.length ? "&p=" + encodeURIComponent(b.parts.join("|")) : "");
    return `<div class="card build"><p class="kicker">${esc(b.n)}</p><h3>${esc(b.w)}</h3>
      <p class="specs">${w.d ?? "?"} урону · ${w.rpm ?? "?"} RPM · ${money(w.p)} · рів. ${w.lvl ?? "?"}</p>
      ${b.parts.length ? `<ul class="parts">${b.parts.map(p => fitsPart(w, p) ? `<li>${esc(p)}</li>` : `<li class="warn">${esc(p)} — не стає на цю зброю</li>`).join("")}</ul>` : ""}
      <p>${esc(b.why)}</p><div class="btnRow"><button type="button" class="btn" data-build="${role.builds.indexOf(b)}">Зібрати тут</button><a class="btnLine" href="${q}">На окремій сторінці</a></div></div>`;
  }).join("");

  // ---------- Таблиця зброї або техніки ----------
  if (weapons.length) {
    $("roleTableTitle").textContent = "Зброя ролі";
    $("roleTable").innerHTML = `<thead><tr><th>Зброя</th><th>Клас</th><th>Урон</th><th>RPM</th><th>Влуч.</th><th>TTK</th><th>100% до</th><th>Ціна</th><th>Рівень</th><th>Розблок.</th></tr></thead><tbody>` +
      weapons.slice().sort((a, b) => a.lvl - b.lvl).map(w => `<tr><td><b>${esc(w.n)}</b></td><td>${w.cls}</td><td class="num">${w.d}</td><td class="num">${w.rpm}</td><td class="num">${w.stk ?? "—"}</td><td class="num">${w.ttk == null ? "—" : WD.fmtTime(w.ttk)}</td><td class="num">${w.range ? w.range + " м" : "—"}</td><td class="num">${money(w.p)}</td><td class="num">${w.lvl}</td><td class="num">${money(w.u)}</td></tr>`).join("") + `</tbody>`;
  } else {
    $("roleTableTitle").textContent = role.n === "Pilot" ? "Вертольоти" : "Наземна техніка";
    $("roleTable").innerHTML = `<thead><tr><th>Техніка</th><th>Тип</th><th>Місць</th><th>Швидкість</th><th>HP</th><th>Озброєння</th><th>Ціна</th><th>Рівень</th><th>Розблок.</th></tr></thead><tbody>` +
      vehicles.map(v => `<tr><td><b>${esc(v.n)}</b></td><td>${v.type}</td><td class="num">${v.seats}</td><td class="num">${v.speed} км/год</td><td class="num">${v.hp}</td><td>${esc(v.gun)}</td><td class="num">${money(v.p)}</td><td class="num">${v.lvl || "—"}</td><td class="num">${money(v.u)}</td></tr>`).join("") + `</tbody>`;
  }

  // ---------- Спорядження ----------
  if (gear.length) {
    $("roleGear").innerHTML = `<thead><tr><th>Предмет</th><th>Категорія</th><th>Рівень</th><th>Ціна</th><th>Розблок.</th><th>Вага</th></tr></thead><tbody>` +
      gear.map(e => `<tr><td><b>${esc(e.n)}</b></td><td>${e.cat}</td><td class="num">${e.lvl}</td><td class="num">${money(e.p)}</td><td class="num">${money(e.u)}</td><td class="num">${e.kg} кг</td></tr>`).join("") + `</tbody>`;
  } else {
    $("roleGearBox").hidden = true;
  }

  // ---------- Драбина розблокувань ----------
  const ladder = [
    ...weapons.map(w => ({ lvl: w.lvl, n: w.n, kind: w.cls, u: w.u })),
    ...vehicles.map(v => ({ lvl: v.lvl, n: v.n, kind: v.type, u: v.u })),
    ...gear.map(e => ({ lvl: e.lvl, n: e.n, kind: e.cat, u: e.u }))
  ].filter(x => x.lvl > 0).sort((a, b) => a.lvl - b.lvl || a.u - b.u);
  const free = [...weapons, ...vehicles].filter(x => !x.lvl).map(x => x.n);
  $("roleLadder").innerHTML =
    (free.length ? `<p class="note">Доступно одразу: ${free.map(esc).join(", ")}.</p>` : "") +
    `<ol class="ladder">` + ladder.map(x => `<li><span class="lv">${x.lvl}</span><div><b>${esc(x.n)}</b><small>${esc(x.kind)} · розблокування ${money(x.u)}</small></div></li>`).join("") + `</ol>`;

  // ---------- Конструктор зброї класу ----------
  if (weapons.length) {
    const roleGuns = WD.guns.filter(w => role.classes.includes(w.c));
    const firstBuild = role.builds.find(b => b.w);
    const lo = WD.mountLoadout($("roleLoadout"), { guns: roleGuns, start: firstBuild ? firstBuild.w : roleGuns[0].n });
    if (firstBuild) lo.load(firstBuild.w, firstBuild.parts, firstBuild.n);
    $("roleBuilds").addEventListener("click", e => {
      const btn = e.target.closest("[data-build]"); if (!btn) return;
      const b = role.builds[+btn.dataset.build];
      if (lo.load(b.w, b.parts, b.n)) $("roleLoadoutBox").scrollIntoView();
    });
  } else {
    $("roleLoadoutBox").hidden = true;
  }

  // ---------- Скільки заробляєш ----------
  WD.mountEarnings($("roleEarn"), role.key);
})();
