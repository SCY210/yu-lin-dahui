/** 程序化毛发。用弧形笔触叠出长鬃、底绒与透明外缘，可在通用 glTF 查看器中显示。 */
import {deflateSync} from 'node:zlib';
import {PI,abs,tau,sin,cos,min,max,sat,lerp,ease,round,floor} from './geometry.mjs';
export function png(w,h,data){
 const uint=i=>{const b=Buffer.alloc(4);b.writeUInt32BE(i);return b};
 function chunk(name,d){
  const payload=Buffer.concat([Buffer.from(name),d]);let c=-1;
  for(const v of payload){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^(-(c&1)&0xedb88320)}
  return Buffer.concat([uint(d.length),payload,uint((~c)>>>0)]);
 }
 const header=Buffer.concat([uint(w),uint(h),Buffer.from([8,6,0,0,0])]);
 const rows=[];
 for(let y=0;y<h;y++)rows.push(Buffer.from([0]),data.subarray(y*w*4,(y+1)*w*4));
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(Buffer.concat(rows),{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const memo={};
export function fibers(style){
 if(memo[style])return memo[style];
 let seed=6843511;
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const cut=style==='Tuft',short=style==='Coat',W=cut?256:512,H=512;
 const ink=new Float32Array(W*H),alpha=new Float32Array(W*H);
 ink.fill(cut?207:short?211:218);alpha.fill(cut?0:1);
 const wrap=(x,w)=>(x+w*5)%w;
 const count=cut?79:short?12542:1456;
 for(let i=0;i<count;i++){
  const u=rng(),x0=u*W,y0=cut?floor(rng()*33):floor(rng()*H);
  const height=floor((cut?.323+.635*rng()*(1-.58*abs(2*u-1)**1.4):short?.019+.107*rng():.18+.76*rng())*H);
  const skew=(rng()-.5)*(cut?.099*W:short?11:14),tint=rng(),color=tint**.638*(short?128:91)+(short?132:166);
  const r=(.41+.97*rng()**2)*(cut?.77:short?.86:1.04),a=(rng()-.5)*(cut?13:short?4:9);
  for(let j=0;j<height;j++){
   const t=j/height,iy=wrap(y0+j,H),wave=(short?1.19:6.7)*sin(iy*tau/H+u*2*tau);
   const cx=x0+skew*t+a*sin(t*PI)+wave;
   const width=r*(1.16-.94*t*t),opacity=(cut?.904:.74)*ease(0,.15,t)*ease(1,.79,t);
   for(let x=floor(cx-2);x<=cx+2;x++){
    const f=sat(width+.62-abs(x-cx))*opacity;
    const k=wrap(x,W)+iy*W;
    ink[k]=lerp(ink[k],color,f);
    alpha[k]=lerp(alpha[k],1,f);
   }
  }
 }
 const tex=Buffer.alloc(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=y*W+x,r=ink[k];
  const v=cut?r:short?r+8*sin(x*.418+y*.013)*sin(x*.037):r+12*sin(x*.15+1.6*sin(y*tau/H));
  tex[4*k]=tex[4*k+1]=tex[4*k+2]=round(min(255,max(0,v)));
  tex[4*k+3]=round(255*sat(alpha[k]));
 }
 return memo[style]=png(W,H,tex);
}
