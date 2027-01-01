/** 年度总结的曲子（docs/YEAR_REPORT.md）。全由算式在浏览器里合成：没有音频文件，没有采样。
 * 拨弦用短噪声在延迟线里循环衰减（Karplus-Strong），垫底用几条正弦。 */
const beat=.78,rate=32000;
// 五声音阶，一行一小节：[第几拍, 音高, 力度]。自己写的旋律
const bars:[number,number,number][][]=[
 [[0,62,.9],[.5,69,.5],[1,74,.7],[2,78,.8],[2.5,76,.5],[3,74,.6]],
 [[0,59,.8],[.5,66,.5],[1,71,.6],[2,76,.8],[3,74,.5],[3.5,71,.4]],
 [[0,55,.9],[.5,62,.5],[1,71,.6],[1.5,74,.5],[2,78,.8],[3,81,.7]],
 [[0,57,.8],[.5,64,.5],[1,76,.7],[2,73,.5],[2.5,76,.5],[3,69,.5]],
 [[0,62,.9],[.5,69,.5],[1,81,.8],[2,78,.6],[2.5,81,.5],[3,83,.7]],
 [[0,59,.8],[.5,66,.5],[1,86,.8],[2,83,.6],[3,81,.6],[3.5,78,.4]],
 [[0,55,.9],[.5,62,.5],[1,83,.7],[1.5,81,.5],[2,78,.7],[3,76,.6]],
 [[0,57,.8],[.5,64,.5],[1,74,.8],[2.5,69,.4],[3,71,.4],[3.5,73,.4]],
];
const roots=[38,35,31,33,38,35,31,33],hz=(n:number)=>440*2**((n-69)/12);

/** 一个循环的单声道采样 */
export function yearTune(){
 const length=Math.round(bars.length*4*beat*rate),out=new Float32Array(length);let seed=7;const noise=()=>{seed=(seed*16807)%2147483647;return seed/1073741823.5-1};
 const pluck=(at:number,note:number,force:number)=>{
  const period=Math.max(2,Math.round(rate/hz(note))),line=new Float32Array(period),start=Math.round(at*rate),n=Math.round(rate*2.6),keep=.9965-Math.max(0,note-60)*.00006;
  for(let i=0,soft=0;i<period;i++){soft=soft*.55+noise()*.45;line[i]=soft}
  for(let i=0,k=0,last=0;i<n;i++){const v=line[k];line[k]=(v*.5+last*.5)*keep;last=v;k=k+1===period?0:k+1;out[(start+i)%length]+=v*force*.34*Math.min(1,i/40)*Math.min(1,(n-i)/4000)}
 };
 bars.forEach((bar,i)=>{
  const at=i*4*beat;for(const [b,note,force] of bar)pluck(at+b*beat,note,force);
  const start=Math.round(at*rate),n=Math.round(4.6*beat*rate);
  for(const [note,force] of [[roots[i],.085],[roots[i]+12,.05],[roots[i]+19,.03],[roots[i]+24,.016]] as const){
   const step=2*Math.PI*hz(note)/rate;for(let k=0;k<n;k++){const t=k/n;out[(start+k)%length]+=Math.sin(step*k)*force*Math.min(1,t*5)*Math.min(1,(1-t)*4)}
  }
 });
 let peak=0;for(const v of out)peak=Math.max(peak,Math.abs(v));for(let i=0;i<length;i++)out[i]*=.62/peak;
 return {samples:out,rate};
}
export class YearSound{
 private context?:AudioContext;
 get playing(){return !!this.context}
 /** 只能在手指点下去的时候第一次调用，浏览器才让出声 */
 start(){
  if(this.context){void this.context.resume();return}
  const Context=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Context)return;
  const context=new Context(),gain=context.createGain(),load=({samples,rate}:{samples:Float32Array;rate:number})=>{const b=context.createBuffer(1,samples.length,rate);b.getChannelData(0).set(samples);return b};
  gain.gain.setValueAtTime(0,context.currentTime);gain.gain.linearRampToValueAtTime(.38,context.currentTime+1.6);gain.connect(context.destination);
  const tune=context.createBufferSource();tune.buffer=load(yearTune());tune.loop=true;tune.connect(gain);tune.start();
  this.context=context;void context.resume();
 }
 pause(){void this.context?.suspend()}
 stop(){const c=this.context;this.context=undefined;if(c&&c.state!=='closed')void c.close().catch(()=>{})}
}
