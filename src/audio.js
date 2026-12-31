// Sonido: loops grabados (ver CREDITOS.md) mezclados según RPM y acelerador.
// Si algún archivo no carga, se genera uno sintético para que nunca falte sonido.
const BASE = { 'motor-ralenti': 840, 'motor-medio': 2640, 'motor-alto': 4080, 'motor-limitador': 1, grava: 1, publico: 1, golpe: 1, metal: 1, blowoff: 1 };
const MARCHAS = [46, 74, 102, 130, 166]; // km/h al corte de cada marcha
const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

export class Sonido {
  constructor() { this.mudo = localStorage.getItem('rally.mudo') === '1'; this.rpm = 840; this.turbo = 0; this.marcha = 0; this.corte = 0; this.gasA = 0; this.listo = false; }
  // Debe llamarse desde un toque o clic (regla de los navegadores)
  async iniciar() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => {}); return; }
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); c.resume().catch(() => {}); try { navigator.audioSession.type = 'playback'; } catch {}
    this.maestro = c.createGain(); this.maestro.gain.value = this.mudo ? 0 : .9; const comp = c.createDynamicsCompressor(); this.maestro.connect(comp).connect(c.destination);
    const b = {}; await Promise.all(Object.keys(BASE).map(async n => { try { const r = await fetch(`${import.meta.env.BASE_URL}audio/${n}.wav`); if (!r.ok) throw 0; b[n] = await c.decodeAudioData(await r.arrayBuffer()); } catch { b[n] = this.sintetico(n); } })); this.b = b;
    this.filtro = c.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 900; this.gMotor = c.createGain(); this.gMotor.gain.value = 0; this.filtro.connect(this.gMotor).connect(this.maestro);
    const loop = (n, dest) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(dest); s.start(); return { s, g }; };
    this.L = { bajo: loop('motor-ralenti', this.filtro), medio: loop('motor-medio', this.filtro), alto: loop('motor-alto', this.filtro), corte: loop('motor-limitador', this.filtro) };
    const pa = c.createBiquadFilter(); pa.type = 'highpass'; pa.frequency.value = 700; pa.connect(this.maestro);
    this.L.grava = loop('grava', this.maestro); this.L.derrape = loop('grava', pa); this.L.publico = loop('publico', this.maestro); this.L.derrape.s.playbackRate.value = 1.35;
    // Sonido de charco/agua sintetizado con ruido filtrado pasa-banda
    this.b.agua = this.sintetico('agua'); const fa = c.createBiquadFilter(); fa.type = 'bandpass'; fa.frequency.value = 950; fa.Q.value = .65; fa.connect(this.maestro);
    this.L.agua = loop('agua', fa);
    // Silbido del turbo: sintetizado
    this.sil = c.createOscillator(); this.sil.type = 'triangle'; this.gSil = c.createGain(); this.gSil.gain.value = 0; this.sil.connect(this.gSil).connect(this.maestro); this.sil.start(); this.listo = true;
  }
  sintetico(n) {
    const c = this.c, motor = n.startsWith('motor'), sr = c.sampleRate, d = n === 'blowoff' || n === 'golpe' || n === 'metal' ? .5 : 2, B = c.createBuffer(1, sr * d, sr), x = B.getChannelData(0), hz = (BASE[n] > 1 ? BASE[n] : 3600) / 120, cic = Math.round(hz * d) / d; let a = 0;
    for (let i = 0; i < x.length; i++) { const t = i / sr, r = Math.random() * 2 - 1; if (motor) { const f = t * cic % 1; let v = 0; for (const [o, k] of [[0, 1], [.22, .7], [.5, .95], [.72, .65]]) { const u = (f - o + 1) % 1; v += k * Math.exp(-u * 14) * Math.sin(u * 40); } a += (v + r * .08 - a) * .35; x[i] = a * .7; } else if (d === .5) x[i] = r * Math.exp(-t * (n === 'blowoff' ? 7 : 14)) * .8; else { a += (r - a) * .4; x[i] = a * .4; } }
    return B;
  }
  silenciar(v) { this.mudo = v; localStorage.setItem('rally.mudo', v ? '1' : '0'); if (this.c) this.maestro.gain.setTargetAtTime(v ? 0 : .9, this.c.currentTime, .03); }
  tocar(n, vol = 1, tono = 1) { if (!this.listo) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.b[n]; s.playbackRate.value = tono; g.gain.value = vol; s.connect(g).connect(this.maestro); s.start(); }
  pitido(f, d = .16, v = .22) { if (!this.listo) return; const t = this.c.currentTime, o = this.c.createOscillator(), g = this.c.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.maestro); o.start(t); o.stop(t + d); }
  choque(f) { const v = lim(f / 14, .12, 1); this.tocar('golpe', v, .85 + Math.random() * .25); if (f > 5) this.tocar('metal', v * .5, .8 + Math.random() * .3); }
  splash(v) { if (!this.listo) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.b.agua; s.playbackRate.value = .9 + lim(v / 40) * .5; f.type = 'bandpass'; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(420, t + .42); f.Q.value = .7; g.gain.setValueAtTime(lim(v / 26, .18, .9), t); g.gain.exponentialRampToValueAtTime(.001, t + .45); s.connect(f).connect(g).connect(this.maestro); s.start(t); s.stop(t + .46); }
  // e: {v m/s, gas, derrape, aire, fuera, publico 0-1, carrera, espera}
  actualizar(e, dt) {
    const kmh = Math.abs(e.v) * 3.6; this.corte = Math.max(0, this.corte - dt);
    if (kmh > MARCHAS[this.marcha] * .97 && this.marcha < 4) { this.marcha++; this.corte = .17; if (this.turbo > .55) this.soltarTurbo(.35); }
    else if (this.marcha > 0 && kmh < MARCHAS[this.marcha - 1] * .72) this.marcha--;
    let obj = 900 + 5700 * lim(kmh / MARCHAS[this.marcha], 0, 1.04) * (this.marcha ? 1 : .95); if (this.marcha === 0) obj = Math.max(obj, 900 + e.gas * 2500 * (1 - kmh / 60));
    if (e.espera) obj = e.gas ? 5200 : 900; if (e.aire && e.gas) obj = Math.min(7000, obj + 900);
    const gas = this.corte > 0 ? 0 : e.gas; this.rpm += (obj - this.rpm) * Math.min(1, dt * (this.corte > 0 ? 14 : 9));
    if (this.gasA > .5 && e.gas < .5 && this.turbo > .4) this.soltarTurbo(.6); this.gasA = e.gas;
    this.turbo += ((gas ? lim((this.rpm - 2300) / 2600) : 0) - this.turbo) * Math.min(1, dt * (gas ? 1.9 : 7));
    if (!this.listo) return; const t = this.c.currentTime, p = (q, v, k = .04) => q.setTargetAtTime(v, t, k), R = this.rpm, L = this.L;
    const a = lim((R - 1100) / 1100), b = lim((R - 2900) / 1100), li = e.espera && e.gas && R > 4600 ? 1 : 0;
    p(L.bajo.g.gain, Math.cos(a * 1.571) * .9); p(L.medio.g.gain, Math.sin(a * 1.571) * Math.cos(b * 1.571) * .95 * (1 - li)); p(L.alto.g.gain, Math.sin(b * 1.571) * (1 - li)); p(L.corte.g.gain, li);
    p(L.bajo.s.playbackRate, R / 840); p(L.medio.s.playbackRate, R / 2640); p(L.alto.s.playbackRate, R / 4080);
    p(this.gMotor.gain, e.motor === false ? 0 : (.3 + .42 * gas) * (.75 + .25 * R / 6500)); p(this.filtro.frequency, 700 + R * .22 + gas * (1800 + R * .75), .06);
    p(this.sil.frequency, 2600 + this.turbo * 5200, .08); p(this.gSil.gain, this.turbo ** 2 * .012);
    const s = e.aire ? 0 : 1, ag = e.agua ?? 0, su = e.piso?.suelta ?? 0, as = e.piso?.aspera ?? 0, co = e.piso?.corruga ?? 0; p(L.grava.g.gain, s * (1 - .55 * ag) * lim(kmh / 120) * (e.fuera ? .75 : .42 + .26 * su + .16 * as + .3 * co)); p(L.grava.s.playbackRate, (.75 + kmh / 190) * (1 + .12 * su - .14 * as - .22 * co)); // la piedrita suena más aguda; lo áspero y el corrugado, más grave p(L.derrape.g.gain, s * e.derrape * lim(kmh / 45) * .85); p(L.agua.g.gain, s * ag * lim(kmh / 32) * .78); p(L.agua.s.playbackRate, .85 + lim(kmh / 120) * .55); p(L.publico.g.gain, e.publico * .3, .2);
  }
  soltarTurbo(v) { this.tocar('blowoff', v * (.4 + this.turbo * .6), .95 + Math.random() * .15); this.turbo *= .2; }
  suspender() { this.c?.suspend().catch(() => {}); } reanudar() { this.c?.resume().catch(() => {}); }
}
