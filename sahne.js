'use strict';
/* Sahne: bilgisayar ve DJ aleti için. Aletin çizimi ekranda durur, sırası gelen tuş yanar, altında ne yapılacağı yazar.
   Müziği her zaman Kabin tam vaktinde yürütür: DJ hareketi yaparsa onun, kaçırırsa Kabin'in hanesine yazılır, müzikte hiçbir şey aksamaz.
   Alette yapılan her şey önce buradan geçer (kapi). Set sürerken müziği bozacak basışlar durdurulur, neden durdurulduğu yazılır. */
self.SAHNE_KUR = api => {
const { $, el, toast, mmss, E, M, st, SETUP, ALET } = api, D = M.D, S = M.sur, now = () => E.ctx ? E.ctx.currentTime : 0, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const oku = (k, v) => { try { const x = localStorage.getItem(k); return x == null ? v : x; } catch { return v; } }, sakla = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const oteki = d => D[1 - d.no], yan = d => d.no ? 1 : -1, bps = d => M.hedef(d) / 60, calan = () => D.filter(d => d.on), yon = v => v < 0 ? 'sola' : 'sağa', yz = (e, m) => { if (e.textContent !== m) e.textContent = m; };
const genis = matchMedia('(min-width:1200px)'), sakin = matchMedia('(prefers-reduced-motion:reduce)');
const YOG = [['Az', 'Yalnız geçişler. İlk gecen için.'], ['Normal', 'Geçişler ve şarkı içinde birkaç hareket.'], ['Şov', 'Elin hep alette, gözler hep sende.']];
let yog = clamp(+oku('kabin-yogun', '1') || 0, 0, 2), al = null, port = null, fiz = {}, fizT = {}, bv = [0, 0], R = new Map(), acikL = [], puan = { sen: 0, ben: 0, ust: 0 }, tur = 0, onceO = null, bosT = 0, eskiKolay = null, listeZ = 0, sonAlet = '', koruT = {}, dolu = '';

/* ---------- alet çizimi ---------- */
const kap = el('div', { className: 'shk2' }); $('shZ').prepend(kap);
const seciliAd = () => { const b = SETUP.bagli[0]; return b ? b.ad : oku('kabin-alet', 'DDJ-FLX4'); };
function aletKur() {
  const b = SETUP.bagli[0], ad = seciliAd(), im = (b ? b.id : 'yok') + ad; if (al && im === sonAlet) return; sonAlet = im; port = b || { id: 'ekran', ad, T: SETUP.tabloKur(ad), deck: 0 }; fiz = {}; fizT = {};
  al = ALET.kur(kap, ad, port.T, SETUP); R.clear(); const s = $('shD'); s.hidden = !!b; yz($('shDa'), b ? `${ad} bağlı` : 'Alet takılı değil, fareyle dene'); if (!b) s.value = ALET.ADLAR.includes(ad) ? ad : 'Genel'; olcu();
}
/* Çizim, boş kalan yere sığan en büyük boyda durur. */
function olcu() { if (!al || !M.sahne) return; const k = $('shC').getBoundingClientRect(), o = Math.min((k.width - 4) / 1000, (k.height - 2) / al.H), z = $('shZ'); if (o <= 0) return; z.style.width = Math.floor(1000 * o) + 'px'; z.style.height = Math.floor(al.H * o) + 'px'; al.yazilar(); dolu = ''; }

/* ---------- açılıp kapanma ---------- */
function ac(v, sessiz) {
  v = !!v && genis.matches; if (v === !!M.sahne) return; M.sahne = v; $('masa').classList.toggle('sahne', v); $('mSh').setAttribute('aria-pressed', String(v)); yz($('mSh'), v ? 'Masaya dön' : 'Sahne'); M.sahneYog = yog; if (!sessiz) sakla('kabin-sahne', v ? '1' : '0'); M.oneri.birak();
  if (v) { if (!M.kolay) { eskiKolay = 1; M.kolaySec(true); sakla('kabin-kolay', '0'); } listeKapa(); sonAlet = ''; aletKur(); requestAnimationFrame(() => { olcu(); tik(); }); } else { if (eskiKolay) { eskiKolay = null; M.kolaySec(false); } listeKapa(); $('masa').classList.remove('lst'); M.listele(); }
  M.boya();
}
function listeAc(el_) { if (!M.sahne) return; clearTimeout(listeZ); $('masa').classList.add('lst'); $('shLi').setAttribute('aria-pressed', 'true'); if (el_) listeZ = setTimeout(listeKapa, 9000); }
function listeKapa() { clearTimeout(listeZ); $('masa').classList.remove('lst'); $('shLi').setAttribute('aria-pressed', 'false'); }

/* ---------- senaryo ----------
   Adım: { id, e: çizimdeki yer, yer: "Deck 2, LOW", is: ne yapılacak, ned: neden, t: vakti, on: kaç saniye önce yansın, son: vaktinden ne kadar sonra Kabin üstlensin,
   h: düğmenin gideceği yer (-1 sol, 0 orta, 1 sağ) ya da boş (basılacak), tam: vuruşu önemli, insan: aletle değil elle, bos: puana girmez } */
const AD = { cal: 'PLAY/PAUSE', cue: 'CUE', sync: 'SYNC', bas: 'LOW', orta: 'MID', tiz: 'HI', kul: 'kulaklık CUE', yuk: 'LOAD', jog: 'plak', tempo: 'TEMPO', ses: 'ses sürgüsü', trim: 'TRIM', shift: 'SHIFT', in: 'IN', out: 'OUT', l4: 'LOOP', cl: 'loop yarım', cr: 'loop iki kat', kol: 'Geçiş kolu', gez: 'BROWSE', kulA: 'Kulaklıkta MASTER', kulM: 'Kulaklık karışımı' };
const adi = id => { const k = id.replace(/^[01]\./, ''), p = al.P.get(id), d = p && p.d, m = /^p\d$/.test(k) ? `${+k[1] + 1}. ped` : k === 'fil' ? al.filAd : id === al.fx(d || 0) ? al.fxAd : AD[k] || (al.not(id) || [])[0] || p && p.ad || k; return d == null || p.ek ? m : `Deck ${d + 1}, ${m}`; };
const ELLER = ['Elini havaya kaldır', 'İki elinle alkış tut', 'Kolunu kalabalığa uzat', 'Zıpla, onlar da zıplasın'];
const BAKIS = ['Kalabalığa bak, başını ritme salla', 'Bir kişiyle göz göze gel, gülümse', 'Kulaklığı çıkar, kalabalığa dön'];
const HAM = { bas: ['Ortam gerilsin, nakarat gelince geri vereceksin.', 'Nakarat vuruyor!'], davul: ['Söz öne çıksın.', 'Birden vursun.'], soz: ['Burayı kalabalık söylesin.', 'Şarkıcı geri gelsin.'], melodi: ['Davulla bas yalnız kalsın.', 'Müzik geri dolsun.'], suz: ['Yavaş yavaş çevir, ses incelsin.', 'Nakaratta ses geri dolsun.'] }, PNO = { soz: 0, davul: 1, bas: 2, melodi: 3 }, PNE = { soz: 'Söz', davul: 'Davul', melodi: 'Melodi' };
function uret() {
  const L = [], A = calan(), t = now(), o = M.oto && M.oto.t1 ? M.oto : null, V = M.vur; if (!A.length || !S.on || !al) return L; let a, n, T0 = null, len = 0, tarz = '', s, tm, t1;
  if (o) { ({ a, n, s, len, t0: T0, tm, t1 } = o); tarz = o.yanki ? 'yanki' : len > 16 ? 'uzun' : 'kisa'; } else if (V) { a = V.a; n = V.n; s = V.s; T0 = V.tB; tarz = 'soz'; }
  else { if (A.length !== 1) return L; a = A[0]; n = oteki(a); if (!a.b || a.bek && t < a.t0) return L; s = 1 / bps(a); if (n.b && !S.cal.has(n.t.id) && a.cikB != null && !a.loop) { const P = M.planKur(a, n); len = P.len; tarz = P.tarz; T0 = t + (a.cikB - M.yer(a)) * s; if (T0 < t - 0.5) T0 = null; } }
  if (T0 != null && tarz !== 'yanki' && tarz !== 'soz' && !o) { tm = T0 + len / 2 * s; t1 = T0 + len * s; }
  const k = [a.tk, a.no, n.tk, tur].join('.'), ek = (id, e, is, ned, zt, x) => { if (e && !al.P.has(e)) return; L.push({ id: `${k}:${id}`, e, yer: e ? adi(e) : 'Sen', is, ned, t: zt, on: 6, son: 0.7, ...x }); }, N = n.no + '.', Y = a.no + '.', hiz = !o && !V;
  if (hiz && (!n.t || S.cal.has(n.t.id)) && !n.yuk && bosT) { const x = st.tracks[S.sira[0]]; if (x) ek('yuk', N + 'yuk', 'Bas, şarkıyı koy', `Sırada ${x.name}. Başkasını istersen BROWSE ile seç.`, bosT + 12, { on: 20, son: 0 }); }
  if (T0 != null) {
    const f = fiz.kol; if (hiz && f != null && f * yan(a) < 0.6) ek('kolh', 'kol', `${a.no ? 'Sağa' : 'Sola'} çek`, 'Kol geride kalmış. Ses değişmez, yalnız hazırlık.', T0 - 16, { h: yan(a), on: 20, son: 0, bos: 1 });
    if (yog && al.P.has(N + 'ses') && fiz[N + 'ses'] != null && fiz[N + 'ses'] < 0.85 && hiz) ek('sesh', N + 'ses', 'Yukarı it', 'Yeni şarkının sesi açık olsun.', T0 - 15.5, { h: 1, on: 20, son: 0, bos: 1 });
    if (yog && len) ek('low', N + 'bas', 'Sola çevir', 'Yeni şarkının bası kapalı girsin.', T0 - 7, { h: -1, on: 8, son: 0 }); else if (yog && ((fiz[N + 'bas'] ?? bv[n.no]) < -0.5)) ek('lowa', N + 'bas', 'Ortaya getir', 'Yeni şarkı bütün gücüyle girsin.', T0 - 7, { h: 0, on: 8, son: 0 });
    if (yog > 1) { if (SETUP.KU.mod !== 'yok') ek('kul', N + 'kul', 'Bas, kulaklığı tak', 'Tek kulağınla sıradakini dinle.', T0 - 23, { on: 7, son: 0, bos: 1, hazir: () => !!SETUP.KU.d[n.no] }); ek('jog', N + 'jog', 'Hafifçe çevir', 'Hazırlık hareketi, ses değişmez.', T0 - 15.5, { on: 5, son: 0, bos: 1 }); }
    if (tarz === 'soz') {
      if (yog) ek('sus', Y + 'p1', 'Bas, davulu sustur', 'Müzik kesilecek, herkes bekleyecek.', T0 - 8 * s, { tam: 1 }); ek('cal', N + 'cal', 'Bas, sözü girsin', 'Yeni şarkının önce sözü duyulacak.', T0 - 4 * s, { tam: 1, on: yog ? 3.2 : 6 }); ek('kol', 'kol', `${n.no ? 'Sağa' : 'Sola'} çek`, 'Müzik patlıyor!', T0, { h: yan(n), tam: 1, on: 1.6, son: 2.5 }); if (yog) ek('eller', null, 'Elini havaya kaldır', 'Tam patladığı an.', T0 + 0.4, { insan: 1, on: 0.4, son: 3 });
    } else {
      if (tarz === 'yanki' && yog) ek('fx', al.fx(a.no), 'Bas, yankıyı aç', 'Eski şarkı yankıyla sönsün.', T0 - 2 * s, { tam: 1, on: 5 });
      ek('cal', N + 'cal', 'Bas, şarkı girsin', tarz === 'yanki' ? 'Eskisi sönerken yenisi başlar.' : 'Erken basarsan tam yerine ben oturturum.', T0, { tam: 1, on: tarz === 'yanki' && yog ? 3.4 : 7 });
      if (tarz === 'uzun') ek('orta', 'kol', 'Yavaşça ortaya getir', 'İki şarkı birlikte çalsın.', T0 + len * 0.25 * s, { h: 0, on: len * 0.25 * s, son: 2.5 });
      if (len && yog) { const e = Math.min(5, len / 4 * s); ek('taka', Y + 'bas', 'Sola çevir', 'İki elinle: eskisinin bası gitsin.', tm, { h: -1, tam: 1, on: e, son: 1.2 }); ek('takn', N + 'bas', 'Ortaya getir', 'İki elinle: yenisinin bası gelsin.', tm + 0.01, { h: 0, tam: 1, on: e, son: 1.2 }); }
      ek('kol', 'kol', `${tarz === 'yanki' ? '' : 'Yavaşça '}${n.no ? 'sağa' : 'sola'} çek`.replace(/^s/, 'S'), `${a.t ? a.t.name : 'Eski şarkı'} çıksın.`, len ? t1 : T0 + 2, { h: yan(n), on: len ? Math.max(1, t1 - tm - 0.3) : 1.8, son: len ? 1 : 4 });
      if (yog > 1 && len) ek('bak', null, BAKIS[a.tk % 3], 'Geçiş oturdu, keyfini çıkar.', t1 + 1.5, { insan: 1, on: 1.4, son: 3 });
    }
  }
  if (hiz && yog && a.v) {
    const p = M.yer(a), H = M.oneri.su, su = H && H.d === a && H.b1 != null ? H : null, C = [...new Set([a.v.peak, a.v.peak2])].map(x => x * 4).filter(c => c > (a.basl || 0) + 24 && (a.cikB == null || c < a.cikB - 8)), za = b => t + (b - p) * s;
    for (const h of M.oneri.hamleler(a)) {
      const buH = su && Math.abs(su.b1 - h.b1) < 1.5, y1 = za(h.b1), y2 = za(h.b2), i = PNO[h.t]; if (!buH && y1 < t + 6.6) continue; /* yaklaşan hareketi yürüten öneri bölümü almadıysa söylenmez */ const [n1, n2] = HAM[h.t], b = 'h' + h.b1;
      if (h.t === 'bas') { ek(b, Y + 'bas', 'Sola çevir', h.alt || n1, y1, { h: -1, tam: 1 }); ek(b + 'g', Y + 'bas', 'Ortaya getir', n2, y2, { h: 0, tam: 1, on: 3 }); } else if (h.t === 'suz') { ek(b, Y + 'fil', 'Yavaşça sağa çevir', n1, y1 + 2, { h: 0.7, on: 7, son: 4 }); ek(b + 'g', Y + 'fil', 'Ortaya getir', n2, y2, { h: 0, tam: 1, on: 3 }); }
      else { ek(b, Y + 'p' + i, `Bas, ${PNE[h.t].toLocaleLowerCase('tr')} sussun`, h.alt || n1, y1, { tam: 1 }); ek(b + 'g', Y + 'p' + i, `Bas, ${PNE[h.t].toLocaleLowerCase('tr')} gelsin`, n2, y2, { tam: 1, on: 3 }); }
    }
    C.forEach((c, i) => { if (za(c) > t - 3) ek('n' + c, null, ELLER[(a.tk + i) % 4], 'Nakarat vuruyor!', za(c) + 0.3, { insan: 1, on: 0.3, son: 3.5 }); if (yog > 1 && za(c - 24) > t - 3) ek('k' + c, null, BAKIS[(a.tk + i + 1) % 3], 'Nakarat geliyor, onları hazırla.', za(c - 24), { insan: 1, on: 1, son: 4 }); });
  }
  return L.sort((x, y) => x.t - y.t);
}
/* ---------- akış: hangi hareket açık, kim yaptı ----------
   as 0 bekliyor, 1 DJ yaptı, 2 Kabin yaptı, 3 zaten hazırdı ya da geçti */
const deger = id => id === 'kol' ? fiz.kol ?? M.xf : id.endsWith('.bas') ? fiz[id] ?? bv[+id[0]] : id.endsWith('.fil') ? fiz[id] ?? D[+id[0]].fl : fiz[id];
const tuttu = (s, v) => s.e === 'kol' ? s.h ? v * s.h >= 0.8 : Math.abs(v) <= 0.34 : s.e.endsWith('.ses') ? v >= 0.85 : s.h ? v * Math.sign(s.h) >= 0.4 : Math.abs(v) <= 0.2;
let sonIs = null; const bitir = (r, as, dt) => {
  r.as = as; r.bt = now(); const s = r.s; if (s.insan || as === 3) return; if (as === 2 && port.id === 'ekran' && s.h != null) fiz[s.e] = s.h; if (/:lowa?$/.test(s.id)) bv[+s.e[0]] = s.h; if (s.bos) return;
  if (as === 1) { puan.sen++; puan.ust++; } else { puan.ben++; puan.ust = 0; } sonIs = { as, t: performance.now(), m: as === 2 ? `${s.yer}: bunu ben yaptım` : !s.tam ? 'Tamam, güzel' : dt < -0.45 ? 'Güzel, tam yerine oturttum' : dt > 0.4 ? 'Biraz geç kaldın, ben yetiştim' : 'Tam yerinde!' };
};
function akis() {
  const t = now(), o = M.oto || M.vur; if (onceO && !o) { if (onceO.a.on && !onceO.n.on) tur++; else { const k = [onceO.a.tk, onceO.a.no, onceO.n.tk, tur].join('.') + ':'; for (const [id, r] of R) if (!r.as && id.startsWith(k)) r.kal = 1; } } onceO = o; // geçiş bitse de son hareketler (kolu sona çekmek gibi) ekranda kalır
  const L = uret(), var_ = new Set(); { const A = calan(); if (A.length === 1 && !o) { bosT = bosT || t; } else bosT = 0; }
  for (const s of L) { var_.add(s.id); let r = R.get(s.id); if (!r) R.set(s.id, r = { as: 0, s }); r.s = s; r.t = s.t; }
  for (const [id, r] of R) { const s = r.s, dt = t - r.t; if (r.as) { if (!var_.has(id) && t - r.bt > 20) R.delete(id); continue; } if (!var_.has(id) && !r.kal && dt < -0.3) { R.delete(id); continue; } r.ac = dt >= -s.on;
    if (r.ac && !r.bak) { r.bak = 1; if (s.hazir && s.hazir()) { bitir(r, 3); continue; } if (s.h != null && s.e) { const v = deger(s.e); if (v != null && tuttu(s, v)) { fizT[s.e] && performance.now() - fizT[s.e] < 5000 && !s.bos ? bitir(r, 1, 0) : bitir(r, 3); continue; } } } if (dt > s.son) bitir(r, s.insan ? 3 : 2); }
  acikL = [...R.values()].filter(r => !r.as && r.ac).sort((x, y) => x.t - y.t); return L;
}
/* Aletten ya da ekrandan bir hareket geldi: açık adımlardan birine uyuyor mu? */
function olay(id, v) { const r = acikL.find(r => !r.as && r.s.e === id && (r.s.h == null ? v === true : typeof v === 'number' && tuttu(r.s, v))); if (!r) return acikL.some(r => !r.as && r.s.e === id); bitir(r, 1, now() - r.t); acikL = acikL.filter(x => x !== r); ciz(); return true; }

/* ---------- kapı: set sürerken alette yapılan her şey ---------- */
const soyle = (id, m) => { const y = $('shY'); y.replaceChildren(el('b', { textContent: id ? adi(id) : '' }), ' ' + m); y.dataset.z = performance.now(); };
/* Çalan şarkıyı durduracak basış bir kez sorulur, ikincisi geçer. */
function koru(id, m) { const z = performance.now(); if (z - (koruT[id] || -9e9) < 2500) { koruT[id] = 0; return false; } koruT[id] = z; soyle(id, m); return true; }
const yakin = () => { const A = calan(), a = A[0]; return M.oto || M.vur || M.don || A.length !== 1 || M.oneri.su && M.oneri.su.b1 != null || a.cikB != null && a.cikB - M.yer(a) < 24; };
function sirala(d) { if (d.yuk) return; const id = SETUP.gezId(); if (id && !D.some(x => x.t && x.t.id === id && (x.on || x === d))) { SETUP.birak(); M.koy(d.no, id); } else { M.siraKur(); if (S.sira[0]) M.koy(d.no, S.sira[0]); } listeKapa(); }
function basla(d) { if (!S.on) puan = { sen: 0, ben: 0, ust: 0 }; const x = d && d.b ? d : D.find(d => d.b); if (S.on && !x) S.on = false; if (x) { M.cal(x); if (!S.on) M.surAc(); } else M.surAc(); }
function kapi(x, d, B, q, key) {
  if (!M.sahne) return false; const A = calan(), a = x.a, no = d ? d.no : null, P = no == null ? '' : no + '.';
  if (a === 'gez' || a === 'tasi' || a === 'dinle' || a === 'uyan') listeAc(true); if (a === 'gezBas' || a === 'sonraYap') listeKapa();
  if (B == null && q != null) { // sürgü ya da düğme çevrildi
    const id = a === 'kol' ? 'kol' : a === 'eq' ? P + ['bas', 'orta', 'tiz'][x.i] : a === 'filtre' ? P + 'fil' : P + a, v = a === 'ses' || a === 'derin' || a === 'kulakKar' ? q : Math.abs(q * 2 - 1) < 0.04 ? 0 : q * 2 - 1, once = fiz[id]; fiz[id] = v; if (Math.abs(v - (once ?? 9)) > 0.02) fizT[id] = performance.now(); if (!A.length || !S.on) return false; if (a === 'derin' || a === 'kulakKar') return false;
    const adim = olay(id, v), tut = m => { SETUP.birakKol(key, v); if (m && !adim) soyle(id, m); return true; }, c = A[0];
    if (a === 'kol') { const o = M.oto; if (o && o.t1 && !o.yanki && now() > o.t0 - 0.3) return v * yan(o.n) < -0.85 && now() > o.t0 && o.el ? tut('Geçiş sürüyor. Kolu bırak ya da öbür tarafa çek.') : false; if (o || M.vur || A.length !== 1) return tut(); const n = oteki(c), y = v * yan(n); if (once != null && once * yan(n) < -0.3) fiz.hz = 1; if (fiz.hz && y > 0.1 && !acikL.some(r => /:(kol|orta|cal)$/.test(r.s.id)) && n.b && !S.cal.has(n.t.id)) { fiz.hz = 0; erken(n, 'kol'); } return tut(y > -0.7 && !acikL.length ? 'Şu an ses değişmez, vakti gelince söylerim.' : ''); }
    if (a === 'tempo') return tut('Tempoyu Kabin tutuyor, iki şarkı hep eşit gider.'); if (a === 'trim') return tut('İki şarkının sesini Kabin eşitliyor.'); if (d !== c || A.length !== 1) return tut(d && !d.on ? 'Bu şarkı daha çalmıyor.' : ''); if (yakin() && a !== 'ses') return tut(); return adim && a !== 'ses' ? tut() : false;
  }
  if (a === 'shift' || a === 'mod' || a === 'kulakAna') return false; if (B === undefined) B = null;
  if (!A.length) { if (a === 'cal') { if (B) basla(d); return true; } return false; } if (!S.on) return false;
  if (a === 'dokun' || a === 'jog' || a === 'yan' || a === 'ara' || a === 'jogHiz') { if (olay(P + 'jog', true)) return true; if (a !== 'dokun' || B) soyle(P + 'jog', 'Set sürerken plak kilitli. Dokunabilirsin, müzik bozulmaz.'); return true; }
  if (a === 'ped') { if (!B) return false; if (olay(`${P}p${x.i & 7}`, true)) return true; if (!d.on || yakin()) { soyle(`${P}p${x.i & 7}`, d.on ? 'Şimdi değil, geçiş yaklaşıyor.' : 'Bu şarkı daha çalmıyor.'); return true; } return x.m === 'efekt' && [3, 5, 6].includes(x.i) ? koru(`${P}p${x.i}`, 'Bu, şarkıyı durdurur. Eminsen bir daha bas.') : false; }
  if (!B) return false;
  if (a === 'cal' || a === 'cue' || a === 'geriSar' || a === 'basa') {
    if (a === 'cal' && olay(P + 'cal', true)) return true; const o = M.oto || M.vur; if (o && d === o.n) { soyle(P + 'cal', 'Tamam, tam yerinde girecek.'); return true; }
    if (d.on) return koru(P + (a === 'cue' || a === 'basa' ? 'cue' : 'cal'), 'Bu şarkı çalıyor. Durdurmak istersen bir daha bas.'); if (a !== 'cal') { soyle(P + 'cue', 'Başlangıç yerini Kabin ayarladı.'); return true; } if (!d.b) { sirala(d); return true; } erken(d, 'cal'); return true;
  }
  if (a === 'yukle' || a === 'gezBas') { const y = a === 'yukle' ? d : D.find(z => !z.on); if (!y) return true; olay(y.no + '.yuk', true); if (y.on) soyle(y.no + '.yuk', 'Bu taraf çalıyor, öbürüne koy.'); else sirala(y); return true; }
  if (a === 'sync') { olay(P + 'sync', true); soyle(P + 'sync', 'Tempolar eşli, vuruşlar kilitli.'); return true; } if (a === 'kulak') { if (SETUP.KU.mod === 'yok') { soyle(P + 'kul', 'Kulaklık kapalı. Setup’tan nereye takılı olduğunu seç.'); return true; } olay(P + 'kul', true); return false; }
  if (a === 'yap') { const f = al.fx(calan()[0].no); if (olay(f, true) || M.oto || M.vur) return true; M.puf(calan()[0]); soyle(f, 'Bir vuruşluk yankı.'); return true; }
  if (a === 'gecir') { if (M.oto || M.vur) { soyle('sfad', 'Zaten geçiyoruz.'); return true; } erken(oteki(calan()[0]), 'cal'); return true; } if (a === 'sur') return koru('scfx', 'Set sürüyor. Bitirmek istersen bir daha bas.');
  if (/^(loop|yari|kat|atla|parca|yer|tarz)/.test(a)) { if (M.oto || M.vur || d && (!d.on || yakin())) { soyle(d ? P + (a.startsWith('atla') ? 'jog' : 'l4') : '', 'Şimdi değil, geçiş yaklaşıyor.'); return true; } return false; }
  return false;
}
/* Vakti gelmeden PLAY'e bastı ya da kolu çekti: fikri değişti, geçiş önündeki ilk güzel yerde olur. */
function erken(n, ne) { const a = oteki(n); if (!n.b || S.cal.has(n.t.id)) return sirala(n); M.gecir(); const o = M.oto || M.vur; if (!o) return; const id = [a.tk, a.no, n.tk, tur].join('.') + ':' + (ne === 'kol' ? 'cal' : 'cal'); R.set(id, { as: 1, bt: now(), s: { id, e: n.no + '.cal' }, t: now() }); puan.sen++; puan.ust++; sonIs = { as: 1, t: performance.now(), m: 'Erken geçiyoruz, ben oturtuyorum' }; tik(); }

/* ---------- çizim ---------- */
const PARCA = ['Söz', 'Davul', 'Bas', 'Melodi']; let pusla = [];
function pedAdi(d, m, i) { if (m === 'parca') return i < 4 ? PARCA[i] : 'Tek ' + PARCA[i & 3].toLocaleLowerCase('tr'); if (m === 'isaret') return i > 6 ? 'Sil' : d.isr[i] ? d.isr[i].ad || 'İşaret' : ''; return M.pedAd(m, i).replace(' vuruş', ''); }
function canli() {
  const t = now(), o = M.oto && M.oto.t1 && M.oto.len ? M.oto : null, H = M.oneri.su; { const A = calan(); if (o) { bv[o.n.no] = t < o.tm ? -1 : 0; bv[o.a.no] = t < o.tm ? 0 : -1; } else if (A.length === 1) { const d = A[0]; bv[d.no] = H && H.d === d && H.t === 'bas' && H.as === 2 ? -1 : d.kes[0] ? -1 : d.eq[0]; } else if (!A.length) bv = [0, 0]; }
  const kd = (id, v, f) => { const p = al.P.get(id); if (p) al.deger(p, v, f); }, ik = (id, v) => { const p = al.P.get(id); if (p) al.isik(p, v); };
  for (const d of D) {
    const P = d.no + '.'; kd(P + 'bas', bv[d.no], fiz[P + 'bas']); kd(P + 'orta', d.eq[1], fiz[P + 'orta']); kd(P + 'tiz', d.eq[2], fiz[P + 'tiz']); kd(P + 'fil', d.fl, fiz[P + 'fil']); kd(P + 'trim', d.trm || 0, fiz[P + 'trim']); kd(P + 'ses', d.vol, fiz[P + 'ses']); kd(P + 'tempo', M.taban ? clamp((M.bpm / M.taban - 1) / 0.08, -1, 1) : 0, fiz[P + 'tempo']);
    ik(P + 'cal', d.on); ik(P + 'cue', !!d.b && !d.on); ik(P + 'sync', !!d.b && d.sync); ik(P + 'kul', SETUP.KU.d[d.no]); ik(P + 'yuk', !!d.b); ik(P + 'in', d.im != null || !!d.loop); ik(P + 'out', !!d.loop); ik(P + 'l4', !!d.loop); const m = d.amod || 'isaret'; for (let i = 0; i < 4; i++) ik(P + 'm' + i, (d.amodI == null ? 0 : d.amodI & 3) === i);
    for (let i = 0; i < 8; i++) { const p = al.P.get(P + 'p' + i); if (!p) continue; const sr = i < 4 && acikL.some(r => r.s.e === P + 'p' + i), y = sr ? PARCA[i] : pedAdi(d, m, i); al.pedYaz(p, y, !d.b || !sr && m === 'isaret' && !d.isr[i]); al.isik(p, d.b && (m === 'parca' ? i < 4 ? d.pk[i] : 0 : m === 'loop' ? d.loop && [1, 4, 8, 16][i] === d.loop.l : m === 'isaret' ? !!d.isr[i] : 0)); }
    al.plakYaz(d.no, d.t ? d.t.name : 'Boş', d.b ? '-' + mmss((d.n - M.yer(d)) / bps(d)) : d.yuk ? 'geliyor' : '', d.on);
  }
  kd('kol', M.xf, fiz.kol); kd('kulM', SETUP.KU.kar * 2 - 1); kd('fxl', ((M.derin || 0.7) - 0.575) / 0.325); ik('kulA', SETUP.KU.ana); ik('scfx', S.on); ik('sfad', !!(M.oto || M.vur)); if (acikL[0]) al.ekran(acikL[0].s.is, acikL[0].s.yer); else { const c = calan()[0]; al.ekran(c ? c.t.name : 'Kabin', c ? 'çalıyor' : ''); }
}
const sn = x => x > 59 ? mmss(x) : String(Math.max(0, Math.ceil(x)));
function ciz() {
  if (!M.sahne || !al) return; const t = now(), L = [...R.values()].filter(r => !r.as && r.t > t - 0.2 || !r.as && r.ac).sort((x, y) => x.t - y.t), A = calan(), b = acikL[0] || null, K = $('shK'), once = L.filter(r => !r.ac), sr = once[0];
  const ilk = b && b.s.insan && acikL.find(r => !r.s.insan) || b, kal = ilk ? Math.max(0, ilk.t - t) : sr ? sr.t - t : null, g = sonIs && performance.now() - sonIs.t < 1700 ? sonIs : null;
  K.classList.toggle('ac', !!ilk); K.classList.toggle('in', !!(ilk && ilk.s.insan)); K.classList.toggle('simdi', !!ilk && kal < 0.5);
  if (!A.length) { const az = Object.values(st.tracks).filter(x => x.an && !x.missing && !x.err).length < 2; yz($('shS'), '▶'); yz($('shSa'), ''); yz($('shE'), puan.sen + puan.ben > 3 ? `Son sette ${puan.sen} hareket senden, ${puan.ben} Kabin’den` : 'Hazır'); yz($('shI'), az ? 'Önce şarkı ekle' : 'PLAY’e bas, set başlasın'); yz($('shN'), az ? 'Alttaki Şarkılar’dan dosyalarını seç.' : 'Sürgüler yukarıda, düğmeler ortada, geçiş kolu solda dursun.'); }
  else if (!S.on) { yz($('shS'), ''); yz($('shSa'), ''); yz($('shE'), 'Serbest'); yz($('shI'), 'Set durdu, alet sende'); yz($('shN'), 'Seti sürdür’e basarsan sıradaki hareketleri yine söylerim.'); }
  else if (ilk) { const s = ilk.s; yz($('shS'), s.insan ? '✋' : s.t == null ? '' : sn(kal)); yz($('shSa'), s.insan ? '' : kal < 0.5 ? 'şimdi' : 'saniye'); yz($('shE'), s.yer); yz($('shI'), s.is); yz($('shN'), s.ned); }
  else if (M.oto || M.vur) { yz($('shS'), ''); yz($('shSa'), ''); yz($('shE'), 'Geçiş'); yz($('shI'), 'Güzel gidiyor'); yz($('shN'), sr ? 'Sıradaki hareket geliyor.' : 'Yeni şarkı oturuyor.'); }
  else { const uz = kal != null && kal > 14; yz($('shS'), kal == null ? '' : sn(kal)); yz($('shSa'), kal == null ? '' : kal > 59 ? 'dakika' : 'saniye'); yz($('shE'), uz ? 'Elin boş' : 'Birazdan'); yz($('shI'), uz ? 'Kalabalığın keyfini çıkar' : sr ? sr.s.is : 'Şarkı çalıyor'); yz($('shN'), uz ? 'Müzik sende, sıran gelince burası yeşil yanar.' : sr ? sr.s.yer : S.sira.length ? 'Sıradaki hareketi hazırlıyorum.' : 'Başka şarkı kalmadı, Şarkılar’dan ekle.'); }
  { const G = $('shG'), m = g ? g.m : ''; yz(G, m); G.className = 'shg' + (g ? g.as === 1 ? ' iyi' : ' ben' : ''); }
  { const l = $('shL'), X = L.filter(r => r !== (ilk || kal != null && kal <= 14 && sr)).slice(0, innerHeight < 720 ? 3 : innerHeight < 800 ? 4 : 5); while (l.children.length < X.length) l.append(el('li', {}, el('b'), el('div', {}, el('span'), el('strong')))); while (l.children.length > X.length) l.lastChild.remove(); X.forEach((r, i) => { const e = l.children[i]; e.classList.toggle('ac', !!r.ac); e.classList.toggle('in', !!r.s.insan); yz(e.children[0], r.ac && r.t - t < 0.5 ? 'şimdi' : mmss(Math.ceil(Math.max(0, r.t - t)))); yz(e.children[1].children[0], r.s.yer); yz(e.children[1].children[1], r.s.is); }); $('shB').hidden = !!X.length; yz($('shB'), !A.length ? 'Set başlayınca yapacakların burada sıralanır.' : S.on ? 'Şimdilik bir şey yok, müzik sende.' : 'Seti sürdürünce yine dolar.'); }
  yz($('shPs'), String(puan.sen)); yz($('shPb'), String(puan.ben)); yz($('shPu'), puan.ust > 2 ? `Üst üste ${puan.ust}` : ''); $('shV').hidden = !(M.oto && now() < (M.oto.t0 || 0) - 0.3 || M.vur && M.vur.as < 1); $('shAt').hidden = !A.length || !S.on || !$('shV').hidden; $('shAt').disabled = atlaK() < 4; yz($('shBs'), !A.length ? 'Seti başlat' : S.on ? 'Seti bırak' : 'Seti sürdür'); $('shBs').classList.toggle('hot', !S.on || !A.length);
  /* aletin üstündeki yeşil yerler ve yanlarındaki kısa yazılar */
  const V = acikL.filter(r => r.s.e).slice(0, 3), H = V.map(r => ({ el: r.s.e, yon: r.s.h == null ? '' : r.s.h < 0 ? 'sol' : r.s.h > 0 ? 'sag' : 'orta', hedef: r.s.h, simdi: deger(r.s.e) || 0, tip: '', r })); if (!A.length && !D.some(d => d.on)) H.push({ el: '0.cal', yon: '', tip: '', r: null }); const sn1 = once.find(r => r.s.e && r.t - t < 14); if (sn1 && !H.some(h => h.el === sn1.s.e)) H.push({ el: sn1.s.e, yon: '', tip: 'sonra' }); al.hedefler(H); pusulalar(H.filter(h => h.tip !== 'sonra'));
}
/* Kısa yazı: tuşun hemen altında ne yapılacağı ve kaç saniye kaldığı */
function pusulalar(H) {
  const k = $('shT'), z = $('shZ'), W = z.clientWidth, t = now(); while (k.children.length < H.length) k.append(el('div', { className: 'pus' }, el('b'), el('i'))); while (k.children.length > H.length) k.lastChild.remove(); pusla = H; const im = H.map(h => h.el).join() + W, yeni = im !== dolu; dolu = im;
  H.forEach((h, i) => { const e = k.children[i], s = h.r && h.r.s; yz(e.children[0], s ? s.is.replace(/^(Yavaşça|Hafifçe) (.)/, (_, a, b) => b.toLocaleUpperCase('tr')) : 'Bas, başlasın'); const kal = h.r ? h.r.t - t : null; yz(e.children[1], kal == null ? '' : kal < 0.5 ? 'şimdi' : sn(kal)); e.classList.toggle('simdi', kal != null && kal < 0.5); if (!yeni) return; const b = al.kutu(h.el), o = W / 1000, w = e.offsetWidth, y = e.offsetHeight, x = b.x * o, fader = b.h > 40 && b.w < 40; let L = x - w / 2, T = (b.y + b.h) * o + 13, us = 0, yn = 0; if (fader) { const sg = b.x * o + b.w * o + 14 + w < W; L = sg ? (b.x + b.w) * o + 14 : (b.x - b.w) * o - 14 - w; T = b.y * o - y / 2; yn = sg ? 1 : 2; } else if (T + y > b.H * o + 30) { T = (b.y - b.h) * o - y - 13; us = 1; }
    L = clamp(L, 2, W - w - 2); H.slice(0, i).forEach((g, j) => { const q = k.children[j]; if (q._x == null) return; if (Math.abs(q._y - T) < y + 2 && L < q._x + q.offsetWidth + 4 && L + w + 4 > q._x) { if (x >= q._m) { L = Math.max(L, q._x + q.offsetWidth + 6); } else { L = Math.min(L, q._x - w - 6); } } }); e._x = L; e._y = T; e._m = x; e.style.transform = `translate(${Math.round(L)}px,${Math.round(T)}px)`; e.style.setProperty('--ok', clamp(Math.round(x - L), 12, w - 12) + 'px'); e.className = 'pus' + (us ? ' us' : '') + (yn ? ' yn' + yn : ''); });
}
let sayT = 0; function tik() { if (!M.sahne || !M.acik || !al) return; akis(); canli(); ciz(); serbest(); if (++sayT % 5 === 0) { const y = $('shY'); if (y.dataset.z && performance.now() - y.dataset.z > 5000) { y.replaceChildren(); delete y.dataset.z; } } }
setInterval(tik, 90);
/* DJ'in elle değiştirip unuttuğu şeyler: loop ve kısılan sesler sekiz saniye sonra kendi düzelir. */
let serT = {}; function serbest() { const A = calan(), d = A[0]; if (!S.on || A.length !== 1 || M.oto || M.vur) { serT = {}; return; } const z = performance.now(), n = oteki(d), H = M.oneri.su, son = d.cikB != null && d.cikB - M.yer(d) < 20 ? 2000 : 8000, bak = (k, v, f, m) => { if (!v) { serT[k] = 0; return; } if (!serT[k]) serT[k] = z; else if (z - serT[k] > son) { serT[k] = 0; f(); M.uygula(d); M.mikserBoya(); M.boya(); soyle(d.no + '.jog', m); } }; bak('l', d.loop && !d.slip && d.n - M.yer(d) > 40, () => M.loopCik(d), 'Loop’tan ben çıktım, şarkı sürüyor.'); bak('e', !H && (d.eq.some(x => Math.abs(x) > 0.12) || Math.abs(d.fl) > 0.08 || d.kes.some(Boolean)), () => { d.eq = [0, 0, 0]; d.kes = [0, 0, 0]; d.fl = 0; }, 'Sesi ben düzelttim.'); bak('v', d.vol < 0.9, () => { d.vol = 1; }, 'Sesi ben açtım.'); bak('p', !H && !d.pk.every(Boolean), () => { d.pk = [1, 1, 1, 1]; M.parcaUygula(d); }, 'Susan parçayı ben açtım.');
  /* Bekleyen şarkı hep tam ses ve düz girsin. */
  if (n.vol !== 1 || n.fl || n.eq.some(Boolean) || n.kes.some(Boolean) || !n.pk.every(Boolean)) { n.vol = 1; n.fl = 0; n.eq = [0, 0, 0]; n.kes = [0, 0, 0]; if (!n.pk.every(Boolean)) { n.pk = [1, 1, 1, 1]; if (n.b) M.parcaUygula(n); } M.uygula(n); M.mikserBoya(); M.boya(); } }
/* Her karede: plaklar döner, halkalar daralır. */
function kare() { if (!M.sahne || !al) return; const t = now(); if (!sakin.matches) for (const d of D) if (d.b) al.kare(d.no, M.yer(d) * 60 / d.bpm / 1.8 * 360 % 360, M.yer(d) / d.n); for (const d of D) al.vu(d.no, d.on ? d.vu : 0); al.halka(h => h.r ? h.r.s.on > 12 ? 0.25 : (h.r.t - t) / Math.min(6, h.r.s.on) : 0.3); }

/* ---------- aletten gelen her basış çizimde yanar ---------- */
function iz(p, key, x, v, bas) {
  if (!M.sahne || !al || bas === false) return; if (p.id !== port.id) { if (!p.T.calar || !port.T.calar) return; } const dk = x && x.d === 'port' ? p.deck : x && x.d, id = al.bul(key, dk) || al.yeri(x, dk), e = id && al.P.get(id), z = performance.now(); if (!e) { if (bas) soyle('', 'Bu tuşun Kabin’de işi yok, müziğe dokunmaz.'); return; } if (bas || z - (e.vt || 0) > 350) { e.vt = z; al.vur(e); } if (e.k === 'gez') { const d = v < 64 ? v : v - 128; e.don_ = (e.don_ || 0) + (bas ? 0 : d * 18); al.deger(e, e.don_); } if (bas || !x || e.t !== 'j') anlat(id, x, bas);
}
function anlat(id, x) { const n = al.not(id), a = x && x.a !== 'bos' ? SETUP.anlat(x) : null; if (a) soyle(id, a[1] ? `${a[0]}. ${a[1]}` : a[0]); else if (n) soyle(id, n[1]); else soyle(id, 'Kabin’de işi yok, müziğe dokunmaz.'); }
/* Işığı olan tuşta sıra varsa aletin kendi ışığı da yanıp söner. */
const ISIK = { cal: 'cal', dolu: 'yuk', kulak: 'kul', sync: 'sync' };
M.sahneYanar = (ad, dn, i, m) => { if (!M.sahne || !al) return false; if (!calan().length) return ad === 'cal' && dn === 0; const id = ad === 'ped' ? `${dn}.p${i}` : ad === 'yap' ? al.fx(calan()[0].no) : ISIK[ad] ? `${dn}.${ISIK[ad]}` : null; return !!id && acikL.some(r => r.s.e === id) && !(ad === 'yap' && !/fx/.test(id)); };
M.sahneBekle = a => !!M.sahne && M.acik && !!al && al.P.has(oteki(a).no + '.yuk') && !!S.sira.length && now() - (bosT || now()) < 12 && a.n - M.yer(a) > 90 * bps(a);
M.kapi = kapi; M.iz = iz; M.sahneKare = kare;

/* ---------- ekrandan: çizimdeki tuşa fareyle basmak aletteki tuşa basmakla aynıdır ---------- */
let tutulan = null; const isi = p => { if (p.t === 'p') { const d = D[p.d]; return { a: 'ped', d: p.d, m: d.amod || 'isaret', i: +p.k[1], s: 0 }; } return p.x_ || null; };
function elleBas(id, B) { const p = al.P.get(id); if (!p) return; const x = isi(p); if (B) { al.vur(p); anlat(id, x); } if (x) SETUP.isle(x, p.d || 0, B); }
$('shZ').addEventListener('pointerdown', e => {
  const g = e.target.closest('.a_'); if (!g || e.button || !al) return; e.preventDefault(); const p = al.P.get(g.dataset.id); if (!p) return; const r = acikL.find(r => r.s.e === p.id), x = isi(p); try { $('shZ').setPointerCapture(e.pointerId); } catch {}
  if (r && r.s.h != null) { fiz[p.id] = r.s.h; al.vur(p); olay(p.id, r.s.h); return; } if (r && r.s.e.endsWith('.jog')) return void olay(p.id, true);
  if (p.t === 'k' || p.t === 'f' || p.t === 'x') { al.vur(p); anlat(p.id, x); if (!x) return; const o = $('shZ').clientWidth / 1000, y0 = e.clientY, x0 = e.clientX, iki = p.t === 'f' && p.k !== 'tempo', v0 = p.k === 'kol' ? M.xf : p.k === 'ses' ? D[p.d].vol : p.k === 'tempo' ? (M.taban ? (M.bpm / M.taban - 1) / 0.08 : 0) : p.k === 'bas' ? bv[p.d] : p.k === 'orta' ? D[p.d].eq[1] : p.k === 'tiz' ? D[p.d].eq[2] : p.k === 'fil' ? D[p.d].fl : p.k === 'trim' ? D[p.d].trm || 0 : 0; tutulan = { p, ilk: 1, sur: m => { let v = p.t === 'x' ? v0 + (m.clientX - x0) / o / (p.w / 2) : p.t === 'f' ? v0 + (y0 - m.clientY) / o / (p.b - p.a) * (iki ? 1 : -2) : v0 + (y0 - m.clientY + (m.clientX - x0) * 0.6) / 70; v = clamp(v, iki ? 0 : -1, 1); if (!iki && Math.abs(v) < 0.05) v = 0; SETUP.kolla(x, p.d || 0, iki ? v : (v + 1) / 2, tutulan.ilk); tutulan.ilk = 0; } }; return; }
  if (p.t === 'e') { al.vur(p); $('masa').classList.contains('lst') ? listeKapa() : listeAc(); soyle(p.id, 'Listede gezersin. Alette çevirince şarkılar burada açılır.'); return; } if (p.t === 'j') { al.vur(p); soyle(p.id, S.on && calan().length ? 'Set sürerken plak kilitli. Dokunabilirsin, müzik bozulmaz.' : 'Alette dokunup çevirince scratch yapar.'); return; } elleBas(p.id, true); tutulan = { p, bas: 1 };
});
$('shZ').addEventListener('pointermove', e => { if (tutulan && tutulan.sur) tutulan.sur(e); }); for (const n of ['pointerup', 'pointercancel']) $('shZ').addEventListener(n, () => { const x = tutulan; tutulan = null; if (x && x.bas) elleBas(x.p.id, false); });
$('shZ').addEventListener('wheel', e => { const g = e.target.closest('.a_'), p = g && al.P.get(g.dataset.id); if (!p || p.t !== 'e') return; e.preventDefault(); listeAc(true); SETUP.gez(Math.sign(e.deltaY)); }, { passive: false });
/* Klavye: boşluk sıradaki hareketi yapar, A ve J iki PLAY, oklar kol. */
const siradaki = () => { const r = acikL.find(r => !r.s.insan); if (!calan().length) return basla(D[0]); if (!r) return soyle('', 'Şu an yapacak bir şey yok, müzik sende.'); if (r.s.h != null) { fiz[r.s.e] = r.s.h; olay(r.s.e, r.s.h); } else if (r.s.e.endsWith('.jog')) olay(r.s.e, true); else elleBas(r.s.e, true); };
M.sahneTus = e => { const c = e.code; if (c === 'Escape') { listeKapa(); return true; } if (c === 'Space') { if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') e.target.blur(); e.preventDefault(); if (!e.repeat) siradaki(); return true; } if (c === 'KeyA' || c === 'KeyJ') { if (!e.repeat) elleBas((c === 'KeyA' ? 0 : 1) + '.cal', true); return true; } if (c === 'KeyG') { if (!e.repeat && calan().length) kapi({ a: 'gecir' }, null, true); return true; } const i = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma'].indexOf(c); if (i >= 0) { if (!e.repeat) { const d = D[i >> 2]; if (!kapi({ a: 'ped', m: 'parca', i: i & 3, s: 0 }, d, true)) M.parcaBas(d, i & 3); } return true; }
  if ((c === 'ArrowLeft' || c === 'ArrowRight') && e.target.type !== 'range') { e.preventDefault(); const p = al.P.get('kol'); if (p && p.x_) SETUP.kolla(p.x_, 0, (clamp((fiz.kol ?? M.xf) + (c === 'ArrowLeft' ? -0.2 : 0.2), -1, 1) + 1) / 2, 1); return true; } return c === 'KeyY'; };

/* ---------- düğmeler ---------- */
/* Prova: sıradaki harekete on saniye kala, ölçü başına gider. */
function atlaK() { const a = calan()[0], r = [...R.values()].filter(r => !r.as && !r.ac && !r.s.insan).sort((x, y) => x.t - y.t)[0]; return !a || !r || M.oto || M.vur || acikL.some(r => !r.s.insan) ? 0 : Math.floor((r.t - now() - r.s.on - 2) * bps(a) / 4) * 4; }
function atla() { const a = calan()[0], k = atlaK(); if (k >= 4) M.atla(a, k); }
$('shYo').append(...YOG.map(([n], i) => el('button', { type: 'button', role: 'radio', textContent: n, on: { click: () => yogSec(i) } }))); function yogSec(i) { yog = i; M.sahneYog = i; sakla('kabin-yogun', String(i)); yogBoya(); R.clear(); tik(); } function yogBoya() { [...$('shYo').children].forEach((b, i) => b.setAttribute('aria-checked', String(i === yog))); yz($('shYa'), YOG[yog][1]); } yogBoya(); M.sahneYog = yog;
$('mSh').onclick = () => ac(!M.sahne); $('shLi').onclick = () => $('masa').classList.contains('lst') ? listeKapa() : listeAc(); $('shAt').onclick = atla; $('shV').onclick = () => { M.vazgec(); R.clear(); }; $('shBs').onclick = () => { if (!calan().length) return basla(D.find(d => d.b)); M.surAc(); if (!S.on) R.clear(); }; $('shD').append(...[...ALET.ADLAR, 'Genel'].map(a => el('option', { value: a, textContent: a === 'Genel' ? 'Başka alet' : a }))); $('shD').onchange = e => { sakla('kabin-alet', e.target.value); sonAlet = ''; aletKur(); tik(); }; $('shLk').onclick = listeKapa;
/* Alet takılınca Sahne kendi açılır. DJ bir kez kapattıysa bir daha kendi açılmaz. */
M.aletGeldi = var_ => { if (M.sahne) { aletKur(); tik(); } else if (var_ && M.kolay && genis.matches && oku('kabin-sahne', '1') === '1' && !$('masa').hidden) ac(true, true); };
genis.addEventListener('change', () => { if (!genis.matches && M.sahne) ac(false, true); }); new ResizeObserver(() => { if (M.sahne) olcu(); }).observe($('shC')); if (oku('kabin-sahne', '') === '1') requestAnimationFrame(() => ac(true, true));
document.fonts && document.fonts.ready.then(() => { if (al) al.yazilar(); });
return { ac, basla, atla, siradaki, get al() { return al; }, get acik() { return acikL; }, get R() { return R; }, get puan() { return puan; }, get fiz() { return fiz; }, get bv() { return bv; }, uret, yogSec, kurDene: (ad, T) => ALET.kur(el('div'), ad, T, SETUP), deneAlet(ad) { sakla('kabin-alet', ad); sonAlet = ''; aletKur(); tik(); }, sifirla() { puan = { sen: 0, ben: 0, ust: 0 }; R.clear(); }, tik };
};
