// ゴジラずかん v20 - カードガチャ / ねんぴょう / かんけい / ランキング / サイズくらべ
(function() {
  const GACHA_KEY = "godzilla_zukan_gacha_v20";
  const GACHA_DAILY = 3;

  const $ = id => document.getElementById(id);
  const rnd = n => Math.floor(Math.random() * n);
  const ic = (n, c) => window.App.icon(n, c);

  /* ============================================================
     カードガチャ (1にち3かい)
     ============================================================ */
  function todayStr() {
    const t = new Date();
    return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`;
  }
  function loadGacha() {
    try {
      const g = JSON.parse(localStorage.getItem(GACHA_KEY) || "null");
      if (g && g.date === todayStr()) return g;
    } catch {}
    return { date: todayStr(), used: 0 };
  }
  function saveGacha(g) { try { localStorage.setItem(GACHA_KEY, JSON.stringify(g)); } catch {} }
  // ガチャけん: バトルに かつ / クイズで ぜんもん せいかい で もらえる(1にち 3まい まで)
  const TICKET_KEY = "godzilla_zukan_ticket_v37";
  const TICKET_DAILY_MAX = 3;
  function tickets() { try { return Math.max(0, parseInt(localStorage.getItem(TICKET_KEY) || "0", 10) || 0); } catch { return 0; } }
  function setTickets(n) { try { localStorage.setItem(TICKET_KEY, String(Math.max(0, n))); } catch {} }
  function dailyLeft() { return Math.max(0, GACHA_DAILY - loadGacha().used); }
  function gachaLeft() { return dailyLeft() + tickets(); }
  function addTicket(why) {
    const g = loadGacha();
    if ((g.earned || 0) >= TICKET_DAILY_MAX) return false;
    g.earned = (g.earned || 0) + 1;
    saveGacha(g);
    setTickets(tickets() + 1);
    setTimeout(() => App.toast(`${ic("sparkles")} <span class="gold">ガチャけん</span> を 1まい もらった！${why ? " " + why : ""}`), 1200);
    return true;
  }
  function gachaNote() {
    const d = dailyLeft(), t = tickets();
    if (d + t <= 0) return "きょうの ぶんは おしまい！ バトルに かつと ガチャけんが もらえるよ";
    return `あと ${d + t}かい ひけるよ！${t ? `（ガチャけん ${t}まい）` : ""}`;
  }

  function rollRarity() {
    const total = Object.values(GACHA_WEIGHTS).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const [rank, w] of Object.entries(GACHA_WEIGHTS)) {
      if ((r -= w) < 0) return rank;
    }
    return "R";
  }
  function rollKaiju() {
    const rank = rollRarity();
    const pool = KAIJU_DATA.filter(k => k.rarity === rank);
    return pool[rnd(pool.length)];
  }

  let gachaBusy = false;

  function openGacha() {
    gachaBusy = false;
    renderGacha();
    App.show("screen-gacha");
  }

  function gachaPips() {
    const used = loadGacha().used;
    return Array.from({ length: GACHA_DAILY }, (_, i) => `<div class="g-pip ${i < GACHA_DAILY - used ? "on" : ""}"></div>`).join("")
      + Array.from({ length: Math.min(tickets(), 6) }, () => `<div class="g-pip tk on"></div>`).join("");
  }

  function emblemSVG() {
    return `<img class="g-logo" src="assets/ui/logo.webp" alt=""><span class="g-q">？</span>`;
  }

  function renderGacha(result) {
    const left = gachaLeft();
    $("gacha-side").textContent = `のこり${left}`;
    const owned = App.ownedCount();
    const pct = Math.round(owned / KAIJU_DATA.length * 100);

    $("gacha-body").innerHTML = `
      <div class="gacha-top">
        <div class="gacha-pips">${gachaPips()}</div>
        <div class="gacha-note">${gachaNote()}</div>
      </div>
      <div class="gacha-stage">
        <div class="g-aura" id="g-aura"></div>
        <div class="g-card" id="g-card">
          <div class="g-inner">
            <div class="g-face g-back">${emblemSVG()}</div>
            <div class="g-face g-front" id="g-front"></div>
          </div>
        </div>
      </div>
      <div class="g-result-name" id="g-result">${result || ""}</div>
      <button class="big-btn purple g-pull" id="g-pull" ${left <= 0 ? "disabled" : ""}><span class="bt">${left > 0 ? "ガチャを ひく！" : "また あした！"}</span></button>
      <div class="coll-plate" id="g-collplate" style="margin-top:16px">あつめた カード <b>${owned}</b><small>/ ${KAIJU_DATA.length}</small></div>
      <button class="mv2 steel wide" id="g-tozukan" style="width:100%;margin-top:12px;justify-content:center"><span style="text-align:center">ずかんを みる</span></button>
      <button class="g-reset" id="g-reset">カードを ぜんぶ けして さいしょから</button>`;

    $("g-pull").onclick = onPullClick;
    $("g-tozukan").onclick = () => { SFX.tap(); App.openZukan(); };
    $("g-reset").onclick = () => {
      if (!confirm("カードを ぜんぶ けして、さいしょから はじめる？")) return;
      if (!confirm("ほんとうに けす？ もとに もどせないよ")) return;
      App.resetCards(); SFX.tap(); renderGacha(); App.toast("カードを リセットしたよ！ ガチャから はじめよう");
    };
  }

  function bindCollGrid() {
    document.querySelectorAll("#g-coll .k-card").forEach(c => {
      c.addEventListener("click", () => {
        const id = c.dataset.kid;
        if (App.isOwned(id)) { SFX.tap(); App.openDetailById(id); }
        else {
          SFX.flip();
          App.toast(`${ic("sparkles")} まだ もってないよ！ ガチャで ゲットしよう！`);
        }
      });
    });
  }

  // ボタンは常にこれ1本: めくれた状態なら裏に戻してから次を引く
  function onPullClick() {
    if (gachaBusy || gachaLeft() <= 0) return;
    SFX.tap();
    const card = $("g-card");
    if (card.classList.contains("flipped")) {
      gachaBusy = true;
      card.classList.remove("flipped");
      $("g-aura").className = "g-aura";
      $("g-result").innerHTML = "";
      setTimeout(() => { gachaBusy = false; pullGacha(); }, 430);
    } else {
      pullGacha();
    }
  }

  // ほしを かずだけ ならべて 1こずつ ポンと だす (すうじが よめない こ むけ)
  const STAR_SVG = `<svg class="g-st" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7l-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z"/></svg>`;
  const STAR_YOMI = { 1: "ほし ひとつ", 2: "ほし ふたつ", 3: "ほし みっつ", 4: "ほし よっつ", 5: "ほし いつつ" };
  function popStars(row, word, n, done) {
    const alive = () => row && row.isConnected && $("screen-gacha").classList.contains("active");
    [...row.children].forEach((el, i) => setTimeout(() => {
      if (!alive()) return;
      el.classList.add("on");
      SFX.starPop(i, i === n - 1);
      if (i === n - 1) setTimeout(() => { if (alive()) { word.classList.add("on"); row.classList.add("full"); done(); } }, 260);
    }, 650 + i * 300));
  }

  function pullGacha() {
    if (gachaBusy || gachaLeft() <= 0) return;
    gachaBusy = true;
    const g = loadGacha();
    if (g.used < GACHA_DAILY) { g.used++; saveGacha(g); }
    else setTickets(tickets() - 1);

    const k = rollKaiju();
    const rar = RARITY_INFO[k.rarity];
    SFX.riser();
    const btn = $("g-pull");
    btn.disabled = true;
    $("gacha-side").textContent = `のこり${gachaLeft()}`;
    $("gacha-body").querySelector(".gacha-pips").innerHTML = gachaPips();
    const left = gachaLeft();
    $("gacha-body").querySelector(".gacha-note").textContent = gachaNote();

    setTimeout(() => {
      if (!$("g-card")) { gachaBusy = false; return; } // 画面を離れた
      const front = $("g-front");
      front.innerHTML = App.cardHTML(k);
      $("g-aura").className = `g-aura a-${k.rarity} show`;
      $("g-card").classList.add("flipped");
      SFX.reveal(k.rarity);

      const res = App.own(k.id, "gacha");
      const tag = res.isNew
        ? `<span class="g-tag-new">NEW! はじめての カード！</span>`
        : res.starUp
          ? `<span class="g-tag-dup">おなじ カード！</span>`
          : `<span class="g-tag-dup">もってた！ +XP</span>`;
      if (!res.isNew) Sim.addItem("candy", 1);
      $("g-result").innerHTML = `
        <div class="g-stars r${rar.n}" id="g-stars" aria-label="ほし ${rar.n}こ">${STAR_SVG.repeat(rar.n)}</div>
        <div class="g-word" id="g-word">${rar.word}！</div>
        <div class="rn${k.name.length > 12 ? " long" : ""}">${k.name}</div>
        <div class="rt">${k.title}</div>
        ${tag}${res.isNew ? "" : `<span class="g-tag-dup">けいけんアメ +1</span>`}`;
      popStars($("g-stars"), $("g-word"), rar.n, () => {
        if (rar.n >= 4) App.confetti(rar.n === 5 ? 160 : 90);
        App.speak(`${STAR_YOMI[rar.n]}！ ${rar.word}！ ${k.name}！`);
      });

      // めくれたカードをタップで詳細へ
      const fc = front.querySelector(".k-card");
      if (fc) fc.addEventListener("click", () => { SFX.tap(); App.openDetailById(k.id); });

      // コレクション表示を更新
      const owned = App.ownedCount();
      const pct = Math.round(owned / KAIJU_DATA.length * 100);
      const cp = $("g-collplate");
      if (cp) cp.innerHTML = `あつめた カード <b>${owned}</b><small>/ ${KAIJU_DATA.length}</small>`;

      const left = gachaLeft();
      btn.disabled = left <= 0;
      btn.innerHTML = `<span class="bt">${left > 0 ? "もういっかい ひく！" : "また あした！"}</span>`;
      gachaBusy = false;
    }, 750);
  }

  /* ============================================================
     ねんぴょう (時代ごと)
     ============================================================ */
  // もっていない かいじゅうは ？ で かくす
  const own = k => App.isOwned(k.id);
  const faceImg = (k, extra) => own(k)
    ? `<img src="${Media.thumb(k.id, 1)}" alt="" loading="lazy" ${extra || ""}>`
    : `<span class="lk-q">？</span>`;
  const faceName = k => own(k) ? k.name : "？？？";
  function tapFace(id) {
    if (App.isOwned(id)) { SFX.tap(); App.openDetailById(id); }
    else { SFX.flip(); App.toast("まだ もってない カードだよ。ガチャで さがそう！"); }
  }
  // えいがの なまえ(ひらがな)
  const FILM = {
    "showa-1954": "ゴジラ", "showa-kingkong": "キングコング たい ゴジラ", "showa-mothra": "モスラ たい ゴジラ",
    "showa-ghidorah": "さんだいかいじゅう ちきゅう さいだいの けっせん", "showa-hedora": "ゴジラ たい ヘドラ",
    "showa-mechagodzilla": "メカゴジラの ぎゃくしゅう", "heisei-1984": "ゴジラ", "heisei-biollante": "ゴジラ VS ビオランテ",
    "heisei-ghidorah": "ゴジラ VS キングギドラ", "heisei-mothra": "ゴジラ VS モスラ", "heisei-mechagodzilla": "ゴジラ VS メカゴジラ",
    "heisei-spacegodzilla": "ゴジラ VS スペースゴジラ", "burning-godzilla": "ゴジラ VS デストロイア", "hollywood-1998": "アメリカの ゴジラ",
    "millennium-2000": "ゴジラ2000 ミレニアム", "final-wars": "ゴジラ ファイナル ウォーズ", "hollywood-2014": "アメリカの ゴジラ",
    "shin-godzilla": "シン・ゴジラ", "godzilla-earth": "アニメの ゴジラ", "king-of-monsters": "ゴジラ キング・オブ・モンスターズ",
    "godzilla-vs-kong": "ゴジラ VS コング", "godzilla-minus-one": "ゴジラ マイナスワン"
  };

  function openTimeline() {
    const gs = KAIJU_DATA.filter(k => k.type === "godzilla").sort((a, b) => a.year - b.year);
    const eras = [];
    gs.forEach(k => {
      let e = eras.find(x => x.name === k.era);
      if (!e) { e = { name: k.era, items: [] }; eras.push(e); }
      e.items.push(k);
    });
    $("timeline-body").innerHTML = eras.map(e => `
      <div class="tl-era"><span class="era-chip">${e.name}</span></div>
      <div class="tl-items">
        ${e.items.map(k => `
          <button class="tl-item" data-kid="${k.id}">
            ${faceImg(k)}
            <span>
              <span class="tl-year">${k.year}ねん</span>
              <div class="tl-name">${faceName(k)}</div>
              <div class="tl-sub">えいが「${FILM[k.id] || "ゴジラ"}」</div>
            </span>
          </button>`).join("")}
      </div>`).join("");
    document.querySelectorAll("#timeline-body .tl-item").forEach(b =>
      b.addEventListener("click", () => tapFace(b.dataset.kid)));
    App.show("screen-timeline");
  }

  /* ============================================================
     かんけいマップ
     ============================================================ */
  const FAMILY_GROUPS = [
    { name: "ゴジラ おやこ", rel: "ゴジラと こどもの ミニラ", members: ["showa-1954", "minilla", "final-wars"] },
    { name: "えいえんの ライバル", rel: "うちゅうから きた きんいろの りゅう", members: ["king-ghidorah", "showa-ghidorah", "heisei-ghidorah", "king-of-monsters"] },
    { name: "モスラ きょうだい", rel: "ひかりの モスラと やみの バトラ", members: ["mothra", "battra", "heisei-mothra"] },
    { name: "メカゴジラ シリーズ", rel: "ゴジラそっくりの ロボット", members: ["mechagodzilla", "showa-mechagodzilla", "heisei-mechagodzilla", "jet-jaguar"] },
    { name: "キングコングと ゴジラ", rel: "60ねん ごしの さいせん", members: ["kingkong", "showa-kingkong", "godzilla-vs-kong"] },
    { name: "ビオランテの ひみつ", rel: "ゴジラの ちからと ばらが あわさった", members: ["heisei-biollante", "biollante", "showa-1954"] },
    { name: "うちゅう かいじゅう", rel: "うちゅうから やってきた", members: ["space-godzilla", "heisei-spacegodzilla", "king-ghidorah", "orga", "gigan"] },
    { name: "むしの なかま", rel: "おおきな こんちゅうたち", members: ["megalon", "megaguirus", "meganulon", "kamacuras", "kumonga"] },
    { name: "うみの なかま", rel: "うみで くらす かいじゅう", members: ["ebirah", "manda", "titanosaurus", "hedorah"] },
    { name: "ゴジラの しんゆう", rel: "いっしょに たたかった なかま", members: ["anguirus", "rodan", "jet-jaguar", "minilla"] }
  ];

  function openFamily() {
    $("family-body").innerHTML = FAMILY_GROUPS.map(g => {
      const ms = g.members.map(id => KAIJU_DATA.find(k => k.id === id)).filter(Boolean);
      return `
        <div class="fam-group">
          <div class="fam-title">${g.name}</div>
          <div class="fam-rel">${g.rel}</div>
          <div class="fam-row">
            ${ms.map(k => `
              <button class="fam-m" data-kid="${k.id}">
                ${faceImg(k)}
                <span>${faceName(k)}</span>
              </button>`).join("")}
          </div>
        </div>`;
    }).join("");
    document.querySelectorAll("#family-body .fam-m").forEach(b =>
      b.addEventListener("click", () => tapFace(b.dataset.kid)));
    App.show("screen-family");
  }

  /* ============================================================
     ランキング (トップ3ひょうしょうだい)
     ============================================================ */
  const RANK_TYPES = [
    { key: "height", label: "たかさ", val: k => `${k.height}m`, sort: (a, b) => b.height - a.height },
    { key: "weight", label: "おもさ", val: k => `${k.weight.toLocaleString()}t`, sort: (a, b) => b.weight - a.weight },
    { key: "total", label: "そうごう", val: k => `${k.power + k.speed + k.guard + k.special + k.size}pt`, sort: (a, b) => (b.power + b.speed + b.guard + b.special + b.size) - (a.power + a.speed + a.guard + a.special + a.size) },
    { key: "speed", label: "はやさ", val: k => `はやさ${k.speed}`, sort: (a, b) => b.speed - a.speed || b.power - a.power },
    { key: "old", label: "ふるい", val: k => `${k.year}ねん`, sort: (a, b) => a.year - b.year }
  ];
  let rankType = "height";

  function openRanking() {
    $("rank-chips").innerHTML = RANK_TYPES.map(t =>
      `<button class="chip ${t.key === rankType ? "active" : ""}" data-rk="${t.key}">${t.label}</button>`).join("");
    document.querySelectorAll("#rank-chips .chip").forEach(c => {
      c.addEventListener("click", () => {
        SFX.tap();
        rankType = c.dataset.rk;
        openRanking();
      });
    });
    const t = RANK_TYPES.find(x => x.key === rankType);
    // たかさは「しんちょう」だけ(マンダの 150m は からだの ながさ なので はずす)
    const sorted = KAIJU_DATA.filter(k => !(t.key === "height" && k.isLength)).sort(t.sort);
    const [g1, g2, g3] = sorted;
    $("ranking-body").innerHTML = `
      <div class="podium">
        <div class="pd-col second" data-kid="${g2.id}">
          ${faceImg(g2)}<div class="pd-name">${faceName(g2)}</div><div class="pd-val">${t.val(g2)}</div><div class="pd-base">2</div>
        </div>
        <div class="pd-col first" data-kid="${g1.id}">
          ${faceImg(g1)}<div class="pd-name">${faceName(g1)}</div><div class="pd-val">${t.val(g1)}</div><div class="pd-base">1</div>
        </div>
        <div class="pd-col third" data-kid="${g3.id}">
          ${faceImg(g3)}<div class="pd-name">${faceName(g3)}</div><div class="pd-val">${t.val(g3)}</div><div class="pd-base">3</div>
        </div>
      </div>
      <div class="rank-list">
        ${sorted.slice(3, 20).map((k, i) => `
          <button class="rank-row" data-kid="${k.id}">
            <span class="rank-no">${i + 4}</span>
            ${faceImg(k)}
            <span class="rank-n">${faceName(k)}</span>
            <span class="rank-v">${t.val(k)}</span>
          </button>`).join("")}
      </div>`;
    document.querySelectorAll("#ranking-body [data-kid]").forEach(el =>
      el.addEventListener("click", () => tapFace(el.dataset.kid)));
    App.show("screen-ranking");
  }

  /* ============================================================
     サイズくらべ
     ============================================================ */
  let cmpId = "showa-1954";

  function openCompare() {
    renderCompare();
    App.show("screen-compare");
  }

  function renderCompare() {
    const pool = KAIJU_DATA.filter(x => App.isOwned(x.id) && !x.isLength);
    if (!pool.length) {
      $("compare-body").innerHTML = `<div class="msg-box">まだ くらべられる カードが ないよ！<br><span class="sub">ガチャで カードを あてると くらべられるよ</span></div>`;
      return;
    }
    const k = pool.find(x => x.id === cmpId) || pool[0];
    const TOWER = 333;
    const maxH = Math.max(k.height, TOWER) * 1.12;
    const kaijuPct = k.height / maxH * 100;
    const towerPct = TOWER / maxH * 100;
    const childPct = Math.max(1.2 / maxH * 100, 0.9);
    const ratio = k.height / TOWER;
    const ratioText = ratio >= 1
      ? `とうきょうタワーより <b>${ratio.toFixed(1)}ばい</b> おおきい！`
      : `とうきょうタワーの <b>${Math.round(ratio * 100)}%</b> くらい`;

    $("compare-body").innerHTML = `
      <div class="cmp-arena">
        <div class="cmp-grid">
          <div class="cmp-col">
            <div class="cmp-shape" style="height:${kaijuPct}%">
              <img src="${Media.thumb(k.id, 1)}" alt="${k.name}" onerror="this.style.display='none'">
              <span class="cmp-label">${k.height}m</span>
            </div>
            <div class="cmp-name">${k.name}</div>
          </div>
          <div class="cmp-col">
            <div class="cmp-shape" style="height:${towerPct}%;background:linear-gradient(180deg,#ff7a3c,#b83c14)">
              <span class="cmp-emoji">🗼</span>
              <span class="cmp-label">333m</span>
            </div>
            <div class="cmp-name">とうきょうタワー</div>
          </div>
          <div class="cmp-col">
            <div class="cmp-shape" style="height:${childPct}%;background:linear-gradient(180deg,#7f9cc9,#42546f)">
              <span class="cmp-label" style="top:-26px">1.2m</span>
            </div>
            <div class="cmp-name">5さいのこ</div>
          </div>
        </div>
        <div class="cmp-ratio">${ratioText}</div>
      </div>
      <div class="cmp-pick-label">くらべたい かいじゅうを えらぼう</div>
      <div class="cmp-picker">
        ${pool.map(x => `
          <button class="cmp-pk ${x.id === k.id ? "active" : ""}" data-kid="${x.id}">
            <img src="${Media.thumb(x.id, 1)}" alt="${x.name}" loading="lazy" onerror="this.style.display='none'">
            <span>${x.name}</span><small>${x.height}m</small>
          </button>`).join("")}
      </div>`;
    document.querySelectorAll("#compare-body .cmp-pk").forEach(b => {
      b.addEventListener("click", () => {
        SFX.tap();
        cmpId = b.dataset.kid;
        const keep = $("compare-body").scrollTop;
        renderCompare();
        $("compare-body").scrollTop = keep;
      });
    });
  }

  /* ================= 公開 ================= */
  window.Extras = { openGacha, gachaLeft, addTicket, openTimeline, openFamily, openRanking, openCompare };
})();
