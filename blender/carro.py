# Construye el carro en Blender y lo exporta al juego.
#   blender -b --factory-startup -P blender/carro.py -- [carpeta para fotos de revisión]
# Medidas en metros con los ejes del juego: x a los lados, y arriba, z hacia el frente. Se arma la mitad y se refleja.
import sys, os, math; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from taller import *
EJES = (1.33, -1.3); RUEDA = .333
def lat(px, py): return (1.33 - (px - 500) / 324, (911 - py) / 324)  # pixel de la referencia lateral -> (z, y)
material('Pintura', (4, 92, 232), .2, .35); material('Cristal', (14, 16, 20), .2, .08); material('Negro', (20, 21, 24), 0, .6); material('Interior', (7, 7, 9), 0, .9)
material('Faro', (240, 234, 214), 0, .3, .3); material('Freno', (236, 62, 38), 0, .4, .2); material('Naranja', (255, 138, 84), 0, .4); material('Blanco', (222, 220, 208), 0, .4)
material('Oro', (190, 145, 32), .3, .4); material('Gris', (120, 122, 126), .4, .45); material('Rojo', (214, 34, 24), 0, .45); material('Goma', (27, 27, 29), 0, .85)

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
for e in EJES:
    R, n = .388, 28; an = [k / n * 2 * math.pi for k in range(n)]; cortar(casco, lofteo('c', [[(x, .33 + R * math.sin(a), e + R * math.cos(a)) for a in an] for x in (.5, 1.2)], 'Interior'))
cortar(casco, prisma(sim([(.5, .205), (.44, .335)]), 2.03, 2.4)); cortar(casco, prisma(sim([(.13, .535), (.175, .665)]), 1.9, 2.4))

# ---------- Calcas: polígonos proyectados sobre la lámina ----------
preparar(casco, cabina)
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
lofteo('Toma', [boca(.93, .17, .9, .945, .012), boca(1.08, .2, .88, .975), boca(1.25, .225, .86, .995), boca(1.38, .235, .86, .99), boca(1.43, .235, .86, .975)], 'Pintura', espejo=False, angulo=40); lofteo('TomaBoca', [boca(1.42, .2, .885, .96, .02), boca(1.436, .2, .885, .96, .02)], 'Interior', espejo=False)
# ---------- Espejos ----------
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

otros = [o for o in bpy.data.objects if o not in R and o is not caliper]
entregar(otros, R, caliper, 'carro', EJES, .775, RUEDA)
