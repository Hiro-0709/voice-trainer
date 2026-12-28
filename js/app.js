// 画面とボタンの動き
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const S = Store.settings;
const { noteName, mmss, clamp } = Logic;
const today = () => Logic.dayKey(new Date());
const ICON = {
  gear: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
};
let view = 'home', tool = 'keys';
let P = null;              // 練習中の状態
let lastRec = {};          // 画面に出している録音（id → 情報）
let undoThroat = null;

/* ---------- 画面の切り替え ---------- */
function show(v) {
  view = v;
  Metro.stop(); Sound.stopAll(); Recorder.halt(); closeSheet(); Answer.close();
  if (v === 'gap') Sound.rest();
  const plain = ['welcome', 'throat', 'done', 'gap'].includes(v);
  document.body.className = v === 'practice' ? 'practice' : plain ? 'plain' : '';
  $('#tabs').hidden = v === 'practice' || plain;
  $('#throat').hidden = v === 'throat' || v === 'welcome';
  $('#controls').innerHTML = '';
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  VIEWS[v]();
  scrollTo(0, 0);
}
const paint = html => { $('#view').innerHTML = html; };
function sheet(html) { const el = $('#sheet'); el.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; el.hidden = false; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }

const VIEWS = {
  welcome() {
    // ブラウザで開いた時とホーム画面から開いた時は保存場所が別（iPhone）なので、最初に案内する
    const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    const how = /Android/.test(navigator.userAgent) ? '右上の「︙」→「ホーム画面に追加」' : '共有ボタン（□に↑）→「ホーム画面に追加」';
    const add = installed ? '' : `<div class="note" style="margin:0"><b>先に、ホーム画面へ追加</b><br>${how}。追加したアイコンから開いて使ってください。<br><span class="sub">ここで録音したものは、アイコン側に引き継がれないことがあります。</span></div>`;
    paint(`<div class="col" style="gap:20px">${add}<h1>まずは、姿勢から</h1>${postureHTML()}
      <p>声の高さは、どちらに近いですか？<br><span class="sub">練習の音の高さが変わります。あとで直せます。</span></p>
      <div class="row"><button class="btn" data-act="welcome" data-v="48">低め</button><button class="btn" data-act="welcome" data-v="57">高め</button></div></div>`);
  },
  home() {
    const t = today(), n = Logic.streak(Store.log, S.rests, t), start = Logic.addDays(t, -6);
    const week = Array.from({ length: 7 }, (_, i) => {
      const k = Logic.addDays(start, i), e = Store.log[k] || {};
      const c = e.course || (e.throat ? 'throat' : Logic.isRestDay(S.rests, k) ? 'rest' : '');
      return `<span class="${k === t ? 'now' : ''}">${WEEK[Logic.toDate(k).getDay()]}<i class="${c}"></i></span>`;
    }).join('');
    const e = Store.log[t];
    const msg = e?.throat ? '今日は喉を休める日です。' : e?.course ? '今日のぶんは、できました。' : Logic.isRestDay(S.rests, t) ? '今日は休養日。休んでも記録は続きます。' : '';
    paint(`<div class="top"><p class="streak"><b>${n}</b>日つづいています</p><button class="icon" data-act="settings" aria-label="設定">${ICON.gear}</button></div>
      <div class="week">${week}</div>
      ${msg ? `<p class="note">${msg}</p>` : ''}
      <div class="courses">${Object.entries(COURSES).map(([k, c]) => `<button class="course ${k}" data-act="course" data-v="${k}"><b>${c.min}<small>分</small></b><span>${c.about}</span></button>`).join('')}</div>
      <button class="gapbtn" data-act="tab" data-v="gap"><b>スキマ時間</b><span>声を出さずに、曲を聴いて確認</span></button>`);
  },
  tools() {
    paint(`<h1 style="margin-bottom:14px">道具</h1><div class="seg"><button data-act="tool" data-v="keys">鍵盤</button><button data-act="tool" data-v="rec">録音</button><button data-act="tool" data-v="metro">テンポ</button><button data-act="tool" data-v="vowel">母音</button></div><div id="tool"></div>`);
    document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.v === tool));
    if (tool === 'keys') Piano.draw();
    else if (tool === 'metro') Metro.draw();
    else if (tool === 'vowel') $('#tool').innerHTML = vowelHTML();
    else $('#tool').innerHTML = `<p class="center" style="margin:26px 0">画面を見ないで歌って、<br>あとから聴き返します。</p><button class="btn" data-act="freeRec">録音する</button>`;
  },
  records() { drawRecords(); },
  gap() { drawGap(); },
  practice() { drawStep(); },
  done() {
    const n = Logic.streak(Store.log, S.rests, today());
    paint(`<div class="cue" style="min-height:52vh"><strong>おつかれさまでした</strong><p class="streak"><b>${n}</b>日つづいています</p><p class="sub">水をひと口飲んで、喉を休めましょう。</p></div><button class="btn" data-act="tab" data-v="home">ホームへ</button>`);
  },
  throat() {
    paint(`<div class="cue" style="min-height:52vh"><strong>今日はここまで</strong><p>常温の水を飲んで、声を休めましょう。<br>連続記録は途切れません。</p><p class="sub">数日休んでも戻らないときは、耳鼻咽喉科で相談してください。</p></div>
      <div class="col"><button class="btn" data-act="tab" data-v="home">ホームへ</button><button class="btn quiet" data-act="undoThroat">まちがえて押した</button></div>`);
  },
};

/* ---------- 録音カード ---------- */
function recHTML(r) {
  const d = new Date(r.at), when = `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `<div class="rec" data-id="${r.id}"><button class="play" data-act="play" aria-label="再生">${ICON.play}</button>
    <p>${esc(r.label)}<br><span class="sub">${when}・<span class="pos">${mmss(r.dur)}</span></span></p>
    <button class="del" data-act="del">削除</button>
    <button class="see" data-act="see">答え合わせ</button><button class="del" data-act="share">書き出す</button><span class="tag">${isDay1(r) ? '<b>Day 1</b>　' : ''}${r.tag ? '直す点：' + esc(r.tag) : ''}</span>${isSong(r) && !isDay1(r) ? '<button class="pin" data-act="pin">Day 1 にする</button>' : ''}</div>`;
}
async function playRec(id) {
  const r = lastRec[id];
  if (!r) return;
  try {
    await Recorder.toggle(r, st => {
      const c = $(`.rec[data-id="${id}"]`);
      if (!c) return;
      $('.play', c).innerHTML = st.playing ? ICON.pause : ICON.play;
      $('.pos', c).textContent = st.t ? mmss(st.t) + ' / ' + mmss(r.dur) : mmss(r.dur);
    });
  } catch (e) { if (e.name !== 'AbortError') console.warn(e); }
}

/* ---------- 録音の流れ：お手本 → 3・2・1 → 見ないで歌う ---------- */
let R = null;
const wait = s => new Promise(ok => setTimeout(ok, s * 1000));
async function record(o) {
  if (R) return null;
  Sound.stopAll(); Recorder.halt();
  const me = R = { on: false };
  const el = $('#rec'), alive = () => R === me;
  // 何を発音するか（o.say）は、お手本から録音の終わりまで出したままにする
  const say = o.say ? `<div class="saying">${o.say}</div>` : '';
  const face = (h, btn, act) => { el.innerHTML = say + h + (btn ? `<button class="btn ${act === 'recCancel' ? 'quiet' : ''}" data-act="${act}">${btn}</button>` : ''); el.hidden = false; document.body.classList.add('recording'); };
  const closeFace = () => { clearInterval(me.timer); el.hidden = true; document.body.classList.remove('recording'); if (R === me) R = null; };
  // iPhone はマイクを開いている間、アプリの音を小さくする。だからお手本は必ずマイクを開く前に鳴らす
  const listen = async () => {
    if (!o.example) return;
    face('<p class="big">お手本を聴く</p>', 'やめる', 'recCancel');
    await wait(o.example() + 0.3);
  };
  me.cancel = () => { me.off = true; Sound.stopAll(); if (me.open) Recorder.close(); closeFace(); };
  try {
    await listen();
    for (;;) {
      if (!alive()) return null;
      face('<p class="big">マイクを準備しています</p>', 'やめる', 'recCancel');
      const asked = Date.now();
      await Recorder.open();
      if (!alive()) { Recorder.close(); return null; }
      me.open = true;
      // 「許可しますか？」に答えていて間が空いたら、マイクを閉じてお手本をもう一度
      if (!o.example || me.again || Date.now() - asked < 2000) break;
      Recorder.close(); me.open = false; me.again = true;
      await listen();
    }
    Sound.unlock();
    for (let i = 3; i && alive(); i--) { face(`<p class="t">${i}</p><p>${esc(o.hint)}</p>`, 'やめる', 'recCancel'); Sound.tick(0.6); await wait(0.8); }
    if (!alive()) return null;
    const ended = new Promise(ok => { me.finish = ok; });
    Recorder.start(() => me.finish());
    me.on = true;
    const t0 = Date.now();
    face(`<i class="dot"></i><p class="t">0:00</p><p>${esc(o.hint)}</p>`, '録音を終える', 'recStop');
    me.timer = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      $('.t', el).textContent = mmss(Math.floor(s));
      if (s >= o.max) me.finish();
    }, 200);
    await ended;
    clearInterval(me.timer);
    me.on = false;
    const { blob, dur } = await Recorder.stop();
    me.open = false;
    if (!blob.size) throw new Error('empty');
    const rec = await Store.addRec({ at: t0, dur, kind: o.kind, label: o.label, target: o.target ?? null, ...(o.song && { song: o.song }) }, blob);
    lastRec[rec.id] = rec;
    navigator.storage?.persist?.().catch(() => {});
    return rec;
  } catch (e) {
    if (me.off) return null;
    Recorder.close();
    const full = e.name === 'QuotaExceededError';
    const [h, p] = full ? ['保存する場所が足りません', '「記録」で古い録音を削除してから、もう一度ためしてください。'] : Recorder.message(e);
    if (P) pause();
    sheet(`<h2>${h}</h2><p>${p}</p><button class="btn" data-act="closeSheet">閉じる</button>`);
    return null;
  } finally { if (!me.off) closeFace(); }
}

/* ---------- 練習の進行 ---------- */
function begin(course) {
  P = { course, day: today(), steps: COURSES[course].steps, i: 0, finished: 0 };
  resetStep();
  try { navigator.wakeLock?.request('screen').then(l => P ? P.lock = l : l.release(), () => {}); } catch {}
  show('practice');
}
function resetStep() { Object.assign(P, { ms: 0, last: performance.now(), paused: false, rang: false, cue: -1, cyc: -1, phase: '', drill: Logic.turn(P.day, 3), takes: 0, vowel: 'm', syl: 0 }); }
const stepId = () => P.steps[P.i][0];
const stepNum = () => P.steps[P.i][1];
const stepSec = () => stepId() === 'breath' ? Logic.breathTotal(S.exhale, stepNum()) : stepNum();
function drawStep() {
  const id = stepId();
  paint(`<div class="bars">${P.steps.map((_, i) => `<i class="${i <= P.i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="top"><div><h2>${id === 'sovt' && S.night ? 'ストロー発声' : STEPS[id].title}</h2><span class="clock"></span></div><button class="icon" data-act="quit" aria-label="やめる">${ICON.close}</button></div><div id="body"></div>`);
  $('#controls').innerHTML = `<button class="btn quiet round" data-act="pause"></button><button class="btn" data-act="next">${P.i < P.steps.length - 1 ? '次へ' : '完了'}</button>`;
  drawPause();
  BODY[id].draw($('#body'));
  if (!P.paused) BODY[id].resume?.();
}
function drawPause() { const b = $('#controls [data-act=pause]'); if (b) { b.innerHTML = P.paused ? ICON.play : ICON.pause; b.setAttribute('aria-label', P.paused ? '再開' : '一時停止'); } }
function pause(bySheet) { if (!P || P.paused) return; P.paused = true; P.bySheet = bySheet === true; Sound.stopAll(); drawPause(); }
function resume() { if (!P || !P.paused) return; Recorder.halt(); P.paused = false; P.last = performance.now(); P.cyc = -1; P.phase = ''; drawPause(); BODY[stepId()].resume?.(); }
function next() {
  P.finished++;
  if (P.i === P.steps.length - 1) return finish(P.course, 'done');
  P.i++; resetStep(); show('practice');
}
function finish(course, to) {
  if (course) { Store.log[P.day] = Logic.addCourse(Store.log[P.day], course); Store.saveLog(); }
  P.lock?.release?.().catch(() => {}); P = null;
  show(to);
}
function loop() {
  requestAnimationFrame(loop);
  if (!P || view !== 'practice') return;
  const now = performance.now();
  if (!P.paused) P.ms += now - P.last;
  P.last = now;
  const t = P.ms / 1000, total = stepSec();
  const c = $('.clock'); if (c) { const s = mmss(total - t); if (c.textContent !== s) c.textContent = s; }
  if (P.paused) return;
  if (t >= total) {
    if (!P.rang && !R && !Answer.isOpen()) { P.rang = true; BODY[stepId()].end?.(); Sound.stopScales(); Sound.chime(); $('#controls [data-act=next]').classList.add('ready'); }
    return;
  }
  BODY[stepId()].tick?.(t);
}

/* 5音スケールの階段。どの画面でも同じ部品を使う */
const SYL = { m: ['ま', 'め', 'み', 'も', 'む'], n: ['な', 'ね', 'に', 'の', 'ぬ'] };
const stairs = syl => `<div class="stairs">${Logic.FIVE.map(s => `<i style="height:${34 + s * 9}%">${{ 0: 'ド', 2: 'レ', 4: 'ミ', 5: 'ファ', 7: 'ソ' }[s]}${syl ? `<b>${syl}</b>` : ''}</i>`).join('')}</div>`;
const lightStair = i => document.querySelectorAll('.stairs i').forEach((e, j) => e.classList.toggle('on', i === j));
const keyStepper = () => `<div class="stepper"><button data-act="base" data-v="-1" aria-label="半音下げる">−</button><b id="key">${noteName(S.base)}</b><button data-act="base" data-v="1" aria-label="半音上げる">＋</button></div>`;

const BODY = {
  stretch: {
    draw(el) { el.innerHTML = '<div class="cue"><strong></strong><p></p></div><p class="center"><button class="btn quiet small" data-act="posture">姿勢を確認</button></p>'; P.cue = -1; },
    tick(t) {
      // 文の切り替わりは、ステップの長さに合わせて縮める
      const cs = STEPS.stretch.cues, i = cs.findLastIndex(c => t >= c[0] * stepNum() / 120);
      if (i === P.cue) return;
      P.cue = i; $('.cue strong').textContent = cs[i][1]; $('.cue p').textContent = cs[i][2];
      Sound.say(cs[i][1] + '。' + cs[i][2]);
    },
  },
  breath: {
    draw(el) { el.innerHTML = '<div class="orb"><i></i><div><span class="ph"></span><b></b></div></div><p class="center" id="hint"></p><p class="center sub" id="setno"></p>'; P.phase = ''; },
    tick(t) {
      const b = Logic.breathAt(t, S.exhale, stepNum()), T = { ready: ['準備', '肩の力を抜く', ''], inhale: ['吸う', '鼻から静かに。肩は上げない', '吸って'], exhale: ['吐く', '歯の間から「スーッ」と一定に', '吐いて'], rest: ['休む', '楽に息をする', ''] }[b.phase];
      const s = { ready: .35, inhale: .35 + .65 * b.p, exhale: 1 - .65 * b.p, rest: .35 }[b.phase];
      $('.orb i').style.setProperty('--s', s.toFixed(3));
      $('.orb b').textContent = Math.ceil(b.left);
      if (b.phase + b.set === P.phase) return;
      P.phase = b.phase + b.set;
      $('.ph').textContent = T[0]; $('#hint').textContent = T[1]; $('#setno').textContent = `${b.set} / ${stepNum()}セット`;
      if (T[2] && !Sound.say(T[2])) Sound.tick();
    },
    end() { $('.ph').textContent = 'おわり'; $('.orb b').textContent = ''; },
  },
  sovt: {
    draw(el) {
      el.innerHTML = `<div class="seg"><button data-act="night" data-v="0" class="${S.night ? '' : 'on'}">リップロール</button><button data-act="night" data-v="1" class="${S.night ? 'on' : ''}">夜・ストロー</button></div>
        <p class="big">${S.night ? 'ストローをくわえて「う〜」' : '「ブルルルル…」'}</p><p class="center sub">低い音 → 高い音 → 低い音</p>
        <svg class="wave" viewBox="0 0 340 190" preserveAspectRatio="none"><path d="M20 165C90 165 110 25 170 25S250 165 320 165"/><circle r="13" cx="20" cy="165"/></svg>
        <p class="center">${S.night ? '頬を少しふくらませて、小さな声で' : '止まるときは、頬を指で軽く支える'}</p>
        <p class="center" style="margin-top:14px"><button class="btn quiet small" data-act="guide">ガイド音：${S.guide ? 'あり' : 'なし'}</button></p>`;
      P.cyc = -1;
    },
    tick(t) {
      // 4秒で上がり、4秒で下がり、2.5秒で息つぎ
      const n = Math.floor(t / 10.5), u = t % 10.5, path = $('.wave path');
      // 途中から再開したときは、次の周まで鳴らさない（音と丸がずれないように）
      if (n !== P.cyc) { P.cyc = n; if (S.guide && u < 0.3 && stepNum() - t > 8) Sound.siren(S.base, S.base + 12, 4); }
      const p = path.getPointAtLength(path.getTotalLength() * Math.min(1, u / 8)), c = $('.wave circle');
      c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.style.opacity = u > 8 ? .3 : 1;
    },
  },
  hum: {
    draw(el) { el.innerHTML = `<p class="big">口を閉じて「ん〜」</p><p class="center sub">上下の歯は少し離す。鼻のまわりの振動を感じる</p>${stairs()}${keyStepper()}`; },
    resume() {
      if (P.rang) return;
      Sound.playScales({ root: S.base, bpm: () => S.bpm, auto: true, onKey: k => { const e = $('#key'); if (e) e.textContent = noteName(k); }, onNote: (s, i) => lightStair(i) });
    },
    end() { lightStair(-1); },
  },
  vowel: {
    draw(el) {
      const d = DRILLS[P.drill], syl = SYL[P.vowel][P.syl];
      el.innerHTML = `<div class="seg">${DRILLS.map((x, i) => `<button data-act="drill" data-v="${i}" class="${i === P.drill ? 'on' : ''}">${x.tab}</button>`).join('')}</div>
        ${d.scale ? `<div class="syl">${SYL[P.vowel].map((s, i) => `<button data-act="syl" data-v="${i}" class="${i === P.syl ? 'on' : ''}" aria-pressed="${i === P.syl}">${s}</button>`).join('')}</div>` : `<p class="big">${d.say}</p>`}<p class="center sub">${d.scale ? `9つの音を、ぜんぶ「${syl}」で歌う` : d.tip}</p>
        ${d.scale ? `${stairs(syl)}<div class="seg"><button data-act="cons" data-v="m" class="${P.vowel === 'm' ? 'on' : ''}">ま行（はじめ）</button><button data-act="cons" data-v="n" class="${P.vowel === 'n' ? 'on' : ''}">な行（慣れたら）</button></div>` : '<div style="height:16px"></div>'}
        <div class="row"><button class="btn quiet" data-act="hear">${d.scale ? 'お手本' : noteName(S.base + d.off) + ' を聴く'}</button><button class="btn" data-act="drillRec">録音する</button></div>
        <p class="center sub" style="margin-top:16px">アゴは水平か、少し下。喉で押さず、息に乗せる</p><p class="center" style="margin-top:8px"><button class="btn quiet small" data-act="vowelSheet">母音のコツ</button></p>`;
    },
  },
  song: { draw: el => drawSong(el) },
};
function drawSong(el) {
  el.innerHTML = `<p class="big">${esc(S.song || '課題曲')}</p><p class="center sub">${S.phrase ? esc(S.phrase) : '苦手な4〜8小節だけ'}</p>${S.breath ? `<p class="center sub">ブレス：${esc(S.breath)}</p>` : ''}
    <p class="center" style="margin-top:10px"><button class="btn quiet small" data-act="songSheet">${S.song ? '曲のメモ' : '曲名を入れる'}</button></p>
    <div style="margin:26px 0 12px"><button class="btn" data-act="songRec">録音する</button></div><p class="center sub" id="once">終わったら、直すところを1つだけ選びます</p>`;
}
async function takeRec(o, opt = {}, after) {
  resume(); // 聴き返しで止まっていた時計を動かす
  const step = P && P.i, from = view, rec = await record(o);
  if (!rec) return;
  if (step !== (P && P.i) || from !== view) return; // 途中で画面が変わった（喉ボタンなど）
  after?.();
  Answer.open(rec, opt);
}

/* ---------- 鍵盤 ---------- */
const Piano = {
  low: null, sel: null, playing: false, downs: new Map(),
  draw() {
    this.low ??= S.base >= 55 ? 48 : 36; this.sel ??= S.base; this.playing = false;
    const W = [0, 2, 4, 5, 7, 9, 11, 12], w = 100 / 8, key = m => `data-m="${m}" aria-label="${noteName(m)}"`;
    $('#tool').innerHTML = `<div class="stepper"><button data-act="oct" data-v="-1" aria-label="1オクターブ下">−</button><b>${noteName(this.low)}〜${noteName(this.low + 12)}</b><button data-act="oct" data-v="1" aria-label="1オクターブ上">＋</button></div>
      <div class="piano">${W.map((s, i) => `<button class="w" ${key(this.low + s)} style="left:${i * w}%;width:${w}%">${'ドレミファソラシド'.match(/ファ|./g)[i]}</button>`).join('')}${[[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]].map(([s, i]) => `<button class="k" ${key(this.low + s)} style="left:${i * w - 3.9}%;width:7.8%"></button>`).join('')}</div>
      <h2>5音スケール</h2><p class="sub">始まりの音は、鍵盤で最後に押した音</p>
      <div class="set"><span>始まりの音</span><div class="stepper"><button data-act="root" data-v="-1" aria-label="半音下げる">−</button><b id="root"></b><button data-act="root" data-v="1" aria-label="半音上げる">＋</button></div></div>
      <label class="set"><span>速さ <b id="bpm">${S.bpm}</b></span><input type="range" min="50" max="160" value="${S.bpm}" data-set="bpm"></label>
      <label class="set"><span>半音ずつ自動で上げる</span><input type="checkbox" id="auto" checked></label>
      <button class="btn" style="margin-top:16px" data-act="scalePlay">スケールを鳴らす</button>`;
    this.mark();
  },
  mark() { document.querySelectorAll('.piano button').forEach(b => b.classList.toggle('sel', +b.dataset.m === this.sel)); const r = $('#root'); if (r) r.textContent = noteName(this.sel); },
  lit(m) { document.querySelectorAll('.piano button').forEach(b => b.classList.toggle('lit', +b.dataset.m === m)); },
  toggle() {
    const b = $('[data-act=scalePlay]');
    if (this.playing) { this.stop(); return; }
    Recorder.halt(); this.playing = true; b.textContent = '止める';
    let k = this.sel;
    Sound.playScales({ root: this.sel, bpm: () => S.bpm, auto: $('#auto').checked, onKey: x => { k = x; $('#root').textContent = noteName(x); }, onNote: s => this.lit(k + s) });
  },
  stop() { if (!this.playing) return; this.playing = false; Sound.stopAll(); this.lit(null); this.mark(); const b = $('[data-act=scalePlay]'); if (b) b.textContent = 'スケールを鳴らす'; },
};
document.addEventListener('pointerdown', e => {
  const k = e.target.closest?.('.piano button');
  if (!k) return;
  e.preventDefault(); Piano.stop(); Recorder.halt();
  Piano.sel = +k.dataset.m; Piano.mark(); k.classList.add('down');
  Piano.downs.get(e.pointerId)?.();
  const off = Sound.hold(+k.dataset.m);
  Piano.downs.set(e.pointerId, () => { off(); k.classList.remove('down'); });
});
['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, e => { Piano.downs.get(e.pointerId)?.(); Piano.downs.delete(e.pointerId); }));
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.piano')) e.preventDefault(); });

/* ---------- 設定 ---------- */
function settingsSheet() {
  pause(true);
  const rest = S.rests.at(-1)?.wd ?? '';
  const chk = (k, t, s) => `<label class="set"><span>${t}<small>${s}</small></span><input type="checkbox" data-set="${k}" ${S[k] ? 'checked' : ''}></label>`;
  sheet(`<div class="row" style="justify-content:space-between"><h2>設定</h2><button class="icon" data-act="closeSettings" aria-label="閉じる">${ICON.close}</button></div><div>
    <div class="set"><span>課題曲<small>${S.song ? esc(S.song) : '未登録'}</small></span><button class="btn quiet small" data-act="songSheet">変更</button></div>
    <label class="set"><span>週1回の休養日</span><select id="restday"><option value="">なし</option>${WEEK.map((w, i) => `<option value="${i}" ${rest === i ? 'selected' : ''}>${w}曜日</option>`).join('')}</select></label>
    <div class="set"><span>練習の始まりの音</span>${keyStepper()}</div>
    <label class="set"><span>息を吐く長さ <b id="exhale">${S.exhale}</b>秒</span><input type="range" min="8" max="20" value="${S.exhale}" data-set="exhale"></label>
    <label class="set"><span>ガイド音の大きさ</span><input type="range" min="0.1" max="1" step="0.05" value="${S.vol}" data-set="vol"></label>
    ${chk('night', '夜モード', 'ストロー発声にして、音も小さくする')}${chk('voice', '声の案内', '画面を見なくても進められる')}
    </div><button class="btn quiet" data-act="posture">姿勢ガイド</button>`);
}
document.addEventListener('input', e => {
  const el = e.target, k = el.dataset.set;
  if (el.id === 'ansSeek') return Answer.seek(+el.value);
  if (el.id === 'restday') S.rests = Logic.setRest(S.rests, today(), el.value === '' ? null : +el.value);
  else if (el.id === 'auto') return Piano.stop();
  else if (el.id === 'mbeats') { S.mbeats = +el.value; Metro.dots(); }
  else if (k) S[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value.trim();
  else return;
  if (k === 'bpm' || k === 'exhale' || k === 'mbpm') $('#' + k).textContent = S[k];
  Sound.volume(); Store.saveSettings();
});

/* ---------- ボタン ---------- */
const ACT = {
  welcome(v) { S.base = +v; S.onboarded = true; Store.saveSettings(); show('home'); },
  tab(v) { if (view !== v) show(v); },
  tool(v) { tool = v; show('tools'); },
  course(v) {
    sheet(`<h2>${COURSES[v].min}分の練習</h2><p>始める前に、常温の水をひと口。</p>
      <p class="sub">冷たい飲み物、直前のコーヒーや牛乳は控えめに。喉が痛い日は、練習しないで休みましょう。</p>
      <button class="btn" data-act="go" data-v="${v}">水を飲んだ・始める</button><button class="btn quiet" data-act="closeSheet">もどる</button>`);
  },
  go(v) { begin(v); },
  settings: settingsSheet,
  songSheet, vowelSheet,
  closeSettings() {
    if (S.song && !S.since) { S.since = today(); Store.saveSettings(); }
    closeSheet();
    if (view !== 'practice') return show(view);
    if (!P.takes) BODY[stepId()].draw($('#body')); // 録音したあとは、画面の録音を消さない
    ACT.closeSheet();
  },
  closeSheet() { closeSheet(); if (P?.bySheet) resume(); },
  posture() { pause(true); sheet(`<h2>姿勢</h2>${postureHTML()}<button class="btn" data-act="closeSheet">閉じる</button>`); },
  pause() { P.paused ? resume() : pause(); },
  next,
  quit() {
    pause();
    sheet(`<h2>ここでやめますか？</h2>${P.finished ? '<p>終わったところまでを、今日の練習として記録します。</p>' : ''}<button class="btn" data-act="quitNo">つづける</button><button class="btn quiet" data-act="quitYes">やめる</button>`);
  },
  quitNo() { closeSheet(); resume(); },
  quitYes() { finish(P.finished ? 'part' : null, 'home'); },
  base(v) {
    S.base = clamp(S.base + +v, 40, 69); Store.saveSettings();
    $('#key').textContent = noteName(S.base);
    if (view === 'practice' && stepId() === 'hum' && !P.paused) BODY.hum.resume();
  },
  night(v) { S.night = v === '1'; Sound.stopAll(); Sound.volume(); Store.saveSettings(); drawStep(); },
  guide() { S.guide = !S.guide; Sound.stopAll(); Store.saveSettings(); $('[data-act=guide]').textContent = 'ガイド音：' + (S.guide ? 'あり' : 'なし'); },
  drill(v) { P.drill = +v; Sound.stopAll(); Recorder.halt(); BODY.vowel.draw($('#body')); },
  syl(v) { P.syl = +v; Sound.stopAll(); BODY.vowel.draw($('#body')); },
  cons(v) { P.vowel = v; BODY.vowel.draw($('#body')); },
  hear() { Recorder.halt(); Sound.stopAll(); example(DRILLS[P.drill])(); },
  drillRec() {
    const d = DRILLS[P.drill], m = S.base + d.off;
    const syl = SYL[P.vowel][P.syl];
    takeRec({ kind: 'drill' + P.drill, label: d.tab + '（' + (d.scale ? syl + '・' : '') + noteName(m) + '）', target: m, example: example(d),
      say: d.scale ? `<p>ぜんぶ「${syl}」で、1往復</p>${stairs(syl)}` : `<p class="big">${d.say}</p><p>${d.tip}</p>`, hint: 'アゴは水平に', max: 30 },
    { again: ACT.drillRec, next: d.scale && P.syl < 4 && [`次は「${SYL[P.vowel][P.syl + 1]}」`, () => { ACT.syl(P.syl + 1); ACT.drillRec(); }] });
  },
  // 課題曲は2回まで。1回目のあとに選んだ1点だけを意識して、もう1回
  songRec() {
    if (P.takes >= 2) return;
    const second = P.takes === 1;
    takeRec({ kind: 'song', label: songName(), song: songName(), say: songSay(), hint: second && P.point ? P.point[1] : 'アゴは水平に', max: 90 },
      second ? { last: true, was: P.point } : { again: ACT.songRec, must: true, onPoint: p => { P.point = p; } },
      () => {
        P.takes++;
        const b = $('[data-act=songRec]');
        if (P.takes === 1) { b.textContent = 'もう1回だけ録る'; $('#once').textContent = ''; }
        else { b.hidden = true; $('#once').textContent = '今日はここまで。よくできました'; }
      });
  },
  ...MORE,
  freeRec() { takeRec({ kind: 'free', label: '自由録音', hint: 'アゴは水平に', max: 600 }, { again: ACT.freeRec }); },
  see(v, el) { const r = lastRec[el.closest('.rec').dataset.id]; if (r) Answer.open(r, { list: true }); },
  ansClose() { const list = Answer.fromList(); Answer.close(); if (list) VIEWS.records(); },
  ansNext() { const f = Answer.next(); Answer.close(); f?.(); },
  ansAgain() { const f = Answer.again(); Answer.close(); f?.(); },
  ansPlay() { Answer.play(); },
  point(v) { Answer.choose(+v); },
  recStop() { R?.finish?.(); }, recCancel() { R?.cancel(); },
  play(v, el) { playRec(el.closest('.rec').dataset.id); },
  async del(v, el) {
    if (!el.classList.contains('sure')) { el.classList.add('sure'); el.textContent = '消す？'; setTimeout(() => { el.classList.remove('sure'); el.textContent = '削除'; }, 3000); return; }
    const c = el.closest('.rec'); Recorder.halt();
    await Store.delRec(c.dataset.id); c.remove();
    delete lastRec[c.dataset.id];
    VIEWS.records();
  },
  oct(v) { Piano.stop(); Piano.low = clamp(Piano.low + v * 12, 36, 72); Piano.draw(); },
  root(v) { Piano.stop(); Piano.sel = clamp(Piano.sel + +v, 36, 77); Piano.mark(); },
  scalePlay() { Piano.toggle(); },
  // 喉ボタン：まず音も録音もすぐ止める。録りかけの録音は保存しておく
  throat() {
    if (R) R.on ? R.finish() : R.cancel();
    const k = P ? P.day : today();
    undoThroat = { k, was: Store.log[k] };
    const done = P?.finished ? Logic.addCourse(Store.log[k], 'part') : Store.log[k];
    Store.log[k] = { ...(done || {}), throat: true }; Store.saveLog();
    if (P) finish(null, 'throat'); else show('throat');
  },
  undoThroat() {
    if (undoThroat) { if (undoThroat.was) Store.log[undoThroat.k] = undoThroat.was; else delete Store.log[undoThroat.k]; Store.saveLog(); undoThroat = null; }
    show('home');
  },
};
const example = d => () => d.scale ? Sound.scale(S.base + d.off, S.bpm) : Sound.note(S.base + d.off, 2);

document.addEventListener('click', e => {
  // スキマ時間は、ほかのアプリの音楽を止めないように、音の準備をしない
  if (view !== 'gap') Sound.unlock();
  const b = e.target.closest('[data-act]');
  if (b) ACT[b.dataset.act](b.dataset.v, b);
});
// 画面を消した・別アプリに移ったら、練習は一時停止、録音はそこまでを保存
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { Metro.stop(); if (R?.on) R.finish(); else R?.cancel?.(); Piano.stop(); pause(); return; }
  if (P) try { navigator.wakeLock?.request('screen').then(l => P ? P.lock = l : l.release(), () => {}); } catch {}
});

show(S.onboarded ? 'home' : 'welcome');
requestAnimationFrame(loop);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search === '?sw')) navigator.serviceWorker.register('sw.js').catch(console.warn);
