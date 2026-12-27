'use strict';
/* Zincir planlayıcı: tempo köprüsü, geçiş seçimi ve otomasyonu. Ses üretmez, sadece plan yapar. */
(function (root) {
const D = root.DSP || (typeof require !== 'undefined' ? require('./dsp.js') : null), { plan, target, keyCost, STYLES, tAt } = D;

const TRANS = {
  auto: { name: 'Otomatik' },
  blend: { name: 'Miks', hint: 'İki şarkı üst üste, baslar ortada yer değiştirir', bars: 16 },
  filter: { name: 'Filtre', hint: 'Giden incelir, gelen açılır', bars: 8 },
  drop: { name: 'Drop', hint: 'Gerilim, bir vuruş sessizlik, yeni nakarat', bars: 0 },
  echo: { name: 'Eko', hint: 'Giden yankıda erir, yeni şarkı tam vuruşta girer', bars: 0 },
};
const LENS = { kisa: 'Nakaratlar', normal: '2 dakika', tam: 'Tam şarkı' };

/* Bütün setin zaman çizgisi. fixed: çalmakta olan parçanın değişmez planı {itemId: plan} */
function timeline(items, tracks, opt = {}) {
  const out = []; let prev = null, hard = 0, soft = 0;
  items.forEach((it, i) => {
    const tr = tracks[it.trackId]; if (!tr || !tr.an || tr.missing) return;
    const an = tr.an; let type = null, note = '', overlap = 0, semi = 0, p;
    const g = target(an, it.style), fixed = opt.fixed && opt.fixed[it.id];
    if (prev) {
      type = prev.item.tr || 'auto'; const sync = Math.abs(Math.log2(g.bpm / prev.plan.endBpm)) <= 0.13, base = { key: an.key + (STYLES[it.style].semi || 0), mode: an.mode };
      if (sync && opt.keyMatch !== false) { const c0 = keyCost(prev.plan, base); if (c0 > 1) for (const s of [1, -1]) if (keyCost(prev.plan, { key: base.key + s, mode: base.mode }) <= 1) { semi = s; break; } }
      const kc = keyCost(prev.plan, { key: base.key + semi, mode: base.mode });
      /* Ton ya da tempo tutmuyorsa iki şarkı hiç üst üste binmez: sırayla drop ve eko. Tutuyorsa uzun miks, her üçüncüde bir drop. */
      if (type === 'auto') type = !sync || kc > 2 ? (hard++ % 2 ? 'echo' : 'drop') : kc > 1 ? 'filter' : ++soft % 3 === 0 ? 'drop' : 'blend';
      else if (!sync && (type === 'blend' || type === 'filter')) { note = 'Tempo farkı büyük, eko ile geçilecek'; type = 'echo'; }
      if (type === 'blend' || type === 'filter') { overlap = Math.min(8, Math.max(0, 4 * Math.floor((prev.plan.bars - (prev.overlap || 0) - 8) / 4))); if (overlap < 4) { overlap = 0; type = 'echo'; } }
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
  if (type === 'blend') return { lead: 0, in: { g: [[0, 0], [D0 * 0.25, 0.55], [h - e, 0.66], [h + e, 1]], low: [[0, cut], [h - e, cut], [h + e, 0]], lp: [[0, 6000], [D0 * 0.25, 20000]] }, out: { g: [[0, 1], [h - e, 1], [h + e, 0.85], [D0 * 0.72, 0.5], [D0 - e, 0]], low: [[0, 0], [h - e, 0], [h + e, cut]], hp: [[h, 20], [D0, 520]] }, fx: [['down', h, 0.07]] };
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
root.MIX = { TRANS, LENS, BASE, timeline, autos, deckAutos, valueAt };
})(typeof globalThis !== 'undefined' ? globalThis : self);
if (typeof module !== 'undefined') module.exports = globalThis.MIX;
