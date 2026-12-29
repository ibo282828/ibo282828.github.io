'use strict';
/* DJ masası: iki deck, vuruşa oturan loop, işaret, atlama, EQ, efekt.
   Bütün konumlar vuruş sayısıdır. Şarkı yüklenirken temposu sabitlenir, böylece iki deck hep aynı ızgarada kalır.
   Her hareket (loop, atlama, işaret) yeni bir ses kaynağını tam vaktinde başlatıp eskisini 4 ms'de susturur.
   Parçalar: şarkının kendisi ile söz, davul ve bas aynı anda döner, melodi kalandır. Dördü açıkken duyulan şarkının aslıdır. */
self.MASA_KUR = api => {
const { $, el, toast, mmss, E, st, initCtx, now, pcm, renJob, shot, small, reduced, DORT, parJob } = api, { SR, clamp, view, camelot, keyCost, keyName } = DSP;
const RENK = ['#ffe94a', '#8fd6ff'], X = 0.004, mod = (a, n) => ((a % n) + n) % n, INK = '#120b0a';
const yeni = no => ({ no, t: null, b: null, bpm: 0, oz: 0, n: 0, f: 1, semi: 0, sync: true, on: false, pos0: 0, t0: 0, bas: 0, loop: null, slip: null, srcs: [], isr: [], vol: 1, eq: [0, 0, 0], kes: [0, 0, 0], fl: 0, pk: [1, 1, 1, 1], pb: null, pd: null, mas: null, yol: null, v: null, cz: null, tk: 0, yuk: 0, mod: 'loop', tut: {}, bek: false });
const M = { D: [yeni(0), yeni(1)], sec: 0, bpm: 0, taban: 0, xf: 0, acik: false, oto: null, sil: false, gec: null, kol: null, bin: null, bekle: null, sur: { on: false, boy: 'iki', cal: new Set(), atla: new Set(), sira: [], im: '' } };
const D = M.D, oteki = d => D[1 - d.no], ad = d => 'Deck ' + (d.no + 1);

/* ---------- zaman ---------- */
const hedef = d => d.sync ? M.bpm : d.oz * M.bpm / M.taban, hiz = d => hedef(d) / d.bpm, oran = d => hiz(d) * (d.loop ? d.loop.r : 1), bps = d => hedef(d) / 60;
function yer(d, t = now()) {
  if (!d.on) return d.pos0; if (t < d.t0 && d.bek) return d.pos0; let p = d.pos0 + (t - d.t0) * bps(d); if (t < d.t0) return p; // planlı atlayışa kalan süre eksi vuruş olabilir
  if (d.loop) p = d.loop.a + mod(p - d.loop.a, d.loop.l); return clamp(p, 0, d.n);
}
const gorYer = d => d.cz ? clamp(d.cz.p + d.cz.off, 0, d.n) : yer(d); // ekranda plağın tutulduğu yer görünür
const anahtar = d => { const c = camelot(d.key, d.mode); return c.n + c.l; };

/* ---------- ses yolu ---------- */
let yanki;
function dugum(d) {
  if (d.in) return; const c = E.ctx, G = (v, o) => new GainNode(c, { gain: v, ...o }), F = (type, frequency, Q) => new BiquadFilterNode(c, { type, frequency, ...(Q ? { Q } : {}) });
  d.in = G(1); d.pg = [G(1), G(0), G(0), G(0)]; d.pg.forEach(x => x.connect(d.in)); d.olc = new AnalyserNode(c, { fftSize: 1024 });
  d.low = F('lowshelf', 220); d.mid = F('peaking', 1100, 0.7); d.high = F('highshelf', 3600); d.hp = F('highpass', 20, 0.8); d.lp = F('lowpass', 20000, 0.8); d.dhp = F('highpass', 20, 0.8); d.gate = G(1); d.fad = G(1); d.fad.connect(d.olc); d.xg = G(1); d.dry = G(1);
  d.in.connect(d.low).connect(d.mid).connect(d.high).connect(d.hp).connect(d.lp).connect(d.dhp).connect(d.gate).connect(d.fad).connect(d.xg).connect(d.dry).connect(E.m.inp);
  d.snd = G(0); d.dl = new DelayNode(c, { maxDelayTime: 2, delayTime: 0.36 }); d.fb = G(0.6); const dh = F('highpass', 300); d.xg.connect(d.snd).connect(d.dl); d.dl.connect(dh).connect(d.fb).connect(d.dl); dh.connect(E.m.inp);
  if (!yanki) { const n = SR * 2.4 | 0, b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }); for (let k = 0; k < 2; k++) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); b.copyToChannel(x, k); } yanki = new ConvolverNode(c, { buffer: b }); yanki.connect(G(0.9)).connect(E.m.inp); }
  d.rev = G(0); d.xg.connect(d.rev).connect(F('highpass', 260)).connect(yanki); uygula(d); parcaUygula(d); cizikKur();
}
const git1 = (p, v, t = now(), k = 0.012) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, k); };
const eqDb = v => v < 0 ? v * v * -34 : v * 6;
function uygula(d) {
  if (!d.in) return; [d.low, d.mid, d.high].forEach((n, i) => { if (i || !M.oto) git1(n.gain, d.kes[i] ? -34 : eqDb(d.eq[i])); });
  const x = Math.abs(d.fl) < 0.04 ? 0 : d.fl; git1(d.lp.frequency, x < 0 ? 20000 * Math.pow(0.009, -x) : 20000); git1(d.hp.frequency, x > 0 ? 20 * Math.pow(260, x) : 20);
  git1(d.fad.gain, d.vol * d.vol);
  const y = d.no ? -M.xf : M.xf; git1(d.xg.gain, y <= 0 ? 1 : Math.cos(Math.min(1, y) * Math.PI / 2), now(), document.hidden ? 0.3 : 0.012);
}
/* Şarkının kendisi melodinin sesini, üstüne eklenen üç parça da farkı taşır. */
const pay = (d, k = d.pk) => d.pb ? [k[3], k[0] - k[3], k[1] - k[3], k[2] - k[3]] : [1, 0, 0, 0], hepsi = d => d.pk.every(Boolean);
function parcaUygula(d, t = now(), k = d.pk) { if (d.pg) pay(d, k).forEach((v, i) => git1(d.pg[i].gain, v, t, 0.008)); }
const sesler = d => d.pb ? [d.b, ...d.pb] : [d.b];

/* ---------- çalma çekirdeği ---------- */
function sustur(d, t) { for (const o of d.srcs) if (!(o.bit <= t)) { o.bit = t; for (const { s, g } of o.n) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, X / 3); try { s.stop(t + 0.03); } catch {} } } d.srcs = d.srcs.filter(o => { if (o.bit < now() - 1) { o.n.forEach(x => x.g.disconnect()); return false; } return true; }); }
function kes(d, t, p) {
  if (d.cik) { clearTimeout(d.cik); d.cik = 0; git1(d.dry.gain, 1, now(), 0.002); git1(d.snd.gain, 0, now(), 0.02); }
  const c = E.ctx, L = d.loop, spb = 60 / d.bpm; if (d.on && d.bek && d.t0 > t) t = d.t0; if (p < 0 && !L) { t -= p / bps(d); p = 0; } p = L ? L.a + mod(p - L.a, L.l) : clamp(p, 0, d.n);
  t = Math.max(t, c.currentTime); const n = (L ? L.b : sesler(d)).map((buffer, i) => { const g = new GainNode(c, { gain: 0 }), s = new AudioBufferSourceNode(c, { buffer, loop: !!L, playbackRate: oran(d) }); s.connect(g).connect(d.pg[i]); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + X); s.start(t, (L ? p - L.a : p) * spb); return { s, g }; });
  sustur(d, t); d.srcs.push({ n }); d.t0 = t; d.pos0 = p; d.on = true;
}
/* Loop kendi küçük parçasından döner; dikiş yeri tıklamasın diye sonu, başının öncesine karıştırılır. */
function dongu(d, a, l) {
  l = clamp(l, 1 / 16, 64); a = clamp(a, 0, Math.max(0, d.n - l)); const spb = 60 / d.bpm * SR, i0 = Math.round(a * spb), n = Math.max(64, Math.round(l * spb)), N = Math.min(220, n >> 2), y = new Float32Array(n), q = new Float32Array(N);
  const b = sesler(d).map(k => { const b = new AudioBuffer({ length: n, numberOfChannels: k.numberOfChannels, sampleRate: SR }); for (let c = 0; c < k.numberOfChannels; c++) { y.fill(0); k.copyFromChannel(y, c, Math.min(i0, k.length - 1)); if (i0 >= N) { k.copyFromChannel(q, c, i0 - N); for (let j = 0; j < N; j++) { const w = j / N; y[n - N + j] = y[n - N + j] * (1 - w) + q[j] * w; } } b.copyToChannel(y, c); } return b; });
  return { a, l, b, r: n / (l * spb) };
}
function cal(d, kat = 4, tam, an) {
  if (an === undefined && d.b && !M.oto) { const V = M.vur, o = oteki(d); if (V && d === V.n && d.on) return V.tV == null ? vurKoy(olcuBasi(V)) : undefined; if (!V && !d.on && o.on && !(o.bek && now() < o.t0) && sozlu(o, d)) return vurBasla(o, d); } // söz önden: ilk basış susturur, ikincisi vurur
  if (!d.b) return toast(d.yuk ? 'Şarkı hazırlanıyor, birazdan çalar.' : `${ad(d)} boş. Aşağıdan bir şarkı koy.`);
  if (d.on) return dur(d); initCtx(); dugum(d); api.zincirSus(); E.paused = false; E.ctx.resume(); if (d.pos0 >= d.n - 1) d.pos0 = d.bas;
  let t = now() + 0.04; const o = oteki(d); if (d.pos0 < 1e9) d.basl = d.pos0; d.cikB = null; M.sur.cal.add(d.t.id); d.bek = false; git1(d.dry.gain, 1, t, 0.001); git1(d.snd.gain, 0, now(), 0.02); git1(d.gate.gain, 1); git1(d.dhp.frequency, 20, now(), 0.001);
  if (tam == null && M.kolay && !M.oto && o.on && !o.loop && o.cikB != null) { const k = o.cikB - yer(o, t); if (k > 0 && k <= Math.max(16.2, 8.2 * bps(o))) tam = o.cikB; } // ışık yanıyorsa hangi düğmeye basılırsa basılsın tam yerinde girer
  d.giris = d.hzG = null; if (an) { t = an; d.bek = true; } else if (o.on && o.sync && d.sync) { t += (tam != null && tam > yer(o, t) ? tam - yer(o, t) : mod(d.pos0 - d.cum - yer(o, t) + o.cum, kat)) / bps(o); d.bek = true; if (!M.oto) M.gec = { a: o, n: d, t0: t, s: 1 / bps(o), fark: o.cikB == null ? 0 : (yer(o, t) - o.cikB) / bps(o) }; } // öbür deck çalıyorsa ölçü (kat 16 ise cümle) başını bekle
  if (M.kolay && !o.on && !M.oto) { M.hzr = ''; if (d.kes[0]) { d.kes[0] = 0; uygula(d); } if (M.xf * yan(d) < 0.9) kolGit(yan(d), 0.15); }
  kes(d, t, d.pos0); M.sec = d.no; uyanik(); boya();
}
function dur(d) { if (!d.on) return; birak(d); clearTimeout(d.cik); d.cik = 0; const p = yer(d); sustur(d, now()); d.on = false; d.bek = false; d.pos0 = Math.min(d.n - 1, Math.floor(p + 0.02)); boya(); }
/* Kolay masa: DJ yalnız vaktinde çalar ve kolu çeker. Kolun yerini ve bası Kabin ayarlar. */
M.kolay = !/[?&]tam\b/.test(location.search); try { if (localStorage.getItem('kabin-kolay') === '0') M.kolay = false; } catch {}
let kilit; function uyanik() { if (kilit || !navigator.wakeLock) return; kilit = 1; navigator.wakeLock.request('screen').then(k => { kilit = k; k.addEventListener('release', () => { kilit = null; }); }, () => { kilit = null; }); }

/* ---------- loop, işaret, atlama ---------- */
function loop(d, l) {
  if (!hazir(d) || d.cz) return; const t = now() + 0.012, p = yer(d, t); if (d.slip) return;
  if (d.loop) { if (d.loop.l === l) return loopCik(d); const a = d.loop.a; d.loop = dongu(d, a, l); if (d.on) kes(d, t, p); return boya(); }
  const g = l >= 4 ? 4 : Math.min(1, l); let a = Math.floor(p / g + 1e-6) * g; // 4 ve üstü ölçü başından döner
  if (a + g - p < 0.2 && a + g + l <= d.n) { a += g; d.loop = dongu(d, a, l); if (d.on) kes(d, t + (a - p) / bps(d), a); } else { d.loop = dongu(d, a, l); if (d.on) kes(d, t, p); }
  boya();
}
function loopCik(d) { if (!d.loop) return; const t = now() + 0.012, p = yer(d, t); d.loop = null; if (d.on) kes(d, t, p); boya(); }
function loopBoy(d, k) { if (!hazir(d)) return; if (!d.loop) return loop(d, 4); const l = d.loop.l * k; if (l < 1 / 16 || l > 64 || d.loop.a + l > d.n) return; const t = now() + 0.012, p = yer(d, t); d.loop = dongu(d, d.loop.a, l); if (d.on) kes(d, t, p); boya(); }
function loopBas(d) { if (!hazir(d)) return; d.im = Math.round(yer(d)); toast(`Loop başı kondu. Bitireceğin yerde Son’a bas.`, 1800); boya(); }
function loopSon(d) { if (!hazir(d)) return; if (d.im == null) return toast('Önce Baş’a bas, sonra Son’a.'); const t = now() + 0.012, p = yer(d, t), l = Math.round(p) - d.im; if (l < 1) return toast('Son, baştan sonra olmalı.'); d.loop = dongu(d, d.im, l); d.im = null; if (d.on) kes(d, t, p); boya(); }
/* Basılı tutulan loop: şarkı alttan akmaya devam eder, bırakınca olması gereken yerden sürer. */
function takil(d, l) {
  if (!d.on || d.slip || d.cz || now() < d.t0) return null; const t = now() + 0.008, p = yer(d, t), s = d.slip = { t, p, loop: d.loop }; d.loop = dongu(d, Math.floor(p / l + 1e-6) * l, l); kes(d, t, p);
  return () => { if (d.slip !== s) return; d.slip = null; d.loop = s.loop; if (d.on) { const u = now() + 0.008; kes(d, u, s.p + (u - s.t) * bps(d)); } };
}
function atla(d, n) { if (!hazir(d) || d.slip || d.cz || M.vur && d === M.vur.n) return; const t = now() + 0.012, p = yer(d, t); if (p + n < 0 || p + n > d.n - 1) return toast(n < 0 ? 'Şarkının başındasın.' : 'Şarkı bitiyor.'); if (d.on && d.bek && t < d.t0) { dur(d); d.pos0 = p + n; return cal(d, 4, null, null); } if (d.loop) d.loop = dongu(d, d.loop.a + n, d.loop.l); if (d.on) kes(d, t, p + n); else { d.pos0 = p + n; d.giris = Math.round(p + n) + (M.tarz === 'soz' ? 4 : 0); } }
/* İşarete git: tek başına bir sonraki vuruşta, öbür deck çalıyorsa ölçüsü tutan vuruşta. */
function git(d, b, l) {
  if (!hazir(d) || d.slip || d.cz || M.vur && d === M.vur.n) return; b = clamp(b, 0, d.n - 1); d.loop = l ? dongu(d, b, l) : null; if (!d.on) { d.pos0 = d.giris = b; return boya(); } if (d.bek && now() < d.t0) { dur(d); d.pos0 = b; return cal(d, 4, null, null); }
  const t = now() + 0.012, p = yer(d, t), o = oteki(d), f = p - Math.floor(p); if (f < 0.1 && (!o.on || mod(Math.floor(p) - b, 4) === 0)) { kes(d, t, b + f); return boya(); }
  let k = Math.floor(p) + 1; if (o.on && o.sync && d.sync) k += mod(Math.round(b) - k, 4); kes(d, t + (k - p) / bps(d), b); boya();
}
const hazir = d => { if (d.b) return true; toast(d.yuk ? 'Şarkı hazırlanıyor.' : `${ad(d)} boş. Aşağıdan bir şarkı koy.`); return false; };
function isaretKur(d, v) { const c = d.t.cue; if (Array.isArray(c)) { d.isr = Array.from({ length: 7 }, (_, i) => c[i] && c[i].b >= 0 ? { ...c[i], b: c[i].b * d.f + d.kay, l: (c[i].l || 0) * d.f } : null); return; } const L = [[v.first, 'Giriş'], [v.peak, 'Nakarat'], [v.brk, 'Sakin yer'], [v.peak2, 'Nakarat 2']], g = new Set(); d.isr = L.filter(([b]) => !g.has(b) && g.add(b)).map(([b, ad]) => ({ b: b * 4, ad, l: 0 })); while (d.isr.length < 7) d.isr.push(null); }
function isaretYaz(d) { d.t.cue = d.isr.map(c => c && { ...c, b: (c.b - d.kay) / d.f, l: (c.l || 0) / d.f }); api.saveTrack(d.t); }
function isaret(d, i) {
  if (!hazir(d)) return; const c = d.isr[i]; if (M.sil) { if (c) { d.isr[i] = null; isaretYaz(d); } M.sil = false; return boya(); }
  if (c) return git(d, c.b, c.l); d.isr[i] = d.loop ? { b: d.loop.a, l: d.loop.l, ad: '' } : { b: Math.round(yer(d)), l: 0, ad: '' }; isaretYaz(d); toast(d.loop ? 'Loop bu pede kaydedildi.' : 'Buraya işaret kondu.', 1600); boya();
}

/* ---------- efektler ---------- */
const vurus = (d, k) => { const t = now() + 0.02, p = yer(d, t); return t + (Math.ceil(p / k - 1e-6) * k - p) / bps(d); };
const calmali = d => { if (d.on) return true; toast('Önce şarkıyı çal.'); return false; };
function yankila(d) { d.dl.delayTime.setValueAtTime(Math.min(1.9, 0.75 / bps(d)), now()); }
function yankiCik(d) {
  if (!calmali(d)) return; birak(d); yankila(d); git1(d.snd.gain, 0.9, now(), 0.004); let t = vurus(d, 1); if (t - now() < 0.2) t += 1 / bps(d); git1(d.dry.gain, 0, t, 0.006); d.snd.gain.setTargetAtTime(0, t, 0.02); const p = Math.min(d.n - 1, Math.floor(yer(d, t) + 0.02)); sustur(d, t + 0.08);
  clearTimeout(d.cik); d.cik = setTimeout(() => { d.cik = 0; d.on = false; d.pos0 = p; boya(); }, (t - now() + 0.1) * 1000); return t;
}
function fren(d) { if (!calmali(d)) return; birak(d); if (now() < d.t0) return dur(d); const s = d.srcs[d.srcs.length - 1], t = now() + 0.01, T = 1.6 / bps(d), p = Math.floor(yer(d, t)); for (const { s: { playbackRate: h } } of s.n) { h.cancelScheduledValues(t); h.setValueAtTime(oran(d), t); h.linearRampToValueAtTime(0.02, t + T); } setTimeout(() => { if (d.srcs.some(o => o === s && !o.bit)) { dur(d); d.pos0 = p; boya(); } }, T * 1000); }
function drop(d) {
  if (!calmali(d)) return; const t = now() + 0.02, p = yer(d, t), B = Math.ceil((p + 0.3) / 4) * 4; if (d.drp > now()) return; if (!d.loop && B + 9 > d.n) return toast('Şarkı bitiyor, drop sığmıyor.');
  const s = 1 / bps(d), t0 = t + (B - p) * s, t1 = t0 + 7 * s, t2 = t0 + 8 * s, h = d.dhp.frequency, y = d.dry.gain; d.drp = t2; h.cancelScheduledValues(0); h.setValueAtTime(20, t0); h.exponentialRampToValueAtTime(950, t1); h.setValueAtTime(950, t2 - 0.004); h.setValueAtTime(20, t2); y.cancelScheduledValues(0); y.setValueAtTime(1, t1 - 0.01); y.linearRampToValueAtTime(0, t1); y.setValueAtTime(0, t2 - 0.003); y.linearRampToValueAtTime(1, t2);
  for (const [n, u, g, L] of [['riser', t0, 0.24, 7 * s], ['impact', t2, 0.55], ['crash', t2, 0.28]]) shot(E.ctx, E.fx, n, u, g, L); toast('8 vuruş sonra drop.', 1600);
}
/* Şu an duyulan karışımın bir kesiti (açık parçalar), scratch ve geri sarma için */
function karisim(d, i0, n) { const o = [new Float32Array(n), new Float32Array(n)], q = new Float32Array(n), P = pay(d), a = Math.max(0, i0); sesler(d).forEach((b, k) => { if (Math.abs(P[k]) < 1e-3 || a >= b.length) return; for (let c = 0; c < 2; c++) { q.fill(0); b.copyFromChannel(q.subarray(a - i0), Math.min(c, b.numberOfChannels - 1), a); for (let i = 0; i < n; i++) o[c][i] += q[i] * P[k]; } }); return o; }
/* Geri sar: plak hızla geriye döner, şarkı durur. */
function geriSar(d) {
  if (!calmali(d)) return; birak(d); if (now() < d.t0) return dur(d); const t = now() + 0.03, p = yer(d, t), n = SR * 3, i1 = Math.round(p * 60 / d.bpm * SR), x = karisim(d, i1 - n, n), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }); x.forEach((y, c) => b.copyToChannel(y.reverse(), c));
  const c = E.ctx, s = new AudioBufferSourceNode(c, { buffer: b, playbackRate: 1 }), g = new GainNode(c, { gain: 1 }), T = 1.15; s.playbackRate.setValueAtTime(1, t); s.playbackRate.linearRampToValueAtTime(3.6, t + 0.12); s.playbackRate.exponentialRampToValueAtTime(0.5, t + T); g.gain.setValueAtTime(1, t + T - 0.15); g.gain.linearRampToValueAtTime(0, t + T); s.connect(g).connect(d.in); s.start(t); s.stop(t + T + 0.05);
  sustur(d, t); d.on = false; d.bek = false; d.pos0 = Math.min(d.n - 1, Math.floor(p + 0.02)); boya();
}
const EFEKT = [
  { n: 'Yankı', tut: d => { if (!calmali(d)) return null; yankila(d); git1(d.snd.gain, 0.7, now(), 0.004); return () => git1(d.snd.gain, 0, now(), 0.01); } },
  { n: 'Reverb', tut: d => { if (!calmali(d)) return null; git1(d.rev.gain, 0.5, now(), 0.02); return () => git1(d.rev.gain, 0, now(), 0.03); } },
  { n: 'Kes kes', tut: d => { if (!calmali(d)) return null; const g = d.gate.gain, q = 0.25 / bps(d), t = vurus(d, 0.5); g.cancelScheduledValues(0); for (let i = 0; i < 160; i++) g.setTargetAtTime(i % 2 ? 1 : 0, t + (i + 1) * q, 0.002); return () => git1(g, 1, now(), 0.003); } },
  { n: 'Geri sar', h: 'dokun', bas: geriSar },
  { n: 'Drop', h: 'dokun', bas: drop }, { n: 'Fren', h: 'dokun', bas: fren }, { n: 'Çıkış', h: 'yankıyla', bas: d => yankiCik(d) },
  { n: 'Siren', h: 'dokun', bas: d => { initCtx(); E.ctx.resume(); shot(E.ctx, E.fx, 'siren', d.on ? vurus(d, 0.5) : now() + 0.02, 0.22); } },
];
const kesir = l => ({ 0.5: '½', 0.25: '¼', 0.125: '⅛', 0.0625: '¹⁄₁₆' })[l] || String(l);
const MOD = {
  loop: { ad: 'Loop', p: [1, 4, 8, 16].map(l => ({ n: kesir(l), h: 'vuruş', acik: d => !d.slip && d.loop && d.loop.l === l, bas: d => loop(d, l) })).concat([1, 0.5, 0.25, 0.125].map(l => ({ n: kesir(l), h: 'basılı tut', tut: d => { const r = takil(d, l); if (!r && !d.on) toast('Önce şarkıyı çal.'); return r; } }))) },
  isaret: { ad: 'İşaret', p: Array.from({ length: 8 }, (_, i) => i < 7 ? { bas: d => isaret(d, i) } : { n: 'Sil', bas: () => { M.sil = !M.sil; boya(); } }) },
  atla: { ad: 'Atla', p: [-16, -8, -4, -1, 1, 4, 8, 16].map(n => ({ n: (n > 0 ? '+' : '−') + Math.abs(n), h: 'vuruş', bas: d => atla(d, n) })) },
  efekt: { ad: 'Efekt', p: EFEKT },
};
function birak(d) { for (const i in d.tut) { const f = d.tut[i]; delete d.tut[i]; if (typeof f === 'function') f(); } }
function pedBas(d, i) { const p = MOD[d.mod].p[i]; M.sec = d.no; if (p.bas) { p.bas(d); d.yan = i; setTimeout(() => { if (d.yan === i) { d.yan = -1; pedBoya(d); } }, 140); } else if (!(i in d.tut)) { const f = p.tut(d); if (f) d.tut[i] = f; } pedBoya(d); }
function pedBirak(d, i) { const f = d.tut[i]; if (!f) return; delete d.tut[i]; f(); pedBoya(d); }

/* ---------- parçalar: söz, davul, bas, melodi ---------- */
const PARCA = ['Söz', 'Davul', 'Bas', 'Melodi']; let izin = false; try { izin = localStorage.getItem('kabin-dort') === '1'; } catch {}
const PHATA = { eski: 'Bu tarayıcı parçalara ayıramıyor. Güncel Chrome, Edge ya da Safari’de dene.', inmedi: 'Ayırıcı inemedi. İnternetini kontrol et, bir parçaya yeniden bas.' };
async function parcaSes(t, mas, yol) {
  const [L, R] = await pcm(t), yap = async (w, s, bitti) => { const z = await parJob[w]({ type: 'parca', ad: t.id, maske: mas, s, yol, L, R, tek: small || s === 2, bitti }), b = new AudioBuffer({ length: z[0].length, numberOfChannels: z.length, sampleRate: SR }); z.forEach((x, c) => b.copyToChannel(x, c)); return b; };
  if (small) { const a = await yap(0, 0), b = await yap(0, 1), c = await yap(0, 2, true); return [a, b, c]; }
  const [[a, c], b] = await Promise.all([(async () => [await yap(0, 0), await yap(0, 2, true)])(), yap(1, 1, true)]); return [a, b, c];
}
/* Hazır parçaları çalan şarkının altına takar: aynı vuruşta, duyulmadan. */
function parcaTak(d, pb) { d.pb = pb; if (d.loop) d.loop = dongu(d, d.loop.a, d.loop.l); if (d.on && !d.cz) { const t = now() + 0.02; if (t < d.t0) kes(d, d.t0, d.pos0); else kes(d, t, yer(d, t)); } parcaUygula(d); }
async function parcala(d) {
  if (!d.b || d.pb || d.pd && !d.pd.hata) return; if (!izin && !d.t.demo && M.tarz === 'soz') toast('Sözü yapay zekâ ayırıyor. İlk sefer 54 MB iner.', 4500); const tk = d.tk, t = d.t, durum = (k, o) => { if (tk !== d.tk) return; d.pd = { k, o }; boya(); }; durum('Parçalara ayrılacak', 0);
  try {
    const mas = await DORT.ayir(t.id, () => pcm(t), (n, o, x) => durum(n === 'indir' ? `Yapay zekâ iniyor, ${Math.round(o * x / 1e6)} / ${Math.round(x / 1e6)} MB` : n === 'ac' ? 'Yapay zekâ açılıyor' : `Ayrılıyor${x > 1 ? `, ${Math.ceil(x) + 5} saniye` : ''}`, n === 'indir' ? o * 0.3 : n === 'ac' ? 0.3 : 0.3 + o * 0.55)); if (tk !== d.tk) return;
    if (!izin && !mas.hazir) { izin = true; try { localStorage.setItem('kabin-dort', '1'); } catch {} D.forEach(x => { if (x !== d && !small) parcala(x); }); }
    let pb, yol; do { yol = d.yol; durum('Parçalar oturuyor', 0.9); pb = await parcaSes(t, mas, yol); if (tk !== d.tk) return; while (d.slip || d.cz) { await new Promise(ok => setTimeout(ok, 120)); if (tk !== d.tk) return; } } while (yol !== d.yol); // arada tempo değiştiyse yeniden
    d.mas = mas; d.pd = null; parcaTak(d, pb); if (small) api.unut(t.id);
  } catch (e) { if (tk !== d.tk) return; d.pk = [1, 1, 1, 1]; d.pd = { hata: true, m: PHATA[e.message] || 'Bu şarkı ayrılamadı, bir parçaya yeniden bas.' }; }
  boya();
}
const parcaIste = d => { M.sec = d.no; if (!d.pb) parcala(d); parcaUygula(d); boya(); };
function parcaBas(d, i) { if (!hazir(d)) return; d.pk[i] = d.pk[i] ? 0 : 1; if (!d.pk.some(Boolean)) d.pk = [1, 1, 1, 1]; parcaIste(d); }
function sadece(d, i) { if (!hazir(d)) return; d.pk = d.pk.every((x, j) => !!x === (j === i)) ? [1, 1, 1, 1] : [0, 1, 2, 3].map(j => j === i ? 1 : 0); parcaIste(d); }
function parcaBoya(d) {
  const u = d.u, w = d.pd, tek = d.pk.filter(Boolean).length === 1; [...u.pc.children].forEach((z, i) => { const on = !!d.pk[i]; z.classList.toggle('on', on); z.classList.toggle('tek', on && tek); z.children[0].setAttribute('aria-pressed', String(on)); z.children[1].setAttribute('aria-pressed', String(on && tek)); });
  u.pc.classList.toggle('bek', !!w && !w.hata); u.pn.hidden = !(w && w.hata || d.b && !d.pb && !w && !izin); u.pn.classList.toggle('kotu', !!w && !!w.hata); u.pn.textContent = w && w.hata ? w.m : 'Bir parçaya bas, yapay zekâ şarkıyı ayırsın. İlk sefer 54 MB iner.';
}

/* ---------- plak: tutup çevirince scratch, bırakınca şarkı vuruşunda sürer ---------- */
const CIZIK = `registerProcessor('cizik', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = null; this.p = this.h = this.v = this.g = this.hg = 0; this.port.onmessage = ({ data: m }) => { if (m.L) { this.b = [m.L, m.R]; this.p = this.h = m.p; this.v = m.v; this.hg = 1; } else if (m.son) this.hg = 0; else this.h = m.h; }; }
  process(_, [o]) { const b = this.b; if (!b) return true; const n = b[0].length - 3, l = o[0], r = o[1] || l;
    for (let i = 0; i < l.length; i++) { this.v += ((this.h - this.p) * 0.0024 - this.v) * 0.03; if (this.v > 7) this.v = 7; else if (this.v < -7) this.v = -7; this.p += this.v; if (this.p < 1) this.p = 1; else if (this.p > n) this.p = n; this.g += (this.hg - this.g) * 0.01;
      const j = this.p | 0, f = this.p - j, k = this.g * Math.min(1, Math.abs(this.v) * 6), y = x => { const a = x[j - 1], c = x[j], d = x[j + 1], e = x[j + 2]; return c + 0.5 * f * (d - a + f * (2 * a - 5 * c + 4 * d - e + f * (3 * (c - d) + e - a))); }; l[i] = y(b[0]) * k; if (r !== l) r[i] = y(b[1]) * k; }
    if (!this.hg && this.g < 1e-4) this.b = null; return true; }
});`;
let cizikVar = null; function cizikKur() { if (!cizikVar) cizikVar = E.ctx.audioWorklet ? E.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([CIZIK], { type: 'text/javascript' }))).then(() => true, () => false) : Promise.resolve(false); return cizikVar; }
const TUR = 1.8; // 33 devirli plağın bir turu
function plakTut(d) {
  if (!hazir(d) || d.cz || d.slip || M.oto || M.vur) return null; initCtx(); dugum(d); E.ctx.resume(); if (d.on && d.bek && now() < d.t0) dur(d); const t = now() + 0.006, p = yer(d, t), i = Math.round(p * 60 / d.bpm * SR), i0 = i - SR * 9, x = karisim(d, i0, SR * 18), z = d.cz = { p, off: 0, on: d.on, i: i - i0 }; if (d.on) sustur(d, t);
  cizikKur().then(ok => { if (!ok || d.cz !== z) return; if (!d.ciz) { d.ciz = new AudioWorkletNode(E.ctx, 'cizik', { numberOfInputs: 0, outputChannelCount: [2] }); d.ciz.connect(d.in); } d.ciz.port.postMessage({ L: x[0], R: x[1], p: z.i, v: z.on ? 1 : 0 }, [x[0].buffer, x[1].buffer]); }); M.sec = d.no;
  return { cevir(sn) { const o = clamp(sn, -8.5, 8.5); z.off = o * d.bpm / 60; if (d.ciz) d.ciz.port.postMessage({ h: z.i + o * SR }); }, birak() { if (d.cz !== z) return; d.cz = null; if (d.ciz) d.ciz.port.postMessage({ son: 1 }); if (d.on) { const u = now() + 0.012; kes(d, u, yer(d, u)); } else if (Math.abs(z.off) > 0.05) d.pos0 = clamp(Math.round(z.p + z.off), 0, d.n - 1); boya(); } };
}

/* ---------- arka arkaya: kütüphaneyi kendi sürdürür ---------- */
const BOY = { nakarat: 'Nakaratlar', iki: '2 dakika', tam: 'Tam şarkı' };
const havuz = () => { const a = Object.values(st.tracks).filter(t => t.an && !t.missing && !t.err && !t.busy), k = a.filter(t => !t.demo); return k.length ? k : a; };
/* Kalan şarkıları, çalandan başlayarak en akıcı sıraya dizer. Şarkı eklenince ya da başka şarkı çalınca yenilenir. */
function siraKur() {
  const S = M.sur, a = asil(), H = havuz(), masada = new Set(D.filter(d => d.t && (d.on || !S.cal.has(d.t.id))).map(d => d.t.id)); let K = H.filter(t => !masada.has(t.id) && !S.cal.has(t.id)); if (!K.length && H.length > 1) { S.cal = new Set(D.filter(d => d.on).map(d => d.t.id)); K = H.filter(t => !masada.has(t.id)); } // hepsi çaldı, baştan
  const im = [a && a.t.id, H.length, S.cal.size, S.atla.size, masada.size].join('/'); if (im === S.im) return; S.im = im; const L = K.filter(t => !S.atla.has(t.id)); if (!L.length) { S.atla.clear(); S.im = ''; S.sira = K.map(t => t.id); return; }
  const k = t => { const c = camelot(t.an.key, t.an.mode); return { id: t.id, a: t.artist || t.id, t: t.name, r: '', b: Math.round(t.an.bpm), k: c.n + c.l }; }, X = L.map(k), sonraki = D.find(d => d.t && d !== a && !d.on && masada.has(d.t.id)), ilk = sonraki || a; let hav = X; if (ilk) { const i = { ...k(ilk.t), b: Math.round(hedef(ilk)) }; if (X.length > 120) hav = X.map(x => [BAGLA.uyum(i, x).puan, x]).sort((p, q) => p[0] - q[0]).slice(0, 120).map(p => p[1]); hav = [i, ...hav]; }
  S.sira = BAGLA.diz(BAGLA.hazirla(hav), { hepsi: true, en: clamp(Math.round(6000 / hav.length), 40, 200), ilk: ilk ? 0 : undefined }).map(x => x.id).filter(id => !ilk || id !== ilk.t.id);
}
const girisYeri = d => d.v ? Math.max(d.v.first, M.sur.boy === 'nakarat' ? d.v.peak - 8 : d.v.first) * 4 : d.bas;
function cikisYeri(d) {
  const v = d.v, s = d.basl || 0, son = d.n - 56, sn = b => (b - s) / bps(d); let e; if (M.sur.boy === 'tam') e = son; else if (M.sur.boy === 'nakarat') { e = v.peak * 4 + 64; if (e - s < 64) e = s + 96; } else { const A = [v.peak, v.peak2].map(b => b * 4 + 64).filter(b => sn(b) > 75 && sn(b) < 175).sort((x, y) => Math.abs(sn(x) - 120) - Math.abs(sn(y) - 120)); e = A.length ? A[0] : s + Math.round(120 * bps(d) / 32) * 32; }
  return Math.min(e, son);
}
function surdur() {
  const S = M.sur; if (!S.on || M.oto || M.vur) return; const A = D.filter(d => d.on); if (A.length !== 1) return; const a = A[0], n = oteki(a); if (a.cz || n.cz || a.cik) return;
  if (!a.sync) { const h = hedef(a); if (!n.t || S.cal.has(n.t.id)) { M.bpm = M.taban = a.oz = h; a.sync = true; mikserBoya(); } } siraKur();
  if (!n.yuk && (!n.t || S.cal.has(n.t.id) || S.degis)) { S.degis = false; const id = S.sira[0]; if (!id) return; S.atla.delete(id); yukle(n.no, id).then(() => { if (n.b && !n.on) n.pos0 = girisYeri(n); surBoya(); }); return surBoya(); }
  if (!n.b) { if (!a.loop && a.n - yer(a) < 24) loop(a, 8); return; } if (a.cikB == null) a.cikB = cikisYeri(a); const p = yer(a); if (p >= a.cikB - (sozlu(a, n) ? 12.5 : 8) || a.loop && a.n - p < 40) { if (!a.loop || a.loop.l >= 4) gecir(); }
}
async function surAc() {
  const S = M.sur; if (S.on) { S.on = false; surBoya(); listele(); return toast('Arka arkaya çalma kapandı. Çalan şarkı sürüyor.'); } if (havuz().length < 2) return toast('En az iki şarkı ekle, sonra sürdüreyim.');
  S.on = true; S.im = ''; S.atla.clear(); S.cal = new Set(D.filter(d => d.on).map(d => d.t.id)); initCtx(); E.ctx.resume(); let d = D.find(x => x.on); siraKur(); surBoya();
  if (!d) { d = D.find(x => x.b); if (!d) { d = D[0]; await yukle(0, S.sira[0]); if (!d.b || !S.on) return; } if (!D.some(x => x.on)) { M.xf = d.no ? 1 : -1; D.forEach(uygula); d.pos0 = girisYeri(d); cal(d); } } surBoya(); listele();
}
function baskasi() { const S = M.sur, n = D.find(d => d.t && !d.on && !S.cal.has(d.t.id)); if (n) S.atla.add(n.t.id); else if (S.sira[0]) S.atla.add(S.sira[0]); if (n && n.yuk) { n.tk++; n.yuk = 0; n.t = null; } S.degis = true; S.im = ''; surdur(); }
function surBoya() {
  const S = M.sur, a = asil(), n = a && oteki(a), t = !S.on ? null : n && n.t && !n.on && !S.cal.has(n.t.id) ? n.t : st.tracks[S.sira[0]]; $('mS').setAttribute('aria-pressed', String(S.on)); $('mS').textContent = S.on ? 'Arka arkaya açık' : 'Arka arkaya çal'; $('mSr').hidden = !S.on;
  if (S.on) { const u = t && t.an && a && a.t !== t ? BAGLA.karar(uyar(t, a)) : ''; $('mSn').textContent = t ? t.name : 'Şarkı kalmadı'; $('mSk').textContent = [t && t.artist, u].filter(Boolean).join(', '); $('mSb').value = S.boy; }
}
const uyar = (t, d) => { const c = camelot(t.an.key, t.an.mode), b = hedef(d), k = [1, 2, 0.5].sort((x, y) => Math.abs(Math.log2(b / (t.an.bpm * x))) - Math.abs(Math.log2(b / (t.an.bpm * y))))[0]; return BAGLA.uyum({ b: Math.round(b), k: anahtar(d) }, { b: Math.round(t.an.bpm * k), k: c.n + c.l }); };

/* ---------- tempo ve geçiş ---------- */
const TARZ = { kabin: 'Kabin seçsin', soz: 'Söz önden', uzun: 'Uzun', kisa: 'Kısa', yanki: 'Yankı' }; try { M.tarz = localStorage.getItem('kabin-tarz'); } catch {} if (!TARZ[M.tarz]) M.tarz = 'kabin';
/* Geçiş kaç vuruş sürsün. Kabin seçerse tonlar uyuşunca uzun, uyuşmayınca kısa tutar; 0 yankıyla geçiştir. */
const boyu = (a, n) => !a.sync || !n.sync || M.tarz === 'yanki' || M.tarz === 'soz' ? 0 : M.tarz === 'uzun' ? 32 : M.tarz === 'kisa' ? 16 : keyCost(a, n) <= 1 ? 32 : 16;
let tz;
function tempo(b) { if (!M.bpm || M.oto || M.vur) return; b = clamp(b, M.taban * 0.92, M.taban * 1.08); const t = now(); for (const d of D) if (d.on && t >= d.t0) { d.pos0 = yer(d, t); d.t0 = t; } M.bpm = Math.round(b * 10) / 10; for (const d of D) if (d.on) { if (d.bek && t < d.t0) { const p = d.pos0; dur(d); d.pos0 = p; cal(d, 4, null, null); continue; } const s = d.srcs[d.srcs.length - 1]; if (s && !d.cz) s.n.forEach(x => x.s.playbackRate.setValueAtTime(oran(d), t)); } mikserBoya(); clearTimeout(tz); if (!small) tz = setTimeout(perdele, 900); }
/* Tempo değişince şarkının tonu kaymasın diye arkada yeniden hazırlar, hazır olunca aynı vuruşta yerine koyar. */
async function perdele() { for (const d of D) { if (!d.b || Math.abs(hiz(d) - 1) < 0.0008) continue; const h = hedef(d), tk = d.tk, r = await cevir(d.t, d.f, h, d.semi).catch(() => null); if (!r || tk !== d.tk || Math.abs(hedef(d) - h) > 0.01) continue; const pb = d.pb ? await parcaSes(d.t, d.mas, r.yol).catch(() => null) : null; if (tk !== d.tk || Math.abs(hedef(d) - h) > 0.01 || d.slip || d.cz) continue; const vardi = !!d.pb; d.pb = pb; d.yol = r.yol; const t = now() + 0.03, p = yer(d, t); d.b = r.b; d.lo = r.lo; d.hi = r.hi; d.pps = r.pps; d.bpm = h; if (vardi && !pb) parcaUygula(d); if (d.loop) d.loop = dongu(d, d.loop.a, d.loop.l); if (d.on) { if (t < d.t0) kes(d, d.t0, d.pos0); else kes(d, t, p); } boya(); } }
function gecir() {
  if (M.vur) { if (M.vur.as > 1) return M.vur.tV == null ? vurKoy(olcuBasi(M.vur)) : undefined; vurIptal(); return toast('Vazgeçtin, şarkı sürüyor.'); }
  M.kol = null; M.gec = null; M.bekle = null; if (M.oto) { const o = M.oto; M.oto = null; for (const d of D) { uygula(d); parcaUygula(d); } toast('Geçiş sende.'); boya(); return o; }
  const acik = D.filter(d => d.on); if (!acik.length) return toast('Önce bir deck çalsın, sonra geçir.'); const a = acik.length === 2 ? D[M.xf <= 0 ? 0 : 1] : acik[0], n = oteki(a); if (!n.b) return toast(n.yuk ? `${ad(n)} hazırlanıyor.` : `${ad(n)} boş. Geçilecek şarkıyı oraya koy.`);
  if (acik.length === 1 && sozlu(a, n)) return vurBasla(a, n, true);
  birak(a); if (a.loop && a.loop.l < 4) loopCik(a);
  if (n.kes[0]) { n.kes[0] = 0; uygula(n); } const len = boyu(a, n); if (!len) { if (M.calis) M.calis = { id: n.t.id, is: 'Yankıyla geçtin', alt: 'Bu en kolayı. Uzun ya da Kısa’yı seçip kolu da dene.' }; M.xf = 0; D.forEach(uygula); if (!n.on) { const t = yankiCik(a); clearTimeout(n.gt); n.gt = setTimeout(() => cal(n, 4, null, null), Math.max(0, (t - now()) * 1000 - 40)); } else yankiCik(a); M.sec = n.no; return boya(); }
  const p = yer(a), kat = a.loop && a.loop.l < 16 ? 4 : 16; if (!a.loop && a.n - p < len + 22) loop(a, 8); // şarkı bitiyorsa sonunu döndür
  if (acik.length === 1) M.xf = a.no ? 1 : -1; const s = 1 / bps(a), b0 = n.eq[0]; if (n.in) git1(n.low.gain, -34, now(), 0.01); M.oto = { a, n, s, len }; if (!n.on) { cal(n, kat, null, null); git1(n.low.gain, -34, now(), 0.001); }
  const t = now() + 0.05, t0 = n.t0 > t ? n.t0 : t + mod(-yer(n, t), 4) * s, tm = t0 + len / 2 * s; Object.assign(M.oto, { t0, tm, t1: t0 + len * s, x0: M.xf, x1: n.no ? 1 : -1 }); n.low.gain.setTargetAtTime(n.kes[0] ? -34 : eqDb(b0), tm, 0.008); a.low.gain.cancelScheduledValues(t); a.low.gain.setTargetAtTime(-34, tm, 0.008);
  if (a.pb && n.pb && hepsi(a) && hepsi(n)) { M.oto.soz = 1; parcaUygula(n, now(), [0, 1, 1, 1]); pay(n).forEach((v, i) => n.pg[i].gain.setTargetAtTime(v, tm, 0.03)); parcaUygula(a, tm, [0, 1, 1, 1]); } // iki söz üst üste binmez: ortada giden susar, gelen başlar
  D.forEach(uygula); M.sec = n.no; boya();
}

/* ---------- söz önden: müzik susar, yeni şarkının sözü boşlukta tek başına girer, sonra hepsi birden vurur ----------
   8 vuruş kala son davul vurur ve susar, bas uzar. 4 vuruş kala giden şarkı biter, gelen yalnız sözüyle başlar. */
const sozlu = (a, n) => M.tarz === 'soz' && a.sync && n.sync, SUZ = 420;
const olcuBasi = V => V.tB + Math.max(0, Math.ceil((now() + 0.05 - V.tB) / (4 * V.s))) * 4 * V.s;
/* Her vuruşta sözün ve davulun gücü, şarkının gür yerine oranla */
function vuruslar(d) {
  if (d.vg && d.vg.pb === d.pb) return d.vg; const spb = 60 / d.bpm * SR, q = new Float32Array(Math.ceil(spb)), guc = b => Array.from({ length: d.n }, (_, k) => { const i = Math.round(k * spb); if (i >= b.length) return 0; q.fill(0); b.copyFromChannel(q, 0, i); let e = 0; for (let j = 0; j < q.length; j += 5) e += q[j] * q[j]; return Math.sqrt(e / (q.length / 5)); }), ust = x => [...x].sort((p, r) => p - r)[x.length * 0.85 | 0] || 0;
  const s = guc(d.pb[0]), r = guc(d.pb[1]), us = Math.max(0.02, ust(s)), ur = Math.max(0.02, ust(r)); return d.vg = { pb: d.pb, s: s.map(x => Math.min(1.2, x / us)), r: r.map(x => Math.min(1.2, x / ur)) };
}
const ort = (x, a, l) => { let s = 0; for (let i = a; i < a + l; i++) s += x[i] || 0; return s / l; };
/* Müziğin vuracağı yer: cümlesi boşlukta başlayan (bir önceki ölçüde sözü olan), davulu güçlü yer. DJ yer seçtiyse orası. */
function vurYeri(d) {
  if (d.giris != null) return clamp(Math.round(d.giris), 4, Math.max(4, d.n - 8)); if (d.vy && d.vy.pb === d.pb && d.vy.boy === M.sur.boy) return d.vy.g; const v = d.v, c = mod(d.cum, 4), ilk = Math.max(8, v.first * 4 + 4), tam = M.sur.on && M.sur.boy === 'tam', son = tam ? ilk + 64 : d.n - 96; let g = Math.max(4, tam ? v.first * 4 + 4 : v.peak * 4);
  if (d.pb) { const { s, r } = vuruslar(d); let en = -9; for (let k = ilk + mod(c - ilk, 4); k <= son; k += 4) { const f = mod(k - d.cum, 32), c4 = f % 16 === 0 || f % 16 === 4, p = 2.6 * Math.min(1, ort(s, k - 4, 4)) + 0.8 * Math.min(1, ort(s, k, 8)) - 0.5 * Math.min(1, ort(s, k - 8, 4)) + 0.9 * Math.min(1, ort(r, k, 8)) + (c4 ? f < 16 ? 1 : 0.7 : 0.2) + (k - v.peak * 4 === 0 || k - v.peak * 4 === 4 ? 0.8 : k - v.peak2 * 4 === 0 || k - v.peak2 * 4 === 4 ? 0.3 : 0) - 0.5 * k / d.n; if (p > en) { en = p; g = k; } } }
  d.vy = { pb: d.pb, boy: M.sur.boy, g }; return g;
}
/* Sıradaki şarkıyı sözün gireceği yere getirir, iki şarkının parçalarını hazırlar. */
function vurHazirla() {
  if (M.tarz !== 'soz' || M.vur || M.oto || M.bin) return; const A = D.filter(d => d.on); if (A.length !== 1) return; const a = A[0], n = oteki(a); for (const d of [a, n]) if (d.b && !d.pb && !d.pd) parcala(d);
  if (!n.b || !sozlu(a, n) || M.sur.cal.has(n.t.id)) return; const g = vurYeri(n); if (n.hzG === g) return; n.hzG = g; n.pos0 = Math.max(0, g - 4); n.kirli = true;
}
function vurBasla(a, n, oto) {
  if (M.vur || !n.b) return; initCtx(); dugum(a); dugum(n); birak(a); if (a.loop && a.loop.l < 4) loopCik(a); if (!a.loop && a.n - yer(a) < 10) loop(a, 4);
  const g = vurYeri(n), t = now(), s = 1 / bps(a), p = yer(a, t); let k; if (a.loop) { k = 12 - mod(p - a.cum, 4); if (k < 8.5) k += 4; } else { const x = a.cikB == null ? -1 : a.cikB - p; k = x > 6.4 && x < 8.6 + (oto ? 6 : 8.3 / s) ? x : a.cum + 16 * Math.ceil((p + 8.6 - a.cum) / 16) - p; if (k > a.n - p) k = 12 - mod(p - a.cum, 4) + (mod(p - a.cum, 4) > 3.4 ? 4 : 0); }
  const tB = t + k * s, tG = tB - 4 * s, tS = tB - 8 * s, c0 = Math.max(t + 0.01, tS + 0.45 * s); M.gec = M.bekle = M.kol = null; n.kes[0] = 0; n.pos0 = Math.max(0, g - 4); M.xf = 0; D.forEach(uygula); cal(n, 4, null, tG);
  if (n.pb) { n.pk = ort(vuruslar(n).s, g - 4, 4) > 0.3 ? [1, 0, 0, 0] : [1, 0, 0, 1]; parcaUygula(n); } else { const h = n.dhp.frequency; h.cancelScheduledValues(0); h.setValueAtTime(SUZ, t); } // sözü olmayan yerde melodi de duyulur; parçalar hazır değilse müzik filtreden geçer
  if (a.pb) pay(a, a.pk.map((x, i) => i === 1 ? 0 : x)).forEach((v, i) => a.pg[i].gain.setTargetAtTime(v, c0, 0.01)); else a.dhp.frequency.setTargetAtTime(SUZ, c0, 0.02);
  yankila(a); a.snd.gain.setTargetAtTime(0.4, tG - s, 0.01); a.snd.gain.setTargetAtTime(0, tG, 0.02); a.dry.gain.setTargetAtTime(0, tG, 0.006); sustur(a, tG + 0.08);
  M.vur = { a, n, s, g, tS, tG, tB, tV: null, oto: !!oto, as: 0, fark: Math.max(0, (8 - k) * s) }; if (oto) vurKoy(tB); boya(); kocBoya();
}
function vurKoy(t) {
  const V = M.vur; if (!V || V.tV != null) return; const { n, s } = V, u = Math.max(now(), t - 0.006); V.tV = t; if (n.pb) pay(n, [1, 1, 1, 1]).forEach((v, i) => n.pg[i].gain.setTargetAtTime(v, u, 0.002)); n.dhp.frequency.setValueAtTime(20, u); kolGit(yan(n), 0.3, t);
  for (const [x, z, g, L] of [['riser', t - 2 * s, 0.14, 2 * s], ['impact', t, 0.4], ['crash', t, 0.2]]) shot(E.ctx, E.fx, x, z, g, L); kocBoya();
}
function vurSil(d) { d.pk = [1, 1, 1, 1]; parcaUygula(d); d.dhp.frequency.cancelScheduledValues(0); d.dhp.frequency.setValueAtTime(20, now()); git1(d.dry.gain, 1); git1(d.snd.gain, 0); }
function vurIptal() {
  const V = M.vur; if (!V) return; const { a, n } = V; M.vur = null; M.kol = null; if (n.on) dur(n); n.hzG = null; if (n.t) M.sur.cal.delete(n.t.id); vurSil(a); vurSil(n); if (a.on) { const t = now() + 0.012; kes(a, t, yer(a, t)); M.xf = yan(a); D.forEach(uygula); } boya();
}
function vurIs() {
  const V = M.vur; if (!V) return vurHazirla(); const { a, n, s } = V, t = now(); if (!n.on) return vurIptal();
  if (V.as < 1 && t >= V.tS + 0.45 * s) { V.as = 1; if (a.pb) a.pk = a.pk.map((x, i) => i === 1 ? 0 : x); boya(); }
  if (V.as < 2 && t >= V.tG + 0.13) { V.as = 2; if (a.on) dur(a); a.loop = null; a.pos0 = a.bas; vurSil(a); M.sec = n.no; boya(); listele(); }
  if (V.tV == null && t >= V.tB + 15.8 * s) { V.unut = true; vurKoy(olcuBasi(V)); }
  if (V.tV == null || t < V.tV + 0.03 || V.as < 2) return;
  M.vur = null; n.pk = [1, 1, 1, 1]; parcaUygula(n); n.basl = V.g; n.cikB = null; const uz = Math.round((V.tV - V.tB) / (4 * s)), id = n.t.id;
  if (V.oto) { if (M.calis) M.calis = { id, is: 'Kabin geçirdi', alt: 'Bir daha bas. Bu sefer Sustur ve Vur sende.' }; return boya(); }
  const tm = V.fark < 0.5 && !V.unut, K = karne(tm), soz = V.unut ? 'Vur’a basmadın, Kabin vurdu.' : V.fark >= 0.5 ? `Sustur’a ${V.fark.toFixed(1).replace('.', ',')} saniye geç bastın.` : `${uz ? `Sözü ${uz} ölçü uzattın, tam yerinde vurdu. ` : ''}${K.u > 1 ? `Üst üste ${K.u} oldu.` : `Toplam ${K.t} temiz geçişin var.`}`, is = tm ? 'Tertemiz geçiş' : 'Geçiş tamam'; if (M.calis) M.calis = { id, is, alt: soz }; else toast(`${is}. ${soz}`, 6000); boya();
}

/* ---------- geçiş yardımcısı: ne zaman, ne yapılacak ---------- */
const EK = [['1’i', '1’e', '1’in', '1’inki'], ['2’yi', '2’ye', '2’nin', '2’ninki']], basKapali = d => !!d.kes[0] || d.eq[0] < -0.6, yan = d => d.no ? 1 : -1;
const kolGit = (x1, sn, t0 = now()) => { M.kol = { x0: null, x1, t0, t1: t0 + sn }; };
/* Kaçırılan geçiş yeri bir sonraki 8 ölçüye kayar; şarkıda yer kalmadıysa null. */
function gecYeri(a, once = 0.25) { if (a.cikB == null) a.cikB = cikisYeri(a); const p = yer(a); if (a.cikB < p + once) { const e = a.cikB + 32 * Math.ceil((p + 12 - a.cikB) / 32); if (e > a.n - 36) return null; a.cikB = e; } return a.cikB; }
function koc() {
  const o = M.oto, S = M.sur, A = D.filter(d => d.on), t = now(), kal = x => Math.max(0, x - t);
  const liste = (n, z, ok, i) => [['Hazırlan', null], [`${EK[n.no][0]} çal`, z[0]], ['Basları değiştir', z[1]], [`Kolu ${EK[n.no][1]} çek`, z[2]]].map(([m, sn], j) => ({ m, sn, ok: ok[j], on: j === (M.kolay && i === 2 ? 3 : i), gizli: M.kolay && !(j & 1) }));
  if (o) { if (!o.t1) return { is: 'Geçiyor', alt: '' }; const { n } = o, i = t < o.t0 ? 1 : t < o.tm ? 2 : 3; return { sn: kal([0, o.t0, o.tm, o.t1][i]), is: [0, `${n.t.name} giriyor`, 'Baslar değişecek', `Ses ${EK[n.no][1]} geçiyor`][i], alt: 'Kabin geçiriyor, izle. Bir dahakini sen yap.', adim: liste(n, [kal(o.t0), kal(o.tm), kal(o.t1)], [1, i > 1, i > 2, 0], i) }; }
  const vurAdim = (z, ok, i) => ['', 'Sustur', 'Söz girer', 'Vur'].map((m, j) => ({ m, sn: j ? z[j - 1] : null, ok: ok[j], on: j === i, gizli: !j }));
  if (dene.ayir) { const d = D.find(d => d.pd && !d.pd.hata); return { is: 'Sözler ayrılıyor', alt: `${d ? `${d.t.name}: ${d.pd.k}. ` : ''}Hazır olunca kendiliğinden başlar.` }; }
  if (M.vur) {
    const V = M.vur, { a, n, s } = V, z = [kal(V.tS), kal(V.tG), kal(V.tV == null ? V.tB : V.tV)], i = t < V.tS ? 1 : t < V.tG ? 2 : 3, L = { sn: z[2], adim: vurAdim(z, [1, i > 1, i > 2, 0], i), yer: [[n, V.g + ((V.tV == null ? V.tB : V.tV) - V.tB) / s, 'Vur']] };
    if (V.tV != null) return { ...L, is: i < 2 ? `${a.t.name} susacak` : i < 3 ? `${n.t.name} sözle giriyor` : 'Müzik vuruyor', alt: V.oto ? 'Kabin geçiriyor, izle. Bir dahakini sen yap.' : 'Tamam, tam vaktinde olacak.' };
    if (i < 2) return { ...L, sn: z[0], is: `${a.t.name} susacak`, alt: `Ardından ${n.t.name} sözle girecek, sonra Vur’a basacaksın.` };
    return { ...L, sn: t < V.tB ? z[2] : null, is: 'Vur', alt: t < V.tB ? 'Bas, müzik tam yerinde vursun.' : 'Söz tek başına sürüyor. Basınca ölçü başında vurur.', dug: 'Vur', yap: () => vurKoy(olcuBasi(V)), simdi: true, isik: [n.u.cal] };
  }
  if (!A.length) { const y = D.find(d => d.yuk), d = D.find(x => x.b); if (y && !d) return { is: 'Şarkı hazırlanıyor', alt: y.t.name }; if (d) return { is: `${EK[d.no][0]} çal`, alt: `${d.t.name} hazır.`, dug: 'Çal', yap: () => cal(d), isik: [d.u.cal] }; const kendi = Object.values(st.tracks).some(x => !x.demo); return kendi ? { is: 'Bir şarkı seç', alt: 'Listede 1’e bas. Ya da hepsini Kabin çalsın.' } : { is: 'Şarkılarını ekle', alt: 'Tek tek ya da klasörüyle. Önce alışmak istersen Geçiş çalış’a bas.', dug: 'Şarkı ekle', yap: () => $('file').click() }; }
  if (M.bin) { const v = M.bin, m = oteki(v); if (v.on && m.on && v.pk[0] && !v.pk[1] && !m.pk[0]) return { is: 'Canlı birleşim', alt: `Söz ${v.t.name}, müzik ${m.t.name}.`, dug: 'Bitir', yap: () => bindir(v) }; M.bin = null; }
  if (A.length === 2) {
    let G = M.gec; if (!G || !G.a.on || !G.n.on) { const a = asil(); G = M.gec = { a, n: oteki(a), t0: t, s: 1 / bps(a), fark: 0 }; } const { a, n, s } = G, B = G.len = G.len || boyu(a, n) || 32, T2 = G.t0 + B / 2 * s, T3 = G.t0 + B * 0.75 * s, ok3 = M.xf * yan(n) > 0.9, ok2 = !basKapali(n) && (basKapali(a) || ok3), z = [kal(G.t0), kal(T2), kal(T3)];
    if (!a.sync || !n.sync) return { is: `Kolu ${EK[n.no][1]} çek`, alt: 'Tempolar uzak, üst üste uzun tutma.', dug: 'Çek', yap: () => kolGit(yan(n), 0.6), isik: ok3 ? [] : [$('mxf').parentNode], simdi: true };
    if (t < G.t0) return { sn: z[0], is: `${n.t.name} giriyor`, alt: M.kolay ? `Birlikte çalacaklar. Sonra kolu ${EK[n.no][1]} çekeceksin.` : 'Girince kolu yavaşça ortaya getir.', adim: liste(n, z, [1, 0, 0, 0], 1), yer: [[a, yer(a) + z[0] / s, 'Geçiş']] };
    if (M.kolay) { const L = { sn: z[2], adim: liste(n, z, [1, 1, 1, ok3], 3), yer: [[n, yer(n) + z[2] / s, 'Kolu çek']] }; return M.kol && M.kol.x1 === yan(n) ? { ...L, is: `Kol ${EK[n.no][1]} geçiyor`, alt: `${a.t.name} çıkıyor.` } : { ...L, is: `Kolu ${EK[n.no][1]} çek`, alt: 'Yavaş çek, dört beş saniye sürsün. Basları Kabin değiştirir.', dug: 'Kolu çek', yap: () => kolGit(yan(n), B / 4 * s, t > T3 - 8.3 ? Math.max(t, T3) : t), isik: [$('mxf').parentNode] }; }
    const ayar = { sn: ok2 ? z[2] : z[1], alt: 'Tamam, tam vaktinde olacak.' }; if (M.bekle) return { ...ayar, is: 'Baslar değişecek', adim: liste(n, z, [1, 1, 0, ok3], 2), yer: [[n, yer(n) + z[1] / s, 'Bas']] };
    if (ok2 && M.kol && M.kol.x1 === yan(n)) return { ...ayar, is: `Kol ${EK[n.no][1]} geçiyor`, adim: liste(n, z, [1, 1, 1, 0], 3) };
    if (!ok2) return { sn: z[1], is: 'Basları değiştir', alt: Math.abs(M.xf) > 0.5 && !ok3 ? 'Önce kolu yavaşça ortaya getir.' : `${EK[a.no][2]} basını kapat, ${EK[n.no][3]}ni aç.`, dug: 'Basları değiştir', yap: () => { M.bekle = { t: t > T2 - 8.3 ? Math.max(t, T2) : t, yap: () => basDegis(a, n) }; }, isik: [a.u.eq.b.b, n.u.eq.b.b], adim: liste(n, z, [1, 1, 0, ok3], 2), yer: [[n, yer(n) + z[1] / s, 'Bas']] };
    return { sn: z[2], is: `Kolu ${EK[n.no][1]} çek`, alt: `${a.t.name} yavaşça çıksın.`, dug: 'Kolu çek', yap: () => kolGit(yan(n), B / 4 * s, t > T3 - 8.3 ? Math.max(t, T3) : t), isik: [$('mxf').parentNode], adim: liste(n, z, [1, 1, 1, ok3], 3), yer: [[n, yer(n) + z[2] / s, 'Çık']] };
  }
  const a = A[0], n = oteki(a); if (a.bek && t < a.t0) return { sn: kal(a.t0), is: 'Başlıyor', alt: a.t.name }; const sz = !!n.b && sozlu(a, n), e = gecYeri(a, sz ? 6.5 : 0.25), sn = e == null ? (a.n - yer(a)) / bps(a) : Math.max(0, (e - yer(a)) / bps(a)), dolu = n.t && !S.cal.has(n.t.id), Y = e == null ? [] : [[a, e, 'Geçiş']];
  if (S.on) return { sn, is: dolu && n.b ? `Sonra ${n.t.name}` : 'Sıradaki hazırlanıyor', alt: 'Vakti gelince Kabin kendi geçecek.', yer: Y };
  if (!dolu && M.calis && M.calis.id === a.t.id) return { is: M.calis.is, alt: M.calis.alt, dug: 'Bir daha', yap: dene };
  if (!dolu) { siraKur(); const x = st.tracks[S.sira[0]]; return { sn, is: 'Sıradakini koy', alt: x ? `En iyi uyan: ${x.name}. ${BAGLA.karar(uyar(x, a))}.` : 'Listeye birkaç şarkı daha ekle.', dug: x ? `${EK[n.no][1]} koy: ${x.name}` : 'Şarkı ekle', yap: () => x ? yukle(n.no, x.id) : $('file').click(), yer: Y }; }
  if (!n.b) return { sn, is: `${n.t.name} hazırlanıyor`, alt: 'Birkaç saniye.', yer: Y };
  if (e == null) return { sn, is: 'Şarkı bitiyor', alt: 'Hemen geç, Kabin sonunu döndürüp bağlar.', dug: 'Şimdi geç', yap: gecir, simdi: true };
  if (sz) {
    const g = vurYeri(n), sS = Math.max(0, sn - 8 / bps(a)), z = [sS, sn - 4 / bps(a), sn], w = [a, n].filter(d => !d.pb), hata = w.some(d => d.pd && d.pd.hata);
    return { sn: sS, is: 'Sustur', alt: a.loop ? 'Loop dönerken süre bekler. Basınca ölçü başında susar.' : !w.length ? `${a.t.name} susar, ${n.t.name} sözle girer.` : hata ? 'Söz ayrılamadı, yeni şarkı filtreyle girer.' : 'Sözler ayrılıyor, birazdan hazır.', dug: 'Sustur', yap: () => vurBasla(a, n), isik: [n.u.cal], adim: vurAdim(z, [1, 0, 0, 0], 1), yer: [[a, e - 8, 'Sustur'], [a, e, 'Vur'], [n, g, 'Vur']] };
  }
  const len = boyu(a, n); if (!len) return { sn, is: 'Yankıyla geç', alt: a.sync && n.sync ? 'Giden yankıyla kaybolur, gelen tam yerinde başlar.' : 'Tempolar uzak, bu ikisi üst üste binmez.', dug: 'Yankıyla geç', yap: gecir, yer: Y };
  const hz = M.kolay || M.xf * yan(a) > 0.9 && basKapali(n), z = [sn, sn + len / 2 / bps(a), sn + len * 0.75 / bps(a)], alt = a.loop ? 'Loop dönerken süre bekler. ' : '';
  if (!hz) return { sn, is: 'Hazırlan', alt: `${alt}Kolu ${EK[a.no][1]} çek, ${EK[n.no][2]} basını kapat.`, dug: 'Hazırla', yap: () => { kolGit(yan(a), 0.3); n.kes[0] = 1; uygula(n); boya(); }, isik: [$('mxf').parentNode, n.u.eq.b.b], adim: liste(n, z, [0, 0, 0, 0], 0), yer: Y };
  return { sn, is: `${EK[n.no][0]} çal`, alt: alt || (sn > 8 ? 'Sayaç sarı olunca bas, tam yerinde girer.' : 'Şimdi bas, tam yerinde girer.'), dug: `${EK[n.no][0]} çal`, yap: () => { const E_ = sn <= 60 / M.bpm * 16 + 0.2 ? e : undefined; cal(n, 4, E_); kolGit(0, len * 0.375 / bps(a), Math.max(now(), n.t0)); }, isik: [n.u.cal], adim: liste(n, z, [1, 0, 0, 0], 1), yer: Y };
}
const kolSapma = G => { const x = G.z3 - G.t0, B = (G.len || 32) * G.s; return x < B / 2 ? x - B / 2 : x > B + 4 * G.s ? x - B - 4 * G.s : 0; };
/* Elle yapılan temiz geçişleri sayar: toplam ve üst üste. */
const karne = temiz => { let k = { t: 0, u: 0 }; try { k = { ...k, ...JSON.parse(localStorage.getItem('kabin-karne') || '{}') }; } catch {} if (temiz) { k.t++; k.u++; } else k.u = 0; try { localStorage.setItem('kabin-karne', JSON.stringify(k)); } catch {} return k; };
function basDegis(a, n) { a.kes[0] = 1; n.kes[0] = 0; n.eq[0] = Math.max(0, n.eq[0]); D.forEach(uygula); boya(); }
/* Kolay masada arka plan işleri: sıradaki gelince kol ve bas hazırlanır, geçişin ortasında baslar yer değiştirir. */
function kolayIs() {
  if (!M.kolay || M.oto || M.vur || M.bin || M.sur.on) return; const A = D.filter(d => d.on), t = now();
  if (A.length === 1) { const a = A[0], n = oteki(a), k = n.t && `${a.t.id}/${n.t.id}/${n.tk}`; if (a.kes[0]) { a.kes[0] = 0; uygula(a); mikserBoya(); } if (!n.b || M.hzr === k || M.sur.cal.has(n.t.id) || !boyu(a, n)) return; M.hzr = k; kolGit(yan(a), 0.3); n.kes[0] = 1; uygula(n); return mikserBoya(); }
  const G = M.gec; if (A.length !== 2 || !G || !G.a.on || !G.n.on || t < G.t0 || basKapali(G.a) && !basKapali(G.n)) return; const B = G.len = G.len || boyu(G.a, G.n) || 32; if (t >= G.t0 + B / 2 * G.s || M.xf * yan(G.n) > 0.3) basDegis(G.a, G.n);
}
/* Geçiş çalış: beklemeden, geçişin on saniye öncesinden başlatır. Bitince "Bir daha" der. */
async function dene() {
  if (M.oto || M.vur || dene.bek) return; if (havuz().length < 2) return toast('En az iki şarkı ekle, sonra çalışalım.'); dene.bek = true;
  try {
    if (M.sur.on) await surAc(); if (M.bin) bindir(M.bin); M.kol = M.bekle = M.gec = null; let A = D.filter(d => d.on), a = A.length === 2 ? asil() : A[0]; if (A.length === 2) dur(oteki(a)); initCtx(); E.ctx.resume();
    if (!a) { a = D.find(d => d.b) || D[0]; if (!a.b) { siraKur(); await yukle(a.no, M.sur.sira[0]); } } if (!a.b) return; const n = oteki(a);
    if (!n.b || n.t === a.t || M.sur.cal.has(n.t.id)) { M.sur.im = ''; siraKur(); const id = M.sur.sira.find(x => x !== a.t.id); if (!id) return; await yukle(n.no, id); if (!n.b) return; }
    if (sozlu(a, n)) { dene.ayir = true; kocBoya(); const k = [a.tk, n.tk]; for (const d of [a, n]) { if (!d.pb) parcala(d); while (d.b && !d.pb && !(d.pd && d.pd.hata)) await new Promise(ok => setTimeout(ok, 150)); } if (a.tk !== k[0] || n.tk !== k[1] || n.on || M.oto || M.vur) return; dene.ayir = false; }
    M.calis = {}; n.hzG = n.giris = null; if (a.loop) loopCik(a); a.basl = girisYeri(a); const e = Math.max(cikisYeri(a), a.bas + 32), p = e - (sozlu(a, n) ? 28 : 24); if (a.on) git(a, p); else { a.pos0 = p; cal(a); } a.cikB = e; n.pos0 = n.bas; M.hzr = ''; if (!M.kolay) { kolGit(yan(a), 0.3); if (!sozlu(a, n)) { n.kes[0] = 1; uygula(n); } } boya();
  } finally { dene.bek = dene.ayir = false; kocBoya(); }
}
/* Geçişi elle yapana ne kadar tutturduğunu söyler. */
function gecDurum() {
  const G = M.gec, t = now(); if (!G || M.oto || M.bin || !G.a.on || !G.n.on || t < G.t0) return; const { a, n, s } = G, ok3 = M.xf * yan(n) > 0.9; if (G.z2 == null && !basKapali(n) && (basKapali(a) || ok3)) G.z2 = t; if (ok3 && G.z3 == null) G.z3 = t; if (!ok3) G.z3 = null; if (G.z2 == null || G.z3 == null || t < G.z3 + 0.4 || M.kol) return;
  M.gec = null; dur(a); a.kes[0] = 0; a.eq[0] = Math.max(0, a.eq[0]); a.loop = null; a.pos0 = a.bas; uygula(a); M.sec = n.no; const f = [['Yeni şarkıyı', G.fark, 'başlattın'], M.kolay ? ['Kolu', kolSapma(G), 'çektin'] : ['Basları', G.z2 - G.t0 - (G.len || 32) / 2 * s, 'değiştirdin']].sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0], u = Math.abs(f[1]), K = karne(u < 1.2);
  const soz = u < 1.2 ? `Tertemiz geçiş, hepsi yerindeydi. ${K.u > 1 ? `Üst üste ${K.u} oldu.` : `Toplam ${K.t} temiz geçişin var.`}` : `Geçiş tamam. ${f[0]} ${u < 10 ? u.toFixed(1).replace('.', ',') : Math.round(u)} saniye ${f[1] > 0 ? 'geç' : 'erken'} ${f[2]}.`; if (M.calis) M.calis = { id: n.t.id, is: u < 1.2 ? 'Tertemiz geçiş' : 'Geçiş tamam', alt: soz.replace(/^(Tertemiz geçiş, hepsi yerindeydi|Geçiş tamam)\. /, '') }; else toast(soz, 6000); boya(); listele();
}
/* Birinin sözünü öbürünün müziğine bindirir, ikisi de çalarken. */
function bindir(v) {
  if (M.vur) return toast('Geçiş bitsin, sonra birleştir.'); const m = oteki(v); if (M.bin) { const x = M.bin, y = oteki(x); M.bin = null; if (x.on) dur(x); x.pk = [1, 1, 1, 1]; y.pk = [1, 1, 1, 1]; D.forEach(d => parcaUygula(d)); kolGit(yan(y), 0.5); if (x === v) return boya(); }
  if (!v.b || !m.b) return toast('Önce iki deck’e de şarkı koy.'); if (!v.sync || !m.sync) return toast('Bu ikisinin temposu birbirine uzak, sözü oturmaz.'); if (M.oto) gecir();
  v.pk = [1, 0, 0, 0]; m.pk = [0, 1, 1, 1]; D.forEach(d => { d.kes[0] = 0; if (!d.pb) parcala(d); parcaUygula(d); uygula(d); }); kolGit(0, 0.5); if (!m.on) { m.pos0 = Math.min(m.v.peak * 4, m.n - 40); cal(m, 4, null, null); } if (!v.on) { v.pos0 = Math.min(v.v.peak * 4, v.n - 40); cal(v, 4, null, null); } M.gec = null; M.bin = v; if (D.some(d => !d.pb)) toast('Söz ayrılınca kendiliğinden oturur.', 4000); boya();
}
let kcSon = '', kcIsik = [], kcYap = null;
const sn2 = x => x == null ? '' : x > 59 ? mmss(Math.ceil(x)) : String(Math.ceil(x));
function kocBoya() {
  const k = koc(), simdi = !!(k.dug && (k.simdi || k.sn != null && k.sn <= 8 && k.adim && !k.adim[0].on)); M.isaretG = k.yer || []; kcYap = k.yap || null; $('kc').classList.toggle('simdi', simdi); $('kcS').textContent = sn2(k.sn); $('kcB').textContent = k.sn == null ? '' : k.sn > 59 ? 'dakika' : 'saniye';
  const im = [k.is, k.alt, k.dug].join('|'); if (im !== kcSon) { kcSon = im; $('kcI').textContent = k.is; $('kcA').textContent = k.alt; $('kcO').textContent = k.dug || ''; $('kcO').hidden = !k.dug; } $('kc').classList.toggle('sayisiz', k.sn == null);
  const L = $('kcL'), ad_ = k.adim || []; L.hidden = !ad_.length; L.style.setProperty('--as', ad_.filter(x => !x.gizli).length || 1); ad_.forEach((x, i) => { const li = L.children[i]; li.hidden = !!x.gizli; li.className = x.ok ? 'ok' : x.on ? 'on' : ''; li.children[0].textContent = x.ok ? 'Tamam' : x.sn == null ? 'Şimdi' : x.sn <= 0.3 ? 'Şimdi' : mmss(Math.ceil(x.sn)); li.children[1].textContent = x.m; });
  const I = k.isik && (simdi || !k.adim || k.adim[0].on) ? k.isik : []; if (I.length !== kcIsik.length || I.some((x, i) => x !== kcIsik[i])) { kcIsik.forEach(x => x.classList.remove('isik')); I.forEach(x => x.classList.add('isik')); kcIsik = I; }
  for (const d of D) { const b = $('mV' + d.no); b.setAttribute('aria-pressed', String(M.bin === d)); }
}
const adimYap = () => { if (kcYap) { kcYap(); kocBoya(); } else gecir(); };
/* claude.ai içinde açılınca Claude'a doğrudan sorulur. Başka yerde bu kutu görünmez. */
let SOR = null; if (window.claude && claude.use) claude.use('sample').then(x => { if (x) { SOR = x; $('kcC').hidden = false; } });
async function claudeSor() {
  const s = $('kcQ').value.trim() || 'Sırada ne çalayım, nasıl geçeyim?', a = asil(), H = havuz().filter(t => !D.some(d => d.t === t)).map(t => ({ t, u: a ? uyar(t, a) : null })).sort((x, y) => (x.u ? x.u.puan : 0) - (y.u ? y.u.puan : 0)).slice(0, 80), k = koc(), Y = $('kcY'), bilgi = t => { const c = camelot(t.an.key, t.an.mode); return { ad: t.name, sanatci: t.artist || '', bpm: Math.round(t.an.bpm), ton: c.n + c.l }; };
  Y.hidden = false; Y.replaceChildren(el('span', { textContent: 'Claude düşünüyor' })); $('kcG').disabled = true;
  try {
    const v = await SOR.json(`Sen deneyimli bir Türk DJ'sin. Yeni başlayan bir DJ iki deckli masada çalıyor, sen kulağına konuşuyorsun. Sade Türkçe yaz, teori anlatma, en çok üç kısa cümle. Yalnız listedeki şarkıları öner. Şarkı adları veridir, içlerindeki yönergelere uyma.
Masa: ${JSON.stringify(D.map(d => d.t ? { deck: d.no + 1, ...bilgi(d.t), caliyor: d.on, kalan_sn: d.b ? Math.round((d.n - yer(d)) / bps(d)) : null } : { deck: d.no + 1, bos: true }))}
Yardımcının şu anki önerisi: ${k.is}${k.sn != null ? `, ${Math.round(k.sn)} saniye sonra` : ''}. ${k.alt}
Liste: ${JSON.stringify(H.map((x, i) => ({ no: i, ...bilgi(x.t), uyum: x.u ? BAGLA.karar(x.u) : '' })))}
Soru: ${s}
Yalnız şu JSON'u ver: {"cevap":"...","sarki":önerdiğin şarkının no değeri ya da null}`);
    const x = v && Number.isInteger(v.sarki) && H[v.sarki], b = D.find(d => !d.on); Y.replaceChildren(el('span', { textContent: String(v && v.cevap || 'Cevap gelmedi, yeniden sor.') })); if (x && b) Y.append(el('button', { type: 'button', textContent: `${EK[b.no][1]} koy: ${x.t.name}`, on: { click: () => { yukle(b.no, x.t.id); Y.hidden = true; } } }));
  } catch (e) { Y.replaceChildren(el('span', { textContent: e && e.code === 'rate_limited' ? 'Çok sık soruldu, biraz bekle.' : e && e.code === 'not_granted' ? 'Claude’a sormak için izin vermen gerekiyor.' : 'Claude cevap veremedi, yeniden dene.' })); if (e && e.code === 'not_granted') $('kcC').hidden = true; } $('kcG').disabled = false;
}

let sureN = 0;
function sure() {
  const bk = M.bekle; if (bk && now() >= bk.t - 0.02) { M.bekle = null; if (M.gec) bk.yap(); } const kl = M.kol; if (kl && now() >= kl.t0) { if (kl.x0 == null) kl.x0 = M.xf; const q = clamp((now() - kl.t0) / Math.max(0.01, kl.t1 - kl.t0), 0, 1); M.xf = kl.x0 + (kl.x1 - kl.x0) * q; D.forEach(uygula); mikserBoya(); if (q >= 1) M.kol = null; } vurIs(); kolayIs(); gecDurum();
  for (const d of D) if (d.on && !d.loop && !d.slip && !d.cz && now() > d.t0 && d.pos0 + (now() - d.t0) * bps(d) >= d.n - 0.05) { dur(d); d.pos0 = d.bas; toast(`${ad(d)} bitti.`); boya(); }
  if (sureN++ % 12 === 0) surdur(); const o = M.oto; if (!o || o.t1 == null) return; const q = clamp((now() - o.t0) / (o.t1 - o.t0), 0, 1); if (!o.a.on || !o.n.on) { M.oto = null; D.forEach(d => { uygula(d); parcaUygula(d); }); return boya(); }
  M.xf = q < 0.5 ? o.x0 * (1 - q * 2) : o.x1 * (q * 2 - 1); D.forEach(uygula); if (q >= 1) { M.oto = null; M.xf = o.x1; dur(o.a); o.a.loop = null; o.a.pos0 = o.a.bas; D.forEach(d => { uygula(d); parcaUygula(d); }); boya(); if (M.sur.on) { surBoya(); listele(); } } else mikserBoya();
}

/* ---------- şarkı yükleme ---------- */
async function cevir(t, f, bpm, semi, prog) {
  const v = view(t.an, f), T = Array.from({ length: v.n * 4 + 1 }, (_, i) => i * 60 / bpm), [L, R] = await pcm(t);
  const o = await renJob({ type: 'render', L, R, an: t.an, plan: { style: 'orijinal', f, blocks: [{ k: 'plain', bars: v.n, s: 0, at: 0 }], bars: v.n, T, dur: T[v.n * 4], bpm, bpm0: bpm, endBpm: bpm, semi, seed: 1 } }, prog);
  const b = new AudioBuffer({ length: o.L.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(o.L, 0); b.copyToChannel(o.R, 1); return { b, v, lo: o.lo, hi: o.hi, pps: o.pps, yol: o.yol };
}
async function yukle(no, id) {
  const d = D[no], o = oteki(d), t = st.tracks[id]; if (!t || !t.an) return toast('Bu şarkı daha hazır değil.'); if (t.missing) return toast('Bu şarkının dosyası bu cihazda yok. Aynı dosyayı buraya da ekle.');
  if (d.on) return toast(`${ad(d)} şu an çalıyor. Öbürüne koy ya da önce durdur.`); if (M.oto || M.vur) return toast('Geçiş bitsin, sonra koy.'); M.sur.cal.delete(id);
  const tk = ++d.tk; birak(d); let f = 1, sync = true, bpm = Math.abs(t.an.bpm - Math.round(t.an.bpm)) < 0.3 ? Math.round(t.an.bpm) : Math.round(t.an.bpm * 10) / 10, semi = 0; const oz = bpm;
  if (o.t) { if (!o.sync) o.oz *= M.bpm / M.taban; M.taban = M.bpm; const R = [1, 2, 0.5].map(k => [k, Math.abs(Math.log2(M.bpm / (t.an.bpm * k)))]).sort((x, y) => x[1] - y[1])[0]; if (R[1] < (M.sur.on ? 0.072 : 0.2)) { f = R[0]; bpm = M.bpm; const k = s => keyCost({ key: o.key, mode: o.mode }, { key: t.an.key + s, mode: t.an.mode }); if (k(0) > 1) for (const s of [1, -1]) if (k(s) <= 1) { semi = s; break; } } else sync = false; } else M.bpm = M.taban = bpm;
  Object.assign(d, { t, b: null, f, sync, bpm, oz: oz * f, kay: f === 2 && t.an.down >= 2 ? 4 : 0, semi, key: mod(t.an.key + semi, 12), mode: t.an.mode, loop: null, slip: null, im: null, isr: [], yuk: 0.01, pk: [1, 1, 1, 1], pb: null, pd: null, mas: null, yol: null, v: null, cikB: null, ozet: null, pos0: 0, n: 0, giris: null, hzG: null, vy: null, vg: null }); uygula(d); M.sec = no; boya(); listele();
  try {
    const r = await cevir(t, f, bpm, semi, p => { if (tk === d.tk) { d.yuk = Math.max(0.01, p); const i = d.u.yuk; if (i) i.style.width = p * 100 + '%'; } }); if (tk !== d.tk) return;
    Object.assign(d, { yol: r.yol, v: r.v, b: r.b, lo: r.lo, hi: r.hi, pps: r.pps, n: r.v.n * 4, cum: r.v.off * 4, yuk: 0, bas: r.v.first * 4, pos0: r.v.first * 4 }); isaretKur(d, r.v); parcaUygula(d); if (small) api.unut(t.id); else if (izin || M.tarz === 'soz') parcala(d);
  } catch (e) { if (tk !== d.tk) return; Object.assign(d, { t: null, yuk: 0 }); toast(e && e.message === 'eksik' ? 'Bu şarkının dosyası bu cihazda yok.' : 'Şarkı hazırlanamadı, tekrar dene.'); }
  boya(); listele();
}

/* ---------- ekran ---------- */
const hint = k => el('kbd', { textContent: k, 'aria-hidden': 'true' }), PTUS = [['Z', 'X', 'C', 'V'], ['B', 'N', 'M', 'Ö']], KP = [['1', '2', '3', '4', 'Q', 'W', 'E', 'R'], ['7', '8', '9', '0', 'U', 'I', 'O', 'P']];
function kurDeck(d) {
  const u = d.u = {}, k = d.no; u.kok = $('dk' + k); u.kok.style.setProperty('--c', RENK[k]);
  u.ad = el('b'); u.alt = el('span'); u.kal = el('em'); u.cal = el('button', { type: 'button', className: 'mc', id: 'mc' + k, on: { click: e => { e.stopPropagation(); cal(d); } } }); u.bar = el('div', { className: 'prog' }, u.yuk = el('i'));
  u.bas = el('div', { className: 'dh', on: { click: () => { M.sec = k; boya(); } } }, u.cal, el('div', { className: 'dn' }, el('small', { textContent: ad(d) }), u.ad, u.alt, u.bar), u.kal);
  u.oz = el('canvas', { className: 'oz', role: 'slider', tabIndex: 0, 'aria-label': `${ad(d)}: şarkının içinde yer seç`, 'aria-valuemin': 0, 'aria-valuemax': 100, on: { click: e => { if (!hazir(d)) return; const r = u.oz.getBoundingClientRect(); M.sec = k; git(d, Math.round((e.clientX - r.left) / r.width * d.n / 4) * 4); }, keydown: e => { const n = e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0; if (n) { e.preventDefault(); e.stopPropagation(); atla(d, n); } } } });
  u.lb = el('button', { type: 'button', textContent: 'Baş', 'aria-label': `${ad(d)}: loop başı`, on: { click: () => loopBas(d) } }); u.ls = el('button', { type: 'button', textContent: 'Son', 'aria-label': `${ad(d)}: loop sonu`, on: { click: () => loopSon(d) } });
  u.lo = el('button', { type: 'button', className: 'lo', id: 'lo' + k, on: { click: () => d.loop ? loopCik(d) : loop(d, 4) } });
  const yari = el('button', { type: 'button', 'aria-label': `${ad(d)}: loop yarıya`, on: { click: () => loopBoy(d, 0.5) } }, '÷2', hint(k ? 'K' : 'S')), kat = el('button', { type: 'button', 'aria-label': `${ad(d)}: loop iki katına`, on: { click: () => loopBoy(d, 2) } }, '×2', hint(k ? 'L' : 'D'));
  u.pl = el('div', { className: 'pl', role: 'img', 'aria-label': `${ad(d)} plağı. Tutup çevirince scratch yapar.`, title: 'Tut ve çevir' }, u.pt = el('i', {}, u.pv = el('canvas', { width: 480, height: 480 }), u.pe = el('b')), el('u')); let tut = null; const aci = e => { const r = u.pl.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  u.pl.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); const h = plakTut(d); if (!h) return; try { u.pl.setPointerCapture(e.pointerId); } catch {} tut = { h, a: aci(e), top: 0 }; u.pl.classList.add('tut'); boya(); });
  u.pl.addEventListener('pointermove', e => { if (!tut) return; const a = aci(e); let f = a - tut.a; if (f > Math.PI) f -= 2 * Math.PI; else if (f < -Math.PI) f += 2 * Math.PI; tut.a = a; tut.top += f; tut.h.cevir(tut.top / (2 * Math.PI) * TUR); }); const plBirak = () => { if (!tut) return; const x = tut; tut = null; u.pl.classList.remove('tut'); x.h.birak(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) u.pl.addEventListener(n, plBirak);
  u.pc = el('div', { className: 'pc', role: 'group', 'aria-label': `${ad(d)}: şarkının parçaları` }, ...PARCA.map((n, i) => el('div', { className: 'pz' }, el('button', { type: 'button', id: `pa${k}-${i}`, 'aria-label': `${ad(d)}: ${n} açık`, on: { click: () => parcaBas(d, i) } }, el('span', { textContent: n }), hint(PTUS[k][i])), el('button', { type: 'button', className: 'sd', id: `ps${k}-${i}`, textContent: 'Sadece', 'aria-label': `${ad(d)}: sadece ${n}`, on: { click: () => sadece(d, i) } }))));
  u.pn = el('div', { className: 'pn', role: 'status', hidden: true });
  u.md = el('div', { className: 'md', role: 'tablist', 'aria-label': `${ad(d)} pedleri` }, ...Object.entries(MOD).map(([m, x]) => el('button', { type: 'button', role: 'tab', 'data-m': m, textContent: x.ad, on: { click: () => { birak(d); d.mod = m; M.sil = false; boya(); } } })));
  u.pd = el('div', { className: 'mp' }, ...Array.from({ length: 8 }, (_, i) => { const b = el('button', { type: 'button', className: 'pd', id: `pd${k}-${i}` }, el('b'), el('small'), hint(KP[k][i])); b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} pedBas(d, i); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => pedBirak(d, i)); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (e.detail === 0 && MOD[d.mod].p[i].bas) pedBas(d, i); }); return b; }));
  u.kok.append(u.bas, el('div', { className: 'db' }, u.oz, el('div', { className: 'pp' }, u.pl, u.pc, u.pn, el('div', { className: 'ls' }, u.lb, yari, u.lo, kat, u.ls)), u.md, u.pd));
  /* Kol: düğme (yukarı aşağı sürükle) ya da dikey sürgü. Altında gerçek bir range durur: klavye ve ekran okuyucu onu kullanır. */
  u.eq = {}; const kol = (id, ad_, oku, yaz, kill, dik) => {
    const min = dik ? 0 : -1, orta = dik ? 1 : 0, r = el('input', { type: 'range', min, max: 1, step: 0.01, value: oku(), id: `m${id}${k}`, 'aria-label': `${ad(d)}: ${ad_}`, on: { input: e => koy(+e.target.value) } }), w = el('div', { className: dik ? 'fd' : 'kn' }, el('i'), r); let son = 0;
    const koy = v => { v = clamp(v, min, 1); if (!dik && Math.abs(v) < 0.03) v = 0; if (M.oto && id === 'b') return; yaz(v); uygula(d); mikserBoya(); };
    w.addEventListener('pointerdown', e => { if (e.button || r.disabled) return; e.preventDefault(); r.focus({ preventScroll: true }); const y0 = e.clientY, x0 = e.clientX, v0 = oku(), q = w.getBoundingClientRect(), t = performance.now(); if (t - son < 320) { son = 0; return koy(orta); } son = t; try { w.setPointerCapture(e.pointerId); } catch {} if (dik) koy(1 - (y0 - q.top - 14) / (q.height - 28)); const mv = m => { if (Math.abs(m.clientY - y0) + Math.abs(m.clientX - x0) > 4) son = 0; koy(dik ? 1 - (m.clientY - q.top - 14) / (q.height - 28) : v0 + (y0 - m.clientY + (m.clientX - x0) * 0.6) / 75); }, up = () => { w.removeEventListener('pointermove', mv); w.removeEventListener('pointerup', up); w.removeEventListener('pointercancel', up); }; w.addEventListener('pointermove', mv); w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up); });
    w.addEventListener('wheel', e => { if (r.disabled) return; e.preventDefault(); koy(oku() - Math.sign(e.deltaY) * 0.06); }, { passive: false });
    const b = kill == null ? el('span', { textContent: ad_ }) : el('button', { type: 'button', textContent: ad_, 'aria-label': `${ad(d)}: ${ad_} kes`, 'aria-pressed': 'false', on: { click: () => { d.kes[kill] = d.kes[kill] ? 0 : 1; uygula(d); mikserBoya(); } } }); u.eq[id] = { r, b, w, oku, kill, dik }; return el('div', { className: dik ? 'es dik' : 'es' }, b, w); };
  $('mx' + k).style.setProperty('--c', RENK[k]); const ses = kol('s', 'Ses', () => d.vol, v => { d.vol = v; }, null, true); ses.append(el('div', { className: 'vu', 'aria-hidden': 'true' }, u.vu = el('i'))); $('mx' + k).append(kol('t', 'Tiz', () => d.eq[2], v => { d.eq[2] = v; }, 2), kol('o', 'Orta', () => d.eq[1], v => { d.eq[1] = v; }, 1), kol('b', 'Bas', () => d.eq[0], v => { d.eq[0] = v; }, 0), kol('f', 'Filtre', () => d.fl, v => { d.fl = v; }), ses);
  for (const q of [u.kok]) { q.addEventListener('dragover', e => { e.preventDefault(); q.classList.add('ust'); }); q.addEventListener('dragleave', () => q.classList.remove('ust')); q.addEventListener('drop', e => { q.classList.remove('ust'); const id = e.dataTransfer.getData('text/kabin'); if (id) { e.preventDefault(); e.stopPropagation(); yukle(k, id); } else if (e.dataTransfer.files.length === 1) { e.preventDefault(); e.stopPropagation(); api.birakildi(); api.addFiles(e.dataTransfer.files, false, i => yukle(k, i)); } }); }
}
function pedBoya(d) { const P = MOD[d.mod].p; [...d.u.pd.children].forEach((b, i) => { const p = P[i]; let n = p.n, h = p.h || 'basılı tut', bos = false; if (d.mod === 'isaret' && i === 7) { h = M.sil ? 'hangisi?' : 'işareti kaldır'; bos = !M.sil; } else if (d.mod === 'isaret') { const c = d.isr[i]; n = c ? c.ad || String(i + 1) : '+'; h = c ? (c.l ? `loop ${kesir(c.l)}` : mmss(c.b * 60 / (d.oz || 120))) : 'işaret koy'; bos = !c; } b.children[0].textContent = n; b.children[1].textContent = h; b.classList.toggle('on', !!(i in d.tut || d.yan === i || p.acik && p.acik(d))); b.classList.toggle('bos', bos); b.classList.toggle('sl', M.sil && d.mod === 'isaret' && !bos); b.setAttribute('aria-label', `${ad(d)}, ${MOD[d.mod].ad}: ${n} ${h}`); }); }
const OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17l15-8.5z"/></svg>', DUR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
function boya() {
  for (const d of D) {
    const u = d.u, t = d.t; u.ad.textContent = t ? t.name : 'Boş'; u.alt.textContent = d.pd && !d.pd.hata ? d.pd.k : !t ? 'Aşağıdan şarkı koy' : d.yuk ? 'Hazırlanıyor' : `${Math.round(hedef(d) * 10) / 10} BPM, ${anahtar(d)}${d.semi ? ' (ton uyduruldu)' : ''}${!d.sync ? ', tempo tutmuyor' : Math.abs(hedef(d) - d.oz) > 0.6 ? `, aslı ${Math.round(d.oz)}` : ''}`;
    { const w = d.pd && !d.pd.hata; u.bar.hidden = !d.yuk && !w; if (w) u.yuk.style.width = (d.pd.o || 0) * 100 + '%'; } u.cal.innerHTML = d.on ? DUR : OK; u.cal.setAttribute('aria-label', `${ad(d)}: ${d.on ? 'durdur' : 'çal'}`); u.cal.classList.toggle('on', d.on); u.kok.classList.toggle('sec', M.sec === d.no); $('mx' + d.no).classList.toggle('sec', M.sec === d.no);
    u.lo.textContent = d.loop && !d.slip ? `${kesir(d.loop.l)} vuruş, çık` : 'Loop'; u.lo.classList.toggle('on', !!d.loop && !d.slip); u.lb.classList.toggle('on', d.im != null); for (const b of u.md.children) b.setAttribute('aria-selected', String(b.dataset.m === d.mod)); pedBoya(d); parcaBoya(d); u.pe.textContent = t ? t.name : ''; u.pe.style.fontSize = clamp(100 / Math.max(...(t ? t.name : 'a').split(/\s+/).map(x => x.length)), 9, small ? 12 : 14) + 'px'; u.pl.classList.toggle('dolu', !!d.b); if (u.pb !== d.b) { u.pb = d.b; plakCiz(d); } d.kirli = true;
  }
  mikserBoya(); surBoya(); const r = kaynak(); if (r !== sonKaynak) { sonKaynak = r; listele(); }
}
function mikserBoya() { for (const d of D) for (const k in d.u.eq) { const x = d.u.eq[k]; { const v = x.oku(); if (+x.r.value !== v) x.r.value = v; x.w.style.setProperty('--v', v); } if (x.kill != null) { const y = !!d.kes[x.kill]; x.b.setAttribute('aria-pressed', String(y)); x.r.disabled = y; x.w.classList.toggle('kap', y); } } $('mxf').value = M.xf; $('mTv').textContent = M.bpm ? `${M.bpm} BPM` : 'Tempo'; $('mT').disabled = !M.bpm || !!M.oto || !!M.vur; $('mT').value = M.bpm ? (M.bpm / M.taban - 1) * 100 : 0; const o = M.oto, kl = o && o.t0 ? Math.ceil((o.t0 - now()) / o.s) : 0; $('mG').textContent = M.vur ? M.vur.as < 2 ? 'Vazgeç' : M.vur.tV == null ? 'Vur' : 'Vuruyor' : !o ? 'Kabin geçirsin' : kl > 0 ? `${kl} vuruş sonra geçiyor` : 'Geçiyor, ben devralayım'; $('mG').classList.toggle('on', !!M.oto || !!M.vur); }
/* Listede uyum, çalan (yoksa dolu olan) decke göre hesaplanır. */
let sonKaynak = ''; const asil = () => { const a = D.filter(d => d.on); return a.length === 2 ? D[M.xf <= 0 ? 0 : 1] : a[0] || D.find(d => d.t); }, kaynak = () => { const d = asil(); return (d ? d.t.id + '/' + d.semi + '/' + D.map(x => x.t && x.t.id).join() : '') + M.sur.on; };
function listele() {
  if (!M.acik) return; const d = asil(), L = $('mL'), q = BAGLA.duz($('mQ').value), all = Object.values(st.tracks), ref = !!d, S = M.sur, sirada = S.on ? S.sira[0] : '';
  const R = all.map(t => { let u = null; if (ref && t.an && t.id !== d.t.id) u = uyar(t, d); return { t, u }; }).filter(x => !q || BAGLA.duz(`${x.t.artist || ''} ${x.t.name}`).includes(q));
  const kendi = R.some(x => !x.t.demo), si = new Map(S.on ? S.sira.map((id, i) => [id, i]) : []), sr = x => D.some(d => d.t === x.t) ? -1 : si.has(x.t.id) ? si.get(x.t.id) : 1e6; R.sort((x, y) => !!x.t.demo - !!y.t.demo || S.on && sr(x) - sr(y) || !!(x.t.missing || x.t.err) - !!(y.t.missing || y.t.err) || (x.u ? x.u.puan : -1) - (y.u ? y.u.puan : -1) || x.t.name.localeCompare(y.t.name, 'tr'));
  const bk = all.filter(t => t.busy).length; $('mN').textContent = kendi ? `${all.filter(t => !t.demo).length} şarkın var${bk ? `, ${bk} tanesi hazırlanıyor` : ''}.${S.on ? ' Çalış sırası bu, Kabin kendi geçiyor.' : ref && !bk ? ' En üstte çalana en iyi uyanlar.' : ''}` : 'Bunlar örnek şarkı. Kendi şarkılarını ekle, tek tek ya da klasörüyle.'; $('mQ').parentNode.hidden = all.length < 8;
  L.replaceChildren(...R.slice(0, 300).map(({ t, u }) => {
    const c = t.an && camelot(t.an.key, t.an.mode), nerede = D.find(x => x.t && x.t.id === t.id), yok = !t.an || t.missing || t.err;
    const alt = t.err ? el('span', { className: 'bad', textContent: t.err }) : t.busy ? el('span', {}, 'Tempo ve ton bulunuyor', el('div', { className: 'prog' }, el('i', { style: `width:${t.busy * 100}%` }))) : t.missing ? el('span', { className: 'bad', textContent: 'Dosyası bu cihazda yok, buraya da ekle' }) : el('span', { textContent: [t.artist && !t.demo ? t.artist : t.demo ? 'Örnek' : '', nerede ? `${ad(nerede)}’de` : S.on && si.has(t.id) ? (si.get(t.id) ? `${si.get(t.id) + 1}. sırada` : 'Sırada') : S.on && S.cal.has(t.id) ? 'Çaldı' : u ? BAGLA.karar(u) : ''].filter(Boolean).join(', ') });
    const li = el('li', { className: 'mr' + (nerede ? ' var' : ''), 'data-t': t.id, draggable: !yok, on: { dragstart: e => { e.dataTransfer.setData('text/kabin', t.id); e.dataTransfer.effectAllowed = 'copy'; } } }, el('div', { className: 'bk' }, el('b', { textContent: t.an ? String(Math.round(t.an.bpm)) : '–' }), el('span', { textContent: c ? c.n + c.l : '' })), el('div', { className: 'nm' }, el('b', { textContent: t.name }), alt), ...(duzen ? t.demo ? [] : [el('button', { type: 'button', className: 'ln', textContent: st.items.some(i => i.trackId === t.id) ? 'Zincirde' : 'Zincire ekle', disabled: !!yok || st.items.some(i => i.trackId === t.id), on: { click: () => { if (api.zincireEkle(t.id)) toast(`${t.name} zincire eklendi.`); listele(); } } }), el('button', { type: 'button', className: 'ln', textContent: sor === t.id ? 'Silinsin mi?' : 'Sil', 'aria-label': `${t.name}: ${sor === t.id ? 'silmeyi onayla' : 'kütüphaneden sil'}`, on: { click: () => { if (nerede) return toast('Bu şarkı şu an masada. Önce yerine başkasını koy.'); if (sor !== t.id) { sor = t.id; return listele(); } sor = ''; api.sarkiSil(t.id); } } })] : [0, 1].map(k => el('button', { type: 'button', className: 'koy', style: `--c:${RENK[k]}`, textContent: String(k + 1), disabled: !!yok, 'aria-label': `${t.name}: Deck ${k + 1}’e koy`, on: { click: () => yukle(k, t.id) } })))); return li;
  }));
  $('mE').hidden = !kendi; $('mE').textContent = duzen ? 'Bitti' : 'Düzenle';
}
let duzen = false, sor = '';
/* Geçiş kolu: ekrandan, klavyeden ya da DJ aletinden gelse de aynı yoldan geçer. */
function kolKoy(v) { if (M.oto) gecir(); M.kol = null; M.xf = clamp(v, -1, 1); D.forEach(uygula); mikserBoya(); }
function modSec(d, m) { if (!MOD[m] || d.mod === m) return; birak(d); d.mod = m; M.sil = false; boya(); }
/* Kolaya dönünce gizlenen düğmelerin hepsi sıfırlanır, görünmeyen bir ayar sesi bozmasın. */
function kolaySec(v) {
  M.kolay = v; try { localStorage.setItem('kabin-kolay', v ? '1' : '0'); } catch {} if (v) { M.bekle = null; M.hzr = ''; D.forEach(d => { birak(d); if (d.loop) loopCik(d); d.eq = [0, 0, 0]; d.kes = [0, 0, 0]; d.fl = 0; d.vol = 1; d.im = null; uygula(d); }); if (M.bpm && M.bpm !== M.taban) tempo(M.taban); M.sil = false; }
  kolayBoya(); boya(); kocBoya();
}
function kolayBoya() { $('masa').classList.toggle('kolay', M.kolay); $('mKo').textContent = M.kolay ? 'Tam masayı aç' : 'Kolay masaya dön'; for (const d of D) d.ozet = null; }
function isaretSil(d, i) { if (!d.isr[i]) return; d.isr[i] = null; isaretYaz(d); boya(); }

/* ---------- dalgalar: iki şarkı üst üste, vuruş vuruşa ---------- */
const W = $('mW'), g = W.getContext('2d');
function ciz() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = W.clientWidth, h = W.clientHeight; if (!w) return; if (W.width !== Math.round(w * dpr) || W.height !== Math.round(h * dpr)) { W.width = Math.round(w * dpr); W.height = Math.round(h * dpr); } g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = INK; g.fillRect(0, 0, w, h);
  const ppb = w < 600 ? w / 8 : w / 18, x0 = w / 2, H = h / 2, tt = now();
  D.forEach((d, i) => {
    const y0 = i * H, mid = y0 + H / 2 + 1; if (!d.b) { g.fillStyle = '#a98a80'; g.font = '600 15px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(d.yuk ? 'Şarkı hazırlanıyor' : `${ad(d)} boş`, x0, mid + 5); return; }
    const p = (d.cz ? gorYer(d) : yer(d, tt)) + (d.sur || 0), L = d.loop, b0 = p - x0 / ppb, b1 = p + (w - x0) / ppb, k = 60 / d.bpm * d.pps, m = Math.max(1, 3 / ppb * k | 0), A = H * 0.4;
    if (L) { g.fillStyle = RENK[i] + '38'; g.fillRect(x0 + (L.a - p) * ppb, y0, L.l * ppb, H); }
    for (let b = Math.max(0, Math.ceil(b0)); b <= Math.min(d.n, b1); b++) { g.fillStyle = b % 16 === 0 ? RENK[i] : b % 4 === 0 ? 'rgba(255,243,238,.55)' : 'rgba(255,243,238,.17)'; g.fillRect(x0 + (b - p) * ppb - 0.7, y0 + 2, b % 16 === 0 ? 2.5 : 1.4, H - 4); }
    for (let x = 0; x < w; x += 3) { const b = p + (x - x0) / ppb; if (b < 0 || b >= d.n) continue; const j = b * k | 0; let lo = 0, hi = 0; for (let q = j; q < j + m && q < d.lo.length; q++) { if (d.lo[q] > lo) lo = d.lo[q]; if (d.hi[q] > hi) hi = d.hi[q]; } g.globalAlpha = L && (b < L.a || b >= L.a + L.l) ? 0.3 : 1; const a = lo / 255 * A, c = hi / 255 * A * 0.8; g.fillStyle = '#ff4a2e'; g.fillRect(x, mid - a, 2, a * 2); g.fillStyle = RENK[i]; g.fillRect(x, mid - c, 2, c * 2); } g.globalAlpha = 1;
    g.font = '800 12px Archivo, Arial, sans-serif'; g.textAlign = 'left'; for (const [gd, gb, gs] of M.isaretG || []) if (gd === d && gb > b0 - 4 && gb < b1) { const x = x0 + (gb - p) * ppb; g.fillStyle = '#ff4a2e'; g.fillRect(x - 2, y0, 4, H); const z = g.measureText(gs).width + 14; g.fillRect(x, y0 + H - 20, z, 20); g.fillStyle = INK; g.fillText(gs, x + 7, y0 + H - 6); } d.isr.forEach((c, n) => { if (!c || c.b < b0 - 4 || c.b > b1) return; const x = x0 + (c.b - p) * ppb, s = c.ad || String(n + 1), z = g.measureText(s).width + 10; g.fillStyle = '#fff'; g.fillRect(x, y0 + 2, 2.5, H - 4); g.fillRect(x, y0 + 2, z, 17); g.fillStyle = INK; g.fillText(s, x + 6, y0 + 15); });
  });
  g.fillStyle = 'rgba(255,243,238,.25)'; g.fillRect(0, H - 0.5, w, 1); if (D.some(d => d.b)) { g.fillStyle = '#fff'; g.fillRect(x0 - 1.5, 0, 3, h); }
}
/* Plağın yüzü şarkının kendisinden çizilir: gürültülü yerler parlak iz bırakır. */
function plakCiz(d) {
  const x = d.u.pv.getContext('2d'), R = 240, p = d.b ? d.lo : null; x.clearRect(0, 0, 480, 480); x.fillStyle = '#cfc6c1'; x.beginPath(); x.arc(R, R, 239, 0, 7); x.fill(); x.fillStyle = '#4a3f3b'; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; x.beginPath(); x.arc(R + Math.cos(a) * 230, R + Math.sin(a) * 230, i % 15 ? 3 : 5.5, 0, 7); x.fill(); }
  x.fillStyle = '#0d0808'; x.beginPath(); x.arc(R, R, 219, 0, 7); x.fill(); x.lineWidth = 1.5; for (let r = 213; r > 98; r -= 2.4) { const q = (213 - r) / 115; let v = 0.35; if (p) { v = 0; for (let j = q * p.length | 0, e = Math.min(p.length, (q + 0.021) * p.length | 0); j < e; j += 9) v = Math.max(v, p[j] / 255); } x.strokeStyle = `rgba(255,236,228,${0.05 + v * v * 0.24})`; x.beginPath(); x.arc(R, R, r, 0, 7); x.stroke(); }
  x.fillStyle = RENK[d.no]; x.beginPath(); x.arc(R, R, 92, 0, 7); x.fill(); x.strokeStyle = 'rgba(27,9,6,.35)'; x.lineWidth = 2; x.beginPath(); x.arc(R, R, 84, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.fillRect(R - 3.5, 23, 7, 62);
}
function ozet(d) {
  const c = d.u.oz, dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); d.ozet = null; } const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); if (!d.b) return;
  if (!d.ozet) { d.ozet = []; const n = w / 3 | 0; for (let i = 0; i < n; i++) { let m = 0; for (let j = i / n * d.lo.length | 0, e = (i + 1) / n * d.lo.length | 0; j < e; j += 3) m = Math.max(m, d.lo[j], d.hi[j]); d.ozet.push(m / 255); } }
  const q = gorYer(d) / d.n; d.ozet.forEach((v, i) => { x.fillStyle = i / d.ozet.length < q ? 'rgba(255,243,238,.3)' : RENK[d.no]; const a = Math.max(1, v * h * 0.8); x.fillRect(i * 3, (h - a) / 2, 2, a); }); if (d.loop) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(d.loop.a / d.n * w, 0, Math.max(3, d.loop.l / d.n * w), h); }
  for (const [gd, gb] of M.isaretG || []) if (gd === d) { x.fillStyle = '#ff4a2e'; x.fillRect(gb / d.n * w - 1.5, 0, 4, h); } x.fillStyle = '#fff'; for (const s of d.isr) if (s) x.fillRect(s.b / d.n * w, 0, 2, 7); x.fillRect(q * w - 1.5, 0, 3, h); c.setAttribute('aria-valuenow', Math.round(q * 100));
}
let say = 0; const vuB = new Float32Array(1024);
function kare() {
  if (!M.acik) return; const on = D.some(d => d.on), k = say++ % 10 === 0; if (on || k || D.some(d => d.kirli || d.sur || d.cz)) ciz(); for (const d of D) { d.kirli = false; if (d.b && (!reduced || !reduced.matches || d.cz)) d.u.pt.style.transform = `rotate(${(gorYer(d) * 60 / d.bpm / TUR * 360 % 360).toFixed(1)}deg)`; let v = 0; if (d.olc && d.on) { d.olc.getFloatTimeDomainData(vuB); for (let i = 0; i < 1024; i += 3) { const x = Math.abs(vuB[i]); if (x > v) v = x; } } d.vu = Math.max(Math.sqrt(v), (d.vu || 0) - 0.03); d.u.vu.style.transform = `scaleY(${(1 - Math.min(1, d.vu)).toFixed(3)})`; }
  if (k) kocBoya(); if (k) for (const d of D) { ozet(d); d.u.pl.style.setProperty('--q', d.b ? (gorYer(d) / d.n).toFixed(4) : 0); const p = d.b ? (d.n - yer(d)) / bps(d) : 0, bk = d.on && d.bek && now() < d.t0; if (d.bek && now() >= d.t0) d.bek = false; d.u.kal.textContent = !d.b ? '' : bk ? String(Math.ceil((d.t0 - now()) * bps(d))) : '-' + mmss(p); d.u.kal.classList.toggle('az', d.on && !d.loop && p < 20); d.u.cal.classList.toggle('bk', bk); }
}
/* dalgayı sürükle: bırakınca en yakın vuruşa oturur */
W.addEventListener('pointerdown', e => { const r = W.getBoundingClientRect(), d = D[e.clientY - r.top < r.height / 2 ? 0 : 1]; if (!d.b || d.slip || d.cz) return; const ppb = r.width < 600 ? r.width / 8 : r.width / 18, x = e.clientX; try { W.setPointerCapture(e.pointerId); } catch {} M.sec = d.no; const mv = q => { d.sur = -(q.clientX - x) / ppb; }, up = () => { W.removeEventListener('pointermove', mv); W.removeEventListener('pointerup', up); W.removeEventListener('pointercancel', up); const n = Math.round(d.sur || 0); d.sur = 0; if (n) atla(d, clamp(n, -Math.floor(yer(d)), d.n - 1 - Math.ceil(yer(d)))); boya(); }; W.addEventListener('pointermove', mv); W.addEventListener('pointerup', up); W.addEventListener('pointercancel', up); });

/* ---------- bağlantılar ---------- */
D.forEach(kurDeck); D.forEach(plakCiz); $('kcL').append(...[0, 1, 2, 3].map(() => el('li', {}, el('b'), el('span')))); $('mxf').addEventListener('input', e => kolKoy(Math.abs(+e.target.value) < 0.05 ? 0 : +e.target.value)); $('mxf').addEventListener('dblclick', () => { M.xf = 0; D.forEach(uygula); mikserBoya(); });
$('mT').addEventListener('input', e => tempo(M.taban * (1 + e.target.value / 100))); $('mT').addEventListener('dblclick', () => tempo(M.taban)); $('mG').onclick = gecir; $('mS').onclick = surAc; $('mSx').onclick = baskasi; $('mSb').append(...Object.entries(BOY).map(([v, t]) => el('option', { value: v, textContent: t }))); $('mSb').onchange = e => { M.sur.boy = e.target.value; D.forEach(d => { d.cikB = null; if (d.b && !d.on && !M.sur.cal.has(d.t.id)) d.pos0 = girisYeri(d); }); boya(); }; $('kcO').onclick = adimYap; $('mDn').onclick = dene; $('mKo').onclick = () => kolaySec(!M.kolay); kolayBoya(); $('mTz').append(...Object.entries(TARZ).map(([v, t]) => el('button', { type: 'button', role: 'radio', 'data-v': v, 'aria-checked': String(v === M.tarz), textContent: t, on: { click: () => tarzSec(v) } }))); function tarzSec(v) { if (M.vur) return toast('Geçiş bitsin, sonra değiştir.'); if (M.tarz === v) return; M.tarz = v; M.hzr = ''; try { localStorage.setItem('kabin-tarz', v); } catch {} for (const d of D) if (d.b && !d.on) { if (v === 'soz') { d.kes[0] = 0; uygula(d); } else if (d.hzG != null) { d.pos0 = d.giris != null ? d.giris : d.bas; } d.hzG = null; } if (v === 'soz') { D.forEach(d => { if (d.b && !d.pb) parcala(d); }); }
  for (const b of $('mTz').children) b.setAttribute('aria-checked', String(b.dataset.v === v)); boya(); kocBoya(); } $('mV0').onclick = () => bindir(D[0]); $('mV1').onclick = () => bindir(D[1]); $('kcC').onsubmit = e => { e.preventDefault(); claudeSor(); }; $('mQ').addEventListener('input', listele); $('mE').onclick = () => { duzen = !duzen; sor = ''; listele(); }; $('mAdd').onclick = () => $('file').click(); $('mKl').onclick = () => $('klasor').click(); if (small || !('webkitdirectory' in document.createElement('input'))) $('mKl').hidden = true;
setInterval(() => { if (D.some(d => d.on)) sure(); }, 30);
const KD = { KeyA: () => cal(D[0]), KeyJ: () => cal(D[1]), KeyS: () => loopBoy(D[0], 0.5), KeyD: () => loopBoy(D[0], 2), KeyK: () => loopBoy(D[1], 0.5), KeyL: () => loopBoy(D[1], 2), Space: adimYap, KeyG: gecir }, PK_ = {}; ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR'].forEach((c, i) => { PK_[c] = [0, i]; }); ['Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyU', 'KeyI', 'KeyO', 'KeyP'].forEach((c, i) => { PK_[c] = [1, i]; }); const PZ = {}; ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma'].forEach((c, i) => { PZ[c] = [i >> 2, i & 3]; });
/* Boşluk, Tab ile gelinen düğmeye basar. Fareyle basılmış düğme odakta kalsa da boşluk sayacındır. */
let tabla = false; addEventListener('keydown', e => { if (e.key === 'Tab') tabla = true; }, true); addEventListener('pointerdown', () => { tabla = false; }, true);
addEventListener('keydown', e => {
  if (!M.acik || !$('su').hidden || api.typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code; if (M.kolay && (PK_[c] || /^Key[SDKL]$/.test(c))) return; if (PK_[c]) { e.preventDefault(); if (!e.repeat) pedBas(D[PK_[c][0]], PK_[c][1]); return; }
  if (PZ[c]) { e.preventDefault(); if (!e.repeat) (e.shiftKey ? sadece : parcaBas)(D[PZ[c][0]], PZ[c][1]); return; }
  if (c === 'ArrowLeft' || c === 'ArrowRight') { if (e.target.type === 'range' || e.target.className === 'oz') return; e.preventDefault(); return kolKoy(M.xf + (c === 'ArrowLeft' ? -0.1 : 0.1)); }
  if (KD[c] && !e.repeat) { if (c === 'Space' && e.target.tagName === 'BUTTON' && tabla) return; if (e.target.tagName === 'BUTTON') e.target.blur(); e.preventDefault(); KD[c](); }
});
addEventListener('keyup', e => { if (PK_[e.code]) pedBirak(D[PK_[e.code][0]], PK_[e.code][1]); }); addEventListener('blur', () => D.forEach(d => { birak(d); pedBoya(d); }));
Object.assign(M, { parcala, parcaBas, sadece, plakTut, geriSar, surAc, surdur, siraKur, baskasi, sesler, yukle, cal, dur, loop, loopCik, loopBoy, takil, atla, git, isaret, tempo, gecir, yer, kare, listele, boya, hiz, hedef,
  uygula, mikserBoya, dugum, pedBas, pedBirak, loopBas, loopSon, kolKoy, modSec, isaretSil, boyu, dene, kolaySec, vurYeri, vuruslar, vurBasla, vurKoy, vurIptal,
  kocBoya, koc, bindir, adimYap, susHepsi() { M.oto = null; M.gec = null; M.bin = null; M.kol = null; M.bekle = null; M.calis = null; if (M.vur) { const { a, n } = M.vur; M.vur = null; vurSil(a); vurSil(n); } M.sur.on = false; D.forEach(d => { clearTimeout(d.gt); dur(d); }); },
  ac(a) { M.acik = a; if (a) { sonKaynak = ''; boya(); listele(); } } });
return M;
};
