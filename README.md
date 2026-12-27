# Kabin

Tarayıcıda çalışan DJ kabini. Şarkılarını eklersin; tempoyu, tonu ve nakaratı bulur, en rahat sıraya dizer, nakarattan nakarata birbirine bağlar. Her geçişi ayrı dinletir ve dikey videosunu çeker.

- Şarkılar cihazdan çıkmaz, sunucu yoktur.
- Bedava indir bölümü, DJ'lerin kendi sayfalarında bedava verdiği remixleri listeler. Kabin dosya barındırmaz, sayfayı açar; indirdiğini eklersin.
- Hazır zincirler YouTube'dan dinlenebilir: `yt.js`, YouTube'un kendi oynatıcısını sırayla çalıştırır. İndirme ve kopyalama yoktur, reklam YouTube'a aittir.
- `dsp.js`: analiz ve tempo eşleme. `mix.js`: geçiş planı. `katalog.js`: hazır zincirler ve şarkı kataloğu. `app.js`: çalma, geçiş videosu ve arayüz.
- MP3 kodlayıcı: [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0). `demos/` içindeki şarkılar bu proje için üretildi.
