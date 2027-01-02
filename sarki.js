/* Tek bir şarkıyla ilgili işler: kapak resmi, ön dinleme, sağ tık menüsü, ad düzeltme. */
'use strict';
self.SARKI_KUR = api => {
const { $, el, M, E, st, toast, mmss, store, getFile, grabFile, saveTrack, sarkiSil, initCtx, small, SETUP } = api, D = M.D;
const genis = matchMedia('(min-width:1200px)');

/* ---------- kapak: MP3, M4A ve FLAC dosyasının içindeki resim ---------- */
const s4 = (u, i) => (u[i] << 24 | u[i + 1] << 16 | u[i + 2] << 8 | u[i + 3]) >>> 0, s3 = (u, i) => u[i] << 16 | u[i + 1] << 8 | u[i + 2], s7 = (u, i) => u[i] << 21 | u[i + 1] << 14 | u[i + 2] << 7 | u[i + 3], yazi = (u, i, n) => String.fromCharCode(...u.subarray(i, i + n));
/* Resim, çerçevenin başındaki kısa tariften sonra JPEG ya da PNG imzasıyla başlar. */
function resim(u) { for (let i = 0, n = Math.min(u.length - 8, 800); i < n; i++) { if (u[i] === 0xFF && u[i + 1] === 0xD8 && u[i + 2] === 0xFF) return new Blob([u.subarray(i)], { type: 'image/jpeg' }); if (u[i] === 0x89 && u[i + 1] === 0x50 && u[i + 2] === 0x4E && u[i + 3] === 0x47) return new Blob([u.subarray(i)], { type: 'image/png' }); } return null; }
const senk = u => { const o = new Uint8Array(u.length); let n = 0; for (let i = 0; i < u.length; i++) { o[n++] = u[i]; if (u[i] === 0xFF && u[i + 1] === 0) i++; } return o.subarray(0, n); };
async function kapakOku(b) {
  const al = async (a, n) => new Uint8Array(await b.slice(a, a + n).arrayBuffer()), h = await al(0, 12); if (h.length < 12) return null;
  if (yazi(h, 0, 3) === 'ID3') {
    const v = h[3], N = s7(h, 6); if (N > 2e7) return null; let u = await al(10, N); if (h[5] & 0x80 && v < 4) u = senk(u); let i = h[5] & 0x40 ? v === 3 ? 4 + s4(u, 0) : v === 4 ? s7(u, 0) : 0 : 0; const k = v === 2 ? 3 : 4, bs = v === 2 ? 6 : 10;
    while (i + bs < u.length && u[i]) { const ad = yazi(u, i, k), n = v === 2 ? s3(u, i + 3) : v === 4 ? s7(u, i + 4) : s4(u, i + 4), im = v === 4 ? u[i + 9] : 0; if (!n || i + bs + n > u.length) break; if (ad === 'APIC' || ad === 'PIC') { const c = u.subarray(i + bs, i + bs + n), r = resim(im & 2 ? senk(c) : c); if (r) return r; } i += bs + n; }
    return null;
  }
  if (yazi(h, 0, 4) === 'fLaC') { for (let p = 4, z = 0; z < 60 && p + 4 < b.size; z++) { const q = await al(p, 4), n = s3(q, 1); if ((q[0] & 127) === 6) return resim(await al(p + 4, n)); if (q[0] & 128) break; p += 4 + n; } return null; }
  if (yazi(h, 4, 4) === 'ftyp') {
    let p = 0, m = null; for (let z = 0; z < 60 && p + 8 <= b.size; z++) { const q = await al(p, 16); let n = s4(q, 0); if (n === 1) n = s4(q, 8) * 4294967296 + s4(q, 12); if (n < 8) break; if (yazi(q, 4, 4) === 'moov') { if (n < 4e7) m = await al(p, n); break; } p += n; } if (!m) return null;
    const ic = (u, a, son, ad) => { for (let i = a; i + 8 <= son;) { const n = s4(u, i); if (n < 8) return null; if (yazi(u, i + 4, 4) === ad) return [i + 8, i + n]; i += n; } return null; };
    let k = [8, m.length]; for (const ad of ['udta', 'meta', 'ilst', 'covr', 'data']) { k = ic(m, k[0], k[1], ad); if (!k) return null; if (ad === 'meta') k[0] += 4; } return resim(m.subarray(k[0], k[1]));
  }
  return null;
}
async function kucult(b, N = 240) { const im = await createImageBitmap(b), c = document.createElement('canvas'), k = Math.min(im.width, im.height); c.width = c.height = N; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, N, N); if (im.close) im.close(); return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.84)); }
const KP = new Map(), KR = new Map(); // id -> adres ('' kapağı yok demek), id -> çizilecek resim
function kapakVar(id, b) { if (KP.get(id)) URL.revokeObjectURL(KP.get(id)); KR.delete(id); KP.set(id, b && b.size ? URL.createObjectURL(b) : ''); if (b && b.size) M.kapakGeldi(id); }
async function kapakAl(id, dosya) { let k = null; try { const r = await kapakOku(dosya); if (r) k = await kucult(r); } catch {} if (!st.tracks[id]) return; kapakVar(id, k); store('files', 'readwrite', s => s.put(k || '', 'k1_' + id)); }
const kapakKoy = (id, b) => { kapakVar(id, b); store('files', 'readwrite', s => s.put(b, 'k1_' + id)); };
const kapak = id => KP.get(id) || '';
/* Plağa çizmek için: resim yüklüyse hemen, değilse gelince haber verir. */
function kapakResim(id) { const a = kapak(id); if (!a) return null; const v = KR.get(id); if (v) return v.complete && v.naturalWidth ? v : null; const im = new Image(); KR.set(id, im); im.onload = () => M.kapakGeldi(id); im.src = a; return null; }
/* Daha önce eklenmiş şarkıların kapakları açılışta boş vakitte okunur. */
async function kapakAc() {
  const ar = IDBKeyRange.bound('k1_', 'k1_\uffff'), k = await store('files', 'readonly', s => s.getAllKeys(ar)) || [], v = await store('files', 'readonly', s => s.getAll(ar)) || []; k.forEach((x, i) => { const id = x.slice(3); if (!KP.has(id)) KP.set(id, v[i] && v[i].size ? URL.createObjectURL(v[i]) : ''); }); M.kapakGeldi();
  const bos = () => new Promise(ok => self.requestIdleCallback ? requestIdleCallback(ok, { timeout: 3000 }) : setTimeout(ok, 120));
  for (const t of Object.values(st.tracks)) { if (t.demo || t.missing || t.uzak || t.busy || KP.has(t.id)) continue; await bos(); if (KP.has(t.id) || !st.tracks[t.id]) continue; const f = await getFile(t.id); if (f) await kapakAl(t.id, f); }
}

/* ---------- ön dinleme: kulaklık ayrıldıysa yalnız orada, hiçbir şey çalmıyorsa hoparlörde ---------- */
const O = { id: '', n: 0, a: null, url: '', kulak: false }, SUS = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
const oz = $('onz'), ozCub = $('onzC');
function nakarat(t) { const p = t.an.peaks, n = p.length, w = Math.max(1, Math.round(n * 20 / t.an.dur)); let s = 0, en = -1, y = 0; for (let i = 0; i < n; i++) { s += p[i]; if (i >= w) s -= p[i - w]; if (i >= w - 1 && i < n * 0.8 && s > en * 1.02) { en = s; y = i - w + 1; } } return y / n; }
function dinleDur() { O.n++; if (!O.id) return; const id = O.id; O.id = ''; if (O.a) O.a.pause(); if (O.url) URL.revokeObjectURL(O.url); O.url = ''; oz.hidden = true; M.satirDin(id, false); }
async function dinle(id, q) {
  const t = st.tracks[id]; if (!t || !t.an || t.missing || t.err) return; if (O.id === id && q != null && O.a && O.a.duration) { O.a.currentTime = q * O.a.duration; return; }
  const kulak = SETUP.kulakGiris(); if (!kulak && D.some(d => d.on)) return toast('Şu an şarkı çalıyor. Sıradakini yalnız sen duymak istersen kulaklığını ayır.', 7000, { ad: 'Kulaklığı ayarla', yap: () => SETUP.ac(true) });
  dinleDur(); const n = ++O.n; initCtx(); E.ctx.resume(); if (!O.a) { O.a = new Audio(); O.g = new GainNode(E.ctx, { gain: 0.85 }); E.ctx.createMediaElementSource(O.a).connect(O.g); O.a.src = SUS; O.a.play().catch(() => {}); O.a.addEventListener('ended', () => { if (O.url) dinleDur(); }); O.a.addEventListener('timeupdate', () => { if (O.id && O.a.duration) { ozCub.value = O.a.currentTime / O.a.duration * 1000; $('onzS').textContent = mmss(O.a.currentTime); M.satirDin(O.id, O.a.currentTime / O.a.duration); } }); }
  O.id = id; $('onzA').textContent = t.name; $('onzN').textContent = kulak ? 'Yalnız kulaklıkta' : 'Dinliyorsun'; $('onzS').textContent = ''; oz.hidden = false; M.satirDin(id, q == null ? nakarat(t) : q);
  try {
    const b = t.demo ? await grabFile(t.file).then(r => r.blob()) : await getFile(id); if (n !== O.n) return; if (!b) throw Error('eksik'); try { O.g.disconnect(); } catch {} O.g.connect(kulak || E.ctx.destination); O.kulak = !!kulak;
    O.a.src = O.url = URL.createObjectURL(b); await new Promise((ok, no) => { O.a.onloadedmetadata = ok; O.a.onerror = () => no(Error('acilmadi')); }); if (n !== O.n) return; O.a.currentTime = (q == null ? nakarat(t) : q) * (O.a.duration || t.an.dur); await O.a.play();
  } catch (e) { if (n === O.n) { dinleDur(); if (e.name !== 'AbortError') toast('Bu şarkı dinletilemedi.'); } }
}
ozCub.addEventListener('input', () => { if (O.a && O.a.duration) O.a.currentTime = ozCub.value / 1000 * O.a.duration; }); $('onzX').onclick = dinleDur;
M.calinca = () => { if (O.id && !O.kulak) dinleDur(); };

/* ---------- şarkı menüsü: bilgisayarda sağ tık ya da üç nokta, telefonda şarkının üstüne dokunmak ---------- */
const mn = $('mnu'), mp = $('mnuP'); let don = null;
function menuKapat(geri) { if (mn.hidden) return; mn.hidden = mp.hidden = true; if (geri && don && don.isConnected) don.focus({ preventScroll: true }); don = null; }
function menu(id, x, y) {
  const L = M.seciliAl(id), t = st.tracks[id], cok = L.length > 1; if (!t) return; const de = D.find(d => d.t === t), hz = !!t.an && !t.missing && !t.err && !t.busy, ist = M.istek.includes(id);
  const is = [!cok && hz && [O.id === id ? 'Dinlemeyi bitir' : 'Dinle', () => O.id === id ? dinleDur() : dinle(id), 'nakarattan başlar'], !cok && hz && !(de && de.no === 0) && ['Deck 1’e koy', () => M.koy(0, id), '', '#ffe94a'], !cok && hz && !(de && de.no === 1) && ['Deck 2’ye koy', () => M.koy(1, id), '', '#8fd6ff'], 0,
    hz && !(de && de.on && !cok) && (ist && !cok ? ['Listemden çıkar', () => M.sirayaAl(id)] : ['Sıraya ekle', () => M.sirayaAl(L, true), 'listemin sonuna']), hz && !(de && de.on && !cok) && [cok ? 'Sıradakiler yap' : 'Sıradaki yap', () => M.siralaUc(L, 'sonra'), 'çalandan hemen sonra'], hz && ['Kabin’in listesinde en üste al', () => M.siralaUc(L, 'ust')], hz && ['Kabin’in listesinde en alta at', () => M.siralaUc(L, 'alt')], 0,
    !cok && hz && ['Buna uyanları göster', () => M.uyanlar(id)], !cok && !t.demo && ['Adını düzelt', () => adDuzelt(id)], 0, [cok ? `${L.length} şarkıyı kaldır` : 'Bu şarkıyı kaldır', () => silGeri(L), !cok && calar(id) ? 'bitince gider' : '', '', 'sl']];
  const u = M.neden(id, true), k = kapak(id); mn.replaceChildren(el('div', { className: 'mnb' }, el('i', { className: 'kpk' }), el('div', {}, el('b', { textContent: cok ? `${L.length} şarkı seçili` : t.name }), el('span', { textContent: cok ? 'Hepsine birden uygulanır' : [t.artist && !t.demo ? t.artist : '', t.an ? `${Math.round(t.an.bpm)} BPM` : '', t.an ? M.tonu(t) : '', t.an ? mmss(t.an.dur) : ''].filter(Boolean).join(', ') }), !cok && u ? el('span', { textContent: u }) : null)));
  M.kapakYaz(mn.querySelector('.kpk'), id, k); let ay = false; for (const x of is) { if (x === 0) { ay = true; continue; } if (!x) continue; const b = el('button', { type: 'button', role: 'menuitem', className: (ay ? 'mna ' : '') + (x[4] || ''), on: { click: () => { menuKapat(); x[1](); } } }, el('span', { textContent: x[0] }), x[2] ? el('small', { textContent: x[2] }) : null); if (x[3]) b.style.setProperty('--c', x[3]); if (x[3]) b.classList.add('rk'); mn.append(b); ay = false; }
  don = document.activeElement; mn.hidden = false; const alt = !genis.matches || x == null; mn.classList.toggle('alt', alt); mp.hidden = !alt; if (!alt) { const r = mn.getBoundingClientRect(); mn.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; mn.style.top = Math.max(8, y + r.height > innerHeight - 8 ? Math.max(8, Math.min(y - r.height, innerHeight - r.height - 8)) : y) + 'px'; } else mn.style.left = mn.style.top = ''; mn.querySelector('button').focus({ preventScroll: true });
}
mp.addEventListener('click', () => menuKapat(true)); mn.addEventListener('contextmenu', e => e.preventDefault()); mn.addEventListener('keydown', e => { const B = [...mn.querySelectorAll('button')], i = B.indexOf(document.activeElement); e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); menuKapat(true); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); B[(i + (e.key === 'ArrowDown' ? 1 : B.length - 1)) % B.length].focus(); } });
addEventListener('pointerdown', e => { if (!mn.hidden && !mn.contains(e.target) && e.target !== mp) menuKapat(); }, true); addEventListener('wheel', e => { if (!mn.hidden && !mn.contains(e.target)) menuKapat(); }, { passive: true }); addEventListener('blur', () => menuKapat());

/* Kaldırılan şarkı listeden hemen gider, yedi saniye boyunca geri alınabilir, kopyası ancak ondan sonra silinir.
   Deck'te bekliyorsa deck boşalır. O an çalıyorsa yarıda kesilmez, bitince gider. */
const calar = id => D.some(d => d.t && d.t.id === id && (d.on || M.oto && M.oto.n === d || M.vur && M.vur.n === d));
function gercekSil(L) { L = L.filter(id => st.tracks[id] && st.tracks[id].silik); const ca = L.filter(calar), q = L.filter(id => !ca.includes(id)); if (ca.length) setTimeout(gercekSil, 4000, ca); if (!q.length) return; D.forEach(d => { if (d.t && q.includes(d.t.id)) M.bosalt(d); }); sarkiSil(q); M.listeTaze(); }
/* Başka cihazda kaldırılan şarkılar burada da gider. */
function kaldirildi(L) { if (L.includes(O.id)) dinleDur(); L.forEach(id => { st.tracks[id].silik = true; }); M.istek = M.istek.filter(id => !L.includes(id)); M.listeTaze(); gercekSil(L); }
/* Tüm listeyi temizle: yüklenen her şarkı birden kalkar. Örnek şarkılar da gizlenir, liste boş kalır. */
const ornek = gizli => { for (const t of Object.values(st.tracks)) if (t.demo) { if (gizli) t.silik = true; else delete t.silik; } try { localStorage[gizli ? 'setItem' : 'removeItem']('kabin-ornek', '0'); } catch {} };
function hepsiSil() {
  const L = Object.values(st.tracks).filter(t => !t.demo && !t.silik).map(t => t.id), sp = M.sp && M.sp.gizle(); if (L.length || !sp) return silGeri(L, true, sp);
  let b = false; M.listeTaze(); M.geriEkle(() => { if (b) return; b = true; sp(); M.listeTaze(); toast('Geri geldi.'); }, () => !b); toast('Spotify listen masadan kalktı.', 12000, { ad: 'Geri al', yap: () => M.geriAl() });
}
function silGeri(L, hep, sp) {
  const sen = L.filter(id => st.tracks[id] && !st.tracks[id].demo && !st.tracks[id].silik); if (!sen.length) { if (L.some(id => st.tracks[id] && st.tracks[id].demo)) toast('Bu örnek şarkı. Kendi şarkını ekleyince örnekler kendiliğinden kalkar.', 5000); return; }
  if (sen.includes(O.id)) dinleDur(); const ist = [...M.istek], yer = D.filter(d => d.t && sen.includes(d.t.id) && !calar(d.t.id)).map(d => [d, d.t.id]), ca = sen.find(calar); sen.forEach(id => { st.tracks[id].silik = true; }); if (hep) ornek(true); M.istek = M.istek.filter(id => !sen.includes(id)); yer.forEach(([d]) => M.bosalt(d)); M.listeTaze();
  let bitti = false; const son = () => { if (bitti) return; bitti = true; gercekSil(sen); }, geri = () => { if (bitti) return; bitti = true; clearTimeout(z); if (hep) ornek(false); if (sp) sp(); sen.forEach(id => { if (st.tracks[id]) delete st.tracks[id].silik; }); const e = ist.filter(id => sen.includes(id)); if (e.length) M.istek = ist.filter(id => M.istek.includes(id) || e.includes(id)).concat(M.istek.filter(id => !ist.includes(id))); yer.forEach(([d, id]) => { if (!d.t) M.koy(d.no, id); }); M.listeTaze(); toast('Geri geldi.'); }; const z = setTimeout(son, hep ? 12500 : 7500);
  M.geriEkle(geri, () => !bitti); toast(hep ? `Liste temizlendi, ${sen.length} şarkı ${M.sakli && M.sakli() ? 'her cihazdan kalkacak' : 'kalktı'}.${ca ? ' Çalan şarkı bitince gider.' : ''}` : sen.length > 1 ? `${sen.length} şarkı listeden kalktı.` : `${st.tracks[sen[0]].name} listeden kalktı.${ca ? ' Şu an çalıyor, bitince gider.' : ''}`, hep ? 12000 : 7000, { ad: 'Geri al', yap: () => M.geriAl() });
}

/* ---------- ad düzeltme ---------- */
const dz = $('dzn'); let dzId = '';
function adDuzelt(id) { const t = st.tracks[id]; dzId = id; $('dzA').value = t.name; $('dzS').value = t.artist || ''; don = document.activeElement; dz.hidden = false; $('dzA').focus(); $('dzA').select(); }
const dzKapat = () => { dz.hidden = true; dzId = ''; }; $('dzX').onclick = dzKapat; dz.addEventListener('click', e => { if (e.target === dz) dzKapat(); }); dz.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') dzKapat(); });
$('dzF').onsubmit = e => { e.preventDefault(); const t = st.tracks[dzId], a = $('dzA').value.trim(); if (!t || !a) return $('dzA').focus(); t.name = a.slice(0, 80); t.artist = $('dzS').value.trim().slice(0, 60); saveTrack(t); M.satirTaze(t.id); dzKapat(); toast('Ad düzeldi.'); }; $('dzD').onclick = () => { const a = $('dzA').value; $('dzA').value = $('dzS').value; $('dzS').value = a; };

Object.assign(M, { silGeri, hepsiSil, kapak, kapakResim, menu, dinle, dinleDur }); Object.defineProperty(M, 'dinlenen', { get: () => O.id });
return { kapakAl, kapakKoy, kaldirildi, kapakAc, kapakOku, dinle, dinleDur, menu, menuKapat, adDuzelt, silGeri, O };
};
