# Chata (pickup)
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from base import *
HX, HY, ZB, ZT, R = .95, 2.50, .36, 1.74, .16


def techo(y):
    xs = [-3, -2.5, -.62, -.55, -.42, -.25, .42, .62, 1.18, 1.34, 1.9, 2.5, 3]
    zs = [1.10, 1.10, 1.10, 1.12, 1.62, 1.71, 1.74, 1.68, 1.18, 1.13, 1.10, .98, .8]
    return np.interp(y, xs, zs)


P, T = caja(HX, HY, (ZT - ZB) / 2, R, 17, 58, 15)
x, y, z = P.T
z = z + (ZT + ZB) / 2
arr = z > ZT - .10
z = ZB + (z - ZB) / (ZT - ZB) * (techo(y) - ZB)
cab = suave(1.08, 1.70, z)
x = x * (1 - .17 * cab)
x = x * (1 - .11 * suave(1.6, 2.5, y) ** 1.4)
y = y - .12 * suave(1.4, 2.5, y) * (np.abs(x) / HX) ** 2.2
ax = np.abs(x)
hueco = np.minimum(np.minimum(.80 - ax, -.66 - y), y + 2.36)
z = np.where(arr & (hueco > 0), np.maximum(.70, z - hueco * 9), z)
P = np.stack([x, y, z], 1)
n = normales(P, T)
cost = np.where(np.abs(n[:, 0]) > .5, 1., -.2) * np.where(arr & (y < -.6), -1, 1)
m = lisa(len(P))
arriba = (n[:, 2] - .3) * .5
vi = np.minimum(poli(ax, y, [(-.2, .60), (.66, .56), (.76, 1.12), (-.2, 1.21)]), arriba)
vi = np.maximum(vi, np.minimum(poli(ax, z, [(-.2, 1.24), (-.2, 1.58), (.60, 1.58), (.66, 1.24)]), np.where((n[:, 1] < -.3) & (y > -.7), 1., -.2)))
la = poli(y, z, [(-.34, 1.20), (-.30, 1.58), (.36, 1.60), (.86, 1.18)])
m[:, C('vidrio')] = np.maximum(vi, np.minimum(la, np.where(np.abs(n[:, 0]) > .5, 1., -.2)))
osc = .52 - z
for yr in (1.55, -1.50):
    osc = np.maximum(osc, np.minimum(.48 - np.hypot(y - yr, z - .40), np.where((np.abs(n[:, 0]) > .4) & ~arr, 1., -.1)))
frente = np.where((n[:, 1] > .4) & (y > 1.7), 1., -.2)
osc = np.maximum(osc, np.minimum(poli(ax, z, [(-.2, .66), (-.2, .88), (.46, .88), (.46, .66)]), frente))
osc = np.maximum(osc, np.where(arr, hueco, -1))
m[:, C('oscuro')] = osc
m[:, C('faro')] = np.minimum(poli(ax, z, [(.52, .72), (.52, .90), (.88, .97), (.90, .76)]), np.where(y > 1.9, 1., -.2))
m[:, C('rojo')] = np.minimum(poli(ax, z, [(.76, .72), (.76, 1.02), (1.1, 1.02), (1.1, .72)]), np.where(y < -2.32, 1., -.2))
li = np.full(len(P), -1.)
for s in [((1.02, .58), (.94, 1.15)), ((-.30, .58), (-.30, 1.18)), ((-.56, .58), (-.56, 1.08))]:
    li = np.maximum(li, np.minimum(tramo(y, z, *s[0], *s[1], .013), cost))
li = np.maximum(li, np.minimum(tramo(ax, y, .74, 1.3, .58, 2.35, .013), np.where(n[:, 2] > .5, 1., -.2)))
m[:, C('linea')] = li
m[:, C('metal')] = np.minimum(tramo(y, z, -.06, 1.02, -.20, 1.02, .026), cost)
sumar(P, T, m)
for lx in (.86, -.86):
    for ly in (1.55, -1.50):
        rueda(lx, ly, 1.08)
for s in (1, -1):
    bloque(s * 1.05, .90, 1.24, .12, .06, .11, .05, s * -.25, oscuro=1)
    bloque(s * .70, -.62, 1.36, .035, .035, .28, .03, 0, oscuro=1)
bloque(0, -.62, 1.64, .735, .035, .035, .03, 0, 3, oscuro=1)
bloque(0, -2.52, .58, .82, .07, .08, .05, 0, 3, metal=1)
pin(.16, .235, techo, .04)
guardar(5.05, 1.95)
