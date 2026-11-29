"""Draws the artwork of the other festivals (docs/FESTIVALS.md) into public/festive/:

- 元旦: bunting.svg (the bottom bar), shuttle-gold.svg (the 0 of the year on the hero), star.svg;
- 端午: dragon-boat.svg (paddled with badminton rackets), waves.svg (a 海水纹 tile), aicao.svg (mugwort),
  sachet-red.svg and sachet-green.svg (香囊), zongzi.svg, sachet-string.svg (the bottom bar);
- 中秋: moon.svg (with the jade rabbit holding a racket), cloud.svg, osmanthus.svg, mooncake.svg,
  moon-lantern-string.svg (the bottom bar);
- 春节: papercut.svg, the red paper-cut medallion that frames the year's zodiac character.

Run `python scripts/build-festivals.py` after changing it. The random seed is fixed, so the output is the same every
time.
"""
import math
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
FESTIVE = os.path.join(HERE, '..', 'public', 'festive')
R = random.Random(2027)


def f(v):
    return f'{v:.1f}'


def save(name, w, h, defs, body):
    open(os.path.join(FESTIVE, name), 'w', encoding='utf-8', newline='\n').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><defs>{defs}</defs>{body}</svg>\n')


BRUSH = '''<filter id="brush" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter>'''
GILT = '<linearGradient id="gilt" x1="0" x2="1"><stop offset="0" stop-color="#6b4a10"/><stop offset=".35" stop-color="#ffe9a0"/><stop offset=".55" stop-color="#d8a73a"/><stop offset="1" stop-color="#5c3f0c"/></linearGradient>'
TASSEL = '<linearGradient id="tassel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8202a"/><stop offset="1" stop-color="#7c0d12"/></linearGradient>'


def tassel(cx, top, length, width, color='url(#tassel)'):
    threads = ''.join(f'<path d="M{f(cx-width/2+width*k/7)} {f(top+3)} q{f(R.uniform(-1,1))} {f(length*.5)} {f(R.uniform(-1.2,1.2))} {f(length)}" stroke="{color}" stroke-width="1.1" fill="none"/>' for k in range(8))
    return f'<circle cx="{f(cx)}" cy="{f(top)}" r="2.6" fill="#c8202a" stroke="#f2cf72" stroke-width=".7"/><rect x="{f(cx-width/2-.4)}" y="{f(top+1.6)}" width="{f(width+.8)}" height="2.4" rx=".8" fill="url(#gilt)"/>{threads}'


def shuttle_path(cx, top, w, h):
    """A shuttlecock, cork up: cork dome, feather skirt with scalloped tips, ribs and the thread ring."""
    cork, bw = h * .26, w
    tw = w * .38
    tips = ' '.join(f'Q{f(cx-bw/2+bw*(k+.5)/7)} {f(top+h+h*.07)} {f(cx-bw/2+bw*(k+1)/7)} {f(top+h)}' for k in range(7))
    skirt = f'M{f(cx-tw/2)} {f(top+cork)} L{f(cx-bw/2)} {f(top+h)} {tips} L{f(cx+tw/2)} {f(top+cork)}Z'
    ribs = ''.join(f'<path d="M{f(cx-tw/2+tw*k/6)} {f(top+cork)} L{f(cx-bw/2+bw*k/6)} {f(top+h)}"/>' for k in range(1, 6))
    ring_y = top + cork + (h - cork) * .38
    ring_w = tw + (bw - tw) * .38
    return skirt, ribs, f'M{f(cx-ring_w/2)} {f(ring_y)} Q{f(cx)} {f(ring_y+h*.06)} {f(cx+ring_w/2)} {f(ring_y)}', f'M{f(cx-tw/2)} {f(top+cork)} C{f(cx-tw/2)} {f(top-cork*.2)} {f(cx+tw/2)} {f(top-cork*.2)} {f(cx+tw/2)} {f(top+cork)}Z'


# ---------------------------------------------------------------- 元旦
skirt, ribs, ring, cork = shuttle_path(40, 8, 56, 84)
save('shuttle-gold.svg', 80, 100, GILT + '<linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c4"/><stop offset=".45" stop-color="#e6bf5a"/><stop offset="1" stop-color="#8a6418"/></linearGradient>',
     f'<path d="{skirt}" fill="url(#g2)" stroke="#7a5414" stroke-width="1"/><g stroke="#8a6418" stroke-width=".9" opacity=".7">{ribs}</g>'
     f'<path d="{ring}" stroke="#b3261e" stroke-width="2.4" fill="none"/><path d="{cork}" fill="url(#gilt)" stroke="#6b4a10" stroke-width="1"/>'
     f'<path d="M30 30 L22 84" stroke="#fff8dc" stroke-width="2" opacity=".55" stroke-linecap="round"/>')
star = 'M12 1 L14.7 8.6 L22.8 8.8 L16.4 13.7 L18.7 21.5 L12 16.9 L5.3 21.5 L7.6 13.7 L1.2 8.8 L9.3 8.6Z'
save('star.svg', 24, 24, '<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".6" stop-color="#f0c24e"/><stop offset="1" stop-color="#b9861c"/></linearGradient>',
     f'<path d="{star}" fill="url(#s)" stroke="#8a5e12" stroke-width=".7" stroke-linejoin="round"/>')
pennants = ''
for k, color in enumerate(['#c8202a', '#e9c46a', '#f6efe0', '#1f3a6e']):
    x = k * 24
    y = 3 + 2.2 * math.sin((x + 12) / 96 * math.pi * 2)
    pennants += f'<path d="M{x+2} {f(y)} L{x+22} {f(y)} L{x+12} {f(y+17)}Z" fill="{color}" stroke="#00000026" stroke-width=".5"/><path d="M{x+6} {f(y+2)} L{x+12} {f(y+12)}" stroke="#fff" stroke-width=".6" opacity=".35"/>'
save('bunting.svg', 96, 22, '', f'<path d="M0 3 Q24 6 48 3 T96 3" fill="none" stroke="#c9a24c" stroke-width="1.2"/>{pennants}')

# a gold paper streamer curling down from the bunting
curl = 'M10 0 C2 10 18 16 10 26 C2 36 18 42 10 52 C2 62 18 68 10 78 C4 86 12 92 9 100'
save('streamer.svg', 20, 104, '<linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="#8a6418"/><stop offset=".45" stop-color="#ffe9a0"/><stop offset="1" stop-color="#b8902f"/></linearGradient>',
     f'<path d="{curl}" fill="none" stroke="#3a2a0c" stroke-width="4" opacity=".3" transform="translate(1 1)"/>'
     f'<path d="{curl}" fill="none" stroke="url(#r)" stroke-width="3.2" stroke-linecap="round"/>'
     f'<path d="{curl}" fill="none" stroke="#fff6d0" stroke-width=".8" opacity=".7" stroke-dasharray="6 7"/>')
# a sky lantern (孔明灯) rising with a new year's wish: warm paper glowing from the flame inside
save('sky-lantern.svg', 40, 56,
     '<radialGradient id="glow" cx=".5" cy=".78" r=".75"><stop offset="0" stop-color="#fff3c2"/><stop offset=".35" stop-color="#ffc35a"/><stop offset=".8" stop-color="#e8742c"/><stop offset="1" stop-color="#a8401a"/></radialGradient>',
     '<path d="M6 4 Q20 0 34 4 L30 46 Q20 50 10 46Z" fill="url(#glow)"/>'
     '<path d="M13 4 L15 47 M20 2 V49 M27 4 L25 47" stroke="#c8641e" stroke-width=".6" opacity=".55"/>'
     '<path d="M8 18 Q20 15 32 18 M9 32 Q20 29 31 32" stroke="#c8641e" stroke-width=".5" opacity=".45"/>'
     '<ellipse cx="20" cy="47" rx="10" ry="2.2" fill="none" stroke="#6b3a14" stroke-width="1"/>'
     '<path d="M18 48 Q20 42 22 48 Q20 52 18 48Z" fill="#fff6c8"/>'
     '<path d="M12 8 Q14 24 12 40" stroke="#fff" stroke-width="1.6" opacity=".25" fill="none"/>')

# ---------------------------------------------------------------- 端午
WATER = '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f6f7a"/><stop offset="1" stop-color="#173843"/></linearGradient>'
crest = ''
for k in range(3):
    x = k * 40
    crest += (f'<path d="M{x} 22 C{x+8} 6 {x+24} 4 {x+34} 14 C{x+28} 10 {x+20} 12 {x+18} 18 C{x+24} 16 {x+28} 20 {x+26} 24 Z" fill="#e8f1ee"/>'
              f'<path d="M{x+6} 30 C{x+14} 18 {x+26} 18 {x+34} 26" stroke="#a9c9c6" stroke-width="1.2" fill="none"/>'
              f'<path d="M{x+2} 38 C{x+12} 28 {x+26} 28 {x+38} 36" stroke="#7fa9a8" stroke-width="1" fill="none"/>')
save('waves.svg', 120, 44, WATER, f'<path d="M0 20 C20 4 40 4 60 20 S100 36 120 20 V44 H0Z" fill="url(#sea)"/>{crest}')

BOAT = WATER + GILT + '''<linearGradient id="hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4412f"/><stop offset=".6" stop-color="#9c1f18"/><stop offset="1" stop-color="#5e0f0b"/></linearGradient>
<linearGradient id="head" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6c25a"/><stop offset=".5" stop-color="#c8402c"/><stop offset="1" stop-color="#7c1610"/></linearGradient>'''
scales = ''.join(f'<path d="M{f(40+k*9)} 62 q4.5 -5 9 0" stroke="#f2cf72" stroke-width=".9" fill="none" opacity=".8"/>' for k in range(22))
scales += ''.join(f'<path d="M{f(44+k*9)} 67 q4.5 -5 9 0" stroke="#f2cf72" stroke-width=".7" fill="none" opacity=".55"/>' for k in range(21))
paddlers = ''
rackets = ''
for k in range(6):
    x = 62 + k * 26
    lean = -18 + (k % 2) * 6
    paddlers += (f'<g transform="rotate({lean} {x} 52)"><path d="M{x-5} 56 Q{x-6} 44 {x} 40 Q{x+6} 44 {x+5} 56Z" fill="#1d1a18"/>'
                 f'<circle cx="{x}" cy="36" r="4.6" fill="#1d1a18"/><path d="M{x-4.6} 35 h9.2" stroke="#e8e1cf" stroke-width="1.6"/></g>')
    # each paddler pulls a badminton racket like an oar: handle in hand, frame dipping into the water beside the hull
    hx, hy, rx, ry = x + 3, 46, x - 10, 80
    ang = math.degrees(math.atan2(ry - hy, rx - hx)) - 90
    rackets += (f'<path d="M{hx} {hy} L{rx} {f(ry-8)}" stroke="#2a1d10" stroke-width="2.2" stroke-linecap="round"/>'
                f'<path d="M{hx} {hy} L{f(hx+(rx-hx)*.22)} {f(hy+(ry-8-hy)*.22)}" stroke="#c8202a" stroke-width="3" stroke-linecap="round"/>'
                f'<g transform="rotate({ang:.0f} {rx} {ry})"><ellipse cx="{rx}" cy="{ry}" rx="5" ry="7.4" fill="#ffffff1a" stroke="#f4efe2" stroke-width="1.6"/>'
                f'<path d="M{rx-3} {ry-5} V{ry+5} M{rx} {ry-7} V{ry+7} M{rx+3} {ry-5} V{ry+5} M{rx-4.4} {ry-2.5} H{rx+4.4} M{rx-5} {ry+1} H{rx+5} M{rx-4} {ry+4} H{rx+4}" stroke="#d9d2c0" stroke-width=".45"/></g>')
drummer = ('<g><path d="M222 56 Q220 44 226 40 Q232 44 230 56Z" fill="#1d1a18"/><circle cx="226" cy="36" r="4.6" fill="#1d1a18"/><path d="M221.4 35 h9.2" stroke="#e8e1cf" stroke-width="1.6"/>'
           '<ellipse cx="212" cy="52" rx="7" ry="5" fill="#b3261e" stroke="#f2cf72" stroke-width=".8"/><path d="M220 46 L214 48" stroke="#3a2a1a" stroke-width="1.4"/></g>')
dragon = ('<path d="M232 60 C246 58 250 44 248 30 C247 20 254 12 262 12 C270 12 276 18 274 26 L280 28 L272 32 C268 34 262 32 260 28 C258 40 256 54 244 64Z" fill="url(#head)" stroke="#5e0f0b" stroke-width="1"/>'
          '<path d="M262 12 C260 4 266 0 270 2 C266 4 266 8 268 12Z M256 14 C252 6 256 2 260 4 C258 6 258 10 260 13Z" fill="url(#gilt)"/>'
          '<circle cx="266" cy="20" r="2.2" fill="#fff6d6"/><circle cx="266.4" cy="20" r="1.1" fill="#1d1a18"/>'
          '<path d="M274 26 Q284 34 280 42 M272 30 Q278 40 272 46" stroke="#e8e1cf" stroke-width="1" fill="none"/>'
          '<path d="M250 36 Q244 34 246 26 M252 46 Q246 46 247 38" stroke="#f2cf72" stroke-width="1.1" fill="none"/>')
tail = '<path d="M38 60 C26 58 20 46 24 34 C26 28 32 26 34 30 C30 34 30 42 36 48 Z" fill="url(#head)" stroke="#5e0f0b" stroke-width="1"/><path d="M26 36 Q22 30 26 26 M30 32 Q30 26 34 24" stroke="#f2cf72" stroke-width="1" fill="none"/>'
hull = '<path d="M30 58 C70 62 200 62 248 56 C246 66 236 74 220 76 L58 76 C44 74 34 68 30 58Z" fill="url(#hull)" stroke="#4e0c08" stroke-width="1"/>'
splash = ''.join(f'<path d="M{f(70+k*26)} 84 q3 -6 6 0 q3 -5 6 0" stroke="#e8f1ee" stroke-width="1.2" fill="none" opacity=".85"/>' for k in range(6))
save('dragon-boat.svg', 290, 96, BOAT + BRUSH,
     f'<ellipse cx="150" cy="82" rx="128" ry="6" fill="#0b1f26" opacity=".35"/>{paddlers}<g filter="url(#brush)">{hull}{tail}{dragon}</g>{scales}'
     f'<path d="M58 70 H220" stroke="#f2cf72" stroke-width="1.4" opacity=".9"/>{rackets}{drummer}{splash}')

leaves = ''
for k in range(7):
    a = -30 + k * 10 + R.uniform(-3, 3)
    length = 70 + R.uniform(-10, 14)
    stem_x = 25 + (k - 3) * 2.2
    leaves += f'<path d="M25 30 Q{f(stem_x+math.sin(math.radians(a))*20)} {f(30+length*.5)} {f(25+math.sin(math.radians(a))*length*.5)} {f(30+length)}" stroke="#4d5b3a" stroke-width="1.5" fill="none"/>'
    for j in range(4):
        t = .25 + j * .2
        lx, ly = 25 + math.sin(math.radians(a)) * length * .5 * t, 30 + length * t
        for side in (-1, 1):
            leaves += f'<path d="M{f(lx)} {f(ly)} q{f(side*8)} {f(2)} {f(side*12)} {f(10)} q{f(-side*4)} {f(-2)} {f(-side*6)} {f(-1)} q{f(side*2)} {f(4)} {f(side*1)} {f(8)} q{f(-side*6)} {f(-6)} {f(-side*7)} {f(-17)}Z" fill="{R.choice(["#6f8a5a", "#5f7a4c", "#86a06c"])}" opacity=".95"/>'
save('aicao.svg', 50, 120, BRUSH, f'<g filter="url(#brush)">{leaves}</g><path d="M25 0 V28" stroke="#c9a24c" stroke-width="1.2"/><rect x="19" y="26" width="12" height="6" rx="2" fill="#c8202a"/><path d="M19 29 h12" stroke="#f2cf72" stroke-width=".8"/>')


# a five-colour cord (五彩绳) sagging across the hero's top, braided red, yellow, green, white and black (it stretches
# to fit, so it is written without the fixed-size helper)
cord = 'M0 6 C120 34 280 34 400 6'
braid = ''.join(f'<path d="{cord}" fill="none" stroke="{c}" stroke-width="1.4" stroke-dasharray="4 16" stroke-dashoffset="{k*4}"/>' for k, c in enumerate(['#d8342c', '#f2c94c', '#2f8a55', '#f6efe0', '#1d1a18']))
open(os.path.join(FESTIVE, 'wucai-cord.svg'), 'w', encoding='utf-8', newline='\n').write(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 40" width="400" height="40" preserveAspectRatio="none">'
    f'<path d="{cord}" fill="none" stroke="#000" stroke-width="5" opacity=".3" transform="translate(0 2)"/>'
    f'<path d="{cord}" fill="none" stroke="#8a6a3a" stroke-width="3.6"/>{braid}</svg>\n')


def sachet(name, silk, dark, trim):
    body = (f'<path d="M20 14 C8 14 4 26 6 36 C8 48 16 56 20 60 C24 56 32 48 34 36 C36 26 32 14 20 14Z" fill="url(#silk)" stroke="{dark}" stroke-width="1"/>'
            f'<path d="M20 22 C14 22 12 30 13 36 C14 44 18 49 20 51 C22 49 26 44 27 36 C28 30 26 22 20 22Z" fill="none" stroke="{trim}" stroke-width="1" stroke-dasharray="1.6 1.4"/>'
            f'<circle cx="20" cy="35" r="5.4" fill="{trim}" opacity=".9"/>'
            + ''.join(f'<ellipse cx="{f(20+math.cos(k*1.2566)*3)}" cy="{f(35+math.sin(k*1.2566)*3)}" rx="2.2" ry="1.4" fill="#fff1e0" transform="rotate({k*72} {f(20+math.cos(k*1.2566)*3)} {f(35+math.sin(k*1.2566)*3)})"/>' for k in range(5)) +
            f'<circle cx="20" cy="35" r="1.4" fill="{dark}"/>'
            f'<path d="M14 14 Q20 6 26 14" stroke="{trim}" stroke-width="1.4" fill="none"/><path d="M20 0 V9" stroke="{trim}" stroke-width="1.1"/>'
            f'<ellipse cx="14" cy="24" rx="3" ry="5" fill="#fff" opacity=".18"/>')
    save(name, 40, 92, GILT + TASSEL + f'<radialGradient id="silk" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="{silk[0]}"/><stop offset=".6" stop-color="{silk[1]}"/><stop offset="1" stop-color="{dark}"/></radialGradient>',
         body + tassel(20, 63, 24, 7))


sachet('sachet-red.svg', ('#ef6b5c', '#b8261f'), '#6e120d', '#e9c46a')
sachet('sachet-green.svg', ('#8fc7a0', '#2f7a55'), '#163f2b', '#f2cf72')

ZONG = '<linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9cc77a"/><stop offset=".55" stop-color="#4f8a43"/><stop offset="1" stop-color="#2a5226"/></linearGradient>'
zong = ('<path d="M30 4 L56 44 L4 44Z" fill="url(#leaf)" stroke="#23441f" stroke-width="1" stroke-linejoin="round"/>'
        '<path d="M30 4 L42 44 M30 4 L18 44 M30 4 L30 44" stroke="#bfe0a0" stroke-width=".7" opacity=".55"/>'
        '<path d="M30 4 L56 44 L40 44Z" fill="#000" opacity=".15"/>'
        '<path d="M14 30 L46 30 M9 37 L51 37" stroke="#d8c28a" stroke-width="1.8"/><path d="M30 4 L30 44" stroke="#d8c28a" stroke-width="1.4" opacity=".9"/>')
save('zongzi.svg', 60, 48, ZONG, zong)

small = ''
for k, (x, name) in enumerate(((24, 'r'), (72, 'g'))):
    silk = ('#d8443a', '#8e1712') if name == 'r' else ('#4f9a70', '#1d4f35')
    small += (f'<path d="M{x} 3 v4" stroke="#c9a24c" stroke-width=".8"/><path d="M{x} 7 C{x-6} 7 {x-7} 13 {x-6} 16 C{x-5} 20 {x-2} 22 {x} 24 C{x+2} 22 {x+5} 20 {x+6} 16 C{x+7} 13 {x+6} 7 {x} 7Z" fill="{silk[0]}" stroke="{silk[1]}" stroke-width=".8"/>'
              f'<circle cx="{x}" cy="15" r="2" fill="#f2cf72"/><path d="M{x} 24 v4" stroke="#c8202a" stroke-width="1.5"/>')
save('sachet-string.svg', 96, 30, '', f'<path d="M0 3 Q24 7 48 3 T96 3" fill="none" stroke="#5a3a1a" stroke-width="1.1"/>{small}')

# ---------------------------------------------------------------- 中秋
MOON = '''<radialGradient id="moon" cx=".42" cy=".38" r=".62"><stop offset="0" stop-color="#fffbe8"/><stop offset=".55" stop-color="#f7e3a6"/><stop offset=".85" stop-color="#e9c676"/><stop offset="1" stop-color="#cfa34c"/></radialGradient>
<radialGradient id="crater" cx=".4" cy=".4" r=".6"><stop offset="0" stop-color="#d8b766" stop-opacity=".55"/><stop offset="1" stop-color="#d8b766" stop-opacity="0"/></radialGradient>
<filter id="mottle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="21" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .8  0 0 0 0 .66  0 0 0 0 .36  0 0 0 -1.1 .62" result="m"/><feComposite in="m" in2="SourceGraphic" operator="in"/></filter>
<clipPath id="disc"><circle cx="100" cy="100" r="92"/></clipPath>'''
craters = ''.join(f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(r)}" ry="{f(r*.85)}" fill="url(#crater)"/>' for cx, cy, r in [(70, 64, 22), (128, 58, 14), (140, 112, 26), (88, 132, 16), (60, 104, 11), (118, 150, 12)])
# the jade rabbit sitting on the moon's lower left, holding a racket up: a soft shadow shape, as it is seen on the moon
rabbit = ('<g fill="#c49a48" opacity=".62">'
          '<ellipse cx="74" cy="150" rx="17" ry="13"/><circle cx="60" cy="136" r="9"/>'
          '<path d="M56 130 C50 116 50 106 54 104 C58 106 60 118 60 128Z"/><path d="M61 129 C60 114 64 104 68 104 C71 108 66 120 64 130Z"/>'
          '<circle cx="90" cy="156" r="4.4"/><ellipse cx="66" cy="160" rx="7" ry="3.2"/></g>'
          '<g stroke="#c49a48" fill="none" opacity=".75"><path d="M68 142 L84 120" stroke-width="2.2" stroke-linecap="round"/>'
          '<ellipse cx="89" cy="111" rx="7" ry="9.5" stroke-width="2" transform="rotate(35 89 111)"/>'
          '<g stroke-width=".6" clip-path="url(#racketHead)"><path d="M80 104 L98 118 M82 100 L100 114 M78 108 L96 122 M84 102 L90 124 M88 100 L94 122 M80 106 L86 126"/></g></g>'
          '<circle cx="57" cy="134" r="1.3" fill="#9c7630" opacity=".7"/>')
save('moon.svg', 200, 200, MOON + '<clipPath id="racketHead"><ellipse cx="89" cy="111" rx="6" ry="8.5" transform="rotate(35 89 111)"/></clipPath>',
     f'<circle cx="100" cy="100" r="92" fill="url(#moon)"/><g clip-path="url(#disc)"><rect width="200" height="200" fill="#fff" filter="url(#mottle)" opacity=".55"/>{craters}{rabbit}</g>'
     '<circle cx="100" cy="100" r="92" fill="none" stroke="#fff7d6" stroke-width="1.5" opacity=".6"/>')
puffs = ''.join(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(rx)}" ry="{f(ry)}"/>' for x, y, rx, ry in [(40, 34, 30, 12), (78, 28, 34, 16), (120, 34, 30, 13), (98, 40, 46, 10), (60, 42, 40, 9)])
save('cloud.svg', 160, 60, '<filter id="b" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>',
     f'<g fill="#d9dde4" opacity=".75" filter="url(#b)">{puffs}</g><g fill="#f4f1ea" opacity=".55" filter="url(#b)" transform="translate(4 -4) scale(.92)">{puffs}</g>')

osm = []
flowers = []
branch = [(0, 20), (40, 26), (84, 22), (128, 34), (170, 30), (210, 44), (250, 46)]
for i, (x, y) in enumerate(branch[:-1]):
    nx, ny = branch[i + 1]
    osm.append(f'<path d="M{x} {y} Q{f((x+nx)/2)} {f((y+ny)/2-6)} {nx} {ny}" stroke="#2a1f16" stroke-width="{f(7-i*.9)}" stroke-linecap="round" fill="none"/>')
for i, (x, y) in enumerate(branch[1:], 1):
    for side in (-1, 1):
        a = math.radians(side * R.uniform(40, 70) + 90)
        lx, ly = x + math.cos(a) * 26 - 8, y + math.sin(a) * 22
        osm.append(f'<path d="M{x} {y} Q{f((x+lx)/2+side*6)} {f((y+ly)/2)} {f(lx)} {f(ly)} Q{f((x+lx)/2-side*2)} {f((y+ly)/2+side*4)} {x} {y}Z" fill="{R.choice(["#2f5a3c", "#3b6b46", "#264a32"])}"/>'
                   f'<path d="M{x} {y} L{f(lx)} {f(ly)}" stroke="#7fae86" stroke-width=".6" opacity=".6"/>')
    for k in range(7):
        fx, fy = x + R.uniform(-12, 10), y + R.uniform(-4, 14)
        r = R.uniform(1.8, 2.6)
        petals = ''.join(f'<ellipse cx="{f(fx)}" cy="{f(fy-r*.6)}" rx="{f(r*.5)}" ry="{f(r*.7)}" transform="rotate({j*90+R.uniform(0,30):.0f} {f(fx)} {f(fy)})"/>' for j in range(4))
        flowers.append(f'<g fill="{R.choice(["#f4b23e", "#f8c654", "#e89a2c"])}">{petals}</g><circle cx="{f(fx)}" cy="{f(fy)}" r="{f(r*.25)}" fill="#a8551c"/>')
save('osmanthus.svg', 250, 100, BRUSH, f'<g filter="url(#brush)">{"".join(osm)}</g>{"".join(flowers)}')

cake_edge = ' '.join(f'Q{f(20+math.cos((k+.5)*math.pi/8)*21)} {f(20+math.sin((k+.5)*math.pi/8)*21)} {f(20+math.cos((k+1)*math.pi/8)*18)} {f(20+math.sin((k+1)*math.pi/8)*18)}' for k in range(16))
save('mooncake.svg', 40, 40, '<radialGradient id="c" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f0c27a"/><stop offset=".6" stop-color="#c98a3e"/><stop offset="1" stop-color="#8a5424"/></radialGradient>',
     f'<path d="M38 20 {cake_edge}Z" fill="url(#c)" stroke="#6e3f18" stroke-width=".8"/><circle cx="20" cy="20" r="11" fill="none" stroke="#7a4a1e" stroke-width="1"/>'
     + ''.join(f'<path d="M20 20 L{f(20+math.cos(k*math.pi/4)*10)} {f(20+math.sin(k*math.pi/4)*10)}" stroke="#7a4a1e" stroke-width=".6" opacity=".7"/>' for k in range(8)) +
     '<circle cx="20" cy="20" r="4.6" fill="#d9a35a" stroke="#7a4a1e" stroke-width=".8"/><ellipse cx="14" cy="13" rx="4" ry="2.4" fill="#fff" opacity=".25"/>')

lanterns = ''
for x in (24, 72):
    lanterns += (f'<path d="M{x} 3 v3" stroke="#c9a24c" stroke-width=".8"/><rect x="{x-4}" y="5" width="8" height="2" rx=".6" fill="url(#gilt)"/>'
                 f'<circle cx="{x}" cy="14" r="7" fill="url(#glow)"/><path d="M{x} 7 Q{x-4.6} 14 {x} 21 M{x} 7 Q{x+4.6} 14 {x} 21" stroke="#c98a2e" stroke-width=".5" fill="none" opacity=".7"/>'
                 f'<rect x="{x-4}" y="20.4" width="8" height="2" rx=".6" fill="url(#gilt)"/><path d="M{x} 22.4 v4" stroke="#c8202a" stroke-width="1.4"/>')
save('moon-lantern-string.svg', 96, 28, GILT + '<radialGradient id="glow" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#fff4c8"/><stop offset=".5" stop-color="#f7c35a"/><stop offset="1" stop-color="#c9762a"/></radialGradient>',
     f'<path d="M0 3 Q24 7 48 3 T96 3" fill="none" stroke="#5a3a1a" stroke-width="1.1"/>{lanterns}')

# a round mid-autumn lantern glowing warm gold, ribbed, with a red tassel, for the cord across the 中秋 hero
round_ribs = ''.join(f'<path d="M30 10 Q{f(30+k*6)} 34 30 58" stroke="#c98a2e" stroke-width=".7" fill="none" opacity=".6"/>' for k in range(-3, 4) if k)
save('lantern-round.svg', 60, 96, GILT + TASSEL + '<radialGradient id="glow" cx=".45" cy=".42" r=".6"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffd477"/><stop offset=".85" stop-color="#e0902e"/><stop offset="1" stop-color="#a8581a"/></radialGradient>',
     '<path d="M30 0 V6" stroke="#d8b35a" stroke-width="1.2"/><rect x="19" y="5" width="22" height="6" rx="2" fill="url(#gilt)"/>'
     f'<circle cx="30" cy="34" r="25" fill="url(#glow)"/>{round_ribs}<ellipse cx="22" cy="24" rx="6" ry="9" fill="#fff" opacity=".25"/>'
     '<rect x="19" y="57" width="22" height="6" rx="2" fill="url(#gilt)"/>' + tassel(30, 68, 22, 8))
# the cord across the 中秋 hero: gold silk, sagging (stretches to fit)
gold_cord = 'M0 6 C120 34 280 34 400 6'
open(os.path.join(FESTIVE, 'gold-cord.svg'), 'w', encoding='utf-8', newline='\n').write(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 40" width="400" height="40" preserveAspectRatio="none">'
    '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e2a0"/><stop offset="1" stop-color="#9c7a2c"/></linearGradient></defs>'
    f'<path d="{gold_cord}" fill="none" stroke="#000" stroke-width="4.4" opacity=".3" transform="translate(0 2)"/>'
    f'<path d="{gold_cord}" fill="none" stroke="url(#g)" stroke-width="3"/>'
    f'<path d="{gold_cord}" fill="none" stroke="#c8202a" stroke-width=".9" stroke-dasharray="2 6"/></svg>\n')

# ---------------------------------------------------------------- 春节: paper-cut medallion for the zodiac character
holes = []
for k in range(24):
    a = k * math.pi / 12
    cx, cy = 60 + math.cos(a) * 49, 60 + math.sin(a) * 49
    holes.append(f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="2.6" ry="5.4" transform="rotate({k*15+90} {f(cx)} {f(cy)})"/>')
for k in range(12):
    a = k * math.pi / 6 + math.pi / 12
    cx, cy = 60 + math.cos(a) * 41, 60 + math.sin(a) * 41
    holes.append(f'<path d="M{f(cx)} {f(cy-4)} L{f(cx+3.4)} {f(cy)} L{f(cx)} {f(cy+4)} L{f(cx-3.4)} {f(cy)}Z" transform="rotate({k*30+15} {f(cx)} {f(cy)})"/>')
scallop = ' '.join(f'Q{f(60+math.cos((k+.5)*math.pi/18)*60)} {f(60+math.sin((k+.5)*math.pi/18)*60)} {f(60+math.cos((k+1)*math.pi/18)*56)} {f(60+math.sin((k+1)*math.pi/18)*56)}' for k in range(36))
save('papercut.svg', 120, 120,
     '<radialGradient id="p" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#e84a3a"/><stop offset=".7" stop-color="#bb211b"/><stop offset="1" stop-color="#8e1510"/></radialGradient>'
     f'<mask id="cut"><path d="M116 60 {scallop}Z" fill="#fff"/><g fill="#000">{"".join(holes)}</g><circle cx="60" cy="60" r="33.5" fill="none" stroke="#000" stroke-width="1.6"/></mask>',
     '<g mask="url(#cut)"><path d="M116 60 ' + scallop + 'Z" fill="url(#p)"/></g><circle cx="60" cy="60" r="31" fill="none" stroke="#f2cf72" stroke-width="1" opacity=".85"/>')
print('ok')
