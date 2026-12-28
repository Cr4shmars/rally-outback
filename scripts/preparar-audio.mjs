// Convierte las grabaciones originales (ver CREDITOS.md) en loops sin cortes.
// Uso: npm i --no-save mpg123-decoder && node scripts/preparar-audio.mjs <carpeta con ID.mp3>
import fs from 'node:fs';
import { MPEGDecoder } from 'mpg123-decoder';
const dir = process.argv[2], salida = 'public/audio';

async function leer(id) {
  const d = new MPEGDecoder(); await d.ready;
  const r = d.decode(fs.readFileSync(`${dir}/${id}.mp3`)); d.free();
  return { x: r.channelData[0], sr: r.sampleRate };
}
const lin = (x, p) => { const i = Math.floor(p), f = p - i; return (x[i] || 0) * (1 - f) + (x[i + 1] || 0) * f; };

// Periodo del ciclo del motor (4 explosiones) siguiendo la continuidad en el tiempo.
function seguirTono(x, sr, a, b, f0) {
  const paso = 0.02, pts = []; let f = f0;
  for (let t = a; t <= b; t += paso) {
    const o = Math.floor(t * sr), W = Math.floor(sr * 0.09); let mejor = -1, bl = sr / f;
    const l0 = Math.floor(sr / (f * (pts.length ? 1.05 : 1.12))), l1 = Math.ceil(sr / (f / (pts.length ? 1.05 : 1.12)));
    for (let l = l0; l <= l1; l++) {
      let c = 0, e = 0, g = 0;
      for (let i = 0; i < W; i += 2) { const p = x[o + i], q = x[o + i + l]; c += p * q; e += p * p; g += q * q; }
      c /= Math.sqrt(e * g) + 1e-9; if (c > mejor) { mejor = c; bl = l; }
    }
    f = sr / bl; pts.push([t, f, mejor]);
  }
  return pts.map((p, i) => [p[0], pts.slice(Math.max(0, i - 2), i + 3).reduce((s, q) => s + q[1], 0) / pts.slice(Math.max(0, i - 2), i + 3).length, p[2]]);
}
// Reproduce el tramo a velocidad variable para que el tono quede constante.
function aplanar(x, sr, pts, destino, srOut) {
  const out = []; let t = pts[0][0]; const fin = pts.at(-1)[0];
  while (t < fin) {
    const k = Math.min(pts.length - 2, Math.floor((t - pts[0][0]) / 0.02)), u = (t - pts[k][0]) / 0.02;
    const f = pts[k][1] * (1 - u) + pts[k + 1][1] * u;
    out.push(lin(x, t * sr)); t += destino / f / srOut;
  }
  return Float32Array.from(out);
}
function nivelar(x, sr) { // volumen parejo a lo largo del tramo
  const w = Math.floor(sr * 0.12), e = new Float32Array(x.length); let s = 0;
  for (let i = 0; i < x.length + w; i++) { if (i < x.length) s += x[i] ** 2; if (i >= 2 * w) s -= x[i - 2 * w] ** 2; const c = i - w; if (c >= 0) e[c] = Math.sqrt(Math.max(s, 0) / Math.min(2 * w, i + 1, x.length - c + w)); }
  return x.map((v, i) => v / (e[i] + 1e-5));
}
// Loop: el final se funde con lo que hay antes del inicio; "periodo" alinea la fase del motor.
function loop(x, n, cruce, igualPotencia) {
  const y = x.slice(cruce, cruce + n);
  for (let i = 0; i < cruce; i++) {
    const u = i / cruce, a = igualPotencia ? Math.cos(u * Math.PI / 2) : 1 - u, b = igualPotencia ? Math.sin(u * Math.PI / 2) : u;
    y[n - cruce + i] = x[n + i] * a + x[i] * b;
  }
  return y;
}
function mejorLoop(x, sr, ciclo, cruce) { // busca el largo (múltiplo del ciclo) que mejor empalma
  let mejor = -2, n = 0; const max = x.length - cruce - 2;
  for (let L = Math.floor(max * 0.5); L < max; L++) {
    const fase = (L * ciclo / sr) % 1; if (Math.min(fase, 1 - fase) > 0.06) continue;
    let c = 0, e = 0, g = 0; for (let i = 0; i < cruce; i += 2) { c += x[i] * x[L + i]; e += x[i] ** 2; g += x[L + i] ** 2; }
    c /= Math.sqrt(e * g) + 1e-9; if (c > mejor) { mejor = c; n = L; }
  }
  return [n, mejor];
}
function wav(nombre, x, sr, pico = 0.85) {
  let m = 0; for (const v of x) m = Math.max(m, Math.abs(v));
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(x[i] / m * pico * 32767), 44 + i * 2);
  fs.writeFileSync(`${salida}/${nombre}.wav`, b); console.log(`  ${nombre}.wav ${(x.length / sr).toFixed(2)} s ${(b.length / 1024).toFixed(0)} KB`);
}
function motor(nombre, src, a, b, f0, destino) {
  const srO = 32000, pts = seguirTono(src.x, src.sr, a, b, f0);
  const y = nivelar(aplanar(src.x, src.sr, pts, destino, srO), srO), cruce = Math.floor(srO * 0.12);
  const [n, corr] = mejorLoop(y, srO, destino, cruce);
  console.log(nombre, 'ciclo Hz', pts.filter((_, i) => i % 8 === 0).map(p => `${p[1].toFixed(1)}(${p[2].toFixed(2)})`).join(' '), '| empalme', corr.toFixed(2));
  wav(nombre, loop(y, n, cruce, corr < 0.5), srO);
}
const [impreza, wrx, grava, golpe, metal, aire, gente] = await Promise.all([369797, 273334, 251662, 332058, 726486, 416080, 264377].map(leer));
motor('motor-ralenti', impreza, 7.0, 10.0, 14, 14);          // aquí el ciclo seguido es 1 vuelta: 840 rpm
motor('motor-medio', wrx, 16.7, 18.3, 31, 22);             // 2640 rpm
motor('motor-alto', wrx, 25.05, 26.8, 37.5, 34);          // 4080 rpm
const corte = (s, a, d) => s.x.slice(Math.floor(a * s.sr), Math.floor((a + d) * s.sr));
{ const s = corte(impreza, 21.6, 3), c = Math.floor(impreza.sr * 0.15); wav('motor-limitador', loop(s, s.length - c - 1, c, true), impreza.sr); }
{ const s = corte(grava, 6, 3.5), c = Math.floor(grava.sr * 0.4); wav('grava', loop(s, s.length - c - 1, c, true), grava.sr); }
{ const s = corte(gente, 1.2, 6), c = Math.floor(gente.sr * 0.8); wav('publico', loop(s, s.length - c - 1, c, true).filter((_, i) => i % 2 === 0), gente.sr / 2, 0.7); }
wav('golpe', golpe.x, golpe.sr);
{ const s = corte(metal, 0, 0.9); wav('metal', s.map((v, i) => v * Math.min(1, (s.length - i) / 9000)), metal.sr); }
{ const s = corte(aire, 0, 0.55); wav('blowoff', s.map((v, i) => v * Math.min(1, i / 500) * (1 - i / s.length) ** 1.5), aire.sr); }
