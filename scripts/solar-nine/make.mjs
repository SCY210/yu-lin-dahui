/** 在仓库根执行 node scripts/solar-nine/make.mjs [设计稿目录] [jinwu|jiuying] [baby|adult|ascend]
 * 不传设计稿时使用造型脚本中的固有色。原画仅参与离线取色，模型与运行时不读图。 */
import {existsSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import sharp from 'sharp';
import {occlusion} from '../chaoling-plush/occlusion.mjs';
import {max,min,ease,lerp,abs} from './loom.mjs';
import {pack} from './pack.mjs';
import {crow} from './crow.mjs';
import {dragon} from './dragon.mjs';
const [folder,kind,stage]=process.argv.slice(2);
const fast=process.argv.includes('--fast');
async function tone(g){
 const index=(g.stage==='ascend'?0:2)+(g.kind==='jinwu'?1:2);
 const file=folder&&existsSync(folder)&&readdirSync(folder).find(f=>f.startsWith('0'+index+'-')&&f.endsWith('.png'));
 const image=file?await sharp(resolve(folder,file)).removeAlpha().raw().toBuffer({resolveWithObject:true}):null;
 if(!fast)occlusion(g,58);
 const {cx,floor,size}=g.spec;
 for(const {kind,pos,normal,colors,ao} of g.parts.values()){
  if(!['Silk','Down','Scale','Armor'].includes(kind))continue;
  for(let i=0;i<pos.length;i+=3){
   const x=Math.round(cx+pos[i]*size/3),y=Math.round(floor-pos[i+1]*size/3);
   const v=normal[i+2];
   const shadow=ao?.[i/3]??.11;
   const dark=1-.509*shadow;
   const front=ease(-.03,.473,v);
   const sample=image&&x>=0&&y>=0&&x<image.info.width&&y<image.info.height;
   const at=sample?(y*image.info.width+x)*3:0;
   let delta=0;
   if(sample)for(let k=0;k<3;k++)delta+=abs(image.data[at+k]-colors[i+k]*dark);
   const amt=sample?(kind==='Down'?.212:kind==='Armor'?.46:.541)*front*ease(224,53,delta):0;
   for(let j=0;j<3;j++){
    const c=colors[i+j]*dark;
    colors[i+j]=max(0,min(255,lerp(c,sample?image.data[at+j]:c,amt)));
   }
  }
 }
}
for(const [id,make] of [['jinwu',crow],['jiuying',dragon]]){
 if(kind&&kind!=='all'&&kind!==id)continue;
 for(const name of ['baby','adult','ascend']){
  if(stage&&stage!=='all'&&stage!==name)continue;
  const targets=process.argv.includes('--both')?[1,.49]:[process.argv.includes('--lite')?.49:1];
  for(const detail of targets){
   const g=make(name,detail);
   await tone(g);
   pack(g,'public/lingchong/models/'+id+'-'+name+'-regalia1'+(detail<1?'-lite':'')+'.glb');
  }
 }
}
