# Kabin

Tek ekranlı, tarayıcıda çalışan Türkçe DJ uygulaması: iki deck, mikser, üst üste dalgalar ve şarkı listesi. Üstteki sayaç geçişe kaç saniye kaldığını ve o an ne yapılacağını söyler. İstersen geçişi Kabin yapar ya da bütün şarkılarını arka arkaya kendi çalar. Her şarkının sözünü, davulunu, basını ve melodisini ayrı ayrı susturup tek başına dinleyebilirsin.

- "Söz önden" kulüp geçişidir: çalan şarkı susar, yeni şarkı bir ölçü yalnız sözüyle girer, sonra hepsi birden vurur. Sırası geldiğinde önce Sustur'a, sonra Vur'a basılır. Örnek şarkıların ayrılmış hali `demos/*.parca` dosyalarında, kendi şarkılarında yapay zekâ ayırır.
- Kolay masa ile açılır, bilgisayarda her şey tek ekrandadır: üstte dalgalar, ortada iki deck, altta şarkı listesi. "Hepsini çal" yüzlerce şarkıyı en uygun sıraya dizip art arda çalar, her geçişi o iki şarkıya göre ayarlar. "Tam masa" bütün düğmeleri getirir. "Geçiş çalış" geçişi on saniye kala başlatır, sonunda nasıl olduğunu söyler.
- Şarkılar ölçülürken de çalabilirsin. Deck'e konan şarkı beklemeden çalar, parçalarına ayrılması arkada sürer. Sırayı kendin kurmak için şarkıyı basılı tutup sürüklersin; "Kabin dizsin" en iyi uyan sıraya döndürür.
- Şarkılar cihazdan çıkmaz, sunucu yoktur.
- Bedava indir bölümü, DJ'lerin kendi sayfalarında bedava verdiği remixleri listeler. Kabin dosya barındırmaz, sayfayı açar; indirdiğini eklersin.
- Hazır zincirler YouTube'dan dinlenebilir: `yt.js`, YouTube'un kendi oynatıcısını sırayla çalıştırır. İndirme ve kopyalama yoktur, reklam YouTube'a aittir.
- `dsp.js`: analiz ve tempo eşleme. `mix.js`: geçiş planı. `katalog.js`: hazır zincirler ve şarkı kataloğu. `masa.js`: masa, geçiş yardımcısı, arka arkaya çalma. `app.js`: şarkı listesi, miks dosyası, geçiş videosu.
- DJ aletine bağlanır: `setup.js`, USB'deki controller'ı tarayıcının Web MIDI'siyle okur, ışıklarını yakar, kulaklığa ön dinleme verir. Tuş tabloları üreticinin MIDI belgelerinden alındı: DDJ-FLX4, FLX2, FLX6, FLX10, 200, 400, 1000, XDJ-RX3, CDJ-3000. Başka aletler "Tuşları öğret" ile tanıtılır. Bilgisayarda Chrome ya da Edge gerekir. Tablolar henüz gerçek aletle denenmedi.
- Parçalara ayırma cihazda çalışır: `ayir.js`, `dort-w.js` (söz, davul, bas, melodi), `ayir-w.js` (A x B dosyası için söz) ve `ses/`. İlk kullanımda iner (masa için yaklaşık 54 MB), sonra saklanır. `birles.js` ile `birles-ui.js`: "A x B dosyası yap".
- Modeller: [Spleeter](https://github.com/deezer/spleeter) (MIT) ve [KUIELab MDX-Net](https://github.com/kuielab/mdx-net-submission) (MIT), çalıştırıcı [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT). Lisans metinleri `ses/LISANS.txt` içinde.
- MP3 kodlayıcı: [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0). `demos/` içindeki şarkılar bu proje için üretildi.
