# Traffic
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from base import *
HX, HY, ZB, ZT, R = .97, 2.42, .30, 1.98, .20


def techo(y):
    xs = [-3, -2.42, -1.2, .55, .78, .95, 1.62, 1.80, 2.05, 2.42, 3]
    zs = [1.95, 1.95, 1.98, 1.985, 1.955, 1.86, 1.29, 1.19, 1.13, .99, .8]
    return np.interp(y, xs, zs)


# ── CARROCERÍA
P, T = caja(HX, HY, (ZT - ZB) / 2, R, 15, 46, 17)
x, y, z = P.T
z = z + (ZT + ZB) / 2
zn = (z - ZB) / (ZT - ZB)
z = ZB + zn * (techo(y) - ZB)
alto = suave(1.05, 2.0, z)
x = x * (1 - .115 * alto - .02 * (1 - suave(.3, .7, z)))
x = x * (1 - .13 * suave(1.55, 2.42, y) ** 1.5 - .02 * suave(1.9, 2.42, -y))
y = y - .13 * suave(1.2, 2.42, y) * (np.abs(x) / HX) ** 2.2  # trompa curva
y = y + .06 * suave(1.9, 2.42, -y) * alto
P = np.stack([x, y, z], 1)
n = normales(P, T)
ax = np.abs(x)
lado = np.abs(n[:, 0])
esl = np.where(lado > .62, 0, (lado - .62) * .6)  # solo en los costados
m = lisa(len(P))
# parabrisas (sobre la parte inclinada)
pb = poli(ax, y, [(-.2, .90), (.70, .84), (.80, 1.60), (-.2, 1.70)])
m[:, C('vidrio')] = np.minimum(pb, (n[:, 2] - .25) * .5)
# ventanilla del conductor y ventanita
v1 = poli(y, z, [(.10, 1.24), (.10, 1.77), (.70, 1.77), (1.30, 1.27), (1.24, 1.22)])
m[:, C('vidrio')] = np.maximum(m[:, C('vidrio')], np.minimum(v1, esl + (lado > .62) * 1.))
# vidrios de atrás
atras = np.where(n[:, 1] < -.6, 1., -.2)
v2 = poli(ax, z, [(.07, 1.20), (.07, 1.72), (.68, 1.72), (.76, 1.20)])
m[:, C('vidrio')] = np.maximum(m[:, C('vidrio')], np.minimum(v2, atras))
# plástico oscuro: zócalo, paragolpes, arcos de rueda y parrilla
frente = np.where((n[:, 1] > .45) & (y > 1.7), 1., -.2)
osc = .50 - z
for yr in (1.47, -1.47):
    osc = np.maximum(osc, np.minimum(.47 - np.hypot(y - yr, z - .36), np.where(lado > .45, 1., -.1)))
osc = np.maximum(osc, np.minimum(poli(ax, z, [(-.2, .66), (-.2, .80), (.42, .80), (.38, .66)]), frente))
m[:, C('oscuro')] = osc
# faros y luces
m[:, C('faro')] = np.minimum(poli(ax, z, [(.47, .70), (.50, .86), (.86, .98), (.90, .78), (.80, .70)]), np.where((y > 1.75), 1., -.2))
m[:, C('rojo')] = np.minimum(poli(ax, z, [(.80, .72), (.80, 1.42), (1.1, 1.42), (1.1, .72)]), np.where(y < -2.2, 1., -.2 + 0 * y))
# líneas de puertas (costado), portón y capot
an = .012
li = np.full(len(P), -1.)
cost = np.where(lado > .55, 1., -.2)
for s in [((1.42, .56), (1.36, 1.22)), ((.03, .56), (.03, 1.83)), ((-1.02, .60), (-1.02, 1.83)), ((-1.02, 1.05), (-2.2, 1.05))]:
    li = np.maximum(li, np.minimum(tramo(y, z, *s[0], *s[1], an), cost))
li = np.maximum(li, np.minimum(tramo(ax, z, 0, .56, 0, 1.9, an), atras))
li = np.maximum(li, np.minimum(tramo(ax, y, .78, 1.78, .60, 2.3, an), np.where(n[:, 2] > .5, 1., -.2)))
m[:, C('linea')] = li
m[:, C('metal')] = np.minimum(np.maximum(tramo(y, z, .16, 1.10, .32, 1.10, .028), tramo(y, z, -.16, 1.10, -.32, 1.10, .028)), cost)
sumar(P, T, m)

for lx in (.875, -.875):
    for ly in (1.47, -1.47):
        rueda(lx, ly)
for s in (1, -1):
    bloque(s * 1.13, 1.20, 1.36, .12, .06, .17, .055, s * -.25, oscuro=1)
    bloque(s * 1.0, 1.21, 1.25, .08, .03, .03, .025, 0, oscuro=1)
bloque(0, -2.42, .47, .84, .07, .10, .06, 0, 3, oscuro=1)
bloque(0, -2.45, .86, .22, .012, .055, .01, 0, 2, metal=1)
pin(-.42, .50, techo)
guardar(4.9, 2.0)
