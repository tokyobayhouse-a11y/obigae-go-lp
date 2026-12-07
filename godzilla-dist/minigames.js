/* かんたんゲーム: はたあげ / どっちが おおきい？ */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const sfx = n => { try { window.SFX && SFX[n] && SFX[n](); } catch {} };
  const rnd = n => Math.floor(Math.random() * n);

  /* ================= はたあげ ================= */
  const HA_LEN = 10;
  let ha = null;

  function openHata() {
    stopHata();
    ha = { k: KAIJU_DATA[rnd(KAIJU_DATA.length)], red: false, white: false, n: 0, score: 0, cmd: null, timer: null, lock: true };
    $("hata-body").innerHTML = `
      <div class="ha-top"><span id="ha-count">1 / ${HA_LEN}</span><span id="ha-score">0てん</span></div>
      <div class="ha-cmd" id="ha-cmd">よーい…</div>
      <div class="ha-bar"><i id="ha-bar"></i></div>
      <div class="ha-stage">
        <div class="ha-flag red" id="ha-red"><span></span></div>
        <img class="ha-photo" src="${Media.thumb(ha.k.id, 1)}" alt="">
        <div class="ha-flag white" id="ha-white"><span></span></div>
      </div>
      <div class="ha-btns">
        <button class="ha-btn red" data-c="red" data-u="1">あか<b>あげる</b></button>
        <button class="ha-btn white" data-c="white" data-u="1">しろ<b>あげる</b></button>
        <button class="ha-btn red dn" data-c="red" data-u="0">あか<b>さげる</b></button>
        <button class="ha-btn white dn" data-c="white" data-u="0">しろ<b>さげる</b></button>
      </div>`;
    document.querySelectorAll("#hata-body .ha-btn").forEach(b =>
      b.addEventListener("click", () => answerHata(b.dataset.c, b.dataset.u === "1")));
    App.show("screen-hata");
    ha.timer = setTimeout(nextHata, 900);
  }
  function stopHata() { if (ha && ha.timer) clearTimeout(ha.timer); }
  function drawFlags() {
    $("ha-red").classList.toggle("up", ha.red);
    $("ha-white").classList.toggle("up", ha.white);
  }
  function nextHata() {
    if (!ha || !$("ha-cmd")) return;
    if (!$("screen-hata").classList.contains("active")) { ha = null; return; } // がめんを はなれたら とめる
    if (ha.n >= HA_LEN) return finishHata();
    const c = rnd(2) ? "red" : "white";
    ha.cmd = { c, up: !ha[c] };
    ha.n++;
    const text = `${c === "red" ? "あか" : "しろ"} ${ha.cmd.up ? "あげて" : "さげて"}！`;
    const el = $("ha-cmd");
    el.textContent = text;
    el.className = "ha-cmd " + c;
    $("ha-count").textContent = `${ha.n} / ${HA_LEN}`;
    App.speak && App.speak(text);
    const ms = Math.max(2600, 5000 - ha.n * 220);
    const bar = $("ha-bar");
    bar.style.transition = "none"; bar.style.width = "100%";
    void bar.offsetWidth;
    bar.style.transition = `width ${ms}ms linear`; bar.style.width = "0%";
    ha.lock = false;
    ha.timer = setTimeout(() => judgeHata(false, "じかんぎれ…"), ms);
  }
  function answerHata(c, up) {
    if (!ha || ha.lock) return;
    const ok = c === ha.cmd.c && up === ha.cmd.up;
    judgeHata(ok, ok ? "" : "ちがうよ…");
  }
  function judgeHata(ok, why) {
    if (!ha || ha.lock) return;
    if (!$("screen-hata").classList.contains("active")) { clearTimeout(ha.timer); ha = null; return; }
    ha.lock = true;
    clearTimeout(ha.timer);
    ha[ha.cmd.c] = ha.cmd.up; // はたは ただしい むきに うごく
    drawFlags();
    const el = $("ha-cmd");
    if (ok) { ha.score++; sfx("good"); el.textContent = "せいかい！"; el.className = "ha-cmd ok"; }
    else { sfx("bad"); el.textContent = why; el.className = "ha-cmd ng"; if (navigator.vibrate) navigator.vibrate(60); }
    $("ha-score").textContent = `${ha.score}てん`;
    ha.timer = setTimeout(nextHata, 900);
  }
  function finishHata() {
    const s = ha.score, great = s >= 8;
    if (great) { App.confetti(140); sfx("victory"); App.addXp(5, "はたあげ"); }
    let prize = "";
    if (s === HA_LEN && window.Extras && Extras.addTicket("")) prize = `<div class="jk-prize">ガチャけんを 1まい ゲット！</div>`;
    $("hata-body").innerHTML = `
      <div class="jk-result ${great ? "win" : "lose"}">${s === HA_LEN ? "ぜんぶ せいかい！ すごい！" : great ? "じょうず！" : "つぎは もっと できるよ！"}</div>
      <div class="jk-final">${s} / ${HA_LEN}</div>
      ${prize}
      <button class="btn warm" id="ha-again">もういちど</button>
      <button class="btn ghost" id="ha-back" style="margin-top:10px">あそぶに もどる</button>`;
    $("ha-again").addEventListener("click", () => { sfx("tap"); openHata(); });
    $("ha-back").addEventListener("click", () => { sfx("tap"); App.route("play"); });
  }

  /* ================= どっちが おおきい？ ================= */
  const DC_LEN = 5;
  let dc = null;

  function openDocchi() {
    dc = { n: 0, score: 0, lock: false };
    App.show("screen-docchi");
    nextDocchi();
  }
  function nextDocchi() {
    if (dc.n >= DC_LEN) return finishDocchi();
    const pool = KAIJU_DATA.filter(k => !k.isLength);
    let a, b;
    do { a = pool[rnd(pool.length)]; b = pool[rnd(pool.length)]; }
    while (a.id === b.id || Math.max(a.height, b.height) < Math.min(a.height, b.height) * 1.3);
    dc.a = a; dc.b = b; dc.n++; dc.lock = false;
    const card = (k, s) => `
      <button class="dc-card" data-s="${s}">
        <img src="${Media.img(k.id, 1)}" alt="">
        <span class="dc-name">${App.nm2(k)}</span>
        <span class="dc-h" hidden>${k.height}m</span>
      </button>`;
    $("docchi-body").innerHTML = `
      <div class="ha-top"><span>${dc.n} / ${DC_LEN}</span><span>${dc.score}てん</span></div>
      <div class="ha-cmd" id="dc-msg">おおきいのは どっち？</div>
      <div class="dc-row">${card(a, "a")}${card(b, "b")}</div>`;
    document.querySelectorAll("#docchi-body .dc-card").forEach(el =>
      el.addEventListener("click", () => answerDocchi(el.dataset.s)));
    if (dc.n === 1) App.speak && App.speak("おおきいのは どっち？");
  }
  function answerDocchi(s) {
    if (!dc || dc.lock) return;
    dc.lock = true;
    const big = dc.a.height > dc.b.height ? "a" : "b";
    const ok = s === big;
    document.querySelectorAll("#docchi-body .dc-card").forEach(el => {
      el.classList.add(el.dataset.s === big ? "big" : "small");
      el.querySelector(".dc-h").hidden = false;
    });
    const msg = $("dc-msg");
    if (ok) { dc.score++; sfx("good"); msg.textContent = "せいかい！"; msg.className = "ha-cmd ok"; App.cheer("せいかい！", `${(big === "a" ? dc.a : dc.b).height}メートル！`); }
    else { sfx("bad"); msg.textContent = "ざんねん…"; msg.className = "ha-cmd ng"; }
    setTimeout(() => { if (dc && $("dc-msg")) nextDocchi(); }, ok ? 1900 : 1700);
  }
  function finishDocchi() {
    const s = dc.score, great = s >= 4;
    if (great) { App.confetti(140); sfx("victory"); App.addXp(5, "どっちが おおきい"); }
    let prize = "";
    if (s === DC_LEN && window.Extras && Extras.addTicket("")) prize = `<div class="jk-prize">ガチャけんを 1まい ゲット！</div>`;
    $("docchi-body").innerHTML = `
      <div class="jk-result ${great ? "win" : "lose"}">${s === DC_LEN ? "ぜんぶ せいかい！ すごい！" : great ? "じょうず！" : "つぎは もっと できるよ！"}</div>
      <div class="jk-final">${s} / ${DC_LEN}</div>
      ${prize}
      <button class="btn warm" id="dc-again">もういちど</button>
      <button class="btn ghost" id="dc-back" style="margin-top:10px">あそぶに もどる</button>`;
    $("dc-again").addEventListener("click", () => { sfx("tap"); openDocchi(); });
    $("dc-back").addEventListener("click", () => { sfx("tap"); App.route("play"); });
  }

  /* ================= どのカードかな(3まいシャッフル) ================= */
  const SH_LEN = 5;
  let sh = null;
  const shAlive = () => sh && $("screen-shuffle").classList.contains("active") && $("sh-table");

  function openShuffle() {
    sh = { n: 0, score: 0, lock: true, gen: (sh ? sh.gen || 0 : 0) + 1 };
    App.show("screen-shuffle");
    nextShuffle();
  }
  function shPlace() {
    sh.cards.forEach((el, i) => { el.style.transform = `translateX(${sh.pos[i] * 108}%)`; });
  }
  function nextShuffle() {
    if (sh.n >= SH_LEN) return finishShuffle();
    sh.n++;
    const gz = KAIJU_DATA.filter(k => k.type === "godzilla");
    sh.k = gz[rnd(gz.length)];
    sh.target = rnd(3);
    sh.pos = [0, 1, 2];
    sh.lock = true;
    $("shuffle-body").innerHTML = `
      <div class="ha-top"><span>${sh.n} / ${SH_LEN}</span><span>${sh.score}てん</span></div>
      <div class="ha-cmd" id="sh-msg">ゴジラを よく みてね</div>
      <div class="sh-table" id="sh-table">
        ${[0, 1, 2].map(i => `
          <button class="sh-card" data-i="${i}">
            <span class="sh-face">${i === sh.target ? `<img src="${Media.thumb(sh.k.id, 1)}" alt=""><b>ゴジラ</b>` : `<i>はずれ</i>`}</span>
            <span class="sh-back">？</span>
          </button>`).join("")}
      </div>`;
    sh.cards = [...document.querySelectorAll("#sh-table .sh-card")];
    shPlace();
    sh.cards.forEach(el => el.addEventListener("click", () => answerShuffle(+el.dataset.i)));
    if (sh.n === 1) App.speak && App.speak("ゴジラの カードを よく みてね");
    const gen = sh.gen;
    setTimeout(() => {
      if (!shAlive() || sh.gen !== gen) return;
      sh.cards.forEach(el => el.classList.add("hid"));
      sfx("flip");
      $("sh-msg").textContent = "まぜるよ…";
      const swaps = 2 + sh.n, ms = Math.max(330, 620 - sh.n * 55);
      sh.cards.forEach(el => { el.style.transitionDuration = ms + "ms"; });
      let c = 0;
      const step = () => {
        if (!shAlive() || sh.gen !== gen) return;
        if (c++ >= swaps) {
          sh.lock = false;
          $("sh-msg").textContent = "ゴジラは どれ？";
          $("sh-msg").className = "ha-cmd ok";
          return;
        }
        const a = rnd(3); let b = rnd(2); if (b >= a) b++;
        const t = sh.pos[a]; sh.pos[a] = sh.pos[b]; sh.pos[b] = t;
        sh.cards[a].classList.add("lift");
        shPlace();
        sfx("tap");
        setTimeout(() => { sh.cards && sh.cards[a] && sh.cards[a].classList.remove("lift"); step(); }, ms + 60);
      };
      setTimeout(step, 500);
    }, 1700);
  }
  function answerShuffle(i) {
    if (!sh || sh.lock) return;
    sh.lock = true;
    const ok = i === sh.target;
    sh.cards.forEach(el => el.classList.remove("hid"));
    sh.cards[sh.target].classList.add("hit");
    const msg = $("sh-msg");
    if (ok) { sh.score++; sfx("good"); msg.textContent = "あたり！"; msg.className = "ha-cmd ok"; App.cheer("あたり！", "よく みてたね"); }
    else { sfx("bad"); msg.textContent = "はずれ…"; msg.className = "ha-cmd ng"; sh.cards[i].classList.add("miss"); if (navigator.vibrate) navigator.vibrate(60); }
    const gen = sh.gen;
    setTimeout(() => { if (shAlive() && sh.gen === gen) nextShuffle(); }, ok ? 1900 : 1700);
  }
  function finishShuffle() {
    const s = sh.score, great = s >= 4;
    if (great) { App.confetti(140); sfx("victory"); App.addXp(5, "どのカードかな"); }
    let prize = "";
    if (s === SH_LEN && window.Extras && Extras.addTicket("")) prize = `<div class="jk-prize">ガチャけんを 1まい ゲット！</div>`;
    $("shuffle-body").innerHTML = `
      <div class="jk-result ${great ? "win" : "lose"}">${s === SH_LEN ? "ぜんぶ あたり！ すごい！" : great ? "じょうず！" : "つぎは もっと あたるよ！"}</div>
      <div class="jk-final">${s} / ${SH_LEN}</div>
      ${prize}
      <button class="btn warm" id="sh-again">もういちど</button>
      <button class="btn ghost" id="sh-back" style="margin-top:10px">あそぶに もどる</button>`;
    $("sh-again").addEventListener("click", () => { sfx("tap"); openShuffle(); });
    $("sh-back").addEventListener("click", () => { sfx("tap"); App.route("play"); });
  }

  window.Mini = { openHata, openDocchi, stopHata, openShuffle };
})();
