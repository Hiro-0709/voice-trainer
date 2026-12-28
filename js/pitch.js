// 録音から音程を調べる（YIN方式）。歌い終わってからまとめて計算する
const Pitch = (() => {
  const HOP = 0.02; // 20ミリ秒ごとに1点

  // 1点ぶんの音程。声でない（息・無音・雑音）ときは 0
  function yin(x, at, win, tmin, tmax, d) {
    let sum = 0;
    d[0] = 1;
    for (let t = 1; t <= tmax; t++) {
      let s = 0;
      for (let i = at, e = at + win; i < e; i++) { const v = x[i] - x[i + t]; s += v * v; }
      sum += s;
      d[t] = sum ? s * t / sum : 1;
    }
    let best = -1;
    for (let t = tmin; t < tmax; t++) if (d[t] < 0.15) { while (t + 1 < tmax && d[t + 1] < d[t]) t++; best = t; break; }
    if (best < 0) { // かすれた小声のために、少しゆるい基準でもう一度
      let m = 0.28;
      for (let t = tmin; t < tmax; t++) if (d[t] < m) { m = d[t]; best = t; }
    }
    if (best <= tmin || best >= tmax - 1) return 0;
    const a = d[best - 1], b = d[best], c = d[best + 1], q = a - 2 * b + c;
    return best + (q ? (a - c) / (2 * q) : 0);
  }
  // 70Hzより下（机の振動・電源のうなり）を落とす
  function highpass(x, sr) {
    const w = 2 * Math.PI * 70 / sr, al = Math.sin(w) / Math.SQRT2, c = Math.cos(w), a0 = 1 + al;
    const b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0;
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  }
  const median = a => { const s = [...a].sort((p, q) => p - q), h = s.length >> 1; return s.length ? (s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2) : 0; };

  // 結果：midi[]（音の高さ。声でない所は 0）と db[]（音量）
  function* analyze(raw, sr) {
    const x = highpass(raw, sr), hop = Math.round(sr * HOP), win = Math.round(sr * 0.03);
    const tmin = Math.floor(sr / 1100), tmax = Math.ceil(sr / 70), d = new Float32Array(tmax + 1);
    const n = Math.max(0, Math.floor((x.length - win - tmax) / hop)), db = new Array(n), midi = new Array(n).fill(0);
    for (let k = 0; k < n; k++) {
      let e = 0;
      for (let i = k * hop, z = i + win; i < z; i++) e += x[i] * x[i];
      db[k] = Math.round(10 * Math.log10(e / win + 1e-10));
    }
    const loud = [...db].sort((a, b) => a - b)[Math.floor(n * 0.95)] ?? -100, gate = Math.max(-68, loud - 35);
    for (let k = 0; k < n; k++) {
      if (db[k] > gate) { const t = yin(x, k * hop, win, tmin, tmax, d); if (t) midi[k] = 69 + 12 * Math.log2(sr / t / 440); }
      if (k % 25 === 24) yield k / n;
    }
    // 一瞬だけの飛びをならし、60ミリ秒より短いかけらは消す
    const out = midi.map((v, k) => { if (!v) return 0; const a = []; for (let j = k - 2; j <= k + 2; j++) if (midi[j]) a.push(midi[j]); return median(a); });
    for (let k = 0; k < n;) { if (!out[k]) { k++; continue; } let e = k; while (e < n && out[e]) e++; if (e - k < 3) out.fill(0, k, e); k = e; }
    return { hop: hop / sr, midi: out.map(v => Math.round(v * 100) / 100), db };
  }

  const oct = v => Math.round(v / 12) * 12;
  const voiced = r => r.midi.map((m, i) => [i, m]).filter(v => v[1]);

  // のばす音：目標からのズレ（セント）と揺れ。1オクターブ違いで歌っても比べられる
  function hold(r, target) {
    let v = voiced(r);
    if (v.length < 15) return null;
    const cut = Math.floor(v.length * 0.08);
    v = v.slice(cut, v.length - cut);
    const m = median(v.map(a => a[1])), goal = target + oct(m - target);
    const sd = Math.sqrt(v.reduce((s, a) => s + (a[1] - m) ** 2, 0) / v.length);
    return { goal, dev: Math.round((m - goal) * 100), sway: Math.round(sd * 100) };
  }

  // 5音スケール：歌う速さは人それぞれなので、9つの音にいちばん合う区切りを探してから比べる
  function scale(r, root, degs) {
    const v = voiced(r), n = v.length, K = degs.length;
    if (n < K * 4) return null;
    const base = root + oct(median(v.map(a => a[1])) - (root + 3.5));
    const cost = (i, k) => Math.min(4, Math.abs(v[i][1] - base - degs[k]));
    const back = [];
    let dp = degs.map((_, k) => k ? Infinity : cost(0, 0));
    for (let i = 1; i < n; i++) {
      const b = [], nd = dp.map((p, k) => { const up = k ? dp[k - 1] : Infinity; b[k] = up < p; return Math.min(p, up) + cost(i, k); });
      back[i] = b; dp = nd;
    }
    const seg = degs.map(() => []);
    for (let i = n - 1, k = K - 1; i >= 0; i--) { seg[k].unshift(v[i]); if (i && back[i][k]) k--; }
    if (dp[K - 1] / n > 1.1 || seg.some(s => s.length < 2)) return null; // 音階として合わない
    return seg.map((s, k) => {
      const c = Math.floor(s.length * 0.2), mid = s.slice(c, s.length - c);
      return { deg: degs[k], goal: base + degs[k], from: s[0][0] * r.hop, to: (s.at(-1)[0] + 1) * r.hop, dev: Math.round((median(mid.map(a => a[1])) - base - degs[k]) * 100) };
    });
  }

  // 音声ファイル → 解析。長い録音でも画面が固まらないよう、少しずつ進める
  async function fromBlob(blob, onProgress, alive) {
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const buf = await blob.arrayBuffer();
    let a;
    try { a = await new C(1, 1, 16000).decodeAudioData(buf.slice(0)); } catch { a = await new C(1, 1, 44100).decodeAudioData(buf); }
    let x = a.getChannelData(0), sr = a.sampleRate;
    const skip = Math.floor(sr / 14000);
    if (skip > 1) { const y = new Float32Array(Math.floor(x.length / skip)); for (let i = 0; i < y.length; i++) { let s = 0; for (let j = 0; j < skip; j++) s += x[i * skip + j]; y[i] = s / skip; } x = y; sr /= skip; }
    const it = analyze(x, sr);
    let t = performance.now();
    for (;;) {
      const s = it.next();
      if (s.done) return s.value;
      if (performance.now() - t > 24) { onProgress(s.value); await new Promise(ok => setTimeout(ok)); if (!alive()) return null; t = performance.now(); }
    }
  }
  return { analyze, hold, scale, fromBlob, voiced };
})();
