'use strict';
/* DJ aletinin ekrandaki eşi. Her tuşun, düğmenin ve kolun yeri üreticinin kullanma kılavuzundaki şekilden ölçüldü (gövde eni 1000 birim), çizim bizim.
   Numaralar "MIDI Message List" belgelerinden. Alette neye dokunulursa burada aynısı yanar, burada neye dokunulursa aletteki işi yapar.
   Kendi çizimi olmayan aletler genel çizimle gösterilir; orada yeri olmayan tuşlar alttaki sıraya dizilir. */
self.ALET_KUR = () => {
const NS = 'http://www.w3.org/2000/svg', RENK = ['#ffe94a', '#8fd6ff'], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), K = (s, n) => s * 256 + n;
const se = (n, a = {}, ...c) => { const e = document.createElementNS(NS, n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...c.filter(Boolean)); return e; }, yaz = (s, a) => { const e = se('text', a); e.textContent = s; return e; };

/* Satır: [kimlik, biçim, x, y, ölçü..., üstündeki yazı, numaralar, yazının yeri].
   Biçim: o yuvarlak tuş, b köşeli tuş, k düğme, e sonsuz dönen düğme, f sürgü, x geçiş kolu, j plak, p ped, m ses göstergesi, s mandal, r ekran.
   Numarada n: deck kanalı, f: efekt kanalı, |: soldaki deck 1, sağdaki deck 2. Yazı yeri: u üst, a alt, i iç, y yan. */
const pedler = (X, Y, w, h) => Y.flatMap((y, j) => X.map((x, i) => [`p${j * 4 + i}`, 'p', x, y, w, h])), sayfa = (X, y, w, h, A) => X.map((x, i) => [`m${i}`, 'b', x, y, w, h, A[i], '', 'i']);
const kanal = (T, X, L) => X.flatMap((x, d) => L.map(([id, t, ...r]) => [`${d}.${id}`, t, ...(t === 'f' ? [x, ...r] : [x, ...r])]));
const PX = [104, 150, 197, 243];
const FLX4 = {
  h: 556, dx: 654, deck: [
    ['in', 'o', 47, 58, 16, 'IN', '9n10 9n4C'], ['out', 'o', 100, 58, 16, 'OUT', '9n11 9n4E'], ['l4', 'o', 153, 58, 11, '4 BEAT', '9n4D 9n50 9n14'], ['cl', 'o', 206, 58, 9, 'CALL ◄', '9n51 9n3E'], ['cr', 'o', 249, 58, 9, '►', '9n53 9n3D'], ['sync', 'o', 300, 58, 14, 'SYNC', '9n58 9n5C 9n60'],
    ['jog', 'j', 174, 235, 146], ['shift', 'b', 47, 378, 22, 20, 'SHIFT', '9n3F'], ['cue', 'o', 47, 435, 25, 'CUE', '9n0C 9n48'], ['cal', 'o', 47, 493, 25, '', '9n0B 9n47 9n0E'],
    ...sayfa(PX, 411, 40, 15, ['HOT CUE', 'PAD FX', 'BEAT JUMP', 'SAMPLER']), ...pedler(PX, [458, 505], 40, 40), ['tempo', 'f', 299, 375, 510, 'TEMPO', 'Bn00'],
  ],
  orta: [
    ['0.yuk', 'b', 432, 37, 32, 15, 'LOAD 1', '9646 9668'], ['1.yuk', 'b', 567, 37, 32, 15, 'LOAD 2', '9647 967A'], ['gez', 'e', 500, 32, 18, 'BROWSE', 'B640 B664 9641 9642', 'a'],
    ...kanal('', [459, 541], [['trim', 'k', 80, 13, 'TRIM', 'Bn04'], ['tiz', 'k', 131, 17, 'HI', 'Bn07'], ['orta', 'k', 182, 17, 'MID', 'Bn0B'], ['bas', 'k', 233, 17, 'LOW', 'Bn0F'], ['fil', 'k', 284, 16, 'CFX', 'B617|B618'], ['kul', 'b', 336, 30, 15, 'CUE', '9n54 9n68', 'i'], ['ses', 'f', 375, 470, '', 'Bn13']]),
    ['0.vu', 'm', 491, 140, 225, 9], ['1.vu', 'm', 509, 140, 225, 9], ['kol', 'x', 500, 518, 100, '', 'B61F'],
    ['mic', 'k', 381, 182, 15, 'MIC', ''], ['scfx', 'o', 381, 284, 14, 'SMART CFX', '9600 9608'], ['kulM', 'k', 381, 345, 15, 'KULAK MIX', 'B60C'], ['kulL', 'k', 381, 399, 15, 'KULAK SES', 'B60D'], ['sfad', 'o', 381, 460, 14, 'SMART FADER', '9601 9609'],
    ['ana', 'k', 618, 80, 17, 'MASTER', 'B608'], ['kulA', 'b', 618, 131, 30, 15, 'CUE', '9663 9678', 'i'], ['fxc', 's', 618, 233, 34, 14, 'KANAL', '9410 9411 9414 9510 9511'], ['fxs', 'b', 618, 284, 32, 14, 'FX SELECT', '9463 9464'], ['fxsol', 'b', 602, 336, 24, 15, '◄', '944A 9466', 'i'], ['fxsag', 'b', 633, 336, 24, 15, '►', '944B 946B', 'i'], ['fxl', 'k', 618, 399, 17, 'LEVEL', 'B402'], ['fx', 'o', 618, 460, 17, 'BEAT FX', '9447 9547 9443 9543'],
  ],
  cizgi: [[334, 16, 334, 540], [664, 16, 664, 540], [584, 165, 584, 540], [420, 165, 420, 486]], ad: 'DDJ-FLX4', fxAd: 'BEAT FX ON/OFF', filAd: 'CFX', pmod: 3,
};
const QX = [104, 150, 195, 241];
const D400 = {
  h: 523, dx: 656, deck: [
    ['in', 'o', 48, 55, 16, 'IN', '9n10 9n4C'], ['out', 'o', 100, 55, 16, 'OUT', '9n11 9n4E'], ['l4', 'o', 152, 55, 11, 'EXIT', '9n4D 9n50 9n14'], ['cl', 'o', 202, 55, 9, 'CALL ◄', '9n51 9n3E'], ['cr', 'o', 249, 55, 9, '►', '9n53 9n3D'], ['sync', 'o', 299, 55, 14, 'SYNC', '9n58 9n5C 9n60'],
    ['jog', 'j', 173, 219, 143], ['shift', 'b', 46, 353, 24, 18, 'SHIFT', '9n3F'], ['cue', 'o', 46, 409, 25, 'CUE', '9n0C 9n48'], ['cal', 'o', 46, 464, 25, '', '9n0B 9n47 9n0E'],
    ...sayfa(QX, 386, 40, 14, ['HOT CUE', 'BEAT LOOP', 'BEAT JUMP', 'SAMPLER']), ...pedler(QX, [431, 475], 38, 38), ['tempo', 'f', 299, 356, 476, 'TEMPO', 'Bn00'],
  ],
  orta: [
    ['0.yuk', 'b', 432, 33, 32, 15, 'LOAD 1', '9646 9668'], ['1.yuk', 'b', 567, 33, 32, 15, 'LOAD 2', '9647 967A'], ['gez', 'e', 499, 28, 17, 'BROWSE', 'B640 B664 9641 9642', 'a'],
    ...kanal('', [459, 541], [['trim', 'k', 76, 13, 'TRIM', 'Bn04'], ['tiz', 'k', 123, 16, 'HI', 'Bn07'], ['orta', 'k', 171, 16, 'MID', 'Bn0B'], ['bas', 'k', 219, 16, 'LOW', 'Bn0F'], ['fil', 'k', 268, 16, 'FILTER', 'B617|B618'], ['kul', 'b', 316, 30, 15, 'CUE', '9n54 9n68', 'i'], ['ses', 'f', 354, 434, '', 'Bn13']]),
    ['0.vu', 'm', 494, 126, 212, 7], ['1.vu', 'm', 506, 126, 212, 7], ['kol', 'x', 499, 488, 100, '', 'B61F'],
    ['kulM', 'k', 385, 245, 16, 'KULAK MIX', 'B60C'], ['kulL', 'k', 385, 316, 16, 'KULAK SES', 'B60D'],
    ['ana', 'k', 614, 76, 17, 'MASTER', 'B608'], ['kulA', 'b', 614, 123, 30, 14, 'CUE', '9663 9678', 'i'], ['fxsol', 'b', 600, 169, 24, 15, '◄', '944A 9466', 'i'], ['fxsag', 'b', 628, 169, 24, 15, '►', '944B 946B', 'i'], ['fxs', 'b', 614, 219, 32, 14, 'FX SELECT', '9463 9464'], ['fxc', 's', 614, 266, 34, 14, 'KANAL', '9410 9411 9414 9510 9511'], ['fxl', 'k', 614, 316, 16, 'LEVEL', 'B402'], ['fx', 'o', 614, 394, 17, 'BEAT FX', '9447 9547 9443 9543'],
  ],
  cizgi: [[342, 0, 342, 523], [656, 0, 656, 523], [424, 60, 424, 434], [576, 60, 576, 434]], ad: 'DDJ-400', fxAd: 'BEAT FX ON/OFF', filAd: 'FILTER', pmod: 3,
};
const SX = [112, 168, 224, 280];
const SB3 = {
  h: 556, dx: 608, deck: [
    ['fx1', 'b', 48, 71, 34, 15, '1', '9f47 9f63', 'i'], ['fx2', 'b', 100, 71, 34, 15, '2', '9f48 9f64', 'i'], ['fx3', 'b', 152, 71, 34, 15, '3', '9f49 9f65', 'i'], ['fxk', 'k', 213, 71, 17, 'FX LEVEL', 'Bf02 Bf04 Bf06 Bf12'], ['kl', 'b', 276, 71, 32, 15, 'KEY LOCK', '9n1A 9n60'], ['tempo', 'f', 344, 32, 128, 'TEMPO', 'Bn00 Bn05'],
    ['d3', 'o', 48, 127, 14, 'DECK 3|DECK 4', '9n72 9n73'], ['jog', 'j', 196, 253, 143], ['shift', 'b', 48, 340, 22, 20, 'SHIFT', '9n3F'], ['sync', 'o', 48, 377, 14, 'SYNC', '9n58 9n5C', 'i'], ['cue', 'o', 48, 433, 25, 'CUE', '9n0C 9n48'], ['cal', 'o', 48, 491, 25, '', '9n0B 9n47 9n0E'],
    ...sayfa(SX, 418, 46, 15, ['HOT CUE', 'FX FADE', 'SCRATCH', 'SAMPLER']), ...pedler(SX, [456, 505], 46, 40), ['vin', 'b', 344, 377, 34, 15, 'VINYL', '9n17 9n40', 'i'], ['l4', 'b', 344, 418, 52, 15, 'AUTO LOOP', '9n14 9n50', 'i'], ['cl', 'b', 328, 453, 25, 16, '1/2X', '9n12 9n61', 'u'], ['cr', 'b', 360, 453, 25, 16, '2X', '9n13 9n62', 'u'],
  ],
  orta: [
    ['0.yuk', 'b', 433, 36, 34, 16, 'LOAD 1', '9646 9658'], ['1.yuk', 'b', 566, 36, 34, 16, 'LOAD 2', '9647 9659'], ['gez', 'e', 500, 71, 18, 'BROWSE', 'B640 B664 9641 9642'],
    ...kanal('', [433, 567], [['trim', 'k', 87, 14, 'TRIM', 'Bn04'], ['tiz', 'k', 138, 16, 'HI', 'Bn07'], ['orta', 'k', 191, 16, 'MID', 'Bn0B'], ['bas', 'k', 244, 16, 'LOW', 'Bn0F'], ['fil', 'k', 297, 17, 'FILTER', 'B617|B618 B619|B61A'], ['ses', 'f', 360, 450, '', 'Bn13']]),
    ['ana', 'k', 500, 138, 17, 'MASTER', 'B608'], ['kulL', 'k', 500, 218, 17, 'KULAK SES', 'B60D'], ['kulA', 'b', 500, 270, 36, 15, 'MASTER', '965B 9678', 'i'], ['0.kul', 'b', 484, 318, 22, 16, '1', '9054 9254 9068 9268', 'u'], ['1.kul', 'b', 516, 318, 22, 16, '2', '9154 9354 9168 9368', 'u'], ['0.vu', 'm', 490, 356, 450, 10], ['1.vu', 'm', 510, 356, 450, 10], ['kol', 'x', 500, 515, 105, '', 'B61F'],
  ],
  cizgi: [[385, 0, 385, 556], [614, 0, 614, 556]], ad: 'DDJ-SB3', fx: 'fx1', fxAd: 'FX 1', filAd: 'FILTER', pmod: 3,
};
const RX = [118, 160, 202, 243];
const RX3 = {
  h: 662, dx: 648, deck: [
    ['in', 'o', 67, 250, 15, 'IN', '9n06 9n45'], ['out', 'o', 106, 250, 15, 'OUT', '9n07'], ['l4', 'o', 146, 250, 11, 'EXIT', '9n08'], ['cl', 'o', 207, 250, 9, 'CALL ◄', '9n0C'], ['cr', 'o', 238, 250, 9, '►', '9n0B'], ['del', 'o', 270, 250, 11, 'DEL', '9n0D'], ['mem', 'o', 302, 250, 9, 'MEM', '9n0A'],
    ['slip', 'o', 38, 295, 10, 'SLIP', '9n2C'], ['quan', 'o', 78, 295, 10, 'QUANT', '9n09'], ['fren', 'k', 272, 295, 11, 'FREN', 'Bn1E'], ['vin', 'o', 324, 295, 10, 'VINYL', '9n2A'], ['rev', 'b', 40, 331, 28, 18, 'REV', '9n21', 'i'], ['mod', 'b', 324, 333, 30, 17, 'JOG', '9n12', 'i'],
    ['sol1', 'o', 24, 380, 11, 'TRACK', '9n05'], ['sag1', 'o', 52, 380, 11, '', '9n04'], ['sol2', 'o', 24, 423, 11, 'SEARCH', '9n03'], ['sag2', 'o', 52, 423, 11, '', '9n02'], ['shift', 'b', 38, 475, 30, 17, 'SHIFT', '9n3F', 'i'], ['cue', 'o', 47, 545, 25, 'CUE', '9n01'], ['cal', 'o', 47, 609, 25, '', '9n00'],
    ['jog', 'j', 181, 402, 113], ['sync', 'b', 311, 372, 21, 17, 'SYNC', '9n1F 9n47', 'u'], ['mas', 'b', 336, 372, 21, 17, 'MST', '9n1E', 'u'], ['aralik', 'o', 324, 409, 8, 'RANGE', '9n10'], ['kl', 'o', 324, 441, 8, 'M.TEMPO', '9n11'], ['tempo', 'f', 324, 470, 622, 'TEMPO', 'Bn00'],
    ...sayfa(RX, 542, 38, 14, ['HOT CUE', 'B. LOOP', 'SLIP', 'B. JUMP']), ...pedler(RX, [581, 624], 36, 36),
  ],
  orta: [
    ['ekr', 'r', 508, 126, 336, 210], ['kay', 'b', 383, 27, 42, 14, 'SOURCE', '', 'i'], ['lis', 'b', 433, 27, 42, 14, 'BROWSE', '', 'i'], ['tag', 'b', 483, 27, 42, 14, 'TAG LIST', '', 'i'], ['pls', 'b', 534, 27, 42, 14, 'PLAYLIST', '', 'i'], ['ara', 'b', 584, 27, 42, 14, 'SEARCH', '', 'i'], ['men', 'b', 635, 27, 42, 14, 'MENU', '', 'i'],
    ['gez', 'e', 706, 124, 25, '', 'B04F B060 9033 9061'], ['geri', 'b', 693, 76, 24, 16, 'BACK', '9032', 'i'], ['etk', 'b', 720, 76, 24, 16, 'TAG', '9030 9062', 'i'], ['suz', 'b', 693, 170, 24, 16, 'FILT', '9031', 'i'], ['kis', 'b', 720, 170, 24, 16, 'KISA', '905F', 'i'], ['0.yuk', 'b', 693, 198, 22, 16, '1', '9051 9251', 'i'], ['1.yuk', 'b', 720, 198, 22, 16, '2', '9151 9351', 'i'],
    ['0.gir', 's', 397, 262, 30, 13, 'GİRİŞ', 'B063'], ['1.gir', 's', 618, 262, 30, 13, 'GİRİŞ', 'B163'], ['0.trim', 'k', 460, 279, 12, 'TRIM', 'B401'], ['1.trim', 'k', 558, 279, 12, 'TRIM', 'B406'], ['ana', 'k', 509, 279, 13, 'MASTER', 'B418'],
    ...kanal('', [460, 558], [['tiz', 'k', 320, 13, 'HI', 'B402|B407'], ['orta', 'k', 360, 13, 'MID', 'B403|B408'], ['bas', 'k', 400, 13, 'LOW', 'B404|B409'], ['fil', 'k', 440, 13, 'COLOR', 'B405|B40A'], ['kul', 'b', 471, 28, 14, 'CUE', 'B446|B447', 'i'], ['ses', 'f', 500, 572, '', 'B411|B412']]),
    ['0.vu', 'm', 500, 322, 440, 9], ['1.vu', 'm', 518, 322, 440, 9], ['kulA', 'b', 509, 471, 28, 14, 'CUE', 'B44A', 'i'], ['cf', 's', 509, 540, 30, 13, 'KOL AYARI', 'B45F'], ['kol', 'x', 509, 622, 82, '', 'B40B'],
    ['aux', 's', 396, 306, 30, 13, 'AUX', 'B477 B478 B479'], ['auxt', 'k', 396, 353, 13, 'AUX SES', 'B47A'], ...[['SPACE', '69'], ['ECHO', '6B'], ['SWEEP', '6A'], ['NOISE', '55'], ['CRUSH', '56'], ['FILTER', '57']].map(([a, k], i) => ['c' + i, 'b', 368 + (i % 3) * 28, i < 3 ? 420 : 446, 26, 15, a, 'B4' + k, 'i']), ['par', 'k', 396, 484, 12, 'PARAM', 'B46C'], ['link', 'b', 367, 508, 22, 13, 'LINK', 'B44B', 'i'], ['kulM', 'k', 396, 548, 12, 'KULAK MIX', 'B41B'], ['kulL', 'k', 396, 590, 12, 'KULAK SES', 'B41A'],
    ['booth', 'k', 621, 308, 13, 'BOOTH', 'B419'], ['fxsol', 'b', 608, 351, 22, 14, '◄', 'B44C', 'i'], ['fxsag', 'b', 634, 351, 22, 14, '►', 'B44D', 'i'], ['tap', 'o', 621, 379, 10, 'TAP', 'B44E', 'i'], ['fxs', 'k', 621, 420, 13, 'FX SELECT', 'B42A B437 B433 B42B B436 B435 B43B B432 B439 B43F B43A B42E B43D B43E'], ['fxc', 'k', 621, 463, 12, 'KANAL', 'B427 B428 B41C B420 B422 B423 B429'], ['fxt', 'k', 621, 506, 12, 'TIME', 'B42D'], ['fxl', 'k', 621, 550, 12, 'LEVEL', 'B45B'], ['fx', 'o', 621, 599, 17, 'BEAT FX', 'B472 B434'],
  ],
  cizgi: [[350, 250, 350, 662], [650, 250, 650, 662]], govde: 130, ad: 'XDJ-RX3', fxAd: 'BEAT FX ON/OFF', filAd: 'COLOR', pmod: 2,
};
/* Çizimi olmayan bütün aletler: yerleri bu ailede hep benzer. Aletin göndermediği tuşlar çizilmez. */
const GX = [112, 160, 208, 256];
const GENEL = {
  h: 540, dx: 640, deck: [
    ['in', 'o', 48, 55, 15, 'IN', ''], ['out', 'o', 98, 55, 15, 'OUT', ''], ['l4', 'o', 148, 55, 13, 'LOOP', ''], ['cl', 'o', 200, 55, 10, '1/2X', ''], ['cr', 'o', 246, 55, 10, '2X', ''], ['sync', 'o', 306, 55, 15, 'SYNC', ''], ['jog', 'j', 196, 226, 138], ['shift', 'b', 46, 362, 28, 18, 'SHIFT', ''], ['cue', 'o', 48, 420, 25, 'CUE', ''], ['cal', 'o', 48, 478, 25, '', ''],
    ...sayfa(GX, 396, 42, 15, ['1', '2', '3', '4']), ...pedler(GX, [441, 487], 40, 38), ['tempo', 'f', 314, 372, 490, 'TEMPO', ''],
  ],
  orta: [
    ['0.yuk', 'b', 432, 37, 34, 16, 'LOAD 1', ''], ['1.yuk', 'b', 568, 37, 34, 16, 'LOAD 2', ''], ['gez', 'e', 500, 33, 18, 'BROWSE', '', 'a'],
    ...kanal('', [446, 554], [['trim', 'k', 84, 13, 'TRIM', ''], ['tiz', 'k', 134, 17, 'HI', ''], ['orta', 'k', 186, 17, 'MID', ''], ['bas', 'k', 238, 17, 'LOW', ''], ['fil', 'k', 290, 17, 'FILTER', ''], ['kul', 'b', 330, 32, 16, 'CUE', '', 'i'], ['ses', 'f', 362, 456, '', '']]),
    ['0.vu', 'm', 494, 130, 300, 8], ['1.vu', 'm', 506, 130, 300, 8], ['kulA', 'b', 500, 86, 32, 15, 'CUE', '', 'i'], ['kulM', 'k', 386, 134, 15, 'KULAK MIX', ''], ['kol', 'x', 500, 506, 104, '', ''], ['fx', 'o', 612, 420, 17, 'FX', ''], ['sfad', 'o', 612, 340, 14, 'GEÇİŞ', ''], ['scfx', 'o', 612, 270, 14, 'HEPSİNİ ÇAL', ''],
  ],
  cizgi: [[360, 0, 360, 540], [640, 0, 640, 540]], ad: 'Genel çizim', fxAd: 'FX', filAd: 'FILTER', pmod: 3,
};
const CIZIM = [[/FLX4/i, FLX4], [/400/, D400], [/SB3/i, SB3], [/RX3/i, RX3]], secCizim = ad => (CIZIM.find(([r]) => r.test(ad || '')) || [0, GENEL])[1];

/* Kendi işi olmayan ama alette duran parçalar: dürüstçe ne oldukları. */
const NOT = {
  ana: ['MASTER LEVEL', 'Hoparlöre giden ses. Aletin kendi ayarı, bir kez kur ve bırak.'], kulL: ['Kulaklık sesi', 'Aletin kendi ayarı.'], mic: ['MIC LEVEL', 'Mikrofonun sesi. Aletin kendi ayarı.'], booth: ['BOOTH', 'Yanındaki hoparlörün sesi. Aletin kendi ayarı.'], fxc: ['Efekt kanalı', 'Efektin hangi tarafa gideceğini Kabin seçer.'],
  kl: ['Ton kilidi', 'Kabin’de hep açık. Hız değişse de sesin tonu bozulmaz.'], vin: ['VINYL', 'Kabin’de plak hep scratch yapmaya hazır.'], quan: ['QUANTIZE', 'Kabin’de hep açık. Bastığın her şey vuruşa oturur.'], aralik: ['TEMPO RANGE', 'Hız sürgüsünün aralığı Kabin’de sabit.'], mod: ['JOG MODE', 'Kabin’de plak hep scratch yapmaya hazır.'], mas: ['MASTER', 'Tempoyu kimin verdiğini Kabin seçer.'],
  slip: ['SLIP', 'Kabin’de hep açık. Scratch bitince şarkı yerinden sürer.'], rev: ['REV', 'Kabin’de karşılığı yok, müziğe dokunmaz.'], fren: ['Fren hızı', 'Kabin’de karşılığı yok, müziğe dokunmaz.'], del: ['DELETE', 'İşareti silmek için SHIFT ile pede bas.'], mem: ['MEMORY', 'İşaret koymak için boş bir pede bas.'], d3: ['DECK 3 ve 4', 'Kabin iki deck ile çalar. Bu tuş hiçbir şeyi bozmaz.'], fxk: ['FX LEVEL', 'Yankının gücünü ayarlar.'],
  gir: ['Giriş mandalı', 'Bilgisayarla çalarken böyle kalsın.'], cf: ['Kol ayarı', 'Kabin’de hep yumuşak geçiş.'], aux: ['AUX', 'Dışarıdan gelen ses. Aletin kendi ayarı.'], auxt: ['AUX sesi', 'Aletin kendi ayarı.'], par: ['PARAMETER', 'Kabin’de karşılığı yok, müziğe dokunmaz.'], link: ['LINK CUE', 'Aletin kendi tuşu, müziğe dokunmaz.'], tap: ['TAP', 'Tempoyu Kabin kendisi bulur.'], fxt: ['TIME', 'Efektin süresini Kabin tempoya göre ayarlar.'],
  shift: ['SHIFT', 'Aletin kendi içinde çalışır, basılı tutunca öbür tuşlar değişir.'], fxs: ['BEAT FX SELECT', 'Kabin’de efekt hep yankıdır.'],
  kay: ['SOURCE', 'Aletin kendi ekranı içindir.'], lis: ['BROWSE', 'Aletin kendi ekranı içindir. Listede gezmek için yandaki düğmeyi çevir.'], tag: ['TAG LIST', 'Aletin kendi ekranı içindir.'], pls: ['PLAYLIST', 'Aletin kendi ekranı içindir.'], ara: ['SEARCH', 'Aletin kendi ekranı içindir.'], men: ['MENU', 'Aletin kendi ekranı içindir.'], ekr: ['Ekran', ''], vu: ['Ses göstergesi', 'Kırmızıya değmesin.'],
};
for (let i = 0; i < 6; i++) NOT['c' + i] = ['SOUND COLOR FX', 'Renk düğmesi Kabin’de hep filtredir.'];
/* Aynı işi gören tuşlar: numarası çizimde yazmıyorsa işine bakılır. */
const ISE = { cal: 'cal', geriSar: 'cal', cue: 'cue', basa: 'cue', sync: 'sync', shift: 'shift', dokun: 'jog', jog: 'jog', yan: 'jog', ara: 'jog', jogHiz: 'jog', tempo: 'tempo', loopBas: 'in', loopSon: 'out', loop4: 'l4', loopN: 'l4', yari: 'cl', kat: 'cr', yukle: 'yuk', kulak: 'kul', filtre: 'fil', ses: 'ses', trim: 'trim' }, ISG = { kol: 'kol', gez: 'gez', tasi: 'gez', gezBas: 'gez', dinle: 'gez', kulakAna: 'kulA', kulakKar: 'kulM', yap: 'fx', gecir: 'sfad', sur: 'scfx', tarz: 'fxs', derin: 'fxl' };
/* Tuş listesi bilinmeyen alette (ve ekrandaki örnek çizimde) her tuşun olağan işi. */
const OLAGAN = { cal: { a: 'cal' }, cue: { a: 'cue' }, sync: { a: 'sync' }, shift: { a: 'shift' }, jog: { a: 'dokun' }, tempo: { a: 'tempo' }, in: { a: 'loopBas' }, out: { a: 'loopSon' }, l4: { a: 'loop4' }, cl: { a: 'yari' }, cr: { a: 'kat' }, yuk: { a: 'yukle' }, kul: { a: 'kulak' }, fil: { a: 'filtre' }, ses: { a: 'ses' }, trim: { a: 'trim' }, bas: { a: 'eq', i: 0 }, orta: { a: 'eq', i: 1 }, tiz: { a: 'eq', i: 2 }, kol: { a: 'kol' }, gez: { a: 'gez' }, kulA: { a: 'kulakAna' }, kulM: { a: 'kulakKar' }, fx: { a: 'yap' }, sfad: { a: 'gecir' }, scfx: { a: 'sur' } };
const HAZIR = k => OLAGAN[k] || (/^m\d$/.test(k) ? { a: 'mod', m: ['isaret', 'efekt', 'atla', 'parca'][+k[1]], i: +k[1] } : /^p\d$/.test(k) ? { a: 'ped', m: 'isaret', i: +k[1] } : null);
const kisalt = id => id.replace(/^[01]\./, '');

function kur(kok, ad, T, api) {
  const C = secCizim(ad), G = C === GENEL, P = new Map(), kod = new Map(), ilk = {}, say = k => k.split(' ').filter(Boolean), H = T.H, artik = new Map();
  const satirlar = [...[0, 1].flatMap(d => C.deck.map(([id, t, x, ...r]) => [`${d}.${id}`, t, x + d * C.dx, ...r])), ...C.orta];
  const LEN = { o: 3, k: 3, e: 3, b: 4, s: 4, p: 4, f: 3, x: 3, j: 3, m: 4, r: 4 };
  for (const s of satirlar) { const [id, t] = s, n = LEN[t], m = s.slice(2, 2 + n), [yz, kd, yer] = s.slice(2 + n), d = /^[01]\./.test(id) ? +id[0] : null; P.set(id, { id, k: kisalt(id), t, d, x: m[0], y: m[1], m, ad: (yz || '').split('|')[(yz || '').includes('|') ? d : 0], kd: kd || '', yer, kodlar: [] }); }
  for (const p of P.values()) for (const c of say(p.kd)) { const L = c.includes('|') ? [c.split('|')[p.d]] : p.d != null && /n/.test(c) ? [0, 2].map(a => c.replace('n', p.d + a)) : [c.replace('f', 4 + (p.d || 0))]; for (const k of L) { const v = parseInt(k, 16); if (!kod.has(v)) kod.set(v, p.id); p.kodlar.push(v); } }
  /* Bir işin çizimdeki yeri */
  const yeri = (x, dk) => { if (!x) return null; if (x.a === 'ped') return `${dk}.p${x.i & 7}`; if (x.a === 'mod') return `${dk}.m${x.i & 3}`; if (x.a === 'eq') return `${dk}.${['bas', 'orta', 'tiz'][x.i]}`; if (ISE[x.a]) { const y = `${dk}.${ISE[x.a]}`; if (P.has(y)) return y; } if (ISG[x.a]) { const y = ISG[x.a]; if (P.has(y)) return y; if (y === 'fx' && C.fx) return `${dk || 0}.${C.fx}`; } return null; };
  function bul(key, dk) { const x = H[key], e = kod.get(key); if (e && P.has(e)) return e; const y = yeri(x, x && x.d === 'port' ? dk : x && x.d); if (y && P.has(y)) return y; return artik.get(key) || (x && [...artik].find(([k]) => api.imza(H[k]) === api.imza(x)) || [])[1] || null; }
  /* Çizimde yeri olmayan ama alette olan tuşlar alttaki sıraya dizilir. */
  const gor = new Set(), kalan = []; for (const k of Object.keys(H).map(Number).sort((a, b) => a - b)) { const x = H[k]; if (x.a === 'bos') continue; const y = kod.has(k) ? kod.get(k) : yeri(x, x.d === 'port' ? 0 : x.d); if (y && P.has(y)) { const q = P.get(y); gor.add(y); if (x.d === 'port') gor.add('1' + y.slice(1)); if (!q.x_ || (q.x_.s || 0) > (x.s || 0)) { q.x_ = q.x_ || x; q.key = q.key || k; } if (!q.kodlar.includes(k)) q.kodlar.push(k); const q2 = x.d === 'port' && P.get('1' + y.slice(1)); if (q2) { q2.x_ = q.x_; q2.key = q.key; } continue; } const im = api.imza(x), v = kalan.find(z => z.im === im); if (v) { artik.set(k, v.id); continue; } const id = 'ek' + kalan.length; kalan.push({ id, im, k, x }); artik.set(k, id); }
  for (const p of P.values()) { const k = p.kodlar.find(k => H[k] && H[k].a !== 'bos' && !H[k].s); if (k != null) { p.x_ = H[k]; p.key = k; } }
  if (!Object.keys(H).length) for (const p of P.values()) { const x = HAZIR(p.k); if (x) p.x_ = { ...x, d: p.d ?? undefined, s: 0 }; }
  if (G) for (const p of [...P.values()]) if (!gor.has(p.id) && !['vu', 'jog'].includes(p.k) && Object.keys(H).length) P.delete(p.id);
  const alt = C.h + (kalan.length ? 14 : 0), sut = Math.min(12, Math.max(6, kalan.length)), eni = 980 / sut, sat = Math.ceil(kalan.length / sut); kalan.forEach((z, i) => P.set(z.id, { id: z.id, k: 'ek', t: 'b', d: z.x.d === 'port' ? null : z.x.d ?? null, x: 10 + eni * (i % sut + 0.5), y: alt + 11 + Math.floor(i / sut) * 26, m: [0, 0, eni - 6, 20], ad: (z.x.d == null || z.x.d === 'port' ? '' : `${z.x.d + 1}: `) + api.anlat(z.x)[0], yer: 'i', kodlar: [z.k], x_: z.x, key: z.k, ek: 1 })); const Yk = alt + sat * 26 + (kalan.length ? 6 : 0);

  /* ---------- çizim ---------- */
  const svg = se('svg', { viewBox: `0 0 1000 ${Yk}`, class: 'al', role: 'group', 'aria-label': `${C.ad} çizimi` }), zemin = se('g', { class: 'az' }), gv = C.govde || 0;
  zemin.append(se('rect', { x: 1, y: gv + 1, width: 998, height: C.h - gv - 2, rx: 14, class: 'ag' })); if (gv) zemin.append(se('path', { d: `M334 ${gv + 6}V12Q334 2 344 2H728Q742 2 742 16V206Q742 214 734 216L690 238V${gv + 90}H334Z`, class: 'ag' })); for (const [a, b, c, d] of C.cizgi || []) zemin.append(se('line', { x1: a, y1: b, x2: c, y2: d, class: 'ac' })); svg.append(zemin);
  const etiket = (p, m, x, y, a) => m ? p.g.appendChild(p.et = yaz(m, { x, y, class: 'at' + (a || ''), 'text-anchor': 'middle' })) : null;
  for (const p of P.values()) {
    const { t, x, y, m } = p, g = p.g = se('g', { class: `a_ a-${t} e-${p.k}`, 'data-id': p.id, style: p.d != null ? `--c:${RENK[p.d]}` : null }); svg.append(g); let yy = p.yer;
    if (t === 'o') { p.r = m[2]; g.append(p.s = se('circle', { cx: x, cy: y, r: p.r, class: 'as' })); if (p.r >= 20) g.append(se('circle', { cx: x, cy: y, r: p.r - 5, class: 'ah' })); if (p.k === 'cal') g.append(se('path', { d: `M${x - 11} ${y - 7}v14l11 -7zM${x + 3} ${y - 7}h3v14h-3zM${x + 9} ${y - 7}h3v14h-3z`, class: 'ai' })); yy = yy || (p.r >= 20 ? 'i' : 'u'); }
    else if (t === 'b' || t === 's' || t === 'p' || t === 'r') { p.w = m[2]; p.h = m[3]; p.r = p.h / 2; g.append(p.s = se('rect', { x: x - p.w / 2, y: y - p.h / 2, width: p.w, height: p.h, rx: t === 'p' ? 5 : 4, class: 'as' })); if (t === 's') g.append(se('rect', { x: x - p.w / 6, y: y - p.h / 2 + 2, width: p.w / 3, height: p.h - 4, rx: 2, class: 'am' })); if (t === 'p') { g.append(yaz(String(+p.k.slice(1) + 1), { x: x - p.w / 2 + 5, y: y - p.h / 2 + 10, class: 'apn' })); p.yz = g.appendChild(yaz('', { x, y: y + 8, class: 'apy', 'text-anchor': 'middle' })); } yy = yy || 'u'; }
    else if (t === 'k' || t === 'e') { p.r = m[2]; g.append(p.s = se('circle', { cx: x, cy: y, r: p.r, class: 'as' })); if (t === 'k') g.append(se('path', { d: yay(x, y, p.r + 3.5, -140, 140), class: 'ay' }), p.v = se('path', { class: 'av' })); g.append(p.i = se('line', { x1: x, y1: y - p.r + 2, x2: x, y2: y - p.r * 0.36, class: 'aib' })); p.f = g.appendChild(se('circle', { r: 2.6, class: 'af', visibility: 'hidden' })); p.r += 3; yy = yy || 'u'; }
    else if (t === 'f') { const [, a, b] = m; p.a = a; p.b = b; p.y = (a + b) / 2; p.r = (b - a) / 2 + 8; g.append(...Array.from({ length: 9 }, (_, i) => se('line', { x1: x - 15, x2: x + 15, y1: a + (b - a) * i / 8, y2: a + (b - a) * i / 8, class: 'aq' })), se('line', { x1: x, y1: a - 4, x2: x, y2: b + 4, class: 'ar' }), p.f = se('rect', { x: x - 19, width: 38, height: 14, rx: 3, class: 'aff', visibility: 'hidden' }), p.i = se('g', {}, se('rect', { x: x - 18, y: -8, width: 36, height: 16, rx: 3, class: 'ak' }), se('line', { x1: x - 18, x2: x + 18, y1: 0, y2: 0, class: 'akc' }))); yy = 'f'; }
    else if (t === 'x') { p.w = m[2]; p.r = 20; g.append(...Array.from({ length: 9 }, (_, i) => { const q = x - p.w / 2 + p.w * i / 8; return se('line', { x1: q, x2: q, y1: y - 13, y2: y + 13, class: 'aq' }); }), se('line', { x1: x - p.w / 2 - 4, y1: y, x2: x + p.w / 2 + 4, y2: y, class: 'ar' }), p.f = se('rect', { y: y - 18, width: 14, height: 36, rx: 3, class: 'aff', visibility: 'hidden' }), p.i = se('g', {}, se('rect', { x: -9, y: y - 19, width: 18, height: 38, rx: 3, class: 'ak' }), se('line', { x1: 0, x2: 0, y1: y - 19, y2: y + 19, class: 'akc' })), yaz('1', { x: x - p.w / 2 - 22, y: y + 5, class: 'axn', fill: RENK[0], 'text-anchor': 'middle' }), yaz('2', { x: x + p.w / 2 + 22, y: y + 5, class: 'axn', fill: RENK[1], 'text-anchor': 'middle' })); }
    else if (t === 'j') { const r = p.r = m[2]; p.ic = r * 0.7; g.append(p.s = se('circle', { cx: x, cy: y, r, class: 'as' }), p.don = se('g', {}, ...Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return se('circle', { cx: x + Math.cos(a) * r * 0.9, cy: y + Math.sin(a) * r * 0.9, r: r * 0.035, class: 'ajn' }); }), se('rect', { x: x - 2.5, y: y - r * 0.82, width: 5, height: r * 0.1, rx: 2, class: 'aji' })), se('circle', { cx: x, cy: y, r: p.ic, class: 'aje' }), p.sur = se('circle', { cx: x, cy: y, r: p.ic - 3, class: 'ajs', pathLength: 100, 'stroke-dasharray': '0 100', transform: `rotate(-90 ${x} ${y})` }), p.y0 = yaz(String(p.d + 1), { x, y: y - p.ic * 0.5, class: 'ajd', 'text-anchor': 'middle' }), p.y1 = yaz('', { x, y: y - p.ic * 0.18, class: 'aja', 'text-anchor': 'middle' }), p.y2 = yaz('', { x, y: y + p.ic * 0.08, class: 'aja', 'text-anchor': 'middle' }), p.y3 = yaz('', { x, y: y + p.ic * 0.52, class: 'ajt', 'text-anchor': 'middle' })); }
    else if (t === 'm') { const [, a, b, w] = m; p.a = a; p.b = b; p.y = (a + b) / 2; p.r = (b - a) / 2; g.append(se('rect', { x: x - w / 2, y: a, width: w, height: b - a, rx: 2, class: 'amz' })); p.L = Array.from({ length: 9 }, (_, i) => g.appendChild(se('rect', { x: x - w / 2 + 1.5, y: b - (i + 1) * (b - a) / 9 + 1, width: w - 3, height: (b - a) / 9 - 2.4, rx: 1, class: 'aml' + (i > 7 ? ' k' : i > 5 ? ' o' : '') }))); }
    if (t === 'r') { p.y1 = g.appendChild(yaz('', { x, y: y - 6, class: 'are', 'text-anchor': 'middle' })); p.y2 = g.appendChild(yaz('', { x, y: y + 22, class: 'arf', 'text-anchor': 'middle' })); }
    if (yy === 'i') { etiket(p, p.ad, x, y, ' ic'); const w = (p.w || p.r * 2) - 4; if (p.et) p.sig = w; } else if (yy === 'a') etiket(p, p.ad, x, y + p.r + 11); else if (yy === 'f') etiket(p, p.ad, x, p.b + 21); else if (yy === 'u') etiket(p, p.ad, x, y - (p.h ? p.h / 2 : p.r) - 4);
  }
  const ust = se('g', { class: 'au' }); svg.append(ust); kok.replaceChildren(svg);
  /* Yazılar dar kalırsa sığacak kadar sıkışır. */
  function yazilar() { const o = svg.getBoundingClientRect().width / 1000; if (!o) return; const b = clamp(10.4 / o, 9.6, 14); svg.style.setProperty('--at', b + 'px'); svg.style.setProperty('--an', clamp(15 / o, 12, 17) + 'px'); for (const p of P.values()) if (p.et) { p.et.removeAttribute('textLength'); const n = p.et.getComputedTextLength(), s = p.sig || (p.t === 'k' || p.t === 'o' ? 52 : p.w <= 22 ? 26 : 60); if (n > s) { p.et.setAttribute('textLength', s); p.et.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } } }

  /* ---------- durum: sanal konum, aletteki gerçek konum, ışık ---------- */
  const aci = v => v * 140, kon = (p, v) => p.b - (p.b - p.a) * clamp(v, 0, 1), son = {}, deg = (k, v) => son[k] !== v && ((son[k] = v), true);
  function deger(p, v, fiz) {
    if (p.t === 'k') { const a = Math.round(aci(v)); if (deg(p.id + 'v', a)) { p.i.setAttribute('transform', `rotate(${a} ${p.x} ${p.y})`); p.v.setAttribute('d', Math.abs(a) < 3 ? '' : yay(p.x, p.y, p.r + 0.5, Math.min(0, a), Math.max(0, a))); } const f = fiz == null || Math.abs(fiz - v) < 0.14 ? null : Math.round(aci(fiz)); if (deg(p.id + 'f', f)) { if (f == null) p.f.setAttribute('visibility', 'hidden'); else { const r = f * Math.PI / 180; p.f.setAttribute('cx', p.x + Math.sin(r) * (p.r + 6)); p.f.setAttribute('cy', p.y - Math.cos(r) * (p.r + 6)); p.f.setAttribute('visibility', 'visible'); } } }
    else if (p.t === 'f') { const q = p.k === 'tempo' ? (1 - v) / 2 : v, y = Math.round(kon(p, q) * 10) / 10; if (deg(p.id + 'v', y)) p.i.setAttribute('transform', `translate(0 ${y})`); const f = fiz == null || Math.abs(fiz - v) < 0.09 ? null : Math.round(kon(p, p.k === 'tempo' ? (1 - fiz) / 2 : fiz)); if (deg(p.id + 'f', f)) { if (f != null) p.f.setAttribute('y', f - 7); p.f.setAttribute('visibility', f == null ? 'hidden' : 'visible'); } }
    else if (p.t === 'x') { const x = Math.round((p.x + v * p.w / 2) * 10) / 10; if (deg(p.id + 'v', x)) p.i.setAttribute('transform', `translate(${x} 0)`); const f = fiz == null || Math.abs(fiz - v) < 0.12 ? null : Math.round(p.x + fiz * p.w / 2); if (deg(p.id + 'f', f)) { if (f != null) p.f.setAttribute('x', f - 7); p.f.setAttribute('visibility', f == null ? 'hidden' : 'visible'); } }
    else if (p.t === 'e') { const a = Math.round(v); if (deg(p.id + 'v', a)) p.i.setAttribute('transform', `rotate(${a} ${p.x} ${p.y})`); }
  }
  const isik = (p, v) => { if (deg(p.id + 'i', v)) p.g.classList.toggle('yan', !!v); }, vur = p => { p.g.classList.remove('vur'); void p.g.getBoundingClientRect(); p.g.classList.add('vur'); clearTimeout(p.z); p.z = setTimeout(() => p.g.classList.remove('vur'), 420); };
  const pedYaz = (p, m, bos) => { if (deg(p.id + 'y', m + bos)) { p.yz.textContent = m; p.g.classList.toggle('bos', !!bos); p.yz.style.fontSize = Math.min(10.5, (p.w - 5) / Math.max(1, m.length) / 0.52) + 'px'; } };
  /* Sıradaki hareket: düğmenin çevresinde daralan halka, gideceği yönü gösteren ok. */
  const H_ = new Map();
  function hedefler(L) {
    const im = L.map(h => h.el + h.yon + h.tip).join('|'); if (!deg('hdf', im)) { for (const h of L) { const z = H_.get(h.el + h.yon); if (z) z.h = h; } return; } ust.replaceChildren(); H_.clear(); for (const p of P.values()) p.g.classList.remove('hdf', 'sonra');
    for (const h of L) { const p = P.get(h.el); if (!p) continue; p.g.classList.add(h.tip === 'sonra' ? 'sonra' : 'hdf'); if (h.tip === 'sonra') continue; const g = se('g', { class: 'ahg' }); ust.append(g); const kare = p.t === 'b' || p.t === 'p' || p.t === 's', R = p.t === 'f' || p.t === 'x' ? 0 : p.r + (kare ? 0 : 5), z = { h, p, R };
      if (p.t === 'k') { const s = h.yon === 'sol' ? -1 : h.yon === 'sag' ? 1 : 0, bu = h.simdi || 0, he = h.hedef == null ? s * 0.9 : h.hedef, a = aci(bu), b = aci(he); if (Math.abs(b - a) > 12) { const y = b > a ? 1 : -1; g.append(se('path', { d: yay(p.x, p.y, p.r + 9, Math.min(a, b), Math.max(a, b)), class: 'aho' }), okucu(p.x, p.y, p.r + 9, b, y)); } }
      if (p.t === 'x' || p.t === 'f') { const X = p.t === 'x', b = X ? p.x + (h.hedef || 0) * p.w / 2 : kon(p, h.hedef == null ? 1 : h.hedef); g.append(X ? se('rect', { x: b - 11, y: p.y - 23, width: 22, height: 46, rx: 5, class: 'ahk' }) : se('rect', { x: p.x - 23, y: b - 11, width: 46, height: 22, rx: 5, class: 'ahk' })); z.kap = [X ? b : p.x, X ? p.y : b]; z.R = 24; }
      if (p.t === 'e') g.append(se('path', { d: yay(p.x, p.y, p.r + 7, -110, 110), class: 'aho' }), okucu(p.x, p.y, p.r + 7, 110, 1));
      z.hl = kare ? g.appendChild(se('rect', { class: 'ahh', rx: 7 })) : g.appendChild(se('circle', { class: 'ahh', cx: z.kap ? z.kap[0] : p.x, cy: z.kap ? z.kap[1] : p.y })); H_.set(h.el + h.yon, z); }
  }
  const okucu = (x, y, r, a, yon) => { const t = a * Math.PI / 180, px = x + Math.sin(t) * r, py = y - Math.cos(t) * r; return se('path', { d: 'M-7 -5.5L6 0L-7 5.5Z', class: 'ahu', transform: `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${a + (yon > 0 ? 0 : 180)})` }); };
  /* Halka vakit yaklaştıkça daralır, tam değdiği an basma vaktidir. q: 1 uzak, 0 şimdi */
  function halka(q) { for (const { h, p, R, hl } of H_.values()) { const v = clamp(q(h), 0, 1), e = v * 34; if (hl.tagName === 'rect') { hl.setAttribute('x', p.x - p.w / 2 - 3 - e); hl.setAttribute('y', p.y - p.h / 2 - 3 - e); hl.setAttribute('width', p.w + 6 + e * 2); hl.setAttribute('height', p.h + 6 + e * 2); } else hl.setAttribute('r', R + e); hl.style.opacity = 1 - v * 0.75; } }
  const kare = (d, a, q) => { const j = P.get(d + '.jog'); if (!j) return; j.don.setAttribute('transform', `rotate(${a.toFixed(1)} ${j.x} ${j.y})`); if (deg(d + 'sur', Math.round(q * 1000))) j.sur.setAttribute('stroke-dasharray', `${(q * 100).toFixed(1)} 100`); };
  const plakYaz = (d, ad_, sn, on) => { const j = P.get(d + '.jog'); if (!j || !deg(d + 'py', ad_ + sn + on)) return; const mx = 17, s = (ad_ || '').split(/\s+/), L = ['', '']; let i = 0; for (const w of s) { if (L[i] && (L[i] + ' ' + w).length > mx) { if (i) { L[1] = L[1].slice(0, mx - 1) + '…'; break; } i++; } L[i] = L[i] ? L[i] + ' ' + w : w.length > mx + 2 ? w.slice(0, mx) + '…' : w; } j.y1.textContent = L[0]; j.y2.textContent = L[1]; j.y3.textContent = sn; j.g.classList.toggle('calan', !!on); };
  const vu = (d, v) => { const p = P.get(d + '.vu'); if (!p) return; const n = Math.round(clamp(v, 0, 1) * 9); if (deg(d + 'vu', n)) p.L.forEach((e, i) => e.classList.toggle('y', i < n)); };
  const kutu = id => { const p = P.get(id); if (!p) return null; const w = p.w ? p.w / 2 : p.t === 'x' ? 50 : p.t === 'f' ? 20 : p.r, h = p.t === 'x' ? 20 : p.h ? p.h / 2 : p.r; return { x: p.x, y: p.y, w: p.t === 'x' ? p.w / 2 + 10 : w, h, W: 1000, H: Yk }; };
  yazilar();
  return { ad: C.ad, genel: G, svg, P, H: Yk, bul, yazilar, deger, isik, vur, pedYaz, yeri, hedefler, halka, kare, plakYaz, vu, kutu, ekran(a, b) { const p = P.get('ekr'); if (p && deg('ekr', a + b)) { p.y1.textContent = a; p.y2.textContent = b; } }, not: id => NOT[kisalt(id)] || null, fx: d => C.fx ? `${d}.${C.fx}` : P.has('fx') ? 'fx' : null, fxAd: C.fxAd, filAd: C.filAd, pmod: C.pmod };
}
/* 0 derece yukarı, saat yönü artı */
function yay(x, y, r, a, b) { const n = t => { t = t * Math.PI / 180; return `${(x + Math.sin(t) * r).toFixed(1)} ${(y - Math.cos(t) * r).toFixed(1)}`; }; return `M${n(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${n(b)}`; }
return { kur, secCizim: ad => secCizim(ad).ad, ADLAR: ['DDJ-FLX4', 'DDJ-400', 'DDJ-SB3', 'XDJ-RX3'] };
};
