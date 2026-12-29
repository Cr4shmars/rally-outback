# Construye el carro en Blender y lo exporta al juego.
#   blender -b --factory-startup -P blender/carro.py -- [carpeta para fotos de revisión]
# Medidas en metros con los ejes del juego: x a los lados, y arriba, z hacia el frente. Se arma la mitad y se refleja.
import bpy, bmesh, math, sys, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
AQUI = os.path.dirname(os.path.abspath(__file__)); FOTOS = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
bpy.ops.wm.read_factory_settings(use_empty=True)
EJES = (1.33, -1.3); RUEDA = .333
def B(p): return Vector((p[0], -p[2], p[1]))            # juego -> Blender
def J(v): return (v[0], v[2], -v[1])                    # Blender -> juego
def lat(px, py): return (1.33 - (px - 500) / 324, (911 - py) / 324)  # pixel de la referencia lateral -> (z, y)
def curva(*p):
    p = sorted(p)
    def f(x):
        if x <= p[0][0]: return p[0][1]
        if x >= p[-1][0]: return p[-1][1]
        i = 0
        while x > p[i + 1][0]: i += 1
        m = lambda k: 0 if k <= 0 or k >= len(p) - 1 else (p[k + 1][1] - p[k - 1][1]) / (p[k + 1][0] - p[k - 1][0])
        (a, b), (c, d) = p[i], p[i + 1]; h = c - a; t = (x - a) / h
        return (2*t**3 - 3*t*t + 1) * b + (t**3 - 2*t*t + t) * h * m(i) + (3*t*t - 2*t**3) * d + (t**3 - t*t) * h * m(i + 1)
    return f
def recta(*p):
    p = sorted(p)
    def f(x):
        if x <= p[0][0]: return p[0][1]
        for (a, b), (c, d) in zip(p, p[1:]):
            if x <= c: return b + (d - b) * (x - a) / (c - a)
        return p[-1][1]
    return f
mezcla = lambda a, b, t: a + (b - a) * t
paso = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))

MATS = {}
def material(n, color, metal=0, rug=.5, emite=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); c = [((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 3294 for v in color] + [1]
    b.inputs['Base Color'].default_value = c; b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rug; m.diffuse_color = c
    if emite: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emite
    MATS[n] = m
material('Pintura', (4, 92, 232), .2, .35); material('Cristal', (14, 16, 20), .2, .08); material('Negro', (20, 21, 24), 0, .6); material('Interior', (7, 7, 9), 0, .9)
material('Faro', (240, 234, 214), 0, .3, .3); material('Freno', (236, 62, 38), 0, .4, .2); material('Naranja', (255, 138, 84), 0, .4); material('Blanco', (222, 220, 208), 0, .4)
material('Oro', (190, 145, 32), .3, .4); material('Gris', (120, 122, 126), .4, .45); material('Rojo', (214, 34, 24), 0, .45); material('Goma', (27, 27, 29), 0, .85)

def objeto(nombre, verts, caras, mat, espejo=True, angulo=35, recalc=True):
    """verts en ejes del juego; con espejo se agrega el lado contrario"""
    bm = bmesh.new(); vs = [bm.verts.new(B(v)) for v in verts]
    for c in caras:
        try: bm.faces.new([vs[i] for i in c])
        except ValueError: pass
    if espejo:
        g = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])['geom']
        for v in g:
            if isinstance(v, bmesh.types.BMVert): v.co.x *= -1
        bmesh.ops.reverse_faces(bm, faces=[f for f in g if isinstance(f, bmesh.types.BMFace)])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=.0002)
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free(); me.materials.append(MATS[mat]); o = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(o)
    o['angulo'] = angulo; return o
def rejilla(f, nu, nv, base=0): return [(base + i * nv + j, base + (i + 1) * nv + j, base + (i + 1) * nv + j + 1, base + i * nv + j + 1) for i in range(nu - 1) for j in range(nv - 1)]
def lofteo(nombre, secs, mat, **k):
    n = len(secs[0]); v = [p for s in secs for p in s]; c = [(s*n + i, s*n + (i+1) % n, (s+1)*n + (i+1) % n, (s+1)*n + i) for s in range(len(secs) - 1) for i in range(n)]
    return objeto(nombre, v, c + [tuple(range(n)), tuple(range((len(secs) - 1) * n, len(secs) * n))], mat, **k)
def caja(nombre, a, b, mat, **k): return lofteo(nombre, [[(a[0], a[1], z), (b[0], a[1], z), (b[0], b[1], z), (a[0], b[1], z)] for z in (a[2], b[2])], mat, **k)

# ---------- Carrocería baja: rebanadas horizontales, de la parte baja al hombro ----------
hombro = curva((2.05, .72), (1.95, .742), (1.64, .81), (1.33, .85), (.9, .876), (.4, .892), (-.4, .93), (-1.17, .962), (-1.6, .968), (-1.95, .95), (-2.1, .915))
centro = curva((2.05, .735), (1.92, .775), (1.64, .858), (1.33, .905), (.9, .94), (-1.4, .99), (-1.75, .995), (-1.97, .985), (-2.05, .955))
bajo = curva((2.15, .165), (1.7, .15), (.95, .135), (-.9, .135), (-1.68, .213), (-1.95, .29), (-2.12, .335))
frenteZ = recta((.15, 2.15), (.2, 2.155), (.25, 2.12), (.4, 2.13), (.52, 2.108), (.57, 2.06), (.64, 2.03), (.7, 1.99), (.75, 1.93))
colaZ = recta((.32, -2.1), (.45, -2.145), (.575, -2.15), (.61, -2.095), (.7, -2.085), (.85, -2.05), (.92, -2.02), (.96, -1.98))
anchoV = recta((0, .83), (.05, .853), (.2, .862), (.45, .868), (.7, .868), (.735, .855), (.85, .84), (.92, .82), (.97, .785), (1, .745))
VS = [0, .05, .12, .2, .3, .4, .48, .56, .64, .7, .735, .8, .86, .92, .97, 1]
FR = [(0, 0), (.16, .003), (.32, .013), (.48, .032), (.62, .06), (.74, .1), (.84, .155), (.91, .225), (.96, .32), (.99, .45)]
CO = [(.99, .42), (.96, .28), (.91, .19), (.84, .125), (.74, .08), (.62, .048), (.48, .026), (.32, .011), (.16, .003), (0, 0)]
NL = 34
def ancho(z, v):
    w = anchoV(v); fl = max(0, 1 - max(0, min(abs(z - e) for e in EJES) - .3) / .24); w += .03 * paso(0, 1, fl) * paso(.0, .2, v) * (1 - paso(.72, .95, v))
    if z > 1.1: w *= 1 - .045 * ((z - 1.1) / .95) ** 2 - .05 * paso(.8, 1, v) * ((z - 1.1) / .95)
    if z < -1.3: w *= 1 - .03 * ((-1.3 - z) / .8) ** 2 - .085 * paso(.7, 1, v) * paso(0, .75, -1.3 - z)
    return w
def pared(i, v):
    yf = mezcla(.165, .74, v); yr = mezcla(.335, .945, v); zf, zr = frenteZ(yf), colaZ(yr)
    if i < len(FR): k, d = FR[i]; z = zf - d; x = k * ancho(z, v)
    elif i < len(FR) + NL: t = (i - len(FR) + 1) / (NL + 1); z = mezcla(zf - .45, zr + .42, t); x = ancho(z, v) * mezcla(.99, 1, min(1, 8 * min(t, 1 - t)))
    else: k, d = CO[i - len(FR) - NL]; z = zr + d; x = k * ancho(z, v)
    return (x, mezcla(bajo(z), hombro(z), v), z)
NU = len(FR) + NL + len(CO); TT = [.12, .3, .5, .75, 1]
filas = []
for i in range(NU):
    f = [pared(i, v) for v in VS]; x, y, z = f[-1]; zc = z * .95 if z > 0 else z * .985
    for t in TT: zz = mezcla(z, zc, t); f.append((x * (1 - t), mezcla(hombro(zz), centro(zz), math.sin(t * math.pi / 2) ** .9), zz))
    f.insert(0, (0, f[0][1], mezcla(f[0][2], f[0][2] * .97, 1))); filas.append(f)
nv = len(filas[0]); casco = objeto('Casco', [p for f in filas for p in f], rejilla(None, NU, nv), 'Pintura', angulo=38)

# ---------- Cabina ----------
parabrisas = curva((.86, .97), (.94, .9), (1.05, .69), (1.2, .455), (1.3, .285), (1.345, .17)); medallon = curva((.94, -1.6), (1.02, -1.5), (1.15, -1.3), (1.27, -1.09), (1.345, -.92))
techo = curva((.2, 1.352), (-.06, 1.386), (-.35, 1.395), (-.645, 1.39), (-.95, 1.35)); cabW = curva((.86, .775), (.95, .755), (1.1, .69), (1.25, .612), (1.345, .545))
HS = [0, .12, .25, .4, .55, .7, .82, .92, 1]; CF = [(0, 0), (.25, .004), (.5, .016), (.7, .034), (.86, .056), (.95, .078), (.99, .108)]; CC = [(.99, .17), (.95, .115), (.86, .075), (.7, .042), (.5, .02), (.25, .005), (0, 0)]; NC = 14
def cab(i, h):
    y = mezcla(.86, 1.345, h); zf, zr = parabrisas(y), medallon(y); w = cabW(y)
    if i < len(CF): k, d = CF[i]; return (k * w, y, zf - d)
    if i < len(CF) + NC: t = (i - len(CF) + 1) / (NC + 1); z = mezcla(zf - .108, zr + .17, t); return (w * (1 + .012 * math.sin(math.pi * t)), y, z)
    k, d = CC[i - len(CF) - NC]; return (k * w, y, zr + d)
filas = []
for i in range(len(CF) + NC + len(CC)):
    f = [cab(i, h) for h in HS]; x, y, z = f[-1]
    for t in (.1, .22, .45, .72, 1): zz = z * 1; f.append((x * (1 - t), mezcla(y, max(y, techo(zz)), math.sin(t * math.pi / 2) ** .7), zz))
    filas.append(f)
cabina = objeto('Cabina', [p for f in filas for p in f], rejilla(None, len(filas), len(filas[0])), 'Pintura', angulo=40)

# ---------- Cortes: pasos de rueda y bocas del frente ----------
def cortar(o, c):
    m = o.modifiers.new('c', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name); bpy.data.objects.remove(c)
for e in EJES:
    R, n = .388, 28; an = [k / n * 2 * math.pi for k in range(n)]; cortar(casco, lofteo('c', [[(x, .33 + R * math.sin(a), e + R * math.cos(a)) for a in an] for x in (.5, 1.2)], 'Interior'))
def prisma(poly, z0, z1): return lofteo('c', [[(x, y, z) for x, y in poly] for z in (z0, z1)], 'Interior', espejo=False)
sim = lambda p: p + [(-x, y) for x, y in reversed(p)]
cortar(casco, prisma(sim([(.5, .205), (.44, .335)]), 2.03, 2.4)); cortar(casco, prisma(sim([(.13, .535), (.175, .665)]), 1.9, 2.4))

# ---------- Calcas: polígonos proyectados sobre la lámina ----------
dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
for o in (casco, cabina): bm.from_mesh(o.data)
ARBOL = BVHTree.FromBMesh(bm); bm.free()
def tocar(o, d):
    h, n, *_ = ARBOL.ray_cast(B(o), B(d).normalized(), 6)
    if h is None: return None
    if n.dot(B(d)) > 0: n = -n
    return Vector(J(h)), Vector(J(n))
LADO = lambda a, b: ((2.5, b, a), (-1, 0, 0)); ATRAS = lambda a, b: ((a, b, -4), (0, 0, 1)); DELANTE = lambda a, b: ((a, b, 4), (0, 0, -1)); ARRIBA = lambda a, b: ((a, 3, b), (0, -1, 0))
def esquina(cx, cz):  # rayos desde un eje vertical dentro del carro: envuelve la esquina
    def f(a, b): d = (math.sin(a), 0, math.cos(a)); return ((cx + d[0] * 2, b, cz + d[2] * 2), (-d[0], 0, -d[2]))
    f.ang = lambda x, z: math.atan2(x - cx, z - cz) % (2 * math.pi); return f
def calca(nombre, poly, proy, mat, sube=.004, malla=.05, espejo=True, borde=0):
    bm = bmesh.new(); bm.faces.new([bm.verts.new((a, b, 0)) for a, b in poly])
    for eje in (0, 1):
        lo, hi = min(p[eje] for p in poly), max(p[eje] for p in poly); n = int((hi - lo) / malla)
        for k in range(1, n + 1):
            c = lo + (hi - lo) * k / (n + 1); co = (c, 0, 0) if eje == 0 else (0, c, 0); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=(1, 0, 0) if eje == 0 else (0, 1, 0))
    v, idx, caras = [], {}, []
    for p in bm.verts:
        t = tocar(*proy(p.co.x, p.co.y))
        if t: idx[p] = len(v); v.append(tuple(t[0] + t[1] * sube))
    dirs = proy(sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly))[1]
    for f in bm.faces:
        if all(p in idx for p in f.verts):
            c = [idx[p] for p in f.verts]; q = [Vector(v[i]) for i in c]; nn = Vector((0, 0, 0))
            for i in range(len(q)): nn += q[i].cross(q[(i + 1) % len(q)])
            # normal hacia afuera (el cambio de ejes conserva la orientación)
            caras.append(c if nn.dot(Vector(dirs)) < 0 else c[::-1])
    bm.free(); return objeto(nombre, v, caras, mat, espejo=espejo, recalc=False, angulo=60)
def linea(nombre, pts, proy, g=.011, mat='Negro', sube=.003, espejo=True):
    for (a, b), (c, d) in zip(pts, pts[1:]):
        L = math.hypot(c - a, d - b); u, w = (c - a) / L, (d - b) / L; e = g * .3; a, b, c, d = a - u * e, b - w * e, c + u * e, d + w * e; p, q = -w * g / 2, u * g / 2
        calca(nombre, [(a + p, b + q), (c + p, d + q), (c - p, d - q), (a - p, b - q)], proy, mat, sube, .07, espejo)
def crecer(poly, m):  # polígono un poco más grande, para el marco negro
    cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly); r = []
    n = len(poly); area = sum(poly[i][0] * poly[(i+1) % n][1] - poly[(i+1) % n][0] * poly[i][1] for i in range(n)); s = 1 if area > 0 else -1
    for i in range(n):
        a, b, c = Vector(poly[i-1]), Vector(poly[i]), Vector(poly[(i+1) % n]); d1 = (b - a).normalized(); d2 = (c - b).normalized(); n1 = Vector((d1.y, -d1.x)) * s; n2 = Vector((d2.y, -d2.x)) * s; k = (n1 + n2); r.append(tuple(b + k * (m / max(.5, 1 + n1.dot(n2)))))
    return r
L = lambda *p: [lat(*q) for q in p]
# Ventanas
vd = L((700, 625), (762, 573), (818, 531), (880, 493), (930, 482), (1022, 477), (1003, 611)); vt = L((1030, 609), (1047, 477), (1130, 476), (1180, 483), (1228, 511), (1274, 556), (1307, 598))
for n, p in (('VentanaD', vd), ('VentanaT', vt)): calca(n + 'M', crecer(p, .011), LADO, 'Negro', .003); calca(n, p, LADO, 'Cristal', .006)
calca('Poste', L((1003, 611), (1022, 477), (1047, 477), (1030, 609)), LADO, 'Negro', .005)
pb = sim([(0, .945), (.4, .94), (.62, .932), (.665, .95), (.5, 1.3), (.46, 1.325), (0, 1.335)][1:-1]); md = sim([(.4, 1.025), (.615, 1.02), (.64, 1.04), (.5, 1.29), (.46, 1.315)])
for n, p, d in (('Parabrisas', pb, DELANTE), ('Medallon', md, ATRAS)): calca(n + 'M', crecer(p, .012), d, 'Negro', .003, espejo=False); calca(n, p, d, 'Cristal', .006, espejo=False)
# Juntas de puertas, manijas y salida de aire de la salpicadera
linea('Junta', L((670, 628), (1313, 598)), LADO, .013); linea('Junta', L((667, 628), (655, 670), (651, 745), (658, 828), (1210, 828), (1228, 772), (1298, 700), (1315, 655), (1315, 598)), LADO); linea('Junta', L((1013, 613), (999, 690), (1000, 828)), LADO)
for p in (L((905, 640), (925, 634), (962, 634), (979, 641), (979, 652), (960, 656), (912, 656), (905, 652)), L((1216, 629), (1236, 623), (1272, 622), (1288, 629), (1288, 640), (1270, 643), (1224, 644), (1216, 641))): calca('Manija', p, LADO, 'Negro', .014)
calca('Salida', L((566, 706), (612, 700), (648, 686), (648, 698), (634, 712), (626, 738)), LADO, 'Negro', .004)
# Faros y calaveras, envolviendo la esquina
E1 = esquina(.42, 1.5); e1 = lambda x, z, y: (E1.ang(x, z), y); fa = [e1(.5, 2.0, .575), e1(.66, 1.97, .555), e1(.79, 1.9, .565), e1(.835, 1.82, .64), e1(.84, 1.73, .735), e1(.78, 1.86, .725), e1(.6, 1.98, .67), e1(.49, 2.0, .625)]
calca('FaroM', crecer(fa, .013), E1, 'Negro', .004, .06); calca('Faro', fa, E1, 'Faro', .009, .06); calca('Direccional', [e1(.835, 1.82, .645), fa[4], e1(.795, 1.84, .727)], E1, 'Naranja', .012, .06)
E2 = esquina(.42, -1.55); e2 = lambda x, z, y: (E2.ang(x, z), y); q = {'se': (.82, -1.92, .895), 'si': (.55, -2.06, .835), 'mi': (.525, -2.07, .765), 'bi': (.49, -2.08, .655), 'be': (.80, -2.0, .665), 'ce': (.838, -1.9, .77), 'me': (.835, -1.88, .8), 'sm': (.72, -2.03, .885), 'mm': (.72, -2.04, .775)}; q = {k: e2(*v) for k, v in q.items()}
calca('CalaveraM', crecer([q[k] for k in ('bi', 'be', 'ce', 'me', 'se', 'sm', 'si')], .013), E2, 'Negro', .004, .06)
calca('Freno', [q[k] for k in ('bi', 'be', 'ce', 'me', 'mm', 'mi')], E2, 'Freno', .009, .06); calca('CalNaranja', [q[k] for k in ('mm', 'me', 'se', 'sm')], E2, 'Naranja', .009, .06); calca('CalBlanca', [q[k] for k in ('mi', 'mm', 'sm', 'si')], E2, 'Blanco', .009, .06)
# Cajuela, placa, parrilla de tres partes, cofre
linea('Cajuela', [(0, .612), (.4, .612), (.475, .665)], ATRAS); linea('Cajuela', [(.655, .915), (.64, .97)], ATRAS); linea('Placa', [(0, .52), (.29, .52), (.285, .37)], ATRAS, .008); linea('Difusor', [(0, .335), (.5, .34)], ATRAS, .02)
calca('ParrillaL', [(.215, .55), (.4, .578), (.445, .612), (.42, .645), (.235, .652)], DELANTE, 'Interior', .005); linea('Barra', [(.225, .604), (.43, .612)], DELANTE, .012, 'Gris', .009)
calca('Niebla', [(.6 + .055 * math.cos(a), .3 + .05 * math.sin(a)) for a in [k * math.pi / 5 for k in range(10)]], DELANTE, 'Negro', .005)
linea('Cofre', [(.655, 1.78), (.70, 1.35), (.715, .96)], ARRIBA, .009)
for y in (.565, .6, .635): caja('Lama', (-.15, y - .006, 1.95), (.15, y + .006, 1.99), 'Gris', espejo=False)
for y in (.25, .29): caja('Lama', (-.44, y - .006, 2.06), (.44, y + .006, 2.09), 'Negro', espejo=False)

# ---------- Toma de aire del cofre ----------
def boca(z, w, y0, y1, r=.03): return [(-w, y0, z), (w, y0, z), (w, y1 - r, z), (w - r * 1.3, y1, z), (0, y1 + .008, z), (-w + r * 1.3, y1, z), (-w, y1 - r, z)]
lofteo('Toma', [boca(.93, .17, .9, .945, .012), boca(1.08, .2, .88, .975), boca(1.25, .225, .86, .995), boca(1.38, .235, .86, .99), boca(1.43, .235, .86, .975)], 'Pintura', espejo=False, angulo=40); lofteo('TomaBoca', [boca(1.42, .2, .885, .96, .02), boca(1.436, .2, .885, .96, .02)], 'Interior', espejo=False)
# ---------- Espejos ----------
def ovalo(z, cx, cy, rx, ry, n=12): return [(cx + rx * abs(math.cos(a)) ** .75 * (1 if math.cos(a) > 0 else -1), cy + ry * abs(math.sin(a)) ** .75 * (1 if math.sin(a) > 0 else -1), z) for a in [k / n * 2 * math.pi for k in range(n)]]
lofteo('Espejo', [ovalo(.655, .865, .965, .05, .035), ovalo(.625, .875, .967, .085, .062), ovalo(.57, .88, .968, .098, .072), ovalo(.525, .88, .968, .098, .072)], 'Pintura', angulo=50); lofteo('EspejoV', [ovalo(.526, .88, .968, .082, .057), ovalo(.519, .88, .968, .082, .057)], 'Cristal')
lofteo('EspejoP', [[(.72, .9, z), (.82, .93, z), (.82, .965, z), (.72, .95, z)] for z in (.62, .55)], 'Negro')
# ---------- Estribo ----------
lofteo('Estribo', [[(.80, .125, z), (.886 - r, .125, z), (.886 - r, .17, z), (.868 - r, .215, z), (.80, .225, z)] for z, r in ((.925, .012), (.85, 0), (-.8, 0), (-.89, .012))], 'Pintura', angulo=30)
# ---------- Alerón ----------
def placa(y, x, z0, z1, g=.024): return [(x - g, y, z1 + .02), (x - g, y, z0 - .03), (x - g * .4, y, z0), (x + g * .6, y, z0 - .02), (x + g, y, z1 + .03), (x + g * .5, y, z1)]
lofteo('AleronP', [placa(.955, .665, -1.50, -2.0), placa(1.0, .7, -1.5, -2.02), placa(1.05, .715, -1.52, -2.035), placa(1.12, .69, -1.555, -2.035), placa(1.2, .652, -1.6, -2.03), placa(1.238, .63, -1.64, -2.02, .018)], 'Pintura', angulo=35)
def ala(x, y): return [(x, y - .006, -1.70), (x, y - .016, -1.85), (x, y - .008, -2.03), (x, y + .008, -2.035), (x, y + .016, -1.88), (x, y + .008, -1.71)]
lofteo('Aleron', [ala(-.64, 1.222), ala(-.3, 1.23), ala(0, 1.232), ala(.3, 1.23), ala(.64, 1.222)], 'Pintura', espejo=False, angulo=40)
def labio(x, y): return [(x, y - .03, -1.86), (x, y - .03, -2.03), (x, y + .02, -2.045), (x, y + .024, -2.0), (x, y + .008, -1.86)]
lofteo('Labio', [labio(-.69, .97), labio(-.4, .99), labio(0, .994), labio(.4, .99), labio(.69, .97)], 'Pintura', espejo=False, angulo=30); caja('FrenoAlto', (-.12, .992, -2.052), (.12, 1.01, -2.03), 'Freno', espejo=False)
# ---------- Bajos ----------
caja('Bajos', (-.52, .19, -1.6), (.52, .5, 1.9), 'Interior', espejo=False); lofteo('Difusor', [[(-.5, y, z), (.5, y, z), (.5, .42, z), (-.5, .42, z)] for y, z in ((.31, -2.03), (.23, -1.65))], 'Interior', espejo=False)

# ---------- Rueda (centrada en el origen, cara exterior hacia +x) y cáliper ----------
def torno(nombre, perfil, mat, n=28, ang=40):
    v = [(x, r * math.sin(a), r * math.cos(a)) for a in [k / n * 2 * math.pi for k in range(n)] for x, r in perfil]; m = len(perfil)
    return objeto(nombre, v, [(k*m + j, ((k+1) % n)*m + j, ((k+1) % n)*m + j + 1, k*m + j + 1) for k in range(n) for j in range(m - 1)], mat, espejo=False, angulo=ang)
R = []
R.append(torno('Llanta', [(-.09, .2), (-.112, .25), (-.108, .305), (-.085, RUEDA), (.085, RUEDA), (.108, .305), (.114, .262), (.104, .25)], 'Goma'))
R.append(torno('Aro', [(-.09, .2), (.04, .215), (.092, .226), (.106, .236), (.108, .25), (.1, .254)], 'Gris')); R.append(torno('Fondo', [(.0, .001), (.0, .218)], 'Interior', 20)); R.append(torno('Disco', [(.012, .001), (.012, .165), (.0, .165)], 'Gris', 24))
R.append(torno('Masa', [(.02, .088), (.085, .084), (.1, .072), (.104, .001)], 'Oro', 20))
for k in range(10):
    a = k * math.pi / 5; c, s = math.cos(a), math.sin(a)
    def rayo(r, w, x0, x1): return [(x0, r * c - t * w * s, r * s + t * w * c) for t in (-1, 1)] + [(x1, r * c - t * w * .55 * s, r * s + t * w * .55 * c) for t in (1, -1)]
    R.append(lofteo('Rayo', [rayo(.07, .021, .04, .1), rayo(.14, .015, .05, .098), rayo(.232, .0115, .06, .102)], 'Oro', espejo=False, angulo=25))
an = [math.radians(g) for g in range(8, 73, 8)]  # hacia atrás y arriba
caliper = lofteo('Caliper', [[(x, r * math.sin(a), -r * math.cos(a)) for x, r in ((.0, .125), (.055, .13), (.055, .2), (.0, .205))] for a in an], 'Rojo', espejo=False, angulo=35)

# ---------- Sombreado y unión: Carro, Rueda, Caliper ----------
def terminar(objs, nombre):
    for o in objs:
        for p in o.data.polygons: p.use_smooth = True
        o.data.set_sharp_from_angle(angle=math.radians(o['angulo']))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = nombre; return o
otros = [o for o in bpy.data.objects if o not in R and o is not caliper]
rueda = terminar(R, 'Rueda'); caliper = terminar([caliper], 'Caliper'); carro = terminar(otros, 'Carro')
for o in (carro, rueda, caliper): o.data.calc_loop_triangles(); print('TRIANGULOS', o.name, len(o.data.loop_triangles))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=os.path.join(AQUI, '..', 'src', 'carro.glb'), export_format='GLB', use_selection=True, export_apply=True, export_texcoords=False, export_yup=True, export_animations=False)

# ---------- Escena para verlo en Blender: ruedas puestas, luces y cámara ----------
rueda.hide_render = caliper.hide_render = True; rueda.hide_viewport = caliper.hide_viewport = True
for x in (1, -1):
    for z in EJES:
        for o in (rueda, caliper): c = o.copy(); c.hide_render = c.hide_viewport = False; c.location = B((x * .775, RUEDA, z)); c.scale.x = x; bpy.context.collection.objects.link(c)
w = bpy.data.worlds.new('Mundo'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .37, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
for p, e in (((4, 6, 4), 500), ((-4, 5, -5), 500), ((5, 3, -3), 200)): l = bpy.data.lights.new('Luz', 'AREA'); l.energy = e; l.size = 4; o = bpy.data.objects.new('Luz', l); o.location = B(p); o.rotation_euler = (B((0, .6, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
cam = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara')); bpy.context.collection.objects.link(cam); s = bpy.context.scene; s.camera = cam
def camara(p, a, lente): cam.location = B(p); cam.rotation_euler = (B(a) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lente
camara((3.6, 1.7, -5), (0, .6, 0), 50); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'carro.blend'))
if FOTOS:
    s.render.engine = next(e for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT') if e in s.render.bl_rna.properties['engine'].enum_items); s.render.resolution_x, s.render.resolution_y = 960, 540; s.view_settings.view_transform = 'Standard'; s.eevee.taa_render_samples = 16
    for n, p, a, k in (('lateral', (12, .65, .08), (0, .65, .08), 88), ('trasera', (0, 1.0, -8), (0, .72, 0), 62), ('alternativa', (3.7, 1.35, -5.6), (.1, .62, -.1), 50), ('frente', (0, 1.0, 8), (0, .72, 0), 62), ('tresfrente', (3.4, 1.5, 5.2), (0, .55, .1), 50)): camara(p, a, k); s.render.filepath = os.path.join(FOTOS, n + '.png'); bpy.ops.render.render(write_still=True)
