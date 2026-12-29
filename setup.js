'use strict';
/* DJ aleti: controller'ın tuşları masayı oynatır, masanın durumu aletin ışıklarına gider.
   Sayılar üreticinin kendi "MIDI Message List" belgelerinden: DDJ-FLX4, DDJ-FLX2, DDJ-400, DDJ-200, DDJ-FLX6, DDJ-FLX10, DDJ-1000, XDJ-RX3, CDJ-3000.
   Listede olmayan alet "Tuşları öğret" ile tanıtılır. Anahtar: durum baytı * 256 + ilk veri baytı. */
self.SETUP_KUR = api => {
const { $, el, toast, E, M, initCtx } = api, D = M.D, now = () => E.ctx ? E.ctx.currentTime : 0, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), K = (s, n) => s * 256 + n;
const oku = (k, y) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : y; } catch { return y; } }, sakla = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/* ---------- alet tabloları ---------- */
const NO = 0x90, CC = 0xB0, TUR = 1.8; // plağın bir turu, saniye
const PEDMOD = ['isaret', 'efekt', 'atla', 'parca', 'loop', 'efekt', 'loop', 'atla'];
function ddj(ad) {
  const H = {}, I = []; // H: gelen, I: ışık
  for (let n = 0; n < 4; n++) {
    const d = n & 1, N = NO + n, C = CC + n, t = (k, a, x) => { H[K(N, k)] = { a, d, ...x }; }, c = (k, a, x) => { H[K(C, k)] = { a, d, ...x }; };
    t(0x0B, 'cal'); t(0x47, 'geriSar'); t(0x0E, 'geriSar'); t(0x0C, 'cue'); t(0x48, 'basa'); t(0x58, 'sync'); t(0x3F, 'shift'); t(0x36, 'dokun'); t(0x35, 'dokun'); t(0x67, 'dokun', { s: 1 });
    t(0x10, 'loopBas'); t(0x11, 'loopSon'); t(0x61, 'loopBas'); t(0x62, 'loopSon'); t(0x4D, 'loop4'); t(0x14, 'loop4'); t(0x50, 'loop4'); t(0x51, 'yari'); t(0x12, 'yari'); t(0x53, 'kat'); t(0x13, 'kat');
    [[0x1B, 0], [0x1E, 1], [0x20, 2], [0x22, 3], [0x69, 4], [0x6B, 5], [0x6D, 6], [0x6F, 7]].forEach(([k, i]) => t(k, 'mod', { m: PEDMOD[i], i }));
    c(0x22, 'jog', { tur: 720 }); c(0x23, 'jog', { tur: 720 }); c(0x21, 'yan', { tur: 720 }); c(0x26, 'yan', { tur: 720 }); c(0x29, 'ara', { tur: 720 }); c(0x1F, 'ara', { tur: 720 }); c(0x00, 'tempo', { ince: 1 }); if (n > 1) continue;
    t(0x54, 'kulak'); c(0x07, 'eq', { i: 2, ince: 1 }); c(0x0B, 'eq', { i: 1, ince: 1 }); c(0x0F, 'eq', { i: 0, ince: 1 }); c(0x13, 'ses', { ince: 1 });
    for (let m = 0; m < 8; m++) for (let i = 0; i < 8; i++) for (const s of [0, 1]) H[K(0x97 + n * 2 + s, m * 16 + i)] = { a: 'ped', d: n, m: PEDMOD[m], i, s };
    I.push([N, 0x0B, 'cal', n], [N, 0x0C, 'cue', n], [N, 0x58, 'sync', n], [N, 0x54, 'kulak', n], [N, 0x10, 'loopBas', n], [N, 0x11, 'loop', n], [0x9F, n, 'dolu', n], [C, 0x02, 'vu', n]);
    [0x1B, 0x1E, 0x20, 0x22, 0x69, 0x6B, 0x6D, 0x6F].forEach((k, i) => I.push([N, k, 'mod', n, i])); for (let m = 0; m < 8; m++) for (let i = 0; i < 8; i++) I.push([0x97 + n * 2, m * 16 + i, 'ped', n, i, PEDMOD[m]]);
  }
  Object.assign(H, { [K(0xB6, 0x1F)]: { a: 'kol', ince: 1 }, [K(0xB6, 0x17)]: { a: 'filtre', d: 0, ince: 1 }, [K(0xB6, 0x18)]: { a: 'filtre', d: 1, ince: 1 }, [K(0xB6, 0x40)]: { a: 'gez' }, [K(0x96, 0x41)]: { a: 'gezBas' }, [K(0x96, 0x46)]: { a: 'yukle', d: 0 }, [K(0x96, 0x47)]: { a: 'yukle', d: 1 }, [K(0x96, 0x63)]: { a: 'kulakAna' }, [K(0xB6, 0x0C)]: { a: 'kulakKar', ince: 1 },
    [K(0x96, 0x00)]: { a: 'sur' }, [K(0x96, 0x01)]: { a: 'gecir' }, [K(0x94, 0x47)]: { a: 'yap' }, [K(0x95, 0x47)]: { a: 'yap' }, [K(0x94, 0x43)]: { a: 'gecir' }, [K(0x95, 0x43)]: { a: 'gecir' } });
  H[K(0xB6, 0x64)] = { a: 'tasi' }; const flx4 = /FLX4/.test(ad); if (flx4) Object.assign(H, { [K(0x96, 0x42)]: { a: 'dinle' }, [K(0x96, 0x68)]: { a: 'sonraYap' }, [K(0x96, 0x7A)]: { a: 'uyan' }, [K(0x96, 0x09)]: { a: 'geriAl' } });
  I.push([0x96, 0x00, 'sur'], [0x96, 0x01, 'oto'], [0x94, 0x47, 'yap'], [0x96, 0x63, 'kulakAna']); return { H, I, aile: flx4 ? 'flx4' : 'ddj' };
}
function rx3() {
  const H = {}, I = [], PM = ['isaret', 'loop', 'parca', 'atla', 'efekt', 'efekt', 'efekt', 'efekt'];
  for (let n = 0; n < 4; n++) {
    const d = n & 1, N = NO + n, C = CC + n, t = (k, a, x) => { H[K(N, k)] = { a, d, ...x }; }, c = (k, a, x) => { H[K(C, k)] = { a, d, ...x }; };
    t(0x00, 'cal'); t(0x01, 'cue'); t(0x1F, 'sync'); t(0x20, 'dokun'); t(0x48, 'dokun', { s: 1 }); t(0x06, 'loopBas'); t(0x45, 'loop4'); t(0x07, 'loopSon'); t(0x08, 'loop4'); t(0x0B, 'kat'); t(0x0C, 'yari'); t(0x02, 'atla', { n: 4 }); t(0x03, 'atla', { n: -4 }); t(0x04, 'atla', { n: 16 }); t(0x05, 'basa'); t(0x51, 'yukle');
    [0x22, 0x23, 0x24, 0x25].forEach((k, i) => { t(k, 'mod', { m: PM[i], i }); t(k + 4, 'mod', { m: 'efekt', i: 4 }); }); c(0x22, 'jog', { tur: 720 }); c(0x21, 'yan', { tur: 720 }); c(0x26, 'yan', { tur: 720 }); c(0x29, 'ara', { tur: 720 }); c(0x00, 'tempo', { ince: 1 }); if (n > 1) continue;
    for (let m = 0; m < 8; m++) for (let i = 0; i < 8; i++) for (const s of [0, 1]) H[K(0x95 + n, m * 16 + i + s * 8)] = { a: 'ped', d: n, m: PM[m], i, s };
    const [hi, mi, lo, fi, fa, cu] = n ? [7, 8, 9, 0x0A, 0x12, 0x47] : [2, 3, 4, 5, 0x11, 0x46]; for (const [k, x] of [[hi, { a: 'eq', i: 2 }], [mi, { a: 'eq', i: 1 }], [lo, { a: 'eq', i: 0 }], [fi, { a: 'filtre' }], [fa, { a: 'ses' }], [cu, { a: 'kulak' }]]) H[K(0xB4, k)] = { d: n, ...x };
    I.push([N, 0x00, 'cal', n], [N, 0x01, 'cue', n], [N, 0x1F, 'sync', n], [N, 0x06, 'loopBas', n], [N, 0x07, 'loop', n], [N, 0x51, 'dolu', n], [0xB4, cu, 'kulak', n], [C, 0x02, 'vu', n, 60, 109]); [0x22, 0x23, 0x24, 0x25].forEach((k, i) => I.push([N, k, 'mod', n, i])); for (let m = 0; m < 4; m++) for (let i = 0; i < 8; i++) I.push([0x95 + n, m * 16 + i, 'ped', n, i, PM[m]]);
  }
  Object.assign(H, { [K(0xB4, 0x0B)]: { a: 'kol' }, [K(0xB0, 0x4F)]: { a: 'gez' }, [K(0xB0, 0x60)]: { a: 'tasi' }, [K(0x90, 0x33)]: { a: 'gezBas' }, [K(0x90, 0x61)]: { a: 'dinle' }, [K(0x90, 0x32)]: { a: 'geri' }, [K(0x90, 0x5F)]: { a: 'geriAl' }, [K(0x90, 0x30)]: { a: 'sonraYap' }, [K(0x90, 0x31)]: { a: 'uyan' }, [K(0xB4, 0x72)]: { a: 'yap' }, [K(0xB4, 0x4A)]: { a: 'kulakAna' }, [K(0xB4, 0x1B)]: { a: 'kulakKar' } }); I.push([0xB4, 0x72, 'yap']);
  return { H, I, aile: 'rx3', ac: [[0xB4, 0x65, 0x00]], kapa: [[0xB4, 0x65, 0x7F]] }; // mikseri bilgisayara verir, çıkarken geri alır
}
/* Çalar tek deck'tir: iki çalar takılıysa ilki 1, ikincisi 2 olur. Jog konum değil hız yollar. */
function cdj() {
  const H = {}; for (let n = 0; n < 16; n++) {
    const N = NO + n, C = CC + n, x = (k, a, y) => { H[K(N, k)] = { a, d: 'port', ...y }; }; x(0x00, 'cal'); x(0x01, 'cue'); x(0x02, 'atla', { n: 4 }); x(0x03, 'atla', { n: -4 }); x(0x04, 'atla', { n: 16 }); x(0x05, 'basa'); x(0x0E, 'kat'); x(0x0F, 'yari'); x(0x11, 'yukle'); x(0x12, 'geri'); x(0x13, 'sonraYap'); x(0x14, 'uyan'); x(0x16, 'sync'); x(0x17, 'dokun'); x(0x19, 'geriSar'); x(0x23, 'loopBas'); x(0x24, 'loopSon'); x(0x25, 'loop4'); x(0x2C, 'loopN', { n: 4 }); x(0x2D, 'loopN', { n: 8 }); x(0x2E, 'loopN', { n: 16 }); x(0x36, 'atla', { n: 16 }); x(0x37, 'atla', { n: -16 });
    for (let i = 0; i < 7; i++) x(0x1B + i, 'ped', { m: 'isaret', i }); [0.5, 1, 2, 4, 8, 16, 32].forEach((b, i) => { if (b < 1) return; x(0x38 + i * 2, 'atla', { n: b }); x(0x39 + i * 2, 'atla', { n: -b }); }); H[K(C, 0x10)] = { a: 'jogHiz', d: 'port' }; H[K(C, 0x1D)] = { a: 'tempo', d: 'port' }; H[K(C, 0x4F)] = { a: 'gez' };
  } return { H, I: [], calar: true, aile: 'cdj' };
}
const ALET = [[/DDJ-?\s?FLX4/i, 'DDJ-FLX4', ddj, 'flx4'], [/DDJ-?\s?400/i, 'DDJ-400', ddj, 'd400'], [/DDJ-?\s?(FLX2|200|FLX6|FLX10|1000)/i, null, ddj], [/XDJ-?\s?RX3/i, 'XDJ-RX3', rx3], [/XDJ-?\s?RX2/i, null, rx3, 'yakin'], [/CDJ-?\s?3000/i, 'CDJ-3000', cdj], [/DDJ/i, null, ddj, 'yakin']];
/* FLX4 ve 400 kolların yerini kendiliğinden söylemez, açılışta sorulur (açık kaynak Mixxx eşlemesinden). */
const SOR = { d400: [0xF0, 0, 0x40, 5, 0, 0, 2, 6, 0, 3, 1, 0xF7], flx4: [0xF0, 0, 0x40, 5, 0, 0, 4, 5, 0, 0x50, 2, 0xF7] };

/* ---------- masayı oynatan işler ---------- */
let mid = null, sysex = false, bagli = [], shift = [0, 0], son = new Map(), gezId = '', uy = {}, plak = [null, null], topla = {};
const deckNo = (x, p) => x.d === 'port' ? p.deck : x.d;
const secili = () => { const L = [...document.querySelectorAll('#mL li')].filter(li => !li.classList.contains('var') && li.querySelector('.koy:not(:disabled)')); return { L, li: L.find(l => l.dataset.t === gezId) || null }; };
let gz_ = { t: 0, n: 0 };
function gez(n) { const { L, li } = secili(); if (!L.length) return; const t = performance.now(); gz_.n = t - gz_.t < 45 ? gz_.n + 1 : 0; gz_.t = t; if (gz_.n > 4) n *= 3; // hızlı çevirince uzun listede çabuk ilerler
  const i = li ? clamp(L.indexOf(li) + n, 0, L.length - 1) : n > 0 ? 0 : L.length - 1; gezId = L[i].dataset.t; gezBoya(true); }
function gezBoya(git) { for (const l of document.querySelectorAll('#mL li')) { const v = l.dataset.t === gezId; l.classList.toggle('gz', v); if (v && git) l.scrollIntoView({ block: 'nearest' }); }
  const t = gezId && api.st && api.st.tracks[gezId], u = t && M.calanaUy(gezId), y = t ? u ? `${t.name}, çalana göre: ${u.toLocaleLowerCase('tr')}.` : `${t.name} seçili.` : ''; if (M.gezNot !== y) { M.gezNot = y; if (y) $('mN').textContent = y; else M.listele(); } }
function koy(d) { const { L, li } = secili(), x = li || L[0]; if (!x) return toast('Listede konacak şarkı yok.'); if (gezId) $('mW').scrollIntoView({ block: 'nearest' }); gezId = ''; gezBoya(); M.koy(d.no, x.dataset.t); }
/* Alet kolu ekrandakinden farklı yerdeyse ses sıçramasın: kol ekrandaki değere uğrayınca devralır. İlk harekette alet esastır. */
function kavra(k, v, simdiki, esik = 0.05) {
  const e = uy[k], x = uy[k] = { v, tut: true }; if (!e) return true; if (e.tut && Math.abs(e.yaz - simdiki) < 0.02 || Math.abs(v - simdiki) < esik || (e.v - simdiki) * (v - simdiki) <= 0) return true;
  x.tut = false; if (!e.dedi) toast('Kol ekrandakiyle aynı yere gelince devralırsın.', 2600); x.dedi = true; return false;
}
function kolVer(k, v, simdiki, yaz) { if (!kavra(k, v, simdiki)) return; yaz(v); uy[k].yaz = v; }
const sifir = v => Math.abs(v) < 0.04 ? 0 : v;
const IS = {
  cal: d => M.cal(d), geriSar: d => M.geriSar(d), sync(d) { if (!d.t || !d.on && M.sur.cal.has(d.t.id)) { M.siraKur(); const id = M.sur.sira[0]; return id ? M.koy(d.no, id) : koy(d); } toast(d.sync ? 'Tempo zaten eşli, vuruşlar kilitli.' : 'Bu ikisinin temposu birbirine uzak, eşlenmez.', 2200); },
  cue(d) { if (!d.b) return M.cal(d); if (d.on) { M.dur(d); d.pos0 = d.cu != null && d.cuT === d.t.id ? d.cu : d.bas; return M.boya(); } d.cu = d.pos0; d.cuT = d.t.id; toast('Başlangıç burası oldu.', 1500); },
  basa(d) { if (d.b) M.git(d, d.bas); }, loopBas: d => M.loopBas(d), loopSon: d => M.loopSon(d), loop4: d => d.loop ? M.loopCik(d) : M.loop(d, 4), loopN: (d, x) => M.loop(d, x.n), yari: d => M.loopBoy(d, 0.5), kat: d => M.loopBoy(d, 2), atla: (d, x) => M.atla(d, x.n),
  yukle: koy, kulak: d => kulakBas(d), mod(d, x) { d.amod = x.m; d.amodI = x.i; if (x.m !== 'parca') M.modSec(d, x.m); M.sec = d.no; M.boya(); },
};
/* Listede seçili şarkıyla yapılan işler. Seçim yoksa sıradaki ilk şarkı alınır. */
const secim = f => { const { L, li } = secili(), x = li || L[0]; if (!x) return toast('Listede şarkı yok.'); if (!li) { gezId = x.dataset.t; gezBoya(true); } f(x.dataset.t); };
function tasi(n) { if (!gezId) return gez(n); if (M.basamak(gezId, n)) gezBoya(true); }
const GENEL = { dinle: () => secim(id => M.dinlenen === id ? M.dinleDur() : M.dinle(id)), sonraYap: () => secim(id => { M.siralaUc([id], 'sonra'); gezId = ''; gezBoya(); }), uyan() { if (M.gorunum() === 'uyan') return M.gorHep(); M.uyanlar(D.some(d => d.on) ? '' : gezId); gezId = ''; gezBoya(); }, geri() { if (M.dinlenen) return M.dinleDur(); if (M.gorunum() !== 'hep') return M.gorHep(); gezId = ''; gezBoya(); }, geriAl: () => M.geriAl(), gecir: () => M.gecir(), sur: () => M.surAc(), yap: () => M.adimYap(), gezBas() { const d = D.find(x => !x.on && !x.t) || D.find(x => !x.on); d ? koy(d) : toast('İki deck de çalıyor.'); }, kulakAna() { KU.ana = !KU.ana; kulakAyar(); } };
function ped(d, x, bas) {
  d.amod = x.m; if (x.m === 'parca') { if (bas) x.i < 4 && !x.s ? M.parcaBas(d, x.i) : M.sadece(d, x.i & 3); return; }
  if (bas && x.s && x.m === 'isaret') { if (d.b && d.isr[x.i]) M.isaretSil(d, x.i); return; } if (bas) { M.modSec(d, x.m); M.pedBas(d, x.i); } else M.pedBirak(d, x.i);
}
function dokun(d, bas) { const p = plak[d.no]; if (bas) { if (p || !d.b) return; const h = M.plakTut(d); if (h) plak[d.no] = { h, sn: 0, hz: 0, t: performance.now() }; } else if (p) { plak[d.no] = null; p.h.birak(); } }
function cevir(d, sn) { const p = plak[d.no]; if (p) { p.sn += sn; p.h.cevir(p.sn); return true; } return false; }
function adimla(k, n, esik, f) { const v = (topla[k] || 0) + n, a = Math.trunc(v / esik); topla[k] = v - a * esik; if (a) f(a); }

const DONEN = ['gez', 'tasi', 'jog', 'yan', 'ara', 'jogHiz'], SURGU = ['kol', 'ses', 'eq', 'filtre', 'tempo', 'kulakKar'];

/* ---------- gelen sinyal ---------- */
function gelen(p, m) {
  if (ogr) { ogrGelen(p, m); return; } if (dn) { deneGelen(p, m); return; } let s = m[0]; const n = m[1], v = m[2]; if (s >= 0xF0 || m.length < 3) return; const nota = (s & 0xF0) === 0x90 || (s & 0xF0) === 0x80, bas = (s & 0xF0) === 0x90 && v > 0; if ((s & 0xF0) === 0x80) s += 0x10;
  const T = p.T; let x = T.H[K(s, n)], ince = false; if (!x && (s & 0xF0) === 0xB0 && n >= 32 && n < 64) { x = T.H[K(s, n - 32)]; if (!x || !x.ince) return; ince = true; } if (!x) return; p.gelen = performance.now();
  if (x.a === 'bos') return; const k = p.id + '/' + K(s, ince ? n - 32 : n), d = x.d != null ? D[deckNo(x, p)] : null, tus = nota || !DONEN.includes(x.a) && !SURGU.includes(x.a), B = nota ? bas : v >= 64;
  if (E.ctx && E.ctx.state !== 'running') E.ctx.resume();
  if (tus) { if (!nota) { if (topla['b' + k] === B) return; topla['b' + k] = B; } if (x.a === 'shift') { shift[d.no] = B; return; } if (x.a === 'dokun') return x.s ? undefined : dokun(d, B); if (x.a === 'ped') return ped(d, x, B); if (x.a === 'parca') return void (B && M.parcaBas(d, x.i)); if (!B) return; if (GENEL[x.a]) return GENEL[x.a](); if (IS[x.a]) IS[x.a](d, x); return; }
  if (x.a === 'jog' || x.a === 'yan' || x.a === 'ara') { const t = v - 64; if (!t) return; if (x.a === 'jog' && cevir(d, t / x.tur * TUR)) return; if (!d.b) return; if (x.a === 'ara') return adimla('a' + d.no, t, 90, a => M.atla(d, a * 4)); if (!d.on) adimla('y' + d.no, t, 45, a => M.atla(d, a)); return; }
  if (x.a === 'jogHiz') { const P = plak[d.no]; if (P) P.hz = (v - 64) / 63 * 4; return; } if (x.a === 'gez') return gez(v < 64 ? v : v - 128); if (x.a === 'tasi') return tasi(v < 64 ? v : v - 128);
  let q; if (x.ince) { const h = son.get(k) || { u: 0, a: 0 }; if (ince) h.a = v; else h.u = v; son.set(k, h); if (!ince && !h.tek) { h.bek = true; clearTimeout(h.z); h.z = setTimeout(() => surgu(x, d, k, (h.u * 128 + h.a) / 16383), 4); return; } clearTimeout(h.z); q = (h.u * 128 + h.a) / 16383; } else q = v / 127; surgu(x, d, k, q);
}
function surgu(x, d, k, q) {
  const iki = sifir(q * 2 - 1); if (x.a === 'kol' && M.oto) { const e = uy[k]; if (!e || Math.abs(iki - e.v) < 0.04) { uy[k] = e || { v: iki, tut: false }; return; } } if (x.a === 'kol') return kolVer(k, iki, M.xf, v => M.kolKoy(v)); if (x.a === 'ses') return kolVer(k, q, d.vol, v => { d.vol = v; M.uygula(d); M.mikserBoya(); });
  if (x.a === 'eq') return M.oto && !x.i ? undefined : kolVer(k, iki, d.eq[x.i], v => { d.eq[x.i] = v; if (!x.i && d.kes[0] && v > -0.6) d.kes[0] = 0; M.uygula(d); M.mikserBoya(); }); if (x.a === 'filtre') return kolVer(k, iki, d.fl, v => { d.fl = v; M.uygula(d); M.mikserBoya(); });
  if (x.a === 'tempo') { if (!M.bpm || M.oto) return; return kolVer(k, iki, clamp((M.bpm / M.taban - 1) / 0.08, -1, 1), v => M.tempo(M.taban * (1 + v * 0.08))); } if (x.a === 'kulakKar') { KU.kar = q; kulakAyar(); }
}

/* ---------- giden ışık ---------- */
const PAR = { cal: d => d.on ? 1 : 0, cue: d => d.b && !d.on ? 1 : 0, sync: d => d.b && d.sync ? 1 : 0, kulak: d => KU.d[d.no] ? 1 : 0, kulakAna: () => KU.ana ? 1 : 0, loopBas: d => d.im != null ? 2 : d.loop ? 1 : 0, loop: d => d.loop ? 1 : 0, dolu: d => d.b ? 1 : 0, sur: () => M.sur.on ? 1 : 0, oto: () => M.oto ? 1 : 0, yap: () => $('kc').classList.contains('simdi') ? 2 : 0 };
let yan = 0, simdiki = [];
function isik(d, ad, i, m) {
  if (ad === 'mod') return (d.amodI != null ? d.amodI : 0) === i ? 1 : 0; if (ad === 'ped') { if (!d.b) return 0; if (m === 'parca') return i < 4 ? (d.pk[i] ? 1 : 0) : d.pk.filter(Boolean).length === 1 && d.pk[i & 3] ? 1 : 0; if (m === 'isaret') return i < 7 ? (d.isr[i] ? 1 : 0) : M.sil ? 2 : 0; if (m === 'loop') return i < 4 ? (d.loop && d.loop.l === [1, 4, 8, 16][i] ? 1 : 0) : 0; return 0; }
  const v = PAR[ad](d); return v || !(ad === 'cal' && simdiki.includes(d.no)) ? v : 2;
}
function isikla() {
  if (!bagli.length) return; yan = (yan + 1) % 4; const f = yan < 2; simdiki = $('kc').classList.contains('simdi') ? D.filter(d => d.u.cal.classList.contains('isik')).map(d => d.no) : [];
  for (const p of bagli) { if (!p.out) continue; for (const [s, n, ad, dn, i, m] of p.T.I) { const d = D[dn]; let v; if (ad === 'vu') { const x = d.on ? clamp(d.vu || 0, 0, 1) : 0; v = i ? (x < 0.05 ? 0 : Math.round(i + x * (m - i))) : Math.round(x * 127); } else { const y = isik(d, ad, i, m); v = y === 2 ? (f ? 127 : 0) : y ? 127 : 0; } const k = K(s, n); if (p.L.get(k) === v) continue; p.L.set(k, v); try { p.out.send([s, n, v]); } catch {} } }
  for (const d of D) { const P = plak[d.no]; if (P && P.hz) cevir(d, P.hz * 0.1); }
}

/* ---------- kulaklık: sıradaki şarkıyı yalnız sen duy ---------- */
const KU = { mod: oku('kabin-kulak', 'yok'), d: [0, 0], ana: false, kar: 0, id: oku('kabin-kulak-id', '') }; let kg = null, sesEl = null;
const dortKanal = () => E.ctx && E.ctx.destination.maxChannelCount >= 4;
function kulakKurGraf() {
  if (kg) return; initCtx(); const c = E.ctx, G = v => new GainNode(c, { gain: v }); kg = { cue: G(1), ana: G(0), top: G(0.9), sin: new DynamicsCompressorNode(c, { threshold: -4, ratio: 20, attack: 0.002, release: 0.14, knee: 3 }) }; kg.cue.connect(kg.top); E.recOut.connect(kg.ana).connect(kg.top); kg.top.connect(kg.sin); D.forEach(d => { M.dugum(d); d.ku = G(0); d.gate.connect(d.ku).connect(kg.cue); });
}
function kulakAyar() { if (!kg) return; const t = now(), v = KU.mod !== 'yok', bos = !KU.d.some(Boolean); D.forEach(d => d.ku.gain.setTargetAtTime(v && KU.d[d.no] ? d.b ? 0.8 * (1 - KU.kar * 0.6) : 0.8 : 0, t, 0.01)); kg.ana.gain.setTargetAtTime(v && (KU.ana || bos || KU.kar > 0.02) ? Math.max(KU.ana || bos ? 0.8 : 0, KU.kar) : 0, t, 0.01); kulakBoya(); }
function kulakBas(d) { if (KU.mod === 'yok') { ac(true); return toast('Önce kulaklığın nereye takılı, onu seç.'); } KU.d[d.no] = KU.d[d.no] ? 0 : 1; kulakAyar(); }
const cikislar = async sor => { if (!navigator.mediaDevices) return []; let L = await navigator.mediaDevices.enumerateDevices(); if (sor && !L.some(x => x.kind === 'audiooutput' && x.label)) { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(x => x.stop()); L = await navigator.mediaDevices.enumerateDevices(); } return L.filter(x => x.kind === 'audiooutput' && x.deviceId !== 'communications'); };
function sokAyir() { const c = E.ctx; try { E.vol.disconnect(); kg.sin.disconnect(); } catch {} if (kg.uc) { kg.uc.forEach(x => { try { x.disconnect(); } catch {} }); kg.uc = null; } if (sesEl) { sesEl.pause(); sesEl.srcObject = null; sesEl = null; } if (c.destination.maxChannelCount >= 2 && c.destination.channelCount !== 2) { c.destination.channelCount = 2; c.destination.channelInterpretation = 'speakers'; } }
/* yok | alet (1-2 hoparlör, 3-4 kulaklık) | cikis (ikinci ses çıkışı) | kablo (sol hoparlör, sağ kulaklık) */
async function kulakMod(m, id) {
  kulakKurGraf(); const c = E.ctx; sokAyir(); KU.mod = 'yok'; const uc = kg.uc = [];
  try {
    if (m === 'alet') {
      if (!dortKanal() && c.setSinkId) { const a = bagli[0], L = await cikislar(true), h = L.find(x => a && x.label.replace(/[\s-]/g, '').toUpperCase().includes(a.ad.replace(/[\s-]/g, '').toUpperCase())); if (h) { await c.setSinkId(h.deviceId); await new Promise(ok => setTimeout(ok, 250)); } }
      if (!dortKanal()) throw Error('dort'); c.destination.channelCount = 4; c.destination.channelInterpretation = 'discrete'; const s1 = new ChannelSplitterNode(c, { numberOfOutputs: 2 }), s2 = new ChannelSplitterNode(c, { numberOfOutputs: 2 }), b = new ChannelMergerNode(c, { numberOfInputs: 4 }), st = [new GainNode(c, { channelCount: 2, channelCountMode: 'explicit' }), new GainNode(c, { channelCount: 2, channelCountMode: 'explicit' })]; E.vol.connect(st[0]).connect(s1); kg.sin.connect(st[1]).connect(s2); s1.connect(b, 0, 0); s1.connect(b, 1, 1); s2.connect(b, 0, 2); s2.connect(b, 1, 3); b.connect(c.destination); uc.push(s1, s2, b, ...st);
    } else if (m === 'kablo') { const o = [0, 1].map(() => new GainNode(c, { channelCount: 1, channelCountMode: 'explicit' })), b = new ChannelMergerNode(c, { numberOfInputs: 2 }); E.vol.connect(o[0]).connect(b, 0, 0); kg.sin.connect(o[1]).connect(b, 0, 1); b.connect(c.destination); uc.push(...o, b); }
    else if (m === 'cikis') { E.vol.connect(c.destination); const L = await cikislar(true), h = L.find(x => x.deviceId === id) || L.find(x => x.deviceId !== 'default' && /kulak|head|phone|airpod|buds/i.test(x.label)) || L.find(x => x.deviceId !== 'default'); if (!h) throw Error('tek'); const y = new MediaStreamAudioDestinationNode(c); kg.sin.connect(y); uc.push(y); sesEl = new Audio(); sesEl.srcObject = y.stream; await sesEl.setSinkId(h.deviceId); await sesEl.play(); KU.id = h.deviceId; sakla('kabin-kulak-id', h.deviceId); cikisDoldur(L); }
    else E.vol.connect(c.destination); KU.mod = m; if (m !== 'yok' && !KU.d.some(Boolean)) { const d = D.find(x => !x.on) || D[1]; KU.d[d.no] = 1; }
  } catch (e) { sokAyir(); E.vol.connect(c.destination); KU.mod = 'yok'; durum(e.message === 'dort' ? 'Bilgisayar alete yalnız iki kanal veriyor, kulaklık ayrılamadı. Bilgisayarın ses ayarında aleti seç, sayfayı yenile. Mac’te Firefox ile dene. Olmazsa bölücü kablo seç.' : e.message === 'tek' ? 'Başka ses çıkışı bulunamadı. Kulaklığı bağla, yeniden dene.' : e.name === 'NotAllowedError' ? 'Çıkışların adını görmek için tarayıcı mikrofon izni ister. İzin ver, ses kaydedilmez.' : 'Kulaklık açılamadı, başka bir seçenek dene.'); }
  if (KU.mod !== 'yok') durum(''); sakla('kabin-kulak', KU.mod); kulakAyar(); boya();
}
function kulakBoya() { document.body.classList.toggle('kulak', KU.mod !== 'yok'); D.forEach(d => { const b = d.u.kulak; if (b) { b.setAttribute('aria-pressed', String(!!KU.d[d.no])); } }); }
D.forEach(d => { d.u.kulak = el('button', { type: 'button', className: 'kl', 'aria-pressed': 'false', 'aria-label': `Deck ${d.no + 1}: kulaklıkta dinle`, on: { click: () => kulakBas(d) } }, 'Kulaklık ' + (d.no + 1)); $('mKu').append(d.u.kulak); });

/* ---------- alete bağlan ---------- */
const izinli = (() => { const p = document.permissionsPolicy || document.featurePolicy; try { return !p || !p.allowsFeature || p.allowsFeature('midi') || !(p.features && p.features().includes('midi')); } catch { return true; } })(), MIDI = 'requestMIDIAccess' in navigator && izinli;
const adi = s => { const m = String(s || '').match(/([DXC]DJ-?\s?[A-Z]*\d*[A-Z]*\d*|DJM-?\s?\w+)/i); return (m ? m[1] : String(s || 'DJ aleti').replace(/\s*(MIDI|Port|\d+)\s*$/i, '')).trim(); };
function tabloKur(ad) { const x = ALET.find(([r]) => r.test(ad)), T = x ? x[2](ad) : { H: {}, I: [] }, o = oku('kabin-setup-' + ad, {}); T.taninan = !!x; T.yakin = !!(x && x[3] === 'yakin'); T.tur = x && x[3]; T.ogr = Object.keys(o).length; for (const k in o) T.H[k] = o[k]; return T; }
function tara() {
  const G = [...mid.inputs.values()].filter(x => x.state !== 'disconnected' && !/through|virtual|network|iac/i.test(x.name || '')), O = [...mid.outputs.values()], eski = new Map(bagli.map(p => [p.id, p])); let cs = 0;
  const yeni = G.map(x => { const ad = adi(x.name), v = eski.get(x.id); if (v) { eski.delete(x.id); if (v.T.calar) v.deck = cs++ & 1; return v; } const p = { id: x.id, ad, in: x, out: O.find(o => o.name === x.name) || O.find(o => adi(o.name) === ad) || null, T: tabloKur(ad), L: new Map(), deck: 0 }; if (p.T.calar) p.deck = cs++ & 1; x.onmidimessage = e => gelen(p, e.data); ilkSelam(p); return p; });
  for (const p of eski.values()) { p.in.onmidimessage = null; clearInterval(p.can); } const once = bagli.length, vardi = bagli.map(p => p.ad).join(); bagli = yeni; if (ters) bagli.forEach(p => { if (p.T.calar) p.deck ^= 1; }); if (bagli.length && bagli.map(p => p.ad).join() !== vardi) toast(`${bagli.map(p => p.ad).join(', ')} bağlandı.`); else if (once && !bagli.length) toast('DJ aletinin bağlantısı koptu.'); boya();
}
let ters = false;
function ilkSelam(p) { if (!p.out) return; const y = m => { try { p.out.send(m); } catch {} }; (p.T.ac || []).forEach(y); if (sysex && SOR[p.T.tur]) { y(SOR[p.T.tur]); if (p.T.tur === 'flx4') p.can = setInterval(() => y(SOR.flx4), 250); } }
function kapat() { for (const p of bagli) { if (!p.out) continue; for (const [s, n] of p.T.I) if (p.L.get(K(s, n))) try { p.out.send([s, n, 0]); } catch {} (p.T.kapa || []).forEach(m => { try { p.out.send(m); } catch {} }); p.L.clear(); } }
async function baglan() {
  durum('Tarayıcı izin isteyecek, izin ver.'); $('suB').disabled = true;
  try { let a; try { a = await navigator.requestMIDIAccess({ sysex: true }); sysex = true; } catch { a = await navigator.requestMIDIAccess(); sysex = false; } mid = a; mid.onstatechange = () => { clearTimeout(baglan.z); baglan.z = setTimeout(tara, 120); }; sakla('kabin-setup', 1); durum(''); tara(); } catch (e) { mid = null; durum(e && e.name === 'SecurityError' || e && e.name === 'NotAllowedError' ? 'İzin çıkmadı. Adres çubuğundaki ayar simgesinden MIDI iznini aç, yeniden bas.' : 'Bu tarayıcı DJ aletini açamadı. Chrome ya da Edge ile dene.'); }
  $('suB').disabled = false; boya();
}

/* ---------- tuş öğret: tablosu olmayan alet ---------- */
const DERS = [['Deck 1’in Çal tuşuna bas', { a: 'cal', d: 0 }], ['Deck 2’nin Çal tuşuna bas', { a: 'cal', d: 1 }], ['Geçiş kolunu sağa sola oynat', { a: 'kol' }], ['Deck 1’in ses sürgüsünü oynat', { a: 'ses', d: 0 }], ['Deck 2’nin ses sürgüsünü oynat', { a: 'ses', d: 1 }], ['Deck 1’in bas düğmesini çevir (LOW)', { a: 'eq', d: 0, i: 0 }], ['Deck 2’nin bas düğmesini çevir (LOW)', { a: 'eq', d: 1, i: 0 }], ['Deck 1’e şarkı koyan tuşa bas (LOAD)', { a: 'yukle', d: 0 }], ['Deck 2’ye şarkı koyan tuşa bas (LOAD)', { a: 'yukle', d: 1 }], ['Liste düğmesini sağa çevir (BROWSE)', { a: 'gez' }], ['Deck 1’de loop için bir tuş seç, bas', { a: 'loop4', d: 0 }], ['Deck 2’de loop için bir tuş seç, bas', { a: 'loop4', d: 1 }], ['Deck 1’in sözünü kapatacak bir tuşa bas', { a: 'parca', d: 0, i: 0 }], ['Deck 2’nin sözünü kapatacak bir tuşa bas', { a: 'parca', d: 1, i: 0 }], ['Sayacın dediğini yapacak bir tuşa bas', { a: 'yap' }]], KAYAN = ['kol', 'ses', 'eq', 'gez'];
let ogr = null;
function ogrBasla() { const p = bagli[0]; if (!p) return; dn = null; ogr = { p, i: 0, K: {}, g: {} }; boya(); }
function ogrBitir() { const { p, K: k } = ogr; ogr = null; if (Object.keys(k).length) { sakla('kabin-setup-' + p.ad, { ...oku('kabin-setup-' + p.ad, {}), ...k }); p.T = tabloKur(p.ad); uy = {}; toast('Tuşlar kaydedildi. Bu alet bir daha takılınca hazır.'); } boya(); }
function ogrAtla() { ogr.g = {}; if (++ogr.i >= DERS.length) return ogrBitir(); boya(); }
function ogrGelen(p, m) {
  if (p !== ogr.p || m.length < 3 || m[0] >= 0xF0 || performance.now() < (ogr.sus || 0)) return; const [, x] = DERS[ogr.i], t = m[0] & 0xF0, k = K(m[0], m[1]); if (KAYAN.includes(x.a)) { if (t !== 0xB0) return; const g = ogr.g[k] = ogr.g[k] || { s: new Set(), n: 0 }; g.s.add(m[2]); g.n++; if (x.a === 'gez' ? g.n < 2 : g.s.size < 5) return; const u = m[1] >= 32 && m[1] < 64 && ogr.g[k - 32] ? k - 32 : k; ogr.K[u] = { ...x, ...(x.a !== 'gez' && (u !== k || ogr.g[u + 32]) ? { ince: 1 } : {}) }; }
  else { if (!(t === 0x90 && m[2] > 0 || t === 0xB0 && m[2] === 127) || ogr.K[k]) return; ogr.K[k] = x; } ogr.sus = performance.now() + 700; ogrAtla();
}

/* ---------- tuşları dene: basılan tuş ne yaptığını söyler, görevi oradan değişir ---------- */
const PARCA = ['Söz', 'Davul', 'Bas', 'Melodi'], AD = {
  cal: ['Çal', 'Şarkıyı başlatır, çalıyorsa durdurur.'], cue: ['Cue', 'Çalarken başlangıca dönüp durur. Dururken bulunduğun yeri başlangıç yapar.'], sync: ['Sync', 'Deck boşsa sıradaki şarkıyı koyar. Tempoları Kabin zaten eşler.'], basa: ['Başa dön', 'Şarkının girişine gider.'], geriSar: ['Geri sar', 'Plağı geri sararak şarkıyı bitirir.'],
  loopBas: ['Loop başı', 'Dönecek yerin başını koyar.'], loopSon: ['Loop sonu', 'Dönecek yerin sonunu koyar, loop başlar.'], loop4: ['4 vuruş loop', 'Son 4 vuruşu döndürür. Bir daha basınca şarkı sürer.'], loopN: x => [`${x.n} vuruş loop`, 'Bir daha basınca şarkı sürer.'], yari: ['Loop’u yarıya indir', ''], kat: ['Loop’u ikiye katla', ''], atla: x => [`${Math.abs(x.n)} vuruş ${x.n > 0 ? 'ileri' : 'geri'}`, 'Vuruşu bozmadan atlar.'],
  yukle: ['Şarkıyı koy', 'Listede seçtiğin şarkıyı bu deck’e koyar. Seçmediysen sıradakini.'], kulak: ['Kulaklık', 'Bu deck’i yalnız kulaklığında duyarsın.'], mod: x => [`Pedler: ${{ isaret: 'işaret', efekt: 'efekt', atla: 'atla', parca: 'söz, davul, bas, melodi', loop: 'loop' }[x.m]}`, 'Sekiz ped artık bu işi yapar.'], shift: ['Shift', 'Basılı tutup başka bir tuşa bas, o tuşun ikinci görevini görürsün.'],
  dokun: ['Plak', 'Dokunup çevirince scratch yapar, bırakınca şarkı vuruşunda sürer.'], jog: ['Plak', 'Dokunup çevirince scratch yapar, bırakınca şarkı vuruşunda sürer.'], jogHiz: ['Plak', 'Dokunup çevirince scratch yapar, bırakınca şarkı vuruşunda sürer.'], yan: ['Plağın kenarı', 'Dururken şarkının yerini vuruş vuruş ayarlar.'], ara: ['Plak, Shift ile', 'Şarkıda hızla ileri geri gider.'],
  tempo: ['Tempo', 'Masanın hızını değiştirir.'], ses: ['Ses sürgüsü', ''], eq: x => [['Bas', 'Orta', 'Tiz'][x.i], 'Sola çevirince kısılır, ortada olduğu gibi kalır.'], filtre: ['Filtre', 'Sola boğuklaştırır, sağa inceltir.'], parca: x => [PARCA[x.i], 'Basınca susar, bir daha basınca döner.'],
  ped: x => x.m === 'parca' ? x.i < 4 && !x.s ? [PARCA[x.i], 'Basınca susar, bir daha basınca döner.'] : [`Yalnız ${PARCA[x.i & 3].toLocaleLowerCase('tr')}`, 'Öbür parçaları susturur.'] : [x.s && x.m === 'isaret' ? `İşaret ${x.i + 1}’i sil` : `${{ loop: 'Loop ', atla: 'Atla ', efekt: 'Efekt ', isaret: '' }[x.m]}${M.pedAd(x.m, x.i)}`, { loop: x.i < 4 ? 'Bir daha basınca şarkı sürer.' : 'Bastığın sürece döner.', atla: 'Vuruşu bozmadan atlar.', efekt: '', isaret: x.s ? '' : 'Doluysa oraya atlar, boşsa bulunduğun yeri saklar.' }[x.m]],
  kol: ['Geçiş kolu', 'Solda yalnız 1, sağda yalnız 2 duyulur.'], gez: ['Listede gez', 'Çevirdikçe şarkı seçilir.'], tasi: ['Sırasını değiştir', 'Seçili şarkıyı listede yukarı aşağı taşır.'], gezBas: ['Boş deck’e koy', 'Seçtiğin şarkıyı çalmayan deck’e koyar.'], dinle: ['Kulaklıkta dinle', 'Seçtiğin şarkıyı nakaratından dinletir. Bir daha basınca susar.'], sonraYap: ['Sıradaki yap', 'Seçtiğin şarkı çalandan hemen sonra gelir.'], uyan: ['Uyanlar', 'Çalan şarkıya uyanları gösterir. Bir daha basınca bütün liste döner.'], geri: ['Geri', 'Dinlemeyi kapatır, bütün listeye döner.'], geriAl: ['Geri al', 'Listede yaptığın son değişikliği geri alır.'],
  yap: ['Sayacın düğmesi', 'Ekrandaki sayaç ne diyorsa onu yapar. Vakti gelince ışığı yanıp söner.'], gecir: ['Kabin geçirsin', 'Geçişi baştan sona Kabin yapar.'], sur: ['Hepsini çal', 'Listeyi art arda çalar, geçişleri Kabin yapar.'], kulakAna: ['Hoparlördekini kulaklıkta duy', ''], kulakKar: ['Kulaklık karışımı', 'Hazırladığın şarkıyla hoparlördekinin kulaklıktaki oranı.'], bos: ['Görevi yok', 'Bu tuşu boş bıraktın.'],
};
const anlat = x => { const a = AD[x.a]; return a ? typeof a === 'function' ? a(x) : a : [x.a, '']; };
const GOREV = { tus: { deck: [{ a: 'cal' }, { a: 'cue' }, { a: 'yukle' }, { a: 'sync' }, { a: 'kulak' }, ...[0, 1, 2, 3].map(i => ({ a: 'parca', i })), { a: 'loop4' }, { a: 'yari' }, { a: 'kat' }, { a: 'atla', n: 4 }, { a: 'atla', n: -4 }, ...[0, 1, 2, 3].map(i => ({ a: 'ped', m: 'isaret', i, s: 0 })), { a: 'ped', m: 'efekt', i: 0, s: 0 }, { a: 'geriSar' }], genel: ['yap', 'gecir', 'sur', 'gezBas', 'dinle', 'sonraYap', 'uyan', 'geri', 'geriAl', 'kulakAna'].map(a => ({ a })) }, surgu: { deck: [{ a: 'ses' }, ...[2, 1, 0].map(i => ({ a: 'eq', i })), { a: 'filtre' }, { a: 'tempo' }], genel: [{ a: 'kol' }, { a: 'kulakKar' }] }, donen: { deck: [], genel: [{ a: 'gez' }, { a: 'tasi' }] } };
const imza = x => [x.a, x.d == null ? '' : x.d, x.m || '', x.i == null ? '' : x.i, x.n || '', x.s ? 1 : ''].join('/');
let dn = null;
function deneAc(v) { dn = v ? { son: new Map(), say: new Map(), k: null } : null; boya(); if (v) deneBoya(); }
function deneGelen(p, m) {
  const s = m[0], n = m[1], v = m[2], t = s & 0xF0, k = K(s, n), H = p.T.H; if (m.length < 3 || t !== 0x90 && t !== 0xB0 || t === 0x90 && !v) return; if (t === 0xB0 && n >= 32 && n < 64 && !H[k] && (dn.son.has(k - 32) || H[k - 32])) { dn.son.set(k, v); return; }
  const x = H[k], don = x && DONEN.includes(x.a), once = dn.son.get(k), D_ = dn.say.get(k) || new Set(), c = (dn['c' + k] = (dn['c' + k] || 0) + 1); D_.add(v); dn.say.set(k, D_); dn.son.set(k, v); if (t === 0xB0 && (don ? v === 64 || !v : v !== 127 && (once == null || once === v) && c < 3)) return;
  const tek = [...D_].every(y => !y || y === 127), az = [...D_].every(y => y && (y < 12 || y > 116 || y > 60 && y < 68) && y !== 64); if (!v && tek) return; dn.p = p; dn.tip = t === 0x90 ? 'tus' : x && x.a !== 'bos' ? don ? 'donen' : SURGU.includes(x.a) ? 'surgu' : 'tus' : tek ? 'tus' : az ? 'donen' : 'surgu'; const im = dn.k + dn.eski; dn.k = k; dn.eski = dn.tip; if (im !== k + dn.tip) deneBoya();
}
function deneBoya() {
  const v = dn.k != null, p = dn.p, x = v && p.T.H[dn.k], [a, b] = x ? anlat(x) : ['', '']; $('suEa').textContent = !v ? 'Alette bir tuşa bas ya da bir kolu oynat' : x ? (x.d == null || x.a === 'bos' ? '' : `Deck ${deckNo(x, p) + 1}: `) + a : 'Bu tuşa görev verilmemiş'; $('suEs').textContent = !v ? 'Ne işe yaradığı burada yazar. Bu açıkken tuşlar müziğe dokunmaz.' : x ? b : `Aşağıdan bir görev seç. Tuşun numarası ${(dn.k >> 8).toString(16).toUpperCase()} ${(dn.k & 255).toString(16).toUpperCase().padStart(2, '0')}.`;
  $('suE').dataset.d = x && x.d != null && x.a !== 'bos' ? deckNo(x, p) + 1 : ''; $('suGk').hidden = !v || !!x && (x.a === 'shift' || x.a === 'dokun' || x.a.startsWith('jog')); if (!v) return; const G = GOREV[dn.tip], g = $('suG'), op = y => el('option', { value: JSON.stringify(y), textContent: anlat(y)[0] }), gr = (l, L) => L.length ? el('optgroup', { label: l }, ...L.map(op)) : null, dk = p.T.calar ? [['Bu çalar', 'port']] : [['Deck 1', 0], ['Deck 2', 1]], ozel = oku('kabin-setup-' + p.ad, {})[dn.k];
  g.replaceChildren(...[x ? null : el('option', { value: '', textContent: 'Görev seç' }), ...(G.deck.length ? dk.map(([l, d]) => gr(l, G.deck.map(y => ({ ...y, d })))) : []), gr(p.T.calar || G.deck.length ? 'Genel' : 'Liste', G.genel), op({ a: 'bos' }), ozel && el('option', { value: '-', textContent: 'Aletin kendi ayarına dön' })].filter(Boolean)); const s = x ? [...g.querySelectorAll('option')].find(o => o.value.length > 1 && imza(JSON.parse(o.value)) === imza(x)) : g.options[0]; if (s) g.value = s.value; else if (x) { g.prepend(el('option', { value: '', textContent: a })); g.value = ''; }
}
function gorevVer(deg) { if (!dn || dn.k == null || !deg) return; const p = dn.p, ad = 'kabin-setup-' + p.ad, o = oku(ad, {}); if (deg === '-') delete o[dn.k]; else { const x = JSON.parse(deg); if (dn.tip === 'surgu' && dn.son.has(dn.k + 32)) x.ince = 1; o[dn.k] = x; } sakla(ad, o); bagli.forEach(q => { if (q.ad === p.ad) q.T = tabloKur(q.ad); }); uy = {}; boya(); deneBoya(); toast(deg === '-' ? 'Eski görevine döndü.' : 'Görevi değişti. Bu alette hep böyle kalır.', 2200); }

/* ---------- pencere ---------- */
const durum = m => { const x = $('suD'); x.textContent = m; x.hidden = !m; };
function cikisDoldur(L) { const s = $('suK2'); s.replaceChildren(...L.filter(x => x.deviceId !== 'default').map(x => el('option', { value: x.deviceId, textContent: x.label || 'Ses çıkışı' }))); if (KU.id) s.value = KU.id; }
const AYNI = ['Çal, plak, ses, tiz, orta, bas, filtre, kol', 'aletin üstünde yazdığı gibi'], SAYAC = ['BEAT FX ON/OFF', 'ekrandaki sayacın düğmesi. Basma vakti gelince yanıp söner'], PEDL = ['Pedler', 'HOT CUE işaret, PAD FX efekt, BEAT JUMP atla, SAMPLER söz davul bas melodi'], AKILLI = ['SMART CFX ve SMART FADER', 'birincisi hepsini çalar, ikincisinde geçişi Kabin yapar'];
const NASIL = {
  ddj: [AYNI, SAYAC, PEDL, ['BROWSE ve LOAD', 'listede gez, şarkıyı koy. Gezmeden basarsan sıradakini koyar'], ['SHIFT + BROWSE', 'çevirince seçili şarkının sırası değişir']],
  flx4: [AYNI, SAYAC, AKILLI, PEDL, ['BROWSE ve LOAD', 'listede gez, şarkıyı koy. Gezmeden basarsan sıradakini koyar'], ['SHIFT + BROWSE', 'çevirince seçili şarkının sırası değişir, basınca kulaklığında dinlersin'], ['SHIFT + LOAD 1', 'seçili şarkıyı sıradaki yapar'], ['SHIFT + LOAD 2', 'çalana uyan şarkıları gösterir, bir daha basınca liste döner'], ['SHIFT + SMART FADER', 'listedeki son değişikliği geri alır']],
  rx3: [AYNI, SAYAC, ['Pedler', 'HOT CUE işaret, BEAT LOOP loop, sonraki söz davul bas melodi, sonuncusu atla'], ['Yuvarlak seçici ve LOAD', 'listede gez, şarkıyı koy'], ['SHIFT + yuvarlak seçici', 'çevirince seçili şarkının sırası değişir, basınca kulaklığında dinlersin'], ['TAG TRACK', 'seçili şarkıyı sıradaki yapar'], ['TRACK FILTER', 'çalana uyan şarkıları gösterir'], ['BACK', 'bütün listeye döner. SHIFT ile basınca son değişikliği geri alır']],
  cdj: [['PLAY, CUE, plak, loop, HOT CUE', 'aletin üstünde yazdığı gibi'], ['Yuvarlak seçici', 'çevir, listede gez. Bas, şarkıyı bu çalara koy'], ['TAG TRACK', 'seçili şarkıyı sıradaki yapar'], ['TRACK FILTER', 'çalana uyan şarkıları gösterir'], ['BACK', 'bütün listeye döner']],
};
function boya() {
  const p = bagli[0], T = p && p.T; $('suN').textContent = ogr ? DERS[ogr.i][0] : p ? bagli.map(x => x.T.calar && bagli.length > 1 ? `${x.ad} (Deck ${x.deck + 1})` : x.ad).join(', ') : mid ? 'Alet bulunamadı' : 'DJ aletini bağla';
  $('suT').textContent = ogr ? `${ogr.i + 1} / ${DERS.length}. Aletinde yoksa geç.` : !p ? mid ? 'USB kablosunu tak, aleti aç. Takılınca kendiliğinden görünür. Rekordbox gibi başka bir program açıksa kapat.' : 'Aleti USB ile bilgisayara tak, sonra Bağla’ya bas. Tuşlar masayı oynatır, ışıklar masaya göre yanar. Pioneer aletlerini tanırım, başkasının tuşlarını bana öğretirsin.' : !T.taninan && !T.ogr ? 'Bu aletin tuşlarını bilmiyorum. Bir dakikada öğretebilirsin.' : !T.taninan ? 'Öğrettiğin tuşlar hazır.' : T.yakin ? 'Bu modeli tam tanımıyorum, aynı ailenin tuşlarıyla çalışıyor. Tuşları dene ile kontrol et, tutmayanın görevini oradan değiştir.' : T.calar ? 'Çaları USB’den SOURCE, CONTROL MODE’a al. Kol ve ses ekranda.' : /RX3/.test(p.ad) ? 'Alette SOURCE, SOFTWARE CONTROL, sonra LOAD 1 ve LOAD 2’ye bas.' : 'Hazır. Işıklar masaya göre yanıyor.';
  $('suB').hidden = !!mid || !MIDI; $('suO').hidden = !p || !!ogr || !!dn || !!(T && T.taninan && !T.yakin); $('suV').hidden = !p || !!ogr; $('suV').textContent = dn ? 'Denemeyi bitir' : 'Tuşları dene'; $('suV').className = p && !dn && (T.taninan || T.ogr) ? 'hot' : ''; $('suE').hidden = !dn || !p; $('suO').className = p && !T.taninan && !T.ogr ? 'hot' : ''; $('suO').textContent = T && T.ogr ? 'Tuşları yeniden öğret' : 'Tuşları öğret'; $('suA').hidden = $('suF').hidden = !ogr; $('suY').hidden = !(bagli.filter(x => x.T.calar).length > 1); $('suS').hidden = !(T && T.ogr) || !!ogr; $('suL').hidden = !(T && T.taninan) || !!ogr || !!dn; if (T && T.aile && $('suL').dataset.a !== T.aile) { $('suL').dataset.a = T.aile; $('suL').replaceChildren(...NASIL[T.aile].map(([a, b]) => el('li', {}, el('b', { textContent: a }), ': ' + b + '.'))); }
  $('suK').value = KU.mod; $('suK').querySelector('[value=alet]').hidden = $('suK').querySelector('[value=alet]').disabled = !p; $('suK2').hidden = KU.mod !== 'cikis' || $('suK2').children.length < 2; $('suKn').textContent = { yok: 'Sıradaki şarkıyı hoparlöre vermeden kendin dinlersin.', alet: 'Hoparlörü aletin arkasına, kulaklığı önüne tak.', cikis: 'Hoparlör bilgisayarda, kulaklık ikinci çıkışta. Bluetooth kulaklık biraz geç duyurur.', kablo: 'Sol kanal hoparlöre, sağ kanal kulaklığa gider. İkiye ayıran kulaklık kablosu gerekir, telefonda da çalışır.' }[KU.mod]; $('mU').classList.toggle('bagli', !!p); $('mU').textContent = p ? p.ad : 'Setup'; $('mU').setAttribute('aria-label', p ? `${p.ad} bağlı, setup ayarları` : 'Setup: DJ aleti ve kulaklık');
}
let onceki = null; function ac(a) { const v = $('su'); if (a === !v.hidden) return; if (a) { onceki = document.activeElement; v.hidden = false; boya(); $('suX').focus({ preventScroll: true }); } else { if (ogr) ogrBitir(); dn = null; v.hidden = true; if (onceki && onceki.focus) onceki.focus({ preventScroll: true }); } }
$('suV').onclick = () => deneAc(!dn); $('suG').onchange = e => gorevVer(e.target.value); $('suM').hidden = !MIDI; $('suMy').hidden = MIDI;
$('mU').onclick = () => ac(true); $('suX').onclick = () => ac(false); $('su').addEventListener('click', e => { if (e.target === $('su')) ac(false); }); addEventListener('keydown', e => { if ($('su').hidden) return; if (e.key === 'Escape') return ac(false); if (e.key !== 'Tab') return; const L = [...$('su').querySelectorAll('button,select,a[href]')].filter(x => x.offsetParent && !x.disabled), i = L.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === L.length - 1) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } });
$('suB').onclick = baglan; $('suO').onclick = ogrBasla; $('suA').onclick = ogrAtla; $('suF').onclick = ogrBitir; $('suY').onclick = () => { ters = !ters; bagli.forEach(p => { if (p.T.calar) p.deck ^= 1; }); boya(); }; $('suS').onclick = () => { for (const p of bagli) { try { localStorage.removeItem('kabin-setup-' + p.ad); } catch {} p.T = tabloKur(p.ad); } toast('Öğrettiğin tuşlar silindi.'); boya(); };
$('suK').onchange = e => kulakMod(e.target.value); $('suK2').onchange = e => kulakMod('cikis', e.target.value); if (!('setSinkId' in HTMLMediaElement.prototype) || !navigator.mediaDevices) $('suK').querySelector('[value=cikis]').remove();
setInterval(isikla, 100); addEventListener('pagehide', kapat); KU.mod = KU.mod === 'kablo' ? 'kablo' : 'yok'; if (KU.mod === 'kablo') { KU.mod = 'yok'; addEventListener('pointerdown', () => kulakMod('kablo'), { once: true }); }
/* Daha önce izin verildiyse alet kendiliğinden bağlanır. */
if (MIDI && oku('kabin-setup', 0) && navigator.permissions) navigator.permissions.query({ name: 'midi', sysex: true }).then(r => { if (r.state === 'granted') baglan(); }, () => {});
new MutationObserver(() => { if (gezId) gezBoya(); }).observe($('mL'), { childList: true }); boya(); kulakBoya();
return { gelen, baglan, ac, KU, kulakMod, kulakGiris: () => { if (KU.mod === 'yok') return null; kulakKurGraf(); return kg.cue; }, get bagli() { return bagli; }, get ogr() { return ogr; }, get dn() { return dn; }, gezId: () => gezId, tara };
};
