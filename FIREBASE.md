# Activar la tabla global (desde el teléfono)

**Ya está activa desde el 2026-12-28 (proyecto `rally-outback`, Firestore en `northamerica-south1`).** Los pasos quedan por si hay que repetirlos. Si cambian las reglas en `firestore.rules`, hay que publicarlas otra vez (paso 4).

Sin esto el juego funciona, pero cada dispositivo ve solo sus propios tiempos. El plan gratuito (Spark) alcanza y no pide tarjeta. Si un menú no aparece, activa "Sitio de escritorio" en el navegador.

1. **Crear el proyecto.** Entra a <https://console.firebase.google.com>, toca **Crear un proyecto**, ponle `rally-outback` y desactiva Google Analytics.
2. **Permitir jugadores anónimos.** Menú → **Authentication** → **Comenzar** → **Método de acceso** → **Anónimo** → **Habilitar** → **Guardar**.
3. **Crear la base de datos.** Menú → **Firestore Database** → **Crear base de datos** → edición Standard, ID `(default)`, la ubicación más cercana → **modo de producción** → **Crear**.
4. **Pegar las reglas.** En Firestore, pestaña **Reglas**: borra todo, pega el contenido de [`firestore.rules`](firestore.rules) y toca **Publicar**.
5. **Obtener la configuración.** Engrane → **Configuración del proyecto** → **Tus apps** → ícono `</>` → nombre `rally` → **Registrar app**. Copia el bloque `firebaseConfig`.
6. **Ponerla en el juego.** Pásale ese bloque a Claude, o edita [`src/firebase-config.js`](src/firebase-config.js) en GitHub con el lápiz (`apiKey`, `authDomain`, `projectId`, `appId`) y toca **Commit changes**. El sitio se actualiza solo en un par de minutos.

La `apiKey` web de Firebase no es secreta: lo que protege los datos son las reglas del paso 4. No compartas nunca claves de "cuenta de servicio".

## Qué se guarda
- `jugadores/{uid}`: `id`, `nombre`, `creado`, `mejor` y `fecha` (Outback), `mejor2` y `fecha2` (Los Barrancos), `mejor3` y `fecha3` (Bosque de Perth). Tiempos en milisegundos.
- `meta/contador`: `ultimo`, el último ID entregado. Se crea solo con el primer jugador.

## Límites
- Las reglas rechazan tiempos menores a 45 s (Outback), 60 s (Los Barrancos) o 6:30 (Bosque de Perth), mayores a 15 min, y tiempos que no mejoren el anterior. No pueden detectar a alguien que invente un tiempo creíble: para eso haría falta un servidor que repita la carrera.
- El jugador vive en el navegador. Si borra los datos del sitio o cambia de teléfono, recibe un ID nuevo.
- Para quitar un registro, bórralo desde la consola de Firebase.
