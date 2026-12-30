/* Öneriler: şarkı çalarken DJ'in yapabileceği bir sonraki güzel hareketi bulur, düğmesini yeşile boyar, basılınca tam vuruşunda yapar.
   Hareketler şarkının yapısından (nakarat, sakin yer) ve ayrılmış parçalarından (söz, davul, bas) çıkar, hepsi bu cihazda hesaplanır.
   Her hareketin iki yarısı vardır: kapat ve geri aç. İkincisi unutulursa Kabin kendisi açar, müzik eksik kalmaz. */
'use strict';
self.ONERI_KUR = api => {
const { $, M, toast, now, yer, bps, oteki, vuruslar, ort, uygula, parcaUygula, git1, hepsi, basKapali, yan, kolGit, boya, mikserBoya, boyu, yerler, evre, engel, hemen, yedekVar, parcaBoya } = api, D = M.D;
let acik = true; try { acik = localStorage.getItem('kabin-oneri') !== '0'; } catch {}
const mod = (a, n) => ((a % n) + n) % n, SUZ = 0.46, suz = v => 20 * Math.pow(260, v), ONCE = 7.5; // kaç saniye önceden söylensin
/* i: parça sırası (söz, davul, bas, melodi). is/alt: ilk yarı, is2/alt2: ikinci yarı. */
const TUR = {
  bas: { i: 2, is: 'Bası kapat', alt: 'Nakarat geliyor, ortam gerilsin.', is2: 'Bası aç', alt2: 'Nakarat vuruyor.', d: 'Kapat', d2: 'Aç' },
  davul: { i: 1, is: 'Davulu kapat', alt: 'Söz öne çıksın, sonra birden vursun.', is2: 'Davulu aç', alt2: 'Tam yerinde girsin.', d: 'Kapat', d2: 'Aç' },
  soz: { i: 0, is: 'Sözü kapat', alt: 'Burayı kalabalık söylesin.', is2: 'Sözü aç', alt2: 'Şarkıcı geri gelsin.', d: 'Kapat', d2: 'Aç' },
  melodi: { i: 3, is: 'Melodiyi kapat', alt: 'Davulla bas yalnız kalsın.', is2: 'Melodiyi aç', alt2: 'Müzik geri dolsun.', d: 'Kapat', d2: 'Aç' },
  suz: { fl: 1, is: 'Filtreyi sağa çevir', alt: 'Ses incelsin, nakarata hazırlık.', is2: 'Filtreyi ortala', alt2: 'Nakaratta ses geri dolsun.', d: 'Çevir', d2: 'Ortala' }
};
/* Bu şarkıda yapılabilecek hareketler, sırayla. Yer vuruş sayısıdır, hepsi 8 vuruş sürer ve cümle başında biter. */
function hamleler(d) {
  const v = d.v; if (!v) return []; const e = M.sur.on ? d.cikB : d.cikS, n = oteki(d), len = n.b ? boyu(d, n) || 16 : 32, tam = !M.kolay || !!M.sahne, im = [d.tk, !!d.pb, d.basl, e, len, tam, evre()].join('/'); if (d.hm && d.hm.im === im) return d.hm.L;
  const V = d.pb ? vuruslar(d) : null, bas0 = (d.basl || 0) + 32, son = Math.min(e == null ? 1e9 : e - 12 * bps(d), d.n - 24), G = v.mean(v.peak, v.peak + 8) || 1, gu = (b, l) => v.mean(b / 4 | 0, (b + l) / 4 | 0) / G, C = [...new Set([v.peak, v.peak2])].map(x => x * 4).sort((a, b) => a - b), A = [];
  const ek = (t, b, l, p, alt) => { if (b >= bas0 && b + l <= son) A.push({ t, b1: b, b2: b + l, p, alt }); };
  C.forEach((c, k) => { // nakarattan hemen önce: gerilim
    const b = c - 8, dolu = V ? ort(V.b, b, 8) > 0.35 : gu(b, 8) > 0.3; if (tam && k && gu(c - 16, 16) > 0.3) ek('suz', c - 16, 16, 2.6); else if (dolu) ek('bas', b, 8, k ? 2 : 3); else if (V && ort(V.r, b, 8) > 0.4) ek('davul', b, 8, 2, 'Bir an boşluk olsun, nakarat birden vursun.');
  });
  if (V) for (let b = d.cum + 8, soz = 0; b <= d.n - 24; b += 8) { // cümlenin son iki ölçüsü: hareket cümle başında biter
    const s = ort(V.s, b, 8), r = ort(V.r, b, 8), k = ort(V.b, b, 8), r2 = ort(V.r, b + 8, 8), k2 = ort(V.b, b + 8, 8), uc = mod(b + 8 - d.cum, 32), son4 = Math.min(ort(V.s, b, 4), ort(V.s, b + 4, 4)); if (s > 0.5) soz++; if (uc && uc !== 16) continue; const c = uc ? 0.25 : 0, yakin = C.some(x => Math.abs(x - 8 - b) < 9);
    if (soz > 4 && s > 0.6 && son4 > 0.45 && Math.max(r, k) > 0.5) ek('soz', b, 8, 2.8 - c + 0.02 * soz); // şarkının sözünü bir süre duydular, artık söyleyebilirler
    if (yakin || uc) continue; if (s > 0.5 && r > 0.5 && r2 > 0.5) ek('davul', b, 8, 1.8); else if (s < 0.15 && ort(V.s, b + 8, 4) < 0.3 && r > 0.5 && k > 0.5) { if (k2 > 0.5 && r2 > 0.5) ek('bas', b, 8, 1.5 + 0.01 * (b % 7), 'Kısa bir boşluk, sonra birden vursun.'); ek('melodi', b, 8, 1.3); }
  }
  const L = [], az = evre() === 'isin' ? 2 : 4; for (const x of A.sort((a, b) => b.p - a.p)) if (L.length < az && L.filter(y => y.t === x.t).length < (x.t === 'bas' ? 2 : 1) && L.every(y => x.b1 - y.b2 >= 40 || y.b1 - x.b2 >= 40)) L.push(x); L.sort((a, b) => a.b1 - b.b1); d.hm = { im, L }; return L;
}
/* ---------- şu an gösterilen öneri ----------
   as 0: bekliyor, 1: basıldı, vuruşunu bekliyor, 2: ilk yarı yapıldı, 3: bitti, "tamam" yazıyor */
const gosterilen = new Map(); // aynı öneri bir dakika içinde iki kez çıkmaz
let H = null, bosa = 0, say = 0, durT = {}, son = '';
const parcaEl = (d, i) => d.u.pc.children[i].children[0], hedefEl = h => h.el ? h.el() : h.T.fl ? d_(h).u.eq.f.w : parcaEl(d_(h), h.T.i), d_ = h => h.d;
const gorunur = e => !!e && e.offsetParent !== null;
const kapat1 = (h, t) => { const { d, T } = h; if (T.fl) return; if (d.pb || yedekVar()) { d.pk[T.i] = 0; parcaUygula(d, t); h.par = 1; } else { d.fl = SUZ; d.onB = true; if (d.in) git1(d.hp.frequency, suz(SUZ), t, 0.008); } };
const geriAc = (h, t = now()) => { const { d, T } = h; if (T.fl || d.onB) { d.fl = 0; d.onB = false; if (d.in) git1(d.hp.frequency, 20, t, 0.01); } if (h.par) { d.pk[T.i] = 1; parcaUygula(d, t); } };
/* Öneriyi bırakır. Yarım kalan hareket varsa şarkı hemen eski haline döner. */
function birak(kal) { const h = H; if (!h) return; H = null; if (h.as === 2 && !kal) geriAc(h); boya(); ciz(); }
function bitti(alt) { H = { as: 3, d: H.d, T: H.T, is: 'Tam yerinde', alt: alt || 'Böyle devam.', t: now() + 1.8 }; bosa = 0; boya(); }
const uygunDeck = () => { const A = D.filter(d => d.on), a = A[0]; return A.length === 1 && a.b && !(a.bek && now() < a.t0) && !a.loop && !a.slip && !a.cz && !M.oto && !M.vur && !M.bin && !M.don && !M.ist && !M.calis && !M.bekle ? a : null; };
function yurut() {
  const h = H, t = now(), { d, T } = h; if (h.as === 3) { if (t > h.t) { H = null; ciz(); } return; }
  if (uygunDeck() !== d || d.tk !== h.tk || engel()) return birak(); const p = yer(d, t), B = bps(d);
  if (h.dur) { if (!h.dur(d)) { H = null; ciz(); } else if (t > h.son) { H = null; bosa++; ciz(); } return; }
  if (h.as < 2) {
    if (T.fl && Math.abs(d.fl) > 0.06) { h.as = 2; h.el2 = 1; return ciz(); } if (basKapali(d)) { H = null; return ciz(); }
    if (p < h.b1 - 16 * B || h.as === 0 && p > h.b1 + 3 || p > h.b2 - 2) { if (h.as === 0) bosa++; H = null; return ciz(); } if (h.as === 1 && p >= h.b1 - (document.hidden ? 1.2 : 0.14) * B) { const k = Math.max(0, h.b1 - p) / B; kapat1(h, t + Math.max(0.01, k)); h.as = 2; h.bas2 = 0; boya(); }
    return;
  }
  if (p > h.b2 + (h.el2 ? 4.5 : 0.6) || p < h.b1 - (h.el2 ? 20 : 1.5)) { geriAc(h); return bitti(); } if (T.fl && !h.el2 && h.fs != null && Math.abs(d.fl - h.fs) > 0.02) h.el2 = 1; if (h.el2 && (p < h.b2 + 4 || Math.abs(d.fl) < 0.04)) { if (p > h.b2 - 6 && Math.abs(d.fl) < 0.04) { d.fl = 0; uygula(d); return bitti(); } return; }
  if (T.fl && !h.el2) { d.fl = h.fs = 0.62 * Math.min(1, Math.max(0, (p - h.b1) / (h.b2 - h.b1))); uygula(d); if (say % 3 === 0) mikserBoya(); }
  if (p >= h.b2 - (document.hidden ? 1.2 : 0.14) * B) { geriAc(h, t + Math.max(0.01, (h.b2 - p) / B)); bitti(h.bas2 ? '' : 'Geri açmayı ben yaptım.'); mikserBoya(); }
}
/* Masada unutulmuş bir şey varsa: kısık ses, ortada kalmış kol, kapalı kalmış parça. Birkaç saniye beklenir, belki bilerek yapılmıştır. */
function unutulan(a) {
  const t = now(), tut = (k, var_, sn) => { if (!var_) { durT[k] = 0; return false; } if (durT[k] === -a.tk) return false; if (!durT[k]) durT[k] = t; if (t - durT[k] < sn) return false; durT[k] = -a.tk; return true; }, tk = a.tk, ver = (is, alt, d, el, dur, yap) => { H = { d: a, tk, as: 0, is, alt, dg: d, el, dur, yap, son: t + 12, ok: '↑' }; return true; };
  const y = a.no ? -M.xf : M.xf, kp = a.pk.findIndex(x => !x), A = ['Sözü', 'Davulu', 'Bası', 'Melodiyi'];
  if (tut('vol', a.vol < 0.7, 6)) return ver('Sesi biraz aç', 'Bu şarkı kısık kalmış.', 'Aç', () => a.u.eq.s.w, d => d.vol < 0.95, () => { a.vol = 1; uygula(a); mikserBoya(); });
  if (!M.kolay && tut('kol', y > 0.35 && !M.kol, 6)) return ver(`Kolu ${a.no ? '2’ye' : '1’e'} çek`, 'Öbür tarafa kaymış, sesi kısıyor.', 'Çek', () => $('mxf').parentNode, d => (d.no ? -M.xf : M.xf) > 0.1, () => kolGit(yan(a), 0.6));
  if (!M.kolay && tut('eqb', basKapali(a), 18)) return ver('Bası aç', 'Uzun süredir kapalı.', 'Aç', () => a.u.eq.b.b, d => basKapali(d), () => { a.kes[0] = 0; a.eq[0] = 0; uygula(a); mikserBoya(); });
  if (!M.kolay && tut('fil', Math.abs(a.fl) > 0.15, 15)) return ver('Filtreyi ortala', 'Ses ince kalmış.', 'Ortala', () => a.u.eq.f.w, d => Math.abs(d.fl) > 0.04, () => { a.fl = 0; uygula(a); mikserBoya(); });
  if (tut('par' + kp, kp >= 0 && a.pk.filter(Boolean).length > 1, 40)) return ver(`${A[kp]} aç`, 'Uzun süredir kapalı.', 'Aç', () => parcaEl(a, kp), d => !d.pk[kp], () => { a.pk[kp] = 1; parcaUygula(a); boya(); });
  return false;
}
/* Her 30 milisaniyede bir çağrılır. */
function tik() {
  say++; if (M.sahne && (!M.sur.on || !M.sahneYog)) { if (H) birak(); return; } if (H) { yurut(); if (say % 3 === 0) ciz(); return; } if (say % 8 || !acik && !M.sahne || !M.acik || engel()) return; const a = uygunDeck(); if (!a) return; if (!M.sahne && unutulan(a)) return ciz(); if (!hepsi(a) || Math.abs(a.fl) > 0.04 || basKapali(a) || M.kol || a.vol < 0.7 || !M.kolay && (a.no ? -M.xf : M.xf) > 0.35) return; // önce eksik olan düzelsin
  const p = yer(a), B = bps(a), h = hamleler(a).find(x => x.b1 - p > 1.5 && x.b1 - p < ONCE * B && !(now() - gosterilen.get(a.tk + ':' + a.no + ':' + x.b1) < 60) && !(bosa > 3 && !M.sahne && x.p < 2.5)); if (!h) return;
  if (!M.sur.on && a.cikS == null && yerler(a, oteki(a).b ? boyu(a, oteki(a)) : 32).some(y => y.b > p && y.b < h.b2 + 7 * B)) return; // geçiş yeri geliyorsa söz sırası geçiş yardımcısının
  const T = TUR[h.t]; if (T.fl && !M.sahne && !gorunur(a.u.eq.f.w)) return; gosterilen.set(a.tk + ':' + a.no + ':' + h.b1, now()); H = { d: a, tk: a.tk, as: M.sahne ? 1 : 0, bas2: 0, T: h.alt ? { ...T, alt: h.alt } : T, b1: h.b1, b2: h.b2, t: h.t }; if (innerWidth < 1200 && M.sec !== a.no && !oteki(a).cz) { M.sec = a.no; boya(); } ciz(); // dar ekranda tek masanın düğmeleri görünür, yanan düğme onda olsun
}
/* Önerinin düğmesine, masadaki düğmeye ya da DJ aletinin tuşuna basıldı. İlk vuruşta hemen yapılır. Geri açarken nakarata az kaldıysa tam vuruşuna oturur. */
let basT = -1e9;
function yap() {
  const h = H, z = performance.now(); if (!h || h.as === 3) return; if (h.dur) { h.yap(); return bitti('Şimdi iyi.'); } if (z - basT < 350) return; basT = z; // çift tıklama emri geri almaz
  const p = yer(h.d), v = Math.ceil(p + 0.1 * bps(h.d)); if (h.as === 0) { if (h.b1 < v || h.b1 - p > 1.5) h.b1 = v; h.as = 1; h.el1 = 1; } else if (h.as === 2 && !h.bas2) { h.bas2 = 1; if (h.b2 - p > 2.5) h.b2 = v; } parcaBoya(); ciz();
}
/* Basılan ama vuruşunu bekleyen parça: düğmesi hemen yeni halini gösterir. */
const bekler = (d, i) => { const h = H; return !h || h.d !== d || h.dur || h.T.i !== i ? null : h.as === 1 && h.el1 ? false : h.as === 2 && h.bas2 ? true : null; };
/* Masadaki parça düğmesine basıldı: öneri onunsa hareketi öneri yürütür. */
function parca(d, i) { const h = H; if (!h || h.d !== d || h.as === 3) return false; if (h.dur ? h.el() === parcaEl(d, i) : h.T.i === i) { yap(); return true; } birak(!!h.el1); return false; } // DJ'in kapattığı parça, başka parçaya basınca geri açılmaz
function gec() { if (!H) return; const h = H; birak(); if (h.as === 3) return; bosa++; toast('Bu öneriyi geçtim.', 4500, { ad: 'Hiç gösterme', yap: () => { ayar(false); toast('Öneriler kapandı. Yardım’dan açarsın.', 4500); } }); }
function ayar(v) { if (v === undefined) return acik; acik = v; bosa = 0; try { localStorage.setItem('kabin-oneri', v ? '1' : '0'); } catch {} if (!v) birak(); }
/* ---------- çizim: yanan düğme ve öneri çubuğu ---------- */
let yanan = null; const yz = (e, m) => { if (e.textContent !== m) e.textContent = m; };
function ciz() {
  const k = $('onr'), h = M.sahne ? null : H; let e = h && h.as !== 3 ? hedefEl(h) : null; if (yanan && yanan !== e) { yanan.classList.remove('yesil', 'tut'); delete yanan.dataset.ok; } yanan = e;
  if (!h) { if (!k.hidden) { k.hidden = true; son = ''; } return; } const iki = h.as === 2, b = h.b1 == null ? null : Math.max(0, (iki ? h.b2 : h.b1) - yer(h.d)) / bps(h.d), hz = h.as === 1 || iki && h.bas2, T = h.T || h;
  if (e) { e.classList.add('yesil'); e.classList.toggle('tut', !!hz); e.dataset.ok = h.ok || (iki === !!T.fl ? '↓' : '↑'); }
  yz($('onS'), h.as === 3 ? '✓' : b == null ? '!' : String(Math.ceil(b))); yz($('onI'), h.as === 3 || h.dur ? h.is : iki ? T.is2 : T.is); yz($('onA'), h.as === 3 || h.dur ? h.alt : iki ? T.alt2 : T.alt);
  const y = $('onY'); y.hidden = h.as === 3; $('onX').hidden = h.as === 3; yz(y.firstChild, h.dg || (iki ? T.d2 : T.d)); k.classList.toggle('hz', !!hz); k.classList.toggle('ok', h.as === 3); if (k.hidden) k.hidden = false; yerles(k, e);
}
/* Bilgisayarda çubuk yanan düğmenin yanında durur, telefonda altta. */
const genis = matchMedia('(min-width:760px)');
function yerles(k, e) {
  const mk = e && e.closest('.ek'), r = genis.matches && gorunur(e) ? e.getBoundingClientRect() : null, ses = mk && H.d.u.eq.s.w, im = r ? [r.left | 0, r.top | 0, innerWidth, innerHeight, k.offsetWidth].join() : 'alt'; if (H && H.as === 3 && son) return; if (im === son) return; son = im;
  const dip = innerHeight - (innerWidth < 1200 ? 66 : 0); if (!r || r.bottom < 0 || r.bottom > dip) { k.classList.remove('yan'); k.style.cssText = ''; return; } k.classList.add('yan'); const w = k.offsetWidth, y = k.offsetHeight, x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12), alt = r.bottom + 12, ust = (mk ? ses.getBoundingClientRect().top : r.top) - y - 12, U = !((M.kolay || e.closest('.xf')) && alt + y < dip || ust < 0); // karıştırıcıda düğmelerin üstünü kapatmaz
  k.style.cssText = `left:${x}px;right:auto;bottom:auto;top:${U ? ust : alt}px;--ok:${Math.round(r.left + r.width / 2 - x)}px`; k.classList.toggle('ust', U); k.classList.toggle('oksuz', !!mk && e !== ses);
}
hemen($('onY'), yap); $('onX').onclick = gec;
return { tik, yap, parca, bekler, birak, ayar, hamleler, get su() { return H; }, get bosa() { return bosa; }, set bosa(x) { bosa = x; }, yanar: (d, i) => !!H && H.d === d && H.as !== 3 && !(H.as === 1 || H.bas2) && (H.dur ? H.el() === parcaEl(d, i) : H.T.i === i) };
};
