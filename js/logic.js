// 画面に関係しない計算だけを置く場所（test/ から直接テストできる）
const Logic = (() => {
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FIVE = [0, 2, 4, 5, 7, 5, 4, 2, 0]; // ドレミファソファミレド
  const noteName = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const freq = m => 440 * Math.pow(2, (m - 69) / 12);
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // 日付は必ず端末の現地時間で扱う（"2026-12-28" の形）
  const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const toDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return dayKey(d); };

  // 休養日の設定は履歴で持つ。曜日を変えても、過去の連続記録は変わらない
  // rests = [{from:'2026-12-28', wd:0}]  wd は 0=日 … 6=土、null=なし
  function isRestDay(rests, k) {
    let wd = null;
    for (const r of rests) if (r.from <= k) wd = r.wd;
    return wd !== null && toDate(k).getDay() === wd;
  }
  function setRest(rests, k, wd) {
    return rests.filter(r => r.from < k).concat({ from: k, wd });
  }

  const RANK = { gap: 0, part: 1, ume: 2, take: 3, matsu: 4 };
  // 1日の記録。軽いコースを後からやっても、重いほうを残す
  function addCourse(entry, course) {
    const e = { ...(entry || {}) };
    if (!e.course || RANK[course] > RANK[e.course]) e.course = course;
    return e;
  }

  // 連続日数：練習した日を数える。休養日と「喉で中断」の日は、数えないが途切れもしない
  function streak(log, rests, today) {
    const first = Object.keys(log).sort()[0];
    if (!first) return 0;
    let n = 0;
    for (let k = today; k >= first; k = addDays(k, -1)) {
      const e = log[k];
      if (e && e.course) n++;
      else if (k === today || (e && e.throat) || isRestDay(rests, k)) continue;
      else break;
    }
    return n;
  }

  // 呼吸ガイド：経過秒 → いま何をする時間か
  const BREATH = { ready: 5, inhale: 3, rest: 5 };
  const breathTotal = (ex, sets) => BREATH.ready + sets * (BREATH.inhale + ex + BREATH.rest);
  function breathAt(t, ex, sets) {
    if (t < BREATH.ready) return { phase: 'ready', left: BREATH.ready - t, p: t / BREATH.ready, set: 1 };
    const cyc = BREATH.inhale + ex + BREATH.rest;
    t = Math.min(t, breathTotal(ex, sets) - 0.001) - BREATH.ready;
    const set = Math.floor(t / cyc) + 1;
    let u = t % cyc;
    if (u < BREATH.inhale) return { phase: 'inhale', left: BREATH.inhale - u, p: u / BREATH.inhale, set };
    u -= BREATH.inhale;
    if (u < ex) return { phase: 'exhale', left: ex - u, p: u / ex, set };
    u -= ex;
    return { phase: 'rest', left: BREATH.rest - u, p: u / BREATH.rest, set };
  }

  // 半音ずつ上がり、top まで行ったら折り返して戻る
  function nextKey(offset, dir, top) {
    if (offset + dir > top) dir = -1;
    else if (offset + dir < 0) dir = 1;
    return { offset: offset + dir, dir };
  }
  // 日ごとに 0,1,2,0,1,2… と回る番号（今日のドリル選び）
  const turn = (k, n) => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) % n; };
  // カレンダー：その月の日付を、日曜始まりで並べる（前の空きは null）
  function month(y, m) {
    const lead = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
    return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => dayKey(new Date(y, m - 1, i + 1)))];
  }
  const daysBetween = (a, b) => { const u = k => Date.UTC(...k.split('-').map((v, i) => i === 1 ? v - 1 : +v)); return Math.round((u(b) - u(a)) / 864e5); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  return { NAMES, FIVE, noteName, freq, mmss, dayKey, toDate, addDays, isRestDay, setRest, addCourse, streak, BREATH, breathTotal, breathAt, nextKey, turn, month, daysBetween, clamp };
})();
