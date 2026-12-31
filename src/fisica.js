// Física arcade con paso fijo. No usa Three.js: el mismo código corre en el juego y en las pruebas.
import { PASO, MANEJO as M } from './config.js';
import { alturaSuelo, consultar, enPista, altoLado, enCharco, piso, MAPA, PUNTOS, PIE, BERMA, CHECKPOINTS, INICIO } from './pista.js';

const lim = (v, a, b) => v < a ? a : v > b ? b : v;
const hacia = (v, o, p) => v < o ? Math.min(o, v + p) : Math.max(o, v - p);

export class Carro {
  constructor(obstaculos = []) { // obstáculos: {x, z, r}
    this.malla = new Map();
    for (const o of obstaculos) { const c = this.celda(o.x, o.z); (this.malla.get(c) || this.malla.set(c, []).get(c)).push(o); }
    this.reiniciar();
  }
  celda(x, z) { return Math.floor(x / 8) * 4096 + Math.floor(z / 8); }
  reiniciar() { this.sig = 0; this.pasos = 0; this.tiempo = 0; this.final = null; this.colocar(INICIO - 2.4); }
  colocar(s) {
    const p = enPista(s); Object.assign(this, { x: p.x, z: p.z, h: p.h, vx: 0, vz: 0, vy: 0, giro: 0, volante: 0, aire: false, tAire: 0, f: 0, r: 0, ax: 0, ay: 0, derrape: 0, golpe: 0, caida: 0, fuera: false, perdido: false, barranco: false, cae: 0, acel: 0, agua: 0, salpicar: 0, piso: piso(s, 0) });
    this.y = this.suelo = alturaSuelo(p.x, p.z); this.q = consultar(p.x, p.z); this.q = consultar(p.x, p.z, Math.round(s));
  }
  alCheckpoint() { this.colocar(this.sig ? CHECKPOINTS[this.sig - 1] : INICIO - 2.4); }

  // e = {giro: -1..1 (izquierda +), gas: 0..1, freno: 0..1, mano: bool}
  paso(e) {
    const dt = PASO, ant = { x: this.x, z: this.z, s: this.q.s };
    this.golpe = 0; this.caida = 0; this.evento = null;
    this.volante = hacia(this.volante, e.giro, dt * (Math.abs(e.giro) < Math.abs(this.volante) || e.giro * this.volante < 0 ? M.velVolanteCentro : M.velVolante));
    let sn = Math.sin(this.h), cs = Math.cos(this.h);
    let f = this.vx * sn + this.vz * cs, r = -this.vx * cs + this.vz * sn; // adelante y derecha
    const v = Math.hypot(f, r), fuera = this.fuera = Math.abs(this.q.d) > BERMA || this.q.dist > BERMA + 1;
    const agua = this.agua = this.aire ? 0 : enCharco(this.q.s, this.q.d);
    const pi = this.piso = piso(this.q.s, this.q.d), ag = fuera ? Math.min(1, piso(this.q.s, 0).agarre + .15) : pi.agarre; // agarre del piso (1 en los mapas sin secciones); fuera del camino nunca agarra más que en la orilla
    const f0 = f; this.acel = e.gas;

    if (!this.aire) {
      const vm = M.velMax, ac = M.aceleracion * (fuera ? M.aceleracionFuera : 1);
      // Al ir cruzado, el empuje sigue la trayectoria: el derrape no mata la velocidad.
      if (e.gas > 0) f += e.gas * (f < 0 ? M.freno : ac * Math.max(0, 1 - (v / vm) ** 3)) * dt;
      else if (!e.freno) f = hacia(f, 0, M.frenoMotor * dt);
      if (e.freno > 0) f = f > 0.3 ? Math.max(0, f - e.freno * M.freno * (fuera ? 0.75 : 1) * ag * dt) : Math.max(-M.velReversa, f - e.freno * M.acelReversa * dt);
      if (e.mano) f = hacia(f, 0, M.frenadoFrenoMano * dt);
      if (fuera && v > M.velMaxFuera) f = hacia(f, 0, M.arrastreFuera * Math.min(1, (v - M.velMaxFuera) / 4) * dt);
      if (agua > 0 && v > 3) f = hacia(f, 0, agua * (1.8 + 0.011 * v * v) * dt); // resistencia hidrodinámica en charcos
      // Cuestas
      const d = 1.3, pend = (alturaSuelo(this.x + sn * d, this.z + cs * d) - alturaSuelo(this.x - sn * d, this.z - cs * d)) / (2 * d);
      if (v > 0.6 || Math.abs(pend) > 0.25) f -= 5 * lim(pend, -0.5, 0.5) * dt;

      // Agarre lateral con saturación
      const g = M.agarre * (fuera ? M.agarreFuera : 1) * (e.mano ? M.agarreFrenoMano : 1) * (1 - 0.18 * agua) * ag;
      const dr = lim(r * M.rigidezLateral, -g, g) * dt, r1 = r - dr;
      if (e.gas > 0 && f > 6 && !e.mano) { const e0 = f * f + r * r, e1 = f * f + r1 * r1; f = Math.sqrt(f * f + (e0 - e1) * M.empujeEnDerrape); }
      r = r1;

      // Giro: morro que rota un poco más de lo que el agarre permite = derrape controlable
      const va = Math.max(Math.abs(f), 0.01), alta = 1 - M.reduccionAlta * lim(v / vm, 0, 1);
      let wm = Math.min(va / M.radioGiroMin, M.sobregiro * M.agarre * (fuera ? M.agarreFuera : 1) * ag / Math.max(v, 1)) * alta;
      if (e.mano && v > 5) wm *= M.giroFrenoMano;
      const beta = v > 3 && f > 0 ? Math.atan2(r, f) : 0;               // + = el carro resbala a la derecha
      let w = this.volante * wm * Math.sign(f || 1) - beta * M.autoAlineacion * (e.mano ? 0.35 : 1);
      if (Math.abs(beta) > 0.75) w -= beta * 2;                             // evita trompos involuntarios
      this.giro += (w - this.giro) * Math.min(1, M.respuestaGiro * dt);
      this.derrape = lim((Math.abs(r) - 1.2) / 6, 0, 1);
    } else {
      this.giro += (this.volante * M.giroEnAire - this.giro) * dt; this.derrape = 0;
    }
    this.f = f; this.r = r; this.ax = (f - f0) / dt; this.ay = f * this.giro; this.salpicar = agua * Math.min(1, v / 22);
    this.vx = f * sn - r * cs; this.vz = f * cs + r * sn;
    this.h += this.giro * dt; this.x += this.vx * dt; this.z += this.vz * dt;
    this.chocar();

    // Vertical
    const y = alturaSuelo(this.x, this.z), vs = (y - this.suelo) / dt, vb = this.vy - M.gravedad * dt; this.suelo = y;
    if (this.aire) {
      this.vy = vb; this.y += vb * dt; this.tAire += dt;
      if (this.y <= y) { this.caida = Math.max(0, vs - vb); this.aire = false; this.y = y; this.vy = vs; }
    } else if (vb > vs + 1.4 && (v > 8 || vs < -5)) { this.aire = true; this.tAire = 0; this.vy = Math.min(vb, 7); this.y += this.vy * dt; }
    else { this.y = y; this.vy = lim(vs, -8, 8); }

    // Avance
    this.q = consultar(this.x, this.z, this.q.i);
    if (this.q.dist > 16) { const g = consultar(this.x, this.z); if (g.dist < 9 && Math.abs(g.i - this.q.i) < 60) this.q = g; }
    if (MAPA.lados && (this.cae || (altoLado(this.q.s, this.q.d) < -4 && Math.abs(this.q.d) > 5 && this.y < PUNTOS[this.q.i].y - 1.2))) this.cae += dt; // ya no hay regreso
    this.barranco = this.cae > 0.95;
    this.perdido = this.q.dist > 60 || this.barranco;
    if (this.final === null) {
      const meta = CHECKPOINTS[this.sig];
      if (this.q.s >= meta && ant.s < meta && Math.abs(this.q.d) < BERMA + 2.5) {
        const fr = (meta - ant.s) / (this.q.s - ant.s);
        this.sig++; this.evento = { tipo: 'cp', n: this.sig, ms: Math.round((this.pasos + fr) * dt * 1000) };
        if (this.sig === CHECKPOINTS.length) { this.final = this.evento.ms; this.evento.tipo = 'meta'; }
      } else if (this.q.s > meta + 12) this.evento = { tipo: 'salto' };       // se saltó un checkpoint
    }
    this.pasos++; this.tiempo = this.final ?? Math.round(this.pasos * dt * 1000);
  }
  // Paredes del cañón: un límite continuo a cada lado del camino, sin piezas sueltas donde atorarse
  paredes() {
    for (const m of [0.95, -0.95]) {
      const q = consultar(this.x + Math.sin(this.h) * m, this.z + Math.cos(this.h) * m, this.q.i), H = altoLado(q.s, q.d), mete = Math.abs(q.d) - (PIE - M.anchoCarro);
      if (mete <= 0 || H < 1.2 || q.dist > 7 || this.y > PUNTOS[q.i].y + H) continue;
      const h = PUNTOS[q.i].h, l = Math.sign(q.d), nx = l * Math.cos(h), nz = -l * Math.sin(h), vn = this.vx * nx + this.vz * nz, p = Math.min(mete, .25);
      this.x += nx * p; this.z += nz * p; if (vn >= 0) continue;
      const f = 1 - Math.min(M.friccionChoque, -vn * .03); this.vx = (this.vx - nx * vn * (1 + M.rebote)) * f; this.vz = (this.vz - nz * vn * (1 + M.rebote)) * f;
      const lado = Math.sign(Math.sin(this.h) * nz - Math.cos(this.h) * nx) || 1; this.giro += -lado * m * Math.min(1.6, -vn * .12); this.golpe = Math.max(this.golpe, -vn);
    }
  }
  chocar() {
    if (MAPA.lados) this.paredes();
    if (this.cae && this.q.dist < 14) { // la ladera no deja volver a subir
      const h = PUNTOS[this.q.i].h, l = Math.sign(this.q.d), nx = -l * Math.cos(h), nz = l * Math.sin(h), vn = this.vx * nx + this.vz * nz; if (vn < 1.5) { this.vx += nx * (1.5 - vn); this.vz += nz * (1.5 - vn); }
    }
    if (this.y - this.suelo > 1.5) return;
    const cx = Math.floor(this.x / 8), cz = Math.floor(this.z / 8);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = this.malla.get((cx + i) * 4096 + cz + j); if (!l) continue;
      for (const o of l) for (const m of [0.95, -0.95]) { // dos círculos: frente y cola
        const px = this.x + Math.sin(this.h) * m, pz = this.z + Math.cos(this.h) * m, dx = px - o.x, dz = pz - o.z, R = o.r + M.radioCarro, d2 = dx * dx + dz * dz;
        if (d2 >= R * R || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, vn = this.vx * nx + this.vz * nz;
        this.x += nx * (R - d + 0.01); this.z += nz * (R - d + 0.01);
        if (vn < 0) {
          this.vx = (this.vx - nx * vn * (1 + M.rebote)); this.vz = (this.vz - nz * vn * (1 + M.rebote));
          this.vx *= 1 - M.friccionChoque; this.vz *= 1 - M.friccionChoque;
          // Gira el morro para deslizarse por el obstáculo en vez de quedarse clavado
          const lado = Math.sign(Math.sin(this.h) * nz - Math.cos(this.h) * nx) || 1;
          this.giro += -lado * m * Math.min(1.6, -vn * 0.12); this.golpe = Math.max(this.golpe, -vn);
        }
      }
    }
  }
}
