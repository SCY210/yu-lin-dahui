"""四只圣诞灵宠的建模脚本（霜鹿劫礼 · 七夜，docs/PET_RAID.md）。
blender -b -P scripts/blender/xmas_pets.py -- <输出目录> [只做哪几只，如 pinehog-adult] [--blend 保存的 .blend]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math
import numpy as np
import bpy
import sculpt_kit as S
from sculpt_kit import (ell, cap, body, sphere, tube, tuft, torus, star, crystal, gift, bell, eye, blush, hit, surface, rot, hexc, unit, smooth, noise, TAU, Mesh)

BULBS = [0xff4b4b, 0xffc93c, 0x4f9dff, 0x4fdc7c, 0xff7ad0]
WHITE, SNOW = hexc(0xfffdf8), hexc(0xf4f9ff)


def mirror(fn):
    return [fn('L', -1), fn('R', 1)]


def ruff(m, pts, bone, length, width, c0, c1, down=(0, -1, .35), rng=None, jitter=.25, **k):
    """贴着身体表面的一圈毛簇"""
    out = []
    for p in pts:
        q, n = surface(m, p)
        d = unit(np.array(down, float) + n * .55 + rng.normal(size=3) * jitter)
        out.append(tuft(q - n * width * .3, d, length * rng.uniform(.8, 1.2), width, bone, c0, c1, bend=n * -.12 + np.array([0, -.1, 0]), up=n, **k))
    return out


def bulb(p, n, r, bone, col, lit=1.75):
    F = S.frame(n)
    col = np.clip(hexc(col) * (.93 + .07 * ((p[0] * 37.7 + p[1] * 53.1 + p[2] * 71.3) % 1)), 0, 1)
    q = np.array(p, float) + np.array(n) * r * .9
    return [sphere(q, [r, r * 1.35, r], bone, col, lit, 12, 8, F), sphere(np.array(p, float) + np.array(n) * r * .1, [r * .55, r * .5, r * .55], bone, 0xd9b04a, .8, 8, 5, F)]


def santa_hat(c, r, bone, tip, R, red=0xd6283a, lean=1, h=1.5):
    """圣诞帽：毛边、弯下来的帽身、绒球（tip 骨骼能甩）"""
    pts = [[0, 0, 0], [0, r * .75, 0], [lean * r * .25, r * h, -r * .15], [lean * r * .95, r * h * .98, -r * .35], [lean * r * 1.45, r * h * .52, -r * .35]]
    k = lambda s, a: hexc(red) * (1 - .18 * abs(math.sin(s * 9)))
    cone = tube(pts, [r, r * .86, r * .55, r * .33, r * .14], None, red, .06, 26, 22, cols=k, bones=[bone, bone, tip])
    rng = np.random.default_rng(3)
    trim = torus([0, r * .04, 0], r * 1.0, r * .27, bone, 0xfffaf2, .03, seg=46, sides=12, wave=lambda x: 1 + .1 * math.sin(x * 11) + .07 * math.sin(x * 17 + 1))
    pom = sphere([lean * r * 1.5, r * h * .34, -r * .35], r * .31, tip, 0xfffaf2, .03, 18, 12)
    pom.v += (pom.v - pom.v.mean(0)) * (noise(pom.v / r * 9)[:, None] - .5) * .4
    for m in (cone, trim, pom):
        m.move(c, R)
    return [cone, trim, pom]


def scarf(c, R0, r, bone, red, white, stripes=9, sx=1., sz=1., R=None):
    col = lambda x, b: hexc(red) if math.sin(x * stripes) < .45 else hexc(white)
    return torus(c, R0, r, bone, red, .05, R, 72, 12, sx, sz, wave=lambda x: 1 + .05 * math.sin(x * 36), cols=col, flat=1.15)


def ribbon_tail(pts, w, bones, red, white, n=26, fringe=True):
    col = lambda s, a: hexc(white) if .62 < s < .7 or .78 < s < .86 else hexc(red)
    out = [tube(pts, [w * .8, w, w * 1.05, w * 1.1], None, red, .05, n, 10, flat=.28, cols=col, bones=bones, up=(0, 0, 1))]
    return out


# —— 滚雪糯团：两团糯雪捏成的小熊精 ——
def snowpuff(stage):
    baby, asc = stage == 'baby', stage == 'ascend'
    k = {'baby': .78, 'adult': 1., 'ascend': 1.08}[stage]
    rng = np.random.default_rng(11)
    c, shade = 0xf3f8ff, 0xd9e7f8
    by, hy, hr = .40 * k, (.83 if baby else 1.0) * k, (.37 if baby else .35) * k
    P = [ell([0, by, 0], [.43 * k, .37 * k, .40 * k], 'Hips', c, .1), ell([0, by - .14 * k, .02], [.47 * k, .24 * k, .43 * k], 'Hips', c, .12),
         ell([0, hy, .03], [hr * 1.12, hr * .95, hr], 'Head', c, .07), ell([0, hy - .1 * k, .08], [hr * 1.16, hr * .72, hr * .92], 'Head', c, .08)]
    for s, n in ((-1, 'L'), (1, 'R')):
        P += [ell([s * .24 * k, hy + hr * .78, 0], [.115 * k, .12 * k, .075 * k], 'Ear' + n, c, .05),
              ell([s * .22 * k, .075 * k, .22 * k], [.135 * k, .085 * k, .19 * k], 'Leg' + n, shade, .05)]
        if baby:
            P.append(ell([s * .36 * k, by + .1, .17], [.1, .085, .12], 'Arm' + n, c, .05))
    P.append(ell([0, by - .03, -.43 * k], .11 * k, 'Tail', c, .05))

    def paint(p, n, col):
        # 底下偏蓝、顶上偏白，耳窝粉蓝，肚皮一圈更亮
        t = smooth(.0, 1.0 * k, p[:, 1])[:, None]
        col = col * (hexc(0xd3e3fb) * (1 - t) + hexc(0xffffff) * t)
        ear = np.exp(-(((np.abs(p[:, 0]) - .24 * k) / .07) ** 2 + ((p[:, 1] - hy - hr * .8) / .075) ** 2)) * (n[:, 2] > .35)
        col = col * (1 - ear[:, None] * .8) + hexc(0xffc6d0) * ear[:, None] * .8
        return np.clip(col, 0, 1)
    B = body(P, .0135 * k if not asc else .014, .22, paint, bump=lambda p: (noise(p * 8) - .5) * .022 + (noise(p * 26) - .5) * .008)
    out = [B]
    # 闪雪：细小的亮点
    for _ in range(26 if baby else 48):
        q, n = surface(B, np.array([rng.uniform(-.5, .5), rng.uniform(.1, 1.3), rng.uniform(-.45, .5)]) * k)
        out.append(sphere(q + n * .002, [.007, .007, .004], 'Head' if q[1] > hy - hr * .7 else 'Hips', 0xeaf6ff, 1.9, 6, 4, S.frame(n) @ rot(-math.pi / 2)))
    ez, ey = .155 * k, hy + .015
    for n, s in (('L', -1), ('R', 1)):
        q, nn = hit(B, [s * ez, ey, 1.5], [0, 0, -1])
        out += eye(q - nn * .03 * k, .082 * k, 'Eye' + n, unit(nn + np.array([0, 0, .7])), iris=0x3a6fb8, ir=1.02, pr=.66)
        q, nn = hit(B, [s * .25 * k, hy - .085 * k, 1.5], [0, 0, -1])
        out.append(blush(q, .058 * k, 'Head', nn, 0xffa9b6))
    q, nn = hit(B, [0, hy - .055 * k, 1.5], [0, 0, -1])
    nose = [q - [0, 0, .02], q + [0, .012, .09 * k], q + [0, .004, .2 * k], q + [0, -.01, .25 * k]]
    out.append(tube(nose, [.05 * k, .044 * k, .022 * k, .006 * k], 'Head', 0xff8a2a, .25, 16, 14, cols=lambda s, a: hexc(0xff8a2a) * (.86 if math.sin(s * 34) > .72 else 1)))
    m = [hit(B, [x * k, hy - (.125 - 1.6 * x * x) * k, 1.5], [0, 0, -1])[0] + [0, 0, .004] for x in np.linspace(-.085, .085, 7)]
    out.append(tube(m, [.006, .011, .012, .011, .006], 'Jaw', 0x51405c, .2, 16, 6))
    red, wht = (0xe2394a, 0xfff6ea) if not asc else (0x2c62c9, 0xeaf6ff)
    ny = hy - hr * .78
    nx, nz = hit(B, [2, ny, .0], [-1, 0, 0])[0][0], hit(B, [0, ny, 2], [0, 0, -1])[0][2]
    out.append(scarf([0, ny, .0], nx + .015, .07 * k, 'Chest', red, wht, 7, 1., (nz + .02) / (nx + .015)))
    fz = nz + .055 * k
    if baby:
        out += ribbon_tail([[.1, ny - .0, fz - .04], [.14, ny - .07, fz + .025], [.16, ny - .2, fz + .0]], .06, ['Chest', 'ScarfA'], red, wht)
        for s in (-1, 1):  # 头顶冬青
            out.append(tuft([s * .015, hy + hr * .9, .05], [s * .9, .75, .1], .17, .05, 'Crest', hexc(0x2c8a4e), hexc(0x66c878), bend=(0, -.35, 0), seg=5, sides=6, flat=.3, aux=.45))
        out += [sphere([x, hy + hr * .95, .06 + z], .03, 'Crest', 0xe83a45, .8, 12, 8) for x, z in ((-.022, .02), (.024, .015), (0, -.02))]
    else:
        out += ribbon_tail([[.14, ny - .0, fz - .06], [.2, ny - .1, fz + .03], [.23, ny - .27, fz + .07], [.26, ny - .4, fz + .07]], .075, ['Chest', 'ScarfA', 'ScarfB'], red, wht)
        if asc:
            out += ribbon_tail([[-.1, ny, -.28], [-.3, ny + .1, -.5], [-.5, ny - .02, -.72], [-.75, ny + .12, -.86]], .09, ['Chest', 'ScarfC', 'ScarfD'], red, wht, 34)
        for i in range(3):  # 煤块扣子
            q, nn = hit(B, [0, by + (.14 - i * .13) * k, 1.5], [0, 0, -1])
            b = sphere(q, [.034, .034, .02], 'Hips', 0x2b2d38 if not asc else 0xbfe9ff, .55 if not asc else 1.5, 9, 6, S.frame(nn) @ rot(-math.pi / 2))
            b.v += (noise(b.v * 60)[:, None] - .5) * .01
            out.append(b)
        for n, s in (('L', -1), ('R', 1)):  # 树枝手，套一只连指手套
            a, b, e = np.array([s * .36 * k, by + .15, .05]), np.array([s * .58 * k, by + .2, .14]), np.array([s * .7 * k, by + .33, .25])
            bark = lambda q, w: hexc(0x7a5638) * (.8 + .35 * (math.sin(w * 3 + q * 20) > 0))
            out.append(tube([a, b, e], [.03, .026, .02], None, 0x7a5638, .05, 14, 8, cols=bark, bones=['Arm' + n, 'Arm' + n]))
            out.append(tube([b, b + [s * .05, .1, -.01], b + [s * .04, .16, .01]], [.015, .011, .004], 'Arm' + n, 0x7a5638, .05, 8, 6, cols=bark))
            mit = body([ell(e + [s * .015, .05, .02], [.072, .085, .05], 'Arm' + n, red, .03), ell(e + [-s * .055, .035, .03], [.03, .045, .03], 'Arm' + n, red, .03)], .012, .05)
            out += [mit, torus(e + [0, -.02, 0], .042, .022, 'Arm' + n, wht, .03, S.frame(e - b), 18, 8)]
    if stage == 'adult':  # 歪戴的小礼帽
        R = rot(-.08, 0, -.28)
        t = np.array([.09, hy + hr * .83, .02])
        hat = [torus([0, 0, 0], .16, .05, 'Crest', 0x2a3050, .3, seg=34, flat=.35), tube([[0, -.02, 0], [0, .06, 0], [0, .2, 0], [0, .225, 0]], [.15, .145, .165, .15], 'Crest', 0x2a3050, .3, 12, 28),
               tube([[0, .02, 0], [0, .07, 0]], [.152, .153], 'Crest', 0xe2394a, .4, 4, 28), sphere([.0, .06, .155], .022, 'Crest', 0xe83a45, .8, 10, 8), sphere([.035, .05, .15], .02, 'Crest', 0xe83a45, .8, 10, 8)]
        hat += [tuft([s * .02 + .015, .06, .15], [s, .35, .25], .1, .032, 'Crest', hexc(0x2c8a4e), hexc(0x5dbb70), seg=4, sides=6, flat=.3, aux=.4) for s in (-1, 1)]
        hat.append(sphere([0, .235, 0], [.15, .025, .15], 'Crest', 0xffffff, .2, 22, 8))
        out += [m.move(t, R) for m in hat]
    if asc:
        ice0, ice1 = hexc(0x6fb4ee), hexc(0xe9fbff)
        for i in range(9):  # 冰冠
            a = (i - 4) / 4 * 1.25
            q, nn = surface(B, [math.sin(a) * .27, hy + hr * 1.1, math.cos(a) * .2 - .02])
            out.append(crystal(q - nn * .03, unit(nn * .5 + np.array([0, 1.2, 0])), .34 - abs(i - 4) * .05, .036, 'Crest', ice0, ice1, 1.22 if i % 2 == 0 else .9))
        out.append(star([0, hy + hr * .78, hr * .83 + .05], .055, 'Crest', 0xbff0ff, 1.6, 4, .38, .35))
        for s in (-1, 1):  # 背后两扇冰晶
            for i in range(5):
                a = .25 + i * .33
                p = np.array([s * (.17 + .02 * i), by + .30 - i * .07, -.32])
                out.append(crystal(p, [s * math.sin(a), math.cos(a) * .95, -.45], .62 - abs(i - 1.2) * .085, .058, 'WingL' if s < 0 else 'WingR', ice0, ice1, 1.12 if i % 2 == 0 else .9))
        for i in range(14):  # 领口冰凌
            a = TAU * i / 14
            out.append(crystal([math.sin(a) * .31, ny - .04, math.cos(a) * .29], [math.sin(a) * .5, -1, math.cos(a) * .5], .12 + .05 * (i % 2), .02, 'Chest', ice0, ice1, .95, 5))
    H = out
    height = max(float(m.v[:, 1].max()) for m in S.flat(H))
    bones = {'Root': (None, [0, 0, 0]), 'Hips': ('Root', [0, .12 * k, 0]), 'Chest': ('Hips', [0, ny, 0]), 'Head': ('Chest', [0, ny + .04, 0]), 'Jaw': ('Head', [0, hy - .12 * k, hr]),
             'Crest': ('Head', [.05 if stage == 'adult' else 0, hy + hr * .8, 0]), 'ScarfA': ('Chest', [.15 * k, ny, .27 * k]), 'ScarfB': ('ScarfA', [.22 * k, ny - .22, .4]), 'ScarfC': ('Chest', [-.1 * k, ny, -.28 * k]), 'ScarfD': ('ScarfC', [-.45, ny, -.64]), 'Tail': ('Hips', [0, by, -.38 * k]),
             'WingL': ('Chest', [-.16, by + .2, -.3]), 'WingR': ('Chest', [.16, by + .2, -.3])}
    for n, s in (('L', -1), ('R', 1)):
        bones['Ear' + n] = ('Head', [s * .22 * k, hy + hr * .62, 0])
        bones['Eye' + n] = ('Head', [s * ez, ey, hr * .9])
        bones['Arm' + n] = ('Chest', [s * .34 * k, by + .13, .05])
        bones['Leg' + n] = ('Root', [s * .22 * k, .1 * k, .08 * k])
    ex = dict(mouth=['Head', 0, round(hy - .1 * k - ny - .04, 4), round(hr + .08, 4)], hand=['ArmR', .34 * k, .25, .24], zones=[
        ['Head', 'head', [hr * 1.15, hr, hr * 1.05], [0, hy - ny - .04, .03]], ['Hips', 'belly', [.46 * k, .38 * k, .43 * k], [0, by - .12 * k, 0]],
        ['ArmL', 'wing', [.24 * k, .2, .2], [-.18 * k, .1, .08]], ['ArmR', 'wing', [.24 * k, .2, .2], [.18 * k, .1, .08]], ['Tail', 'tail', [.14, .14, .14], [0, 0, -.06]]])
    return out, bones, ex, height


# —— 缀灯松猬：背上长着一棵圣诞树的小刺猬 ——
def pinehog(stage):
    baby, asc = stage == 'baby', stage == 'ascend'
    rng = np.random.default_rng(5)
    k = {'baby': .8, 'adult': 1.16, 'ascend': 1.24}[stage]
    cream, brown, dark = 0xf2dcba, 0x9a6b45, 0x5f3f2b
    hz, hy = .40 * k, .36 * k
    P = [ell([0, .36 * k, -.08 * k], [.33 * k, .29 * k, .42 * k], 'Hips', cream, .08), ell([0, .34 * k, .17 * k], [.27 * k, .25 * k, .24 * k], 'Chest', cream, .08),
         ell([0, hy + .035, hz], [.235 * k, .2 * k, .2 * k], 'Head', cream, .06), cap([0, hy - .01, hz + .1 * k], [0, hy + .005, hz + .37 * k], .125 * k, .036 * k, 'Head', cream, .09)]
    for n, s in (('L', -1), ('R', 1)):
        P += [ell([s * .205 * k, hy + .165 * k, hz - .03 * k], [.062 * k, .064 * k, .034 * k], 'Ear' + n, brown, .025),
              ell([s * .13 * k, hy - .05 * k, hz + .1 * k], [.1 * k, .085 * k, .1 * k], 'Head', cream, .05)]
        for f, z in (('F', .2), ('B', -.3)):
            P += [cap([s * .19 * k, .24 * k, z * k], [s * .2 * k, .08 * k, (z + .02) * k], .09 * k, .07 * k, 'Leg' + f + n, brown, .05),
                  ell([s * .2 * k, .045 * k, (z + .06) * k], [.075 * k, .05 * k, .1 * k], 'Shin' + f + n, dark, .03)]

    def paint(p, n, col):
        x, y, z = np.abs(p[:, 0]) / k, p[:, 1] / k, p[:, 2] / k
        back = smooth(.36, .5, y + .1 * noise(p * 9)) * smooth(.46, .3, z)
        col = col * (1 - back[:, None]) + hexc(0x24573a) * back[:, None]
        ear = np.exp(-(((x - .205) / .036) ** 2 + ((y - .53) / .038) ** 2)) * (n[:, 2] > .3)
        col = col * (1 - ear[:, None]) + hexc(0xf0a79a) * ear[:, None]
        cap_ = smooth(.46, .6, y + .05 * noise(p * 14)) * smooth(.28, .36, z)
        return col * (1 - cap_[:, None] * .65) + hexc(brown) * cap_[:, None] * .65
    B = body(P, .0125, .08, paint, fur=.011, fur_dir=lambda p: np.stack([p[:, 0] * .8, -np.abs(p[:, 1]) * .3 - .1, -np.ones(len(p))], 1))
    out = [B]
    ez = .118 * k
    for n, s in (('L', -1), ('R', 1)):
        q, nn = hit(B, [s * ez, hy + .065 * k, 2], [0, 0, -1])
        out += eye(q - nn * .028 * k, .07 * k, 'Eye' + n, unit(nn + np.array([0, 0, .55])), iris=0x6b3d1e, ir=1.05, pr=.7)
        q, nn = hit(B, [s * .19 * k, hy - .035 * k, 2], [0, 0, -1])
        out.append(blush(q, .036 * k, 'Head', nn, 0xff9a86))
    q, nn = hit(B, [0, hy - .003, 2], [0, 0, -1])
    out.append(sphere(q + [0, .006, .008], [.05 * k, .044 * k, .042 * k], 'Head', 0x2a1a1c if not asc else 0xd8333f, .95, 18, 12))
    m = [hit(B, [x * k, hy - (.085 - 3 * x * x) * k, 2], [0, 0, -1])[0] + [0, 0, .003] for x in np.linspace(-.06, .06, 7)]
    out.append(tube(m, [.005, .009, .009, .009, .005], 'Jaw', 0x5a3326, .2, 14, 6))
    # 背刺：从额头往后一排排倒伏，根部棕、尖上发绿，越靠近树越绿
    g_, seen = math.pi * (3 - math.sqrt(5)), 0
    nq = {'baby': 260, 'adult': 420, 'ascend': 460}[stage]
    for i in range(nq):
        t = (i + .5) / nq
        z = (.46 - .98 * t) * k
        a = (i * g_) % TAU
        d = np.array([math.cos(a), math.sin(a) * .9 + .25, 0])
        if d[1] < -.12:
            continue
        c0 = np.array([0, (.36 + (.04 if z > .2 * k else 0)) * k, z])
        q, n = hit(B, c0 + unit(d) * 1.4, -unit(d))
        zf = q[2] / k
        if n[1] < -.25 or zf > .37 + .12 * (q[1] / k - .5) or (zf > .3 and q[1] / k < .45) or q[1] / k < .2 + .1 * max(0, zf):
            continue
        L = (.105 + .05 * smooth(.35, -.1, zf)) * k * rng.uniform(.85, 1.2)
        c1 = hexc(0xd9b37c) if rng.random() < .25 else hexc(0x5fae62) * rng.uniform(.8, 1.1)
        out.append(tuft(q - n * .012, unit(n * .75 + np.array([0, .12, -1.]) + rng.normal(size=3) * .1), L, .018 * k, 'Head' if zf > .24 else 'Chest' if zf > .02 else 'Hips', hexc(0x4a3222), c1, bend=n * .12, up=n, seg=3, sides=4, flat=.8, aux=.25))
    # —— 背上的树：一层层往下垂的松针，越往上越小 ——
    base, H = np.array([0, .40 * k, -.13 * k]), {'baby': .4, 'adult': .74, 'ascend': .92}[stage]
    R0, tiers = {'baby': .34, 'adult': .52, 'ascend': .58}[stage], {'baby': 4, 'adult': 6, 'ascend': 7}[stage]
    g0, g1, tip = hexc(0x143d28), hexc(0x2f8a4c), hexc(0x83d68a) if not asc else hexc(0xe9fff4)
    lean = np.array([0, 0, -.1])
    axis = lambda t: base + np.array([0, H * t, 0]) + lean * t * t
    rad = lambda t: R0 * (1 - t) ** .85 + .02
    core = tube([axis(t) for t in (0, .25, .5, .75, .97)], [rad(t) * .66 for t in (0, .25, .5, .75, .97)], None, 0x17452c, .03, 22, 18, bones=['Hips', 'TreeA', 'TreeB'])
    out.append(core)
    tb = lambda t: (['Hips', 'TreeA', 'TreeB'], np.maximum(0, 1 - np.abs(t * 2 - np.arange(3)))[None])
    for i in range(tiers):
        t = (i + .15) / tiers
        for row in range(3):
            tt, r = min(.97, t + row * .3 / tiers), rad(t) * (1 - row * .14)
            cnt = max(8, int(r * (92 if not baby else 78)))
            for j in range(cnt):
                a = TAU * (j + .5 * (row % 2) + rng.uniform(-.25, .25)) / cnt
                o = np.array([math.cos(a), 0, math.sin(a)])
                L = r * rng.uniform(.5, .66) + .045
                d = unit(o + np.array([0, -.42 + row * .42, 0]))
                snow = (row == 0 and not baby and rng.random() < (.3 if not asc else .5))
                c1 = SNOW if snow else tip if rng.random() < .35 else g1 * rng.uniform(.9, 1.25)
                x = tuft(axis(tt) + o * r * .48, d, L, .03 if not baby else .027, 'TreeA', g0 if row == 0 else hexc(0x1d5535), np.clip(c1, 0, 1), bend=(0, -.28, 0), up=(0, 1, 0), seg=3, sides=4, flat=.42, aux=.12)
                n_, w_ = tb(tt)
                x.bones = (n_, np.repeat(w_, len(x.v), 0))
                out.append(x)
    surf = lambda t, a, e=1.: axis(t) + np.array([math.cos(a), 0, math.sin(a)]) * (rad(t) * .93 * e)

    def on(parts, t):
        for x in S.flat(parts):
            n_, w_ = tb(t)
            x.bones = (n_, np.repeat(w_, len(x.v), 0))
        return parts
    if baby:
        for i in range(7):
            t, a = .08 + i * .12, i * 2.4 + 1.2
            p = surf(t, a)
            out += on(bulb(p, unit([math.cos(a), .3, math.sin(a)]), .03, 'TreeA', BULBS[i % 5]), t)
        out += on([star(axis(1.) + [0, .1, .02], .11, 'TreeB', 0xffd84a, 1.35)], 1.)
    else:
        turns, N = (3.6, 26) if not asc else (4.6, 36)
        path = [surf(.04 + .86 * x, TAU * turns * x + .6, 1.02) for x in np.linspace(0, 1, 120)]
        wire = tube(path, [.0085, .0085], None, 0x123020, .3, raw=True, sides=5, bones=['Hips', 'TreeA', 'TreeB'])
        out.append(wire)
        for i in range(N):
            x = (i + .5) / N
            t, a = .04 + .86 * x, TAU * turns * x + .6
            out += on(bulb(surf(t, a, 1.03), unit([math.cos(a), .25, math.sin(a)]), .042 - .012 * t, 'TreeA', BULBS[i % 5]), t)
        for i in range(9 if not asc else 16):  # 彩球
            t, a = .1 + .75 * ((i * .618) % 1), i * 2.399
            p = surf(t, a, .98) + [0, -.06, 0]
            r = .05 - .018 * t
            c = [0xd8323f, 0xf2be45, 0xe9eef6][i % 3] if not asc else [0xf2be45, 0xd8323f, 0x8fd8ff][i % 3]
            out += on([sphere(p, r, 'TreeA', c, .97, 18, 12), sphere(p + [0, r, 0], [r * .3, r * .3, r * .3], 'TreeA', 0xd9a032, .9, 8, 6)], t)
        out += on([star(axis(1.) + [0, .13, .03], .16 if not asc else .2, 'TreeB', 0xffd84a, 1.4)], 1.)
    if asc:
        gold = [surf(.02 + .9 * x, -TAU * 3.2 * x + 2.2, 1.07) + [0, .03 * math.sin(x * 60), 0] for x in np.linspace(0, 1, 150)]
        out.append(tube(gold, [.026, .022, .016], None, 0xf6cc58, .95, raw=True, sides=6, flat=.35, bones=['Hips', 'TreeA', 'TreeB']))
        c = axis(1.) + [0, .13, .0]
        for i in range(12):  # 星芒
            a = TAU * i / 12
            d = np.array([math.cos(a), math.sin(a), 0])
            out.append(on([tuft(c + d * .22, d, .17 if i % 2 else .1, .014, 'TreeB', hexc(0xffe27a), hexc(0xfff7cf), bend=(0, 0, 0), seg=2, sides=4, flat=1, aux=1.4)], 1.)[0])
        out += [g.move() for s, z, w, c1, c2 in ((-1, -.2, .16, 0xd8323f, 0xf6cc58), (1, -.14, .14, 0x2f6fd0, 0xeaf2ff), (1, -.42, .12, 0x2f8a4c, 0xe83a45))
                for g in gift([s * (.36 + w * .1) * k, .40 * k, z * k], [w, w, w], 'Hips', c1, c2, rot(0, s * .5, s * -.25))]
        out += [m for n, s in (('L', -1), ('R', 1)) for m in bell([s * .2 * k, .115 * k, .31 * k], .034, 'LegF' + n)]
    else:
        pass
    if not baby:  # 领结铃铛
        out.append(torus([0, .27 * k, .33 * k], .2 * k, .026 * k, 'Chest', 0xd8323f, .2, rot(1.05), 40, 8, 1.05, 1.))
        out += bell([0, .145 * k, .46 * k], .045 * k, 'Chest', rot(.1))
    height = max(float(m.v[:, 1].max()) for m in S.flat(out))
    bones = {'Root': (None, [0, 0, 0]), 'Hips': ('Root', [0, .3 * k, -.08 * k]), 'Chest': ('Hips', [0, .33 * k, .12 * k]), 'Neck': ('Chest', [0, .36 * k, .24 * k]), 'Head': ('Neck', [0, hy, hz - .08 * k]),
             'Jaw': ('Head', [0, hy - .06 * k, hz + .18 * k]), 'TreeA': ('Hips', axis(.33).tolist()), 'TreeB': ('TreeA', axis(.72).tolist()), 'Tail': ('Hips', [0, .3 * k, -.46 * k])}
    for n, s in (('L', -1), ('R', 1)):
        bones['Ear' + n] = ('Head', [s * .17 * k, hy + .15 * k, hz - .06 * k])
        bones['Eye' + n] = ('Head', [s * ez, hy + .065 * k, hz + .18 * k])
        for f, z in (('F', .2), ('B', -.3)):
            bones['Leg' + f + n] = ('Hips', [s * .19 * k, .22 * k, z * k])
            bones['Shin' + f + n] = ('Leg' + f + n, [s * .2 * k, .1 * k, (z + .01) * k])
    ex = dict(drop=.09 * k, mouth=['Head', 0, -.07 * k, .36 * k], hand=['ShinFR', 0, -.04, .16 * k], zones=[
        ['Head', 'head', [.25 * k, .23 * k, .3 * k], [0, .03 * k, .12 * k]], ['Hips', 'belly', [.33 * k, .2 * k, .44 * k], [0, -.06 * k, .02]],
        ['TreeA', 'wing', [R0 * .75, H * .5, R0 * .75], [0, H * .1, 0]], ['Tail', 'tail', [.2 * k, .16 * k, .12 * k], [0, 0, 0]]])
    return out, bones, ex, height


# —— 窃礼灵狸：蒙着眼罩似的黑脸，扛一口袋礼物 ——
def giftcoon(stage):
    baby, asc = stage == 'baby', stage == 'ascend'
    k = {'baby': .74, 'adult': .97, 'ascend': 1.04}[stage]
    rng = np.random.default_rng(23)
    grey, cream, dark = 0x8b90a0, 0xf3eadf, 0x353845
    hy, hr, by = (.80 if baby else 1.02) * k, (.36 if baby else .33) * k, (.36 if baby else .44) * k
    P = [ell([0, by, -.02], [.29 * k, .33 * k, .26 * k], 'Hips', grey, .08), ell([0, by - .13 * k, .0], [.32 * k, .24 * k, .29 * k], 'Hips', grey, .08),
         ell([0, by + .2 * k, 0], [.23 * k, .19 * k, .2 * k], 'Chest', grey, .07), ell([0, hy, .02], [hr * 1.1, hr * .9, hr * .92], 'Head', grey, .06),
         ell([0, hy - .1 * k, .27 * k], [.12 * k, .092 * k, .13 * k], 'Head', cream, .05), ell([0, hy - .115 * k, .16 * k], [.2 * k, .12 * k, .16 * k], 'Head', cream, .05)]
    for n, s in (('L', -1), ('R', 1)):
        P += [ell([s * .30 * k, hy - .07 * k, .03], [.13 * k, .13 * k, .13 * k], 'Head', cream, .06),
              cap([s * .2 * k, hy + .2 * k, -.01], [s * .27 * k, hy + .36 * k, -.02], .095 * k, .035 * k, 'Ear' + n, grey, .04),
              cap([s * .15 * k, .2 * k, .06 * k], [s * .17 * k, .07 * k, .08 * k], .12 * k, .09 * k, 'Leg' + n, dark, .05),
              ell([s * .17 * k, .05 * k, .15 * k], [.09 * k, .055 * k, .14 * k], 'Leg' + n, dark, .03)]
    # 左手背在肩上抓口袋，右手朝前
    arm = {'R': ([.2, .22, .06], [.36, .12, .12], [.33, .27, .18]), 'L': ([-.2, .22, .06], [-.36, .08, .14], [-.36, .13, .32])} if not baby else {'L': ([-.19, .16, .08], [-.28, .04, .19], [-.13, .03, .31]), 'R': ([.19, .16, .08], [.28, .04, .19], [.13, .05, .31])}
    hands = {}
    for n, (a, b, c) in arm.items():
        a, b, c = (np.array([x * k, by + y * k, z * k]) for x, y, z in (a, b, c))
        P += [cap(a, b, .085 * k, .07 * k, 'Arm' + n, grey, .05), cap(b, c, .068 * k, .058 * k, 'Fore' + n, dark, .035), ell(c, [.068 * k] * 3, 'Fore' + n, dark, .03)]
        hands[n] = (a, b, c)

    def paint(p, n, col):
        x, y, z = np.abs(p[:, 0]) / k, (p[:, 1] - hy) / k, p[:, 2] / k
        head = p[:, 1] > hy - hr * 1.0
        # 眼罩：斜着往外下方去的黑斑，上面一道白眉
        u, v = x - .155, y + .02 + (x - .155) * .55
        mask = smooth(1.15, .9, np.sqrt((u / .145) ** 2 + (v / .088) ** 2)) * head * (z > .02)
        brow = smooth(1.1, .8, np.sqrt(((x - .15) / .15) ** 2 + ((y - .115 + (x - .15) * .5) / .05) ** 2)) * head * (z > .05)
        ridge = smooth(.05, .03, x) * smooth(-.04, .02, y) * head * (z > .1)
        for w, c in ((brow, 0xfbf3e8), (mask, 0x2c2e3a), (ridge, 0x565a6a)):
            col = col * (1 - w[:, None]) + hexc(c) * w[:, None]
        belly = smooth(1.1, .85, np.sqrt((x / .2) ** 2 + ((p[:, 1] - by + .06 * k) / k / .27) ** 2)) * (n[:, 2] > .1) * ~head * (p[:, 1] > .14 * k)
        col = col * (1 - belly[:, None]) + hexc(cream) * belly[:, None]
        ear = np.exp(-(((x - .235) / .05) ** 2 + ((y - .27) / .07) ** 2)) * (n[:, 2] > .35)
        col = col * (1 - ear[:, None]) + hexc(0x4a3f4c) * ear[:, None]
        rim = smooth(.335, .37, y) * head
        return col * (1 - rim[:, None]) + hexc(0xfbf3e8) * rim[:, None]
    B = body(P, .013, .07, paint, fur=.014, fur_dir=lambda p: np.where((p[:, 1] > hy - hr)[:, None], np.stack([p[:, 0] * 3, (p[:, 1] - hy) * 1.5 - .3, -np.ones(len(p)) * .6], 1), np.array([0, -1., -.15])))
    out = [B]
    for n, s in (('L', -1), ('R', 1)):  # 脸颊毛
        for i in range(9):
            a = -1.1 + i * .22
            q, nn = surface(B, [s * .42 * k, hy + (-.12 + a * .13) * k, (.02 - i * .006) * k])
            out.append(tuft(q - nn * .03, unit([s * 1., a * .55 - .25, -.12]), (.15 - abs(i - 4) * .012) * k, .042 * k, 'Head', hexc(cream), hexc(0xfffaf2), bend=(0, -.25, -.1), up=(0, 0, 1), seg=4, sides=5, flat=.45))
        q, nn = hit(B, [s * .14 * k, hy - .015 * k, 2], [0, 0, -1])
        out += eye(q - nn * .026 * k, .074 * k, 'Eye' + n, unit(nn + np.array([0, 0, .6])), iris=0xe7a52a, ir=1.02, pr=.6)
        q, nn = hit(B, [s * .235 * k, hy - .13 * k, 2], [0, 0, -1])
        out.append(blush(q, .042 * k, 'Head', nn, 0xff9c93))
    q, nn = hit(B, [0, hy - .065 * k, 2], [0, 0, -1])
    out.append(sphere(q + [0, .005, 0], [.048 * k, .036 * k, .034 * k], 'Head', 0x221a22, .95, 18, 12))
    m = [hit(B, [x * k, hy - (.155 - 2.2 * abs(x) * (1 if x > 0 else .7)) * k, 2], [0, 0, -1])[0] + [0, 0, .003] for x in np.linspace(-.07, .07, 9)]
    out.append(tube(m, [.005, .009, .01, .009, .005], 'Jaw', 0x43303a, .2, 16, 6))
    # 大尾巴：一圈深一圈浅，翘到右边
    tp = [[.05, by - .16 * k, -.2 * k], [.2 * k, by - .2 * k, -.42 * k], [.42 * k, by - .02 * k, -.5 * k], [.5 * k, by + .27 * k, -.44 * k], [.42 * k, by + .5 * k, -.38 * k]]
    if not baby:
        tp = [[-.05, by - .16 * k, -.2 * k], [-.26 * k, by - .24 * k, -.38 * k], [-.54 * k, by - .1 * k, -.4 * k], [-.64 * k, by + .18 * k, -.34 * k], [-.55 * k, by + .42 * k, -.3 * k]]
    ring = lambda s, a: hexc(dark) if math.sin(s * 25 + .6) > .15 or s > .93 else hexc(0xb4b7c2)
    T = tube(tp, [.06 * k, .115 * k, .15 * k, .155 * k, .02 * k], None, grey, .05, 64, 26, cols=ring, bones=['Tail', 'TailMid', 'TailTip'])
    c = S.curve(tp, 64)
    ang = np.arange(len(T.v)) % 26
    T.v += (T.v - np.vstack([np.repeat(c, 26, 0), c[:1], c[-1:]])) * (.12 * (noise(np.stack([ang * 1.1, np.arange(len(T.v)) // 26 * .35, ang * 0.], 1)) - .4))[:, None]
    out.append(T)
    red = 0xd6283a
    hatR = rot(-.12, 0, -.2)
    out += santa_hat([.04 * k if baby else -.04 * k, hy + hr * .72, -.02], (.2 if not baby else .19) * k, 'Crest', 'CrestTip', hatR if baby else rot(-.12, 0, .2), red, 1 if baby else -1, 1.75)
    if baby:  # 抱着一根拐杖糖
        cane = [[.0, by - .2 * k, .33 * k], [.0, by + .18 * k, .36 * k], [.03 * k, by + .3 * k, .36 * k], [.11 * k, by + .31 * k, .36 * k], [.14 * k, by + .22 * k, .36 * k]]
        out.append(tube(cane, [.032 * k, .032 * k], 'Chest', red, .7, 50, 12, cols=lambda s, a: hexc(red) if math.sin(s * 42 + a) > 0 else WHITE))
    else:  # 礼物口袋
        big = 1.0 if not asc else 1.28
        sc = np.array([.4 * k, by + .24 * k, -.34 * k]) if not asc else np.array([.46 * k, by + .28 * k, -.42 * k])
        sack, sh = (0xb3202f, 0x7e1522) if not asc else (0xc22434, 0x8a1726)
        neck = sc + np.array([-.02, .36 * big * k, .05])
        SP = [ell(sc, np.array([.3, .31, .28]) * big * k, 'Sack', sack, .08), ell(sc + [0, -.1 * big * k, 0], np.array([.34, .25, .31]) * big * k, 'Sack', sack, .08), cap(sc + [0, .2 * big * k, 0], neck, .16 * big * k, .085 * big * k, 'Sack', sack, .08)]
        fold = lambda p: .018 * np.sin(np.arctan2(p[:, 2] - sc[2], p[:, 0] - sc[0]) * 9 + noise(p * 5) * 4) * smooth(sc[1] - .15, neck[1], p[:, 1]) + (noise(p * 7) - .5) * .03
        gold_star = lambda p, n, col: np.where((np.abs(p[:, 1] - sc[1] + .12 * big * k) < .022)[:, None], hexc(0xf0c04a), col)
        out.append(body(SP, .016, .08, gold_star, bump=fold))
        out.append(torus(neck + [0, -.005, 0], .1 * big * k, .022, 'Sack', 0xf0c04a, .6, seg=30, sides=8, wave=lambda x: 1 + .12 * math.sin(x * 14)))
        mouth_r = torus(neck + [0, .075 * big * k, 0], .13 * big * k, .05 * big * k, 'Sack', sack, .08, seg=40, sides=10, wave=lambda x: 1 + .25 * math.sin(x * 7))
        out.append(mouth_r)
        top = neck + np.array([0, .12 * big * k, 0])
        out += gift(top + [-.04, .05, .03], np.array([.17, .16, .17]) * big * k, 'Sack', 0x2f8a4c, 0xf6cc58, rot(.1, .5, .2))
        out += gift(top + [.1 * k, .02, -.07], np.array([.13, .13, .13]) * big * k, 'Sack', 0x2f6fd0, 0xeaf2ff, rot(0, .2, -.3))
        cane = [top + [.02, -.05, .1], top + [.05, .2 * big, .12], top + [.1, .27 * big, .12], top + [.16, .24 * big, .12], top + [.16, .17 * big, .12]]
        out.append(tube(cane, [.02, .02], 'Sack', red, .7, 40, 10, cols=lambda s, a: hexc(red) if math.sin(s * 40 + a) > 0 else WHITE))
        out.append(star(top + [-.13 * k, .12 * big, -.02], .09 * big, 'Sack', 0xffd84a, 1.3, R=rot(0, -.3, .3)))
        # 背带：从口袋绕过左肩到左手
        out.append(tube([neck, neck + [-.03, .05, .22 * k], hands['R'][2] + [0, .03, -.02], hands['R'][2] + [0, -.08, .02]], [.02, .022, .022, .012], None, 0xf0c04a, .5, 22, 8, bones=['Sack', 'ForeR', 'ForeR']))
        out.append(scarf([0, by + .31 * k, .01], .19 * k, .05 * k, 'Chest', 0x2f8a4c, 0xfff6ea, 6))
        out += bell([0, by + .235 * k, .225 * k], .05 * k, 'Chest')
    if asc:
        # 红斗篷，白毛边；背后绕着发光的礼物丝带
        def cape(s, a):
            return hexc(0xfffaf2) if s > .9 else hexc(red) * (1 - .2 * abs(math.sin(a * 4)))
        rows, seg, V, Tt, C = 14, 40, [], [], []
        for i in range(rows):
            s = i / (rows - 1)
            for j in range(seg):
                a = -2.45 + 4.9 * j / (seg - 1)
                r = (.215 + .2 * s ** .8 + .018 * math.sin(a * 9) * s) * k
                V.append([math.sin(a + math.pi) * r * 1.12, by + (.30 - .5 * s) * k, math.cos(a + math.pi) * r - .04 * s])
                C.append(cape(s, a))
        for i in range(rows - 1):
            for j in range(seg - 1):
                a = i * seg + j
                Tt += [[a, a + 1, a + seg + 1], [a, a + seg + 1, a + seg]]
        W = np.zeros((len(V), 2)); ss = np.repeat(np.linspace(0, 1, rows), seg); W[:, 0], W[:, 1] = 1 - ss, ss
        out.append(Mesh(V, Tt, np.array(C), .06, (['Chest', 'Cape'], W)))
        hem = [V[(rows - 1) * seg + j] for j in range(seg)]
        out.append(tube(hem, [.035, .035], 'Cape', 0xfffaf2, .03, raw=True, sides=9))
        for i in range(10):
            a = TAU * i / 10
            p = sc + np.array([math.cos(a) * .52, .05 + .16 * math.sin(a * 2), math.sin(a) * .5])
            out += gift(p, np.array([.07, .07, .07]), 'Orbit', [0xff6a6a, 0xffd25a, 0x6fb4ff][i % 3], 0xffffff, rot(a, a, 0), 1.18) if i % 2 == 0 else [star(p, .045, 'Orbit', 0xffe27a, 1.7)]
        out += [torus(hands[n][2] - (hands[n][2] - hands[n][1]) * .25, .066 * k, .022, 'Fore' + n, 0xfffaf2, .04, S.frame(hands[n][2] - hands[n][1]), 20, 8) for n in 'LR']
    height = max(float(m.v[:, 1].max()) for m in S.flat(out))
    sk = [.34 * k, by + .16 * k, -.26 * k]
    side = 'R' if baby else 'L'
    bones = {'Root': (None, [0, 0, 0]), 'Hips': ('Root', [0, .2 * k, 0]), 'Chest': ('Hips', [0, by + .12 * k, 0]), 'Neck': ('Chest', [0, by + .28 * k, 0]), 'Head': ('Neck', [0, hy - hr * .7, 0]), 'Jaw': ('Head', [0, hy - .13 * k, .28 * k]),
             'Crest': ('Head', [.04 * k if baby else -.04 * k, hy + hr * .72, -.02]), 'CrestTip': ('Crest', [.14 * k if baby else -.14 * k, hy + hr * .72 + .3 * k, -.05]), 'Sack': ('Chest', sk), 'Orbit': ('Sack', sk), 'Cape': ('Chest', [0, by + .28 * k, -.14 * k]),
             'Tail': ('Hips', [tp[0][0] * .8, by - .16 * k, -.2 * k]), 'TailMid': ('Tail', tp[2]), 'TailTip': ('TailMid', tp[3])}
    for n, s in (('L', -1), ('R', 1)):
        bones['Ear' + n] = ('Head', [s * .2 * k, hy + .18 * k, -.01])
        bones['Eye' + n] = ('Head', [s * .14 * k, hy - .015 * k, hr * .85])
        bones['Arm' + n] = ('Chest', hands[n][0].tolist())
        bones['Fore' + n] = ('Arm' + n, hands[n][1].tolist())
        bones['Leg' + n] = ('Root', [s * .15 * k, .2 * k, .06 * k])
    h = hands[side][2] - hands[side][1]
    ex = dict(mouth=['Head', 0, round(hr * .7 - .13 * k, 4), round(.38 * k, 4)], hand=['Fore' + side, *[round(float(x), 4) for x in h * 1.15]], zones=[
        ['Head', 'head', [hr * 1.15, hr, hr], [0, hr * .7, .03]], ['Hips', 'belly', [.32 * k, .3 * k, .29 * k], [0, by - .24 * k, 0]],
        ['ArmL', 'wing', [.14, .16, .16], [-.1, -.05, .05]], ['ArmR', 'wing', [.14, .16, .16], [.1, -.05, .08]], ['TailMid', 'tail', [.2 * k, .34 * k, .22 * k], [0, .1, 0]]])
    return out, bones, ex, height


# —— 极夜驯鹿：夜色的毛、会发光的红鼻子、挂满星星铃铛的大角 ——
def polardeer(stage):
    baby, asc = stage == 'baby', stage == 'ascend'
    rng = np.random.default_rng(41)
    k = {'baby': .66, 'adult': .92, 'ascend': 1.0}[stage]
    night, deep, cream, sock = 0x4b4a78, 0x2d2c52, 0xf1e8dc, 0xe7dccf
    ly = (.46 if baby else .56) * k  # 肩高
    hy, hz, hs = (.98 if baby else 1.22) * k, (.40 if baby else .52) * k, (1.16 if baby else 1.24) * k
    P = [ell([0, ly + .08 * k, -.2 * k], [.22 * k, .225 * k, .33 * k], 'Hips', night, .08), ell([0, ly + .1 * k, .14 * k], [.22 * k, .25 * k, .27 * k], 'Chest', night, .08),
         cap([0, ly + .16 * k, .22 * k], [0, hy - .1 * hs, hz - .1 * hs], .17 * k, .115 * k, 'Neck', night, .08),
         ell([0, hy, hz], [.165 * hs, .16 * hs, .175 * hs], 'Head', night, .06), cap([0, hy - .03 * hs, hz + .08 * hs], [0, hy - .085 * hs, hz + .26 * hs], .115 * hs, .085 * hs, 'Head', cream, .05),
         ell([0, hy - .09 * hs, hz + .27 * hs], [.09 * hs, .075 * hs, .07 * hs], 'Head', cream, .04),
         cap([0, ly + .16 * k, -.48 * k], [0, ly + .12 * k, -.58 * k], .07 * k, .035 * k, 'Tail', cream, .04)]
    for n, s in (('L', -1), ('R', 1)):
        a = np.array([s * .13 * hs, hy + .06 * hs, hz - .07 * hs])
        P += [cap(a, a + np.array([s * .2, .03, -.06]) * hs, .055 * hs, .02 * hs, 'Ear' + n, night, .03), ell(a + np.array([s * .13, .015, -.035]) * hs, np.array([.11, .05, .03]) * hs, 'Ear' + n, night, .03, rot(0, s * .25, s * .15))]
        for f, z, t in (('F', .2, 1.), ('B', -.34, 1.25)):
            top, kn, ft = np.array([s * .13 * k, ly + .02 * k, z * k]), np.array([s * .135 * k, ly * .5, (z + (.0 if f == 'F' else -.05)) * k]), np.array([s * .135 * k, .07 * k, (z + .01) * k])
            P += [cap(top, kn, .1 * k * t, .052 * k, 'Leg' + f + n, night, .06), cap(kn, ft, .05 * k, .045 * k, 'Shin' + f + n, sock, .03), ell([ft[0], .035 * k, ft[2] + .015 * k], [.058 * k, .042 * k, .07 * k], 'Shin' + f + n, 0x2a2230, .015)]

    def paint(p, n, col):
        x, y, z = np.abs(p[:, 0]) / k, p[:, 1] / k, p[:, 2] / k
        L = ly / k
        under = smooth(L + .02, L - .1, y + .05 * noise(p * 10)) * smooth(L * .55, L * .75, y) * (z < .3)
        back = smooth(L + .16, L + .32, y + .05 * noise(p * 8)) * (z < .25)
        for w, c in ((under * .9, cream), (back * .8, deep)):
            col = col * (1 - w[:, None]) + hexc(c) * w[:, None]
        hx, hyy, hzz = np.abs(p[:, 0]) / hs, (p[:, 1] - hy) / hs, (p[:, 2] - hz) / hs
        ring = smooth(1.1, .8, np.sqrt(((hx - .105) / .075) ** 2 + ((hyy - .02) / .085) ** 2)) * (hzz > 0) * (hyy > -.12)
        col = col * (1 - ring[:, None] * .85) + hexc(0xf6ecdf) * ring[:, None] * .85
        ear = smooth(1., .6, np.sqrt(((hx - .27) / .1) ** 2 + ((hyy - .075) / .035) ** 2)) * (n[:, 2] > .3)
        col = col * (1 - ear[:, None]) + hexc(0xe9a9a0) * ear[:, None]
        if baby:
            spot = smooth(.64, .70, noise(p * 15)) * (y > L - .02) * (z < .22)
            col = col * (1 - spot[:, None]) + hexc(0xd9dcff) * spot[:, None]
        return col
    B = body(P, .0125, .08, paint, fur=.012, fur_dir=lambda p: np.array([0, -.45, -1.]))
    out = [B]
    # 胸前和脖子的白毛
    if not baby:
        for row in range(6):
            s = row / 5
            c0 = np.array([0, ly + (-.02 + .5 * s) * k, (.36 + .06 * math.sin(s * 3) - .0 * s) * k])
            for j in range(13 - row):
                a = (j / (12 - row) - .5) * (2.5 - s * .5)
                q, nn = surface(B, c0 + np.array([math.sin(a) * .3 * k, rng.uniform(-.02, .02), (math.cos(a) - 1) * .26 * k]))
                out.append(tuft(q - nn * .02, unit(nn * .55 + np.array([0, -1., .1])), (.21 - .03 * s) * k * rng.uniform(.85, 1.2), .05 * k, 'Chest' if s < .55 else 'Neck', hexc(0xd9cdd2), hexc(0xfffaf2), bend=nn * -.18, up=nn, seg=4, sides=5, flat=.42))
    for n, s in (('L', -1), ('R', 1)):
        for f, z in (('F', .2), ('B', -.34)):  # 蹄上的绒毛
            for j in range(10 if not baby else 7):
                a = TAU * j / (10 if not baby else 7)
                out.append(tuft([s * .135 * k + math.cos(a) * .035 * k, .13 * k, (z + .01) * k + math.sin(a) * .035 * k], [math.cos(a) * .55, -1, math.sin(a) * .55], .095 * k, .028 * k, 'Shin' + f + n, hexc(0xe0d5cb), WHITE, bend=(0, -.1, 0), seg=3, sides=4))
        q, nn = hit(B, [s * .098 * hs, hy + .018 * hs, 3], [0, 0, -1])
        look = unit(nn + np.array([0, .02, .5]))
        out += eye(q - nn * .026 * hs, (.066 if not baby else .07) * hs, 'Eye' + n, look, iris=0x7a4a22 if not asc else 0xf0a030, ir=1.05, pr=.68)
        for i in range(3):  # 睫毛
            out.append(tuft(q + np.array([s * (.03 + .014 * i), .052 - .012 * i, .012 - .012 * i]) * hs, [s * .8, .55 - .15 * i, .25], .038 * hs, .006 * hs, 'Eye' + n, hexc(0x221a2c), hexc(0x221a2c), bend=(0, .3, 0), seg=2, sides=4))
        q, nn = hit(B, [s * .12 * hs, hy - .065 * hs, 3], [0, 0, -1])
        out.append(blush(q, .034 * hs, 'Head', nn, 0xff9c93))
    nose = np.array([0, hy - .06 * hs, hz + .335 * hs])
    out += [sphere(nose, (.058 if not baby else .06) * hs, 'Head', 0xff3340, 1.3, 22, 16), sphere(nose + np.array([-.02, .027, .042]) * hs, [.016 * hs, .012 * hs, .008 * hs], 'Head', 0xfff0f0, 1.45, 10, 6)]
    m = [np.array([x * hs, hy - (.137 - 3 * x * x) * hs, 0]) for x in np.linspace(-.05, .05, 7)]
    m = [hit(B, [x[0], x[1], 3], [0, 0, -1])[0] + [0, 0, .003] for x in m]
    out.append(tube(m, [.004, .008, .008, .008, .004], 'Jaw', 0x5b3a44, .2, 14, 6))
    for j in range(7):  # 头顶一撮毛
        out.append(tuft([(j - 3) * .018 * hs, hy + .145 * hs, hz - .01], [(j - 3) * .18, .75, .55], .12 * hs, .03 * hs, 'Head', hexc(deep), hexc(0x7f7db8), bend=(0, -.5, .25), seg=4, sides=5))
    # —— 角 ——
    horn0, horn1 = (hexc(0x6d4a38), hexc(0xe8cfa6)) if not asc else (hexc(0x7a5230), hexc(0xffe9a8))
    tips = []

    def antler(n, s):
        b = 'Horn' + n
        o = np.array([s * .07 * hs, hy + .12 * hs, hz - .06 * hs])
        q = k * ({'baby': .3, 'adult': .74, 'ascend': .92}[stage])
        g = .95 if asc else .35
        shade = lambda t, a: horn0 + (horn1 - horn0) * smooth(.25, 1., np.array(t)) * (1 - .12 * (math.sin(a * 3) > .4))

        def arm(pts, r, tipglow=True):
            P_ = [o + np.array([s * x, y, z]) * q for x, y, z in pts]
            t = tube(P_, r, b, 0, g, 22, 9, cols=shade)
            t.v += (noise(t.v * 24)[:, None] - .5) * .008
            out.append(t)
            tips.append((n, P_[-1]))
        if baby:
            arm([[0, 0, 0], [.16, .28, -.05], [.22, .62, -.02]], [.036 * k, .034 * k, .02 * k])
            arm([[.15, .26, -.05], [.36, .4, .05]], [.026 * k, .014 * k])
            return
        arm([[0, 0, 0], [.16, .12, -.12], [.34, .34, -.2], [.42, .62, -.12], [.34, .86, .02]], [.042 * k, .04 * k, .036 * k, .028 * k, .009 * k])
        arm([[.02, .05, 0], [.06, .13, .14], [.04, .26, .27], [.1, .36, .3]], [.032 * k, .028 * k, .022 * k, .007 * k])
        arm([[.3, .3, -.19], [.46, .42, -.28], [.56, .6, -.3]], [.028 * k, .02 * k, .007 * k])
        arm([[.41, .56, -.14], [.58, .68, -.1], [.64, .84, -.02]], [.024 * k, .018 * k, .006 * k])
        arm([[.39, .72, -.07], [.26, .84, -.1], [.2, 1.0, -.08]], [.02 * k, .016 * k, .006 * k])
        if asc:
            arm([[.22, .2, -.17], [.3, .24, -.34], [.34, .38, -.46]], [.024 * k, .018 * k, .006 * k])
            arm([[.34, .84, .0], [.22, .98, .1], [.2, 1.12, .2]], [.018 * k, .012 * k, .005 * k])
    for n, s in (('L', -1), ('R', 1)):
        antler(n, s)
    if not baby:
        for i, (n, p) in enumerate(tips):  # 角尖挂星星、铃铛、彩球
            drop = p + np.array([0, -.085 * k, 0])
            if i % (len(tips) // 2) == 1 or asc and i % 3 == 0:
                out.append(star(p + [0, .03, 0], .07 * k if not asc else .085 * k, 'Horn' + n, 0xffd84a, 1.4))
                continue
            out.append(tube([p, drop], [.004, .004], 'Horn' + n, 0xf0c04a, .6, 4, 5))
            if i % 2:
                out += bell(drop + [0, -.03 * k, 0], .036 * k, 'Horn' + n)
            else:
                out.append(sphere(drop + [0, -.03 * k, 0], .036 * k, 'Horn' + n, [0xd8323f, 0x3f8fe0, 0x3fb56a][i // 2 % 3], .97, 16, 12))
        # 挽具：红皮带、金铃铛
        for z, r, b, tilt in ((.1, .275, 'Chest', .12),):
            out.append(torus([0, ly + .09 * k, z * k], r * k, .026 * k, b, 0xc22434, .35, rot(math.pi / 2 + tilt), 54, 8, .93, 1.02, flat=1.8))
            for j in range(7):
                a = math.pi * (.12 + .76 * j / 6)
                p = np.array([math.cos(a) * r * .97 * k, ly + .09 * k + math.sin(a) * r * 1.05 * k, (z - .03) * k])
                out += bell(p, .03 * k, b, rot(0, 0, a - math.pi / 2))
        c, RR = np.array([0, ly + .4 * k, .33 * k]), rot(.75)
        ring = [hit(B, c + RR @ np.array([math.sin(a), 0, math.cos(a)]) * .8, -(RR @ np.array([math.sin(a), 0, math.cos(a)])))[0] for a in np.linspace(0, TAU, 37)]
        out.append(tube(ring, [.02 * k, .02 * k], 'Neck', 0xc22434, .35, raw=True, sides=8))
        out += bell(ring[0] + np.array([0, -.055, .03]) * k, .06 * k, 'Neck')
    else:
        c = np.array([0, ly + .27 * k, .25 * k])
        ring = [hit(B, c + rot(.6) @ np.array([math.sin(a), 0, math.cos(a)]) * .8, -(rot(.6) @ np.array([math.sin(a), 0, math.cos(a)])))[0] for a in np.linspace(0, TAU, 37)]
        out.append(tube(ring, [.024 * k, .024 * k], 'Neck', 0xc22434, .35, raw=True, sides=8))
        out += bell(ring[0] + np.array([0, -.05, .035]) * k, .055 * k, 'Neck')
    # 星点
    for _ in range(0 if baby else 34 if not asc else 64):
        q, nn = surface(B, np.array([rng.choice([-1, 1]) * .3, ly / k + rng.uniform(-.02, .34), rng.uniform(-.52, .22)]) * k)
        r = rng.choice([.006, .009, .013]) * k
        b = 'Hips' if q[2] < -.03 else 'Chest'
        out.append(sphere(q + nn * .002, [r, r, r * .5], b, 0xdfe6ff, 1.8, 6, 4, S.frame(nn) @ rot(-math.pi / 2)))
    veil = []
    if asc:
        # 极光鬃和尾：光纱带
        ribbons = [([0, hy + .05, hz - .16], [0, ly + .55, .02], [.02, ly + .62, -.42], [-.06, ly + .95, -.85], 0x5fffc8, 0x6f8dff), ([.05, hy - .05, hz - .2], [.14, ly + .46, -.05], [.26, ly + .5, -.5], [.4, ly + .75, -.95], 0x7af0ff, 0xb57bff),
                   ([-.05, hy - .05, hz - .2], [-.14, ly + .46, -.05], [-.26, ly + .48, -.5], [-.42, ly + .7, -.98], 0x6dffb0, 0x55b4ff), ([0, ly + .16, -.5], [.05, ly + .2, -.75], [-.02, ly + .42, -1.0], [.1, ly + .6, -1.28], 0x5fffc8, 0xc07bff),
                   ([0, ly + .14, -.5], [-.1, ly + .12, -.74], [-.2, ly + .26, -.98], [-.16, ly + .4, -1.22], 0x7af0ff, 0x7f8dff)]
        for i, (a, b, c, d, c0, c1) in enumerate(ribbons):
            bn = ['Neck', 'Mane', 'ManeTip'] if i < 3 else ['Tail', 'TailMid', 'TailTip']
            cc = lambda s, w, c0=c0, c1=c1: hexc(c0) * (1 - s) + hexc(c1) * s
            pts = [np.array(x) * [1, 1, 1] for x in (a, b, c, d)]
            t = tube(pts, [.05, .15, .17, .02], None, c0, .6, 40, 10, flat=.1, cols=cc, bones=bn, up=(1, 0, 0))
            s = np.append(np.repeat(np.linspace(0, 1, 40), 10), [0, 1])
            t.aux = .62 * np.sin(np.pi * np.clip(s * .9 + .1, 0, 1)) ** .7
            t.v[:, 1] += .035 * np.sin(s * 14 + i)
            veil.append(t)
            core = tube([p + [0, .02, 0] for p in pts], [.03, .045, .04, .004], None, c0, 1.25, 34, 7, flat=.35, cols=cc, bones=bn, up=(1, 0, 0))
            core.v[:, 1] += .035 * np.sin(np.append(np.repeat(np.linspace(0, 1, 34), 7), [0, 1]) * 14 + i)
            out.append(core)
        for n, s in (('L', -1), ('R', 1)):
            for f, z in (('F', .2), ('B', -.34)):
                out.append(torus([s * .135 * k, .17 * k, (z + .01) * k], .075 * k, .009 * k, 'Shin' + f + n, 0xffe27a, 1.4, rot(.1, 0, .1), 26, 6))
        L = [p for n, p in tips if n == 'L'][3]
        R = L * [-1, 1, 1]
        wire = S.curve([L, (L + R) / 2 + [0, -.2, .02], R], 40)
        out.append(tube(wire, [.005, .005], None, 0x1c3a28, .3, raw=True, sides=5, bones=['HornL', 'HornR']))
        for i in range(9):
            p, w = wire[2 + i * 4 + 1], (i + .5) / 9
            bb = bulb(p, [0, -1, 0], .022, 'HornL', BULBS[i % 5])
            for x in bb:
                x.bones = (['HornL', 'HornR'], np.repeat([[1 - w, w]], len(x.v), 0))
            out += bb
    height = max(float(m.v[:, 1].max()) for m in S.flat(out))
    bones = {'Root': (None, [0, 0, 0]), 'Hips': ('Root', [0, ly + .05 * k, -.18 * k]), 'Chest': ('Hips', [0, ly + .1 * k, .08 * k]), 'Neck': ('Chest', [0, ly + .2 * k, .24 * k]), 'Head': ('Neck', [0, hy - .07 * hs, hz - .08 * hs]),
             'Jaw': ('Head', [0, hy - .1 * hs, hz + .12 * hs]), 'Tail': ('Hips', [0, ly + .16 * k, -.47 * k]), 'TailMid': ('Tail', [0, ly + .2, -.75]), 'TailTip': ('TailMid', [0, ly + .4, -1.0]),
             'Mane': ('Neck', [0, ly + .5, -.02]), 'ManeTip': ('Mane', [0, ly + .6, -.45])}
    for n, s in (('L', -1), ('R', 1)):
        bones['Ear' + n] = ('Head', [s * .13 * hs, hy + .06 * hs, hz - .07 * hs])
        bones['Eye' + n] = ('Head', [s * .098 * hs, hy + .018 * hs, hz + .13 * hs])
        bones['Horn' + n] = ('Head', [s * .07 * hs, hy + .12 * hs, hz - .06 * hs])
        for f, z in (('F', .2), ('B', -.34)):
            bones['Leg' + f + n] = ('Hips' if f == 'B' else 'Chest', [s * .13 * k, ly + .02 * k, z * k])
            bones['Shin' + f + n] = ('Leg' + f + n, [s * .135 * k, ly * .5, (z if f == 'F' else z - .05) * k])
    ex = dict(drop=ly * .62, mouth=['Head', 0, round(-.06 * hs, 4), round(.43 * hs, 4)], hand=['ShinFR', 0, round(-ly * .42, 4), .1 * k], zones=[
        ['Head', 'head', [.2 * hs, .2 * hs, .3 * hs], [0, .06 * hs, .14 * hs]], ['Hips', 'belly', [.24 * k, .26 * k, .44 * k], [0, .03, .1 * k]],
        ['HornL', 'wing', [.2 * k, .3 * k, .2 * k], [-.2 * k, .3 * k, -.05]], ['HornR', 'wing', [.2 * k, .3 * k, .2 * k], [.2 * k, .3 * k, -.05]], ['Tail', 'tail', [.12 * k, .14 * k, .16 * k], [0, 0, -.06]]])
    return out, bones, ex, height, veil


PETS = dict(snowpuff=snowpuff, pinehog=pinehog, giftcoon=giftcoon, polardeer=polardeer)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    out = argv.pop(0)
    blend = argv.pop(argv.index('--blend') + 1) if '--blend' in argv else None
    want = [a for a in argv if not a.startswith('--')]
    if blend:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    x = 0.
    for name, make in PETS.items():
        for stage in ('baby', 'adult', 'ascend'):
            tag = name + '-' + stage
            if want and not any(tag.startswith(w) for w in want):
                continue
            parts, bones, ex, height, *rest = make(stage)
            ex = dict(height=round(height, 4), centerY=round(height * .46, 4), **ex)
            data = S.export(os.path.join(out, tag + '.glb'), parts, bones, ex, rest[0] if rest else None)
            if blend:
                S.to_blend(tag, data, bones, x)
                x += 2.2
    if blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend))


main()
