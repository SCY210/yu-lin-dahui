import type {YearReport} from '../lib/domain/year-report';
import {photoUrl} from '../lib/photo-url';
import {count,pairText} from './year-report-text';

/** 年度总结的分享图（docs/YEAR_REPORT.md）：在手机上现画，不上传 */
const W=1080,H=1800;
const load=(src:string)=>new Promise<HTMLImageElement>((done,fail)=>{const i=new Image();i.decoding='async';i.onload=()=>done(i);i.onerror=()=>fail(new Error('图片没有读到'));i.src=src});
export async function drawYearPoster(r:YearReport,me:{name:string;avatarId?:string}|undefined,name:(id:string)=>string){
 const [sky,shuttle,face]=await Promise.all([load('/year/sky3.webp'),load('/year/shuttle.webp'),load(me?.avatarId?photoUrl(me.avatarId,'avatar'):'/default-avatar.svg').catch(()=>load('/default-avatar.svg')),document.fonts.load('900 100px "Yulin Year"',r.word.char+'0123456789').catch(()=>[])]);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const g=canvas.getContext('2d')!;
 const serif='"Yulin Year","Songti SC","Noto Serif SC",serif',sans='"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",sans-serif',cream='#fdf3df',soft='rgba(253,243,223,.8)',gold='#f0c98a';
 g.drawImage(sky,0,120,900,1500,0,0,W,H);
 const shade=g.createLinearGradient(0,0,0,H);shade.addColorStop(0,'rgba(9,18,30,.62)');shade.addColorStop(.5,'rgba(9,18,30,.5)');shade.addColorStop(1,'rgba(9,16,26,.90)');g.fillStyle=shade;g.fillRect(0,0,W,H);
 const text=(s:string,x:number,y:number,size:number,{font=sans,weight=500,color=cream,align='left' as CanvasTextAlign,max=W}={})=>{g.font=`${weight} ${size}px ${font}`;g.fillStyle=color;g.textAlign=align;g.textBaseline='alphabetic';
  // 名字太长就缩字号，不裁字
  const wide=g.measureText(s).width;if(wide>max)g.font=`${weight} ${Math.floor(size*max/wide)}px ${font}`;g.fillText(s,x,y)};
 g.drawImage(shuttle,800,72,208,250);
 text('羽林大会',72,118,38,{color:soft});text(r.year+' 年度总结',72,196,64,{font:serif,weight:900});
 const frame=()=>{const [x,y,n,c]=[72,260,112,24];g.beginPath();g.moveTo(x+c,y);g.arcTo(x+n,y,x+n,y+n,c);g.arcTo(x+n,y+n,x,y+n,c);g.arcTo(x,y+n,x,y,c);g.arcTo(x,y,x+n,y,c);g.closePath()};
 g.save();frame();g.clip();g.drawImage(face,72,260,112,112);g.restore();g.strokeStyle='rgba(253,243,223,.85)';g.lineWidth=4;frame();g.stroke();
 text(name(r.playerId),210,332,50,{weight:700,max:620});
 // 年度字
 text(r.word.char,W/2,770,300,{font:serif,weight:900,align:'center',color:gold});
 text(r.word.why,W/2,886,40,{align:'center',max:W-140});
 const stats:[string,string][]=r.games?[[count(r.games),'局'],[count(r.wins),'胜'],[String(r.days.length),'天'],...(r.streak?[[String(r.streak.length),'最长连胜'] as [string,string]]:[])]:[];
 stats.forEach(([n,label],i)=>{const x=W*(i+.5)/stats.length;text(n,x,1130,76,{font:serif,weight:900,color:gold,align:'center'});text(label,x,1180,32,{color:soft,align:'center'})});
 const rows=([['最佳搭档',r.best,'搭'],['最坑搭档',r.worst,'搭'],['克星',r.nemesis,'交手'],['手下败将',r.prey,'交手']] as const).filter(([,p])=>p);
 rows.forEach(([label,p,verb],i)=>{const y=1322+i*100;g.fillStyle='rgba(253,243,223,.20)';g.fillRect(72,y-62,W-144,2);text(label,72,y,36,{color:soft});text(name(p!.playerId),262,y,44,{weight:700,max:390});text(pairText(p!,verb),W-72,y,34,{color:soft,align:'right',max:330})});
  const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',.9)),url=canvas.toDataURL('image/jpeg',.9);canvas.width=canvas.height=0;
 if(!blob)throw new Error('图没有画出来');
 return {url,file:new File([blob],`羽林大会-${r.year}年度总结.jpg`,{type:'image/jpeg'})};
}
