// ガイド音（基準音・5音スケール・サイレン・合図）と声の案内
const Sound = (() => {
  let ctx, master, wave;
  const live = new Set();
  let player = null, resting = false;

  // iPhone は「触った瞬間」にしか音を許可しないので、タップのたびに呼ぶ
  function unlock() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        const comp = ctx.createDynamicsCompressor();
        master.connect(comp).connect(ctx.destination);
        // 倍音を足して、スマホの小さなスピーカーでも低音が聞こえるようにする
        wave = ctx.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1, .5, .32, .16, .1, .05, .03]));
        session('playback');
        volume();
      }
      if (resting) { resting = false; session('playback'); }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch (e) { console.warn(e); }
    return ctx;
  }
  // iPhone の消音スイッチがオンでも鳴らす／録音時はマイク用に切り替える
  function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} }
  function volume() { if (master) master.gain.value = Store.settings.vol * (Store.settings.night ? 0.45 : 1); }

  function voice(f, when, gain) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.setPeriodicWave(wave); o.frequency.value = f;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.025);
    o.connect(g).connect(master); o.start(when);
    const v = { o, g }; live.add(v);
    o.onended = () => { live.delete(v); g.disconnect(); };
    return v;
  }
  function tone(midi, when, dur, gain = 0.35) {
    const v = voice(Logic.freq(midi), when, gain);
    v.g.gain.setValueAtTime(gain, when + Math.max(0.03, dur - 0.06));
    v.g.gain.linearRampToValueAtTime(0, when + dur);
    v.o.stop(when + dur + 0.02);
  }
  function release(v, t = 0.08) {
    const now = ctx.currentTime;
    try {
      v.g.gain.cancelScheduledValues(now);
      v.g.gain.setTargetAtTime(0, now, t / 3);
      v.o.stop(now + t * 2);
    } catch {}
  }
  // 押しているあいだ鳴る音。戻り値を呼ぶと止まる
  function hold(midi) {
    if (!unlock()) return () => {};
    const v = voice(Logic.freq(midi), ctx.currentTime, 0.35);
    return () => release(v);
  }
  function note(midi, dur = 1.5) { if (unlock()) tone(midi, ctx.currentTime + 0.03, dur); return dur + 0.03; }
  function scale(root, bpm) {
    if (!unlock()) return 0;
    const b = 60 / bpm, t = ctx.currentTime + 0.05;
    Logic.FIVE.forEach((s, i) => tone(root + s, t + i * b, i === 8 ? b * 1.8 : b * 0.97));
    return 0.05 + b * 10;
  }
  function siren(low, high, up) {
    if (!unlock()) return;
    const t = ctx.currentTime + 0.03, v = voice(Logic.freq(low), t, 0.28), f = v.o.frequency;
    f.setValueAtTime(Logic.freq(low), t);
    f.exponentialRampToValueAtTime(Logic.freq(high), t + up);
    f.exponentialRampToValueAtTime(Logic.freq(low), t + up * 2);
    v.g.gain.setValueAtTime(0.28, t + up * 2 - 0.2);
    v.g.gain.linearRampToValueAtTime(0, t + up * 2);
    v.o.stop(t + up * 2 + 0.05);
  }
  function chime() { if (unlock()) { const t = ctx.currentTime + 0.05; tone(72, t, 0.5, 0.2); tone(79, t + 0.25, 0.9, 0.2); } }
  function tick(gain = 0.2) { if (unlock()) tone(84, ctx.currentTime + 0.02, 0.09, gain); }
  // ほかのアプリの音楽を優先する（スキマ時間用）
  function rest() { resting = true; session('ambient'); try { ctx?.suspend(); } catch {} }
  const now = () => ctx.currentTime;

  // 5音スケールをくり返す。auto なら半音ずつ上がって、7つ上で折り返す
  function playScales(o) {
    stopScales();
    const p = player = { root: o.root, offset: 0, dir: 1 };
    const round = () => {
      if (player !== p) return;
      const key = p.root + p.offset, b = 60 / o.bpm();
      o.onKey(key);
      const len = scale(key, o.bpm());
      Logic.FIVE.forEach((s, i) => p['t' + i] = setTimeout(() => player === p && o.onNote(s, i), (0.05 + i * b) * 1000));
      if (o.auto) Object.assign(p, Logic.nextKey(p.offset, p.dir, 7));
      p.next = setTimeout(() => {
        if (player !== p) return;
        // 次のキーを和音で予告
        const k = p.root + p.offset, t = ctx.currentTime + 0.03;
        [0, 4, 7].forEach(s => tone(k + s, t, b * 0.9, 0.13));
        p.next = setTimeout(round, b * 2000);
      }, len * 1000);
    };
    round();
  }
  function stopScales() {
    if (!player) return;
    for (const k in player) if (/^(next|t\d)$/.test(k)) clearTimeout(player[k]);
    player = null;
  }
  function stopAll() {
    stopScales();
    live.forEach(v => release(v, 0.04));
    try { speechSynthesis.cancel(); } catch {}
  }
  function say(text) {
    if (!Store.settings.voice) return false;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP'; u.rate = 0.95; u.volume = Math.min(1, Store.settings.vol * (Store.settings.night ? 0.5 : 1));
      speechSynthesis.speak(u);
      return true;
    } catch { return false; }
  }
  return { rest, now, tone, unlock, session, volume, hold, note, scale, siren, chime, tick, playScales, stopScales, stopAll, say };
})();
