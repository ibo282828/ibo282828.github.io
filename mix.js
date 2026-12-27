'use strict';
/* Set planlayıcı: sıralama, remix seçimi, tempo köprüsü, geçiş otomasyonu. Ses üretmez, sadece plan yapar. */
(function (root) {
const D = root.DSP || (typeof require !== 'undefined' ? require('./dsp.js') : null), { plan, target, keyCost, rng, STYLES, tAt } = D;

const VIBES = {
  kulup: { name: 'Kulüp', w: { kulup: 3, darbuka: 1.6, orijinal: 1 }, curve: 'up' },
  ev: { name: 'Ev partisi', w: { reggaeton: 2, kulup: 2, orijinal: 1.8, trap: 1.2, darbuka: 0.8 }, curve: 'wave' },
  dugun: { name: 'Düğün', w: { darbuka: 3.2, orijinal: 1.6, reggaeton: 1.4 }, curve: 'up' },
  araba: { name: 'Araba', w: { trap: 2.4, reggaeton: 1.6, orijinal: 1.6, hizli: 0.8 }, curve: 'wave' },
  gece: { name: 'Gece yarısı', w: { slowed: 3, orijinal: 2 }, curve: 'down' },
};
const TRANS = {
  auto: { name: 'Otomatik geçiş' },
  blend: { name: 'Uzun miks', hint: 'İki şarkı üst üste, baslar ortada yer değiştirir', bars: 16 },
  filter: { name: 'Filtre', hint: 'Giden incelir, gelen açılır', bars: 8 },
  drop: { name: 'Drop', hint: 'Gerilim, bir vuruş sessizlik, yeni nakarat', bars: 0 },
  echo: { name: 'Eko', hint: 'Giden yankıda erir, yeni şarkı tam vuruşta girer', bars: 0 },
};
const LENS = { kisa: 'Kısa', normal: 'Normal', tam: 'Tam şarkı' };

function pickStyle(an, vibe, r, used) {
  const W = VIBES[vibe].w; let best = 'orijinal', bs = -1;
  for (const st in W) {
    const t = target(an, st), str = STYLES[st].speed ? 0 : Math.abs(Math.log2(t.bpm / (an.bpm * t.f)));
    const s = W[st] * Math.exp(-str * 6) * (t.f === 1 ? 1 : 0.8) * Math.pow(0.68, used[st] || 0) * (0.45 + 1.1 * r()); if (s > bs) { bs = s; best = st; }
  } used[best] = (used[best] || 0) + 1; return best;
}
/* Şarkıları sırala: tempo ve ton komşuluğu + havanın enerji eğrisi. */
function autoPlan(tracks, vibe, seed, length) {
  const r = rng(seed * 104729 + 7), used = {}, n = tracks.length;
  const it = tracks.map(t => { const style = pickStyle(t.an, vibe, r, used), g = target(t.an, style), semi = STYLES[style].semi || 0; return { trackId: t.id, style, len: length, tr: 'auto', _b: g.bpm, _k: { key: t.an.key + semi, mode: t.an.mode } }; });
  const want = i => { const x = n > 1 ? i / (n - 1) : 0; const c = VIBES[vibe].curve; return c === 'up' ? x : c === 'down' ? 1 - x : 0.5 + 0.5 * Math.sin(x * Math.PI * 1.5 - 0.6); };
  const bs = it.map(x => x._b), lo = Math.min(...bs), hi = Math.max(...bs), nb = b => hi - lo < 1 ? 0.5 : (b - lo) / (hi - lo);
  const cost = o => { let c = 0; for (let i = 0; i < n; i++) { c += 1.1 * Math.abs(nb(o[i]._b) - want(i)); if (i) { const d = Math.abs(Math.log2(o[i]._b / o[i - 1]._b)); c += Math.min(1.6, d * 9) + 0.22 * Math.min(4, keyCost(o[i]._k, o[i - 1]._k)) + (o[i].style === o[i - 1].style ? 0.15 : 0); } } return c; };
  const jit = it.map(() => 0.5 * r()), base = cost0 => o => cost0(o) + o.reduce((s, x, i) => s + jit[it.indexOf(x)] * (i % 3), 0); // her kuruluşta biraz farklı sıra
  const costJ = base(cost); let o = [...it].sort((a, b) => VIBES[vibe].curve === 'down' ? b._b - a._b : a._b - b._b), c = costJ(o);
  for (let k = 0, m = n < 2 ? 0 : 400 * n; k < m; k++) { const a = r() * n | 0, b = r() * n | 0; if (a === b) continue; const q = [...o]; if (r() < 0.5) { [q[a], q[b]] = [q[b], q[a]]; } else q.splice(b, 0, q.splice(a, 1)[0]); const cq = costJ(q); if (cq < c - 1e-9) { o = q; c = cq; } }
  return o.map(({ _b, _k, ...x }) => x);
}
/* Bütün setin zaman çizgisi. fixed: çalmakta olan parçanın değişmez planı {itemId: plan} */
function timeline(items, tracks, opt = {}) {
  const out = []; let prev = null, drops = 0;
  items.forEach((it, i) => {
    const tr = tracks[it.trackId]; if (!tr || !tr.an || tr.missing) return;
    const an = tr.an; let type = null, note = '', overlap = 0, semi = 0, p;
    const g = target(an, it.style), fixed = opt.fixed && opt.fixed[it.id];
    if (prev) {
      type = prev.item.tr || 'auto'; const sync = Math.abs(Math.log2(g.bpm / prev.plan.endBpm)) <= 0.13, base = { key: an.key + (STYLES[it.style].semi || 0), mode: an.mode };
      if (sync && opt.keyMatch !== false) { const c0 = keyCost(prev.plan, base); if (c0 > 1) for (const s of [1, -1]) if (keyCost(prev.plan, { key: base.key + s, mode: base.mode }) <= 1) { semi = s; break; } }
      const kc = keyCost(prev.plan, { key: base.key + semi, mode: base.mode });
      if (type === 'auto') { if (!sync) type = STYLES[it.style].drums && drops % 2 === 0 ? 'drop' : 'echo'; else type = kc > 2 ? 'filter' : STYLES[it.style].drums && prev.plan.style !== 'orijinal' && i % 3 === 0 ? 'drop' : 'blend'; }
      else if (!sync && (type === 'blend' || type === 'filter')) { note = 'Tempo farkı büyük, eko ile geçilecek'; type = 'echo'; }
      if (type === 'drop') drops++;
      if (type === 'blend' || type === 'filter') { const plain = !STYLES[it.style].drums && !STYLES[prev.plan.style].drums; overlap = type === 'blend' && plain && it.len !== 'kisa' && prev.item.len !== 'kisa' ? 16 : 8; overlap = Math.min(overlap, Math.max(0, 4 * Math.floor((prev.plan.bars - (prev.overlap || 0) - 8) / 4))); if (overlap < 4) { overlap = 0; type = 'echo'; } }
      else semi = 0;
      if (fixed) { type = fixed.type || 'echo'; /* set ortasından başlatılan ya da önüne şarkı gelen parça */ overlap = fixed.overlap; semi = fixed.semiShift; }
    }
    if (fixed) p = fixed.plan;
    else { const o = { style: it.style, length: it.len, prevBpm: overlap ? prev.plan.endBpm : null, overlap, startDrop: type === 'drop', semi, seed: it.seed || i + 1 }; p = plan(an, o); if (overlap > p.bars / 2) { overlap = 4 * Math.floor(p.bars / 8); p = plan(an, { ...o, overlap }); } }
    const start = prev ? prev.start + tAt(prev.plan.T, (prev.plan.bars - overlap) * 4) : 0;
    const e = { item: it, index: i, track: tr, plan: p, type, note, overlap, semiShift: semi, start, end: start + p.dur, key: [it.trackId, tr.rev || 0, it.style, it.len, overlap ? p.bpm0.toFixed(3) : '-', overlap, type === 'drop' ? 1 : 0, semi, it.seed || i + 1].join('|') };
    if (prev) prev.next = e; out.push(e); prev = e;
  });
  return out;
}
/* Geçiş otomasyonu. t: gelen şarkının başlangıcına göre saniye. hp/lp Hz, low dB. */
function autos(type, D0, spb) {
  const h = D0 / 2, e = 0.03, cut = -30;
  if (type === 'blend') return { lead: 0, in: { g: [[0, 0], [D0 * 0.25, 0.72], [h, 1]], low: [[0, cut], [h - e, cut], [h + e, 0]], lp: [[0, 6000], [D0 * 0.25, 20000]] }, out: { g: [[0, 1], [h, 1], [D0 * 0.78, 0.62], [D0 - e, 0]], low: [[0, 0], [h - e, 0], [h + e, cut]], hp: [[h, 20], [D0, 520]] }, fx: [['down', h, 0.07]] };
  if (type === 'filter') return { lead: 0, in: { g: [[0, 0], [spb * 2, 0.62], [h, 1]], low: [[0, cut], [h - e, cut], [h + e, 0]], lp: [[0, 380], [D0 * 0.3, 1400], [h, 9000], [D0 * 0.7, 20000]] }, out: { g: [[0, 1], [h, 0.95], [D0 * 0.8, 0.6], [D0 - e, 0]], low: [[0, 0], [h - e, 0], [h + e, cut]], hp: [[0, 20], [h - e, 20], [h + spb, 260], [D0, 2400]] }, fx: [['down', h, 0.09]] };
  if (type === 'drop') return { lead: 16 * spb, in: {}, out: { hp: [[-16 * spb, 20], [-4 * spb, 420], [-spb, 1100]], send: [[-2.02 * spb, 0], [-2 * spb, 0.7], [-spb, 0.7], [-spb + e, 0]], g: [[-spb - e, 1], [-spb, 0]] }, fx: [['riser', -16 * spb, 0.2, 15 * spb], ['roll', -8 * spb, 0.3], ['impact', 0, 0.38], ['crash', 0, 0.2]] };
  return { lead: 8 * spb, in: {}, out: { hp: [[-8 * spb, 20], [0, 620]], send: [[-3 * spb, 0], [-2 * spb, 0.85], [-e, 0.85], [0, 0]], g: [[-e, 1], [0, 0]] }, fx: [['down', 0, 0.12], ['crash', 0, 0.13]] };
}
const BASE = { g: 1, low: 0, hp: 20, lp: 20000, send: 0 };
function valueAt(pts, t, base, exp) { if (!pts || !pts.length) return base; if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i], q = (t - a) / (b - a || 1); return exp ? x * Math.pow(y / x, q) : x + (y - x) * q; } return pts[pts.length - 1][1]; }
/* Bir bölümün mutlak zamanlı otomasyon listesi (giriş + çıkış). */
function deckAutos(e, spb0) {
  const m = {}; for (const k in BASE) m[k] = [];
  if (e.type) { const a = autos(e.type, tAt(e.plan.T, e.overlap * 4), e.plan.T[1]).in; for (const k in a) for (const [t, v] of a[k]) m[k].push([e.start + t, v]); }
  if (e.next) { const a = autos(e.next.type, tAt(e.next.plan.T, e.next.overlap * 4), e.next.overlap ? e.next.plan.T[1] : 60 / e.plan.endBpm).out; for (const k in a) for (const [t, v] of a[k]) m[k].push([e.next.start + t, v]); }
  return m;
}
root.MIX = { VIBES, TRANS, LENS, BASE, autoPlan, timeline, autos, deckAutos, valueAt };
})(typeof globalThis !== 'undefined' ? globalThis : self);
if (typeof module !== 'undefined') module.exports = globalThis.MIX;
