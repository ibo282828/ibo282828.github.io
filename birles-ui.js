'use strict';
/* Birleştir ekranı: iki şarkı seç, birinin sözünü öbürünün müziğine oturt. */
self.BIRLES_KUR = api => {
const { $, el, toast, mmss, E, st, initCtx, now, pcm, renJob, small, reduced, addFiles, saveFile, fname, mp3Yap, video, plak, satirla, AYIR, unut, mesgul, zincirSus } = api, { SR, clamp } = DSP, B = BIRLES, INK = '#1b0906';
const S = { a: null, b: null, uzun: false, ses: 1, kay: 0, atla: 0, sec: 'a', tk: 0, is: null, out: null, calan: null, pos: 0 }, R = { acik: false };
try { const o = JSON.parse(localStorage.getItem('kabin-birles') || '{}'); S.a = o.a || null; S.b = o.b || null; S.uzun = !!o.uzun; } catch {}
const sakla = () => { try { localStorage.setItem('kabin-birles', JSON.stringify({ a: S.a, b: S.b, uzun: S.uzun })); } catch {} };
const tr = id => { const t = id && st.tracks[id]; return t && t.an && !t.missing && !t.err ? t : null; }, bizim = () => Object.values(st.tracks).filter(t => !t.demo), hazirlar = () => bizim().filter(t => tr(t.id));
const ad = () => `${tr(S.a).name} x ${tr(S.b).name}`, kim = t => t.artist || 'Sanatçı yazmıyor';

/* ---------- seçim ---------- */
function koy(yan, id) { if (S[yan] === id) return; const o = yan === 'a' ? 'b' : 'a'; if (S[o] === id) S[o] = S[yan]; S[yan] = id; S.sec = S[o] ? yan : o; degisti(); }
function degisti() { iptal(); S.kay = S.atla = 0; S.out = null; S.pos = 0; sakla(); boya(); }
function iptal() { S.tk++; S.is = null; sus(); }
R.geldi = id => { if (!tr(S.a)) S.a = id; else if (!tr(S.b) && S.a !== id) S.b = id; else return boya(); degisti(); };

/* ---------- yapım ---------- */
const HATA = { eski: 'Bu cihazın tarayıcısı ses ayırmaya yetmiyor. iPhone’da iOS 16.4 ve sonrası gerekir.', inmedi: 'Ses ayırıcı inemedi. İnternetini kontrol et, tekrar dene.', eksik: 'Bir şarkının dosyası bu cihazda yok, yeniden ekle.', sozsuz: 'Bu şarkıda söz bulamadım. Yer değiştir’e bas, sözü öbüründen alalım.' };
async function yap(tekrar) {
  const A = tr(S.a), C = tr(S.b); if (!A || !C) return toast('Önce iki şarkı seç.'); initCtx(); E.ctx.resume(); iptal(); const tk = S.tk, canli = () => tk === S.tk; let kilit = null;
  const de = (m, q) => { if (!canli()) return; S.is = { m, q: q ?? (S.is ? S.is.q : 0) }; isBoya(); };
  // çubuk: önce ayırıcı iner, sonra söz, sonra müzik, en son birleşir
  const adim = (m, x, y) => (ne, q, k) => ne === 'indir' ? de(`Ses ayırıcı iniyor, yalnız ilk sefer. ${Math.round(k / 1048576)} MB, %${Math.round(q * 100)}`, q * 0.1) : ne === 'ac' ? de('Ses ayırıcı açılıyor', 0.1) : de(`${m}${k > 1 ? ` Bu adım yaklaşık ${k < 60 ? Math.ceil(k) + ' saniye' : Math.ceil(k / 60) + ' dakika'} daha sürer.` : ''}`, x + (y - x) * q);
  de(tekrar ? 'Üst üste oturtuluyor' : 'Şarkılar açılıyor', tekrar ? 0.86 : 0.02); try {
    try { kilit = navigator.wakeLock && await navigator.wakeLock.request('screen'); } catch {}
    let g = tekrar && S.out && S.out.girdi;
    if (!g) {
      S.out = null; boya(); const p = B.plan(A.an, C.an, { uzun: S.uzun }), [aL, aR] = await pcm(A); if (!canli()) return;
      const soz = await sozBul(A, aL, aR, p, S.uzun ? 2 : 1, adim('Yapay zekâ sözün yerini arıyor.', 0.1, 0.25), canli); if (!canli()) return; const V = []; let oran = 0;
      for (let i = 0; i < soz.length; i++) { const [s0, s1] = B.sozArasi(A.an, p, soz[i]), x = await AYIR.vokal(A.id, aL, aR, s0, s1, adim(`${A.name}: söz müzikten ayrılıyor.`, 0.25 + 0.3 * i / soz.length, 0.25 + 0.3 * (i + 1) / soz.length), canli); if (!canli()) return; V.push({ s: soz[i], ...x }); const a = Math.round(x.off * SR), mu = [aL, aR].map((c, k) => { const d = c.slice(a, a + x.L.length), v = k ? x.R : x.L; for (let j = 0; j < d.length; j++) d[j] -= v[j]; return d; }); oran += B.sozGucu(x.L, x.R) / Math.max(1e-3, B.guc(mu[0], mu[1], 0, mu[0].length)) / soz.length; }
      if (small) unut(A.id); const [bL, bR] = await pcm(C); if (!canli()) return; const [m0, m1] = B.muzikArasi(C.an, p), v = await AYIR.vokal(C.id, bL, bR, m0, m1, adim(`${C.name}: müzik sözden ayrılıyor.`, 0.55, 0.85), canli), a = Math.round(v.off * SR); if (!canli()) return;
      g = { plan: p, A: { an: A.an, soz: V, oran }, B: { an: C.an, off: v.off, L: bL.slice(a, a + v.L.length), R: bR.slice(a, a + v.L.length), vL: v.L, vR: v.R } }; if (small) unut(C.id);
    }
    de('Üst üste oturtuluyor', 0.86); const o = await renJob({ type: 'birles', ...g, kay: S.kay, semi: S.out ? S.out.semi : undefined }, q => de('Üst üste oturtuluyor', 0.86 + 0.14 * q)); if (!canli()) return;
    const buf = (L, Rr) => { const b = new AudioBuffer({ length: L.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(L, 0); b.copyToChannel(Rr, 1); return b; }; const poz = tekrar ? S.pos : 0; S.out = { girdi: g, plan: g.plan, M: buf(o.mL, o.mR), S: buf(o.sL, o.sR), cM: o.cM, cS: o.cS, pps: o.pps, semi: o.semi, len: o.mL.length / SR, L: null, A, C }; S.is = null; S.pos = poz; boya(); if (R.acik && !document.hidden) { cal(poz); if (!tekrar) $('bEkle').scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' }); }
  } catch (e) { if (!canli() || e.message === 'iptal') return; S.is = null; boya(); $('bS').textContent = (e.message === 'inmedi' && window.KABIN_FILES ? 'Ses ayırma tek dosyalık sürümde yok. ibo282828.github.io adresinde dene.' : HATA[e.message]) || (window.claude ? 'Ses ayırma burada açılmadı. ibo282828.github.io adresinde dene.' : 'Olmadı, tekrar dene.'); $('bS').hidden = false; }
  finally { try { kilit && kilit.release(); } catch {} }
}
/* Nakarat adaylarının iki yerine bakar. İki yerinde de söz olan ilk bölüm kazanır, yoksa en sözlüsü. */
async function sozBul(A, L, Rr, p, kac, onP, canli) {
  const L0 = B.adaylar(A.an, p.f, p.n), bul = [], yarim = [], ayri = s => bul.every(x => Math.abs(x - s) >= p.n), N = AYIR.NET; let gec = S.atla;
  for (let i = 0; i < L0.length && bul.length < kac; i++) {
    if (!ayri(L0[i])) continue; const [s0, s1] = B.sozArasi(A.an, p, L0[i]), bak = async q => { const k = Math.floor((s0 + (s1 - s0) * q) * SR / N), v = await AYIR.vokal(A.id, L, Rr, (k * N + 9) / SR, ((k + 1) * N - 9) / SR, (n, o, x) => onP(n, n === 'indir' ? o : i / L0.length, n === 'indir' ? x : 0), canli); if (!v) return 0; const a = Math.round(v.off * SR); return B.guc(v.L, v.R, 0, v.L.length) / Math.max(1e-4, B.guc(L, Rr, a, a + v.L.length)); };
    const r = !small ? await Promise.all([bak(0.35), bak(0.7)]) : [await bak(0.35)]; if (!canli()) return []; if (r.length < 2 && r[0] >= 0.1) r.push(await bak(0.7)); if (!canli()) return [];
    if (r.length > 1 && Math.min(...r) > 0.3) { if (gec > 0) gec--; else bul.push(L0[i]); } else yarim.push([(r[0] + (r[1] || 0)) / 2, L0[i]]);
  }
  if (!bul.length && S.atla) { S.atla = 0; toast('Başka sözlü bölüm yok, baştakine döndüm.'); return sozBul(A, L, Rr, p, kac, onP, canli); }
  for (const [r, s] of yarim.sort((x, y) => y[0] - x[0])) if (bul.length < kac && ayri(s) && r > (bul.length ? 0.2 : 0.12)) bul.push(s);
  if (!bul.length) throw Error('sozsuz'); return bul;
}

/* ---------- çalma ---------- */
const yer = () => S.calan ? clamp(now() - S.calan.t0, 0, S.out.len) : S.pos;
function sus() { const c = S.calan; if (!c) return; S.pos = yer() >= S.out.len - 0.05 ? 0 : yer(); S.calan = null; const t = now(); c.g.gain.setTargetAtTime(0, t, 0.01); c.src.forEach(s => { try { s.stop(t + 0.08); } catch {} }); setTimeout(() => c.g.disconnect(), 300); }
R.sus = () => { sus(); boya(); };
function cal(off = S.pos) {
  if (!S.out) return; initCtx(); E.ctx.resume(); E.paused = false; zincirSus(); if (S.calan) sus(); if (off >= S.out.len - 0.2) off = 0;
  const c = E.ctx, g = new GainNode(c, { gain: 1.15 }), sg = new GainNode(c, { gain: S.ses }), t = now() + 0.06, m = new AudioBufferSourceNode(c, { buffer: S.out.M }), s = new AudioBufferSourceNode(c, { buffer: S.out.S }); m.connect(g); s.connect(sg).connect(g); g.connect(E.m.inp); m.start(t, off); s.start(t, off); S.calan = { t0: t - off, g, sg, src: [m, s] }; calBoya(); requestAnimationFrame(kare);
}
function kare() { if (!S.calan) return; if (yer() >= S.out.len) { sus(); S.pos = 0; calBoya(); dalga(); return; } dalga(); requestAnimationFrame(kare); }

/* ---------- çıktılar ---------- */
async function karisik() { const o = S.out; if (o.L && o.lg === S.ses) return [o.L, o.R]; const k = x => [x.getChannelData(0).slice(), x.getChannelData(1).slice()], [mL, mR] = k(o.M), [sL, sR] = k(o.S), r = await renJob({ type: 'karistir', mL, mR, sL, sR, g: S.ses }); o.L = r.L; o.R = r.R; o.lg = S.ses; o.mp3 = null; return [o.L, o.R]; }
async function mp3() { const o = S.out, [L, Rr] = await karisik(); return o.mp3 || (o.mp3 = await mp3Yap(L.slice(), Rr.slice(), ad())); }
const mesgulken = async (b, f) => { if (b.disabled) return; if (mesgul()) return toast('Önce zincirin MP3’ü bitsin.'); b.disabled = true; const y = b.textContent; b.textContent = 'Hazırlanıyor'; try { await f(); } catch {} b.textContent = y; b.disabled = false; };
$('bMp3').onclick = e => mesgulken(e.currentTarget, async () => saveFile(fname(ad()) + '.mp3', await mp3()));
$('bEkle').onclick = e => mesgulken(e.currentTarget, async () => { const f = new File([await mp3()], `${st.dj || 'Kabin'} - ${ad()}.mp3`, { type: 'audio/mpeg' }); addFiles([f], false, () => {}); toast('Şarkılarına eklendi. Zincirde ve masada da kullanabilirsin.', 4200); });
$('bVid').onclick = () => {
  const o = S.out; if (!o) return; sus(); boya(); const p = o.plan, son = p.parcalar.find(x => x.k === 'b'), len = Math.min(o.len, (son.at + son.bars) * 240 / p.bpm + (S.uzun ? 0 : 240 / p.bpm * 2));
  video({ ad: ad(), len, sahne, kapak: 240 / p.bpm * 5, o }, ad(), 'Ses hazırlanıyor.', async k => { k.pl = [plak({ track: o.A }, '#ffe94a'), plak({ track: o.C }, '#ff4a2e')]; sahne(k, 0); const [L, Rr] = await karisik(), n = Math.round(len * SR); return [L.slice(0, n), Rr.slice(0, n)]; });
};
const bolum = t => { const o = S.out, b = t * S.out.plan.bpm / 240; return o.plan.parcalar.find(x => b >= x.at && b < x.at + x.bars) || o.plan.parcalar[o.plan.parcalar.length - 1]; };
/* Dikey video karesi: iki plak yan yana döner, o an kim söylüyorsa onun plağı büyür. */
function sahne(k, t) {
  const g = $('vdC').getContext('2d'), o = k.o, bas = 240 / o.plan.bpm, bp = o.plan.parcalar.find(x => x.k === 'b'), t0 = bp.at * bas, q = clamp((t - t0) / 0.45, 0, 1), e = 1 - Math.pow(1 - q, 3), ikinci = t >= t0, j = t * o.pps | 0, vm = (o.cM[j] || 0) / 255, vs = (o.cS[j] || 0) / 255, don = reduced.matches ? 0 : t * 3.49;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ff4a2e'; g.fillRect(0, 0, 1080, 1920); if (q > 0) { g.fillStyle = '#ffe94a'; g.beginPath(); g.arc(760, 1010, 20 + e * 1500, 0, 7); g.fill(); }
  g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '900 60px Archivo, "Helvetica Neue", Arial, sans-serif'; g.fillText(st.dj || 'Kabin', 78, 186, 900);
  let y = 214; const yaz = (m, px) => { const { L, s } = satirla(g, m, 924, px, 2); g.font = `900 ${s}px Archivo, "Helvetica Neue", Arial, sans-serif`; for (const x of L) { y += s * 0.94; g.fillText(x, 76, y, 930); } }; yaz(o.A.name, 128); g.font = '900 84px Archivo, "Helvetica Neue", Arial, sans-serif'; y += 88; g.fillText('x', 80, y); y += 4; yaz(o.C.name, 128);
  const Y = Math.max(1010, y + 370); [[1, 742, 1], [0, 350, 0]].sort((a, b) => (a[2] === +ikinci) - (b[2] === +ikinci)).forEach(([i, x]) => { const on = (i === 1) === ikinci, r = (on ? 330 : 262) * (1 + (on ? (i ? vm : vs) * 0.05 : 0)); g.save(); g.translate(x, Y); g.fillStyle = 'rgba(27,9,6,.28)'; g.beginPath(); g.arc(-8, 16, r, 0, 7); g.fill(); g.rotate(don); g.drawImage(k.pl[i], -r, -r, r * 2, r * 2); g.restore(); });
  const Z = Math.max(1420, Y + 380); g.fillStyle = INK; g.fillRect(0, Z, 1080, 170); const px = 170; for (let x = 0; x < 1080; x += 9) { const u = t + (x - 324) / px; if (u < 0 || u > k.len) continue; const n = u * o.pps | 0, m = Math.max(o.cM[n] || 0, o.cM[n + 1] || 0), s = Math.max(o.cS[n] || 0, o.cS[n + 1] || 0), h = 5 + Math.min(1, m / 170) * 70, h2 = 5 + Math.min(1, s / 170) * 70; g.fillStyle = '#ff8a73'; g.fillRect(x, Z + 124 - h / 2, 5, h); g.fillStyle = '#ffe94a'; g.fillRect(x, Z + 46 - h2 / 2, 5, h2); } g.fillStyle = '#fff'; g.fillRect(321, Z, 6, 170);
  const s = ikinci ? o.C : o.A; g.fillStyle = INK; g.font = '700 46px Archivo, "Helvetica Neue", Arial, sans-serif'; g.fillText(kim(s), 80, Z + 236, 920);
}

/* ---------- çizim ---------- */
function dalga() {
  const c = $('bW'), o = S.out; if (!o || !c.clientWidth) return; const d = Math.min(2, devicePixelRatio || 1), W = Math.round(c.clientWidth * d), H = Math.round(c.clientHeight * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'), p = yer(), bas = 240 / o.plan.bpm; g.fillStyle = '#1b0906'; g.fillRect(0, 0, W, H);
  for (const b of o.plan.parcalar) { const x0 = b.at * bas / o.len * W, x1 = (b.at + b.bars) * bas / o.len * W; if (b.k === 'a' || b.k === 'b') { g.fillStyle = b.k === 'a' ? 'rgba(255,233,74,.16)' : 'rgba(255,138,115,.2)'; g.fillRect(x0, 0, x1 - x0, H); } }
  const adimX = 3 * d; for (let x = 0; x < W; x += adimX) { const a = x / W * o.cM.length | 0, b = Math.max(a + 1, (x + adimX) / W * o.cM.length | 0); let m = 0, s = 0; for (let i = a; i < b; i++) { m = Math.max(m, o.cM[i] || 0); s = Math.max(s, o.cS[i] || 0); } const gec = x / W * o.len <= p; g.globalAlpha = gec ? 1 : 0.55; g.fillStyle = '#ff8a73'; const h = m / 255 * H * 0.42 + d; g.fillRect(x, H * 0.72 - h / 2, 2 * d, h); g.fillStyle = '#ffe94a'; const h2 = s / 255 * H * 0.4 + d; g.fillRect(x, H * 0.26 - h2 / 2, 2 * d, h2); } g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(p / o.len * W - d, 0, 2 * d, H);
  $('bT').textContent = `${mmss(p)} / ${mmss(o.len)}`; const b = bolum(p), m = b.k === 'a' ? `Söz ${o.A.name}, müzik ${o.C.name}` : b.k === 'b' ? `${o.C.name} kendi sözüyle` : b.k === 'g' ? `Giriş, ${o.C.name}` : 'Çıkış'; if ($('bN').textContent !== m) $('bN').textContent = m; c.setAttribute('aria-valuenow', Math.round(p));
}
const calBoya = () => { const c = !!S.calan; $('bCal').textContent = c ? 'Durdur' : 'Çal'; $('bCal').setAttribute('aria-pressed', String(c)); };
function isBoya() { const i = S.is; $('bP').hidden = !i; if (i) { $('bP').firstElementChild.style.width = Math.round(i.q * 100) + '%'; $('bS').textContent = i.m; } $('bS').hidden = !i; $('bGo').textContent = i ? 'Vazgeç' : bizim().length ? 'Birleştir' : 'Şarkı ekle'; $('bGo').hidden = !i && !!S.out; $('bPk').hidden = !!S.out; $('bPk').classList.toggle('don', !!i); }
function uyumYaz() {
  const A = tr(S.a), C = tr(S.b), h = $('bU'); h.replaceChildren(); if (!A || !C) { h.textContent = !bizim().length ? 'Önce iki şarkı ekle. Kabin birinin sözünü alır, öbürünün müziğine oturtur.' : 'İki şarkı seç, gerisini Kabin yapsın.'; return; }
  const u = B.esle(A.an, C.an), semi = S.out ? S.out.semi : u.semi, y = Math.round((u.hiz - 1) * 100); h.append(el('b', { textContent: u.soz + '. ' }), `Sözün temposu ${Math.abs(y) < 1 ? 'hiç değişmeyecek' : `%${Math.abs(y)} ${y > 0 ? 'hızlanacak' : 'yavaşlayacak'}`}${semi ? `, sesi ${Math.abs(semi) > 2 ? "epey" : "biraz"} ${semi > 0 ? "incelecek" : "kalınlaşacak"}` : ', tonu aynı kalacak'}.`);
}
function boya() {
  if (!R.acik) return; for (const [y, id] of [['a', 'bA'], ['b', 'bB']]) { const t = tr(S[y]), b = $(id); b.children[1].textContent = t ? t.name : 'Şarkı seç'; b.children[2].textContent = t ? kim(t) : ''; b.classList.toggle('bos', !t); b.classList.toggle('sec', S.sec === y && !(tr(S.a) && tr(S.b))); }
  const iki = !!tr(S.a) && !!tr(S.b); $('bX').disabled = !(S.a || S.b); $('bGo').disabled = !iki && !!bizim().length; uyumYaz(); isBoya(); const o = S.out; $('bR').hidden = !o; calBoya(); if (o) { $('bSes').value = S.ses; $('bKy').textContent = S.kay ? `${Math.abs(S.kay)} vuruş ${S.kay > 0 ? 'erken' : 'geç'}` : 'Yerinde'; dalga(); }
  $('bLen').replaceChildren(...[[false, 'Kısa'], [true, 'Uzun']].map(([v, n]) => { let s = ''; if (iki) s = ', ' + mmss(B.plan(tr(S.a).an, tr(S.b).an, { uzun: v }).dur); return el('button', { type: 'button', role: 'radio', className: 'chip', 'aria-checked': String(S.uzun === v), textContent: n + s, on: { click: () => { if (S.uzun === v) return; S.uzun = v; degisti(); } } }); }));
  liste(); esler(); tutanlar();
}
let sonL = '';
function liste() {
  const L = bizim(), k = JSON.stringify([S.a, S.b, L.map(t => [t.id, t.name, t.missing, t.err, !!t.busy, !!t.an])]); if (k === sonL) return; sonL = k; $('bYok').hidden = !!L.length; $('bL').hidden = !L.length;
  $('bL').replaceChildren(...L.map(t => { const ok = !!tr(t.id), d = t.err || (t.missing ? 'Dosyası bu cihazda yok, yeniden ekle' : t.busy ? 'Dinleniyor' : `${kim(t)}, ${Math.round(t.an.bpm)} BPM`); return el('li', { className: 'br' + (S.a === t.id || S.b === t.id ? ' var' : ''), 'data-t': t.id }, el('div', { className: 'bk' }, el('b', { textContent: t.name }), el('span', { textContent: d }), t.busy ? el('div', { className: 'prog' }, el('i')) : null), ...[['a', 'Söz'], ['b', 'Müzik']].map(([y, n]) => el('button', { type: 'button', id: `b${y}-${t.id}`, className: 'sm ' + y, disabled: !ok, 'aria-pressed': String(S[y] === t.id), 'aria-label': `${t.name}: ${y === 'a' ? 'sözü bundan al' : 'müziği bundan al'}`, textContent: n, on: { click: () => { koy(y, t.id); const f = $(`b${y}-${t.id}`); if (f) f.focus({ preventScroll: true }); } } }))); }));
}
let sonE = '';
function esler() {
  const L = hazirlar().slice(-80), k = L.map(t => t.id).join() + S.a + S.b; if (k === sonE) return; sonE = k; const e = L.length > 2 ? B.eslerim(L, 5) : []; $('bEs').hidden = !e.length;
  $('bE').replaceChildren(...e.map(({ a, b, u }) => el('li', { className: 'br' }, el('div', { className: 'bk' }, el('b', { textContent: `${a.name} x ${b.name}` }), el('span', { textContent: u.soz })), el('button', { type: 'button', className: 'hot', textContent: 'Birleştir', on: { click: () => sec(a.id, b.id) } }))));
}
function sec(a, b) { S.a = a; S.b = b; degisti(); scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' }); yap(); }
const bul = s => hazirlar().find(t => BAGLA.tani(`${t.artist} ${t.name}`, [s])), izl = m => m >= 1 ? `${String(m).replace('.', ',')} milyon izlenme` : `${Math.round(m * 1000)} bin izlenme`; let sonT = '';
function tutanlar() {
  const k = hazirlar().map(t => t.id + t.name).join(); if (k === sonT && $('bTu').children.length) return; sonT = k;
  $('bTu').replaceChildren(...B.TUTAN.map(x => ({ x, a: bul(x.a), b: bul(x.b) })).sort((p, q) => (!!q.a + !!q.b) - (!!p.a + !!p.b)).map(({ x, a, b }) => { const iki = a && b; return el('li', { className: 'br' }, el('div', { className: 'bk' }, el('b', { textContent: `${x.a.t} x ${x.b.t}` }), el('span', { textContent: `${x.a.a} ve ${x.b.a}` }), el('span', { textContent: iki ? 'İkisi de sende var' : a || b ? `Sende ${(a ? x.a : x.b).t} var, ${(a ? x.b : x.a).t} eksik` : `${x.kim} yaptı, ${izl(x.mil)}` })), el('a', { className: 'al', href: `https://www.youtube.com/watch?v=${x.v}`, target: '_blank', rel: 'noopener', textContent: 'Dinle', 'aria-label': `${x.a.t} x ${x.b.t}, YouTube'da dinle` }), iki ? el('button', { type: 'button', className: 'hot', textContent: 'Birleştir', on: { click: () => sec(a.id, b.id) } }) : null); }));
}

/* ---------- düğmeler ---------- */
$('bGo').onclick = () => { if (!bizim().length) $('file').click(); else if (S.is) { iptal(); boya(); } else yap(); };
$('bX').onclick = () => { [S.a, S.b] = [S.b, S.a]; degisti(); };
for (const [i, y] of [['bA', 'a'], ['bB', 'b']]) $(i).onclick = () => { S.sec = y; boya(); if (!bizim().length) return $('file').click(); if (!matchMedia('(min-width:980px)').matches) $('bLh').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' }); toast(y === 'a' ? 'Listede Söz’e bas.' : 'Listede Müzik’e bas.', 2200); };
$('bAdd').onclick = () => $('file').click(); $('bCal').onclick = () => { if (S.calan) { sus(); calBoya(); dalga(); } else cal(); };
$('bSes').oninput = e => { S.ses = +e.target.value; if (S.calan) S.calan.sg.gain.setTargetAtTime(S.ses, now(), 0.02); };
const kaydir = d => { if (S.is) return; S.kay = clamp(S.kay + d, -2, 2); S.pos = yer(); yap(true); }; $('bErk').onclick = () => kaydir(1); $('bGec').onclick = () => kaydir(-1);
$('bBol').onclick = () => { if (S.is) return; const n = S.atla + 1; degisti(); S.atla = n; yap(); };
const c = $('bW'), git = e => { const r = c.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width, 0, 0.999) * S.out.len; if (S.calan) cal(t); else { S.pos = t; dalga(); } };
c.addEventListener('click', git); c.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0; if (!d) return; e.preventDefault(); const t = clamp(yer() + d, 0, S.out.len - 0.5); if (S.calan) cal(t); else { S.pos = t; dalga(); } });
addEventListener('keydown', e => { if (!R.acik || e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey || !$('vd').hidden || /INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY|A/.test(e.target.tagName) && e.target.type !== 'range') return; e.preventDefault(); if (S.out) $('bCal').click(); });
addEventListener('resize', () => R.acik && dalga());
R.boya = boya; R.ac = a => { R.acik = a; if (a) { sonL = sonE = sonT = ''; boya(); } }; Object.defineProperty(R, "yer", { get: yer }); return Object.assign(R, { S, yap, sec, koy, cal, karisik, mp3 });
};
