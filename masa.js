'use strict';
/* DJ masası: iki deck, vuruşa oturan loop, işaret, atlama, EQ, efekt.
   Bütün konumlar vuruş sayısıdır. Şarkı yüklenirken temposu sabitlenir, böylece iki deck hep aynı ızgarada kalır.
   Her hareket (loop, atlama, işaret) yeni bir ses kaynağını tam vaktinde başlatıp eskisini 4 ms'de susturur. */
self.MASA_KUR = api => {
const { $, el, toast, mmss, E, st, initCtx, now, pcm, renJob, shot, small, reduced } = api, { SR, clamp, view, camelot, keyCost, keyName } = DSP;
const RENK = ['#ffe94a', '#8fd6ff'], X = 0.004, mod = (a, n) => ((a % n) + n) % n, INK = '#1b0906';
const yeni = no => ({ no, t: null, b: null, bpm: 0, oz: 0, n: 0, f: 1, semi: 0, sync: true, on: false, pos0: 0, t0: 0, bas: 0, loop: null, slip: null, srcs: [], isr: [], vol: 1, eq: [0, 0, 0], kes: [0, 0, 0], fl: 0, vok: false, tk: 0, yuk: 0, mod: 'loop', tut: {}, bek: false });
const M = { D: [yeni(0), yeni(1)], sec: 0, bpm: 0, taban: 0, xf: 0, acik: false, oto: null, sil: false };
const D = M.D, oteki = d => D[1 - d.no], ad = d => 'Deck ' + (d.no + 1);

/* ---------- zaman ---------- */
const hedef = d => d.sync ? M.bpm : d.oz * M.bpm / M.taban, hiz = d => hedef(d) / d.bpm, oran = d => hiz(d) * (d.loop ? d.loop.r : 1), bps = d => hedef(d) / 60;
function yer(d, t = now()) {
  if (!d.on) return d.pos0; if (t < d.t0 && d.bek) return d.pos0; let p = d.pos0 + (t - d.t0) * bps(d); if (t < d.t0) return p; // planlı atlayışa kalan süre eksi vuruş olabilir
  if (d.loop) p = d.loop.a + mod(p - d.loop.a, d.loop.l); return clamp(p, 0, d.n);
}
const anahtar = d => { const c = camelot(d.key, d.mode); return c.n + c.l; };

/* ---------- ses yolu ---------- */
let yanki;
function dugum(d) {
  if (d.in) return; const c = E.ctx, G = (v, o) => new GainNode(c, { gain: v, ...o }), F = (type, frequency, Q) => new BiquadFilterNode(c, { type, frequency, ...(Q ? { Q } : {}) });
  d.in = G(1); d.duz = G(1); d.kar = G(0); const sp = new ChannelSplitterNode(c, { numberOfOutputs: 2 }), l = G(0.85), r = G(-0.85), S = G(1), mono = G(1, { channelCount: 1, channelCountMode: 'explicit' });
  /* vokali kısma: ortadaki ses çıkarılır, bas ve ziller geri eklenir */
  d.in.connect(d.duz); d.in.connect(sp); sp.connect(l, 0); sp.connect(r, 1); l.connect(S); r.connect(S); d.in.connect(mono); mono.connect(F('lowpass', 170)).connect(S); mono.connect(F('highpass', 8500)).connect(S); S.connect(d.kar);
  d.low = F('lowshelf', 220); d.mid = F('peaking', 1100, 0.7); d.high = F('highshelf', 3600); d.hp = F('highpass', 20, 0.8); d.lp = F('lowpass', 20000, 0.8); d.dhp = F('highpass', 20, 0.8); d.gate = G(1); d.fad = G(1); d.xg = G(1); d.dry = G(1);
  d.duz.connect(d.low); d.kar.connect(d.low); d.low.connect(d.mid).connect(d.high).connect(d.hp).connect(d.lp).connect(d.dhp).connect(d.gate).connect(d.fad).connect(d.xg).connect(d.dry).connect(E.m.inp);
  d.snd = G(0); d.dl = new DelayNode(c, { maxDelayTime: 2, delayTime: 0.36 }); d.fb = G(0.6); const dh = F('highpass', 300); d.xg.connect(d.snd).connect(d.dl); d.dl.connect(dh).connect(d.fb).connect(d.dl); dh.connect(E.m.inp);
  if (!yanki) { const n = SR * 2.4 | 0, b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }); for (let k = 0; k < 2; k++) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); b.copyToChannel(x, k); } yanki = new ConvolverNode(c, { buffer: b }); yanki.connect(G(0.9)).connect(E.m.inp); }
  d.rev = G(0); d.xg.connect(d.rev).connect(F('highpass', 260)).connect(yanki); uygula(d);
}
const git1 = (p, v, t = now(), k = 0.012) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, k); };
const eqDb = v => v < 0 ? v * v * -34 : v * 6;
function uygula(d) {
  if (!d.in) return; [d.low, d.mid, d.high].forEach((n, i) => { if (i || !M.oto) git1(n.gain, d.kes[i] ? -34 : eqDb(d.eq[i])); });
  const x = Math.abs(d.fl) < 0.04 ? 0 : d.fl; git1(d.lp.frequency, x < 0 ? 20000 * Math.pow(0.009, -x) : 20000); git1(d.hp.frequency, x > 0 ? 20 * Math.pow(260, x) : 20);
  git1(d.fad.gain, d.vol * d.vol); git1(d.duz.gain, d.vok ? 0 : 1); git1(d.kar.gain, d.vok ? 1 : 0);
  const y = d.no ? -M.xf : M.xf; git1(d.xg.gain, y <= 0 ? 1 : Math.cos(Math.min(1, y) * Math.PI / 2));
}

/* ---------- çalma çekirdeği ---------- */
function sustur(d, t) { for (const o of d.srcs) if (!(o.bit <= t)) { o.bit = t; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, X / 3); try { o.s.stop(t + 0.03); } catch {} } d.srcs = d.srcs.filter(o => { if (o.bit < now() - 1) { o.g.disconnect(); return false; } return true; }); }
function kes(d, t, p) {
  if (d.cik) { clearTimeout(d.cik); d.cik = 0; git1(d.dry.gain, 1, now(), 0.002); git1(d.snd.gain, 0, now(), 0.02); }
  const c = E.ctx, L = d.loop, spb = 60 / d.bpm, g = new GainNode(c, { gain: 0 }); if (d.on && d.bek && d.t0 > t) t = d.t0; if (p < 0 && !L) { t -= p / bps(d); p = 0; } p = L ? L.a + mod(p - L.a, L.l) : clamp(p, 0, d.n);
  const s = new AudioBufferSourceNode(c, { buffer: L ? L.b : d.b, loop: !!L, playbackRate: oran(d) }); s.connect(g).connect(d.in);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + X); s.start(t, (L ? p - L.a : p) * spb); sustur(d, t); d.srcs.push({ s, g }); d.t0 = t; d.pos0 = p; d.on = true;
}
/* Loop kendi küçük parçasından döner; dikiş yeri tıklamasın diye sonu, başının öncesine karıştırılır. */
function dongu(d, a, l) {
  l = clamp(l, 1 / 16, 64); a = clamp(a, 0, Math.max(0, d.n - l)); const spb = 60 / d.bpm * SR, i0 = Math.round(a * spb), n = Math.max(64, Math.round(l * spb)), N = Math.min(220, n >> 2), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }), y = new Float32Array(n), q = new Float32Array(N);
  for (let c = 0; c < 2; c++) { y.fill(0); d.b.copyFromChannel(y, c, Math.min(i0, d.b.length - 1)); if (i0 >= N) { d.b.copyFromChannel(q, c, i0 - N); for (let j = 0; j < N; j++) { const w = j / N; y[n - N + j] = y[n - N + j] * (1 - w) + q[j] * w; } } b.copyToChannel(y, c); }
  return { a, l, b, r: n / (l * spb) };
}
function cal(d, kat = 4) {
  if (!d.b) return toast(d.yuk ? 'Şarkı hazırlanıyor, birazdan çalar.' : `${ad(d)} boş. Aşağıdan bir şarkı koy.`);
  if (d.on) return dur(d); initCtx(); dugum(d); api.zincirSus(); E.paused = false; E.ctx.resume(); if (d.pos0 >= d.n - 1) d.pos0 = d.bas;
  let t = now() + 0.04; const o = oteki(d); d.bek = false; git1(d.dry.gain, 1, t, 0.001); git1(d.snd.gain, 0, now(), 0.02); git1(d.gate.gain, 1); git1(d.dhp.frequency, 20, now(), 0.001);
  if (o.on && o.sync && d.sync) { t += mod(d.pos0 - d.cum - yer(o, t) + o.cum, kat) / bps(o); d.bek = true; } // öbür deck çalıyorsa ölçü (kat 16 ise cümle) başını bekle
  kes(d, t, d.pos0); M.sec = d.no; uyanik(); boya();
}
function dur(d) { if (!d.on) return; birak(d); clearTimeout(d.cik); d.cik = 0; const p = yer(d); sustur(d, now()); d.on = false; d.bek = false; d.pos0 = Math.min(d.n - 1, Math.floor(p + 0.02)); boya(); }
let kilit; function uyanik() { if (kilit || !navigator.wakeLock) return; kilit = 1; navigator.wakeLock.request('screen').then(k => { kilit = k; k.addEventListener('release', () => { kilit = null; }); }, () => { kilit = null; }); }

/* ---------- loop, işaret, atlama ---------- */
function loop(d, l) {
  if (!hazir(d)) return; const t = now() + 0.012, p = yer(d, t); if (d.slip) return;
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
  if (!d.on || d.slip || now() < d.t0) return null; const t = now() + 0.008, p = yer(d, t), s = d.slip = { t, p, loop: d.loop }; d.loop = dongu(d, Math.floor(p / l + 1e-6) * l, l); kes(d, t, p);
  return () => { if (d.slip !== s) return; d.slip = null; d.loop = s.loop; if (d.on) { const u = now() + 0.008; kes(d, u, s.p + (u - s.t) * bps(d)); } };
}
function atla(d, n) { if (!hazir(d) || d.slip) return; const t = now() + 0.012, p = yer(d, t); if (p + n < 0 || p + n > d.n - 1) return toast(n < 0 ? 'Şarkının başındasın.' : 'Şarkı bitiyor.'); if (d.on && d.bek && t < d.t0) { dur(d); d.pos0 = p + n; return cal(d); } if (d.loop) d.loop = dongu(d, d.loop.a + n, d.loop.l); if (d.on) kes(d, t, p + n); else d.pos0 = p + n; }
/* İşarete git: tek başına bir sonraki vuruşta, öbür deck çalıyorsa ölçüsü tutan vuruşta. */
function git(d, b, l) {
  if (!hazir(d) || d.slip) return; b = clamp(b, 0, d.n - 1); d.loop = l ? dongu(d, b, l) : null; if (!d.on) { d.pos0 = b; return boya(); } if (d.bek && now() < d.t0) { dur(d); d.pos0 = b; return cal(d); }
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
function fren(d) { if (!calmali(d)) return; birak(d); if (now() < d.t0) return dur(d); const s = d.srcs[d.srcs.length - 1].s, t = now() + 0.01, T = 1.6 / bps(d), p = Math.floor(yer(d, t)); s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(oran(d), t); s.playbackRate.linearRampToValueAtTime(0.02, t + T); setTimeout(() => { if (d.srcs.some(o => o.s === s && !o.bit)) { dur(d); d.pos0 = p; boya(); } }, T * 1000); }
function drop(d) {
  if (!calmali(d)) return; const t = now() + 0.02, p = yer(d, t), B = Math.ceil((p + 0.3) / 4) * 4; if (d.drp > now()) return; if (!d.loop && B + 9 > d.n) return toast('Şarkı bitiyor, drop sığmıyor.');
  const s = 1 / bps(d), t0 = t + (B - p) * s, t1 = t0 + 7 * s, t2 = t0 + 8 * s, h = d.dhp.frequency, y = d.dry.gain; d.drp = t2; h.cancelScheduledValues(0); h.setValueAtTime(20, t0); h.exponentialRampToValueAtTime(950, t1); h.setValueAtTime(950, t2 - 0.004); h.setValueAtTime(20, t2); y.cancelScheduledValues(0); y.setValueAtTime(1, t1 - 0.01); y.linearRampToValueAtTime(0, t1); y.setValueAtTime(0, t2 - 0.003); y.linearRampToValueAtTime(1, t2);
  for (const [n, u, g, L] of [['riser', t0, 0.24, 7 * s], ['impact', t2, 0.55], ['crash', t2, 0.28]]) shot(E.ctx, E.fx, n, u, g, L); toast('8 vuruş sonra drop.', 1600);
}
const EFEKT = [
  { n: 'Yankı', tut: d => { if (!calmali(d)) return null; yankila(d); git1(d.snd.gain, 0.7, now(), 0.004); return () => git1(d.snd.gain, 0, now(), 0.01); } },
  { n: 'Reverb', tut: d => { if (!calmali(d)) return null; git1(d.rev.gain, 0.5, now(), 0.02); return () => git1(d.rev.gain, 0, now(), 0.03); } },
  { n: 'Kes kes', tut: d => { if (!calmali(d)) return null; const g = d.gate.gain, q = 0.25 / bps(d), t = vurus(d, 0.5); g.cancelScheduledValues(0); for (let i = 0; i < 160; i++) g.setTargetAtTime(i % 2 ? 1 : 0, t + (i + 1) * q, 0.002); return () => git1(g, 1, now(), 0.003); } },
  { n: 'Az vokal', h: 'aç kapa', acik: d => d.vok, bas: d => { d.vok = !d.vok; uygula(d); boya(); } },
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

/* ---------- tempo ve geçiş ---------- */
let tz;
function tempo(b) { if (!M.bpm || M.oto) return; b = clamp(b, M.taban * 0.92, M.taban * 1.08); const t = now(); for (const d of D) if (d.on && t >= d.t0) { d.pos0 = yer(d, t); d.t0 = t; } M.bpm = Math.round(b * 10) / 10; for (const d of D) if (d.on) { if (d.bek && t < d.t0) { const p = d.pos0; dur(d); d.pos0 = p; cal(d); continue; } const s = d.srcs[d.srcs.length - 1]; if (s) s.s.playbackRate.setValueAtTime(oran(d), t); } mikserBoya(); clearTimeout(tz); if (!small) tz = setTimeout(perdele, 900); }
/* Tempo değişince şarkının tonu kaymasın diye arkada yeniden hazırlar, hazır olunca aynı vuruşta yerine koyar. */
async function perdele() { for (const d of D) { if (!d.b || Math.abs(hiz(d) - 1) < 0.0008) continue; const h = hedef(d), tk = d.tk, r = await cevir(d.t, d.f, h, d.semi).catch(() => null); if (!r || tk !== d.tk || Math.abs(hedef(d) - h) > 0.01 || d.slip) continue; const t = now() + 0.03, p = yer(d, t); d.b = r.b; d.lo = r.lo; d.hi = r.hi; d.pps = r.pps; d.bpm = h; if (d.loop) d.loop = dongu(d, d.loop.a, d.loop.l); if (d.on) { if (t < d.t0) kes(d, d.t0, d.pos0); else kes(d, t, p); } boya(); } }
function gecir() {
  if (M.oto) { const o = M.oto; M.oto = null; for (const d of D) uygula(d); toast('Geçiş sende.'); boya(); return o; }
  const acik = D.filter(d => d.on); if (!acik.length) return toast('Önce bir deck çalsın, sonra geçir.'); const a = acik.length === 2 ? D[M.xf <= 0 ? 0 : 1] : acik[0], n = oteki(a); if (!n.b) return toast(n.yuk ? `${ad(n)} hazırlanıyor.` : `${ad(n)} boş. Geçilecek şarkıyı oraya koy.`);
  birak(a); if (a.loop && a.loop.l < 4) loopCik(a);
  if (!a.sync || !n.sync) { M.xf = 0; D.forEach(uygula); if (!n.on) { const t = yankiCik(a); clearTimeout(n.gt); n.gt = setTimeout(() => cal(n), Math.max(0, (t - now()) * 1000 - 40)); } else yankiCik(a); M.sec = n.no; return boya(); }
  const len = keyCost(a, n) <= 1 ? 32 : 16, p = yer(a); const kat = a.loop && a.loop.l < 16 ? 4 : 16; if (!a.loop && a.n - p < len + 22) loop(a, 8); // şarkı bitiyorsa sonunu döndür
  if (acik.length === 1) M.xf = a.no ? 1 : -1; const s = 1 / bps(a), b0 = n.eq[0]; if (n.in) git1(n.low.gain, -34, now(), 0.01); M.oto = { a, n, s, len }; if (!n.on) { cal(n, kat); git1(n.low.gain, -34, now(), 0.001); }
  const t = now() + 0.05, t0 = n.t0 > t ? n.t0 : t + mod(-yer(n, t), 4) * s, tm = t0 + len / 2 * s; Object.assign(M.oto, { t0, tm, t1: t0 + len * s, x0: M.xf, x1: n.no ? 1 : -1 }); n.low.gain.setTargetAtTime(n.kes[0] ? -34 : eqDb(b0), tm, 0.008); a.low.gain.cancelScheduledValues(t); a.low.gain.setTargetAtTime(-34, tm, 0.008); D.forEach(uygula); M.sec = n.no; boya();
}
function sure() {
  for (const d of D) if (d.on && !d.loop && !d.slip && now() > d.t0 && d.pos0 + (now() - d.t0) * bps(d) >= d.n - 0.05) { dur(d); d.pos0 = d.bas; toast(`${ad(d)} bitti.`); boya(); }
  const o = M.oto; if (!o || o.t1 == null) return; const q = clamp((now() - o.t0) / (o.t1 - o.t0), 0, 1); if (!o.a.on || !o.n.on) { M.oto = null; D.forEach(uygula); return boya(); }
  M.xf = q < 0.5 ? o.x0 * (1 - q * 2) : o.x1 * (q * 2 - 1); D.forEach(uygula); if (q >= 1) { M.oto = null; M.xf = o.x1; dur(o.a); o.a.loop = null; o.a.pos0 = o.a.bas; D.forEach(uygula); boya(); } else mikserBoya();
}

/* ---------- şarkı yükleme ---------- */
async function cevir(t, f, bpm, semi, prog) {
  const v = view(t.an, f), T = Array.from({ length: v.n * 4 + 1 }, (_, i) => i * 60 / bpm), [L, R] = await pcm(t);
  const o = await renJob({ type: 'render', L, R, an: t.an, plan: { style: 'orijinal', f, blocks: [{ k: 'plain', bars: v.n, s: 0, at: 0 }], bars: v.n, T, dur: T[v.n * 4], bpm, bpm0: bpm, endBpm: bpm, semi, seed: 1 } }, prog);
  const b = new AudioBuffer({ length: o.L.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(o.L, 0); b.copyToChannel(o.R, 1); return { b, v, lo: o.lo, hi: o.hi, pps: o.pps };
}
async function yukle(no, id) {
  const d = D[no], o = oteki(d), t = st.tracks[id]; if (!t || !t.an) return toast('Bu şarkı daha hazır değil.'); if (t.missing) return toast('Bu şarkının dosyası bu cihazda yok. Aynı dosyayı buraya da ekle.');
  if (d.on) return toast(`${ad(d)} şu an çalıyor. Öbürüne koy ya da önce durdur.`); if (M.oto) return toast('Geçiş bitsin, sonra koy.');
  const tk = ++d.tk; birak(d); let f = 1, sync = true, bpm = Math.abs(t.an.bpm - Math.round(t.an.bpm)) < 0.3 ? Math.round(t.an.bpm) : Math.round(t.an.bpm * 10) / 10, semi = 0; const oz = bpm;
  if (o.t) { if (!o.sync) o.oz *= M.bpm / M.taban; M.taban = M.bpm; const R = [1, 2, 0.5].map(k => [k, Math.abs(Math.log2(M.bpm / (t.an.bpm * k)))]).sort((x, y) => x[1] - y[1])[0]; if (R[1] < 0.2) { f = R[0]; bpm = M.bpm; const k = s => keyCost({ key: o.key, mode: o.mode }, { key: t.an.key + s, mode: t.an.mode }); if (k(0) > 1) for (const s of [1, -1]) if (k(s) <= 1) { semi = s; break; } } else sync = false; } else M.bpm = M.taban = bpm;
  Object.assign(d, { t, b: null, f, sync, bpm, oz: oz * f, kay: f === 2 && t.an.down >= 2 ? 4 : 0, semi, key: mod(t.an.key + semi, 12), mode: t.an.mode, loop: null, slip: null, im: null, isr: [], yuk: 0.01, vok: false, ozet: null, pos0: 0, n: 0 }); uygula(d); M.sec = no; boya(); listele();
  try {
    const r = await cevir(t, f, bpm, semi, p => { if (tk === d.tk) { d.yuk = Math.max(0.01, p); const i = d.u.yuk; if (i) i.style.width = p * 100 + '%'; } }); if (tk !== d.tk) return;
    Object.assign(d, { b: r.b, lo: r.lo, hi: r.hi, pps: r.pps, n: r.v.n * 4, cum: r.v.off * 4, yuk: 0, bas: r.v.first * 4, pos0: r.v.first * 4 }); isaretKur(d, r.v); if (small) api.unut(t.id);
  } catch (e) { if (tk !== d.tk) return; Object.assign(d, { t: null, yuk: 0 }); toast(e && e.message === 'eksik' ? 'Bu şarkının dosyası bu cihazda yok.' : 'Şarkı hazırlanamadı, tekrar dene.'); }
  boya(); listele();
}

/* ---------- ekran ---------- */
const hint = k => el('kbd', { textContent: k, 'aria-hidden': 'true' }), KP = [['1', '2', '3', '4', 'Q', 'W', 'E', 'R'], ['7', '8', '9', '0', 'U', 'I', 'O', 'P']];
function kurDeck(d) {
  const u = d.u = {}, k = d.no; u.kok = $('dk' + k); u.kok.style.setProperty('--c', RENK[k]);
  u.ad = el('b'); u.alt = el('span'); u.kal = el('em'); u.cal = el('button', { type: 'button', className: 'mc', id: 'mc' + k, on: { click: e => { e.stopPropagation(); cal(d); } } }); u.bar = el('div', { className: 'prog' }, u.yuk = el('i'));
  u.bas = el('div', { className: 'dh', on: { click: () => { M.sec = k; boya(); } } }, u.cal, el('div', { className: 'dn' }, el('small', { textContent: ad(d) }), u.ad, u.alt, u.bar), u.kal);
  u.oz = el('canvas', { className: 'oz', role: 'slider', tabIndex: 0, 'aria-label': `${ad(d)}: şarkının içinde yer seç`, 'aria-valuemin': 0, 'aria-valuemax': 100, on: { click: e => { if (!hazir(d)) return; const r = u.oz.getBoundingClientRect(); M.sec = k; git(d, Math.round((e.clientX - r.left) / r.width * d.n / 4) * 4); }, keydown: e => { const n = e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0; if (n) { e.preventDefault(); e.stopPropagation(); atla(d, n); } } } });
  u.lb = el('button', { type: 'button', textContent: 'Baş', 'aria-label': `${ad(d)}: loop başı`, on: { click: () => loopBas(d) } }); u.ls = el('button', { type: 'button', textContent: 'Son', 'aria-label': `${ad(d)}: loop sonu`, on: { click: () => loopSon(d) } });
  u.lo = el('button', { type: 'button', className: 'lo', id: 'lo' + k, on: { click: () => d.loop ? loopCik(d) : loop(d, 4) } });
  const yari = el('button', { type: 'button', 'aria-label': `${ad(d)}: loop yarıya`, on: { click: () => loopBoy(d, 0.5) } }, '÷2', hint(k ? 'K' : 'S')), kat = el('button', { type: 'button', 'aria-label': `${ad(d)}: loop iki katına`, on: { click: () => loopBoy(d, 2) } }, '×2', hint(k ? 'L' : 'D'));
  u.md = el('div', { className: 'md', role: 'tablist', 'aria-label': `${ad(d)} pedleri` }, ...Object.entries(MOD).map(([m, x]) => el('button', { type: 'button', role: 'tab', 'data-m': m, textContent: x.ad, on: { click: () => { birak(d); d.mod = m; M.sil = false; boya(); } } })));
  u.pd = el('div', { className: 'mp' }, ...Array.from({ length: 8 }, (_, i) => { const b = el('button', { type: 'button', className: 'pd', id: `pd${k}-${i}` }, el('b'), el('small'), hint(KP[k][i])); b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} pedBas(d, i); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => pedBirak(d, i)); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (e.detail === 0 && MOD[d.mod].p[i].bas) pedBas(d, i); }); return b; }));
  u.kok.append(u.bas, el('div', { className: 'db' }, u.oz, el('div', { className: 'ls' }, u.lb, yari, u.lo, kat, u.ls), u.md, u.pd));
  u.eq = {}; const sat = (id, ad_, oku, yaz, kill, min = -1) => { const r = el('input', { type: 'range', min, max: 1, step: 0.01, value: oku(), id: `m${id}${k}`, 'aria-label': `${ad(d)}: ${ad_}`, on: { input: e => { yaz(+e.target.value); uygula(d); }, dblclick: () => { yaz(min < 0 ? 0 : 1); uygula(d); mikserBoya(); } } }), b = kill == null ? el('span', { textContent: ad_ }) : el('button', { type: 'button', textContent: ad_, 'aria-label': `${ad(d)}: ${ad_} kes`, 'aria-pressed': 'false', on: { click: () => { d.kes[kill] = d.kes[kill] ? 0 : 1; uygula(d); mikserBoya(); } } }); u.eq[id] = { r, b, oku, kill }; return el('div', { className: 'es' }, b, r); };
  $('mx' + k).style.setProperty('--c', RENK[k]); $('mx' + k).append(sat('t', 'Tiz', () => d.eq[2], v => { d.eq[2] = v; }, 2), sat('o', 'Orta', () => d.eq[1], v => { d.eq[1] = v; }, 1), sat('b', 'Bas', () => d.eq[0], v => { d.eq[0] = v; }, 0), sat('f', 'Filtre', () => d.fl, v => { d.fl = v; }), sat('s', 'Ses', () => d.vol, v => { d.vol = v; }, null, 0));
  for (const q of [u.kok]) { q.addEventListener('dragover', e => { e.preventDefault(); q.classList.add('ust'); }); q.addEventListener('dragleave', () => q.classList.remove('ust')); q.addEventListener('drop', e => { q.classList.remove('ust'); const id = e.dataTransfer.getData('text/kabin'); if (id) { e.preventDefault(); e.stopPropagation(); yukle(k, id); } else if (e.dataTransfer.files.length === 1) { e.preventDefault(); e.stopPropagation(); api.birakildi(); api.addFiles(e.dataTransfer.files, false, i => yukle(k, i)); } }); }
}
function pedBoya(d) { const P = MOD[d.mod].p; [...d.u.pd.children].forEach((b, i) => { const p = P[i]; let n = p.n, h = p.h || 'basılı tut', bos = false; if (d.mod === 'isaret' && i === 7) { h = M.sil ? 'hangisi?' : 'işareti kaldır'; bos = !M.sil; } else if (d.mod === 'isaret') { const c = d.isr[i]; n = c ? c.ad || String(i + 1) : '+'; h = c ? (c.l ? `loop ${kesir(c.l)}` : mmss(c.b * 60 / (d.oz || 120))) : 'işaret koy'; bos = !c; } b.children[0].textContent = n; b.children[1].textContent = h; b.classList.toggle('on', !!(i in d.tut || d.yan === i || p.acik && p.acik(d))); b.classList.toggle('bos', bos); b.classList.toggle('sl', M.sil && d.mod === 'isaret' && !bos); b.setAttribute('aria-label', `${ad(d)}, ${MOD[d.mod].ad}: ${n} ${h}`); }); }
const OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17l15-8.5z"/></svg>', DUR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
function boya() {
  for (const d of D) {
    const u = d.u, t = d.t; u.ad.textContent = t ? t.name : 'Boş'; u.alt.textContent = !t ? 'Aşağıdan şarkı koy' : d.yuk ? 'Hazırlanıyor' : `${Math.round(hedef(d) * 10) / 10} BPM, ${anahtar(d)}${d.semi ? ' (ton uyduruldu)' : ''}${!d.sync ? ', tempo tutmuyor' : Math.abs(hedef(d) - d.oz) > 0.6 ? `, aslı ${Math.round(d.oz)}` : ''}`;
    u.bar.hidden = !d.yuk; u.cal.innerHTML = d.on ? DUR : OK; u.cal.setAttribute('aria-label', `${ad(d)}: ${d.on ? 'durdur' : 'çal'}`); u.cal.classList.toggle('on', d.on); u.kok.classList.toggle('sec', M.sec === d.no); $('mx' + d.no).classList.toggle('sec', M.sec === d.no);
    u.lo.textContent = d.loop && !d.slip ? `${kesir(d.loop.l)} vuruş, çık` : 'Loop'; u.lo.classList.toggle('on', !!d.loop && !d.slip); u.lb.classList.toggle('on', d.im != null); for (const b of u.md.children) b.setAttribute('aria-selected', String(b.dataset.m === d.mod)); pedBoya(d); d.kirli = true;
  }
  mikserBoya(); const r = kaynak(); if (r !== sonKaynak) { sonKaynak = r; listele(); }
}
function mikserBoya() { for (const d of D) for (const k in d.u.eq) { const x = d.u.eq[k]; if (document.activeElement !== x.r || M.oto) x.r.value = x.oku(); if (x.kill != null) { const y = !!d.kes[x.kill]; x.b.setAttribute('aria-pressed', String(y)); x.r.disabled = y; } } $('mxf').value = M.xf; $('mTv').textContent = M.bpm ? `${M.bpm} BPM` : 'Tempo'; $('mT').disabled = !M.bpm || !!M.oto; $('mT').value = M.bpm ? (M.bpm / M.taban - 1) * 100 : 0; const o = M.oto, kl = o && o.t0 ? Math.ceil((o.t0 - now()) / o.s) : 0; $('mG').textContent = !o ? 'Kabin geçirsin' : kl > 0 ? `${kl} vuruş sonra geçiyor` : 'Geçiyor, ben devralayım'; $('mG').classList.toggle('on', !!M.oto); }
/* Listede uyum, çalan (yoksa dolu olan) decke göre hesaplanır. */
let sonKaynak = ''; const asil = () => { const a = D.filter(d => d.on); return a.length === 2 ? D[M.xf <= 0 ? 0 : 1] : a[0] || D.find(d => d.t); }, kaynak = () => { const d = asil(); return d ? d.t.id + '/' + d.semi + '/' + D.map(x => x.t && x.t.id).join() : ''; };
function listele() {
  if (!M.acik) return; const d = asil(), L = $('mL'), q = BAGLA.duz($('mQ').value), all = Object.values(st.tracks), ref = d && { b: hedef(d), k: anahtar(d) };
  const R = all.map(t => { let u = null; if (ref && t.an && t.id !== d.t.id) { const c = camelot(t.an.key, t.an.mode), k = [1, 2, 0.5].sort((x, y) => Math.abs(Math.log2(ref.b / (t.an.bpm * x))) - Math.abs(Math.log2(ref.b / (t.an.bpm * y))))[0]; u = BAGLA.uyum({ b: Math.round(ref.b), k: ref.k }, { b: Math.round(t.an.bpm * k), k: c.n + c.l }); } return { t, u }; }).filter(x => !q || BAGLA.duz(`${x.t.artist || ''} ${x.t.name}`).includes(q));
  const kendi = R.some(x => !x.t.demo); R.sort((x, y) => !!x.t.demo - !!y.t.demo || !!(x.t.missing || x.t.err) - !!(y.t.missing || y.t.err) || (x.u ? x.u.puan : -1) - (y.u ? y.u.puan : -1) || x.t.name.localeCompare(y.t.name, 'tr'));
  const bk = all.filter(t => t.busy).length; $('mN').textContent = kendi ? `${all.filter(t => !t.demo).length} şarkın var${bk ? `, ${bk} tanesi hazırlanıyor` : ''}.${ref && !bk ? ' En üstte çalana en iyi uyanlar.' : ''}` : 'Bunlar örnek şarkı. Kendi şarkılarını ekle, tek tek ya da klasörüyle.'; $('mQ').parentNode.hidden = all.length < 8;
  L.replaceChildren(...R.slice(0, 300).map(({ t, u }) => {
    const c = t.an && camelot(t.an.key, t.an.mode), nerede = D.find(x => x.t && x.t.id === t.id), yok = !t.an || t.missing || t.err;
    const alt = t.err ? el('span', { className: 'bad', textContent: t.err }) : t.busy ? el('span', {}, 'Tempo ve ton bulunuyor', el('div', { className: 'prog' }, el('i', { style: `width:${t.busy * 100}%` }))) : t.missing ? el('span', { className: 'bad', textContent: 'Dosyası bu cihazda yok, buraya da ekle' }) : el('span', { textContent: [t.artist && !t.demo ? t.artist : t.demo ? 'Örnek' : '', nerede ? `${ad(nerede)}’de` : u ? BAGLA.karar(u) : ''].filter(Boolean).join(', ') });
    const li = el('li', { className: 'mr' + (nerede ? ' var' : ''), 'data-t': t.id, draggable: !yok, on: { dragstart: e => { e.dataTransfer.setData('text/kabin', t.id); e.dataTransfer.effectAllowed = 'copy'; } } }, el('div', { className: 'bk' }, el('b', { textContent: t.an ? String(Math.round(t.an.bpm)) : '–' }), el('span', { textContent: c ? c.n + c.l : '' })), el('div', { className: 'nm' }, el('b', { textContent: t.name }), alt), ...(duzen ? t.demo ? [] : [el('button', { type: 'button', className: 'ln', textContent: st.items.some(i => i.trackId === t.id) ? 'Zincirde' : 'Zincire ekle', disabled: !!yok || st.items.some(i => i.trackId === t.id), on: { click: () => { if (api.zincireEkle(t.id)) toast(`${t.name} zincire eklendi.`); listele(); } } }), el('button', { type: 'button', className: 'ln', textContent: sor === t.id ? 'Silinsin mi?' : 'Sil', 'aria-label': `${t.name}: ${sor === t.id ? 'silmeyi onayla' : 'kütüphaneden sil'}`, on: { click: () => { if (nerede) return toast('Bu şarkı şu an masada. Önce yerine başkasını koy.'); if (sor !== t.id) { sor = t.id; return listele(); } sor = ''; api.sarkiSil(t.id); } } })] : [0, 1].map(k => el('button', { type: 'button', className: 'koy', style: `--c:${RENK[k]}`, textContent: String(k + 1), disabled: !!yok, 'aria-label': `${t.name}: Deck ${k + 1}’e koy`, on: { click: () => yukle(k, t.id) } })))); return li;
  }));
  $('mE').hidden = !kendi; $('mE').textContent = duzen ? 'Bitti' : 'Düzenle';
}
let duzen = false, sor = '';

/* ---------- dalgalar: iki şarkı üst üste, vuruş vuruşa ---------- */
const W = $('mW'), g = W.getContext('2d');
function ciz() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = W.clientWidth, h = W.clientHeight; if (!w) return; if (W.width !== Math.round(w * dpr) || W.height !== Math.round(h * dpr)) { W.width = Math.round(w * dpr); W.height = Math.round(h * dpr); } g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = INK; g.fillRect(0, 0, w, h);
  const ppb = w < 600 ? w / 8 : w / 18, x0 = w / 2, H = h / 2, tt = now();
  D.forEach((d, i) => {
    const y0 = i * H, mid = y0 + H / 2 + 1; if (!d.b) { g.fillStyle = '#a98a80'; g.font = '600 15px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(d.yuk ? 'Şarkı hazırlanıyor' : `${ad(d)} boş`, x0, mid + 5); return; }
    const p = yer(d, tt) + (d.sur || 0), L = d.loop, b0 = p - x0 / ppb, b1 = p + (w - x0) / ppb, k = 60 / d.bpm * d.pps, m = Math.max(1, 3 / ppb * k | 0), A = H * 0.4;
    if (L) { g.fillStyle = RENK[i] + '38'; g.fillRect(x0 + (L.a - p) * ppb, y0, L.l * ppb, H); }
    for (let b = Math.max(0, Math.ceil(b0)); b <= Math.min(d.n, b1); b++) { g.fillStyle = b % 16 === 0 ? RENK[i] : b % 4 === 0 ? 'rgba(255,243,238,.55)' : 'rgba(255,243,238,.17)'; g.fillRect(x0 + (b - p) * ppb - 0.7, y0 + 2, b % 16 === 0 ? 2.5 : 1.4, H - 4); }
    for (let x = 0; x < w; x += 3) { const b = p + (x - x0) / ppb; if (b < 0 || b >= d.n) continue; const j = b * k | 0; let lo = 0, hi = 0; for (let q = j; q < j + m && q < d.lo.length; q++) { if (d.lo[q] > lo) lo = d.lo[q]; if (d.hi[q] > hi) hi = d.hi[q]; } g.globalAlpha = L && (b < L.a || b >= L.a + L.l) ? 0.3 : 1; const a = lo / 255 * A, c = hi / 255 * A * 0.8; g.fillStyle = '#ff4a2e'; g.fillRect(x, mid - a, 2, a * 2); g.fillStyle = RENK[i]; g.fillRect(x, mid - c, 2, c * 2); } g.globalAlpha = 1;
    g.font = '800 12px Archivo, Arial, sans-serif'; g.textAlign = 'left'; d.isr.forEach((c, n) => { if (!c || c.b < b0 - 4 || c.b > b1) return; const x = x0 + (c.b - p) * ppb, s = c.ad || String(n + 1), z = g.measureText(s).width + 10; g.fillStyle = '#fff'; g.fillRect(x, y0 + 2, 2.5, H - 4); g.fillRect(x, y0 + 2, z, 17); g.fillStyle = INK; g.fillText(s, x + 6, y0 + 15); });
  });
  g.fillStyle = 'rgba(255,243,238,.25)'; g.fillRect(0, H - 0.5, w, 1); if (D.some(d => d.b)) { g.fillStyle = '#fff'; g.fillRect(x0 - 1.5, 0, 3, h); }
}
function ozet(d) {
  const c = d.u.oz, dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); d.ozet = null; } const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); if (!d.b) return;
  if (!d.ozet) { d.ozet = []; const n = w / 3 | 0; for (let i = 0; i < n; i++) { let m = 0; for (let j = i / n * d.lo.length | 0, e = (i + 1) / n * d.lo.length | 0; j < e; j += 3) m = Math.max(m, d.lo[j], d.hi[j]); d.ozet.push(m / 255); } }
  const q = yer(d) / d.n; d.ozet.forEach((v, i) => { x.fillStyle = i / d.ozet.length < q ? 'rgba(255,243,238,.3)' : RENK[d.no]; const a = Math.max(1, v * h * 0.8); x.fillRect(i * 3, (h - a) / 2, 2, a); }); if (d.loop) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(d.loop.a / d.n * w, 0, Math.max(3, d.loop.l / d.n * w), h); }
  x.fillStyle = '#fff'; for (const s of d.isr) if (s) x.fillRect(s.b / d.n * w, 0, 2, 7); x.fillRect(q * w - 1.5, 0, 3, h); c.setAttribute('aria-valuenow', Math.round(q * 100));
}
let say = 0;
function kare() {
  if (!M.acik) return; const on = D.some(d => d.on), k = say++ % 10 === 0; if (on || k || D.some(d => d.kirli || d.sur)) ciz(); D.forEach(d => { d.kirli = false; });
  if (k) for (const d of D) { ozet(d); const p = d.b ? (d.n - yer(d)) / bps(d) : 0, bk = d.on && d.bek && now() < d.t0; if (d.bek && now() >= d.t0) d.bek = false; d.u.kal.textContent = !d.b ? '' : bk ? String(Math.ceil((d.t0 - now()) * bps(d))) : '-' + mmss(p); d.u.kal.classList.toggle('az', d.on && !d.loop && p < 20); d.u.cal.classList.toggle('bk', bk); }
}
/* dalgayı sürükle: bırakınca en yakın vuruşa oturur */
W.addEventListener('pointerdown', e => { const r = W.getBoundingClientRect(), d = D[e.clientY - r.top < r.height / 2 ? 0 : 1]; if (!d.b || d.slip) return; const ppb = r.width < 600 ? r.width / 8 : r.width / 18, x = e.clientX; try { W.setPointerCapture(e.pointerId); } catch {} M.sec = d.no; const mv = q => { d.sur = -(q.clientX - x) / ppb; }, up = () => { W.removeEventListener('pointermove', mv); W.removeEventListener('pointerup', up); W.removeEventListener('pointercancel', up); const n = Math.round(d.sur || 0); d.sur = 0; if (n) atla(d, clamp(n, -Math.floor(yer(d)), d.n - 1 - Math.ceil(yer(d)))); boya(); }; W.addEventListener('pointermove', mv); W.addEventListener('pointerup', up); W.addEventListener('pointercancel', up); });

/* ---------- bağlantılar ---------- */
D.forEach(kurDeck); $('mxf').addEventListener('input', e => { if (M.oto) gecir(); M.xf = Math.abs(+e.target.value) < 0.05 ? 0 : +e.target.value; D.forEach(uygula); }); $('mxf').addEventListener('dblclick', () => { M.xf = 0; D.forEach(uygula); mikserBoya(); });
$('mT').addEventListener('input', e => tempo(M.taban * (1 + e.target.value / 100))); $('mT').addEventListener('dblclick', () => tempo(M.taban)); $('mG').onclick = gecir; $('mQ').addEventListener('input', listele); $('mE').onclick = () => { duzen = !duzen; sor = ''; listele(); }; $('mAdd').onclick = () => $('file').click(); $('mKl').onclick = () => $('klasor').click(); if (small || !('webkitdirectory' in document.createElement('input'))) $('mKl').hidden = true;
setInterval(() => { if (D.some(d => d.on)) sure(); }, 30);
const KD = { KeyA: () => cal(D[0]), KeyJ: () => cal(D[1]), KeyS: () => loopBoy(D[0], 0.5), KeyD: () => loopBoy(D[0], 2), KeyK: () => loopBoy(D[1], 0.5), KeyL: () => loopBoy(D[1], 2), Space: gecir }, PK_ = {}; ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR'].forEach((c, i) => { PK_[c] = [0, i]; }); ['Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyU', 'KeyI', 'KeyO', 'KeyP'].forEach((c, i) => { PK_[c] = [1, i]; });
addEventListener('keydown', e => {
  if (!M.acik || api.typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code; if (PK_[c]) { e.preventDefault(); if (!e.repeat) pedBas(D[PK_[c][0]], PK_[c][1]); return; }
  if (c === 'ArrowLeft' || c === 'ArrowRight') { if (e.target.type === 'range' || e.target.className === 'oz') return; e.preventDefault(); if (M.oto) gecir(); M.xf = clamp(M.xf + (c === 'ArrowLeft' ? -0.1 : 0.1), -1, 1); D.forEach(uygula); return mikserBoya(); }
  if (KD[c] && !e.repeat) { if (c === 'Space' && e.target.tagName === 'BUTTON' && e.target.id !== 'mG') return; e.preventDefault(); KD[c](); }
});
addEventListener('keyup', e => { if (PK_[e.code]) pedBirak(D[PK_[e.code][0]], PK_[e.code][1]); }); addEventListener('blur', () => D.forEach(d => { birak(d); pedBoya(d); }));
Object.assign(M, { yukle, cal, dur, loop, loopCik, loopBoy, takil, atla, git, isaret, tempo, gecir, yer, kare, listele, boya, hiz, hedef,
  susHepsi() { M.oto = null; D.forEach(d => { clearTimeout(d.gt); dur(d); }); },
  ac(a) { M.acik = a; if (a) { sonKaynak = ''; boya(); listele(); } } });
return M;
};
