/* じゃんけん: かいじゅうと 3ぼん しょうぶ */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const HANDS = [
    { key: "g", face: "✊", name: "グー" },
    { key: "c", face: "✌️", name: "チョキ" },
    { key: "p", face: "✋", name: "パー" }
  ];
  const GOAL = 3;
  let jk = null;
  const sfx = n => { try { window.SFX && SFX[n] && SFX[n](); } catch {} };

  function open() {
    const k = KAIJU_DATA[Math.floor(Math.random() * KAIJU_DATA.length)];
    jk = { k, me: 0, cpu: 0, busy: false, done: false };
    render();
    App.show("screen-janken");
  }

  function pips(n, cls) {
    return Array.from({ length: GOAL }, (_, i) => `<i class="jk-pip ${i < n ? "on " + cls : ""}"></i>`).join("");
  }

  function render() {
    $("janken-body").innerHTML = `
      <div class="jk-score">
        <div class="jk-side"><span>あいて</span><div>${pips(jk.cpu, "cpu")}</div></div>
        <div class="jk-goal">3かい かったら かち！</div>
        <div class="jk-side"><span>じぶん</span><div>${pips(jk.me, "me")}</div></div>
      </div>
      <div class="jk-stage">
        <img class="jk-photo" src="${Media.img(jk.k.id, 1)}" alt="">
        <div class="jk-foe-name">${App.nm2(jk.k)}</div>
        <div class="jk-hand foe" id="jk-foe">？</div>
      </div>
      <div class="jk-msg" id="jk-msg">どれを だす？</div>
      <div class="jk-hand mine" id="jk-mine"></div>
      <div class="jk-btns" id="jk-btns">
        ${HANDS.map((h, i) => `<button class="jk-btn b${i}" data-i="${i}"><span class="jk-face">${h.face}</span><b>${h.name}</b></button>`).join("")}
      </div>`;
    document.querySelectorAll("#jk-btns .jk-btn").forEach(b =>
      b.addEventListener("click", () => play(+b.dataset.i)));
  }

  function play(mine) {
    if (!jk || jk.busy || jk.done) return;
    jk.busy = true;
    sfx("tap");
    const foe = Math.floor(Math.random() * 3);
    const foeEl = $("jk-foe"), mineEl = $("jk-mine"), msg = $("jk-msg");
    document.querySelectorAll("#jk-btns .jk-btn").forEach((b, i) => b.classList.toggle("dim", i !== mine));
    mineEl.textContent = HANDS[mine].face;
    foeEl.textContent = "✊";
    foeEl.classList.add("shake");
    msg.textContent = "じゃん けん…";
    App.speak && App.speak("じゃんけん ぽん");
    setTimeout(() => {
      if (!jk) return;
      foeEl.classList.remove("shake");
      foeEl.textContent = HANDS[foe].face;
      foeEl.classList.add("pop");
      const r = (mine - foe + 3) % 3; // 0=あいこ 2=かち 1=まけ
      if (r === 0) { msg.textContent = "あいこ！ もういっかい！"; sfx("flip"); }
      else if (r === 2) { jk.me++; msg.innerHTML = `<b class="win">かち！</b>`; sfx("good"); App.cheer("かち！", `${HANDS[mine].name}で かったよ`); }
      else { jk.cpu++; msg.innerHTML = `<b class="lose">まけ…</b>`; sfx("bad"); if (navigator.vibrate) navigator.vibrate(60); }
      setTimeout(() => {
        if (!jk) return;
        if (jk.me >= GOAL || jk.cpu >= GOAL) return finish();
        jk.busy = false;
        render();
      }, r === 2 ? 1500 : 1100);
    }, 900);
  }

  function finish() {
    jk.done = true;
    const won = jk.me >= GOAL;
    let extra = "";
    if (won) {
      App.confetti(140); sfx("victory");
      App.addXp(5, "じゃんけん");
      if (window.Extras && Extras.addTicket && Extras.addTicket("")) extra = `<div class="jk-prize">ガチャけんを 1まい ゲット！</div>`;
      App.playRoar && App.playRoar(jk.k, null, 2500);
    }
    $("janken-body").innerHTML = `
      <div class="jk-stage end">
        <img class="jk-photo" src="${Media.img(jk.k.id, 1)}" alt="">
        <div class="jk-foe-name">${App.nm2(jk.k)}</div>
      </div>
      <div class="jk-result ${won ? "win" : "lose"}">${won ? "やったね！ きみの かち！" : "ざんねん！ つぎは かてるよ！"}</div>
      <div class="jk-final">${jk.me} − ${jk.cpu}</div>
      ${extra}
      <button class="btn warm" id="jk-again">もういちど</button>
      <button class="btn ghost" id="jk-back" style="margin-top:10px">あそぶに もどる</button>`;
    $("jk-again").addEventListener("click", () => { sfx("tap"); open(); });
    $("jk-back").addEventListener("click", () => { sfx("tap"); App.route("play"); });
  }

  window.Janken = { open };
})();
