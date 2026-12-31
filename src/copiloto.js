// Notas de ruta: avisa la próxima curva con flecha, número (1 = muy cerrada, 6 = casi recta) y voz.
import { MAPA, CURVAS, SALTOS, CHARCOS, tipoPiso } from './pista.js';
const GIRO = [0, 165, 120, 88, 62, 40, 22], NUM = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];
function flecha(n) { // la flecha se dobla más cuanto más cerrada es la curva
  if (n.tipo === 'salto') return '<svg viewBox="0 0 48 48"><path d="M5 37h11q9-1 15-12v12h12M20 17q9-9 19-4m0 0-7-5m7 5-7 4"/></svg>';
  if (n.tipo === 'agua') return '<svg viewBox="0 0 48 48"><path d="M6 19q6-7 12 0t12 0t12 0M6 31q6-7 12 0t12 0t12 0"/></svg>';
  const g = GIRO[n.tipo] * Math.PI / 180, R = n.tipo < 3 ? 9 : 13, p = [[0, 0], [0, -13]]; let x = 0, y = -13;
  for (let i = 0; i < 12; i++) { const a = g * (i + .5) / 12, l = R * g / 12; x += Math.sin(a) * l; y -= Math.cos(a) * l; p.push([x, y]); }
  x += Math.sin(g) * 8; y -= Math.cos(g) * 8; p.push([x, y]);
  const pta = [2.5, -2.5].map(d => [x + Math.sin(g + d) * 9, y - Math.cos(g + d) * 9]), todo = [...p, ...pta], xs = todo.map(q => q[0]), ys = todo.map(q => q[1]);
  const ox = 24 - (Math.min(...xs) + Math.max(...xs)) / 2, oy = 24 - (Math.min(...ys) + Math.max(...ys)) / 2, t = q => `${(q[0] + ox).toFixed(1)} ${(q[1] + oy).toFixed(1)}`;
  return `<svg viewBox="0 0 48 48"${n.dir === 'izq' ? ' style="transform:scaleX(-1)"' : ''}><path d="M${p.map(t).join('L')}M${t(pta[0])}L${t([x, y])}L${t(pta[1])}"/></svg>`;
}
export class Copiloto {
  constructor(caja, sonido) {
    this.caja = caja; this.sonido = sonido; this.notas = []; this.actual = -1;
    const elegir = () => { const v = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang)); this.voz = v.find(v => /MX|US|419/i.test(v.lang) && v.localService) ?? v.find(v => /MX|US|419/i.test(v.lang)) ?? v.find(v => v.localService) ?? v[0]; };
    if (this.habla = 'speechSynthesis' in window) { elegir(); speechSynthesis.addEventListener?.('voiceschanged', elegir); }
  }
  preparar() { // al cargar un mapa o empezar una carrera
    const saltos = SALTOS.filter(r => r.rampa >= .8).map(r => ({ tipo: 'salto', desde: r.s - 6, hasta: r.s + 4 }));
    const aguas = CHARCOS.map(c => ({ tipo: 'agua', desde: c.desde - 4, hasta: c.hasta }));
    this.notas = MAPA.copiloto ? [...CURVAS, ...saltos, ...aguas].sort((a, b) => a.desde - b.desde) : [];
    let antes = 'firme'; // el piso se avisa solo cuando cambia
    this.notas = this.notas.map(n => { if (n.tipo === 'salto' || n.tipo === 'agua') return n; const k = tipoPiso(n.desde + 5), r = k === antes ? n : { ...n, piso: { suelta: 'suelto', aspera: 'áspero', firme: 'firme' }[k] }; antes = k; return r; }); this.reubicar(0);
  }
  reubicar(s) { this.callar(); this.actual = -1; this.dicha = this.notas.findIndex(n => n.hasta > s) - 1; if (this.dicha < -1) this.dicha = this.notas.length - 1; this.caja.hidden = true; }
  callar() { if (this.habla) speechSynthesis.cancel(); }
  // Los navegadores solo dejan hablar después de un toque: se activa al presionar Correr
  despertar() { if (!this.habla || this.despierto) return; this.despierto = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
  decir(n) {
    if (this.sonido.mudo) return; if (!this.habla || !this.voz) { this.sonido.pitido(n.dir === 'izq' ? 620 : 830, .12, .12); return; }
    if (speechSynthesis.pending) speechSynthesis.cancel(); // si va atrasado, mejor la nota que sigue
    const texto = n.tipo === 'salto' ? 'Salto' : n.tipo === 'agua' ? 'Agua' : `${n.dir === 'izq' ? 'Izquierda' : 'Derecha'} ${NUM[n.tipo]}${n.piso ? ', ' + n.piso : ''}`;
    const u = new SpeechSynthesisUtterance(texto); u.voice = this.voz; u.lang = this.voz.lang; u.rate = 1.3; speechSynthesis.speak(u);
  }
  actualizar(s, v) {
    if (!this.notas.length) return; const N = this.notas, aviso = 32 + Math.max(0, v) * 2.6; // más anticipación cuanto más rápido
    while (N[this.dicha + 1] && N[this.dicha + 1].desde - s < aviso && (this.dicha < 0 || N[this.dicha].desde - s < 26)) this.decir(N[++this.dicha]);
    const i = N.findIndex(n => n.hasta - 8 > s), k = i >= 0 && i <= this.dicha ? i : -1;
    if (k !== this.actual) {
      this.actual = k; this.caja.hidden = k < 0; if (k >= 0) { const n = N[k], g = N[k + 1], cerca = g && g.desde - n.hasta < 45, num = x => x.tipo === 'salto' || x.tipo === 'agua' ? '' : x.tipo;
        this.caja.className = n.tipo === 'salto' ? 'n3' : n.tipo === 'agua' ? 'nagua' : `n${n.tipo}`; this.caja.innerHTML = `<div>${flecha(n)}<b>${num(n)}</b>${n.piso ? `<em>${n.piso}</em>` : ''}</div>${cerca ? `<small>${flecha(g)}<b>${num(g)}</b></small>` : ''}<i></i>`; this.barra = this.caja.lastElementChild; }
    }
    if (k >= 0) this.barra.style.transform = `scaleX(${Math.max(0, Math.min(1, (N[k].desde - s) / 100))})`;
  }
}
