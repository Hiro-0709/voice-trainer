load('js/logic.js'); load('js/data.js');
let ng = 0, n = 0;
const eq = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { ng++; print('NG ' + m + ': ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); } };
const L = Logic;
eq(L.noteName(60), 'C4', '音名'); eq(L.noteName(36), 'C2', '音名'); eq(L.freq(69), 440, '周波数'); eq(Math.round(L.freq(48) * 100) / 100, 130.81, 'C3');
eq(L.mmss(61), '1:01', '時間'); eq(L.mmss(-3), '0:00', '時間');
eq(L.addDays('2026-12-31', 1), '2027-01-01', '年またぎ'); eq(L.addDays('2028-03-01', -1), '2028-02-29', 'うるう年');
// 連続日数（2026-12-28 は月曜）
const c = { course: 'ume' }, D = '2026-12-28';
eq(L.streak({}, [], D), 0, '記録なし');
eq(L.streak({ '2026-12-27': c, '2026-12-26': c }, [], D), 2, '今日まだでも途切れない');
eq(L.streak({ '2026-12-28': c, '2026-12-26': c }, [], D), 1, '1日空くと途切れる');
const sun = [{ from: '2026-12-01', wd: 0 }];
eq(L.streak({ '2026-12-28': c, '2026-12-26': c }, sun, D), 2, '休養日は維持');
eq(L.streak({ '2026-12-28': c, '2026-12-27': c, '2026-12-26': c }, sun, D), 3, '休養日に練習したら数える');
eq(L.streak({ '2026-12-28': c, '2026-12-27': { throat: true }, '2026-12-26': c }, [], D), 2, '喉の休みは維持');
eq(L.streak({ '2026-12-28': c, '2026-12-26': c }, L.setRest(sun, D, 3), D), 2, '曜日を変えても過去はそのまま');
eq(L.setRest([{ from: D, wd: 1 }], D, null), [{ from: D, wd: null }], '同じ日に変えたら置き換え');
eq(L.addCourse({ course: 'take' }, 'ume').course, 'take', '重いコースを残す'); eq(L.addCourse({ throat: true }, 'part'), { throat: true, course: 'part' }, '喉の印は残る');
// 呼吸
eq(L.breathAt(0, 15, 2).phase, 'ready', '準備'); eq(L.breathAt(5, 15, 2).phase, 'inhale', '吸う'); eq(L.breathAt(8, 15, 2).phase, 'exhale', '吐く'); eq(L.breathAt(23, 15, 2).phase, 'rest', '休む');
eq(L.breathAt(28, 15, 2).set, 2, '2セット目'); eq(L.breathAt(999, 15, 2).set, 2, '最後のセットで止まる');
// 半音ずつ上がって折り返す
let o = { offset: 0, dir: 1 }, seq = [0]; for (let i = 0; i < 15; i++) { o = L.nextKey(o.offset, o.dir, 7); seq.push(o.offset); }
eq(seq, [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0, 1], '折り返し');
eq([0, 1, 2, 3].map(i => L.turn(L.addDays('2026-12-30', i), 3)).every((v, i, a) => !i || v === (a[i - 1] + 1) % 3), true, 'ドリルは日替わり');
// コースの長さが表示の分数と合っているか（吐く長さのどれでも ±0.7分）
for (const k in COURSES) for (const ex of [8, 15, 20]) {
  const s = COURSES[k].steps.reduce((a, [id, n]) => a + (id === 'breath' ? L.breathTotal(ex, n) : n), 0) / 60;
  eq(Math.abs(s - COURSES[k].min) <= 0.7, true, COURSES[k].min + '分コースの時間 ' + s);
}
// カレンダーとスキマ時間
eq(L.month(2027, 2).length, 1 + 28, '2027年2月は月曜始まり'); eq(L.month(2026, 12)[2], '2026-12-01', '2026年12月1日は火曜'); eq(L.month(2028, 2).at(-1), '2028-02-29', 'うるう年の月末');
eq(L.daysBetween('2026-12-28', '2027-01-27'), 30, '日数');
eq(L.streak({ '2026-12-28': { course: 'gap' }, '2026-12-27': c }, [], D), 2, 'スキマ時間も連続に数える'); eq(L.addCourse({ course: 'part' }, 'gap').course, 'part', 'スキマは上書きしない');
print(ng ? ng + '件 失敗' : n + '件 すべて合格'); if (ng) quit(1);
