"""灵宠雕塑工具（在 Blender 里运行，用它自带的 numpy、openvdb 和 mathutils）。

身体用有向距离场把椭球、胶囊平滑融合成一整块，再由 OpenVDB 取表面；毛簇、眼睛、灯串、礼盒这些零件单独建。
坐标和游戏里一样：y 向上，面朝 +z，单位约等于页面里的 1。每个顶点存颜色、材质参数（光泽或自发光）、骨骼权重，
导出成页面 sculpt-rig.js 认得的 GLB：一个 Skin 网格（可选一个 Veil 光纱网格），骨骼静止时不带旋转，场景 extras 里放触摸区和挂点。
"""
import json, math, struct
import numpy as np
import openvdb
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau


def hexc(h):
    return np.array([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255])


def unit(v):
    v = np.asarray(v, float)
    return v / max(1e-9, np.linalg.norm(v))


def rot(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
            @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]))


def frame(d, up=(0, 1, 0)):
    """以 d 为 y 轴的一组正交轴（列向量 x, y, z）"""
    y = unit(d)
    up = np.asarray(up, float)
    if abs(y @ unit(up)) > .97:
        up = np.array([0, 0, 1.]) if abs(y[2]) < .9 else np.array([1., 0, 0])
    x = unit(np.cross(up, y))
    return np.stack([x, y, np.cross(x, y)], 1)


# —— 噪声 ——
def _h(i):
    n = (i[..., 0] * 374761393 + i[..., 1] * 668265263 + i[..., 2] * 2147483647 % 4294967296).astype(np.int64)
    n = (n ^ (n >> 13)) * 1274126177 & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.


def noise(p):
    p = np.asarray(p, float)
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * _h(i + np.array([dx, dy, dz]))
    return out


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# —— 距离场身体 ——
def ell(c, r, bone, col, k=.08, R=None):
    c, r = np.array(c, float), np.array(r, float) * (np.ones(3))

    def f(p):
        q = p - c
        if R is not None:
            q = q @ R
        a, b = np.linalg.norm(q / r, axis=-1), np.linalg.norm(q / (r * r), axis=-1)
        return a * (a - 1) / np.maximum(b, 1e-6)
    return dict(f=f, bone=bone, col=hexc(col), k=k, lo=c - r.max(), hi=c + r.max())


def cap(a, b, ra, rb, bone, col, k=.06):
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a

    def f(p):
        h = np.clip((p - a) @ ab / (ab @ ab), 0, 1)
        return np.linalg.norm(p - a - h[..., None] * ab, axis=-1) - (ra + (rb - ra) * h)
    m = max(ra, rb)
    return dict(f=f, bone=bone, col=hexc(col), k=k, lo=np.minimum(a, b) - m, hi=np.maximum(a, b) + m)


def field(prims, p):
    d = None
    for q in prims:
        e = q['f'](p)
        if d is None:
            d = e
            continue
        k = q['k']
        h = np.clip(.5 + .5 * (d - e) / k, 0, 1)
        d = d * (1 - h) + e * h - k * h * (1 - h)
    return d


class Mesh:
    """verts, tris, col(n,3), aux(n) 0–1 光泽或 1–2 自发光, w(n,4)+j(n,4)"""

    def __init__(s, v, t, col, aux, bones, ao=True):
        s.v, s.t = np.asarray(v, float), np.asarray(t, int)
        n = len(s.v)
        s.col = np.broadcast_to(np.asarray(col, float), (n, 3)).copy()
        s.aux = np.broadcast_to(np.asarray(aux, float), (n,)).copy()
        # bones：一个骨骼名，或 (名字列表, 权重矩阵 n×m)
        s.bones = bones
        s.ao = ao

    def normals(s):
        a, b, c = (s.v[s.t[:, i]] for i in range(3))
        fn = np.cross(b - a, c - a)
        n = np.zeros_like(s.v)
        for i in range(3):
            np.add.at(n, s.t[:, i], fn)
        return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]

    def move(s, t=(0, 0, 0), R=None, k=1):
        s.v = (s.v * k) @ (R.T if R is not None else np.eye(3)) + np.asarray(t, float)
        return s


def body(prims, res=.014, aux=.12, paint=None, fur=0, fur_dir=None, tc=.006, tw=.035, bump=None):
    """融合成整块。fur：毛流的凹凸深度；fur_dir(p) 给每点的毛向；paint(p, n, col) 改颜色，可以连 aux 一起返回"""
    lo = np.min([q['lo'] for q in prims], 0) - .06
    hi = np.max([q['hi'] for q in prims], 0) + .06
    n = np.ceil((hi - lo) / res).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * res for i in range(3)]
    d = np.empty(n, np.float32)
    for ix in range(0, n[0], 24):
        P = np.stack(np.meshgrid(ax[0][ix:ix + 24], ax[1], ax[2], indexing='ij'), -1)
        d[ix:ix + 24] = field(prims, P)
    g = openvdb.FloatGrid(4 * res)
    g.copyFromArray(np.clip(d, -4 * res, 4 * res))
    v, tri, quad = g.convertToPolygons(isovalue=0., adaptivity=0.)
    v = np.asarray(v, float) * res + lo
    quad = np.asarray(quad, int).reshape(-1, 4)
    t = np.concatenate([np.asarray(tri, int).reshape(-1, 3), quad[:, [0, 1, 2]], quad[:, [0, 2, 3]]])

    def grad(p, e=.004):
        return np.stack([field(prims, p + o) - field(prims, p - o) for o in np.eye(3) * e], -1) / (2 * e)
    for _ in range(2):
        G = grad(v)
        v = v - field(prims, v)[:, None] * G / np.maximum((G * G).sum(1), .2)[:, None]
    N = grad(v, .008)
    N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    a, b, c = (v[t[:, i]] for i in range(3))
    if (np.cross(b - a, c - a) * N[t[:, 0]]).sum() < 0:
        t = t[:, ::-1]
    D = np.stack([q['f'](v) for q in prims], 1)
    D -= D.min(1)[:, None]
    wc = np.exp(-D / tc)
    col = wc @ np.stack([q['col'] for q in prims]) / wc.sum(1)[:, None]
    names = list(dict.fromkeys(q['bone'] for q in prims))
    wb = np.zeros((len(v), len(names)))
    e = np.exp(-D / tw)
    for i, q in enumerate(prims):
        np.maximum.at(wb[:, names.index(q['bone'])], np.arange(len(v)), e[:, i])
    ax_ = np.full(len(v), aux, float)
    if paint:
        r = paint(v, N, col)
        col, ax_ = r if isinstance(r, tuple) else (r, ax_)
    if fur:
        f = fur_dir(v) if fur_dir else np.array([0, -1., -.3])
        f = np.broadcast_to(f, v.shape)
        f = f - (f * N).sum(1)[:, None] * N
        f = f / np.maximum(np.linalg.norm(f, axis=1), 1e-6)[:, None]
        s = np.cross(N, f)
        wob = (noise(v * 7) - .5) * .9
        u, w = (v * s).sum(1), (v * f).sum(1)
        strand = noise(np.stack([u * 46 + wob * 6, w * 9, np.full_like(u, 3.)], -1)) * .65 + noise(np.stack([u * 88 + wob * 9, w * 17, np.full_like(u, 9.)], -1)) * .35
        v = v + N * ((strand - .55) * fur)[:, None]
        col = np.clip(col * (1 + (strand - .5)[:, None] * .34), 0, 1)
    if bump:
        v = v + N * bump(v)[:, None]
    return Mesh(v, t, col, ax_, (names, wb))


# —— 零件 ——
def sphere(c, r, bone, col, aux=.3, seg=20, rings=14, R=None):
    th, ph = np.linspace(0, math.pi, rings + 1), np.linspace(0, TAU, seg, endpoint=False)
    v = [[0, 1, 0]] + [[math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)] for a in th[1:-1] for b in ph] + [[0, -1, 0]]
    t = []
    for j in range(seg):
        k = (j + 1) % seg
        t.append([0, 1 + k, 1 + j])
        for i in range(rings - 2):
            a, b = 1 + i * seg, 1 + (i + 1) * seg
            t += [[a + j, a + k, b + k], [a + j, b + k, b + j]]
        t.append([len(v) - 1, 1 + (rings - 2) * seg + j, 1 + (rings - 2) * seg + k])
    v = np.array(v) * (np.array(r, float) * np.ones(3))
    if R is not None:
        v = v @ R.T
    return Mesh(v + np.array(c, float), t, hexc(col) if isinstance(col, int) else col, aux, bone)


def curve(pts, n):
    """过这些点的 Catmull-Rom 曲线，取 n 个点"""
    p = np.array(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for x in np.linspace(0, len(pts) - 1, n):
        i = min(int(x), len(pts) - 2)
        u = x - i
        a, b, c, d = p[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


def lerpn(xs, n):
    xs = np.asarray(xs, float)
    return np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(xs)), xs)


def tube(pts, radii, bone, col, aux=.12, n=20, sides=10, flat=1., up=(0, 1, 0), cols=None, bones=None, raw=False, twist=0, squeeze=None):
    """沿曲线的管子。flat<1 压扁成带子；cols(s 0–1, 角度) 给颜色；bones 给一串骨骼沿长度过渡"""
    c = np.array(pts, float) if raw else curve(pts, n)
    n = len(c)
    r = lerpn(radii, n)
    d = np.gradient(c, axis=0)
    F = frame(d[0], up)
    x = F[:, 0]
    v = []
    for i in range(n):
        y = unit(d[i])
        x = unit(x - (x @ y) * y)
        z = np.cross(x, y)
        for a in np.linspace(0, TAU, sides, endpoint=False):
            b = a + twist * i / n
            v.append(c[i] + (x * math.cos(b) + z * math.sin(b) * flat) * r[i])
    v += [c[0], c[-1]]
    t = []
    for i in range(n - 1):
        for j in range(sides):
            k = (j + 1) % sides
            a, b = i * sides, (i + 1) * sides
            t += [[a + j, b + k, a + k], [a + j, b + j, b + k]]
    for j in range(sides):
        k = (j + 1) % sides
        t += [[len(v) - 2, j, k], [len(v) - 1, (n - 1) * sides + k, (n - 1) * sides + j]]
    s = np.repeat(np.linspace(0, 1, n), sides)
    s = np.append(s, [0, 1])
    an = np.append(np.tile(np.linspace(0, TAU, sides, endpoint=False), n), [0, 0])
    C = np.array([cols(a, b) for a, b in zip(s, an)]) if cols else (hexc(col) if isinstance(col, int) else col)
    if bones:
        x = s * (len(bones) - 1)
        W = np.maximum(0, 1 - np.abs(x[:, None] - np.arange(len(bones))))
        bone = (list(bones), W)
    return Mesh(v, t, C, aux, bone)


def tuft(p, d, length, width, bone, c0, c1, bend=(0, -.3, 0), sides=4, seg=3, flat=.5, aux=.06, up=(0, 1, 0)):
    """一撮毛（或一根松针、一片冰晶）：根粗尖细，朝 bend 弯"""
    d = unit(d)
    p, b = np.array(p, float), np.array(bend, float) * length
    s = np.linspace(0, 1, seg + 1)
    pts = p + np.outer(s * length, d) + np.outer(s * s, b)
    F = frame(d, up)
    v, col = [], []
    for i in range(seg):
        r = width * (1 - s[i]) ** .7 * (.8 + .7 * s[i])
        for a in np.linspace(0, TAU, sides, endpoint=False):
            v.append(pts[i] + (F[:, 0] * math.cos(a) + F[:, 2] * math.sin(a) * flat) * r)
            col.append(c0 + (c1 - c0) * s[i])
    v.append(pts[-1])
    col.append(c1)
    t = []
    for i in range(seg - 1):
        for j in range(sides):
            k = (j + 1) % sides
            a, e = i * sides, (i + 1) * sides
            t += [[a + j, e + k, a + k], [a + j, e + j, e + k]]
    for j in range(sides):
        t.append([(seg - 1) * sides + j, len(v) - 1, (seg - 1) * sides + (j + 1) % sides])
    return Mesh(v, t, np.array(col), aux, bone)


def torus(c, R0, r, bone, col, aux=.12, Rm=None, seg=40, sides=10, sx=1., sz=1., wave=None, cols=None, flat=1.):
    a = np.linspace(0, TAU, seg, endpoint=False)
    v, C = [], []
    for x in a:
        rr = r * (wave(x) if wave else 1)
        for b in np.linspace(0, TAU, sides, endpoint=False):
            q = R0 + rr * math.cos(b)
            v.append([q * math.cos(x) * sx, rr * flat * math.sin(b), q * math.sin(x) * sz])
            C.append(cols(x, b) if cols else (hexc(col) if isinstance(col, int) else col))
    t = []
    for i in range(seg):
        for j in range(sides):
            k, n = (j + 1) % sides, (i + 1) % seg
            t += [[i * sides + j, i * sides + k, n * sides + k], [i * sides + j, n * sides + k, n * sides + j]]
    m = Mesh(v, t, np.array(C), aux, bone)
    return m.move(c, Rm)


def star(c, r, bone, col, aux=1.7, points=5, inner=.45, depth=.3, R=None):
    v, n = [[0, 0, depth * r], [0, 0, -depth * r]], points * 2
    for i in range(n):
        a = math.pi / 2 + i * math.pi / points
        q = r if i % 2 == 0 else r * inner
        v.append([q * math.cos(a), q * math.sin(a), 0])
    P = np.array(v)
    vv, t = [], []
    for i in range(n):
        a, b = 2 + i, 2 + (i + 1) % n
        for tri in ((0, a, b), (1, b, a)):
            t.append([len(vv), len(vv) + 1, len(vv) + 2])
            vv += [P[j] for j in tri]
    m = Mesh(vv, t, hexc(col), aux, bone)
    return m.move(c, R)


def crystal(p, d, length, width, bone, c0, c1, aux=.9, sides=6, up=(0, 1, 0)):
    """六棱冰晶：每个面单独的顶点，边角分明"""
    F = frame(d, up)
    a = np.linspace(0, TAU, sides, endpoint=False)
    ring = lambda h, r: [np.array(p, float) + F @ np.array([math.cos(x) * r, h * length, math.sin(x) * r]) for x in a]
    A, B, top = ring(0, width * .7), ring(.68, width), np.array(p, float) + F[:, 1] * length
    v, t, col = [], [], []
    mid = c0 + (c1 - c0) * .6
    for i in range(sides):
        k = (i + 1) % sides
        s = len(v)
        v += [A[i], A[k], B[k], B[i]]
        col += [c0, c0, mid, mid]
        t += [[s, s + 2, s + 1], [s, s + 3, s + 2]]
        s = len(v)
        v += [B[i], B[k], top]
        col += [mid, mid, c1]
        t.append([s, s + 2, s + 1])
    return Mesh(v, t, np.array(col), aux, bone)


def gift(c, size, bone, col, ribbon, R=None, aux=.25):
    """圆角不做，棱用重复顶点；丝带是两条略大的箍加一个蝴蝶结"""
    w, h, d = np.array(size, float) / 2
    out = []

    def box(a, b, e, cc, ax):
        v, t = [], []
        for axis in range(3):
            for s in (-1, 1):
                u, q = [i for i in range(3) if i != axis]
                P = []
                for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    z = np.zeros(3)
                    z[axis], z[u], z[q] = s, x, y
                    P.append(z * np.array([a, b, e]))
                k = len(v)
                v += P
                f = [[k, k + 1, k + 2], [k, k + 2, k + 3]]
                nrm = np.cross(P[1] - P[0], P[2] - P[0])
                if nrm[axis] * s < 0:
                    f = [x[::-1] for x in f]
                t += f
        return Mesh(v, t, hexc(cc), ax, bone)
    out += [box(w, h, d, col, aux), box(w * .2, h * 1.025, d * 1.025, ribbon, .5), box(w * 1.025, h * 1.025, d * .2, ribbon, .5)]
    for s in (-1, 1):
        loop = [[0, h, 0], [s * w * .55, h * 1 + w * .55, 0], [s * w * .95, h + w * .28, 0], [0, h, 0]]
        out.append(tube(loop, [w * .1, w * .24, w * .24, w * .1], bone, ribbon, .5, 12, 6, flat=.35))
    out.append(sphere([0, h + w * .08, 0], w * .16, bone, ribbon, .5, 8, 6))
    for m in out:
        m.move(c, R)
    return out


def bell(c, r, bone, R=None, col=0xf0bf4a):
    m = [sphere([0, 0, 0], r, bone, col, .95, 18, 12), torus([0, 0, 0], r * .99, r * .1, bone, 0xd9a032, .9, seg=20, sides=6),
         sphere([0, -r * .62, r * .62], r * .2, bone, 0x5a3a14, .3, 8, 6), torus([0, r * 1.05, 0], r * .2, r * .07, bone, 0xd9a032, .9, rot(math.pi / 2), 12, 6)]
    for x in m:
        x.move(c, R)
    return m


def eye(c, r, bone, look, iris=0x5a3a22, rim=0x1a1216, sclera=None, ir=.8, pr=.5, squash=(1, 1, .6), shine=1.):
    """亮面大眼：从正面极点一圈圈画，瞳孔、虹膜、眼白的边界正好落在圈上；两点高光单独贴"""
    R = frame(look, (0, 1, 0)) @ np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]])  # 局部 z 朝 look，y 朝上
    if R[1, 1] < 0:
        R = R @ np.diag([-1, -1, 1.])
    base, dark, white = hexc(iris), hexc(rim), hexc(sclera) if sclera else None
    stops = [(0, pr, dark, dark)]
    stops += [(pr, ir, base * .75, np.clip(base * 1.35, 0, 1)), (ir, ir + .07, dark, dark)]
    if white is not None:
        stops += [(ir + .07, 1.35, white, white * .86), (1.35, 1.62, dark, dark)]
    else:
        stops += [(ir + .07, 1.62, dark, dark)]
    seg, v, t, col = 28, [], [], []
    for a0, a1, c0, c1 in stops:
        m = 4
        for i in range(m + 1):
            a = a0 + (a1 - a0) * i / m
            for j in range(seg):
                b = TAU * j / seg
                p = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)])
                v.append(p)
                # 虹膜下半圈亮、上半圈暗，像有光透进来
                g = 1 - .45 * max(0, p[1] / max(.05, math.sin(a))) if (a0, a1) == (pr, ir) else 1
                col.append(np.clip((c0 + (c1 - c0) * i / m) * g, 0, 1))
        s = len(v) - (m + 1) * seg
        for i in range(m):
            for j in range(seg):
                k = (j + 1) % seg
                t += [[s + i * seg + j, s + (i + 1) * seg + j, s + (i + 1) * seg + k], [s + i * seg + j, s + (i + 1) * seg + k, s + i * seg + k]]
    S = np.array(squash, float) * r
    out = [Mesh(np.array(v) * S, t, np.array(col), .97, bone, ao=False)]
    for x, y, q in ((-.36, .42, .24 * shine), (.32, -.34, .12 * shine)):
        z = math.sqrt(max(0, 1 - x * x - y * y))
        out.append(sphere(np.array([x, y, z * 1.02]) * S, [q * r, q * r, q * r * .22], bone, 0xffffff, 1.45, 12, 8))
        out[-1].ao = False
    for m in out:
        m.move(c, R)
    return out


def blush(c, r, bone, n, col=0xff8f9a):
    """腮红：贴在脸上的一小片圆饼"""
    F = frame(n)
    m = sphere([0, 0, 0], [r, r * .12, r * .72], bone, col, .04, 16, 6)
    m.ao = False
    return m.move(c, F)


def surface(m, P, N=None):
    """网格表面离 P 最近的点和法线（把零件贴上去用）"""
    if not hasattr(m, 'tree'):
        m.tree = BVHTree.FromPolygons(m.v.tolist(), m.t.tolist())
    q, n, _, _ = m.tree.find_nearest(Vector(P))
    return np.array(q), np.array(n)


def hit(m, o, d):
    """从 o 朝 d 打到的表面点和法线"""
    if not hasattr(m, 'tree'):
        m.tree = BVHTree.FromPolygons(m.v.tolist(), m.t.tolist())
    q, n, _, _ = m.tree.ray_cast(Vector(o), Vector(unit(d)))
    if q is None:
        return surface(m, o)
    return np.array(q), np.array(n)


# —— 合并、环境光遮蔽、导出 ——
def flat(xs):
    out = []
    for x in xs:
        out += flat(x) if isinstance(x, (list, tuple)) else [x]
    return out


def merge(parts, bones):
    idx = {b: i for i, b in enumerate(bones)}
    V, T, C, A, J, W, O, n = [], [], [], [], [], [], [], 0
    for m in flat(parts):
        k = len(m.v)
        V.append(m.v); T.append(m.t + n); C.append(m.col); A.append(m.aux); O.append(np.full(k, m.ao))
        if isinstance(m.bones, str):
            j, w = np.zeros((k, 4), int), np.zeros((k, 4))
            j[:, 0], w[:, 0] = idx[m.bones], 1
        else:
            names, full = m.bones
            top = np.argsort(-full, axis=1)[:, :4]
            if top.shape[1] < 4:
                top = np.pad(top, ((0, 0), (0, 4 - top.shape[1])))
                w = np.take_along_axis(full, top, 1)
                w[:, full.shape[1]:] = 0
            else:
                w = np.take_along_axis(full, top, 1)
            w = np.where(w < .02, 0, w)
            w /= w.sum(1)[:, None]
            j = np.array([idx[x] for x in names])[top]
            j = np.where(w > 0, j, 0)
        J.append(j); W.append(w); n += k
    return [np.concatenate(x) for x in (V, T, C, A, J, W, O)]


def occlude(V, T, N, rays=28, reach=.5, seed=7):
    tree = BVHTree.FromPolygons(V.tolist(), T.tolist())
    rng = np.random.default_rng(seed)
    d = rng.normal(size=(rays, 3))
    d /= np.linalg.norm(d, axis=1)[:, None]
    out = np.empty(len(V))
    ground = V[:, 1].min()
    for i, (p, n) in enumerate(zip(V, N)):
        q = d + n * 1.05
        q /= np.linalg.norm(q, axis=1)[:, None]
        o, s = Vector(p + n * .006), 0.
        for r in q:
            h = tree.ray_cast(o, Vector(r), reach)
            if h[0] is not None:
                s += 1 - (h[3] / reach) ** .5 * .9
            elif r[1] < -.2 and (p[1] - ground) / -r[1] < reach * .5:
                s += .35
        out[i] = 1 - s / rays
    return out


def vnormals(V, T):
    return Mesh(V, T, (0, 0, 0), 0, 'x').normals()


def export(path, parts, bones, extras, veil=None, shade=(.52, .46, .62), ao=True):
    """bones：{名字: (父, 位置)}，按父在前的顺序。返回合并后的数据给预览用"""
    names = list(bones)
    chunks, acc, views, off = [], [], [], 0

    def put(arr, comp, typ, target=None, norm=False, mm=False):
        nonlocal off
        raw = arr.tobytes()
        raw += b'\0' * (-len(raw) % 4)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw), **({'target': target} if target else {})})
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': arr.size if typ == 'SCALAR' else len(arr), 'type': typ}
        if norm:
            a['normalized'] = True
        if mm:
            a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
        acc.append(a)
        chunks.append(raw)
        off += len(raw)
        return len(acc) - 1
    meshes, mats, data = [], [], None
    for tag, ps in (('Skin', parts), ('Veil', veil)):
        if not ps:
            continue
        V, T, C, A, J, W, O = merge(ps, names)
        if tag == 'Skin':
            if ao:
                k = occlude(V, T, vnormals(V, T))
                k = np.where(O & (A < 1), k, 1)
                k = np.clip(k * 1.16, 0, 1)[:, None]
                C = C * (np.array(shade) + (1 - np.array(shade)) * k)
            aux = np.where(A < 1, np.clip(A, 0, 1) * 127, 128 + np.clip(A - 1, 0, 1) * 127)
            data = (V, T, C, A)
        else:
            aux = np.clip(A, 0, 1) * 255
        rgba = np.concatenate([np.clip(C, 0, 1) * 255, aux[:, None]], 1).round().astype(np.uint8)
        w8 = np.floor(W * 255).astype(int)
        w8[np.arange(len(w8)), W.argmax(1)] += 255 - w8.sum(1)
        prim = {'attributes': {'POSITION': put(V.astype('<f4'), 5126, 'VEC3', 34962, mm=True), 'COLOR_0': put(rgba, 5121, 'VEC4', 34962, True),
                               'JOINTS_0': put(J.astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': put(w8.astype(np.uint8), 5121, 'VEC4', 34962, True)},
                'indices': put(T.reshape(-1).astype('<u4' if len(V) > 65535 else '<u2'), 5125 if len(V) > 65535 else 5123, 'SCALAR', 34963), 'material': len(mats)}
        meshes.append({'name': tag, 'primitives': [prim]})
        mats.append({'name': tag, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .8}, 'doubleSided': True})
    ibm = np.tile(np.eye(4, dtype='<f4'), (len(names), 1, 1))
    for i, b in enumerate(names):
        ibm[i, 3, :3] = -np.array(bones[b][1])  # 列主序
    inv = put(ibm.reshape(-1, 16), 5126, 'MAT4')
    nodes = []
    for b in names:
        par, pos = bones[b]
        kids = [i for i, x in enumerate(names) if bones[x][0] == b]
        base = np.array(bones[par][1]) if par else np.zeros(3)
        nodes.append({'name': b, 'translation': [round(float(x), 5) for x in np.array(pos) - base], **({'children': kids} if kids else {})})
    roots = [i for i, b in enumerate(names) if not bones[b][0]]
    for i, m in enumerate(meshes):
        nodes.append({'name': m['name'], 'mesh': i, 'skin': 0})
        roots.append(len(nodes) - 1)
    js = {'asset': {'version': '2.0', 'generator': 'yu-lin blender sculpt'}, 'scene': 0, 'scenes': [{'nodes': roots, 'extras': extras}], 'nodes': nodes, 'meshes': meshes,
          'materials': mats, 'skins': [{'joints': list(range(len(names))), 'inverseBindMatrices': inv, 'skeleton': 0}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': off}]}
    raw = json.dumps(js, ensure_ascii=False, separators=(',', ':')).encode()
    raw += b' ' * (-len(raw) % 4)
    blob = b''.join(chunks)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(raw) + len(blob)) + struct.pack('<II', len(raw), 0x4E4F534A) + raw + struct.pack('<II', len(blob), 0x004E4942) + blob)
    print('WROTE', path, len(data[0]), '顶点', len(data[1]), '面', round((28 + len(raw) + len(blob)) / 1e6, 2), 'MB', flush=True)
    return data


def to_blend(name, data, bones, x=0.):
    """把成品放进 Blender 场景（顶点色材质 + 骨架），方便打开 .blend 看和改"""
    V, T, C, A = data
    P = np.stack([V[:, 0] + x, -V[:, 2], V[:, 1]], 1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.tolist(), [], T.tolist())
    att = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    lin = np.where(C <= .04045, C / 12.92, ((C + .055) / 1.055) ** 2.4)
    att.data.foreach_set('color', np.concatenate([lin, np.ones((len(C), 1))], 1).astype('f').ravel())
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    mat = bpy.data.materials.get('VertexColor')
    if not mat:
        mat = bpy.data.materials.new('VertexColor')
        mat.use_nodes = True
        nt = mat.node_tree
        a = nt.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Col'
        nt.links.new(a.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    me.materials.append(mat)
    arm = bpy.data.armatures.new(name + '骨架')
    ao = bpy.data.objects.new(name + '骨架', arm)
    bpy.context.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for b, (par, pos) in bones.items():
        e = arm.edit_bones.new(b)
        e.head = (pos[0] + x, -pos[2], pos[1])
        e.tail = (pos[0] + x, -pos[2], pos[1] + .08)
        if par:
            e.parent = eb[par]
        eb[b] = e
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob
