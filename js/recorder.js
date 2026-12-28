// マイク録音と再生
const Recorder = (() => {
  let stream, rec, chunks, t0;
  const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4'];

  async function open() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw Object.assign(new Error(), { name: 'Unsupported' });
    Sound.session('play-and-record');
    try {
      // 小声や声の揺れが加工で消えないよう、自動補正はすべて切る
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    } catch (e) { Sound.session('playback'); throw e; }
  }
  // onEnd：通話の着信などで、録音が勝手に終わったとき
  function start(onEnd) {
    const type = TYPES.find(t => MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 96000 });
    chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onerror = onEnd;
    stream.getAudioTracks()[0].onended = onEnd;
    rec.start(1000);
    t0 = Date.now();
  }
  function stop() {
    return new Promise(ok => {
      const r = rec, dur = (Date.now() - t0) / 1000;
      const done = () => { const type = (r.mimeType || chunks[0]?.type || 'audio/mp4'); close(); ok({ blob: new Blob(chunks, { type }), dur }); };
      if (r.state === 'inactive') return setTimeout(done, 50);
      r.onstop = done;
      r.stop();
    });
  }
  function close() {
    stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
    stream = rec = null;
    Sound.session('playback');
  }
  const message = e => ({
    NotAllowedError: ['マイクが許可されていません', 'iPhone：設定 → アプリ → Safari → マイク を「確認」か「許可」に。Android：アドレス欄の左のマーク → 権限 → マイク を許可に。そのあとアプリを開き直してください。'],
    NotFoundError: ['マイクが見つかりません', 'イヤホンを抜き差しして、もう一度ためしてください。'],
    NotReadableError: ['マイクが使用中です', '通話やほかの録音アプリを終了してから、もう一度ためしてください。'],
    Unsupported: ['このブラウザでは録音できません', 'iPhone は Safari、Android は Chrome で開いてください。'],
  }[e?.name] || ['録音できませんでした', 'アプリを開き直して、もう一度ためしてください。']);

  // 再生はアプリ全体で1つだけ
  const audio = new Audio();
  let url, current = null, onChange = () => {};
  async function toggle(r, cb) {
    if (current === r.id) { audio.paused ? await audio.play() : audio.pause(); return; }
    halt();
    Sound.stopAll(); Metro.stop();
    current = r.id; onChange = cb;
    const blob = await Store.getAudio(r);
    if (current !== r.id) return;
    url = URL.createObjectURL(blob);
    audio.src = url;
    await audio.play();
  }
  function halt() {
    audio.pause();
    const cb = onChange, was = current;
    current = null; onChange = () => {};
    if (url) { audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(url); url = null; }
    if (was) cb({ playing: false, t: 0 });
  }
  const emit = () => current && onChange({ playing: !audio.paused, t: audio.currentTime });
  ['play', 'pause', 'timeupdate'].forEach(n => audio.addEventListener(n, emit));
  audio.addEventListener('ended', halt);
  const seek = (id, t) => { if (current === id) audio.currentTime = t; };
  const time = id => current === id ? audio.currentTime : 0;
  return { time, open, start, stop, close, message, toggle, halt, seek };
})();
