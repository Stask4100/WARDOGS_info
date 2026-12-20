// =====================================================================
// СТОРІНКА: конструктор лоадауту (loadout.html) + смуги магазинів
// Сам конструктор — у js/widgets/loadout.js
// =====================================================================
(function () {
  const { $, esc } = WD;
  WD.mountLoadout($("loadoutApp"), { params: true });

  // ---------- Смуги «магазин впливає на віддачу» ----------
  const groups = ["STANAG", "AK74", "FAL", "MP5", "AMP-9", "Super-45", "M14", "Galil"];
  $("magBars").innerHTML = groups.map(g => {
    const ms = WD.mags.filter(m => m.k === g);
    return `<div style="margin-bottom:12px"><b style="font-size:14px">${g}</b>` + ms.map(m => {
      const width = Math.min(50, Math.abs(m.vr) * 1.8), col = m.vr < 0 ? "var(--good)" : m.vr > 0 ? "var(--bad)" : "var(--mute)";
      return `<div class="stat"><span>${esc(m.n)}</span><div class="bar"><span style="left:${m.vr < 0 ? 50 - width : 50}%;width:${width || .5}%;background:${col}"></span><span style="left:50%;width:1px;background:var(--mute)"></span></div><b class="num" style="color:${col};text-align:right">${m.vr > 0 ? "+" : ""}${m.vr}%</b></div>`;
    }).join("") + `</div>`;
  }).join("") + `<p class="note" style="margin:0">Наприклад, STANAG 20 на M4 або T-21 дає −16% вертикальної віддачі, −22% хитання і −15% часу прицілювання; STANAG 60 — навпаки +19%, +21% і +19%.</p>`;
})();
