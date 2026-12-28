/* Ağır işler: analiz, remix üretimi, MP3 kodlama. dsp.js ve lame.js bu metnin önüne eklenir. */
let enc = null;
const chunks16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const v = f[i] < -1 ? -1 : f[i] > 1 ? 1 : f[i]; o[i] = v < 0 ? v * 32768 : v * 32767; } return o; };
onmessage = ({ data: m }) => {
  const prog = p => postMessage({ id: m.id, progress: p });
  try {
    if (m.type === 'analyze') { const an = DSP.analyze(m.L, m.R, prog); postMessage({ id: m.id, ok: an }); }
    else if (m.type === 'render') { const o = DSP.render(m.L, m.R, m.an, m.plan, prog); postMessage({ id: m.id, ok: o }, [o.L.buffer, o.R.buffer, o.lo.buffer, o.hi.buffer]); }
    else if (m.type === 'birles') { const o = BIRLES.kur(m, prog); postMessage({ id: m.id, ok: o }, [o.mL.buffer, o.mR.buffer, o.sL.buffer, o.sR.buffer]); }
    else if (m.type === 'karistir') { const o = BIRLES.karistir(m); postMessage({ id: m.id, ok: o }, [o.L.buffer, o.R.buffer]); }
    else if (m.type === 'mp3start') { enc = new lamejs.Mp3Encoder(2, 44100, m.kbps || 192); postMessage({ id: m.id, ok: true }); }
    else if (m.type === 'mp3') { const l = chunks16(m.L), r = chunks16(m.R), out = []; for (let i = 0; i < l.length; i += 1152 * 20) { const b = enc.encodeBuffer(l.subarray(i, i + 1152 * 20), r.subarray(i, i + 1152 * 20)); if (b.length) out.push(new Uint8Array(b)); } postMessage({ id: m.id, ok: new Blob(out) }); }
    else if (m.type === 'mp3end') { const b = enc.flush(); enc = null; postMessage({ id: m.id, ok: new Blob([new Uint8Array(b)]) }); }
  } catch (e) { postMessage({ id: m.id, err: String(e && e.message || e) }); }
};
