'use strict';
/* YouTube sırası: YouTube'un kendi oynatıcısı şarkıları arka arkaya çalar. Ses ve görüntü YouTube'dan gelir;
   indirme, kopyalama, sesi ayırma ve iki videoyu aynı anda çalma yok (YouTube kuralları). */
self.YT_SIRA = (() => {
  const h = { videolar: () => [], aralik: () => [0, 1e9], degisti() {}, an() {}, dokun() {}, atla() {}, bitti() {} };
  const bad = new Set(); let api, p, hazir, q = [], i = -1, vid = '', on = false, yukleniyor = false, vol = 100, g = 1, gecis = false, bas = 0, bekle, kilit, ilkSes = false;
  const yukle = () => api ||= new Promise((ok, no) => { if (self.YT && YT.Player) return ok(); self.onYouTubeIframeAPIReady = ok; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { api = null; s.remove(); no(Error('ag')); }; document.head.append(s); });
  const durum = () => p && p.getPlayerState ? p.getPlayerState() : -1, caliyor = () => durum() === 1 || durum() === 3;
  const uygun = j => q[j] && h.videolar(q[j]).find(v => !bad.has(v));
  const uyanik = async () => { try { if (!kilit && navigator.wakeLock && document.visibilityState === 'visible') { kilit = await navigator.wakeLock.request('screen'); kilit.addEventListener('release', () => { kilit = null; }); } } catch { kilit = null; } };
  const uyu = () => { if (kilit) kilit.release().catch(() => {}); kilit = null; };
  /* Tarayıcı ilk çalmayı kullanıcı dokunuşuna bağlayabilir (iPhone). O zaman videonun kendi tuşuna basılır, sonrası kendiliğinden akar. */
  const bekci = () => { clearTimeout(bekle); bekle = setTimeout(() => { if (on && !caliyor() && durum() !== 2) h.dokun(true); }, ilkSes ? 3500 : 1500); };
  async function oynat(j, yumusak) {
    let k = j; while (k < q.length && !uygun(k)) { h.atla(q[k]); k++; }
    if (k >= q.length) return dur(true);
    i = k; vid = uygun(k); on = yukleniyor = true; gecis = !!yumusak; g = 1; bas = h.aralik(q[k], 0)[0]; h.degisti(); const ben = vid;
    try { await yukle(); } catch { on = false; h.degisti(); return h.bitti('ag'); }
    if (!on || vid !== ben) return;
    if (!hazir) hazir = new Promise(ok => { p = new YT.Player('ytp', { width: '100%', height: '100%', videoId: vid, playerVars: { playsinline: 1, rel: 0, start: Math.floor(bas), origin: location.origin }, events: { onReady: () => ok(true), onStateChange: olay, onError: hata, onAutoplayBlocked: () => h.dokun(true) } }); });
    const ilk = await Promise.race([hazir, new Promise(r => setTimeout(r, 15000))]); if (!on || vid !== ben) return;
    if (!ilk) { on = false; h.degisti(); return h.bitti('ag'); }
    if (p.getVideoUrl && p.getVideoUrl().includes(vid) && durum() !== 0 && durum() !== 1) { p.seekTo(bas, true); p.playVideo(); } else p.loadVideoById({ videoId: vid, startSeconds: bas });
    bekci();
  }
  function olay({ data: d }) {
    if (!on) return; if (d === 1 && yukleniyor && !p.getVideoUrl().includes(vid)) return;
    if (d === 1) { clearTimeout(bekle); yukleniyor = false; ilkSes = true; h.dokun(false); uyanik(); }
    if (d === 2) uyu();
    if (d === 0 && !yukleniyor) return oynat(i + 1, true);
    h.degisti();
  }
  function hata({ data: d }) {
    if (!on) return; clearTimeout(bekle); if (d === 153) { on = false; uyu(); h.degisti(); return h.bitti('kaynak'); }
    bad.add(vid); oynat(i, gecis);
  }
  /* Geçiş: çıkışta ses iner, sıradaki şarkı yükselerek girer. iPhone'da ses düzeyi sayfadan değişmez, orada düz geçilir. */
  setInterval(() => {
    if (!on || yukleniyor || durum() !== 1) return; const t = p.getCurrentTime(), D = p.getDuration(); if (!D) return;
    const [s, e] = h.aralik(q[i], D), kalan = e - t; h.an(t, s, e, D); if (kalan <= 0.12) return oynat(i + 1, true);
    const son = q.slice(i + 1).some((_, n) => uygun(i + 1 + n)), y = Math.max(0.03, Math.min(1, son ? kalan / 2.5 : 1, gecis ? (t - bas + 0.15) / 1.2 : 1));
    if (y === 1 && g === 1) vol = p.getVolume(); else p.setVolume(Math.round(vol * y)); g = y; if (y === 1 && t - bas > 1.5) gecis = false;
  }, 120);
  function dur(bitti) { on = yukleniyor = false; clearTimeout(bekle); uyu(); if (p && p.stopVideo) { if (g !== 1) p.setVolume(vol); p.stopVideo(); } g = 1; if (!bitti) i = -1; h.dokun(false); h.degisti(); if (bitti) h.bitti(''); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && on && caliyor()) uyanik(); });
  return {
    h, basla(l, j = 0) { q = l; return oynat(j, false); }, sira(l) { const s = q[i]; q = l; const n = s ? l.findIndex(x => x === s) : -1; if (n >= 0) i = n; },
    ileri() { if (q.slice(i + 1).some((_, n) => uygun(i + 1 + n))) return oynat(i + 1, true), true; return false; },
    geri() { const t = p && p.getCurrentTime ? p.getCurrentTime() : 0; let j = i; if (t - bas < 4) { j = i - 1; while (j >= 0 && !uygun(j)) j--; if (j < 0) j = i; } return oynat(j, false); },
    cal() { if (!on) return oynat(Math.max(0, i), false); if (caliyor()) p.pauseVideo(); else { p.playVideo(); bekci(); } },
    dur, yenile(x) { if (on && q[i] === x) oynat(i, false); }, unut(v) { bad.delete(v); },
    zaman: () => p && p.getCurrentTime ? p.getCurrentTime() : 0, baslik: () => { try { return p.getVideoData().title || ''; } catch { return ''; } },
    get simdi() { return q[i]; }, get sonra() { return q.find((_, n) => n > i && uygun(n)); }, get vid() { return vid; }, get on() { return on; }, get aciliyor() { return on && yukleniyor; }, caliyor, bozuk: v => bad.has(v)
  };
})();
