/* Ağır işler: analiz, remix üretimi, MP3 kodlama. dsp.js ve lame.js bu metnin önüne eklenir. */
let enc = null, son = {};
const chunks16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const v = f[i] < -1 ? -1 : f[i] > 1 ? 1 : f[i]; o[i] = v < 0 ? v * 32768 : v * 32767; } return o; };
onmessage = ({ data: m }) => {
  const prog = p => postMessage({ id: m.id, progress: p });
  try {
    if (m.type === 'analyze') { const an = DSP.analyze(m.L, m.R, prog); an.nk = DSP.yapi(m.L, m.R, an); postMessage({ id: m.id, ok: an }); }
    else if (m.type === 'yapi') postMessage({ id: m.id, ok: DSP.yapi(m.L, m.R, m.an) });
    else if (m.type === 'render') { const o = DSP.render(m.L, m.R, m.an, m.plan, prog); postMessage({ id: m.id, ok: o }, [o.L.buffer, o.R.buffer, o.lo.buffer, o.hi.buffer]); }
    else if (m.type === 'birles') { const o = BIRLES.kur(m, prog); postMessage({ id: m.id, ok: o }, [o.mL.buffer, o.mR.buffer, o.sL.buffer, o.sR.buffer]); }
    else if (m.type === 'karistir') { const o = BIRLES.karistir(m); postMessage({ id: m.id, ok: o }, [o.L.buffer, o.R.buffer]); }
    else if (m.type === 'parca') { (async () => { try { const ac = async k => !k.k ? k.z : new Uint8Array(await new Response(new Blob([k.z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); if (son.m !== m.ad) son = { m: m.ad, p: await Promise.all(m.maske.p.map(ac)) }; const z = DSP.parca(m.L, m.R, { T: m.maske.T, p: son.p }, m.s, m.yol, m.tek); if (m.bitti) son = {}; postMessage({ id: m.id, ok: z }, z.map(x => x.buffer)); } catch (e) { son = {}; postMessage({ id: m.id, err: String(e && e.message || e) }); } })(); }
    else if (m.type === 'mp3start') { enc = new lamejs.Mp3Encoder(2, 44100, m.kbps || 192); postMessage({ id: m.id, ok: true }); }
    else if (m.type === 'mp3') { const l = chunks16(m.L), r = chunks16(m.R), out = []; for (let i = 0; i < l.length; i += 1152 * 20) { const b = enc.encodeBuffer(l.subarray(i, i + 1152 * 20), r.subarray(i, i + 1152 * 20)); if (b.length) out.push(new Uint8Array(b)); } postMessage({ id: m.id, ok: new Blob(out) }); }
    else if (m.type === 'mp3end') { const b = enc.flush(); enc = null; postMessage({ id: m.id, ok: new Blob([new Uint8Array(b)]) }); }
  } catch (e) { postMessage({ id: m.id, err: String(e && e.message || e) }); }
};
