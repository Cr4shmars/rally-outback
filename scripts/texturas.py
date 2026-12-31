# Prepara las texturas del juego a partir de las imágenes originales (hechas con IA en Antigravity).
# Uso: blender -b --factory-startup -P scripts/texturas.py -- <carpeta de originales> [nombres]
# Fondos lisos: se reducen a 1024. Recortes: se quita el fondo magenta y salen dos archivos, color (_c) y silueta (_a).
import bpy, sys, os, numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; D = A[0]; SOLO = A[1:]; SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'texturas')
LISAS = {'arena': 1024, 'pista': 1024, 'grava': 1024, 'bosque': 1024, 'roca': 1024, 'corteza_blanca': 512, 'corteza_jarrah': 512}
RECORTES = {'rama': 512, 'spinifex': 512, 'helecho': 512, 'balga': 512, 'canguro': 512, 'pasto': 512}

def leer(n):
    i = bpy.data.images.load(os.path.join(D, n + '.jpg')); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(h, w, 4)[..., :3]  # fila 0 = abajo
def guardar(n, a, q):
    h, w = a.shape[:2]; i = bpy.data.images.new(n, w, h); p = np.ones((h, w, 4), np.float32); p[..., :3] = np.clip(a, 0, 1) if a.ndim == 3 else np.clip(a, 0, 1)[..., None]
    i.pixels.foreach_set(p.ravel()); i.file_format = 'WEBP'; i.filepath_raw = os.path.join(SAL, n + '.webp'); i.save(quality=q); print('TEX', n, w, h, os.path.getsize(i.filepath_raw) // 1024, 'KB')
def escalar(a, w, h):  # promedio por áreas mediante sumas acumuladas
    for eje, n in ((0, h), (1, w)):
        a = np.moveaxis(a, eje, 0); m = a.shape[0]; c = np.concatenate([np.zeros((1,) + a.shape[1:]), np.cumsum(a, 0, dtype=np.float64)]); x = np.linspace(0, m, n + 1); k = np.minimum(x.astype(int), m - 1); f = (x - k).reshape((-1,) + (1,) * (a.ndim - 1))
        v = c[k] + (c[k + 1] - c[k]) * f; a = np.moveaxis((v[1:] - v[:-1]) * n / m, 0, eje)
    return a.astype(np.float32)
def silueta(a):  # qué tan magenta es cada punto: rojo y azul altos con verde bajo
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; al = 1 - np.clip((m - .12) / .5, 0, 1); c = a.copy(); d = np.clip(m, 0, 1) * (al < .999); c[..., 0] -= d; c[..., 2] -= d
    return np.clip(c, 0, 1), al
def rellenar(c, al):  # extiende el color hacia afuera para que el borde no se vea oscuro
    p, w = c * al[..., None], al.copy(); r, t = p.copy(), w.copy()
    for k in range(9):
        s = 1 << k
        for eje in (0, 1): p = p + np.roll(p, s, eje) + np.roll(p, -s, eje); w = w + np.roll(w, s, eje) + np.roll(w, -s, eje)
        f = t < .02; r[f] = p[f] / np.maximum(w[f], 1e-6)[:, None]; t = np.where(f, np.minimum(w, 1), t); p /= 9; w /= 9
    v = al[..., None]; b = np.where(v > .02, (c * v) / np.maximum(v, .02), r); return b
def cuadro(a, al, n, margen=.01):
    f, k = np.where(al > .3); y0, y1, x0, x1 = f.min(), f.max() + 1, k.min(), k.max() + 1; m = int(max(y1 - y0, x1 - x0) * (1 + margen)); cx = (x0 + x1) // 2; B = np.zeros((m, m, 3), np.float32); BA = np.zeros((m, m), np.float32)
    ox = max(0, m // 2 - (cx - x0)); B[:y1 - y0, ox:ox + x1 - x0] = a[y0:y1, x0:x1]; BA[:y1 - y0, ox:ox + x1 - x0] = al[y0:y1, x0:x1]; return escalar(B * BA[..., None], n, n), escalar(BA, n, n)  # apoyado abajo

for n, t in LISAS.items():
    if SOLO and n not in SOLO: continue
    a = escalar(leer(n), t, t); print('BORDE', n, 'costura', round(float(np.abs(a[0] - a[-1]).mean() + np.abs(a[:, 0] - a[:, -1]).mean()), 3), 'normal', round(float(np.abs(a[1:] - a[:-1]).mean() + np.abs(a[:, 1:] - a[:, :-1]).mean()), 3)); guardar(n, a, 74)
for n, t in RECORTES.items():
    if (SOLO and n not in SOLO) or not os.path.exists(os.path.join(D, n + '.jpg')): continue
    c, al = silueta(leer(n)); v = c[..., 1]
    if n != 'canguro': al = np.clip((al - .35) / .5, 0, 1); c[..., 0] = np.minimum(c[..., 0], v * 1.3 + .02); c[..., 2] = np.minimum(c[..., 2], v * .92)  # hojas sin tinte morado
    p, al = cuadro(c, al, t); c = p / np.maximum(al, .02)[..., None]; guardar(n + '_c', rellenar(c, al), 80); guardar(n + '_a', al, 80)
if not SOLO or 'publico' in SOLO:  # ocho personas: cada una en su casilla de 128x384, pies abajo y misma escala
    c, al = silueta(leer('publico')); H, W = al.shape; vivo = al > .3; et = np.zeros((H, W), np.int32); g = []
    for sy, sx in zip(*np.where(vivo[::6, ::6])):  # separa a cada persona como mancha conectada
        sy *= 6; sx *= 6
        if et[sy, sx]: continue
        k = len(g) + 1; et[sy, sx] = k; pila = [(sy, sx)]; n = 0; q = [sy, sy, sx, sx]
        while pila:
            y, x = pila.pop(); n += 1; q = [min(q[0], y), max(q[1], y), min(q[2], x), max(q[3], x)]
            for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= v < H and 0 <= u < W and vivo[v, u] and not et[v, u]: et[v, u] = k; pila.append((v, u))
        g.append((n, k, *q))
    g = sorted([x for x in g if x[0] > 4000], key=lambda x: x[4]); print('PERSONAS', len(g)); an = max(x[5] - x[4] + 9 for x in g); al_ = max(x[3] - x[2] + 9 for x in g); an = max(an, (al_ + 2) // 3); C = np.zeros((al_, an * len(g), 3), np.float32); CA = np.zeros((al_, an * len(g)), np.float32)
    for i, (n, k, y0, y1, x0, x1) in enumerate(g):
        y1 += 1; x1 += 1; o = i * an + (an - (x1 - x0)) // 2; C[:y1 - y0, o:o + x1 - x0] = c[y0:y1, x0:x1]; CA[:y1 - y0, o:o + x1 - x0] = al[y0:y1, x0:x1] * (et[y0:y1, x0:x1] == k)
    y0, y1 = 0, al_
    p, al = escalar(C * CA[..., None], 1024, 384), escalar(CA, 1024, 384); print('PROPORCION', an / (y1 - y0)); guardar('publico_c', rellenar(p / np.maximum(al, .02)[..., None], al), 82); guardar('publico_a', al, 85)
