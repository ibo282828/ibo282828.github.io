# Kabin

Tarayıcıda çalışan DJ kabini. **Birleştir** iki şarkıdan bir "A x B" yapar: yapay zekâ birinin sözünü ayırır, öbürünün müziğine tempo ve ton uydurarak oturtur. **Zincir** şarkıları nakarattan nakarata birbirine bağlar. **DJ masası**'nda kendin çalarsın: iki deck, vuruşa oturan loop'lar, işaretler, atlama, efektler, mikser.

- Şarkılar cihazdan çıkmaz, sunucu yoktur.
- Bedava indir bölümü, DJ'lerin kendi sayfalarında bedava verdiği remixleri listeler. Kabin dosya barındırmaz, sayfayı açar; indirdiğini eklersin.
- Hazır zincirler YouTube'dan dinlenebilir: `yt.js`, YouTube'un kendi oynatıcısını sırayla çalıştırır. İndirme ve kopyalama yoktur, reklam YouTube'a aittir.
- `dsp.js`: analiz ve tempo eşleme. `mix.js`: geçiş planı. `katalog.js`: hazır zincirler ve şarkı kataloğu. `app.js`: çalma, geçiş videosu ve arayüz. `masa.js`: DJ masası.
- Söz ayırma cihazda çalışır: `ayir.js`, `ayir-w.js` ve `ses/`. İlk kullanımda `ses/` içinden 30-44 MB iner, sonra saklanır. `birles.js` eşleştirme ve kurgu, `birles-ui.js` ekranı.
- Ses ayırma modeli [KUIELab MDX-Net](https://github.com/kuielab/mdx-net-submission) (MIT), çalıştırıcı [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT). Lisans metinleri `ses/LISANS.txt` içinde.
- MP3 kodlayıcı: [lamejs](https://github.com/zhuker/lamejs) (LGPL-3.0). `demos/` içindeki şarkılar bu proje için üretildi.
