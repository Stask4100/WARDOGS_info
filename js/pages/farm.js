// =====================================================================
// СТОРІНКА: прокачка і фарм (farm.html)
// =====================================================================
(function () {
  const { $, esc } = WD;
  const D = WD.data;
  const maxXp = Math.max(...D.xp.map(x => x[1]));

  $("xpBars").innerHTML = D.xp.map(([name, v]) =>
    `<div class="xprow"><span>${esc(name)}</span><div class="bar"><span style="left:0;width:${v / maxXp * 100}%;background:var(--acc)"></span></div><b class="num" style="text-align:right">${v}</b></div>`
  ).join("");

  $("farmT").innerHTML = `<tr><th>Спосіб</th><th>Роль</th><th>Старт</th><th>Що дає</th></tr>` +
    D.farm.map(r => `<tr>${r.map((c, i) => `<td>${i ? esc(c) : "<b>" + esc(c) + "</b>"}</td>`).join("")}</tr>`).join("");

  $("roleList").innerHTML = D.roles.map(r => {
    const top = r.xp.slice().sort((a, b) => b[1] - a[1])[0];
    return `<a class="card roleLink" href="${r.key}.html" style="--rc:${r.color}"><h3>${esc(r.n)} · ${esc(r.ua)}</h3><p>Найбільше XP: ${esc(top[0])} — <b>${top[1]}</b></p><span class="note">Відкрити сторінку ролі →</span></a>`;
  }).join("") +
    `<div class="card"><h3>Лайфхак</h3><p>Переходь у команду, що програє: їй більше треба перевезень, лікування й постачання, а в Season 3 вона ще й отримує знижку у вендорів. Кулдауну на зміну команди немає.</p></div>`;
})();
