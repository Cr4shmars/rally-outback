# Construye el carro blanco (hatchback de rally de 3 puertas) a partir de "plano.jpeg" y lo exporta al juego. Sin marcas.
#   blender -b --factory-startup -P blender/carro_blanco.py -- [carpeta para fotos de revisión]
# Medidas del plano, en metros: largo 4.362, ancho 1.82, alto 1.43 (alerón), batalla 2.615, vías 1.55.
import sys, os, math; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from taller import *
EJES = (1.32, -1.295); RUEDA = .3265; VIA = .775
material('Pintura', (232, 234, 236), .1, .35); material('Cristal', (18, 22, 28), .2, .06); material('Negro', (24, 25, 28), 0, .55); material('Interior', (10, 11, 13), 0, .9)
material('Faro', (240, 238, 226), 0, .3, .3); material('Freno', (232, 38, 28), 0, .35, .2); material('Vino', (104, 14, 16), 0, .35); material('Malla', (46, 48, 53), .2, .6)
material('Blanco', (238, 238, 236), .1, .35); material('Gris', (126, 129, 134), .4, .45); material('Plata', (198, 200, 204), .5, .3); material('Goma', (27, 27, 29), 0, .85); material('Jaula', (176, 180, 186), .2, .5); material('Asiento', (34, 36, 42), 0, .85)

# ---------- Carrocería baja ----------
hombro = curva((2.2, .645), (2.05, .695), (1.9, .738), (1.7, .79), (1.5, .825), (1.3, .846), (1.1, .84), (.85, .846), (.3, .876), (0, .895), (-.5, .943), (-1.0, .975), (-1.5, .985), (-1.8, .975), (-2.0, .955))
centro = curva((2.2, .662), (2.15, .705), (2.05, .757), (1.9, .815), (1.7, .875), (1.5, .92), (1.3, .955), (1.15, .975), (.8, .98), (-1.5, .985), (-1.8, .96), (-2.0, .945))
bajo = curva((2.2, .19), (1.7, .155), (.9, .15), (-.9, .15), (-1.7, .18), (-2.05, .205), (-2.12, .22))
frenteZ = recta((.19, 2.19), (.245, 2.17), (.375, 2.19), (.5, 2.2), (.6, 2.195), (.645, 2.205), (.665, 2.19))
colaZ = recta((.2, -2.03), (.25, -2.09), (.3, -2.11), (.4, -2.127), (.5, -2.095), (.58, -2.09), (.62, -2.04), (.67, -2.0), (.75, -1.99), (.87, -1.985), (.9, -2.015), (.955, -2.01))
VS = [0, .04, .08, .15, .24, .33, .42, .5, .57, .62, .67, .74, .8, .86, .92, .96, 1]
FR = [(0, 0), (.22, .004), (.42, .012), (.55, .038), (.66, .085), (.77, .14), (.87, .215), (.94, .31), (.985, .45)]
CO = [(.995, .46), (.98, .36), (.935, .27), (.85, .19), (.73, .115), (.6, .062), (.45, .03), (.25, .01), (0, 0)]
NL = 56
def ancho(z, y, v):
    w = recta((.15, .85), (.235, .845), (.42, .85), (.72, .85), (.8, .83), (.86, .80), (.92, .775), (1, .76))(y - .1 * paso(.2, -.9, z))
    f = paso(1.35, 1.68, z); w = mezcla(w, recta((.2, .905), (.6, .905), (.7, .86), (.78, .79), (.85, .765))(y), f)  # el frente llega al ancho total
    return w - .03 * paso(-1.2, -1.95, z)
def pared(i, v):
    zf, zr = frenteZ(mezcla(.19, .665, v)), colaZ(mezcla(.2, .955, v))
    if i < len(FR): k, d = FR[i]; z = zf - d
    elif i < len(FR) + NL: k = None; z = mezcla(zf - .45, zr + .46, (i - len(FR) + 1) / (NL + 1))
    else: k, d = CO[i - len(FR) - NL]; z = zr + d
    y = mezcla(bajo(z), hombro(z), v); w = ancho(z, y, v); return (w if k is None else k * w, y, z)
NU = len(FR) + NL + len(CO); TT = [.08, .2, .4, .7, 1]; filas = []
for i in range(NU):
    f = [pared(i, v) for v in VS]; x, y, z = f[-1]; zc = z - .02 * paso(1.7, 2.2, z) + .01 * paso(-1.7, -2, z)
    for t in TT: zz = mezcla(z, zc, t); f.append((x * (1 - t), mezcla(hombro(zz), centro(zz), math.sin(t * math.pi / 2) ** .8), zz))
    f.insert(0, (0, f[0][1], f[0][2] * .98)); filas.append(f)
casco = objeto('Casco', [p for f in filas for p in f], rejilla(None, NU, len(filas[0])), 'Pintura', angulo=30)

# ---------- Cabina: parabrisas, techo y portón en una sola lámina ----------
parabrisas = curva((.84, 1.42), (.965, 1.175), (1.08, .915), (1.225, .605), (1.30, .44)); porton = curva((.84, -1.99), (.95, -1.985), (1.08, -1.85), (1.2, -1.72), (1.30, -1.62))
techo = curva((.44, 1.302), (.28, 1.36), (.1, 1.405), (-.1, 1.434), (-.3, 1.446), (-.6, 1.44), (-1.0, 1.41), (-1.3, 1.37), (-1.62, 1.31)); cabW = curva((.84, .768), (.87, .757), (.95, .725), (1.0, .703), (1.1, .667), (1.2, .634), (1.30, .585))
HS = [0, .08, .16, .27, .4, .52, .65, .78, .9, 1]; CF = [(0, 0), (.3, .01), (.5, .028), (.68, .052), (.83, .082), (.93, .112), (.985, .165)]; CC = [(.99, .34), (.955, .22), (.86, .13), (.7, .07), (.5, .03), (.3, .01), (0, 0)]; NC = 30
CAPA = [(.05, .33), (.11, .54), (.2, .71), (.36, .86), (.62, .96), (1, 1)]
def cab(i, h):
    y = mezcla(.84, 1.30, h); zf, zr = parabrisas(y), porton(y); s = mezcla(1, .6, h)
    if i < len(CF): k, d = CF[i]; z = zf - d * s
    elif i < len(CF) + NC: k = 1; z = mezcla(zf - .165 * s, zr + .34 * s, (i - len(CF) + 1) / (NC + 1))
    else: k, d = CC[i - len(CF) - NC]; z = zr + d * s
    return (k * cabW(y) * (1 - .05 * h * paso(-.8, -1.6, z)), y, z)
filas = []
for i in range(len(CF) + NC + len(CC)):
    f = [cab(i, h) for h in HS]; x, y, z = f[-1]
    for t, a in CAPA: f.append((x * (1 - t), mezcla(y, max(y, techo(z)), a), z))
    filas.append(f)
cabina = objeto('Cabina', [p for f in filas for p in f], rejilla(None, len(filas), len(filas[0])), 'Pintura', angulo=40)
cortar(casco, caja('c', (-.72, .34, -1.5), (.72, 1.3, 1.08), 'Interior', espejo=False)); cortar(casco, caja('c', (-.5, .5, -1.84), (.5, 1.3, -1.45), 'Interior', espejo=False))

# ---------- Salpicaderas anchas: paneles aparte, como en el plano ----------
def aleta(nombre, poly, filo, x0, x1):
    """panel lateral: contorno visto de lado, con canto biselado"""
    return lofteo(nombre, [[(x, y, z) for z, y in p] for x, p in ((x0, poly), (x1 - .055, poly), (x1 - .022, crecer(poly, -.012)), (x1 - .006, crecer(poly, -.03)), (x1, crecer(poly, -.05)))], 'Pintura', angulo=filo)
aD = [(.842, .115), (.862, .42), (.88, .56), (.885, .7), (.862, .8), (.87, .84), (1.1, .842), (1.35, .828), (1.5, .8), (1.62, .735), (1.72, .6), (1.74, .115)]
aT = [(-.77, .115), (-.755, .41), (-.8, .55), (-.9, .69), (-1.04, .79), (-1.2, .832), (-1.45, .836), (-1.73, .824), (-1.862, .48), (-1.73, .45), (-1.72, .17)]
aletas = [aleta('AletaD', aD, 28, .7, .91), aleta('AletaT', aT, 28, .7, .91)]
for e, o in zip(EJES, aletas):
    hueco = [(e + .415 * math.cos(a), .345 + .415 * math.sin(a)) for a in [math.pi * k / 24 for k in range(25)]] + [(e - .415, -.2), (e + .415, -.2)]
    for q in (casco, o): cortar(q, lofteo('c', [[(x, y, z) for z, y in hueco] for x in (.5, 1.3)], 'Interior'))
preparar(casco, cabina, *aletas)
for e in EJES:  # guardafangos interiores: tapan la cabina vista desde la rueda
    an = [math.pi * k / 16 for k in range(17)]; anillo = lambda r: [(.345 + r * math.sin(a), e + r * math.cos(a)) for a in an]
    lofteo('Tunel', [[(x, y, z) for y, z in [(.13, e + .412)] + anillo(.412) + [(.13, e - .412), (.13, e - .43)] + anillo(.43)[::-1] + [(.13, e + .43)]] for x in (.47, .84)], 'Interior', angulo=50)
    lofteo('Pared', [[(x, y, z) for y, z in [(.13, e + .43)] + anillo(.43) + [(.13, e - .43)]] for x in (.45, .47)], 'Interior', angulo=50)
def linea(nombre, pts, proy, g=.011, mat='Negro', sube=.006, espejo=True):
    """como la del taller, con malla más fina para seguir las curvas sin cortarse"""
    for (a, b), (c, d) in zip(pts, pts[1:]):
        n = math.hypot(c - a, d - b); u, w = (c - a) / n, (d - b) / n; e = g * .3; a, b, c, d = a - u * e, b - w * e, c + u * e, d + w * e; p, q = -w * g / 2, u * g / 2
        calca(nombre, [(a + p, b + q), (c + p, d + q), (c - p, d - q), (a - p, b - q)], proy, mat, sube, .035, espejo)

# ---------- Cristales: se abre el hueco en la lámina y se pone el vidrio con su marco ----------
def dentro(p, poly):
    r = False
    for (a, b), (c, d) in zip(poly, poly[1:] + poly[:1]):
        if (b > p[1]) != (d > p[1]) and p[0] < (c - a) * (p[1] - b) / (d - b) + a: r = not r
    return r
def abrir(o, poly, hacia):
    """quita de la lámina lo que cae dentro del polígono; hacia: 0 costados, 1 frente, -1 atrás"""
    bm = bmesh.new(); bm.from_mesh(o.data); en = (lambda c: (c[2], c[1])) if hacia == 0 else (lambda c: (c[0], c[1]))
    def vale(f): n = J(f.normal); c = J(f.calc_center_median()); return (abs(n[0]) > .45 and abs(c[0]) > .4) if hacia == 0 else (n[2] * hacia > .25 and c[2] * hacia > 0)
    for (a, b), (c, d) in zip(poly, poly[1:] + poly[:1]):
        fs = [f for f in bm.faces if vale(f)]; g = list({x for f in fs for x in [f, *f.edges, *f.verts]})
        co, no = ((0, b, a), (0, c - a, -(d - b))) if hacia == 0 else ((a, b, 0), (-(d - b), c - a, 0))
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=B(co), plane_no=B(no).normalized(), dist=1e-5)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if vale(f) and dentro(en(J(f.calc_center_median())), poly)], context='FACES'); bm.to_mesh(o.data); bm.free()
def marco(nombre, poly, proy, g=.016, mat='Negro', espejo=True, sube=.004):
    q = crecer(poly, g)
    for i in range(len(poly)): j = (i + 1) % len(poly); calca(nombre, [poly[i], poly[j], q[j], q[i]], proy, mat, sube, .06, espejo)
vD = [(.655, .905), (.612, 1.095), (.3, 1.232), (.1, 1.282), (-.12, 1.306), (-.468, 1.31), (-.415, .985)]
vA = [(.98, .878), (.665, 1.068), (.705, .902)]
vT = [(-.602, 1.05), (-.625, 1.298), (-.9, 1.268), (-1.2, 1.215), (-1.385, 1.172), (-1.32, 1.118), (-1.18, 1.065), (-1.0, 1.052)]
pb = [(-.635, .972), (.635, .972), (.575, 1.225), (.3, 1.258), (0, 1.27), (-.3, 1.258), (-.575, 1.225)]
md = [(-.42, .965), (.42, .965), (.52, 1.01), (.57, 1.085), (.5, 1.15), (.25, 1.172), (-.25, 1.172), (-.5, 1.15), (-.57, 1.085), (-.52, 1.01)]
for n, p in (('VidrioD', vD), ('VidrioA', vA), ('VidrioT', vT)): calca(n, p, LADO, 'Cristal', -.003); marco(n + 'M', p, LADO)
calca('Parabrisas', pb, DELANTE, 'Cristal', -.003, espejo=False); marco('ParabrisasM', pb, DELANTE, espejo=False); calca('Medallon', md, ATRAS, 'Cristal', -.003, espejo=False); marco('MedallonM', md, ATRAS, espejo=False)
calca('Visera', [(-.572, 1.24), (-.3, 1.274), (0, 1.286), (.3, 1.274), (.572, 1.24), (.545, 1.3), (.3, 1.33), (0, 1.342), (-.3, 1.33), (-.545, 1.3)], DELANTE, 'Negro', .009, .03, espejo=False)
for p, h in ((vD, 0), (vA, 0), (vT, 0), (pb, 1), (md, -1)): abrir(cabina, p, h)
def forro(o, g=.018):
    """cara interior oscura, para que la cabina no se vea hueca"""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); ns = {v: v.normal.copy() for v in bm.verts}
    for v, n in ns.items(): v.co -= n * g
    bmesh.ops.reverse_faces(bm, faces=bm.faces); me = bpy.data.meshes.new('Forro'); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(MATS['Interior']); q = bpy.data.objects.new('Forro', me); bpy.context.collection.objects.link(q); q['angulo'] = 40
forro(cabina)

# ---------- Costados ----------
linea('Pilar', [(-.548, 1.335), (-.5, .975)], LADO); linea('Junta', [(-.5, .97), (-.53, .86), (-.522, .74), (-.505, .6), (-.473, .4), (-.44, .315), (-.385, .275), (-.3, .262), (.83, .24)], LADO)
linea('Marco', [(1.03, .876), (.64, 1.105), (.3, 1.262), (.1, 1.31), (-.12, 1.333), (-.5, 1.34), (-.9, 1.3), (-1.2, 1.25), (-1.425, 1.18), (-1.34, 1.1), (-1.18, 1.038), (-1.0, 1.02), (-.42, .967), (.3, .905), (1.03, .863), (1.03, .876)], LADO, .013)
linea('Nervio', [(-1.36, .92), (-1.0, .9), (-.3, .84), (.3, .775), (.85, .717)], LADO, .007, 'Gris'); linea('Nervio', [(-.74, .392), (-.2, .355), (.4, .305), (.77, .283)], LADO, .007, 'Gris')
calca('ManijaF', [(-.285 + .072 * math.cos(a), .83 + .05 * math.sin(a)) for a in [k * math.pi / 8 for k in range(16)]], LADO, 'Gris', .004, .04)
calca('Manija', [(-.415, .822), (-.4, .815), (-.19, .806), (-.172, .82), (-.18, .834), (-.39, .853), (-.412, .845)], LADO, 'Pintura', .02, .06)
lofteo('Estribo', [[(.78, .148, z), (.872, .148, z), (.872, .19, z), (.856, .236, z), (.78, .24, z)] for z in (.9, -.8)], 'Pintura', angulo=25); lofteo('EstriboN', [[(.76, .125, z), (.878, .125, z), (.878, .15, z), (.76, .15, z)] for z in (.88, -.86)], 'Negro', angulo=25)
linea('AletaL', [(-.905, .69), (-1.0, .685)], LADO, .007); linea('AletaL', [(-.862, .2), (-.868, .4), (-.9, .55), (-1.0, .685), (-1.12, .775), (-1.29, .806), (-1.72, .806)], LADO, .007, 'Gris')
linea('AletaL', [(.862, .42), (.93, .415)], LADO, .007)

# ---------- Frente ----------
par = [(0, .655), (.33, .65), (.42, .605), (.562, .455), (.512, .368), (0, .35)]; pin = [(0, .635), (.32, .632), (.405, .59), (.538, .455), (.5, .388), (0, .37)]
cierra = lambda p: list(p) + [(-x, y) for x, y in reversed(p) if x > 0]
calca('ParrillaM', cierra(par), DELANTE, 'Negro', .007, .035, espejo=False); calca('ParrillaF', cierra(pin), DELANTE, 'Interior', .012, .035, espejo=False)
calca('ParrillaMalla', cierra([(0, .528), (.27, .53), (.425, .557), (.53, .455), (.495, .393), (0, .375)]), DELANTE, 'Malla', .017, .035, espejo=False)
for k in range(-13, 14):  # rejilla en rombos
    for s in (1, -1):
        p, q = (k * .042 - s * .08, .38), (k * .042 + s * .08, .525)
        if dentro(p, cierra(pin)) and dentro(q, cierra(pin)): linea('Rombo', [p, q], DELANTE, .005, 'Interior', .021, espejo=False)
linea('ParrillaB', [(-.32, .427), (.32, .427)], DELANTE, .01, 'Negro', .023, espejo=False); linea('ParrillaB', [(-.425, .557), (-.27, .53), (.27, .53), (.425, .557)], DELANTE, .012, 'Negro', .023, espejo=False); linea('ParrillaB', [(.26, .528), (.36, .378)], DELANTE, .009, 'Negro', .023)
calca('Radiador', cierra([(0, .338), (.385, .338), (.475, .196), (0, .196)]), DELANTE, 'Interior', .006, espejo=False); calca('Intercooler', cierra([(0, .33), (.31, .33), (.31, .2), (0, .2)]), DELANTE, 'Gris', .01, espejo=False)
for k in range(6): linea('Lama', [(-.31, .213 + k * .021), (.31, .213 + k * .021)], DELANTE, .008, 'Interior', .014, espejo=False)
nb = [(.585, .43), (.785, .44), (.822, .28), (.805, .242), (.602, .226), (.537, .325)]; calca('NieblaM', nb, DELANTE, 'Negro', .005); calca('NieblaF', crecer(nb, -.022), DELANTE, 'Interior', .009); linea('NieblaL', [(.625, .405), (.642, .262)], DELANTE, .008, 'Malla', .013)
calca('Faro', [(.728, .285), (.752, .28), (.762, .3), (.758, .375), (.742, .388), (.728, .37)], DELANTE, 'Faro', .015, .05)
linea('DefensaD', [(.57, .455), (.7, .465), (.84, .478), (.885, .525)], DELANTE, .008, 'Gris'); linea('DefensaD', [(.40, .335), (.49, .19)], DELANTE, .009); linea('DefensaD', [(.49, .19), (.8, .197), (.87, .215)], DELANTE, .007, 'Gris')
fa = [(.43, .665), (.505, .603), (.62, .62), (.71, .642), (.76, .675), (.774, .73), (.766, .778), (.745, .808), (.6, .757)]
calca('FaroM', crecer(fa, .01), DELANTE, 'Negro', .007, .03); calca('FaroF', fa, DELANTE, 'Malla', .013, .03)
def disco(c, y, ra, ry, n=16): return [(c + ra * math.cos(a), y + ry * math.sin(a)) for a in [2 * math.pi * k / n for k in range(n)]]
for x, y, rx, ry in ((.678, .7, .044, .044), (.572, .668, .044, .034), (.497, .663, .013, .013)): calca('FaroA', disco(x, y, rx * 1.18, ry * 1.18), DELANTE, 'Gris', .017, .03); calca('Faro', disco(x, y, rx, ry), DELANTE, 'Faro', .021, .03)
# Cofre: salidas de aire, nervios, seguros y junta
rv = [(.5, 1.765), (.655, 1.6), (.7, 1.345), (.655, 1.33), (.545, 1.38), (.46, 1.71)]; calca('RespiroM', rv, ARRIBA, 'Negro', .004); calca('RespiroF', crecer(rv, -.02), ARRIBA, 'Malla', .008)
for k in range(6): t = .15 + k * .14; linea('RespiroL', [(mezcla(.492, .575, t), mezcla(1.7, 1.385, t)), (mezcla(.53, .665, t ** .6), mezcla(1.715, 1.37, t))], ARRIBA, .007, 'Interior', .011)
linea('NervioC', [(.145, 1.98), (.2, 1.7), (.235, 1.33)], ARRIBA, .007, 'Gris'); linea('Cofre', [(0, 2.09), (.25, 2.078), (.405, 2.055)], ARRIBA, .008); linea('Cofre', [(.735, 1.53), (.755, 1.3), (.765, 1.12)], ARRIBA, .008)
for x, z in ((.39, 1.93), (.29, 1.41)): calca('Seguro', disco(x, z, .028, .02, 10), ARRIBA, 'Gris', .01)
# Labio inferior con el contorno de la vista superior
borde = [(0, 2.235), (.38, 2.226), (.5, 2.198), (.6, 2.15), (.7, 2.095), (.8, 2.015), (.86, 1.93), (.9, 1.8), (.908, 1.74)]
lofteo('Labio', [[(x, .115, 1.72), (x, .115, z - .012), (x, .128, z), (x, .185, z), (x, .2, z - .015), (x, .2, 1.72)] for x, z in borde], 'Negro', angulo=30)

# ---------- Parte trasera ----------
E2 = esquina(.3, -1.45); e2 = lambda x, z, y: (E2.ang(x, z), y)
cal = [e2(.578, -2.0, .895), e2(.622, -1.98, .797), e2(.765, -1.87, .79), e2(.80, -1.735, .842), e2(.8, -1.64, .89), e2(.8, -1.47, .905), e2(.8, -1.382, .945), e2(.77, -1.45, .98), e2(.74, -1.61, .998), e2(.71, -1.68, 1.04), e2(.655, -1.88, .998)]
calca('CalaveraM', crecer(cal, .011), E2, 'Negro', .007, .03); calca('Calavera', cal, E2, 'Vino', .013, .03)
calca('Freno', [e2(.602, -2.0, .885), e2(.636, -1.975, .812), e2(.745, -1.89, .808), e2(.775, -1.8, .87), e2(.76, -1.84, .93), e2(.7, -1.93, .9)], E2, 'Freno', .02, .03); calca('FrenoN', [e2(.645, -1.97, .86), e2(.655, -1.965, .835), e2(.735, -1.9, .832), e2(.74, -1.89, .866)], E2, 'Blanco', .026, .03)
linea('Porton', [(0, .85), (.562, .85)], ATRAS, .009); linea('Porton', [(.585, .79), (.48, .615), (.445, .582), (.4, .574), (0, .572)], ATRAS, .009)
pl = [(0, .84), (.348, .84), (.378, .788), (.268, .658), (0, .652)]; calca('PlacaM', cierra(pl), ATRAS, 'Gris', .006, .035, espejo=False); calca('Placa', crecer(cierra(pl), -.008), ATRAS, 'Pintura', .012, .035, espejo=False)
linea('DefensaT', [(0, .533), (.72, .533)], ATRAS, .006, 'Gris'); calca('Reflejante', [(.432, .473), (.728, .464), (.765, .439), (.458, .45)], ATRAS, 'Vino', .006)
linea('DefensaT', [(.7, .285), (.785, .3), (.77, .41), (.6, .418)], ATRAS, .008); linea('DefensaT', [(-1.95, .487), (-1.87, .478), (-1.75, .455)], LADO, .008)
calca('DifusorM', cierra([(0, .402), (.53, .402), (.6, .37), (.705, .222), (0, .222)]), ATRAS, 'Negro', .007, .035, espejo=False); linea('DifusorL', [(-.66, .21), (-.57, .345), (-.52, .372), (.52, .372), (.57, .345), (.66, .21)], ATRAS, .012, 'Pintura', .015, espejo=False)
calca('DifusorC', cierra([(0, .338), (.18, .338), (.075, .256), (0, .256)]), ATRAS, 'Malla', .013, espejo=False)
for x in (.262, .5): lofteo('Aleta', [[(x - .012, .18, z), (x + .012, .18, z), (x + .01, y, z), (x - .01, y, z)] for z, y in ((-1.95, .32), (-2.09, .315), (-2.124, .27))], 'Negro')
def tubo(nombre, cx, cy, r, z0, z1, mat, n=18): return lofteo(nombre, [[(cx + r * math.cos(a), cy + r * math.sin(a), z) for a in [j / n * 2 * math.pi for j in range(n)]] for z in (z0, z1)], mat, espejo=False)
tubo('EscapeA', -.39, .245, .07, -2.0, -2.118, 'Interior'); tubo('Escape', -.39, .24, .046, -2.0, -2.124, 'Plata'); tubo('EscapeN', -.39, .24, .037, -2.1, -2.127, 'Interior')
va = [(.8, .505), (.868, .505), (.875, .765), (.862, .782), (.775, .772)]; calca('VentilaM', va, ATRAS, 'Negro', .004); calca('VentilaF', crecer(va, -.01), ATRAS, 'Interior', .007)
for k in range(11): linea('VentilaL', [(.8, .525 + k * .0225), (.864, .525 + k * .0225)], ATRAS, .007, 'Malla', .011)

# ---------- Alerón ----------
arco = curva((0, 0), (.2, -.004), (.35, -.016), (.47, -.036), (.54, -.062), (.585, -.1), (.612, -.15)); barrido = curva((0, 0), (.3, .012), (.45, .03), (.55, .055), (.612, .09)); XS = [0, .12, .24, .35, .43, .5, .55, .585, .61]
def plano(nombre, sec, kx=1, mat='Pintura', cae=1): return lofteo(nombre, [[(x * kx, y + arco(abs(x)) * cae, z + barrido(abs(x))) for z, y in sec] for x in [-v for v in reversed(XS[1:])] + XS], mat, espejo=False, angulo=30)
plano('AlaSup', [(-1.8, 1.365), (-1.822, 1.405), (-1.95, 1.424), (-2.1, 1.432), (-2.115, 1.418), (-1.97, 1.385), (-1.84, 1.342)]); plano('AlaInf', [(-1.95, 1.183), (-1.965, 1.2), (-2.09, 1.266), (-2.1, 1.25), (-1.98, 1.18)], .985, 'Negro', .42)
plano('LabioTecho', [(-1.52, 1.322), (-1.66, 1.318), (-1.705, 1.3), (-1.7, 1.275), (-1.56, 1.25)], .93, 'Pintura', .55)
px = recta((1.04, .632), (1.2, .626), (1.28, .602), (1.345, .562), (1.43, .485)); pe = [(-1.575, 1.082), (-1.7, 1.24), (-1.79, 1.347), (-1.955, 1.347), (-2.03, 1.395), (-2.045, 1.35), (-2.0, 1.25), (-1.955, 1.15), (-1.912, 1.07)]
def subdividir(p, n=4): return [(mezcla(a, c, k / n), mezcla(b, d, k / n)) for (a, b), (c, d) in zip(p, p[1:] + p[:1]) for k in range(n)]
lofteo('PlacaAla', [[(px(y) + g, y, z) for z, y in subdividir(pe)] for g in (-.011, .011)], 'Pintura', angulo=25)
lofteo('PlacaBase', [[(x, 1.21, -1.5), (x, 1.295, -1.63), (x, 1.25, -1.73), (x, 1.15, -1.64)] for x in (.5, .622)], 'Pintura', angulo=25)
for x in (.2, .47): lofteo('Costilla', [[(x + g, y + arco(x) * .9, z + barrido(x)) for z, y in ((-1.88, 1.34), (-2.07, 1.41), (-2.085, 1.27), (-1.96, 1.2))] for g in (-.008, .008)], 'Negro')

# ---------- Techo, antena y espejos ----------
lofteo('TomaTecho', [boca(-.2, .19, 1.42, 1.472, .02), boca(-.08, .205, 1.41, 1.48, .025), boca(.08, .21, 1.38, 1.466, .025), boca(.2, .205, 1.35, 1.437, .025), boca(.29, .195, 1.335, 1.405, .025)], 'Pintura', espejo=False, angulo=40); lofteo('TomaTechoB', [boca(.28, .175, 1.357, 1.388, .012), boca(.297, .175, 1.355, 1.387, .012)], 'Interior', espejo=False)
lofteo('Antena', [[(-g, y, z - g), (g, y, z - g), (g, y, z + g), (-g, y, z + g)] for y, z, g in ((1.385, -1.17, .016), (1.41, -1.175, .008), (1.42, -1.178, .004), (1.595, -1.215, .003))], 'Negro', espejo=False)
def retrovisor(z, k): return [(x * k + .83 * (1 - k), y * k + .967 * (1 - k), z) for x, y in ((.765, .925), (.8, .92), (.85, .928), (.89, .95), (.9, .975), (.888, 1.0), (.85, 1.014), (.79, 1.012), (.765, .998))]
lofteo('Espejo', [retrovisor(.51, .5), retrovisor(.485, .82), retrovisor(.43, 1), retrovisor(.35, 1), retrovisor(.335, .95)], 'Pintura', angulo=40); lofteo('EspejoV', [retrovisor(.336, .86), retrovisor(.33, .86)], 'Negro')
lofteo('EspejoP', [[(.72, .85, z), (.765, .85, z), (.835, .93, z), (.775, .935, z)] for z in (.46, .4)], 'Negro')

# ---------- Interior: jaula, asientos, tablero y volante ----------
def tubos(pts, r=.017, mat='Jaula', espejo=True, n=7):
    secs = []
    for i, p in enumerate(pts):
        v = Vector(p); t = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized(); u = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); w = u.cross(t)
        secs.append([tuple(v + (u * math.cos(a) + w * math.sin(a)) * r) for a in [2 * math.pi * k / n for k in range(n)]])
    return lofteo('Jaula', secs, mat, espejo=espejo, angulo=60)
tubos([(.63, .4, -.52), (.62, .95, -.5), (.555, 1.26, -.48), (.5, 1.345, -.48), (.3, 1.385, -.48), (0, 1.395, -.48)]); tubos([(.555, 1.27, -.48), (.55, 1.25, .1), (.545, 1.2, .38), (.6, 1.05, .68), (.65, .9, .92), (.66, .5, .95)]); tubos([(.52, 1.21, .4), (0, 1.27, .42)])
tubos([(.52, 1.31, -.5), (.56, 1.12, -1.15), (.58, .85, -1.6)]); tubos([(.6, .6, -.52), (-.52, 1.3, -.5)]); tubos([(.42, 1.18, -1.45), (-.3, .8, -1.7)]); tubos([(.62, .92, -.5), (0, .92, -.5)]); tubos([(.6, .62, .75), (.57, 1.2, .3)], .014); tubos([(.45, 1.35, -.45), (0, 1.3, .3)], .014)
lofteo('Respaldo', [[(.33 - w, y, z), (.33 + w, y, z), (.33 + w, y, z - .1), (.33 - w, y, z - .1)] for y, z, w in ((.42, -.12, .2), (.7, -.2, .24), (.95, -.27, .25), (1.06, -.3, .17), (1.17, -.32, .15), (1.2, -.33, .1))], 'Asiento', angulo=35); lofteo('Base', [[(.11, .34, z), (.55, .34, z), (.55, y, z), (.11, y, z)] for z, y in ((-.2, .44), (.3, .5))], 'Asiento', angulo=35)
lofteo('Tablero', [[(-.7, .6, z), (.7, .6, z), (.68, y, z), (-.68, y, z)] for z, y in ((.55, .86), (.62, .92), (1.06, .9))], 'Interior', espejo=False, angulo=35); caja('Piso', (-.72, .3, -1.84), (.72, .36, 1.05), 'Interior', espejo=False)
tubos([(.33 + .165 * math.cos(a), .95 + .155 * math.sin(a), .47 + .05 * math.sin(a)) for a in [2 * math.pi * k / 20 for k in range(21)]], .013, 'Negro', False, 6); tubos([(.17, .95, .47), (.33, .93, .5), (.49, .95, .47)], .012, 'Gris', False, 5); tubos([(.33, .93, .5), (.33, .85, .65)], .02, 'Gris', False, 6)
# ---------- Bajos y loderas ----------
caja('Bajos', (-.62, .125, -1.75), (.62, .33, 1.9), 'Interior', espejo=False); lofteo('BajosT', [[(-w, y, z), (w, y, z), (w, y + .06, z), (-w, y + .06, z)] for z, y, w in ((-1.7, .13, .62), (-1.95, .175, .6), (-2.075, .178, .42))], 'Negro', espejo=False)
for z0, z1, x0 in ((.935, .9, .68), (-1.715, -1.755, .655)): lofteo('Lodera', [[(x0, y, z), (.9, y, z), (.9, y, z - .016), (x0, y, z - .016)] for y, z in ((.44, z0), (.25, mezcla(z0, z1, .35)), (.065, z1))], 'Negro', angulo=40)

# ---------- Rueda: doce pares de rayos, plato con cinco birlos ----------
R = [torno('Llanta', [(-.085, .22), (-.11, .245), (-.11, .29), (-.095, RUEDA - .004), (-.05, RUEDA), (.05, RUEDA), (.095, RUEDA - .004), (.11, .29), (.112, .25), (.1, .228)], 'Goma', 36), torno('Aro', [(-.085, .22), (.05, .196), (.085, .2), (.1, .212), (.105, .226), (.098, .232)], 'Blanco', 36),
     torno('Fondo', [(.0, .001), (.0, .205)], 'Interior', 24), torno('Disco', [(.012, .07), (.012, .165), (.0, .165)], 'Gris', 24), torno('Masa', [(.03, .128), (.068, .124), (.074, .112), (.066, .06), (.066, .042), (.05, .04), (.05, .001)], 'Blanco', 24), torno('Centro', [(.052, .038), (.053, .001)], 'Interior', 14)]
for k in range(12):
    for s in (-1, 1):
        a = math.radians(15 + 30 * k + s * 2.6); b = math.radians(15 + 30 * k + s * 4.6)
        def rayo(r, g, w, x0, x1): c, q = math.cos(g), math.sin(g); return [(x0, r * c - t * w * q, r * q + t * w * c) for t in (-1, 1)] + [(x1, r * c - t * w * .7 * q, r * q + t * w * .7 * c) for t in (1, -1)]
        R.append(lofteo('Rayo', [rayo(.115, b, .0055, .035, .07), rayo(.206, a, .0055, .05, .092)], 'Blanco', espejo=False, angulo=25))
for k in range(5): a = 2 * math.pi * k / 5; R.append(objeto('Birlo', [(.0745, .088 * math.cos(a) + .012 * math.cos(b), .088 * math.sin(a) + .012 * math.sin(b)) for b in [math.pi * j / 4 for j in range(8)]], [tuple(range(8))], 'Interior', espejo=False, recalc=False))
for k in range(36):  # tacos de grava
    a = 2 * math.pi * k / 36; c, s = math.cos(a), math.sin(a); x = .052 if k % 2 else -.052
    R.append(lofteo('Taco', [[(x + dx, r * c - t * s, r * s + t * c) for dx, t in ((-.045, -.015), (.045, -.015), (.045, .015), (-.045, .015))] for r in (RUEDA - .006, RUEDA + .003)], 'Goma', espejo=False))
caliper = lofteo('Caliper', [[(x, r * math.sin(a), -r * math.cos(a)) for x, r in ((.0, .125), (.035, .13), (.035, .185), (.0, .19))] for a in [math.radians(g) for g in range(8, 73, 8)]], 'Gris', espejo=False, angulo=35)
entregar([o for o in bpy.data.objects if o not in R and o is not caliper], R, caliper, 'carro_blanco', EJES, VIA, RUEDA)

# ---------- Vistas planas, para superponerlas al plano ----------
if FOTOS:
    s = bpy.context.scene; c = s.camera; c.data.type = 'ORTHO'; s.render.engine = 'BLENDER_WORKBENCH'; s.render.film_transparent = True; s.display.shading.light = 'STUDIO'; s.display.shading.color_type = 'MATERIAL'; s.display.shading.show_cavity = True; s.display.shading.show_object_outline = True
    for n, p, a, w, h, arriba in (('v-lado', (9, .8, .05), (0, .8, .05), 4.6, 1.7, 0), ('v-frente', (0, .75, 9), (0, .75, 0), 2, 1.5, 0), ('v-atras', (0, .75, -9), (0, .75, 0), 2, 1.5, 0), ('v-arriba', (0, 9, .05), (0, 0, .05), 4.6, 2.1, 1)):
        c.location = B(p); c.rotation_euler = (0, 0, math.radians(90)) if arriba else (B(a) - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.ortho_scale = max(w, h); s.render.resolution_x = 1600; s.render.resolution_y = round(1600 * h / w); s.render.filepath = os.path.join(FOTOS, n + '.png'); bpy.ops.render.render(write_still=True)
