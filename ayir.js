'use strict';
/* Yapay zekâ: şarkının sözünü müzikten ayırır. Her şey bu cihazda çalışır, şarkı hiçbir yere gönderilmez.
   Model ilk kullanımda iner. Ayrılan parçalar saklanır, aynı yer ikinci kez hesaplanmaz. */
self.AYIR_KUR = ({ small, oku, yaz, kaynak }) => {
const KOK = 'ses/', NF = 6144, HOP = 1024, KT = 128, PARCA = HOP * (KT - 1), KENAR = NF / 2, NET = PARCA - 2 * KENAR, SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
const D = { wasm: [['ort.wasm.min.js', 53796], ['ort-wasm-simd-threaded.mjs', 24738], ['ort-wasm-simd-threaded.wasm', 14848852]], gpu: [['ort.webgpu.min.js', 70811], ['ort-wasm-simd-threaded.asyncify.mjs', 53457], ['ort-wasm-simd-threaded.asyncify.wasm', 28747738]] }, MODEL = ['ses-ayir.onnx', 14875793];
let isci = [], tur = '', kurulus = null, hiz = 0, uyku = 0;
const hata = m => Error(m);
/* Gelen bayta göre ilerleme: sunucu sıkıştırsa da çubuk doğru yürür. */
async function indir([ad, boy], ek) {
  const r = await fetch(KOK + ad).catch(() => null); if (!r || !r.ok) throw hata('inmedi'); if (!r.body || !r.body.getReader) { const b = new Uint8Array(await r.arrayBuffer()); ek(b.length); return b; }
  const o = new Uint8Array(boy), rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read().catch(() => { throw hata('inmedi'); }); if (done) break; if (n + value.length > boy) throw hata('inmedi'); o.set(value, n); n += value.length; ek(value.length); } if (n !== boy) throw hata('inmedi'); return o;
}
function isciKur(url) { let n = 0; const w = new Worker(url), B = new Map(); w.onmessage = ({ data: d }) => { const p = B.get(d.id); B.delete(d.id); if (p) d.err ? p[1](hata(d.err)) : p[0](d.ok); }; w.onerror = e => { e.preventDefault && e.preventDefault(); B.forEach(p => p[1](hata(e.message || 'isci'))); B.clear(); }; const f = (m, tr = []) => new Promise((ok, no) => { B.set(++n, [ok, no]); w.postMessage({ ...m, id: n }, tr); }); f.kapat = () => { w.terminate(); B.forEach(p => p[1](hata('kapandi'))); B.clear(); }; return f; }
const sureli = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(hata('sure')), ms); })]).finally(() => clearTimeout(t)); };
async function ekranKarti() { let z = ''; try { z = localStorage.getItem('kabin-gpu'); } catch {} if (z === '0') return false; try { if (!navigator.gpu) return false; const a = await sureli(navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), 4000); return !!a && (z === '1' || !(a.isFallbackAdapter || a.info && a.info.isFallbackAdapter)); } catch { return false; } }
async function kurBir(gpu, onP) {
  const L = D[gpu ? 'gpu' : 'wasm'], top = L.reduce((s, x) => s + x[1], MODEL[1]); let n = 0; const ek = k => { n += k; onP('indir', Math.min(1, n / top), top); };
  const [w, js, mjs, wasm, model] = await Promise.all([kaynak('ayir-w.js'), ...L.map(x => indir(x, ek)), indir(MODEL, ek)]); onP('ac', 1, top);
  const u = URL.createObjectURL(new Blob([js, '\n;\n', w], { type: 'text/javascript' })), cek = Math.max(1, navigator.hardwareConcurrency || 2), say = gpu || small ? 1 : Math.min(3, Math.max(1, Math.floor(cek / 2)), Math.max(1, Math.floor((navigator.deviceMemory || 8) / 2))), g = Array.from({ length: say }, () => isciKur(u));
  try { await Promise.all(g.map(f => sureli(f({ type: 'kur', gpu, az: small, mjs, wasm: wasm.slice().buffer, model: model.slice().buffer }), 60000))); if (gpu) { const s = new Float32Array(PARCA); for (let i = 0; i < PARCA; i++) s[i] = Math.sin(i * 0.05) * 0.2; await sureli(g[0]({ type: 'p', L: s, R: s.slice() }), 30000); } }
  catch (e) { g.forEach(f => f.kapat()); throw e; } finally { URL.revokeObjectURL(u); } isci = g; tur = gpu ? 'webgpu' : 'wasm'; hiz = 0;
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
    await hazirla((ne, o, boy) => onP(ne, o, boy)); clearTimeout(uyku); let hv = 0; const bil = () => onP('ayir', bit / top, hiz ? Math.ceil(q.length + hv) * hiz / isci.length / 1000 : 0); bil();
    const calis = async () => { await Promise.all(isci.map(async is => { while (q.length) { if (!canli()) throw hata('iptal'); const i = q.shift(); hv++; try { koy(i, await parca(is, id, L, R, i)); } catch (e) { q.unshift(i); throw e; } finally { hv--; } bil(); } })); };
    try { await calis(); } catch (e) { if (e.message === 'iptal') { birak(); throw e; } if (tur !== 'webgpu') { kapat(); throw e; } /* ekran kartı yarıda bıraktı: işlemciyle sürdür */ kapat(); try { localStorage.setItem('kabin-gpu', '0'); } catch {} await hazirla(); await calis(); }
    birak();
  }
  return { L: o[0], R: o[1], off: a / 44100 };
}
return { hazirla, vokal, kapat, get tur() { return tur; }, get isci() { return isci.length; }, get hiz() { return hiz; }, get acik() { return isci.length > 0; }, NET };
};
