# Herramientas para modelar carros en Blender por script; las usan carro.py y carro_rojo.py.
# Medidas en metros con los ejes del juego: x a los lados, y arriba, z hacia el frente. Se arma la mitad y se refleja.
import bpy, bmesh, math, sys, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
AQUI = os.path.dirname(os.path.abspath(__file__)); FOTOS = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
bpy.ops.wm.read_factory_settings(use_empty=True)
def B(p): return Vector((p[0], -p[2], p[1]))            # juego -> Blender
def J(v): return (v[0], v[2], -v[1])                    # Blender -> juego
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

def cortar(o, c):
    m = o.modifiers.new('c', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name); bpy.data.objects.remove(c)
def prisma(poly, z0, z1): return lofteo('c', [[(x, y, z) for x, y in poly] for z in (z0, z1)], 'Interior', espejo=False)
sim = lambda p: p + [(-x, y) for x, y in reversed(p)]
def preparar(*objs):
    """lámina sobre la que se proyectan las calcas"""
    global ARBOL; bm = bmesh.new()
    for o in objs: bm.from_mesh(o.data)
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
def torno(nombre, perfil, mat, n=28, ang=40):
    v = [(x, r * math.sin(a), r * math.cos(a)) for a in [k / n * 2 * math.pi for k in range(n)] for x, r in perfil]; m = len(perfil)
    return objeto(nombre, v, [(k*m + j, ((k+1) % n)*m + j, ((k+1) % n)*m + j + 1, k*m + j + 1) for k in range(n) for j in range(m - 1)], mat, espejo=False, angulo=ang)
def boca(z, w, y0, y1, r=.03): return [(-w, y0, z), (w, y0, z), (w, y1 - r, z), (w - r * 1.3, y1, z), (0, y1 + .008, z), (-w + r * 1.3, y1, z), (-w, y1 - r, z)]
def ovalo(z, cx, cy, rx, ry, n=12): return [(cx + rx * abs(math.cos(a)) ** .75 * (1 if math.cos(a) > 0 else -1), cy + ry * abs(math.sin(a)) ** .75 * (1 if math.sin(a) > 0 else -1), z) for a in [k / n * 2 * math.pi for k in range(n)]]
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
def entregar(cuerpo, rueda, caliper, nombre, ejes, via, radio):
    """une las piezas, exporta src/<nombre>.glb y guarda blender/<nombre>.blend; con carpeta de fotos, las toma"""
    rueda = terminar(rueda, 'Rueda'); caliper = terminar([caliper], 'Caliper'); carro = terminar(cuerpo, 'Carro')
    for o in (carro, rueda, caliper): o.data.calc_loop_triangles(); print('TRIANGULOS', o.name, len(o.data.loop_triangles))
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=os.path.join(AQUI, '..', 'src', nombre + '.glb'), export_format='GLB', use_selection=True, export_apply=True, export_texcoords=False, export_yup=True, export_animations=False)

    # ---------- Escena para verlo en Blender: ruedas puestas, luces y cámara ----------
    rueda.hide_render = caliper.hide_render = True; rueda.hide_viewport = caliper.hide_viewport = True
    for x in (1, -1):
        for z in ejes:
            for o in (rueda, caliper): c = o.copy(); c.hide_render = c.hide_viewport = False; c.location = B((x * via, radio, z)); c.scale.x = x; bpy.context.collection.objects.link(c)
    w = bpy.data.worlds.new('Mundo'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .37, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
    for p, e in (((4, 6, 4), 500), ((-4, 5, -5), 500), ((5, 3, -3), 200)): l = bpy.data.lights.new('Luz', 'AREA'); l.energy = e; l.size = 4; o = bpy.data.objects.new('Luz', l); o.location = B(p); o.rotation_euler = (B((0, .6, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
    cam = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara')); bpy.context.collection.objects.link(cam); s = bpy.context.scene; s.camera = cam
    def camara(p, a, lente): cam.location = B(p); cam.rotation_euler = (B(a) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lente
    camara((3.6, 1.7, -5), (0, .6, 0), 50); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, nombre + '.blend'))
    if FOTOS:
        s.render.engine = next(e for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT') if e in s.render.bl_rna.properties['engine'].enum_items); s.render.resolution_x, s.render.resolution_y = 960, 540; s.view_settings.view_transform = 'Standard'; s.eevee.taa_render_samples = 16
        for n, p, a, k in (('lateral', (12, .65, .08), (0, .65, .08), 88), ('trasera', (0, 1.0, -8), (0, .72, 0), 62), ('alternativa', (3.7, 1.35, -5.6), (.1, .62, -.1), 50), ('frente', (0, 1.0, 8), (0, .72, 0), 62), ('tresfrente', (3.4, 1.5, 5.2), (0, .55, .1), 50)): camara(p, a, k); s.render.filepath = os.path.join(FOTOS, n + '.png'); bpy.ops.render.render(write_still=True)
