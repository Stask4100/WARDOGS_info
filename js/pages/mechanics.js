// =====================================================================
// СТОРІНКА: приховані механіки (mechanics.html)
// =====================================================================
(function () {
  const { $, esc } = WD;
  $("hidList").innerHTML = WD.data.hidden.map(([title, fromFiles, text]) =>
    `<div class="card"><span class="tag ${fromFiles ? "c" : ""}">${fromFiles ? "файли / патч" : "тести гравців"}</span><h3 style="margin-top:8px">${esc(title)}</h3><p>${esc(text)}</p></div>`
  ).join("");
})();
