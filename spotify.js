/* Spotify: herkes kendi hesabına girer, seçtiği liste masadaki şarkı listesinde görünür. Yalnız şarkı adları gelir.
   Sesi Spotify vermez, başka şarkıyla karıştırılmasını da yasaklar; ses kullanıcının kendi dosyasından çalar.
   Dosyası eklenen şarkı, listedeki yerine kendiliğinden oturur. */
'use strict';
self.SPOTIFY_KUR = api => {
const { $, el, M, st, toast, mmss, addFiles, kimlikDosya, small } = api;
const KIMLIK = '476406c954cf4f8f9754f4f431a69e85'; // Kabin'in Spotify'daki numarası (Client ID). Gizli değildir; doluysa kimse ayar yapmaz, doğrudan giriş açılır.
const HESAP = 'https://accounts.spotify.com/', API = 'https://api.spotify.com/v1/', IZIN = 'playlist-read-private playlist-read-collaborative user-library-read', DON = new URL('spotify.html', location.href.split(/[?#]/)[0]).href, UYGUN = /(^|\.)github\.io$|^127\.0\.0\.1$|^localhost$/.test(location.hostname);
const oku = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, yaz = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
/* cid kimlik, rt ve at giriş anahtarları, liste seçilen liste, L şarkıları, elle: elle eşlenenler, es: son eşleşme */
const bos = () => ({ cid: '', rt: '', at: '', son: 0, ad: '', liste: null, im: '', z: 0, L: [], elle: {}, es: {}, kapali: false });
let S = { ...bos(), ...oku('kabin-sp') }; const kaydet = () => yaz('kabin-sp', S), cid = () => KIMLIK || S.cid, bagli = () => !!S.rt, durum = { is: '', listeler: null, hata: '' };

/* ---------- giriş: Spotify kendi penceresinde açılır, müzik kesilmez ---------- */
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), zar = n => b64(crypto.getRandomValues(new Uint8Array(n))); let hz = null;
async function hazirla() { const v = zar(48), d = zar(12); hz = { v, d, c: b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))) }; return hz; }
async function giris() {
  const h = hz || await hazirla(); hz = null; const u = HESAP + 'authorize?' + new URLSearchParams({ client_id: cid(), response_type: 'code', redirect_uri: DON, state: h.d, scope: IZIN, code_challenge_method: 'S256', code_challenge: h.c }), ev = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  yaz('kabin-sp-bek', { v: h.v, d: h.d, pen: !ev }); const w = !ev && open(u, 'kabin-sp', small ? '' : 'popup,width=500,height=760'); if (!w) { yaz('kabin-sp-bek', { v: h.v, d: h.d, pen: false }); location.href = u; } hazirla().catch(() => {});
}
async function anahtar(g) {
  const r = await fetch(HESAP + 'api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cid(), ...g }) }), j = await r.json().catch(() => ({}));
  if (!r.ok) { if (j.error === 'invalid_grant' && g.refresh_token) { S.rt = S.at = ''; kaydet(); throw Error('giris'); } throw Error(/^invalid_client/.test(j.error) ? 'kimlik' : 'spotify'); }
  S.at = j.access_token; S.son = Date.now() + (j.expires_in || 3600) * 1000; if (j.refresh_token) S.rt = j.refresh_token; kaydet();
}
async function donus() {
  const r = oku('kabin-sp-don'); if (!r) return; yaz('kabin-sp-don'); const b = oku('kabin-sp-bek'); if (!b || r.d !== b.d) return; yaz('kabin-sp-bek'); ac();
  if (!r.k) { durum.hata = r.h === 'access_denied' ? 'İzin vermediğin için bağlanmadı. İstersen yeniden dene.' : 'Spotify girişi tamamlamadı, bir daha dene.'; return boya(); }
  durum.hata = ''; durum.is = 'Bağlanıyor'; boya(); try { await anahtar({ grant_type: 'authorization_code', code: r.k, redirect_uri: DON, code_verifier: b.v }); } catch (e) { durum.is = ''; durum.hata = soz(e); return boya(); }
  S.ad = ''; try { S.ad = (await al('me')).display_name || ''; } catch {} kaydet(); durum.is = ''; listeler();
}
const soz = e => ({ kimlik: 'Client ID yanlış görünüyor. Spotify’daki sayfadan yeniden kopyala.', giris: 'Spotify girişinin süresi dolmuş. Bir kez daha giriş yap.', yasak: 'Spotify bu hesaba izin vermedi. Kabin’i Spotify’a tanıtan Premium hesapla gir.', liste: 'Spotify bu listeyi vermiyor. Kendi yaptığın bir listeyi seç.', cok: 'Spotify şu an yoğun, biraz sonra yeniden dene.' })[e.message] || 'Spotify’a ulaşılamadı. İnternetini kontrol edip yeniden dene.';

/* ---------- Spotify'dan okuma ---------- */
let yenile = null; const dur = n => new Promise(r => setTimeout(r, n));
async function al(yol, n = 0) {
  if (!S.rt) throw Error('giris'); if (Date.now() > S.son - 60000) await (yenile ||= anahtar({ grant_type: 'refresh_token', refresh_token: S.rt }).finally(() => { yenile = null; }));
  const u = yol.startsWith(API) ? yol : API + yol, r = await fetch(u, { headers: { Authorization: 'Bearer ' + S.at } }); if (r.ok) return r.json();
  if (r.status === 401 && !n) { S.son = 0; return al(yol, 1); } if (r.status === 429) { if (n > 1) throw Error('cok'); await dur(Math.min(20, +r.headers.get('retry-after') || 4) * 1000); return al(yol, n + 1); }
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
function geldi() { const n = S.L.length, h = hazir().length; toast(!n ? 'Bu liste boş görünüyor.' : `${S.liste.ad}: ${n} şarkı geldi.${h ? ` ${h} tanesinin sesi zaten sende.` : ''}`, 5000); const k = $('spK'); if (n && !k.hidden) { if (api.sarkilar) api.sarkilar(); requestAnimationFrame(() => k.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); } }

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

/* ---------- masadaki liste ---------- */
const acikMi = () => !!S.liste && !S.kapali && !!S.L.length, yz = (e, s) => { if (e.textContent !== s) e.textContent = s; }; let cizIm = '', hedef = '';
function ciz(q, kendi, gor) {
  const k = $('spK'); k.hidden = !acikMi() || gor === 'caldi' || gor === 'uyan'; if (k.hidden) return; const E = esle(), W = S.L.map((x, i) => [x, i + 1]).filter(([x]) => !x.g && !E.has(x.i)), h = hazir().length, G = q ? W.filter(([x]) => BAGLA.duz(x.k + ' ' + x.a).includes(q)) : W, p = k.parentNode, ust = !kendi, sur = matchMedia('(hover:none)').matches;
  if (ust ? p.firstElementChild !== k : p.lastElementChild !== k) ust ? p.prepend(k) : p.append(k); $('ozS').hidden = false; if (G.length) $('mBos').hidden = true; if (W.length > 7) $('mQ').parentNode.hidden = false; $('spK').classList.toggle('tam', !W.length);
  yz($('spA'), S.liste.ad); yz($('spN'), !W.length ? `${h} şarkının hepsi hazır.` : `${h ? `${h} şarkı hazır, ${W.length} şarkı` : `${W.length} şarkı`} sesini bekliyor. ${sur ? 'Şarkı ekle’den ses dosyalarını seç' : 'Ses dosyalarını bu sayfaya sürükle'}, her biri kendi yerine oturur.`); $('spC').hidden = h < 2; $('spO').hidden = !S.liste.url; if (S.liste.url) $('spO').href = S.liste.url; $('spY').hidden = bagli() || S.liste.id === 'metin';
  const im = ver_ + G.map(([x, i]) => x.i + i).join(); if (im === cizIm && $('spL').children.length === G.length) return; cizIm = im;
  $('spL').replaceChildren(...G.map(([x, i]) => el('li', { className: 'spr', 'data-s': x.i }, el('span', { className: 'spi', textContent: String(i) }), el('div', { className: 'spn' }, el('b', { textContent: x.a }), el('span', { textContent: x.k })), el('span', { className: 'sps', textContent: x.s ? mmss(x.s) : '' }), x.u ? el('a', { href: x.u, target: '_blank', rel: 'noopener', textContent: 'Spotify’da dinle' }) : el('span'), el('button', { type: 'button', textContent: 'Dosyasını seç', 'aria-label': `${x.a}: ses dosyasını seç`, on: { click: () => { hedef = x.i; $('spF').click(); } } }))));
}
/* Bir satıra elle verilen dosya: adı ne olursa olsun o şarkı sayılır. */
function ver(i, f) { const x = S.L.find(y => y.i === i); if (!x || !f) return; addFiles([f]); const t = st.tracks[kimlikDosya(f)] || Object.values(st.tracks).find(t => !t.demo && !t.silik && t.size === f.size); if (!t) return; if (!x.t) { t.name = x.a.slice(0, 80); t.artist = x.k.slice(0, 60); } if (t.an && !t.busy) api.saveTrack(t); S.elle[i] = t.id; delete x.g; ver_++; kaydet(); M.listele(); }
const gizle = () => { if (!acikMi()) return null; S.kapali = true; kaydet(); return () => { S.kapali = false; ver_++; kaydet(); }; };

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
$('mSp').onclick = $('spG').onclick = ac; $('spY').onclick = () => { ac(); giris(); }; $('spX').onclick = kapat; P.addEventListener('click', e => { if (e.target === P) kapat(); }); P.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') kapat(); });
$('spDf').onsubmit = e => { e.preventDefault(); kimlikAl(); }; $('spDo').onclick = () => { durum.hata = ''; giris(); boya(); }; $('spDk').onclick = () => { acikAyar = true; $('spDc').value = S.cid; durum.hata = ''; boya(); };
$('spDy').onclick = async () => { try { await navigator.clipboard.writeText(DON); yz($('spDy'), 'Kopyalandı'); } catch { getSelection().selectAllChildren($('spDu')); yz($('spDy'), 'Seçtim, kopyala'); } setTimeout(() => yz($('spDy'), 'Kopyala'), 2500); };
$('spDx').onclick = () => { S = { ...bos(), cid: S.cid }; durum.listeler = null; ver_++; kaydet(); kapat(); M.listele(); toast('Spotify bağlantısı kesildi, bilgileri bu cihazdan silindi.', 5000); };
$('spDp').onclick = () => metin($('spDv').value); $('spDq').onclick = () => $('spDr').click(); $('spDr').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) dosya(f); };
$('spF').onchange = e => { const f = e.target.files[0]; e.target.value = ''; ver(hedef, f); }; /* Spotify sırası: çalan şarkı listedeyse ondan sonrakiyle sürer, çalınmamış öncekiler sona gelir. */
$('spC').onclick = () => { const H = hazir().map(t => t.id), c = M.D.find(d => d.on && d.t), i = c ? H.indexOf(c.t.id) : -1, L = [...H.slice(i + 1), ...H.slice(0, Math.max(0, i)).filter(x => !M.sur.cal.has(x))]; if (!L.length) return toast('Listede çalacak başka hazır şarkı yok.'); for (const d of M.D) if (d.t && !d.on && L.includes(d.t.id)) d.kb = 1; M.siralaUc(L, 'sonra'); };
addEventListener('storage', e => { if (e.key === 'kabin-sp-don' && e.newValue) donus(); }); try { new BroadcastChannel('kabin-sp').onmessage = () => donus(); } catch {}
document.addEventListener('visibilitychange', () => { donus(); tazele(); }); setInterval(tazele, 300000);
const basla = () => { basladi = true; donus(); M.listele(); tazele(); }; let basladi = false;
return { ciz: (...a) => { if (basladi) ciz(...a); }, basla, ac, gizle, ver, dosya, metin, cek, esle, hazir, sec, coz, puan, tazele, get S() { return S; }, durum };
};
