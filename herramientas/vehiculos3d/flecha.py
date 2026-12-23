# Flecha de navegación con volumen
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from base import *
A = np.array([(0, 2.1), (1.55, -1.75), (0, -.95), (-1.55, -1.75)], float)


def agrandar(p, d):
    c = p[:, None] * 0
    r = []
    n = len(p)
    for i in range(n):
        a, b, e = p[i - 1], p[i], p[(i + 1) % n]
        u, v = (b - a) / np.linalg.norm(b - a), (e - b) / np.linalg.norm(e - b)
        nu, nv = np.array([-u[1], u[0]]), np.array([-v[1], v[0]])
        bis = nu + nv
        r.append(b + bis / (bis @ bis) * 2 * d * 1.0)
    return np.array(r)


def redondo(p, r, k=6):
    out = []
    n = len(p)
    for i in range(n):
        a, b, e = p[i - 1], p[i], p[(i + 1) % n]
        q0 = b + (a - b) / np.linalg.norm(a - b) * r
        q1 = b + (e - b) / np.linalg.norm(e - b) * r
        for t in np.linspace(0, 1, k):
            out.append((1 - t) ** 2 * q0 + 2 * t * (1 - t) * b + t * t * q1)
    return np.array(out)


def lados(p):
    q = []
    for a, b in zip(p, np.roll(p, -1, 0)):
        k = max(1, int(np.linalg.norm(b - a) / .35))
        q += [a + (b - a) * j / k for j in range(k)]
    return np.array(q)


Z0 = .35
capas = [(0, 0, 'blanco'), (.10, .0, 'blanco'), (.10, .30, 'blanco'), (.05, .36, 'blanco'), (-.05, .38, 'blanco'), (-.05, .38, None), (-.16, .46, None)]
base = lados(redondo(A, .26))
cen = np.array([0, -.1])
N = len(base)
ani = []
for d, h, q in capas:
    e = 1 + d * .62
    ani.append((np.column_stack([(base - cen) * e + cen, np.full(N, Z0 + h)]), q))
for (a, qa), (b, qb) in zip(ani, ani[1:]):
    if qa != qb:
        continue
    vs, ts = np.vstack([a, b]), []
    for i in range(N):
        j = (i + 1) % N
        ts += [(i, j, j + N), (i, j + N, i + N)]
    sumar(vs, np.array(ts), lisa(len(vs), **({qa: 1} if qa else {})))
# lomo: dos caras inclinadas con filo al medio
tope = ani[-1][0]
filo = lambda y: Z0 + .46 + .42 * np.clip(1 - np.abs(y + .35) / 2.1, 0, 1)
for s in (1, -1):
    for i in range(N):
        a, b = tope[i], tope[(i + 1) % N]
        if (a[0] + b[0]) * s <= 0:
            continue
        def al(p):
            y = np.clip(p[1], -.88, 1.9)
            return np.array([0, y, filo(y)])
        c, d = al(a), al(b)
        q = np.array([a, b, d, c])
        if np.linalg.norm(c - d) < 1e-6:
            sumar(q[:3], np.array([(0, 1, 2)]), lisa(3))
        else:
            sumar(q, np.array([(0, 1, 2), (0, 2, 3)]), lisa(4))
b = ani[0][0]
sumar(np.vstack([[0, -.3, Z0], b]), np.array([(0, (i + 1) % N + 1, i + 1) for i in range(N)]), lisa(N + 1, blanco=1))
F[:] = [t[:, ::-1] for t in F]
guardar(4.0, 2.3, 0)
