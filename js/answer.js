// 答え合わせの画面：音程の線・音量・再生・ひと言の結果・直す点を1つ
const Answer = (() => {
  let A = null; // {rec, opt, data, goals, t}
  const H = 230, VOL = 42, LEFT = 36, el = () => $('#ans');
  const isOpen = () => !!A;
  const canPoint = k => ['song', 'full', 'free'].includes(k);
  const doremi = d => ({ 0: 'ド', 2: 'レ', 4: 'ミ', 5: 'ファ', 7: 'ソ' })[d];

  function word(c) {
    const a = Math.abs(c);
    return a <= 15 ? 'ほぼぴったり' : (a <= 35 ? '少し' : '') + (c < 0 ? '低め' : '高め');
  }
  const cents = c => (c > 0 ? '+' : c < 0 ? '−' : '±') + Math.abs(c) + 'セント';

  async function open(rec, opt = {}) {
    close();
    const me = A = { rec, opt, t: 0, playing: false };
    lastRec[rec.id] = rec;
    el().innerHTML = `<div class="in"><div class="top"><div><h2>答え合わせ</h2><span class="sub">${esc(rec.label)}</span></div><button class="icon" data-act="ansClose" aria-label="閉じる">${ICON.close}</button></div>
      <svg id="graph" class="graph" role="img" aria-label="歌った音の高さ"></svg>
      <div class="rec solo" data-id="${rec.id}"><button class="play" data-act="ansPlay" aria-label="再生">${ICON.play}</button><p><input type="range" id="ansSeek" min="0" max="${rec.dur.toFixed(2)}" step="0.02" value="0" aria-label="再生位置"></p></div>
      <p id="verdict" class="verdict">調べています…</p>
      ${foot(me)}</div>`;
    el().hidden = false; el().scrollTop = 0; document.body.classList.add('answering');
    try {
      let d = await Store.getPitch(rec.id);
      if (!d) {
        d = await Pitch.fromBlob(await Store.getAudio(rec), p => { if (A === me) $('#verdict').textContent = `調べています… ${Math.round(p * 100)}%`; }, () => A === me);
        if (d) Store.putPitch(rec.id, d).catch(() => {});
      }
      if (A !== me || !d) return;
      me.data = d;
      judge(me); draw();
    } catch (e) { console.warn(e); if (A === me) $('#verdict').textContent = '音程を調べられませんでした。再生はできます。'; }
  }

  function foot(a) {
    const { rec, opt } = a, pts = canPoint(rec.kind) && !opt.last;
    const chips = pts ? `<h2>直すところを、1つだけ</h2><div class="chips" role="radiogroup">${POINTS.map((p, i) => `<button role="radio" aria-checked="${rec.tag === p[0]}" data-act="point" data-v="${i}">${p[0]}</button>`).join('')}</div>` : '';
    const was = opt.last && opt.was ? `<p class="center">意識したこと：<b>${opt.was[0]}</b></p>` : '';
    const again = opt.again ? `<button class="btn ${opt.must ? '' : 'quiet'}" data-act="ansAgain" ${opt.must && !rec.tag ? 'disabled' : ''}>${opt.must ? 'もう1回だけ録る' : 'もう1回'}</button>` : '';
    if (opt.next) return `<div class="row">${again}<button class="btn" data-act="ansNext">${opt.next[0]}</button></div><button class="btn quiet" data-act="ansClose">閉じる</button>`;
    return `${chips}${was}<div class="row">${again}<button class="btn ${opt.must ? 'quiet' : ''}" data-act="ansClose">${opt.last ? 'おわり' : '閉じる'}</button></div>`;
  }

  // 結果のひと言と、目標の線
  function judge(a) {
    const { kind, target } = a.rec, v = Pitch.voiced(a.data), out = $('#verdict');
    a.goals = [];
    if (v.length < 15) { out.textContent = '声を拾えませんでした。スマホを少し近づけて、もう一度ためしてください。'; return; }
    if (kind === 'drill1') {
      const s = Pitch.scale(a.data, target, Logic.FIVE);
      if (!s) { out.textContent = '音階とうまく重なりませんでした。ドからソまで、1往復だけ歌ってみてください。'; return; }
      a.goals = s;
      const w = s.reduce((p, q) => Math.abs(q.dev) > Math.abs(p.dev) ? q : p), up = s.indexOf(w);
      out.innerHTML = Math.abs(w.dev) <= 15 ? '<b>9つの音、ぜんぶほぼぴったり</b>' : `<b>いちばんズレた音：${up === 4 ? '' : up < 4 ? '上りの' : '下りの'}${doremi(w.deg)}</b>${word(w.dev)}（${cents(w.dev)}）`;
    } else if (/^drill/.test(kind)) {
      const h = Pitch.hold(a.data, target);
      a.goals = [{ goal: h.goal, from: 0, to: a.rec.dur }];
      out.innerHTML = `<b>${word(h.dev)}（${cents(h.dev)}）</b>音の揺れ ±${h.sway}セント。線がまっすぐに近いほど安定`;
    } else {
      const m = v.map(x => x[1]).sort((p, q) => p - q), at = p => noteName(Math.round(m[Math.floor((m.length - 1) * p)]));
      out.innerHTML = `<b>歌った音：${at(.03)}〜${at(.97)}</b>正しいメロディは登録していないので、合っているかは耳で確かめます`;
    }
  }

  function draw() {
    const a = A, svg = $('#graph');
    if (!a?.data || !svg) return;
    const W = svg.clientWidth, d = a.data, v = Pitch.voiced(d), dur = Math.max(a.rec.dur, d.midi.length * d.hop, 1);
    // 15秒までは全体を表示。長い録音は再生に合わせて横に流れる
    a.dur = dur; a.span = Math.min(dur, 15); a.px = (W - LEFT - 6) / a.span; a.W = W;
    const m = v.map(x => x[1]).sort((p, q) => p - q), g = (a.goals || []).map(x => x.goal);
    let lo = Math.min(m[Math.floor(m.length * .02)] ?? 48, ...g) - 1.5, hi = Math.max(m[Math.floor(m.length * .98)] ?? 60, ...g) + 1.5;
    if (hi - lo < 7) { const c = (hi + lo) / 2; lo = c - 3.5; hi = c + 3.5; }
    const PH = H - VOL, Y = n => (hi - n) / (hi - lo) * (PH - 8) + 4, X = t => t * a.px;
    let grid = '';
    const every = hi - lo > 26 ? [0] : hi - lo > 15 ? [0, 4, 7] : [0, 2, 4, 5, 7, 9, 11];
    for (let n = Math.ceil(lo); n <= hi; n++) if (every.includes(((n % 12) + 12) % 12) || g.includes(n)) grid += `<line class="gl" x1="${LEFT}" x2="${W}" y1="${Y(n)}" y2="${Y(n)}"/><text x="${LEFT - 6}" y="${Y(n) + 4}" text-anchor="end" class="${g.includes(n) ? 'hit' : ''}">${noteName(n)}</text>`;
    const st = Math.max(1, Math.ceil(d.midi.length / 9000));
    let line = '', pen = false, vol = `M0 ${H}`;
    const top = Math.max(...d.db.filter((_, i) => i % st === 0), -60);
    for (let i = 0; i < d.midi.length; i += st) {
      const n = d.midi[i], x = X((i + .5) * d.hop).toFixed(1);
      if (n) { line += (pen ? 'L' : 'M') + x + ' ' + Y(Logic.clamp(n, lo, hi)).toFixed(1); pen = true; } else pen = false;
      vol += `L${x} ${(H - Logic.clamp((d.db[i] - top + 40) / 40, 0, 1) * (VOL - 10)).toFixed(1)}`;
    }
    const band = (a.goals || []).map(q => `<rect class="goal" x="${X(q.from)}" y="${Y(q.goal + .25)}" width="${Math.max(2, X(q.to - q.from))}" height="${Y(0) - Y(.5)}" rx="4"/>`).join('');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<clipPath id="cp"><rect x="${LEFT}" y="0" width="${W - LEFT}" height="${H}"/></clipPath>${grid}<g clip-path="url(#cp)"><g id="move"><path class="vol" d="${vol}L${X(d.midi.length * d.hop).toFixed(1)} ${H}Z"/>${band}<path class="sung" d="${line}"/></g></g><line id="head" class="now" y1="0" y2="${H}"/>`;
    place();
  }
  const left = a => Logic.clamp(a.t - a.span / 2, 0, a.dur - a.span);
  function place() {
    const a = A;
    if (!a?.px || !$('#move')) return;
    const x = LEFT + (a.t - left(a)) * a.px;
    $('#move').setAttribute('transform', `translate(${LEFT - left(a) * a.px})`);
    $('#head').setAttribute('x1', x); $('#head').setAttribute('x2', x);
  }

  async function play() {
    const a = A;
    if (!a) return;
    const from = !a.playing && a.t < a.rec.dur - 0.1 ? a.t : 0;
    try {
      await Recorder.toggle(a.rec, s => {
        if (A !== a) return;
        a.playing = s.playing;
        const b = $('#ans .play');
        b.innerHTML = s.playing ? ICON.pause : ICON.play; b.setAttribute('aria-label', s.playing ? '一時停止' : '再生');
        if (s.playing) follow(a); else { a.t = s.t; sync(); }
      });
      if (from > 0.05 && a.playing) Recorder.seek(a.rec.id, from);
    } catch (e) { if (e.name !== 'AbortError') console.warn(e); }
  }
  function follow(a) {
    cancelAnimationFrame(a.raf);
    const f = () => { if (A !== a || !a.playing) return; a.t = Recorder.time(a.rec.id); sync(); a.raf = requestAnimationFrame(f); };
    a.raf = requestAnimationFrame(f);
  }
  function sync() { $('#ansSeek').value = A.t; place(); }
  function seek(t) { if (!A) return; A.t = Logic.clamp(t, 0, A.rec.dur); Recorder.seek(A.rec.id, A.t); sync(); }

  function choose(i) {
    const a = A, p = POINTS[i];
    a.rec.tag = p[0];
    document.querySelectorAll('.chips button').forEach((b, j) => b.setAttribute('aria-checked', j === i));
    const b = $('[data-act=ansAgain]'); if (b) b.disabled = false;
    a.opt.onPoint?.(p);
    Store.updateRec(a.rec).catch(console.warn);
  }
  function close() { if (!A) return; A = null; Recorder.halt(); el().hidden = true; el().innerHTML = ''; document.body.classList.remove('answering'); }

  document.addEventListener('pointerdown', e => {
    const g = e.target.closest?.('#graph');
    if (g && A?.px) seek(left(A) + (e.clientX - g.getBoundingClientRect().left - LEFT) / A.px);
  });
  addEventListener('resize', () => draw());
  return { open, close, isOpen, play, seek, choose, fromList: () => A?.opt.list, again: () => A?.opt.again, next: () => A?.opt.next?.[1] };
})();
