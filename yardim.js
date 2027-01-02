/* Açıklamalar: fareyle gezince ya da telefonda dokununca her düğme kendini anlatır. Kısa tur ve yardım sayfası. */
'use strict';
self.YARDIM_KUR = api => {
const { $, el, M, st, toast, small } = api, oku = (k, v) => { try { const x = localStorage.getItem(k); return x == null ? v : x; } catch { return v; } }, yaz = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const dokunmatik = matchMedia('(hover:none)');

/* [seçici, başlık, cümle, klavye]. İlk tutan satır kullanılır, dar olan üstte durur. Başlık ve cümle işlev de olabilir. */
const deck = e => e.closest('#dk1,#mx1') ? 1 : 0, satir = e => { const li = e.closest('.mr'); return li && li.dataset.t; }, sari = (a, b) => e => deck(e) ? b : a;
const A = [
  ['#mSh', () => M.sahne ? 'Masaya dön' : 'Sahne', () => M.sahne ? 'Bildiğin masaya döner, müzik sürer.' : 'Setupın ekrana gelir. Tuşlara fareyle bas, hepsi çalışır. Sırası gelen tuş yeşil yanar.'],
  ['#shK', 'Şimdi', 'Yeşil olunca sıra sende: yazan tuşu yazan saniyede kullan.'], ['#shL', 'Sonra', 'Sıradaki hareketler ve kaç dakika sonra geleceği.'], ['.shp', 'Kim yaptı?', 'Zamanında yaptıkların senin, kaçırdıkların Kabin’in hanesine yazılır.'],
  ['#shYo button', e => e.textContent, e => ['Yalnız geçişlerdeki temel hareketler.', 'Geçişler, bas değişimi ve şarkı içinde birkaç hareket.', 'Kulaklık, plak ve kalabalık hareketleri de eklenir.'][[...e.parentNode.children].indexOf(e)]],
  ['#shBs', () => $('shBs').textContent, () => $('shBs').textContent === 'Seti bırak' ? 'Çalan şarkı sürer ama Kabin karışmaz, alet tamamen sende olur.' : 'Şarkılar art arda çalar, hareketleri sırayla söyler.'], ['#shLi', 'Şarkılar', 'Listeyi açar. Aletinde BROWSE’u çevirince de açılır.'], ['#shAt', 'Sıradaki harekete atla', 'Çalışırken beklemezsin, sıradaki hareketin biraz öncesine gider.'], ['#shV', 'Vazgeç', 'Başlamak üzere olan geçişi iptal eder.'], ['#shD', 'Alet seç', 'Aletin yokken hangisinin çizimi dursun?'],
  ['#mS', 'Kabin geçirsin', () => M.sur.on ? 'Açık: şarkıları Kabin diziyor, geçişleri o yapıyor. Çalan şarkıya buradan ya da setuptan dokunursan masa sana geçer.' : 'Basınca her şeyi Kabin devralır: şarkıları dizer, ayarları toparlar, geçişleri kendi yapar. Sıradakini de sana sorar.'],
  ['.sml .smt', 'Yerini değiştir', 'Tutup yukarı ya da aşağı sürükle.'], ['.sml .smx', 'Listeden çıkar', 'Şarkı silinmez, yalnız senin listenden çıkar.'], ['#smT', 'Temizle', 'Listeni boşaltır. Şarkıların silinmez.'],
  ['#l12 button', e => e.dataset.l === '1' ? 'Kabin’in listesi' : 'Benim listem', e => e.dataset.l === '1' ? 'Kabin’in birbirine en iyi uyan şarkılarla kurduğu sıra.' : 'Senin sıraya eklediklerin. Kabin önce bunları çalar.'],
  ['#sm', 'Benim listem', 'Çalacağın şarkıları kendin dizersin. İlk sıradaki, boşalan deck’e kendisi iner.'], ['#kbB', () => $('kbB').textContent, 'Kabin’in birbirine en iyi uyan şarkılarla kurduğu sıra. Yeni şarkı ekleyince kendi yeniden düzenler.'],
  ['#mTz button', e => M.TARZ[e.dataset.v][0], e => `${M.TARZ[e.dataset.v][1]} ${M.TARZ[e.dataset.v][2]}`], ['#mTa,#mTb', 'Geçiş nasıl olsun?', 'Bir şarkıdan öbürüne nasıl geçileceğini buradan seçersin.'],
  ['#mSo', 'Olur', 'Sıradaki şarkıyı onaylarsın. Basmasan da olur, o zaman kararı Kabin verir.'],
  ['#mSx', 'Başka şarkı', 'Sıradaki şarkıyı atlar, yerine en iyi uyan başka bir şarkı koyar.'],
  ['#mSb,#mSa', 'Şarkılar ne kadar çalsın?', 'Kabin’e bırakırsan önce ortamı ısıtır, sonra şarkıları nakarattan sonra değiştirir.'],
  ['#onY', () => $('onY').firstChild.textContent, 'Önerilen hareketi yapar. Erken bassan da tam yerinde olur.', 'Y'], ['#onX', 'Bu öneriyi geç', 'Öneriyi kapatır. Hiç istemezsen Yardım’dan kapatırsın.'], ['#onr', 'Öneri', 'Şarkının güzel bir anı geliyor. İstersen yap, istemezsen kendi kaybolur.'],
  ['.xf', 'Geçiş kolu', () => M.kolay ? 'Elinle geçmek istersen öbür tarafa çek. Geri çekersen vazgeçersin.' : 'Soldayken yalnız 1, sağdayken yalnız 2 duyulur. Ortada ikisi birden çalar.', '← →'],
  ['#kcN', 'Şarkının tamamı', 'Kırmızı yer, geçişe en uygun olan.'],
  ['#kcO', () => $('kcO').textContent, () => $('kcO').textContent === 'Vazgeç' ? 'Geçişi iptal eder, çalan şarkı sürer.' : $('kcO').textContent === 'Geri dön' ? 'Eski şarkıya döner, yenisi susar.' : /geç/i.test($('kcO').textContent) ? 'İstediğin an bas. Sözün bittiği en yakın güzel yeri bulur, yumuşakça geçer. Bir daha basarsan vazgeçer.' : 'Sıradaki iş bu.', 'boşluk'],
  ['#kc', 'Geçiş yardımcısı', 'Geçişe ne kadar kaldığını ve ne yapacağını söyler. Buraya bakman yeter.'],
  ['#mW', 'Dalgalar', 'Üstteki 1, alttaki 2. Beyaz çizgi şu an duyduğun yer. Sürüklersen şarkı ileri geri gider.'],
  ['.mc', e => `Deck ${deck(e) + 1}: çal ya da durdur`, () => M.kolay && M.D.some(d => d.on) ? 'Çalmayan tarafa basarsan ona geçer, çalana basarsan durur.' : 'Şarkıyı çalar. Öbür şarkı çalıyorsa onunla aynı vuruşta başlar.', sari('A', 'J')],
  ['.oz', 'Şarkının tamamı', 'İstediğin yere bas, oradan çalar. Kırmızı bölüm geçişin yapılacağı yer.'],
  ['.pl', 'Plak', 'Tutup çevirince scratch yapar. Bırakınca şarkı vuruşunda sürer.'],
  ['.pz .sd', e => `Yalnız ${parca(e)}`, 'Öbür parçaları susturur, yalnız bunu duyarsın. Bir daha basınca hepsi döner.'],
  ['.pz button', e => parca(e)[0].toLocaleUpperCase('tr') + parca(e).slice(1), e => `Basınca ${{ söz: 'sanatçının sesi', davul: 'davul', bas: 'bas', melodi: 'melodi' }[parca(e)]} susar, bir daha basınca geri gelir.${small ? '' : ' Shift ile basarsan yalnız onu duyarsın.'}`],
  ['.dh', 'Deck', 'Bu tarafta duran şarkı. Listeden buraya sürükleyebilirsin.'],
  ['#mDn', 'Geçiş çalış', 'Şarkının sonunu beklemeden geçiş denersin, güzel yere on saniye kala başlar.'],
  ['#mRec', 'Kaydet', 'Çaldığını baştan sona kaydeder. Durdurunca dosyasını indirirsin.'],
  ['#mKo', () => M.kolay ? 'Tam masa' : 'Kolay masa', () => M.kolay ? 'Bütün düğmeleri açar: loop, efekt, tiz ve bas. Alışınca dene.' : 'Az düğmeli hale döner.'],
  ['#mU', 'Setup', 'Pioneer gibi bir DJ aletini bağlar, sıradaki şarkıyı kulaklığında dinletir.'],
  ['#dj', 'DJ adın', 'Miks dosyalarının ve videoların üstünde görünür.'],
  ['#mAdd', 'Şarkı ekle', 'Cihazındaki şarkı dosyalarını seç. Yüzlercesini birden seçebilirsin.'],
  ['#mBl', 'Hep kalsın', 'Şarkıların kendi Dropbox hesabında durur. Bir kez yüklersin, her bilgisayarda çıkar.'],
  ['#mKl', 'Klasör ekle', 'Bir klasörün içindeki bütün şarkıları birden ekler.'],
  ['#mSp,#spG', e => e.id === 'mSp' ? 'Spotify' : 'Listeyi değiştir', 'Spotify hesabına girersin, seçtiğin listenin şarkıları burada görünür.'], ['#spC', 'Bu sırayla çal', 'Sesi hazır olan şarkıları Spotify’daki sırasıyla Benim listem’e koyar.'], ['.spc', e => e.textContent, 'Şarkıyı Spotify’dan çalar. Geçiş ve deck ayarları bu seste çalışmaz.'], ['#spZ', 'Listeyi Spotify’dan çal', 'Listeni baştan, sırayla Spotify’dan çalar. Geçiş yapmaz.'], ['.spd', 'Dosyasını seç', 'Bu şarkının ses dosyasını cihazından seçersin. Adı farklı olsa da bu satıra oturur.'], ['.spr', 'Sesini bekliyor', 'Ses dosyasını bu satırın üstüne bırak ya da sayfaya sürükle.'],
  ['#mE', 'Şarkı sil', 'Her satırda silme düğmesi çıkarır. Tek şarkı için satırın üç noktası daha kısa yol.'],
  ['#gB', 'A x B dosyası yap', 'Bir şarkının sözünü öbürünün müziğine bindirip dosya olarak verir.'],
  ['#gZ', 'Miks dosyası yap', 'Seçtiğin şarkıları geçişleriyle tek bir MP3 yapar.'],
  ['#mDg summary', 'Diğer', 'Şarkı silmek, iki şarkıyı tek dosyada birleştirmek ya da bütün seti MP3 yapmak için.'],
  ['#mDiz', () => $('mDiz').textContent, () => M.sur.elle ? 'Şarkıları en iyi uyan sıraya dizer. Kendi sıran saklanır, geri dönebilirsin.' : 'Elinle dizdiğin sıraya geri döner.'],
  ['#mGr [data-g=hep]', 'Hepsi', 'Bütün şarkıların, çalınacakları sırayla.'], ['#mGr [data-g=sira]', 'Sırada', 'Daha çalmamış olanlar, çalınacakları sırayla.'], ['#mGr [data-g=caldi]', 'Çaldı', 'Bu gece çaldıkların. Listeyi kopyalayıp paylaşabilirsin.'], ['#mGr [data-g=sp]', 'Spotify', 'Spotify listendeki şarkılar. Çal’a basınca Spotify’dan çalar.'], ['#mGr [data-g=uyan]', 'Uyanlar', 'Şu an çalana en iyi uyan şarkılar, en uyumlusu üstte.'],
  ['#ozY', 'Setinin özeti', 'Toplam süre ve birbirine zor oturan şarkıların sayısı. Kabin onları yankıyla geçer.'],
  ['#ozD', 'Zor geçişleri düzelt', 'Yalnız kötü oturan şarkıların yerini değiştirir. Geri alabilirsin.'],
  ['#ozT', 'Kısa tur', 'Bir dakikada masayı gezdirir.'],
  ['#ozK', 'Listeyi kopyala', 'Çaldığın şarkıları sırasıyla kopyalar. Mesajına ya da paylaşımına yapıştırırsın.'],
  ['#mH .h5', 'Ton', 'Şarkının müzikal rengi. Sayılar aynıysa ya da yan yanaysa iki şarkı birbirine yakışır.'], ['#mH .h4', 'BPM', 'Dakikadaki vuruş, yani hız. Yakın sayılar kolay birleşir.'], ['#mH .h7', () => $('mH').children[7].textContent, 'Şarkının kendinden öncekine ne kadar yakıştığı. Hız ve tona bakar.'],
  ['.mr .suy', e => e.textContent && e.textContent, e => M.neden(satir(e))], ['.mr .sdg', 'Buradan dinle', 'Basınca şarkıyı bastığın yerden dinlersin. Kulaklığını ayırdıysan yalnız sen duyarsın.'],
  ['.mr .koy', e => `Deck ${+e.dataset.a[3] + 1}’e koy`.replace('2’e', '2’ye'), 'Bu şarkıyı o tarafa yükler. Orası çalıyorsa öbür tarafa gider.'], ['.mr .sy', 'Sıraya ekle', e => e.classList.contains('on') ? 'Bu şarkı senin listende. Basarsan listeden çıkar.' : 'Şarkıyı kendi listene ekler. Bastıkça 1, 2, 3 diye art arda dizilir.'], ['.mr .ucn', 'Şarkı menüsü', 'Dinle, en üste al, buna uyanları göster, adını düzelt, sil. Sağ tıklamak da açar.'],
  ['.es.dik', 'Ses', 'Bu tarafın sesi. İki kez basınca tam sese döner.'], ['.es', e => (e.querySelector('button,span') || e).textContent, e => ({ Tiz: 'İnce sesler: zil ve söz parlaklığı.', Orta: 'Söz ve çalgıların olduğu yer.', Bas: 'Kalın sesler. Geçişte iki şarkının bası aynı anda açık kalmasın.', Filtre: 'Sola çevirince ses boğulur, sağa çevirince incelir.' })[(e.querySelector('button,span') || e).textContent] + ' Yukarı aşağı sürükle, iki kez basınca ortaya döner.'],
  ['.ls .lo', 'Loop', 'Bulunduğun dört vuruşu döndürür. Bir daha basınca şarkı devam eder.'], ['.ls button', e => e.textContent.startsWith('÷') ? 'Loop yarıya iner' : e.textContent.startsWith('×') ? 'Loop iki katına çıkar' : `Loop ${e.textContent.toLocaleLowerCase('tr')}ı`.replace('sonı', 'sonu'), 'Loop, şarkının küçük bir parçasını üst üste çalmak demek.'],
  ['.md [data-m=loop]', 'Loop pedleri', 'Üst sıra döndürür ve öyle kalır, alt sıra bastığın sürece döner.'], ['.md [data-m=isaret]', 'İşaret pedleri', 'Şarkının önemli yerleri. Boş olana basınca bulunduğun yeri saklar, dolu olana basınca oraya atlar.'], ['.md [data-m=atla]', 'Atlama pedleri', 'Vuruşu bozmadan ileri ya da geri gider.'], ['.md [data-m=efekt]', 'Efekt pedleri', 'Yankı, reverb, geri sarma, siren ve benzerleri.'],
  ['.pd', e => e.children[0].textContent, e => pedNe(e)], ['.mt', 'Tempo', 'İki şarkıyı birlikte hızlandırır ya da yavaşlatır. İki kez basınca aslına döner.'],
  ['.cb button', e => e.textContent, 'Bir şarkının sözünü öbürünün müziğine canlı bindirir. İki şarkı da çalıyor olmalı.'], ['.kl', e => e.textContent, 'Hazırda bekleyen şarkıyı yalnız kulaklığında duyarsın.'],
  ['#altM', 'Masa', 'Dalgalar, geçiş yardımcısı ve düğmeler.'], ['#altL', 'Şarkılar', 'Şarkı listene iner.'], ['#yY', 'Yardım', 'Kısa tur, konu konu anlatım ve klavye tuşları.'],
  ['.mr', () => 'Şarkı', 'Dokununca neler yapabileceğin çıkar. Basılı tutup sürükleyince sırası değişir.'],
];
function parca(e) { const p = [...e.closest('.pc').children].indexOf(e.closest('.pz')); return ['söz', 'davul', 'bas', 'melodi'][p]; }
function pedNe(e) { const b = e.children[0].textContent, m = M.D[deck(e)].mod; return m === 'efekt' ? ({ Yankı: 'Bastığın sürece sesi yankılatır.', Reverb: 'Bastığın sürece sesi büyük bir salondaymış gibi yapar.', 'Kes kes': 'Bastığın sürece sesi vuruşa göre kesip açar.', 'Geri sar': 'Şarkıyı plak gibi geri sarar.', Drop: 'Müziği bir an susturup gürültüyle geri getirir.', Fren: 'Plağı durdurur gibi yavaşlatır.', Çıkış: 'Şarkıyı yankıyla bitirir.', Siren: 'Vuruşa oturan bir siren çalar.' })[b] || '' : m === 'loop' ? `${b} vuruşu döndürür. ${e.children[1].textContent === 'vuruş' ? 'Bir daha basınca çıkar.' : 'Bıraktığında şarkı sürer.'}` : m === 'atla' ? `${b} vuruş atlar, ritim bozulmaz.` : b === 'Sil' ? 'Bas, sonra kaldırmak istediğin işarete bas.' : b === '+' ? 'Şu an bulunduğun yeri buraya saklar.' : 'Şarkı bu işarete atlar.'; }
function bul(hedef) { if (!hedef || !hedef.closest) return null; for (const [s, b, c, k] of A) { const e = hedef.closest(s); if (!e || !e.getClientRects().length) continue; const z = x => typeof x === 'function' ? x(e) : x, bs = z(b), cu = z(c); if (bs && cu) return { e, b: bs, c: cu, k: z(k) }; } return null; }

/* ---------- fareyle: düğmenin yanında küçük kart ---------- */
const ip = $('ipc'); let ipT = 0, ipE = null, ipZ = 0, basE = null, basX = -99, basY = -99, acik = oku('kabin-ipucu', '1') === '1';
function konum(k, r) { const g = k.getBoundingClientRect(), alt = r.bottom + 10 + g.height < innerHeight - 6; k.style.left = Math.max(8, Math.min(r.left + r.width / 2 - g.width / 2, innerWidth - g.width - 8)) + 'px'; k.style.top = (alt ? r.bottom + 10 : Math.max(8, r.top - g.height - 10)) + 'px'; }
function ipAc(x) { ipE = x.e; ip.replaceChildren(el('b', { textContent: x.b }), x.k && !small ? el('kbd', { textContent: x.k }) : '', el('span', { textContent: x.c })); ip.hidden = false; konum(ip, x.e.getBoundingClientRect()); }
function ipKapat() { clearTimeout(ipT); if (!ip.hidden) ipZ = performance.now(); ip.hidden = true; ipE = null; }
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || !acik || !M.acik || anlat || e.buttons || !$('mnu').hidden || turN >= 0) return; const x = bul(e.target); if (!x || x.e.matches('.mr,#mTz button')) { basE = null; return ipKapat(); } if (x.e === basE || Math.hypot(e.clientX - basX, e.clientY - basY) < 6) return; basE = null; if (x.e === ipE) return; const hizli = performance.now() - ipZ < 250 || !ip.hidden; ipKapat(); ipT = setTimeout(() => { const y = bul(e.target); if (y && y.e.isConnected && y.e !== basE) ipAc(y); }, x.e.closest('#mL') ? 900 : hizli ? 90 : 550); });
document.addEventListener('pointerdown', e => { const x = bul(e.target); basE = x && x.e; basX = e.clientX; basY = e.clientY; }, true); for (const [n, h] of [['pointerdown', document], ['keydown', document], ['wheel', document], ['dragstart', document]]) h.addEventListener(n, ipKapat, { passive: true, capture: true }); document.documentElement.addEventListener('mouseleave', ipKapat);

/* ---------- telefonda: "dokun, anlatayım". Açıkken düğmeler iş yapmaz, kendini anlatır. ---------- */
const at = $('anl'); let anlat = false, anE = null;
function anlatAc(v) { if (v !== anlat) for (const n of YUT) (v ? addEventListener : removeEventListener)(n, yut, { capture: true, passive: false }); anlat = v; at.hidden = !v; document.body.classList.toggle('anlat', v); if (anE) anE.classList.remove('gst'); anE = null; if (v) { $('anlB').textContent = 'Bir düğmeye dokun'; $('anlC').textContent = 'Ne işe yaradığını burada yazarım. Bu sırada düğmeler çalışmaz, müzik sürer.'; } }
$('anlX').onclick = () => anlatAc(false); const yut = e => { if (!anlat || at.contains(e.target)) return; e.stopImmediatePropagation(); if (e.cancelable && !e.type.startsWith('touch')) e.preventDefault(); if (e.type !== 'click') return; const x = bul(e.target); if (anE) anE.classList.remove('gst'); anE = x && x.e; if (x) { x.e.classList.add('gst'); $('anlB').textContent = x.b; $('anlC').textContent = x.c; } };
const YUT = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu'];

/* ---------- kısa tur ---------- */
const TUR = [
  [() => 'mAdd', 'Şarkılarını ekle', 'Cihazındaki dosyaları seç, 200 şarkı da olur. Hızlarını ve tonlarını Kabin ölçer.'],
  [() => 'mL', 'Sırayı kur', small ? 'Kabin en iyi uyan sıraya dizer. Beğenmezsen şarkıyı basılı tutup sürükle. Dokunursan menüsü açılır.' : 'Kabin en iyi uyan sıraya dizer. Beğenmezsen şarkıyı tutup sürükle. Sağ tıklarsan menüsü açılır.'],
  [() => innerWidth < 1200 ? 'l12' : 'sm', 'Benim listem', 'Şarkının yanındaki Sıraya ekle’ye bastıkça buraya 1, 2, 3 diye dizilir. Boş bırakırsan Kabin kendi listesini çalar.'],
  [() => 'mS', 'Kabin geçirsin', 'Şarkıları dizer, geçişleri yapar, sıradakini sana sorar. Bir ayara dokunursan masa sana geçer, yeniden basınca o devralır.'],
  [() => 'kc', 'Tek düğme: Geç', 'İstediğin an bas. Sözün bittiği, yeni şarkının güzel girdiği yeri kendi bulur ve yumuşakça geçer.'],
  [() => 'mTz', 'Geçiş nasıl olsun?', 'Yavaş mı, hızlı mı, yankılı mı? Seçince ne olacağı altında yazar. Kararsızsan Otomatik kalsın.'],
  [() => 'mDn', 'Elini alıştır', 'Geçiş çalış, seni güzel bir yerin on saniye öncesine götürür. Erken bas, geç bas, dene.'],
  [() => 'yY', 'Takılırsan', small ? 'Buradaki Dokun, anlatayım’ı aç, sonra merak ettiğin düğmeye dokun.' : 'Fareyi bir düğmenin üstünde beklet, ne işe yaradığı yazar. Gerisi burada.'],
]; let turN = -1; const tk = $('tur'), th = $('turH');
function turKonum() { if (turN < 0) return; const e = $(TUR[turN][0]()); if (!e || !e.getClientRects().length) return; let r = e.getBoundingClientRect(); if (r.height > 260) r = new DOMRect(r.left, Math.max(r.top, 0), r.width, Math.min(200, innerHeight - Math.max(r.top, 0) - 20)); th.style.cssText = `left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px`; konum(tk, r); }
function turGit(n) { turN = n; if (n < 0 || n >= TUR.length) { turN = -1; tk.hidden = th.hidden = true; return; } const [k, b, c] = TUR[n], e = $(k()); if (!e || !e.getClientRects().length) return turGit(n + 1); ipKapat(); $('turB').textContent = b; $('turC').textContent = c; $('turS').textContent = `${n + 1} / ${TUR.length}`; $('turI').textContent = n === TUR.length - 1 ? 'Bitti' : 'Devam'; tk.hidden = th.hidden = false; if (!e.closest('#mKay') || innerWidth < 1200) e.scrollIntoView({ block: 'center' }); turKonum(); $('turI').focus({ preventScroll: true }); }
$('turI').onclick = () => turGit(turN + 1); $('turX').onclick = () => turGit(-1); addEventListener('scroll', turKonum, true); addEventListener('resize', turKonum); addEventListener('keydown', e => { if (turN < 0) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); turGit(-1); } }, true);
const tur = () => { kapat(); M.gorHep(); yaz('kabin-tur', '1'); turGit(0); };

/* ---------- yardım sayfası ---------- */
const Y = $('yrd'); let once = null; function ac() { once = document.activeElement; Y.hidden = false; $('yrdT').checked = acik; $('yrdO').checked = M.oneri.ayar(); $('yrdT').parentNode.hidden = dokunmatik.matches; $('yrdD').hidden = !dokunmatik.matches && !small; $('yrdX').focus({ preventScroll: true }); Y.scrollTop = 0; } function kapat() { if (Y.hidden) return; Y.hidden = true; if (once && once.isConnected) once.focus({ preventScroll: true }); once = null; }
$('yY').onclick = ac; $('yrdX').onclick = kapat; Y.addEventListener('click', e => { if (e.target === Y) kapat(); }); $('yrdK').onclick = tur; $('yrdD').onclick = () => { kapat(); anlatAc(true); }; $('yrdO').onchange = e => M.oneri.ayar(e.target.checked); $('yrdT').onchange = e => { acik = e.target.checked; yaz('kabin-ipucu', acik ? '1' : '0'); };
Y.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') return kapat(); if (e.key !== 'Tab') return; const F = [...Y.querySelectorAll('button,input,summary,a')].filter(x => x.getClientRects().length), i = F.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); F[F.length - 1].focus(); } else if (!e.shiftKey && i === F.length - 1) { e.preventDefault(); F[0].focus(); } });
return { ac, kapat, tur, turGit, anlatAc, bul, A, get turN() { return turN; }, turGordu: () => oku('kabin-tur', '') === '1' };
};
