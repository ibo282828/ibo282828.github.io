# Kabin

Tarayıcıda çalışan DJ kabini. Şarkını eklersin; tempoyu, tonu ve nakaratı bulur, remix yapar, seti vuruşu vuruşuna miksler.

- Şarkılar cihazdan çıkmaz, sunucu yoktur.
- Hazır setler dosyasız da çalar: `yt.js`, YouTube'un kendi oynatıcısını sırayla çalıştırır. İndirme ve kopyalama yoktur.
- `dsp.js`: analiz, tempo esnetme, remix. `mix.js`: set planı ve geçişler. `katalog.js`: hazır setler ve şarkı kataloğu. `app.js`: canlı çalma ve arayüz.
- MP3 kodlayıcı: [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0). `demos/` içindeki şarkılar bu proje için üretildi.
