'use strict';
{
const Y = YT_SIRA; Y.acik = false;
const { SR, S, STYLES, tAt, beatAt, keyName, camelot, clamp } = DSP, { TRANS, LENS, BASE } = MIX;
const $ = id => document.getElementById(id), el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k === 'on' ? Object.entries(a.on).forEach(([n, f]) => e.addEventListener(n, f)) : k in e && k !== 'list' ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...c.filter(x => x != null)); return e; };
const COL = ['#ffe94a', '#ff9db0', '#8fd6ff', '#ffb35c', '#c9f07a', '#ffffff'], INK = '#1b0906';
const mmss = s => { s = Math.max(0, Math.round(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
const uid = () => Math.random().toString(36).slice(2, 9);
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
let toastT; const toast = (m, ms = 3200, dg) => { const t = $('toast'); t.textContent = m; t.classList.toggle('dg', !!dg); if (dg) t.append(el('button', { type: 'button', textContent: dg.ad, on: { click: () => { t.classList.remove('on'); dg.yap(); } } })); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); };

/* ---------- durum ---------- */
const st = { dj: '', tracks: {}, items: [], len: 'kisa', keyMatch: true, at: 0, pack: '', mine: [], yt: {}, yl: 'tam' };
let TL = [], hist = [], openRow = null, exporting = null, M = { acik: false, susHepsi() {}, listele() {} }, BR = { acik: false, sus() {}, boya() {} };

/* Dosyalar yandan gelir; tek dosyalık sürümde sayfanın içine gömülüdür (KABIN_FILES). */
const grabFile = p => { const f = window.KABIN_FILES && window.KABIN_FILES[p]; if (f === undefined) return /\.js$/.test(p) ? fetch(p, { cache: 'no-cache' }).catch(() => fetch(p)) : fetch(p); // arka plandaki hesap hep sayfayla aynı sürüm olsun
  if (!/\.mp3$/.test(p)) return Promise.resolve(new Response(f)); const b = atob(f), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return Promise.resolve(new Response(u)); };
/* ---------- işçiler ---------- */
const workerSrc = Promise.all(['dsp.js', 'birles.js', 'lame.js', 'worker.js'].map(f => grabFile(f).then(r => { if (!r.ok) throw Error(f); return r.text(); }))).then(t => URL.createObjectURL(new Blob([t.join('\n;\n')], { type: 'text/javascript' })));
workerSrc.catch(() => {});
function pool() { let w, n = 0; const wait = new Map(); const get = async () => w || (w = new Worker(await workerSrc), w.onmessage = ({ data: d }) => { const p = wait.get(d.id); if (!p) return; if ('progress' in d) return p.prog && p.prog(d.progress); wait.delete(d.id); d.err ? p.no(Error(d.err)) : p.ok(d.ok); }, w.onerror = e => { for (const p of wait.values()) p.no(Error(e.message || 'işçi hatası')); wait.clear(); w = null; }, w);
  return async (msg, prog, tr = []) => { const k = await get(); return new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no, prog }); k.postMessage({ ...msg, id }, tr); }); }; }
const anJobs = Array.from({ length: (navigator.deviceMemory || 8) <= 4 || /iPhone|iPad|Android/.test(navigator.userAgent) ? 1 : (navigator.hardwareConcurrency || 2) >= 8 ? 4 : (navigator.hardwareConcurrency || 2) >= 6 ? 3 : 2 }, pool), anJob = anJobs[0], renJob = pool(), nkJob = pool(), mpJob = pool(), parJob = [pool(), pool()];

/* ---------- saklama: ses bu cihazda (IndexedDB), set düzeni hesapta (db) ---------- */
const idb = new Promise(ok => { try { const r = indexedDB.open('kabin', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('meta'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const store = async (s, mode, f) => { const d = await idb; if (!d) return; return new Promise(ok => { try { const q = f(d.transaction(s, mode).objectStore(s)); q.onsuccess = () => ok(q.result); q.onerror = () => ok(); } catch { ok(); } }); };
const mem = new Map(); // IndexedDB yoksa dosyalar bellekte durur
/* Yazılabildiyse bellekte kopyası tutulmaz: yüzlerce şarkı belleği doldurmasın. false: cihazda yer yok, şarkı bu oturumda bellekten çalar. */
const putFile = async (id, b) => { const d = await idb; const ok = !!d && await new Promise(ok => { try { const x = d.transaction('files', 'readwrite'); x.objectStore('files').put(b, id); x.oncomplete = () => ok(true); x.onerror = x.onabort = e => { if (e.preventDefault) e.preventDefault(); ok(false); }; } catch { ok(false); } }); if (ok) mem.delete(id); else mem.set(id, b); return ok; };
const yerel = async id => mem.get(id) || store('files', 'readonly', s => s.get(id)); let BU = null; // BU: şarkıları kişinin Dropbox hesabında saklayan bölüm (bulut.js)
/* Dosya bu cihazda yoksa ama saklandıysa internetten iner. */
const getFile = async id => await yerel(id) || (BU ? BU.indir(id) : undefined);
let cloud = null, cloudReady = false, saveT;
const setDoc = () => ({ v: 2, dj: st.dj, items: st.items, len: st.len, at: st.at, pack: st.pack, mine: st.mine, yt: st.yt, yl: st.yl });
function save(track) {
  st.at = Date.now(); store('meta', 'readwrite', s => s.put(setDoc(), 'set')); if (track) saveTrack(track);
  clearTimeout(saveT); saveT = setTimeout(() => { if (cloud && cloudReady) cloud.doc('set').set({ json: JSON.stringify(setDoc()), at: st.at }).catch(() => {}); }, 1500);
}
const packTrack = t => ({ id: t.id, name: t.name, artist: t.artist, size: t.size, ad: t.ad, rev: t.rev || 0, bd: t.bd, cue: t.cue, an: t.an });
function saveTrack(t) { if (t.demo) return; store('meta', 'readwrite', s => s.put(packTrack(t), 't_' + t.id)); if (BU) BU.degisti(t); if (cloud && cloudReady) cloud.doc('t_' + t.id).set({ json: JSON.stringify(packTrack(t)) }).catch(() => {}); }
/* YouTube ayarları şarkı başına: v kendi videosu, s giriş, e çıkış saniyesi, t videonun adı */
const YL = { tam: 'Şarkının tamamı', iki: '2 dakika', bir: '1 dakika' }, YID = /^[\w-]{11}$/;
const ytClean = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 400).map(([k, x]) => { const r = {}; if (x && YID.test(x.v)) r.v = x.v; for (const n of ['s', 'e']) if (x && x[n] >= 0 && x[n] < 36000) r[n] = +x[n]; if (x && typeof x.t === 'string') r.t = x.t.slice(0, 100); return [k, r]; }));
function applySet(d) { if (!d) return false; if (typeof d.dj === 'string') st.dj = d.dj.slice(0, 24); const eski = d.v !== 2; /* eski setlerde Kabin remix yapıyordu, artık şarkılara dokunmadan bağlıyor */ if (LENS[d.len] && !eski) st.len = d.len; st.at = d.at || 0; st.pack = typeof d.pack === 'string' ? d.pack : ''; if (Array.isArray(d.mine)) st.mine = d.mine.filter(k => typeof k === 'string').slice(0, 30); st.yt = ytClean(d.yt); if (YL[d.yl]) st.yl = d.yl; if (Array.isArray(d.items)) st.items = d.items.filter(i => st.tracks[i.trackId] && STYLES[i.style]).map(i => ({ id: String(i.id || uid()), trackId: i.trackId, style: eski ? 'orijinal' : i.style, len: LENS[i.len] && !eski ? i.len : 'kisa', tr: TRANS[i.tr] ? i.tr : 'auto', seed: i.seed | 0 || undefined })); return true; }
async function connectCloud() {
  try {
    if (!window.claude || !claude.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
    const base = 'data/users/' + id; cloud = { doc: n => db.doc(base + '/' + n) };
    const snap = await db.collection(base).get(); if (snap.metadata && snap.metadata.fromCache) return; let remote = null, added = 0;
    for (const d of snap.docs) { let v; try { v = JSON.parse(d.data().json); } catch { continue; } if (d.id === 'set') remote = v; else if (v && v.an && !st.tracks[v.id]) { v.missing = !(await getFile(v.id)); st.tracks[v.id] = v; added++; } }
    cloudReady = true;
    if (remote && remote.at > st.at && !E.cur) { applySet(remote); refresh(); $('dj').value = st.dj; if (added) showTab('set'); if (added) toast('Zincirin öbür cihazından geldi. Şarkı dosyalarını buraya da ekle.', 5200); }
    else { if (st.at > (remote ? remote.at : 0)) save(); for (const t of Object.values(st.tracks)) if (!t.demo && !snap.docs.some(d => d.id === 't_' + t.id)) saveTrack(t); }
  } catch { /* bulut yoksa cihazda devam */ }
}

/* ---------- şarkı ekleme ---------- */
const decode = async ab => new OfflineAudioContext(2, 1, SR).decodeAudioData(ab);
const chans = b => [b.getChannelData(0), b.numberOfChannels > 1 ? b.getChannelData(1) : b.getChannelData(0)];
const hash = s => { let h = 5381; for (const c of s) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
function nameOf(f) { let n = f.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}\s*[.\-)]\s+/, '').replace(/\s*[([](official|lyric|audio|video|clip|klip|hd|hq|320|128)[^)\]]*[)\]]/gi, '').trim(); if (n === n.toLocaleLowerCase('tr')) n = n.replace(/(^|[\s(-])(\p{L})/gu, (_, b, h) => b + h.toLocaleUpperCase('tr')); const m = n.split(/\s+[-–]\s+/); return m.length > 1 ? { artist: m[0].slice(0, 60), name: m.slice(1).join(' - ').slice(0, 80) } : { artist: '', name: (n || 'Adsız').slice(0, 80) }; }
let queue = Promise.resolve(); const EK = { top: 0, bit: 0, t0: 0, dolu: false };
/* Yüzlerce şarkı eklenirken ekran her şarkıda değil, saniyede iki kez yenilenir. */
let tazT = 0; function tazele(hemen) { if (hemen) { clearTimeout(tazT); tazT = 0; return M.acik ? M.listele() : refresh(); } if (!tazT) tazT = setTimeout(() => { tazT = 0; M.acik ? M.listele() : refresh(); }, 500); }
/* Dosya adında sanatçı yoksa MP3'ün kendi bilgisine bakar (ID3v2 başlık ve sanatçı). */
/* M4A dosyasında ad ve sanatçı iç içe kutularda durur: moov > udta > meta > ilst. */
function etiketM4a(ab) {
  const d = new DataView(ab), N = ab.byteLength, ad = i => String.fromCharCode(d.getUint8(i + 4), d.getUint8(i + 5), d.getUint8(i + 6), d.getUint8(i + 7)), bul = (i, son, k) => { while (i + 8 <= son) { let n = d.getUint32(i), h = 8; if (n === 1 && i + 16 <= son) { n = Number(d.getBigUint64(i + 8)); h = 16; } if (!n) n = son - i; if (n < h) return null; if (ad(i) === k) return [i + h, Math.min(son, i + n)]; i += n; } return null; };
  let a = [0, N]; for (const k of ['moov', 'udta', 'meta', 'ilst']) if (!(a = bul(a[0] + (k === 'ilst' ? 4 : 0), a[1], k))) return null; const yaz = (k, n) => { const q = bul(a[0], a[1], '\u00a9' + k), v = q && bul(q[0], q[1], 'data'); return v ? new TextDecoder().decode(new Uint8Array(ab, v[0] + 8, Math.max(0, v[1] - v[0] - 8))).trim().slice(0, n) : ''; }, o = { name: yaz('nam', 80), artist: yaz('ART', 60) };
  return o.name && o.artist && !/https?:|www\./i.test(o.name + o.artist) ? o : null;
}
function etiket(ab) {
  const u = new Uint8Array(ab, 0, Math.min(ab.byteLength, 262144)); if (u[4] === 102 && u[5] === 116 && u[6] === 121 && u[7] === 112) { try { return etiketM4a(ab); } catch { return null; } } if (u[0] !== 73 || u[1] !== 68 || u[2] !== 51) return null; const v = u[3], ss = i => u[i] << 21 | u[i + 1] << 14 | u[i + 2] << 7 | u[i + 3], son = Math.min(u.length, 10 + ss(6)), o = {}; let i = 10;
  while (i + 10 < son && u[i]) { const k = v === 2 ? 3 : 4, ad = String.fromCharCode(...u.subarray(i, i + k)), n = v === 2 ? u[i + 3] << 16 | u[i + 4] << 8 | u[i + 5] : v === 4 ? ss(i + 4) : (u[i + 4] << 24 | u[i + 5] << 16 | u[i + 6] << 8 | u[i + 7]) >>> 0, h = v === 2 ? 6 : 10; if (!n || i + h + n > son) break;
    const x = { TIT2: 'name', TT2: 'name', TPE1: 'artist', TP1: 'artist' }[ad]; if (x) { const e = u[i + h], b = u.subarray(i + h + 1, i + h + n); let s; try { s = new TextDecoder(e === 1 ? b[0] === 0xFE ? 'utf-16be' : 'utf-16le' : e === 2 ? 'utf-16be' : e === 3 ? 'utf-8' : 'windows-1254').decode(b); } catch { s = ''; } s = s.replace(/^\uFEFF/, '').split('\0')[0].trim(); if (s && !/https?:|www\.|\.(com|net|org)\b/i.test(s)) o[x] = s.slice(0, x === 'name' ? 80 : 60); } i += h + n; }
  return o.artist && o.name ? o : null;
}
function addFiles(files, bd = false, cb) {
  const mm = M.acik || BR.acik; if (BR.acik && !cb) cb = BR.geldi;
  const l = [...files].filter(f => /^audio|^video\/(mp4|webm)/.test(f.type) || /\.(mp3|wav|m4a|flac|ogg|aac|opus|aif|aiff)$/i.test(f.name)); if (!l.length) return toast('Bu dosya ses dosyası değil.');
  if (!mm) push(); const fresh = !mm && !st.items.some(i => !st.tracks[i.trackId].demo), ekle = id => { if (!mm && !st.items.some(i => i.trackId === id)) st.items.push({ id: uid(), trackId: id, style: 'orijinal', len: st.len, tr: 'auto' }); }; let yeni = 0; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch {}
  if (fresh && !E.cur) st.items = []; if (!mm && (!st.pack || bd)) showTab('set');
  let sn = 0; const yeniL = [], hat = anJobs.map(() => queue); if (!EK.top) EK.t0 = 0; // PC'de birkaç şarkı aynı anda ölçülür
  for (const f of l) {
    const id = 'u' + hash(f.name + '|' + f.size), known = st.tracks[id]; if (known && known.silik) delete known.silik; if (bd && known) { known.bd = 1; if (known.an) saveTrack(known); }
    if (known && known.uzak) putFile(id, f).then(o => { if (o && st.tracks[id] === known) { delete known.uzak; delete known.missing; } }); if (known && !known.missing && !known.err) { ekle(id); if (cb && known.an && !known.busy) cb(id); continue; }
    if (!known) { const ad = BAGLA.duz(nameOf(f.name.replace(/\s*(\(\d+\)|- (kopya|copy)( \(\d+\))?)(?=\.[a-z0-9]+$)/i, '')).name); if (Object.values(st.tracks).some(t => !t.demo && !t.silik && !t.err && t.size === f.size && BAGLA.duz(t.name) === ad)) continue; } // aynı dosyanın ikinci kopyası
    const t = known || (st.tracks[id] = { id, size: f.size, ad: Date.now(), ...nameOf(f.name) }); if (bd) t.bd = 1; t.busy = 0.02; delete t.err; ekle(id); yeni++; yeniL.push(id); EK.top++;
    const h = sn++ % hat.length; hat[h] = hat[h].then(async () => {
      if (!EK.t0) EK.t0 = performance.now(); if (st.tracks[id] !== t) { EK.bit++; return; }
      try {
        const ab = await f.arrayBuffer(); if (!t.artist && !t.an) { const e = etiket(ab); if (e) Object.assign(t, e); } const blob = new Blob([ab], { type: f.type }), b = await decode(ab); if (b.duration < 15) throw Error('kisa'); if (b.duration > 900) throw Error('uzun');
        if (!t.an) { const [L, R] = chans(b); t.an = await anJobs[h]({ type: 'analyze', L, R }, p => { t.busy = Math.max(0.02, p); if (EK.top < 6) document.querySelectorAll(`[data-t="${t.id}"] .prog i`).forEach(i => { i.style.width = p * 100 + '%'; }); }); }
        if (st.tracks[id] !== t) throw Error('silindi'); SARKI.kapakAl(t.id, f); if (!await putFile(t.id, blob) && !EK.dolu) { EK.dolu = true; toast('Bu tarayıcıda yer kalmadı. Şarkılar şimdi çalar ama sayfayı kapatınca gider.', 7000); } delete t.missing; delete t.busy; t.rev = t.rev || 0; if (cb) cb(t.id);
      } catch (e) { delete t.busy; t.err = e.message === 'kisa' ? 'Çok kısa, en az 15 saniye olmalı' : e.message === 'uzun' ? '15 dakikadan uzun, daha kısa bir dosya seç' : 'Bu dosya açılamadı, başka biçimde dene'; }
      EK.bit++; tazele(EK.top < 6); if (t.an && st.tracks[id] === t) saveTrack(t); if (!mm) save();
    });
  }
  queue = Promise.all(hat).then(() => { const kotu = l.length > 1 ? Object.values(st.tracks).filter(t => t.err).length : 0; if (EK.bit >= EK.top) EK.top = EK.bit = 0; tazele(true); yeni = yeniL.filter(id => st.tracks[id] && !st.tracks[id].silik).length; if (mm) return yeni && !(BU && !kotu && BU.hatirlat(yeni)) && toast(yeni > 1 ? `${yeni - kotu} şarkı hazır.${kotu ? ` ${kotu} dosya açılamadı.` : ''}${M.acik && !M.sur.on ? M.sahne ? ' Seti başlat’a bas.' : ' Kabin geçirsin’e bas, hepsini çalayım.' : ''}` : 'Şarkı hazır.', 4200); const ok = st.items.filter(i => { const t = st.tracks[i.trackId]; return t.an && !t.missing && !t.demo; }).length; if (bd) { if (packBuild('bedava', true) && !E.cur) toast(ok > 1 ? `${ok} şarkı bağlandı. Çal’a bas.` : 'Şarkı hazır. Bir tane daha ekle, Kabin bağlasın.', 4200); } else if (st.pack && slots(st.pack).some(s => trackFor(s))) packBuild(st.pack, true); else if (ok > 1 && !E.cur && fresh) { diz(); after(); toast(`${ok} şarkı bağlandı. Aradaki Geçişi dinle’ye bas.`, 4200); } });
  refresh();
}

/* ---------- parça hazırlama ---------- */
const decoded = new Map(), segs = new Map(), pend = new Map(), small = (navigator.deviceMemory || 8) <= 4 || /iPhone|iPad|Android/.test(navigator.userAgent);
const pcmS = new Map();
/* Aynı şarkı aynı anda iki kez çözülmez: fare üstüne gelince başlayan iş, koyunca kaldığı yerden kullanılır. */
function pcm(t) { if (decoded.has(t.id)) { const p = decoded.get(t.id); decoded.delete(t.id); decoded.set(t.id, p); return Promise.resolve(p); } if (pcmS.has(t.id)) return pcmS.get(t.id); const p = pcmCoz(t); pcmS.set(t.id, p); p.catch(() => {}).then(() => pcmS.delete(t.id)); return p; }
async function pcmCoz(t) {
  const ab = t.demo ? await grabFile(t.file).then(r => { if (!r.ok) throw Error('dosya'); return r.arrayBuffer(); }) : await (await getFile(t.id))?.arrayBuffer(); if (!ab) { t.missing = true; throw Error('eksik'); }
  const p = chans(await decode(ab)); decoded.set(t.id, p); while (decoded.size > (small ? 1 : 3)) decoded.delete(decoded.keys().next().value); return p;
}
async function pcmTek(t) { if (decoded.has(t.id)) return decoded.get(t.id); const ab = t.demo ? await grabFile(t.file).then(r => r.arrayBuffer()) : await (await getFile(t.id))?.arrayBuffer(); if (!ab) throw Error('eksik'); return chans(await decode(ab)); }
function prepare(e, prog) {
  if (segs.has(e.key)) { const s = segs.get(e.key); segs.delete(e.key); segs.set(e.key, s); return Promise.resolve(s); }
  if (pend.has(e.key)) { const p = pend.get(e.key); if (prog) p.subs.push(prog); return p.pr; }
  const subs = prog ? [prog] : [], pr = (async () => {
    const [L, R] = await pcm(e.track); const o = await renJob({ type: 'render', L, R, an: e.track.an, plan: e.plan }, p => subs.forEach(f => f(p)));
    const b = new AudioBuffer({ length: o.L.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(o.L, 0); b.copyToChannel(o.R, 1);
    const s = { b, lo: o.lo, hi: o.hi, pps: o.pps }; segs.set(e.key, s); while (segs.size > 3) segs.delete(segs.keys().next().value); return s;
  })(); pend.set(e.key, { pr, subs }); pr.catch(() => {}).then(() => pend.delete(e.key)); return pr;
}

/* ---------- ses grafiği: canlı çalma ve MP3 aynı kodu kullanır ---------- */
const fxBuf = {}, fx = (n, d) => { const k = n + (d ? d.toFixed(2) : ''); if (!fxBuf[k]) { const a = d ? S[n](d) : S[n](); const b = new AudioBuffer({ length: a.length, numberOfChannels: 1, sampleRate: SR }); b.copyToChannel(a, 0); fxBuf[k] = b; } return fxBuf[k]; };
function shot(ctx, dest, n, t, g, d) { const now = ctx.currentTime, b = fx(n, d); if (t + b.duration <= now) return null; const s = new AudioBufferSourceNode(ctx, { buffer: b }), a = new GainNode(ctx, { gain: g }); s.connect(a).connect(dest); s.start(Math.max(t, now, 0), Math.max(0, now - t, -t)); return s; }
function roll(ctx, dest, t0, spb, beats, g) { const o = []; for (let q = 0; q < beats - 1;) { const f = q / beats; o.push(shot(ctx, dest, 'snare', t0 + q * spb, g * (0.35 + 0.65 * f))); q += f < 0.4 ? 1 : f < 0.7 ? 0.5 : 0.25; } return o; }
function runFx(ctx, dest, list, at, spb) { const o = []; for (const [n, t, g, d] of list) o.push(...(n === 'roll' ? roll(ctx, dest, at + t, spb, 8, g) : [shot(ctx, dest, n, at + t, g, d)])); return o.filter(Boolean); }
const EXP = { hp: 1, lp: 1 };
function ramp(param, k, pts, from) { param.setValueAtTime(MIX.valueAt(pts, from, BASE[k], EXP[k]), from); for (const [t, v] of pts || []) if (t > from) EXP[k] ? param.exponentialRampToValueAtTime(v, t) : param.linearRampToValueAtTime(v, t); }
function makeDeck(ctx, dest, buf, at, from, lists, spb) {
  const src = new AudioBufferSourceNode(ctx, { buffer: buf }), low = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 210, gain: 0 }), hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 20, Q: 0.6 }), lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: 0.6 }), g = new GainNode(ctx), send = new GainNode(ctx, { gain: 0 }), dl = new DelayNode(ctx, { maxDelayTime: 2, delayTime: Math.min(1.9, spb * 0.75) }), fb = new GainNode(ctx, { gain: 0.56 }), dhp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 320 });
  src.connect(low).connect(hp).connect(lp); lp.connect(g).connect(dest); lp.connect(send).connect(dl); dl.connect(dhp).connect(fb).connect(dl); dhp.connect(dest);
  const P = { g: g.gain, low: low.gain, hp: hp.frequency, lp: lp.frequency, send: send.gain }; for (const k in P) ramp(P[k], k, lists && lists[k], Math.max(0, from));
  src.start(Math.max(at, from, 0), Math.max(0, from - at, -at)); return { src, P, nodes: [src, low, hp, lp, g, send, dl, fb, dhp] };
}
function master(ctx) { const inp = new GainNode(ctx, { gain: 0.8 }), c = new DynamicsCompressorNode(ctx, { threshold: -4, ratio: 20, attack: 0.002, release: 0.14, knee: 3 }); inp.connect(c); return { inp, out: c }; }

/* ---------- canlı motor ---------- */
const E = { ctx: null, decks: [], cur: null, nxt: null, token: 0, loading: false, holds: {} };
function initCtx() {
  if (E.ctx) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  let c; try { c = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' }); } catch { c = new AudioContext(); } E.ctx = c;
  const m = E.m = master(c); E.bus = new GainNode(c); E.hold = new GainNode(c); E.fx = new GainNode(c, { gain: 0.9 });
  E.low = new BiquadFilterNode(c, { type: 'lowshelf', frequency: 220, gain: 0 }); E.lhp = new BiquadFilterNode(c, { type: 'highpass', frequency: 20, Q: 0.9 }); E.llp = new BiquadFilterNode(c, { type: 'lowpass', frequency: 20000, Q: 0.9 }); E.php = new BiquadFilterNode(c, { type: 'highpass', frequency: 20, Q: 0.8 }); E.dry = new GainNode(c);
  E.snd = new GainNode(c, { gain: 0 }); E.dl = new DelayNode(c, { maxDelayTime: 2, delayTime: 0.36 }); E.fb = new GainNode(c, { gain: 0.62 }); const dh = new BiquadFilterNode(c, { type: 'highpass', frequency: 300 });
  E.bus.connect(E.low); E.hold.connect(E.low); E.low.connect(E.lhp).connect(E.llp).connect(E.php); E.php.connect(E.dry).connect(m.inp); E.php.connect(E.snd).connect(E.dl); E.dl.connect(dh).connect(E.fb).connect(E.dl); dh.connect(m.inp); E.fx.connect(m.inp);
  E.vol = new GainNode(c, { gain: +$('vol').value }); m.out.connect(E.vol).connect(c.destination); E.recOut = m.out; setInterval(tick, 90);
}
const now = () => E.ctx ? E.ctx.currentTime : 0, playing = () => !!E.cur && E.ctx.state === 'running' && !E.paused;
function killDeck(d, fade = 0.02) { if (!d) return; const t = now(); try { d.P.g.cancelScheduledValues(t); d.P.g.setTargetAtTime(0, t, fade); d.P.send.cancelScheduledValues(t); d.P.send.setTargetAtTime(0, t, fade); d.src.stop(t + fade * 6 + 0.02); } catch {} (d.shots || []).forEach(s => { try { s.stop(); } catch {} }); setTimeout(() => d.nodes.forEach(n => n.disconnect()), 1500 + fade * 6000); E.decks = E.decks.filter(x => x !== d); }
function stopAll() { releaseAll(); [...E.decks].forEach(d => killDeck(d)); E.cur = E.nxt = null; E.dropping = 0; if (E.php) { E.php.frequency.cancelScheduledValues(0); E.php.frequency.value = 20; E.dry.gain.cancelScheduledValues(0); E.dry.gain.value = 1; } }
const deckTime = (d, beat) => d.at + tAt(d.e.plan.T, beat), deckBeat = (d, t = now()) => beatAt(d.e.plan.T, t - d.at);
async function playFrom(i, off = 0) {
  initCtx(); M.susHepsi(); const tk = ++E.token; E.paused = false; E.ctx.resume(); stopAll(); refresh(); const e = TL[i]; if (!e) return toast('Önce bir şarkı ekle.');
  E.loading = true; E.want = e.item.id; paintState('Hazırlanıyor'); let s;
  try { s = await prepare(e, p => { if (tk === E.token) paintState(`Şarkı hazırlanıyor, %${Math.round(p * 100)}`); }); } catch (x) { if (tk === E.token) { E.loading = false; refresh(); toast(e.track.missing ? 'Bu şarkının dosyası bu cihazda yok.' : 'Şarkı hazırlanamadı, tekrar dene.'); } return; }
  if (tk !== E.token) return; E.loading = false; const f = now() + 0.12; start(e, s, f - off, f, null); refresh();
}
/* Bir geçişin çevresi: kaçıncı saniyede başlayıp bitiyor. Ölçü başına oturur, 30 saniyeyi geçmez. */
function gecisYeri(tl, id) {
  const k = tl.findIndex(x => x.item.id === id), n = tl[k], a = tl[k - 1]; if (!a) return null;
  const D0 = tAt(n.plan.T, n.overlap * 4), lead = MIX.autos(n.type, D0, 60 / a.plan.endBpm).lead, once = n.overlap ? 4 : lead + 4, sonra = n.overlap ? 8 : 12;
  const b0 = Math.max(0, Math.floor(beatAt(a.plan.T, n.start - once - a.start) / 4) * 4), b1 = Math.min(n.plan.bars * 4, Math.round(beatAt(n.plan.T, D0 + sonra) / 4) * 4);
  return { a, n, k, off: a.plan.T[b0], c0: a.start + a.plan.T[b0], c1: n.start + n.plan.T[b1], sw: n.start + D0 / 2 };
}
async function dinle(id) {
  initCtx(); const tk = ++E.token; E.paused = false; E.ctx.resume(); stopAll(); refresh(); const y = gecisYeri(TL, id); if (!y) return;
  E.loading = true; E.want = y.a.item.id; paintBar(); paintState('Geçiş hazırlanıyor');
  try { let q = 0; for (const e of [y.a, y.n]) { await prepare(e, p => { if (tk === E.token) paintState(`Geçiş hazırlanıyor, %${Math.round((q + p) * 50)}`); }); q++; if (tk !== E.token) return; } }
  catch { if (tk === E.token) { E.loading = false; refresh(); toast('Geçiş hazırlanamadı, tekrar dene.'); } return; }
  playFrom(y.k - 1, y.off);
}
function start(e, s, at, from, lists) { const d = makeDeck(E.ctx, E.bus, s.b, at, from, lists, 60 / e.plan.bpm); Object.assign(d, { e, s, at, from, end: at + e.plan.dur }); E.decks.push(d); if (!E.cur) { E.cur = d; onDeck(); } return d; }
const onDeck = () => { ang = 0; };
const outLists = (n, T0, spb) => { const a = MIX.autos(n.type, tAt(n.plan.T, n.overlap * 4), spb), m = {}; for (const w of ['in', 'out']) { m[w] = {}; for (const k in a[w]) m[w][k] = a[w][k].map(([t, v]) => [T0 + t, v]); } return { ...m, fx: a.fx, lead: a.lead }; };
function schedule(n, s) {
  const c = E.cur, T0 = deckTime(c, (c.e.plan.bars - n.overlap) * 4), spb = n.overlap ? n.plan.T[1] : 60 / c.e.plan.endBpm, L = outLists(n, T0, spb), t = now() + 0.03;
  for (const k in L.out) ramp(c.P[k], k, L.out[k], Math.max(t, L.out[k][0][0] - 0.01)); const d = E.nxt = start(n, s, T0, Math.max(t, T0), L.in); d.shots = runFx(E.ctx, E.fx, L.fx, T0, spb); refresh();
}
function nextEntry() { const i = TL.findIndex(x => E.cur && x.item.id === E.cur.e.item.id); return i >= 0 ? TL[i + 1] : null; }
function tick() {
  if (!E.cur || E.paused || E.ctx.state !== 'running') return; const t = now();
  if (E.nxt && t >= Math.max(E.nxt.at, E.nxt.from)) { E.cur = E.nxt; E.nxt = null; onDeck(); refresh(); save(); }
  for (const d of [...E.decks]) if (d !== E.cur && d !== E.nxt && t > d.end + 5) { d.nodes.forEach(n => n.disconnect()); E.decks = E.decks.filter(x => x !== d); }
  const n = nextEntry();
  if (n && !E.nxt) {
    const s = segs.get(n.key); if (!s && E.failed !== n.key) prepare(n).then(() => paintNext(), () => { E.failed = n.key; n.track.missing || (n.track.err = 'Hazırlanamadı'); refresh(); });
    const T0 = deckTime(E.cur, (E.cur.e.plan.bars - n.overlap) * 4), lead = n.type === 'drop' ? 16 * 60 / E.cur.e.plan.endBpm : n.type === 'echo' ? 8 * 60 / E.cur.e.plan.endBpm : 0;
    if (s && t > T0 - lead - 5) { if (t < T0 - 0.25) schedule(n, s); else if (t < E.cur.end - 1) jump(n, s); else { const c = E.cur; E.cur = null; start(n, s, t + 0.06 - tAt(n.plan.T, n.overlap * 4), t + 0.06, null); if (c.end > t + 0.05) killDeck(c); refresh(); } }
  }
  if (!n && t > E.cur.end + 0.3 && !E.nxt) { stopAll(); refresh(); toast('Zincir bitti. Baştan çalmak için Çal.'); if (REC) recStop(); }
  if (E.pend && n && segs.has(n.key)) { E.pend = 0; skip(); }
}
/* Sıradakine hemen geç: bir sonraki ölçü başında, yankıyla. */
function jump(n, s) {
  const c = E.cur, t = now(), b = deckBeat(c); let B = Math.ceil((b + 1.6) / 4) * 4, spb = 60 / c.e.plan.bpm; let T0 = B >= c.e.plan.T.length ? c.end : deckTime(c, B); if (T0 < t + 0.1) T0 = t + 0.1;
  for (const k in c.P) c.P[k].cancelScheduledValues(t); const v = { g: [[T0 - 0.02, 1], [T0, 0]], send: [[T0 - 2 * spb, 0], [T0 - 1.5 * spb, 0.8], [T0 - 0.02, 0.8], [T0, 0]], hp: [[t, 20], [T0, 500]], low: [[t, 0]], lp: [[t, 20000]] };
  for (const k in v) ramp(c.P[k], k, v[k], t); c.end = Math.min(c.end, T0 + 0.05); try { c.src.stop(T0 + 0.05); } catch {}
  E.nxt = start(n, s, T0 - tAt(n.plan.T, n.overlap * 4), T0, null); E.nxt.shots = runFx(E.ctx, E.fx, [['down', 0, 0.12], ['crash', 0, 0.15]], T0, spb); refresh();
}
function skip() {
  if (!E.cur) return playFrom(0); if (E.paused) return; if (E.nxt && now() > E.nxt.at - 0.5) return toast('Geçiş zaten başladı.');
  if (E.nxt) { killDeck(E.nxt); E.nxt = null; refresh(); } const n = nextEntry(); if (!n) return toast('Sırada şarkı yok.');
  const s = segs.get(n.key); if (!s) { E.pend = 1; toast('Sıradaki şarkı hazırlanıyor, hazır olunca geçecek.'); prepare(n).catch(() => {}); return; } releaseAll(); jump(n, s);
}
function togglePlay() { if (Y.acik) return Y.cal(); if (E.loading) return; if (!E.cur) return playFrom(0); if (E.paused || E.ctx.state !== 'running') { E.ctx.resume(); E.paused = false; } else { releaseAll(); E.ctx.suspend(); E.paused = true; } paintBar(); }

/* ---------- canlı pedler ---------- */
const grid = div => { const d = E.cur; if (!d) return { t: now() + 0.01, d: null, b: 0 }; const b = Math.ceil((deckBeat(d) + 0.03) * div) / div; return { t: Math.max(now() + 0.005, deckTime(d, b)), b, d }; };
const spbNow = () => E.cur ? (() => { const d = E.cur, b = clamp(Math.floor(deckBeat(d)), 0, d.e.plan.T.length - 2); return d.e.plan.T[b + 1] - d.e.plan.T[b]; })() : 0.5;
const tapFx = (n, g) => () => { initCtx(); if (!E.cur) { E.paused = false; E.ctx.resume(); } const q = grid(4); shot(E.ctx, E.fx, n, q.t, g); };
function loopOn(len) { const d = E.cur; if (!d || !playing()) return null; const q = grid(len >= 1 ? 1 : 2), T = d.e.plan.T, a = tAt(T, Math.max(0, q.b - (len >= 1 ? 1 : 0.5))), b = tAt(T, Math.max(0, q.b - (len >= 1 ? 1 : 0.5)) + len), src = new AudioBufferSourceNode(E.ctx, { buffer: d.s.b, loop: true, loopStart: a, loopEnd: b }), g = new GainNode(E.ctx); src.connect(g).connect(E.hold); src.start(q.t, a); E.bus.gain.cancelScheduledValues(0); E.bus.gain.setTargetAtTime(0, q.t, 0.003);
  return () => { const r = grid(4); E.bus.gain.cancelScheduledValues(0); E.bus.gain.setTargetAtTime(1, r.t, 0.003); g.gain.setTargetAtTime(0, r.t, 0.003); src.stop(r.t + 0.05); }; }
function dropPad() {
  const d = E.cur; if (!d || !playing()) return toast('Önce çalmaya başla.'); if (E.dropping > now()) return; let B = Math.ceil((deckBeat(d) + 0.4) / 4) * 4; if (B + 12 > d.e.plan.T.length - 1 || E.nxt && deckTime(d, B + 8) > E.nxt.at - 1) return toast('Geçişe az kaldı, drop yeni şarkıda.');
  const t0 = deckTime(d, B), t1 = deckTime(d, B + 7), t2 = deckTime(d, B + 8), spb = (t2 - t0) / 8, h = E.php.frequency, y = E.dry.gain, n = now(); E.dropping = t2; E.dropFrom = t0;
  h.cancelScheduledValues(n); h.setValueAtTime(20, n); h.setValueAtTime(20, t0); h.exponentialRampToValueAtTime(950, t1); h.setValueAtTime(950, t2 - 0.004); h.setValueAtTime(20, t2); y.cancelScheduledValues(n); y.setValueAtTime(1, n); y.setValueAtTime(1, t1 - 0.01); y.linearRampToValueAtTime(0, t1); y.setValueAtTime(0, t2 - 0.003); y.linearRampToValueAtTime(1, t2);
  runFx(E.ctx, E.fx, [['riser', 0, 0.26, t1 - t0], ['roll', 0, 0.34], ['impact', t2 - t0, 0.6], ['crash', t2 - t0, 0.3], ['kick', t2 - t0, 0.5]], t0, spb);
}
const PADS = [
  { n: 'Drop', h: 'dokun', tap: dropPad }, { n: 'Döngü', h: 'basılı tut', hold: () => loopOn(1) }, { n: 'Kekeme', h: 'basılı tut', hold: () => loopOn(0.25) },
  { n: 'Eko', h: 'basılı tut', hold: () => { if (!playing()) return null; const s = spbNow(), t = now(); E.dl.delayTime.setValueAtTime(s * 0.75, t); E.snd.gain.cancelScheduledValues(0); E.snd.gain.setTargetAtTime(0.9, t, 0.004); const q = grid(1).t + s * 0.5; if (E.dropping < t) { E.dry.gain.cancelScheduledValues(0); E.dry.gain.setTargetAtTime(0, q, 0.01); E.snd.gain.setTargetAtTime(0, q, 0.01); } return () => { const r = grid(2).t; E.snd.gain.cancelScheduledValues(0); E.snd.gain.setTargetAtTime(0, now(), 0.01); if (E.dropping < now()) { E.dry.gain.cancelScheduledValues(0); E.dry.gain.setTargetAtTime(1, r, 0.004); } }; } },
  { n: 'Bas kes', h: 'basılı tut', hold: () => { if (!playing()) return null; E.low.gain.setTargetAtTime(-34, grid(4).t, 0.006); return () => { E.low.gain.cancelScheduledValues(0); E.low.gain.setTargetAtTime(0, grid(1).t, 0.003); }; } },
  { n: 'Siren', h: 'dokun', tap: tapFx('siren', 0.22) }, { n: 'Korna', h: 'dokun', tap: tapFx('korna', 0.32) }, { n: 'Scratch', h: 'dokun', tap: tapFx('scratch', 0.5) },
];
const release = i => { const h = E.holds[i]; delete E.holds[i]; const b = $('pads').children[i]; if (b) b.classList.remove('on'); if (typeof h === 'function') h(); }, releaseAll = () => Object.keys(E.holds).forEach(release);
function press(i) { const p = PADS[i], b = $('pads').children[i]; if (p.tap) { p.tap(); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 140); } else if (!(i in E.holds)) { const r = p.hold(); if (r) { E.holds[i] = r; b.classList.add('on'); } else toast('Önce çalmaya başla.'); } }
PADS.forEach((p, i) => { const b = el('button', { className: 'pad', type: 'button' }, el('b', { textContent: p.n }), el('small', {}, p.h, el('kbd', { textContent: String(i + 1) }))); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} press(i); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => i in E.holds && release(i)); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (e.detail === 0 && p.tap) press(i); }); $('pads').append(b); });
function setFilter(x) { if (!E.ctx) return; const t = now(); if (Math.abs(x) < 0.04) x = 0; E.llp.frequency.setTargetAtTime(x < 0 ? 20000 * Math.pow(0.009, -x) : 20000, t, 0.02); E.lhp.frequency.setTargetAtTime(x > 0 ? 20 * Math.pow(260, x) : 20, t, 0.02); }
$('filter').addEventListener('input', e => setFilter(+e.target.value));
$('filter').addEventListener('change', () => { const a = +$('filter').value, t0 = performance.now(); const back = t => { const q = Math.min(1, (t - t0) / 220), v = a * (1 - q); $('filter').value = v; setFilter(v); if (q < 1) requestAnimationFrame(back); }; requestAnimationFrame(back); });
$('vol').addEventListener('input', e => E.vol && E.vol.gain.setTargetAtTime(+e.target.value, now(), 0.02));
$('play').onclick = togglePlay; $('skip').onclick = skip;
const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range';
addEventListener('keydown', e => { if (KV || M.acik || BR.acik || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key; if (Y.acik) { if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); Y.cal(); } else if (k === 'n' || k === 'N') Y.ileri(); return; } if (k >= '1' && k <= '8') { if (!e.repeat) press(k - 1); e.preventDefault(); } else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); togglePlay(); } else if (k === 'n' || k === 'N') skip(); });
addEventListener('keyup', e => { const i = +e.key - 1; if (i in E.holds) release(i); }); addEventListener('blur', releaseAll);

/* ---------- canlı kayıt ve MP3 ---------- */
let REC = null, dl = null;
// Tarayıcı canlı kaydı desteklemiyorsa düğme hiç görünmez. MP3 çıktısı her yerde çalışır.
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1, RECT = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
const canRec = !!window.MediaRecorder && RECT.some(m => MediaRecorder.isTypeSupported(m)); $('rec').hidden = !canRec;
async function saveFile(name, blob) {
  if (!window.claude) { // Claude dışında açıldıysa: iPhone'da paylaş menüsü, diğerlerinde normal indirme
    const file = new File([blob], name, { type: blob.type }); if (IOS && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    const u = URL.createObjectURL(blob), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return toast('Kaydedildi.');
  }
  if (!dl) return toast('Kaydetme bu görünümde kapalı. Sayfayı claude.ai içinde aç.'); try { await dl.save({ filename: name, data: blob }); toast('Kaydedildi.'); } catch (e) { toast(e && e.code === 'declined' ? 'Kaydetmedin. İstersen tekrar dene.' : e && e.code === 'host_unavailable' ? 'Bu uygulamadan kaydedilemiyor, sayfayı tarayıcıda aç.' : 'Kaydedilemedi, tekrar dene.'); throw e; } }
const fname = x => ((st.dj || 'Kabin') + ' ' + x).replace(/[\\/:*?"<>|]/g, '').trim();
function recStart() { if (!canRec) return; initCtx(); const dst = E.ctx.createMediaStreamDestination(); E.recOut.connect(dst); const mt = RECT.find(m => MediaRecorder.isTypeSupported(m)); const r = new MediaRecorder(dst.stream, { mimeType: mt, audioBitsPerSecond: 256000 }), parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data); r.onstop = () => { E.recOut.disconnect(dst); const b = new Blob(parts, { type: mt }); if (b.size) saveFile(fname('canlı kayıt') + (mt.includes('mp4') ? '.m4a' : '.webm'), b).catch(() => {}); }; r.start(1000); REC = { r, t: now() }; E.ctx.resume(); if (!E.cur && !M.acik) playFrom(0); paintBar(); }
function recStop() { if (!REC) return; REC.r.stop(); REC = null; paintBar(); }
$('rec').onclick = $('mRec').onclick = () => REC ? recStop() : recStart(); $('mRec').hidden = !canRec;
const id3 = (title, artist) => { const fr = (id, s) => { const b = new Uint8Array(13 + s.length * 2), v = new DataView(b.buffer); for (let i = 0; i < 4; i++) b[i] = id.charCodeAt(i); v.setUint32(4, 3 + s.length * 2); b[10] = 1; b[11] = 0xff; b[12] = 0xfe; for (let i = 0; i < s.length; i++) v.setUint16(13 + i * 2, s.charCodeAt(i), true); return b; }; const f = [fr('TIT2', title), fr('TPE1', artist)], n = f[0].length + f[1].length; return new Blob([new Uint8Array([73, 68, 51, 3, 0, 0, n >> 21 & 127, n >> 14 & 127, n >> 7 & 127, n & 127]), ...f]); };
/* Zincirin c. saniyesinden len saniyelik parçayı çevrimdışı miksler. MP3 de video da bunu kullanır. */
async function mixdown(tl, c, len, onP = () => {}) {
  const c0 = Math.max(0, c - 3), o = new OfflineAudioContext(2, Math.ceil((c - c0 + len) * SR), SR), m = master(o); m.out.connect(o.destination);
  for (const e of tl) { if (e.start > c + len || e.end + 4 < c0) continue; const s = await prepare(e, onP); const l = MIX.deckAutos(e), sh = {}; for (const k in l) sh[k] = l[k].map(([t, v]) => [t - c0, v]); if (e.end > c0) makeDeck(o, m.inp, s.b, e.start - c0, 0, sh, 60 / e.plan.bpm); }
  for (const e of tl) if (e.type) { const spb = e.overlap ? e.plan.T[1] : 60 / tl[tl.indexOf(e) - 1].plan.endBpm, a = MIX.autos(e.type, tAt(e.plan.T, e.overlap * 4), spb); if (e.start - a.lead < c + len && e.start + tAt(e.plan.T, e.overlap * 4) + 3 > c0) for (const [n, t, g, d] of a.fx) for (const [nn, tt, gg, dd] of n === 'roll' ? rollHits(t, spb, 8, g) : [[n, t, g, d]]) { const at = e.start + tt - c0; if (at < c - c0 + len && at > -5) shot(o, m.inp, nn, at, gg * 0.9, dd); } }
  const r = await o.startRendering(), k = Math.round((c - c0) * SR); return [r.getChannelData(0).slice(k), r.getChannelData(1).slice(k)];
}
async function renderSet(tl, onP, stop) {
  await mpJob({ type: 'mp3start', kbps: 192 }); const total = tl[tl.length - 1].end + 2.5, CH = 30, out = [id3(st.dj ? st.dj + ' seti' : 'Kabin seti', st.dj || 'Kabin')];
  for (let c = 0; c < total; c += CH) { if (stop()) throw Error('iptal'); const len = Math.min(CH, total - c), [L, R] = await mixdown(tl, c, len, p => onP(Math.min(0.99, (c + len * 0.7 * p) / total))); out.push(await mpJob({ type: 'mp3', L, R })); onP(Math.min(0.99, (c + len) / total)); await new Promise(z => setTimeout(z)); }
  out.push(await mpJob({ type: 'mp3end' })); return new Blob(out, { type: 'audio/mpeg' });
}
const rollHits = (t0, spb, beats, g) => { const o = []; for (let q = 0; q < beats - 1;) { const f = q / beats; o.push(['snare', t0 + q * spb, g * (0.35 + 0.65 * f)]); q += f < 0.4 ? 1 : f < 0.7 ? 0.5 : 0.25; } return o; };
/* ---------- geçiş videosu: dikey, 20-30 saniye ---------- */
const VT = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const canVid = !!window.MediaRecorder && !!HTMLCanvasElement.prototype.captureStream && VT.some(m => MediaRecorder.isTypeSupported(m));
let KV = null;
const sesB = (L, R) => { const b = new AudioBuffer({ length: L.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(L, 0); b.copyToChannel(R, 1); return b; };
async function klip(id) {
  if (exporting) return toast('Önce MP3 bitsin.'); const tl = MIX.timeline(st.items, st.tracks, { keyMatch: st.keyMatch }), y = gecisYeri(tl, id); if (!y) return;
  return video({ y, ad: `${y.a.track.name} x ${y.n.track.name}`, len: y.c1 - y.c0, sahne, kapak: y.sw - y.c0 + 1 }, `${y.a.track.name}, ${y.n.track.name}`, 'Geçiş hazırlanıyor.', async (k, bar) => {
    k.pl = [y.a, y.n].map(e => plak(e, e === y.a ? '#ffe94a' : '#ff4a2e')); sahne(k, 0);
    let q = 0; for (const e of [y.a, y.n]) { await prepare(e, p => KV === k && bar((q + p) / 3)); q++; } k.s = await Promise.all([y.a, y.n].map(e => prepare(e))); if (KV !== k) return null;
    return mixdown(tl, y.c0, k.len);
  });
}
/* k: {ad, len, sahne(k, t), kapak}. sesi(k, çubuk) videonun sesini [L, R] olarak verir. */
async function video(o, baslik, bekle, sesi) {
  if (exporting) return toast('Önce MP3 bitsin.'); initCtx(); E.ctx.resume(); ++E.token; E.loading = false; E.paused = false; stopAll(); refresh(); if (REC) recStop(); const k = KV = { ...o, geri: document.activeElement };
  $('vd').hidden = false; document.body.classList.add('vdon'); $('vdV').hidden = $('vdSave').hidden = $('vdMp3').hidden = true; $('vdC').hidden = false; $('vdP').hidden = false; $('vdX').textContent = 'Vazgeç'; $('vdX').focus();
  $('vdT').textContent = baslik; const bar = q => { $('vdP').firstChild.style.width = q * 100 + '%'; }, yaz = m => { $('vdS').textContent = m; }; bar(0); yaz(bekle);
  try {
    if (document.fonts) await Promise.race([document.fonts.load('900 100px Archivo'), new Promise(z => setTimeout(z, 1500))]).catch(() => {});
    const ses = await sesi(k, bar); if (KV !== k || !ses) return; const [L, R] = ses, N = L.length, fi = SR * 0.02 | 0, fo = SR * 0.7 | 0; let tepe = 0.01; for (const c of [L, R]) for (let i = 0; i < N; i++) tepe = Math.max(tepe, Math.abs(c[i])); const kis = Math.min(1, 0.86 / tepe); for (const c of [L, R]) { for (let i = 0; i < N; i++) c[i] *= kis; for (let i = 0; i < fi; i++) c[i] *= i / fi; for (let i = 0; i < fo; i++) c[N - 1 - i] *= i / fo; } k.L = L; k.R = R;
    if (canVid) { yaz('Video çekiliyor. Bu ekran açık kalsın.'); k.blob = await cek(k, bar); if (KV !== k) return; const v = $('vdV'); v.src = k.url = URL.createObjectURL(k.blob); v.hidden = false; $('vdC').hidden = true; $('vdSave').hidden = false; yaz(`${Math.round(k.len)} saniyelik dikey video hazır.`); }
    else { bar(1); k.sahne(k, k.kapak); yaz('Bu tarayıcı video çekemiyor ama sesi hazır.'); }
    $('vdP').hidden = true; $('vdMp3').hidden = false; $('vdMp3').classList.toggle('hot', !canVid); $('vdX').textContent = 'Kapat'; $(canVid ? 'vdSave' : 'vdMp3').focus();
  } catch (e) { if (KV !== k) return; $('vdP').hidden = true; $('vdX').textContent = 'Kapat'; yaz(e.message === 'eksik' ? 'Bir şarkının dosyası bu cihazda yok.' : e.message === 'gizli' ? 'Ekran kapanınca çekim yarım kaldı. Kapat, tekrar dene.' : 'Olmadı. Kapat, tekrar dene.'); }
}
/* Ses hazır olduğu için çekim bir kez, gerçek zamanda çalıp kaydeder. */
function cek(k, bar) {
  return new Promise((ok, no) => {
    const mt = VT.find(m => MediaRecorder.isTypeSupported(m)), C = $('vdC'), dst = E.ctx.createMediaStreamDestination(), src = new AudioBufferSourceNode(E.ctx, { buffer: sesB(k.L, k.R) }), parts = [], vs = C.captureStream(30), son = [];
    const r = new MediaRecorder(new MediaStream([...vs.getVideoTracks(), ...dst.stream.getAudioTracks()]), { mimeType: mt, videoBitsPerSecond: 7e6, audioBitsPerSecond: 192000 });
    src.connect(dst); src.connect(E.vol); let bitti = false, t0 = 0, f = -1; const kapat = h => { if (bitti) return; bitti = true; k.dur = null; document.removeEventListener('visibilitychange', gz); try { src.stop(); } catch {} if (r.state !== 'inactive') r.stop(); if (h) no(Error(h)); };
    const gz = () => document.hidden && kapat('gizli'); document.addEventListener('visibilitychange', gz); k.dur = () => kapat('iptal');
    r.ondataavailable = e => e.data.size && parts.push(e.data); r.onerror = () => kapat('kayit'); r.onstop = () => { vs.getTracks().forEach(t => t.stop()); const b = new Blob(parts, { type: mt.split(';')[0] }); if (!b.size) no(Error('bos')); else ok(b); };
    const kare = () => { if (bitti) return; const t = E.ctx.currentTime - t0; if (t >= k.len + 0.05) return kapat(); requestAnimationFrame(kare); const n = Math.floor(Math.max(0, t) * 30); if (n !== f) { f = n; k.sahne(k, clamp(t, 0, k.len)); bar(clamp(t / k.len, 0, 1)); } };
    k.sahne(k, 0); r.start(1000); t0 = E.ctx.currentTime + 0.12; src.start(t0); requestAnimationFrame(kare);
  });
}
function klipKapat() { const k = KV; if (!k) return; KV = null; if (k.dur) k.dur(); $('vdV').pause(); $('vdV').removeAttribute('src'); if (k.url) URL.revokeObjectURL(k.url); $('vd').hidden = true; document.body.classList.remove('vdon'); refresh(); const g = k.geri && k.geri.id && $(k.geri.id); if (g) g.focus({ preventScroll: true }); }
$('vdX').onclick = klipKapat; $('vd').addEventListener('keydown', e => { if (e.key === 'Escape') klipKapat(); if (e.key === 'Tab') { const b = [...$('vd').querySelectorAll('button,video')].filter(x => !x.hidden), i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); } });
const klipAd = k => fname(k.ad);
$('vdSave').onclick = () => KV && KV.blob && saveFile(klipAd(KV) + (KV.blob.type.includes('mp4') ? '.mp4' : '.webm'), KV.blob).catch(() => {});
$('vdMp3').onclick = async () => { const k = KV, b = $('vdMp3'); if (!k || !k.L) return; b.disabled = true; try { if (!k.mp3) { await mpJob({ type: 'mp3start', kbps: 192 }); const o = [id3(klipAd(k), st.dj || 'Kabin'), await mpJob({ type: 'mp3', L: k.L.slice(), R: k.R.slice() }), await mpJob({ type: 'mp3end' })]; k.mp3 = new Blob(o, { type: 'audio/mpeg' }); } await saveFile(klipAd(k) + '.mp3', k.mp3); } catch {} b.disabled = false; };
/* Video karesi: 1080x1920. Kırmızı sahnede birinci plak, basların yer değiştirdiği anda sarı sahnede ikincisi. */
function plak(e, renk) { const c = document.createElement('canvas'); c.width = c.height = 920; const g = c.getContext('2d'), v = $('vinyl'); drawVinyl(e.track); g.drawImage(v, 0, 0); drawVinyl((E.cur ? E.cur.e : TL[0] || {}).track); g.fillStyle = renk; g.beginPath(); g.arc(460, 460, 158, 0, 7); g.fill(); g.fillStyle = INK; g.textAlign = 'center'; g.font = '900 40px Archivo, Arial, sans-serif'; g.fillText((st.dj || 'Kabin').slice(0, 14), 460, 405, 250); g.beginPath(); g.arc(460, 460, 13, 0, 7); g.fill(); g.font = '650 30px Archivo, Arial, sans-serif'; g.fillText(e.track.name.slice(0, 20), 460, 535, 240); return c; }
function satirla(g, t, en, px, enCok) { const kur = s => { g.font = `900 ${s}px Archivo, "Helvetica Neue", Arial, sans-serif`; const L = []; let l = ''; for (const w of t.split(' ')) { const d = l ? l + ' ' + w : w; if (l && g.measureText(d).width > en) { L.push(l); l = w; } else l = d; } L.push(l); return L; }; let s = px, L = kur(s); while (s > 54 && (L.length > enCok || L.some(x => g.measureText(x).width > en))) { s -= 6; L = kur(s); } return { L: L.slice(0, enCok), s }; }
function sahne(k, t) {
  const g = $('vdC').getContext('2d'), { a, n, c0, sw } = k.y, T = c0 + t, q = clamp((T - sw) / 0.5, 0, 1), e = 1 - Math.pow(1 - q, 3), yeni = T >= sw, X = 540, Y = 900, R = 350;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ff4a2e'; g.fillRect(0, 0, 1080, 1920); if (q > 0) { g.fillStyle = '#ffe94a'; g.beginPath(); g.arc(X, Y, 20 + e * 1240, 0, 7); g.fill(); }
  const vur = i => { const d = [a, n][i], s = k.s && k.s[i]; if (!s) return 0; const j = (T - d.start) * s.pps | 0; return j >= 0 && j < s.lo.length ? s.lo[j] / 255 : 0; };
  const gel = n.overlap ? clamp((T - n.start) / Math.max(0.1, sw - n.start), 0, 1) : 0, xs = [X - e * 1300, yeni ? X + (1 - e) * (900 - 230) : X + 1300 - gel * 630 + (n.overlap ? 0 : 200)];
  for (const i of [0, 1]) { if (xs[i] < -R - 40 || xs[i] > 1080 + R + 40) continue; const z = R * (1 + (yeni === (i === 1) ? vur(i) * 0.05 : 0)); g.save(); g.translate(xs[i], Y); g.fillStyle = 'rgba(27,9,6,.28)'; g.beginPath(); g.arc(-10, 18, z, 0, 7); g.fill(); g.rotate(reduced.matches ? 0 : t * 3.49); g.drawImage(k.pl[i], -z, -z, z * 2, z * 2); g.restore(); }
  const s = yeni ? n : a; g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '900 68px Archivo, "Helvetica Neue", Arial, sans-serif'; g.fillText(st.dj || 'Kabin', 78, 196, 900);
  const { L, s: px } = satirla(g, s.track.name, 920, 132, 2); g.font = `900 ${px}px Archivo, "Helvetica Neue", Arial, sans-serif`; L.forEach((x, i) => g.fillText(x, 76, 240 + px * (0.82 + i * 0.96), 930)); if (s.track.artist && !s.track.demo) { g.font = '600 48px Archivo, "Helvetica Neue", Arial, sans-serif'; g.fillText(s.track.artist, 80, 240 + px * (L.length * 0.96) + 46, 900); }
  g.fillStyle = INK; g.fillRect(0, 1296, 1080, 170); const pxs = 1080 / 6;
  if (k.s) [a, n].forEach((d, i) => { const z = k.s[i]; g.fillStyle = i ? '#ffe94a' : '#ff8a73'; for (let x = 0; x < 1080; x += 9) { const u = T + (x - 324) / pxs - d.start; if (u < 0 || u > d.plan.dur) continue; const j = u * z.pps | 0; let m = 0; for (let w = j; w < j + 4 && w < z.hi.length; w++) m = Math.max(m, z.hi[w], z.lo[w]); const h = 6 + m / 255 * (n.overlap && T + (x - 324) / pxs > n.start && T + (x - 324) / pxs < a.end ? 62 : 130), y0 = n.overlap && T + (x - 324) / pxs > n.start && T + (x - 324) / pxs < a.end ? (i ? 1423 : 1339) : 1381; g.fillRect(x, y0 - h / 2, 5, h); } });
  g.fillStyle = '#fff'; g.fillRect(321, 1296, 6, 170);
  if (!yeni) { const kalan = sw - T; g.fillStyle = INK; g.font = '750 50px Archivo, "Helvetica Neue", Arial, sans-serif'; g.fillText(kalan < 9 ? `${Math.ceil(kalan)} saniye sonra ${n.track.name}` : `Birazdan ${n.track.name}`, 80, 1546, 900); }
}
let ready = null;
$('export').onclick = async () => {
  if (exporting) { exporting.stop = true; return; } const b = $('export'), p = $('expT');
  if (ready) { try { await saveFile(fname('seti') + '.mp3', ready); } catch {} return; }
  const tl = MIX.timeline(st.items, st.tracks, { keyMatch: st.keyMatch }); if (!tl.length) return toast('Önce bir şarkı ekle.');
  if (E.cur && !E.paused) togglePlay(); exporting = { stop: false }; b.textContent = 'Durdur'; const t0 = performance.now();
  try { const blob = await renderSet(tl, q => { const s = (performance.now() - t0) / 1000; p.textContent = `Hazırlanıyor, %${Math.round(q * 100)}` + (q > 0.12 ? `. Yaklaşık ${mmss(s / q - s)} kaldı.` : ''); }, () => exporting.stop); ready = blob; p.textContent = `${mmss(tl[tl.length - 1].end)} uzunluğunda, ${(blob.size / 1048576).toFixed(1)} MB. Hazır.`; b.textContent = 'MP3 dosyasını indir'; }
  catch (e) { p.textContent = e.message === 'iptal' ? 'Durduruldu.' : 'Olmadı: ' + (e.message === 'eksik' ? 'bir şarkının dosyası bu cihazda yok.' : 'tekrar dene.'); b.textContent = 'Zinciri MP3 yap'; }
  exporting = null;
};
function dirty() { if (ready) { ready = null; $('export').textContent = 'Zinciri MP3 yap'; $('expT').textContent = 'Zincir değişti, yeni dosya hazırlayabilirsin.'; } }

/* ---------- set kurma ---------- */
const push = () => { hist.push(JSON.stringify(st.items)); if (hist.length > 40) hist.shift(); $('undo').disabled = false; };
$('undo').onclick = () => { const h = hist.pop(); if (!h) return; st.items = JSON.parse(h); if (E.cur && !st.items.some(i => i.id === E.cur.e.item.id)) stopAll(); $('undo').disabled = !hist.length; after(); };
const after = () => { dirty(); refresh(); save(); };
const usable = i => { const t = st.tracks[i.trackId]; return t && t.an && !t.missing && !t.err; };
/* Çalan ve sıradaki şarkı yerinde kalır, gerisi en rahat geçişlerin olduğu sıraya girer. */
function diz() {
  const cur = E.cur && E.cur.e.item.id, locked = st.items.filter(i => i.id === cur || E.nxt && i.id === E.nxt.e.item.id), k = locked.length ? st.items.indexOf(locked[locked.length - 1]) : -1, done = st.items.slice(0, k + 1), rest = st.items.slice(k + 1);
  st.items = [...done, ...sirala(rest.filter(usable)), ...rest.filter(i => !usable(i))];
}
$('build').onclick = () => { if (st.items.filter(usable).length < 2) return toast('Bağlamak için en az iki şarkı gerekir.'); push(); st.pack = ''; diz(); after(); toast('Dizildi. En rahat geçişler bu sırada.'); };
for (const [k, n] of Object.entries(LENS)) $('len').append(el('option', { value: k, textContent: n }));
$('len').onchange = e => { push(); st.len = e.target.value; for (const i of st.items) i.len = st.len; after(); };
$('dj').addEventListener('input', e => { st.dj = e.target.value.trim(); paintLabel(); save(); });

/* ---------- çizim ---------- */
const colorOf = t => { const k = Object.keys(st.tracks).indexOf(t.id); return COL[(k < 0 ? 0 : k) % COL.length]; };
function fixedMap() { const m = {}; for (const d of [E.cur, E.nxt]) if (d) m[d.e.item.id] = { plan: d.e.plan, type: d.e.type, overlap: d.e.overlap, semiShift: d.e.semiShift }; return m; }
function refresh() { TL = MIX.timeline(st.items, st.tracks, { keyMatch: st.keyMatch, fixed: E.cur ? fixedMap() : null }); const k = TL.findIndex(x => E.cur && x.item.id === E.cur.e.item.id); E.idx = k; renderList(); paintPack(); paintLine(); paintBar(); paintNow(); M.listele(); BR.boya(); }
function renderList() {
  const L = $('list'), foc = document.activeElement && document.activeElement.id, byId = Object.fromEntries(TL.map(e => [e.item.id, e])); L.replaceChildren();
  st.items.forEach((it, idx) => {
    const t = st.tracks[it.trackId], e = byId[it.id], live = E.cur && E.cur.e.item.id === it.id, lock = live || E.nxt && E.nxt.e.item.id === it.id, c = colorOf(t), ok = t.an && !t.missing;
    const row = el('li', { className: 'it' + (live ? ' live' : ''), 'data-i': idx, 'data-t': t.id });
    const grab = el('button', { className: 'grab', type: 'button', id: 'g-' + it.id, 'aria-label': `${t.name}: sürükle ya da yukarı aşağı oklarla taşı` }); grab.innerHTML = '<svg viewBox="0 0 18 24"><path d="M2 4h14v3H2zM2 10.5h14v3H2zM2 17h14v3H2z"/></svg>'; grab.addEventListener('pointerdown', x => dragStart(x, row, idx)); grab.addEventListener('keydown', x => { const d = x.key === 'ArrowUp' ? -1 : x.key === 'ArrowDown' ? 1 : 0; if (d) { x.preventDefault(); move(idx, idx + d); } });
    const sub = t.err ? el('span', { className: 'bad', textContent: t.err }) : t.busy ? el('span', {}, 'Tempo, ton ve nakarat bulunuyor', el('div', { className: 'prog' }, el('i', { style: `width:${t.busy * 100}%` }))) : t.missing ? el('span', { className: 'bad', textContent: 'Dosyası bu cihazda yok. Aynı dosyayı buraya da ekle.' }) : el('span', { textContent: `${e ? Math.round(e.plan.bpm) : Math.round(t.an.bpm)} BPM, ${keyName(e ? e.plan.key : t.an.key, t.an.mode)}${it.style === 'orijinal' ? '' : ', ' + STYLES[it.style].name}` });
    const go = el('button', { className: 'go', type: 'button', id: 'p-' + it.id, 'aria-label': `${t.name}: buradan çal`, style: `--c:${c}`, disabled: !e, on: { click: () => playFrom(TL.findIndex(x => x.item.id === it.id)) } }); go.innerHTML = live && !E.paused ? '<svg viewBox="0 0 24 24"><path d="M4 10h4v10H4zM10 4h4v16h-4zM16 8h4v12h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M6 3.5v17l15-8.5z"/></svg>';
    const on = openRow === it.id, sil = el('button', { type: 'button', id: 'x-' + it.id, textContent: 'Çıkar', 'aria-label': `${t.name}: zincirden çıkar`, disabled: !!lock, on: { click: () => { push(); st.items.splice(idx, 1); after(); } } });
    row.append(grab, el('div', { className: 'nm' }, el('b', { textContent: t.artist && !t.demo ? `${t.artist} - ${t.name}` : t.name }), sub), go);
    if (ok) { row.append(peaks(t, e), el('button', { type: 'button', className: 'ay', id: 'a-' + it.id, textContent: on ? 'Kapat' : 'Ayar', 'aria-label': `${t.name}: ayar`, 'aria-expanded': String(on), on: { click: () => { openRow = on ? null : it.id; renderList(); } } })); if (on) row.append(tune(it, t, lock, sil)); } else row.append(el('div', { className: 'x' }, sil));
    L.append(row); if (e && e.next) L.append(jointRow(it, e, e.next));
  });
  $('sampleNote').hidden = !st.items.some(i => st.tracks[i.trackId].demo); $('sum').textContent = TL.length ? `${TL.length} şarkı, ${mmss(TL[TL.length - 1].end)}` : 'Boş'; $('len').value = st.len; if (foc) { const f = $(foc); if (f && L.contains(f)) f.focus({ preventScroll: true }); } paintArk();
}
/* İki şarkının arası: ne kadar uyuyor, dinle, videosunu yap, geçişi değiştir. */
const kod = p => { const c = camelot(p.key, p.mode); return c.n + c.l; };
const halka = (e, n) => BAGLA.uyum({ b: Math.round(e.plan.bpm), k: kod(e.plan) }, { b: Math.round(n.plan.bpm), k: kod(n.plan) });
function jointRow(it, e, n) {
  const u = halka(e, n), lock = !!(E.nxt && E.nxt.e.item.id === n.item.id), A = e.track.name, B = n.track.name;
  const s = el('select', { id: 't-' + it.id, 'aria-label': `${A} şarkısından ${B} şarkısına geçiş`, disabled: lock, on: { change: x => { push(); it.tr = x.target.value; after(); } } }, ...Object.entries(TRANS).map(([k, v]) => el('option', { value: k, textContent: k === 'auto' ? `Oto: ${TRANS[n.type].name}` : v.name }))); s.value = it.tr || 'auto';
  return el('li', { className: 'jc' + (u.puan > 2 ? ' hard' : ''), style: `--a:${colorOf(e.track)};--b:${colorOf(n.track)}` }, el('p', {}, el('b', { textContent: BAGLA.karar(u) }), ' ', el('span', { textContent: n.note || joinTxt(u) })), s,
    el('div', { className: 'row' }, el('button', { type: 'button', className: 'jl', id: 'd-' + it.id, textContent: 'Geçişi dinle', 'aria-label': `${A} şarkısından ${B} şarkısına geçişi dinle`, on: { click: () => dinle(n.item.id) } }), el('button', { type: 'button', id: 'v-' + it.id, textContent: canVid ? 'Videosunu yap' : 'Sesini kaydet', 'aria-label': `${A} ve ${B} geçişinin ${canVid ? 'videosunu yap' : 'sesini kaydet'}`, on: { click: () => klip(n.item.id) } })));
}
/* Son şarkının arkasına katalogdan üç öneri. */
function paintArk() {
  const e = TL[TL.length - 1]; $('ark').hidden = !e; if (!e) return; const var_ = new Set(TL.map(x => BAGLA.duz(x.track.name.replace(/\(.*?\)/g, ''))));
  const R = BAGLA.sonra(KL.filter(s => s.b && s.k && !var_.has(s.s)), { b: Math.round(e.plan.bpm), k: kod(e.plan), s: '' }, 3); $('arkT').textContent = `${e.track.name} arkasına ne gider?`;
  $('arkL').replaceChildren(...R.map(({ x, u }) => el('li', { className: 'vr' }, el('div', { className: 'bk' }, el('b', { textContent: String(x.b) }), el('span', { textContent: x.k })), el('div', { className: 'nm' }, el('b', { textContent: x.t }), el('span', { textContent: x.a + (x.r ? ', ' + x.r : '') }), el('span', { textContent: `${BAGLA.karar(u)}. ${joinTxt(u)}` })), el('div', { className: 'vb' }, listeAl(x), listen(x)))));
}
function tune(it, t, lock, sil) {
  const f = (txt, fn) => el('button', { type: 'button', textContent: txt, disabled: !!lock, on: { click: () => { fn(); after(); if (!t.demo) saveTrack(t); } } });
  const sec = (id, ad, O, v, fn) => { const s = el('select', { id, disabled: !!lock, on: { change: x => { push(); fn(x.target.value); after(); } } }, ...O.map(([k, n]) => el('option', { value: k, textContent: n }))); s.value = v; return el('label', {}, ad, s); };
  return el('div', { className: 'x' }, sec('u-' + it.id, 'Ne kadar çalsın', Object.entries(LENS), it.len, v => { it.len = v; }), sec('s-' + it.id, 'Altına ritim koy', Object.entries(STYLES).map(([k, s]) => [k, k === 'orijinal' ? 'Yok, şarkı olduğu gibi' : s.name]), it.style, v => { it.style = v; it.seed = Math.random() * 1e5 | 0; }),
    el('p', { textContent: `Ritim kaymış gibi geliyorsa düzelt. Şu an ${t.an.bpm.toFixed(1)} BPM.` }), f('Vuruşu kaydır', () => { t.an.down = (t.an.down + 1) % 4; t.rev = (t.rev || 0) + 1; }), f('Tempo ×2', () => scaleT(t, 2)), f('Tempo ÷2', () => scaleT(t, 0.5)), sil);
}
function scaleT(t, f) { const a = t.an; if (a.bpm * f > 210 || a.bpm * f < 45) return toast('Bu tempo olamaz.'); const v = DSP.view(a, f); a.beats = v.bs.map(x => +x.toFixed(4)); a.e = v.e; a.low12 = v.lw; a.down = v.dn; a.bpm *= f; t.rev = (t.rev || 0) + 1; }
function peaks(t, e) { const p = t.an.peaks, n = p.length, d = t.an.dur, s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `0 0 ${n} 34`); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'pk'); s.setAttribute('aria-hidden', 'true'); const on = new Uint8Array(n); if (e) { const v = DSP.view(t.an, e.plan.f); for (const b of e.plan.blocks) { const a = v.bs[v.dn + b.s * 4] / d * n, z = (v.bs[Math.min(v.bs.length - 1, v.dn + (b.s + b.bars) * 4)]) / d * n, k = b.k === 'drop' ? 2 : 1; for (let i = Math.max(0, a | 0); i < z && i < n; i++) on[i] = Math.max(on[i], k); } } const path = [[], [], []]; for (let i = 0; i < n; i++) { const h = 1.5 + p[i] / 99 * 15; path[on[i]].push(`M${i + .5} ${17 - h}V${17 + h}`); } path.forEach((q, k) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'path'); l.setAttribute('d', q.join('')); l.setAttribute('stroke', k === 2 ? '#ff4a2e' : 'currentColor'); l.setAttribute('stroke-width', '.72'); if (!k) l.setAttribute('opacity', '.22'); s.append(l); }); return s; }
function move(a, b) { if (b < 0 || b >= st.items.length || a === b) return; push(); const id = st.items[a].id; st.items.splice(b, 0, st.items.splice(a, 1)[0]); if (E.nxt && now() < E.nxt.at - 1 && nextChanged()) { killDeck(E.nxt); E.nxt = null; const c = E.cur, t = now(); for (const k in c.P) { c.P[k].cancelScheduledValues(t); c.P[k].setTargetAtTime(BASE[k], t, 0.05); } } after(); const g = $('g-' + id); if (g) g.focus({ preventScroll: true }); }
const nextChanged = () => { const i = st.items.findIndex(x => x.id === E.cur.e.item.id); return !st.items[i + 1] || st.items[i + 1].id !== E.nxt.e.item.id; };
function dragStart(ev, row, idx) {
  if (ev.button) return; ev.preventDefault(); const rows = [...$('list').querySelectorAll('.it')], mid = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; }), y0 = ev.clientY, sc = $('list').closest('.set'), g = ev.currentTarget; let to = idx, moved = false; try { g.setPointerCapture(ev.pointerId); } catch {}
  const mv = e => { const dy = e.clientY - y0; if (!moved && Math.abs(dy) < 5) return; moved = true; row.classList.add('drag'); row.style.transform = `translateY(${dy}px)`; const y = mid[idx] + dy; to = 0; mid.forEach((m, i) => { if (i !== idx && y > m) to++; }); };
  const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); row.classList.remove('drag'); row.style.transform = ''; if (moved && to !== idx) move(idx, to); }; g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
}
const setPos = () => { const c = E.cur; if (!c) return 0; const e = TL.find(x => x.item.id === c.e.item.id); return (e ? e.start : 0) + clamp(now() - c.at, 0, c.e.plan.dur); };
function paintLine() { const L = $('line'), tot = TL.length ? TL[TL.length - 1].end : 1; L.replaceChildren(...TL.map(e => el('i', { style: `left:${e.start / tot * 100}%;width:${(e.end - e.start) / tot * 100}%;--c:${colorOf(e.track) === '#ffffff' ? '#d9c7c0' : colorOf(e.track)}`, title: e.track.name })), el('u', { id: 'cursor' })); }
$('line').addEventListener('click', e => { if (!TL.length) return; const b = $('line').getBoundingClientRect(); seek((e.clientX - b.left) / b.width * TL[TL.length - 1].end); });
$('line').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0; if (d && TL.length) { e.preventDefault(); seek(setPos() + d); } });
function seek(t) { let k = 0; TL.forEach((e, i) => { if (t >= e.start + (e.overlap ? tAt(e.plan.T, e.overlap * 2) : 0)) k = i; }); const e = TL[k], off = clamp(t - e.start, 0, e.plan.dur - 2); playFrom(k, e.plan.T[Math.round(beatAt(e.plan.T, off) / 4) * 4] || 0); }
const paintState = s => { $('state').textContent = s; };
function paintBar() { $('mRec').setAttribute('aria-pressed', String(!!REC)); if (!REC) $('mRec').textContent = 'Kaydet'; const on = playing(); $('playT').textContent = E.loading ? 'Bekle' : on ? 'Durdur' : E.cur ? 'Devam' : 'Çal'; $('playI').setAttribute('d', on ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3.5v17l15-8.5z'); $('rec').setAttribute('aria-pressed', String(!!REC)); $('rec').setAttribute('aria-label', REC ? 'Canlı kaydı bitir' : 'Canlı çalışını kaydet'); if (!REC) $('recT').textContent = 'Kaydet'; if (!E.loading) paintState(E.paused ? 'Durduruldu' : E.cur ? (E.nxt && now() >= E.nxt.at ? 'Geçiş' : 'Çalıyor') : 'Hazır'); }
function paintNow() { const e = E.cur ? E.cur.e : E.loading ? TL.find(x => x.item.id === E.want) : TL[0]; const h = $('title'), t = e ? e.track.name : 'Şarkı ekle, başlayalım'; if (h.textContent !== t) h.textContent = t; $('meta').textContent = e ? `${e.track.artist && !e.track.demo ? e.track.artist + ', ' : ''}${Math.round(e.plan.bpm)} BPM` : ''; paintNext(); if (vin !== (e ? e.track.id : '')) { vin = e ? e.track.id : ''; drawVinyl(e && e.track); } paintLabel(); }
function paintNext() { const n = E.cur ? nextEntry() || E.nxt && E.nxt.e : TL[1]; let s = ''; if (n) { if (E.cur) { const T0 = E.nxt ? E.nxt.at : deckTime(E.cur, (E.cur.e.plan.bars - n.overlap) * 4), d = T0 - now(); s = d > 0 ? `${mmss(d)} sonra ${n.track.name}` : ''; } else s = `Sonra ${n.track.name}`; } else if (E.cur) s = 'Son şarkı'; if ($('next').textContent !== s) $('next').textContent = s; }
let vin = null;
function paintLabel() { const e = E.cur ? E.cur.e : TL[0]; $('lbDj').textContent = st.dj || 'Kabin'; $('lbT').textContent = e ? e.track.name : ''; $('label').style.setProperty('--lb', e ? colorOf(e.track) : COL[0]); }
function drawVinyl(t) { const c = $('vinyl'), g = c.getContext('2d'), R = 460; g.clearRect(0, 0, 920, 920); g.fillStyle = '#140705'; g.beginPath(); g.arc(R, R, 459, 0, 7); g.fill(); const p = t && t.an ? t.an.peaks : null; for (let r = 446; r > 172; r -= 2.6) { const q = (446 - r) / 274, v = p ? p[Math.min(p.length - 1, q * p.length | 0)] / 99 : 0.4; g.strokeStyle = `rgba(255,${Math.round(205 - v * 60)},${Math.round(190 - v * 90)},${0.05 + v * v * 0.3})`; g.lineWidth = 1.3; g.beginPath(); g.arc(R, R, r, 0, 7); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; for (const r of [456, 168]) { g.beginPath(); g.arc(R, R, r, 0, 7); g.stroke(); } }
const W = $('wave'), wg = W.getContext('2d'); let ang = 0, lastT = 0, slow = 0;
function drawWave() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = W.clientWidth, h = W.clientHeight; if (!w) return; if (W.width !== Math.round(w * dpr)) { W.width = Math.round(w * dpr); W.height = Math.round(h * dpr); } wg.setTransform(dpr, 0, 0, dpr, 0, 0); wg.fillStyle = INK; wg.fillRect(0, 0, w, h);
  const span = w < 500 ? 7 : 11, pre = span * 0.3, px = w / span, t = now(), x0 = w * 0.3;
  if (E.cur) {
    const list = [...E.decks].sort((a, b) => a.at - b.at), two = list.some(d => d !== E.cur && d.from < t + span - pre && d.end > t - pre);
    list.forEach(d => { const same = d === E.cur, lane = two ? (list.indexOf(d) % 2 === list.indexOf(E.cur) % 2 ? 0 : 1) : 0, H = two ? h / 2 : h, mid = lane * H + H / 2, s = d.s, col = colorOf(d.e.track), T = d.e.plan.T;
      const b0 = Math.max(0, Math.ceil(beatAt(T, t - pre - d.at))); for (let b = b0; b < T.length; b++) { const x = x0 + (d.at + T[b] - t) * px; if (x > w) break; if (d.at + T[b] > d.end + 0.05 || d.at + T[b] < d.from - 0.05) continue; wg.fillStyle = b % 16 === 0 ? col : b % 4 === 0 ? 'rgba(255,243,238,.6)' : 'rgba(255,243,238,.2)'; wg.fillRect(x, lane * H + 3, b % 16 === 0 ? 3 : 1.4, H - 6); }
      for (let x = 0; x < w; x += 3) { const q = t + (x - x0) / px; if (q < d.from || q > d.end) continue; const i = (q - d.at) * s.pps | 0; if (i < 0 || i >= s.lo.length) continue; const m = Math.max(1, 3 / px * s.pps | 0); let lo = 0, hi = 0; for (let j = i; j < i + m; j++) { if (s.lo[j] > lo) lo = s.lo[j]; if (s.hi[j] > hi) hi = s.hi[j]; } const A = H * 0.42, a = lo / 255 * A, b = hi / 255 * A; wg.fillStyle = '#ff4a2e'; wg.fillRect(x, mid - a, 2, a * 2); wg.fillStyle = col; wg.fillRect(x, mid - b * 0.8, 2, b * 1.6); } });
  } else { const e = TL[0]; if (e) { const p = e.track.an.peaks, col = colorOf(e.track); for (let x = 0; x < w; x += 3) { const v = p[x / w * p.length | 0] / 99 * h * 0.36; wg.fillStyle = col; wg.fillRect(x, h / 2 - v, 2, v * 2 + 1); } } }
  if (E.cur) { wg.fillStyle = '#fff'; wg.fillRect(x0 - 1.5, 0, 3, h); }
}
function frame(ts) {
  requestAnimationFrame(frame); if (M.acik) { if (REC && slow-- < 0) { slow = 12; $('mRec').textContent = 'Bitir ' + mmss(now() - REC.t); } return M.kare(); } const dt = Math.min(0.1, (ts - lastT) / 1000); lastT = ts; const on = playing(); if (on || slow <= 0) drawWave(); if (on && !reduced.matches) { ang = (ang + dt * 200) % 360; $('disc').style.transform = `rotate(${ang}deg)`; }
  if (--slow < 0) { slow = 12; const c = E.cur, q = c ? clamp((now() - c.at) / c.e.plan.dur, 0, 1) : 0; $('arm').style.transform = `rotate(${c ? -1 + q * 22 : -9}deg)`; const tot = TL.length ? TL[TL.length - 1].end : 1, pc = setPos() / tot * 100, u = $('cursor'); if (u) u.style.left = pc + '%'; $('line').setAttribute('aria-valuenow', Math.round(pc)); if (c) { paintNext(); if (REC) $('recT').textContent = mmss(now() - REC.t); const pad = $('pads').children[0].lastChild.firstChild, w = E.dropping > now() ? (E.dropFrom > now() ? 'geliyor' : String(Math.max(1, Math.ceil((E.dropping - now()) / spbNow())))) : 'dokun'; if (pad.data !== w) pad.data = w; if (!E.loading) paintState(E.paused ? 'Durduruldu' : E.decks.some(d => d !== c && d !== E.nxt && d.end > now()) || E.nxt && now() >= E.nxt.at ? 'Geçiş yapılıyor' : 'Çalıyor'); } }
}

/* ---------- hazır setler ve şarkı kataloğu ---------- */
/* YouTube oynatıcısı yalnızca gerçek web adresinde açılır; claude.ai sayfasında ve dosyadan açılan sürümde yoktur. */
var YTHAZ = !window.claude && /^https?:$/.test(location.protocol), YTVAR = YTHAZ, ytOpen = null, ytPk = '', ytS = null, ytD = 0;
const ytIds = s => { const c = st.yt[keyOf(s)]; return c && c.v ? [c.v] : s.v.map(x => x[0]); };
const ytId = u => { u = u.trim(); const m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#\s]*&)?v=))([\w-]{11})(?![\w-])/.exec(u); return m ? m[1] : YID.test(u) ? u : ''; };
const KL = KATALOG.sarkilar, keyOf = s => s.y ? 'yt:' + s.y : BAGLA.duz(s.a + ' ' + s.t + ' ' + s.r), own = {}, byKey = Object.fromEntries(KL.map(s => [keyOf(s), s])), PK = KATALOG.setler;
const BD = KATALOG.bedava, bdOf = s => BD.find(x => x.yol !== 'pc' && BAGLA.duz(x.t.replace(/\(.*?\)/g, '')) === s.s);
const slots = id => id === 'bedava' ? BD : id === 'benim' ? st.mine.map(k => k.startsWith('yt:') && YID.test(k.slice(3)) ? ownSong(k) : byKey[k]).filter(Boolean) : ((PK.find(p => p.id === id) || { l: [] }).l.map(i => KL[i]));
const ownSong = k => { const o = own[k] ||= { y: k.slice(3), a: '', r: '', b: 0, k: '', v: [[k.slice(3), '']] }; o.t = st.yt[k] && st.yt[k].t || 'YouTube şarkısı'; return o; };
const trackFor = (s, used) => s.y ? undefined : Object.values(st.tracks).find(t => !t.demo && !t.err && !(used && used.has(t.id)) && BAGLA.tani(`${t.artist} ${t.name}`, [s]));
const listen = s => YTVAR && ytIds(s).length ? el('button', { type: 'button', className: 'ln', textContent: 'Dinle', 'aria-label': `${s.t}: YouTube'dan dinle`, on: { click: () => ytStart([s], 0, '') } }) : ytAra(s, "YouTube'da dinle");
const ytAra = (s, m) => el('a', { className: 'yt', href: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${s.a} ${s.t} ${s.r}`), target: '_blank', rel: 'noopener', textContent: m, 'aria-label': `${s.t}: ${m}` });
const joinTxt = u => `${u.ne[0].toLocaleUpperCase('tr') + u.ne.slice(1)}${u.fark == null ? '' : ', ' + (u.fark ? (u.fark > 0 ? '+' : '−') + Math.abs(u.fark) + ' BPM' : 'aynı tempo')}`;
const listeAl = s => { const v = st.mine.includes(keyOf(s)); return el('button', { type: 'button', textContent: v ? 'Listende' : 'Listeme al', disabled: v, 'aria-label': `${s.t}, ${s.r}: listeme al`, on: { click: () => addMine(s) } }); };
let tab = 'set', pk = 'meltem', open = null, lim = 40;
const TABS = ['set', 'hazir'];
function showTab(t) { tab = t; for (const k of TABS) { $('p-' + k).hidden = k !== t; const b = $('tb-' + k); b.setAttribute('aria-selected', String(k === t)); b.tabIndex = k === t ? 0 : -1; } if (t === 'hazir') paintPack(); }
for (const k of TABS) $('tb-' + k).onclick = () => showTab(k);
$('tabs').addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; const n = tab === 'set' ? 'hazir' : 'set'; showTab(n); $('tb-' + n).focus(); });
for (const p of [...PK, { id: 'bedava', ad: 'Bedava indir' }, { id: 'benim', ad: 'Listem' }, { id: 'hepsi', ad: 'Bütün şarkılar' }]) $('packs').append(el('button', { type: 'button', role: 'radio', textContent: p.ad, 'data-v': p.id, on: { click: () => { pk = p.id; $('q').value = ''; paintPack(); } } }));
/* Zincirin dosyası olan şarkılarını sırasıyla bağlar. */
function packBuild(id, added) {
  const used = new Set(), keep = E.cur ? st.items.slice(0, 1 + st.items.findIndex(i => i.id === (E.nxt || E.cur).e.item.id)) : []; keep.forEach(i => used.add(i.trackId)); const out = [];
  for (const s of slots(id)) { const t = trackFor(s, used); if (!t) continue; ekle(t); }
  if (id === 'bedava') { for (const t of Object.values(st.tracks)) if (t.bd && !t.err && !t.missing && !used.has(t.id)) ekle(t); const S = sirala(out); out.splice(0, out.length, ...S); }
  function ekle(t) { used.add(t.id); const old = st.items.find(i => i.trackId === t.id); out.push(old || { id: uid(), trackId: t.id, style: 'orijinal', len: st.len, tr: 'auto' }); }
  if (!out.length && !keep.length) { toast('Bu zincirden henüz dosyan yok. Önce şarkıları ekle.'); return false; }
  if (!added) push(); st.pack = id; st.items = [...keep, ...out, ...(added ? st.items.filter(i => !used.has(i.trackId) && !st.tracks[i.trackId].demo) : [])]; after(); return true;
}
/* Dosyalar eklenince ölçülen tempo ve ton belli: sırayı onlara göre kur. */
function sirala(o) { const ok = o.filter(x => st.tracks[x.trackId].an), H = ok.map((x, i) => { const t = st.tracks[x.trackId], g = DSP.target(t.an, x.style), c = camelot(t.an.key, t.an.mode); return { i, b: g.bpm, k: c.n + c.l, a: t.artist, t: t.name, r: '', x }; }); if (ok.length < 3 || ok.length > 40) return [...ok.sort((a, b) => DSP.target(st.tracks[a.trackId].an, a.style).bpm - DSP.target(st.tracks[b.trackId].an, b.style).bpm), ...o.filter(x => !ok.includes(x))]; return [...BAGLA.diz(H, { hepsi: true, en: 160 }).map(h => h.x), ...o.filter(x => !ok.includes(x))]; }
$('pkGo').onclick = () => { if (packBuild(pk)) { showTab('set'); toast('Zincir kuruldu. Çal, gerisi Kabin’de.'); } };
$('bdGit').onclick = () => { pk = 'bedava'; showTab('hazir'); $('tb-hazir').focus({ preventScroll: true }); $('tabs').scrollIntoView({ block: 'start' }); };
$('pkAdd').onclick = () => { st.pack = pk; save(); $('file').click(); bdAdd = pk === 'bedava'; };
let bdAdd = false; $('drop').addEventListener('click', () => { bdAdd = false; });
function paintPack() {
  if (tab !== 'hazir') return; const ara = pk === 'hepsi' || !!$('q').value.trim(); $('hz').hidden = ara; $('ar').hidden = !ara; for (const b of $('packs').children) b.setAttribute('aria-checked', String(b.dataset.v === (ara ? 'hepsi' : pk))); if (ara) { $('pkSrc').hidden = false; return paintKat(); } const p = PK.find(x => x.id === pk), S = slots(pk), have = S.map(s => trackFor(s)), n = have.filter(Boolean).length;
  const bd = pk === 'bedava'; $('bdy').hidden = !bd; $('pkL').hidden = bd; $('pkSrc').hidden = bd; if (bd) return paintBedava(S, have);
  $('pkAdd').textContent = 'Dosyalarını ekle'; $('pkT').textContent = p ? p.ad : 'Listem'; $('pkN').textContent = p ? p.ne : S.length && S.every(s => s.y) ? `${S.length} şarkı, eklediğin sırayla.` : S.length ? `${S.length} şarkı. En akıcı sıraya Kabin diziyor.` : 'Beğendiğin şarkıları Listeme al ile topla. Kabin en akıcı sıraya dizer.';
  $('pkGo').parentNode.hidden = !S.length; $('pkGo').disabled = !n; $('pkGo').hidden = !n; $('pkAdd').classList.toggle('hot', !n); $('pkYt').hidden = !YTVAR || !S.some(s => ytIds(s).length); $('ylk').hidden = !YTVAR || !!p; $('pkS').hidden = !S.length;
  $('pkS').textContent = n ? `${S.length} şarkının ${n} tanesi hazır.` : 'Beğendiğin şarkıların dosyasını ekle, Kabin adından tanıyıp birbirine bağlar.' + (YTVAR ? ' YouTube sadece dinlemek için: araya reklam girebilir, geçiş yapılamaz.' : YTHAZ ? ' Spotify bağlıyken YouTube burada çalmaz, şarkılar YouTube’da açılır.' : '');
  const L = $('pkL'); L.replaceChildren(); S.forEach((s, i) => {
    if (i && s.b && S[i - 1].b) { const u = BAGLA.uyum(S[i - 1], s); L.append(el('li', { className: 'jn' + (u.puan > 2 ? ' hard' : '') }, el('b', { textContent: BAGLA.karar(u) }), ' ' + joinTxt(u))); } else if (i) L.append(el('li', { className: 'jn', textContent: 'Temposunu dosyandan ölçerim' }));
    const t = have[i], now = Y.acik && Y.simdi === s; L.append(el('li', { className: 'sg' + (t || now ? ' ok' : '') + (now ? ' cal' : '') }, el('span', { className: 'no', textContent: String(i + 1) }), el('div', { className: 'nm' }, el('b', { textContent: s.t }), el('span', { textContent: s.a + (s.r ? `, ${s.r}` : '') }), el('div', { className: 'lk' }, t ? el('em', { textContent: t.busy ? 'Dosyan ekleniyor' : 'Dosyan hazır' }) : null, !t && bdOf(s) ? al(bdOf(s), 'Bedava remixini indir') : null, ...(YTVAR ? ytRow(s, i, now) : [listen(s)]), p ? null : el('button', { type: 'button', className: 'ln', textContent: 'Çıkar', 'aria-label': `${s.t}: listeden çıkar`, on: { click: () => { st.mine = st.mine.filter(k => k !== keyOf(s)); sortMine(); } } })), YTVAR && ytOpen === keyOf(s) ? ytForm(s) : null), s.b ? el('div', { className: 'bk' }, el('b', { textContent: String(s.b) }), el('span', { textContent: s.k })) : el('span')));
  });
}
/* DJ'lerin kendi sayfasında bedava verdiği remixler. Kabin dosyayı çekmez, sayfayı açar; indiren kullanıcıdır. */
const YOL = { site: ['DJ’in sitesinden', 'Hepsi Timur Renkus’tan, tempoları birbirine yakın. İlk zincirin için buradan başla.'], kapi: ['Hypeddit ve benzeri sayfalardan', 'Dosyayı vermeden önce DJ’i takip etmeni isteyebilir.'], pc: ['Bilgisayardan', 'SoundCloud telefondan dosya indirtmiyor. Bilgisayara geçince al.'] };
const al = (s, m) => el('a', { className: m ? 'yt' : 'al', href: s.d, target: '_blank', rel: 'noopener', textContent: m || (s.yol === 'pc' ? 'Sayfası' : 'İndir'), 'aria-label': `${s.t}, ${s.r}: ${s.yol === 'pc' ? 'sayfasını aç' : 'indir'}` });
function paintBedava(S, have) {
  const n = new Set([...have.filter(Boolean), ...Object.values(st.tracks).filter(t => t.bd && !t.err && !t.missing)].map(t => t.id)).size;
  $('pkT').textContent = 'Bedava remixler'; $('pkN').textContent = 'DJ’lerin kendi sayfalarında bedava verdiği remixler. İndir, ekle, Kabin bağlasın.'; $('pkS').hidden = !n; $('pkS').textContent = `${n} şarkın hazır.`;
  $('pkYt').hidden = $('ylk').hidden = true; $('pkGo').parentNode.hidden = false; $('pkGo').hidden = !n; $('pkGo').disabled = false; $('pkAdd').textContent = n ? 'Yeni indirdiklerimi ekle' : 'İndirdiklerimi ekle'; $('pkAdd').classList.toggle('hot', !n);
  $('bdL').replaceChildren(...Object.entries(YOL).flatMap(([y, [h, m]]) => [el('h3', { textContent: h }), el('p', { className: 'note', textContent: m }), el('ul', {}, ...S.map((s, i) => s.yol !== y ? null : el('li', { className: 'bd' + (have[i] ? ' ok' : '') }, el('div', { className: 'nm' }, el('b', { textContent: s.t }), el('span', { textContent: `${s.a}, ${s.r}` }), el('span', { textContent: [s.b ? s.b + ' BPM' : '', s.mb ? s.mb + ' MB' : ''].filter(Boolean).join(', ') })), have[i] ? el('em', { textContent: have[i].busy ? 'Ekleniyor' : 'Hazır' }) : al(s))))]));
}
function sortMine() { const S = slots('benim'), K = S.filter(s => s.b); st.mine = [...(K.length ? BAGLA.diz(K, { hepsi: true, en: 160 }) : []), ...S.filter(s => !s.b)].map(keyOf); save(); if (Y.on && ytPk === 'benim') Y.sira(slots('benim')); paintPack(); }
function addMine(s) { const k = keyOf(s); if (st.mine.includes(k)) return toast('Bu şarkı zaten listende.'); if (st.mine.length >= 30) return toast('Listen dolu, en çok 30 şarkı olur.'); st.mine.push(k); sortMine(); paintArk(); toast(`${s.t} listene eklendi. Listende ${st.mine.length} şarkı var.`); }
/* ---------- YouTube'dan arka arkaya çalma ---------- */
function ytRow(s, i, now) {
  const id = ytIds(s), v = id.find(x => !Y.bozuk(x)) || id[0], k = keyOf(s), n = st.yt[k] && st.yt[k].v ? 'Senin seçtiğin video' : (s.v.find(x => x[0] === v) || [])[1], c = st.yt[k] || {};
  return [now ? el('em', { textContent: Y.caliyor() ? 'Çalıyor' : 'Sahnede' }) : v && !Y.bozuk(v) ? el('button', { type: 'button', className: 'ln', textContent: 'Dinle', 'aria-label': `${s.t}: YouTube'dan dinle`, on: { click: () => ytStart(slots(pk), i, pk) } }) : v ? el('em', { textContent: 'Video açılmıyor' }) : null,
    s.y || !now && v && !Y.bozuk(v) && !(st.yt[k] && st.yt[k].v) ? null : el('button', { type: 'button', className: 'ln', id: 'yv-' + s.i, textContent: v ? 'Videoyu değiştir' : 'Video ekle', 'aria-expanded': String(ytOpen === k), 'aria-label': `${s.t}: videoyu değiştir`, on: { click: () => { ytOpen = ytOpen === k ? null : k; paintPack(); const f = $('ytf'); if (f) f.focus(); } } }),
    now && n && v ? el('small', { textContent: n === 'Senin seçtiğin video' ? n : 'Videodaki: ' + n }) : null, c.s != null || c.e != null ? el('small', { textContent: 'Geçişi ayarlı' }) : null];
}
function ytForm(s) {
  const k = keyOf(s), inp = el('input', { id: 'ytf', inputMode: 'url', maxLength: 200, placeholder: 'YouTube bağlantısını yapıştır', autocomplete: 'off', 'aria-label': `${s.t}: YouTube bağlantısı` });
  return el('form', { className: 'ytf', on: { submit: e => { e.preventDefault(); const v = ytId(inp.value); if (!v) return toast('Bu bir YouTube video bağlantısı değil.'); st.yt[k] = { v }; Y.unut(v); ytOpen = null; save(); Y.yenile(s); paintPack(); toast(`${s.t} için senin videon çalacak.`); } } },
    el('div', { className: 'row' }, inp, el('button', { className: 'hot', textContent: 'Kaydet' })), el('div', { className: 'lk' }, ytAra(s, "YouTube'da ara"), st.yt[k] && st.yt[k].v ? el('button', { type: 'button', className: 'ln', textContent: 'Eski videoya dön', on: { click: () => { delete st.yt[k]; ytOpen = null; save(); Y.yenile(s); paintPack(); } } }) : null));
}
function ytStart(l, j, id) {
  if (E.cur && !E.paused) togglePlay(); if (REC) $('rec').click(); ytPk = id; Y.acik = true; document.body.classList.add('yt'); $('ytd').hidden = false; $('yHint').hidden = true;
  Y.basla(l, j); if (innerWidth >= 980 || $('ytd').getBoundingClientRect().top > 0) $('yPlay').focus({ preventScroll: true });
}
function ytStop() { Y.acik = false; Y.dur(); document.body.classList.remove('yt'); $('ytd').hidden = true; paintPack(); }
function paintYt() {
  if (!Y.acik) return; const s = Y.simdi, n = Y.sonra, c = Y.caliyor(); $('yPlay').textContent = c ? 'Durdur' : 'Çal'; $('yNext').disabled = !n; $('yLen').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === st.yl)));
  if (s) { $('yT').textContent = s.t; $('yMeta').textContent = [s.a, (s.v.find(x => x[0] === Y.vid) || [])[1] || (st.yt[keyOf(s)] && st.yt[keyOf(s)].v ? 'senin videon' : s.r)].filter(Boolean).join(', '); }
  $('yState').textContent = !Y.on ? 'Durdu' : Y.aciliyor ? 'Açılıyor' : c ? 'YouTube’dan çalıyor' : 'Durduruldu'; $('yNx').textContent = n ? `Sırada: ${n.t}` : ytPk ? 'Listenin son şarkısı' : ''; paintCut();
}
function paintCut() { const s = Y.simdi; if (!s) return; const c = st.yt[keyOf(s)] || {}, [a, b] = Y.h.aralik(s, ytD), m = `${mmss(a)} girer, ${b < 1e8 ? mmss(b) + ' geçer' : 'sonunda geçer'}.`; if ($('yCut').textContent !== m) $('yCut').textContent = m; $('yRe').disabled = c.s == null && c.e == null; }
const ytCut = f => () => { const s = Y.simdi; if (!s || !Y.on) return; const k = keyOf(s), t = Math.round(Y.zaman() * 10) / 10, c = st.yt[k] ||= {}; const m = f(c, t); if (m) toast(m); save(); paintCut(); paintPack(); };
if (YTHAZ) {
  Object.assign(Y.h, {
    videolar: ytIds,
    aralik(s, D) { const c = st.yt[keyOf(s)] || {}, len = { iki: 120, bir: 60 }[st.yl]; let a = c.s ?? (len ? { iki: 15, bir: 45 }[st.yl] : 0); if (D && c.s == null && a > D * 0.4) a = 0; const son = D ? D - 0.4 : 1e9; let b = c.e ?? (len ? a + len : D > 60 ? D - 5 : son); if (b <= a + 3) b = son; return [a, Math.min(b, son)]; },
    degisti() { const s = Y.simdi; if (s && s.y && Y.caliyor()) { const t = Y.baslik(), k = keyOf(s); if (t && Y.vid === s.y && (!st.yt[k] || st.yt[k].t !== t)) { (st.yt[k] ||= {}).t = t.slice(0, 100); s.t = st.yt[k].t; save(); } } if (ytS !== s) { ytS = s; ytD = 0; } paintYt(); paintPack(); },
    an(t, a, b, D) { if (ytD !== D) { ytD = D; paintCut(); } const r = Math.ceil(b - t), n = Y.sonra, m = n ? `Sırada: ${n.t}, ${mmss(r)} sonra` : ytPk ? 'Listenin son şarkısı' : ''; if ($('yNx').textContent !== m) $('yNx').textContent = m; },
    dokun(v) { $('yHint').hidden = !v; }, atla(s) { toast(`${s.t}: videosu açılmadı, sıradakine geçiliyor.`, 4200); },
    bitti(m) { if (m) toast(m === 'ag' ? 'YouTube’a ulaşılamadı. İnternetini kontrol edip tekrar dene.' : 'YouTube bu sayfada oynatmaya izin vermedi. Kabin’i Safari ya da Chrome ile aç.', 5200); else if (ytPk) toast('Liste bitti.'); }
  });
  for (const v in YL) $('yLen').append(el('button', { type: 'button', role: 'radio', textContent: YL[v], 'data-v': v, on: { click: () => { st.yl = v; save(); paintYt(); } } }));
  $('yPrev').onclick = () => Y.geri(); $('yPlay').onclick = () => Y.cal(); $('yNext').onclick = () => Y.ileri(); $('yClose').onclick = ytStop; $('pkYt').onclick = () => ytStart(slots(pk), 0, pk);
  $('yIn').onclick = ytCut((c, t) => { c.s = t; if (c.e != null && c.e < t + 3) delete c.e; return `Bundan sonra ${mmss(t)} noktasından girer.`; });
  $('yOut').onclick = ytCut((c, t) => { const a = Y.h.aralik(Y.simdi, 0)[0]; if (t < a + 3) return 'Geçiş, şarkının girişinden sonra olmalı.'; c.e = t; return `Bundan sonra ${mmss(t)} noktasında geçer.`; });
  $('yRe').onclick = ytCut(c => { delete c.s; delete c.e; });
  $('ylk').onsubmit = e => { e.preventDefault(); const v = ytId($('ylI').value), k = 'yt:' + v; if (!v) return toast('Bu bir YouTube video bağlantısı değil.'); if (st.mine.includes(k)) return toast('Bu şarkı zaten listende.'); if (st.mine.length >= 30) return toast('Listen dolu, en çok 30 şarkı olur.'); $('ylI').value = ''; st.mine.push(k); sortMine(); toast('Şarkı listene eklendi. Adı ilk çalışta gelir.'); };
}

/* Katalogda her şarkı bir satır, açınca remixleri ve arkasına yakışanlar çıkar. */
const GR = Object.values(KL.reduce((m, s) => { (m[s.s] ||= []).push(s); return m; }, {})).sort((a, b) => b.length - a.length || a[0].t.localeCompare(b[0].t, 'tr'));
const ver = s => el('li', { className: 'vr' }, el('div', { className: 'bk' }, el('b', { textContent: s.b ? String(s.b) : '–' }), el('span', { textContent: s.k })), el('div', { className: 'nm' }, el('b', { textContent: s.r || 'Orijinal' }), el('span', { textContent: s.a }), el('div', { className: 'lk' }, listen(s))), listeAl(s));
function paintKat() {
  const w = BAGLA.duz($('q').value).split(' ').filter(Boolean), R = GR.filter(g => !w.length || g.some(s => { const h = keyOf(s); return w.every(k => h.includes(k)); })), foc = document.activeElement && document.activeElement.id;
  $('qN').textContent = R.length ? `${R.length} şarkı, ${R.reduce((n, g) => n + g.length, 0)} remix. En çok remixlenen üstte.` : 'Bu aramaya uyan şarkı yok.'; $('more').hidden = R.length <= lim;
  $('kat').replaceChildren(...R.slice(0, lim).map(g => { const s = g[0], on = open === s.s, b = g.map(x => x.b).filter(Boolean), lo = Math.min(...b), hi = Math.max(0, ...b);
    const li = el('li', { className: 'kt' }, el('button', { type: 'button', className: 'kh', id: 'k-' + s.i, 'aria-expanded': String(on), on: { click: () => { open = on ? null : s.s; paintKat(); } } }, el('span', { className: 'nm' }, el('b', { textContent: s.t }), el('span', { textContent: s.a + (g.length > 1 ? `, ${g.length} remix` : '') })), el('span', { className: 'bk' }, el('b', { textContent: !hi ? '' : lo === hi ? String(lo) : `${lo}–${hi}` }), el('span', { textContent: s.k }))));
    if (on) { const m = g.find(x => st.mine.includes(keyOf(x))) || g[g.length >> 1]; li.append(el('h3', { textContent: g.length > 1 ? 'Remixleri' : 'Remixi' }), el('ul', {}, ...g.map(ver)), m.b ? el('h3', { textContent: 'Arkasına yakışır' }) : null, el('ul', {}, ...(m.b ? BAGLA.sonra(KL.filter(x => x.b && x.k), m, 5) : []).map(({ x, u }) => { const v = ver(x); v.children[1].firstChild.textContent = x.t; v.children[1].children[1].textContent = `${x.a}${x.r ? ', ' + x.r : ''}. ${BAGLA.karar(u)}: ${joinTxt(u).toLocaleLowerCase('tr').replace('bpm', 'BPM')}`; return v; }))); } return li; }));
  if (foc && foc.startsWith('k-')) { const f = $(foc); if (f) f.focus({ preventScroll: true }); }
}
$('q').addEventListener('input', () => { lim = 40; open = null; paintPack(); }); $('more').onclick = () => { lim += 60; paintKat(); };
document.querySelectorAll('.src').forEach(p => p.append('Şarkı, tempo ve ton bilgisi: ', el('a', { href: KATALOG.link, target: '_blank', rel: 'noopener', textContent: 'Sound of Türkiye, Dj Barış Özel, Eylül, Ekim ve Kasım 2026' }), '. Haftanın tutanları: ', el('a', { href: 'https://spotify-top.com/charts/tr/daily', target: '_blank', rel: 'noopener', textContent: 'Spotify Türkiye listesi' }), '. Meltem Hayırlı’nın şarkılarında tempo Shazam’dan. Dosyanı ekleyince Kabin tempoyu ve tonu kendisi ölçer.'));

/* ---------- DJ masası ---------- */
async function sarkiSil(I) {
  const b = new Set([].concat(I).filter(id => st.tracks[id] && !st.tracks[id].demo)); if (!b.size) return; st.items = st.items.filter(i => !b.has(i.trackId)); hist = []; if (BU) BU.sil([...b]);
  for (const id of b) { delete st.tracks[id]; mem.delete(id); decoded.delete(id); DORT.unut(id); if (cloud && cloudReady) cloud.doc('t_' + id).delete().catch(() => {}); } refresh(); save();
  const K = await store('files', 'readonly', s => s.getAllKeys()) || [], sil = K.filter(k => { k = String(k); const id = /^(d1|k1)_/.test(k) ? k.slice(3) : k.startsWith('v1_') ? k.split('_')[1] : k; return b.has(id) && !st.tracks[id]; }), M_ = [...b].filter(id => !st.tracks[id]);
  await store('files', 'readwrite', s => { let q; for (const k of sil) q = s.delete(k); return q; }); await store('meta', 'readwrite', s => { let q; for (const id of M_) q = s.delete('t_' + id); return q; });
}
function zincireEkle(id) { if (st.items.some(i => i.trackId === id)) return false; push(); if (!st.items.some(i => !st.tracks[i.trackId].demo)) st.items = []; st.items.push({ id: uid(), trackId: id, style: 'orijinal', len: st.len, tr: 'auto' }); refresh(); save(); return true; }
const yzDepo = { small, kaynak: f => grabFile(f).then(r => { if (!r.ok) throw Error('inmedi'); return r.text(); }), oku: k => store('files', 'readonly', s => s.get(k)), yaz: (k, v) => store('files', 'readwrite', s => s.put(v, k)) }, AYIR = AYIR_KUR(yzDepo), DORT = DORT_KUR({ ...yzDepo, hazir: async id => { const t = st.tracks[id]; if (!t || !t.demo || !t.file) return null; const r = await fetch(t.file.replace(/mp3$/, 'parca')); return r.ok && r.headers.get('content-length') !== '0' ? r.arrayBuffer() : null; } });
M = MASA_KUR({ $, el, toast, mmss, E, st, initCtx, now, pcm, renJob, shot, small, reduced, DORT, parJob, nkJob, saveTrack, addFiles, EK, pcmTek, sarkiSil, zincireEkle, typing, unut: id => decoded.delete(id), zincirSus: () => { if (E.cur) { E.token++; stopAll(); refresh(); } }, birakildi: () => { over = 0; document.body.classList.remove('over'); } });

const SETUP = SETUP_KUR({ $, el, toast, E, M, initCtx, st }), SAHNE = SAHNE_KUR({ $, el, toast, mmss, E, M, st, SETUP, ALET: ALET_KUR() }), SARKI = SARKI_KUR({ $, el, M, E, st, toast, mmss, store, getFile, grabFile, saveTrack, sarkiSil, initCtx, small, SETUP }), YARDIM = YARDIM_KUR({ $, el, M, st, toast, small }); $('ozT').onclick = YARDIM.tur;
/* Sayfanın eski hali tarayıcıda kaldıysa Spotify bölümü olmadan açılır. */
M.sp = self.SPOTIFY_KUR && $('spK') ? SPOTIFY_KUR({ $, el, M, st, toast, mmss, addFiles, saveTrack, small, kimlikDosya: f => 'u' + hash(f.name + '|' + f.size), sarkilar: () => { if ($('altL').getClientRects().length) $('altL').click(); },
  ses: () => E.ctx, masaCalar: () => M.D.some(d => d.on) || !!E.cur && !E.paused, masaDur() { if (!$('onz').hidden) $('onzX').click(); if (Y.acik) ytStop(); for (const d of M.D) if (d.on) M.calEl(d); if (E.cur && !E.paused) togglePlay(); },
  yt(a) { const y = YTHAZ && a; if (y === YTVAR) return; YTVAR = y; if (!y && Y.acik) ytStop(); paintPack(); } }) : null;
BU = self.BULUT_KUR && $('blD') ? BULUT_KUR({ $, el, M, st, toast, small, yerel, putFile, packTrack, hash, tazele, unut: id => mem.delete(id), metaYaz: t => store('meta', 'readwrite', s => s.put(packTrack(t), 't_' + t.id)), dosyalar: async () => new Set([...mem.keys(), ...(await store('files', 'readonly', s => s.getAllKeys()) || [])]),
  kapakYerel: id => store('files', 'readonly', s => s.get('k1_' + id)), kapakKoy: SARKI.kapakKoy, kaldir: SARKI.kaldirildi, geldi: (n, ilk) => { hepsiAc(); tazele(true); toast(`${n} şarkı ${ilk ? 'hesabından geldi. Hemen çalabilirsin.' : 'öbür cihazından geldi.'}`, 5000); } }) : null;
M.sakli = () => !!BU && BU.bagli();
if (M.sp) { const c = M.calinca; M.calinca = () => { if (c) c(); M.sp.sus(); }; }

/* ---------- Birleştir ---------- */
const mp3Yap = async (L, R, ad) => { await mpJob({ type: 'mp3start', kbps: 256 }); return new Blob([id3(ad, st.dj || 'Kabin'), await mpJob({ type: 'mp3', L, R }), await mpJob({ type: 'mp3end' })], { type: 'audio/mpeg' }); };
BR = BIRLES_KUR({ $, el, toast, mmss, E, st, initCtx, now, pcm, renJob, small, reduced, addFiles, saveFile, fname, mp3Yap, video, plak, satirla, AYIR, unut: id => decoded.delete(id), mesgul: () => !!exporting, zincirSus: () => { if (E.cur || E.loading) { E.token++; E.loading = false; stopAll(); refresh(); } } });

/* ---------- dosya girişi ---------- */
/* Yüklenen şarkılar Hepsi'nde durur: Spotify sekmesi açıksa oraya geçilir, gelenler hemen görünsün. */
const hepsiAc = () => { const b = M.acik && $('mGr').querySelector('[data-g=sp][aria-checked=true]') && $('mGr').querySelector('[data-g=hep]'); if (b) b.click(); };
$('file').onchange = e => { addFiles(e.target.files, bdAdd); hepsiAc(); bdAdd = false; e.target.value = ''; };
let over = 0; addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { over++; document.body.classList.add('over'); } }); addEventListener('dragleave', () => { if (--over <= 0) { over = 0; document.body.classList.remove('over'); } }); addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', async e => { e.preventDefault(); over = 0; document.body.classList.remove('over'); const sr = M.acik && M.sp && e.target.closest && e.target.closest('.spr'), f = await topla(e.dataTransfer); if (M.acik && M.sp && f.length === 1) { if (/\.(csv|txt)$/i.test(f[0].name)) return M.sp.dosya(f[0]); if (sr) return M.sp.ver(sr.dataset.s, f[0]); } if (f.length) { addFiles(f, !M.acik && !BR.acik && tab === 'hazir' && pk === 'bedava'); hepsiAc(); } });
/* Sürüklenen klasörlerin içindeki şarkıları da bulur. */
async function topla(d) {
  if (!d) return []; const g = [...(d.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean), hep = [...d.files]; if (!g.some(x => x.isDirectory)) return hep; const o = [];
  const gez = async x => { if (x.isFile) { const f = await new Promise((ok, no) => x.file(ok, no)).catch(() => null); if (f) o.push(f); } else { const r = x.createReader(); for (;;) { const l = await new Promise((ok, no) => r.readEntries(ok, no)).catch(() => []); if (!l.length) break; for (const y of l) await gez(y); } } };
  for (const x of g) await gez(x); return o;
}
$('klasor').onchange = e => { addFiles(e.target.files); hepsiAc(); e.target.value = ''; };

/* ---------- görünüm: uygulama masadır; A x B ve miks dosyası oradan açılıp oraya dönülen iki araç ---------- */
let gor = '';
function gorunum(m) {
  if (m === gor) return; const eski = gor; gor = m; if (Y.acik && m !== 'zincir') ytStop(); if (REC && eski) recStop();
  if (eski === 'zincir' && (E.cur || E.loading)) { E.token++; E.loading = false; stopAll(); refresh(); } if (eski === 'masa') M.susHepsi(); if (eski === 'birles') BR.sus(); if (eski === 'zincir' && small) { segs.clear(); decoded.clear(); }
  $('masa').hidden = m !== 'masa'; $('birles').hidden = m !== 'birles'; document.querySelector('main').hidden = m !== 'zincir'; $('gM').hidden = m === 'masa'; $('mU').hidden = $('yY').hidden = m !== 'masa'; SARKI.dinleDur(); SARKI.menuKapat();
  document.body.classList.toggle('ms', m === 'masa'); document.body.classList.toggle('bs', m === 'birles'); M.ac(m === 'masa'); BR.ac(m === 'birles'); try { localStorage.setItem('kabin-gorunum', m); } catch {} if (m === 'zincir') refresh(); if (eski) scrollTo(0, 0);
}
for (const [i, n] of [['gB', 'birles'], ['gZ', 'zincir'], ['gM', 'masa']]) $(i).onclick = () => gorunum(n);

/* ---------- açılış ---------- */
async function boot() {
  gorunum('masa');
  drawVinyl(null); requestAnimationFrame(frame);
  try { const gz = localStorage.getItem('kabin-ornek') === '0'; for (const t of await grabFile('demos/demos.json').then(r => r.json())) { st.tracks[t.id] = t; if (gz) t.silik = true; } } catch { toast('Örnek şarkılar yüklenemedi. Kendi şarkını ekleyebilirsin.'); }
  store('meta', 'readwrite', s => s.delete('klasor')); const keys = await store('meta', 'readonly', s => s.getAllKeys()) || [], vals = await store('meta', 'readonly', s => s.getAll()) || [], files = new Set(await store('files', 'readonly', s => s.getAllKeys()) || []); let set = null;
  keys.forEach((k, i) => { const v = vals[i]; if (k === 'set') set = v; else if (v && v.id) { v.missing = !files.has(v.id); if (v.missing && BU && BU.var(v.id)) { v.missing = false; v.uzak = 1; } st.tracks[v.id] = v; } });
  if (!applySet(set) || !set.items) st.items = sirala(Object.values(st.tracks).filter(t => t.demo).map(t => ({ id: uid(), trackId: t.id, style: 'orijinal', len: st.len, tr: 'auto' })));
  if (M.istekOku) M.istekOku(); $('dj').value = st.dj; if (PK.some(p => p.id === st.pack) || st.pack === 'benim' && st.mine.length) pk = st.pack; if (st.pack === 'bedava') pk = 'bedava'; showTab(Object.values(st.tracks).some(t => !t.demo) ? 'set' : 'hazir'); refresh(); connectCloud(); if (M.sp) M.sp.basla(); if (BU) BU.basla(); setTimeout(() => SARKI.kapakAc().catch(() => {}), 400); setTimeout(() => { if (TL[0] && !E.cur) prepare(TL[0]).catch(() => {}); }, 500);
  if (window.claude && claude.use) { claude.use('downloads').then(d => { dl = d; }); }
}
window.KABIN = { E, M, BR, get BU() { return BU; }, SETUP, SAHNE, SARKI, YARDIM, AYIR, DORT, pcm, gorunum, addFiles, Y, st, showTab, packBuild, slots, renderSet, mixdown, dinle, klip, get TL() { return TL; } };
boot();
}
