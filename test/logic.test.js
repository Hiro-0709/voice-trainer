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
eq(L.breathAt(0, 15).phase, 'ready', '準備'); eq(L.breathAt(5, 15).phase, 'inhale', '吸う'); eq(L.breathAt(8, 15).phase, 'exhale', '吐く'); eq(L.breathAt(23, 15).phase, 'rest', '休む');
eq(L.breathAt(28, 15).set, 2, '2セット目'); eq(L.breathAt(999, 15).set, 4, '最後のセットで止まる');
// 半音ずつ上がって折り返す
let o = { offset: 0, dir: 1 }, seq = [0]; for (let i = 0; i < 15; i++) { o = L.nextKey(o.offset, o.dir, 7); seq.push(o.offset); }
eq(seq, [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0, 1], '折り返し');
// コースの長さが表示の分数と合っているか（吐く長さ 8〜20秒のどれでも ±1分）
for (const k in COURSES) for (const ex of [8, 15, 20]) {
  const s = COURSES[k].steps.reduce((a, id) => a + (id === 'breath' ? L.breathTotal(ex) : STEPS[id].sec), 0) / 60;
  eq(Math.abs(s - COURSES[k].min) <= 1, true, COURSES[k].name + ' の時間 ' + s);
}
print(ng ? ng + '件 失敗' : n + '件 すべて合格'); if (ng) quit(1);
