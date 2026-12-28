/* Yapay zekâ dörtlü ayırıcı (işçi): söz, davul, bas, melodi.
   Model: Spleeter 4 stems, Deezer, MIT lisansı. Motor: ONNX Runtime Web, MIT lisansı. ort.wasm.min.js bu metnin önüne eklenir.
   Ses değil maske döner: her kare ve frekans için sesin kaçta kaçı söz, davul, bas (kalanı melodi). 0-15 arası, zamanda fark alınıp sıkıştırılır. */
const N = 4096, HOP = 1024, F = 1024, cw = new Float64Array(N / 2), sw = new Float64Array(N / 2), ters = new Uint16Array(N), hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
for (let i = 0; i < N / 2; i++) { cw[i] = Math.cos(2 * Math.PI * i / N); sw[i] = -Math.sin(2 * Math.PI * i / N); } for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 12; b++) r |= (i >> b & 1) << (11 - b); ters[i] = r; }
const re = new Float64Array(N), im = new Float64Array(N);
function fft() { for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, k = N / s; for (let i = 0; i < N; i += s) for (let j = 0, t = 0; j < h; j++, t += k) { const a = i + j, b = a + h, x = re[b] * cw[t] - im[b] * sw[t], y = re[b] * sw[t] + im[b] * cw[t]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
let ses;
async function kur(m) {
  ort.env.wasm.wasmPaths = { mjs: URL.createObjectURL(new Blob([m.mjs], { type: 'text/javascript' })) }; ort.env.wasm.wasmBinary = m.wasm; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
  ses = await ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: !m.az });
}
async function sik(u) { if (typeof CompressionStream === 'undefined') return [u, false]; try { return [new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), true]; } catch { return [u, false]; } }
/* L, R: T kare için T*1024+3072 örnek */
async function parca(L, R, T) {
  const x = new Float32Array(2 * T * F); let ust = 0;
  for (let t = 0; t < T; t++) {
    for (let i = 0; i < N; i++) { const j = ters[i], w = hann[i], q = t * HOP + i; re[j] = L[q] * w; im[j] = R[q] * w; } fft();
    for (let f = 0; f < F; f++) { const n = f ? N - f : 0, a = re[f], b = im[f], c = re[n], d = im[n], l = Math.hypot(a + c, b - d) / 2, r = Math.hypot(b + d, c - a) / 2; x[t * F + f] = l; x[(T + t) * F + f] = r; if (l > ust) ust = l; }
  }
  const o = new Uint8Array(3 * F * T); if (ust < 1e-4) return sik(o); // sessiz yer
  const g = new ort.Tensor('float32', x, [1, 2, T, F]), c = await ses.run({ x: g }), M = c.m.data; if (!(M.length === 8 * T * F)) throw Error('bozuk');
  for (let s = 0; s < 3; s++) for (let f = 0; f < F; f++) { let son = 0; for (let t = 0; t < T; t++) { const i = t * F + f, a = x[i] * x[i] + 1e-9, b = x[T * F + i] * x[T * F + i] + 1e-9, k = 2 * T * F * s + i, v = Math.round((M[k] * a + M[k + T * F] * b) / (a + b) / 17); o[(s * F + f) * T + t] = (v - son) & 15; son = v; } }
  c.m.dispose && c.m.dispose(); return sik(o);
}
onmessage = async ({ data: m }) => {
  try { if (m.type === 'kur') { await kur(m); postMessage({ id: m.id, ok: 'wasm' }); } else { const [z, k] = await parca(m.L, m.R, m.T); postMessage({ id: m.id, ok: { z, k, T: m.T } }, [z.buffer]); } }
  catch (e) { postMessage({ id: m.id, err: String(e && e.message || e) }); }
};
