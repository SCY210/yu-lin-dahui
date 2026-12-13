import {memo} from 'react';

/** 固定的月夜山水。路径只在第一次进入时绘制，不开启逐帧的背景动画。 */
function tree(i:number){
 const x=19*i,side=i%2?-1:1;
 return <g key={i} transform={`translate(${x} ${14*Math.sin(i)}) scale(${side*(.4+(i%7)/12)} ${.35+(i%5)/9})`}>
  <path d="M0 10L0 -66M0 -63L-10 -44L-2 -47L-16 -32L-5 -34L-24 -20L-9 -21L-30 -6L-2 -12L3 -12L27 -7L12 -21L23 -19L8 -34L14 -33L6 -46L9 -44Z"/>
 </g>;
}
export const TarnLandscape=memo(function TarnLandscape(){
 return <svg viewBox="0 0 480 920" className="ty-land" aria-hidden="true" preserveAspectRatio="xMidYMin slice">
  <defs>
   <linearGradient id="ty-sky" x2="0" y2="1"><stop stopColor="#061625"/><stop offset=".23" stopColor="#104555"/><stop offset=".46" stopColor="#6dadaa"/><stop offset=".48" stopColor="#346774"/><stop offset=".72" stopColor="#092d39"/><stop offset="1" stopColor="#031522"/></linearGradient>
   <radialGradient id="ty-haze"><stop stopColor="#fff8d0" stopOpacity=".84"/><stop offset=".46" stopColor="#82e6d9" stopOpacity=".38"/><stop offset="1" stopColor="#90dbd7" stopOpacity="0"/></radialGradient>
   <linearGradient id="ty-moon" x2="0" y2="1"><stop stopColor="#fffbd8"/><stop offset="1" stopColor="#f6ca83"/></linearGradient>
   <linearGradient id="ty-cliff" x2="0" y2="1"><stop stopColor="#103348"/><stop offset="1" stopColor="#27616b"/></linearGradient>
   <g id="ty-pines">{Array.from({length:27},(_,i)=>tree(i))}</g>
   <g id="ty-temple" fill="#0b2836" stroke="#092432" strokeWidth="2">
    {[0,1,2].map(n=><g key={n} transform={`translate(0 ${-n*16}) scale(${1-n*.15} 1)`}><path d="M-19 1V-13H19V1M-35 -22Q-27 -12 -6 -27L0 -31L7 -27Q27 -12 35 -22L29 -16H-29Z"/>{[-12,-5,2,9].map(x=><rect key={x} x={x} y="-12" width="3" height="7" stroke="none" fill="#ffd691"/>)}</g>)}
    <path d="M0 -61V-80M-4 -65H4M-2 -72H2"/>
   </g>
   <g id="ty-branch"><path d="M-18 17C15 84 80 46 107 98L104 91Q130 113 178 107L134 107Q166 143 169 143Q126 120 114 108Q99 101 77 94L53 79L80 96Q43 93 -14 69Z"/>
    {Array.from({length:46},(_,i)=><path key={i} transform={`translate(${(i*41)%179-5} ${55+Math.sin(i*9)*30+(i*41%179)*.29}) rotate(${i*27%160})`} d="M0 0Q-10 -15 -19 -15Q-17 -2 0 0"/> )}
   </g>
  </defs>
  <path fill="url(#ty-sky)" d="M0 0H480V920H0Z"/>
  <circle cx="307" cy="210" r="209" fill="url(#ty-haze)"/>
  <circle cx="307" cy="210" r="67" fill="url(#ty-moon)"/>
  <g stroke="#ffedba" strokeWidth=".6" opacity=".6" fill="none"><circle cx="307" cy="210" r="76"/><circle cx="307" cy="210" r="82"/></g>
  <g fill="#eafef0" opacity=".42"><path d="M194 237Q251 226 319 228L267 231L417 235L302 236L381 240Q243 236 194 237M313 187L429 181L403 185L511 186Z"/></g>
  <g fill="#235060" opacity=".76"><path d="M0 312L71 311L138 277L166 291L199 282L234 313L271 304L301 286L312 294L340 265L355 260L379 231L435 299L480 263V440H0Z"/><use href="#ty-pines" transform="translate(0 328) scale(1 .65)"/></g>
  <path fill="url(#ty-cliff)" d="M0 201L34 209L61 248L79 269L88 299L134 310L150 337L221 368L286 379L322 335L367 315L397 298L445 252L480 241V437H0Z"/>
  <path fill="#90cdc0" opacity=".5" d="M0 339Q155 353 246 385Q352 344 480 343V420H0Z"/>
  <use href="#ty-pines" fill="#234f59" transform="translate(0 395) scale(1 .65)"/>
  <path fill="#12394a" d="M128 415L185 406L251 399L288 392L303 379L331 370L349 348L370 353L389 328L425 320L437 293L480 290V422Z"/>
  <use href="#ty-temple" transform="translate(375 351) scale(.8)"/>
  <use href="#ty-pines" fill="#0b2f3c" transform="translate(334 387) rotate(-21) scale(.65 .85)"/>
  <use href="#ty-pines" fill="#0d3641" transform="translate(-18 329) rotate(23) scale(.62 .92)"/>
  <path fill="#082432" d="M0 291L45 335L97 357L134 383L185 402L196 421L0 428Z"/>
  <g fill="#55a5a8" opacity=".52"><path d="M0 425H480V444L350 433L264 447L131 432L48 440Z"/></g>
  <ellipse cx="273" cy="461" rx="157" ry="81" fill="url(#ty-haze)" opacity=".55"/>
  <g strokeLinecap="round">{Array.from({length:86},(_,i)=><path key={i} d={`M${270+Math.sin(i)*((i*71)%130)-i*.23} ${426+i*1.6}h${(i*53)%65+2}`} stroke={i%3?'#b8e3d3':'#ffce87'} opacity={.45-i/205}/>)}</g>
  <path fill="#071f2c" d="M0 439L54 455L112 454L158 480L186 528L162 551L0 595ZM480 389L414 423L429 441L373 459L367 493L480 544Z"/>
  <g fill="#061a25"><use href="#ty-branch" transform="translate(-10 30) rotate(3)"/><use href="#ty-branch" transform="translate(493 11) scale(-.75 .75)"/></g>
  <g fill="#f3d996">{Array.from({length:50},(_,i)=><circle key={i} cx={(i*267)%480} cy={105+((i*373)%423)} r={i%5===0?1.8:.75} opacity={.4+(i%5)/9}/>)}</g>
  <g transform="translate(169 453)"><path fill="#092536" d="M-48 -4Q-7 5 41 -4L28 5H-36Z"/><path d="M-7 0V-30L22 -37V0M-13 -31L26 -38" fill="none" stroke="#0f2630" strokeWidth="2"/><ellipse cx="-5" cy="-22" rx="4" ry="6" fill="#ffd47a"/><circle cx="-5" cy="-22" r="29" fill="url(#ty-haze)"/></g>
 </svg>;
});
