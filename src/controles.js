// Teclado y botones táctiles con multitouch.
// Botones en pantalla solo en teléfonos y tabletas. Una PC con pantalla táctil se maneja con teclado.
const ua = navigator.userAgent, dedos = navigator.maxTouchPoints > 0, grueso = matchMedia('(pointer: coarse)').matches;
export const TACTIL = new URLSearchParams(location.search).has('tactil') || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || !!navigator.userAgentData?.mobile
  || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)                       // iPad se anuncia como Mac
  || (/Linux/.test(ua) && !/CrOS/.test(ua) && dedos && grueso);                    // Android con "sitio de escritorio"
const TECLAS = { ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'freno', KeyS: 'freno', ShiftLeft: 'mano', ShiftRight: 'mano', Space: 'mano' };
export class Controles {
  constructor(panel, alReiniciar, alPausar, alSilenciar) {
    this.t = {}; this.b = {}; this.activo = false; this.dedos = new Map(); this.panel = panel; this.alReiniciar = alReiniciar;
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Escape' || e.code === 'KeyP') return alPausar();
      if (e.code === 'KeyM' && !e.repeat) return alSilenciar();
      if (!this.activo) return; const k = TECLAS[e.code]; if (k) { this.t[k] = true; e.preventDefault(); } else if (e.code === 'KeyR' && !e.repeat) alReiniciar();
    });
    addEventListener('keyup', e => { const k = TECLAS[e.code]; if (k) this.t[k] = false; });
    addEventListener('blur', () => this.soltar());
    this.botones = [...panel.querySelectorAll('[data-b]')];
    // Cada dedo se sigue por separado: se puede deslizar de un botón a otro sin levantar.
    const cual = (x, y, prev) => { let m = null, md = 1e9; for (const b of this.botones) { const r = b.getBoundingClientRect(), h = 14, dx = Math.max(r.left - h - x, 0, x - r.right - h), dy = Math.max(r.top - h - y, 0, y - r.bottom - h); if (dx || dy) continue; const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2); if (d < md) { md = d; m = b.dataset.b; } } return m ?? (prev && prev !== 'reiniciar' ? prev : null); };
    const poner = () => { this.b = {}; for (const b of this.dedos.values()) if (b) this.b[b] = true; for (const b of this.botones) b.classList.toggle('on', !!this.b[b.dataset.b]); };
    panel.addEventListener('pointerdown', e => { e.preventDefault(); const b = cual(e.clientX, e.clientY); if (!b) return; try { panel.setPointerCapture(e.pointerId); } catch {} this.dedos.set(e.pointerId, b); poner(); if (b === 'reiniciar') alReiniciar(); });
    panel.addEventListener('pointermove', e => { if (!this.dedos.has(e.pointerId)) return; const p = this.dedos.get(e.pointerId); if (p === 'reiniciar') return; const b = cual(e.clientX, e.clientY, p); if (b !== p && b !== 'reiniciar') { this.dedos.set(e.pointerId, b); poner(); } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) panel.addEventListener(n, e => { this.dedos.delete(e.pointerId); poner(); });
    for (const n of ['touchstart', 'touchmove']) panel.addEventListener(n, e => e.preventDefault(), { passive: false });
    addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault());
    this.poner = poner;
  }
  soltar() { this.t = {}; this.dedos.clear(); this.poner(); }
  leer() { const a = k => this.t[k] || this.b[k] ? 1 : 0; return { giro: a('izq') - a('der'), gas: a('gas'), freno: a('freno'), mano: !!a('mano') }; }
}
