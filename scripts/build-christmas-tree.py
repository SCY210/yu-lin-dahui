"""Draws the Christmas tree on the home hero (docs/CHRISTMAS.md) as three SVG files in public/festive/:

- tree.svg: the tree and the presents under it, static, painted with a brush-ink texture and muted colours so it sits
  in the 水墨 landscape instead of looking pasted on;
- tree-lights.svg: the same frame with only the glowing parts (fairy lights, star halo and rays), which twinkle; kept
  apart so the textured tree is not repainted on every frame;
- snowbank.svg: the drift across the foot of the hero that the presents sink into.

Run `python scripts/build-christmas-tree.py` after changing it. The random seed is fixed, so the output is the same
every time.
"""
import math
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
FESTIVE = os.path.join(HERE, '..', 'public', 'festive')
R = random.Random(20261128)
W, H = 400, 420
CX, TOP, BASE = 228, 40, 340
GROUND = 404


def f(v):
    return f'{v:.1f}'


def halfw(y):
    return 10 + (y - TOP) / (BASE - TOP) * 138


def svg(body, defs='', style=''):
    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
    return head + (f'<style>{style}</style>' if style else '') + f'<defs>{defs}</defs>{body}</svg>\n'


# ---------------------------------------------------------------- the tree and presents (static)
defs = ['''
<filter id="brush" x="-8%" y="-8%" width="116%" height="116%">
 <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="d"/>
 <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed="11" result="g"/>
 <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.25" result="ga"/>
 <feComposite in="d" in2="ga" operator="in" result="grain"/>
 <feBlend in="grain" in2="d" mode="multiply"/>
</filter>
<filter id="edge" x="-8%" y="-8%" width="116%" height="116%">
 <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="layer" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2.8" flood-color="#030a07" flood-opacity=".55"/></filter>
<linearGradient id="pine" x1="0" x2="1"><stop offset="0" stop-color="#0a1712"/><stop offset=".4" stop-color="#18302a"/><stop offset=".75" stop-color="#2c4c40"/><stop offset="1" stop-color="#4b6d5d"/></linearGradient>
<linearGradient id="pineTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".4"/><stop offset=".5" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="ribbon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1dc9c"/><stop offset=".5" stop-color="#c9a24c"/><stop offset="1" stop-color="#7f5f22"/></linearGradient>
<linearGradient id="bark" x1="0" x2="1"><stop offset="0" stop-color="#22160d"/><stop offset=".5" stop-color="#4a3220"/><stop offset="1" stop-color="#1b110a"/></linearGradient>
<radialGradient id="giftShade" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#03080a" stop-opacity=".55"/><stop offset="1" stop-color="#03080a" stop-opacity="0"/></radialGradient>
''']
for name, hi, mid, lo in [('red', '#f08a7c', '#b3352a', '#4e0d08'), ('gold', '#f8e7b0', '#c99f45', '#5c3f10'),
                          ('pearl', '#ffffff', '#d9dcd6', '#6b726c'), ('jade', '#bfe3cf', '#3f7d62', '#0f2a1f')]:
    defs.append(f'<radialGradient id="b-{name}" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="{hi}"/>'
                f'<stop offset=".42" stop-color="{mid}"/><stop offset="1" stop-color="{lo}"/></radialGradient>')
body = []

body.append(f'<ellipse cx="{CX}" cy="{GROUND-12}" rx="150" ry="16" fill="url(#giftShade)"/>')
body.append(f'<rect x="{CX-12}" y="318" width="24" height="70" rx="3" fill="url(#bark)" filter="url(#brush)"/>')


def layer_path(i, top, bottom):
    half = halfw(bottom) + 6
    sag = 5 + i * 1.2

    def prof(x):
        u = (x - CX) / half
        return bottom + sag * (1 - u * u)

    pts = [(CX + R.uniform(-1, 1), top)]
    n = 5 + i
    for k in range(1, n):
        t = k / n
        y = top + (bottom - top) * t
        pts.append((CX - (halfw(y) + 4) * (0.55 + 0.45 * t) - (R.uniform(2, 7) if k % 2 else 0), y))
    x, tip = CX - half, True
    while x < CX + half:
        y = prof(x)
        pts.append((x, y + R.uniform(2.5, 7.5)) if tip else (x, y - R.uniform(3, 7)))
        x += R.uniform(3.6, 6.4)
        tip = not tip
    pts.append((CX + half, prof(CX + half) + 4))
    for k in range(n - 1, 0, -1):
        t = k / n
        y = top + (bottom - top) * t
        pts.append((CX + (halfw(y) + 4) * (0.55 + 0.45 * t) + (R.uniform(2, 7) if k % 2 else 0), y))
    return 'M' + ' L'.join(f'{f(a)} {f(b)}' for a, b in pts) + 'Z', half, prof


L = 9
tree = []
for i in reversed(range(L)):
    top = TOP + (BASE - TOP) * i / L * 0.86 - (6 if i == 0 else 0)
    bottom = TOP + (BASE - TOP) * (i + 1) / L + 8
    d, half, prof = layer_path(i, top, bottom)
    g = [f'<g filter="url(#layer)"><path d="{d}" fill="url(#pine)"/><path d="{d}" fill="url(#pineTop)"/>']
    strokes = {'#050d09': [], '#2f5747': [], '#5e8676': [], '#93b3a4': []}
    for _ in range(40 + i * 16):
        y = R.uniform(top + (bottom - top) * .3, bottom - 1)
        hw = halfw(y) * .96
        x = R.uniform(CX - hw, CX + hw)
        side = 1 if x > CX else -1
        u = (x - CX) / max(hw, 1)
        length = R.uniform(4.5, 9)
        dx, dy = side * length * R.uniform(.35, .7), length * R.uniform(.55, .9)
        if u > .35:
            color = R.choice(['#5e8676', '#5e8676', '#93b3a4', '#2f5747'])
        elif u < -.45:
            color = R.choice(['#050d09', '#050d09', '#2f5747'])
        else:
            color = R.choice(['#2f5747', '#2f5747', '#5e8676', '#050d09'])
        strokes[color].append(f'M{f(x)} {f(y)}l{f(dx)} {f(dy)}')
    for color, ds in strokes.items():
        op = {'#050d09': .55, '#2f5747': .7, '#5e8676': .6, '#93b3a4': .45}[color]
        g.append(f'<path d="{"".join(ds)}" stroke="{color}" stroke-width="1.05" stroke-linecap="round" opacity="{op}" fill="none"/>')
    # snow on the branch tips, left as soft white wash the way a painter leaves paper bare
    clumps = 2 + i // 2 + R.randint(0, 2)
    for u in sorted(R.uniform(-.88, .88) for _ in range(clumps)):
        x = CX + u * half
        y = prof(x) - R.uniform(3.5, 8)
        w = R.uniform(4.5, 8.5) + i * .35
        tilt = -u * 18
        lobes = [(-w * .55, R.uniform(.9, 1.2)), (0, R.uniform(1.25, 1.6)), (w * .55, R.uniform(.8, 1.15))]
        if R.random() < .5:
            lobes.append((w * R.uniform(.9, 1.1) * (1 if u > 0 else -1), R.uniform(.6, .8)))
        base = R.uniform(2.3, 3.1)
        shade = ''.join(f'<circle cx="{f(x+dx)}" cy="{f(y+1.4)}" r="{f(base*k)}"/>' for dx, k in lobes)
        white = ''.join(f'<circle cx="{f(x+dx)}" cy="{f(y-(base*k-base)*.6)}" r="{f(base*k)}"/>' for dx, k in lobes)
        g.append(f'<g transform="rotate({f(tilt)} {f(x)} {f(y)})"><g fill="#7f94a0" opacity=".45">{shade}</g>'
                 f'<g fill="#eef2ef" filter="url(#soft)">{white}</g>'
                 f'<ellipse cx="{f(x-w*.2)}" cy="{f(y-base*1.1)}" rx="{f(w*.35)}" ry="{f(base*.45)}" fill="#fbfcfa"/></g>')
    g.append('</g>')
    tree.append(''.join(g))
body.append(f'<g filter="url(#brush)">{"".join(tree)}</g>')


def spiral_segments(turns, phase, inset, wobble):
    segs, seg = [], []
    for s_ in range(241):
        t = s_ / 240
        y = TOP + 26 + t * (BASE - TOP - 30)
        a = t * 2 * math.pi * turns + phase
        x, yy, c = CX + math.sin(a) * halfw(y) * inset, y + math.cos(a) * wobble, math.cos(a)
        if c > 0.05:
            seg.append((x, yy))
        elif seg:
            if len(seg) > 3:
                segs.append(seg)
            seg = []
    return segs


# a gold ribbon wound round the tree, front half of each turn only
for seg in spiral_segments(3.2, 0.0, .9, 5):
    d = 'M' + ' L'.join(f'{f(a)} {f(b)}' for a, b in seg)
    body.append(f'<path d="{d}" stroke="#3a2a0c" stroke-width="4.4" stroke-linecap="round" fill="none" opacity=".45" transform="translate(0 1.4)"/>'
                f'<path d="{d}" stroke="url(#ribbon)" stroke-width="3.2" stroke-linecap="round" fill="none" opacity=".92"/>'
                f'<path d="{d}" stroke="#fff3cf" stroke-width=".8" stroke-linecap="round" fill="none" opacity=".55" transform="translate(0 -.8)"/>')


def bauble(x, y, r, c):
    return (f'<g><path d="M{f(x)} {f(y-r-6)}v4" stroke="#9c8040" stroke-width=".8"/>'
            f'<rect x="{f(x-r*.32)}" y="{f(y-r-2.6)}" width="{f(r*.64)}" height="3.4" rx=".8" fill="#c9a95c"/>'
            f'<circle cx="{f(x)}" cy="{f(y+1.2)}" r="{f(r)}" fill="#000" opacity=".3"/>'
            f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="url(#b-{c})"/>'
            f'<ellipse cx="{f(x-r*.35)}" cy="{f(y-r*.38)}" rx="{f(r*.28)}" ry="{f(r*.18)}" fill="#fff" opacity=".8" transform="rotate(-35 {f(x-r*.35)} {f(y-r*.38)})"/></g>')


# cinnabar and gold baubles, sparse like plum blossom on an ink branch, a few pearls and jade
for x, y, r, c in [(206, 96, 5.6, 'red'), (252, 108, 5, 'gold'), (228, 132, 5.8, 'pearl'), (186, 154, 6.2, 'red'), (274, 164, 6.6, 'gold'),
                   (222, 190, 7, 'red'), (168, 214, 6.8, 'gold'), (292, 216, 7.2, 'red'), (244, 240, 7.4, 'jade'), (196, 262, 7.4, 'red'),
                   (148, 280, 7.6, 'gold'), (318, 272, 7.6, 'red'), (272, 300, 8, 'gold'), (214, 316, 7.8, 'red'), (124, 322, 7.2, 'pearl'), (340, 324, 7.2, 'gold')]:
    body.append(bauble(x, y, r, c))


def shuttle(x, y, s):
    return (f'<g transform="translate({f(x)} {f(y)}) scale({s})"><path d="M0 -14v5" stroke="#9c8040" stroke-width=".9"/>'
            '<path d="M-4 -6 L-10 12 Q-7.5 15 -5 12 Q-2.5 15 0 12 Q2.5 15 5 12 Q7.5 15 10 12 L4 -6Z" fill="#f1ede2" stroke="#4d5248" stroke-width=".8"/>'
            '<path d="M-2 -6 L-5 12 M0 -6 V12 M2 -6 L5 12" stroke="#aaa797" stroke-width=".6"/>'
            '<path d="M-6.4 1 Q0 3.4 6.4 1" stroke="#a8322a" stroke-width="1.6" fill="none"/>'
            '<path d="M-4 -6 C-4 -11 4 -11 4 -6Z" fill="#c9a660" stroke="#6e5328" stroke-width=".8"/></g>')


body.append(shuttle(258, 142, .95))


def racket(x, y, lean, frame, accent, shaft, grip, name):
    """A simplified racket hanging by a thread from the top of its head, in the colours of a model the club plays
    (the name is only a comment: at this size the colours are what players recognise)."""
    n = name.replace(' ', '')
    defs.append(f'<clipPath id="head-{n}"><ellipse cx="0" cy="-12" rx="6.2" ry="8.4"/></clipPath>')
    strings = ''.join(f'<path d="M{k} -21V-3"/>' for k in range(-6, 7, 2)) + ''.join(f'<path d="M-7 {k}H7"/>' for k in range(-20, -3, 2))
    return (f'<g transform="translate({f(x)} {f(y)}) rotate({lean})"><path d="M0 -27v6.5" stroke="#9c8040" stroke-width=".8"/>'
            f'<g clip-path="url(#head-{n})" stroke="#e9e6dc" stroke-width=".35" opacity=".85">{strings}</g>'
            f'<ellipse cx="0" cy="-12" rx="6.2" ry="8.4" fill="none" stroke="{frame}" stroke-width="2.1"/>'
            f'<path d="M-5.2 -17 A6.2 8.4 0 0 1 5.2 -17" fill="none" stroke="{accent}" stroke-width="2.1"/>'
            f'<path d="M-2.6 -4 L0 -1.4 L2.6 -4" fill="none" stroke="{frame}" stroke-width="1.4"/>'
            f'<path d="M0 -1.6 V13" stroke="{shaft}" stroke-width="1.5"/>'
            f'<path d="M0 3 V7" stroke="{accent}" stroke-width="1.5"/>'
            f'<rect x="-1.9" y="13" width="3.8" height="10" rx="1.2" fill="{grip}"/>'
            f'<path d="M-1.9 15.5 L1.9 14.5 M-1.9 18.5 L1.9 17.5 M-1.9 21.5 L1.9 20.5" stroke="#ffffff" stroke-width=".45" opacity=".35"/>'
            f'<rect x="-2.2" y="22.6" width="4.4" height="1.8" rx=".8" fill="{accent}"/></g>')


# rackets on the tree: 100ZZ in navy and red, 1000Z in lightning yellow, 88D Pro in black and gold
body.append(racket(176, 232, 14, '#1f2c66', '#d13a2c', '#1f2c66', '#151515', '100ZZ'))
body.append(racket(292, 190, -12, '#f0cf1c', '#1a1a1a', '#f0cf1c', '#151515', '1000Z'))
body.append(racket(236, 278, 6, '#161616', '#caa04e', '#161616', '#e9e4d8', '88D Pro'))
body.append(racket(208, 156, -16, '#1f2c66', '#d13a2c', '#1f2c66', '#151515', '100ZZ 2'))

# the star: faceted gold points (its glow lives in tree-lights.svg)
SX, SY = CX, 34
pts = [(SX + math.cos(-math.pi / 2 + k * math.pi / 5) * (19 if k % 2 == 0 else 8),
        SY + math.sin(-math.pi / 2 + k * math.pi / 5) * (19 if k % 2 == 0 else 8)) for k in range(10)]
facets = ''.join(f'<path d="M{SX} {SY} L{f(pts[k][0])} {f(pts[k][1])} L{f(pts[(k+1)%10][0])} {f(pts[(k+1)%10][1])}Z" fill="{"#fbe7a0" if k % 2 == 0 else "#c48e22"}"/>' for k in range(10))
outline = ' L'.join(f'{f(a)} {f(b)}' for a, b in pts)
body.append(f'<g>{facets}<path d="M{outline}Z" fill="none" stroke="#8a5e12" stroke-width="1" stroke-linejoin="round"/>'
            f'<circle cx="{SX-3}" cy="{SY-5}" r="2.2" fill="#fff" opacity=".8"/></g>')

# presents: muted ink-palette boxes, lit from the upper left, painted with the same brush texture
PALETTES = {
    'cinnabar': ('#c04a3d', '#86291f', '#d4645a', '#5e1912'),
    'jade': ('#4f8a70', '#2a5646', '#64a085', '#1b3a2e'),
    'ivory': ('#f2ead7', '#cbbd9f', '#fbf5e6', '#a69878'),
    'ink': ('#4a5d82', '#27344e', '#5f739a', '#1a2336'),
    'gold': ('#d8b468', '#9f7d38', '#e7c97f', '#76592a'),
}
RIBBONS = {'gold': ('#f1dda0', '#c9a24c', '#87652a'), 'red': ('#d9695c', '#a4342a', '#621812'),
           'jade': ('#8fc0a6', '#3a6b55', '#173a2b'), 'ivory': ('#fbf7ea', '#e2d6b8', '#a99a76')}
gift_ids = [0]


def gift(x, bottom, w, h, d, box, ribbon, lean=0):
    gift_ids[0] += 1
    n = gift_ids[0]
    fl, fd, tp, sd = PALETTES[box]
    rl, rm, rd = RIBBONS[ribbon]
    defs.append(f'<linearGradient id="gf{n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{fl}"/><stop offset="1" stop-color="{fd}"/></linearGradient>'
                f'<linearGradient id="rv{n}" x1="0" x2="1"><stop offset="0" stop-color="{rd}"/><stop offset=".35" stop-color="{rm}"/><stop offset=".55" stop-color="{rl}"/><stop offset=".75" stop-color="{rm}"/><stop offset="1" stop-color="{rd}"/></linearGradient>'
                f'<linearGradient id="rh{n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{rd}"/><stop offset=".35" stop-color="{rm}"/><stop offset=".55" stop-color="{rl}"/><stop offset=".75" stop-color="{rm}"/><stop offset="1" stop-color="{rd}"/></linearGradient>'
                f'<radialGradient id="rb{n}" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="{rl}"/><stop offset=".5" stop-color="{rm}"/><stop offset="1" stop-color="{rd}"/></radialGradient>')
    y, dy = bottom - h, d * .55
    s = [f'<g transform="rotate({lean} {f(x+w/2)} {bottom})">',
         f'<path d="M{f(x+w)} {f(y)} l{f(d)} {f(-dy)} v{f(h)} l{f(-d)} {f(dy)}Z" fill="{sd}"/>',
         f'<path d="M{f(x)} {f(y)} l{f(d)} {f(-dy)} h{f(w)} l{f(-d)} {f(dy)}Z" fill="{tp}"/>',
         f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="1.2" fill="url(#gf{n})"/>',
         f'<path d="M{f(x+.6)} {f(y+.6)} h{f(w-1.2)}" stroke="#fff" stroke-width="1" opacity=".22"/>']
    rw = max(4.5, w * .13)
    mx, hy = x + w * .5 - rw / 2, y + h * .46 - rw / 2
    s += [f'<rect x="{f(mx)}" y="{f(y)}" width="{f(rw)}" height="{f(h)}" fill="url(#rv{n})"/>',
          f'<rect x="{f(x)}" y="{f(hy)}" width="{f(w)}" height="{f(rw)}" fill="url(#rh{n})"/>',
          f'<path d="M{f(x+w)} {f(hy)} l{f(d)} {f(-dy)} v{f(rw)} l{f(-d)} {f(dy)}Z" fill="{rd}"/>',
          f'<path d="M{f(mx)} {f(y)} l{f(d)} {f(-dy)} h{f(rw)} l{f(-d)} {f(dy)}Z" fill="{rm}"/>']
    bx, by, bs = x + w / 2 + d / 2, y - dy / 2, max(8, w * .2)
    for side in (-1, 1):
        lx = bx + side * bs * 1.05
        s.append(f'<path d="M{f(bx)} {f(by)} C{f(bx+side*bs*.5)} {f(by-bs*1.05)} {f(lx+side*bs*.55)} {f(by-bs*.95)} {f(lx+side*bs*.35)} {f(by-bs*.05)} C{f(lx+side*bs*.2)} {f(by+bs*.4)} {f(bx+side*bs*.4)} {f(by+bs*.25)} {f(bx)} {f(by)}Z" fill="url(#rb{n})" stroke="{rd}" stroke-width=".7"/>')
        s.append(f'<path d="M{f(bx+side*bs*.25)} {f(by-bs*.12)} C{f(bx+side*bs*.55)} {f(by-bs*.62)} {f(lx+side*bs*.2)} {f(by-bs*.55)} {f(lx+side*bs*.12)} {f(by-bs*.12)}Z" fill="{rd}" opacity=".55"/>')
        tx = bx + side * bs * .75
        s.append(f'<path d="M{f(bx+side)} {f(by+1)} Q{f(bx+side*bs*.35)} {f(by+bs*.55)} {f(tx)} {f(by+bs*1.05)} l{f(-side*bs*.18)} {f(-bs*.2)} l{f(-side*bs*.12)} {f(bs*.24)} Q{f(bx+side*bs*.1)} {f(by+bs*.5)} {f(bx-side)} {f(by+1)}Z" fill="url(#rb{n})" stroke="{rd}" stroke-width=".6"/>')
    s.append(f'<ellipse cx="{f(bx)}" cy="{f(by)}" rx="{f(bs*.3)}" ry="{f(bs*.24)}" fill="url(#rb{n})" stroke="{rd}" stroke-width=".7"/></g>')
    return ''.join(s)


gifts = [gift(170, 392, 54, 44, 12, 'jade', 'red'), gift(234, 392, 44, 36, 11, 'ivory', 'red'),
         gift(126, 402, 42, 28, 10, 'ink', 'gold'), gift(186, 405, 56, 36, 12, 'cinnabar', 'gold'),
         gift(252, 405, 36, 26, 10, 'gold', 'red'), gift(100, 406, 24, 16, 7, 'cinnabar', 'ivory', lean=-6)]
body.append(f'<g filter="url(#edge)">{"".join(gifts)}</g>')

defs.append('<linearGradient id="cyl" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".16" stop-color="#000" stop-opacity=".1"/><stop offset=".3" stop-color="#fff" stop-opacity=".32"/><stop offset=".4" stop-color="#fff" stop-opacity=".04"/><stop offset=".78" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>'
            '<linearGradient id="cylH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".2" stop-color="#fff" stop-opacity=".32"/><stop offset=".36" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>'
            '<linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#4a360b"/><stop offset=".12" stop-color="#9a7622"/><stop offset=".26" stop-color="#f6e7a2"/><stop offset=".36" stop-color="#d9b552"/><stop offset=".6" stop-color="#b8922f"/><stop offset=".82" stop-color="#8a6a1c"/><stop offset="1" stop-color="#3e2d09"/></linearGradient>'
            '<linearGradient id="goldV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>'
            '<linearGradient id="capBlue" x1="0" x2="1"><stop offset="0" stop-color="#0e2a63"/><stop offset=".3" stop-color="#4f7fd6"/><stop offset=".45" stop-color="#2a5bb8"/><stop offset="1" stop-color="#0c214f"/></linearGradient>'
            '<linearGradient id="capGold" x1="0" x2="1"><stop offset="0" stop-color="#5a420e"/><stop offset=".3" stop-color="#fbeaa8"/><stop offset=".45" stop-color="#cfa944"/><stop offset="1" stop-color="#4a360b"/></linearGradient>')


def cap(x, y, w, fill):
    """A screw cap seen from slightly above: a shaded side with grip ridges and a lit, slightly domed top."""
    ridges = ''.join(f'<path d="M{f(x+w*k/9)} {f(y-6)} v7.4" stroke="#000" stroke-width=".35" opacity=".28"/>' for k in range(1, 9))
    return (f'<rect x="{f(x-.9)}" y="{f(y-6)}" width="{f(w+1.8)}" height="8" rx="1.3" fill="{fill}"/>{ridges}'
            f'<path d="M{f(x-.9)} {f(y+1.6)} h{f(w+1.8)}" stroke="#000" stroke-width=".8" opacity=".35"/>'
            f'<ellipse cx="{f(x+w/2)}" cy="{f(y-6)}" rx="{f(w/2+.9)}" ry="{f(w*.17)}" fill="{fill}"/>'
            f'<ellipse cx="{f(x+w/2)}" cy="{f(y-6)}" rx="{f(w/2+.9)}" ry="{f(w*.17)}" fill="#fff" opacity=".14"/>'
            f'<ellipse cx="{f(x+w*.4)}" cy="{f(y-6.5)}" rx="{f(w*.22)}" ry="{f(w*.055)}" fill="#fff" opacity=".45"/>')


def foot(x, bottom, w, fill):
    return (f'<rect x="{f(x-.5)}" y="{f(bottom-4)}" width="{f(w+1)}" height="4" fill="{fill}"/>'
            f'<ellipse cx="{f(x+w/2)}" cy="{f(bottom)}" rx="{f(w/2+.5)}" ry="{f(w*.16)}" fill="{fill}"/>')


def shuttle_icon(x, y, scale, color):
    return (f'<g transform="translate({f(x)} {f(y)}) scale({scale})"><path d="M-3 -3.6 L-6.4 5 Q-3.2 6.8 0 5 Q3.2 6.8 6.4 5 L3 -3.6Z" fill="none" stroke="{color}" stroke-width=".8"/>'
            f'<path d="M-1.5 -3.6 L-3 5 M0 -3.6 V5 M1.5 -3.6 L3 5 M-5 1.4 Q0 3 5 1.4" stroke="{color}" stroke-width=".55" fill="none"/>'
            f'<path d="M-3 -3.6 C-3 -7.4 3 -7.4 3 -3.6Z" fill="{color}"/></g>')


tube_ids = [0]


def yonex_standing(x, bottom, w, h):
    """Yonex Aerosensa 50, standing: royal-blue left side and green right side with YONEX in large white letters
    wrapping round them, the white front panel with the shuttlecock, PUSH IN, AEROSENSA 50 and BADMINTON FEATHER
    SHUTTLECOCK running down it in navy, AS-50 · 1 DOZ. at the foot, and blue caps."""
    tube_ids[0] += 1
    n = tube_ids[0]
    y = bottom - h
    defs.append(f'<clipPath id="yx{n}"><rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}"/></clipPath>')
    navy = '#1a3577'
    body = (f'<g clip-path="url(#yx{n})"><rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="#f8f9f7"/>'
            f'<rect x="{f(x-1)}" y="{f(y)}" width="{f(w*.24)}" height="{f(h)}" fill="#1f4fa8"/>'
            f'<rect x="{f(x+w*.78)}" y="{f(y)}" width="{f(w*.24)}" height="{f(h)}" fill="#1b9a4b"/>'
            f'<text transform="translate({f(x+w*.2)} {f(y+h*.5)}) rotate(-90)" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="{f(w*.42)}" text-anchor="middle" textLength="{f(h*.62)}" lengthAdjust="spacingAndGlyphs" fill="#fff" opacity=".95">YONEX</text>'
            f'<text transform="translate({f(x+w*.98)} {f(y+h*.5)}) rotate(-90)" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="{f(w*.42)}" text-anchor="middle" textLength="{f(h*.62)}" lengthAdjust="spacingAndGlyphs" fill="#fff" opacity=".95">YONEX</text>'
            + shuttle_icon(x + w * .5, y + h * .1, w / 30, navy) +
            f'<text x="{f(x+w*.5)}" y="{f(y+h*.045)}" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="{f(w*.075)}" text-anchor="middle" fill="{navy}">▽ PUSH IN</text>'
            f'<text transform="translate({f(x+w*.52)} {f(y+h*.55)}) rotate(90)" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="{f(h*.064)}" text-anchor="middle" fill="{navy}">AEROSENSA 50</text>'
            f'<text transform="translate({f(x+w*.33)} {f(y+h*.55)}) rotate(90)" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="{f(w*.09)}" text-anchor="middle" textLength="{f(h*.52)}" lengthAdjust="spacingAndGlyphs" fill="{navy}">BADMINTON FEATHER SHUTTLECOCK</text>'
            f'<text x="{f(x+w*.5)}" y="{f(y+h*.9)}" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="{f(w*.1)}" text-anchor="middle" fill="{navy}">AS-50</text>'
            f'<text x="{f(x+w*.5)}" y="{f(y+h*.94)}" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="{f(w*.09)}" text-anchor="middle" fill="{navy}">1 DOZ.</text>'
            f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="url(#cyl)"/>'
            f'<path d="M{f(x+w*.3)} {f(y)} V{f(bottom)}" stroke="#fff" stroke-width="1.1" opacity=".4"/></g>')
    return (f'<ellipse cx="{f(x+w/2)}" cy="{f(bottom+.5)}" rx="{f(w*.85)}" ry="3.2" fill="#000" opacity=".42"/>'
            + foot(x, bottom, w, 'url(#capBlue)') + body + cap(x, y, w, 'url(#capBlue)'))


def rsl_standing(x, bottom, w, h):
    """RSL Ultimate, standing: a metallic gold tube; at the top the red, white and blue RSL badge with its shield and
    ENGLAND; in the middle the dark engraved crest panel with gold scrollwork, a crown, R·S·L, a great U with
    ultimate across it, Badminton Shuttlecocks and SINCE 1928; Tourney in large serif letters lower down; gold caps."""
    tube_ids[0] += 1
    n = tube_ids[0]
    y = bottom - h
    cx = x + w / 2
    defs.append(f'<clipPath id="rs{n}"><rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}"/></clipPath>')
    ink = '#2a1d07'
    # badge: RSL in white on blue boxes over a red and white cross
    by, bh, bw = y + h * .035, h * .065, w * .82
    bx = cx - bw / 2
    badge = (f'<rect x="{f(bx)}" y="{f(by)}" width="{f(bw)}" height="{f(bh)}" fill="#fff" stroke="#1c3f93" stroke-width=".5"/>'
             f'<path d="M{f(bx)} {f(by)} L{f(bx+bw)} {f(by+bh)} M{f(bx+bw)} {f(by)} L{f(bx)} {f(by+bh)}" stroke="#d1232d" stroke-width="{f(bh*.22)}"/>'
             + ''.join(f'<rect x="{f(bx+bw*(.06+k*.32))}" y="{f(by+bh*.12)}" width="{f(bw*.26)}" height="{f(bh*.76)}" fill="#1c3f93"/>'
                       f'<text x="{f(bx+bw*(.19+k*.32))}" y="{f(by+bh*.78)}" font-family="Georgia,Times New Roman,serif" font-weight="700" font-size="{f(bh*.72)}" text-anchor="middle" fill="#fff">{ch}</text>' for k, ch in enumerate('RSL')) +
             f'<path d="M{f(cx-w*.12)} {f(by+bh)} v{f(h*.03)} q0 {f(h*.03)} {f(w*.12)} {f(h*.04)} q{f(w*.12)} {f(-h*.01)} {f(w*.12)} {f(-h*.04)} v{f(-h*.03)}" fill="#fff" stroke="#1c3f93" stroke-width=".5"/>'
             f'<text x="{f(cx)}" y="{f(by+bh+h*.085)}" font-family="Georgia,Times New Roman,serif" font-size="{f(w*.085)}" letter-spacing=".4" text-anchor="middle" fill="{ink}">ENGLAND</text>')
    # crest panel with scrollwork
    py, ph = y + h * .24, h * .48
    scroll = ''
    for k in range(6):
        sy = py + ph * (.08 + k * .16)
        for side in (-1, 1):
            ex = cx + side * w * .46
            scroll += (f'<path d="M{f(ex)} {f(sy)} c{f(-side*w*.16)} {f(-h*.015)} {f(-side*w*.2)} {f(h*.03)} {f(-side*w*.1)} {f(h*.045)} c{f(side*w*.07)} {f(h*.008)} {f(side*w*.08)} {f(-h*.02)} {f(side*w*.02)} {f(-h*.022)}" stroke="#e7c867" stroke-width=".6" fill="none"/>'
                       f'<path d="M{f(ex)} {f(sy+h*.05)} q{f(-side*w*.1)} {f(h*.02)} {f(-side*w*.04)} {f(h*.05)}" stroke="#e7c867" stroke-width=".5" fill="none" opacity=".8"/>')
    crown = (f'<path d="M{f(cx-w*.13)} {f(py+ph*.1)} l{f(w*.03)} {f(-ph*.07)} l{f(w*.05)} {f(ph*.04)} l{f(w*.05)} {f(-ph*.06)} l{f(w*.05)} {f(ph*.06)} l{f(w*.05)} {f(-ph*.04)} l{f(w*.03)} {f(ph*.07)}Z" fill="#e7c867"/>'
             f'<rect x="{f(cx-w*.13)}" y="{f(py+ph*.1)}" width="{f(w*.26)}" height="{f(ph*.025)}" fill="#e7c867"/>')
    panel = (f'<rect x="{f(x+w*.06)}" y="{f(py)}" width="{f(w*.88)}" height="{f(ph)}" rx="{f(w*.1)}" fill="#24190a"/>'
             f'<rect x="{f(x+w*.06)}" y="{f(py)}" width="{f(w*.88)}" height="{f(ph)}" rx="{f(w*.1)}" fill="none" stroke="#e7c867" stroke-width=".6"/>'
             + scroll + crown +
             f'<text x="{f(cx)}" y="{f(py+ph*.27)}" font-family="Georgia,Times New Roman,serif" font-weight="700" font-size="{f(w*.24)}" text-anchor="middle" textLength="{f(w*.5)}" lengthAdjust="spacingAndGlyphs" fill="#f1d77c">R·S·L</text>'
             f'<path d="M{f(cx-w*.16)} {f(py+ph*.33)} v{f(ph*.2)} q0 {f(ph*.13)} {f(w*.16)} {f(ph*.13)} q{f(w*.16)} 0 {f(w*.16)} {f(-ph*.13)} v{f(-ph*.2)}" fill="none" stroke="#e7c867" stroke-width="{f(w*.06)}"/>'
             f'<text x="{f(cx)}" y="{f(py+ph*.52)}" font-family="Georgia,Times New Roman,serif" font-style="italic" font-weight="700" font-size="{f(w*.2)}" text-anchor="middle" textLength="{f(w*.66)}" lengthAdjust="spacingAndGlyphs" fill="#fff4c4">ultimate</text>'
             f'<text x="{f(cx)}" y="{f(py+ph*.75)}" font-family="Georgia,Times New Roman,serif" font-style="italic" font-size="{f(w*.11)}" text-anchor="middle" textLength="{f(w*.56)}" lengthAdjust="spacingAndGlyphs" fill="#e7c867">Badminton</text>'
             f'<text x="{f(cx)}" y="{f(py+ph*.83)}" font-family="Georgia,Times New Roman,serif" font-style="italic" font-size="{f(w*.11)}" text-anchor="middle" textLength="{f(w*.62)}" lengthAdjust="spacingAndGlyphs" fill="#e7c867">Shuttlecocks</text>'
             f'<rect x="{f(cx-w*.26)}" y="{f(py+ph*.87)}" width="{f(w*.52)}" height="{f(ph*.07)}" fill="#e7c867"/>'
             f'<text x="{f(cx)}" y="{f(py+ph*.925)}" font-family="Georgia,Times New Roman,serif" font-weight="700" font-size="{f(ph*.05)}" text-anchor="middle" textLength="{f(w*.44)}" lengthAdjust="spacingAndGlyphs" fill="#24190a">SINCE 1928</text>')
    body = (f'<g clip-path="url(#rs{n})"><rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="url(#gold)"/>'
            f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="url(#goldV)"/>'
            + badge + panel +
            f'<text x="{f(x-w*.04)}" y="{f(y+h*.86)}" font-family="Georgia,Times New Roman,serif" font-size="{f(w*.52)}" fill="{ink}" opacity=".9">Tou</text>'
            f'<path d="M{f(x)} {f(y+h*.875)} h{f(w)}" stroke="{ink}" stroke-width=".5" opacity=".7"/>'
            f'<text x="{f(cx)}" y="{f(y+h*.91)}" font-family="Georgia,Times New Roman,serif" font-size="{f(w*.09)}" text-anchor="middle" fill="{ink}">Badminton</text>'
            f'<text x="{f(cx)}" y="{f(y+h*.945)}" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="{f(w*.085)}" text-anchor="middle" fill="{ink}">RSL-1928.com</text>'
            f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="url(#cyl)" opacity=".7"/>'
            f'<path d="M{f(x+w*.27)} {f(y)} V{f(bottom)}" stroke="#fffbe0" stroke-width="1.2" opacity=".55"/></g>')
    return (f'<ellipse cx="{f(x+w/2)}" cy="{f(bottom+.5)}" rx="{f(w*.85)}" ry="3.2" fill="#000" opacity=".42"/>'
            + foot(x, bottom, w, 'url(#capGold)') + body + cap(x, y, w, 'url(#capGold)'))


def yonex_lying(x, bottom, w, h, lean):
    """An Aerosensa 50 on its side in front: blue along the top and green along the bottom with YONEX in white, the
    white panel between with the shuttlecock, AEROSENSA 50 and BADMINTON FEATHER SHUTTLECOCK reading along it, and
    the blue cap facing the viewer's right."""
    tube_ids[0] += 1
    n = tube_ids[0]
    y = bottom - h
    navy = '#1a3577'
    defs.append(f'<clipPath id="yl{n}"><rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}"/></clipPath>')
    return (f'<g transform="rotate({lean} {f(x+w/2)} {f(bottom)})">'
            f'<ellipse cx="{f(x+w/2)}" cy="{f(bottom+1)}" rx="{f(w*.56)}" ry="3" fill="#000" opacity=".45"/>'
            f'<ellipse cx="{f(x-.5)}" cy="{f(y+h/2)}" rx="{f(h*.2)}" ry="{f(h/2+.6)}" fill="#0f2a63"/>'
            f'<g clip-path="url(#yl{n})"><rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="#f8f9f7"/>'
            f'<rect x="{f(x)}" y="{f(y-1)}" width="{f(w)}" height="{f(h*.25)}" fill="#1f4fa8"/>'
            f'<rect x="{f(x)}" y="{f(y+h*.77)}" width="{f(w)}" height="{f(h*.25)}" fill="#1b9a4b"/>'
            f'<text x="{f(x+w*.5)}" y="{f(y+h*.2)}" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="{f(h*.3)}" text-anchor="middle" textLength="{f(w*.5)}" lengthAdjust="spacingAndGlyphs" fill="#fff">YONEX</text>'
            f'<text x="{f(x+w*.5)}" y="{f(y+h*1.04)}" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="{f(h*.3)}" text-anchor="middle" textLength="{f(w*.5)}" lengthAdjust="spacingAndGlyphs" fill="#fff">YONEX</text>'
            f'<g transform="rotate(-90 {f(x+w*.08)} {f(y+h*.5)})">{shuttle_icon(x + w * .08, y + h * .5, h / 36, navy)}</g>'
            f'<text x="{f(x+w*.56)}" y="{f(y+h*.58)}" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="{f(w*.072)}" text-anchor="middle" fill="{navy}">AEROSENSA 50</text>'
            f'<text x="{f(x+w*.56)}" y="{f(y+h*.72)}" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="{f(h*.09)}" text-anchor="middle" textLength="{f(w*.58)}" lengthAdjust="spacingAndGlyphs" fill="{navy}">BADMINTON FEATHER SHUTTLECOCK</text>'
            f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="url(#cylH)"/>'
            f'<path d="M{f(x)} {f(y+h*.27)} H{f(x+w)}" stroke="#fff" stroke-width="1" opacity=".45"/></g>'
            f'<rect x="{f(x+w-1)}" y="{f(y-1)}" width="8" height="{f(h+2)}" rx="1.4" fill="#1f4fa8"/>'
            + ''.join(f'<path d="M{f(x+w-1)} {f(y-1+(h+2)*k/7)} h8" stroke="#000" stroke-width=".35" opacity=".28"/>' for k in range(1, 7)) +
            f'<rect x="{f(x+w-1)}" y="{f(y-1)}" width="8" height="{f(h+2)}" rx="1.4" fill="url(#cylH)"/>'
            f'<ellipse cx="{f(x+w+7)}" cy="{f(y+h/2)}" rx="{f(h*.2)}" ry="{f(h/2+1)}" fill="#2a5cb8"/>'
            f'<ellipse cx="{f(x+w+7)}" cy="{f(y+h/2)}" rx="{f(h*.14)}" ry="{f(h*.38)}" fill="none" stroke="#9fbdf0" stroke-width=".5" opacity=".7"/>'
            f'<ellipse cx="{f(x+w+6.4)}" cy="{f(y+h*.38)}" rx="{f(h*.07)}" ry="{f(h*.22)}" fill="#fff" opacity=".4"/></g>')


# shuttle tubes, grouped together at the right of the presents: an Aerosensa 50 and an RSL Ultimate standing side by
# side, and another Aerosensa 50 lying in front of them
body.append(yonex_standing(302, 398, 27, 94))
body.append(rsl_standing(330, 401, 27, 90))
body.append(yonex_lying(286, 411, 70, 22, -3))

open(os.path.join(FESTIVE, 'tree.svg'), 'w', encoding='utf-8', newline='\n').write(svg(''.join(body), ''.join(defs)))

# ---------------------------------------------------------------- the lights (animated, nothing else)
style = '''
.tw{animation:tw 2.6s ease-in-out infinite}
@keyframes tw{0%,100%{opacity:1}50%{opacity:.2}}
.rays{transform-origin:228px 34px;animation:spin 26s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.halo{transform-origin:228px 34px;animation:pulse 3.4s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:.6;transform:scale(.9)}50%{opacity:1;transform:scale(1.12)}}
@media (prefers-reduced-motion:reduce){.tw,.rays,.halo{animation:none}}
'''
ldefs = '''
<radialGradient id="bulb"><stop offset="0" stop-color="#fff6d6" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd780" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<radialGradient id="starGlow"><stop offset="0" stop-color="#fff4c2" stop-opacity=".9"/><stop offset=".4" stop-color="#ffd970" stop-opacity=".4"/><stop offset="1" stop-color="#ffd970" stop-opacity="0"/></radialGradient>
<linearGradient id="ray" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3c0" stop-opacity=".85"/><stop offset="1" stop-color="#fff3c0" stop-opacity="0"/></linearGradient>
'''
lights = [f'<circle class="halo" cx="{SX}" cy="{SY}" r="46" fill="url(#starGlow)"/>',
          '<g class="rays" opacity=".65">' + ''.join(
              f'<rect x="{SX}" y="{SY-1}" width="{54 if k % 2 == 0 else 34}" height="2" rx="1" fill="url(#ray)" transform="rotate({k*30} {SX} {SY})"/>' for k in range(12)) + '</g>']
for k in range(64):
    t = (k + .5) / 64
    y = TOP + 30 + t * (BASE - TOP - 26)
    a = t * 2 * math.pi * 4.3 + 1.3
    c = math.cos(a)
    if c < -0.55:
        continue
    x = CX + math.sin(a) * halfw(y) * .86
    y += c * 4
    color = ['#fff4c8', '#ffd36b', '#ff8a6e', '#fff4c8', '#ffe2a0', '#ffc6a8'][k % 6]
    lights.append(f'<g class="tw" style="animation-delay:{-(k * .37) % 2.6:.2f}s" opacity="{.45 + .55 * max(0, c):.2f}">'
                  f'<circle cx="{f(x)}" cy="{f(y)}" r="8" fill="url(#bulb)"/><circle cx="{f(x)}" cy="{f(y)}" r="2" fill="{color}"/></g>')
open(os.path.join(FESTIVE, 'tree-lights.svg'), 'w', encoding='utf-8', newline='\n').write(svg(''.join(lights), ldefs, style))

# ---------------------------------------------------------------- the snowbank across the hero's foot
# A low drift along the whole foot rising into a mound under the tree (x about 300 of 400, where the tree stands on
# the hero), so the presents sink into it. Its crest is translucent and blurred, fading into the painting's mist.
crest = []
for k in range(41):
    x = k * 10
    mound = 14 * math.exp(-((x - 300) / 70) ** 2)
    crest.append((x, 58 - mound - 4 * math.sin(x / 400 * math.pi * 3.4 + .8) - R.uniform(0, 2)))
d = f'M0 80 L0 {f(crest[0][1])} ' + ' '.join(f'Q{f(a-5)} {f(b-2)} {f(a)} {f(b)}' for a, b in crest[1:]) + ' L400 80Z'
bank = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 80" width="400" height="80" preserveAspectRatio="none">'
        '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f8f6" stop-opacity=".55"/><stop offset=".35" stop-color="#eef2f0" stop-opacity=".9"/><stop offset="1" stop-color="#c6d0cd"/></linearGradient>'
        '<radialGradient id="w" cx=".75" cy=".45" r=".35"><stop offset="0" stop-color="#ffd58a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient>'
        '<filter id="b" x="-5%" y="-40%" width="110%" height="180%"><feGaussianBlur stdDeviation="2.2"/></filter>'
        '<filter id="c" x="-5%" y="-40%" width="110%" height="180%"><feGaussianBlur stdDeviation="1"/></filter></defs>'
        f'<path d="{d}" fill="#0b1410" opacity=".3" transform="translate(0 -4)" filter="url(#b)"/>'
        f'<path d="{d}" fill="url(#s)" filter="url(#c)"/>'
        f'<path d="{d}" fill="url(#w)"/>'
        f'<path d="{d}" fill="none" stroke="#ffffff" stroke-width="1.2" opacity=".65" transform="translate(0 2)" filter="url(#c)"/></svg>\n')
open(os.path.join(FESTIVE, 'snowbank.svg'), 'w', encoding='utf-8', newline='\n').write(bank)
print('ok')
