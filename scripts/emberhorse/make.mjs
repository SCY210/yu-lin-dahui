/** 在仓库根执行 node scripts/emberhorse/make.mjs。仅在开发期生成六个带蒙皮的文件。 */
import {Steed} from './form.mjs';
import {physique} from './body.mjs';
import {face} from './face.mjs';
import {hair} from './silk.mjs';
import {regalia} from './regalia.mjs';
import {occlusion} from '../chaoling-plush/occlusion.mjs';
import {pack} from './pack.mjs';
const args=process.argv.slice(2);
for(const stage of ['baby','adult','ascend']){
 if(args[0]&&args[0]!=='all'&&args[0]!==stage)continue;
 for(const compact of [false,true]){
  if((compact&&args.includes('--high'))||(!compact&&args.includes('--lite')))continue;
  const g=new Steed(stage,compact);
  physique(g);face(g);hair(g);regalia(g);
  g.normals();
  if(!args.includes('--fast'))occlusion(g,64);
  pack(g,'public/lingchong/models/emberhorse-'+stage+'-fire1'+(compact?'-lite':'')+'.glb');
 }
}
