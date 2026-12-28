'use strict';
/* Birleştir: bir şarkının sözü, öbürünün müziği. Plan burada yapılır, ses burada karışır. Vokali ayır.js ayırır. */
(function (root) {
const D = root.DSP || (typeof require !== 'undefined' ? require('./dsp.js') : null), { SR, clamp, lerp, view, keyCost, svf, limit, reverb, warp } = D;

/* Söz A'dan, müzik B'den. Tempo B'nindir, ama arada fark varsa müzik de söze doğru biraz yürür.
   hiz: sözün kaç kat hızlanacağı, semi: sözün kaç yarım ses kayacağı, puan: küçükse iyi. */
function esle(A, B) {
  let e = null; for (const f of [1, 0.5, 2]) { const r = Math.log2(A.bpm * f / B.bpm), c = Math.abs(r) + (f === 1 ? 0 : 0.03); if (!e || c < e.c) e = { c, f, r }; }
  const bpm = B.bpm * Math.pow(2, clamp(e.r * 0.4, -0.06, 0.06)), hiz = bpm / (A.bpm * e.f); let semi = 0, kb = 99;
  for (let s = -4; s <= 4; s++) { const c = keyCost({ key: A.key + s, mode: A.mode }, B) * 0.9 + Math.abs(s) * 0.28; if (c < kb - 1e-9) { kb = c; semi = s; } }
  const yuz = Math.abs(hiz - 1) * 100, puan = Math.max(0, yuz - 3) * 0.14 + keyCost({ key: A.key + semi, mode: A.mode }, B) * 0.5 + Math.abs(semi) * 0.22 + (A.steady === false || B.steady === false ? 0.4 : 0);
  return { f: e.f, bpm, hiz, yuz, semi, puan, soz: puan <= 1.1 ? 'Cuk oturur' : puan <= 2.4 ? 'Güzel olur' : 'Zor tutar' };
}
/* Kütüphanedeki en iyi eşler. Her ikili bir kez geçer, iyi puan önde. */
function eslerim(L, n = 5) {
  const o = []; for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) if (i !== j) o.push({ a: L[i], b: L[j], u: esle(L[i].an, L[j].an) });
  o.sort((x, y) => x.u.puan - y.u.puan); const g = new Set(), say = {}, r = [];
  for (const x of o) { const k = [x.a.id, x.b.id].sort().join(); if (g.has(k) || (say[x.a.id] || 0) > 1 || (say[x.b.id] || 0) > 1 || x.u.puan > 2.4) continue; g.add(k); say[x.a.id] = (say[x.a.id] || 0) + 1; say[x.b.id] = (say[x.b.id] || 0) + 1; r.push(x); if (r.length >= n) break; } return r;
}
/* Sözün alınabileceği yerler, en olası nakarat önde. Hangisinde gerçekten söz olduğuna yapay zekâ bakar. */
function adaylar(an, f, n) {
  const v = view(an, f), o = []; n = Math.min(n, v.n); for (let b = v.off % 4; b + n <= v.n; b += 4) if (b >= v.first || v.n - n < v.first) o.push({ s: b, p: v.mean(b, b + n) + 0.5 * clamp(v.mean(b, b + 2) - v.mean(b - 4, b), -0.2, 0.2) + (b === v.peak ? 0.12 : b === v.peak2 ? 0.06 : 0) - ((b - v.off) % 8 ? 0.06 : 0) - (b < 8 && v.n > 40 ? 0.2 : 0) });
  o.sort((a, b) => b.p - a.p); const r = []; for (const x of o) if (r.every(y => Math.abs(y - x.s) >= Math.max(4, n / 2)) && r.push(x.s) >= 8) break; return r.length ? r : [0];
}
/* parcalar: g giriş, a söz A'dan, b şarkının kendisi, s çıkış. s1 ve s2 A'nın ölçüleri, m B'nin nakaratı. */
function plan(A, B, o = {}) {
  const u = esle(A, B), va = view(A, u.f), vb = view(B, 1), n = Math.max(4, Math.min(o.uzun ? 16 : 8, vb.n - vb.n % 4, va.n - va.n % 4)), m = clamp(vb.peak, 0, vb.n - n), gir = m >= 4 ? m - 4 : m, P = []; let at = 0;
  const ek = (k, bars, x) => { P.push({ k, at, bars, ...x }); at += bars; }; ek('g', 4, { s: gir }); ek('a', n, { s: m, soz: 0 }); ek('b', n, { s: m }); if (o.uzun) ek('a', n, { s: m, soz: 1 }); ek('s', o.uzun ? 4 : 2, { s: m });
  return { ...u, n, m, gir, parcalar: P, bars: at, dur: at * 240 / u.bpm };
}
/* Kaynak şarkıda gereken saniyeler. */
const yer = (v, b) => { const i = clamp(Math.floor(b), 0, v.bs.length - 2); return v.bs[i] + (v.bs[i + 1] - v.bs[i]) * (b - i); };
const sozArasi = (A, p, s) => { const v = view(A, p.f); return [Math.max(0, yer(v, v.dn + s * 4 - 4) - 0.1), yer(v, v.dn + (s + p.n) * 4 + 3) + 0.1]; };
const muzikArasi = (B, p) => { const v = view(B, 1); return [Math.max(0, yer(v, v.dn + p.gir * 4) - 0.15), yer(v, v.dn + (p.m + p.n) * 4) + 0.15]; };

/* Ses rengi (12 nota): ton tahmini kaçsa da sözün müziğe hangi perdede oturduğunu kulaktan bulur. */
function kroma(L, R, a, b) {
  const N = 4096, H = 4, sr = SR / H, c = new Float64Array(12); let w = kroma.w; if (!w) w = kroma.w = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  const n = Math.max(1, Math.floor((b - a) * sr / N)); for (let q = 0; q < Math.min(n, 4); q++) {
    const s = Math.round(a * SR) + q * N * H, x = new Float64Array(N); for (let i = 0; i < N; i++) { let y = 0; for (let k = 0; k < H; k++) { const j = s + i * H + k; if (j >= 0 && j < L.length) y += L[j] + R[j]; } x[i] = y * w[i]; }
    for (let m = 45; m < 81; m++) { const f = 440 * Math.pow(2, (m - 69) / 12), k = 2 * Math.cos(2 * Math.PI * f / sr); let s1 = 0, s2 = 0; for (let i = 0; i < N; i++) { const t = x[i] + k * s1 - s2; s2 = s1; s1 = t; } c[m % 12] += Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2)); }
  }
  let t = 1e-9; for (const v of c) t += v; return c.map(v => v / t);
}
function tonBul(d, p, V, M) {
  const A = d.A.an, B = d.B.an, va = V[0].v, vb = d.vb, ks = []; let en = 99; for (let s = -4; s <= 4; s++) { const k = keyCost({ key: A.key + s, mode: A.mode }, B); ks.push([s, k]); en = Math.min(en, k + Math.abs(s) * 0.12); }
  const top = new Array(9).fill(0); let say = 0;
  for (let b = 0; b < p.n; b += 2) { const a0 = va.dn + (V[0].s + b) * 4, b0 = vb.dn + (p.m + b) * 4, x = kroma(V[0].L, V[0].R, yer(va, a0), yer(va, a0 + 8)), y = kroma(M[0], M[1], yer(vb, b0), yer(vb, b0 + 8)); say++; for (let s = -4; s <= 4; s++) { let f = 0; for (let k = 0; k < 12; k++) { const j = (k + s + 12) % 12; f += x[k] * (y[j] - 0.5 * (y[(j + 1) % 12] + y[(j + 11) % 12])); } top[s + 4] += f; } }
  let bs = p.semi, bp = -9; for (const [s, k] of ks) { if (k + Math.abs(s) * 0.12 > en + 1.05) continue; const q = top[s + 4] / say * 12 - Math.abs(s) * 0.05 - k * 0.1; if (q > bp) { bp = q; bs = s; } } return bs;
}
const guc = (L, R, a, b, st = 4) => { let s = 0, n = 0; for (let i = Math.max(0, a | 0); i < Math.min(L.length, b | 0); i += st) { s += L[i] * L[i] + R[i] * R[i]; n += 2; } return Math.sqrt(s / Math.max(1, n)); };
/* Sözün gerçekten duyulduğu yerlerin seviyesi */
function sozGucu(L, R) { const H = 4410, g = []; for (let i = 0; i + H <= L.length; i += H) g.push(guc(L, R, i, i + H)); const m = [...g].sort((a, b) => b - a)[Math.floor(g.length * 0.08)] || 0, c = g.filter(x => x > m * 0.25); return Math.sqrt(c.reduce((s, x) => s + x * x, 0) / Math.max(1, c.length)); }

/* d: {plan, A: {an, soz: [{s, off, L, R}]}, B: {an, off, L, R, vL, vR}, kay}. Söz ve müzik ayrı ayrı döner, sesi sonradan ayarlanabilir. */
function kur(d, prog = () => {}) {
  const p = d.plan, spb = 60 / p.bpm, N = p.bars * 4, T = Array.from({ length: N + 1 }, (_, i) => i * spb), va = view(d.A.an, p.f), vb0 = view(d.B.an, 1), kaydir = (v, o) => ({ ...v, bs: v.bs.map(t => t - o) });
  const vb = d.vb = kaydir(vb0, d.B.off), I = [d.B.L, d.B.R].map((x, c) => { const y = Float32Array.from(x), v = c ? d.B.vR : d.B.vL; for (let i = 0; i < y.length; i++) y[i] -= v[i]; return y; }), V = d.A.soz.map(s => ({ ...s, v: kaydir(va, s.off) }));
  const semi = d.semi ?? tonBul(d, p, V, I); prog(0.15);
  const rI = [], rF = []; for (const b of p.parcalar) (b.k === 'b' ? rF : rI).push({ o: b.at * 4, n: b.bars * 4, s: b.s * 4 });
  const [mL, mR] = warp(I[0], I[1], vb, T, rI, 0); prog(0.45); const F = warp(d.B.L, d.B.R, vb, T, rF, 0); prog(0.6); const n = mL.length; for (let i = 0; i < n; i++) { mL[i] += F[0][i]; mR[i] += F[1][i]; }
  const g0 = 0.2 / Math.max(0.01, guc(d.B.L, d.B.R, yer(vb, vb.dn + p.m * 4) * SR, yer(vb, vb.dn + (p.m + p.n) * 4) * SR)); for (let i = 0; i < n; i++) { mL[i] *= g0; mR[i] *= g0; }
  // giriş açılır, çıkış kapanır
  for (const b of p.parcalar) { const a = Math.round(T[b.at * 4] * SR), e = Math.min(n, Math.round(T[(b.at + b.bars) * 4] * SR)); if (b.k !== 'g' && b.k !== 's') continue; for (const c of [mL, mR]) { const x = c.slice(a, e), m = x.length; svf(x, 'lp', i => b.k === 'g' ? 500 * Math.pow(36, Math.pow(i / m, 1.6)) : 18000 * Math.pow(0.03, i / m)); for (let i = 0; i < m; i++) { const q = i / m, g = b.k === 'g' ? Math.min(1, i / (SR * 0.03)) * lerp(0.8, 1, q) : 1 - q * q; c[a + i] = x[i] * g; } } }
  prog(0.7);
  const sL = new Float32Array(n), sR = new Float32Array(n), al = p.parcalar.filter(b => b.k === 'a'), kay = d.kay || 0, sg = V.map(x => sozGucu(x.L, x.R)), hedef = clamp((d.A.oran || 0.8), 0.7, 1.15) * 0.2;
  al.forEach((b, q) => {
    const i = Math.min(b.soz, V.length - 1), x = V[i], o = b.at * 4, on = 3, w = warp(x.L, x.R, x.v, T, [{ o: o - on, n: b.bars * 4 + on + 1, s: x.s * 4 - on + kay }], semi), a = Math.round(T[o] * SR), e = Math.round(T[o + b.bars * 4] * SR), g = hedef / Math.max(1e-3, sg[i]), f0 = Math.round(on * spb * SR), f1 = Math.round(spb * SR);
    for (const c of w) { svf(c, 'hp', 110); svf(c, 'hp', 110); }
    // yavaş kompresör ve sızıntı kapısı: fısıltı duyulsun, arkada kalan davul kırıntısı duyulmasın
    let env = 0; const act = sg[i], up = 1 - Math.exp(-1 / (0.004 * SR)), dn = 1 - Math.exp(-1 / (0.14 * SR));
    for (let j = Math.max(0, a - f0); j < Math.min(n, e + f1); j++) { const m = Math.max(Math.abs(w[0][j]), Math.abs(w[1][j])); env += (m - env) * (m > env ? up : dn); const r = env / (act * 1.6), k = (r > 1 ? Math.pow(r, -0.55) : 1) * clamp(env / (act * 0.09), 0.12, 1), z = j < a ? clamp((j - a + f0) / (f0 * 0.6), 0, 1) : j > e ? 1 - (j - e) / f1 : 1; sL[j] += w[0][j] * g * k * z; sR[j] += w[1][j] * g * k * z; }
    // cümlenin sonu yankıda erir
    const dl = Math.round(spb * 0.75 * SR), y0 = e - Math.round(spb * SR), y1 = Math.min(n, e + f1), eL = sL.slice(y0, y1), eR = sR.slice(y0, y1); for (let t = 1, y = 0.42; t <= 5; t++, y *= 0.55) for (let j = 0; j < eL.length && y0 + j + t * dl < n; j++) { const kk = y0 + j + t * dl; if (kk < e - f1 * 0.2) continue; const l = t % 2 ? 1 : 0.6; sL[kk] += eL[j] * y * l; sR[kk] += eR[j] * y * (1.6 - l); }
  });
  prog(0.85); reverb(sL, sR, () => 0.16, 0.78, 260);
  // söz varken müzik hafifçe çekilir
  let env = 0; for (let i = 0; i < n; i++) { const m = Math.max(Math.abs(sL[i]), Math.abs(sR[i])); env += (m - env) * (m > env ? 0.002 : 0.00012); const g = 1 - 0.2 * Math.min(1, env / (hedef * 0.8)); mL[i] *= g; mR[i] *= g; }
  const pps = 60, h = SR / pps, m = Math.floor(n / h), cM = new Uint8Array(m), cS = new Uint8Array(m); for (let i = 0; i < m; i++) { let a = 0, b = 0; for (let j = Math.floor(i * h); j < Math.floor((i + 1) * h); j += 2) { a = Math.max(a, Math.abs(mL[j])); b = Math.max(b, Math.abs(sL[j])); } cM[i] = Math.min(255, a * 300); cS[i] = Math.min(255, b * 300); }
  prog(1); return { mL, mR, sL, sR, cM, cS, pps, semi };
}
function karistir({ mL, mR, sL, sR, g = 1 }) { const n = mL.length, L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = (mL[i] + sL[i] * g) * 1.15; R[i] = (mR[i] + sR[i] * g) * 1.15; } limit(L, R); const e = Math.min(n, 2000); for (let i = 0; i < e; i++) { L[n - 1 - i] *= i / e; R[n - 1 - i] *= i / e; } return { L, R }; }

/* İnternette tutmuş birleşimler. İzlenme sayıları YouTube'dan, 28 Aralık 2026. a ve b: [şarkı, sanatçı] */
const TUTAN = [
  ['xY8-vKsJ6QI', 'Emrah Karaduman', 94, ['Dom Dom Kurşunu', 'İbrahim Tatlıses'], ['Blow Your Mind', 'Dua Lipa']],
  ['HdeTHh1Svbc', 'MOZISC', 15, ['Seni Yerler', 'Sezen Aksu'], ['Yama', 'Dystinct']],
  ['WtwzoSATOF4', 'Alp Ekşi', 9.7, ['Bana Aşk Ver', 'Aynur Aydın'], ['Caliente', 'Inna']],
  ['qSDIoXbUT_w', 'Alp Ekşi', 8.6, ['Uçurum', 'Murat Boz'], ['Derine', 'Murat Dalkılıç']],
  ['wqXh185xCJU', 'MOZISC', 7.2, ['Adımı Kalbine Yaz', 'Tarkan'], ['Si Ai', 'Tayna']],
  ['_9KMZyKyuZo', 'MOZISC', 6.8, ['Salına Salına Sinsice', 'Tarkan'], ['Kendine İyi Bak', 'Şam, Laçin']],
  ['il06RX5VETc', 'Alp Ekşi', 1, ['Seni Sever Miydim', 'Hande Ünsal'], ['Uzun Lafın Kısası', 'Ozan Doğulu, Gülden']],
  ['Ptgscni5vww', 'MOZISC', 0.52, ['Dudu', 'Tarkan'], ['Daha İyi', 'Manifest']],
  ['DLyAXnuJPiE', 'Alp Ekşi', 0.52, ['Vodka Beluga', 'Lvbel C5'], ['Olay', 'Ayşe Hatun Önal']],
  ['NUEcwtDL244', 'MOZISC', 0.43, ['Heyecan', 'Serdar Ortaç'], ['One Kiss', 'Calvin Harris, Dua Lipa']],
  ['9zYy1orlQBA', 'Metukan', 0.4, ['Yıldızlar Şahit Aşkıma', 'Reynmen'], ['Ela', 'Lvbel C5']],
  ['eMyehENc514', 'Alp Ekşi', 0.32, ['Mermer', 'Lvbel C5'], ['Şaşkın', 'İlkay Şencan, Mahmut Orhan']],
  ['XaN9GyTKs78', 'MOZISC', 0.27, ['Bay Bay', 'Blok3'], ['I Wanna Dance with Somebody', 'Whitney Houston']],
  ['g6e4cboLkyM', 'Alp Ekşi', 0.27, ['Çok Çok', 'Edis'], ['Bye', 'Altare']],
].map(([v, kim, mil, a, b]) => ({ v, kim, mil, a: { t: a[0], a: a[1], r: '' }, b: { t: b[0], a: b[1], r: '' } }));

root.BIRLES = { esle, eslerim, adaylar, plan, sozArasi, muzikArasi, kur, karistir, sozGucu, guc, TUTAN };
if (typeof module !== 'undefined') module.exports = root.BIRLES;
})(typeof self !== 'undefined' ? self : globalThis);
