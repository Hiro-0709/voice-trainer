load('js/logic.js'); load('js/pitch.js');
let ng = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { ng++; print('NG ' + m); } };
const SR = 16000;
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
// 声に似せた音：倍音つき・ビブラート・息の雑音。notes = [[音, 秒]]（音0は無音）
function voice(notes, { amp = .1, noise = .01, vib = 0, h = [1, .7, .5, .35, .2] } = {}) {
  const out = []; let ph = 0;
  for (const [m, s] of notes) for (let i = 0; i < s * SR; i++) {
    const f = m ? Logic.freq(m + vib * Math.sin(2 * Math.PI * 5.5 * i / SR)) : 0;
    ph += 2 * Math.PI * f / SR;
    out.push((m ? amp * h.reduce((a, g, k) => a + g * Math.sin(ph * (k + 1)), 0) : 0) + noise * rnd());
  }
  return new Float32Array(out);
}
const run = x => { const it = Pitch.analyze(x, SR); let r; do r = it.next(); while (!r.done); return r.value; };
const mid = (r, a, b) => r.midi.slice(Math.round(a / r.hop), Math.round(b / r.hop));
for (const m of [40, 45, 48, 53, 60, 69, 76, 81]) {
  const p = mid(run(voice([[m, 1]])), .1, .85);
  ok(p.every(v => Math.abs(v - m) < .1), '高さ ' + m + ' → ' + p.slice(0, 4));
}
ok(mid(run(voice([[48, 1]], { h: [.15, 1, .8, .5] })), .1, .85).every(v => Math.abs(v - 48) < .1), '基音が弱くても1オクターブ間違えない');
const q = mid(run(voice([[52, 1]], { amp: .002, noise: .0015 })), .1, .85);
ok(q.filter(v => Math.abs(v - 52) < .3).length > q.length * .9, 'とても小さい声 ' + q.slice(0, 5));
ok(run(voice([[0, 1]], { noise: .1 })).midi.filter(v => v).length <= 3, '息だけの所に線を引かない');
ok(run(voice([[0, 1]], { noise: 0 })).midi.every(v => !v), '無音'); ok(run(new Float32Array(100)).midi.length === 0, '短すぎる録音');
const h = Pitch.hold(run(voice([[0, .3], [52.7, 2]], { vib: .1 })), 53);
ok(Math.abs(h.dev + 30) <= 4 && h.goal === 53, 'ズレ −30セント → ' + h.dev);
ok(Pitch.hold(run(voice([[41, 2]])), 53).goal === 41, '1オクターブ下で歌っても比べられる');
const F = Logic.FIVE, sing = (off, len, o) => run(voice([[0, .4], ...F.map((d, i) => [48 + d + (off[i] || 0), len(i)]), [0, .3]], o));
let s = Pitch.scale(sing({ 4: -.4 }, i => .3 + i % 3 * .15, { vib: .15 }), 48, F);
ok(s && Math.abs(s[4].dev + 40) <= 8, 'ソだけ低い → ' + (s && s.map(x => x.dev)));
ok(s && s.every((x, i) => i === 4 || Math.abs(x.dev) <= 10), 'ほかの音は合っている');
s = Pitch.scale(sing(Array(9).fill(-.3), () => .25), 48, F); ok(s && s.every(x => Math.abs(x.dev + 30) <= 8), '全体に低い → ' + (s && s.map(x => x.dev)));
ok(Pitch.scale(run(voice([[60, 3]])), 48, F) === null, '音階でなければ判定しない');
const t = Date.now(); run(voice([[50, 10]])); print('10秒の録音の解析 ' + (Date.now() - t) + 'ms');
print(ng ? ng + '件 失敗' : n + '件 すべて合格'); if (ng) quit(1);
