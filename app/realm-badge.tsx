'use client';
import {useEffect,useId,useRef,useState,type CSSProperties,type ReactNode,type RefObject,type SVGProps} from 'react';
import {realmPolicy, type RealmName} from '@/lib/domain/realm-rating';
import './realm-badge.css';

export interface RankInfo {
  n: RealmName;
  p: string;
  /** Main pigment, its light wash and deep ink. */
  c: string;
  l: string;
  d: string;
  /** Rim colour; the highest realm is edged in gold. */
  r: string;
  t: string;
  k: number;
}

/** Mineral pigments chosen to sit on rice paper, lavender and pink surfaces alike; 化神 is ink and gold,
 * 炼虚 deep void indigo edged in moonlit silver. */
export const RANKS: RankInfo[] = [
  {n: '凡人', p: 'FÁN RÉN', c: '#996547', l: '#deb68a', d: '#573928', r: '#714933', t: '新芽破土，初入球场', k: 0},
  {n: '炼气', p: 'LIÀN QÌ', c: '#5b7684', l: '#a9bcc4', d: '#34474f', r: '#34474f', t: '一缕灵气入体', k: 1},
  {n: '筑基', p: 'ZHÙ JĪ', c: '#3c8564', l: '#93ccac', d: '#24563f', r: '#24563f', t: '层层夯实道基', k: 2},
  {n: '金丹', p: 'JĪN DĀN', c: '#b9862c', l: '#f1d28a', d: '#7d5314', r: '#7d5314', t: '灵力凝结成丹', k: 3},
  {n: '元婴', p: 'YUÁN YĪNG', c: '#7558a6', l: '#bfaadf', d: '#4a3473', r: '#4a3473', t: '丹碎婴生，神游', k: 4},
  {n: '化神', p: 'HUÀ SHÉN', c: '#45423b', l: '#9a9484', d: '#16150f', r: '#d6ae5c', t: '神念通天，睁眼开天', k: 5},
  {n: '炼虚', p: 'LIÀN XŪ', c: '#2f4a6d', l: '#9fb8d6', d: '#0c1626', r: '#e3ecf7', t: '炼神还虚，万象归空', k: 6}
];

export function getRankByRealm(realm: string): {rank: RankInfo; level: number} {
  const norm = realm.trim().replace(/^练气$/, '炼气');
  const rank = RANKS.find(r => r.n === norm) ?? RANKS[0];
  return {rank, level: rank.k};
}

/**
 * 会动的部件各占一层（单独的 svg 或 span），整层交给显卡转动、缩放、变淡。
 * 放在同一张 svg 里转的话，每一帧都要在主线程重画，一屏四枚徽章就能占满手机的一个核心。
 * 每层都铺满印章，200×200 的坐标和整张图一致；缩放中心不在正中时用 at 写明。
 */
function Layer({on = '', at, delay, style, children}: {on?: string; at?: [number, number]; delay?: string; style?: CSSProperties; children: ReactNode}) {
  return <svg viewBox="0 0 200 200" className={'rb-l' + (on && ' ' + on)} style={at || delay || style ? {...(at && {transformOrigin: `${at[0] / 2}% ${at[1] / 2}%`}), ...(delay && {'--rb-delay': delay}), ...style} as CSSProperties : undefined}>{children}</svg>;
}

const PAPER = '#fffaf0';
// Rounded coordinates keep server and browser markup identical across JS engines.
const f = (n: number) => Math.round(n * 10) / 10;
const polar = (r: number, deg: number) => [f(100 + r * Math.cos(deg * Math.PI / 180)), f(100 + r * Math.sin(deg * Math.PI / 180))];
const polygon = (sides: number, radius: number, offset: number) =>
  Array.from({length: sides}, (_, i) => polar(radius, offset + i * 360 / sides).join(',')).join(' ');
const star = (tips: number, outer: number, inner: number) =>
  Array.from({length: tips * 2}, (_, i) => polar(i % 2 ? inner : outer, -90 + i * 180 / tips).join(',')).join(' ');
/** Eight scalloped lotus petals around the centre. */
function lotus(scale: number) {
  const valley = 64 * scale, tip = 92 * scale;
  const points = Array.from({length: 8}, (_, i) => ({v: polar(valley, -67.5 + i * 45), c: polar(tip, -90 + i * 45)}));
  return `M${points[7].v.join(' ')}` + points.map(p => ` Q${p.c.join(' ')} ${p.v.join(' ')}`).join('') + 'Z';
}

type SealPaint = Pick<SVGProps<SVGElement>, 'fill' | 'stroke' | 'strokeOpacity' | 'strokeWidth' | 'strokeLinejoin'>;
/** Each realm has its own seal silhouette, echoing the reference medallions. */
function Seal({level, scale = 1, ...paint}: {level: number; scale?: number} & SealPaint) {
  if (level === 0) {
    const side = f(150 * scale), edge = f((200 - side) / 2);
    return <rect x={edge} y={edge} width={side} height={side} rx={f(38 * scale)} {...paint} />;
  }
  if (level === 1) return <polygon points={polygon(8, 76 * scale, 22.5)} {...paint} />;
  if (level === 2) return <polygon points={polygon(6, 79 * scale, -90)} {...paint} />;
  if (level === 3) return <polygon points={star(12, 80 * scale, 69 * scale)} {...paint} />;
  if (level === 4) return <path d={lotus(scale)} {...paint} />;
  if (level === 5) return <circle cx="100" cy="100" r={f(74 * scale)} {...paint} />;
  return <path d={voidRing(scale)} fillRule="evenodd" {...paint} />;
}

/** 炼虚's seal is a ring around an open void: the centre is emptied, not filled. */
function voidRing(scale: number) {
  const outer = f(78 * scale), inner = f(34 + (1 - scale) * 40);
  const circle = (r: number) => `M${100 - r} 100 A${r} ${r} 0 1 0 ${100 + r} 100 A${r} ${r} 0 1 0 ${100 - r} 100Z`;
  return circle(outer) + ' ' + circle(inner);
}

/** The orbit's nodes, one per realm level, on the ring drawn with the seal: the tier count stays readable at a glance.
 * It rests at 炼气 and turns faster with every realm; 化神 nodes are gold, 炼虚 nodes moon-silver beads. */
function Orbit({level, rank}: {level: number; rank: RankInfo}) {
  return (
    <Layer on="rb-orbit">
      {Array.from({length: rank.k}, (_, i) => {
        const [cx, cy] = polar(93, -90 + i * 360 / rank.k);
        return <circle key={i} cx={cx} cy={cy} r="7.5" fill={level >= 5 ? rank.r : rank.c} stroke={level === 6 ? rank.c : PAPER} strokeWidth="3" />;
      })}
    </Layer>
  );
}

/**
 * Core art, drawn in paper colour on the pigment seal. Every realm moves:
 * 0 · 凡人: 新芽破土
 * 1 · 炼气: 灵气入体螺旋
 * 2 · 筑基: 逐层夯实的道基
 * 3 · 金丹: 缓转丹环 + 呼吸金丹
 * 4 · 元婴: 莲台中的元婴法相
 * 5 · 化神: 万丈神光 + 天眼 + 雷弧
 * 6 · 炼虚: 虚空之眼里一点道种，星辰绕环流转，彗光扫过
 */
function Core({level, rank}: {level: number; rank: RankInfo}) {
  if (level === 0) {
    return (
      <>
        <Layer><path d="M56 146 Q100 118 144 146Z" fill={PAPER} /></Layer>
        <Layer on="rb-breathe" at={[100, 95]}>
          <path d="M101 134 Q96 107 116 83" fill="none" stroke={PAPER} strokeWidth="9" strokeLinecap="round" />
          <path d="M104 101 Q99 64 145 56 Q143 98 104 101Z M99 116 Q62 118 55 80 Q94 80 99 116Z" fill={PAPER} />
        </Layer>
      </>
    );
  }
  if (level === 1) {
    const spiral = 'M100 100 A5 5 0 0 1 110 100 A10 10 0 0 1 90 100 A15 15 0 0 1 120 100 A20 20 0 0 1 80 100 A25 25 0 0 1 130 100 A30 30 0 0 1 70 100';
    return (
      <>
        <Layer>
          <path d={spiral} fill="none" stroke={PAPER} strokeOpacity="0.3" strokeWidth="7" strokeLinecap="round" />
          <path d={spiral} fill="none" stroke={PAPER} strokeWidth="7" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" className="rb-draw" />
        </Layer>
        <Layer on="rb-pl"><circle cx="100" cy="100" r="6" fill={PAPER} /></Layer>
      </>
    );
  }

  if (level === 2) {
    const bars = [{w: 72, y: 119}, {w: 56, y: 102}, {w: 40, y: 85}];
    return (
      <>
        {bars.map((bar, i) => (
          <Layer key={i} on="rb-rise" delay={`${i * 0.6}s`}><rect x={100 - bar.w / 2} y={bar.y} width={bar.w} height="12" rx="2.5" fill={PAPER} /></Layer>
        ))}
        <Layer on="rb-pl" at={[100, 68]}><path d="M100 62 L100 74" stroke={PAPER} strokeWidth="6" strokeLinecap="round" /></Layer>
      </>
    );
  }

  if (level === 3) {
    return (
      <>
        <Layer on="rb-spinr"><circle cx="100" cy="100" r="42" fill="none" stroke={PAPER} strokeOpacity="0.85" strokeWidth="4.5" strokeDasharray="11 7" /></Layer>
        <span className="rb-l rb-breathe">
          <Layer>
            <circle cx="100" cy="100" r="25" fill={PAPER} />
            <circle cx="100" cy="100" r="15" fill={rank.l} />
          </Layer>
          <Layer on="rb-fast"><path d="M100 85 A7.5 7.5 0 0 1 100 100 A7.5 7.5 0 0 0 100 115" fill="none" stroke={rank.d} strokeOpacity="0.6" strokeWidth="3.5" strokeLinecap="round" /></Layer>
        </span>
      </>
    );
  }

  if (level === 4) {
    return (
      <>
        <Layer on="rb-spinr"><circle cx="100" cy="100" r="47" fill="none" stroke={PAPER} strokeOpacity="0.55" strokeWidth="3.5" strokeDasharray="4 8" strokeLinecap="round" /></Layer>
        <Layer on="rb-breathe" at={[100, 98]}>
          <circle cx="100" cy="79" r="12" fill={PAPER} />
          <path d="M100 96 C115 96 123 116 127 129 L73 129 C77 116 85 96 100 96Z" fill={PAPER} />
          <circle cx="100" cy="114" r="5" fill={rank.c} />
        </Layer>
      </>
    );
  }

  if (level === 6) {
    return (
      <>
        <span className="rb-l rb-void-spikes">
          {[0, 1, 2, 3].map(beat => <Layer key={beat} on="rb-ray" delay={`${beat * 0.45}s`}>
            {[0, 4, 8, 12].map(step => {
              const i = beat + step, angle = -90 + i * 22.5, long = i % 2 === 0;
              const [x1, y1] = polar(81, angle), [x2, y2] = polar(long ? 97 : 89, angle);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={rank.l} strokeWidth={long ? 3.5 : 2.5} strokeLinecap="round" />;
            })}
          </Layer>)}
        </span>
        <Layer on="rb-void-pulse"><circle cx="100" cy="100" r="33" fill="none" stroke={rank.r} strokeWidth="4" /></Layer>
        <Layer>
          <circle cx="100" cy="100" r="33" fill={rank.d} className="rb-void-core" />
          <circle cx="100" cy="100" r="33" fill="none" stroke={rank.r} strokeWidth="3" />
        </Layer>
        <Layer on="rb-spinr"><circle cx="100" cy="100" r="25" fill="none" stroke={rank.l} strokeOpacity="0.5" strokeWidth="1.5" strokeDasharray="2 5" strokeLinecap="round" /></Layer>
        {VOID_DUST.map(([x, y, r], i) => <Layer key={i} on="rb-twinkle" delay={`${i * 0.7}s`}><circle cx={x} cy={y} r={r} fill={rank.l} /></Layer>)}
        <span className="rb-l rb-breathe">
          <Layer><path d="M100 86 L103 97 L114 100 L103 103 L100 114 L97 103 L86 100 L97 97Z" fill={PAPER} /></Layer>
          <Layer on="rb-pl"><circle cx="100" cy="100" r="4" fill={rank.r} /></Layer>
        </span>
        <Layer on="rb-void-stars">
          {Array.from({length: 9}, (_, i) => {
            const [x, y] = polar(56, -90 + i * 40), s = i % 3 === 0 ? 6 : 4;
            return <path key={i} d={`M${x} ${f(y - s)} L${f(x + s * 0.3)} ${f(y - s * 0.3)} L${f(x + s)} ${y} L${f(x + s * 0.3)} ${f(y + s * 0.3)} L${x} ${f(y + s)} L${f(x - s * 0.3)} ${f(y + s * 0.3)} L${f(x - s)} ${y} L${f(x - s * 0.3)} ${f(y - s * 0.3)}Z`} fill={PAPER} fillOpacity={i % 3 === 0 ? 1 : 0.7} />;
          })}
        </Layer>
        <Layer on="rb-comet">
          <path d={`M${polar(56, -90).join(' ')} A56 56 0 0 1 ${polar(56, -20).join(' ')}`} fill="none" stroke={PAPER} strokeOpacity="0.85" strokeWidth="5" strokeLinecap="round" pathLength={1} strokeDasharray="0.02 0.06 0.05 0.05 0.82 1" />
          <circle cx={polar(56, -20)[0]} cy={polar(56, -20)[1]} r="5.5" fill={PAPER} />
        </Layer>
      </>
    );
  }

  return (
    <>
      <span className="rb-l rb-rays">
        {[0, 1, 2, 3, 4, 5].map(beat => <Layer key={beat} on="rb-ray" delay={`${beat * 0.3}s`}>
          {[0, 6, 12, 18].map(step => {
            const i = beat + step, angle = -90 + 7.5 + i * 15, end = i % 2 ? 87 : 92;
            const [x1, y1] = polar(81, angle), [x2, y2] = polar(end, angle);
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={rank.r} strokeWidth={i % 2 ? 3 : 4.5} strokeLinecap="round" />;
          })}
        </Layer>)}
      </span>
      <Layer><path d="M56 100 Q100 64 144 100 Q100 136 56 100Z" fill={PAPER} stroke={rank.r} strokeWidth="3.5" strokeLinejoin="round" /></Layer>
      <Layer on="rb-pl"><circle cx="100" cy="100" r="17" fill={rank.r} /></Layer>
      <Layer>
        <ellipse cx="100" cy="100" rx="4" ry="12" fill={rank.d} />
        <circle cx="106" cy="94" r="3.2" fill={PAPER} />
      </Layer>
      {ARCS.map((d, i) => (
        <Layer key={i} on="rb-arc" delay={`${ARC_RHYTHM[i][1]}s`} style={{'--rb-arc': `${ARC_RHYTHM[i][0]}s`} as CSSProperties}>
          <path d={d} className="rb-arc-glow" fill="none" stroke={rank.r} strokeOpacity="0.55" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <path d={d} className="rb-arc-core" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </Layer>
      ))}
    </>
  );
}

/** Faint specks of starlight inside 炼虚's void. */
const VOID_DUST = [[88, 84, 1.6], [116, 90, 1.2], [84, 112, 1.2], [112, 116, 1.8], [104, 78, 1]];

/** Short lightning arcs that crackle on the 化神 orbit. */
const ARCS = ['M34 54 L24 46 L31 43 L19 31', 'M168 106 L182 102 L177 95 L193 89', 'M94 172 L101 183 L94 187 L102 198'];
/** Duration and delay per arc, so the crackle never falls into a regular beat. */
const ARC_RHYTHM = [[2.3, 0], [3.1, -1.2], [3.7, -2.6]];

export function RealmInsigniaSvg({level, rank}: {level: number; rank: RankInfo}) {
  const id = useId().replace(/[^\w-]/g, '');
  const gradient = `rb-g-${id}`, glow = `rb-h-${id}`;
  return (
    <>
      {level >= 3 && <Layer on="rb-glow">
        <defs>
          <radialGradient id={glow}>
            <stop offset="0.6" stopColor={level >= 5 ? rank.r : rank.c} stopOpacity="0.55" />
            <stop offset="1" stopColor={level >= 5 ? rank.r : rank.c} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="100" fill={`url(#${glow})`} />
      </Layer>}
      {level > 0 && <Layer><circle cx="100" cy="100" r="93" fill="none" stroke={level === 6 ? rank.l : level === 5 ? rank.r : rank.c} strokeOpacity={level >= 5 ? 0.7 : 0.32} strokeWidth="2.5" /></Layer>}
      {level > 0 && <Orbit level={level} rank={rank} />}
      <Layer on={level === 3 ? 'rb-sun' : level === 4 ? 'rb-lotus' : ''}>
        <defs>
          <linearGradient id={gradient} x1="0.15" y1="0.05" x2="0.85" y2="0.95">
            <stop offset="0" stopColor={rank.l} />
            <stop offset="0.5" stopColor={rank.c} />
            <stop offset="1" stopColor={rank.d} />
          </linearGradient>
        </defs>
        <Seal level={level} fill={`url(#${gradient})`} stroke={rank.r} strokeWidth={level >= 5 ? 5 : 4} strokeLinejoin="round" />
        <Seal level={level} fill="none" scale={0.86} stroke={PAPER} strokeOpacity="0.45" strokeWidth="2.5" strokeLinejoin="round" />
      </Layer>
      <Core level={level} rank={rank} />
    </>
  );
}

// One observer serves every badge on the page; long ranking lists stay cheap.
const visibilityCallbacks = new Map<Element, (visible: boolean) => void>();
let sharedObserver: IntersectionObserver | null = null;
function observeVisibility(element: Element, callback: (visible: boolean) => void) {
  if (typeof IntersectionObserver === 'undefined') {
    callback(true);
    return () => {};
  }
  sharedObserver ??= new IntersectionObserver(entries => {
    for (const entry of entries) visibilityCallbacks.get(entry.target)?.(entry.isIntersecting);
  });
  visibilityCallbacks.set(element, callback);
  sharedObserver.observe(element);
  return () => {
    visibilityCallbacks.delete(element);
    sharedObserver?.unobserve(element);
  };
}

/** Decorative motion only runs while the badge is on screen and the page is visible. */
function useOnScreenMotion(ref: RefObject<Element | null>) {
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let inView = false;
    const update = () => setMoving(inView && !document.hidden);
    const stop = observeVisibility(element, visible => {
      inView = visible;
      update();
    });
    document.addEventListener('visibilitychange', update);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', update);
    };
  }, [ref]);
  return moving;
}

const moteCount = [0, 0, 0, 2, 4, 0, 4];
const dots = (count: number) => Array.from({length: count}, (_, i) => <i key={i} />);

/** 化神's storm: drifting clouds inside the tag, two lightning bolts and the light they cast. */
function Storm() {
  return (
    <>
      <span className="rb-storm" aria-hidden="true">
        {dots(4)}
        <b className="rb-flash rb-flash-a" />
        <b className="rb-flash rb-flash-b" />
        <svg className="rb-bolts" viewBox="0 0 100 30" preserveAspectRatio="none">
          <path className="rb-bolt rb-bolt-a" d="M62 -2 L57 8 L61 10 L54 19 L58 21 L51 32 M61 10 L68 15" />
          <path className="rb-bolt rb-bolt-b" d="M90 -2 L86 7 L89 9 L83 17 L87 19 L81 32" />
        </svg>
      </span>
      <span className="rb-mist" aria-hidden="true">{dots(5)}</span>
    </>
  );
}

/** 炼虚's sky, grander than 化神's storm by design: aurora clouds in violet, cyan and rose, cosmic dust swirling
 * outside the edges, rifts that tear the void open and light the sky, a shockwave from the seal, shooting stars
 * and twinkling stars, with light running round the border. */
function VoidSky() {
  return (
    <>
      <span className="rb-galaxy" aria-hidden="true">
      <span className="rb-aurora">{dots(4)}</span>
      {dots(7)}
      <s className="rb-star rb-star-a" /><s className="rb-star rb-star-b" /><s className="rb-star rb-star-c" /><s className="rb-star rb-star-d" /><s className="rb-star rb-star-e" />
      <b className="rb-meteor rb-meteor-a" /><b className="rb-meteor rb-meteor-b" />
      <u className="rb-shock" /><u className="rb-shock rb-shock-late" />
      <em className="rb-void-flash" />
      <em className="rb-rift-flash" />
      <svg className="rb-rifts" viewBox="0 0 100 30" preserveAspectRatio="none">
        <path className="rb-rift rb-rift-a" d="M70 -2 L66 7 L71 11 L64 18 L69 22 L62 32 M71 11 L78 9 M64 18 L58 21" />
        <path className="rb-rift rb-rift-b" d="M40 -2 L44 6 L39 12 L45 19 L41 32" />
      </svg>
      </span>
      <span className="rb-cosmos" aria-hidden="true">{dots(6)}</span>
      <span className="rb-edge" aria-hidden="true" />
    </>
  );
}

/** Neutral ink for the placement chip: no realm pigment until the realm is known. */
const PLACEMENT: Pick<RankInfo, 'c' | 'l' | 'd' | 'r'> = {c: '#8a8174', l: '#ddd5c5', d: '#4f4a42', r: '#6d665b'};

/** An uncarved seal: a dashed outline that slowly turns, one bead per placement game (filled once
 * settled) and the next bead pulsing; the centre breathes. */
export function PlacementSealSvg({games, total}: {games: number; total: number}) {
  const beads = Array.from({length: total}, (_, i) => {
    const at = polar(60, -90 + i * 360 / total) as [number, number], done = i < games;
    return {i, at, art: <circle key={i} cx={at[0]} cy={at[1]} r="11" fill={done ? PLACEMENT.r : PAPER} stroke={PLACEMENT.r} strokeOpacity={done ? 1 : 0.5} strokeWidth="4" />};
  });
  return (
    <>
      <Layer><circle cx="100" cy="100" r="88" fill={PAPER} stroke={PLACEMENT.c} strokeOpacity="0.18" strokeWidth="5" /></Layer>
      <Layer on="rb-trace"><circle cx="100" cy="100" r="88" fill="none" stroke={PLACEMENT.r} strokeWidth="5" strokeDasharray="15 11" strokeLinecap="round" /></Layer>
      <Layer>{beads.filter(bead => bead.i !== games).map(bead => bead.art)}</Layer>
      {games < total && <Layer on="rb-pl" at={beads[games].at}>{beads[games].art}</Layer>}
      <Layer on="rb-breathe">
        <circle cx="100" cy="100" r="22" fill={PLACEMENT.l} />
        <circle cx="100" cy="100" r="9" fill={PLACEMENT.c} />
      </Layer>
    </>
  );
}

/**
 * Shown instead of a realm while a player has fewer than placementGames settled rated games:
 * a plain paper tag with the uncarved seal, "定级中" and the settled count.
 */
export function PlacementBadge({games, total = realmPolicy.placementGames, className = ''}: {games?: number; total?: number; className?: string}) {
  const badge = useRef<HTMLSpanElement>(null);
  const moving = useOnScreenMotion(badge);
  const done = Math.max(0, Math.min(total, Math.floor(games ?? 0)));
  return (
    <span
      ref={badge}
      data-motion={moving ? 'running' : 'paused'}
      className={`realm-badge realm-badge-placement${className ? ' ' + className : ''}`}
      style={{'--rb-c': PLACEMENT.c, '--rb-l': PLACEMENT.l, '--rb-d': PLACEMENT.d, '--rb-r': PLACEMENT.r} as CSSProperties}
      title={`定级中：已结算 ${done}/${total} 个计分小局，满 ${total} 局后显示境界`}
    >
      <span className="rb-insignia-wrap" aria-hidden="true">
        <PlacementSealSvg games={done} total={total} />
      </span>
      <span className="rb-txt">
        <strong className="rb-name">定级中</strong>
        <span className="rb-stage">· {done}/{total} 局</span>
      </span>
    </span>
  );
}

/**
 * Animated realm badge: a pigment seal on a paper tag that takes its surface from the active theme.
 * Every realm moves, and each realm adds splendour: 金丹 a gold-leaf tag with embers and a warm glowing
 * name; 元婴 a starlit tag, spirit ripples and motes; 化神 a thundercloud sky with drifting mist and lightning;
 * 炼虚 a starry void whose specks of light drift into the seal.
 */
export default function RealmBadge({realm, stage, className = ''}: {realm: string; stage?: string; className?: string}) {
  const {rank, level} = getRankByRealm(realm);
  const badge = useRef<HTMLSpanElement>(null);
  const moving = useOnScreenMotion(badge);
  return (
    <span
      ref={badge}
      data-motion={moving ? 'running' : 'paused'}
      className={`realm-badge realm-badge-${level}${className ? ' ' + className : ''}`}
      style={{'--rb-c': rank.c, '--rb-l': rank.l, '--rb-d': rank.d, '--rb-r': rank.r} as CSSProperties}
    >
      {(level === 3 || level === 4) && <span className="rb-sheen" aria-hidden="true" />}
      {level === 5 && <Storm />}
      {level === 6 && <VoidSky />}
      <span className="rb-insignia-wrap" aria-hidden="true">
        {level === 4 && <span className="rb-ripple" />}
        <RealmInsigniaSvg level={level} rank={rank} />
        {moteCount[level] > 0 && <span className="rb-motes">{dots(moteCount[level])}</span>}
      </span>
      <span className="rb-txt">
        <strong className="rb-name" data-name={realm}>{realm}</strong>
        {stage && <span className="rb-stage">· {stage}</span>}
      </span>
    </span>
  );
}
