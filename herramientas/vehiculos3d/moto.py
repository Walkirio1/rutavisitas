# Moto de reparto con conductor
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from base import *


def esfera(c, r, esc=(1, 1, 1), N=18, f=None, **k):
    vs, ts = [], []
    for j in range(N // 2 + 1):
        a = math.pi * j / (N // 2)
        for i in range(N):
            t = 2 * math.pi * i / N
            vs.append((math.sin(a) * math.cos(t), math.sin(a) * math.sin(t), math.cos(a)))
    for j in range(N // 2):
        for i in range(N):
            a, b = j * N + i, j * N + (i + 1) % N
            ts += [(a, a + N, b + N), (a, b + N, b)]
    U = np.array(vs)
    mm = lisa(len(U), **k)
    if f:
        f(U, mm)
    sumar(U * r * np.array(esc) + np.array(c), np.array(ts), mm)


def caps(a, b, r1, r2=None, N=12, **k):
    a, b = np.array(a, float), np.array(b, float)
    r2 = r1 if r2 is None else r2
    u = (b - a) / np.linalg.norm(b - a)
    p = np.cross(u, [0, 0, 1] if abs(u[2]) < .9 else [1, 0, 0])
    p /= np.linalg.norm(p)
    q = np.cross(u, p)
    vs, ts, M = [], [], 4
    an = [(a, r1, math.pi / 2 * (1 - j / M)) for j in range(M + 1)] + [(b, r2, -math.pi / 2 * j / M) for j in range(M + 1)]
    for c, r, t in an:
        for i in range(N):
            w = 2 * math.pi * i / N
            vs.append(c - u * r * math.sin(t) + (p * math.cos(w) + q * math.sin(w)) * r * math.cos(t))
    for j in range(len(an) - 1):
        for i in range(N):
            x, y = j * N + i, j * N + (i + 1) % N
            ts += [(x, y, y + N), (x, y + N, x + N)]
    sumar(np.array(vs), np.array(ts), lisa(len(vs), **k))


def cubierta(ly, r=.31, g=.075, N=26, S=8):
    vs, ts = [], []
    for i in range(N):
        t = 2 * math.pi * i / N
        for j in range(S):
            w = 2 * math.pi * j / S
            R = r + g * math.cos(w)
            vs.append((g * math.sin(w), ly + R * math.cos(t), r + g + R * math.sin(t)))
    for i in range(N):
        for j in range(S):
            a, b = i * S + j, i * S + (j + 1) % S
            c, d = (i + 1) % N * S + j, (i + 1) % N * S + (j + 1) % S
            ts += [(a, d, c), (a, b, d)]
    sumar(np.array(vs), np.array(ts), lisa(len(vs), oscuro=1))
    caps((-.07, ly, r + g), (.07, ly, r + g), .10, metal=1)
    for k in range(5):
        t = 2 * math.pi * k / 5
        caps((0, ly, r + g), (0, ly + r * math.cos(t), r + g + r * math.sin(t)), .026, N=6, metal=1)


cubierta(.74)
cubierta(-.68)
for s in (1, -1):
    caps((s * .11, .74, .385), (s * .10, .46, 1.02), .035, metal=1)
    caps((s * .09, .46, 1.04), (s * .42, .34, 1.12), .032, oscuro=1)
    caps((s * .33, .37, 1.11), (s * .43, .33, 1.12), .045, oscuro=1)
    caps((s * .30, .42, 1.12), (s * .36, .48, 1.27), .014, N=6, oscuro=1)
    esfera((s * .37, .49, 1.29), .075, (1, .35, .7), 12, oscuro=1)
    caps((s * .13, -.68, .385), (s * .12, -.10, .48), .045, oscuro=1)
    # conductor
    caps((s * .13, -.22, .86), (s * .25, .22, .74), .115, .095, oscuro=1)
    caps((s * .25, .22, .74), (s * .20, .02, .36), .09, .07, oscuro=1)
    caps((s * .20, -.02, .33), (s * .20, .16, .33), .07, oscuro=1)
    caps((s * .22, -.14, 1.34), (s * .34, .08, 1.13), .085, .07, linea=1)
    caps((s * .34, .08, 1.13), (s * .38, .34, 1.15), .07, .055, linea=1)
    esfera((s * .38, .35, 1.15), .065, N=10, oscuro=1)
caps((.17, -.70, .42), (.17, -.25, .36), .06, .05, metal=1)
bloque(0, .02, .50, .15, .22, .17, .08, 0, 3, oscuro=1)
bloque(0, .22, .80, .17, .27, .13, .11, 0, 4)
bloque(0, -.42, .78, .15, .36, .06, .05, 0, 4, oscuro=1)
bloque(0, -.66, .66, .13, .22, .07, .06, 0, 3)
bloque(0, .74, .80, .085, .24, .025, .02, 0, 3)
bloque(0, .50, 1.02, .16, .10, .14, .08, 0, 3)
esfera((0, .59, 1.01), .095, (1, .45, .9), 14, faro=1)
caps((0, -.24, .92), (0, -.12, 1.30), .19, .20, linea=1)
bloque(0, -.13, 1.33, .25, .11, .10, .09, 0, 3, linea=1)


def visera(U, mm):
    mm[:, C('vidrio')] = np.minimum(.30 - np.abs(U[:, 2] + .02), U[:, 1] - .25) * .6
    mm[:, C('linea')] = np.minimum(.08 - np.abs(U[:, 0]), U[:, 2] - .35) * .6


esfera((0, -.04, 1.63), .20, (.92, 1.08, 1.02), 28, visera)
# caja de reparto
bloque(0, -.76, 1.14, .30, .29, .29, .05, 0, 5)
bloque(0, -.76, 1.31, .31, .30, .018, .015, 0, 3, linea=1)
bloque(0, -1.07, .80, .11, .03, .045, .02, 0, 2, rojo=1)
bloque(0, -.62, .83, .10, .20, .03, .02, 0, 2, oscuro=1)
pin(-.70, .185, lambda y: np.full(np.shape(y), 1.43), .008)
guardar(2.6, .62)
