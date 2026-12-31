// Piloto automático para pruebas. nivel 1 = casi perfecto; 0.8 = jugador normal.
import { MANEJO as M } from '../src/config.js';
import { enPista, piso, PUNTOS } from '../src/pista.js';
export function pilotar(c, nivel = 1) {
  const v = Math.hypot(c.vx, c.vz), s = c.q.s;
  const p = enPista(Math.min(PUNTOS.length - 2, s + 5 + v * 0.42)), dx = p.x - c.x, dz = p.z - c.z;
  const rumbo = v > 4 ? Math.atan2(c.vx, c.vz) * 0.5 + 0.5 * (Math.atan2(c.vx, c.vz) + Math.atan2(Math.sin(c.h - Math.atan2(c.vx, c.vz)), Math.cos(c.h - Math.atan2(c.vx, c.vz)))) : c.h;
  let e = Math.atan2(dx, dz) - rumbo; e = Math.atan2(Math.sin(e), Math.cos(e));
  let obj = 99;
  for (let u = 0; u < 90; u += 3) { const q = PUNTOS[Math.min(PUNTOS.length - 1, Math.floor(s + u))], vc = Math.sqrt(M.agarre * 0.92 * nivel * piso(s + u, 0).agarre / Math.max(1e-4, Math.abs(q.k))); obj = Math.min(obj, Math.sqrt(vc * vc + 2 * 9 * nivel * u)); }
  return { giro: Math.abs(e) < 0.02 ? 0 : Math.max(-1, Math.min(1, e * 4)), gas: v < obj ? 1 : 0, freno: v > obj + 1.5 ? 1 : 0, mano: false };
}
