// =====================================================================
// СТОРІНКА: калькулятор урону на відстані (damage.html)
// =====================================================================
(function () {
  const { $, esc, guns, state: st } = WD;
  const COLORS = ["#ff7a3d", "#8fd16a", "#6cc4ff"];

  // Кнопки-перемикачі (зона, набої, масштаб)
  function segment(id, items, key) {
    const el = $(id);
    el.innerHTML = items.map(i => `<button type="button" data-v="${i[0]}">${i[1]}</button>`).join("");
    const sync = () => el.querySelectorAll("button").forEach(b => b.classList.toggle("on", String(st[key]) === b.dataset.v));
    el.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      st[key] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
      sync(); draw();
    });
    sync();
    return sync;
  }

  ["w1", "w2", "w3"].forEach((id, k) => { $(id).innerHTML = (k ? '<option value="-1">—</option>' : "") + WD.weaponOptions(guns); });
  $("w1").value = guns.findIndex(w => w.n === "M4");
  $("w2").value = guns.findIndex(w => w.n === "FAL");
  $("w3").value = guns.findIndex(w => w.n === "MP5");
  segment("zone", WD.data.zones, "zone");
  segment("ammo", WD.data.ammo, "ammo");
  if (WD.param("scale")) st.scale = +WD.param("scale");
  segment("scale", [[150, "150 м"], [600, "600 м"], [1200, "1200 м"], [2500, "2500 м"]], "scale");
  ["w1", "w2", "w3", "vest", "helm"].forEach(id => $(id).addEventListener("input", draw));
  $("dist").addEventListener("input", draw);
  // damage.html?dist=150&scale=150 — так сюди веде кнопка зі сторінки карт
  if (WD.param("dist")) $("dist").value = WD.param("dist");


  const selected = () => ["w1", "w2", "w3"].map(id => +$(id).value).filter(i => i >= 0).map(i => guns[i]);

  function draw() {
    const sel = selected(), vest = +$("vest").value, helm = +$("helm").value, dist = +$("dist").value;
    $("distOut").textContent = dist + " м";

    // Графік
    const svg = $("chart"), W = svg.clientWidth || 600, H = 380, pl = 44, pr = 12, pt = 14, pb = 34, max = st.scale;
    const lines = sel.map(w => {
      const pts = [];
      for (let i = 0; i <= 120; i++) { const d = max * i / 120; pts.push([d, WD.hit(w, d, st.zone, st.ammo, vest, helm)]); }
      return pts;
    });
    let ymax = Math.max(10, ...lines.flat().map(p => p[1]));
    ymax = Math.ceil(ymax / 10) * 10;
    const x = d => pl + (W - pl - pr) * d / max, y = v => pt + (H - pt - pb) * (1 - v / ymax);

    let g = `<g font-size="12" fill="#b9bca4">`;
    for (let i = 0; i <= 5; i++) { const v = ymax * i / 5; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#3a4733"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`; }
    const step = max / (W < 480 ? 3 : 6);
    for (let d = 0; d <= max + 1; d += step) g += `<text x="${x(d)}" y="${H - 12}" text-anchor="middle">${Math.round(d)} м</text>`;
    g += `</g>`;
    if (ymax >= 100) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(100)}" y2="${y(100)}" stroke="#ff7a3d" stroke-dasharray="2 4"/><text x="${W - pr}" y="${y(100) - 5}" text-anchor="end" font-size="12" fill="#ff7a3d">100 HP — ваншот</text>`;
    [50, 34, 25].forEach(v => {
      if (v < ymax && v > ymax * .08) g += `<text x="${pl + 4}" y="${y(v) - 4}" font-size="11" fill="#7f8670">${Math.ceil(100 / v)} влуч.</text><line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#56634b" stroke-dasharray="1 5"/>`;
    });
    lines.forEach((pts, k) => {
      g += `<polyline fill="none" stroke="${COLORS[k]}" stroke-width="3" ${sel[k].ok ? "" : 'stroke-dasharray="7 5"'} points="${pts.map(p => x(p[0]).toFixed(1) + "," + y(p[1]).toFixed(1)).join(" ")}"/>`;
    });
    if (dist <= max) g += `<line x1="${x(dist)}" x2="${x(dist)}" y1="${pt}" y2="${H - pb}" stroke="#ece6d2" stroke-opacity=".5"/>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = g;

    $("legend").innerHTML = sel.map((w, k) => `<span><i style="background:${COLORS[k]}"></i>${esc(w.n)}${w.ok ? "" : " (оцінка)"}</span>`).join("");

    // Таблиця на вибраній дистанції
    $("dmgTable").innerHTML = `<tr><th>На ${dist} м</th><th>Урон</th><th>Влучань</th><th>TTK</th><th>Ціна/життя</th></tr>` +
      sel.map((w, k) => {
        const v = WD.hit(w, dist, st.zone, st.ammo, vest, helm), n = WD.shotsToKill(v);
        return `<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${COLORS[k]};margin-right:6px"></i>${esc(w.n)}</td><td class="num">${v.toFixed(1)}</td><td class="num">${n}</td><td class="num">${WD.fmtTime(WD.ttk(w, n))}</td><td class="num">${WD.money(w.p)}</td></tr>`;
      }).join("");
  }

  WD.drawDamage = draw;
  new ResizeObserver(draw).observe($("chart"));
})();
