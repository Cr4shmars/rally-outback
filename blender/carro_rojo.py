# Construye el carro rojo (hatchback de rally widebody con aleron WRC de techo,
# jaula antivuelco visible y rines blancos multirrayo) y lo exporta al juego. Sin marcas.
#   blender -b --factory-startup -P blender/carro_rojo.py -- [carpeta para fotos de revision]
import sys, os, math
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector
from taller import (
    B, J, curva, recta, mezcla, paso, MATS, material,
    objeto, rejilla, lofteo, caja, cortar, sim, preparar, tocar,
    LADO, ATRAS, DELANTE, ARRIBA, esquina, calca, linea, crecer, torno,
    terminar, AQUI, FOTOS
)

EJES = (1.33, -1.30)
RUEDA = 0.335
VIA = 0.835

# ---------- Materiales (nombres especiales de src/modelo.js: Pintura, Cristal, Faro, Freno) ----------
material('Pintura',   (204, 34, 22),  .20, .28)   # Rojo rally carmesi brillante
material('PinturaOs', (126, 18, 12),  .12, .45)   # Rojo oscuro para huecos y cavidades
material('Cristal',   (20, 24, 30),   .25, .05)   # Vidrio tintado brillante
material('Negro',     (24, 25, 28),   .06, .46)   # Aleron WRC, difusor, marcos, ventilas
material('Interior',  (14, 15, 17),   .00, .88)   # Cabina, pasos de rueda, gargantas
material('Jaula',     (64, 68, 76),   .48, .35)   # Jaula antivuelco tubular
material('Asiento',   (28, 30, 34),   .00, .82)   # Asientos tipo bucket
material('Lodera',    (48, 35, 34),   .00, .80)   # Loderas rally oscuras
material('Faro',      (248, 244, 228),.00, .22, .38)
material('Freno',     (230, 32, 22),  .00, .30, .26)
material('LuzBlanca', (232, 236, 242),.08, .20, .14)
material('RojoLuz',   (165, 20, 18),  .05, .28, .08)
material('Blanco',    (235, 235, 233),.08, .30)   # Rines rally blancos
material('Gris',      (120, 124, 130),.45, .38)   # Discos y calipers
material('Plata',     (205, 210, 216),.70, .20)   # Escapes metalicos
material('Goma',      (28, 28, 30),   .00, .86)   # Neumaticos de grava

# ---------- Utilidades 3D ----------
def tubo_ruta(nombre, pts, radio, mat, seg=10, espejo=True, angulo=50, tapas=True):
    secs = []
    n = len(pts)
    for i, p in enumerate(pts):
        v = Vector(p)
        if i == 0:
            t = (Vector(pts[1]) - v).normalized()
        elif i == n - 1:
            t = (v - Vector(pts[i - 1])).normalized()
        else:
            t = ((Vector(pts[i + 1]) - v).normalized() + (v - Vector(pts[i - 1])).normalized()).normalized()
        ref = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
        u = t.cross(ref).normalized()
        w = u.cross(t).normalized()
        secs.append([tuple(v + (u * math.cos(k * 2 * math.pi / seg) + w * math.sin(k * 2 * math.pi / seg)) * radio) for k in range(seg)])
    m = seg
    verts = [p for s in secs for p in s]
    caras = [(s * m + i, s * m + (i + 1) % m, (s + 1) * m + (i + 1) % m, (s + 1) * m + i)
             for s in range(len(secs) - 1) for i in range(m)]
    if tapas:
        caras.append(tuple(range(m - 1, -1, -1)))
        caras.append(tuple(range((len(secs) - 1) * m, len(secs) * m)))
    return objeto(nombre, verts, caras, mat, espejo=espejo, angulo=angulo)

def extruir_poly_x(nombre, poly_zy, x0, x1, mat, espejo=True, angulo=26):
    return lofteo(nombre, [[(x0, y, z) for z, y in poly_zy], [(x1, y, z) for z, y in poly_zy]], mat, espejo=espejo, angulo=angulo)

def rejilla_superficie(nombre, malla_pts, mat, espejo=True, angulo=40, grosor=0.0, hacia_centro=True):
    nu, nv = len(malla_pts), len(malla_pts[0])
    if grosor <= 0:
        return objeto(nombre, [p for f in malla_pts for p in f], rejilla(None, nu, nv), mat, espejo=espejo, angulo=angulo)
    v_ext = [p for f in malla_pts for p in f]
    v_int = []
    for i in range(nu):
        for j in range(nv):
            p = Vector(malla_pts[i][j])
            du = Vector(malla_pts[min(nu - 1, i + 1)][j]) - Vector(malla_pts[max(0, i - 1)][j])
            dv = Vector(malla_pts[i][min(nv - 1, j + 1)]) - Vector(malla_pts[i][max(0, j - 1)])
            n = du.cross(dv)
            n = n.normalized() if n.length > 1e-6 else Vector((0, 1, 0))
            c_dir = Vector((0, 0.7, -0.2)) - p
            if (n.dot(c_dir) < 0) == hacia_centro:
                n = -n
            q = p + n * grosor
            v_int.append((q.x, q.y, q.z))
    base = nu * nv
    caras = rejilla(None, nu, nv, 0) + [(c[0], c[3], c[2], c[1]) for c in rejilla(None, nu, nv, base)]
    for i in range(nu - 1):
        caras.append((i * nv, (i + 1) * nv, base + (i + 1) * nv, base + i * nv))
        caras.append((i * nv + nv - 1, base + i * nv + nv - 1, base + (i + 1) * nv + nv - 1, (i + 1) * nv + nv - 1))
    for j in range(nv - 1):
        caras.append((j, base + j, base + j + 1, j + 1))
        caras.append(((nu - 1) * nv + j, (nu - 1) * nv + j + 1, base + (nu - 1) * nv + j + 1, base + (nu - 1) * nv + j))
    return objeto(nombre, v_ext + v_int, caras, mat, espejo=espejo, angulo=angulo)


# ==============================================================================
# 1. CARROCERIA UNIFICADA WIDEBODY HATCHBACK (SIN CORTES NI BLOQUES SUPERPUESTOS)
# ==============================================================================
hombro = curva(
    (2.04, 0.715), (1.88, 0.775), (1.60, 0.840), (1.33, 0.875),
    (0.95, 0.912), (0.35, 0.938), (-0.45, 0.968), (-1.15, 0.996),
    (-1.55, 1.010), (-1.84, 1.005), (-1.98, 0.980)
)
centro = curva(
    (2.04, 0.742), (1.88, 0.818), (1.60, 0.892), (1.33, 0.930),
    (0.95, 0.952), (0.35, 0.956), (-1.35, 1.008), (-1.70, 1.022),
    (-1.88, 1.014), (-1.98, 0.988)
)
bajo = curva(
    (2.10, 0.172), (1.65, 0.165), (0.95, 0.160), (-0.95, 0.160),
    (-1.58, 0.195), (-1.88, 0.232), (-2.04, 0.265)
)
frenteZ = recta(
    (0.16, 2.08), (0.25, 2.105), (0.44, 2.085), (0.56, 2.055),
    (0.65, 2.012), (0.72, 1.960), (0.76, 1.895)
)
colaZ = recta(
    (0.24, -1.96), (0.36, -2.020), (0.50, -2.045), (0.61, -2.035),
    (0.67, -1.978), (0.81, -1.948), (0.92, -1.915), (0.98, -1.870)
)
# Seccion vertical musculosa (con canto de hombro marcado en v=0.78..0.88)
anchoV = recta(
    (0.00, 0.818), (0.08, 0.850), (0.22, 0.864), (0.48, 0.870),
    (0.68, 0.868), (0.78, 0.858), (0.87, 0.840), (0.94, 0.814), (1.00, 0.782)
)

VS = [0.0, 0.05, 0.12, 0.22, 0.34, 0.46, 0.58, 0.68, 0.76, 0.83, 0.89, 0.95, 1.0]
FR = [(0.0, 0.0), (0.16, 0.004), (0.32, 0.015), (0.48, 0.036), (0.62, 0.068),
      (0.75, 0.118), (0.85, 0.180), (0.92, 0.258), (0.97, 0.350), (0.995, 0.465)]
# Esquina trasera mas organica y redondeada (como la referencia WRX hatchback!)
CO = [(0.995, 0.420), (0.97, 0.295), (0.92, 0.195), (0.84, 0.122), (0.74, 0.072),
      (0.62, 0.040), (0.48, 0.020), (0.32, 0.009), (0.16, 0.002), (0.0, 0.0)]
NL = 76

def ancho(z, v):
    w = anchoV(v)
    # Estrechamiento armonioso en trompa y cola
    if z > 1.08:
        t = (z - 1.08) / 0.98
        w *= 1.0 - 0.052 * t * t - 0.048 * paso(0.72, 1.0, v) * t
    if z < -1.32:
        t = (-1.32 - z) / 0.74
        w *= 1.0 - 0.048 * t * t - 0.045 * paso(0.70, 1.0, v) * t

    # SALPICADERA WIDEBODY DELANTERA integrada:
    # Escalón nitido detras de la rueda (z=0.83..0.89) para la ventila vertical,
    # ancho maximo sobre la rueda (+0.088m -> ~0.955m) y mezcla suave hacia la defensa delantera (z=1.68..1.90)
    perfil_v = paso(0.02, 0.14, v) * (1.0 - paso(0.74, 0.92, v))
    fl_del = paso(0.825, 0.885, z) * (1.0 - paso(1.62, 1.88, z))
    w += 0.088 * fl_del * perfil_v

    # SALPICADERA WIDEBODY TRASERA integrada:
    # Nace musculosa en la puerta trasera (z=-0.56..-0.80), se mantiene ancha sobre la rueda trasera (+0.092m)
    # y se integra organicamente en la esquina de la defensa trasera (z=-1.68..-1.92)
    fl_tras = paso(-0.54, -0.78, z) * (1.0 - paso(-1.66, -1.94, z))
    # La parte baja de la defensa trasera sigue ligeramente ancha para alojar la ventila vertical trasera
    perfil_vt = paso(0.02, 0.14, v) * (1.0 - paso(0.76, 0.94, v))
    w += 0.092 * fl_tras * perfil_vt

    # Sutil linea de caracter / rebaje limpio en las puertas entre salpicaderas
    puerta_mask = paso(0.78, 0.65, z) * paso(-0.62, -0.45, z)
    w -= 0.012 * puerta_mask * paso(0.18, 0.32, v) * (1.0 - paso(0.62, 0.78, v))
    return w

def pared(i, v):
    yf = mezcla(0.172, 0.750, v)
    yr = mezcla(0.265, 0.975, v)
    zf, zr = frenteZ(yf), colaZ(yr)
    if i < len(FR):
        k, d = FR[i]
        z = zf - d
        x = k * ancho(z, v)
    elif i < len(FR) + NL:
        t = (i - len(FR) + 1) / (NL + 1)
        z = mezcla(zf - 0.465, zr + 0.420, t)
        x = ancho(z, v) * mezcla(0.995, 1.0, min(1.0, 10.0 * min(t, 1.0 - t)))
    else:
        k, d = CO[i - len(FR) - NL]
        z = zr + d
        x = k * ancho(z, v)
    return (x, mezcla(bajo(z), hombro(z), v), z)

NU = len(FR) + NL + len(CO)
TT = [0.14, 0.34, 0.58, 0.80, 1.0]
filas = []
for i in range(NU):
    f = [pared(i, v) for v in VS]
    x, y, z = f[-1]
    zc = z * 0.96 if z > 0 else z * 0.992
    for t in TT:
        zz = mezcla(z, zc, t)
        f.append((x * (1.0 - t), mezcla(hombro(zz), centro(zz), math.sin(t * math.pi / 2) ** 0.85), zz))
    f.insert(0, (0.0, f[0][1], f[0][2] * 0.98))
    filas.append(f)

casco = objeto('Casco', [p for f in filas for p in f], rejilla(None, NU, len(filas[0])), 'Pintura', angulo=34)

# ==============================================================================
# 2. CORTES 3D ESCULPIDOS EN LA CARROCERIA UNIFICADA
# ==============================================================================
# 2a. Cabina abierta (corta hasta la base exacta del parabrisas z=0.95 y hasta los paneles de puerta x=+-0.74!)
cortar(casco, caja('c_cab', (-0.735, 0.40, -1.52), (0.735, 1.25, 0.945), 'Interior', espejo=False))

# 2b. Hueco trapezoidal hundido de la placa trasera (exacto a la referencia)
cortar(casco, lofteo(
    'c_placa',
    [
        [(-0.34, 0.865, -2.14), (0.34, 0.865, -2.14), (0.28, 0.675, -2.14), (-0.28, 0.675, -2.14)],
        [(-0.31, 0.848, -1.895), (0.31, 0.848, -1.895), (0.255, 0.688, -1.915), (-0.255, 0.688, -1.915)],
    ],
    'Pintura', espejo=False
))

# 2c. Rebaje para difusor trasero negro
cortar(casco, lofteo(
    'c_dif',
    [
        [(-0.68, 0.20, -2.15), (0.68, 0.20, -2.15), (0.63, 0.405, -2.15), (-0.63, 0.405, -2.15)],
        [(-0.64, 0.20, -1.93), (0.64, 0.20, -1.93), (0.59, 0.390, -1.96), (-0.59, 0.390, -1.96)],
    ],
    'Negro', espejo=False
))

# 2d. TOMA DE AIRE LATERAL TRASERA (bolsillo trapezoidal 3D en la puerta trasera / inicio del flare!)
# En la referencia: cavidad trapezoidal nitida justo debajo de la manija trasera, con paredes rojas biseladas
cortar(casco, lofteo(
    'c_scoop',
    [
        [(1.08, 0.545, -0.38), (1.08, 0.785, -0.43), (1.08, 0.795, -0.75), (1.08, 0.575, -0.78)],
        [(0.812, 0.590, -0.52), (0.812, 0.752, -0.55), (0.812, 0.768, -0.78), (0.812, 0.600, -0.80)],
    ],
    'PinturaOs', espejo=True
))
# Garganta oscura en el fondo trasero de la toma lateral (remetida, sin sobresalir)
lofteo(
    'TomaLatFondo',
    [
        [(0.808, 0.598, -0.765), (0.870, 0.598, -0.765), (0.878, 0.766, -0.755), (0.808, 0.766, -0.755)],
        [(0.808, 0.598, -0.802), (0.870, 0.598, -0.802), (0.878, 0.766, -0.792), (0.808, 0.766, -0.792)],
    ],
    'Interior', angulo=20
)

# 2e. VENTILA VERTICAL TRASERA (100% remetida en la esquina trasera debajo de la calavera, sin sobresalir!)
cortar(casco, lofteo(
    'c_vtras',
    [
        [(1.08, 0.425, -1.720), (1.08, 0.755, -1.688), (1.08, 0.755, -1.758), (1.08, 0.425, -1.790)],
        [(0.790, 0.445, -1.732), (0.790, 0.738, -1.702), (0.790, 0.738, -1.760), (0.790, 0.445, -1.788)],
    ],
    'Negro', espejo=True
))

# 2f. VENTILA VERTICAL DELANTERA (remetida justo detras del paso de rueda delantero, en el escalon del flare!)
cortar(casco, lofteo(
    'c_vdel',
    [
        [(1.08, 0.34, 0.872), (1.08, 0.795, 0.852), (1.08, 0.795, 0.798), (1.08, 0.34, 0.818)],
        [(0.805, 0.36, 0.864), (0.805, 0.780, 0.846), (0.805, 0.780, 0.804), (0.805, 0.36, 0.824)],
    ],
    'Negro', espejo=True
))

# 2g. Parrilla hexagonal superior y boca inferior del frente
cortar(casco, lofteo(
    'c_parr',
    [
        [(-0.34, 0.668, 2.20), (0.34, 0.668, 2.20), (0.41, 0.585, 2.20), (0.31, 0.502, 2.20), (-0.31, 0.502, 2.20), (-0.41, 0.585, 2.20)],
        [(-0.31, 0.652, 1.98), (0.31, 0.652, 1.98), (0.37, 0.585, 1.98), (0.28, 0.514, 1.98), (-0.28, 0.514, 1.98), (-0.37, 0.585, 1.98)],
    ],
    'Interior', espejo=False
))
cortar(casco, lofteo(
    'c_boca',
    [
        [(-0.50, 0.420, 2.22), (0.50, 0.420, 2.22), (0.56, 0.215, 2.22), (-0.56, 0.215, 2.22)],
        [(-0.46, 0.405, 2.00), (0.46, 0.405, 2.00), (0.52, 0.228, 2.00), (-0.52, 0.228, 2.00)],
    ],
    'Interior', espejo=False
))

# 2h. Pasos de rueda limpios + revestimiento oscuro interior
for idx, e in enumerate(EJES):
    R = 0.398
    n = 32
    an = [k / n * 2 * math.pi for k in range(n)]
    cortar(casco, lofteo('c_arch', [[(x, 0.345 + R * math.sin(a), e + R * math.cos(a)) for a in an] for x in (0.50, 1.35)], 'Interior'))
    # Revestimiento oscuro interior del paso de rueda
    R_in = 0.392
    an_top = [math.radians(g) for g in range(-18, 199, 12)]
    secs_liner = [[(x, 0.345 + R_in * math.sin(a), e + R_in * math.cos(a)) for a in an_top] for x in (0.50, 0.89)]
    m_l = len(an_top)
    objeto(f'PasoLiner{idx}', [p for s in secs_liner for p in s], [(i, i + 1, m_l + i + 1, m_l + i) for i in range(m_l - 1)], 'Interior', angulo=45)

# 2i. Estribos laterales esculpidos (rojo arriba + labio negro inferior)
lofteo(
    'Estribo',
    [
        [(0.80, 0.162, z), (0.930 - r, 0.162, z), (0.938 - r, 0.208, z), (0.910 - r, 0.252, z), (0.80, 0.264, z)]
        for z, r in ((0.88, 0.025), (0.81, 0.0), (-0.81, 0.0), (-0.88, 0.025))
    ],
    'Pintura', angulo=28
)
lofteo(
    'EstriboLip',
    [[(0.79, 0.146, z), (0.946, 0.146, z), (0.946, 0.166, z), (0.79, 0.166, z)] for z in (0.85, -0.85)],
    'Negro', angulo=20
)

# ==============================================================================
# 3. CABINA HATCHBACK ARQUEADA DEPORTIVA (CURVAS COMPARTIDAS: CERO HUECOS EN PARABRISAS/TECHO!)
# ==============================================================================
# Techo arqueado deportivo: sube limpio por el pilar A, hace cumbre sobre asientos delanteros
# (z=-0.18, y=1.454) y cae suavemente hacia atras hasta z=-1.16 (y=1.368).
roof_y = curva((0.28, 1.392), (0.10, 1.434), (-0.18, 1.454), (-0.56, 1.440), (-0.90, 1.408), (-1.16, 1.368))
roof_x = curva((0.28, 0.602), (0.00, 0.624), (-0.42, 0.626), (-0.82, 0.612), (-1.16, 0.585))
belt_y = curva((0.96, 0.912), (0.55, 0.932), (0.00, 0.955), (-0.65, 0.980), (-1.25, 1.002), (-1.62, 1.012), (-1.85, 1.004))
belt_x = curva((0.96, 0.780), (0.55, 0.795), (0.00, 0.802), (-0.75, 0.802), (-1.28, 0.792), (-1.62, 0.764), (-1.85, 0.715))

# Curva exacta compartida del Pilar A (t = 0 en base del parabrisas -> t = 1 en esquina del techo)
def pilar_a_pt(t):
    z = mezcla(0.955, 0.280, t) + 0.018 * math.sin(t * math.pi)
    y = mezcla(0.912, 1.392, t) + 0.016 * math.sin(t * math.pi)
    x = mezcla(0.768, 0.602, t) - 0.006 * math.sin(t * math.pi)
    return (x, y, z)

# Curva exacta de bombeo en Z del borde delantero y trasero del techo (compartida con Parabrisas y Medallon!)
def techo_pt(s_len, tu):
    """s_len: 0=borde delantero (z=0.28) .. 1=borde trasero (z=-1.16); tu: 0=centro .. 1=orilla"""
    z_edge = mezcla(0.280, -1.160, s_len)
    rx, ry = roof_x(z_edge), roof_y(z_edge)
    # Curvatura delantera (+0.056m al frente) y trasera (-0.036m atras) en el centro del techo
    dz_front = 0.056 * (1.0 - tu * tu) * (1.0 - paso(0.0, 0.55, s_len))
    dz_rear = -0.036 * (1.0 - tu * tu) * paso(0.50, 1.0, s_len)
    z = z_edge + dz_front + dz_rear
    # Bombeo transversal suave del techo (+0.032m en el centro)
    dy = 0.032 * math.cos(tu * math.pi / 2) ** 1.15 - (0.008 * (tu - 0.9) / 0.1 if tu > 0.9 else 0.0)
    return (rx * tu, ry + dy, z)

# 3a. Panel de techo arqueado (borde delantero y trasero coinciden 100% con Parabrisas y Medallon!)
ts_techo = [0.0, 0.18, 0.36, 0.54, 0.72, 0.88, 1.0]
malla_techo = [[techo_pt(i / 16.0, tu) for tu in ts_techo] for i in range(17)]
rejilla_superficie('Techo', malla_techo, 'Pintura', espejo=True, angulo=38, grosor=0.026, hacia_centro=True)

# 3b. ARCO CONTINUO PILAR A -> RIEL DE TECHO (esquina redondeada suave sin quiebre!)
arco_pts = []
for k in range(11):
    t = k / 10.0
    p = pilar_a_pt(t)
    # Suavizar ligeramente la esquina superior (t cerca de 1) para transicion fluida al techo
    if k == 10:
        p = (p[0], p[1] - 0.004, p[2])
    arco_pts.append((p, 1.0 - paso(0.62, 1.0, t)))
for k in range(1, 15):
    s = k / 14.0
    z = mezcla(0.280, -1.160, s)
    arco_pts.append(((roof_x(z), roof_y(z) - 0.008, z), 0.0))

# Suavizado ligero de 1 paso sobre la esquina de union (indices 9..12) para continuidad C1
pts_raw = [Vector(p) for p, _ in arco_pts]
pts_sm = pts_raw[:]
for idx_s in (9, 10, 11):
    pts_sm[idx_s] = pts_raw[idx_s - 1] * 0.22 + pts_raw[idx_s] * 0.56 + pts_raw[idx_s + 1] * 0.22
arco_pts = [(tuple(pts_sm[i]), arco_pts[i][1]) for i in range(len(arco_pts))]

secs_arco = []
secs_sello = []
for (x, y, z), t_a in arco_pts:
    # Seccion del pilar A (inclinado) fundiendose limpiamente en el riel del techo (horizontal)
    dz_a = 0.028 * t_a
    dy_r = 0.024 * (1.0 - t_a) + 0.014 * t_a
    secs_arco.append([
        (x - 0.026, y - dy_r, z + dz_a),
        (x + 0.012, y - dy_r * 0.85, z + dz_a),
        (x + 0.012, y + 0.004, z - dz_a * 0.85),
        (x - 0.022, y + 0.006, z - dz_a * 0.85),
    ])
    secs_sello.append([
        (x - 0.022, y - dy_r - 0.012, z + dz_a * 0.5),
        (x + 0.005, y - dy_r - 0.010, z + dz_a * 0.5),
        (x + 0.005, y - dy_r + 0.003, z - dz_a * 0.3),
        (x - 0.022, y - dy_r + 0.003, z - dz_a * 0.3),
    ])
lofteo('ArcoPilarA', secs_arco, 'Pintura', angulo=42)
lofteo('ArcoSello', secs_sello, 'Negro', angulo=35)

# 3c. Pilar C/D trasero hatchback deportivo (embonado 100% al ras del hombro trasero, SIN picos!)
secs_cd = []
for k in range(10):
    t = k / 9.0
    z_f = mezcla(-1.08, -1.42, t ** 0.85) - 0.048 * math.sin(t * math.pi)
    z_r = mezcla(-1.16, -1.78, t)
    y_v = mezcla(roof_y(-1.16) - 0.008, belt_y(-1.74) - 0.035, t)
    remet = 0.028 * paso(0.65, 1.0, t)
    x_f = mezcla(roof_x(-1.08), belt_x(-1.42) - 0.012, t) - remet * 0.5
    x_r = mezcla(roof_x(-1.16) - 0.008, belt_x(-1.78) - 0.018, t) - remet
    secs_cd.append([
        (x_f - 0.048, y_v, z_f),
        (x_f + 0.008, y_v, z_f),
        (x_r + 0.006, y_v, z_r),
        (x_r - 0.068, y_v, z_r),
    ])
lofteo('PilarCD', secs_cd, 'Pintura', angulo=36)

# 3d. Pilar B (negro satinado entre puerta delantera y trasera)
z_b = -0.22
secs_b = []
for k in range(6):
    t = k / 5.0
    x = mezcla(belt_x(z_b) - 0.010, roof_x(z_b) - 0.005, t)
    y = mezcla(belt_y(z_b) - 0.012, roof_y(z_b) - 0.024, t)
    secs_b.append([
        (x - 0.024, y, z_b + 0.042),
        (x + 0.008, y, z_b + 0.042),
        (x + 0.008, y, z_b - 0.042),
        (x - 0.024, y, z_b - 0.042),
    ])
lofteo('PilarB', secs_b, 'Negro', angulo=25)

# 3e. Divisor negro delgado de la ventanilla trasera
secs_cdiv = []
for k in range(6):
    t = k / 5.0
    z_c = mezcla(-1.05, -0.96, t)
    x = mezcla(belt_x(z_c) - 0.012, roof_x(z_c) - 0.006, t)
    y = mezcla(belt_y(z_c) - 0.010, roof_y(z_c) - 0.028, t)
    secs_cdiv.append([
        (x - 0.020, y, z_c + 0.018),
        (x + 0.007, y, z_c + 0.018),
        (x + 0.007, y, z_c - 0.018),
        (x - 0.020, y, z_c - 0.018),
    ])
lofteo('DivisorC', secs_cdiv, 'Negro', angulo=25)

# 3f. Moldura negra inferior de ventanas laterales (termina justo dentro del pilar C, sin sobresalir!)
secs_mold = []
for k in range(15):
    t = k / 14.0
    z = mezcla(0.86, -1.41, t)
    x, y = belt_x(z) - 0.002, belt_y(z)
    secs_mold.append([
        (x - 0.026, y - 0.012, z),
        (x + 0.008, y - 0.012, z),
        (x + 0.008, y + 0.014, z),
        (x - 0.026, y + 0.014, z),
    ])
lofteo('MolduraVentana', secs_mold, 'Negro', angulo=25)

# 3g. CRISTALES CURVOS CON BORDES COMPARTIDOS EXACTOS (PARABRISAS + COWL + MEDALLON + LATERALES)
# Parabrisas: su borde lateral (tu=1) sigue EXACTAMENTE pilar_a_pt(tv) y su borde superior (tv=1)
# coincide EXACTAMENTE con el borde delantero curvo de techo_pt(0.0, tu)!
def pb_pt(tv, tu):
    ax, ay, az = pilar_a_pt(tv)
    x = (ax - 0.008) * tu
    # Bombeo en Z: +0.068m en base del cofre, +0.056m en borde del techo (coincide 100% con techo_pt!)
    dz = mezcla(0.068, 0.056, tv) * (1.0 - tu * tu)
    # Bombeo en Y: sigue la curvatura del cofre abajo (+0.036m) y la corona del techo arriba (+0.032m)!
    dy = mezcla(0.036, 0.032, tv) * math.cos(tu * math.pi / 2) ** 1.15
    # Ligera entrada hacia adentro (-0.008m en Z/Y) solo en el cuerpo del vidrio para quedar remetido al marco
    return (x, ay + dy - 0.006, az + dz - 0.004)

malla_pb = [[pb_pt(i / 8.0, j / 7.0) for j in range(8)] for i in range(9)]
rejilla_superficie('Parabrisas', malla_pb, 'Cristal', espejo=True, angulo=55)

# Sello negro superior del parabrisas (une limpiamente el techo curvo con el cristal, cero escalones!)
secs_pb_top = []
for j in range(9):
    tu = j / 8.0
    tx, ty, tz = techo_pt(0.0, tu)
    px, py, pz = pb_pt(0.95, tu)
    secs_pb_top.append([
        (tx, ty - 0.022, tz - 0.015),
        (tx, ty + 0.001, tz + 0.004),
        (px, py + 0.004, pz + 0.005),
        (px, py - 0.018, pz - 0.012),
    ])
lofteo('SelloParabrisasSup', secs_pb_top, 'Negro', espejo=True, angulo=35)

# Moldura/cowl negro en la base del parabrisas (limpia sobre el cofre, sin z-fighting!)
secs_cowl = []
for j in range(9):
    tu = j / 8.0
    px, py, pz = pb_pt(0.01, tu)
    secs_cowl.append([
        (px, py - 0.032, pz - 0.045),
        (px, py + 0.010, pz - 0.005),
        (px, py + 0.003, pz + 0.058),
        (px, py - 0.034, pz + 0.062),
    ])
lofteo('CowlParabrisas', secs_cowl, 'Negro', espejo=True, angulo=32)

# Medallon trasero hatchback (borde superior coincide 100% con el borde trasero curvo de techo_pt(1.0, tu)!)
malla_md = []
for i in range(8):
    tv = i / 7.0
    fila = []
    for j in range(7):
        tu = j / 6.0
        tx, ty, tz = techo_pt(1.0, tu)
        # Base del medallon en el porton
        bx = (belt_x(-1.79) - 0.068) * tu
        by = belt_y(-1.79) - 0.004 + 0.018 * (1.0 - tu * tu)
        bz = -1.79 - 0.036 * (1.0 - tu * tu)
        fila.append((mezcla(bx, tx - 0.024 * tu, tv), mezcla(by, ty - 0.012, tv), mezcla(bz, tz + 0.004, tv)))
    malla_md.append(fila)
rejilla_superficie('Medallon', malla_md, 'Cristal', espejo=True, angulo=55)

# Cristales laterales continuos siguiendo EXACTAMENTE el arco de pilar A y riel de techo
malla_lat = []
for i in range(17):
    tu = i / 16.0
    z_bot = mezcla(0.88, -1.42, tu)
    # Borde superior del cristal lateral sigue la curva real del riel de techo desde pilar A hasta pilar C
    if tu < 0.25:
        ax, ay, az = pilar_a_pt(mezcla(0.28, 1.0, tu / 0.25))
        z_top, y_top, x_top = az - 0.012, ay - 0.018, ax - 0.014
    else:
        z_top = mezcla(0.280, -1.160, (tu - 0.25) / 0.75)
        y_top = roof_y(z_top) - 0.026
        x_top = roof_x(z_top) - 0.014
    fila = []
    for j in range(6):
        tv = j / 5.0
        z = mezcla(z_bot, z_top, tv)
        y = mezcla(belt_y(z_bot) + 0.004, y_top, tv)
        x = mezcla(belt_x(z_bot) - 0.014, x_top, tv) + 0.014 * math.sin(tv * math.pi)
        fila.append((x, y, z))
    malla_lat.append(fila)
rejilla_superficie('CristalLateral', malla_lat, 'Cristal', espejo=True, angulo=55)

# ==============================================================================
# 4. INTERIOR Y JAULA ANTIVUELCO TUBULAR (VISIBLE POR LOS CRISTALES!)
# ==============================================================================
caja('PisoCabina', (-0.73, 0.34, -1.62), (0.73, 0.44, 0.94), 'Interior', espejo=False)
caja('Tablero', (-0.74, 0.44, 0.38), (0.74, 0.915, 0.97), 'Interior', espejo=False)
caja('ViseraInst', (0.14, 0.89, 0.42), (0.52, 0.965, 0.68), 'Interior', espejo=False)
tubo_ruta('ColumnaVol', [(0.34, 0.77, 0.54), (0.34, 0.84, 0.25)], 0.026, 'Negro', seg=8, espejo=False)
vol_pts = [(0.34 + 0.14 * math.cos(a), 0.85 + 0.14 * math.sin(a), 0.24 - 0.04 * math.sin(a))
           for a in [k * 2 * math.pi / 16 for k in range(17)]]
tubo_ruta('Volante', vol_pts, 0.016, 'Negro', seg=6, espejo=False, tapas=False)
caja('Consola', (-0.11, 0.42, -0.55), (0.11, 0.65, 0.45), 'Interior', espejo=False)
tubo_ruta('FrenoMano', [(0.05, 0.61, 0.08), (0.05, 0.86, 0.02)], 0.013, 'Plata', seg=8, espejo=False)
caja('CajuelaFondo', (-0.73, 0.44, -1.78), (0.73, 0.82, -1.10), 'Interior', espejo=False)
# Paneles internos de puertas y hombro interior oscuro (elimina cualquier borde rojo visible desde arriba!)
caja('PuertaInt', (0.71, 0.42, -1.48), (0.785, 0.955, 0.90), 'Interior', espejo=True)

def asiento_bucket(cx):
    caja('AsientoBase', (cx - 0.20, 0.45, -0.34), (cx + 0.20, 0.55, 0.05), 'Asiento', espejo=False)
    secs = [
        [(cx - 0.20, 0.54, -0.26), (cx + 0.20, 0.54, -0.26), (cx + 0.21, 0.54, -0.35), (cx - 0.21, 0.54, -0.35)],
        [(cx - 0.21, 0.77, -0.32), (cx + 0.21, 0.77, -0.32), (cx + 0.20, 0.77, -0.41), (cx - 0.20, 0.77, -0.41)],
        [(cx - 0.22, 1.00, -0.37), (cx + 0.22, 1.00, -0.37), (cx + 0.19, 1.00, -0.46), (cx - 0.19, 1.00, -0.46)],
        [(cx - 0.13, 1.20, -0.41), (cx + 0.13, 1.20, -0.41), (cx + 0.12, 1.20, -0.49), (cx - 0.12, 1.20, -0.49)],
        [(cx - 0.09, 1.25, -0.42), (cx + 0.09, 1.25, -0.42), (cx + 0.09, 1.25, -0.48), (cx - 0.09, 1.25, -0.48)],
    ]
    lofteo('AsientoResp', secs, 'Asiento', espejo=False, angulo=35)

asiento_bucket(0.34)
asiento_bucket(-0.34)

R_JAULA = 0.024
# Arco principal detras de asientos
tubo_ruta('JaulaMain', [
    (0.60, 0.45, -0.44), (0.61, 0.92, -0.44), (0.54, 1.30, -0.44), (0.40, 1.37, -0.44), (0.0, 1.38, -0.44)
], R_JAULA, 'Jaula', seg=8, espejo=True)
# Barras delanteras siguiendo el pilar A
tubo_ruta('JaulaFrente', [
    (0.54, 1.30, -0.44), (0.54, 1.34, 0.18), (0.65, 0.91, 0.78), (0.63, 0.48, 0.78)
], R_JAULA * 0.9, 'Jaula', seg=8, espejo=True)
tubo_ruta('JaulaTechoF', [(-0.54, 1.34, 0.18), (0.54, 1.34, 0.18)], R_JAULA * 0.85, 'Jaula', seg=8, espejo=False)
# Tirantes traseros diagonales + cruce en X (exactamente visibles en la referencia!)
tubo_ruta('JaulaTras', [(0.52, 1.31, -0.44), (0.54, 1.08, -0.94), (0.56, 0.78, -1.44)], R_JAULA, 'Jaula', seg=8, espejo=True)
tubo_ruta('JaulaX1', [(0.51, 1.31, -0.44), (-0.54, 0.80, -1.42)], R_JAULA * 0.92, 'Jaula', seg=8, espejo=False)
tubo_ruta('JaulaX2', [(-0.51, 1.31, -0.44), (0.54, 0.80, -1.42)], R_JAULA * 0.92, 'Jaula', seg=8, espejo=False)
tubo_ruta('JaulaArnes', [(-0.60, 0.94, -0.44), (0.60, 0.94, -0.44)], R_JAULA * 0.88, 'Jaula', seg=8, espejo=False)
tubo_ruta('JaulaDiag', [(0.51, 1.31, -0.44), (-0.56, 0.52, -0.44)], R_JAULA * 0.85, 'Jaula', seg=8, espejo=False)

# ==============================================================================
# 5. ICONICO ALERON WRC DE TECHO (CEÑIDO AL ARCO DEL TECHO Y PILAR C, 3 RANURAS!)
# ==============================================================================
# Mas compacto y pegado al perfil del techo y pilar C (exactamente como en la referencia!)
placa_ala_poly = [
    (-1.02, 1.365),  # punta delantera abrazando el techo arqueado sin escalon
    (-1.24, 1.402),  # borde superior adelantado
    (-1.72, 1.422),  # esquina superior trasera (en linea con el techo!)
    (-1.76, 1.382),  # borde de fuga superior
    (-1.67, 1.208),  # esquina inferior trasera
    (-1.53, 1.150),  # talon inferior pegado firmemente al pilar C
    (-1.25, 1.245),  # borde delantero pegado al pilar C / medallon
]
secs_endplate = [
    [(0.592 + 0.052 * max(0, (1.36 - y) / 0.21), y, z) for z, y in placa_ala_poly],
    [(0.636 + 0.052 * max(0, (1.36 - y) / 0.21), y, z) for z, y in placa_ala_poly],
]
lofteo('AleronPlaca', secs_endplate, 'Negro', angulo=24)

def perfil_ala_sup(x):
    dy = 0.016 * math.cos(x / 0.60 * math.pi / 2)
    dz = -0.022 * math.cos(x / 0.60 * math.pi / 2)
    return [
        (x, 1.364 + dy, -1.22 + dz),
        (x, 1.356 + dy, -1.45 + dz),
        (x, 1.372 + dy, -1.72 + dz),
        (x, 1.408 + dy, -1.72 + dz),
        (x, 1.408 + dy, -1.45 + dz),
        (x, 1.390 + dy, -1.22 + dz),
    ]
lofteo('AleronSup', [perfil_ala_sup(x) for x in (-0.600, -0.30, 0.0, 0.30, 0.600)], 'Negro', espejo=False, angulo=26)

def perfil_ala_inf(x):
    dy = 0.013 * math.cos(x / 0.62 * math.pi / 2)
    dz = -0.018 * math.cos(x / 0.62 * math.pi / 2)
    return [
        (x, 1.245 + dy, -1.34 + dz),
        (x, 1.222 + dy, -1.51 + dz),
        (x, 1.214 + dy, -1.68 + dz),
        (x, 1.246 + dy, -1.68 + dz),
        (x, 1.258 + dy, -1.51 + dz),
        (x, 1.270 + dy, -1.34 + dz),
    ]
lofteo('AleronInf', [perfil_ala_inf(x) for x in (-0.620, -0.30, 0.0, 0.30, 0.620)], 'Negro', espejo=False, angulo=26)

div_poly = [(-1.35, 1.245), (-1.67, 1.230), (-1.71, 1.398), (-1.28, 1.386)]
extruir_poly_x('AleronDiv', div_poly, 0.192, 0.222, 'Negro', espejo=True, angulo=22)

# ==============================================================================
# 6. PARTE TRASERA: CALAVERAS LED WRX, EMBLEMA, DIFUSOR, ESCAPES Y LODERAS
# ==============================================================================
preparar(casco)

# 6a. Calaveras envolventes estilo Subaru WRX (mas estilizadas, horizontales y con C LED nitida!)
E_TRAS = esquina(0.38, -1.52)
e_tr = lambda x, z, y: (E_TRAS.ang(x, z), y)
cal_ext = [
    e_tr(0.45, -1.930, 0.805),
    e_tr(0.75, -1.875, 0.788),
    e_tr(0.86, -1.765, 0.822),
    e_tr(0.87, -1.665, 0.915),
    e_tr(0.78, -1.845, 0.935),
    e_tr(0.46, -1.918, 0.910),
]
calca('CalaveraMarco', crecer(cal_ext, 0.011), E_TRAS, 'Negro', 0.004, 0.04)
# Cuerpo rojo luminoso principal (Freno: brilla al frenar en el juego!)
calca('Freno', cal_ext, E_TRAS, 'Freno', 0.009, 0.04)
# Zona interior rojo oscuro ahumado (da profundidad al faro)
cal_in = [
    e_tr(0.50, -1.922, 0.824),
    e_tr(0.74, -1.878, 0.812),
    e_tr(0.80, -1.825, 0.848),
    e_tr(0.76, -1.862, 0.902),
    e_tr(0.50, -1.915, 0.888),
]
calca('CalInterior', cal_in, E_TRAS, 'RojoLuz', 0.013, 0.04)
# Firma LED tipo C blanca-plata estilizada (como en la calavera WRX de la referencia!)
cal_blanca = [
    e_tr(0.51, -1.920, 0.834),
    e_tr(0.73, -1.880, 0.828),
    e_tr(0.76, -1.860, 0.858),
    e_tr(0.73, -1.878, 0.884),
    e_tr(0.51, -1.918, 0.878),
]
calca('CalBlanca', cal_blanca, E_TRAS, 'LuzBlanca', 0.015, 0.035)
# Interior rojo dentro de la C blanca para formar el contorno luminoso nitido
cal_c_hueco = [
    e_tr(0.51, -1.920, 0.846),
    e_tr(0.68, -1.888, 0.842),
    e_tr(0.69, -1.884, 0.868),
    e_tr(0.51, -1.918, 0.866),
]
calca('CalCHueco', cal_c_hueco, E_TRAS, 'RojoLuz', 0.018, 0.03)

# 6b. Emblema ovalado oscuro centrado debajo del medallon (discreto, sin aro grueso)
emb_pts = [(0.052 * math.cos(a), 0.938 + 0.025 * math.sin(a)) for a in [k * 2 * math.pi / 16 for k in range(16)]]
calca('EmblemaTrasB', crecer(emb_pts, 0.004), ATRAS, 'Negro', 0.005, 0.02, espejo=False)
calca('EmblemaTras', emb_pts, ATRAS, 'Interior', 0.008, 0.02, espejo=False)

# 6c. Juntas limpias del porton trasero y defensa
linea('JuntaPorton', [(0.0, 0.648), (0.41, 0.652), (0.44, 0.72), (0.45, 0.975)], ATRAS, 0.007, 'Negro', 0.003)
linea('BordeDefensaT', [(0.0, 0.558), (0.72, 0.562)], ATRAS, 0.006, 'PinturaOs', 0.0025)

# 6d. Difusor trasero negro mate estilizado, 100% al ras de la curvatura de la defensa!
dif_secs = []
for x_p, z_off in ((-0.65, 0.095), (-0.54, 0.042), (-0.36, 0.012), (0.0, 0.0), (0.36, 0.012), (0.54, 0.042), (0.65, 0.095)):
    dif_secs.append([
        (x_p, 0.220, -1.93 + z_off),
        (x_p, 0.220, -2.012 + z_off),
        (x_p, 0.395, -2.028 + z_off),
        (x_p, 0.402, -1.94 + z_off),
    ])
lofteo('DifusorTras', dif_secs, 'Negro', espejo=False, angulo=26)
for x_fin in (0.085, 0.230):
    extruir_poly_x(
        'AletaDif',
        [(-1.95, 0.212), (-2.040, 0.218), (-2.034, 0.368), (-1.95, 0.382)],
        x_fin - 0.008, x_fin + 0.008, 'Negro', espejo=True, angulo=20
    )

# 6e. Escapes dobles metalicos integrados en nichos del difusor
def tubo_z(nombre, cx, cy, r, z0, z1, mat, n=16, **k):
    an = [j / n * 2 * math.pi for j in range(n)]
    return lofteo(nombre, [[(cx + r * math.cos(a), cy + r * math.sin(a), z) for a in an] for z in (z0, z1)], mat, **k)

tubo_z('EscapeNicho', 0.515, 0.305, 0.064, -1.92, -2.012, 'Interior', 16)
an_esc = [j / 18 * 2 * math.pi for j in range(18)]
lofteo(
    'Escape',
    [
        [(0.515 + 0.049 * math.cos(a), 0.305 + 0.049 * math.sin(a), -1.91) for a in an_esc],
        [(0.515 + 0.049 * math.cos(a), 0.305 + 0.049 * math.sin(a), -2.045 + 0.010 * math.sin(a)) for a in an_esc],
        [(0.515 + 0.041 * math.cos(a), 0.305 + 0.041 * math.sin(a), -2.048 + 0.010 * math.sin(a)) for a in an_esc],
        [(0.515 + 0.040 * math.cos(a), 0.305 + 0.040 * math.sin(a), -1.96) for a in an_esc],
    ],
    'Plata', angulo=35
)
tubo_z('EscapeHueco', 0.515, 0.305, 0.040, -1.94, -2.032, 'Interior', 16)

# 6f. Loderas rally traseras y delanteras (proporcionadas, no arrastran)
lofteo(
    'LoderaTras',
    [
        [(0.68, 0.135, -1.732), (0.935, 0.135, -1.732), (0.935, 0.135, -1.746), (0.68, 0.135, -1.746)],
        [(0.68, 0.375, -1.702), (0.925, 0.375, -1.702), (0.925, 0.375, -1.716), (0.68, 0.375, -1.716)],
    ],
    'Lodera', angulo=20
)
lofteo(
    'LoderaDel',
    [
        [(0.70, 0.140, 0.892), (0.925, 0.140, 0.892), (0.925, 0.140, 0.878), (0.70, 0.140, 0.878)],
        [(0.70, 0.355, 0.916), (0.915, 0.355, 0.916), (0.915, 0.355, 0.902), (0.70, 0.355, 0.902)],
    ],
    'Lodera', angulo=20
)

# ==============================================================================
# 7. COSTADOS: JUNTAS DE PUERTA CURVAS Y MANIJAS 3D ESCULPIDAS
# ==============================================================================
linea('JuntaPuerta', [(0.74, 0.92), (0.76, 0.78), (0.76, 0.265), (-0.78, 0.265), (-0.86, 0.42), (-0.92, 0.62), (-1.04, 0.82), (-1.12, 0.985)], LADO, 0.007, 'Negro', 0.0025)
linea('JuntaPuertaB', [(-0.22, 0.96), (-0.21, 0.74), (-0.21, 0.265)], LADO, 0.007, 'Negro', 0.0025)

for z_man, y_man in ((-0.05, 0.858), (-0.86, 0.886)):
    calca('ManijaCopa', [(z_man - 0.072, y_man - 0.022), (z_man + 0.072, y_man - 0.022), (z_man + 0.072, y_man + 0.018), (z_man - 0.072, y_man + 0.018)], LADO, 'PinturaOs', 0.003, 0.03)
    t_m = tocar(*LADO(z_man, y_man))
    xm = t_m[0].x if t_m else 0.86
    lofteo(
        'Manija3D',
        [
            [(xm - 0.005, y_man - 0.010, z_man - 0.082), (xm + 0.015, y_man - 0.010, z_man - 0.072), (xm + 0.015, y_man + 0.011, z_man - 0.072), (xm - 0.005, y_man + 0.011, z_man - 0.082)],
            [(xm - 0.005, y_man - 0.010, z_man - 0.042), (xm + 0.026, y_man - 0.010, z_man - 0.042), (xm + 0.026, y_man + 0.011, z_man - 0.042), (xm - 0.005, y_man + 0.011, z_man - 0.042)],
            [(xm - 0.005, y_man - 0.010, z_man + 0.042), (xm + 0.026, y_man - 0.010, z_man + 0.042), (xm + 0.026, y_man + 0.011, z_man + 0.042), (xm - 0.005, y_man + 0.011, z_man + 0.042)],
            [(xm - 0.005, y_man - 0.010, z_man + 0.082), (xm + 0.015, y_man - 0.010, z_man + 0.072), (xm + 0.015, y_man + 0.011, z_man + 0.072), (xm - 0.005, y_man + 0.011, z_man + 0.082)],
        ],
        'Pintura', angulo=30
    )

# ==============================================================================
# 8. TECHO (TOMA MUY BAJA, ANTENA FINA CASI VERTICAL) Y ESPEJOS COMPACTOS
# ==============================================================================
def boca_perfil(z, w, y0, y1, r=0.018):
    return [(-w, y0, z), (w, y0, z), (w, y1 - r, z), (w - r * 1.2, y1, z), (0, y1 + 0.003, z), (-w + r * 1.2, y1, z), (-w, y1 - r, z)]

# Toma de techo discreta y perfilada (baja, limpia y al ras de la corona del techo)
lofteo(
    'TomaTecho',
    [
        boca_perfil(-0.32, 0.095, 1.470, 1.482, 0.006),
        boca_perfil(-0.14, 0.120, 1.474, 1.500, 0.010),
        boca_perfil(0.02, 0.124, 1.464, 1.496, 0.010),
        boca_perfil(0.08, 0.120, 1.456, 1.488, 0.009),
    ],
    'Pintura', espejo=False, angulo=35
)
lofteo(
    'TomaTechoBoca',
    [boca_perfil(0.072, 0.100, 1.470, 1.484, 0.005), boca_perfil(0.085, 0.100, 1.470, 1.484, 0.005)],
    'Interior', espejo=False
)

# Antena negra fina casi vertical (ligeramente inclinada atras, justo delante del aleron)
tubo_ruta('AntenaBase', [(0.0, 1.395, -0.96), (0.0, 1.425, -0.97)], 0.014, 'Negro', seg=8, espejo=False)
tubo_ruta('AntenaMastil', [(0.0, 1.420, -0.97), (0.0, 1.655, -1.015)], 0.005, 'Negro', seg=6, espejo=False)

def ovalo_espejo(z, cx, cy, rx, ry, n=12):
    return [(cx + rx * abs(math.cos(a)) ** 0.72 * (1 if math.cos(a) > 0 else -1),
             cy + ry * abs(math.sin(a)) ** 0.72 * (1 if math.sin(a) > 0 else -1), z)
            for a in [k / n * 2 * math.pi for k in range(n)]]

# Base triangular estilizada integrada en el vertice del pilar A y la ventana
lofteo(
    'EspejoBase',
    [
        [(0.745, 0.930, 0.865), (0.790, 0.930, 0.865), (0.785, 0.955, 0.830), (0.745, 0.955, 0.830)],
        [(0.745, 0.935, 0.655), (0.802, 0.935, 0.655), (0.782, 1.035, 0.655), (0.735, 1.035, 0.655)],
    ],
    'Negro', angulo=28
)
lofteo('EspejoBrazo', [[(0.785, 0.962, z), (0.880, 1.005, z), (0.880, 1.028, z), (0.785, 0.992, z)] for z in (0.71, 0.66)], 'Negro', angulo=25)
lofteo('EspejoCarcasa', [
    ovalo_espejo(0.730, 0.915, 1.022, 0.042, 0.030),
    ovalo_espejo(0.700, 0.930, 1.026, 0.076, 0.052),
    ovalo_espejo(0.648, 0.936, 1.028, 0.088, 0.058),
    ovalo_espejo(0.616, 0.936, 1.028, 0.084, 0.055),
], 'Negro', angulo=45)
lofteo('EspejoCristal', [
    ovalo_espejo(0.617, 0.936, 1.028, 0.070, 0.044),
    ovalo_espejo(0.610, 0.936, 1.028, 0.070, 0.044),
], 'Cristal', angulo=45)

# ==============================================================================
# 9. FRENTE MODERNO WRX (LIMPIO, CONTINUO SIN CORTES EN FAROS, COFRE CON TOMA SUTIL)
# ==============================================================================
E_DEL = esquina(0.38, 1.46)
e_dl = lambda x, z, y: (E_DEL.ang(x, z), y)
faro_ext = [
    e_dl(0.44, 2.025, 0.590),
    e_dl(0.67, 1.960, 0.576),
    e_dl(0.81, 1.855, 0.608),
    e_dl(0.85, 1.695, 0.718),
    e_dl(0.71, 1.882, 0.695),
    e_dl(0.45, 2.005, 0.662),
]
calca('FaroMarco', crecer(faro_ext, 0.014), E_DEL, 'Negro', 0.004, 0.045)
calca('FaroFondo', faro_ext, E_DEL, 'Interior', 0.008, 0.045)
faro_luz = [
    e_dl(0.47, 2.018, 0.606),
    e_dl(0.67, 1.958, 0.594),
    e_dl(0.79, 1.862, 0.622),
    e_dl(0.81, 1.755, 0.690),
    e_dl(0.70, 1.882, 0.676),
    e_dl(0.48, 2.002, 0.648),
]
calca('Faro', faro_luz, E_DEL, 'Faro', 0.012, 0.045)

# Parrilla hexagonal + emblema oval oscuro + boca inferior
for y_l, w_l in ((0.542, 0.31), (0.584, 0.35), (0.626, 0.33)):
    caja('ParrLama', (-w_l, y_l - 0.007, 1.98), (w_l, y_l + 0.007, 2.045), 'Negro', espejo=False)
emb_del = [(0.052 * math.cos(a), 0.585 + 0.025 * math.sin(a)) for a in [k * 2 * math.pi / 16 for k in range(16)]]
lofteo('EmblemaDel', [[(x, y, z) for x, y in emb_del] for z in (2.040, 2.056)], 'Interior', espejo=False, angulo=30)

for y_l in (0.270, 0.335, 0.390):
    caja('BocaLama', (-0.49, y_l - 0.007, 2.00), (0.49, y_l + 0.007, 2.065), 'Negro', espejo=False)

# Ductos laterales de freno en defensa delantera (ahora sobre superficie 100% continua!)
calca('DuctoFrenteM', [(0.59, 0.25), (0.76, 0.27), (0.75, 0.48), (0.57, 0.45)], DELANTE, 'Negro', 0.005, 0.035)
calca('DuctoFrenteIn', [(0.615, 0.275), (0.735, 0.292), (0.725, 0.455), (0.595, 0.432)], DELANTE, 'Interior', 0.009, 0.035)

# Splitter frontal negro
lofteo(
    'SplitterDel',
    [
        [(x, 0.146, 1.78), (x, 0.146, z), (x, 0.178, z), (x, 0.178, 1.78)]
        for x, z in ((-0.86, 1.84), (-0.64, 2.03), (-0.34, 2.115), (0.0, 2.135), (0.34, 2.115), (0.64, 2.03), (0.86, 1.84))
    ],
    'Negro', espejo=False, angulo=22
)

# Toma de aire del cofre (mas baja, elegante e integrada al perfil WRX)
lofteo(
    'TomaCofre',
    [
        boca_perfil(0.98, 0.15, 0.918, 0.948, 0.012),
        boca_perfil(1.16, 0.185, 0.896, 0.968, 0.016),
        boca_perfil(1.33, 0.20, 0.870, 0.972, 0.018),
        boca_perfil(1.42, 0.20, 0.858, 0.955, 0.016),
    ],
    'Pintura', espejo=False, angulo=38
)
lofteo(
    'TomaCofreBoca',
    [boca_perfil(1.408, 0.172, 0.882, 0.942, 0.012), boca_perfil(1.426, 0.172, 0.882, 0.942, 0.012)],
    'Interior', espejo=False
)
linea('JuntaCofre', [(0.62, 1.72), (0.68, 1.35), (0.71, 0.99)], ARRIBA, 0.007, 'Negro', 0.003)

# Bajos cerrados
caja('Bajos', (-0.62, 0.19, -1.78), (0.62, 0.44, 1.82), 'Interior', espejo=False)

# ==============================================================================
# 10. RUEDA RALLY BLANCA DE 12 RAYOS + LLANTA DE GRAVA CON TACOS + CALIPER
# ==============================================================================
R = []
R.append(torno(
    'Llanta',
    [
        (-0.095, 0.202), (-0.116, 0.245), (-0.116, 0.296), (-0.102, 0.326),
        (-0.088, RUEDA), (0.088, RUEDA), (0.102, 0.326), (0.116, 0.296),
        (0.118, 0.252), (0.106, 0.226)
    ],
    'Goma', n=32, ang=36
))
# Sutiles bloques de banda de rodadura de llanta de grava (sutiles y limpios en todo el ancho!)
for k in range(30):
    a0 = k * 2 * math.pi / 30
    a1 = a0 + 2 * math.pi / 58
    r0, r1 = 0.318, RUEDA + 0.0018
    R.append(lofteo(
        'Taco',
        [
            [(x, r0 * math.sin(a0), r0 * math.cos(a0)), (x, r1 * math.sin(a0), r1 * math.cos(a0)),
             (x, r1 * math.sin(a1), r1 * math.cos(a1)), (x, r0 * math.sin(a1), r0 * math.cos(a1))]
            for x in (-0.102, 0.102)
        ],
        'Goma', espejo=False, angulo=28
    ))

# Aro blanco con pestana nitida
R.append(torno(
    'AroBlanco',
    [
        (-0.095, 0.200), (0.035, 0.204), (0.084, 0.208), (0.108, 0.214),
        (0.112, 0.229), (0.103, 0.233), (0.086, 0.223), (0.050, 0.216)
    ],
    'Blanco', n=32, ang=30
))
R.append(torno('FondoRueda', [(0.0, 0.002), (0.0, 0.206)], 'Interior', n=20))
R.append(torno('DiscoFreno', [(0.015, 0.002), (0.015, 0.165), (0.002, 0.165)], 'Gris', n=24))
R.append(torno(
    'MasaBlanca',
    [(0.020, 0.066), (0.072, 0.064), (0.084, 0.054), (0.084, 0.032), (0.066, 0.028), (0.066, 0.002)],
    'Blanco', n=20, ang=28
))
R.append(torno('TapaCentro', [(0.064, 0.030), (0.078, 0.026), (0.080, 0.002)], 'Gris', n=14))

N_RAYOS = 12
for k in range(N_RAYOS):
    a = k * 2 * math.pi / N_RAYOS
    c, s = math.cos(a), math.sin(a)
    def rayo(r, w, x0, x1):
        return (
            [(x0, r * c - t * w * s, r * s + t * w * c) for t in (-1, 1)] +
            [(x1, r * c - t * w * 0.62 * s, r * s + t * w * 0.62 * c) for t in (1, -1)]
        )
    R.append(lofteo(
        'Rayo',
        [
            rayo(0.052, 0.0115, 0.038, 0.078),
            rayo(0.135, 0.0110, 0.046, 0.089),
            rayo(0.214, 0.0130, 0.056, 0.104),
        ],
        'Blanco', espejo=False, angulo=24
    ))

for k in range(5):
    a = k * 2 * math.pi / 5
    cy, cz = 0.047 * math.cos(a), 0.047 * math.sin(a)
    an6 = [j * math.pi / 3 for j in range(6)]
    R.append(lofteo(
        'Birlo',
        [[(x, cy + 0.008 * math.cos(b), cz + 0.008 * math.sin(b)) for b in an6] for x in (0.066, 0.082)],
        'Interior', espejo=False, angulo=25
    ))

caliper = lofteo(
    'Caliper',
    [
        [(x, r * math.sin(a), -r * math.cos(a)) for x, r in ((0.0, 0.118), (0.042, 0.122), (0.042, 0.188), (0.0, 0.192))]
        for a in [math.radians(g) for g in range(10, 72, 8)]
    ],
    'Gris', espejo=False, angulo=35
)

# ==============================================================================
# 11. UNION, EXPORTACION GLB/BLEND Y FOTOS DE REVISION SIN RUIDO EN CRISTALES
# ==============================================================================
cuerpo = [o for o in bpy.data.objects if o not in R and o is not caliper]
rueda_obj = terminar(R, 'Rueda')
caliper_obj = terminar([caliper], 'Caliper')
carro_obj = terminar(cuerpo, 'Carro')

for o in (carro_obj, rueda_obj, caliper_obj):
    o.data.calc_loop_triangles()
    print('TRIANGULOS', o.name, len(o.data.loop_triangles))

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=os.path.join(AQUI, '..', 'src', 'carro_rojo.glb'),
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_texcoords=False,
    export_yup=True,
    export_animations=False
)

# Cristal transparente limpio (BLENDED en EEVEE 5.3 -> cero ruido punteado!)
mat_cris = MATS['Cristal']
bsdf_c = next(x for x in mat_cris.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
bsdf_c.inputs['Alpha'].default_value = 0.44
if hasattr(mat_cris, 'surface_render_method'):
    mat_cris.surface_render_method = 'BLENDED'

rueda_obj.hide_render = caliper_obj.hide_render = True
rueda_obj.hide_viewport = caliper_obj.hide_viewport = True
for x in (1, -1):
    for z in EJES:
        for o in (rueda_obj, caliper_obj):
            c = o.copy()
            c.hide_render = c.hide_viewport = False
            c.location = B((x * VIA, RUEDA, z))
            c.scale.x = x
            bpy.context.collection.objects.link(c)

w = bpy.data.worlds.new('Mundo')
bpy.context.scene.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.36, 0.37, 0.42, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.65

for p, e, col in (
    ((4.5, 5.5, 4.0), 550, (1.0, 0.96, 0.92)),
    ((-4.0, 5.0, -5.0), 480, (0.95, 0.97, 1.0)),
    ((5.0, 2.8, -3.5), 320, (1.0, 0.92, 0.85)),
):
    l = bpy.data.lights.new('Luz', 'AREA')
    l.energy = e
    l.size = 4.0
    l.color = col
    o = bpy.data.objects.new('Luz', l)
    o.location = B(p)
    o.rotation_euler = (B((0, 0.65, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)

cam = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara'))
bpy.context.collection.objects.link(cam)
s = bpy.context.scene
s.camera = cam

def camara(p, a, lente):
    cam.location = B(p)
    cam.rotation_euler = (B(a) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lente

camara((2.65, 1.24, -4.25), (0.02, 0.72, -0.10), 40)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'carro_rojo.blend'))

if FOTOS:
    os.makedirs(FOTOS, exist_ok=True)
    s.render.engine = next(e for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT') if e in s.render.bl_rna.properties['engine'].enum_items)
    s.render.resolution_x, s.render.resolution_y = 960, 540
    s.view_settings.view_transform = 'Standard'
    s.eevee.taa_render_samples = 24
    vistas = (
        ('ref_angle',  (2.65, 1.24, -4.25), (0.02, 0.72, -0.10), 40),
        ('lateral',    (12.0, 0.70,  0.00), (0.00, 0.70,  0.00), 86),
        ('trasera',    (0.00, 0.95, -7.80), (0.00, 0.72,  0.00), 62),
        ('frente',     (0.00, 0.95,  7.80), (0.00, 0.72,  0.00), 62),
        ('tresfrente', (3.20, 1.40,  4.80), (0.00, 0.62,  0.05), 48),
        ('top_front',  (2.80, 2.35,  2.20), (0.00, 0.85,  0.15), 45),
    )
    for n, p, a, k in vistas:
        camara(p, a, k)
        s.render.filepath = os.path.join(FOTOS, n + '.png')
        bpy.ops.render.render(write_still=True)
