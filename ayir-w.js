/* Yapay zekâ ses ayırıcı (işçi). Şarkıyı 3 saniyelik parçalar halinde modele verir, vokali geri alır.
   Model: KUIELab MDX-Net (Track B, vocals), MIT lisansı. Motor: ONNX Runtime Web, MIT lisansı. ort.*.min.js bu metnin önüne eklenir. */
const NF = 6144, HOP = 1024, BF = 2048, KT = 128, PARCA = HOP * (KT - 1), KENAR = NF / 2, NET = PARCA - 2 * KENAR;
const PI2 = Math.PI * 2, hann = Float64Array.from({ length: NF }, (_, i) => 0.5 - 0.5 * Math.cos(PI2 * i / NF));
/* 6144 = 3 x 2048 karmaşık FFT, yerinde */
const N2 = 2048, cw = new Float64Array(N2 / 2), sw = new Float64Array(N2 / 2), ters = new Uint16Array(N2), c3 = new Float64Array(NF), s3 = new Float64Array(NF);
for (let i = 0; i < N2 / 2; i++) { cw[i] = Math.cos(PI2 * i / N2); sw[i] = -Math.sin(PI2 * i / N2); } for (let i = 0; i < N2; i++) { let r = 0; for (let b = 0; b < 11; b++) r |= (i >> b & 1) << (10 - b); ters[i] = r; } for (let i = 0; i < NF; i++) { c3[i] = Math.cos(PI2 * i / NF); s3[i] = -Math.sin(PI2 * i / NF); }
const br = [0, 1, 2].map(() => new Float64Array(N2)), bi = [0, 1, 2].map(() => new Float64Array(N2));
function fft2(re, im) { for (let s = 2; s <= N2; s <<= 1) { const h = s >> 1, k = N2 / s; for (let i = 0; i < N2; i += s) for (let j = 0, t = 0; j < h; j++, t += k) { const a = i + j, b = a + h, x = re[b] * cw[t] - im[b] * sw[t], y = re[b] * sw[t] + im[b] * cw[t]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
const K3 = Math.sqrt(3) / 2;
function fft(re, im, geri) {
  const g = geri ? -1 : 1; for (let q = 0; q < 3; q++) { const r = br[q], m = bi[q]; for (let i = 0; i < N2; i++) { const j = ters[i]; r[j] = re[i * 3 + q]; m[j] = g * im[i * 3 + q]; } fft2(r, m); }
  for (let k = 0; k < N2; k++) {
    const a = br[0][k], b = bi[0][k], x1 = br[1][k] * c3[k] - bi[1][k] * s3[k], y1 = br[1][k] * s3[k] + bi[1][k] * c3[k], k2 = 2 * k, x2 = br[2][k] * c3[k2] - bi[2][k] * s3[k2], y2 = br[2][k] * s3[k2] + bi[2][k] * c3[k2];
    const sx = x1 + x2, sy = y1 + y2, dx = K3 * (x1 - x2), dy = K3 * (y1 - y2), hx = a - sx / 2, hy = b - sy / 2;
    re[k] = a + sx; im[k] = g * (b + sy); re[k + N2] = hx + dy; im[k + N2] = g * (hy - dx); re[k + 2 * N2] = hx - dy; im[k + 2 * N2] = g * (hy + dx);
  }
}
let ses, tur = '';
async function kur(m) {
  ort.env.wasm.wasmPaths = { mjs: URL.createObjectURL(new Blob([m.mjs], { type: 'text/javascript' })) }; ort.env.wasm.wasmBinary = m.wasm; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
  ses = await ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: [m.gpu ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: !m.az }); tur = m.gpu ? 'webgpu' : 'wasm';
}
const re = new Float64Array(NF), im = new Float64Array(NF);
/* L, R: PARCA uzunluğunda. Dönen: ortadaki NET örneğin vokali. */
async function parca(L, R) {
  const P = PARCA + NF, x = [L, R].map(a => { const p = new Float32Array(P); p.set(a, NF / 2); for (let i = 0; i < NF / 2; i++) { p[NF / 2 - 1 - i] = a[i + 1]; p[NF / 2 + PARCA + i] = a[PARCA - 2 - i]; } return p; }), G = new Float32Array(4 * BF * KT);
  for (let t = 0; t < KT; t++) {
    for (let i = 0; i < NF; i++) { const w = hann[i]; re[i] = x[0][t * HOP + i] * w; im[i] = x[1][t * HOP + i] * w; } fft(re, im);
    for (let f = 0; f < BF; f++) { const n = f ? NF - f : 0, a = re[f], b = im[f], c = re[n], d = im[n], k = f * KT + t; G[k] = (a + c) / 2; G[k + BF * KT] = (b - d) / 2; G[k + 2 * BF * KT] = (b + d) / 2; G[k + 3 * BF * KT] = (c - a) / 2; }
  }
  const g = new ort.Tensor('float32', G, [1, 4, BF, KT]), c = await ses.run({ input: g }), O = c.output.data; const o = [new Float32Array(NET), new Float32Array(NET)], W = new Float32Array(P), y = [new Float32Array(P), new Float32Array(P)];
  for (let t = 0; t < KT; t++) {
    re.fill(0); im.fill(0); for (let f = 0; f < BF; f++) { const k = f * KT + t, a = O[k], b = O[k + BF * KT], p = O[k + 2 * BF * KT], q = O[k + 3 * BF * KT]; re[f] = a - q; im[f] = b + p; if (f) { re[NF - f] = a + q; im[NF - f] = p - b; } }
    fft(re, im, true); for (let i = 0; i < NF; i++) { const w = hann[i]; y[0][t * HOP + i] += re[i] / NF * w; y[1][t * HOP + i] += im[i] / NF * w; W[t * HOP + i] += w * w; }
  }
  for (let q = 0; q < 2; q++) for (let i = 0, j = NF / 2 + KENAR; i < NET; i++, j++) o[q][i] = 1.05 * y[q][j] / Math.max(1e-6, W[j]);
  c.output.dispose && c.output.dispose(); return o;
}
onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'kur') { await kur(m); postMessage({ id: m.id, ok: tur }); }
    else { const [l, r] = await parca(m.L, m.R); let s = 0; for (let i = 0; i < l.length; i += 97) s += l[i]; if (!Number.isFinite(s)) throw Error('bozuk'); postMessage({ id: m.id, ok: [l, r] }, [l.buffer, r.buffer]); }
  } catch (e) { postMessage({ id: m.id, err: String(e && e.message || e) }); }
};
