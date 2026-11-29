"""Draws the Spring Festival artwork (docs/SPRING_FESTIVAL.md) into public/festive/:

- plum-branch.svg: an ink plum branch with red blossoms and buds reaching in from the top right of the home hero;
- lantern.svg and lantern-shuttle.svg: a red palace lantern, and a lantern sewn in the shape of a shuttlecock;
- knot.svg: a Chinese knot with its tassel, for the logo and the activity cards;
- plum-sprig.svg: a small sprig for the activity date boxes;
- lantern-string.svg: a string of small lanterns tiled along the bottom bar.

Run `python scripts/build-spring-festival.py` after changing it. The random seed is fixed, so the output is the same
every time.
"""
import math
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
FESTIVE = os.path.join(HERE, '..', 'public', 'festive')
R = random.Random(20270206)


def f(v):
    return f'{v:.1f}'


def save(name, w, h, defs, body, extra=''):
    open(os.path.join(FESTIVE, name), 'w', encoding='utf-8', newline='\n').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"{extra}><defs>{defs}</defs>{body}</svg>\n')


BRUSH = '''<filter id="brush" x="-10%" y="-10%" width="120%" height="120%">
 <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>
 <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/>
</filter>'''
BLOSSOM = '''<radialGradient id="petal" cx=".5" cy=".85" r=".9"><stop offset="0" stop-color="#ffe0d6"/><stop offset=".35" stop-color="#e2504a"/><stop offset="1" stop-color="#9c1c1c"/></radialGradient>
<radialGradient id="bud" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f38a7c"/><stop offset="1" stop-color="#8e1717"/></radialGradient>'''


def blossom(x, y, r, rot):
    """A five-petalled plum blossom with a pale heart and gold stamens."""
    petals = ''.join(f'<ellipse cx="{f(x)}" cy="{f(y-r*.55)}" rx="{f(r*.48)}" ry="{f(r*.56)}" fill="url(#petal)" transform="rotate({rot+k*72} {f(x)} {f(y)})"/>' for k in range(5))
    stamens = ''.join(f'<path d="M{f(x)} {f(y)} l{f(math.cos(a)*r*.5)} {f(math.sin(a)*r*.5)}" stroke="#f6d37a" stroke-width=".6"/>'
                      f'<circle cx="{f(x+math.cos(a)*r*.52)}" cy="{f(y+math.sin(a)*r*.52)}" r="{f(r*.07)}" fill="#ffe08a"/>' for a in [rot / 57.3 + k * .7 for k in range(9)])
    return f'<g>{petals}<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.28)}" fill="#ffe9dc"/>{stamens}<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.12)}" fill="#b5462a"/></g>'


def bud(x, y, r):
    return f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r*.8)}" ry="{f(r)}" fill="url(#bud)"/><path d="M{f(x-r*.6)} {f(y+r*.6)} q{f(r*.6)} {f(r*.6)} {f(r*1.2)} 0" stroke="#3a2a1a" stroke-width=".8" fill="none"/>'


def stroke(points, width):
    """A tapering brush stroke along points: drawn as a filled outline that narrows towards the end."""
    left, right = [], []
    for i, (x, y) in enumerate(points):
        nx, ny = (points[min(i + 1, len(points) - 1)][0] - points[max(i - 1, 0)][0], points[min(i + 1, len(points) - 1)][1] - points[max(i - 1, 0)][1])
        length = math.hypot(nx, ny) or 1
        w = width * (1 - .75 * i / (len(points) - 1))
        left.append((x - ny / length * w / 2, y + nx / length * w / 2))
        right.append((x + ny / length * w / 2, y - nx / length * w / 2))
    pts = left + right[::-1]
    return 'M' + ' L'.join(f'{f(a)} {f(b)}' for a, b in pts) + 'Z'


def wander(x, y, angle, length, steps, bend):
    pts = [(x, y)]
    for _ in range(steps):
        angle += R.uniform(-bend, bend)
        x += math.cos(angle) * length / steps
        y += math.sin(angle) * length / steps
        pts.append((x, y))
    return pts, angle


# ---------------------------------------------------------------- plum branch
ink = []
flowers = []
main, _ = wander(300, 8, math.radians(172), 250, 12, .22)
ink.append(f'<path d="{stroke(main, 16)}" fill="#1b1410"/>')
for i in (2, 4, 6, 8, 10):
    x, y = main[i]
    side = 1 if i % 4 == 0 else -1
    twig, end = wander(x, y, math.radians(172 + side * R.uniform(35, 60)), R.uniform(45, 80) * (1 - i / 16), 6, .3)
    ink.append(f'<path d="{stroke(twig, 8.5 - i * .45)}" fill="#241a12"/>')
    for k in (2, 4, 6):
        tx, ty = twig[min(k, len(twig) - 1)]
        flowers.append(blossom(tx + R.uniform(-4, 4), ty + R.uniform(-4, 4), R.uniform(6.5, 9), R.uniform(0, 72)))
    ex, ey = twig[-1]
    flowers.append(bud(ex, ey, 3.2))
for i in (1, 3, 5, 7, 9, 11):
    x, y = main[i]
    flowers.append(blossom(x + R.uniform(-3, 3), y + R.uniform(-7, 7), R.uniform(7, 10), R.uniform(0, 72)))
for i in (3, 7, 11):
    x, y = main[i]
    flowers.append(bud(x + 6, y - 8, 2.8))
# a light ink wash under the branch, as a painter would lay it first
wash = f'<path d="{stroke(main, 26)}" fill="#2c2520" opacity=".18"/>'
save('plum-branch.svg', 300, 170, BRUSH + BLOSSOM,
     f'{wash}<g filter="url(#brush)">{"".join(ink)}</g>{"".join(flowers)}')

# ---------------------------------------------------------------- palace lantern
LANTERN_DEFS = '''<radialGradient id="silk" cx=".42" cy=".45" r=".62"><stop offset="0" stop-color="#ffb36b"/><stop offset=".35" stop-color="#e8402c"/><stop offset=".8" stop-color="#a5161a"/><stop offset="1" stop-color="#5e0a0d"/></radialGradient>
<linearGradient id="gilt" x1="0" x2="1"><stop offset="0" stop-color="#6b4a10"/><stop offset=".35" stop-color="#ffe9a0"/><stop offset=".55" stop-color="#d8a73a"/><stop offset="1" stop-color="#5c3f0c"/></linearGradient>
<linearGradient id="tassel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8202a"/><stop offset="1" stop-color="#7c0d12"/></linearGradient>'''


def tassel(cx, top, length, width):
    threads = ''.join(f'<path d="M{f(cx-width/2+width*k/8)} {f(top+4)} q{f(R.uniform(-1,1))} {f(length*.5)} {f(R.uniform(-1.5,1.5))} {f(length)}" stroke="url(#tassel)" stroke-width="1.3" fill="none"/>' for k in range(9))
    return (f'<rect x="{f(cx-2)}" y="{f(top-6)}" width="4" height="6" fill="url(#gilt)"/>'
            f'<circle cx="{f(cx)}" cy="{f(top-1)}" r="3.4" fill="#c8202a" stroke="#f2cf72" stroke-width=".8"/>'
            f'<rect x="{f(cx-width/2-.5)}" y="{f(top+2)}" width="{f(width+1)}" height="3" rx="1" fill="url(#gilt)"/>{threads}')


ribs = ''.join(f'<path d="M30 12 Q{f(30+k*5.4)} 50 30 88" stroke="#f6c46a" stroke-width=".7" fill="none" opacity=".55"/>' for k in range(-4, 5) if k)
lantern = (f'<path d="M30 0 V8" stroke="#d8b35a" stroke-width="1.2"/>'
           f'<rect x="17" y="6" width="26" height="7" rx="2" fill="url(#gilt)"/>'
           f'<ellipse cx="30" cy="50" rx="27" ry="39" fill="url(#silk)"/>{ribs}'
           f'<path d="M5 50 H55" stroke="#f6c46a" stroke-width=".6" opacity=".35"/>'
           f'<ellipse cx="22" cy="34" rx="7" ry="12" fill="#ffd9a0" opacity=".28"/>'
           f'<rect x="17" y="87" width="26" height="7" rx="2" fill="url(#gilt)"/>'
           f'<path d="M17 90 H43" stroke="#7a5414" stroke-width=".6" opacity=".6"/>'
           + tassel(30, 100, 26, 10))
save('lantern.svg', 60, 132, LANTERN_DEFS, lantern)

# a shuttlecock lantern: gold cork, a red silk skirt on gold ribs, a tassel
skirt_ribs = ''.join(f'<path d="M{f(30+k*2.2)} 24 L{f(30+k*5.6)} 84" stroke="#f6c46a" stroke-width=".8" opacity=".75"/>' for k in range(-4, 5))
tips = ' '.join(f'Q{f(7.6+k*5.6+2.8)} 90 {f(7.6+(k+1)*5.6)} 84' for k in range(8))
shuttle = (f'<path d="M30 0 V8" stroke="#d8b35a" stroke-width="1.2"/>'
           f'<path d="M21 24 C21 6 39 6 39 24Z" fill="url(#gilt)"/>'
           f'<path d="M21 24 L7.6 84 {tips} L39 24Z" fill="url(#silk)"/>{skirt_ribs}'
           f'<path d="M14 54 Q30 60 46 54" stroke="#f6c46a" stroke-width="1.4" fill="none"/>'
           f'<path d="M21 24 H39" stroke="#7a5414" stroke-width="1"/>'
           + tassel(30, 98, 24, 9))
save('lantern-shuttle.svg', 60, 128, LANTERN_DEFS, shuttle)

# ---------------------------------------------------------------- Chinese knot
weave = []
for k in range(-3, 4):
    weave.append(f'<path d="M{f(20+k*4-12)} {f(30-k*4-12)} l24 24" stroke="#f08a7e" stroke-width=".8" opacity=".6"/>')
    weave.append(f'<path d="M{f(20+k*4-12)} {f(30+k*4+12)} l24 -24" stroke="#f08a7e" stroke-width=".8" opacity=".6"/>')
loops = ''.join(f'<circle cx="{f(20+dx)}" cy="{f(30+dy)}" r="4.6" fill="none" stroke="#c8202a" stroke-width="2.6"/>' for dx, dy in ((-17, 0), (17, 0), (0, 17)))
knot = (f'<path d="M20 0 V8" stroke="#c8202a" stroke-width="2"/><circle cx="20" cy="9" r="3.4" fill="none" stroke="#c8202a" stroke-width="2.4"/>'
        f'{loops}<rect x="8" y="18" width="24" height="24" fill="#b71c22" transform="rotate(45 20 30)" stroke="#7d0f14" stroke-width=".8"/>'
        f'<g clip-path="url(#knotClip)">{"".join(weave)}</g>'
        f'<rect x="8" y="18" width="24" height="24" fill="none" transform="rotate(45 20 30)" stroke="#f2cf72" stroke-width=".9"/>'
        + tassel(20, 56, 22, 8))
save('knot.svg', 40, 84, LANTERN_DEFS + '<clipPath id="knotClip"><rect x="8" y="18" width="24" height="24" transform="rotate(45 20 30)"/></clipPath>', knot)

# ---------------------------------------------------------------- plum sprig for the date boxes
sprig_pts = [(2, 22), (12, 16), (22, 13), (32, 7), (38, 4)]
sprig = (f'<g filter="url(#brush)"><path d="{stroke(sprig_pts, 3.4)}" fill="#221810"/></g>'
         + blossom(14, 14, 6.2, 10) + blossom(29, 8, 5.4, 40) + bud(37, 3, 2.2) + bud(6, 19, 2))
save('plum-sprig.svg', 42, 26, BRUSH + BLOSSOM, sprig)

# ---------------------------------------------------------------- lantern string for the bottom bar
small = ''
for k, x in enumerate((24, 72)):
    small += (f'<path d="M{x} 4 v3" stroke="#d8b35a" stroke-width=".8"/>'
              f'<rect x="{x-4}" y="6" width="8" height="2" rx=".6" fill="url(#gilt)"/>'
              f'<ellipse cx="{x}" cy="13" rx="6.4" ry="6" fill="url(#silk)"/>'
              f'<path d="M{x} 7.4 Q{x-4} 13 {x} 18.6 M{x} 7.4 Q{x+4} 13 {x} 18.6" stroke="#f6c46a" stroke-width=".5" fill="none" opacity=".6"/>'
              f'<rect x="{x-4}" y="18" width="8" height="2" rx=".6" fill="url(#gilt)"/>'
              f'<path d="M{x} 20 v3.5" stroke="#c8202a" stroke-width="1.6"/>')
save('lantern-string.svg', 96, 24, LANTERN_DEFS, f'<path d="M0 3 Q24 7 48 3 T96 3" fill="none" stroke="#5a3a1a" stroke-width="1.1"/>{small}')

# ---------------------------------------------------------------- the hero's lantern cord: a red silk cord wound with gold,
# sagging across the whole width (it stretches to fit, so it is written without the fixed-size helper)
cord = 'M0 6 C120 34 280 34 400 6'
open(os.path.join(FESTIVE, 'lantern-cord.svg'), 'w', encoding='utf-8', newline='\n').write(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 40" width="400" height="40" preserveAspectRatio="none">'
    '<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8483a"/><stop offset="1" stop-color="#8e1712"/></linearGradient></defs>'
    f'<path d="{cord}" fill="none" stroke="#3a0a08" stroke-width="5" opacity=".35" transform="translate(0 2)"/>'
    f'<path d="{cord}" fill="none" stroke="url(#c)" stroke-width="3.6"/>'
    f'<path d="{cord}" fill="none" stroke="#f2cf72" stroke-width="1" stroke-dasharray="3 5"/></svg>\n')

# ---------------------------------------------------------------- 祥云: gold auspicious clouds along the hero's foot (tiled)
def ruyi(x, y, s):
    """One 如意 cloud: a run of curls ending in spirals, outlined in gold over a faint red wash."""
    d = (f'M{f(x)} {f(y)} c{f(4*s)} {f(-10*s)} {f(16*s)} {f(-10*s)} {f(18*s)} {f(-1*s)} c{f(2*s)} {f(-9*s)} {f(16*s)} {f(-11*s)} {f(20*s)} {f(-2*s)} '
         f'c{f(6*s)} {f(-6*s)} {f(16*s)} {f(-2*s)} {f(14*s)} {f(6*s)} c{f(6*s)} {f(1*s)} {f(8*s)} {f(8*s)} {f(2*s)} {f(10*s)} H{f(x)}Z')
    spirals = ''.join(f'<path d="M{f(cx)} {f(cy)} m{f(-3*s)} 0 a{f(3*s)} {f(3*s)} 0 1 1 {f(3*s)} {f(3*s)} a{f(1.8*s)} {f(1.8*s)} 0 1 1 {f(-1.6*s)} {f(-2*s)}" fill="none" stroke="#f2cf72" stroke-width="1.1"/>'
                      for cx, cy in ((x + 9 * s, y - 4 * s), (x + 28 * s, y - 6 * s), (x + 46 * s, y - 1 * s)))
    return f'<path d="{d}" fill="#c8202a" fill-opacity=".22" stroke="#f2cf72" stroke-width="1.2" stroke-linejoin="round"/>{spirals}'


save('xiangyun.svg', 160, 34, '', ruyi(6, 30, .95) + ruyi(84, 26, .75) + '<path d="M0 33 H160" stroke="#f2cf72" stroke-width=".8" opacity=".6"/>')
print('ok')
