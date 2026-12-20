// =====================================================================
// ВІДЖЕТ: калькулятор заробітку (гроші й XP) для сторінки ролі
// Використання: WD.mountEarnings(елемент, "driver")
// Усі числа — з js/data/economy.js
// =====================================================================
(function () {
  const E = WD.data.economy;
  const { esc, money } = WD;
  const ZN = E.zones;

  // Які блоки показувати для якої ролі
  const BLOCKS = {
    assault: ["kill", "distance", "common"],
    medic:   ["kill", "revive", "common"],
    support: ["kill", "build", "common"],
    recon:   ["kill", "distance", "spot", "common"],
    driver:  ["apc", "logistics", "common"],
    pilot:   ["logistics", "common"]
  };
  // Зброя для калькулятора вбивства: [ключ, назва, чи є бонус штурмової, чи діє дальність]
  const KILL_WEAPONS = {
    assault: [["AR", "Штурмова гвинтівка", 1, 1], ["PIS", "Пістолет", 0, 0]],
    medic:   [["SMG", "Пістолет-кулемет", 0, 0]],
    support: [["LMG", "Кулемет", 0, 0], ["SG", "Дробовик", 0, 0], ["LAU", "Гранатомет", 0, 0]],
    recon:   [["DMR", "Марксманська", 0, 1], ["SR", "Снайперська", 0, 1], ["BOW", "Лук", 0, 0]]
  };

  WD.mountEarnings = function (root, roleKey) {
    const blocks = BLOCKS[roleKey] || ["common"];
    const zoneOpts = ZN.map((z, i) => `<option value="${i}">${z[1]}</option>`).join("");
    const parts = [];

    parts.push(`<div class="card econCtrl">
      <label>Твій бонус XP: <b id="eBonusOut">0%</b><input id="eBonus" type="range" min="0" max="200" step="10" value="0"></label>
      <label>Гравців на сервері: <b id="ePlayersOut">60</b><input id="ePlayers" type="range" min="10" max="100" step="5" value="60"></label>
      <p class="note">Бонус XP множить тільки досвід (бонус наздоганяння Season 3: +100% на рівнях ролі 1–5, до +10% на 31–36). Гроші залежать від заповненості сервера: менше 10 гравців — нічого, повна ставка від 60 (між ними рахую лінійно, це оцінка).</p>
    </div>`);

    if (blocks.includes("kill")) parts.push(`<div class="card">
      <h3>Скільки дає вбивство</h3>
      <div class="econForm">
        <label>Зброя<select id="kW">${KILL_WEAPONS[roleKey].map((w, i) => `<option value="${i}">${w[1]}</option>`).join("")}</select></label>
        <label>Де стоїш ти<select id="kMe">${zoneOpts}</select></label>
        <label>Де ціль<select id="kTg">${zoneOpts}</select></label>
        <label>Вбивств підряд до цього<input id="kStreak" type="number" min="0" max="20" value="0"></label>
        <label id="kDistBox">Дистанція: <b id="kDistOut">100 м</b><input id="kDist" type="range" min="0" max="1200" step="25" value="100"></label>
        <label>Скільки разів уже вбивав цього гравця<input id="kRepeat" type="number" min="0" max="4" value="0"></label>
      </div>
      <div class="checks">
        <label class="chk"><input type="checkbox" id="kHead"> У голову</label>
        <label class="chk"><input type="checkbox" id="kRevenge"> Помста (він останнім убив тебе) ×2</label>
        <label class="chk"><input type="checkbox" id="kShut"> Обірвав його серію ×1.5</label>
      </div>
      <div class="econOut" id="kOut"></div>
      <h4>Убивство в груди / в голову залежно від зон</h4>
      <div class="scroll"><table id="kMatrix"></table></div>
      <p class="note">Серія: +$50 за кожне вбивство після першого, максимум +$250, додається до бази до множників. Повторні вбивства того самого гравця дають щоразу на 25% менше (до 4 разів). Якщо ціль підняли медики, від вбивства лишається 1%. Убивство свого коштує втричі більше, ніж дало б убивство ворога.</p>
    </div>`);

    if (blocks.includes("distance")) parts.push(`<div class="card">
      <h3>Бонус за дальність</h3>
      <p class="note">Тільки для гвинтівок (штурмових, марксманських, снайперських) і артилерії. Рахується до позиції цілі.</p>
      <div id="dBars"></div>
    </div>`);

    if (blocks.includes("revive")) parts.push(`<div class="card">
      <h3>Реанімації</h3>
      <div class="scroll"><table id="rTable"></table></div>
      <h4>Якщо піднімаєш того самого гравця знову</h4>
      <div id="rRepeat"></div>
      <p class="note">Перевʼязка тіммейта дає ${E.revive.xpBandage} XP. Лікування себе XP не дає.</p>
    </div>`);

    if (blocks.includes("spot")) parts.push(`<div class="card">
      <h3>Спотинг</h3>
      <div class="scroll"><table id="sTable"></table></div>
      <p class="note">Мітка — $${E.spot.mark}. Коли помічену ціль убʼє будь-хто з твоєї фракції, ти отримуєш гроші й ${E.spot.xpKilled} XP; у Hot Zone XP на 25% більше. Бінокль коштує $180.</p>
    </div>`);

    if (blocks.includes("build")) parts.push(`<div class="card">
      <h3>Будівництво і логістика для Support</h3>
      <ul class="tips">
        <li>Поставлений FOB — $1 000 і 200 XP (Season 3).</li>
        <li>Знищений ворожий FOB — $5 000.</li>
        <li>Стаціонарні точки (міномет, MG Nest, ПЗРК) у Season 3 платять $1 300, CIWS — $2 400.</li>
        <li>Палети: гроші й XP за доставку отримує той, хто привіз (водій чи пілот), за серію поспіль — більше. Калькулятор серій є на сторінках <a href="driver.html">Driver</a> і <a href="pilot.html">Pilot</a>.</li>
      </ul>
    </div>`);

    if (blocks.includes("apc")) parts.push(`<div class="card">
      <h3>Спавн-БТР: чому щоразу різні суми</h3>
      <div class="econForm">
        <label>Заспавнилось людей<input id="aN" type="number" min="0" max="60" value="10"></label>
        <label>З них прожили 10 секунд<input id="aSurv" type="number" min="0" max="60" value="7"></label>
      </div>
      <div class="econOut" id="aOut"></div>
      <ul class="tips">
        <li>Заїхав БТР у Control Zone — $${E.apc.enterZone.toLocaleString("uk-UA")} і ${E.apc.enterXp} XP.</li>
        <li>Кожен, хто заспавнився, — $${E.apc.spawn} і ${E.apc.spawnXp} XP. Якщо він прожив 10 секунд, — ще $${E.apc.survive} і ${E.apc.surviveXp} XP. Тому одне сповіщення буває на $250, а буває на $500: коли обидві виплати приходять разом.</li>
        <li>Сума ще залежить від зони (половина — де стоїть БТР, половина — де вийшла людина), від заповненості сервера і від серії людей поспіль (+$25 за кожного, до 25), звідси $300 і подібні «дивні» суми.</li>
        <li>Гравці кажуть, що ще ~10 хвилин після спавну частина виплат за вбивства цього тіммейта йде водію.</li>
      </ul>
    </div>`);

    if (blocks.includes("logistics")) {
      const air = roleKey === "pilot";
      parts.push(`<div class="card">
        <h3>Серії доставок ${air ? "вертольотом" : "наземною технікою"}</h3>
        <div class="econForm">
          <label>Що возиш<select id="lType">
            <option value="pallet">Палети</option>
            <option value="crate">Ящики постачання</option>
            <option value="passenger">Пасажири</option>
            ${air ? "" : '<option value="returnTrip">Повернення на базу</option>'}
          </select></label>
          <label id="lSurvBox">Вцілілих при поверненні<input id="lSurv" type="number" min="1" max="20" value="2"></label>
          <label class="chk" id="lFobBox"><input type="checkbox" id="lOffFob"> Скинуто не на FOB (×0.25)</label>
        </div>
        <div class="streakHead"><span>№ поспіль</span><span>XP</span><span>Гроші</span></div>
        <div id="lBars"></div>
        <div class="econOut" id="lTotal"></div>
        <p class="note">Серія — доставки однакового типу поспіль. Якщо замість поїздки назад респавнишся на базі, серію повернень втрачаєш. Надбавка росте до 10-ї доставки (пасажири — до 25-ї), далі тримається на максимумі. Повернення: $150 за кожного вцілілого (мінімум двоє), тому $300 → $400 → $500.</p>
      </div>`);
    }

    if (blocks.includes("common")) parts.push(`<div class="card">
      <h3>Гроші для всіх ролей</h3>
      <div class="scroll"><table id="cTable" class="stack"></table></div>
      <p class="note">Наприкінці матчу всі три фракції отримують гроші за місце: фіксовану суму плюс частку від того, що ти заробив за матч (максимум $100 000 бонусу). Якщо дожив до кінця зі спорядженням (після 20 очок), повертається 90% вартості лоадауту, крім набоїв і магазинів.</p>
    </div>`);

    root.innerHTML = `<div class="econGrid">${parts.join("")}</div>`;
    const $ = id => root.querySelector("#" + id);

    // ---------- спільні множники ----------
    const xpMul = () => 1 + (+$("eBonus").value) / 100;
    const cashMul = () => {
      const p = +$("ePlayers").value, c = E.common;
      return Math.max(0, Math.min(1, (p - c.minPlayers) / (c.fullPlayers - c.minPlayers)));
    };
    const zoneMul = (me, tg) => (ZN[me][2] + ZN[tg][2]) / 2;
    const distMul = d => E.distance.filter(x => d >= x[0]).pop()[1];
    const xp = v => Math.round(v * xpMul()).toLocaleString("uk-UA");
    const cash = v => money(Math.round(v * cashMul()));

    function drawKill() {
      if (!$("kW")) return;
      const w = KILL_WEAPONS[roleKey][+$("kW").value], k = E.kill;
      const head = $("kHead").checked, distOn = !!w[3];
      $("kDistBox").style.display = distOn ? "" : "none";
      $("kDistOut").textContent = $("kDist").value + " м";
      const base = (w[2] ? (head ? k.arHead : k.arBody) : (head ? k.head : k.body));
      const streak = Math.min(k.streakMax, Math.max(0, +$("kStreak").value) * k.streakStep);
      const rep = Math.min(k.repeatMax, Math.max(0, +$("kRepeat").value));
      const zm = zoneMul(+$("kMe").value, +$("kTg").value);
      const dm = distOn ? distMul(+$("kDist").value) : 1;
      let v = (base + streak) * zm * dm * (1 - k.repeatCut * rep);
      if ($("kRevenge").checked) v *= k.revenge;
      if ($("kShut").checked) v *= k.shutdown;
      $("kOut").innerHTML = `<div><b>${cash(v)}</b><small>гроші</small></div><div><b>${xp(head ? k.xpHead : k.xpBody)} XP</b><small>у роль зброї</small></div>
        <div><b>×${(zm * dm).toFixed(2).replace(/\.?0+$/, "")}</b><small>зона ${zm} × дальність ${dm}</small></div>`;
      // матриця зон
      const bb = w[2] ? k.arBody : k.body, bh = w[2] ? k.arHead : k.head;
      $("kMatrix").innerHTML = `<tr><th>Ти \\ ціль</th>${ZN.map(z => `<th>${z[1]}</th>`).join("")}</tr>` +
        ZN.map((a, i) => `<tr><th>${a[1]}</th>${ZN.map((b, j) => `<td class="num">${cash(bb * zoneMul(i, j))} / ${cash(bh * zoneMul(i, j))}</td>`).join("")}</tr>`).join("");
    }

    function drawDistance() {
      if (!$("dBars")) return;
      const max = E.distance[E.distance.length - 1][1];
      $("dBars").innerHTML = E.distance.map(([d, m], i) => {
        const next = E.distance[i + 1];
        return `<div class="xprow"><span>${next ? `${d}–${next[0] - 1} м` : `${d} м і далі`}</span><div class="bar"><span style="left:0;width:${m / max * 100}%;background:var(--rc,var(--acc))"></span></div><b class="num" style="text-align:right">×${m}</b></div>`;
      }).join("") + `<p class="note">Приклад: убивство в груди з марксманської на 400 м у ціль у Hot Zone, коли ти стоїш у Control Zone: $300 × 7.5 × 2 = ${cash(300 * 7.5 * 2)}.</p>`;
    }

    function drawRevive() {
      if (!$("rTable")) return;
      const r = E.revive;
      $("rTable").innerHTML = `<tr><th></th>${ZN.map(z => `<th>${z[1]}</th>`).join("")}<th>XP</th></tr>` +
        `<tr><th>Звичайна</th>${r.normal.map(v => `<td class="num">${cash(v)}</td>`).join("")}<td class="num">${xp(r.xpNormal)}</td></tr>` +
        `<tr><th>Дефібрилятор</th>${r.defib.map(v => `<td class="num">${cash(v)}</td>`).join("")}<td class="num">${xp(r.xpDefib)}</td></tr>`;
      $("rRepeat").innerHTML = [1, 2, 3, 4, 5].map(n => {
        const f = Math.pow(r.repeat, n - 1);
        return `<div class="xprow"><span>${n}-й раз (Control Zone, дефібрилятор)</span><div class="bar"><span style="left:0;width:${f * 100}%;background:var(--rc,var(--acc))"></span></div><b class="num" style="text-align:right">${cash(r.defib[1] * f)}</b></div>`;
      }).join("");
    }

    function drawSpot() {
      if (!$("sTable")) return;
      const s = E.spot;
      $("sTable").innerHTML = `<tr><th></th>${ZN.map(z => `<th>${z[1]}</th>`).join("")}</tr>` +
        `<tr><th>Помічену ціль убили</th>${s.killed.map(v => `<td class="num">${cash(v)}</td>`).join("")}</tr>` +
        `<tr><th>XP</th><td class="num">${xp(s.xpKilled)}</td><td class="num">${xp(s.xpKilled)}</td><td class="num">${xp(s.xpKilled * (1 + s.hzXpBonus))}</td></tr>`;
    }

    function drawApc() {
      if (!$("aOut")) return;
      const a = E.apc, n = Math.max(0, +$("aN").value), s = Math.min(n, Math.max(0, +$("aSurv").value));
      const c = a.enterZone + n * a.spawn + s * a.survive, x = a.enterXp + n * a.spawnXp + s * a.surviveXp;
      $("aOut").innerHTML = `<div><b>${cash(c)}</b><small>гроші за БТР</small></div><div><b>${xp(x)} XP</b><small>Driver</small></div><div><b>${n ? cash(c / n) : "—"}</b><small>у середньому за спавн</small></div>`;
    }

    function drawLogistics() {
      if (!$("lType")) return;
      const type = $("lType").value, L = E.logistics, air = roleKey === "pilot";
      $("lSurvBox").style.display = type === "returnTrip" ? "" : "none";
      $("lFobBox").style.display = type === "pallet" ? "" : "none";
      const t = L[type], n = type === "passenger" ? 30 : 12;
      const off = type === "pallet" && $("lOffFob").checked ? t.offFob : 1;
      const surv = Math.max(t.minSurvivors || 1, +$("lSurv").value || 0);
      const rows = [];
      for (let i = 0; i < n; i++) {
        const step = Math.min(i, t.cap);
        let c, x;
        if (type === "passenger") { c = (air ? t.air : t.ground) + step * t.cashStep; x = t.xp + step * t.xpStep; }
        else if (type === "returnTrip") { c = surv * (t.perSurvivor + step * t.cashStep); x = t.xp + step * t.xpStep; }
        else { c = (t.cash + step * t.cashStep) * off; x = (t.xp + step * t.xpStep) * off; }
        rows.push([i + 1, x * xpMul(), c * cashMul()]);
      }
      const mx = Math.max(...rows.map(r => r[1])), mc = Math.max(...rows.map(r => r[2]), 1);
      $("lBars").innerHTML = rows.map(([i, x, c]) => `<div class="streakRow"><span class="num">${i}</span>
        <div class="bar"><span style="left:0;width:${x / mx * 100}%;background:var(--rc,var(--acc))"></span><i>${Math.round(x)}</i></div>
        <div class="bar"><span style="left:0;width:${c / mc * 100}%;background:var(--good)"></span><i>${money(Math.round(c))}</i></div></div>`).join("");
      const tx = rows.slice(0, 10).reduce((a, r) => a + r[1], 0), tc = rows.slice(0, 10).reduce((a, r) => a + r[2], 0);
      $("lTotal").innerHTML = `<div><b>${Math.round(tx).toLocaleString("uk-UA")} XP</b><small>за перші 10 поспіль</small></div><div><b>${money(Math.round(tc))}</b><small>за перші 10 поспіль</small></div>`;
    }

    function drawCommon() {
      if (!$("cTable")) return;
      const c = E.common;
      const rows = [
        ["Перший вхід у Control Zone за життя", cash(c.enterZone)],
        [`Перебування в Control Zone, кожні ${c.tickSec} с`, cash(c.czTick)],
        [`Перебування в Hot Zone, кожні ${c.tickSec} с`, `${cash(c.hzTick)} + ${cash(c.hzTickStep)} за кожен тік поспіль, до +${cash(c.hzTickMax)}`],
        ["1-ше місце фракції", `${cash(c.place[0][0])} + 30% заробленого за матч`],
        ["2-ге місце", `${cash(c.place[1][0])} + 25%`],
        ["3-тє місце", `${cash(c.place[2][0])} + 20%`],
        ["Дожив до кінця матчу", "90% вартості лоадауту назад"]
      ];
      $("cTable").innerHTML = `<thead><tr><th>Дія</th><th>Гроші</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td></tr>`).join("")}</tbody>`;
    }

    function drawAll() {
      $("eBonusOut").textContent = $("eBonus").value + "%";
      $("ePlayersOut").textContent = $("ePlayers").value;
      drawKill(); drawDistance(); drawRevive(); drawSpot(); drawApc(); drawLogistics(); drawCommon();
    }
    root.addEventListener("input", drawAll);
    root.addEventListener("change", drawAll);
    // бонус XP запамʼятовується в цьому браузері
    try { const b = localStorage.getItem("wardogs-xp-bonus"); if (b) $("eBonus").value = b; } catch (e) {}
    $("eBonus").addEventListener("input", () => { try { localStorage.setItem("wardogs-xp-bonus", $("eBonus").value); } catch (e) {} });
    drawAll();
  };
})();
