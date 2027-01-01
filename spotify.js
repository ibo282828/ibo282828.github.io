/* Spotify: herkes kendi hesabına girer, seçtiği liste masadaki şarkı listesinde görünür.
   Şarkılar Spotify'ın kendi çalarıyla, tek tek çalar. Kuralları başka bir sesle karışmasını yasaklar: masa çalınca Spotify, Spotify çalınca masa durur.
   Dosyası eklenen şarkı, listedeki yerine kendiliğinden oturur ve masada geçişlerle çalar. */
'use strict';
self.SPOTIFY_KUR = api => {
const { $, el, M, st, toast, mmss, addFiles, kimlikDosya, small, etiket, nameOf } = api;
const KIMLIK = '476406c954cf4f8f9754f4f431a69e85'; // Kabin'in Spotify'daki numarası (Client ID). Gizli değildir; doluysa kimse ayar yapmaz, doğrudan giriş açılır.
const HESAP = 'https://accounts.spotify.com/', API = 'https://api.spotify.com/v1/', IZIN = 'playlist-read-private playlist-read-collaborative user-library-read streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state', DON = new URL('spotify.html', location.href.split(/[?#]/)[0]).href, UYGUN = /(^|\.)github\.io$|^127\.0\.0\.1$|^localhost$/.test(location.hostname);
const oku = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, yaz = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
/* cid kimlik, rt ve at giriş anahtarları, liste seçilen liste, L şarkıları, elle: elle eşlenenler, es: son eşleşme */
const bos = () => ({ cid: '', rt: '', at: '', iz: '', son: 0, ad: '', liste: null, im: '', z: 0, L: [], elle: {}, es: {}, kapali: false });
let S = { ...bos(), ...oku('kabin-sp') }; const kaydet = () => yaz('kabin-sp', S), cid = () => KIMLIK || S.cid, bagli = () => !!S.rt, durum = { is: '', listeler: null, hata: '' };

/* ---------- giriş: Spotify kendi penceresinde açılır, müzik kesilmez ---------- */
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), zar = n => b64(crypto.getRandomValues(new Uint8Array(n))); let hz = null;
async function hazirla() { const v = zar(48), d = zar(12); hz = { v, d, c: b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))) }; return hz; }
async function giris(cal) {
  const h = hz || await hazirla(); hz = null; const u = HESAP + 'authorize?' + new URLSearchParams({ client_id: cid(), response_type: 'code', redirect_uri: DON, state: h.d, scope: IZIN, code_challenge_method: 'S256', code_challenge: h.c }), ev = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  yaz('kabin-sp-bek', { v: h.v, d: h.d, pen: !ev, cal }); const w = !ev && open(u, 'kabin-sp', small ? '' : 'popup,width=500,height=760'); if (!w) { yaz('kabin-sp-bek', { v: h.v, d: h.d, pen: false, cal }); location.href = u; } hazirla().catch(() => {});
}
async function anahtar(g) {
  const r = await fetch(HESAP + 'api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cid(), ...g }) }), j = await r.json().catch(() => ({}));
  if (!r.ok) { if (j.error === 'invalid_grant' && g.refresh_token) { S.rt = S.at = ''; kaydet(); throw Error('giris'); } throw Error(/^invalid_client/.test(j.error) ? 'kimlik' : 'spotify'); }
  S.at = j.access_token; S.son = Date.now() + (j.expires_in || 3600) * 1000; if (j.refresh_token) S.rt = j.refresh_token; if (j.scope) S.iz = j.scope; kaydet();
}
async function donus() {
  const r = oku('kabin-sp-don'); if (!r) return; yaz('kabin-sp-don'); const b = oku('kabin-sp-bek'); if (!b || r.d !== b.d) return; yaz('kabin-sp-bek'); if (b.cal) return donCal(r, b); ac();
  if (!r.k) { durum.hata = r.h === 'access_denied' ? 'İzin vermediğin için bağlanmadı. İstersen yeniden dene.' : 'Spotify girişi tamamlamadı, bir daha dene.'; return boya(); }
  durum.hata = ''; durum.is = 'Bağlanıyor'; boya(); try { await anahtar({ grant_type: 'authorization_code', code: r.k, redirect_uri: DON, code_verifier: b.v }); } catch (e) { durum.is = ''; durum.hata = soz(e); return boya(); }
  S.ad = ''; try { S.ad = (await al('me')).display_name || ''; } catch {} kaydet(); durum.is = ''; listeler(); calHazir();
}
/* Bir şarkıya basınca istenen izinden dönüş: pencere açılmaz, şarkı çalmaya başlar. */
async function donCal(r, b) {
  if (!r.k) return toast(r.h === 'access_denied' ? 'İzin vermediğin için çalamadım. Şarkıya basıp yeniden deneyebilirsin.' : 'Spotify girişi tamamlamadı, şarkıya bir daha bas.', 6000);
  try { await anahtar({ grant_type: 'authorization_code', code: r.k, redirect_uri: DON, code_verifier: b.v }); } catch (e) { return toast(soz(e), 6000); } ver_++; M.listele(); calHazir(); cal(b.cal);
}
const soz = e => ({ kimlik: 'Client ID yanlış görünüyor. Spotify’daki sayfadan yeniden kopyala.', giris: 'Spotify girişinin süresi dolmuş. Bir kez daha giriş yap.', yasak: 'Spotify bu hesaba izin vermedi. Kabin’i Spotify’a tanıtan Premium hesapla gir.', liste: 'Spotify bu listeyi vermiyor. Kendi yaptığın bir listeyi seç.', cok: 'Spotify şu an yoğun, biraz sonra yeniden dene.' })[e.message] || 'Spotify’a ulaşılamadı. İnternetini kontrol edip yeniden dene.';

/* ---------- Spotify'dan okuma ---------- */
let yenile = null; const dur = n => new Promise(r => setTimeout(r, n));
const jeton = async () => { if (!S.rt) throw Error('giris'); if (Date.now() > S.son - 60000) await (yenile ||= anahtar({ grant_type: 'refresh_token', refresh_token: S.rt }).finally(() => { yenile = null; })); return S.at; };
async function al(yol, n = 0, yap) {
  await jeton(); const u = yol.startsWith(API) ? yol : API + yol, r = await fetch(u, { headers: { Authorization: 'Bearer ' + S.at, ...(yap ? { 'Content-Type': 'application/json' } : {}) }, ...(yap ? { method: 'PUT', body: JSON.stringify(yap) } : {}) }); if (r.ok) return yap ? {} : r.json();
  if (r.status === 401 && !n) { S.son = 0; return al(yol, 1, yap); } if (r.status === 429) { if (n > 1) throw Error('cok'); await dur(Math.min(20, +r.headers.get('retry-after') || 4) * 1000); return al(yol, n + 1, yap); }
  throw Error({ 401: 'giris', 403: 'yasak', 404: 'yok' }[r.status] || 'spotify');
}
async function hepsi(yol, son) { const A = []; for (let u = yol; u && A.length < son;) { const j = await al(u); A.push(...(j.items || [])); u = j.next && j.next.startsWith(API) ? j.next : ''; } return A; }
async function listeler() {
  durum.is = 'Listelerin geliyor'; durum.hata = ''; boya();
  try { const [P, B] = await Promise.all([hepsi('me/playlists?limit=50', 500), al('me/tracks?limit=1').catch(() => null)]); durum.listeler = [...(B && B.total ? [{ id: 'begen', ad: 'Beğenilen şarkılar', n: B.total, url: 'https://open.spotify.com/collection/tracks' }] : []), ...P.filter(Boolean).map(p => ({ id: p.id, ad: p.name || 'Adsız liste', n: (p.items || p.tracks || {}).total, url: (p.external_urls || {}).spotify }))]; }
  catch (e) { durum.hata = soz(e); } durum.is = ''; boya();
}
const sarki = x => { const t = x && (x.item || x.track); return t && t.name && t.type !== 'episode' ? { i: t.id || 'y' + BAGLA.duz(t.name + ' ' + (t.artists || []).map(a => a.name)), a: t.name.slice(0, 120), k: (t.artists || []).map(a => a.name).filter(Boolean).join(', ').slice(0, 120), s: Math.round((t.duration_ms || 0) / 1000), u: (t.external_urls || {}).spotify || '' } : null; };
/* Seçili listeyi okur. Değişmemişse tek istekle döner. */
let cekS = null; const cek = ilk => cekS ||= cek_(ilk).finally(() => { cekS = null; });
async function cek_(ilk) {
  const l = S.liste; if (!l || l.id === 'metin' || !bagli()) return 0; const beg = l.id === 'begen', p = await (beg ? al('me/tracks?limit=1') : al(`playlists/${l.id}?fields=name,snapshot_id`)), im = beg ? `${p.total} ${((p.items[0] || {}).added_at) || ''}` : p.snapshot_id || ''; if (S.liste !== l) return 0;
  S.z = Date.now(); if (!ilk && im && im === S.im) { kaydet(); return 0; } const ham = await hepsi(beg ? 'me/tracks?limit=50' : `playlists/${l.id}/items?limit=50`, 3000); if (S.liste !== l) return 0;
  if (!beg && p.name) l.ad = p.name; const eski = new Map(S.L.map(x => [x.i, x])), gor = new Set(), L = ham.map(sarki).filter(x => x && !gor.has(x.i) && gor.add(x.i)); for (const x of L) if (eski.has(x.i) && eski.get(x.i).g) x.g = 1; const yeni = L.filter(x => !eski.has(x.i)).length; S.L = L; S.im = im; ver_++; kaydet(); M.listele(); return yeni;
}
function tazele() { if (document.visibilityState !== 'visible' || S.kapali || !S.liste || !bagli() || Date.now() - S.z < 60000) return; cek().then(n => { if (n) toast(`Spotify listene eklediğin ${n} şarkı buraya da geldi.`, 5000); }, e => { if (e.message === 'giris') M.listele(); S.z = Date.now(); }); }
async function sec(l) {
  if (durum.is) return; durum.is = `${l.ad} geliyor`; durum.hata = ''; boya(); const e = { liste: S.liste, L: S.L, im: S.im, es: S.es, elle: S.elle, kapali: S.kapali };
  Object.assign(S, { liste: { id: l.id, ad: l.ad, url: l.url }, im: '', L: [], es: {}, kapali: false }); try { await cek_(true); durum.is = ''; kapat(); geldi(); } catch (x) { Object.assign(S, e); ver_++; kaydet(); durum.is = ''; durum.hata = soz(/^(yasak|yok)$/.test(x.message) ? Error('liste') : x); boya(); M.listele(); }
}
function geldi() { const n = S.L.length, h = hazir().length; toast(!n ? 'Bu liste boş görünüyor.' : `${S.liste.ad}: ${n} şarkı geldi.${h ? ` ${h} tanesinin sesi zaten sende.` : ''}`, 5000); if (n) { sekme(true); M.spAc(); } const k = $('spK'); if (n && !k.hidden) { if (api.sarkilar) api.sarkilar(); requestAnimationFrame(() => k.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); } }

/* ---------- şarkı ile dosyayı eşleme: şarkı adı geçmeli, yanında sanatçı ya da süre de tutmalı ---------- */
const BAGL = /\s(?:-|–)\s/, dz = s => BAGLA.duz(s.replace(/['’‘`´]/g, '')), oz = a => dz(a.replace(/[([].*?[)\]]/g, ' ').split(BAGL)[0].replace(/\s(feat|ft)\.?\s.*$/i, '')) || dz(a), gec = (t, k) => !!k && t.includes(` ${k} `);
let ver_ = 0, esIm = '', ES = new Map(); const hzS = new Map(), hzT = new Map(), once = (m, k, f) => { let v = m.get(k); if (!v) { if (m.size > 6000) m.clear(); m.set(k, v = f()); } return v; };
/* Adlar bir kez sadeleştirilir, sonra hep aynısı kullanılır: binlerce şarkıda da müzik takılmasın. */
const sade = (a, k) => once(hzS, a + '\n' + k, () => { const o = oz(a), d = dz(a).split(' '), kim = k.split(/,|&/).map(dz).filter(Boolean), ow = o.split(' '); return { o, kim, ek: d.filter(w => !ow.includes(w)), bil: new Set([...d, ...kim.join(' ').split(' ')]) }; });
const sadeT = t => once(hzT, (t.artist || '') + '\n' + t.name, () => { const d = dz(`${t.artist || ''} ${t.name}`); return { d, T: ` ${d} `, w: d.split(' ') }; });
function puan(x, t) {
  const D = sadeT(t); let en = 0;
  for (let y = 0; y < (x.t ? 2 : 1); y++) { const n = y ? sade(x.k, x.a) : sade(x.a, x.k); if (!gec(D.T, n.o)) continue; const f = x.s && t.an ? Math.abs(x.s - t.an.dur) : 999, sa = n.kim.some(z => gec(D.T, z)), p = sa ? 10 : f <= 3 && n.o.length > 3 ? 6 : D.d === n.o ? 3 : 0; if (p) en = Math.max(en, p + (f <= 3 ? 4 : 0) + n.ek.filter(w => gec(D.T, w)).length * 2 - D.w.filter(w => !n.bil.has(w)).length * 0.3); }
  return en;
}
function esle() {
  const A = Object.values(st.tracks).filter(t => !t.demo && !t.err), im = ver_ + '|' + A.map(t => `${t.id}${t.name}${t.artist || ''}${t.silik ? 1 : 0}${t.an ? 1 : 0}`).join(); if (im === esIm) return ES; esIm = im; const E = new Map(), dolu = new Set(), ver = (x, t) => { E.set(x.i, t); dolu.add(t.id); }, P = [];
  for (const x of S.L) { const t = S.elle[x.i] && st.tracks[S.elle[x.i]]; if (t && !t.err && !dolu.has(t.id)) ver(x, t); } for (const x of S.L) if (!E.has(x.i)) for (const t of A) { const p = puan(x, t); if (p > 0) P.push([p, x, t]); }
  P.sort((a, b) => b[0] - a[0]); for (const [, x, t] of P) if (!E.has(x.i) && !dolu.has(t.id)) ver(x, t);
  const es = {}; for (const x of S.L) { const t = E.get(x.i), on = S.es[x.i]; if (t) { es[x.i] = t.id; if (!t.silik) delete x.g; } else if (on && !st.tracks[on]) x.g = 1; } // listeden kaldırılan şarkı, bekleyenlere geri dönmez
  if (JSON.stringify(es) !== JSON.stringify(S.es)) { S.es = es; kaydet(); } return ES = E;
}
const hazir = () => { const E = esle(); return S.L.map(x => E.get(x.i)).filter(t => t && t.an && !t.busy && !t.missing && !t.silik); };

/* ---------- Spotify'ın kendi çaları: Premium hesapla, tek tek çalar ---------- */
const uri = x => /^[A-Za-z0-9]{22}$/.test(x.i) ? 'spotify:track:' + x.i : (m => m ? 'spotify:track:' + m[1] : '')(/open\.spotify\.com\/track\/([A-Za-z0-9]{22})/.exec(x.u || '')), calar = () => UYGUN && !!cid() && (bagli() || !!S.liste && S.liste.id !== 'metin'), izinli = () => UYGUN && bagli() && /\bstreaming\b/.test(S.iz);
const C = { p: null, id: '', s: null, ist: '', biz: false, soz: null }, SIMGE = { cal: 'M7 4.5v15l12-7.5z', dur: 'M6 5h4.2v14H6zM13.8 5H18v14h-4.2z', once: 'M6 5h2.4v14H6zM19 5v14L9.4 12z', son: 'M15.6 5H18v14h-2.4zM5 5l9.6 7L5 19z', kap: 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z' }, sim = (ad, k, f, c) => { const b = el('button', { type: 'button', className: c || '', 'aria-label': ad, title: ad, on: { click: f } }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SIMGE[k]}"/></svg>`; return b; };
const calSoz = e => ({ premium: 'Spotify’dan çalmak için hesabın Premium olmalı.', tarayici: 'Bu tarayıcı Spotify’ı çalamıyor. Chrome, Edge ya da Safari ile dene.', izin: 'Spotify çalma iznini kabul etmedi. Şarkıya basıp yeniden giriş yap.', yasak: 'Spotify bu şarkıyı burada çaldırmadı. Başka bir şarkı dene.', yok: 'Spotify çaları hazır değil. Birkaç saniye sonra yeniden bas.', basla: 'Tarayıcı sesi kendisi başlatmadı. Çal’a bir kez bas.' })[e.message] || soz(e);
/* Ekrandaki küçük çalar. Kapak, ad ve Spotify bağlantısı hep görünür. */
const pK = el('a', { target: '_blank', rel: 'noopener', className: 'spk' }, el('img', { alt: '', width: 56, height: 56 })), pA = el('b'), pS = el('span'), pN = el('a', { target: '_blank', rel: 'noopener', className: 'spw' }), pO = sim('Çal', 'cal', () => cevir(), 'hot'), pR = el('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Şarkının içinde gez' }), pZ = el('span', { className: 'spz' }), pD = el('button', { type: 'button', textContent: 'Dosyasını ekle', on: { click: () => { const x = simdi(); if (x) { hedef = x.i; $('spF').click(); } } } });
const PB = el('div', { id: 'spP', role: 'region', 'aria-label': 'Spotify çaları', hidden: true }, pK, el('div', { className: 'spt' }, pN, pA, pS), sim('Kapat', 'kap', () => kapatC(), 'spx'), el('div', { className: 'spg' }, pR, pZ), el('div', { className: 'spu2' }, sim('Önceki şarkı', 'once', () => C.p && C.p.previousTrack()), pO, sim('Sonraki şarkı', 'son', () => C.p && C.p.nextTrack()), pD)); document.body.insertBefore(PB, $('toast').parentNode === document.body ? $('toast') : null);
const simdi = () => C.s && S.L.find(x => x.i === C.s.i || x.i === C.s.j), poz = () => C.s ? Math.min(C.s.sur, C.s.poz + (C.s.dur ? 0 : performance.now() - C.s.t)) : 0; let tut = 0;
function calBoya() {
  const s = C.s, x = simdi(); PB.hidden = !s && !C.ist; for (const r of $('spL').querySelectorAll('.spr')) { const on = !!(x && r.dataset.s === x.i), b = r.querySelector('.spc'); r.classList.toggle('cal', on); if (b) { const a = on && s && !s.dur ? 'Durdur' : 'Çal'; yz(b, a); b.classList.toggle('dur', a === 'Durdur'); } } if (PB.hidden) return;
  yz(pN, C.ist ? 'Spotify açılıyor…' : s.dur ? 'Spotify, durdu' : 'Spotify’dan çalıyor'); const b = C.ist && S.L.find(y => y.i === C.ist); yz(pA, b ? b.a : s ? s.a : ''); yz(pS, b ? b.k : s ? s.k : ''); PB.classList.toggle('bek', !!C.ist); const du = !!s && !s.dur && !C.ist; if (pO.dataset.d !== String(du)) { pO.dataset.d = du; pO.setAttribute('aria-label', du ? 'Durdur' : 'Çal'); pO.title = du ? 'Durdur' : 'Çal'; pO.querySelector('path').setAttribute('d', SIMGE[du ? 'dur' : 'cal']); }
  const im = pK.firstChild, kp = s && !b ? s.kp : ''; if (im.getAttribute('src') !== kp) kp ? im.setAttribute('src', kp) : im.removeAttribute('src'); const u = s && s.u || b && b.u || S.liste && S.liste.url || 'https://open.spotify.com/'; pK.href = pN.href = u; pK.setAttribute('aria-label', 'Spotify’da aç'); pD.hidden = !x; akis();
}
function akis() { const s = C.s; if (!s) { pR.value = 0; return yz(pZ, ''); } const p = poz(); if (!tut) pR.value = s.sur ? p / s.sur * 1000 : 0; yz(pZ, `${mmss((tut ? pR.value / 1000 * s.sur : p) / 1000)} / ${mmss(s.sur / 1000)}`); }
pR.addEventListener('input', () => { tut = 1; akis(); }); pR.addEventListener('change', () => { tut = 0; if (C.s && C.p) { C.s.poz = pR.value / 1000 * C.s.sur; C.s.t = performance.now(); C.p.seek(Math.round(C.s.poz)); } });
setInterval(() => { if (!C.s || C.s.dur) return; if (api.masaCalar()) return sus(); if (!PB.hidden) akis(); }, 400);
/* Masa ile Spotify hiç üst üste binmez: Spotify çalarken masanın sesi kapalıdır, masa açılınca Spotify durur. */
function masaKis() { const c = api.ses(); if (c && !c.spB) { c.spB = 1; c.addEventListener('statechange', () => { if (c.state === 'running') sus(); }); } if (c && c.state === 'running') { C.biz = true; c.suspend(); } }
function masaAc() { const c = api.ses(); if (C.biz && c && c.state !== 'closed') c.resume(); C.biz = false; }
function sus() { if (!C.s || C.s.dur) return; C.s.poz = poz(); C.s.dur = true; if (C.p) C.p.pause(); masaAc(); calBoya(); toast('Masa çalınca Spotify durdu.'); }
function durumGel(d) {
  const t = d && d.track_window && d.track_window.current_track; if (d && d.paused && !C.s && !C.ist) return; if (!t) { C.s = null; masaAc(); return calBoya(); } if (!d.paused && api.masaCalar()) { C.p.pause(); d = { ...d, paused: true }; }
  const on = C.s && !C.s.dur; C.s = { i: t.id, j: t.linked_from && t.linked_from.id, a: t.name || '', k: (t.artists || []).map(a => a.name).join(', '), kp: (((t.album || {}).images || []).slice().sort((a, b) => (a.width || 300) - (b.width || 300)).find(g => (g.width || 300) >= 100) || {}).url || '', u: t.id ? 'https://open.spotify.com/track/' + t.id : '', poz: d.position || 0, sur: d.duration || t.duration_ms || 0, dur: !!d.paused, t: performance.now() };
  if (!d.paused) { C.ist = ''; masaKis(); } else if (on) masaAc(); calBoya();
}
function calHazir() { if (api.yt) api.yt(!izinli()); if (izinli()) kur().catch(() => {}); }
const kur = () => C.soz ||= new Promise((ok, no) => {
  const bozul = k => { no(Error(k)); if (C.id) { C.soz = null; C.id = ''; C.ist = ''; C.s = null; if (C.p) C.p.disconnect(); calBoya(); toast(calSoz(Error(k)), 7000); } }, bas = () => {
    const p = C.p = new self.Spotify.Player({ name: 'Kabin', volume: 0.9, getOAuthToken: f => { jeton().then(f, () => {}); } }); p.addListener('ready', e => { C.id = e.device_id; ok(); }); p.addListener('not_ready', () => { C.id = ''; }); p.addListener('player_state_changed', d => { if (C.p === p) durumGel(d); });
    p.addListener('initialization_error', () => bozul('tarayici')); p.addListener('authentication_error', () => { S.iz = ''; kaydet(); bozul('izin'); }); p.addListener('account_error', () => bozul('premium')); p.addListener('playback_error', () => { if (C.ist) { C.ist = ''; calBoya(); } toast(calSoz(Error('yasak')), 6000); }); p.addListener('autoplay_failed', () => { C.ist = ''; calBoya(); toast(calSoz(Error('basla')), 6000); });
    p.connect().then(v => { if (!v) bozul('spotify'); }, () => bozul('spotify')); };
  setTimeout(() => no(Error('spotify')), 20000); if (self.Spotify && self.Spotify.Player) return bas(); self.onSpotifyWebPlaybackSDKReady = bas; const s = el('script', { src: 'https://sdk.scdn.co/spotify-player.js' }); s.onerror = () => { s.remove(); no(Error('spotify')); }; document.head.append(s);
}).catch(e => { C.soz = null; if (C.p) { C.p.disconnect(); C.p = null; } throw e; });
/* Çal: izin yoksa önce Spotify sorar. Masa çalıyorsa önce sana sorar, müzik habersiz kesilmez. */
async function cal(i, zorla) {
  const x = S.L.find(y => y.i === i && uri(y)) || S.L.find(uri); if (!x) return toast('Bu listede Spotify’dan çalınabilecek şarkı yok.'); const s = C.s, bu = simdi() === x; if (bu && !C.ist && !zorla && izinli()) return cevir();
  if (!izinli()) { toast('Çalmak için Spotify bir kez izin soracak. Kabul edince şarkı başlar.', 8000); return giris(x.i); } if (C.p && C.p.activateElement) C.p.activateElement();
  if (api.masaCalar()) { if (!zorla) return toast('Masada müzik çalıyor. Spotify başlayınca masa durur.', 8000, { ad: 'Masayı durdur, çal', yap: () => cal(x.i, 1) }); } api.masaDur(); $('toast').classList.remove('on'); if (s && !s.dur) { s.dur = true; C.p.pause(); } C.ist = x.i; calBoya();
  try {
    await kur(); for (let n = 0; !C.id && n < 25; n++) await dur(200); if (C.ist !== x.i) return; if (!C.id) throw Error('yok'); const l = S.liste, sira = l.id === 'begen' || l.id === 'metin' ? null : { context_uri: 'spotify:playlist:' + l.id, offset: { uri: uri(x) } }, tek = { uris: S.L.slice(S.L.indexOf(x)).map(uri).filter(Boolean).slice(0, 100) }, yol = 'me/player/play?device_id=' + encodeURIComponent(C.id);
    for (let n = 0; ; n++) { try { await al(yol, 0, sira && n < 3 ? sira : tek); break; } catch (e) { if (n > 5 || !/^(yok|spotify|yasak)$/.test(e.message)) throw e; if (C.ist !== x.i) return; await dur(700); } }
    al('me/player/shuffle?state=false&device_id=' + encodeURIComponent(C.id), 0, {}).catch(() => {}); setTimeout(() => { if (C.ist === x.i) { C.ist = ''; calBoya(); if (!C.s || C.s.dur) toast(calSoz(Error('basla')), 6000); } }, 9000);
  } catch (e) { if (C.ist === x.i) C.ist = ''; calBoya(); toast(calSoz(e), 7000); if (e.message === 'giris') M.listele(); }
}
function cevir() { const s = C.s; if (!s || !C.p) return; if (!s.dur) return C.p.pause(); if (api.masaCalar()) return toast('Masada müzik çalıyor. Spotify başlayınca masa durur.', 8000, { ad: 'Masayı durdur, çal', yap: () => { api.masaDur(); cevir(); } }); if (C.p.activateElement) C.p.activateElement(); api.masaDur(); C.p.resume(); }
function kapatC() { if (C.p && C.s && !C.s.dur) C.p.pause(); C.ist = ''; C.s = null; masaAc(); calBoya(); }

/* ---------- masadaki liste ---------- */
const acikMi = () => !!S.liste && !S.kapali && !!S.L.length, yz = (e, s) => { if (e.textContent !== s) e.textContent = s; }; let cizIm = '', hedef = '';
function ciz(q, kendi, gor) {
  const k = $('spK'); k.hidden = !acikMi() || gor === 'caldi' || gor === 'uyan'; if (k.hidden) return; const sek = gor === 'sp', E = esle(), W = S.L.map((x, i) => [x, i + 1]).filter(([x]) => !x.g && !E.has(x.i)), h = hazir().length, HP = sek ? S.L.map((x, i) => [x, i + 1]).filter(([x]) => !x.g) : W, G = q ? HP.filter(([x]) => BAGLA.duz(x.k + ' ' + x.a).includes(q)) : HP, p = k.parentNode, ust = sek || !kendi, sur = matchMedia('(hover:none)').matches;
  if (ust ? p.firstElementChild !== k : p.lastElementChild !== k) ust ? p.prepend(k) : p.append(k); $('ozS').hidden = false; if (G.length) $('mBos').hidden = true; if (HP.length > 7) $('mQ').parentNode.hidden = false; $('spK').classList.toggle('tam', !HP.length);
  yz($('spA'), S.liste.ad); yz($('spN'), !W.length ? `${h} şarkının hepsi hazır.` : `${h ? `${h} şarkı hazır, ${W.length} şarkı` : `${W.length} şarkı`} ${calar() ? `Spotify’dan tek tek çalar, geçiş olmaz. Geçişle çalması için dosyası gerekir. ${sur ? 'Dosyası sendeyse Şarkı ekle’den seç' : 'Dosyası bilgisayarındaysa Dosyalarımı bul’a bas'}.` : `sesini bekliyor. ${sur ? 'Şarkı ekle’den ses dosyalarını seç' : 'Dosyalarımı bul’a bas ya da dosyaları bu sayfaya sürükle'}, her biri kendi yerine oturur.`}`); $('spZ').hidden = !calar() || !S.L.some(uri); $('spZ').classList.toggle('hot', !h); if (calar() && !izinli() && !hz && crypto.subtle) hazirla().catch(() => {}); $('spC').hidden = h < 2; klsBoya(); $('spO').hidden = !S.liste.url; if (S.liste.url) $('spO').href = S.liste.url; $('spY').hidden = bagli() || S.liste.id === 'metin';
  const im = ver_ + (calar() ? 'c' : '') + G.map(([x, i]) => x.i + i + (E.has(x.i) ? 'h' : '')).join(); if (im === cizIm && $('spL').children.length === G.length) return; cizIm = im;
  $('spL').replaceChildren(...G.map(([x, i]) => el('li', { className: 'spr', 'data-s': x.i }, el('span', { className: 'spi', textContent: String(i) }), el('div', { className: 'spn' }, el('b', { textContent: x.a }), el('span', { textContent: x.k })), el('span', { className: 'sps', textContent: x.s ? mmss(x.s) : '' }), calar() && uri(x) ? el('button', { type: 'button', className: 'spc', textContent: 'Çal', 'aria-label': `${x.a}: Spotify’dan çal`, on: { click: () => cal(x.i) } }) : el('i'), x.u ? el('a', { href: x.u, target: '_blank', rel: 'noopener', textContent: 'Spotify’da dinle' }) : el('span'), E.has(x.i) ? el('span', { className: 'spm', textContent: 'Masada hazır' }) : bedava(x) ? el('a', { className: 'spe', href: bedava(x).d, target: '_blank', rel: 'noopener', title: `${bedava(x).r}. DJ’in kendi sayfası açılır, oradan bedava indirirsin.`, textContent: 'Bedava remixi' }) : el('button', { type: 'button', className: 'spd', textContent: 'Dosyasını seç', 'aria-label': `${x.a}: ses dosyasını seç`, on: { click: () => { hedef = x.i; $('spF').click(); } } })))); calBoya();
}
/* Bir satıra elle verilen dosya: adı ne olursa olsun o şarkı sayılır. */
function ver(i, f) { const x = S.L.find(y => y.i === i); if (!x || !f) return; addFiles([f]); const t = st.tracks[kimlikDosya(f)] || Object.values(st.tracks).find(t => !t.demo && !t.silik && t.size === f.size); if (!t) return; if (!x.t) { t.name = x.a.slice(0, 80); t.artist = x.k.slice(0, 60); } if (t.an && !t.busy) api.saveTrack(t); S.elle[i] = t.id; delete x.g; ver_++; kaydet(); M.listele(); }
/* ---------- bilgisayardaki dosyaları bulma: seçilen klasörde listedeki şarkılar aranır, yalnız onlar eklenir ---------- */
const SES = /\.(mp3|wav|m4a|flac|ogg|aac|opus|aiff?)$/i, tel = /iPhone|iPad|Android/.test(navigator.userAgent) || matchMedia('(hover:none)').matches, kls = { h: null, izin: false, is: false, son: 0, oku: new Map() };
const eksik = () => { const E = esle(); return S.L.filter(x => !x.g && !E.has(x.i)); };
async function* gez(d, yol, n) { for await (const h of d.values()) { if (h.kind === 'directory') { if (n < 7 && !h.name.startsWith('.')) yield* gez(h, yol + h.name + '/', n + 1); } else if (SES.test(h.name)) yield [h, yol + h.name]; } }
async function bulEkle(D, sessiz) {
  const W = eksik(), A = [], P = [], dX = new Set(), dA = new Set(), al = []; if (!W.length) return { n: 0, t: 0 };
  for await (const [h, yol] of D) {
    let r = kls.oku.get(yol); if (!r) { const y = yol.split('/').slice(0, -1).slice(-2).join(' '), n = nameOf(h.name); r = { t: { name: n.name, artist: n.artist || y } }; if (!W.some(x => puan(x, r.t) >= 10)) try { const f = h.getFile ? await h.getFile() : h, e = etiket(await f.slice(0, 131072).arrayBuffer()); if (e) r.t = e; } catch {} kls.oku.set(yol, r); }
    A.push([h, r.t]); if (A.length % 50 === 0) { yz($('spB'), `Bakıyorum: ${A.length} dosya`); await new Promise(o => setTimeout(o)); }
  }
  for (let i = 0; i < A.length; i++) { for (const x of W) { const p = puan(x, A[i][1]); if (p > 0) P.push([p, x, A[i]]); } if (i % 100 === 99) await new Promise(o => setTimeout(o)); } P.sort((a, b) => b[0] - a[0]);
  for (const [, x, a] of P) if (!dX.has(x) && !dA.has(a)) { dX.add(x); dA.add(a); try { const f = a[0].getFile ? await a[0].getFile() : a[0]; const t = st.tracks[kimlikDosya(f)]; if (f.size && !(sessiz && t && t.err)) al.push([x, f]); } catch {} }
  if (al.length) { addFiles(al.map(a => a[1])); for (const [x, f] of al) { const t = st.tracks[kimlikDosya(f)]; if (!t) continue; S.elle[x.i] = t.id; if (!t.artist && !x.t) { t.name = x.a.slice(0, 80); t.artist = x.k.slice(0, 60); if (t.an && !t.busy) api.saveTrack(t); } } ver_++; kaydet(); M.listele(); } return { n: al.length, t: A.length };
}
async function bak(D, sessiz) {
  if (kls.is) return; kls.is = true; klsBoya(); let r = { n: 0, t: 0 }, kotu = false; try { r = await bulEkle(D, sessiz); } catch { kotu = true; } kls.is = false; kls.son = Date.now(); klsBoya();
  if (r.n) toast(`${r.n} şarkının dosyasını buldum, hazırlıyorum.`, 5000); else if (!sessiz) toast(kotu ? 'Bu klasörü okuyamadım, başka bir klasör seç.' : !r.t ? 'Bu klasörde ses dosyası yok.' : `${r.t} ses dosyasına baktım, listendeki eksik şarkılar arasında yok.`, 7000);
}
const klsBoya = () => { const b = $('spB'), W = acikMi() ? eksik().length : 0; b.hidden = tel || !W; b.disabled = kls.is; if (!kls.is) yz(b, kls.h ? 'Klasöre yeniden bak' : 'Dosyalarımı bul'); else yz(b, 'Bakıyorum'); b.title = kls.h ? `${kls.h.name} klasörüne bakar. Yeni gelen dosyaları kendisi de görür.` : 'Müzik klasörünü seç. Listendeki şarkılardan dosyası olanları bulup ekler.'; $('spBd').hidden = !kls.h || b.hidden; };
async function klasorSec() { if (!self.showDirectoryPicker) return $('spBf').click(); let h; try { h = await showDirectoryPicker({ id: 'kabin-muzik', startIn: 'music', mode: 'read' }); } catch { return; } kls.h = h; kls.izin = true; kls.oku.clear(); api.klasorYaz(h); bak(gez(h, '', 0)); }
async function klasoreBak() { if (!kls.h) return klasorSec(); try { kls.izin = await kls.h.requestPermission({ mode: 'read' }) === 'granted'; } catch { kls.izin = false; } if (kls.izin) bak(gez(kls.h, '', 0)); }
/* Sayfaya her dönüşte klasöre sessizce bakılır: oraya yeni konan şarkı kendiliğinden gelir. */
const klsTaze = () => { if (kls.h && kls.izin && !kls.is && !document.hidden && Date.now() - kls.son > 4000 && acikMi() && eksik().length) bak(gez(kls.h, '', 0), true); };
/* DJ'in kendi sayfasında bedava verdiği sürüm varsa satırda gösterilir. */
const bedava = x => (self.KATALOG.bedava || []).find(b => (b.yol !== 'pc' || !small) && oz(b.t) === oz(x.a) && b.a.split(/,|&/).some(k => k.trim() && gec(` ${dz(x.k)} `, dz(k))));
const gizle = () => { if (!acikMi()) return null; kapatC(); S.kapali = true; kaydet(); return () => { S.kapali = false; ver_++; kaydet(); }; };

/* ---------- Premium yoksa: listeyi dosyadan ya da yapıştırarak alma ---------- */
function coz(m) {
  m = m.replace(/^\uFEFF/, '').trim(); const ilk = m.split(/\r?\n/, 1)[0], ay = [',', ';', '\t'].sort((a, b) => ilk.split(b).length - ilk.split(a).length)[0], R = [['']]; let tr = false;
  for (let i = 0; i < m.length; i++) { const c = m[i], r = R[R.length - 1]; if (tr) { if (c !== '"') r[r.length - 1] += c; else if (m[i + 1] === '"') { r[r.length - 1] += c; i++; } else tr = false; } else if (c === '"' && !r[r.length - 1]) tr = true; else if (c === ay) r.push(''); else if (c === '\n') R.push(['']); else if (c !== '\r') r[r.length - 1] += c; }
  const b = R[0].map(x => x.trim().toLowerCase()), bul = r => b.findIndex(x => r.test(x)), ia = bul(/^(track ?name|track|title|song|song ?name|name|şarkı|şarkı adı|parça)$/), ik = bul(/^artist|sanatçı/), is = bul(/duration|süre/), iu = bul(/^(track|spotify) ?ur[il]$/), L = [], gor = new Set(), ekle = (a, k, s, u, t) => { const i = 'y' + BAGLA.duz(`${a} ${k}`); if (!a || gor.has(i) || L.length > 2999) return; gor.add(i); L.push({ i, a: a.slice(0, 120), k: k.slice(0, 120), s, u, ...(t ? { t: 1 } : {}) }); };
  if (ia >= 0) for (const r of R.slice(1)) { const s = (r[is] || '').trim(), u = (r[iu] || '').trim().replace(/^spotify:track:/, 'https://open.spotify.com/track/'); ekle((r[ia] || '').trim(), (r[ik] || '').trim().replace(/;/g, ', '), /^\d+:\d+$/.test(s) ? s.split(':').reduce((x, y) => x * 60 + +y, 0) : Math.round(+s > 3600 ? s / 1000 : +s) || 0, /^https:\/\/open\.spotify\.com\//.test(u) ? u : ''); }
  else for (let s of m.split(/\r?\n/)) { s = s.trim().replace(/^\d{1,4}\s*[.)\t]\s*/, ''); if (!s || /^(https?:|spotify:)/i.test(s)) continue; const p = s.split(/\s+[-–—]\s+|\t/); ekle((p.length > 1 ? p.slice(1).join(' - ') : s).trim(), p.length > 1 ? p[0].trim() : '', 0, '', p.length > 1); } return L;
}
function metin(m, ad) { const L = coz(m); if (!L.length) { ac(); durum.hata = /open\.spotify\.com|spotify:track/.test(m) ? 'Yapıştırdığın yalnız bağlantılar, içinde şarkı adı yok. Aşağıdaki siteden listeyi dosya olarak indirip buraya at.' : 'Burada şarkı adı bulamadım. Her satıra bir şarkı yaz.'; return boya(); } Object.assign(S, { liste: { id: 'metin', ad: ad || 'Yapıştırdığın liste', url: '' }, L, im: '', es: {}, kapali: false }); durum.hata = ''; ver_++; kaydet(); kapat(); M.listele(); geldi(); }
const dosya = f => f.text().then(m => metin(m, f.name.replace(/\.[a-z]+$/i, '').replace(/_/g, ' ').trim().slice(0, 60)));

/* ---------- pencere ---------- */
const P = $('spD'); let don = null, acikAyar = false;
function ac() { if (P.hidden) { don = document.activeElement; P.hidden = false; } if (!hz && crypto.subtle) hazirla().catch(() => {}); durum.hata = ''; boya(); if (bagli() && !durum.listeler && !durum.is && UYGUN) listeler(); }
function kapat() { P.hidden = true; acikAyar = false; if (don && don.isConnected) don.focus({ preventScroll: true }); }
function boya() {
  if (P.hidden) return; const ay = UYGUN && !cid() || acikAyar, b = bagli() && !acikAyar; $('spDz').hidden = UYGUN; $('spDa').hidden = !UYGUN || !ay; $('spDg').hidden = !UYGUN || ay || b; $('spDl').hidden = !UYGUN || !b; $('spDk').hidden = !!KIMLIK; yz($('spDh'), durum.hata); $('spDh').hidden = !durum.hata; yz($('spDi'), durum.is ? durum.is + '…' : ''); $('spDi').hidden = !durum.is; yz($('spDu'), DON); yz($('spDb'), S.ad ? `${S.ad} olarak bağlısın. Masada görünecek listeyi seç.` : 'Bağlandın. Masada görünecek listeyi seç.'); $('spDm').open = !UYGUN || $('spDm').open;
  $('spDs').replaceChildren(...(durum.is && !durum.listeler ? [] : durum.listeler || []).map(l => { const s = S.liste && S.liste.id === l.id && !S.kapali; return el('button', { type: 'button', className: s ? 'on' : '', 'aria-pressed': String(!!s), disabled: !!durum.is, on: { click: () => sec(l) } }, el('b', { textContent: l.ad }), el('span', { textContent: l.n == null ? '' : `${l.n} şarkı` })); })); $('spDt').hidden = !!durum.is || !b || !!(durum.listeler && durum.listeler.length); yz($('spDt'), durum.listeler ? 'Hesabında liste görünmüyor. Spotify’da bir liste yapıp yeniden aç.' : '');
}
function kimlikAl() { const v = $('spDc').value.trim(); if (!/^[0-9a-f]{32}$/i.test(v)) { durum.hata = 'Client ID 32 harf ve rakamdan oluşur. Spotify’daki sayfadan kopyalayıp buraya yapıştır.'; boya(); return $('spDc').focus(); } if (v !== S.cid) Object.assign(S, { cid: v, rt: '', at: '', ad: '' }); kaydet(); acikAyar = false; durum.hata = ''; giris(); boya(); }
$('spG').onclick = ac; $('mSp').onclick = () => { const b = acikMi() && $('mGr').querySelector('[data-g=sp]'); b && b.getAttribute('aria-checked') !== 'true' ? b.click() : ac(); }; $('spL').addEventListener('click', e => { const r = e.target.closest('.spr'), b = r && r.querySelector('.spc'); if (b && !e.target.closest('button,a') && !(r.classList.contains('cal') && C.s && !C.s.dur)) b.click(); }); $('spY').onclick = () => { ac(); giris(); }; $('spC').before(el('button', { type: 'button', id: 'spZ', hidden: true, textContent: 'Listeyi Spotify’dan çal', on: { click: () => cal() } })); $('spC').before(el('button', { type: 'button', id: 'spB', hidden: true, on: { click: klasoreBak } }), el('button', { type: 'button', id: 'spBd', hidden: true, textContent: 'Başka klasör', on: { click: klasorSec } }), el('input', { type: 'file', id: 'spBf', hidden: true, webkitdirectory: true, multiple: true, on: { change: e => { const F = [...e.target.files].filter(f => SES.test(f.name)).map(f => [f, f.webkitRelativePath || f.name]); e.target.value = ''; kls.oku.clear(); bak((async function* () { yield* F; })()); } } })); $('spX').onclick = kapat; P.addEventListener('click', e => { if (e.target === P) kapat(); }); P.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') kapat(); });
$('spDf').onsubmit = e => { e.preventDefault(); kimlikAl(); }; $('spDo').onclick = () => { durum.hata = ''; giris(); boya(); }; $('spDk').onclick = () => { acikAyar = true; $('spDc').value = S.cid; durum.hata = ''; boya(); };
$('spDy').onclick = async () => { try { await navigator.clipboard.writeText(DON); yz($('spDy'), 'Kopyalandı'); } catch { getSelection().selectAllChildren($('spDu')); yz($('spDy'), 'Seçtim, kopyala'); } setTimeout(() => yz($('spDy'), 'Kopyala'), 2500); };
$('spDx').onclick = () => { kapatC(); if (C.p) C.p.disconnect(); Object.assign(C, { p: null, id: '', soz: null }); S = { ...bos(), cid: S.cid }; durum.listeler = null; ver_++; kaydet(); if (api.yt) api.yt(true); kapat(); M.listele(); toast('Spotify bağlantısı kesildi, bilgileri bu cihazdan silindi.', 5000); };
$('spDp').onclick = () => metin($('spDv').value); $('spDq').onclick = () => $('spDr').click(); $('spDr').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) dosya(f); };
$('spF').onchange = e => { const f = e.target.files[0]; e.target.value = ''; ver(hedef, f); }; /* Spotify sırası: çalan şarkı listedeyse ondan sonrakiyle sürer, çalınmamış öncekiler sona gelir. */
$('spC').onclick = () => { const H = hazir().map(t => t.id), c = M.D.find(d => d.on && d.t), i = c ? H.indexOf(c.t.id) : -1, L = [...H.slice(i + 1), ...H.slice(0, Math.max(0, i)).filter(x => !M.sur.cal.has(x))]; if (!L.length) return toast('Listede çalacak başka hazır şarkı yok.'); for (const d of M.D) if (d.t && !d.on && L.includes(d.t.id)) d.kb = 1; M.siralaUc(L, 'sonra'); };
addEventListener('storage', e => { if (e.key === 'kabin-sp-don' && e.newValue) donus(); }); try { new BroadcastChannel('kabin-sp').onmessage = () => donus(); } catch {}
document.addEventListener('visibilitychange', () => { donus(); tazele(); klsTaze(); }); addEventListener('focus', klsTaze); setInterval(tazele, 300000);
/* Spotify sekmesi: bağlıysa sayfa onunla açılır, Hepsi'ne geçen kişi için öyle kalır. */
const sekme = a => { if (acikMi() && S.sek !== a) { S.sek = a; kaydet(); } };
const basla = () => { basladi = true; if (acikMi() && calar() && S.sek !== false && M.spAc) M.spAc(); donus(); M.listele(); tazele(); calHazir(); if (!tel && self.showDirectoryPicker) api.klasorOku().then(async h => { if (!h || !h.values) return; kls.h = h; try { kls.izin = await h.queryPermission({ mode: 'read' }) === 'granted'; } catch {} klsBoya(); klsTaze(); }); }; let basladi = false;
return { bak, gez, kls, cal, sus, acikMi: () => basladi && acikMi(), sekme, get C() { return C; }, ciz: (...a) => { if (basladi) ciz(...a); }, basla, ac, gizle, ver, dosya, metin, cek, esle, hazir, sec, coz, puan, tazele, get S() { return S; }, durum };
};
