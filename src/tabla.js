// Jugador y tabla de tiempos. Local siempre; global con Firebase cuando hay configuración.
import { firebaseConfig } from './firebase-config.js';
import { TIEMPO_MIN, TIEMPO_MAX } from './config.js';
const K = 'rally.jugador', KL = 'rally.tablaLocal', KN = 'rally.ultimoId';
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const conLimite = (p, ms = 9000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tiempo agotado')), ms))]);

export const limpiarNombre = n => [...String(n).normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').slice(0, 12).trim();
export const hayNube = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
export let jugador = leer(K, null); // {id, nombre, mejor, nube}
let fb = null, conectando = null;

const guardarJ = () => poner(K, jugador);
function guardarLocal() { const l = leer(KL, []).filter(f => f.id !== jugador.id); if (jugador.mejor) l.push({ id: jugador.id, nombre: jugador.nombre, mejor: jugador.mejor }); poner(KL, l.sort((a, b) => a.mejor - b.mejor).slice(0, 100)); }

async function conectar() {
  if (fb) return fb; if (!hayNube) return null;
  return conectando ??= (async () => {
    const [{ initializeApp }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore/lite')]);
    const app = initializeApp(firebaseConfig), auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] }), db = F.getFirestore(app);
    await auth.authStateReady(); const u = auth.currentUser ?? (await A.signInAnonymously(auth)).user;
    return fb = { F, db, uid: u.uid, yo: F.doc(db, 'jugadores', u.uid) };
  })().catch(e => { conectando = null; throw e; });
}

// Deja en la nube lo que haya en el dispositivo (alta, nombre y mejor tiempo).
let cola = Promise.resolve();
export function sincronizar() { const p = cola.then(subir); cola = p.catch(() => {}); return p; }
async function subir() {
  if (!hayNube || !jugador) return false;
  const { F, db, yo } = await conectar(); let d = (await F.getDoc(yo)).data();
  if (!d) {
    const cont = F.doc(db, 'meta', 'contador'), nombre = jugador.nombre;
    const id = await F.runTransaction(db, async t => { const c = await t.get(cont), n = (c.exists() ? c.data().ultimo : 0) + 1; c.exists() ? t.update(cont, { ultimo: n }) : t.set(cont, { ultimo: n }); t.set(yo, { id: n, nombre, creado: F.serverTimestamp() }); return n; });
    d = { id, nombre };
  }
  const cambio = {}; if (d.nombre !== jugador.nombre) cambio.nombre = jugador.nombre;
  if (jugador.mejor && jugador.mejor >= TIEMPO_MIN && (!d.mejor || jugador.mejor < d.mejor)) { cambio.mejor = jugador.mejor; cambio.fecha = F.serverTimestamp(); }
  if (Object.keys(cambio).length) await F.updateDoc(yo, cambio);
  if (jugador.id !== d.id) poner(KL, leer(KL, []).filter(f => f.id !== jugador.id));
  jugador.id = d.id; jugador.nube = true; if (d.mejor && (!jugador.mejor || d.mejor < jugador.mejor)) jugador.mejor = d.mejor; guardarJ(); guardarLocal(); return true;
}

export async function registrar(nombre) {
  nombre = limpiarNombre(nombre); if (!nombre) throw new Error('Escribe un nombre');
  if (jugador) jugador.nombre = nombre; else { const id = leer(KN, 0) + 1; poner(KN, id); jugador = { id, nombre, mejor: null, nube: false }; }
  guardarJ(); guardarLocal(); try { await conLimite(sincronizar()); } catch (e) { console.warn('Tabla global no disponible:', e.message); } return jugador;
}
// Guarda en el dispositivo al instante; la nube va aparte para no hacer esperar.
export function anotar(ms) {
  const antes = jugador.mejor; if (ms < TIEMPO_MIN || ms > TIEMPO_MAX) return { antes, record: false, valido: false };
  const record = !antes || ms < antes; if (record) { jugador.mejor = ms; guardarJ(); guardarLocal(); } return { antes, record, valido: true };
}
export async function tabla() {
  if (hayNube) try {
    return await conLimite((async () => {
      await sincronizar().catch(e => console.warn('Sin sincronizar:', e.message)); const { F, db } = await conectar(), col = F.collection(db, 'jugadores');
      const filas = (await F.getDocs(F.query(col, F.orderBy('mejor'), F.limit(20)))).docs.map(x => x.data()); let pos = null;
      if (jugador?.mejor) { const i = filas.findIndex(f => f.id === jugador.id); pos = i >= 0 ? i + 1 : (await F.getCount(F.query(col, F.where('mejor', '<', jugador.mejor)))).data().count + 1; }
      return { modo: 'global', filas, pos };
    })());
  } catch (e) { console.warn('Tabla global no disponible:', e.message); }
  const l = leer(KL, []), i = l.findIndex(f => f.id === jugador?.id); return { modo: hayNube ? 'sin conexión' : 'local', filas: l.slice(0, 20), pos: i >= 0 ? i + 1 : null };
}
