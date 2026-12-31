# Rally Outback

Rally arcade 3D en el navegador, contra el reloj, con tres mapas: **Outback** (1.4 km, camino ancho, para practicar), **Los Barrancos** (1.8 km, angosto, entre paredes y precipicios, con copiloto que canta las curvas del 1, muy cerrada, al 6, casi recta) y **Bosque de Perth** (12.1 km, unos 8 minutos, con saltos, charcos que frenan y piso que cambia por secciones: firme, con piedrita suelta o áspero; también con copiloto). Hay tres carros, azul, rojo y blanco, que solo cambian de aspecto: se manejan igual. Hecho con Three.js y Vite.

**Jugar:** <https://cr4shmars.github.io/rally-outback/>

| | PC | Celular (horizontal) |
|---|---|---|
| Girar | ← → o A D | Botones izquierda y derecha |
| Acelerar y frenar | ↑ ↓ o W S | Acelerar, Frenar |
| Freno de mano (derrape) | Shift o Espacio | Freno de mano |
| Último checkpoint | R | ↺ |
| Pausa | Esc o P | Botón de pausa |
| Sonido | M | Botón de sonido |

## Desarrollo
```
npm install
npm run dev     # servidor local
npm test        # simula la etapa con un piloto automático y revisa tiempos, salto y choques
npm run build   # genera dist/
```
Cada cambio en `main` se publica solo con GitHub Actions.

- `src/config.js`: **todos los valores de manejo**
- `src/fisica.js`: controlador del carro, paso fijo de 60 Hz
- `src/mapas.js`: **trazado de cada mapa**, alturas, paredes, barrancos y tiempo mínimo
- `src/pista.js`: convierte el mapa en camino, terreno, curvas numeradas y piso (agarre y relieve; `superficies` en `mapas.js`)
- `src/copiloto.js`: avisos de curva en pantalla y con la voz del dispositivo
- `src/escenario.js`, `src/mundo.js`, `src/modelo.js`: dónde va cada objeto y cómo se ve
- `blender/carro.py` (azul), `blender/carro_rojo.py` (rojo) y `blender/carro_blanco.py` (blanco, medido sobre un plano): construyen cada carro en Blender y generan su `.glb` en `src/` y su `.blend`. Se corren con `blender -b --factory-startup -P blender/carro.py`. Comparten las herramientas de `blender/taller.py`
- `src/ambiente.js`: cielo, luz y bruma de cada lugar (Centro Rojo, gargantas del Pilbara, bosque de Perth)
- `src/tierra.js`, `src/efectos.js`: suelo con texturas (no cambia la forma de la pista), polvo, piedritas y marcas
- `src/plantas.js`, `src/siembra.js`: árboles, matas y rocas; cerca se dibuja el modelo y lejos un retrato plano
- `src/texturas.js`, `src/texturas/`: imágenes del suelo, cortezas, follaje y público. Se preparan con `scripts/texturas.py`
- Calidad Alta o Baja: `aplicarCalidad` y `calidad` en `src/main.js`
- `src/tabla.js`, `firestore.rules`: jugadores y tabla

Si cambias el manejo o la pista, los tiempos anteriores dejan de ser comparables.

Tabla global: [FIREBASE.md](FIREBASE.md). Sonidos y licencias: [CREDITOS.md](CREDITOS.md).
