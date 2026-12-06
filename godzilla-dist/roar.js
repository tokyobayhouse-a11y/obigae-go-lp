// ゴジラ咆哮再生 v12
// - ゴジラ系: 本物の音源（Public Domain / soundbible.com）
// - その他の怪獣: ROAR_TYPES パラメータから Web Audio で合成
(function() {
  const ROAR_SRC = "sounds/godzilla-roar.m4a";
  let audio = null;
  let synthCtx = null;

  function getAudio() {
    if (!audio) {
      audio = new Audio(ROAR_SRC);
      audio.preload = "auto";
      audio.volume = 1.0;
    }
    return audio;
  }

  function playGodzillaRoar() {
    const a = getAudio();
    try {
      a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }

  function stopRoar() {
    if (audio) {
      try { audio.pause(); audio.currentTime = 0; } catch (e) {}
    }
  }

  // ===== 合成なきごえエンジン =====
  function getSynthCtx() {
    if (!synthCtx) {
      try { synthCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { return null; }
    }
    if (synthCtx.state === "suspended") synthCtx.resume().catch(() => {});
    return synthCtx;
  }

  function makeDistCurve(amount) {
    const n = 256, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  // roarType名（ROAR_TYPESのキー）から鳴き声を合成再生。戻り値は再生秒数
  function playSynth(typeName) {
    const spec = (window.ROAR_TYPES || {})[typeName];
    const c = getSynthCtx();
    if (!spec || !c) return 0;
    const now = c.currentTime + 0.05;
    const dur = spec.duration || 1.2;

    // メインオシレータ + スイープ
    const osc = c.createOscillator();
    osc.type = spec.type || "sawtooth";
    const sweep = (spec.sweep && spec.sweep.length) ? spec.sweep : [spec.fundamental];
    osc.frequency.setValueAtTime(Math.max(20, sweep[0]), now);
    const stepT = dur / sweep.length;
    for (let i = 1; i < sweep.length; i++) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, sweep[i]), now + stepT * (i + 0.5));
    }

    // ローパスフィルタ
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = spec.filter || 2000;
    filter.Q.value = 3;

    // 音量エンベロープ
    const master = c.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.5, now + 0.06);
    master.gain.setValueAtTime(0.5, now + dur * 0.65);
    master.gain.exponentialRampToValueAtTime(0.001, now + dur);

    let head = osc;
    if (spec.distortion) {
      const ws = c.createWaveShaper();
      ws.curve = makeDistCurve(50);
      head.connect(ws);
      head = ws;
    }
    head.connect(filter);
    filter.connect(master);
    master.connect(c.destination);

    const stopAt = now + dur + 0.15;

    // growl: 低速AMでうなり
    if (spec.growl) {
      const lfo = c.createOscillator();
      lfo.frequency.value = 26;
      const lg = c.createGain();
      lg.gain.value = 0.22;
      lfo.connect(lg); lg.connect(master.gain);
      lfo.start(now); lfo.stop(stopAt);
    }
    // vibrato: FMでこえの揺れ
    if (spec.vibrato) {
      const v = c.createOscillator();
      v.frequency.value = spec.vibrato;
      const vg = c.createGain();
      vg.gain.value = Math.max(8, (spec.fundamental || 200) * 0.12);
      v.connect(vg); vg.connect(osc.frequency);
      v.start(now); v.stop(stopAt);
    }
    // ratchet: 断続ゲート（ギドラ・虫系のケケケ感）
    if (spec.ratchet) {
      const r = c.createOscillator();
      r.type = "square";
      r.frequency.value = 15;
      const rg = c.createGain();
      rg.gain.value = 0.28;
      r.connect(rg); rg.connect(master.gain);
      r.start(now); r.stop(stopAt);
    }
    // mechanical: 金属的な倍音を重ねる
    if (spec.mechanical) {
      const m = c.createOscillator();
      m.type = "square";
      m.frequency.setValueAtTime(Math.max(40, sweep[0] * 2.7), now);
      for (let i = 1; i < sweep.length; i++) {
        m.frequency.exponentialRampToValueAtTime(Math.max(40, sweep[i] * 2.7), now + stepT * (i + 0.5));
      }
      const mg = c.createGain();
      mg.gain.setValueAtTime(0.08, now);
      mg.gain.exponentialRampToValueAtTime(0.001, now + dur);
      m.connect(mg); mg.connect(filter);
      m.start(now); m.stop(stopAt);
    }
    // gurgle: どろどろ泡音（ノイズをゆっくりLPFに通してAM）
    if (spec.gurgle) {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const noise = c.createBufferSource();
      noise.buffer = buf;
      const nf = c.createBiquadFilter();
      nf.type = "lowpass"; nf.frequency.value = 9;
      const ng = c.createGain();
      ng.gain.value = 0.3;
      noise.connect(nf); nf.connect(ng); ng.connect(master.gain);
      noise.start(now); noise.stop(stopAt);
    }
    // echo: うちゅうの残響
    if (spec.echo) {
      const delay = c.createDelay(0.5);
      delay.delayTime.value = 0.18;
      const fb = c.createGain();
      fb.gain.value = 0.3;
      const wet = c.createGain();
      wet.gain.value = 0.4;
      master.connect(delay);
      delay.connect(fb); fb.connect(delay);
      delay.connect(wet); wet.connect(c.destination);
    }

    osc.start(now);
    osc.stop(stopAt);
    return dur;
  }

  // ===== v21 本物の咆哮をベースにした なきごえエンジン =====
  // 音源(約14秒)の 0〜3.5秒 / 4〜7.6秒 に 2つの ほえごえ が はいっている
  const SEG = { a: [0.0, 3.5], b: [4.0, 3.6] };
  // rate=高さと速さ / lp,hp=フィルター / voices=重ねる数(ずれ) / fx=味つけ
  const VOICE = {
    "godzilla":         { seg: "a", rate: 0.92, lp: 5000, voices: [[1, 0, 1]], fx: ["sub", "hall"] },
    "godzilla-burning": { seg: "b", rate: 0.88, lp: 6000, voices: [[1, 0, 1], [1.02, 0.03, 0.5]], fx: ["drive", "sub", "hall"] },
    "godzilla-modern":  { seg: "b", len: 0.85, rate: 0.8,  lp: 4500, voices: [[1, 0, 1], [0.5, 0, 0.35]], fx: ["sub", "hall"] },
    "shin-godzilla":    { seg: "a", len: 0.8, rate: 0.7,  lp: 3500, voices: [[1, 0, 1], [0.53, 0.05, 0.6]], fx: ["drive", "sub", "hall"] },
    "zilla":            { seg: "b", rate: 1.35, lp: 7000, hp: 200, voices: [[1, 0, 1]], fx: ["hall"] },
    "ghidorah":         { seg: "a", rate: 1.55, lp: 8000, hp: 250, voices: [[1, 0, 0.8], [1.18, 0.12, 0.7], [0.88, 0.25, 0.7]], fx: ["ratchet", "hall"] },
    "mothra":           { seg: "b", rate: 2.9,  lp: 9000, hp: 900, voices: [[1, 0, 0.9], [1.5, 0.08, 0.35]], fx: ["vibrato", "space"] },
    "mecha":            { seg: "a", rate: 1.0,  lp: 4000, voices: [[1, 0, 1]], fx: ["ringmod", "drive", "hall"] },
    "rodan":            { seg: "b", rate: 2.3,  lp: 9000, hp: 600, voices: [[1, 0, 1], [1.12, 0.05, 0.5]], fx: ["hall"] },
    "biollante":        { seg: "a", len: 0.65, rate: 0.62, lp: 2200, voices: [[1, 0, 1], [1.6, 0.2, 0.25]], fx: ["gurgle", "sub", "hall"] },
    "destroy":          { seg: "b", rate: 1.2,  lp: 6000, voices: [[1, 0, 1], [0.6, 0.03, 0.6]], fx: ["drive", "sub", "hall"] },
    "space":            { seg: "a", rate: 1.1,  lp: 6000, voices: [[1, 0, 1], [1.5, 0.15, 0.3]], fx: ["ringmod", "space"] },
    "anguirus":         { seg: "b", rate: 1.45, lp: 6500, hp: 150, voices: [[1, 0, 1]], fx: ["growl", "hall"] },
    "gigan":            { seg: "a", rate: 1.9,  lp: 9000, hp: 400, voices: [[1, 0, 1], [2.4, 0.06, 0.4]], fx: ["ringmod", "ratchet", "hall"] },
    "hedorah":          { seg: "a", len: 0.6, rate: 0.55, lp: 1800, voices: [[1, 0, 1]], fx: ["gurgle", "sub", "hall"] },
    "minilla":          { seg: "b", rate: 2.0,  lp: 7000, hp: 300, len: 0.55, voices: [[1, 0, 1]], fx: ["room"] },
    "insect":           { seg: "b", rate: 3.4,  lp: 10000, hp: 1200, voices: [[1, 0, 1], [1.07, 0.02, 0.7]], fx: ["ratchet", "hall"] },
    "kong":             { seg: "b", rate: 1.25, lp: 5000, hp: 120, voices: [[1, 0, 1]], fx: ["chest", "growl", "hall"] },
    "ebirah":           { seg: "a", rate: 1.7,  lp: 6000, hp: 300, voices: [[1, 0, 1]], fx: ["ratchet", "gurgle", "hall"] },
    "manda":            { seg: "a", rate: 1.15, lp: 5000, voices: [[1, 0, 1], [1.03, 0.1, 0.5]], fx: ["vibrato", "hall"] },
    "varan":            { seg: "b", rate: 1.8,  lp: 8000, hp: 400, voices: [[1, 0, 1]], fx: ["ratchet", "hall"] },
    "franken":          { seg: "b", rate: 1.5,  lp: 5000, hp: 150, voices: [[1, 0, 1]], fx: ["growl", "room"] },
    "gorosaurus":       { seg: "a", rate: 1.3,  lp: 5500, hp: 120, voices: [[1, 0, 1]], fx: ["growl", "hall"] },
    "orga":             { seg: "a", len: 0.75, rate: 0.75, lp: 3000, voices: [[1, 0, 1], [1.4, 0.1, 0.4]], fx: ["gurgle", "drive", "hall"] },
    "muto":             { seg: "b", rate: 1.65, lp: 7000, hp: 300, voices: [[1, 0, 1], [1.1, 0.04, 0.6]], fx: ["ringmod", "ratchet", "hall"] },
    "titano":           { seg: "b", rate: 1.6,  lp: 7000, hp: 250, voices: [[1, 0, 1], [1.25, 0.1, 0.4]], fx: ["vibrato", "hall"] }
  };

  let roarBuf = null, roarLoading = null;
  function loadRoarBuf() {
    if (roarBuf || roarLoading) return roarLoading;
    const c = getSynthCtx();
    if (!c) return null;
    roarLoading = fetch(ROAR_SRC).then(r => r.arrayBuffer())
      .then(ab => new Promise((ok, ng) => c.decodeAudioData(ab, ok, ng)))
      .then(b => { roarBuf = b; return b; })
      .catch(() => { roarLoading = null; });
    return roarLoading;
  }

  const irCache = {};
  function impulse(c, sec, decay) {
    const key = sec + ":" + decay;
    if (irCache[key]) return irCache[key];
    const len = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return (irCache[key] = b);
  }
  function noiseBuf(c, sec) {
    const len = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(1, len, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function playSample(typeName) {
    const spec = VOICE[typeName];
    const c = getSynthCtx();
    if (!spec || !c || !roarBuf) return 0;
    const fx = new Set(spec.fx || []);
    const now = c.currentTime + 0.04;
    const [segStart, segLen0] = SEG[spec.seg || "a"];
    const segLen = segLen0 * (spec.len || 1);
    const dur = segLen / spec.rate;
    const end = now + dur;

    // 出口: ドライ + 残響
    const out = c.createGain();
    out.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    out.connect(comp); comp.connect(c.destination);
    const dry = c.createGain(); dry.gain.value = 1;
    dry.connect(out);
    const revKind = fx.has("space") ? [3.2, 1.6, 0.7] : fx.has("hall") ? [2.2, 2.4, 0.35] : fx.has("room") ? [0.8, 3, 0.2] : null;
    if (revKind) {
      const conv = c.createConvolver();
      conv.buffer = impulse(c, revKind[0], revKind[1]);
      const wet = c.createGain(); wet.gain.value = revKind[2];
      dry.connect(conv); conv.connect(wet); wet.connect(out);
    }

    // 声の かたち(フィルター)
    let chainIn = c.createGain();
    let node = chainIn;
    if (spec.hp) { const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = spec.hp; node.connect(f); node = f; }
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = spec.lp || 6000;
    node.connect(lp); node = lp;
    if (fx.has("drive")) {
      const ws = c.createWaveShaper(); ws.curve = makeDistCurve(18); ws.oversample = "2x";
      const g = c.createGain(); g.gain.value = 0.7;
      node.connect(ws); ws.connect(g); node = g;
    }
    if (fx.has("ringmod")) {
      // 金属っぽい声: 一部を 掛け算で まぜる
      const rm = c.createGain(); rm.gain.value = 0;
      const carrier = c.createOscillator(); carrier.frequency.value = 55 * spec.rate; carrier.type = "sine";
      carrier.connect(rm.gain); carrier.start(now); carrier.stop(end + 0.2);
      const mix = c.createGain();
      const dryPart = c.createGain(); dryPart.gain.value = 0.55;
      node.connect(rm); rm.connect(mix);
      node.connect(dryPart); dryPart.connect(mix);
      node = mix;
    }
    const amp = c.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(1, now + 0.04);
    amp.gain.setValueAtTime(1, Math.max(now + 0.05, end - 0.35));
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    node.connect(amp); amp.connect(dry);
    if (fx.has("ratchet")) {
      // ケケケ・ギャギャ: 声を こまかく きる
      const lfo = c.createOscillator(); lfo.type = "square"; lfo.frequency.value = 17;
      const lg = c.createGain(); lg.gain.value = 0.45;
      lfo.connect(lg); lg.connect(amp.gain); lfo.start(now); lfo.stop(end);
    }
    if (fx.has("growl")) {
      const lfo = c.createOscillator(); lfo.frequency.value = 31;
      const lg = c.createGain(); lg.gain.value = 0.25;
      lfo.connect(lg); lg.connect(amp.gain); lfo.start(now); lfo.stop(end);
    }

    // 本物の音源を 重ねて ならす
    (spec.voices || [[1, 0, 1]]).forEach(([mul, delay, vol]) => {
      const src = c.createBufferSource();
      src.buffer = roarBuf;
      src.playbackRate.value = spec.rate * mul;
      if (fx.has("vibrato")) {
        const v = c.createOscillator(); v.frequency.value = 7;
        const vg = c.createGain(); vg.gain.value = spec.rate * mul * 0.06;
        v.connect(vg); vg.connect(src.playbackRate); v.start(now); v.stop(end + 0.3);
      }
      const g = c.createGain(); g.gain.value = vol;
      src.connect(g); g.connect(chainIn);
      src.start(now + delay, segStart, segLen);
    });

    // おなかに ひびく ドーン
    if (fx.has("sub")) {
      const o = c.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(58, now); o.frequency.exponentialRampToValueAtTime(32, end);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.5, now + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(g); g.connect(dry); o.start(now); o.stop(end + 0.1);
    }
    // どろどろ・ぶくぶく
    if (fx.has("gurgle")) {
      const n = c.createBufferSource(); n.buffer = noiseBuf(c, dur + 0.2);
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 260; bp.Q.value = 6;
      const g = c.createGain(); g.gain.value = 0;
      const lfo = c.createOscillator(); lfo.frequency.value = 9;
      const lg = c.createGain(); lg.gain.value = 0.5;
      lfo.connect(lg); lg.connect(g.gain);
      n.connect(bp); bp.connect(g); g.connect(dry);
      n.start(now); n.stop(end); lfo.start(now); lfo.stop(end);
    }
    // むねを たたく ドコドコ (コング)
    if (fx.has("chest")) {
      for (let i = 0; i < 6; i++) {
        const t = now + 0.05 + i * 0.13;
        const o = c.createOscillator(); o.type = "sine";
        o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
        const g = c.createGain();
        g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g); g.connect(dry); o.start(t); o.stop(t + 0.16);
      }
    }
    return dur + (revKind ? revKind[0] * 0.4 : 0);
  }

  // 本物ベースが よめていれば そちら、まだなら 合成で
  function playType(typeName) {
    if (roarBuf && VOICE[typeName]) return playSample(typeName);
    loadRoarBuf();
    return playSynth(typeName);
  }

  window.Roar = {
    play: playGodzillaRoar,
    playGodzilla: playGodzillaRoar,
    playType: playType,
    loadVoices: loadRoarBuf,
    stop: stopRoar
  };

  // 初回ジェスチャーでプリロード（iOS対策）
  function preload() {
    getAudio().load();
    loadRoarBuf();
  }
  document.addEventListener("click", preload, { once: true, capture: true });
  document.addEventListener("touchstart", preload, { once: true, capture: true });
})();
