// ============================================================
//  VALORES DE MANEJO — este es el único archivo que hay que tocar
//  para cambiar cómo se siente el carro. Unidades: metros, segundos.
//  Después de cambiar algo, corre `npm test` para ver el efecto en el tiempo.
//  OJO: si cambias el manejo, los tiempos viejos de la tabla dejan de ser comparables.
// ============================================================
export const PASO = 1 / 60; // paso fijo de la simulación (60 Hz)

export const MANEJO = {
  // Motor y frenos
  velMax: 150 / 3.6,          // velocidad máxima en la pista (150 km/h)
  aceleracion: 6.2,           // empuje desde cero; con 6.2 hace 0-100 en ~5 s
  freno: 13,                  // desaceleración al frenar
  frenoMotor: 1.6,            // desaceleración al soltar el acelerador
  velReversa: 30 / 3.6,
  acelReversa: 5,

  // Dirección
  radioGiroMin: 6.5,          // radio de giro a baja velocidad
  sobregiro: 1.7,            // cuánto más gira el morro que la trayectoria (>1 = derrapa)
  respuestaGiro: 7,           // rapidez con la que el carro obedece al volante
  velVolante: 5.5,            // rapidez del volante al girar (teclas/botones)
  velVolanteCentro: 8,        // rapidez del volante al soltar
  reduccionAlta: 0.12,         // cuánta dirección se pierde a velocidad máxima (0-1)

  // Agarre (aceleración lateral máxima)
  agarre: 15.5,
  rigidezLateral: 7,          // qué tan rápido corrige el deslizamiento
  autoAlineacion: 0.95,        // endereza el carro solo cuando va cruzado
  empujeEnDerrape: 0.55,      // cuánta velocidad conserva al derrapar (0-1)

  // Freno de mano
  agarreFrenoMano: 0.42,       // fracción del agarre que queda
  giroFrenoMano: 2.3,        // multiplica el giro
  frenadoFrenoMano: 4.5,

  // Fuera de la pista
  velMaxFuera: 62 / 3.6,
  arrastreFuera: 9,           // frenado extra cuando vas más rápido que velMaxFuera
  agarreFuera: 0.72,
  aceleracionFuera: 0.75,

  // Aire y choques
  gravedad: 15,               // un poco más que la real: saltos cortos y claros
  giroEnAire: 0.25,
  rebote: 0.25,               // qué tanto rebota en un choque
  friccionChoque: 0.12,       // velocidad que pierde al rozar
  radioCarro: 1.05,
  anchoCarro: 0.95,           // media anchura contra las paredes del cañón
};

// Suspensión e inclinación: solo visual, no cambia los tiempos.
export const VISUAL = {
  balanceo: 0.0095, cabeceo: 0.007, rigidez: 130, amortiguacion: 13, vibracion: 0.012,
};

export const CAMARA = {
  distancia: 6.4, altura: 2.55, mirarAdelante: 5, mirarAltura: 1.1,
  suavidadGiro: 5.5, fovBase: 58, fovExtra: 24,
};

// Tiempo máximo aceptado (ms). El mínimo de cada mapa está en mapas.js. Deben coincidir con firestore.rules.
export const TIEMPO_MAX = 900000;
