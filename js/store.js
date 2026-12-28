// 保存。すべてこの端末の中だけ（外部には送らない）
const Store = (() => {
  const DEF = { base: 48, exhale: 15, bpm: 90, night: false, voice: true, guide: true, vol: 0.7, song: '', phrase: '', songkey: '', breath: '', since: '', pins: {}, mbpm: 80, mbeats: 4, moff: false, mmute: false, gap: {}, rests: [], onboarded: false };
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('vt.' + k)) ?? d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem('vt.' + k, JSON.stringify(v)); return true; } catch { return false; } };
  const settings = { ...DEF, ...get('settings', {}) };
  const log = get('log', {});
  const saveSettings = () => put('settings', settings);
  const saveLog = () => put('log', log);

  // 録音：一覧用の情報（recs）と音声本体（audio）を分けて、一覧を軽くする
  let dbp;
  const db = () => dbp ||= new Promise((ok, ng) => {
    const r = indexedDB.open('voice-trainer', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('recs', { keyPath: 'id' }); r.result.createObjectStore('audio'); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; r.result.onclose = () => { dbp = null; }; ok(r.result); };
    r.onerror = () => { dbp = null; ng(r.error); };
  });
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((ok, ng) => {
      const t = d.transaction(['recs', 'audio'], mode);
      const q = fn(t.objectStore('recs'), t.objectStore('audio'));
      t.oncomplete = () => ok(q && q.result);
      t.onerror = t.onabort = () => ng(t.error);
    });
  }
  async function addRec(meta, blob) {
    const buf = await blob.arrayBuffer();
    const rec = { ...meta, id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), mime: blob.type, size: buf.byteLength };
    await tx('readwrite', (r, a) => { r.put(rec); a.put(buf, rec.id); });
    return rec;
  }
  const listRecs = async () => (await tx('readonly', r => r.getAll())).sort((a, b) => b.at - a.at);
  const getAudio = async rec => new Blob([await tx('readonly', (r, a) => a.get(rec.id))], { type: rec.mime });
  const delRec = id => tx('readwrite', (r, a) => { r.delete(id); a.delete(id); a.delete(id + ':pitch'); });
  const updateRec = rec => tx('readwrite', r => r.put(rec));
  // 音程の解析結果は、音声と同じ場所に「id:pitch」の名前で置く（2回目から待たずに開ける）
  const getPitch = id => tx('readonly', (r, a) => a.get(id + ':pitch'));
  const putPitch = (id, v) => tx('readwrite', (r, a) => a.put(v, id + ':pitch'));
  return { settings, log, saveSettings, saveLog, addRec, listRecs, getAudio, delRec, updateRec, getPitch, putPitch };
})();
