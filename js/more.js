// 記録（カレンダー・録音・聴き比べ）、課題曲、母音シート、メトロノーム、スキマ時間
let recTab = 'cal', calAt = null, tagFilter = '';
const songName = () => S.song || '課題曲';
const isSong = r => r.kind === 'song' || r.kind === 'full';
const songOf = r => r.song || r.label.replace(/（通し）$/, '');
const isDay1 = r => isSong(r) && S.pins[songOf(r)] === r.id;
const songSay = () => `<p class="big">${esc(songName())}</p>${S.phrase ? `<p>${esc(S.phrase)}</p>` : ''}${S.breath ? `<p class="sub">ブレス：${esc(S.breath)}</p>` : ''}`;

/* ---------- 記録 ---------- */
async function drawRecords() {
  const tabs = { cal: 'カレンダー', list: '録音', cmp: '聴き比べ' };
  paint(`<h1 style="margin-bottom:14px">記録</h1><div class="seg">${Object.entries(tabs).map(([k, n]) => `<button data-act="recTab" data-v="${k}" class="${k === recTab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="list" class="col"></div>`);
  if (recTab === 'cal') return drawCal();
  const tab = recTab;
  let recs;
  try { recs = await Store.listRecs(); } catch { recs = null; }
  if (view !== 'records' || recTab !== tab) return;
  const el = $('#list');
  if (!recs) { el.innerHTML = '<p>録音を読み込めませんでした。アプリを開き直してください。プライベートブラウズでは保存できないことがあります。</p>'; return; }
  lastRec = Object.fromEntries(recs.map(r => [r.id, r]));
  if (tab === 'cmp') return drawCompare(el, recs);
  const tags = POINTS.map(p => p[0]).filter(t => recs.some(r => r.tag === t));
  if (!tags.includes(tagFilter)) tagFilter = '';
  const shown = recs.filter(r => !tagFilter || r.tag === tagFilter);
  el.innerHTML = (tags.length ? `<div class="chips" role="radiogroup" aria-label="直す点でしぼる">${['', ...tags].map(t => `<button data-act="tag" data-v="${t}" aria-checked="${t === tagFilter}" role="radio">${t || 'すべて'}</button>`).join('')}</div>` : '')
    + (shown.map(recHTML).join('') || '<p class="sub">まだ録音はありません。</p>');
}
function drawCal() {
  const t = today();
  calAt ??= t.slice(0, 7);
  const [y, m] = calAt.split('-').map(Number), used = new Set(['take', 'ume']);
  const names = { take: '10分', ume: '5分', matsu: '松', part: '途中まで', gap: 'スキマ', throat: '喉の休み', rest: '休養日' };
  let n = 0;
  const cells = Logic.month(y, m).map(k => {
    if (!k) return '<span></span>';
    const e = Store.log[k] || {}, c = e.throat ? 'throat' : e.course || (Logic.isRestDay(S.rests, k) ? 'rest' : '');
    if (e.course) n++;
    if (c) used.add(c);
    return `<span class="${k === t ? 'now' : ''}" aria-label="${+k.slice(8)}日 ${names[c] || ''}"><i class="${c}">${+k.slice(8)}</i></span>`;
  }).join('');
  $('#list').innerHTML = `<div class="stepper"><button data-act="cal" data-v="-1" aria-label="前の月">‹</button><b style="min-width:130px">${y}年${m}月</b><button data-act="cal" data-v="1" aria-label="次の月" ${calAt >= t.slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="cal">${WEEK.map(w => `<small>${w}</small>`).join('')}${cells}</div>
    <p class="legend">${Object.keys(names).filter(k => used.has(k)).map(k => `<span><i class="${k}"></i>${names[k]}</span>`).join('')}</p>
    <p class="center">この月は <b>${n}</b>日 練習しました</p>`;
}
function drawCompare(el, recs) {
  const mine = recs.filter(r => isSong(r) && songOf(r) === songName());
  const first = mine.find(isDay1) || mine.at(-1), last = mine.find(r => first && r.at > first.at);
  const card = (r, h) => `<div class="cmp"><h2>${h}</h2>${recHTML(r)}</div>`;
  const day = r => Logic.daysBetween(Logic.dayKey(new Date(first.at)), Logic.dayKey(new Date(r.at))) + 1;
  const memo = [S.songkey && 'キー ' + esc(S.songkey), S.phrase && esc(S.phrase), S.since && esc(S.since.replace(/-/g, '/')) + ' から'].filter(Boolean).join('・') || '曲のメモはまだありません';
  let body = '<p class="sub">この曲の録音はまだありません。10分コースの最後に録音すると、ここで聴き比べられます。</p>';
  if (first) body = card(first, 'Day 1') + (last ? card(last, `最新（${day(last)}日目）`) : '<p class="sub">次に録音すると、Day 1 と聴き比べられます。</p>');
  el.innerHTML = `<div class="note row" style="margin:0"><p style="flex:1"><b>${esc(songName())}</b><br><span class="sub">${memo}</span></p><button class="btn quiet small" style="flex:none" data-act="songSheet">変更</button></div>${body}`;
}
function songSheet() {
  pause(true);
  const f = (k, t, ph) => `<label class="set"><span>${t}</span><input type="text" data-set="${k}" maxlength="80" value="${esc(S[k])}" placeholder="${ph}"></label>`;
  sheet(`<div class="row" style="justify-content:space-between"><h2>課題曲</h2><button class="icon" data-act="closeSettings" aria-label="閉じる">${ICON.close}</button></div><div>
    ${f('song', '曲名', '曲名')}${f('songkey', 'キー', '原キー、−2 など')}${f('phrase', '練習する所', 'サビの前半 など')}${f('breath', 'ブレス位置', '「君が」の前 など')}
    <label class="set"><span>始めた日</span><input type="date" data-set="since" value="${esc(S.since)}"></label></div>
    <p class="sub">曲名を変えると、聴き比べも新しい曲に切り替わります。前の曲の録音は残ります。</p><button class="btn" data-act="closeSettings">できた</button>`);
}

/* ---------- 母音シート ---------- */
const vowelHTML = () => VOWELS.map(([v, bad, why, fix]) => `<details class="vow"><summary><b>${v}</b><span>${fix}</span></summary><p><small>よくあるクセ</small>${bad}</p><p><small>こうなる</small>${why}</p></details>`).join('')
  + `<h2 style="margin-top:22px">つまずいたら</h2>${STUMBLES.map(([a, b]) => `<div class="set"><span>${a}<small>${b}</small></span></div>`).join('')}`;
function vowelSheet() {
  pause(true);
  sheet(`<div class="row" style="justify-content:space-between"><h2>母音のコツ</h2><button class="icon" data-act="closeSheet" aria-label="閉じる">${ICON.close}</button></div><div>${vowelHTML()}</div>`);
}

/* ---------- メトロノーム ---------- */
const Metro = {
  on: false, timer: 0, next: 0, n: 0, half: false, q: [],
  draw() {
    $('#tool').innerHTML = `<div class="flash" id="flash"><b id="mbpm">${S.mbpm}</b></div><div id="dots" class="dots"></div>
      <div class="stepper"><button data-act="mstep" data-v="-1" aria-label="1つ遅く">−</button><input type="range" min="40" max="220" value="${S.mbpm}" data-set="mbpm" aria-label="速さ"><button data-act="mstep" data-v="1" aria-label="1つ速く">＋</button></div>
      <button class="btn" style="margin:16px 0 8px" data-act="metro">スタート</button>
      <label class="set"><span>拍子</span><select id="mbeats">${[[0, 'なし'], [2, '2拍子'], [3, '3拍子'], [4, '4拍子']].map(([v, t]) => `<option value="${v}" ${S.mbeats === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="set"><span>裏拍を強く鳴らす</span><input type="checkbox" data-set="moff" ${S.moff ? 'checked' : ''}></label>
      <label class="set"><span>音を出さない<small>光だけで合わせる</small></span><input type="checkbox" data-set="mmute" ${S.mmute ? 'checked' : ''}></label>`;
    this.dots();
  },
  dots() { const e = $('#dots'); if (e) e.innerHTML = Array.from({ length: S.mbeats }, () => '<i></i>').join(''); this.n = 0; },
  start() {
    if (!Sound.unlock()) return;
    Recorder.halt();
    this.on = true; this.n = 0; this.half = false; this.q = []; this.next = Sound.now() + 0.1;
    // 少し先の音まで予約しておくと、画面が重くなってもテンポが揺れない
    this.timer = setInterval(() => this.fill(), 25);
    this.fill(); this.show();
    try { navigator.wakeLock?.request('screen').then(l => { if (this.on) this.lock = l; else l.release(); }, () => {}); } catch {}
    $('[data-act=metro]').textContent = 'ストップ';
  },
  fill() {
    if (this.next < Sound.now() - 0.3) this.next = Sound.now() + 0.05; // 長く止められていたら追いかけない
    while (this.next < Sound.now() + 0.15) {
      const beat = S.mbeats ? this.n % S.mbeats : 0, top = S.mbeats > 0 && beat === 0;
      if (!this.half) this.q.push([this.next, beat, top]);
      if (!S.mmute) {
        if (!this.half) Sound.tone(top ? 91 : 84, this.next, 0.06, S.moff ? 0.22 : 0.45);
        else if (S.moff) Sound.tone(79, this.next, 0.06, 0.5);
      }
      if (this.half) this.n++;
      this.half = !this.half;
      this.next += 30 / S.mbpm;
    }
  },
  show() {
    if (!this.on) return;
    requestAnimationFrame(() => this.show());
    const f = $('#flash');
    if (!f) return;
    while (this.q.length && this.q[0][0] <= Sound.now()) {
      const [, beat, top] = this.q.shift();
      f.classList.toggle('top', top); f.classList.add('hit');
      setTimeout(() => f.classList.remove('hit'), 90);
      document.querySelectorAll('#dots i').forEach((e, i) => e.classList.toggle('on', i === beat));
    }
  },
  stop() {
    if (!this.on) return;
    this.on = false; clearInterval(this.timer);
    this.lock?.release?.().catch(() => {}); this.lock = null;
    Sound.stopAll();
    const b = $('[data-act=metro]'); if (b) b.textContent = 'スタート';
    document.querySelectorAll('#dots i').forEach(e => e.classList.remove('on'));
  },
};

/* ---------- スキマ時間 ---------- */
function drawGap() {
  if (S.gap.day !== today()) S.gap = { day: today(), done: [] };
  const g = S.gap;
  paint(`<div class="top"><h1>スキマ時間</h1><button class="icon" data-act="tab" data-v="home" aria-label="閉じる">${ICON.close}</button></div>
    <p>音楽アプリで <b>${esc(S.song || '課題曲')}</b> を流しながら、声を出さずに確かめます。</p>
    <div style="margin:12px 0 18px">${GAPS.map((t, i) => `<label class="set"><span>${t}</span><input type="checkbox" data-gap="${i}" ${g.done.includes(i) ? 'checked' : ''}></label>`).join('')}
    <label class="set"><span>ブレス位置</span><input type="text" data-set="breath" maxlength="80" value="${esc(S.breath)}" placeholder="「君が」の前 など"></label></div>
    <button class="btn" data-act="gapDone" ${g.done.length ? '' : 'disabled'}>できた</button>`);
}
document.addEventListener('change', e => {
  const i = e.target.dataset.gap;
  if (i === undefined) return;
  S.gap.done = S.gap.done.filter(x => x !== +i).concat(e.target.checked ? +i : []);
  Store.saveSettings();
  $('[data-act=gapDone]').disabled = !S.gap.done.length;
});

/* ---------- 書き出し ---------- */
async function shareRec(r) {
  const ext = /mp4/.test(r.mime) ? 'm4a' : /webm/.test(r.mime) ? 'webm' : 'wav', d = new Date(r.at);
  const hm = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
  const name = `ボイトレ_${Logic.dayKey(d)}_${hm}_${r.label.replace(/[\\/:*?"<>|\s]/g, '')}.${ext}`;
  const file = new File([await Store.getAudio(r)], name, { type: r.mime.split(';')[0] });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'), u = URL.createObjectURL(file);
  a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}

const MORE = {
  recTab(v) { recTab = v; Recorder.halt(); drawRecords(); },
  tag(v) { tagFilter = v; Recorder.halt(); drawRecords(); },
  cal(v) { const [y, m] = calAt.split('-').map(Number); calAt = Logic.dayKey(new Date(y, m - 1 + +v, 1)).slice(0, 7); drawCal(); },
  pin(v, el) { const r = lastRec[el.closest('.rec').dataset.id]; S.pins = { ...S.pins, [songOf(r)]: r.id }; Store.saveSettings(); Recorder.halt(); drawRecords(); },
  share(v, el) { const r = lastRec[el.closest('.rec').dataset.id]; if (r) shareRec(r).catch(console.warn); },
  metro() { if (Metro.on) Metro.stop(); else Metro.start(); },
  mstep(v) { S.mbpm = clamp(S.mbpm + +v, 40, 220); Store.saveSettings(); $('#mbpm').textContent = S.mbpm; $('[data-set=mbpm]').value = S.mbpm; },
  gapDone() { const t = today(); Store.log[t] = Logic.addCourse(Store.log[t], 'gap'); Store.saveLog(); show('home'); },
};
