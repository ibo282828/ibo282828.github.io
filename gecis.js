'use strict';
/* Kabin'in kulağı. İki şarkıyı vuruş vuruş okur (söz, davul, bas, melodi, gürlük) ve üç soruyu birlikte cevaplar:
   çalan şarkıdan nerede çıkılsın, yenisine nereden girilsin, hangi biçimde geçilsin.
   Aynı eğriler hem kararı verirken denenir hem de geçişi çalarken kullanılır: beğendiği neyse duyulan odur. */
self.GECIS_KUR = ({ clamp, mod, vuruslar, keyCost }) => {
const yum = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), ort = (x, a, l) => { let s = 0; for (let i = a; i < a + l; i++) s += x[i] || 0; return s / l; };
/* Biçimler. L: yeni şarkı el değiştirmeden kaç vuruş önce girer, K: eskisi kaç vuruşta çıkar, V: yeni şarkının sözü kaç vuruş önden gelir.
   Usta DJ'lerin karışımları en çok 32 ve 64 vuruş sürer, melodiler tutuyorsa daha da uzar: sizma ve derin bunun için. T: en çok hangi ton uzaklığında.
   Hamleler: nakarat (yenisinin nakaratı eskisinin müziği üstünde söylenir), beat (eskisinin sözü yenisinin müziği üstünde sürer), patla (müzik bir ölçü susar, yenisi en güçlü yerinden vurur). */
const BICIM = {
  sizma: { sekil: 'davul', L: 64, K: 32, b: -0.2, T: 2 }, derin: { sekil: 'davul', L: 32, K: 32, b: -0.12, T: 2 },
  yavas: { sekil: 'davul', L: 32, K: 16, b: 0 }, orta: { sekil: 'davul', L: 16, K: 16, b: 0.1 }, soz: { sekil: 'soz', L: 20, K: 12, V: 16, b: -0.05 }, soz8: { sekil: 'soz', L: 12, K: 12, V: 8, b: 0.1 },
  nakarat: { sekil: 'soz', L: 36, K: 12, V: 32, b: -0.12 }, beat: { sekil: 'beat', L: 16, K: 20, b: -0.2 }, patla: { sekil: 'patla', L: 4, K: 4, b: 0.86 }, patlas: { sekil: 'patla', L: 4, K: 4, V: 4, b: 1.1 },
  yanki: { sekil: 'yanki', L: 16, K: 8, b: 0.46 }, kisa: { sekil: 'davul', L: 8, K: 8, b: 0.9 },
};

/* ---------- şarkının vuruş vuruş hali ---------- */
function prof(d) {
  const im = d.tk + '/' + d.n, E_ = d.prf; if (E_ && E_.im === im && (E_.var || !d.pb)) return E_; // tempo değişince parçalar yeniden hazırlanır, şarkının vuruşları aynı kalır
  const n = d.n, v = d.v, f = () => new Float32Array(n + 1), P = { im, n, g: 1, var: !!d.pb, S: f(), D: f(), B: f(), M: f(), T: f(), s: f() };
  if (d.pb) {
    const V = vuruslar(d), top = [...V.top].sort((a, b) => a - b), u = Math.max(0.02, top[top.length * 0.85 | 0] || 0); P.g = clamp(u * (d.kz || 1) / 0.2, 0.4, 2.5); // g: iki şarkının gürlüğü aynı cetvelde kıyaslansın
    for (let k = 0; k < n; k++) { const [a, b, c] = V.H.map(h => (h[k] || 0) / u), t = (V.top[k] || 0) / u; P.S[k] = a; P.D[k] = b; P.B[k] = c; P.T[k] = t; P.M[k] = Math.sqrt(Math.max(0, t * t - a * a - b * b - c * c)); P.s[k] = clamp((Math.min(V.s[k], a * 3.2) - 0.14) / 0.36, 0, 1); }
  } else { const u = v.dG || 1; for (let k = 0; k < n; k++) { const t = Math.min(1.3, (v.E[k / 4 | 0] || 0) / u); P.T[k] = t; P.S[k] = 0.35 * t; P.D[k] = 0.6 * t; P.B[k] = 0.45 * t; P.M[k] = 0.55 * t; P.s[k] = 0.3; } }
  /* söz nefes alırken bir iki vuruş susar, o cümlenin bitişi değildir */
  if (d.pb) for (let k = 1; k < n - 2; k++) if (P.s[k] < 0.3 && P.s[k - 1] > 0.45 && (P.s[k + 1] > 0.45 || P.s[k + 2] > 0.6)) P.s[k] = 0.45;
  P.yeni = f(); for (let k = 8; k < n - 8; k += 4) { let c = 0; for (const x of [P.S, P.D, P.B, P.M]) c += Math.abs(ort(x, k, 8) - ort(x, k - 8, 8)); P.yeni[k] = Math.min(1, c / 0.8); } // bölüm sınırı: önüyle arkası ne kadar başka
  return d.prf = P;
}

/* ---------- eğriler: el değiştirmeye göre u. vuruşta hangi parça ne kadar açık [söz, davul, bas, melodi] ---------- */
function egri(o, u) {
  const { sekil, L, K, V, kc, ince, uS, uE } = o, A = [u < uE ? 1 : 1 - yum((u - uE) / 1.5), 1, 1, 1], N = [0, 0, 0, 0];
  if (sekil === 'patla') { const x = u < -4 ? 1 : 0, y = V ? x : u < -1 ? 1 : 0, z = u < 0 ? 0 : 1; return { A: [y, o.dav ? y : x, x, y], N: [V && u >= -V ? 1 : z, z, z, z] }; }
  if (sekil === 'beat') { const c = 1 - yum((u + 0.5) / 2); return { A: [A[0], c, u < 0 ? 1 - 0.3 * yum((u + 4) / 4) : 0.7 * (1 - yum(u)), kc < 2 ? 1 - yum((u + 8) / 9) : 1 - yum((u + 4) / 4.5)], N: [u < uS ? 0 : yum(u - uS + 0.5), u < 0 ? 0.92 * yum((u + L) / 12) : 1, kc > 2 ? yum(u - uE + 0.5) : u < 0 ? 0 : 0.5 + 0.5 * yum(u), kc > 2 ? yum(u - uE + 0.5) : kc < 2 ? yum((u + 4) / 4.5) : yum((u + 1) / 1.5)] }; } // ton uymuyorsa söz yalnız davulla kalır, müzik sözün bittiği yerde vurur
  const cik = 1 - yum(u / K); A[1] = u < 0 ? 1 : 1 - yum(u / (K * 0.8)); A[2] = u < 0 ? 1 - 0.3 * yum((u + 4) / 4) : 0.7 * (1 - yum(u)); N[2] = u < 0 ? 0 : 0.5 + 0.5 * yum(u);
  N[0] = u < uS ? 0 : yum((u - uS + 0.5) / 1); if (sekil === 'kol') { const c = 1 - yum((u + L / 2) / (L / 2 + K)); return { A: [c, c, u < 0 ? c : 0.7 * (1 - yum(u)), c], N: [1, 1, N[2], 1] }; } // ikisi de zaten çalıyordu
  if (sekil === 'soz') {
    N[0] = Math.max(u < -V - 0.6 ? 0 : yum((u + V + 0.6) / 0.6), u < uS ? 0 : N[0]); A[3] = kc < 2 ? u < 0 ? 1 - 0.5 * yum((u + V + 8) / 8) : 0.5 * cik : (1 - (kc > 2 ? 1 : 0.8) * yum((u + V + 8) / 8)) * (u < 0 ? 1 : cik);
    if (kc > 2) A[2] *= 1 - 0.8 * yum((u + V + 4) / 4); N[1] = u < 0 ? 0.6 * yum((u + 8) / 8) : 0.6 + 0.4 * yum(u / 2); N[3] = u < -4 ? 0 : 0.5 * yum((u + 4) / 4) + 0.5 * yum(u / 2); return { A, N };
  }
  N[1] = u < 0 ? 0.92 * yum((u + L) / (L > 40 ? L / 2 : Math.min(16, L * 0.75))) : 0.92 + 0.08 * yum(u / 2);
  if (sekil === 'yanki') { const c = 1 - yum((u + 0.25) / 0.5); A[0] = (u < uE ? 1 : A[0]) * c; A[1] = 1 - yum(u / 7); A[2] = (1 - 0.5 * yum((u + 4) / 4)) * c; A[3] = (1 - 0.55 * yum((u + 8) / 8)) * (1 - yum((u + 0.25) / 1.5)); N[3] = kc > 2 ? yum((u + 1) / 4) : yum((u + 3) / 6); return { A, N }; }
  const mB = ince && kc < 2 ? -Math.min(32, L) : kc < 2 ? -Math.min(L > 40 ? 32 : 16, L) : kc === 2 ? -Math.min(8, L) : -2; N[3] = u < 0 && kc < 3 ? (kc < 2 ? 0.85 : 0.6) * yum((u - mB) / -mB) : kc < 3 ? (kc < 2 ? 0.85 : 0.6) + (kc < 2 ? 0.15 : 0.4) * yum(u / 4) : yum((u - mB) / 6);
  A[3] = kc < 2 ? 1 - yum((u + 8) / (8 + K)) : kc === 2 ? 1 - yum((u + 12) / 14) : 1 - yum((u + 18) / 16); return { A, N };
}
/* Sözlerin kapısı: gidenin sözü cümlesi bitince kapanır, gelenin sözü cümlesinin başında açılır. İkisi üst üste binmez. */
function kapi(a, n, e, g, b) {
  if (b.sekil === 'patla') return { uE: b.V ? -4 : -1, uS: b.V ? -4 : 0, kesik: 0, gec: 0 };
  if (b.sekil === 'beat') { const s = a.s, t = n.s; const son = b.K - 3; let uE = 12, kesik = 0; while (uE < son && (s[e + uE] || 0) >= 0.3) uE++; if (uE === 12) while (uE > 7 && (s[e + uE - 1] || 0) < 0.3) uE--; if (uE === son) { uE = 16; kesik = 1; } let uS = uE; while (uS < b.K && (t[g + uS - 1] || 0) > 0.35 && (t[g + uS] || 0) > 0.35) uS++; return { uE, uS, kesik, gec: uS - uE }; }
  let uE = b.V ? -b.V : 0, kesik = 0; const s = a.s, sus = k => (s[k] || 0) < 0.3; const ust = b.V ? -b.V : b.sekil === 'yanki' ? 0 : 6;
  if (!a.var) uE = 0; else if (!sus(e + uE)) { let i = uE; while (i < ust && !sus(e + i)) i++; if (sus(e + i)) uE = i; else { i = uE; while (i > uE - 8 && !sus(e + i)) i--; if (sus(e + i)) uE = i + 1; kesik = 1; } } else { let i = uE; while (i > uE - 8 && sus(e + i - 1)) i--; uE = i; }
  let uS = Math.max(b.V ? 0 : -2, uE), gec = 0; const t = n.s; if (!b.V && n.var) { const r0 = uS; if ((t[g + uS - 1] || 0) > 0.35 && (t[g + uS] || 0) > 0.35) { let i = uS; while (i < 16 && (t[g + i] || 0) > 0.25) i++; if (i < 16) { uS = i; gec = i - r0; } else gec = 9; } } return { uE, uS, kesik, gec };
}

/* ---------- gürlük: u. vuruşta iki şarkı birlikte kulağa ne kadar gelir ---------- */
const AG = [1.2, 1, 0.72, 1.15], ince = (o, u) => o.sekil === 'patla' ? 20 * Math.pow(6, yum((u + 12) / 8)) : o.sekil === 'beat' ? 20 * Math.pow(8, yum(u / 6)) : o.V > 16 ? 20 * Math.pow(18, yum((u + 4) / (o.K + 4))) : o.sekil === 'yanki' ? 20 * Math.pow(18, yum((u + 8) / 8.5)) : 20 * Math.pow(18, yum((u + (o.V || 0)) / (o.K + (o.V || 0)))); // ince: gidenin altı hangi frekansa kadar kısılır
function guc(o, u, a, n, i, j, ka, kn) {
  let p = 0; if (u < o.K) { const c = egri(o, u).A, f = ince(o, u), alt = u < 0 ? 1 / (1 + Math.pow(f / 90, 2)) : 0.04, x = [1 / (1 + Math.pow(f / 700, 2)), 0.45 + 0.55 * alt, alt, 1 / (1 + Math.pow(f / 700, 2))]; [a.S, a.D, a.B, a.M].forEach((h, q) => { const z = ka * AG[q] * x[q] * c[q] * (h[i] || 0); p += z * z; }); }
  if (u >= -o.L) { const c = u < o.K ? egri(o, u).N : [1, 1, 1, 1]; [n.S, n.D, n.B, n.M].forEach((h, q) => { const z = kn * AG[q] * (q === 1 && u < 0 ? 0.3 : 1) * c[q] * (h[j] || 0); p += z * z; }); } return p;
}
/* Geçiş boyunca ses ne çukura düşsün ne patlasın: giden şarkının gürlüğünden gelenin gürlüğüne düz bir yol çizer, arada eksileni açar, fazlayı kısar. u. vuruşun çarpanını verir. */
function denge(da, dn, o, e, g) {
  if (o.sekil === 'patla') return () => 1; // boşluk bilerek var, doldurulmaz
  const a = prof(da), n = prof(dn), va = a.var && n.var, ka = va ? a.g : 1, kn = va ? n.g : 1, L = o.L, K = o.K, u0 = -L - 12, N = L + K + 44, R = new Float64Array(N), dB = p => 10 * Math.log10(Math.max(1e-4, p)); for (let k = 0; k < N; k++) { const u = u0 + k; R[k] = guc(o, u + 0.5, a, n, Math.round(e) + u, Math.round(g) + u, ka, kn); }
  const y = Array.from(R, (_, k) => { let t = 0, c = 0; for (let z = k - 2; z < k + 2; z++) if (z >= 0 && z < N) { t += R[z]; c++; } return dB(t / c); }), orta = (x, m) => { const z = y.slice(x - u0, x - u0 + m).sort((p, q) => p - q); return z[z.length >> 1]; }, once = orta(-L - 8, 8), son = orta(K + 8, 16);
  const q = y.map((v, k) => { const u = u0 + k, h = once + (son - once) * yum((u + L) / (L + K + 8)); return clamp((h - v) * 0.85, -4, 5) * yum((u + L + 2) / 4) * (1 - yum((u - K - 4) / 16)); }), z = q.map((_, k) => (q[Math.max(0, k - 1)] + 2 * q[k] + q[Math.min(N - 1, k + 1)]) / 4);
  return Object.assign(u => { const x = clamp(u - u0 - 0.5, 0, N - 1), i = Math.floor(x), f = x - i; return Math.pow(10, (z[i] * (1 - f) + z[Math.min(N - 1, i + 1)] * f) / 20); }, { y, z, u0, once, son });
}

/* ---------- bir adayın puanı: küçük olan iyi ---------- */
const zayif = (a, e) => a.var && Math.hypot(ort(a.S, e - 4, 3), ort(a.M, e - 4, 3)) < 0.45 ? 1 : 0; // davul susunca geriye bir şey kalmıyorsa son vuruşa dek davul sürer
function tart(a, n, e, g, b, kc) {
  const { L, K, V = 0 } = b, kp = kapi(a, n, e, g, b), o = { sekil: b.sekil, L, K, V, kc, ince: ort(n.D, g - L, L) < 0.12 && ort(n.M, g - L, L) > 0.15 ? 1 : 0, ...kp }; let ust = 0, mel = 0, kesA = 0, kesN = 0, dip = 0, sic = 0; const R = [];
  const ka = a.var && n.var ? a.g : 1, kn = a.var && n.var ? n.g : 1, once = ka * ort(a.T, e - L - 8, 8) || 0.01, son = kn * ort(n.T, g + K, 16) || 0.01; let gA = 1, gN = 0;
  for (let u = -L - 2; u < K + 8; u++) {
    const c = egri(o, u + 0.5), i = e + u, j = g + u, sa = a.s[i] || 0, sn = n.s[j] || 0, xA = c.A, xN = u < -L ? [0, 0, 0, 0] : c.N; ust += xA[0] * sa * xN[0] * sn;
    if (gA - xA[0] > 0.05) kesA += (gA - xA[0]) * Math.min(a.s[i - 1] || 0, sa); if (xN[0] - gN > 0.05) kesN += (xN[0] - gN) * Math.min(n.s[j - 1] || 0, sn); gA = xA[0]; gN = xN[0];
    mel += Math.min(xA[3] * (a.M[i] || 0), xN[3] * (n.M[j] || 0)) + (V ? 0.6 * Math.min(xN[0] * (n.S[j] || 0), xA[3] * (a.M[i] || 0)) : 0);
    let p = 0; [a.S, a.D, a.B, a.M].forEach((h, q) => { const z = ka * xA[q] * (h[i] || 0); p += z * z; }); [n.S, n.D, n.B, n.M].forEach((h, q) => { const z = kn * xN[q] * (h[j] || 0); p += z * z; }); R.push(Math.sqrt(p));
  }
  const y = R.map((_, k) => ort(R, Math.max(0, k - 2), 4)), dB = x => 20 * Math.log10(Math.max(0.02, x)); for (let k = 2; k < y.length - 4; k++) { const q = yum((k - 2) / (y.length - 6)), h = dB(once) * (1 - q) + dB(son) * q; dip += Math.max(0, h - dB(y[k]) - 2) / (L + K); if (k > 3) sic = Math.max(sic, Math.abs(dB(y[k + 2]) - dB(y[k - 2]))); }
  if (b.sekil === 'patla') { o.dav = V ? 0 : zayif(a, e); const q = V ? 0.15 * Math.min(a.s[e - 5] || 0, a.s[e - 4] || 0) : 0.3 * Math.min(a.s[e - 2] || 0, a.s[e - 1] || 0), m = { ust: 0, kes: q, mel: 0, dip: 0.9 * Math.max(0, 0.9 - ort(n.T, g, 16)) + 0.5 * Math.max(0, 0.75 - ort(a.T, e - 20, 16)), his: 0, sev: 0.05 * Math.max(0, dB(once) - dB(son) - 1) }; m.top = m.kes + m.dip + m.sev; m.o = o; return m; }
  const ton = kc < 2 ? 0 : kc === 2 ? 0.04 : 0.09, m = { ust: 0.28 * ust, kes: 0.9 * kesA + 0.5 * kesN + (kp.kesik ? 0.25 : 0) + 0.05 * kp.gec, mel: ton * mel, dip: 0.45 * dip + 0.07 * Math.max(0, sic - 4) };
  m.his = a.var && n.var ? his(a, n, o, e, g, ka, kn) : 0; if (b.sekil === 'yanki') { m.kes *= 0.5; m.his *= 0.6; } // yankı kesilen sözü de farkı da örter
  m.sev = 0.06 * Math.max(0, Math.abs(dB(once) - dB(son)) - 1); m.top = m.ust + m.kes + m.mel + m.dip + m.his + m.sev; m.o = o; return m;
}
/* Kulak geçişi nereden yakalar: şarkıcı cümlenin ortasında susarsa, davul bir an kaybolursa, parçalardan biri ölçü başı olmayan yerde birden gelir ya da giderse, iki şarkının doluluğu çok başkaysa. */
function his(a, n, o, e, g, ka, kn) {
  const { L, K, uE, V } = o, U = L + K + 32, X = [0, 1, 2, 3].map(() => new Float64Array(U + 1)), HA = [a.S, a.D, a.B, a.M], HN = [n.S, n.D, n.B, n.M];
  for (let k = 0; k < U; k++) { const u = k - L - 16, c = u < -L ? null : u >= K ? 0 : egri(o, u + 0.5); for (let q = 0; q < 4; q++) { const x = (c === 0 ? 0 : c ? c.A[q] : 1) * ka * (HA[q][e + u] || 0), y = (c === 0 ? 1 : c ? c.N[q] : 0) * kn * (HN[q][g + u] || 0); X[q][k + 1] = X[q][k] + Math.sqrt(x * x + y * y); } }
  let t = 0, en = 0; for (let k = 8; k <= U - 8; k++) { let s = 0; for (let q = 0; q < 4; q++) s += Math.abs(X[q][k + 4] - 2 * X[q][k] + X[q][k - 4]) / 4; const r = mod(k - L - 16, 16), w = Math.max(0, s - 0.5) * (r % 8 === 0 || r % 8 === 1 || r % 8 === 7 ? 0.5 : 1); if (w > en) en = w; t += Math.max(0, s - 0.55); }
  const dA = ort(a.D, e - L - 16, 16), dN = ort(n.D, g + 8, 16), dz = Math.min(ka * dA, kn * dN); let bos = 0; if (dz > 0.25) for (let k = 16; k < U - 8; k++) if (X[1][k + 1] - X[1][k] < 0.3 * dz) bos++;
  const soz = Math.min(ort(a.s, e + uE - 8, 8), ort(a.s, e + uE + 1, 12)) * (o.sekil === 'yanki' || V > 16 ? 0.25 : 0.55), fark = Math.abs(ka * ort(a.D, e - 24, 16) - kn * ort(n.D, g + 8, 16)) + Math.abs(ka * ort(a.B, e - 24, 16) - kn * ort(n.B, g + 8, 16)) + 0.7 * Math.abs(ka * ort(a.M, e - 24, 16) - kn * ort(n.M, g + 8, 16)), geldi = Math.max(ort(n.s, g, 16), Math.min(1, ort(n.M, g, 16) / 0.35));
  return 0.7 * en + 0.008 * t + 0.04 * Math.min(24, bos) + soz + 0.3 * fark + 0.12 * (1 - geldi);
}
const cumle = (x, c) => { const k = mod(Math.round(x - c), 32); return k ? k === 16 ? 0.12 : k % 8 ? 1.2 : 0.45 : 0; };

/* ---------- karar ----------
   pay: o biçimin setin bu anındaki uygunluğu (küçük olan iyi). az: karışımın başlayabileceği ilk vuruş (ilk: çok uzun karışımın ilk yarısı fısıltı gibidir, buradan başlayabilir), cok: el değiştirmenin son vuruşu. bB, bG: DJ'in seçtiği başlangıçlar. yerP, girP: o yerin setteki uygunluğu. bic: izin verilen biçimler. */
function karar(da, dn, { az, ilk = az, cok, yerP = () => 0, girP = () => 0, bic, bB = null, bG = null, pay = () => 0 }) {
  const a = prof(da), n = prof(dn), kc = keyCost(da, dn), E = [], G = []; let en = null;
  const yerC = e => { const i = Math.round(e); return cumle(e, da.cum) + yerP(e) - 0.3 * (a.yeni[i] || 0) + 1.2 * Math.max(0, 0.55 - ort(a.T, i - 12, 10)); }, girC = g => { const i = Math.round(g); return cumle(g, dn.cum) + girP(g) + 1.6 * Math.max(0, 0.62 - ort(n.T, i, 8)) + 1.2 * Math.max(0, 0.6 - ort(n.T, i + 8, 24)) + (n.var ? 0.3 * Math.max(0, 1 - ort(n.M, i, 16) / 0.3 - ort(n.S, i, 16) / 0.3) : 0) - 0.25 * (n.yeni[i] || 0); }; // girdiği yerde yalnız davul kalmasın
  if (bB == null) for (let e = da.cum + 4 * Math.ceil((az + 7.99 - da.cum) / 4); e <= cok + 0.01; e += 4) if (cok - az < 64 || cumle(e, da.cum) < 0.5) E.push([e, yerC(e)]);
  if (bG == null) for (let g = mod(dn.cum, 8) + 8; g <= Math.min(dn.n - 96, Math.max(Math.min(dn.v.peak * 4 + 32, dn.n * 0.6), dn.v.first * 4 + 64)); g += 8) G.push([g, girC(g)]);
  E.sort((x, y) => x[1] - y[1]); G.sort((x, y) => x[1] - y[1]); // önce iki ucun en umutluları, sonra hepsi birbiriyle
  const nkr = (d, k) => Math.max(0, ...[d.v.peak, d.v.peak2].map(p => { const u = k - p * 4; return Math.abs(u) < 5 ? 1 : u > 0 && u < 40 ? 0.6 : 0; })); // o vuruş nakaratın başı mı, içi mi
  for (const k of bic) {
    const b = BICIM[k], { L, K, V, sekil } = b, ht = sekil === 'beat', pt = sekil === 'patla'; if ((V || b.T || pt || ht) && !(a.var && n.var) || b.T && kc > b.T) continue; const bas = L > 32 && !V ? Math.max(ilk, az - L + 32) : az, tekrar = pay(k);
    const sozBas = g => { const i = Math.round(g); return ort(n.s, i - V, V) >= (V > 16 ? 0.5 : pt ? 0.3 : 0.45) && ort(n.s, i - V - (pt ? 1 : 3), pt ? 1 : 2) <= 0.5; };
    const Ek = bB != null ? [[bB + L, 0]] : E.filter(x => x[0] - L >= bas - 0.01 && (!ht || ort(a.s, Math.round(x[0]), 12) > 0.5)).slice(0, 26), Gk = bG != null ? [[bG + L, 0]] : G.filter(x => x[0] >= L && (!V || sozBas(x[0])) && (!pt || ort(n.T, Math.round(x[0]), 16) > 0.7)).slice(0, 24);
    for (const [e, ce] of Ek) { if (e + K > da.n - 0.5) continue; const ee = Math.round(e); for (const [g, cg] of Gk) {
      const ge = Math.round(g); let q = b.b + ce + cg + tekrar;
      if (V) { const sz = ort(n.s, ge - V, V), on = ort(n.s, ge - V - (pt ? 1 : 3), pt ? 1 : 2), bos = pt ? 0 : ort(a.s, ee - V, V + 2); if (sz < (pt ? 0.3 : 0.45) || on > 0.5 || bos > (V > 16 ? 0.8 : 0.35)) continue; q += -0.55 * sz + 0.5 * on + (V > 16 ? 0.25 : 0.5) * bos - 0.15 * Math.min(1, ort(n.D, ge, 8) / 0.4) + (kc > 2 && !pt ? 0.25 : 0); }
      if (V > 16) q += 0.5 * Math.max(0, 0.5 - ort(a.D, ee - V, V)) - 0.3 * nkr(dn, ge - V); // altında duracak müzik dolu, üstünde söylenen nakarat olsun
      if (ht) q += -0.4 * ort(a.s, ee, 12) - 0.2 * nkr(da, ee) + 0.6 * Math.max(0, 0.5 - ort(n.D, ge, 16)) + 0.012 * ort(n.s, ge, 12) * 12 + (kc > 2 ? 0.2 : kc === 2 ? 0.1 : 0);
      if (pt) q += -0.3 * nkr(dn, ge) - 0.25 * (n.yeni[ge] || 0) + (V ? 0 : 0.3 * Math.min(n.s[ge - 1] || 0, n.s[ge] || 0));
      if (b.sekil === 'yanki') q += (kc > 2 ? -0.1 : kc === 2 ? 0.05 : 0.2) + (a.var ? 0.15 - 0.45 * Math.min(1, ort(a.s, ee - 4, 4) / 0.6) : 0) - 0.15 * (n.yeni[ge] || 0); // yankılanacak bir söz varsa güzel durur
      if (en && q > en.p) continue; const m = tart(a, n, ee, ge, b, kc), p = q + m.top; if (!en || p < en.p) en = { p, k, e, g, m, o: m.o };
    } }
  }
  if (!en) return null; const { o, m, e, g } = en, y = x => +x.toFixed(2);
  return { ...o, e, g, b: e - o.L, gb: g - o.L, len: o.L + o.K, k: en.k, p: y(en.p), ust: y(m.ust), kes: y(m.kes), dip: y(m.dip), mel: y(m.mel), his: y(m.his), var: a.var && n.var, neden: neden(o) };
}
/* Tempolar hiç buluşmuyorsa iki müzik üst üste çalınmaz: eskisi cümlesini bitirir, yenisi kendi bölümünün başından girer.
   Üç yolu var: yanki (eskisi yankıyla söner), solo (yenisinin önce sözü tek başına gelir, sonra müziği vurur), patla (müzik susar, yenisi en güçlü yerinden vurur). */
function ayri(da, dn, { az, cok, yerP = () => 0, girP = () => 0, bB = null, bG = null, pay = () => 0, hamle = true }) {
  const a = prof(da), n = prof(dn); let e = bB, c = 1e9, en = null; const soz = (s, i) => Math.min(s[i - 1] || 0, s[i] || 0) + 0.5 * (s[i] || 0), pk = [dn.v.peak * 4, dn.v.peak2 * 4];
  if (e == null) for (let x = da.cum + 4 * Math.ceil((az - da.cum) / 4); x <= cok; x += 4) { const i = Math.round(x), q = 0.6 * cumle(x, da.cum) + yerP(x) + 0.7 * soz(a.s, i) - 0.4 * (a.yeni[i] || 0) + Math.max(0, 0.5 - ort(a.T, i - 12, 10)); if (q < c) { c = q; e = x; } }
  const dene = (k, V, g, q) => { if (!en || q < en.q) en = { k, V, g, q }; };
  if (bG != null) { dene('yanki', 0, bG, pay('yanki')); if (hamle) dene('patla', 0, bG, pay('patla') + 0.25); }
  else for (let x = mod(dn.cum, 8); x <= Math.min(dn.n - 96, Math.max(Math.min(dn.v.peak * 4 + 32, dn.n * 0.6), dn.v.first * 4 + 32)); x += 8) {
    const i = Math.round(x), q = cumle(x, dn.cum) + girP(x) + 1.2 * Math.max(0, 0.45 - ort(n.T, i, 8)) + 1.2 * Math.max(0, 0.6 - ort(n.T, i + 8, 24)) - 0.35 * (n.yeni[i] || 0), ic = 0.8 * Math.min(n.s[i - 1] || 0, n.s[i] || 0), ust = Math.abs(x - pk[0]) < 5 || Math.abs(x - pk[1]) < 5 ? 0.3 : 0;
    if (x <= Math.max(dn.v.peak * 4, dn.v.first * 4 + 32)) dene('yanki', 0, x, q + ic + pay('yanki')); if (!hamle) continue;
    dene('patla', 0, x, q + ic + 0.2 - ust + 1.2 * Math.max(0, 0.9 - ort(n.T, i, 16)) + 0.5 * Math.max(0, 0.75 - ort(a.T, Math.round(e || 0) - 20, 16)) + pay('patla'));
    if (n.var) for (const V of [8, 4]) { if (i < V) continue; const sz = ort(n.s, i - V, V), on = ort(n.s, i - V - 2, 2); if (sz < 0.5 || on > 0.5) continue; dene('solo', V, x - V, q + 0.35 - 0.55 * sz + 0.5 * on - ust - 0.15 * Math.min(1, ort(n.D, i, 8) / 0.4) + (V < 8 ? 0.1 : 0) + pay('solo')); }
  }
  return e == null || !en ? null : { e, g: en.g, b: e, gb: en.g, sekil: en.k, k: en.k, V: en.V, dav: zayif(a, Math.round(e)), p: +en.q.toFixed(2), ayri: 1, var: a.var && n.var, neden: NEDEN[en.k] };
}
const NEDEN = { yanki: 'Hızları çok farklı, eskisi yankıyla sönecek, yenisi baştan alacak.', solo: 'Yenisinin önce sözü tek başına gelecek, sonra müziği vuracak.', patla: 'Müzik bir an susacak, yenisi en güçlü yerinden patlayacak.',
  nakarat: 'Yenisinin nakaratını eskisinin müziği üstünde söyleteceğim, sonra kendi müziği gelecek.', beat: 'Eskisinin sözü sürecek, altındaki müzik yenisine dönecek.' };
function neden(o) {
  if (o.V > 16) return NEDEN.nakarat; if (o.sekil === 'beat' || o.sekil === 'patla') return o.V ? 'Müzik susacak, yenisi sözüyle girip patlayacak.' : NEDEN[o.sekil]; if (o.sekil === 'soz') return 'Yenisinin sözü önden gelecek, müziği arkadan vuracak.'; if (o.sekil === 'yanki') return o.kc > 2 ? 'Melodileri uymuyor, yankıyla ayırıyorum.' : 'Cümle burada bitiyor, yankısı güzel duracak.';
  return o.kc < 2 ? o.L > 40 ? 'Melodileri uyuyor, uzun uzun iç içe geçecekler.' : 'Melodileri uyuyor, yavaşça karışacaklar.' : o.kc === 2 ? 'Önce davulu girecek, melodisi sonra gelecek.' : 'Melodileri uymuyor, önce yalnız davulu girecek.';
}
return { prof, egri, tart, karar, ayri, denge, ince, BICIM, yum };
};
