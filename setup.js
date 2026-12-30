'use strict';
/* DJ aleti: controller'ın tuşları masayı oynatır, masanın durumu aletin ışıklarına gider.
   Sayılar üreticinin kendi "MIDI Message List" belgelerinden: DDJ-FLX2, FLX4, FLX6, FLX10, 200, 400, 800, 1000, SB, SB2, SB3, SX2, SX3, REV1, GRV6, XDJ-RX3, XDJ-XZ, XDJ-AZ, OPUS-QUAD, OMNIS-DUO, CDJ-3000.
   Listede olmayan alet "Tuşları öğret" ile tanıtılır. Anahtar: durum baytı * 256 + ilk veri baytı. */
self.SETUP_KUR = api => {
const { $, el, toast, E, M, initCtx } = api, D = M.D, now = () => E.ctx ? E.ctx.currentTime : 0, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), K = (s, n) => s * 256 + n;
const oku = (k, y) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : y; } catch { return y; } }, sakla = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/* ---------- alet tabloları ---------- */
const NO = 0x90, CC = 0xB0, TUR = 1.8; // plağın bir turu, saniye
const PEDMOD = ['isaret', 'efekt', 'atla', 'parca', 'loop', 'efekt', 'loop', 'atla'], MODT = '1B 1E 20 22 69 6B 6D 6F';
/* Her modelin kendi belgesinden. k: deck tuşları, g: bütün aletin tuşları, pm: ped sayfaları, tek: Shift'li ped aynı kanalda 8 sonrası, kat: tek mikser şeridi iki deck'e bakar, ana: kulaklıkta ana ses tuşu, es: SYNC tuşu, lp: loop ışığı, iki: yalnız deck 1 ve 2, sf: ped sayfalarının numarası, pn: ped sayısı, vu ve dl: ses ve dolu ışığı var mı. */
const YUR = '10:loopBas 11:loopSon 14:loop4 4D:loop4 50:bos 51:yari 53:kat', SER = '14:loop4 12:yari 13:kat', LS1 = ' 9658:sonraYap 9659:uyan 9642:dinle', FXS = ' 9447:yap 9547:yap 9448:gecir 9548:gecir 9449:sur 9549:sur', FXT = ' 9447:yap 9443:gecir', GRI = ' 9665:geri 9666:geriAl', L34 = ' 9648:yukle0 9649:yukle1', ATL = ' 5E:atla-4 5F:atla4', FXB = ' 9463:tarz1 9464:tarz-1 944A:yer0 944B:yer1';
const PSB = ['isaret', 'loop', 'atla', 'parca', 'isaret', 'loop', 'loop', 'efekt'];
const DDJ = {
  FLX4: { iki: 1, k: YUR.replace('14:loop4 ', '') + ' 0E:geriSar', g: '9600:sur 9601:gecir 9447:yap 9547:yap 9443:gecir 9543:gecir 9642:dinle 9668:sonraYap 967A:uyan 9609:geriAl' + FXB, aile: 'flx4', lp: 0x11, dl: 0, dr: [0xB402] },
  400: { iki: 1, dl: 0, k: YUR + ' 47:geriSar', g: '9642:dinle 9668:sonraYap 967A:uyan 9678:geriAl' + FXT + FXB, aile: 'd400', lp: 0x11, dr: [0xB402] },
  200: { iki: 1, liste: 0, vu: 0, dl: 0, tr: 0, k: '47:geriSar', g: '9659:gecir 965A:yap', pm: ['isaret'], aile: 'sade' },
  FLX2: { iki: 1, liste: 0, vu: 0, dl: 0, tr: 0, k: '47:geriSar', g: '9601:gecir 9609:yap', pm: ['isaret', 'efekt', 'loop', 'parca'], sf: [0, 1, 6, 3], mt: '', aile: 'sade' },
  SB3: { k: SER + ' 47:geriSar 61:loopBas 62:loopSon', g: LS1 + FXS + L34 + ' 9463:geriAl 9563:geriAl', pm: ['isaret', 'efekt', 'atla', 'parca', 'atla', 'loop', 'loop', 'efekt'], mt: '1B 1E 20 22 69 6B 6D 6E', tek: 1, kat: 1, ana: 0x5B, dl: 0, aile: 'sb', lp: 0x14, dr: [0xB402, 0xB502] },
  SB2: { pn: 4, dl: 0, k: '47:geriSar 35:dokun', g: LS1 + FXS + L34 + ' 9463:geriAl 9563:geriAl', pm: PSB, tek: 1, kat: 1, ana: 0, mix: 0x05, aile: 'sb' },
  SB: { pn: 4, vu: 0, dl: 0, tr: 0, k: '47:geriSar 35:dokun', g: LS1 + FXS + GRI, pm: PSB, tek: 1, ana: 0, mix: 0x05, aile: 'sb' },
  SX2: { k: SER + ' 47:geriSar 61:loopBas 62:loopSon 10:loopBas 11:loopSon', g: LS1 + FXS + GRI + L34 + ' 9667:sonraYap', pm: ['isaret', 'loop', 'atla', 'parca', 'isaret', 'loop', 'loop', 'efekt'], tek: 1, aile: 'sx', lp: 0x14 },
  SX3: { k: SER + ' 47:geriSar 61:loopBas 62:loopSon 10:loopBas 11:loopSon', g: LS1 + FXS + GRI + L34 + ' 9667:sonraYap', pm: ['isaret', 'loop', 'atla', 'parca', 'isaret', 'loop', 'loop', 'efekt'], mt: '1B 1E 20 22 69 6B 6D 6E', tek: 1, es: 0x5D, aile: 'sx', lp: 0x14 },
  REV1: { k: SER + ' 47:geriSar 10:loopBas 11:loopSon', g: LS1 + FXS + L34 + ' 9662:geriAl', pm: ['isaret', 'loop', 'atla', 'parca', 'atla', 'loop', 'efekt', 'efekt'], kat: 1, shift: 0x963F, vu: 0, dl: 0, aile: 'sb', lp: 0x14 },
  GRV6: { k: YUR + ' 47:geriSar 00:parca1', g: LS1 + FXT + GRI + L34 + ' 967A:uyan 9635:uyan 9636:dinle', pm: ['isaret', 'parca', 'atla', 'efekt', 'isaret', 'efekt', 'loop', 'atla'], aile: 'buyuk', lp: 0x11 },
  FLX6: { dl: 0, k: YUR + ' 47:geriSar', g: LS1 + L34 + ' 9447:yap 9448:yap 9449:yap 9547:yap 9548:yap 9549:yap 967A:uyan', pm: ['isaret', 'efekt', 'atla', 'parca', 'isaret', 'atla', 'loop', 'efekt'], aile: 'd400', lp: 0x11 },
  FLX10: { k: '10:loopBas 11:loopSon 14:loop4 4D:bos 50:bos 51:yari 53:kat 61:atla-16 62:atla16 47:geriSar 0D:parca1 0E:parca0 0F:parca3' + ATL, g: '965D:dinle 966D:dinle 965E:dinle 966F:dinle 967A:uyan 9668:sonraYap' + FXT + GRI + L34, bas: 0, aile: 'buyuk', lp: 0x14 },
  800: { k: YUR + ' 47:geriSar' + ATL, g: '9642:dinle 965D:sonraYap 966D:sonraYap 967A:uyan 9668:sonraYap' + FXT + GRI + L34, kat: 1, aile: 'buyuk', lp: 0x11 },
  1000: { k: '10:loopBas 11:loopSon 14:loop4 4D:bos 50:bos 51:yari 53:kat 47:geriSar' + ATL, g: '965D:dinle 966D:dinle 965E:dinle 966F:dinle 967A:uyan 9668:sonraYap' + FXT + GRI + L34, bas: 0, aile: 'buyuk', lp: 0x14 },
};
const gorev = y => { const m = /^(yukle|atla|parca|loopN|yer|tarz)(-?\d+)$/.exec(y); return !m ? { a: y } : m[1] === 'yer' ? { a: 'yer', i: +m[2] } : m[1] === 'yukle' ? { a: 'yukle', d: +m[2] } : m[1] === 'parca' ? { a: 'parca', i: +m[2] } : { a: m[1], n: +m[2] }; };
const satir = (t, f) => { for (const x of (t || '').split(' ')) if (x) { const [k, y] = x.split(':'); f(parseInt(k, 16), gorev(y)); } };
const dmodel = ad => { const m = /DDJ-?\s?(FLX10|FLX2|FLX4|FLX6|GRV6|REV1|SB3|SB2|SB|SX2|SX3|1000|800|400|200)(?!\d)/i.exec(ad); return m && m[1].toUpperCase(); };
function ddj(ad) {
  const M_ = DDJ[dmodel(ad)] || { k: '47:geriSar', g: '', ana: 0, tr: 0, pm: [], aile: 'ddj' }, H = {}, I = [], pm = M_.pm || PEDMOD, mt = (M_.mt == null ? MODT : M_.mt).split(' ').filter(Boolean).map(x => parseInt(x, 16)), es = M_.es || 0x58, ana = M_.ana == null ? 0x63 : M_.ana; // H: gelen, I: ışık
  for (let n = 0; n < (M_.iki ? 2 : 4); n++) {
    const d = n & 1, N = NO + n, C = CC + n, t = (k, a, x) => { H[K(N, k)] = { a, d, ...x }; }, c = (k, a, x) => { H[K(C, k)] = { a, d, ...x }; }, S = j => (M_.sf ? M_.sf[j] : j) * 16;
    t(0x0B, 'cal'); t(0x0C, 'cue'); t(0x48, 'basa'); t(es, 'sync'); if (!M_.shift) t(0x3F, 'shift'); t(0x36, 'dokun'); t(0x67, 'dokun', { s: 1 }); satir(M_.k, (k, y) => { H[K(N, k)] = { ...y, d }; });
    if (pm.length > 1) mt.forEach((k, i) => t(k, 'mod', { m: pm[i], i }));
    c(0x22, 'jog', { tur: 720 }); c(0x23, 'jog', { tur: 720 }); c(0x21, 'yan', { tur: 720 }); c(0x26, 'yan', { tur: 720 }); c(0x29, 'ara', { tur: 720 }); c(0x1F, 'ara', { tur: 720 }); c(0x00, 'tempo', { ince: 1 });
    pm.forEach((m, j) => { for (let i = 0; i < (M_.pn || 8); i++) for (const s of [0, 1]) H[M_.tek ? K(0x97 + n, S(j) + i + s * 8) : K(0x97 + n * 2 + s, S(j) + i)] = { a: 'ped', d, m, i, s }; });
    if (n > 1 && !M_.kat) continue; t(0x54, 'kulak'); c(0x07, 'eq', { i: 2, ince: 1 }); c(0x0B, 'eq', { i: 1, ince: 1 }); c(0x0F, 'eq', { i: 0, ince: 1 }); c(0x13, 'ses', { ince: 1 }); if (M_.tr !== 0) c(0x04, 'trim', { ince: 1 }); H[K(0xB6, 0x17 + n)] = { a: 'filtre', d, ince: 1 }; if (n > 1) continue;
    I.push([N, 0x0B, 'cal', n], [N, 0x0C, 'cue', n], [N, es, 'sync', n], [N, 0x54, 'kulak', n]); if (M_.dl !== 0) I.push([0x9F, n, 'dolu', n]); if (M_.vu !== 0) I.push([C, 0x02, 'vu', n]); if (M_.lp) I.push([N, M_.lp, 'loop', n]); if (M_.lp === 0x11) I.push([N, 0x10, 'loopBas', n]);
    if (pm.length > 1) mt.forEach((k, i) => I.push([N, k, 'mod', n, i])); pm.forEach((m, j) => { for (let i = 0; i < (M_.pn || 8); i++) I.push([M_.tek ? 0x97 + n : 0x97 + n * 2, S(j) + i, 'ped', n, i, m]); });
  }
  Object.assign(H, { [K(0xB6, 0x1F)]: { a: 'kol', ince: 1 } }); if (M_.liste !== 0) Object.assign(H, { [K(0xB6, 0x40)]: { a: 'gez' }, [K(0xB6, 0x64)]: { a: 'tasi' }, [K(0x96, 0x46)]: { a: 'yukle', d: 0 }, [K(0x96, 0x47)]: { a: 'yukle', d: 1 } });
  if (M_.bas !== 0 && M_.liste !== 0) H[K(0x96, 0x41)] = { a: 'gezBas' }; if (ana) { H[K(0x96, ana)] = { a: 'kulakAna' }; I.push([0x96, ana, 'kulakAna']); } if (M_.shift) H[M_.shift] = { a: 'shift' }; const mix = M_.mix || (/^(d400|flx4|buyuk)$/.test(M_.aile) ? 0x0C : 0); if (mix) H[K(0xB6, mix)] = { a: 'kulakKar', ince: 1 };
  for (const k of M_.dr || []) H[k] = { a: 'derin' }; satir(M_.g, (k, y) => { H[k] = y; if (y.a === 'yap' || y.a === 'sur') I.push([k >> 8, k & 255, y.a]); if (y.a === 'gecir') I.push([k >> 8, k & 255, 'oto']); }); return { H, I, aile: M_.aile };
}
/* Tek gövde aletler: aynı numaraları kullanırlar, ayrıldıkları yer kendi satırında. */
const TEK = {
  RX3: { k: '02:atla4 03:atla-4 04:atla16 05:basa 08:loop4 0B:kat 0C:yari 06:loopBas 45:loop4 07:loopSon', ped: 1, ac: 1, g: 1 },
  XZ: { k: '02:atla4 03:atla-4 04:atla16 05:basa 08:loop4 0B:kat 0C:yari 06:loopBas 45:loop4 07:loopSon 43:loop4 44:loopN8 3F:shift', ped: 1, g: 1 },
  AZ: { k: '02:atla4 03:atla-4 04:atla16 05:basa 16:atla4 17:atla16 18:atla-4 19:atla-16 08:loop4 0B:kat 0C:yari 06:loopBas 45:loop4 07:loopSon 43:loop4 44:loopN8 3F:shift', ped: 19, g: 1 },
  QUAD: { k: '04:atla16 05:basa 2C:atla4 49:atla16 2D:atla-4 4A:atla-16 06:loopBas 45:loop4 07:loopSon 43:loop4 44:loopN8 3F:shift', isr: [0x08, 0x0B, 0x0D, 0x0F, 0x15, 0x17, 0x19, 0x1B], isrS: [0x0A, 0x0C, 0x0E, 0x14, 0x16, 0x18, 0x1A, 0x1C], ana: 0, g: 2 },
  DUO: { k: '2C:atla4 49:atla16 2D:atla-4 4A:atla-16 05:basa 0B:kat 0C:yari 43:loop4 44:loopN8 3F:shift', ped: 2, ana: 0, g: 0 },
};
const tmodel = ad => { const m = /RX3|XZ|AZ|QUAD|DUO/i.exec(ad); return m ? m[0].toUpperCase() : 'RX3'; };
function rx3(ad) {
  const T_ = TEK[tmodel(ad)], H = {}, I = [], PM = ['isaret', 'loop', 'parca', 'atla', 'efekt', 'efekt', 'efekt', 'efekt'];
  for (let n = 0; n < 4; n++) {
    const d = n & 1, N = NO + n, C = CC + n, t = (k, a, x) => { H[K(N, k)] = { a, d, ...x }; }, c = (k, a, x) => { H[K(C, k)] = { a, d, ...x }; };
    t(0x00, 'cal'); t(0x01, 'cue'); t(0x1F, 'sync'); t(0x20, 'dokun'); t(0x48, 'dokun', { s: 1 }); t(0x51, 'yukle'); satir(T_.k, (k, y) => { H[K(N, k)] = { ...y, d }; });
    if (T_.ped === 1 || T_.ped === 19) [0x22, 0x23, 0x24, 0x25].forEach((k, i) => { t(k, 'mod', { m: PM[i], i }); t(k + 4, 'mod', { m: T_.ped === 19 ? ['isaret', 'loop', 'atla', 'atla'][i] : 'efekt', i: 4 }); }); c(0x22, 'jog', { tur: 720 }); c(0x21, 'yan', { tur: 720 }); c(0x26, 'yan', { tur: 720 }); c(0x29, 'ara', { tur: 720 }); c(0x00, 'tempo', { ince: 1 });
    if (T_.isr) T_.isr.forEach((k, i) => { t(k, 'ped', { m: 'isaret', i, s: 0 }); t(T_.isrS[i], 'ped', { m: 'isaret', i, s: 1 }); });
    if (T_.ped === 1) for (let m = 0; m < 8; m++) for (let i = 0; i < 8; i++) for (const s of [0, 1]) H[K(0x95 + n, m * 16 + i + s * 8)] = { a: 'ped', d, m: PM[m], i, s };
    if (T_.ped === 2) for (let i = 0; i < 8; i++) for (const s of [0, 1]) H[K(0x95 + n, i + s * 8)] = { a: 'ped', d, m: 'isaret', i, s };
    if (T_.ped === 19) for (let i = 0; i < 8; i++) [['isaret', 0], ['isaret', 1], ['loop', 0], ['loop', 1], ['parca', 0], ['parca', 0], ['parca', 1], ['parca', 1], ['parca', 1], ['atla', 0], ['atla', 1], ['isaret', 0], ['isaret', 1], ['loop', 0], ['loop', 1], ['atla', 0], ['atla', 1], ['atla', 0], ['atla', 1]].forEach(([m, s], j) => { H[K((i < 4 ? 0x95 : 0x99) + n, (i & 3) * 19 + j)] = { a: 'ped', d, m, i, s }; });
    if (n > 1) continue; const [hi, mi, lo, fi, fa, cu] = n ? [7, 8, 9, 0x0A, 0x12, 0x47] : [2, 3, 4, 5, 0x11, 0x46]; for (const [k, x] of [[hi, { a: 'eq', i: 2 }], [mi, { a: 'eq', i: 1 }], [lo, { a: 'eq', i: 0 }], [fi, { a: 'filtre' }], [fa, { a: 'ses' }], [cu, { a: 'kulak' }], [n ? 6 : 1, { a: 'trim' }]]) H[K(0xB4, k)] = { d: n, ...x };
    I.push([N, 0x00, 'cal', n], [N, 0x01, 'cue', n], [N, 0x1F, 'sync', n], [N, 0x51, 'dolu', n], [0xB4, cu, 'kulak', n]); if (T_ === TEK.RX3) I.push([C, 0x02, 'vu', n, 60, 109]); if (/06:/.test(T_.k)) I.push([N, 0x06, 'loopBas', n], [N, 0x07, 'loop', n]);
    if (T_.ped === 1 || T_.ped === 19) [0x22, 0x23, 0x24, 0x25].forEach((k, i) => I.push([N, k, 'mod', n, i])); if (T_.ped === 1) for (let m = 0; m < 4; m++) for (let i = 0; i < 8; i++) I.push([0x95 + n, m * 16 + i, 'ped', n, i, PM[m]]); if (T_.ped === 2) for (let i = 0; i < 8; i++) I.push([0x95 + n, i, 'ped', n, i, 'isaret']); if (T_.isr) T_.isr.forEach((k, i) => I.push([N, k, 'ped', n, i, 'isaret']));
  }
  Object.assign(H, { [K(0xB4, 0x0B)]: { a: 'kol' }, [K(0xB0, 0x4F)]: { a: 'gez' }, [K(0xB0, 0x60)]: { a: 'tasi' }, [K(0x90, 0x33)]: { a: 'gezBas' }, [K(0x90, 0x61)]: { a: 'dinle' }, [K(0xB4, 0x72)]: { a: 'yap' }, [K(0xB4, 0x1B)]: { a: 'kulakKar' } });
  if (T_.ana !== 0) H[K(0xB4, 0x4A)] = { a: 'kulakAna' }; if (T_.g) Object.assign(H, { [K(0x90, 0x32)]: { a: 'geri' }, [K(0x90, 0x5F)]: { a: 'geriAl' }, [K(0x90, 0x30)]: { a: 'sonraYap' } }); if (T_.g === 1) H[K(0x90, 0x31)] = { a: 'uyan' }; if (T_ === TEK.RX3) Object.assign(H, { [K(0xB4, 0x4C)]: { a: 'yer', i: 0 }, [K(0xB4, 0x4D)]: { a: 'yer', i: 1 }, [K(0xB4, 0x5B)]: { a: 'derin' } });
  return { H, I, aile: T_ === TEK.QUAD ? 'quad' : T_ === TEK.DUO ? 'duo' : 'rx3', ...(T_.ac ? { ac: [[0xB4, 0x65, 0x00]], kapa: [[0xB4, 0x65, 0x7F]] } : {}) }; // RX3 mikseri bilgisayara verir, çıkarken geri alır
}
/* Çalar tek deck'tir: iki çalar takılıysa ilki 1, ikincisi 2 olur. Jog konum değil hız yollar. */
function cdj() {
  const H = {}; for (let n = 0; n < 16; n++) {
    const N = NO + n, C = CC + n, x = (k, a, y) => { H[K(N, k)] = { a, d: 'port', ...y }; }; x(0x00, 'cal'); x(0x01, 'cue'); x(0x02, 'atla', { n: 4 }); x(0x03, 'atla', { n: -4 }); x(0x04, 'atla', { n: 16 }); x(0x05, 'basa'); x(0x0E, 'kat'); x(0x0F, 'yari'); x(0x11, 'yukle'); x(0x12, 'geri'); x(0x13, 'sonraYap'); x(0x14, 'uyan'); x(0x16, 'sync'); x(0x17, 'dokun'); x(0x19, 'geriSar'); x(0x23, 'loopBas'); x(0x24, 'loopSon'); x(0x25, 'loop4'); x(0x2C, 'loopN', { n: 4 }); x(0x2D, 'loopN', { n: 8 }); x(0x2E, 'loopN', { n: 16 }); x(0x36, 'atla', { n: 16 }); x(0x37, 'atla', { n: -16 });
    for (let i = 0; i < 7; i++) x(0x1B + i, 'ped', { m: 'isaret', i }); [0.5, 1, 2, 4, 8, 16, 32].forEach((b, i) => { if (b < 1) return; x(0x38 + i * 2, 'atla', { n: b }); x(0x39 + i * 2, 'atla', { n: -b }); }); H[K(C, 0x10)] = { a: 'jogHiz', d: 'port' }; H[K(C, 0x1D)] = { a: 'tempo', d: 'port' }; H[K(C, 0x4F)] = { a: 'gez' };
  } return { H, I: [], calar: true, aile: 'cdj' };
}
const ALET = [[/DDJ-?\s?FLX4/i, 'DDJ-FLX4', ddj, 'flx4'], [/DDJ-?\s?400/i, 'DDJ-400', ddj, 'd400'], [/DDJ-?\s?(FLX10|FLX2|FLX6|GRV6|REV1|SB3|SB2|SB|SX2|SX3|1000|800|200)(?!\d)/i, null, ddj], [/XDJ-?\s?RX3/i, 'XDJ-RX3', rx3], [/XDJ-?\s?(XZ|AZ)|OPUS-?\s?QUAD|OMNIS-?\s?DUO/i, null, rx3], [/XDJ-?\s?(RX2|RR|RX)/i, null, rx3, 'yakin'], [/CDJ-?\s?3000/i, 'CDJ-3000', cdj], [/DDJ/i, null, ddj, 'yakin']];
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
const oyna = {}; // kol gerçekten oynadı mı: alet takılınca gelen değerler ve titreme sayılmaz
function kolVer(k, v, simdiki, yaz) { const t = performance.now(), o = oyna[k] || (oyna[k] = { b: v, v, t }); if (t - o.t > 1500) o.b = o.v; o.v = v; o.t = t; if (!kavra(k, v, simdiki)) return; yaz(v); uy[k].yaz = v; if (Math.abs(v - o.b) > 0.06) { o.b = v; M.elAl(); } }
const sifir = v => Math.abs(v) < 0.04 ? 0 : v;
const IS = {
  cal: d => M.calEl(d), geriSar: d => M.geriSar(d), sync(d) { if (!d.t || !d.on && M.sur.cal.has(d.t.id)) { M.siraKur(); const id = M.sur.sira[0]; return id ? M.koy(d.no, id) : koy(d); } toast(d.sync ? 'Tempo zaten eşli, vuruşlar kilitli.' : 'Bu ikisinin temposu birbirine uzak, eşlenmez.', 2200); },
  cue(d) { if (!d.b) return M.cal(d); if (d.on) { M.dur(d); d.pos0 = d.cu != null && d.cuT === d.t.id ? d.cu : d.bas; M.elAl(`Deck ${d.no + 1} durdu. Masa sende.`); return M.boya(); } d.cu = d.pos0; d.cuT = d.t.id; toast('Başlangıç burası oldu.', 1500); },
  basa(d) { if (d.b) M.git(d, d.bas); }, loopBas: d => M.loopBas(d), loopSon: d => M.loopSon(d), loop4: d => d.loop ? M.loopCik(d) : M.loop(d, 4), loopN: (d, x) => M.loop(d, x.n), yari: d => M.loopBoy(d, 0.5), kat: d => M.loopBoy(d, 2), atla: (d, x) => M.atla(d, x.n),
  yukle: koy, kulak: d => kulakBas(d), mod(d, x) { d.amod = x.m; d.amodI = x.i; if (x.m !== 'parca') M.modSec(d, x.m); M.sec = d.no; M.boya(); },
};
const OYNATIR = new Set(['basa', 'loopBas', 'loopSon', 'loop4', 'loopN', 'yari', 'kat', 'atla']); // çalan şarkıda bunlara basınca masa DJ'e geçer
/* Listede seçili şarkıyla yapılan işler. Seçim yoksa sıradaki ilk şarkı alınır. */
const secim = f => { const { L, li } = secili(), x = li || L[0]; if (!x) return toast('Listede şarkı yok.'); if (!li) { gezId = x.dataset.t; gezBoya(true); } f(x.dataset.t); };
function tasi(n) { if (!gezId) return gez(n); if (M.basamak(gezId, n)) gezBoya(true); }
const GENEL = { yer: x => M.yerSec(x.i), tarz: x => M.tarzGez(x.n), dinle: () => secim(id => M.dinlenen === id ? M.dinleDur() : M.dinle(id)), sonraYap: () => secim(id => { M.siralaUc([id], 'sonra'); gezId = ''; gezBoya(); }), uyan() { if (M.gorunum() === 'uyan') return M.gorHep(); M.uyanlar(D.some(d => d.on) ? '' : gezId); gezId = ''; gezBoya(); }, geri() { if (M.dinlenen) return M.dinleDur(); if (M.gorunum() !== 'hep') return M.gorHep(); gezId = ''; gezBoya(); }, geriAl: () => M.geriAl(), gecir: () => M.gecir(), sur: () => M.surAc(), yap: () => M.adimYap(), gezBas() { const d = D.find(x => !x.on && !x.t) || D.find(x => !x.on); d ? koy(d) : toast('İki deck de çalıyor.'); }, kulakAna() { KU.ana = !KU.ana; kulakAyar(); } };
function ped(d, x, bas) {
  d.amod = x.m; if (x.m === 'parca') { if (bas) x.i < 4 && !x.s ? M.parcaBas(d, x.i) : M.sadece(d, x.i & 3); return; }
  if (bas && x.s && x.m === 'isaret') { if (d.b && d.isr[x.i]) M.isaretSil(d, x.i); return; } if (bas) { M.modSec(d, x.m); M.pedBas(d, x.i); } else M.pedBirak(d, x.i);
}
function dokun(d, bas) { const p = plak[d.no]; if (bas) { if (p || !d.b) return; const h = M.plakTut(d); if (h) M.mud(d); if (h) plak[d.no] = { h, sn: 0, hz: 0, t: performance.now() }; } else if (p) { plak[d.no] = null; p.h.birak(); } }
function cevir(d, sn) { const p = plak[d.no]; if (p) { p.sn += sn; p.h.cevir(p.sn); return true; } return false; }
function adimla(k, n, esik, f) { const v = (topla[k] || 0) + n, a = Math.trunc(v / esik); topla[k] = v - a * esik; if (a) f(a); }

const DONEN = ['gez', 'tasi', 'jog', 'yan', 'ara', 'jogHiz'], SURGU = ['kol', 'ses', 'eq', 'filtre', 'tempo', 'kulakKar', 'trim', 'derin'];

/* ---------- gelen sinyal ---------- */
function gelen(p, m) {
  if (ogr) { ogrGelen(p, m); return; } if (dn) { deneGelen(p, m); return; } let s = m[0]; const n = m[1], v = m[2]; if (s >= 0xF0 || m.length < 3) return; const nota = (s & 0xF0) === 0x90 || (s & 0xF0) === 0x80, bas = (s & 0xF0) === 0x90 && v > 0; if ((s & 0xF0) === 0x80) s += 0x10;
  const T = p.T; let x = T.H[K(s, n)], ince = false; if (!x && (s & 0xF0) === 0xB0 && n >= 32 && n < 64) { x = T.H[K(s, n - 32)]; if (!x || !x.ince) return; ince = true; } if (M.iz && !ince) M.iz(p, K(s, n), x, v, nota ? bas : !x || DONEN.includes(x.a) || SURGU.includes(x.a) ? null : v >= 64); if (!x) return; p.gelen = performance.now();
  if (x.a === 'bos') return; const k = p.id + '/' + K(s, ince ? n - 32 : n), d = x.d != null ? D[deckNo(x, p)] : null, tus = nota || !DONEN.includes(x.a) && !SURGU.includes(x.a), B = nota ? bas : v >= 64;
  if (E.ctx && E.ctx.state !== 'running') E.ctx.resume();
  if (tus) { if (!nota) { if (topla['b' + k] === B) return; topla['b' + k] = B; } return tusla(x, d, B); }
  if (DONEN.includes(x.a) && M.kapi) { const z = M.kapi(x, d); if (z === true) return; if (z) { M.sahneEl = true; M.elAl(); M.sahneEl = false; } }
  if (x.a === 'jog' || x.a === 'yan' || x.a === 'ara') { const t = v - 64; if (!t) return; if (x.a === 'jog' && cevir(d, t / x.tur * TUR)) return; if (!d.b) return; if (x.a === 'ara') return adimla('a' + d.no, t, 90, a => { M.atla(d, a * 4); M.mud(d); }); if (!d.on) adimla('y' + d.no, t, 45, a => M.atla(d, a)); return; }
  if (x.a === 'jogHiz') { const P = plak[d.no]; if (P) P.hz = (v - 64) / 63 * 4; return; } if (x.a === 'gez') return gez(v < 64 ? v : v - 128); if (x.a === 'tasi') return tasi(v < 64 ? v : v - 128);
  let q; if (x.ince) { const h = son.get(k) || { u: 0, a: 0 }; if (ince) h.a = v; else h.u = v; son.set(k, h); if (!ince && !h.tek) { h.bek = true; clearTimeout(h.z); h.z = setTimeout(() => surgu(x, d, k, (h.u * 128 + h.a) / 16383), 4); return; } clearTimeout(h.z); q = (h.u * 128 + h.a) / 16383; } else q = v / 127; surgu(x, d, k, q);
}
/* Tuş: aletten de gelse ekrandaki çizimden de basılsa aynı yoldan geçer. Kapı (Sahne) true derse basış orada biter, 'el' derse yapılır ve masa DJ'e geçer. */
function tusla(x, d, B) {
  if (x.a === 'shift') { if (d) shift[d.no] = B; return; } const z = M.kapi && M.kapi(x, d, B); if (z === true) return; M.sahneEl = z === 'el'; try { tusYap(x, d, B); if (z === 'el') M.elAl(); } finally { M.sahneEl = false; } if (M.sonuc) M.sonuc(x, d, B);
}
function tusYap(x, d, B) {
  if (x.a === 'dokun') return x.s ? undefined : dokun(d, B); if (x.a === 'ped') return ped(d, x, B); if (x.a === 'parca') return void (B && M.parcaBas(d, x.i)); if (!B) return; if (GENEL[x.a]) return GENEL[x.a](x); if (IS[x.a]) { IS[x.a](d, x); if (OYNATIR.has(x.a)) M.mud(d); }
}
function surgu(x, d, k, q) {
  const z = M.kapi && M.kapi(x, d, null, q, k); if (z === true) return; M.sahneEl = z === 'el'; try { surguYap(x, d, k, q); if (z === 'el' && k.startsWith('ekran/')) M.elAl(); } finally { M.sahneEl = false; } if (M.sonuc) M.sonuc(x, d, null, q);
}
function surguYap(x, d, k, q) {
  if (x.a === 'trim') return kolVer(k, sifir(q * 2 - 1), d.trm || 0, v => { d.trm = v; M.uygula(d); }); if (x.a === 'derin') { M.derin = 0.25 + q * 0.65; return; }
  const iki = sifir(q * 2 - 1); if (x.a === 'kol' && M.oto) { const e = uy[k]; if (!e || Math.abs(iki - e.v) < 0.04) { uy[k] = e || { v: iki, tut: false }; return; } } if (x.a === 'kol') return kolVer(k, iki, M.xf, v => M.kolKoy(v)); if (x.a === 'ses') return kolVer(k, q, d.vol, v => { d.vol = v; M.uygula(d); M.mikserBoya(); });
  if (x.a === 'eq') return M.oto && !x.i ? undefined : kolVer(k, iki, d.eq[x.i], v => { d.eq[x.i] = v; if (!x.i && d.kes[0] && v > -0.6) d.kes[0] = 0; M.uygula(d); M.mikserBoya(); }); if (x.a === 'filtre') return kolVer(k, iki, d.fl, v => { d.fl = v; M.uygula(d); M.mikserBoya(); });
  if (x.a === 'tempo') { if (!M.bpm || M.oto) return; return kolVer(k, iki, clamp((M.bpm / M.taban - 1) / 0.08, -1, 1), v => M.tempo(M.taban * (1 + v * 0.08))); } if (x.a === 'kulakKar') { KU.kar = q; kulakAyar(); }
}

/* ---------- giden ışık ---------- */
const PAR = { cal: d => d.on ? 1 : 0, cue: d => d.b && !d.on ? 1 : 0, sync: d => d.b && d.sync ? 1 : 0, kulak: d => KU.d[d.no] ? 1 : 0, kulakAna: () => KU.ana ? 1 : 0, loopBas: d => d.im != null ? 2 : d.loop ? 1 : 0, loop: d => d.loop ? 1 : 0, dolu: d => d.b ? 1 : 0, sur: () => M.sur.on ? 1 : 0, oto: () => M.oto ? 1 : 0, yap: () => $('kc').classList.contains('simdi') ? 2 : 0 };
let yan = 0, simdiki = [];
function isik(d, ad, i, m) {
  if (ad === 'ped' && M.sahneYanar && M.sahneYanar(ad, d.no, i, m)) return 2;
  if (ad === 'mod') return (d.amodI != null ? d.amodI : 0) === i ? 1 : 0; if (ad === 'ped') { if (!d.b) return 0; if (m === 'parca') return i < 4 && M.oneri.yanar(d, i) ? 2 : i < 4 ? (d.pk[i] ? 1 : 0) : d.pk.filter(Boolean).length === 1 && d.pk[i & 3] ? 1 : 0; if (m === 'isaret') return i < 7 ? (d.isr[i] ? 1 : 0) : M.sil ? 2 : 0; if (m === 'loop') return i < 4 ? (d.loop && d.loop.l === [1, 4, 8, 16][i] ? 1 : 0) : 0; return 0; }
  if (M.sahneYanar && M.sahneYanar(ad, d && d.no, i, m)) return 2; const v = PAR[ad](d); return v || !(ad === 'cal' && simdiki.includes(d.no)) ? v : 2;
}
function isikla() {
  if (!bagli.length) return; yan = (yan + 1) % 4; const f = yan < 2; simdiki = $('kc').classList.contains('simdi') ? D.filter(d => d.u.cal.classList.contains('isik')).map(d => d.no) : [];
  for (const p of bagli) { if (!p.out) continue; for (const [s, n, ad, dn, i, m] of p.T.I) { const d = D[dn]; let v; if (ad === 'vu') { const x = d.on ? clamp(d.vu || 0, 0, 1) : 0; v = i ? (x < 0.05 ? 0 : Math.round(i + x * (m - i))) : Math.round(x * 127); } else { const y = isik(d, ad, i, m); v = y === 2 ? (f ? 127 : 0) : y ? 127 : 0; } const k = K(s, n); if (p.L.get(k) === v) continue; p.L.set(k, v); try { p.out.send([s, n, v]); } catch {} } }
  for (const d of D) { const P = plak[d.no]; if (P && P.hz) cevir(d, P.hz * 0.1); }
}

/* ---------- kulaklık: sıradaki şarkıyı yalnız sen duy ---------- */
const KU = { mod: oku('kabin-kulak', 'yok'), d: [0, 0], ana: false, kar: 0, ses: 1, id: oku('kabin-kulak-id', '') }; let kg = null, sesEl = null;
const dortKanal = () => E.ctx && E.ctx.destination.maxChannelCount >= 4;
function kulakKurGraf() {
  if (kg) return; initCtx(); const c = E.ctx, G = v => new GainNode(c, { gain: v }); kg = { cue: G(1), ana: G(0), top: G(0.9), sin: new DynamicsCompressorNode(c, { threshold: -4, ratio: 20, attack: 0.002, release: 0.14, knee: 3 }) }; kg.cue.connect(kg.top); E.recOut.connect(kg.ana).connect(kg.top); kg.top.connect(kg.sin); D.forEach(d => { M.dugum(d); d.ku = G(0); d.gate.connect(d.ku).connect(kg.cue); });
}
function kulakAyar() { if (!kg) return; const t = now(), v = KU.mod !== 'yok', bos = !KU.d.some(Boolean); kg.top.gain.setTargetAtTime(0.9 * KU.ses, t, 0.01); D.forEach(d => d.ku.gain.setTargetAtTime(v && KU.d[d.no] ? d.b ? 0.8 * (1 - KU.kar * 0.6) : 0.8 : 0, t, 0.01)); kg.ana.gain.setTargetAtTime(v && (KU.ana || bos || KU.kar > 0.02) ? Math.max(KU.ana || bos ? 0.8 : 0, KU.kar) : 0, t, 0.01); kulakBoya(); }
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
  for (const p of eski.values()) { p.in.onmidimessage = null; clearInterval(p.can); } const once = bagli.length, vardi = bagli.map(p => p.ad).join(); bagli = yeni; if (ters) bagli.forEach(p => { if (p.T.calar) p.deck ^= 1; }); if (bagli.length && bagli.map(p => p.ad).join() !== vardi) toast(`${bagli.map(p => p.ad).join(', ')} bağlandı.`); else if (once && !bagli.length) toast('DJ aletinin bağlantısı koptu.'); boya(); if (M.aletGeldi && (bagli.length || once)) M.aletGeldi(!!bagli.length);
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
  trim: ['Şarkının sesi', 'Bir şarkı öbüründen kısıksa buradan eşitlersin.'], derin: ['Yankının gücü', 'Yankı efektinin ne kadar duyulacağı.'], yer: x => [x.i ? 'Sonda geç' : 'Ortada geç', 'Geçişi şarkının o yerine kurar.'], tarz: ['Geçişin türü', 'Her basışta değişir: otomatik, yavaş, hızlı, yankı, önce söz.'],
  yap: () => M.kolay ? ['Geç', 'İstediğin an bas, Kabin yeni şarkıyı vuruşuna oturtur. Bir daha basınca vazgeçer.'] : ['Sayacın düğmesi', 'Ekrandaki sayaç ne diyorsa onu yapar. Vakti gelince ışığı yanıp söner.'], gecir: ['Geç', 'Sıradaki şarkıya şimdi geçer, girişi ve basları Kabin ayarlar.'], sur: ['Kabin geçirsin', 'Her şeyi Kabin devralır, şarkıları art arda çalar. Bir daha basınca masa sana geçer.'], kulakAna: ['Hoparlördekini kulaklıkta duy', ''], kulakKar: ['Kulaklık karışımı', 'Hazırladığın şarkıyla hoparlördekinin kulaklıktaki oranı.'], bos: ['Görevi yok', 'Bu tuşu boş bıraktın.'],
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
const LIS = ['BROWSE ve LOAD', 'listede gez, şarkıyı koy. Gezmeden basarsan sıradakini koyar'], TSI = ['SHIFT + BROWSE', 'çevirince seçili şarkının sırası değişir, basınca kulaklığında dinlersin'], S12 = [['SHIFT + LOAD 1', 'seçili şarkıyı sıradaki yapar'], ['SHIFT + LOAD 2', 'çalana uyan şarkıları gösterir, bir daha basınca liste döner']], SFX = ['FX 1, 2 ve 3', 'birincisi ekrandaki büyük düğme, ikincisi geçişi yapar, üçüncüsü hepsini çalar'];
const SFXB = [['BEAT ◄ ve ►', 'geçişi şarkının ortasına ya da sonuna kurar'], ['FX SELECT', 'geçişin türünü değiştirir']];
const NASIL = {
  ddj: [AYNI, LIS, ['SHIFT + BROWSE', 'çevirince seçili şarkının sırası değişir']],
  d400: [AYNI, SAYAC, PEDL, LIS, TSI, ...S12, ...SFXB],
  sade: [AYNI, ['SMART FADER ya da TRANSITION FX', 'geçişi Kabin yapar'], ['Pedler', 'HOT CUE işaret'], ['Şarkı seçmek', 'ekrandan. Bu alette liste düğmesi yok']],
  sb: [AYNI, SFX, ['Pedler', 'HOT CUE işaret, SAMPLER söz davul bas melodi, ötekiler loop, atlama ve efekt'], LIS, TSI, ...S12],
  sx: [AYNI, SFX, ['Pedler', 'HOT CUE işaret, ROLL loop, SLICER atla, SAMPLER söz davul bas melodi'], LIS, TSI, ['LOAD PREPARE', 'seçili şarkıyı sıradaki yapar'], ['SHIFT + LOAD 2', 'çalana uyan şarkıları gösterir'], ['BACK', 'bütün listeye döner. SHIFT ile basınca son değişikliği geri alır']],
  buyuk: [AYNI, SAYAC, ['Pedler ve parça tuşları', 'HOT CUE işaret, BEAT JUMP atla, BEAT LOOP loop. Söz ve davul tuşları o parçayı kapatıp açar'], LIS, TSI, ['VIEW', 'çalana uyan şarkıları gösterir'], ['BACK', 'bütün listeye döner. SHIFT ile basınca son değişikliği geri alır']],
  quad: [AYNI, SAYAC, ['HOT CUE', 'işaretler. SHIFT ile basınca siler'], ['Yuvarlak seçici ve LOAD', 'listede gez, şarkıyı koy'], ['SHIFT + yuvarlak seçici', 'çevirince seçili şarkının sırası değişir, basınca kulaklığında dinlersin'], ['TAG TRACK', 'seçili şarkıyı sıradaki yapar'], ['BACK', 'bütün listeye döner. SHIFT ile basınca son değişikliği geri alır']],
  duo: [AYNI, SAYAC, ['HOT CUE', 'işaretler. SHIFT ile basınca siler'], ['Yuvarlak seçici ve LOAD', 'listede gez, şarkıyı koy'], ['SHIFT + yuvarlak seçici', 'çevirince seçili şarkının sırası değişir, basınca kulaklığında dinlersin']],
  flx4: [AYNI, SAYAC, AKILLI, ...SFXB, PEDL, ['BROWSE ve LOAD', 'listede gez, şarkıyı koy. Gezmeden basarsan sıradakini koyar'], ['SHIFT + BROWSE', 'çevirince seçili şarkının sırası değişir, basınca kulaklığında dinlersin'], ['SHIFT + LOAD 1', 'seçili şarkıyı sıradaki yapar'], ['SHIFT + LOAD 2', 'çalana uyan şarkıları gösterir, bir daha basınca liste döner'], ['SHIFT + SMART FADER', 'listedeki son değişikliği geri alır']],
  rx3: [AYNI, SAYAC, ['Pedler', 'HOT CUE işaret, BEAT LOOP loop, sonraki söz davul bas melodi, sonuncusu atla'], ['Yuvarlak seçici ve LOAD', 'listede gez, şarkıyı koy'], ['SHIFT + yuvarlak seçici', 'çevirince seçili şarkının sırası değişir, basınca kulaklığında dinlersin'], ['TAG TRACK', 'seçili şarkıyı sıradaki yapar'], ['TRACK FILTER', 'çalana uyan şarkıları gösterir'], ['BACK', 'bütün listeye döner. SHIFT ile basınca son değişikliği geri alır']],
  cdj: [['PLAY, CUE, plak, loop, HOT CUE', 'aletin üstünde yazdığı gibi'], ['Yuvarlak seçici', 'çevir, listede gez. Bas, şarkıyı bu çalara koy'], ['TAG TRACK', 'seçili şarkıyı sıradaki yapar'], ['TRACK FILTER', 'çalana uyan şarkıları gösterir'], ['BACK', 'bütün listeye döner']],
};
function boya() {
  const p = bagli[0], T = p && p.T; $('suN').textContent = ogr ? DERS[ogr.i][0] : p ? bagli.map(x => x.T.calar && bagli.length > 1 ? `${x.ad} (Deck ${x.deck + 1})` : x.ad).join(', ') : mid ? 'Alet bulunamadı' : 'DJ aletini bağla';
  $('suT').textContent = ogr ? `${ogr.i + 1} / ${DERS.length}. Aletinde yoksa geç.` : !p ? mid ? 'USB kablosunu tak, aleti aç. Takılınca kendiliğinden görünür. Rekordbox gibi başka bir program açıksa kapat.' : 'Aleti USB ile bilgisayara tak, sonra Bağla’ya bas. Tuşlar masayı oynatır, ışıklar masaya göre yanar. Pioneer aletlerini tanırım, başkasının tuşlarını bana öğretirsin.' : !T.taninan && !T.ogr ? 'Bu aletin tuşlarını bilmiyorum. Bir dakikada öğretebilirsin.' : !T.taninan ? 'Öğrettiğin tuşlar hazır.' : T.yakin ? 'Bu modeli tam tanımıyorum, aynı ailenin tuşlarıyla çalışıyor. Tuşları dene ile kontrol et, tutmayanın görevini oradan değiştir.' : T.calar ? 'Çaları USB’den SOURCE, CONTROL MODE’a al. Kol ve ses ekranda.' : /RX3/.test(p.ad) ? 'Alette SOURCE, SOFTWARE CONTROL, sonra LOAD 1 ve LOAD 2’ye bas.' : /QUAD|DUO|XZ|AZ/.test(p.ad) ? 'Aleti kendi menüsünden MIDI ile bilgisayar kontrolüne al.' : 'Hazır. Işıklar masaya göre yanıyor.';
  $('suB').hidden = !!mid || !MIDI; $('suC').hidden = !!p || !!M.sahne || !!ogr || !matchMedia('(min-width:1200px)').matches; $('suO').hidden = !p || !!ogr || !!dn || !!(T && T.taninan && !T.yakin); $('suV').hidden = !p || !!ogr; $('suV').textContent = dn ? 'Denemeyi bitir' : 'Tuşları dene'; $('suV').className = p && !dn && (T.taninan || T.ogr) ? 'hot' : ''; $('suE').hidden = !dn || !p; $('suO').className = p && !T.taninan && !T.ogr ? 'hot' : ''; $('suO').textContent = T && T.ogr ? 'Tuşları yeniden öğret' : 'Tuşları öğret'; $('suA').hidden = $('suF').hidden = !ogr; $('suY').hidden = !(bagli.filter(x => x.T.calar).length > 1); $('suS').hidden = !(T && T.ogr) || !!ogr; $('suL').hidden = !(T && T.taninan) || !!ogr || !!dn; if (T && T.aile && $('suL').dataset.a !== T.aile) { $('suL').dataset.a = T.aile; $('suL').replaceChildren(...NASIL[T.aile].map(([a, b]) => el('li', {}, el('b', { textContent: a }), ': ' + b + '.'))); }
  $('suK').value = KU.mod; $('suK').querySelector('[value=alet]').hidden = $('suK').querySelector('[value=alet]').disabled = !p; $('suK2').hidden = KU.mod !== 'cikis' || $('suK2').children.length < 2; $('suKn').textContent = { yok: 'Sıradaki şarkıyı hoparlöre vermeden kendin dinlersin.', alet: 'Hoparlörü aletin arkasına, kulaklığı önüne tak.', cikis: 'Hoparlör bilgisayarda, kulaklık ikinci çıkışta. Bluetooth kulaklık biraz geç duyurur.', kablo: 'Sol kanal hoparlöre, sağ kanal kulaklığa gider. İkiye ayıran kulaklık kablosu gerekir, telefonda da çalışır.' }[KU.mod]; $('mU').classList.toggle('bagli', !!p); $('mU').textContent = p ? p.ad : 'Setup'; $('mU').setAttribute('aria-label', p ? `${p.ad} bağlı, setup ayarları` : 'Setup: DJ aleti ve kulaklık');
}
let onceki = null; function ac(a) { const v = $('su'); if (a === !v.hidden) return; if (a) { onceki = document.activeElement; v.hidden = false; boya(); $('suX').focus({ preventScroll: true }); } else { if (ogr) ogrBitir(); dn = null; v.hidden = true; if (onceki && onceki.focus) onceki.focus({ preventScroll: true }); } }
$('suV').onclick = () => deneAc(!dn); $('suG').onchange = e => gorevVer(e.target.value); $('suM').hidden = !MIDI; $('suMy').hidden = MIDI;
$('mU').onclick = () => ac(true); $('suX').onclick = () => ac(false); $('su').addEventListener('click', e => { if (e.target === $('su')) ac(false); }); addEventListener('keydown', e => { if ($('su').hidden) return; if (e.key === 'Escape') return ac(false); if (e.key !== 'Tab') return; const L = [...$('su').querySelectorAll('button,select,a[href]')].filter(x => x.offsetParent && !x.disabled), i = L.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === L.length - 1) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } });
$('suB').onclick = baglan; $('suC').onclick = () => { ac(false); $('mSh').click(); }; $('suO').onclick = ogrBasla; $('suA').onclick = ogrAtla; $('suF').onclick = ogrBitir; $('suY').onclick = () => { ters = !ters; bagli.forEach(p => { if (p.T.calar) p.deck ^= 1; }); boya(); }; $('suS').onclick = () => { for (const p of bagli) { try { localStorage.removeItem('kabin-setup-' + p.ad); } catch {} p.T = tabloKur(p.ad); } toast('Öğrettiğin tuşlar silindi.'); boya(); };
$('suK').onchange = e => kulakMod(e.target.value); $('suK2').onchange = e => kulakMod('cikis', e.target.value); if (!('setSinkId' in HTMLMediaElement.prototype) || !navigator.mediaDevices) $('suK').querySelector('[value=cikis]').remove();
setInterval(isikla, 100); addEventListener('pagehide', kapat); KU.mod = KU.mod === 'kablo' ? 'kablo' : 'yok'; if (KU.mod === 'kablo') { KU.mod = 'yok'; addEventListener('pointerdown', () => kulakMod('kablo'), { once: true }); }
/* Daha önce izin verildiyse alet kendiliğinden bağlanır. */
if (MIDI && oku('kabin-setup', 0) && navigator.permissions) navigator.permissions.query({ name: 'midi', sysex: true }).then(r => { if (r.state === 'granted') baglan(); }, () => {});
new MutationObserver(() => { if (gezId) gezBoya(); }).observe($('mL'), { childList: true }); boya(); kulakBoya();
return { gelen, baglan, ac, KU, kulakMod, kulakAyar, cevir, kulakGiris: () => { if (KU.mod === 'yok') return null; kulakKurGraf(); return kg.cue; }, get bagli() { return bagli; }, get ogr() { return ogr; }, get dn() { return dn; }, gezId: () => gezId, tara, tabloKur, anlat, imza, gez, birak() { gezId = ''; gezBoya(); },
  isle(x, dk, B) { const d = x.d != null ? D[x.d === 'port' ? dk : x.d] : null; if (E.ctx && E.ctx.state !== 'running') E.ctx.resume(); tusla(x, d, B); }, kolla(x, dk, q, ilk) { const k = 'ekran/' + x.a + dk + (x.i ?? ''); if (ilk) delete uy[k]; surgu(x, x.d != null ? D[x.d === 'port' ? dk : x.d] : null, k, q); }, birakKol(k, v) { uy[k] = { v, tut: false, dedi: true, yaz: 9 }; } };
};
