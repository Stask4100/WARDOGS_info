// =====================================================================
// СПІЛЬНА ШАПКА, НАВІГАЦІЯ І ФУТЕР для всіх сторінок
// Підключається першим рядком у <body>. Поточна сторінка: <body data-page="...">
// =====================================================================
(function () {
  const page = document.body.dataset.page || "";
  const TOOLS = [
    ["damage", "Урон на відстані"],
    ["loadout", "Конструктор"],
    ["weapons", "Зброя і топ"],
    ["mechanics", "Приховані механіки"],
    ["maps", "Карти"],
    ["farm", "Прокачка і фарм"]
  ];
  const link = (key, label) => `<a href="${key}.html"${page === key ? ' aria-current="page"' : ""}>${label}</a>`;

  document.body.insertAdjacentHTML("afterbegin", `
<header class="site">
  <div class="wrap top">
    <a class="logo" href="index.html">WARDOGS <b>шпаргалка</b></a>
    <p>Season 3 · патч 0.3.3 (10 грудня 2026)</p>
  </div>
</header>
<nav class="site" aria-label="Сторінки"><div class="wrap">
  ${link("index", "Головна")}
  <span class="sep">Ролі</span>
  ${WD.data.roles.map(r => link(r.key, r.n)).join("")}
  <span class="sep">Інструменти</span>
  ${TOOLS.map(t => link(t[0], t[1])).join("")}
</div></nav>`);

  document.addEventListener("DOMContentLoaded", () => {
    document.body.insertAdjacentHTML("beforeend", `
<footer class="site"><div class="wrap">
  <p>Фанатська шпаргалка, не пов’язана з BULKHEAD чи Team17. Гра в ранньому доступі: якщо цифра в грі інша, вір грі. Збережені білди лежать тільки в цьому браузері.</p>
  <p>Дані: <a href="https://wardogs.tools">wardogs.tools</a> · <a href="https://wardogtools.gg/methodology/weapons/">wardogtools.gg</a> · <a href="https://wardo.gs/damage/">wardo.gs</a> · <a href="https://lfcarry.com/guides/wardogs-season-3-patch-notes">патчноути Season 3</a> · <a href="https://egw.news/gaming/news/39070/wardogs-patch-033-buffs-dmrs-changes-tanks-and-add-pi8VXcYXg">патч 0.3.3</a> · <a href="https://allthings.how/wardogs-how-to-farm-xp-fast-on-all-six-roles-level-35-unlocks/">allthings.how</a> · <a href="https://tposegaming.com/wardogs-recoil-guide/">tposegaming</a> · <a href="https://xgamingserver.com/blog/wardogs-map-guide/">xGamingServer</a></p>
</div></footer>`);
  });
})();
