// ゴジラずかん v21 - そだてる (かいじゅうレベル / わざ / どうぐ)
(function() {
  const LV_KEY = "godzilla_zukan_kaiju_lv_v21";
  const ITEM_KEY = "godzilla_zukan_items_v21";
  const MAX_LV = 20;

  /* ================= かいじゅうレベル ================= */
  function needExp(lv) { return 30 + lv * 12; } // lv→lv+1 に必要なEXP
  function loadLv() {
    try { return JSON.parse(localStorage.getItem(LV_KEY) || "null") || {}; } catch { return {}; }
  }
  function saveLv(d) { try { localStorage.setItem(LV_KEY, JSON.stringify(d)); } catch {} }
  function getLv(id) {
    const e = loadLv()[id] || { lv: 1, exp: 0 };
    return { lv: e.lv, exp: e.exp, need: e.lv >= MAX_LV ? 0 : needExp(e.lv), max: e.lv >= MAX_LV };
  }
  // 戻り値: { before, after, newMoves:[わざ] }
  function addExp(id, n) {
    const d = loadLv();
    const e = d[id] || { lv: 1, exp: 0 };
    const before = e.lv;
    if (e.lv < MAX_LV) {
      e.exp += n;
      while (e.lv < MAX_LV && e.exp >= needExp(e.lv)) { e.exp -= needExp(e.lv); e.lv++; }
      if (e.lv >= MAX_LV) e.exp = 0;
    }
    d[id] = e;
    saveLv(d);
    const k = KAIJU_DATA.find(x => x.id === id);
    const newMoves = k ? MOVES.filter(m => m.lv > before && m.lv <= e.lv).map(m => moveName(m, k)) : [];
    return { before, after: e.lv, newMoves };
  }

  /* ================= わざ ================= */
  // once: 1かいの バトルで 1かいだけ
  const MOVES = [
    { id: "attack",  lv: 1,  name: "たいあたり", desc: "かならず あたる こうげき", ic: "zap", cls: "" },
    { id: "special", lv: 1,  name: null,          desc: "つよいけど たまに はずれる", ic: "flame", cls: "sp" },
    { id: "charge",  lv: 1,  name: "ためる",      desc: "つぎの こうげきが 2ばい！", ic: "up", cls: "ch" },
    { id: "guard",   lv: 3,  name: "まもる",      desc: "つぎの ダメージを はんぶんに", ic: "shield", cls: "gd" },
    { id: "roar",    lv: 5,  name: "ほえる",      desc: "あいての こうげきを さげる", ic: "wave", cls: "ro" },
    { id: "heal",    lv: 8,  name: "ひとやすみ",  desc: "HPを 3ぶんの1 かいふく（1かいだけ）", ic: "food", cls: "he", once: true },
    { id: "ultra",   lv: 12, name: null,          desc: "ものすごい いちげき（1かいだけ）", ic: "sparkles", cls: "ul", once: true }
  ];
  function moveName(m, k) {
    if (m.id === "special") return k.skill;
    if (m.id === "ultra") return `フルパワー${k.skill}`;
    return m.name;
  }
  function movesFor(k, lv) {
    return MOVES.filter(m => m.lv <= lv).map(m => ({ ...m, name: moveName(m, k) }));
  }
  function allMoves(k) { return MOVES.map(m => ({ ...m, name: moveName(m, k) })); }

  // バトル用のつよさ
  function battleHp(k, lv) { return 50 + k.guard * 10 + k.size * 4 + (lv - 1) * 6; }
  function powerMul(lv) { return 1 + (lv - 1) * 0.05; }

  /* ================= どうぐ ================= */
  const ITEMS = {
    berry:  { name: "かいふくのみ",   desc: "バトルで HPを 4わり かいふく", ic: "food",     battle: true },
    power:  { name: "パワーのもと",   desc: "バトルで こうげきが 1.3ばい", ic: "flame",    battle: true },
    shield: { name: "ガードのたて",   desc: "バトルで つぎの こうげきを ふせぐ", ic: "shield", battle: true },
    candy:  { name: "けいけんアメ",   desc: "かいじゅうに あげると けいけんち +60", ic: "gem", battle: false }
  };
  const ITEM_ORDER = ["berry", "power", "shield", "candy"];
  function loadItems() {
    try {
      const raw = localStorage.getItem(ITEM_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    // はじめての プレゼント
    const start = { berry: 2, power: 1, shield: 1, candy: 2 };
    saveItems(start);
    return start;
  }
  function saveItems(d) { try { localStorage.setItem(ITEM_KEY, JSON.stringify(d)); } catch {} }
  function itemCount(key) { return loadItems()[key] || 0; }
  function addItem(key, n) {
    const d = loadItems();
    d[key] = (d[key] || 0) + (n || 1);
    saveItems(d);
  }
  function useItem(key) {
    const d = loadItems();
    if (!d[key]) return false;
    d[key]--;
    saveItems(d);
    return true;
  }
  // ごほうび: weights で ランダムに 1こ
  function randomItem(weights) {
    const w = weights || { berry: 35, power: 20, shield: 20, candy: 25 };
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const k of Object.keys(w)) { r -= w[k]; if (r < 0) return k; }
    return "berry";
  }
  function giveRandomItem(label, weights) {
    const key = randomItem(weights);
    addItem(key, 1);
    window.App && App.toast(`${App.icon(ITEMS[key].ic)} <span class="gold">${ITEMS[key].name}</span> を もらった！${label ? " " + label : ""}`);
    return key;
  }
  function itemChipsHTML(onlyBattle) {
    return ITEM_ORDER.filter(k => !onlyBattle || ITEMS[k].battle).map(k =>
      `<span class="item-chip ${itemCount(k) ? "" : "zero"}">${App.icon(ITEMS[k].ic)}${ITEMS[k].name}<b>×${itemCount(k)}</b></span>`).join("");
  }

  /* ================= ずかん詳細の「そだてる」 ================= */
  function growHTML(k) {
    const L = getLv(k.id);
    const pct = L.max ? 100 : Math.round(L.exp / L.need * 100);
    const moves = allMoves(k).map(m => {
      const got = m.lv <= L.lv;
      return `<div class="gw-move ${got ? "" : "locked"}">
        <span class="gw-mv-ic ${m.cls}">${App.icon(m.ic)}</span>
        <span class="gw-mv-tx"><b>${got ? m.name : "？？？"}</b><small>${got ? m.desc : `Lv.${m.lv}で おぼえる`}</small></span>
      </div>`;
    }).join("");
    const candy = itemCount("candy");
    return `
      <div class="dt-sec-title">${App.icon("up")} そだてる</div>
      <div class="grow-box">
        <div class="gw-top">
          <span class="gw-lv">Lv.<b>${L.lv}</b></span>
          <div class="gw-exp">
            <div class="xp-bar"><div class="xp-fill" style="width:${pct}%"></div></div>
            <small>${L.max ? "さいこう レベル！" : `つぎの レベルまで ${L.need - L.exp}`}</small>
          </div>
        </div>
        <div class="gw-stats">
          <span>HP <b>${battleHp(k, L.lv)}</b></span>
          <span>こうげき <b>×${powerMul(L.lv).toFixed(2)}</b></span>
        </div>
        <div class="gw-moves">${moves}</div>
        <button class="btn ghost gw-candy" id="gw-candy" ${candy && !L.max ? "" : "disabled"}>
          ${App.icon("gem")} けいけんアメを あげる（のこり ${candy}こ）
        </button>
        <div class="gw-tip">バトルで たたかうと つよく なるよ！</div>
      </div>`;
  }
  function bindGrow(k, rerender) {
    const b = document.getElementById("gw-candy");
    if (!b) return;
    b.addEventListener("click", e => {
      e.stopPropagation();
      if (!useItem("candy")) return;
      window.SFX && SFX.good();
      const r = addExp(k.id, 60);
      announceLevelUp(k, r);
      rerender();
    });
  }

  // レベルアップの おしらせ
  function announceLevelUp(k, r) {
    if (r.after <= r.before) {
      App.toast(`${App.icon("gem")} ${k.name}の けいけんち アップ！`);
      return;
    }
    const ov = document.createElement("div");
    ov.className = "lvup-overlay";
    ov.innerHTML = `
      <div class="lvup-box">
        <img class="lvup-face" src="${Media.thumb(k.id, 1)}" alt="">
        <div class="lvup-label">${k.name}</div>
        <div class="lvup-num">Lv.${r.after}</div>
        ${r.newMoves.length ? `<div class="lvup-title">あたらしい わざ<br><b>${r.newMoves.join("・")}</b><br>を おぼえた！</div>` : `<div class="lvup-title">つよく なった！</div>`}
        <button class="btn warm lvup-close">やったー！</button>
      </div>`;
    document.body.appendChild(ov);
    window.SFX && SFX.levelUp();
    App.confetti(120);
    App.speak(`${k.name}が レベル${r.after}に あがった！${r.newMoves.length ? ` ${r.newMoves.join("と")}を おぼえた！` : ""}`);
    ov.querySelector(".lvup-close").addEventListener("click", () => ov.remove());
  }

  window.Sim = {
    MAX_LV, ITEMS, ITEM_ORDER,
    getLv, addExp, movesFor, allMoves, battleHp, powerMul,
    itemCount, addItem, useItem, giveRandomItem, itemChipsHTML,
    growHTML, bindGrow, announceLevelUp
  };
})();
