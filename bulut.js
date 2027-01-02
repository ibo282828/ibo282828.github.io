/* Şarkılar hep kalsın: yüklenen her şarkı, kişinin kendi bedava Dropbox hesabında saklanır. Başka bilgisayarda giriş yapınca liste hemen gelir, dosyalar arkadan iner.
   Kabin orada yalnız kendi klasörünü görür. Sarkilar: sesler, Bilgi: ad, tempo, ton, işaretler ve kapak, Silinen: kaldırılanların kaydı. */
'use strict';
self.BULUT_KUR = api => {
const { $, el, M, st, toast, small, yerel, putFile, metaYaz, packTrack, hash, kapakYerel, kapakKoy, kaldir, tazele, geldi } = api;
const KIMLIK = ''; // Kabin'in Dropbox'taki numarası (App key). Gizli değildir; doluysa kimse ayar yapmaz, doğrudan giriş açılır.
const API = 'https://api.dropboxapi.com/2/', ICERIK = 'https://content.dropboxapi.com/2/', JETON = 'https://api.dropboxapi.com/oauth2/token', DON = new URL('dropbox.html', location.href.split(/[?#]/)[0]).href, UYGUN = /(^|\.)github\.io$|^127\.0\.0\.1$|^localhost$/.test(location.hostname), ENBUYUK = 150 * 1048576;
const oku = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, yaz = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
/* b: saklanan şarkılar (bilgi sürümü ve özeti), k: bilgisi değişenler, sil: kaldırılacaklar, mz: kaldırılma zamanları, gor: okunan kaldırma kayıtları, hep: telefonda da hepsi insin */
const bos = () => ({ cid: '', hs: '', rt: '', at: '', son: 0, ad: '', b: {}, k: [], sil: [], mz: {}, gor: [], hep: false });
let S = { ...bos(), ...oku('kabin-bl') }, R = new Map(); const kaydet = () => yaz('kabin-bl', S), cid = () => KIMLIK || S.cid, bagli = () => UYGUN && !!S.rt, durum = { hata: '', is: '', yer: null, dolu: false, buyuk: 0, ag: false, diskDolu: false, top: 0, sn: 0, n: 0 };
const kendi = () => Object.values(st.tracks).filter(t => !t.demo && !t.silik && !t.err && t.an), dur = n => new Promise(r => setTimeout(r, n)), yz = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const ozet = t => hash(JSON.stringify([t.name, t.artist || '', t.cue || 0, t.bd || 0, t.rev || 0]));

/* ---------- giriş: Dropbox kendi penceresinde açılır, müzik kesilmez ---------- */
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), zar = n => b64(crypto.getRandomValues(new Uint8Array(n))); let hz = null;
async function hazirla() { const v = zar(48), d = zar(12); hz = { v, d, c: b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))) }; return hz; }
async function giris() {
  const h = hz || await hazirla(); hz = null; const u = 'https://www.dropbox.com/oauth2/authorize?' + new URLSearchParams({ client_id: cid(), response_type: 'code', redirect_uri: DON, state: h.d, token_access_type: 'offline', code_challenge_method: 'S256', code_challenge: h.c }), ev = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  yaz('kabin-bl-bek', { v: h.v, d: h.d, pen: !ev }); const w = !ev && open(u, 'kabin-bl', small ? '' : 'popup,width=620,height=780'); if (!w) { yaz('kabin-bl-bek', { v: h.v, d: h.d, pen: false }); location.href = u; } hazirla().catch(() => {});
}
async function anahtar(g) {
  let r; try { r = await fetch(JETON, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cid(), ...g }) }); } catch { throw Error('ag'); } const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status >= 500 || r.status === 429) throw Error('ag'); if (g.refresh_token) { S.rt = S.at = ''; kaydet(); throw Error('giris'); } throw Error(/client/.test(j.error) ? 'kimlik' : 'giris'); }
  S.at = j.access_token; S.son = Date.now() + (j.expires_in || 14400) * 1000; if (j.refresh_token) S.rt = j.refresh_token; kaydet(); return j;
}
async function donus() {
  const r = oku('kabin-bl-don'); if (!r) return; yaz('kabin-bl-don'); const b = oku('kabin-bl-bek'); if (!b || r.d !== b.d) return; yaz('kabin-bl-bek'); ac();
  if (!r.k) { durum.hata = r.h === 'access_denied' ? 'İzin vermediğin için bağlanmadı. İstersen yeniden dene.' : 'Dropbox girişi tamamlamadı, bir daha dene.'; return boya(); }
  durum.hata = ''; durum.is = 'Bağlanıyor'; boya();
  try { const j = await anahtar({ grant_type: 'authorization_code', code: r.k, redirect_uri: DON, code_verifier: b.v }); if (j.scope && !(/files\.content\.write/.test(j.scope) && /files\.content\.read/.test(j.scope))) { S.rt = S.at = ''; throw Error('izin'); } if (!j.account_id || j.account_id !== S.hs) { Object.assign(S, { hs: j.account_id || '', b: {}, k: [], sil: [], mz: {}, gor: [], ad: '' }); R = new Map(); } } catch (e) { kaydet(); durum.is = ''; durum.hata = soz(e); return boya(); }
  Object.assign(durum, { dolu: false, is: '', yer: null }); try { S.ad = ((await cagir('users/get_current_account', null)).name || {}).display_name || ''; } catch {} kaydet(); try { navigator.storage.persist().catch(() => {}); } catch {} esitle(true);
}
const soz = e => ({ kimlik: 'App key yanlış görünüyor. Dropbox’taki sayfadan yeniden kopyala.', giris: 'Dropbox girişinin süresi dolmuş. Bir kez daha giriş yap, şarkıların yerinde duruyor.', izin: 'Dropbox’ta izin kutuları işaretli değil. 3. adımdaki iki kutuyu işaretleyip kaydet, sonra yeniden giriş yap.', dolu: 'Dropbox’taki yerin doldu. Sığan şarkılar saklandı, kalanlar yalnız bu cihazda.', ag: 'İnternet yok ya da Dropbox’a ulaşılamadı. Bağlantı gelince kendiliğinden sürer.' })[e.message] || 'Dropbox şu an yanıt vermedi. Birazdan kendiliğinden yeniden dener.';

/* ---------- Dropbox ile konuşma ---------- */
let yenile = null; const jeton = async () => { if (!S.rt) throw Error('giris'); if (Date.now() > S.son - 120000) await (yenile ||= anahtar({ grant_type: 'refresh_token', refresh_token: S.rt }).finally(() => { yenile = null; })); return S.at; };
const basliga = a => JSON.stringify(a).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
/* tur: '' soru, 'al' dosya indirir, 'koy' dosya yükler */
async function cagir(yol, arg, tur = '', dosya) {
  for (let n = 0, yet = 0; ; n++) {
    const a = await jeton(), k = new AbortController(), z = setTimeout(() => k.abort(), tur === 'koy' ? 900000 : tur ? 300000 : 60000); let r, h = '';
    try {
      r = await fetch((tur ? ICERIK : API) + yol, { method: 'POST', signal: k.signal, headers: { Authorization: 'Bearer ' + a, ...(tur ? { 'Dropbox-API-Arg': basliga(arg) } : { 'Content-Type': 'application/json' }), ...(tur === 'koy' ? { 'Content-Type': 'application/octet-stream' } : {}) }, body: tur === 'koy' ? dosya : tur ? undefined : JSON.stringify(arg) });
      if (r.ok) return tur === 'al' ? await r.blob() : await r.json(); h = await r.text();
    } catch { throw Error('ag'); } finally { clearTimeout(z); }
    if (r.status === 401) { if (/missing_scope/.test(h)) throw Error('izin'); if (yet++) { S.rt = S.at = ''; kaydet(); throw Error('giris'); } S.son = 0; continue; }
    if (/insufficient_space/.test(h)) throw Error('dolu'); if (/not_found/.test(h)) throw Error('yok');
    if ((r.status === 429 || r.status >= 500 || /too_many/.test(h)) && n < 7) { await dur(Math.min(60, +r.headers.get('retry-after') || 2 ** n) * 1000); continue; } throw Error('dropbox');
  }
}
const koy = (yol, b) => cagir('files/upload', { path: yol, mode: 'overwrite', mute: true }, 'koy', b), al = yol => cagir('files/download', { path: yol }, 'al');
const TUR = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', aac: 'audio/aac', aif: 'audio/aiff', mp4: 'video/mp4', webm: 'video/webm' }, uzanti = b => (Object.entries({ m4a: /mp4a|x-m4a|audio\/mp4/, mp4: /video\/mp4/, webm: /webm/, wav: /wav/, flac: /flac/, ogg: /ogg|opus/, aac: /aac/, aif: /aif/ }).find(([, r]) => r.test(b.type)) || ['mp3'])[0];
const adres = (t, b) => `/Sarkilar/${((t.artist ? t.artist + ' - ' : '') + t.name).replace(/[^\p{L}\p{N} .,()&'’-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Sarki'} [${t.id}].${uzanti(b)}`;
const havuzla = async (L, n, f) => { const Q = [...L]; await Promise.all(Array.from({ length: Math.min(n, Q.length) }, async () => { while (Q.length) await f(Q.shift()); })); };
async function listele() {
  const N = new Map(), G = [], kat = id => N.get(id) || N.set(id, {}).get(id); let j = await cagir('files/list_folder', { path: '', recursive: true, limit: 2000 });
  for (;;) {
    for (const e of j.entries) { if (e['.tag'] !== 'file') continue; const y = e.path_lower, z = Date.parse(e.server_modified) || 0; let m; if (m = /^\/sarkilar\/.*\[(u[0-9a-z]+)\]\.([a-z0-9]+)$/.exec(y)) Object.assign(kat(m[1]), { s: y, sz: z, tip: TUR[m[2]] || '' }); else if (m = /^\/bilgi\/(u[0-9a-z]+)\.json$/.exec(y)) Object.assign(kat(m[1]), { i: y, ir: e.rev, iz: z }); else if (/^\/silinen\/.*\.json$/.test(y)) G.push({ n: e.name, y, z }); }
    if (!j.has_more) return { N, G }; j = await cagir('files/list_folder/continue', { cursor: j.cursor });
  }
}

/* ---------- eşitleme: kaldırılanlar, yeni gelenler, sonra yükleme ve indirme ---------- */
const json = async b => JSON.parse(await b.text()), diri = (id, r) => r.s && r.i && !(S.mz[id] >= Math.max(r.sz, r.iz)) && !S.sil.includes(id);
async function kaldirilanlar(G) {
  const yeni = G.filter(g => !S.gor.includes(g.n)); if (!yeni.length) return; const git = new Set();
  await havuzla(yeni, 3, async g => { let L = []; try { L = await json(await al(g.y)); } catch (e) { if (e.message !== 'yok' && !(e instanceof SyntaxError)) throw e; } for (const id of Array.isArray(L) ? L : []) { S.mz[id] = Math.max(S.mz[id] || 0, g.z); git.add(id); } S.gor.push(g.n); });
  const L = [...git].filter(id => S.b[id] && !(R.get(id) && diri(id, R.get(id)))); for (const id of L) { delete S.b[id]; R.delete(id); } S.k = S.k.filter(id => !L.includes(id)); kaydet(); const V = L.filter(id => st.tracks[id]); if (V.length) kaldir(V);
}
async function sil_() {
  const H = [...S.sil], L = H.filter(id => R.has(id) || S.b[id]), bitti = () => { for (const id of H) { R.delete(id); delete S.b[id]; } S.sil = S.sil.filter(id => !H.includes(id)); S.k = S.k.filter(id => !H.includes(id)); kaydet(); }; if (!H.length) return; if (!L.length) return bitti();
  const ad = `${Date.now()}-${zar(3).replace(/[^a-z0-9]/gi, 'x')}.json`, m = await koy('/Silinen/' + ad, new Blob([JSON.stringify(L)])), z = Date.parse(m.server_modified) || Date.now(); S.gor.push(m.name || ad); for (const id of L) S.mz[id] = z; kaydet();
  const E = L.flatMap(id => { const r = R.get(id) || {}; return [r.s, r.i].filter(Boolean).map(path => ({ path })); });
  for (let i = 0; i < E.length; i += 900) { let j = await cagir('files/delete_batch', { entries: E.slice(i, i + 900) }); for (let n = 0; j.async_job_id || j['.tag'] === 'in_progress'; n++) { const id = j.async_job_id || sil_.is; sil_.is = id; if (n > 90) throw Error('dropbox'); await dur(n < 3 ? 400 : 1500); j = await cagir('files/delete_batch/check', { async_job_id: id }); } if (j['.tag'] === 'failed') throw Error('dropbox'); }
  durum.dolu = false; bitti();
}
async function gelenler() {
  const D = await api.dosyalar(), yeni = []; let n = 0;
  for (const [id, r] of R) { const t = st.tracks[id]; if (!diri(id, r) || t && t.silik) continue; if (!t || !S.b[id] || S.b[id][0] !== r.ir && !S.k.includes(id)) yeni.push([id, r]); else if (!D.has(id)) { t.uzak = 1; delete t.missing; } }
  await havuzla(yeni, 6, async ([id, r]) => {
    let v; try { v = await json(await al(r.i)); } catch (e) { if (e.message === 'yok' || e instanceof SyntaxError) return; throw e; } if (!v || v.id !== id || !v.an || !(v.an.dur > 0) || typeof v.name !== 'string') return;
    let t = st.tracks[id]; if (t && (t.silik || t.busy)) return; const ilk = !t; if (ilk) { t = st.tracks[id] = { id, an: v.an }; n++; } if (t.err) delete t.err; if (!t.an) t.an = v.an;
    Object.assign(t, { name: v.name.slice(0, 80), artist: String(v.artist || '').slice(0, 60), size: +v.size || 0, ad: +v.ad || Date.now(), rev: v.rev || 0 }); for (const k of ['bd', 'cue']) if (v[k]) t[k] = v[k]; else delete t[k];
    if (D.has(id)) delete t.uzak; else t.uzak = 1; delete t.missing; S.b[id] = [r.ir, ozet(t)]; metaYaz(t);
    if (ilk && typeof v.kp === 'string' && v.kp.startsWith('data:image/jpeg;base64,')) try { kapakKoy(id, new Blob([Uint8Array.from(atob(v.kp.slice(23)), c => c.charCodeAt(0))], { type: 'image/jpeg' })); } catch {} if (n % 25 === 1) tazele();
  });
  for (const id of Object.keys(S.b)) { const r = R.get(id); if (r && r.s && r.i) continue; delete S.b[id]; const t = st.tracks[id]; if (t && t.uzak) { delete t.uzak; t.missing = true; } } // Dropbox'tan elle silinmiş: dosya buradaysa yeniden yüklenir
  kaydet(); if (yeni.length) tazele(true); return n;
}
const atla = new Set(), bekler = () => kendi().filter(t => !t.busy && !t.missing && !atla.has(t.id) && (!S.b[t.id] || S.k.includes(t.id)) && !S.sil.includes(t.id));
const veri64 = b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(''); f.readAsDataURL(b); });
async function gonder() {
  const elde = new Set(); let hata = null; durum.sn = durum.n = 0;
  const bir = async () => { for (let t; !durum.dolu && !hata && (t = bekler().filter(t => !elde.has(t.id)).sort((a, b) => (a.ad || 0) - (b.ad || 0))[0]);) { elde.add(t.id); try { await yolla(t); } catch (e) { hata ||= e; } elde.delete(t.id); } };
  await Promise.all([bir(), bir()]); if (hata) throw hata;
}
async function yolla(t) {
  const id = t.id, r = R.get(id) || {}, z0 = performance.now();
  if (!r.s) { const f = await yerel(id); if (!f) { atla.add(id); return; } if (f.size > ENBUYUK) { atla.add(id); durum.buyuk++; return; } const m = await koy(adres(t, f), f); r.s = m.path_lower; r.sz = Date.parse(m.server_modified) || Date.now(); r.tip = f.type; R.set(id, r); durum.sn += (performance.now() - z0) / 1000; durum.n++; }
  const k = await kapakYerel(id), h = ozet(t), m = await koy(`/Bilgi/${id}.json`, new Blob([JSON.stringify({ ...packTrack(t), kp: k ? await veri64(k) : '' })])); r.i = m.path_lower; r.ir = m.rev; r.iz = Date.parse(m.server_modified) || Date.now(); R.set(id, r);
  if (st.tracks[id] !== t) { if (!st.tracks[id]) { S.sil.push(id); yine = true; } } else { S.b[id] = [r.ir, h]; if (ozet(t) === h) S.k = S.k.filter(x => x !== id); } kaydet(); boya();
}
/* Çalmak için istenen şarkı hemen iner, sırayı beklemez. Cihazda yer yoksa saklanmadan çalar. */
const inen = new Map();
function indir(id) { const t = st.tracks[id], r = R.get(id); if (!t || !t.uzak || !bagli()) return Promise.resolve(); if (inen.has(id)) return inen.get(id); const p = indir_(t, r).finally(() => inen.delete(id)); inen.set(id, p); return p; }
async function indir_(t, r) {
  try { if (!r || !r.s) { R = (await listele()).N; r = R.get(t.id); } if (!r || !r.s) throw Error('yok'); const h = await al(r.s), b = new Blob([h], { type: r.tip || 'audio/mpeg' }); if (st.tracks[t.id] !== t) return b; if (await putFile(t.id, b)) delete t.uzak; else { api.unut(t.id); durum.diskDolu = true; } durum.ag = false; boya(); return b; }
  catch (e) { if (e.message === 'ag') durum.ag = true; if (e.message === 'giris') durum.hata = soz(e); boya(); return undefined; }
}
const uzaklar = () => kendi().filter(t => t.uzak), arkada = () => !durum.diskDolu && (!small || S.hep); let arkaIs = null;
function arka() {
  if (arkaIs || !arkada() || !bagli()) return; let kotu = 0; const den = new Set(), bir = async () => { for (let t; arkada() && kotu < 3 && (t = uzaklar().find(t => !den.has(t.id) && !inen.has(t.id)));) { den.add(t.id); const b = await indir(t.id); if (b) { kotu = 0; delete t.missing; } else kotu++; } };
  arkaIs = Promise.all([bir(), bir()]).finally(() => { arkaIs = null; boya(); tazele(); });
}

let is = null, yine = false, tz = 0, ilkMi = false;
/* Sayfa iki sekmede açıksa işi yalnız biri yapar. */
const kilit = f => navigator.locks ? navigator.locks.request('kabin-bulut', { ifAvailable: true }, k => k ? f() : undefined) : f();
function esitle(ilk) {
  if (!bagli()) return Promise.resolve(); if (ilk) ilkMi = true; if (is) { yine = true; return is; } if (ilkMi) durum.is = 'Şarkılarına bakılıyor'; boya();
  return is = kilit(async () => {
    const { N, G } = await listele(); R = N; durum.ag = false; await kaldirilanlar(G); await sil_(); const n = await gelenler(); durum.is = ''; durum.hata = durum.dolu ? soz(Error('dolu')) : ''; for (const t of Object.values(st.tracks)) if (t.uzak) delete t.missing; if (n) geldi(n, ilkMi); ilkMi = false; arka(); boya(); yerBak();
    await gonder(); yerBak();
  }).catch(e => { durum.ag = e.message === 'ag'; if (e.message === 'dolu') { durum.dolu = true; yerBak(); } durum.hata = soz(e); }).finally(() => { is = null; durum.is = ''; durum.z = Date.now(); boya(); if (yine) { yine = false; tetik(400); } });
}
const tetik = (n = 2500) => { clearTimeout(tz); tz = setTimeout(esitle, n); };
async function yerBak() { try { const j = await cagir('users/get_space_usage', null), a = j.allocation || {}; durum.yer = { d: j.used, t: a.allocated || 0 }; if (!durum.dolu) durum.doluD = 0; else if (!durum.doluD) durum.doluD = j.used; else if (j.used < durum.doluD - 1048576) { durum.dolu = false; durum.hata = ''; tetik(); } boya(); } catch {} }
/* Şarkı eklendi, adı ya da işareti değişti */
function degisti(t) { if (!bagli() || t.demo || t.silik || !t.an) return; const b = S.b[t.id]; if (b && b[1] === ozet(t)) return; if (b && !S.k.includes(t.id)) { S.k.push(t.id); kaydet(); } atla.delete(t.id); boya(); tetik(); }
function sil(L) { L = L.filter(id => S.b[id] || (R.get(id) || {}).s); if (!L.length) return; S.sil.push(...L.filter(id => !S.sil.includes(id))); kaydet(); tetik(300); }
function bak() { if (!bagli() || document.visibilityState !== 'visible' || Date.now() - (durum.z || 0) < 45000) return; esitle(); }

/* ---------- düğme ve pencere ---------- */
const P = $('blD'), dg = $('mBl'); let don = null, acikAyar = false; const gb = n => n < 1e8 ? Math.round(n / 1048576) + ' MB' : (n / 1073741824).toFixed(1).replace('.', ',').replace(',0', '') + ' GB';
function ac() { if (P.hidden) { don = document.activeElement; P.hidden = false; $('blX').focus({ preventScroll: true }); } if (!hz && crypto.subtle) hazirla().catch(() => {}); boya(); if (bagli()) bak(); }
function kapat() { P.hidden = true; acikAyar = false; if (don && don.isConnected) don.focus({ preventScroll: true }); }
function say() { const K = kendi(), sak = K.filter(t => S.b[t.id]).length, uz = K.filter(t => t.uzak).length; return { top: K.length, sak, uz, yuk: bekler().length }; }
function boya() {
  dg.hidden = !UYGUN; if (!UYGUN) return; const b = bagli(), s = b ? say() : null, sorun = b && (durum.hata || durum.dolu);
  yz(dg, !b ? S.ad || S.cid && durum.hata ? 'Yeniden giriş yap' : 'Hep kalsın' : durum.dolu ? 'Dropbox doldu' : durum.hata && s.yuk ? 'Saklama bekliyor' : s.yuk ? `Saklanıyor ${s.sak}/${s.top}` : s.uz && arkada() && arkaIs ? `İniyor ${s.top - s.uz}/${s.top}` : durum.hata ? 'Bağlantı bekliyor' : s.top ? 'Hepsi saklı' : 'Dropbox bağlı'); dg.title = !b ? 'Şarkılarını bir kez yükle, hep kalsın ve her bilgisayarda çıksın' : 'Şarkıların Dropbox hesabında saklanıyor'; dg.classList.toggle('sor', !!sorun);
  if (P.hidden) return; const ay = !cid() || acikAyar; $('blA').hidden = !ay; $('blG').hidden = ay || b; $('blB').hidden = ay || !b; $('blN').hidden = b; $('blK').hidden = !!KIMLIK; yz($('blU'), DON);
  const h = durum.hata || (b && durum.diskDolu ? 'Bu cihazda yer kalmadı. Şarkılar çalarken internetten gelecek.' : ''); yz($('blH'), h); $('blH').hidden = !h; yz($('blI'), durum.is ? durum.is + '…' : ''); $('blI').hidden = !durum.is;
  if (!b) return; const kal = durum.n > 1 && s.yuk ? durum.sn / durum.n * s.yuk / 2 / 60 : 0; yz($('blS'), !s.top ? 'Bağlandın. Şimdi şarkı ya da klasör ekle, hepsi kendiliğinden saklanacak.' : s.yuk ? `${s.top} şarkının ${s.sak} tanesi saklandı.${kal ? ` Kalanı yaklaşık ${Math.max(1, Math.round(kal))} dakika sürer.` : ''}` : `${s.sak} şarkının hepsi saklandı. Başka bilgisayarda bu sayfayı açıp aynı Dropbox hesabıyla giriş yap, hepsi orada çıkar.`);
  yz($('blT'), durum.dolu ? 'Yer açmak için kullanmadığın şarkıları kaldır.' : s.yuk ? 'Bu sırada çalabilirsin. Sayfayı kapatırsan kalanı, bir daha açınca sürer.' : s.uz ? arkada() ? `${s.uz} şarkı bu cihaza iniyor. Beklemeden çalabilirsin, koyduğun şarkı öne geçer.` : `${s.uz} şarkı bu cihazda değil, koyunca internetten gelir.` : s.top ? 'Hepsi bu cihazda da var, internet olmadan da çalar.' : ''); $('blT').hidden = !$('blT').textContent;
  yz($('blY'), [S.ad ? `Hesap: ${S.ad}.` : '', durum.yer && durum.yer.t ? `Dropbox’ta ${gb(durum.yer.t)} yerin ${gb(durum.yer.d)} kadarı dolu.` : '', durum.buyuk ? `${durum.buyuk} dosya çok büyük olduğu için saklanamadı.` : ''].filter(Boolean).join(' ')); $('blY').hidden = !$('blY').textContent; $('blI2').hidden = !(s.uz && small && !S.hep);
}
function kimlikAl() { const v = $('blC').value.trim(); if (!/^[a-z0-9]{12,20}$/i.test(v)) { durum.hata = 'App key yaklaşık 15 harf ve rakamdan oluşur. Dropbox’taki Settings sayfasından kopyalayıp buraya yapıştır.'; boya(); return $('blC').focus(); } if (v !== S.cid) S = { ...bos(), cid: v }; kaydet(); acikAyar = false; durum.hata = ''; giris(); boya(); }
if (UYGUN) {
  dg.onclick = ac; $('blX').onclick = kapat; P.addEventListener('click', e => { if (e.target === P) kapat(); }); P.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') kapat(); });
  $('blF').onsubmit = e => { e.preventDefault(); kimlikAl(); }; $('blO').onclick = () => { durum.hata = ''; giris(); boya(); }; $('blK').onclick = () => { acikAyar = true; $('blC').value = S.cid; durum.hata = ''; boya(); }; $('blI2').onclick = () => { S.hep = true; kaydet(); arka(); boya(); };
  $('blP').onclick = async () => { const d = $('blP'); try { await navigator.clipboard.writeText(DON); yz(d, 'Kopyalandı'); } catch { getSelection().selectAllChildren($('blU')); yz(d, 'Seçtim, kopyala'); } setTimeout(() => yz(d, 'Kopyala'), 2500); };
  $('blZ').onclick = () => { for (const t of Object.values(st.tracks)) if (t.uzak) { delete t.uzak; t.missing = true; } S = { ...bos(), cid: S.cid }; R = new Map(); Object.assign(durum, { hata: '', yer: null, dolu: false }); kaydet(); kapat(); boya(); tazele(true); toast('Bu cihazın bağlantısı kesildi. Şarkıların Dropbox’ta duruyor.', 5000); };
  addEventListener('storage', e => { if (e.key === 'kabin-bl-don' && e.newValue) donus(); }); try { new BroadcastChannel('kabin-bl').onmessage = () => donus(); } catch {}
  document.addEventListener('visibilitychange', () => { donus(); bak(); }); addEventListener('online', () => { durum.z = 0; bak(); }); setInterval(bak, 60000);
}
/* İlk şarkılar eklenince bir kez hatırlatır. */
function hatirlat(n) { if (!UYGUN || bagli() || !cid() || oku('kabin-bl-hat')) return false; yaz('kabin-bl-hat', 1); toast(`${n > 1 ? n + ' şarkı' : 'Şarkı'} hazır. Her bilgisayarda çıksın ister misin?`, 9000, { ad: 'Hep kalsın', yap: ac }); return true; }
return { var: id => UYGUN && !!S.b[id], indir, degisti, sil, esitle, hatirlat, ac, bagli, say, basla() { donus(); boya(); esitle(); }, durum, get S() { return S; }, get R() { return R; } };
};
