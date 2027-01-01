'use strict';
/* Sahne: bilgisayar ve DJ aleti için. Aletin çizimi ekranda durur, sırası gelen tuş yanar, altında ne yapılacağı yazar.
   Müziği her zaman Kabin tam vaktinde yürütür: DJ hareketi yaparsa onun, kaçırırsa Kabin'in hanesine yazılır, müzikte hiçbir şey aksamaz.
   Alette yapılan her şey önce buradan geçer (kapi). Sırası gelen hareket sayılır, set sürer. DJ sırası gelmeden bir şeye dokunursa istediği yapılır ve masa ona geçer. */
self.SAHNE_KUR = api => {
const { $, el, toast, mmss, E, M, st, SETUP, ALET } = api, D = M.D, S = M.sur, now = () => E.ctx ? E.ctx.currentTime : 0, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const oku = (k, v) => { try { const x = localStorage.getItem(k); return x == null ? v : x; } catch { return v; } }, sakla = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const oteki = d => D[1 - d.no], yan = d => d.no ? 1 : -1, bps = d => M.hedef(d) / 60, calan = () => D.filter(d => d.on), yon = v => v < 0 ? 'sola' : 'sağa', yz = (e, m) => { if (e.textContent !== m) e.textContent = m; };
const genis = matchMedia('(min-width:1200px)'), sakin = matchMedia('(prefers-reduced-motion:reduce)');
const YOG = [['Az', 'Yalnız geçişler. İlk gecen için.'], ['Normal', 'Geçişler ve şarkı içinde birkaç hareket.'], ['Şov', 'Elin hep alette, gözler hep sende.']];
let yog = clamp(+oku('kabin-yogun', '1') || 0, 0, 2), al = null, port = null, fiz = {}, fizT = {}, bv = [0, 0], R = new Map(), acikL = [], puan = { sen: 0, ben: 0, ust: 0 }, tur = 0, onceO = null, bosT = 0, eskiKolay = null, listeZ = 0, sonAlet = '', dolu = '';

/* ---------- alet çizimi ---------- */
const kap = el('div', { className: 'shk2' }); $('shZ').prepend(kap);
const seciliAd = () => { const b = SETUP.bagli[0]; return b ? b.ad : oku('kabin-alet', 'DDJ-FLX4'); };
function aletKur() {
  const b = SETUP.bagli[0], ad = seciliAd(), im = (b ? b.id : 'yok') + ad; if (al && im === sonAlet) return; sonAlet = im; port = b || { id: 'ekran', ad, T: SETUP.tabloKur(ad), deck: 0 }; fiz = {}; fizT = {};
  al = ALET.kur(kap, ad, port.T, SETUP); R.clear(); const s = $('shD'); s.hidden = !!b; yz($('shDa'), b ? `${ad} bağlı` : 'Alet takılı değil, fareyle dene'); if (!b) s.value = ALET.ADLAR.includes(ad) ? ad : 'Genel'; olcu();
}
/* Çizim, boş kalan yere sığan en büyük boyda durur. */
function olcu() { if (!al || !M.sahne) return; const k = $('shC').getBoundingClientRect(), o = Math.min((k.width - 4) / 1000, (k.height - 4 - $('shY').parentNode.offsetHeight) / al.H), z = $('shZ'); if (o <= 0) return; z.style.width = Math.floor(1000 * o) + 'px'; z.style.height = Math.floor(al.H * o) + 'px'; al.yazilar(); dolu = ''; }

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
  const L = [], A = calan(), t = now(), o = M.oto && M.oto.t1 ? M.oto : null, V = M.vur; if (!A.length || !S.on || !al) return L; let a, n, T0 = null, len = 0, L_ = 0, tarz = '', s, tm, t1;
  if (o) { ({ a, n, s, len, t0: T0, tm, t1 } = o); tarz = o.yanki ? 'yanki' : len > 16 ? 'uzun' : 'kisa'; } else if (V) { a = V.a; n = V.n; s = V.s; T0 = V.tB; tarz = 'soz'; }
  else { if (A.length !== 1) return L; a = A[0]; n = oteki(a); if (!a.b || a.bek && t < a.t0) return L; s = 1 / bps(a); if (n.b && !S.cal.has(n.t.id) && a.cikB != null && !a.loop) { const P = M.planKur(a, n); len = P.len; L_ = P.L; tarz = P.tarz; T0 = t + (a.cikB - M.yer(a)) * s; if (T0 < t - 0.5) T0 = null; } }
  if (T0 != null && tarz !== 'yanki' && tarz !== 'soz' && !o) { tm = T0 + L_ * s; t1 = T0 + len * s; }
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
      if (tarz === 'uzun') ek('orta', 'kol', 'Yavaşça ortaya getir', 'İki şarkı birlikte çalsın.', T0 + (tm - T0) / 2, { h: 0, on: (tm - T0) / 2, son: 2.5 });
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

/* ---------- kapı: alette yapılan her şey ----------
   true: basış burada bitti. false: yapılır, set sürer. 'el': yapılır ve masa DJ'e geçer. */
const soyle = (id, m, kal) => { const y = $('shY'), z = performance.now(); y.replaceChildren(el('b', { textContent: id ? adi(id) : '' }), ' ' + m); y.dataset.z = z; if (kal !== 0) { balon(id, m); soyle.z = z; } return true; };
/* Basılan yerin üstünde ne olduğu yazar. */
let balZ = 0; function balon(id, m) {
  const b = $('shBl'), k = id && al.kutu(id); clearTimeout(balZ); if (!k || !m) { b.hidden = true; return; } b.textContent = m; b.hidden = false; const z = $('shZ'), W = z.clientWidth, o = W / 1000, w = b.offsetWidth, h = b.offsetHeight; let T = (k.y - k.h) * o - h - 9, us = 1; if (T < -14) { T = (k.y + k.h) * o + 9; us = 0; } if (k.h > 40 && k.w < 40) T = Math.max(-10, T);
  const L = clamp(k.x * o - w / 2, 2, W - w - 2); b.style.transform = `translate(${Math.round(L)}px,${Math.round(T)}px)`; b.style.setProperty('--ok', clamp(Math.round(k.x * o - L), 12, w - 12) + 'px'); b.classList.toggle('us', !!us); balZ = setTimeout(() => { b.hidden = true; }, 2600);
}
/* Bu yerin hareketi az önce yapıldıysa gecikmiş ya da fazla çevrilmiş sayılır, masa elden gitmez. */
const azOnce = (id, sen, ben) => { const t = now(); let y = 0; for (const r of R.values()) if (r.s && r.s.e === id && (r.as === 1 || r.as === 2) && t - r.bt < (r.as === 1 ? sen : ben)) y = Math.max(y, r.as); return y; };
const ikili = id => { const t = now(); return [...R.values()].some(r => !r.as && r.s.e === id && /g$/.test(r.s.id) && r.t > t && r.t - t < 24 && (R.get(r.s.id.slice(0, -1)) || {}).as); };
let fare = 0, bosPed = false, calPed = false, yerPed = 0, sonId = ''; const gecis = () => M.oto || M.vur || M.don;
function sirala(d) { if (d.yuk) return; const id = SETUP.gezId(); if (id && !D.some(x => x.t && x.t.id === id && (x.on || x === d))) { SETUP.birak(); M.koy(d.no, id); } else { M.siraKur(); if (S.sira[0]) M.koy(d.no, S.sira[0]); } listeKapa(); }
function basla(d) { if (!S.on) puan = { sen: 0, ben: 0, ust: 0 }; const x = d && d.b ? d : D.find(d => d.b); if (S.on && !x) S.on = false; if (x) { M.cal(x); if (!S.on) M.surAc(); } else M.surAc(); }
function kapi(x, d, B, q, key) {
  if (!M.sahne) return false; const A = calan(), a = x.a, no = d ? d.no : null, P = no == null ? '' : no + '.'; if (d && d.b && B) yerPed = M.yer(d); if (a === 'ped' && B) calPed = d.on, bosPed = x.m === 'isaret' && x.i < 7 && !d.isr[x.i];
  if (a === 'gez' || a === 'tasi' || a === 'dinle' || a === 'uyan') listeAc(true); if (a === 'gezBas' || a === 'sonraYap') listeKapa();
  if (B == null && q != null) { // sürgü ya da düğme çevrildi
    const id = a === 'kol' ? 'kol' : a === 'eq' ? P + ['bas', 'orta', 'tiz'][x.i] : a === 'filtre' ? P + 'fil' : P + a, v = a === 'ses' || a === 'derin' || a === 'kulakKar' ? q : Math.abs(q * 2 - 1) < 0.04 ? 0 : q * 2 - 1, once = fiz[id]; fiz[id] = v; if (Math.abs(v - (once ?? 9)) > 0.02) fizT[id] = performance.now(); if (d && !d.on && id.endsWith('.bas') && !gecis()) bv[no] = v; if (!A.length || !S.on || a === 'derin' || a === 'kulakKar') return false;
    const adim = olay(id, v), tut = m => { SETUP.birakKol(key, v); if (m && !adim) soyle(id, m); return true; }, c = A[0];
    if (a === 'kol') {
      const o = M.oto; if (o && o.t1 && !o.yanki && now() > o.t0 - 0.3) return v * yan(o.n) < -0.85 && now() > o.t0 && o.el ? tut('Geçiş sürüyor. Kolu bırak ya da öbür tarafa çek.') : false; if (o || M.vur || A.length !== 1) return tut('Geçiş sürüyor, kolu ben tamamlıyorum.');
      const n = oteki(c), y = v * yan(n); if (once != null && once * yan(n) < -0.3) fiz.hz = 1; if (fiz.hz && y > (fare ? -0.6 : 0.1) && !azOnce('kol', 3, 3)) { fiz.hz = 0; if (acikL.some(r => /:cal$/.test(r.s.id))) { olay(n.no + '.cal', true); return tut('Tamam, tam yerinde geçiyorum.'); } if (!acikL.some(r => /:(kol|orta)$/.test(r.s.id))) { erken(n, 'kol'); return tut(M.oto || M.vur ? 'Tamam, ilk güzel yerde geçiyorum.' : 'Şarkı geliyor, birazdan bir daha çek.'); } } return tut(!acikL.length && Math.abs(y + 1) > 0.05 ? 'Geçmek için öbür tarafa kadar çek.' : '');
    }
    if (gecis()) { if (a === 'eq' && !x.i) return tut('Geçişte basları ben değiştiriyorum.'); if (a === 'tempo' || a === 'trim') return tut('Geçiş bitsin, sonra çevir.'); return adim ? tut() : false; }
    if (adim) return a === 'ses' ? false : tut(); if (azOnce(id, fare ? 0.8 : 4, fare ? 1.5 : 4)) return tut(); if (ikili(id)) return tut('Az kaldı, nakarat gelince açılacak.');
    return d === c || a === 'tempo' ? 'el' : false;
  }
  if (a === 'shift' || a === 'mod' || a === 'kulakAna') return false; if (B === undefined) B = null; const jog = ['dokun', 'jog', 'yan', 'ara', 'jogHiz'].includes(a);
  if (a === 'yap') { if (!B) return true; const c = A[0], f = c ? al.fx(c.no) : 'fx'; if (!c) return soyle(f, 'Önce PLAY’e bas, şarkı başlasın.'); if (S.on && olay(f, true)) return true; if (gecis()) return soyle(f, 'Geçiş sürüyor, yankıyı ben ayarlıyorum.'); M.puf(c); return soyle(f, 'Yankı'); }
  if (!A.length) {
    if (a === 'cal') { if (B) { if (S.el && d.b) return false; basla(d); soyle(P + 'cal', 'Başlıyoruz.'); } return true; }
    if (B && a === 'ped' && x.m === 'isaret' && !x.s && x.i < 7 && d.b && d.isr[x.i] && !M.sil) { M.git(d, d.isr[x.i].b); S.el ? M.cal(d) : basla(d); return soyle(`${P}p${x.i}`, `${d.isr[x.i].ad || 'İşaretli yer'}: buradan başladı`); }
    if (B && d && !d.b && !['yukle', 'kulak', 'sync'].includes(a) || B && a === 'gecir') return soyle(d ? yerAdi(x, d) : 'sfad', 'Önce PLAY’e bas, şarkı başlasın.'); return jog && !d.b;
  }
  if (!S.on) { if (B && d && !d.b && (jog || a === 'ped' || /^(loop|yari|kat|atla|cue|basa|geriSar)/.test(a))) return soyle(yerAdi(x, d), d.yuk ? 'Bir saniye, şarkı geliyor.' : 'Burada şarkı yok, LOAD’a bas.'); if (d && gecis() && (a === 'dokun' && B || B && a === 'cal' && d.on)) return soyle(yerAdi(x, d), 'Geçiş bitsin, sonra bas.'); return false; }
  if (jog) {
    if (a === 'dokun' && B === false) return false; if (olay(P + 'jog', true)) return true; if (gecis()) { if (a !== 'dokun' || B) soyle(P + 'jog', 'Geçiş bitsin, sonra çevir.'); return true; } if (!d.b) return true; if (!d.on) return false;
    if (azOnce(P + 'jog', 4, 4)) return true; if (a === 'dokun' || a === 'ara') return 'el'; if (a === 'yan' && B == null && performance.now() - (soyle.z || 0) > 1500) soyle(P + 'jog', 'Vuruşlar kilitli. Üstüne dokunup çevir.'); return false;
  }
  if (a === 'ped') {
    if (!B) return false; const id = `${P}p${x.i & 7}`; if (olay(id, true)) return true; if (azOnce(id, 0.35, 2.5) === 2) return soyle(id, 'Bunu az önce ben yaptım.'); if (gecis() && (x.m !== 'parca' || M.vur || M.don)) return soyle(id, 'Geçiş bitsin, sonra bas.');
    if (!d.b) return soyle(id, 'Şarkı gelsin, sonra bas.'); return !d.on || gecis() || x.m === 'isaret' && (x.s || x.i > 6 || !d.isr[x.i] || M.sil) ? false : 'el'; // işaret koymak ve silmek müziğe dokunmaz
  }
  if (!B) return false;
  if (a === 'cal' || a === 'cue' || a === 'geriSar' || a === 'basa') {
    const y = P + (a === 'cue' || a === 'basa' ? 'cue' : 'cal'), o = M.oto || M.vur; if (a === 'cal' && olay(y, true)) return true; if (o) return soyle(y, d === o.n ? 'Tamam, tam yerinde giriyor.' : 'Geçiş bitince kendi susacak.');
    if (d.on) { if (azOnce(y, 2, 3)) return soyle(y, 'Şarkı girdi bile, keyfine bak.'); return 'el'; } if (a !== 'cal') return soyle(P + 'cue', 'Bu şarkı hazır bekliyor. Girsin istersen PLAY’e bas.'); if (!d.b) { sirala(d); return soyle(y, 'Şarkı geliyor, birazdan bir daha bas.'); } erken(d, 'cal'); return soyle(y, M.oto || M.vur ? 'Tamam, ilk güzel yerde geçiyorum.' : 'Şarkı geliyor.');
  }
  if (a === 'yukle' || a === 'gezBas') { const y = a === 'yukle' ? d : D.find(z => !z.on); if (!y) return true; olay(y.no + '.yuk', true); if (y.on || gecis() && y === (M.oto || M.vur || {}).n) return soyle(y.no + '.yuk', 'Burada şarkı çalıyor. Öbür tarafa koy.'); sirala(y); return soyle(y.no + '.yuk', 'Şarkı geliyor.'); }
  if (a === 'sync') { olay(P + 'sync', true); return soyle(P + 'sync', 'Tempolar eşit, vuruşlar kilitli.'); } if (a === 'kulak') { if (SETUP.KU.mod === 'yok' && !fare) return soyle(P + 'kul', 'Kulaklık kapalı. Setup’tan nereye takılı olduğunu seç.'); olay(P + 'kul', true); return false; }
  if (a === 'gecir') { if (gecis()) return soyle('sfad', 'Zaten geçiyoruz.'); erken(oteki(calan()[0]), 'cal'); return soyle('sfad', 'Tamam, ilk güzel yerde geçiyorum.'); } if (a === 'sur') return false;
  if (a === 'loopSon' && d.im == null) return soyle(yerAdi(x, d), 'Önce IN’e bas, sonra buna.'); if (a === 'loopBas') return !d.b; if (/^(loop|yari|kat|atla|parca)/.test(a)) { if (gecis()) return soyle(yerAdi(x, d), 'Geçiş bitsin, sonra bas.'); return d.on ? 'el' : false; }
  return false;
}
const yerAdi = (x, d) => sonId || al.yeri(x, d ? d.no : 0) || (d ? d.no + '.cal' : '');
/* Dokununca ne olduğu: basılan yerin üstünde ve alttaki satırda yazar. */
const yuzde = v => `%${Math.round(v * 100)}`;
function sonuc(x, d, B, q) {
  if (!M.sahne || !al || B === false) return; const a = x.a, id = yerAdi(x, d); if (B && soyle.z && performance.now() - soyle.z < 6 && a !== 'mod') return; const ck = `${kisalt(d)} şu an çalmıyor, çalınca duyarsın.`; let m = '';
  if (a === 'eq') { const v = d.eq[x.i], ad = ['Bas', 'Orta', 'Tiz'][x.i]; m = v < -0.9 ? `${ad} kapandı` : v < -0.04 ? `${ad} kısıldı` : v > 0.04 ? `${ad} arttı` : `${ad} normal`; } else if (a === 'filtre') m = d.fl < -0.04 ? 'Ses boğuklaştı' : d.fl > 0.04 ? 'Ses inceldi' : 'Ses normal'; else if (a === 'ses') m = d.vol < 0.02 ? 'Ses kapandı' : d.vol > 0.98 ? 'Ses tam açık' : `Ses ${yuzde(d.vol)}`;
  else if (a === 'trim') { const v = d.trm || 0; m = v > 0.04 ? 'Bu şarkı yükseldi' : v < -0.04 ? 'Bu şarkı alçaldı' : 'Bu şarkı normal'; } else if (a === 'tempo') { const v = M.taban ? M.bpm / M.taban - 1 : 0; m = !A_().length ? 'Şarkı çalınca hızını değiştirir' : Math.abs(v) < 0.002 ? 'Normal hız' : v > 0 ? `Hızlandı, ${Math.round(M.bpm)} BPM` : `Yavaşladı, ${Math.round(M.bpm)} BPM`; if (A_().length) return void soyle(id, m); } else if (a === 'kol') { m = gecis() ? 'Geçiyoruz' : M.xf < -0.8 ? 'Yalnız Deck 1 duyulur' : M.xf > 0.8 ? 'Yalnız Deck 2 duyulur' : 'İkisi birden duyulur'; }
  else if (a === 'derin') m = `Yankının gücü ${yuzde(((M.derin || 0.7) - 0.25) / 0.65)}`; else if (a === 'kulakKar') m = SETUP.KU.mod === 'yok' ? 'Kulaklık kapalı. Setup’tan seç.' : 'Kulaklık karışımı değişti';
 const de = m => { soyle(id, m); const n = SETUP.anlat(x)[1]; if (n && m.length < 40) yz($('shY').lastChild, ` ${m}. ${n}`); };
  if (m) { if (d && !d.on) m += ['eq', 'filtre', 'ses', 'trim'].includes(a) ? S.on || !A_().length && !S.el ? '. Şarkı girerken ben düzeltirim' : '. Çalınca duyarsın' : ''; return void de(m); } if (!B) return;
  if (a === 'ped' || a === 'parca') {
    const i = x.i, k = a === 'parca' ? 'parca' : x.m; if (!d.b) return; m = k === 'parca' ? i < 4 && !x.s ? `${PARCA[i]} ${d.pk[i] ? 'geldi' : d.pb || i === 1 || i === 2 ? 'sustu' : d.pd && d.pd.hata ? 'kısıldı' : 'kısıldı, birazdan tam susar'}` : d.pk.every(Boolean) ? 'Hepsi çalıyor' : `Yalnız ${PARCA[i & 3].toLocaleLowerCase('tr')}` : k === 'isaret' ? x.s ? 'İşaret silindi' : i > 6 ? M.sil ? 'Silmek istediğin pede bas' : 'Silme kapandı' : bosPed ? 'İşaret kondu' : d.isr[i] ? d.isr[i].ad ? `${d.isr[i].ad}: buraya gitti` : 'İşaretli yere gitti' : 'İşaret kondu' : k === 'atla' ? atladi(d, [-16, -8, -4, -1, 1, 4, 8, 16][i]) : k === 'loop' ? i > 3 ? 'Bırakınca şarkı sürer' : d.loop ? `${M.pedAd('loop', i)} dönüyor` : 'Loop bitti' : M.pedAd(k, i); if (!d.on && k !== 'isaret' && !calPed) m = ck;
  } else if (a === 'mod') m = { isaret: 'Pedler: şarkının işaretli yerleri', efekt: 'Pedler: efektler', atla: 'Pedler: ileri geri atla', parca: 'Pedler: söz, davul, bas, melodi', loop: 'Pedler: loop' }[x.m]; else if (a === 'loopBas') m = 'Loop başı kondu. Şimdi OUT’a bas'; else if (a === 'loopSon' || /^(loop|yari|kat)/.test(a)) m = d.loop ? `${M.vurusAd(d.loop.l)} vuruş dönüyor` : d.im == null && a === 'loopSon' ? 'Önce IN’e bas' : d.im != null ? 'Biraz bekle, sonra bas' : 'Loop bitti, şarkı sürüyor';
  else if (a === 'atla') m = atladi(d, x.n); else if (a === 'cal') m = d.on ? 'Çalıyor' : 'Durdu'; else if (a === 'cue') m = d.on ? 'Çalıyor' : 'Şarkının başı burası'; else if (a === 'basa') m = 'Başa döndü'; else if (a === 'geriSar') m = 'Geri sardı'; else if (a === 'dokun') m = d.on ? 'Tuttun, çevir' : 'Çevir, şarkının yeri değişir'; else if (a === 'sync') m = 'Tempolar eşit, vuruşlar kilitli'; else if (a === 'kulak') m = SETUP.KU.mod === 'yok' ? 'Önce kulaklığın nereye takılı, seç' : SETUP.KU.d[d.no] ? 'Kulaklığında duyuyorsun' : 'Kulaklıktan çıktı'; else if (a === 'kulakAna') m = SETUP.KU.mod === 'yok' ? 'Kulaklık kapalı. Setup’tan seç.' : SETUP.KU.ana ? 'Hoparlördeki kulaklıkta' : 'Kulaklıktan çıktı'; else if (a === 'yukle') m = 'Şarkı geliyor'; else if (a === 'gecir') m = M.oto || M.vur ? 'Geçiyoruz' : 'Şarkı geliyor'; else if (a === 'sur') m = S.on ? 'Set sürüyor' : 'Set durdu, masa sende'; else if (a === 'tarz') m = `Geçiş: ${M.TARZ[M.tarz][0]}`; else if (a === 'yer') m = 'Geçiş yeri değişti';
  if (m) de(m);
}
const atladi = (d, n) => Math.abs(M.yer(d) - yerPed) < 0.6 && !d.loop ? n < 0 ? 'Şarkının başındasın' : 'Şarkı bitiyor' : `${Math.abs(n)} vuruş ${n > 0 ? 'ileri' : 'geri'}`;
const A_ = calan, kisalt = d => d ? `Deck ${d.no + 1}` : '';
/* Vakti gelmeden PLAY'e bastı ya da kolu çekti: fikri değişti, geçiş önündeki ilk güzel yerde olur. */
function erken(n, ne) { const a = oteki(n); if (!n.b || S.cal.has(n.t.id)) return sirala(n); M.gecir(); const o = M.oto || M.vur; if (!o) return; const id = [a.tk, a.no, n.tk, tur].join('.') + ':' + (ne === 'kol' ? 'cal' : 'cal'); R.set(id, { as: 1, bt: now(), s: { id, e: n.no + '.cal' }, t: now() }); puan.sen++; puan.ust++; sonIs = { as: 1, t: performance.now(), m: 'Erken geçiyoruz, ben oturtuyorum' }; tik(); }

/* ---------- çizim ---------- */
const PARCA = ['Söz', 'Davul', 'Bas', 'Melodi'], HEPACIK = new Set(['kl', 'vin', 'quan', 'slip', 'mod']); let pusla = [];
function pedAdi(d, m, i) { if (m === 'parca') return i < 4 ? PARCA[i] : 'Tek ' + PARCA[i & 3].toLocaleLowerCase('tr'); if (m === 'isaret') return i > 6 ? 'Sil' : d.isr[i] ? d.isr[i].ad || 'İşaret' : ''; return M.pedAd(m, i).replace(' vuruş', ''); }
function canli() {
  const t = now(), o = M.oto && M.oto.t1 && M.oto.len ? M.oto : null, H = M.oneri.su; { const A = calan(); if (o) { bv[o.n.no] = t < o.tm ? -1 : 0; bv[o.a.no] = t < o.tm ? 0 : -1; } else for (const d of A.length ? A : D) bv[d.no] = H && H.d === d && H.t === 'bas' && H.as === 2 ? -1 : d.kes[0] ? -1 : d.eq[0]; }
  const kd = (id, v, f) => { const p = al.P.get(id); if (p) al.deger(p, v, port.id === 'ekran' ? null : f); }, ik = (id, v) => { const p = al.P.get(id); if (p) al.isik(p, v); };
  for (const d of D) {
    const P = d.no + '.'; kd(P + 'bas', bv[d.no], fiz[P + 'bas']); kd(P + 'orta', d.eq[1], fiz[P + 'orta']); kd(P + 'tiz', d.eq[2], fiz[P + 'tiz']); kd(P + 'fil', d.fl, fiz[P + 'fil']); kd(P + 'trim', d.trm || 0, fiz[P + 'trim']); kd(P + 'ses', d.vol, fiz[P + 'ses']); kd(P + 'tempo', M.taban ? clamp((M.bpm / M.taban - 1) / 0.08, -1, 1) : 0, fiz[P + 'tempo']);
    ik(P + 'cal', d.on); ik(P + 'cue', !!d.b && !d.on); ik(P + 'sync', !!d.b && d.sync); ik(P + 'kul', SETUP.KU.d[d.no]); ik(P + 'yuk', !!d.b); ik(P + 'in', d.im != null || !!d.loop); ik(P + 'out', !!d.loop); ik(P + 'l4', !!d.loop); const m = d.amod || 'isaret'; for (let i = 0; i < 4; i++) ik(P + 'm' + i, (d.amodI == null ? 0 : d.amodI & 3) === i);
    for (let i = 0; i < 8; i++) { const p = al.P.get(P + 'p' + i); if (!p) continue; const sr = i < 4 && acikL.some(r => r.s.e === P + 'p' + i), y = sr ? PARCA[i] : pedAdi(d, m, i); al.pedYaz(p, y, !d.b || !sr && m === 'isaret' && !d.isr[i]); al.isik(p, d.b && (m === 'parca' ? i < 4 ? d.pk[i] : 0 : m === 'loop' ? d.loop && [1, 4, 8, 16][i] === d.loop.l : m === 'isaret' ? !!d.isr[i] : 0)); }
    al.plakYaz(d.no, d.t ? d.t.name : 'Boş', d.b ? '-' + mmss((d.n - M.yer(d)) / bps(d)) : d.yuk ? 'geliyor' : '', d.on);
  }
  kd('kol', M.xf, fiz.kol); kd('kulM', SETUP.KU.kar * 2 - 1); { const v = ((M.derin || 0.7) - 0.575) / 0.325; kd('fxl', v); kd('0.fxk', v); kd('1.fxk', v); } kd('ana', $('vol').value * 2 - 1); kd('kulL', SETUP.KU.ses * 2 - 1); for (const p of al.P.values()) if (HEPACIK.has(p.k)) al.isik(p, 1); else if (p.k === 'shift') al.isik(p, kay[p.d] || 0); ik('kulA', SETUP.KU.ana); ik('scfx', S.on); ik('sfad', !!(M.oto || M.vur)); if (acikL[0]) al.ekran(acikL[0].s.is, acikL[0].s.yer); else { const c = calan()[0]; al.ekran(c ? c.t.name : 'Kabin', c ? 'çalıyor' : ''); }
}
const sn = x => x > 59 ? mmss(x) : String(Math.max(0, Math.ceil(x)));
function ciz() {
  if (!M.sahne || !al) return; const t = now(), L = [...R.values()].filter(r => !r.as && r.t > t - 0.2 || !r.as && r.ac).sort((x, y) => x.t - y.t), A = calan(), b = acikL[0] || null, K = $('shK'), once = L.filter(r => !r.ac), sr = once[0];
  const ilk = b && b.s.insan && acikL.find(r => !r.s.insan) || b, kal = ilk ? Math.max(0, ilk.t - t) : sr ? sr.t - t : null, g = sonIs && performance.now() - sonIs.t < 1700 ? sonIs : null;
  K.classList.toggle('ac', !!ilk); K.classList.toggle('in', !!(ilk && ilk.s.insan)); K.classList.toggle('simdi', !!ilk && kal < 0.5);
  if (!A.length) { const az = Object.values(st.tracks).filter(x => x.an && !x.missing && !x.err).length < 2; yz($('shS'), '▶'); yz($('shSa'), ''); yz($('shE'), puan.sen + puan.ben > 3 ? `Son sette ${puan.sen} hareket senden, ${puan.ben} Kabin’den` : 'Hazır'); yz($('shI'), az ? 'Önce şarkı ekle' : 'PLAY’e bas, set başlasın'); yz($('shN'), az ? 'Alttaki Şarkılar’dan dosyalarını seç.' : 'Sürgüler yukarıda, düğmeler ortada, geçiş kolu solda dursun.'); }
  else if (!S.on) { yz($('shS'), ''); yz($('shSa'), ''); const s = serbestAdim(); yz($('shE'), s ? adi(s.el) : 'Serbest'); yz($('shI'), s ? s.is : 'Masa sende'); yz($('shN'), s ? s.ned : 'Her tuş senin elinde. Geri vermek için Kabin geçirsin’e bas.'); }
  else if (ilk) { const s = ilk.s; yz($('shS'), s.insan ? '✋' : s.t == null ? '' : sn(kal)); yz($('shSa'), s.insan ? '' : kal < 0.5 ? 'şimdi' : 'saniye'); yz($('shE'), s.yer); yz($('shI'), s.is); yz($('shN'), s.ned); }
  else if (M.oto || M.vur) { yz($('shS'), ''); yz($('shSa'), ''); yz($('shE'), 'Geçiş'); yz($('shI'), 'Güzel gidiyor'); yz($('shN'), sr ? 'Sıradaki hareket geliyor.' : 'Yeni şarkı oturuyor.'); }
  else { const uz = kal != null && kal > 14; yz($('shS'), kal == null ? '' : sn(kal)); yz($('shSa'), kal == null ? '' : kal > 59 ? 'dakika' : 'saniye'); yz($('shE'), uz ? 'Elin boş' : 'Birazdan'); yz($('shI'), uz ? 'Kalabalığın keyfini çıkar' : sr ? sr.s.is : 'Şarkı çalıyor'); yz($('shN'), uz ? 'Müzik sende, sıran gelince burası yeşil yanar.' : sr ? sr.s.yer : S.sira.length ? 'Sıradaki hareketi hazırlıyorum.' : 'Başka şarkı kalmadı, Şarkılar’dan ekle.'); }
  { const G = $('shG'), m = g ? g.m : ''; yz(G, m); G.className = 'shg' + (g ? g.as === 1 ? ' iyi' : ' ben' : ''); }
  { const l = $('shL'), X = L.filter(r => r !== (ilk || kal != null && kal <= 14 && sr)).slice(0, innerHeight < 720 ? 3 : innerHeight < 800 ? 4 : 5); while (l.children.length < X.length) l.append(el('li', {}, el('b'), el('div', {}, el('span'), el('strong')))); while (l.children.length > X.length) l.lastChild.remove(); X.forEach((r, i) => { const e = l.children[i]; e.classList.toggle('ac', !!r.ac); e.classList.toggle('in', !!r.s.insan); yz(e.children[0], r.ac && r.t - t < 0.5 ? 'şimdi' : mmss(Math.ceil(Math.max(0, r.t - t)))); yz(e.children[1].children[0], r.s.yer); yz(e.children[1].children[1], r.s.is); }); $('shB').hidden = !!X.length; yz($('shB'), !A.length ? 'Set başlayınca yapacakların burada sıralanır.' : S.on ? 'Şimdilik bir şey yok, müzik sende.' : 'Kabin geçirsin’e basınca yine dolar.'); }
  yz($('shPs'), String(puan.sen)); yz($('shPb'), String(puan.ben)); yz($('shPu'), puan.ust > 2 ? `Üst üste ${puan.ust}` : ''); $('shV').hidden = !(M.oto && now() < (M.oto.t0 || 0) - 0.3 || M.vur && M.vur.as < 1); $('shAt').hidden = !A.length || !S.on || !$('shV').hidden; $('shAt').disabled = atlaK() < 4; yz($('shBs'), !A.length ? 'Seti başlat' : S.on ? 'Seti bırak' : 'Kabin geçirsin'); $('shBs').classList.toggle('hot', !S.on || !A.length);
  /* aletin üstündeki yeşil yerler ve yanlarındaki kısa yazılar */
  const V = acikL.filter(r => r.s.e).slice(0, 3), H = V.map(r => ({ el: r.s.e, yon: r.s.h == null ? '' : r.s.h < 0 ? 'sol' : r.s.h > 0 ? 'sag' : 'orta', hedef: r.s.h, simdi: deger(r.s.e) || 0, tip: '', r })); if (!A.length) H.push({ el: (D.find(d => d.b) || D[0]).no + '.cal', yon: '', tip: '', r: null }); else if (!S.on) { const s = serbestAdim(); if (s) H.push({ el: s.el, yon: '', tip: '', r: null, yazi: s.kis }); } const sn1 = once.find(r => r.s.e && r.t - t < 14); if (sn1 && !H.some(h => h.el === sn1.s.e)) H.push({ el: sn1.s.e, yon: '', tip: 'sonra' }); al.hedefler(H); pusulalar(H.filter(h => h.tip !== 'sonra'));
}
/* Kısa yazı: tuşun hemen altında ne yapılacağı ve kaç saniye kaldığı */
function pusulalar(H) {
  const k = $('shT'), z = $('shZ'), W = z.clientWidth, t = now(); while (k.children.length < H.length) k.append(el('div', { className: 'pus' }, el('b'), el('i'))); while (k.children.length > H.length) k.lastChild.remove(); pusla = H; const im = H.map(h => h.el).join() + W, yeni = im !== dolu; dolu = im;
  H.forEach((h, i) => { const e = k.children[i], s = h.r && h.r.s; yz(e.children[0], s ? s.is.replace(/^(Yavaşça|Hafifçe) (.)/, (_, a, b) => b.toLocaleUpperCase('tr')) : h.yazi || 'Bas, başlasın'); const kal = h.r ? h.r.t - t : null; yz(e.children[1], kal == null ? '' : kal < 0.5 ? 'şimdi' : sn(kal)); e.classList.toggle('simdi', kal != null && kal < 0.5); if (!yeni) return; const b = al.kutu(h.el), o = W / 1000, w = e.offsetWidth, y = e.offsetHeight, x = b.x * o, fader = b.h > 40 && b.w < 40; let L = x - w / 2, T = (b.y + b.h) * o + 13, us = 0, yn = 0; if (fader) { const sg = b.x * o + b.w * o + 14 + w < W; L = sg ? (b.x + b.w) * o + 14 : (b.x - b.w) * o - 14 - w; T = b.y * o - y / 2; yn = sg ? 1 : 2; } else if (T + y > b.H * o + 30) { T = (b.y - b.h) * o - y - 13; us = 1; }
    L = clamp(L, 2, W - w - 2); H.slice(0, i).forEach((g, j) => { const q = k.children[j]; if (q._x == null) return; if (Math.abs(q._y - T) < y + 2 && L < q._x + q.offsetWidth + 4 && L + w + 4 > q._x) { if (x >= q._m) { L = Math.max(L, q._x + q.offsetWidth + 6); } else { L = Math.min(L, q._x - w - 6); } } }); e._x = L; e._y = T; e._m = x; e.style.transform = `translate(${Math.round(L)}px,${Math.round(T)}px)`; e.style.setProperty('--ok', clamp(Math.round(x - L), 12, w - 12) + 'px'); e.className = 'pus' + (us ? ' us' : '') + (yn ? ' yn' + yn : ''); });
}
/* Masa DJ'deyken şarkı boşa bitmesin: sıradakini koyması ve geçmesi gereken an söylenir. */
function serbestAdim() { const A = calan(), a = A[0]; if (S.on || A.length !== 1 || gecis() || !a.b || a.loop) return null; const n = oteki(a), k = (Math.min(a.cikS ?? a.cikB ?? (M.plan && M.plan.kr && M.plan.kr.b) ?? a.n - 32, a.n - 16) - M.yer(a)) / bps(a); if (n.yuk) return null; if (!n.b || S.cal.has(n.t.id)) return k < 60 && al.P.has(n.no + '.yuk') ? { el: n.no + '.yuk', is: 'Bas, sıradaki şarkıyı koy', ned: 'Başkasını istersen Şarkılar’dan seç.', kis: 'Şarkı koy' } : null; return k < 10 ? { el: n.no + '.cal', is: 'Bas, yeni şarkıya geç', ned: 'Vakti geldi. Tam yerine ben oturturum.', kis: 'Geç' } : null; }
let sayT = 0, onceSet = false; function tik() { if (!M.sahne || !M.acik || !al) return; if (onceSet && !S.on) { R.clear(); acikL = []; } onceSet = S.on; akis(); canli(); ciz(); serbest(); if (++sayT % 5 === 0) { const y = $('shY'); if (y.dataset.z && performance.now() - y.dataset.z > 5000) { y.replaceChildren(); delete y.dataset.z; } } }
setInterval(tik, 90);
/* Geçiş sırasında elle değişip unutulan ne varsa sekiz saniye sonra kendi düzelir. Bekleyen şarkıyı geçerken masa düzeltir (duzle). */
let serT = {}; function serbest() { const A = calan(), d = A[0]; if (!S.on || A.length !== 1 || M.oto || M.vur) { serT = {}; return; } const z = performance.now(), H = M.oneri.su, son = d.cikB != null && d.cikB - M.yer(d) < 20 ? 2000 : 8000, bak = (k, v, f, m) => { if (!v) { serT[k] = 0; return; } if (!serT[k]) serT[k] = z; else if (z - serT[k] > son) { serT[k] = 0; f(); M.uygula(d); M.mikserBoya(); M.boya(); soyle(d.no + '.jog', m); } }; bak('l', d.loop && !d.slip && d.n - M.yer(d) > 40, () => M.loopCik(d), 'Loop’tan ben çıktım, şarkı sürüyor.'); bak('e', !H && (d.eq.some(x => Math.abs(x) > 0.12) || Math.abs(d.fl) > 0.08 || d.kes.some(Boolean)), () => { d.eq = [0, 0, 0]; d.kes = [0, 0, 0]; d.fl = 0; }, 'Sesi ben düzelttim.'); bak('v', d.vol < 0.9, () => { d.vol = 1; }, 'Sesi ben açtım.'); bak('p', !H && !d.pk.every(Boolean), () => { d.pk = [1, 1, 1, 1]; M.parcaUygula(d); }, 'Susan parçayı ben açtım.'); }
/* Her karede: plaklar döner, halkalar daralır. */
function kare() { if (!M.sahne || !al) return; const t = now(); if (!sakin.matches) for (const d of D) if (d.b) al.kare(d.no, M.yer(d) * 60 / d.bpm / 1.8 * 360 % 360, M.yer(d) / d.n); for (const d of D) al.vu(d.no, d.on ? d.vu : 0); al.halka(h => h.r ? h.r.s.on > 12 ? 0.25 : (h.r.t - t) / Math.min(6, h.r.s.on) : 0.3); }

/* ---------- aletten gelen her basış çizimde yanar ---------- */
function iz(p, key, x, v, bas) {
  if (!M.sahne || !al || bas === false) return; if (p.id !== port.id) { if (!p.T.calar || !port.T.calar) return; } const dk = x && x.d === 'port' ? p.deck : x && x.d, id = al.bul(key, dk) || al.yeri(x, dk), e = id && al.P.get(id), z = performance.now(); sonId = e ? id : ''; if (!e) { if (bas) soyle('', 'Bu tuşun Kabin’de işi yok, müziğe dokunmaz.'); return; } if (bas || z - (e.vt || 0) > 350) { e.vt = z; al.vur(e); } if (e.k === 'gez') { const d = v < 64 ? v : v - 128; e.don_ = (e.don_ || 0) + (bas ? 0 : d * 18); al.deger(e, e.don_); } if (bas || !x || e.t !== 'j') anlat(id, x, bas);
}
function anlat(id, x) { const n = al.not(id), a = x && x.a !== 'bos' ? SETUP.anlat(x) : null; if (a) soyle(id, a[1] ? `${a[0]}. ${a[1]}` : a[0], 0); else soyle(id, n ? n[1] : 'Kabin’de işi yok, müziğe dokunmaz.'); }
/* Işığı olan tuşta sıra varsa aletin kendi ışığı da yanıp söner. */
const ISIK = { cal: 'cal', dolu: 'yuk', kulak: 'kul', sync: 'sync' };
M.sahneYanar = (ad, dn, i, m) => { if (!M.sahne || !al) return false; if (!calan().length) return ad === 'cal' && dn === 0; const id = ad === 'ped' ? `${dn}.p${i}` : ad === 'yap' ? al.fx(calan()[0].no) : ISIK[ad] ? `${dn}.${ISIK[ad]}` : null; return !!id && acikL.some(r => r.s.e === id) && !(ad === 'yap' && !/fx/.test(id)); };
M.sahneBekle = a => !!M.sahne && M.acik && !!al && al.P.has(oteki(a).no + '.yuk') && !!S.sira.length && now() - (bosT || now()) < 12 && a.n - M.yer(a) > 90 * bps(a);
M.kapi = kapi; M.sonuc = sonuc; M.iz = iz; M.sahneKare = kare; M.sahneDuz = d => { bv[d.no] = 0; if (port && port.id === 'ekran') for (const k in fiz) if (k.startsWith(d.no + '.')) delete fiz[k]; };

/* ---------- ekrandan: çizimdeki tuşa fareyle basmak aletteki tuşa basmakla aynıdır ----------
   Düğme: tık kısar, bir daha tık açar; tutup çekince ya da tekerlekle ince ayar. Sürgü: nereye basarsan oraya gider. Plak: tutunca durur, çevirince scratch. SHIFT bir sonraki basışa kadar basılı kalır. */
let tutulan = null, kay = [0, 0];
const isi = p => { const u = p.d != null && kay[p.d]; if (p.t === 'p') { const d = D[p.d]; return { a: 'ped', d: p.d, m: d.amod || 'isaret', i: +p.k[1], s: u ? 1 : 0 }; } if (u) { const H = port.T.H, k = p.kodlar.find(k => H[k] && H[k].s && H[k].a !== 'bos'); if (k != null) return H[k]; } return p.x_ || null; };
const kendi = f => { fare = 1; try { return f(); } finally { fare = 0; } };
function elleBas(id, B, x0) { const p = al.P.get(id); if (!p) return; const x = x0 || isi(p); sonId = id; if (B) { al.vur(p); anlat(id, x); if (p.k !== 'shift' && p.d != null && kay[p.d]) kay[p.d] = 0; } if (x) kendi(() => SETUP.isle(x, p.d || 0, B)); return x; }
/* Düğme ve sürgülerin şu anki değeri. tek: 0 ile 1 arası, öbürleri -1 ile 1 arası. */
const TEK = new Set(['ses', 'ana', 'kulL', 'kulM', 'fxl', 'fxk']), nerede = p => { const d = D[p.d]; return ({ kol: () => M.xf, ses: () => d.vol, tempo: () => M.taban ? clamp((M.bpm / M.taban - 1) / 0.08, -1, 1) : 0, bas: () => bv[p.d], orta: () => d.eq[1], tiz: () => d.eq[2], fil: () => d.fl, trim: () => d.trm || 0, ana: () => +$('vol').value, kulL: () => SETUP.KU.ses, kulM: () => SETUP.KU.kar, fxl: () => ((M.derin || 0.7) - 0.25) / 0.65, fxk: () => ((M.derin || 0.7) - 0.25) / 0.65 }[p.k] || (() => 0))(); };
function getir(p, x, v, ilk) {
  const tek = TEK.has(p.k); v = clamp(v, tek ? 0 : -1, 1); if (!tek && Math.abs(v) < 0.05) v = 0;
  if (p.k === 'ana') { $('vol').value = v; $('vol').dispatchEvent(new Event('input', { bubbles: true })); return soyle(p.id, `Bütün ses ${yuzde(v)}`); } if (p.k === 'kulL') { SETUP.KU.ses = v; SETUP.kulakAyar(); return soyle(p.id, SETUP.KU.mod === 'yok' ? 'Kulaklık kapalı. Setup’tan seç.' : `Kulaklık sesi ${yuzde(v)}`); }
  if (!x) return; sonId = p.id; if (ilk && p.k === 'kol') { fiz.kol = M.xf; fiz.hz = 1; } kendi(() => SETUP.kolla(x, p.d || 0, tek ? v : (v + 1) / 2, ilk));
}
/* Çekmeden tıklanınca: kısık ya da çevrikse yerine döner, düzse kısılır. Filtre ve ses düğmelerinde sağ yarı artırır, sol yarı azaltır. */
function tikla(p, x, sag) { const v = nerede(p), k = p.k; getir(p, x, p.t === 'k' ? TEK.has(k) ? v + (sag ? 0.2 : -0.2) : Math.abs(v) > 0.04 ? 0 : k === 'fil' ? sag ? 0.55 : -0.62 : k === 'trim' ? sag ? 1 : -1 : -1 : k === 'kol' ? Math.abs(v) > 0.3 ? -v / Math.abs(v) : (calan()[0] || D[0]).no ? -1 : 1 : k === 'tempo' ? v ? 0 : sag ? 0.35 : -0.35 : v > 0.5 ? 0 : 1, 1); }
/* Plağa bir tık: kısa bir scratch. */
function cizik(d, son) { const t0 = performance.now(); let o = 0; const z = setInterval(() => { const q = Math.min(1, (performance.now() - t0) / 420), y = -0.2 * Math.sin(q * Math.PI * 2) * (1 - q * 0.3); SETUP.cevir(d, y - o); o = y; if (q === 1) { clearInterval(z); son(); } }, 12); }
/* Aletin bilgisayara iş yollamayan tuşları: çizimde tıklanınca Kabin'deki en yakın işi yaparlar. */
const is = (x, B = true) => kendi(() => SETUP.isle(x, x.d || 0, B)), sark = p => { listeAc(); soyle(p.id, 'Şarkılar açıldı'); };
function efekt(i) { return p => { const d = calan()[0]; if (!d) return soyle(p.id, 'Önce PLAY’e bas, şarkı başlasın.'); if (gecis()) return soyle(p.id, 'Geçiş bitsin, sonra bas.'); const o = [d.amod, d.mod], x = { a: 'ped', d: d.no, m: 'efekt', i, s: 0 }; is(x); setTimeout(() => { is(x, false); d.amod = o[0]; M.modSec(d, o[1]); }, 120000 / (M.bpm || 120)); }; }
const suz = v => p => { const d = calan()[0]; if (!d) return soyle(p.id, 'Önce PLAY’e bas, şarkı başlasın.'); const q = al.P.get(d.no + '.fil'); if (q && q.x_) getir(q, q.x_, Math.abs(d.fl) > 0.04 ? 0 : v, 1); };
function ters(p) { const d = D[p.d], x = { a: 'dokun', d: p.d, s: 0 }; if (!d.b || !d.on) return soyle(p.id, 'Bu şarkı daha çalmıyor.'); is(x); if (!d.cz) return is(x, false); soyle(p.id, 'Ters çalıyor'); const t0 = performance.now(); let o = 0; const z = setInterval(() => { const y = -(performance.now() - t0) / 1000; SETUP.cevir(d, y - o); o = y; if (y < -120 / (M.bpm || 120)) { clearInterval(z); is(x, false); } }, 12); }
const EKRAN = { lis: sark, kay: sark, tag: sark, pls: sark, ara: p => { sark(p); $('mQ').focus(); }, men: () => $('mU').click(), c0: efekt(1), c1: efekt(0), c2: suz(0.55), c3: efekt(7), c4: efekt(2), c5: suz(-0.62), rev: ters, fxs: () => is({ a: 'tarz', n: 1 }), link: () => is({ a: 'kulakAna' }), del: p => is({ a: 'ped', d: p.d, m: 'isaret', i: 7, s: 0 }), mem(p) { const d = D[p.d], i = d.b ? d.isr.findIndex(x => !x) : 0; i < 0 || i > 6 ? soyle(p.id, 'Pedler dolu. Önce DEL ile birini sil.') : is({ a: 'ped', d: p.d, m: 'isaret', i, s: 0 }); } };
$('shZ').addEventListener('pointerdown', e => {
  const g = e.target.closest('.a_'); if (!g || e.button || !al || tutulan) return; e.preventDefault(); const p = al.P.get(g.dataset.id); if (!p) return; const r = acikL.find(r => r.s.e === p.id), x = isi(p), o = $('shZ').clientWidth / 1000, K = $('shZ').getBoundingClientRect(), mx = K.left + p.x * o, my = K.top + p.y * o; try { $('shZ').setPointerCapture(e.pointerId); } catch {}
  if (r && r.s.h != null) { fiz[p.id] = r.s.h; al.vur(p); olay(p.id, r.s.h); return void soyle(p.id, 'Tamam'); } if (r && r.s.e.endsWith('.jog')) return void olay(p.id, true);
  if (!x && EKRAN[p.k]) { al.vur(p); sonId = p.id; return void EKRAN[p.k](p); }
  if (p.t === 'k' || p.t === 'f' || p.t === 'x') {
    al.vur(p); if (!x && !['ana', 'kulL'].includes(p.k)) return anlat(p.id, x); const y0 = e.clientY, x0 = e.clientX, tek = TEK.has(p.k); let v0 = nerede(p), ilk = 1, oyn = 0;
    if (p.t !== 'k') { const y = p.t === 'x' ? clamp((x0 - mx) / o / (p.w / 2), -1, 1) : clamp((K.top + p.b * o - y0) / o / (p.b - p.a), 0, 1), h = p.t === 'x' || p.k !== 'tempo' ? y : 1 - 2 * y; if (Math.abs(h - v0) > (tek ? 0.07 : 0.16)) { v0 = Math.abs(h) < 0.12 && !tek ? 0 : h > 0.93 ? 1 : h < (tek ? 0.07 : -0.93) ? tek ? 0 : -1 : h; oyn = 1; getir(p, x, v0, ilk); ilk = 0; } }
    tutulan = { p, sur: m => { const dx = m.clientX - x0, dy = y0 - m.clientY; if (!oyn && Math.hypot(dx, dy) < 4) return; oyn = 1; getir(p, x, p.t === 'x' ? v0 + dx / o / (p.w / 2) : p.t === 'f' ? v0 + dy / o / (p.b - p.a) * (p.k === 'tempo' ? -2 : 1) : v0 + (dy + dx * 0.6) / (tek ? 130 : 70), ilk); ilk = 0; }, birak: () => { if (!oyn) tikla(p, x, p.t === 'f' ? y0 < my : x0 >= mx); } }; return;
  }
  if (p.t === 'e') { let oyn = 0, y = e.clientY; al.vur(p); tutulan = { p, sur: m => { const n = Math.trunc((m.clientY - y) / 16); if (n) { oyn = 1; y += n * 16; listeAc(true); SETUP.gez(n); al.deger(p, p.don_ = (p.don_ || 0) + n * 18); } }, birak: () => { if (oyn) return; const ac_ = $('masa').classList.contains('lst'); ac_ ? listeKapa() : listeAc(); soyle(p.id, ac_ ? 'Şarkılar kapandı' : 'Şarkılar açıldı'); } }; return; }
  if (p.t === 'j') {
    const d = D[p.d], w = { a: 'dokun', d: p.d, s: 0 }, aci = m => Math.atan2(m.clientY - my, m.clientX - mx); let a0 = aci(e), top = 0; al.vur(p); sonId = p.id; anlat(p.id, w); kendi(() => SETUP.isle(w, p.d, true)); const birak = () => kendi(() => SETUP.isle(w, p.d, false));
    tutulan = { p, sur: m => { const a1 = aci(m); let f = a1 - a0; f -= Math.round(f / (2 * Math.PI)) * 2 * Math.PI; a0 = a1; top += Math.abs(f); if (d.cz) SETUP.cevir(d, f / (2 * Math.PI) * 1.8); }, birak: () => { if (top < 0.03 && d.cz && d.on) { soyle(p.id, 'Scratch'); cizik(d, birak); } else birak(); } }; return;
  }
  if (p.k === 'shift') { kay[p.d] = kay[p.d] ? 0 : 1; al.vur(p); return void soyle(p.id, kay[p.d] ? 'SHIFT basılı. Şimdi öbür tuşa bas, ikinci işini yapar.' : 'SHIFT bırakıldı'); }
  { const t0 = performance.now(), y = elleBas(p.id, true, x), d = D[p.d]; tutulan = { p, birak: () => { const uz = p.t === 'p' && d.on && y.m !== 'parca' ? Math.max(0, 120000 / (M.bpm || 120) - (performance.now() - t0)) : 0, f = () => elleBas(p.id, false, y); uz ? setTimeout(f, uz) : f(); } }; } // kısa tıkta efekt duyulsun diye iki vuruş basılı kalır
});
$('shZ').addEventListener('pointermove', e => { if (tutulan && tutulan.sur) tutulan.sur(e); }); for (const n of ['pointerup', 'pointercancel']) $('shZ').addEventListener(n, () => { const x = tutulan; tutulan = null; if (x) x.birak(); });
let tek_ = { id: '', t: 0 }; $('shZ').addEventListener('wheel', e => { const g = e.target.closest('.a_'), p = g && al.P.get(g.dataset.id); if (!p || !'ekfx'.includes(p.t)) return; e.preventDefault(); const y = Math.sign(e.deltaY); if (p.t === 'e') { listeAc(true); return SETUP.gez(y); } const t = performance.now(), ilk = tek_.id !== p.id || t - tek_.t > 700; tek_ = { id: p.id, t }; getir(p, isi(p), nerede(p) + y * (p.k === 'tempo' ? 0.06 : -0.08), ilk ? 1 : 0); }, { passive: false });
/* Klavye: boşluk sıradaki hareketi yapar, A ve J iki PLAY, oklar kol. */
const siradaki = () => { const r = acikL.find(r => !r.s.insan); if (!calan().length) return elleBas((D.find(d => d.b) || D[0]).no + '.cal', true); const sb = serbestAdim(); if (sb) return elleBas(sb.el, true); if (!r) return soyle('', 'Şu an yapacak bir şey yok, müzik sende.'); if (r.s.h != null) { fiz[r.s.e] = r.s.h; olay(r.s.e, r.s.h); } else if (r.s.e.endsWith('.jog')) olay(r.s.e, true); else elleBas(r.s.e, true); };
M.sahneTus = e => { const c = e.code; if (c === 'Escape') { listeKapa(); return true; } if (c === 'Space') { if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') e.target.blur(); e.preventDefault(); if (!e.repeat) siradaki(); return true; } if (c === 'KeyA' || c === 'KeyJ') { if (!e.repeat) elleBas((c === 'KeyA' ? 0 : 1) + '.cal', true); return true; } if (c === 'KeyG') { if (!e.repeat && calan().length) { sonId = ''; kendi(() => SETUP.isle({ a: 'gecir' }, 0, true)); } return true; } const i = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma'].indexOf(c); if (i >= 0) { if (!e.repeat) sonId = '', kendi(() => SETUP.isle({ a: 'ped', d: i >> 2, m: 'parca', i: i & 3, s: 0 }, i >> 2, true)); return true; }
  if ((c === 'ArrowLeft' || c === 'ArrowRight') && e.target.type !== 'range') { e.preventDefault(); const p = al.P.get('kol'); if (p && p.x_) getir(p, p.x_, M.xf + (c === 'ArrowLeft' ? -0.2 : 0.2), 1); return true; } return c === 'KeyY'; };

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
return { ac, basla, atla, siradaki, get kay() { return kay; }, nerede: id => nerede(al.P.get(id)), get al() { return al; }, get acik() { return acikL; }, get R() { return R; }, get puan() { return puan; }, get fiz() { return fiz; }, get bv() { return bv; }, uret, yogSec, kurDene: (ad, T) => ALET.kur(el('div'), ad, T, SETUP), deneAlet(ad) { sakla('kabin-alet', ad); sonAlet = ''; aletKur(); tik(); }, sifirla() { puan = { sen: 0, ben: 0, ust: 0 }; R.clear(); }, tik };
};
