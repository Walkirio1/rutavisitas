# Auto (hatch)
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from base import *
HX, HY, ZB, ZT, R = .90, 2.08, .26, 1.46, .20


def techo(y):
    xs = [-3, -2.08, -1.72, -1.52, -.98, -.75, .10, .32, .98, 1.12, 1.6, 2.08, 3]
    zs = [.9, .93, 1.00, 1.04, 1.40, 1.45, 1.47, 1.42, .98, .945, .90, .78, .6]
    return np.interp(y, xs, zs)


P, T = caja(HX, HY, (ZT - ZB) / 2, R, 15, 46, 15)
x, y, z = P.T
z = z + (ZT + ZB) / 2
z = ZB + (z - ZB) / (ZT - ZB) * (techo(y) - ZB)
cab = suave(.88, 1.40, z)
x = x * (1 - .20 * cab) * (1 - .05 * (1 - suave(.25, .6, z)))
x = x * (1 - .15 * suave(1.2, 2.08, y) ** 1.4 - .10 * suave(1.2, 2.08, -y) ** 1.4)
y = y - .16 * suave(1.0, 2.08, y) * (np.abs(x) / HX) ** 2.2 + .08 * suave(1.2, 2.08, -y) * (np.abs(x) / HX) ** 2.2
P = np.stack([x, y, z], 1)
n = normales(P, T)
ax = np.abs(x)
cost = np.where(np.abs(n[:, 0]) > .5, 1., -.2)
m = lisa(len(P))
arriba = (n[:, 2] - .3) * .5
vi = np.minimum(poli(ax, y, [(-.2, .30), (.60, .27), (.71, .94), (-.2, 1.03)]), arriba)
vi = np.maximum(vi, np.minimum(poli(ax, y, [(-.2, -.97), (.60, -.95), (.68, -1.50), (-.2, -1.56)]), arriba))
la = poli(y, z, [(-1.22, 1.00), (-.86, 1.32), (.12, 1.35), (.72, .98)])
la = np.minimum(la, -tramo(y, z, -.25, .9, -.25, 1.5, .035))
m[:, C('vidrio')] = np.maximum(vi, np.minimum(la, cost))
frente = np.where((n[:, 1] > .4) & (y > 1.4), 1., -.2)
osc = .40 - z
for yr in (1.28, -1.28):
    osc = np.maximum(osc, np.minimum(.40 - np.hypot(y - yr, z - .32), np.where(np.abs(n[:, 0]) > .4, 1., -.1)))
osc = np.maximum(osc, np.minimum(poli(ax, z, [(-.2, .48), (-.2, .64), (.44, .64), (.40, .48)]), frente))
m[:, C('oscuro')] = osc
m[:, C('faro')] = np.minimum(poli(ax, z, [(.46, .64), (.48, .76), (.82, .84), (.84, .70), (.72, .62)]), np.where(y > 1.5, 1., -.2))
m[:, C('rojo')] = np.minimum(poli(ax, z, [(.42, .72), (.42, .86), (.95, .90), (.95, .70)]), np.where(y < -1.75, 1., -.2))
li = np.full(len(P), -1.)
for s in [((.78, .46), (.74, .95)), ((-.25, .46), (-.25, .98)), ((-1.02, .60), (-1.10, .98))]:
    li = np.maximum(li, np.minimum(tramo(y, z, *s[0], *s[1], .012), cost))
li = np.maximum(li, np.minimum(tramo(ax, y, .72, 1.05, .55, 1.95, .012), np.where(n[:, 2] > .5, 1., -.2)))
m[:, C('linea')] = li
m[:, C('metal')] = np.minimum(np.maximum(tramo(y, z, -.02, .86, -.16, .86, .024), tramo(y, z, -.80, .88, -.94, .88, .024)), cost)
sumar(P, T, m)
for lx in (.80, -.80):
    for ly in (1.28, -1.28):
        rueda(lx, ly, .90)
for s in (1, -1):
    bloque(s * .97, .62, 1.02, .11, .06, .08, .05, s * -.25)
bloque(0, -2.06, .60, .22, .02, .055, .012, 0, 2, metal=1)
pin(-.16, .30, techo, .045)
guardar(4.25, 1.8)
