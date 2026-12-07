// ゴジラずかん v20 - ゲーム群
// バトル(ターン制) / アップクイズ / なきごえクイズ / めくって / かいじゅうたたき / パズル
(function() {
  const WHACK_BEST_KEY = "godzilla_zukan_whack_best_v1";

  const $ = id => document.getElementById(id);
  const shuffle = a => [...a].sort(() => Math.random() - 0.5);
  const rnd = n => Math.floor(Math.random() * n);
  const ic = (n, c) => window.App.icon(n, c);

  /* ============================================================
     かいじゅうバトル (ターン制・わざ選択)
     ============================================================ */
  let bt = null;

  function lvOf(k) { return Sim.getLv(k.id).lv; }

  function openBattle() {
    bt = { mode: null, phase: "mode" };
    renderBattleMode();
    App.show("screen-battle");
  }

  function renderBattleMode() {
    $("battle-side").textContent = "";
    $("battle-body").innerHTML = `
      <div class="home-menu" style="grid-template-columns:1fr">
        <button class="big-btn red" id="bt-cpu"><span class="bi">${ic("robot")}</span><span class="bt">ひとりで たたかう</span></button>
        <button class="big-btn blue" id="bt-2p"><span class="bi">${ic("users")}</span><span class="bt">ふたりで たいせん</span></button>
      </div>
      <div class="parch" style="margin:16px 0">わざを えらんで こうげき！<br>あいての HPを さきに ゼロに したら かち！<br>かつと レベルが あがって あたらしい わざを おぼえるよ。</div>
      <span class="sec-tag">どうぐばこ</span>
      <div class="item-chips">${Sim.itemChipsHTML(false)}</div>`;
    $("bt-cpu").addEventListener("click", () => { SFX.tap(); bt.mode = "cpu"; bt.phase = "pick1"; renderBattlePick(); });
    $("bt-2p").addEventListener("click", () => { SFX.tap(); bt.mode = "2p"; bt.phase = "pick1"; renderBattlePick(); });
  }

  function renderBattlePick() {
    const who = bt.phase === "pick1"
      ? (bt.mode === "2p" ? "プレイヤー1の かいじゅうを えらぼう！" : "たたかう かいじゅうを えらぼう！")
      : "プレイヤー2の かいじゅうを えらぼう！";
    const owned = KAIJU_DATA.filter(k => App.isOwned(k.id));
    if (!owned.length) {
      $("battle-body").innerHTML = `<div class="msg-box">まだ カードが ないよ！<br><span class="sub">ガチャで カードを あてると たたかえるよ</span></div>
        <button class="btn warm" id="bt-to-gacha" style="width:100%;height:60px;font-size:20px">ガチャへ いく</button>`;
      $("bt-to-gacha").addEventListener("click", () => { SFX.tap(); App.route("gacha"); });
      App.speak("まだ カードが ないよ。ガチャで カードを あてると たたかえるよ。");
      return;
    }
    const list = owned.map((k, i) => ({ k, i, lv: lvOf(k) })).sort((a, b) => b.lv - a.lv || a.i - b.i);
    const RC = { L: "r-legend", UR: "r-ultra", SR: "r-super", R: "r-rare", N: "r-normal" };
    $("battle-body").innerHTML = `
      <div class="msg-box" style="min-height:48px">${who}</div>
      <div class="gallery">
        ${list.map(({ k, lv }, n) => `
          <button class="zc ${RC[k.rarity]}" data-kid="${k.id}" style="animation-delay:${n % 12 * 0.03}s">
            <div class="zc-in">
              <img class="zc-img" src="${Media.thumb(k.id, 1)}" alt="" loading="lazy">
              <div class="zc-shade"></div>
              <span class="zc-rar">HP ${Sim.battleHp(k, lv)}</span>
              <span class="zc-lv">Lv.${lv}</span>
              <div class="zc-name">${k.name}</div>
              <div class="zc-no">わざ ${Sim.movesFor(k, lv).length}こ</div>
            </div>
          </button>`).join("")}
      </div>`;
    $("battle-body").scrollTop = 0;
    document.querySelectorAll("#battle-body .zc").forEach(b => {
      b.addEventListener("click", () => {
        SFX.tap();
        const k = KAIJU_DATA.find(x => x.id === b.dataset.kid);
        if (bt.phase === "pick1") {
          bt.f1 = mkFighter(k, bt.mode === "2p" ? "プレイヤー1" : "じぶん", lvOf(k));
          if (bt.mode === "2p") { bt.phase = "pick2"; renderBattlePick(); }
          else {
            let e; do { e = KAIJU_DATA[rnd(KAIJU_DATA.length)]; } while (e.id === k.id);
            const elv = Math.max(1, Math.min(Sim.MAX_LV, bt.f1.lv + rnd(3) - 1));
            bt.f2 = mkFighter(e, "あいて", elv);
            startFight();
          }
        } else {
          bt.f2 = mkFighter(k, "プレイヤー2", lvOf(k));
          startFight();
        }
      });
    });
  }

  function mkFighter(k, owner, lv) {
    const max = Sim.battleHp(k, lv);
    return { k, owner, lv, hp: max, max, charge: false, guard: 0, atkDown: 1, powerUp: 1, used: {} };
  }

  function startFight() {
    bt.phase = "fight";
    bt.busy = false;
    bt.showItems = false;
    bt.f1 = mkFighter(bt.f1.k, bt.f1.owner, bt.f1.lv);
    bt.f2 = mkFighter(bt.f2.k, bt.f2.owner, bt.f2.lv);
    bt.turn = bt.f1.k.speed >= bt.f2.k.speed ? 1 : 2;
    renderArena(`${bt.turn === 1 ? bt.f1.k.name : bt.f2.k.name}が すばやさで せんこう！`);
    App.speak("バトル スタート！");
    if (isCpuTurn()) setTimeout(cpuMove, 1400);
  }

  function isCpuTurn() { return bt.mode === "cpu" && bt.turn === 2; }
  function fighter(n) { return n === 1 ? bt.f1 : bt.f2; }

  function hpClass(f) { const r = f.hp / f.max; return r < 0.3 ? "low" : r < 0.6 ? "mid" : ""; }

  function statusTags(f) {
    const t = [];
    if (f.charge) t.push(`<span class="st-tag ch">ためた</span>`);
    if (f.guard) t.push(`<span class="st-tag gd">${f.guard === 2 ? "たて" : "まもり"}</span>`);
    if (f.powerUp > 1) t.push(`<span class="st-tag pw">パワー</span>`);
    if (f.atkDown < 1) t.push(`<span class="st-tag dn">こうげき↓</span>`);
    return t.join("");
  }

  function plateHTML(f, side) {
    return `
      <div class="hp-plate p${side}">
        <span class="nm">${App.nm2(f.k)}</span>
        <div class="hpn"><span class="lvt">Lv.${f.lv}</span><span>HP <b id="bt-hpn${side}">${f.hp}</b>/${f.max}</span></div>
        <div class="hp-bar"><div class="hp-fill ${hpClass(f)}" id="bt-hp${side}" style="width:${f.hp / f.max * 100}%"></div></div>
        <div class="st-tags" id="bt-st${side}">${statusTags(f)}</div>
      </div>`;
  }
  const MV_COLOR = { attack: "red", special: "blue", charge: "gold", guard: "steel", roar: "purple", heal: "green", ultra: "red" };
  function movesHTML(cur) {
    if (bt.showItems) {
      const items = Sim.ITEM_ORDER.filter(key => Sim.ITEMS[key].battle).map(key => {
        const it = Sim.ITEMS[key], n = Sim.itemCount(key);
        return `<button class="mv2 green" data-item="${key}" ${n ? "" : "disabled"}>${ic(it.ic)}<span>${it.name}<small>のこり ${n}こ</small></span></button>`;
      }).join("");
      return `<div class="mv-grid">${items}<button class="mv2 steel" id="bt-items-back"><span>わざに もどる</span></button></div>`;
    }
    const moves = Sim.movesFor(cur.k, cur.lv).map(m => {
      const off = (m.id === "charge" && cur.charge) || (m.once && cur.used[m.id]) || (m.id === "heal" && cur.hp >= cur.max);
      const color = m.id === "ultra" ? "gold" : MV_COLOR[m.id] || "blue";
      return `<button class="mv2 ${color} ${m.name.length > 6 ? "long" : ""}" data-mv="${m.id}" ${off ? "disabled" : ""}>${ic(m.ic)}<span>${m.name}<small>${m.once && cur.used[m.id] ? "もう つかった" : m.desc}</small></span></button>`;
    }).join("");
    const itemBtn = bt.mode === "cpu" ? `<button class="mv2 green" id="bt-items">${ic("gem")}<span>どうぐ<small>かいふく など</small></span></button>` : "";
    return `<div class="mv-grid">${moves}${itemBtn}</div>`;
  }

  function renderArena(logText, logSub, resultHtml) {
    const cur = fighter(bt.turn);
    const isHuman = !(isCpuTurn());
    const over = bt.phase === "over";
    $("battle-side").textContent = "";
    $("battle-body").innerHTML = `
      <div class="bt2-top">${plateHTML(bt.f1, 1)}<span class="vs-mark">VS</span>${plateHTML(bt.f2, 2)}</div>
      <div class="arena" id="bt-stage">
        <div class="arena-bg"></div>
        <div class="ftr f1" id="bt-f1"><img src="${Media.img(bt.f1.k.id, 1)}" alt=""></div>
        <div class="ftr f2" id="bt-f2"><img src="${Media.img(bt.f2.k.id, 1)}" alt=""></div>
        <div class="beam" id="bt-beam"></div>
      </div>
      ${over ? "" : `<span class="turn-tag">${cur.owner}の ターン</span>`}
      <div class="msg-box" id="bt-log">${logText || ""}${logSub ? `<div class="sub">${logSub}</div>` : ""}</div>
      <div id="bt-controls">
        ${over ? `
          ${resultHtml || ""}
          <div class="mv-grid">
            <button class="mv2 red" id="bt-again">${ic("zap")}<span>もういちど</span></button>
            <button class="mv2 steel" id="bt-change"><span>かいじゅうを かえる</span></button>
          </div>` : isHuman ? movesHTML(cur) : `<div class="msg-box" style="min-height:40px;font-size:14px">あいてが かんがえちゅう…</div>`}
      </div>`;
    if (bt.f1.charge) $("bt-f1").classList.add("charge");
    if (bt.f2.charge) $("bt-f2").classList.add("charge");
    if (!over && isHuman) {
      document.querySelectorAll("#bt-controls [data-mv]").forEach(b => {
        b.addEventListener("click", () => { if (!bt.busy) doMove(b.dataset.mv); });
      });
      document.querySelectorAll("#bt-controls [data-item]").forEach(b => {
        b.addEventListener("click", () => { if (!bt.busy) doItem(b.dataset.item); });
      });
      const ib = $("bt-items");
      if (ib) ib.addEventListener("click", () => { SFX.tap(); bt.showItems = true; renderArena($("bt-log").innerHTML); });
      const bb = $("bt-items-back");
      if (bb) bb.addEventListener("click", () => { SFX.tap(); bt.showItems = false; renderArena($("bt-log").innerHTML); });
    }
    if (over) {
      $("bt-again").addEventListener("click", () => {
        SFX.tap();
        bt.f1.lv = lvOf(bt.f1.k);
        if (bt.mode === "2p") bt.f2.lv = lvOf(bt.f2.k);
        startFight();
      });
      $("bt-change").addEventListener("click", () => { SFX.tap(); openBattle(); });
    }
  }

  function updateHp(side) {
    const f = fighter(side);
    const fill = $("bt-hp" + side);
    if (fill) { fill.style.width = (f.hp / f.max * 100) + "%"; fill.className = "hp-fill " + hpClass(f); }
    const n = $("bt-hpn" + side);
    if (n) n.textContent = f.hp;
    const st = $("bt-st" + side);
    if (st) st.innerHTML = statusTags(f);
  }

  function setLog(t, sub) {
    const el = $("bt-log");
    if (el) el.innerHTML = `${t}${sub ? `<div class="sub">${sub}</div>` : ""}`;
  }

  function floatDmg(side, text, cls) {
    const st = $("bt-stage");
    if (!st) return;
    const d = document.createElement("div");
    const c = cls === "heal" ? "heal" : (cls === "miss" || cls === "gold") ? "miss" : "";
    d.className = `burst s${side} ${c}`;
    d.textContent = text;
    st.appendChild(d);
    setTimeout(() => d.remove(), 950);
  }
  // こうげきの えんしゅつ: とびかかる / ひっさつは ビーム
  const BEAM_COLORS = { godzilla: "#4fd3ff" };
  function attackFx(side, sp, k) {
    const f = $("bt-f" + side);
    if (f) { f.classList.add("lunge"); setTimeout(() => f.classList.remove("lunge"), 380); }
    if (!sp) return;
    const b = $("bt-beam");
    if (!b) return;
    b.style.setProperty("--bc", BEAM_COLORS[k.type] || "#ffb020");
    b.className = "beam go" + side;
    setTimeout(() => { b.className = "beam"; }, 720);
  }

  function lockControls() {
    document.querySelectorAll("#bt-controls button").forEach(b => { b.disabled = true; });
  }

  function doItem(key) {
    const atkSide = bt.turn;
    const A = fighter(atkSide);
    if (!Sim.useItem(key)) return;
    bt.busy = true;
    bt.showItems = false;
    lockControls();
    const it = Sim.ITEMS[key];
    if (key === "berry") {
      const heal = Math.max(1, Math.round(A.max * 0.4));
      A.hp = Math.min(A.max, A.hp + heal);
      SFX.good();
      floatDmg(atkSide, "+" + heal, "heal");
      setLog(`${it.name}を つかった！`, `HPが ${heal} かいふく`);
    } else if (key === "power") {
      A.powerUp = 1.3;
      SFX.charge();
      floatDmg(atkSide, "パワー！", "gold");
      setLog(`${it.name}を つかった！`, "この バトルの あいだ こうげき 1.3ばい");
    } else if (key === "shield") {
      A.guard = 2;
      SFX.charge();
      floatDmg(atkSide, "たて！", "gold");
      setLog(`${it.name}を つかった！`, "つぎの こうげきを ふせぐ");
    }
    updateHp(atkSide);
    endTurn(1100);
  }

  function doMove(mv) {
    bt.busy = true;
    lockControls();
    const atkSide = bt.turn, defSide = bt.turn === 1 ? 2 : 1;
    const A = fighter(atkSide), D = fighter(defSide);
    const mvDef = Sim.allMoves(A.k).find(m => m.id === mv);
    if (mvDef && mvDef.once) A.used[mv] = true;

    if (mv === "charge") {
      A.charge = true;
      SFX.charge();
      $("bt-f" + atkSide).classList.add("charge");
      setLog(`${A.k.name}は ちからを ためた！`, "つぎの こうげきが 2ばいに なる");
      floatDmg(atkSide, "ためた！", "gold");
      updateHp(atkSide);
      return endTurn(900);
    }
    if (mv === "guard") {
      A.guard = Math.max(A.guard, 1);
      SFX.charge();
      setLog(`${A.k.name}は みを まもった！`, "つぎの ダメージが はんぶんに なる");
      floatDmg(atkSide, "まもる！", "gold");
      updateHp(atkSide);
      return endTurn(900);
    }
    if (mv === "roar") {
      D.atkDown = Math.max(0.6, D.atkDown * 0.8);
      App.playRoar(A.k, null, 2500);
      setLog(`${A.k.name}の ほえる！`, `${D.k.name}の こうげきが さがった`);
      floatDmg(defSide, "こうげき↓", "miss");
      updateHp(defSide);
      return endTurn(1300);
    }
    if (mv === "heal") {
      const heal = Math.max(1, Math.round(A.max / 3));
      A.hp = Math.min(A.max, A.hp + heal);
      SFX.good();
      setLog(`${A.k.name}は ひとやすみ した！`, `HPが ${heal} かいふく`);
      floatDmg(atkSide, "+" + heal, "heal");
      updateHp(atkSide);
      return endTurn(1100);
    }

    const isSp = mv === "special" || mv === "ultra";
    let dmg = mv === "ultra" ? 22 + A.k.power * 4 + rnd(9)
      : isSp ? 10 + A.k.power * 2.2 + rnd(7)
      : 6 + A.k.power * 1.2 + rnd(5);
    dmg *= Sim.powerMul(A.lv) * A.powerUp * A.atkDown;
    if (A.charge) { dmg *= 2; A.charge = false; $("bt-f" + atkSide).classList.remove("charge"); }
    let blocked = "";
    if (D.guard === 2) { dmg = 0; blocked = "たてで ふせいだ！"; }
    else if (D.guard === 1) { dmg *= 0.5; blocked = "まもって はんぶんに！"; }
    dmg = Math.round(dmg);

    // 命中判定
    let hitChance = mv === "ultra" ? 0.85
      : isSp ? 0.74 + (A.k.speed - D.k.speed) * 0.012
      : 0.95 + (A.k.speed - D.k.speed) * 0.008;
    hitChance = Math.max(0.5, Math.min(0.97, hitChance));
    const hit = Math.random() < hitChance;

    const mvName = mv === "attack" ? "たいあたり" : (mvDef ? mvDef.name : A.k.skill);
    setLog(`${A.k.name}の ${mvName}！`);
    if (isSp) App.playRoar(A.k, null, 2500);
    if (mv === "ultra") $("bt-stage").classList.add("ultra-flash");
    setTimeout(() => attackFx(atkSide, isSp, A.k), isSp ? 350 : 120);

    setTimeout(() => {
      if (!$("bt-stage")) return; // 画面を離れた
      $("bt-stage").classList.remove("ultra-flash");
      if (!hit) {
        SFX.miss();
        floatDmg(defSide, "ミス！", "miss");
        setLog(`${D.k.name}は ひらりと かわした！`);
        updateHp(atkSide);
        return endTurn(1100);
      }
      if (D.guard) D.guard = 0;
      D.hp = Math.max(0, D.hp - dmg);
      (isSp || dmg >= 30) ? SFX.bigHit() : SFX.hit();
      if (dmg > 0) {
        $("bt-f" + defSide).classList.add("hit");
        $("bt-stage").classList.add("stage-shake");
        setTimeout(() => {
          const el1 = $("bt-f" + defSide), el2 = $("bt-stage");
          el1 && el1.classList.remove("hit");
          el2 && el2.classList.remove("stage-shake");
        }, 480);
      }
      floatDmg(defSide, "-" + dmg);
      updateHp(defSide);
      updateHp(atkSide);
      setLog(`${D.k.name}に ${dmg} ダメージ！`, blocked);

      if (D.hp <= 0) return setTimeout(() => finishBattle(atkSide, defSide), 700);
      endTurn(1200);
    }, mv === "ultra" ? 1300 : isSp ? 950 : 450);
  }

  function endTurn(delay) {
    setTimeout(() => {
      if (!bt || bt.phase !== "fight" || !$("bt-stage")) return;
      bt.turn = bt.turn === 1 ? 2 : 1;
      bt.busy = false;
      renderArena(`${fighter(bt.turn).owner}の ターン！`);
      if (isCpuTurn()) setTimeout(cpuMove, 1100);
    }, delay);
  }

  function cpuMove() {
    if (!bt || bt.phase !== "fight" || !$("bt-stage")) return;
    const me = bt.f2, you = bt.f1;
    const can = id => Sim.movesFor(me.k, me.lv).some(m => m.id === id) && !me.used[id];
    let mv;
    if (can("heal") && me.hp / me.max < 0.35 && Math.random() < 0.7) mv = "heal";
    else if (can("ultra") && Math.random() < 0.3) mv = "ultra";
    else if (can("roar") && you.atkDown >= 1 && Math.random() < 0.2) mv = "roar";
    else if (can("guard") && !me.guard && Math.random() < 0.12) mv = "guard";
    else if (!me.charge && me.hp / me.max > 0.45 && Math.random() < 0.2) mv = "charge";
    else if (Math.random() < 0.55) mv = "special";
    else mv = "attack";
    doMove(mv);
  }

  function finishBattle(winSide, loseSide) {
    bt.phase = "over";
    const W = fighter(winSide), L = fighter(loseSide);
    const lines = [];
    const ups = [];
    let gotItem = null;
    if (bt.mode === "cpu") {
      const youWon = winSide === 1;
      const exp = youWon ? 40 + bt.f2.lv * 5 : 15;
      const r = Sim.addExp(bt.f1.k.id, exp);
      lines.push(`${bt.f1.k.name} けいけんち +${exp}`);
      if (r.after > r.before) ups.push([bt.f1.k, r]);
      if (youWon) { gotItem = Sim.giveRandomItem(""); if (Extras.addTicket("")) lines.push("ガチャけんを 1まい ゲット！"); }
      else if (Math.random() < 0.4) gotItem = Sim.giveRandomItem("", { berry: 1 });
      App.addXp(youWon ? 18 : 6);
    } else {
      [[W, 30], [L, 15]].forEach(([f, exp]) => {
        const r = Sim.addExp(f.k.id, exp);
        lines.push(`${f.k.name} けいけんち +${exp}`);
        if (r.after > r.before) ups.push([f.k, r]);
      });
      App.addXp(14);
    }
    if (gotItem) lines.push(`${Sim.ITEMS[gotItem].name}を ゲット！`);
    ups.forEach(([k, r]) => lines.push(`${k.name}が Lv.${r.after}に！${r.newMoves.length ? ` 「${r.newMoves.join("・")}」を おぼえた！` : ""}`));
    const resultHtml = `<div class="bt-reward">${lines.map(l => `<div>${l}</div>`).join("")}</div>`;

    renderArena(`${W.k.name}の かち！`, `${L.k.name}は たおれた…`, resultHtml);
    $("bt-f" + loseSide).classList.add("ko");
    SFX.victory();
    App.confetti(130);
    const youWon = bt.mode === "cpu" && winSide === 1;
    App.speak(`${W.k.name}の かち！ ${youWon ? "おめでとう！" : ""}`);
    ups.forEach(([k, r], i) => setTimeout(() => Sim.announceLevelUp(k, r), 1600 + i * 400));
  }

  /* ============================================================
     アップクイズ (10もんチャレンジ)
     ============================================================ */
  const QUIZ_LEN = 10;
  const EASY_IDS = ["showa-1954", "showa-mechagodzilla", "showa-kingkong", "showa-ghidorah", "heisei-1984", "burning-godzilla", "shin-godzilla", "godzilla-vs-kong", "godzilla-minus-one", "mothra", "king-ghidorah", "mechagodzilla"];
  let qz = { mode: "single", diff: "easy" };

  function openQuiz() {
    renderQuizMenu();
    App.show("screen-quiz");
  }

  function renderQuizMenu() {
    $("quiz-side").textContent = "";
    $("quiz-body").innerHTML = `
      <div class="q-question">これ だーれだ？<br><small style="font-size:12px;color:var(--dim)">アップの え を みて あてよう！ 10もん チャレンジ</small></div>
      <div class="mode-list">
        <button class="btn" id="qz-1p">${ic("person")} ひとりで あそぶ</button>
        <button class="btn warm" id="qz-2p">${ic("users")} ふたりで たいせん！</button>
      </div>
      <div class="diff-row">
        <button class="diff-btn ${qz.diff === "easy" ? "active" : ""}" data-d="easy">かんたん<small>ゆうめい12たい・すこし アップ</small></button>
        <button class="diff-btn ${qz.diff === "normal" ? "active" : ""}" data-d="normal">ふつう<small>ぜんいん・4たく</small></button>
        <button class="diff-btn ${qz.diff === "hard" ? "active" : ""}" data-d="hard">むずかしい<small>もっと アップ・6たく</small></button>
      </div>`;
    document.querySelectorAll("#quiz-body .diff-btn").forEach(b => {
      b.addEventListener("click", () => {
        SFX.tap();
        qz.diff = b.dataset.d;
        document.querySelectorAll("#quiz-body .diff-btn").forEach(x => x.classList.toggle("active", x === b));
      });
    });
    $("qz-1p").addEventListener("click", () => { SFX.tap(); startQuizRound("single"); });
    $("qz-2p").addEventListener("click", () => { SFX.tap(); startQuizRound("2p"); });
  }

  function quizPool() {
    return qz.diff === "easy" ? KAIJU_DATA.filter(k => EASY_IDS.includes(k.id)) : KAIJU_DATA;
  }

  function startQuizRound(mode) {
    qz.mode = mode;
    qz.num = 0; qz.score = 0; qz.scoreP2 = 0; qz.asked = [];
    qz.dots = Array(QUIZ_LEN).fill(null);
    nextQuizQ();
  }

  function nextQuizQ() {
    if (qz.num >= QUIZ_LEN) return quizResult();
    const pool = quizPool();
    // おなじ かいじゅうは 2かい ださない
    qz.asked = qz.asked || [];
    let fresh = pool.filter(k => !qz.asked.includes(k.id));
    if (!fresh.length) { qz.asked = []; fresh = pool; }
    const correct = fresh[rnd(fresh.length)];
    qz.asked.push(correct.id);
    const optCount = qz.diff === "hard" ? 6 : 4;
    // ゴジラどうしは しゃしんで みわけられないので、こたえの ほかに ゴジラは ださない
    const cand = shuffle(KAIJU_DATA.filter(k => k.id !== correct.id && k.type === "kaiju"));
    const inPool = cand.filter(k => pool.includes(k));
    const wrong = [...inPool, ...cand.filter(k => !inPool.includes(k))].slice(0, optCount - 1);
    qz.cur = { correct, options: shuffle([correct, ...wrong]), revealed: false };
    renderQuizQ();
    setTimeout(() => App.speak(qz.mode === "2p" ? `プレイヤー${qz.num % 2 + 1}の ばん！ これ だーれだ？` : "これ だーれだ？"), 350);
  }

  function quizSideHTML() {
    if (qz.mode === "2p") {
      const p = qz.num % 2;
      return `<span class="p2-score"><span class="p p1 ${p === 0 ? "on" : ""}">P1:${qz.score}</span><span class="p p2 ${p === 1 ? "on" : ""}">P2:${qz.scoreP2}</span></span>`;
    }
    return `${qz.score} / ${qz.num}`;
  }

  function renderQuizQ() {
    const { correct, options } = qz.cur;
    $("quiz-side").innerHTML = quizSideHTML();
    // え の いちぶを アップで みせる(ヒントで ひいていく)
    qz.zoom = qz.diff === "easy" ? 1 : qz.diff === "hard" ? 3 : 2;
    const ox = 30 + rnd(41), oy = 25 + rnd(41);
    $("quiz-body").innerHTML = `
      <div class="q-prog">${qz.dots.map((d, i) => `<div class="q-dot ${d === true ? "ok" : d === false ? "ng" : i === qz.num ? "now" : ""}"></div>`).join("")}</div>
      ${qz.mode === "2p" ? `<div class="q-turn">プレイヤー${qz.num % 2 + 1}の ばん！</div>` : ""}
      <div class="q-question">これ だーれだ？</div>
      <div class="q-img-wrap"><img id="qz-img" class="zm${qz.zoom}" style="transform-origin:${ox}% ${oy}%" src="${Media.img(correct.id, 1)}" alt="?"></div>
      <button class="hint-btn" id="qz-hint">${ic("bulb")} ヒント（ちょっと ひく）</button>
      <div class="q-opts" style="${qz.diff === "hard" ? "grid-template-columns:1fr 1fr;" : ""}">
        ${options.map(o => `<button class="q-opt" data-id="${o.id}">${o.name}</button>`).join("")}
      </div>
      <div class="q-next-wrap" id="qz-next"></div>`;
    $("quiz-body").scrollTop = 0;
    document.querySelectorAll("#quiz-body .q-opt").forEach(b => b.addEventListener("click", () => answerQuiz(b)));
    $("qz-hint").addEventListener("click", () => {
      if (qz.cur.revealed || qz.zoom <= 0) return;
      SFX.tap();
      qz.zoom--;
      $("qz-img").className = "zm" + qz.zoom;
      if (qz.zoom <= 0) $("qz-hint").disabled = true;
    });
  }

  function answerQuiz(btn) {
    if (qz.cur.revealed) return;
    qz.cur.revealed = true;
    const ok = btn.dataset.id === qz.cur.correct.id;
    $("qz-img").className = "zm0";
    const hb = $("qz-hint"); if (hb) hb.style.visibility = "hidden";
    document.querySelectorAll("#quiz-body .q-opt").forEach(b => {
      b.disabled = true;
      if (b.dataset.id === qz.cur.correct.id) b.classList.add("correct");
    });
    if (!ok) btn.classList.add("wrong");
    qz.dots[qz.num] = ok;
    if (ok) {
      if (qz.mode === "2p" && qz.num % 2 === 1) qz.scoreP2++; else qz.score++;
      SFX.good(); setTimeout(() => SFX.victory && SFX.victory(), 250);
      const w = shuffle(["せいかい！すごい！", "やったね！", "ピンポーン！", "せいかい！てんさい！"])[0];
      App.cheer("せいかい！", qz.cur.correct.name); App.speak(w);
      if (qz.mode === "single") App.addXp(4);
    } else {
      SFX.bad();
      App.cheer("ざんねん", `こたえは ${qz.cur.correct.name}`, "ng");
      App.speak(`ざんねん！ こたえは ${qz.cur.correct.name}！`);
    }
    $("quiz-side").innerHTML = quizSideHTML();
    $("qz-next").innerHTML = `<button class="btn" id="qz-go">${qz.num === QUIZ_LEN - 1 ? "けっかを みる" : "つぎの もんだい"} →</button>`;
    $("qz-go").addEventListener("click", () => { SFX.tap(); qz.num++; nextQuizQ(); });
  }

  function starsFor(score, total) {
    const r = score / total;
    return r >= 0.9 ? 3 : r >= 0.6 ? 2 : r >= 0.3 ? 1 : 0;
  }

  function quizResult() {
    if (qz.mode === "2p") {
      const w = qz.score === qz.scoreP2 ? "ひきわけ！" : qz.score > qz.scoreP2 ? "プレイヤー1の かち！" : "プレイヤー2の かち！";
      $("quiz-body").innerHTML = `
        <div class="result-panel">
          <div class="result-title">${w}</div>
          <div class="result-score">${qz.score} <small>vs</small> ${qz.scoreP2}</div>
          <div class="result-xp">+10 XP ふたりとも がんばった！</div>
          <div class="btn-row"><button class="btn" id="qz-re">もういちど</button><button class="btn ghost" id="qz-menu">メニューへ</button></div>
        </div>`;
      App.addXp(10);
    } else {
      const st = starsFor(qz.score, QUIZ_LEN);
      const bonus = qz.score === QUIZ_LEN ? 25 : qz.score >= 8 ? 15 : qz.score >= 5 ? 8 : 3;
      $("quiz-body").innerHTML = `
        <div class="result-panel">
          <div class="result-title">${qz.score === QUIZ_LEN ? "パーフェクト！！" : qz.score >= 8 ? "すごい！" : qz.score >= 5 ? "よくできた！" : "つぎは できるよ！"}</div>
          <div class="result-stars">${"★".repeat(st)}<span class="off">${"★".repeat(3 - st)}</span></div>
          <div class="result-score">${qz.score}<small> / ${QUIZ_LEN}もん</small></div>
          <div class="result-xp">ボーナス +${bonus} XP</div>
          <div class="btn-row"><button class="btn" id="qz-re">もういちど</button><button class="btn ghost" id="qz-menu">メニューへ</button></div>
        </div>`;
      App.addXp(bonus);
      if (qz.score >= 8) Sim.giveRandomItem("クイズの ごほうび");
      if (qz.score === QUIZ_LEN) Extras.addTicket("ぜんもん せいかいの ごほうび");
    }
    SFX.victory(); App.confetti(120);
    $("qz-re").addEventListener("click", () => { SFX.tap(); startQuizRound(qz.mode); });
    $("qz-menu").addEventListener("click", () => { SFX.tap(); renderQuizMenu(); });
  }

  /* ============================================================
     なきごえクイズ (8もん・こえは合成エンジン)
     ============================================================ */
  const RQ_LEN = 8;
  let rq = null;

  function openRoarQuiz() {
    rq = { num: 0, score: 0, dots: Array(RQ_LEN).fill(null), streak: 0, top: 0, best: rqBest(), newBest: false };
    nextRoarQ();
    App.show("screen-roarquiz");
  }

  const RQ_BEST_KEY = "godzilla_zukan_rq_best";
  function rqBest() { try { return parseInt(localStorage.getItem(RQ_BEST_KEY), 10) || 0; } catch (e) { return 0; } }
  // あてた かずで むずかしく なる: 0=2たく / 1-2=3たく / 3-4=4たく / 5-=4たく+ぼかし
  function rqLevel() {
    const s = rq.score;
    return s >= 5 ? { n: 4, blur: true, label: "レベル4 ぼんやり" } : s >= 3 ? { n: 4, blur: false, label: "レベル3" } : s >= 1 ? { n: 3, blur: false, label: "レベル2" } : { n: 2, blur: false, label: "レベル1" };
  }

  function pickRoarSet() {
    const lv = rqLevel();
    const pool = KAIJU_DATA;
    const correct = pool[rnd(pool.length)];
    const types = new Set([correct.roar, Media.roar(correct.id)]);
    const ids = new Set([correct.id]);
    const wrong = [];
    for (const k of shuffle(pool)) {
      if (wrong.length >= lv.n - 1) break;
      if (ids.has(k.id) || types.has(k.roar) || types.has(Media.roar(k.id))) continue; // 同じ声は選択肢にしない
      wrong.push(k); types.add(k.roar); types.add(Media.roar(k.id)); ids.add(k.id);
    }
    return { correct, options: shuffle([correct, ...wrong]), revealed: false, lv };
  }

  function playRq() {
    if (!rq || !rq.cur) return;
    const btn = $("rq-listen");
    btn && btn.classList.add("playing");
    App.playRoar(rq.cur.correct, btn);
  }

  function nextRoarQ() {
    if (rq.num >= RQ_LEN) return roarResult();
    rq.cur = pickRoarSet();
    renderRoarQ();
    setTimeout(() => App.speak("だれの なきごえかな？", () => setTimeout(playRq, 300)), 350);
  }

  function renderRoarQ() {
    $("roarquiz-side").textContent = `${rq.score} / ${rq.num}`;
    $("roarquiz-body").innerHTML = `
      <div class="q-prog">${rq.dots.map((d, i) => `<div class="q-dot ${d === true ? "ok" : d === false ? "ng" : i === rq.num ? "now" : ""}"></div>`).join("")}</div>
      <div class="rq-status"><span class="rq-lv">${rq.cur.lv.label}</span><span class="rq-streak ${rq.streak >= 2 ? "on" : ""}" id="rq-streak">${rq.streak >= 2 ? `${rq.streak}れんぞく！` : "れんぞく 0"}</span><span class="rq-best">さいこう ${rq.best}</span></div>
      <div class="q-question">だれの なきごえ？</div>
      <button class="listen-btn" id="rq-listen">${ic("sound")} なきごえを きく</button>
      <div class="q-opts rq-opts${rq.cur.lv.blur ? " rq-blur" : ""}">
        ${rq.cur.options.map(o => `
          <button class="q-opt q-opt-img" data-id="${o.id}">
            <img src="${Media.thumb(o.id, 1)}" alt="" loading="lazy" onerror="this.style.display='none'">
            <span class="rq-nm">${o.name}</span><span class="rq-hide">？？？</span>
          </button>`).join("")}
      </div>
      <div class="q-next-wrap" id="rq-next"></div>`;
    $("roarquiz-body").scrollTop = 0;
    $("rq-listen").addEventListener("click", () => { SFX.tap(); playRq(); });
    document.querySelectorAll("#roarquiz-body .q-opt").forEach(b => b.addEventListener("click", () => answerRoar(b)));
  }

  function answerRoar(btn) {
    if (rq.cur.revealed) return;
    rq.cur.revealed = true;
    const ok = btn.dataset.id === rq.cur.correct.id;
    document.querySelectorAll("#roarquiz-body .q-opt").forEach(b => {
      b.disabled = true;
      if (b.dataset.id === rq.cur.correct.id) b.classList.add("correct");
    });
    if (!ok) btn.classList.add("wrong");
    const optsEl = document.querySelector("#roarquiz-body .rq-opts");
    optsEl && optsEl.classList.remove("rq-blur");
    rq.dots[rq.num] = ok;
    if (ok) {
      rq.score++;
      rq.streak++;
      if (rq.streak > rq.top) rq.top = rq.streak;
      if (rq.streak > rq.best) { rq.best = rq.streak; rq.newBest = true; try { localStorage.setItem(RQ_BEST_KEY, String(rq.best)); } catch (e) {} }
      const combo = rq.streak >= 2;
      SFX.good(); setTimeout(() => SFX.victory && SFX.victory(), 250);
      App.cheer(combo ? `${rq.streak}れんぞく` : "せいかい！", rq.cur.correct.name);
      App.speak(combo ? `${rq.streak}れんぞく せいかい！` : shuffle(["せいかい！いいみみ！", "だいせいかい！", "きこえてたね！すごい！"])[0]);
      App.addXp(5 + Math.min(rq.streak - 1, 5) * 2);
      if (rq.streak >= 3) App.confetti(40);
    } else {
      rq.streak = 0;
      SFX.bad();
      App.cheer("ざんねん", `こたえは ${rq.cur.correct.name}`, "ng");
      App.speak(`ざんねん！ こたえは ${rq.cur.correct.name}！`);
    }
    $("roarquiz-side").textContent = `${rq.score} / ${rq.num + 1}`;
    const stEl = $("rq-streak");
    if (stEl) { stEl.textContent = rq.streak >= 2 ? `${rq.streak}れんぞく！` : `れんぞく ${rq.streak}`; stEl.classList.toggle("on", rq.streak >= 2); }
    const bestEl = document.querySelector("#roarquiz-body .rq-best");
    if (bestEl) bestEl.textContent = `さいこう ${rq.best}`;
    $("rq-next").innerHTML = `<button class="btn" id="rq-go">${rq.num === RQ_LEN - 1 ? "けっかを みる" : "つぎの もんだい"} →</button>`;
    $("rq-go").addEventListener("click", () => { SFX.tap(); rq.num++; nextRoarQ(); });
  }

  function roarResult() {
    const st = starsFor(rq.score, RQ_LEN);
    const bonus = rq.score === RQ_LEN ? 22 : rq.score >= 6 ? 12 : rq.score >= 4 ? 6 : 3;
    $("roarquiz-body").innerHTML = `
      <div class="result-panel">
        <div class="result-title">${rq.score === RQ_LEN ? "きみは おとの てんさい！" : rq.score >= 6 ? "いいみみ してる！" : "たくさん きいて おぼえよう！"}</div>
        <div class="result-stars">${"★".repeat(st)}<span class="off">${"★".repeat(3 - st)}</span></div>
        <div class="result-score">${rq.score}<small> / ${RQ_LEN}もん</small></div>
        <div class="rq-result-streak${rq.newBest ? " new" : ""}">${rq.newBest ? "しんきろく！ " : ""}れんぞく ${rq.top}かい<small>（さいこう ${rq.best}かい）</small></div>
        <div class="result-xp">ボーナス +${bonus} XP</div>
        <div class="btn-row"><button class="btn" id="rq-re">もういちど</button><button class="btn ghost" id="rq-home">ホームへ</button></div>
      </div>`;
    App.addXp(bonus);
    if (rq.score >= 6) Sim.giveRandomItem("なきごえクイズの ごほうび");
    SFX.victory(); App.confetti(120);
    $("rq-re").addEventListener("click", () => { SFX.tap(); openRoarQuiz(); });
    $("rq-home").addEventListener("click", () => { SFX.tap(); App.back(); });
  }

  /* ============================================================
     めくってあわせ
     ============================================================ */
  let mem = null;

  function openMemory() {
    mem = { phase: "mode" };
    $("memory-side").textContent = "";
    $("memory-body").innerHTML = `
      <div class="q-question">おなじ カードを みつけよう！</div>
      <div class="mode-list">
        <button class="btn" id="mem-1p">${ic("person")} ひとりで あそぶ</button>
        <button class="btn warm" id="mem-2p">${ic("users")} ふたりで たいせん！</button>
      </div>`;
    $("mem-1p").addEventListener("click", () => { SFX.tap(); startMemory("single"); });
    $("mem-2p").addEventListener("click", () => { SFX.tap(); startMemory("2p"); });
    App.show("screen-memory");
  }

  function startMemory(mode) {
    const chosen = shuffle(KAIJU_DATA).slice(0, 8);
    const cards = shuffle(chosen.flatMap(k => [{ k }, { k }]));
    mem = { phase: "play", mode, cards, flipped: [], matched: new Set(), moves: 0, locked: false, turn: 1, s1: 0, s2: 0 };
    renderMemory();
  }

  function renderMemory() {
    const done = mem.matched.size === 8;
    $("memory-side").innerHTML = mem.mode === "2p"
      ? `<span class="p2-score"><span class="p p1 ${mem.turn === 1 ? "on" : ""}">P1:${mem.s1}</span><span class="p p2 ${mem.turn === 2 ? "on" : ""}">P2:${mem.s2}</span></span>`
      : `${mem.matched.size} / 8`;
    $("memory-body").innerHTML = `
      ${mem.mode === "2p" && !done ? `<div class="q-turn">プレイヤー${mem.turn}の ばん</div>` : ""}
      <div class="mem-grid">
        ${mem.cards.map((c, i) => {
          const open = mem.flipped.includes(i) || mem.matched.has(c.k.id);
          const got = mem.matched.has(c.k.id);
          return `
            <div class="mem-card ${open ? "open" : ""} ${got ? "got" : ""}" data-i="${i}">
              <div class="mem-in">
                <div class="mem-f">${ic("gem")}</div>
                <div class="mem-b"><img src="${Media.thumb(c.k.id, 1)}" alt="" loading="lazy"></div>
              </div>
            </div>`;
        }).join("")}
      </div>
      ${done ? `<div class="result-panel">
          <div class="result-title">${mem.mode === "2p" ? (mem.s1 === mem.s2 ? "ひきわけ！" : mem.s1 > mem.s2 ? "プレイヤー1の かち！" : "プレイヤー2の かち！") : "ぜんぶ そろえた！"}</div>
          ${mem.mode === "single" ? `<div class="result-score">${mem.moves}<small> かいで クリア</small></div>` : `<div class="result-score">${mem.s1} <small>vs</small> ${mem.s2}</div>`}
          <div class="result-xp">+14 XP</div>
          <button class="btn" id="mem-re">もういちど</button>
        </div>` : ""}`;
    document.querySelectorAll("#memory-body .mem-card").forEach(c =>
      c.addEventListener("click", () => flipMem(parseInt(c.dataset.i))));
    const re = $("mem-re");
    if (re) re.addEventListener("click", () => { SFX.tap(); startMemory(mem.mode); });
  }

  function flipMem(i) {
    if (mem.locked || mem.phase !== "play") return;
    const c = mem.cards[i];
    if (mem.matched.has(c.k.id) || mem.flipped.includes(i)) return;
    SFX.flip();
    mem.flipped.push(i);
    renderMemory();
    if (mem.flipped.length === 2) {
      mem.moves++;
      const [a, b] = mem.flipped.map(x => mem.cards[x].k);
      if (a.id === b.id) {
        mem.matched.add(a.id);
        mem.flipped = [];
        if (mem.mode === "2p") mem.turn === 1 ? mem.s1++ : mem.s2++;
        SFX.good();
        if (mem.matched.size === 8) {
          setTimeout(() => {
            SFX.victory(); App.confetti(120); App.addXp(14, "めくってクリア！");
            setTimeout(() => Sim.giveRandomItem("めくっての ごほうび", { candy: 1 }), 1500);
            renderMemory();
          }, 350);
        } else setTimeout(renderMemory, 250);
      } else {
        mem.locked = true;
        setTimeout(() => {
          mem.flipped = [];
          mem.locked = false;
          if (mem.mode === "2p") mem.turn = mem.turn === 1 ? 2 : 1;
          renderMemory();
        }, 850);
      }
    }
  }

  /* ============================================================
     かいじゅうたたき (30びょう・コンボつき)
     ============================================================ */
  const WHACK_TIME = 30;
  let wh = null;

  function whackBest() { try { return parseInt(localStorage.getItem(WHACK_BEST_KEY) || "0", 10) || 0; } catch { return 0; } }

  function openWhack() {
    stopWhack();
    wh = { running: false };
    const best = whackBest();
    $("whack-body").innerHTML = `
      <div class="wh-intro">
        <div class="wh-title">かいじゅうたたき！</div>
        <div class="wh-rules">
          <div class="wh-rule">${ic("hammer")} かいじゅうを タップ <b>+1てん</b></div>
          <div class="wh-rule">${ic("flame")} 3れんぞくで コンボ <b>+2てん</b></div>
          <div class="wh-rule no"><img src="${Media.thumb("minilla", 1)}" alt="ミニラ"> ミニラは たたいちゃダメ <b>-2てん</b></div>
        </div>
        ${best > 0 ? `<div class="wh-best">さいこうきろく ${best}てん</div>` : ""}
        <button class="btn warm" id="wh-start">${ic("hammer")} スタート！</button>
      </div>`;
    $("wh-start").addEventListener("click", () => { SFX.tap(); runWhack(); });
    App.show("screen-whack");
  }

  function stopWhack() {
    if (!wh) return;
    if (wh.timerId) clearInterval(wh.timerId);
    if (wh.popId) clearTimeout(wh.popId);
    wh.running = false;
  }

  function whActive() { return document.getElementById("screen-whack").classList.contains("active"); }

  function runWhack() {
    wh = { running: true, score: 0, timeLeft: WHACK_TIME, combo: 0, lastHit: 0, hole: -1, lastHole: -1, k: null, hitDone: false, t0: Date.now() };
    $("whack-body").innerHTML = `
      <div class="wh-hud">
        <div class="wh-box">とくてん<b id="wh-score">0</b></div>
        <div class="wh-box combo">コンボ<b id="wh-combo">0</b></div>
        <div class="wh-box">のこり<b id="wh-time">${WHACK_TIME}</b></div>
      </div>
      <div class="wh-grid">
        ${Array.from({ length: 9 }, (_, i) => `<div class="wh-hole" data-h="${i}"><div class="wh-pop" id="wh-pop-${i}"></div></div>`).join("")}
      </div>
      <div class="wh-tip">ミニラは たたかないでね！</div>`;
    document.querySelectorAll("#whack-body .wh-hole").forEach(h =>
      h.addEventListener("pointerdown", () => hitWhack(parseInt(h.dataset.h))));
    wh.timerId = setInterval(() => {
      if (!whActive()) return stopWhack();
      wh.timeLeft--;
      const t = $("wh-time");
      if (t) t.textContent = wh.timeLeft;
      if (wh.timeLeft <= 3 && wh.timeLeft > 0) SFX.tick();
      if (wh.timeLeft <= 0) endWhack();
    }, 1000);
    App.speak("よーい、スタート！");
    schedulePop(850);
  }

  function popInterval() {
    const e = (Date.now() - wh.t0) / 1000;
    return Math.max(430, 850 - e * 15);
  }

  function schedulePop(d) {
    if (!wh.running) return;
    wh.popId = setTimeout(() => {
      if (!wh.running || !whActive()) return stopWhack();
      showPop();
      schedulePop(popInterval());
    }, d);
  }

  function showPop() {
    hidePop();
    let h;
    do { h = rnd(9); } while (h === wh.lastHole);
    wh.lastHole = h; wh.hole = h; wh.hitDone = false;
    const isMinilla = Math.random() < 0.22;
    wh.k = isMinilla ? KAIJU_DATA.find(x => x.id === "minilla")
      : (() => { let k; do { k = KAIJU_DATA[rnd(KAIJU_DATA.length)]; } while (k.id === "minilla"); return k; })();
    const pop = $("wh-pop-" + h);
    if (pop) {
      pop.innerHTML = `<img src="${Media.thumb(wh.k.id, 1)}" alt="" draggable="false">`;
      pop.classList.add("up");
      pop.classList.toggle("minilla", isMinilla);
    }
  }

  function hidePop() {
    if (wh.hole < 0) return;
    const pop = $("wh-pop-" + wh.hole);
    if (pop) { pop.classList.remove("up", "minilla", "bonk"); pop.innerHTML = ""; }
    wh.hole = -1; wh.k = null;
  }

  function hitWhack(h) {
    if (!wh.running || wh.hitDone || h !== wh.hole || !wh.k) return;
    wh.hitDone = true;
    const pop = $("wh-pop-" + h);
    pop && pop.classList.add("bonk");
    const hole = document.querySelector(`#whack-body .wh-hole[data-h="${h}"]`);
    const float = (t, bad) => {
      if (!hole) return;
      const f = document.createElement("div");
      f.className = "wh-float" + (bad ? " bad" : "");
      f.textContent = t;
      hole.appendChild(f);
      setTimeout(() => f.remove(), 750);
    };
    if (wh.k.id === "minilla") {
      wh.score = Math.max(0, wh.score - 2);
      wh.combo = 0;
      SFX.boo();
      float("-2", true);
    } else {
      const now = Date.now();
      wh.combo = (now - wh.lastHit < 1300) ? wh.combo + 1 : 1;
      wh.lastHit = now;
      const pt = wh.combo >= 3 ? 2 : 1;
      wh.score += pt;
      SFX.pop();
      float("+" + pt);
    }
    const s = $("wh-score"), c = $("wh-combo");
    if (s) s.textContent = wh.score;
    if (c) c.textContent = wh.combo;
    setTimeout(hidePop, 160);
  }

  function endWhack() {
    stopWhack();
    hidePop();
    const score = wh.score;
    const best = whackBest();
    const isBest = score > best;
    if (isBest) { try { localStorage.setItem(WHACK_BEST_KEY, String(score)); } catch {} }
    SFX.victory();
    if (isBest) App.confetti(130);
    App.addXp(Math.min(30, Math.max(3, score)) + (isBest ? 10 : 0), "かいじゅうたたき おわり！");
    if (score >= 25) setTimeout(() => Sim.giveRandomItem("たたきの ごほうび"), 1500);
    App.speak(isBest ? `おしまい！ ${score}てん！ しんきろく おめでとう！` : `おしまい！ ${score}てん！`);
    $("whack-body").innerHTML = `
      <div class="result-panel">
        <div class="result-title">おしまい！</div>
        <div class="result-score">${score}<small> てん</small></div>
        <div class="${isBest ? "result-xp" : "wh-best"}" style="margin-top:8px">${isBest ? "しんきろく たっせい！" : `さいこうきろく ${Math.max(best, score)}てん`}</div>
        <div class="btn-row" style="margin-top:16px"><button class="btn warm" id="wh-re">もういちど！</button><button class="btn ghost" id="wh-home">ホームへ</button></div>
      </div>`;
    $("wh-re").addEventListener("click", () => { SFX.tap(); openWhack(); });
    $("wh-home").addEventListener("click", () => { SFX.tap(); App.back(); });
  }

  /* ============================================================
     ジグソーパズル
     ============================================================ */
  let pz = null;
  const PZ_POOL = ["showa-kingkong", "showa-mothra", "showa-ghidorah", "heisei-biollante", "heisei-mothra", "heisei-ghidorah", "heisei-spacegodzilla", "mothra", "king-ghidorah", "biollante", "kingkong", "ebirah", "manda", "jet-jaguar", "rodan", "godzilla-vs-kong"];

  function openPuzzle() {
    $("puzzle-side").textContent = "";
    $("puzzle-body").innerHTML = `
      <div class="msg-box">どの むずかしさで あそぶ？</div>
      <div class="home-menu" style="grid-template-columns:1fr">
        <button class="big-btn blue" data-n="2"><span class="bt">かんたん 4ピース</span></button>
        <button class="big-btn purple" data-n="3"><span class="bt">ふつう 9ピース</span></button>
        <button class="big-btn red" data-n="4"><span class="bt">むずかしい 16ピース</span></button>
      </div>`;
    document.querySelectorAll("#puzzle-body [data-n]").forEach(b => {
      b.addEventListener("click", () => {
        SFX.tap();
        const owned = KAIJU_DATA.filter(k => App.isOwned(k.id));
        const pool = owned.length >= 3 ? owned : KAIJU_DATA.filter(k => PZ_POOL.includes(k.id));
        startPuzzle(pool[rnd(pool.length)], parseInt(b.dataset.n));
      });
    });
    App.show("screen-puzzle");
  }

  function startPuzzle(k, n) {
    const order = shuffle(Array.from({ length: n * n }, (_, i) => i));
    pz = { k, n, order, placed: {}, moves: 0, t0: Date.now(), done: false, sel: null, src: Media.img(k.id, 1), ratio: 1 };
    const im = new Image();
    im.onload = () => { pz.ratio = Math.max(1, Math.min(1.6, im.naturalWidth / im.naturalHeight)); renderPuzzle(); };
    im.onerror = () => renderPuzzle();
    im.src = pz.src;
  }

  function pieceStyle(idx) {
    const n = pz.n, step = n > 1 ? 100 / (n - 1) : 0;
    const row = Math.floor(idx / n), col = idx % n;
    return `background-image:url('${pz.src}');background-size:${n * 100}% ${n * 100}%;background-position:${col * step}% ${row * step}%`;
  }

  function renderPuzzle() {
    const { k, n } = pz;
    const left = pz.order.filter(i => !pz.placed[i]);
    $("puzzle-side").textContent = `${Object.keys(pz.placed).length} / ${n * n} ピース`;
    $("puzzle-body").innerHTML = `
      <div class="pz2-board ${n === 2 ? "ghost" : ""}" id="pz-board" style="--n:${n};--ghost:url('${pz.src}');--ar:${pz.ratio}">
        ${Array.from({ length: n * n }, (_, i) => pz.placed[i]
          ? `<div class="pz2-slot filled" data-slot="${i}" style="${pieceStyle(i)}"></div>`
          : `<div class="pz2-slot" data-slot="${i}"></div>`).join("")}
      </div>
      ${pz.done ? `<div class="msg-box"><b>かんせい！ ${k.name}</b><span class="sub">${Math.floor((Date.now() - pz.t0) / 1000)}びょう で できたよ</span></div>
        <div class="mv-grid"><button class="mv2 red wide" id="pz-re"><span style="text-align:center">もういちど</span></button></div>`
      : `<div class="pz2-hint"><img src="${pz.src}" alt=""><span>ピースを ゆびで ひっぱって<br>ただしい ばしょに おこう！<br><small>ひだりが おてほん</small></span></div>
         <div class="pz2-tray" style="--n:${n};--ar:${pz.ratio}">${left.map(i => `<div class="pz2-piece" data-p="${i}" style="${pieceStyle(i)}"></div>`).join("")}</div>`}`;
    const re = $("pz-re");
    if (re) re.addEventListener("click", () => { SFX.tap(); openPuzzle(); });
    document.querySelectorAll("#puzzle-body .pz2-piece").forEach(el => bindPiece(el));
    document.querySelectorAll("#puzzle-body .pz2-slot:not(.filled)").forEach(sl =>
      sl.addEventListener("click", () => { if (pz.sel !== null) tryPlace(pz.sel, parseInt(sl.dataset.slot)); }));
  }

  function tryPlace(p, slot) {
    pz.moves++;
    if (p === slot) {
      pz.placed[p] = true; pz.sel = null;
      SFX.good ? SFX.good() : SFX.tap();
      if (Object.keys(pz.placed).length === pz.n * pz.n) {
        pz.done = true;
        SFX.victory(); App.confetti(140);
        App.addXp(pz.n === 2 ? 8 : pz.n === 3 ? 14 : 22, "パズル かんせい！");
        if (pz.n >= 3) setTimeout(() => Sim.giveRandomItem("パズルの ごほうび", { candy: 1 }), 1500);
        App.speak(`やったね！ ${pz.k.name} かんせい！`);
      }
      renderPuzzle();
      return true;
    }
    SFX.miss();
    const sl = document.querySelector(`#pz-board [data-slot="${slot}"]`);
    if (sl) { sl.classList.add("nope"); setTimeout(() => sl.classList.remove("nope"), 400); }
    return false;
  }

  function bindPiece(el) {
    const p = parseInt(el.dataset.p);
    el.addEventListener("pointerdown", e => {
      if (pz.done) return;
      e.preventDefault();
      const board = $("pz-board");
      const cell = board.getBoundingClientRect().width / pz.n;
      const ghost = el.cloneNode();
      ghost.className = "pz2-piece dragging";
      ghost.style.width = cell + "px"; ghost.style.height = (cell / pz.ratio) + "px";
      document.body.appendChild(ghost);
      el.classList.add("lifted");
      const move = ev => { ghost.style.left = (ev.clientX - cell / 2) + "px"; ghost.style.top = (ev.clientY - cell / pz.ratio / 2) + "px"; };
      move(e);
      SFX.tap();
      let moved = false;
      const sx = e.clientX, sy = e.clientY;
      const onMove = ev => { if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 6) moved = true; move(ev); };
      const onUp = ev => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        ghost.remove();
        el.classList.remove("lifted");
        if (!moved) { // タップで えらぶ → ばしょを タップ でも おける
          pz.sel = pz.sel === p ? null : p;
          document.querySelectorAll("#puzzle-body .pz2-piece").forEach(x => x.classList.toggle("sel", parseInt(x.dataset.p) === pz.sel));
          return;
        }
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        const slot = under && under.closest && under.closest(".pz2-slot:not(.filled)");
        if (slot) tryPlace(p, parseInt(slot.dataset.slot));
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });
  }

  /* ================= 公開 ================= */
  window.Games = { openBattle, openQuiz, openRoarQuiz, openMemory, openWhack, openPuzzle };
})();
