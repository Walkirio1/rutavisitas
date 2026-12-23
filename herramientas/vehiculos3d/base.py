# Piezas comunes de los vehículos 3D. Uso: blender -b -P traffic.py -- salida.json
# x derecha, y adelante, z arriba (metros). Cada vértice lleva "distancias" a los bordes de vidrios, faros, etc.:
# el dibujo las corta en el celular y los bordes quedan nítidos con pocos triángulos.
import base64
import json
import math
import sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

CANALES = ['vidrio', 'oscuro', 'faro', 'rojo', 'linea', 'logo', 'blanco', 'metal']
V, F, M = [], [], []  # posiciones, triángulos, máscaras (metros; >0 adentro)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def eje(h, r, n):
    a = np.radians([15, 30, 45])
    borde = (h - r) + r * np.tan(a)
    med = np.linspace(-(h - r), h - r, n)
    return np.concatenate([-borde[::-1], med, borde])


def caja(hx, hy, hz, r, nx, ny, nz):
    """caja redondeada centrada en el origen"""
    ex, ey, ez = eje(hx, r, nx), eje(hy, r, ny), eje(hz, r, nz)
    vs, fs = [], []

    def cara(A, B, f, dado):
        b = len(vs)
        for q in B:
            for p in A:
                vs.append(f(p, q))
        n = len(A)
        for j in range(len(B) - 1):
            for i in range(n - 1):
                a = b + j * n + i
                c = [a, a + 1, a + n + 1, a + n]
                if dado:
                    c = c[::-1]
                fs.extend([(c[0], c[1], c[2]), (c[0], c[2], c[3])])
    cara(ex, ey, lambda p, q: (p, q, hz), 0)
    cara(ex, ey, lambda p, q: (p, q, -hz), 1)
    cara(ey, ez, lambda p, q: (hx, p, q), 0)
    cara(ey, ez, lambda p, q: (-hx, p, q), 1)
    cara(ex, ez, lambda p, q: (p, hy, q), 1)
    cara(ex, ez, lambda p, q: (p, -hy, q), 0)
    P = np.array(vs, float)
    h = np.array([hx, hy, hz]) - r
    c = np.clip(P, -h, h)
    d = P - c
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    P = c + d * r
    # unir los bordes repetidos
    _, i, inv = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    T = inv[np.array(fs)]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    return P[i], T


def sumar(P, T, mask):
    b = sum(len(v) for v in V)
    V.append(P)
    F.append(np.asarray(T) + b)
    M.append(mask)


def lisa(n, **k):
    m = np.full((n, len(CANALES)), -1.)
    for c, v in k.items():
        m[:, CANALES.index(c)] = v
    return m


def poli(px, py, pts, r=.05):
    """distancia con signo a un polígono de puntas redondeadas (positiva adentro)"""
    pts = np.array(pts, float)
    d = np.full(px.shape, 1e9)
    dentro = np.zeros(px.shape, bool)
    for (ax, ay), (bx, by) in zip(pts, np.roll(pts, -1, 0)):
        ex, ey = bx - ax, by - ay
        t = np.clip(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, np.hypot(px - ax - t * ex, py - ay - t * ey))
        cr = ((ay > py) != (by > py))
        with np.errstate(divide='ignore', invalid='ignore'):
            dentro ^= cr & (px < (bx - ax) * (py - ay) / (by - ay) + ax)
    return np.where(dentro, d, -d) + r * 0


def tramo(px, py, ax, ay, bx, by, medio):
    ex, ey = bx - ax, by - ay
    t = np.clip(((px - ax) * ex + (py - ay) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1)
    return medio - np.hypot(px - ax - t * ex, py - ay - t * ey)


C = CANALES.index


def normales(P, T):
    n = np.zeros_like(P)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3):
        np.add.at(n, T[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


# ── RUEDAS
def rueda(lx, ly, e=1.):
    N = 20
    s = 1 if lx > 0 else -1
    per = [(-.11, .0), (-.11, .33), (-.08, .355), (.08, .355), (.112, .33), (.115, .245), (.085, .225), (.075, .06), (.095, .05), (.095, 0)]
    mat = ['oscuro'] * 6 + ['metal'] * 4
    vs, ms, ts = [], [], []
    for (a, r), q in zip(per, mat):
        for i in range(N):
            t = 2 * math.pi * i / N
            rr = r
            vs.append((lx + s * a, ly + e * rr * math.cos(t), .355 * e + e * rr * math.sin(t)))
            ms.append(q)
    for j in range(len(per) - 1):
        for i in range(N):
            a, b = j * N + i, j * N + (i + 1) % N
            c = [a, b, b + N, a + N]
            if s > 0:
                c = c[::-1]
            ts += [(c[0], c[1], c[2]), (c[0], c[2], c[3])]
    mm = lisa(len(vs))
    for i, q in enumerate(ms):
        mm[i, C(q)] = 1
    # rayos de la llanta
    for i in range(len(vs)):
        if ms[i] == 'metal' and i // N in (6, 7) and (i % N) % 4 in (0, 1):
            mm[i, C('oscuro')] = .3
    sumar(np.array(vs), np.array(ts), mm)


def bloque(cx, cy, cz, hx, hy, hz, r, rot=0, seg=2, **k):
    P, T = caja(hx, hy, hz, r, seg, seg, seg)
    c, s = math.cos(rot), math.sin(rot)
    P = np.stack([P[:, 0] * c - P[:, 1] * s, P[:, 0] * s + P[:, 1] * c, P[:, 2]], 1) + [cx, cy, cz]
    sumar(P, T, lisa(len(P), **k))


def chapa(pts, alto, dz, **k):
    """polígono apoyado en el techo; pts en (x,y), en abanico desde el centro"""
    p = np.array(pts, float)
    c = p.mean(0)
    q = np.vstack([c, p])
    P = np.column_stack([q, alto(q[:, 1]) + dz])
    n = len(p)
    sumar(P, np.array([(0, i + 1, (i + 1) % n + 1) for i in range(n)]), lisa(len(P), **k))


def pin(cy, rr, alto, dz=.012):
    """logo: pin con tilde, centrado en cy"""
    e = rr / .5
    pts = [(rr * math.cos(t), cy + rr * math.sin(t)) for t in np.linspace(math.radians(-25), math.radians(205), 24)] + [(-.30 * e, cy - .52 * e), (0, cy - .95 * e), (.30 * e, cy - .52 * e)]
    chapa(pts, alto, dz, logo=1)
    g = .068 * e
    for a, b in (((-.23, .02), (-.06, -.17)), ((-.06, -.17), (.25, .19))):
        a, b = np.array(a) * e + [0, cy], np.array(b) * e + [0, cy]
        ang = math.atan2(*(b - a)[::-1])
        p = [tuple(b + g * np.array([math.cos(ang + t), math.sin(ang + t)])) for t in np.linspace(-math.pi / 2, math.pi / 2, 7)]
        p += [tuple(a + g * np.array([math.cos(ang + t), math.sin(ang + t)])) for t in np.linspace(math.pi / 2, 3 * math.pi / 2, 7)]
        chapa(p, alto, dz + .010, blanco=1)


def guardar(largo, ancho, faros=1):
    # ── JUNTAR, NORMALES Y SOMBRA DE CONTACTO (rayos hacia el cielo)
    P, T, m = np.vstack(V), np.vstack(F), np.vstack(M)
    # vecinos juntos en el archivo: comprime mejor
    T = T[np.argsort(T.min(1), kind='stable')]
    n = np.zeros_like(P)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3):
        np.add.at(n, T[:, k], fn)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    piso = np.array([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], float)
    b = len(P)
    arbol = BVHTree.FromPolygons([tuple(p) for p in np.vstack([P, piso])], [tuple(int(i) for i in t) for t in T] + [(b, b + 1, b + 2), (b, b + 2, b + 3)])
    rng = np.random.default_rng(3)
    N = 72
    i = np.arange(N) + .5
    ph, th = np.arccos(1 - 2 * i / N), math.pi * (1 + 5 ** .5) * i
    esf = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
    ao = np.zeros(len(P))
    for k in range(len(P)):
        w = esf @ n[k]
        o = Vector(P[k] + n[k] * .015)
        s = t = 0
        for d, c in zip(esf, w):
            if c > .05:
                t += c
                h = arbol.ray_cast(o, Vector(d), 3.0)
                if h[0] is None:
                    s += c
                elif h[2] == len(T) or h[2] == len(T) + 1:
                    s += c * .55  # el asfalto devuelve algo de luz
        ao[k] = s / t if t else 1

    RANGO = .16
    q = lambda a: np.clip(np.round(a), -32767, 32767).astype('<i2')
    pos = q(P / 3 * 32767)
    B = np.zeros((len(P), 20), 'u1')
    B[:, 0:6] = pos.view('u1').reshape(-1, 6)
    B[:, 6] = np.round(ao * 255)
    B[:, 8:11] = np.round(n * 127).astype('i1').view('u1')
    B[:, 12:20] = np.round((np.clip(m, -RANGO, RANGO) / RANGO * .5 + .5) * 255)
    assert len(P) < 65536
    json.dump({'v': base64.b64encode(B.T.tobytes()).decode(), 'i': base64.b64encode(np.diff(T.ravel(), prepend=0).astype('<i2' if len(P) < 32768 else '<i4').tobytes()).decode(), 'largo': largo, 'ancho': ancho, 'faros': faros}, open(sys.argv[sys.argv.index('--') + 1], 'w'), separators=(',', ':'))
    vol = np.einsum('ij,ij->i', P[T[:, 0]], fn).sum() / 6
    print('LISTO vertices', len(P), 'triangulos', len(T), 'volumen', round(float(vol), 2), 'caja', P.min(0).round(2), P.max(0).round(2), 'sombra', ao.min().round(2), ao.mean().round(2))
