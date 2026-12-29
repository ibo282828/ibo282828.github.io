'use strict';
/* Yapay zekâ: şarkıyı parçalarına ayırır. Her şey bu cihazda çalışır, şarkı hiçbir yere gönderilmez.
   Modeller ilk kullanımda iner. Ayrılan parçalar saklanır, aynı yer ikinci kez hesaplanmaz. */
/* Ortak yükleyici: modeli ve motoru indirir, işçileri kurar, iş bitince belleği geri verir. */
self.MOTOR_KUR = ({ small, kaynak, model: MODEL, isci: ISCI, gpu: GPU, dene, cok = 3 }) => {
const KOK = 'ses/', SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
const D = { wasm: [['ort.wasm.min.js', 53796], ['ort-wasm-simd-threaded.mjs', 24738], ['ort-wasm-simd-threaded.wasm', 14848852]], gpu: [['ort.webgpu.min.js', 70811], ['ort-wasm-simd-threaded.asyncify.mjs', 53457], ['ort-wasm-simd-threaded.asyncify.wasm', 28747738]] };
let isci = [], tur = '', kurulus = null, uyku = 0;
const hata = m => Error(m);
/* Gelen bayta göre ilerleme: sunucu sıkıştırsa da çubuk doğru yürür. */
async function indir([ad, boy, ...bol], ek) {
  if (bol.length) { const P = await Promise.all(bol.map(x => indir(x, ek))), o = new Uint8Array(boy); let n = 0; for (const x of P) { o.set(x, n); n += x.length; } return o; } // büyük dosya parça parça durur
  const yer = `${KOK}${ad}?${boy}`, depo = await (self.caches ? caches.open('kabin-ses') : Promise.reject()).catch(() => null), eski = depo && await depo.match(yer).catch(() => null); if (eski) { const b = new Uint8Array(await eski.arrayBuffer()); if (b.length === boy) { ek(boy); return b; } }
  const o = await cek([ad, boy], ek); if (depo && boy > 1e6) await depo.put(yer, new Response(o)).catch(() => {}); return o;
}
async function cek([ad, boy], ek) {
  const r = await fetch(KOK + ad).catch(() => null); if (!r || !r.ok) throw hata('inmedi'); if (!r.body || !r.body.getReader) { const b = new Uint8Array(await r.arrayBuffer()); ek(b.length); return b; }
  const o = new Uint8Array(boy), rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read().catch(() => { throw hata('inmedi'); }); if (done) break; if (n + value.length > boy) throw hata('inmedi'); o.set(value, n); n += value.length; ek(value.length); } if (n !== boy) throw hata('inmedi'); return o;
}
function isciKur(url) { let n = 0; const w = new Worker(url), B = new Map(); w.onmessage = ({ data: d }) => { const p = B.get(d.id); B.delete(d.id); if (p) d.err ? p[1](hata(d.err)) : p[0](d.ok); }; w.onerror = e => { e.preventDefault && e.preventDefault(); B.forEach(p => p[1](hata(e.message || 'isci'))); B.clear(); }; const f = (m, tr = []) => new Promise((ok, no) => { B.set(++n, [ok, no]); w.postMessage({ ...m, id: n }, tr); }); f.kapat = () => { w.terminate(); B.forEach(p => p[1](hata('kapandi'))); B.clear(); }; return f; }
const sureli = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(hata('sure')), ms); })]).finally(() => clearTimeout(t)); };
async function ekranKarti() { if (!GPU) return false; let z = ''; try { z = localStorage.getItem('kabin-gpu'); } catch {} if (z === '0') return false; try { if (!navigator.gpu) return false; const a = await sureli(navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), 4000); return !!a && (z === '1' || !(a.isFallbackAdapter || a.info && a.info.isFallbackAdapter)); } catch { return false; } }
async function kurBir(gpu, onP) {
  const L = D[gpu ? 'gpu' : 'wasm'], top = L.reduce((s, x) => s + x[1], MODEL[1]); let n = 0, koptu = false; const ek = k => { if (koptu) return; n += k; onP('indir', Math.min(1, n / top), top); };
  const [w, js, mjs, wasm, model] = await Promise.all([kaynak(ISCI), ...L.map(x => indir(x, ek)), indir(MODEL, ek)]).catch(e => { koptu = true; throw e; }); onP('ac', 1, top); // biri inemezse süren öbür indirme hata yazısını silmesin
  const u = URL.createObjectURL(new Blob([js, '\n;\n', w], { type: 'text/javascript' })), cekirdek = Math.max(1, navigator.hardwareConcurrency || 2), say = gpu || small ? 1 : Math.min(cok, Math.max(1, Math.floor(cekirdek / 2)), Math.max(1, Math.floor((navigator.deviceMemory || 8) / 2))), g = Array.from({ length: say }, () => isciKur(u));
  try { await Promise.all(g.map(f => sureli(f({ type: 'kur', gpu, az: small, mjs, wasm: wasm.slice().buffer, model: model.slice().buffer }), 60000))); if (gpu) await sureli(g[0](dene()), 30000); }
  catch (e) { g.forEach(f => f.kapat()); throw e; } finally { URL.revokeObjectURL(u); } isci = g; tur = gpu ? 'webgpu' : 'wasm';
}
function hazirla(onP = () => {}) {
  clearTimeout(uyku); if (isci.length) return Promise.resolve(); if (kurulus) { kurulus.dinle.push(onP); return kurulus.p; } const dinle = [onP], de = (...a) => dinle.forEach(f => f(...a));
  const p = (async () => {
    let ok = false; try { ok = WebAssembly.validate(SIMD); } catch {} if (!ok) throw hata('eski');
    if (await ekranKarti()) { try { return await kurBir(true, de); } catch (e) { if (e.message === 'inmedi' && navigator.onLine === false) throw e; try { localStorage.setItem('kabin-gpu', '0'); } catch {} } } await kurBir(false, de);
  })(); kurulus = { p, dinle }; p.catch(() => {}).then(() => { kurulus = null; }); return p;
}
const kapat = () => { isci.forEach(f => f.kapat()); isci = []; };
const birak = () => { clearTimeout(uyku); uyku = setTimeout(kapat, small ? 8000 : 90000); }; // bellek geri verilir, dosyalar tarayıcıda kalır
const gpuKapat = () => { try { localStorage.setItem('kabin-gpu', '0'); } catch {} };
return { hazirla, kapat, birak, tut: () => clearTimeout(uyku), gpuKapat, get isci() { return isci; }, get tur() { return tur; } };
};

/* Söz ayırıcı (Birleştir): istenen saniyelerin sözü, yüksek kalite */
self.AYIR_KUR = ({ small, oku, yaz, kaynak }) => {
const NF = 6144, HOP = 1024, KT = 128, PARCA = HOP * (KT - 1), KENAR = NF / 2, NET = PARCA - 2 * KENAR;
const Q = MOTOR_KUR({ small, kaynak, gpu: true, isci: 'ayir-w.js', model: ['ses-ayir.onnx', 14875793], dene: () => { const s = new Float32Array(PARCA); for (let i = 0; i < PARCA; i++) s[i] = Math.sin(i * 0.05) * 0.2; return { type: 'p', L: s, R: s.slice() }; } }), { hazirla, kapat, birak } = Q; let hiz = 0;
const i16 = x => { const o = new Int16Array(x.length); for (let i = 0; i < x.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 26000))); return o; }, f32 = (x, o, at) => { for (let i = 0; i < x.length && at + i < o.length; i++) if (at + i >= 0) o[at + i] = x[i] / 26000; };
const ad = (id, i) => `v1_${id}_${i}`;
async function parca(is, id, L, R, i) {
  const n = L.length, c = [L, R].map(x => { const o = new Float32Array(PARCA), a = i * NET - KENAR, s = Math.max(0, a); if (s < n) o.set(x.subarray(s, Math.min(n, a + PARCA)), s - a); return o; }); const t = performance.now();
  const v = await is({ type: 'p', L: c[0], R: c[1] }, c.map(x => x.buffer)); const g = performance.now() - t; hiz = hiz ? hiz * 0.6 + g * 0.4 : g; const k = { l: i16(v[0]), r: i16(v[1]) }; yaz(ad(id, i), k); return k;
}
/* Şarkının [s0, s1) saniyeleri arasındaki sözü. onP('indir', oran, toplam bayt), onP('ac') ya da onP('ayir', oran, kalan saniye) */
async function vokal(id, L, R, s0, s1, onP = () => {}, canli = () => true) {
  const a = Math.max(0, Math.floor(s0 * 44100)), b = Math.min(L.length, Math.ceil(s1 * 44100)), i0 = Math.floor(a / NET), i1 = Math.floor(Math.max(a, b - 1) / NET), o = [new Float32Array(b - a), new Float32Array(b - a)], q = []; let bit = 0; const top = i1 - i0 + 1;
  const koy = (i, k) => { f32(k.l, o[0], i * NET - a); f32(k.r, o[1], i * NET - a); bit++; };
  for (let i = i0; i <= i1; i++) { const k = await oku(ad(id, i)); if (k && k.l && k.l.length === NET) koy(i, k); else q.push(i); }
  const say = q.length; if (say) {
    await hazirla((ne, o, boy) => onP(ne, o, boy)); Q.tut(); let hv = 0; const bil = () => onP('ayir', bit / top, hiz ? Math.ceil(q.length + hv) * hiz / Q.isci.length / 1000 : 0); bil();
    const calis = async () => { await Promise.all(Q.isci.map(async is => { while (q.length) { if (!canli()) throw Error('iptal'); const i = q.shift(); hv++; try { koy(i, await parca(is, id, L, R, i)); } catch (e) { q.unshift(i); throw e; } finally { hv--; } bil(); } })); };
    try { await calis(); } catch (e) { if (e.message === 'iptal') { birak(); throw e; } if (Q.tur !== 'webgpu') { kapat(); throw e; } /* ekran kartı yarıda bıraktı: işlemciyle sürdür */ kapat(); Q.gpuKapat(); await hazirla(); await calis(); }
    birak();
  }
  return { L: o[0], R: o[1], off: a / 44100 };
}
return { hazirla, vokal, kapat, get tur() { return Q.tur; }, get isci() { return Q.isci.length; }, get hiz() { return hiz; }, get acik() { return Q.isci.length > 0; }, NET };
};

/* Dörtlü ayırıcı (DJ masası): bütün şarkının söz, davul, bas ve melodi maskeleri. Hızlı, sonuç küçük ve saklanır. */
self.DORT_KUR = ({ small, oku, yaz, kaynak, hazir }) => {
const T = small ? 128 : 512, HOP = 1024, N = 4096, Q = MOTOR_KUR({ small, kaynak, isci: 'dort-w.js', model: ['dort-ayir.onnx', 39428613, ['dort-ayir.1.onnx', 19714307], ['dort-ayir.2.onnx', 19714306]], cok: 3 }), ad = id => `d1_${id}`, bellek = new Map(), suren = new Map(); let onde = 0, acik = 0, sirada = [];
const yol = () => { if (!onde) { sirada.forEach(f => f()); sirada = []; } };
const koy = (id, m) => { bellek.delete(id); bellek.set(id, m); while (bellek.size > 4) bellek.delete(bellek.keys().next().value); return m; };
async function varMi(id) { if (bellek.has(id)) return koy(id, bellek.get(id)); const k = await oku(ad(id)); if (k && k.p && k.p.length) return koy(id, k); const h = hazir && await hazir(id).catch(() => null); return h ? koy(id, ac(h)) : null; }
/* Örnek şarkıların önceden ayrılmış hali: uzunluk, kare, parça sayısı, her parçanın boyu ve sıkışık mı */
function ac(b) { const v = new DataView(b), say = v.getUint32(8), p = []; let i = 12 + say * 5; for (let j = 0; j < say; j++) { const l = v.getUint32(12 + j * 5); p.push({ z: new Uint8Array(b.slice(i, i + l)), k: !!v.getUint8(16 + j * 5), T: v.getUint32(4) }); i += l; } return { n: v.getUint32(0), T: v.getUint32(4), p, hazir: true }; }
/* onP('indir', oran, bayt) | onP('ac') | onP('ayir', oran, kalan saniye). Aynı şarkı iki kez istenirse tek iş yapılır.
   arka: sıradaki şarkılar için. Masadaki şarkı istenince durup ona yol verir, işçilerin yarısını kullanır. */
function ayir(id, pcm, onP = () => {}, arka = false) {
  if (suren.has(id)) { const s = suren.get(id); s.dinle.push(onP); if (!arka && s.arka) { s.arka = false; onde++; sirada.forEach(f => f()); sirada = []; } return s.p; } const dinle = [onP], de = (...a) => dinle.forEach(f => f(...a)), is = { dinle, iptal: false, arka }; if (!arka) onde++;
  const bekle = async () => { while (is.arka && onde && !is.iptal) await new Promise(ok => sirada.push(ok)); };
  is.p = (async () => {
    const h = await varMi(id); if (h) return h; await bekle(); const [L, R] = await pcm(); await Q.hazirla(de); if (is.iptal) throw Error('iptal'); Q.tut(); acik++;
    const n = L.length, kare = Math.floor((n + 5120) / HOP) + 1, say = Math.ceil(kare / T), p = new Array(say), q = Array.from({ length: say }, (_, i) => i), t0 = performance.now(); let bit = 0; de('ayir', 0, 0);
    const kes = (x, i) => { const o = new Float32Array(T * HOP + 3072), a = i * T * HOP - N, s = Math.max(0, a); if (s < n) o.set(x.subarray(s, Math.min(n, a + o.length)), s - a); return o; };
    try { await Promise.all(Q.isci.map(async (f, w) => { while (q.length) { await bekle(); while (is.arka && w >= Math.ceil(Q.isci.length / 2) && q.length) await new Promise(ok => setTimeout(ok, 200)); if (is.iptal) throw Error('iptal'); if (!q.length) return; const i = q.shift(), l = kes(L, i), r = kes(R, i); p[i] = await f({ type: 'p', L: l, R: r, T }, [l.buffer, r.buffer]); bit++; de('ayir', bit / say, (performance.now() - t0) / bit * (say - bit) / 1000); } })); }
    catch (e) { if (e.message !== 'iptal') Q.kapat(); throw e; } finally { if (!--acik) { if (small) Q.kapat(); else Q.birak(); } }
    const m = { n, T, p }; yaz(ad(id), m); return koy(id, m);
  })(); suren.set(id, is); is.p.catch(() => {}).then(() => { suren.delete(id); if (!is.arka) { onde--; yol(); } }); return is.p;
}
return { ayir, varMi, iptal: id => { const s = suren.get(id); if (s) { s.iptal = true; sirada.forEach(f => f()); sirada = []; } }, unut: id => bellek.delete(id), kapat: Q.kapat, get isci() { return Q.isci.length; }, suruyor: id => suren.has(id) };
};
