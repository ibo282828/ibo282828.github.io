'use strict';
/* Kabin ses motoru: analiz, tempo esnetme, remix kurma, davul ve efekt sentezi.
   Hem sayfada hem worker'da hem de node testlerinde aynı dosya çalışır. */
(function (root) {
const SR = 44100, TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) {
  let s = Math.imul((seed ^ 0x9E3779B9) >>> 0, 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/* ---------- temel araçlar ---------- */
function makeFFT(n) {
  const bits = Math.log2(n) | 0, rev = new Uint32Array(n), cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(TAU * i / n); sin[i] = Math.sin(TAU * i / n); }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= n; size <<= 1) {
      const h = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < h; j++, k += step) {
        const a = i + j, b = a + h, wr = cos[k], wi = -sin[k];
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  };
}
/* Durum değişkenli filtre: kesim frekansı sayı ya da fn(örnek) olabilir. */
function svf(buf, type, freq, q = 0.707, from = 0, to = buf.length) {
  let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0; const k = 1 / q, fn = typeof freq === 'function';
  const set = f => { const g = Math.tan(Math.PI * clamp(f, 12, 20500) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
  if (!fn) set(freq);
  const m = type === 'lp' ? 0 : type === 'hp' ? 1 : 2;
  for (let i = from; i < to; i++) {
    if (fn && ((i - from) & 63) === 0) set(freq(i));
    const x = buf[i], v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    buf[i] = m === 0 ? v2 : m === 1 ? x - k * v1 - v2 : v1 * k;
  }
  return buf;
}
const buf = sec => new Float32Array(Math.max(1, Math.round(sec * SR)));
function fadeEnd(b, sec = 0.01) { const n = Math.min(b.length, sec * SR | 0); for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n; return b; }
function noise(sec, seed = 7) { const r = rng(seed), b = buf(sec); for (let i = 0; i < b.length; i++) b[i] = r() * 2 - 1; return b; }
function gainTo(b, peak) { let m = 1e-9; for (const v of b) { const a = Math.abs(v); if (a > m) m = a; } const g = peak / m; for (let i = 0; i < b.length; i++) b[i] *= g; return b; }
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- tek vuruşlar ---------- */
const S = {
  kick() { const b = buf(0.42); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR, f = 47 + 125 * Math.exp(-t * 34) + 500 * Math.exp(-t * 240); ph += TAU * f / SR; b[i] = Math.tanh(Math.sin(ph) * 2.1 * Math.exp(-t * 6.4)); } return gainTo(fadeEnd(b, 0.05), 1); },
  kickSoft() { const b = buf(0.35); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR, f = 50 + 90 * Math.exp(-t * 30); ph += TAU * f / SR; b[i] = Math.sin(ph) * Math.exp(-t * 9); } return gainTo(fadeEnd(b, 0.05), 1); },
  clap() { const b = noise(0.28, 11); svf(b, 'bp', 1500, 0.9); svf(b, 'hp', 700); for (let i = 0; i < b.length; i++) { const t = i / SR; let e = Math.exp(-Math.max(0, t - 0.022) * 19) * (t >= 0.022 ? 1 : 0); for (const d of [0, 0.009, 0.017]) if (t >= d) e = Math.max(e, 0.75 * Math.exp(-(t - d) * 320)); b[i] *= e; } return gainTo(fadeEnd(b), 1); },
  snare() { const b = noise(0.24, 5); svf(b, 'hp', 1200); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; ph += TAU * (185 + 90 * Math.exp(-t * 60)) / SR; b[i] = b[i] * 0.7 * Math.exp(-t * 20) + Math.sin(ph) * 0.8 * Math.exp(-t * 26); } return gainTo(fadeEnd(b), 1); },
  hat() { const b = noise(0.06, 3); svf(b, 'hp', 8200); for (let i = 0; i < b.length; i++) b[i] *= Math.exp(-i / SR * 75); return gainTo(fadeEnd(b), 1); },
  ohat() { const b = noise(0.26, 9); svf(b, 'hp', 7400); for (let i = 0; i < b.length; i++) b[i] *= Math.exp(-i / SR * 15); return gainTo(fadeEnd(b), 1); },
  shaker() { const b = noise(0.09, 21); svf(b, 'bp', 6800, 1.1); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] *= Math.min(1, t / 0.018) * Math.exp(-t * 42); } return gainTo(fadeEnd(b), 1); },
  rim() { const b = buf(0.07); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = (Math.sin(TAU * 1720 * t) + 0.6 * Math.sin(TAU * 820 * t)) * Math.exp(-t * 85); } return gainTo(fadeEnd(b), 1); },
  dum() { const b = buf(0.4), n = noise(0.4, 31); svf(n, 'bp', 420, 1.4); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; ph += TAU * (92 + 60 * Math.exp(-t * 42)) / SR; b[i] = Math.sin(ph) * Math.exp(-t * 11) + n[i] * 1.2 * Math.exp(-t * 60); } return gainTo(fadeEnd(b), 1); },
  tek() { const b = buf(0.16), n = noise(0.16, 33); svf(n, 'bp', 2900, 1.6); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = (Math.sin(TAU * 610 * t) * 0.5 + Math.sin(TAU * 1240 * t) * 0.45 + Math.sin(TAU * 2070 * t) * 0.25) * Math.exp(-t * 46) + n[i] * 1.1 * Math.exp(-t * 70); } return gainTo(fadeEnd(b), 1); },
  ka() { const b = buf(0.1), n = noise(0.1, 35); svf(n, 'bp', 3600, 1.4); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = Math.sin(TAU * 880 * t) * 0.35 * Math.exp(-t * 70) + n[i] * Math.exp(-t * 95); } return gainTo(fadeEnd(b), 1); },
  zil() { const b = buf(0.7); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = (Math.sin(TAU * 4210 * t) + 0.8 * Math.sin(TAU * 6130 * t + 1) + 0.6 * Math.sin(TAU * 8890 * t)) * Math.exp(-t * 9); } return gainTo(fadeEnd(b), 1); },
  crash() { const b = noise(1.9, 17); svf(b, 'hp', 4200); for (let i = 0; i < b.length; i++) b[i] *= Math.exp(-i / SR * 2.6); return gainTo(fadeEnd(b, 0.2), 1); },
  impact() { const b = buf(1.8), n = noise(1.8, 23); svf(n, 'lp', i => 180 + 5200 * Math.exp(-i / SR * 5)); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; ph += TAU * (34 + 70 * Math.exp(-t * 9)) / SR; b[i] = Math.sin(ph) * Math.exp(-t * 2.8) + n[i] * 0.7 * Math.exp(-t * 4); } return gainTo(fadeEnd(b, 0.2), 1); },
  riser(sec = 4) { const b = noise(sec, 41), N = b.length; svf(b, 'bp', i => 350 * Math.pow(24, i / N), 2.2); let ph = 0; for (let i = 0; i < N; i++) { const p = i / N; ph += TAU * 220 * Math.pow(4, p) / SR; b[i] = b[i] * p * p + (Math.sin(ph) + 0.4 * Math.sin(ph * 2.01)) * 0.12 * p * p; } return gainTo(fadeEnd(b, 0.01), 1); },
  down(sec = 2) { const b = noise(sec, 43), N = b.length; svf(b, 'bp', i => 7000 * Math.pow(0.03, i / N), 1.6); for (let i = 0; i < N; i++) b[i] *= Math.pow(1 - i / N, 1.6); return gainTo(fadeEnd(b), 1); },
  siren() { const b = buf(2.2); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR, f = 760 + 420 * Math.sin(TAU * 1.9 * t - 1.3); ph += TAU * f / SR; b[i] = Math.tanh(2.2 * Math.sin(ph)) * Math.min(1, t / 0.02) * Math.min(1, (2.2 - t) / 0.7); } svf(b, 'lp', 3800); return gainTo(b, 1); },
  korna() { const b = buf(1.5); const parts = [[0, 0.13], [0.17, 0.13], [0.34, 1.1]]; for (const [s, l] of parts) { const a = s * SR | 0, n = l * SR | 0; let p1 = 0, p2 = 0, p3 = 0; for (let i = 0; i < n && a + i < b.length; i++) { const t = i / SR, bend = 1 - 0.06 * Math.exp(-t * 26) - 0.05 * Math.max(0, t - l + 0.25), f = 466 * bend; p1 = (p1 + f / SR) % 1; p2 = (p2 + f * 1.26 / SR) % 1; p3 = (p3 + f * 1.498 / SR) % 1; b[a + i] += Math.tanh(1.6 * ((p1 * 2 - 1) + (p2 * 2 - 1) + (p3 * 2 - 1))) * Math.min(1, t / 0.008) * Math.min(1, (l - t) / 0.04); } } svf(b, 'lp', 4600, 0.9); svf(b, 'hp', 280); return gainTo(b, 1); },
  scratch() { const b = buf(0.62), n = noise(1, 51); svf(n, 'bp', 1300, 1.1); let pos = 2000; for (let i = 0; i < b.length; i++) { const t = i / SR, v = Math.sin(TAU * t / 0.31) * (t < 0.31 ? 1.5 : 2.2); pos += v; const p = Math.abs(pos) % (n.length - 2), j = p | 0; const x = lerp(n[j], n[j + 1], p - j), saw = ((pos / 190) % 1 + 1) % 1 * 2 - 1; b[i] = (x * 1.3 + saw * 0.5) * Math.min(1, Math.abs(v) * 1.1); } svf(b, 'hp', 350); return gainTo(fadeEnd(b), 1); },
};
let kitCache = null;
const KIT = ['kick', 'kickSoft', 'clap', 'snare', 'hat', 'ohat', 'shaker', 'rim', 'dum', 'tek', 'ka', 'zil', 'crash', 'impact'];
function kit() { if (!kitCache) { kitCache = {}; for (const k of KIT) kitCache[k] = S[k](); } return kitCache; }

function bassNote(midi, sec, kind) {
  const b = buf(sec), f = mtof(midi), N = b.length;
  if (kind === '808') {
    let ph = 0; for (let i = 0; i < N; i++) { const t = i / SR; ph += TAU * f * (1 + 0.9 * Math.exp(-t * 48)) / SR; b[i] = Math.tanh(1.9 * Math.sin(ph) * Math.exp(-t * 1.7)); }
    return gainTo(fadeEnd(b, 0.05), 1);
  }
  let p1 = 0, p2 = 0, ph = 0;
  for (let i = 0; i < N; i++) { p1 = (p1 + f * 2 / SR) % 1; p2 = (p2 + f * 2.012 / SR) % 1; b[i] = (p1 * 2 - 1) + (p2 * 2 - 1); }
  svf(b, 'lp', i => 160 + 1100 * Math.exp(-i / SR * 14), 1.3);
  for (let i = 0; i < N; i++) { ph += TAU * f / SR; const t = i / SR; b[i] = (b[i] * 0.4 + Math.sin(ph) * 0.85) * Math.min(1, t / 0.004); }
  return gainTo(fadeEnd(b, 0.02), 1);
}
function add(L, R, s, at, g, pan = 0) {
  let i0 = Math.round(at * SR); const gl = g * Math.min(1, 1 - pan), gr = g * Math.min(1, 1 + pan);
  const n = Math.min(s.length, L.length - i0);
  for (let i = Math.max(0, -i0); i < n; i++) { L[i0 + i] += s[i] * gl; R[i0 + i] += s[i] * gr; }
}

/* ---------- analiz ---------- */
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function halve(x) { const n = x.length >> 1, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (x[2 * i] + x[2 * i + 1]) * 0.5; return o; }
function median(a) { const s = Array.from(a).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }

function analyze(L, R, progress = () => {}) {
  const N0 = L.length, mono = new Float32Array(N0);
  for (let i = 0; i < N0; i++) mono[i] = (L[i] + R[i]) * 0.5;
  const dur = N0 / SR, x2 = halve(mono), sr2 = SR / 2;
  // 1) vuruş zarfı: bant bazında spektral artış
  const N = 1024, H = 256, fps = sr2 / H, F = Math.max(8, Math.floor((x2.length - N) / H)), fft = makeFFT(N);
  const win = new Float64Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(TAU * i / N);
  const NB = 30, edges = []; for (let b = 0; b <= NB; b++) edges.push(Math.max(1, Math.round(40 * Math.pow(9500 / 40, b / NB) / (sr2 / N)) + 0));
  for (let b = 1; b <= NB; b++) if (edges[b] <= edges[b - 1]) edges[b] = edges[b - 1] + 1;
  const env = new Float32Array(F), low = new Float32Array(F), snr = new Float32Array(F), rms = new Float32Array(F), full = new Float32Array(F);
  let prev = new Float64Array(NB); const re = new Float64Array(N), im = new Float64Array(N), cur = new Float64Array(NB);
  const lowB = edges.findIndex(e => e * sr2 / N > 160), midB = edges.findIndex(e => e * sr2 / N > 1500);
  for (let f = 0; f < F; f += 2) {
    const two = f + 1 < F;
    for (let i = 0; i < N; i++) { re[i] = x2[f * H + i] * win[i]; im[i] = two ? x2[(f + 1) * H + i] * win[i] : 0; }
    fft(re, im);
    for (let w = 0; w < (two ? 2 : 1); w++) {
      const g = f + w; let e = 0, lo = 0, sn = 0, fu = 0;
      for (let b = 0; b < NB; b++) {
        let s = 0; for (let k = edges[b]; k < edges[b + 1]; k++) {
          const m = N - k, ar = w ? (im[k] + im[m]) * 0.5 : (re[k] + re[m]) * 0.5, ai = w ? (re[m] - re[k]) * 0.5 : (im[k] - im[m]) * 0.5; s += ar * ar + ai * ai;
        }
        cur[b] = Math.log(1 + 60 * Math.sqrt(s)); fu += cur[b] / NB; const d = cur[b] - prev[b];
        if (d > 0) { e += d; if (b < lowB) lo += d; else if (b >= midB) sn += d; } prev[b] = cur[b];
      }
      full[g] = fu; env[g] = g ? e : 0; low[g] = g ? lo : 0; snr[g] = g ? sn : 0;
      let p = 0; for (let i = 0; i < H; i++) { const v = x2[g * H + i + 384]; p += v * v; } rms[g] = Math.sqrt(p / H);
    }
    if ((f & 4095) === 0) progress(0.5 * f / F);
  }
  // yerel ortalamayı çıkar
  const det = new Float32Array(F), W = Math.round(fps * 0.5); let acc = 0;
  for (let i = 0; i < Math.min(F, W); i++) acc += env[i];
  for (let i = 0; i < F; i++) { if (i + W < F) acc += env[i + W]; if (i - W - 1 >= 0) acc -= env[i - W - 1]; det[i] = Math.max(0, env[i] - acc / (Math.min(F - 1, i + W) - Math.max(0, i - W) + 1)); }
  let m2 = 0; for (const v of det) m2 += v * v; const nd = 1 / Math.sqrt(m2 / F + 1e-9); for (let i = 0; i < F; i++) det[i] = Math.min(4, det[i] * nd);
  // 2) tempo tahmini
  const maxLag = Math.min(F - 1, Math.ceil(fps * 4.2)), ac = new Float32Array(maxLag + 2);
  for (let l = 1; l <= maxLag; l++) { let s = 0; for (let i = l; i < F; i++) s += det[i] * det[i - l]; ac[l] = s / (F - l); }
  const acAt = l => { const i = l | 0; return i + 1 <= maxLag ? lerp(ac[i], ac[i + 1], l - i) : 0; };
  let best = 0, bpm = 120;
  for (let b = 62; b <= 185; b += 0.25) {
    const l = fps * 60 / b; let s = 0; for (const [h, w] of [[1, 1], [2, 0.8], [3, 0.4], [4, 0.7]]) s += w * acAt(l * h);
    s += 0.25 * acAt(l / 2); const o = Math.log2(b / 116); s *= Math.exp(-0.5 * (o / 0.55) ** 2);
    if (s > best) { best = s; bpm = b; }
  }
  // 3) sabit ızgara: tempo ve fazı bütün şarkı üzerinde ince ayarla
  const at = p => { const i = p | 0; return i >= 0 && i + 1 < F ? lerp(det[i], det[i + 1], p - i) : 0; };
  const comb = (per, ph) => { let s = 0, n = 0; for (let p = ph; p < F - 1; p += per, n++) s += at(p); return n ? s / n : 0; };
  let g = { s: -1, per: fps * 60 / bpm, ph: 0 };
  const scan = (c, span, step, dph) => { for (let b = c - span; b <= c + span; b += step) { const per = fps * 60 / b; for (let ph = 0; ph < per; ph += dph) { const s = comb(per, ph); if (s > g.s) g = { s, per, ph }; } } };
  scan(bpm, bpm * 0.03, 0.05, 1); const c1 = fps * 60 / g.per; scan(c1, 0.06, 0.006, 0.5);
  progress(0.65);
  // regresyonla son rötuş + sabitlik ölçümü
  const fit = () => {
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, k = 0;
    for (let p = g.ph; p < F - 4; p += g.per, k++) { let bi = 0, bv = 0; for (let d = -4; d <= 4; d++) { const v = at(p + d); if (v > bv) { bv = v; bi = d; } } if (bv > 0.8) { const y = p + bi; sw += bv; sx += bv * k; sy += bv * y; sxx += bv * k * k; sxy += bv * k * y; } }
    const D = sw * sxx - sx * sx; if (D > 1e-6 && k > 12) { const per = (sw * sxy - sx * sy) / D, ph = (sy - per * sx) / sw; if (Math.abs(per / g.per - 1) < 0.002 && Math.abs(ph - g.ph) < 5) { const s = comb(per, ph); if (s >= g.s * 0.97) g = { s, per, ph }; } }
  };
  fit(); fit();
  const nInt = Math.round(fps * 60 / g.per); // tam sayı tempoya çok yakınsa tam sayı kabul et
  if (Math.abs(fps * 60 / g.per - nInt) * dur / nInt < 0.02) { const per = fps * 60 / nInt; const mid = F / 2, k = Math.round((mid - g.ph) / g.per); g.ph = g.ph + k * g.per - k * per; g.per = per; }
  bpm = fps * 60 / g.per;
  const offs = []; for (let s = 0; s + 32 * g.per < F; s += 16 * g.per) { let bv = 0, bd = 0; const p0 = g.ph + Math.round(s / g.per) * g.per; for (let d = -g.per / 2; d < g.per / 2; d += 1) { let v = 0; for (let k = 0; k < 32; k++) v += at(p0 + d + k * g.per); if (v > bv) { bv = v; bd = d; } } if (bv > 12) offs.push(Math.abs(bd) / fps); }
  const steady = offs.length < 3 || median(offs) < 0.028;
  const LAT = 0.028; // pencere gecikmesi; sentetik klikle ölçüldü
  let beats = [];
  if (steady) { let p = g.ph; while (p - g.per > -LAT * fps) p -= g.per; for (; p < F + 40; p += g.per) { const t = p / fps + LAT; if (t >= 0 && t < dur) beats.push(t); } }
  else { // canlı kayıt: dinamik programlamayla vuruş takibi
    const per = g.per, C = new Float32Array(F), B = new Int32Array(F).fill(-1);
    for (let i = 0; i < F; i++) { let bv = 0, bj = -1; for (let j = Math.max(0, Math.round(i - per * 1.6)); j <= i - per * 0.6; j++) { const r = Math.log((i - j) / per), v = C[j] - 90 * r * r; if (v > bv) { bv = v; bj = j; } } C[i] = det[i] + bv; B[i] = bj; }
    let e = F - 1; for (let i = Math.max(0, F - Math.round(per * 1.5)); i < F; i++) if (C[i] > C[e]) e = i;
    const fr = []; for (; e >= 0; e = B[e]) fr.push(e); fr.reverse();
    const sm = fr.map((_, i) => { let s = 0, w = 0; for (let d = -3; d <= 3; d++) if (fr[i + d] !== undefined && fr[i - d] !== undefined) { s += fr[i + d]; w++; } return s / w; });
    let t = sm[0] || 0; const head = []; while (t - per > 0) { t -= per; head.unshift(t); }
    beats = head.concat(sm).map(p => p / fps + LAT).filter(v => v < dur);
  }
  if (beats.length < 8) { beats = []; for (let t = 0; t < dur; t += 0.5) beats.push(t); bpm = 120; }
  // 4) vuruş başına enerji, kroma, bas kök notası
  const x4 = halve(x2), sr4 = SR / 4, x8 = halve(x4), sr8 = SR / 8, nb = beats.length;
  const CN = 4096, cf = makeFFT(CN), cw = new Float64Array(CN); for (let i = 0; i < CN; i++) cw[i] = 0.5 - 0.5 * Math.cos(TAU * i / CN);
  const chroma = [], lowC = [], cr = new Float64Array(CN), ci = new Float64Array(CN), total = new Float64Array(12);
  const pcMap = (sr, lo, hi) => { const m = []; for (let k = 1; k < CN / 2; k++) { const f = k * sr / CN; if (f >= lo && f <= hi) m.push([k, ((Math.round(12 * Math.log2(f / 440) + 69) % 12) + 12) % 12]); } return m; };
  const mHi = pcMap(sr4, 110, 2000), mLo = pcMap(sr8, 60, 330);
  for (let b = 0; b < nb; b++) {
    const bl = beats[b + 1] ? beats[b + 1] - beats[b] : 0.5, s4 = Math.round(beats[b] * sr4), s8 = Math.round((beats[b] + bl * 0.3) * sr8), len8 = Math.round(bl * sr8 * 0.72); // kick kuyruğunu atla
    const c = new Float64Array(12), l = new Float64Array(12);
    for (let i = 0; i < CN; i++) { cr[i] = (x4[s4 + i] || 0) * cw[i]; ci[i] = 0; } cf(cr, ci);
    for (const [k, p] of mHi) c[p] += Math.hypot(cr[k], ci[k]);
    for (let i = 0; i < CN; i++) { cr[i] = i < len8 ? (x8[s8 + i] || 0) * (0.5 - 0.5 * Math.cos(TAU * i / len8)) : 0; ci[i] = 0; } cf(cr, ci);
    for (const [k, p] of mLo) l[p] += Math.hypot(cr[k], ci[k]) / Math.sqrt(k);
    let sc = 1e-9; for (const v of c) sc += v; for (let i = 0; i < 12; i++) { c[i] /= sc; total[i] += c[i] * Math.min(1, sc); }
    let sl = 1e-9; for (const v of l) sl += v; for (let i = 0; i < 12; i++) l[i] /= sl;
    chroma.push(c); lowC.push(l); if ((b & 63) === 0) progress(0.65 + 0.3 * b / nb);
  }
  let key = 0, mode = 1, ks = -9;
  { let mt = 0; for (const v of total) mt += v / 12; for (let m = 0; m < 2; m++) { const pr = m ? MIN : MAJ, mp = pr.reduce((a, b) => a + b) / 12; for (let k = 0; k < 12; k++) { let a = 0, b = 0, c = 0; for (let i = 0; i < 12; i++) { const u = total[(i + k) % 12] - mt, v = pr[i] - mp; a += u * v; b += u * u; c += v * v; } const r = a / Math.sqrt(b * c + 1e-12); if (r > ks) { ks = r; key = k; mode = m; } } } }
  const seg = (arr, t0, t1, fn) => { const a = clamp(Math.floor((t0 - LAT) * fps), 0, F - 1), b = clamp(Math.ceil((t1 - LAT) * fps), a + 1, F); let r = 0; for (let i = a; i < b; i++) r = fn(r, arr[i]); return [r, b - a]; };
  const e = [], lo = [], sn = [], fl = [];
  for (let b = 0; b < nb; b++) { const t0 = beats[b], t1 = beats[b + 1] || t0 + 60 / bpm; const [s, n] = seg(rms, t0, t1, (r, v) => r + v * v); e.push(Math.sqrt(s / n)); { const [q, c] = seg(full, t0, t1, (r, v) => r + v); fl.push(q / c); } lo.push(seg(low, t0 - 0.03, t0 + 0.05, Math.max)[0]); sn.push(seg(snr, t0 - 0.03, t0 + 0.05, Math.max)[0]); }
  const top = [...e].sort((a, b) => b - a)[Math.floor(nb * 0.1)] || 1e-6;
  // enerji = ses yüksekliği + doluluk (parlaklık ve katman sayısı); nakaratı kıtadan ayıran asıl şey ikincisi
  const act = fl.filter((_, i) => e[i] > top * 0.15).sort((a, b) => a - b), f0 = act[Math.floor(act.length * 0.05)] || 0, f1 = act[Math.floor(act.length * 0.92)] || 1;
  const en = e.map((v, i) => { const q = Math.min(1, v / top); return clamp(q * 0.5 + 0.5 * clamp((fl[i] - f0) / Math.max(0.08, f1 - f0), 0, 1.05) * Math.min(1, q * 2), 0, 1.05); });
  // 5) ölçü başı: akor değişimi + kick + (2 ve 4'te trampet)
  const z = a => { const m = a.reduce((x, y) => x + y, 0) / a.length, s = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) || 1; return a.map(v => clamp((v - m) / s, -2.5, 2.5)); };
  const nov = chroma.map((c, b) => { if (!b) return 0; let d = 0; for (let i = 0; i < 12; i++) d += Math.abs(c[i] - chroma[b - 1][i]) + 0.6 * Math.abs(lowC[b][i] - lowC[b - 1][i]); return d; });
  const jump = e.map((v, b) => b > 3 ? Math.max(0, v - (e[b - 1] + e[b - 2] + e[b - 3]) / 3) / top : 0);
  const zn = z(nov), zl = z(lo), zs = z(sn), zj = z(jump), sc = [0, 0, 0, 0], cn = [0, 0, 0, 0];
  for (let b = 0; b < nb; b++) if (e[b] > top * 0.1) { sc[b % 4] += zn[b] + 0.5 * zl[b] - 0.35 * zs[b] + 0.4 * zj[b]; cn[b % 4]++; }
  let down = 0; for (let p = 1; p < 4; p++) if (sc[p] / (cn[p] || 1) > sc[down] / (cn[down] || 1)) down = p;
  // bas kökü: vuruş başına en güçlü alt perde
  const scale = mode ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], inKey = new Set(scale.map(s => (s + key) % 12));
  const low12 = lowC.map(l => Array.from(l, (v, i) => Math.round((inKey.has(i) ? v : v * 0.5) * 100)));
  const PK = 260, peaks = []; for (let i = 0; i < PK; i++) { const a = Math.floor(i * F / PK), b = Math.max(a + 1, Math.floor((i + 1) * F / PK)); let m = 0; for (let j = a; j < b; j++) m = Math.max(m, rms[j]); peaks.push(m); }
  const pm = Math.max(...peaks, 1e-6);
  progress(1);
  return { v: 1, dur: +dur.toFixed(3), bpm: +bpm.toFixed(3), steady, beats: beats.map(t => +t.toFixed(4)), down, key, mode, conf: +ks.toFixed(3), top: +top.toFixed(5), e: en.map(v => +v.toFixed(3)), low12, peaks: peaks.map(v => Math.round(v / pm * 99)) };
}

/* ---------- ton ---------- */
const NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const keyName = (k, m) => NAMES[((k % 12) + 12) % 12] + (m ? ' minör' : ' majör');
function camelot(k, m) { k = ((k % 12) + 12) % 12; const maj = m ? (k + 3) % 12 : k; return { n: ((maj * 7 + 7) % 12) + 1, l: m ? 'A' : 'B' }; }
function keyCost(a, b) { const x = camelot(a.key, a.mode), y = camelot(b.key, b.mode), d = Math.min((x.n - y.n + 12) % 12, (y.n - x.n + 12) % 12); return x.l === y.l ? d : d + 1; }

/* ---------- remix planı ---------- */
const STYLES = {
  orijinal: { name: 'Orijinal', hint: 'Şarkıya dokunmaz, sadece mikse uydurur', drums: null, semi: 0 },
  kulup: { name: 'Kulüp', hint: 'Düz kick, alkış, zıplayan bas', drums: 'kulup', range: [118, 128], bass: 'house', hp: 130, pump: 0.62 },
  darbuka: { name: 'Darbuka house', hint: 'Kulüp ritmi üstüne darbuka ve zil', drums: 'darbuka', range: [116, 126], bass: 'house', hp: 130, pump: 0.5 },
  reggaeton: { name: 'Reggaeton', hint: 'Dembow ritmi, derin 808', drums: 'reggaeton', range: [88, 104], bass: '808', hp: 110, pump: 0.35 },
  trap: { name: 'Trap', hint: 'Yarım tempo trampet, hızlı hat', drums: 'trap', range: [132, 150], bass: '808', hp: 100, pump: 0.3 },
  slowed: { name: 'Slowed + reverb', hint: 'Yavaş, kalın ve yankılı', drums: null, semi: -3, speed: true },
  hizli: { name: 'Speed up', hint: 'Hızlı ve ince', drums: null, semi: 3, speed: true },
};
/* ---------- nakarat nerede? ----------
   En gür yer her zaman nakarat değildir. Nakarat açılır (ses ve doluluk bir anda artar), birkaç kez aynen geri gelir ve tekrarı onun başında başlar.
   Her ölçünün sesi (12 nota, 20 bant) öbür ölçülerle karşılaştırılır. Ölçünün kendisi ve aynısının geldiği iki ölçü birlikte puanlanır. Ağırlıklar sözleri zamanlanmış 34 gerçek şarkıda ve remikslerde ayarlandı.
   Nakaratın başladığı saniyeleri verir, en eminden başlayarak. Tekrarı olmayan ya da çok kısa şarkıda boş döner. */
const YAPI = [0.03, 0.34, 1.61, 0.2, 0.43, -0.62, 0.63, 0.3, 1.94, 1.27], YAPI_ES = [1.61, 0.72, -0.04, 0.06, -0.63, -0.24, 1.14, -0.13, 1.15, 1.51], ESBEN = 1.65;
function yapi(L, R, an) {
  const N0 = L.length, m = new Float32Array(N0); for (let i = 0; i < N0; i++) m[i] = (L[i] + R[i]) * 0.5; const x = halve(halve(m)), sr = SR / 4, N = 2048, fft = makeFFT(N), w = new Float64Array(N), re = new Float64Array(N), im = new Float64Array(N), B = 20, ed = [], pc = new Int8Array(N / 2).fill(-1); for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(TAU * i / N);
  for (let b = 0; b <= B; b++) ed.push(Math.round(60 * Math.pow(5200 / 60, b / B) / (sr / N))); for (let b = 1; b <= B; b++) if (ed[b] <= ed[b - 1]) ed[b] = ed[b - 1] + 1; for (let k = 1; k < N / 2; k++) { const h = k * sr / N; if (h >= 160 && h <= 2200) pc[k] = ((Math.round(12 * Math.log2(h / 440) + 69) % 12) + 12) % 12; }
  const bs = an.beats, nb = bs.length, dn = an.down, n = Math.max(1, Math.floor((nb - 1 - dn) / 4)), C = [], G = []; if (n < 16) return [];
  for (let b = 0; b < nb; b++) {
    const t = bs[b], l = (bs[b + 1] || t + 60 / an.bpm) - t, c = new Float64Array(12), g = new Float64Array(B);
    for (const q of [0.02, 0.35, 0.65]) { const o = Math.round((t + l * q) * sr); for (let i = 0; i < N; i++) { re[i] = (x[o + i] || 0) * w[i]; im[i] = 0; } fft(re, im); for (let k = 1; k < N / 2; k++) { const v = Math.hypot(re[k], im[k]); if (pc[k] >= 0) c[pc[k]] += v; re[k] = v; } for (let j = 0; j < B; j++) { let e = 0; for (let k = ed[j]; k < ed[j + 1]; k++) e += re[k] * re[k]; g[j] += Math.log(1e-4 + Math.sqrt(e / (ed[j + 1] - ed[j]))) / 3; } }
    const u = Math.hypot(...c) + 1e-9; C.push(c.map(v => v / u)); G.push(g);
  }
  const orta = (X, k) => { let a = 0, b = 0; for (const r of X) a += r[k]; a /= nb; for (const r of X) b += (r[k] - a) ** 2; return [a, Math.sqrt(b / nb)]; }; for (let k = 0; k < 12; k++) { const [a] = orta(C, k); for (const r of C) r[k] -= a; } for (let k = 0; k < B; k++) { const [a, d] = orta(G, k); for (const r of G) r[k] = (r[k] - a) / (d + 0.15); }
  const satir = (X, K) => Array.from({ length: n }, (_, b) => { const r = new Float64Array(4 * K); for (let i = 0; i < 4; i++) r.set(X[dn + 4 * b + i], i * K); const u = Math.hypot(...r) + 1e-9; return r.map(v => v / u); }), A = satir(C, 12), Z = satir(G, B), S = Array.from({ length: n }, () => new Float64Array(n)), ic = (p, q) => { let t = 0; for (let i = 0; i < p.length; i++) t += p[i] * q[i]; return t; };
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) S[i][j] = S[j][i] = 0.5 * ic(A[i], A[j]) + 0.5 * ic(Z[i], Z[j]); const Gb = Array.from({ length: n }, (_, b) => Array.from({ length: B }, (_, k) => (G[dn + 4 * b][k] + G[dn + 4 * b + 1][k] + G[dn + 4 * b + 2][k] + G[dn + 4 * b + 3][k]) / 4));
  const E = Array.from({ length: n }, (_, b) => { let t = 0; for (let i = 0; i < 4; i++) t += an.e[dn + 4 * b + i] || 0; return t / 4; }), sir = [...E].sort((p, q) => p - q), e9 = sir[Math.min(n - 1, Math.round(0.9 * (n - 1)))] + 1e-6, or = (a, b) => { a = Math.max(0, a); b = Math.min(n, b); if (b <= a) return 0; let t = 0; for (let i = a; i < b; i++) t += E[i]; return t / (b - a); };
  const iz = [0, 1, 2, 3].map(o => { let t = 0, c = 0; for (let b = o; b < n; b += 4) if (b > 1) { const j = Math.abs(or(b, b + 2) - or(b - 2, b)) + 0.5 * Math.abs(or(b, b + 4) - or(b - 4, b)); t += j * j; c++; } return c ? t / c : 0; }), izm = Math.max(...iz) + 1e-9; // bölümler dört ölçüde bir değişir: şarkı en çok hangi sırada değişiyor
  const F = [], P = [], son = n - 8; for (let b = 0; b < n; b++) {
    if (b < 4 || b > son) { F.push(null); P.push(null); continue; } const H = []; for (let c = 0; c <= son; c++) if (Math.abs(c - b) >= 8) { let f = 0, g = 0, k = 0; for (let i = 0; i < 8; i++) f += S[b + i][c + i] / 8; for (let i = 1; i < 5; i++) if (b >= i && c >= i) { g += S[b - i][c - i]; k++; } H.push([f, k > 1 ? f - g / k : 0, c]); } H.sort((p, q) => q[0] - p[0]);
    const y = (i, k) => H[i] ? H[i][k] : 0; let nov = 0, az = 9; for (let k = 0; k < B; k++) { let p = 0, q = 0; for (let i = 1; i < 5; i++) { p += Gb[b - i][k] / 4; q += Gb[b + i - 1][k] / 4; } nov += Math.abs(p - q) / B; } for (let i = 0; i < 8; i++) az = Math.min(az, E[b + i]);
    F.push([y(0, 0), (y(0, 0) + y(1, 0)) / 2, or(b, b + 8) / e9, (or(b, b + 2) - or(b - 2, b)) / e9, nov, az / e9, (y(0, 1) + y(1, 1)) / 2, Math.max(0, or(b, b + 8) - or(b, b + 4)) / e9, iz[b % 4] / izm * 2 - 1, Math.min(0, E[b] - or(b, b + 16)) / e9]); const e = []; for (const h of H) { if (h[2] >= 4 && e.every(z => Math.abs(z[1] - h[2]) >= 8)) e.push([h[0], h[2]]); if (e.length === 2) break; } P.push(e);
  }
  const ok = F.filter(Boolean); if (ok.length < 8) return []; const z = YAPI.map((_, k) => { let a = 0, b = 0; if (k === 8) return [0, 1]; for (const r of ok) a += r[k] / ok.length; for (const r of ok) b += (r[k] - a) ** 2 / ok.length; return [a, Math.sqrt(b) + 1e-6]; });
  const kirp = v => clamp(v, -3, 3), Y = F.map(r => r && r.map((v, k) => kirp((v - z[k][0]) / z[k][1]))), T = Y.map((r, b) => { if (!r) return -99; const e = P[b].filter(h => Y[h[1]]); let t = 0; for (let k = 0; k < 10; k++) t += YAPI[k] * r[k] + (e.length ? YAPI_ES[k] * e.reduce((a, h) => a + Y[h[1]][k], 0) / e.length : 0); return t + (e.length ? ESBEN * P[b][0][0] : 0); });
  let p = 0; for (let b = 1; b < n; b++) if (T[b] > T[p]) p = b; if (T[p] < -90) return []; const K = [p, ...P[p].map(h => h[1]).sort((a, b) => T[b] - T[a])], e = Math.min(...K.filter(b => T[b] > T[p] - 1.2)); // puanı yakın olanların en erkeni öne: yeni şarkı son nakaratından başlamasın
  return [e, ...K.filter(b => b !== e)].map(b => +bs[dn + 4 * b].toFixed(3));
}
/* Şarkının ızgarasını istenen vuruş katıyla (½, 1, 2) ölçülere çevirir. */
function view(an, f = 1) {
  let bs = an.beats, e = an.e, lw = an.low12, dn = an.down;
  if (f === 2) { const b2 = [], e2 = [], l2 = []; for (let i = 0; i < bs.length; i++) { const n = bs[i + 1] ?? bs[i] + 60 / an.bpm; b2.push(bs[i], (bs[i] + n) / 2); e2.push(e[i], e[i]); l2.push(lw[i], lw[i]); } bs = b2; e = e2; lw = l2; dn = dn * 2 % 4; }
  if (f === 0.5) { const o = dn % 2; bs = bs.filter((_, i) => i % 2 === o); const a = e, l = lw; e = []; lw = []; for (let i = o; i < a.length; i += 2) { e.push((a[i] + (a[i + 1] ?? a[i])) / 2); lw.push(l[i].map((v, k) => v + (l[i + 1] ? l[i + 1][k] : 0))); } dn = (dn - o) / 2 % 4; }
  const n = Math.max(1, Math.floor((bs.length - 1 - dn) / 4)), E = [];
  for (let b = 0; b < n; b++) { let s = 0; for (let i = 0; i < 4; i++) s += e[dn + b * 4 + i] || 0; E.push(s / 4); }
  const mean = (a, b) => { a = Math.max(0, a); b = Math.min(n, b); if (b <= a) return 0; let s = 0; for (let i = a; i < b; i++) s += E[i]; return s / (b - a); };
  const step = n >= 40 ? 8 : 4; let off = 0, bo = -1;
  for (let o = 0; o < 4; o++) { let s = 0, c = 0; for (let b = o; b < n; b += 4) if (b > 1) { const j = Math.abs(mean(b, b + 2) - mean(b - 2, b)) + 0.5 * Math.abs(mean(b, b + 4) - mean(b - 4, b)); s += j * j; c++; } s = c ? s / c : 0; if (s > bo * 1.05) { bo = s; off = o; } }
  let first = 0; while (first < n - 1 && E[first] < 0.12) first++;
  const win = Math.min(16, n); let peak = 0, pv = -9; const cand = [];
  for (let b = off; b + win <= n; b += 4) { const w = mean(b, b + win), s = w + 0.6 * clamp(mean(b, b + 2) - mean(b - 4, b), -0.3, 0.22) - 1.6 * Math.max(0, w - mean(b, b + 4)) + (b < 8 && n > 40 ? -0.25 : 0) - 0.12 * b / n; cand.push([b, w - 1.6 * Math.max(0, w - mean(b, b + 4)) + 0.2 * clamp(mean(b, b + 2) - mean(b - 4, b), -0.3, 0.22)]); if (s > pv) { pv = s; peak = b; } }
  let peak2 = peak, p2 = -9; for (const [b, s] of cand) if (Math.abs(b - peak) >= 16 && s > p2) { p2 = s; peak2 = b; } if (p2 < mean(peak, peak + win) - 0.2) peak2 = peak; const gp = [peak, peak2], dG = mean(peak, peak + 8); // en gür yer: ses düzeyi buna göre ayarlanır
  if (an.nk && an.nk.length) { const ol = t => { let i = 0; while (i < bs.length - 1 && bs[i + 1] <= t + 0.06) i++; return clamp(Math.round((i - dn) / 4), 0, n - 1); }, K = an.nk.map(ol).filter(b => b + 4 <= n); if (K.length) { peak = K[0]; peak2 = K.find(b => Math.abs(b - peak) >= 8) ?? peak; } } // nakaratın gerçek yeri ölçüldüyse o geçerli
  off = peak % step; // nakaratın girdiği yer cümle ızgarasını belirler
  let brk = peak, bl = 9; for (let b = off; b + 8 <= n; b += step) if (b >= first + 4 && b + 8 <= n - 2) { const m = mean(b, b + 8); if (m > 0.03 && m < bl) { bl = m; brk = b; } }
  return { bs, dn, n, E, mean, off, step, first, peak, peak2, gp, dG, brk, e, lw };
}
function fold(bpm, lo, hi) {
  let best = null; for (const f of [1, 0.5, 2]) { const b = bpm * f, t = clamp(b, lo, hi), c = Math.abs(Math.log2(t / b)) + (f === 1 ? 0 : 0.04); if (!best || c < best.c) best = { c, f, b, t }; }
  const r = clamp(best.t / best.b, 0.84, 1.19); return { f: best.f, bpm: best.b * r };
}
function target(an, style) {
  const st = STYLES[style]; if (st.range) return fold(an.bpm, ...st.range);
  return { f: 1, bpm: st.speed ? an.bpm * Math.pow(2, st.semi / 12) : an.bpm };
}
/* Blok listesi: {k: tür, bars, s: kaynak ölçü} */
function blocks(v, style, length, startDrop) {
  const st = STYLES[style], P = v.peak, n = v.n, out = [], push = (k, bars, s, x) => out.push({ k, bars, s: Math.max(0, Math.min(n - 1, s)), ...x });
  if (!st.drums) {
    let a, len; const al = b => Math.max(v.first, b);
    if (length === 'tam') { a = startDrop ? P : v.first; len = n - a; }
    else { len = length === 'kisa' ? 32 : 64; a = startDrop ? P : al(P - (length === 'kisa' ? 8 : 24)); if (a + len > n) a = startDrop ? a : al(n - len); len = Math.min(len, n - a); }
    len = Math.max(4, len - len % 4); const hiE = v.mean(P, P + 8), cut = length === 'tam' ? 0.2 : 0.55; while (len > 16 && v.mean(a + len - 4, a + len) < hiE * cut) len -= 4; // ölü yerde bitirme
    push('plain', len, a); return out;
  }
  if (length === 'tam' && !startDrop) {
    push('intro', 8, Math.max(v.first, v.off)); let b = v.off + 0; while (b < v.first) b += 8;
    for (; b + 4 <= n; b += 8) { const m = v.mean(b, b + 8), nx = v.mean(b + 8, b + 16), len = Math.min(8, n - b); const pk = v.mean(P, P + 16), k = m > pk * 0.92 ? 'drop' : m > pk * 0.55 ? 'groove' : 'break'; if (nx > pk * 0.92 && nx > m + 0.1 && len === 8) { push(k === 'drop' ? 'groove' : k, 4, b); push('build', 4, b + 4); } else push(k, len - len % 4, b); }
    push('outro', 8, Math.max(0, n - 8)); return out;
  }
  const lead = (bars, back) => P - back >= v.first ? P - back : Math.max(v.first, P + 16 + bars <= n ? P + 16 : P);
  if (length === 'kisa') { if (!startDrop) { push('intro', 8, lead(8, 12)); push('build', 4, P >= 4 ? P - 4 : P); } push('drop', 16, P); push('outro', 8, Math.min(P + 16, n - 8)); return out; }
  if (!startDrop) { push('intro', 8, lead(8, 32)); push('groove', 16, lead(16, 24)); push('build', 8, P >= 8 ? P - 8 : P); }
  push('drop', 16, P); push('break', 8, v.brk); push('build', 4, P >= 4 ? P - 4 : P, { chop: 1, to: v.peak2 }); push('drop', 16, v.peak2, { hot: 1 }); push('outro', 8, Math.min(v.peak2 + 16, Math.max(0, n - 8)));
  return out;
}
/* opts: {style, length, prevBpm, overlap (ölçü), startDrop, semi, seed} */
function plan(an, opts) {
  const style = opts.style || 'orijinal', st = STYLES[style], t = target(an, style), v = view(an, t.f);
  const bl = blocks(v, style, opts.length || 'normal', !!opts.startDrop); let bars = 0; for (const b of bl) { b.at = bars; bars += b.bars; }
  const nBeats = bars * 4, hold = (opts.overlap || 0) * 4, ramp = 32, b0 = opts.prevBpm && hold ? opts.prevBpm : t.bpm, T = [0];
  for (let i = 0; i < nBeats; i++) { const p = i < hold ? 0 : clamp((i - hold + 1) / ramp, 0, 1); T.push(T[i] + 60 / lerp(b0, t.bpm, p)); }
  const semi = (st.semi || 0) + (opts.semi || 0);
  return { style, f: t.f, blocks: bl, bars, T, dur: T[nBeats], bpm0: b0, bpm: t.bpm, endBpm: nBeats > hold + ramp ? t.bpm : lerp(b0, t.bpm, clamp((nBeats - hold) / ramp, 0, 1)), semi, key: ((an.key + semi) % 12 + 12) % 12, mode: an.mode, seed: opts.seed || 1 };
}
const tAt = (T, beat) => { const i = clamp(Math.floor(beat), 0, T.length - 2); return T[i] + (T[i + 1] - T[i]) * (beat - i); };
function beatAt(T, t) { let a = 0, b = T.length - 1; if (t <= 0) return 0; if (t >= T[b]) return b; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; } return a + (t - T[a]) / (T[b] - T[a]); }

/* ---------- WSOLA: perdeyi bozmadan tempo değiştirir ---------- */
/* cap: [çıkış, kaynak] örnek çiftleri. Vuruşun geldiği karelerde kayma en çok 2 ms, yoksa iki şarkının davulu üst üste binmez. */
const pencere = () => wsola.w || (wsola.w = Float32Array.from({ length: 2048 }, (_, i) => 0.5 - 0.5 * Math.cos(TAU * i / 2048)));
function wsola(L, R, inPos, len, oL, oR, o0, xf, cap = [], yol = null) {
  const N = 2048, H = 1024, SE = 620, TOL = 260, hann = pencere();
  const tl = new Float32Array(len), tr = new Float32Array(len), nIn = L.length; let prev = null;
  const at = i => i >= 0 && i < nIn ? L[i] + R[i] : 0; let ci = 0, son = -1;
  for (let k = 0; (k - 1) * H < len; k++) {
    const o = (k - 1) * H, ideal = Math.round(inPos(o + H) - H); let pos = ideal;
    while (ci < cap.length && cap[ci][0] < o - 1400) ci++; const c0 = cap[ci], vur = c0 && c0[0] < o + N; // bu kare bir vuruşu taşıyor
    if (prev !== null) {
      const nat = prev + H;
      if (vur && son === ci) pos = nat;
      else if (vur) { const h = Math.round(c0[1] + o - c0[0]); son = ci; pos = h; if (Math.abs(nat - h) <= 30) pos = nat; else { let bs = -1e9; for (let d = -110; d <= 110; d += 2) { const p = h + d; let c = 0, e = 1e-9; for (let i = 0; i < H; i += 4) { const a = at(nat + i), b = at(p + i); c += a * b; e += b * b; } const s = c / Math.sqrt(e) * (1 - 0.1 * Math.abs(d) / 110); if (s > bs) { bs = s; pos = p; } } } }
      else if (Math.abs(nat - ideal) <= TOL) pos = nat;
      else {
        let bs = -1e9, bp = ideal;
        const score = (p, st) => { let c = 0, e = 1e-9; for (let i = 0; i < H; i += st) { const a = at(nat + i), b = at(p + i); c += a * b; e += b * b; } return c / Math.sqrt(e) * (1 - 0.12 * Math.abs(p - ideal) / SE); };
        for (let d = -SE; d <= SE; d += 10) { const s = score(ideal + d, 8); if (s > bs) { bs = s; bp = ideal + d; } }
        const c = bp; bs = -1e9; for (let d = -9; d <= 9; d += 1) { const s = score(c + d, 6); if (s > bs) { bs = s; bp = c + d; } }
        pos = bp;
      }
    }
    const a = Math.max(0, -o, -pos), b = Math.min(N, len - o, nIn - pos);
    for (let i = a; i < b; i++) { const w = hann[i]; tl[o + i] += L[pos + i] * w; tr[o + i] += R[pos + i] * w; }
    prev = pos; if (yol) yol.push(pos);
  }
  const n = Math.min(len, oL.length - o0);
  for (let i = 0; i < n; i++) { const g = i < xf ? i / xf : i > len - xf ? (len - i) / xf : 1; if (o0 + i >= 0) { oL[o0 + i] += tl[i] * g; oR[o0 + i] += tr[i] * g; } }
}
/* Bu yerde davul var mı: hemen sonrasındaki enerji, hemen öncesinin kaç katı (kalın ve tiz ayrı bakılır) */
function darbe(L, R, k) { const g = (a, b) => { let s = 1e-7, d = 1e-7; for (let i = Math.max(1, a); i < b && i < L.length; i += 2) { const x = L[i] + R[i], y = x - L[i - 1] - R[i - 1]; s += x * x; d += y * y; } return [s / (b - a), d / (b - a)]; }, o = g(k - 1700, k - 200), n = g(k, k + 1500); return Math.max(n[0] / o[0], n[1] / o[1]); }
/* runs: [{o: çıkış vuruşu, n: vuruş sayısı, s: kaynak vuruşu}] */
function warp(L, R, v, T, runs, semi, iz = null) {
  const pf = Math.pow(2, semi / 12), D = T[T.length - 1], outN = Math.round(D * SR), midN = Math.round(D * pf * SR) + 8, xf = 280;
  const mL = new Float32Array(midN), mR = new Float32Array(midN), src = b => { const i = clamp(Math.floor(b), 0, v.bs.length - 2); return v.bs[i] + (v.bs[i + 1] - v.bs[i]) * (b - i); };
  for (const r of runs) {
    const t0 = tAt(T, r.o), t1 = r.o + r.n >= T.length - 1 ? D : tAt(T, r.o + r.n), a = Math.round(t0 * pf * SR) - (r.o > 0 ? xf / 2 : 0), b = Math.round(t1 * pf * SR) + xf / 2;
    const cap = []; for (let q = 0; q <= r.n; q += 0.5) { const k = src(v.dn + r.s + q) * SR; if (darbe(L, R, k | 0) > (q % 1 ? 1.7 : 1.3)) cap.push([tAt(T, r.o + q) * pf * SR - a, k]); }
    wsola(L, R, m => { const ob = beatRaw(T, (a + m) / SR / pf); return src(v.dn + r.s + ob - r.o) * SR; }, b - a, mL, mR, a, xf, cap, iz && (iz.push({ a, len: b - a, pos: [] }), iz[iz.length - 1].pos));
  }
  return tonla([mL, mR], outN, semi);
}
function tonla(m, outN, semi) {
  if (semi === 0) return m.map(x => Float32Array.from(x.subarray(0, outN)));
  const pf = Math.pow(2, semi / 12), o = m.map(() => new Float32Array(outN)); m.forEach((m, c) => { const d = o[c]; for (let i = 0; i < outN; i++) { const p = i * pf, j = p | 0, f = p - j, y0 = m[j - 1] || 0, y1 = m[j] || 0, y2 = m[j + 1] || 0, y3 = m[j + 2] || 0; d[i] = y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0))); } });
  return o;
}
/* Şarkının bir parçası (0 söz, 1 davul, 2 bas), hazır mikse örneği örneğine oturur: aynı kesim yolu, aynı ton, aynı seviye.
   Bu yüzden dört parça açıkken duyulan şey şarkının kendisidir. m: {n, T, p: [Uint8Array 3 x 1024 x T, zamanda farklı]} */
const PN = 4096; let pf_;
function parcaKare(kareler, T, s, kare) { // her kare için 1024 maske
  const o = new Uint8Array(kare * 1024); kareler.forEach((u, i) => { for (let f = 0; f < 1024; f++) { let v = 0; const b = (s * 1024 + f) * T; for (let t = 0; t < T; t++) { v = (v + u[b + t]) & 15; const k = i * T + t; if (k < kare) o[k * 1024 + f] = v; } } }); return o;
}
function parca(L, R, m, s, yol, tek) {
  if (!pf_) {
    const tr = new Uint16Array(PN); for (let i = 0; i < PN; i++) { let r = 0; for (let b = 0; b < 12; b++) r |= (i >> b & 1) << (11 - b); tr[i] = r; }
    const ks = []; for (let h = 4; h < PN; h *= 4) { const q = new Float64Array(6 * h); for (let j = 0; j < h; j++) for (let m = 1; m < 4; m++) { const a = -TAU * m * j / (4 * h); q[6 * j + 2 * m - 2] = Math.cos(a); q[6 * j + 2 * m - 1] = Math.sin(a); } ks.push(q); }
    pf_ = { tr, ks, w: Float64Array.from({ length: PN }, (_, i) => 0.5 - 0.5 * Math.cos(TAU * i / PN)), a: new Float64Array(PN), b: new Float64Array(PN), c: new Float64Array(PN), d: new Float64Array(PN) };
  }
  /* Dörderli adımlarla giden dönüşüm: ikişerli olandan belirgin hızlıdır, sonuç aynıdır. */
  const { tr, ks, w, a, b, c, d } = pf_, fft = (re, im) => {
    for (let i = 0; i < PN; i += 4) { const a = re[i], b = im[i], c = re[i + 1], d = im[i + 1], e = re[i + 2], f = im[i + 2], g = re[i + 3], k = im[i + 3], p = a + c, q = b + d, r = a - c, t = b - d, u = e + g, v = f + k, x = e - g, y = f - k; re[i] = p + u; im[i] = q + v; re[i + 2] = p - u; im[i + 2] = q - v; re[i + 1] = r + y; im[i + 1] = t - x; re[i + 3] = r - y; im[i + 3] = t + x; }
    for (let z = 0, h = 4; h < PN; h *= 4, z++) { const W = ks[z], h2 = 2 * h, h3 = 3 * h; for (let i = 0; i < PN; i += 4 * h) for (let j = 0, o = 0; j < h; j++, o += 6) {
      const i0 = i + j, i1 = i0 + h, i2 = i0 + h2, i3 = i0 + h3, x2 = re[i2], y2 = im[i2], x1 = re[i1], y1 = im[i1], x3 = re[i3], y3 = im[i3], er = x2 * W[o] - y2 * W[o + 1], ei = x2 * W[o + 1] + y2 * W[o], cr = x1 * W[o + 2] - y1 * W[o + 3], ci = x1 * W[o + 3] + y1 * W[o + 2], gr = x3 * W[o + 4] - y3 * W[o + 5], gi = x3 * W[o + 5] + y3 * W[o + 4];
      const ar = re[i0], ai = im[i0], p = ar + cr, q = ai + ci, r = ar - cr, t = ai - ci, u = er + gr, v = ei + gi, x = er - gr, y = ei - gi; re[i0] = p + u; im[i0] = q + v; re[i2] = p - u; im[i2] = q - v; re[i1] = r + y; im[i1] = t - x; re[i3] = r - y; im[i3] = t + x;
    } }
  };
  const n = L.length, kare = Math.floor((n + 5120) / 1024) + 1, M = parcaKare(m.p, m.T, s, kare), x = [new Float32Array(n), new Float32Array(n)];
  for (let t = 0; t < kare; t++) {
    const o = t * 1024 - PN, k = t * 1024; let top = 0, u = 0; for (let f = 0; f < 1024; f++) { const v = M[k + f]; top += v; if (f > 743) u += v; } if (!top) continue; u /= 280 * 15;
    for (let i = 0; i < PN; i++) { const q = o + i, j = tr[i], v = q >= 0 && q < n ? w[i] : 0; a[j] = v ? L[q] * v : 0; b[j] = v ? R[q] * v : 0; } fft(a, b);
    for (let i = 0; i < PN; i++) { const f = i <= 2048 ? i : PN - i, g = f < 1024 ? M[k + f] / 15 : u, j = tr[i]; c[j] = a[i] * g; d[j] = -b[i] * g; } fft(c, d);
    const e = Math.min(PN, n - o); for (let i = Math.max(0, -o); i < e; i++) { const v = w[i] / (1.5 * PN); x[0][o + i] += c[i] * v; x[1][o + i] -= d[i] * v; }
  }
  if (tek) { for (let i = 0; i < n; i++) x[0][i] = (x[0][i] + x[1][i]) / 2; x.length = 1; }
  const N = 2048, H = 1024, hn = pencere(), y = x.map(() => new Float32Array(yol.midN));
  for (const r of yol.iz) { const g = x.map(() => new Float32Array(r.len)); r.pos.forEach((pos, k) => { const o = (k - 1) * H, i0 = Math.max(0, -o, -pos), i1 = Math.min(N, r.len - o, n - pos); for (let c = 0; c < x.length; c++) for (let i = i0; i < i1; i++) g[c][o + i] += x[c][pos + i] * hn[i]; }); const e = Math.min(r.len, yol.midN - r.a); for (let c = 0; c < x.length; c++) for (let i = 0; i < e; i++) if (r.a + i >= 0) y[c][r.a + i] += g[c][i] * (i < 280 ? i / 280 : i > r.len - 280 ? (r.len - i) / 280 : 1); }
  const z = tonla(y, yol.outN, yol.semi); for (const q of z) { for (let j = 0; j < q.length; j++) { const B = j >> 5, f = (j & 31) / 32; q[j] *= yol.g0 * (yol.sm[B] + (yol.sm[B + 1] - yol.sm[B]) * f); } const e = Math.min(q.length, 400); for (let i = 0; i < e; i++) q[q.length - 1 - i] *= i / e; } return z;
}
let brI = 0;
function beatRaw(T, t) { const n = T.length - 1; if (t < 0) return t / (T[1] - T[0]); if (brI >= n || T[brI] > t) brI = 0; while (brI < n - 1 && T[brI + 1] <= t) brI++; return brI + (t - T[brI]) / (T[brI + 1] - T[brI]); }
function toRuns(p, v) {
  const runs = [], n = v.n * 4;
  for (const b of p.blocks) {
    const o = b.at * 4, len = b.bars * 4, s = b.s * 4;
    if (b.chop) { // geçişten önce nakaratın ilk vuruşunu kısalta kısalta tekrarla
      const h = len - 8, tg = b.to * 4; runs.push({ o, n: h, s }); let q = h; for (const [c, l] of [[4, 1], [4, 0.5], [8, 0.25]]) for (let i = 0; i < c && q < len; i++, q += l) runs.push({ o: o + q, n: l, s: tg }); continue;
    }
    let q = 0, sb = s; while (q < len) { if (sb >= n) sb = Math.min(v.peak * 4, Math.max(0, n - 16)); const m = Math.min(len - q, n - sb); runs.push({ o: o + q, n: m, s: sb }); q += m; sb += m; }
  }
  const out = []; for (const r of runs) { const l = out[out.length - 1]; if (l && l.o + l.n === r.o && Math.abs(l.s + l.n - r.s) < 1e-6) l.n += r.n; else out.push({ ...r }); } return out;
}

/* ---------- yankı ve sınırlayıcı ---------- */
function reverb(L, R, wetFn, decay = 0.84, hp = 220) {
  const n = L.length, comb = [1557, 1617, 1491, 1422, 1277, 1356], ap = [556, 441];
  for (let c = 0; c < 2; c++) {
    const x = c ? R : L, sp = c ? 23 : 0, w = new Float32Array(n), inn = Float32Array.from(x); svf(inn, 'hp', hp);
    for (const d0 of comb) { const d = Math.round((d0 + sp) * 1.35), b = new Float32Array(d); let j = 0, lp = 0; for (let i = 0; i < n; i++) { const y = b[j]; lp = y * 0.72 + lp * 0.28; b[j] = inn[i] * 0.12 + lp * decay; w[i] += y; if (++j === d) j = 0; } }
    for (const d0 of ap) { const d = d0 + sp, b = new Float32Array(d); let j = 0; for (let i = 0; i < n; i++) { const y = b[j], v = w[i]; w[i] = y - v; b[j] = v + y * 0.5; if (++j === d) j = 0; } }
    for (let i = 0; i < n; i++) x[i] += w[i] * wetFn(i);
  }
}
function limit(L, R, ceil = 0.93) {
  const B = 32, n = Math.ceil(L.length / B), g = new Float32Array(n + 1).fill(1), W = 6;
  for (let b = 0; b < n; b++) { let m = 0; for (let i = b * B, e = Math.min(L.length, i + B); i < e; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > m) m = a; } g[b] = m > ceil ? ceil / m : 1; }
  const mn = new Float32Array(n + 1).fill(1); for (let b = 0; b < n; b++) { let m = 1; for (let k = -W; k <= W; k++) if (g[b + k] < m) m = g[b + k]; mn[b] = m; }
  let c = 1; for (let b = 0; b < n; b++) { c = Math.min(mn[b], c + (1 - c) * 0.012); mn[b] = c; }
  const sm = new Float32Array(n + 1).fill(1); for (let b = 0; b < n; b++) { let s = 0, k0 = 0; for (let k = -3; k <= 3; k++) { s += mn[clamp(b + k, 0, n - 1)]; k0++; } sm[b] = s / k0; } sm[n] = sm[n - 1];
  for (let b = 0; b < n; b++) for (let i = 0; i < B; i++) { const j = b * B + i; if (j >= L.length) break; const k = lerp(sm[b], sm[b + 1], i / B); L[j] = clamp(L[j] * k, -0.98, 0.98); R[j] = clamp(R[j] * k, -0.98, 0.98); }
  return sm;
}

/* ---------- davul desenleri: [adım(1/16), ses, seviye, pan] ---------- */
const PAT = {
  kulup(lv, bar, hot, r) { const o = []; for (let i = 0; i < 4; i++) o.push([i * 4, 'kick', 0.8, 0]); if (lv > 1) o.push([4, 'clap', 0.42, 0], [12, 'clap', 0.42, 0]); if (lv > 1 || bar >= 4) for (const s of [2, 6, 10, 14]) o.push([s, 'ohat', lv > 2 ? 0.2 : 0.13, 0.1]); for (let s = 0; s < 16; s++) o.push([s, 'shaker', (s % 4 === 2 ? 0.12 : 0.065) * (lv > 1 ? 1 : 0.7), -0.25]); if (lv > 2) for (const s of [3, 6, 11, 14]) o.push([s, 'rim', 0.1, 0.35]); if (hot) for (const s of [0, 4, 8, 12]) o.push([s, 'hat', 0.16, 0]); return o; },
  darbuka(lv, bar, hot, r) { const o = []; for (let i = 0; i < 4; i++) o.push([i * 4, 'kick', 0.74, 0]); const m = lv > 1 ? 1 : 0.65; o.push([0, 'dum', 0.36 * m, -0.1], [2, 'tek', 0.3 * m, 0.2], [6, 'tek', 0.3 * m, 0.2], [8, 'dum', 0.36 * m, -0.1], [12, 'tek', 0.33 * m, 0.2]); for (const s of [3, 5, 10, 11, 14, 15]) o.push([s, 'ka', (0.1 + r() * 0.06) * m, 0.3]); if (bar % 2 && lv > 1) o.push([13, 'tek', 0.18, 0.2], [14, 'tek', 0.22, 0.2]); if (lv > 1) { o.push([4, 'clap', 0.26, 0], [12, 'clap', 0.26, 0]); for (const s of [2, 6, 10, 14]) o.push([s, 'ohat', 0.12, 0]); } if (lv > 2) o.push([0, 'zil', 0.05, -0.4], [6, 'zil', 0.04, 0.4], [12, 'zil', 0.05, -0.4]); return o; },
  reggaeton(lv, bar, hot, r) { const o = []; for (let i = 0; i < 4; i++) o.push([i * 4, 'kick', i % 2 ? 0.6 : 0.78, 0]); for (const s of [3, 6, 11, 14]) o.push([s, lv > 1 ? 'snare' : 'rim', lv > 1 ? 0.34 : 0.2, 0]); if (lv > 1) for (let s = 0; s < 16; s += 2) o.push([s, 'hat', s % 4 ? 0.13 : 0.08, 0.15]); if (hot) for (const s of [3, 6, 11, 14]) o.push([s, 'clap', 0.2, 0]); for (let s = 1; s < 16; s += 2) o.push([s, 'shaker', 0.06, -0.3]); return o; },
  trap(lv, bar, hot, r) { const o = [[0, 'kick', 0.8, 0]]; if (lv > 1) o.push([bar % 2 ? 10 : 7, 'kick', 0.62, 0], [8, 'snare', 0.42, 0], [8, 'clap', 0.34, 0]); else o.push([8, 'clap', 0.26, 0]); for (let s = 0; s < 16; s += 2) o.push([s, 'hat', 0.15, 0.1]); if (lv > 1) { const at = [6, 12, 14][Math.floor(r() * 3)], k = r() < 0.5 ? 3 : 4; for (let i = 0; i < k; i++) o.push([at + i * 2 / k, 'hat', 0.1 + 0.03 * i, 0.3 - i * 0.15]); } if (bar % 4 === 3 && lv > 1) o.push([14, 'ohat', 0.15, 0]); return o; },
};
const BASS = { house: [[2, 1.6], [6, 1.6], [10, 1.6], [14, 1.4]], house2: [[2, 1], [3, 0.9], [6, 1.6], [10, 1], [11, 0.9], [14, 1.4]], '808': [[0, 6], [6, 4], [10, 5]], trap: [[0, 7], [7, 3], [10, 6]] };

/* ---------- parça kur ---------- */
function render(L, R, an, p, progress = () => {}) {
  const v = view(an, p.f), st = STYLES[p.style], T = p.T; brI = 0;
  const iz = p.style === 'orijinal' ? [] : null; let [oL, oR] = warp(L, R, v, T, toRuns(p, v), p.semi, iz); progress(0.5);
  const n = oL.length, g0 = (st.drums ? 0.2 : 0.27) / Math.max(0.02, an.top); for (let i = 0; i < n; i++) { oL[i] *= g0; oR[i] *= g0; }
  const blockAt = s => { const bar = beatRaw(T, s / SR) / 4; let b = p.blocks[0]; for (const x of p.blocks) if (bar >= x.at) b = x; return [b, clamp((bar - b.at) / b.bars, 0, 1)]; };
  if (st.drums) {
    const K = kit(), r = rng(p.seed * 7919 + 13), hp = st.hp, dL = new Float32Array(n), dR = new Float32Array(n);
    const HP = s => { const [b, q] = blockAt(s); return b.k === 'break' ? 40 : b.k === 'build' ? hp * Math.pow(620 / hp, q) : hp; };
    const LP = s => { const [b, q] = blockAt(s); return b.k === 'intro' ? 420 * Math.pow(30, q) : b.k === 'outro' ? 16000 * Math.pow(0.05, q) : b.k === 'break' ? 2600 * Math.pow(7, Math.min(1, q * 1.4)) : 20000; };
    for (const c of [oL, oR]) { brI = 0; svf(c, 'hp', HP); brI = 0; svf(c, 'hp', HP); brI = 0; svf(c, 'lp', LP); }
    if (p.blocks.some(b => b.k === 'break' || b.k === 'build')) { let cache = 0; brI = 0; reverb(oL, oR, i => { if ((i & 255) === 0) { if (i === 0) brI = 0; const [b, q] = blockAt(i); cache = b.k === 'break' ? 0.5 : b.k === 'build' ? 0.15 + 0.35 * q : 0.06; } return cache; }); }
    progress(0.7);
    // her bölümün şarkı seviyesini hedefe çek: break kaybolmasın, drop'ta şarkı davulun altında kalmasın
    const TG = { intro: 0.13, groove: 0.17, build: 0.19, drop: 0.23, break: 0.17, outro: 0.13 }, lvl = p.blocks.map(b => { const a = Math.round(T[b.at * 4] * SR), e = Math.min(n, Math.round(T[(b.at + b.bars) * 4] * SR)); let q = 0; for (let i = a; i < e; i += 3) q += oL[i] * oL[i] + oR[i] * oR[i]; return clamp(TG[b.k] / Math.sqrt(q * 3 / 2 / Math.max(1, e - a) + 1e-9), 0.5, 5); });
    p.blocks.forEach((b, bi) => { const a = Math.round(T[b.at * 4] * SR), e = bi === p.blocks.length - 1 ? n : Math.round(T[(b.at + b.bars) * 4] * SR), g1 = lvl[bi], g00 = bi ? lvl[bi - 1] : g1, x = 0.03 * SR; for (let i = a; i < e; i++) { const g = i - a < x ? lerp(g00, g1, (i - a) / x) : g1; oL[i] *= g; oR[i] *= g; } });
    // bas perdeleri: ölçü yarısı başına kaynak şarkının alt sesinden
    const roots = [], conf = []; const rootAt = (b, bar, half) => { const sb = v.dn + (b.s + bar) * 4 + half * 2, a = new Array(12).fill(0); for (let i = 0; i < 2; i++) (v.lw[sb + i] || []).forEach((x, k) => a[k] += x); const pc = a.indexOf(Math.max(...a)), s = a.reduce((x, y) => x + y, 0) || 1; return [pc, a[pc] / s]; };
    for (const b of p.blocks) for (let i = 0; i < b.bars; i++) for (const h of [0, 1]) conf.push(rootAt(b, i, h)[1]);
    const synthBass = median(conf) > 0.34, notes = {}, note = (pc, len, kind) => { let m = 24 + ((pc + p.semi) % 12 + 12) % 12; if (m < 28) m += 12; const key = m + '/' + len.toFixed(2) + kind; return notes[key] || (notes[key] = bassNote(m, len, kind)); };
    const pump = new Float32Array(n).fill(1), duck = (t, len, d) => { const a = Math.round(t * SR), m = Math.round(len * SR); for (let i = 0; i < m && a + i < n; i++) { const q = i / m; pump[a + i] = Math.min(pump[a + i], 1 - d * (1 - q * q * (3 - 2 * q))); } };
    for (const b of p.blocks) {
      const lv = { intro: 1, groove: 2, drop: 3, outro: 1 }[b.k] || 0, t0 = T[b.at * 4], t1 = T[(b.at + b.bars) * 4];
      if (b.k === 'drop') { add(dL, dR, K.crash, t0, 0.24, 0); add(dL, dR, K.impact, t0, 0.42, 0); }
      if (b.k === 'groove') add(dL, dR, K.crash, t0, 0.14, 0.2);
      if (b.k === 'break') { const e = Math.min(t1 - t0, 4); add(dL, dR, S.riser(e), t1 - e, 0.09); add(dL, dR, K.crash, t0, 0.12, 0); }
      if (b.k === 'build') { add(dL, dR, S.riser(t1 - t0), t0, 0.2); const beats = b.bars * 4; for (let q = 0; q < beats - 1;) { const f = q / beats; add(dL, dR, K.snare, T[b.at * 4] + (tAt(T, b.at * 4 + q) - T[b.at * 4]), 0.1 + 0.24 * f * f, 0); if (q % 1 === 0 && f < 0.5) { add(dL, dR, K.kick, tAt(T, b.at * 4 + q), 0.62); duck(tAt(T, b.at * 4 + q), 0.3, st.pump * 0.7); } q += f < 0.5 ? 1 : f < 0.75 ? 0.5 : 0.25; } }
      if (!lv) continue;
      for (let bar = 0; bar < b.bars; bar++) {
        const base = (b.at + bar) * 4, fill = bar % 8 === 7 && b.k !== 'intro', beat = T[base + 1] - T[base];
        for (const [s, name, g, pan] of PAT[st.drums](lv, bar, b.hot, r)) { if (fill && s >= 12 && name === 'kick') continue; const t = tAt(T, base + s / 4); add(dL, dR, K[name], t, g * (0.94 + r() * 0.12), pan); if (name === 'kick') duck(t, beat * (st.drums === 'trap' ? 0.6 : 0.8), st.pump * (lv > 1 ? 1 : 0.6)); }
        if (fill) for (const [s, g] of [[12, 0.2], [13, 0.22], [14, 0.27], [15, 0.32]]) add(dL, dR, st.drums === 'darbuka' ? K.tek : K.snare, tAt(T, base + s / 4), g, 0);
        if (synthBass && (lv === 3 || b.k === 'groove' && bar >= b.bars / 2)) { const kind = st.bass, pt = st.drums === 'trap' ? BASS.trap : kind === '808' ? BASS['808'] : b.hot ? BASS.house2 : BASS.house; for (const [s, l] of pt) { const [pc] = rootAt(b, bar, s >= 8 ? 1 : 0); add(dL, dR, note(pc, beat * l / 4 + 0.01, kind), tAt(T, base + s / 4), kind === '808' ? 0.44 : 0.34, 0); } }
        else if (!synthBass) { /* kök belirsiz: şarkının kendi bası kalsın diye aşağıda düşük bant geri eklenir */ }
      }
    }
    if (!synthBass) { // orijinal bası geri getir
      brI = 0; const w = warp(L, R, v, T, toRuns(p, v), p.semi); for (const c of w) { svf(c, 'lp', hp); svf(c, 'lp', hp * 1.4); } let g = 0; brI = 0;
      for (let i = 0; i < n; i++) { if ((i & 255) === 0) { const [b] = blockAt(i); g = b.k === 'drop' || b.k === 'groove' ? g0 * 0.9 : 0; } oL[i] += w[0][i] * g; oR[i] += w[1][i] * g; }
    }
    const DG = 0.72;
    for (let i = 0; i < n; i++) { oL[i] = oL[i] * pump[i] + dL[i] * DG; oR[i] = oR[i] * pump[i] + dR[i] * DG; }
  } else if (p.style === 'slowed') { for (const c of [oL, oR]) svf(c, 'lp', 9000); reverb(oL, oR, () => 0.55, 0.9, 160); for (let i = 0; i < n; i++) { oL[i] *= 0.92; oR[i] *= 0.92; } }
  else if (p.style === 'hizli') { for (const c of [oL, oR]) { const h = Float32Array.from(c); svf(h, 'hp', 5000); for (let i = 0; i < n; i++) c[i] += h[i] * 0.35; } }
  progress(0.9);
  const sm = limit(oL, oR); const e = Math.min(n, 400); for (let i = 0; i < e; i++) { oL[n - 1 - i] *= i / e; oR[n - 1 - i] *= i / e; }
  // çizim için tepe değerler: 80/sn, düşük ve yüksek bant
  const pps = 80, hopP = SR / pps, m = Math.floor(n / hopP), lo = new Uint8Array(m), hi = new Uint8Array(m); let y = 0; const k = 1 - Math.exp(-TAU * 180 / SR);
  for (let i = 0; i < m; i++) { let a = 0, b = 0; for (let j = Math.floor(i * hopP), q = Math.floor((i + 1) * hopP); j < q; j++) { const x = (oL[j] + oR[j]) * 0.5; y += k * (x - y); a = Math.max(a, Math.abs(y)); b = Math.max(b, Math.abs(x - y)); } lo[i] = Math.min(255, a * 300); hi[i] = Math.min(255, b * 300); }
  progress(1); return { L: oL, R: oR, lo, hi, pps, yol: iz && { iz: iz.map(r => ({ ...r, pos: Int32Array.from(r.pos) })), midN: Math.round(T[T.length - 1] * Math.pow(2, p.semi / 12) * SR) + 8, outN: n, semi: p.semi, g0, sm } };
}

root.DSP = { SR, S, KIT, kit, STYLES, NAMES, rng, clamp, lerp, svf, buf, noise, gainTo, fadeEnd, mtof, add, bassNote, reverb, limit, analyze, yapi, view, plan, target, fold, render, tAt, beatAt, warp, parca, keyName, camelot, keyCost };
})(typeof globalThis !== 'undefined' ? globalThis : self);
if (typeof module !== 'undefined') module.exports = globalThis.DSP;
