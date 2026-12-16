import {Hou} from './core.mjs';
import {physique} from './body.mjs';
import {face} from './portrait.mjs';
import {mantle} from './mane.mjs';
import {occlusion} from './occlusion.mjs';
import {diadem} from './diadem.mjs';
import {regalia} from './regalia.mjs';
import {storm} from './storm.mjs';
import {pelt} from './fur.mjs';
import {pack} from './pack.mjs';
const a=process.argv.slice(2);
for(const stage of ['baby','adult','ascend']){
 if(a[0]&&a[0]!=='all'&&a[0]!==stage)continue;
 const g=new Hou(stage,a.includes('--lite'));
 physique(g);face(g);mantle(g);regalia(g);diadem(g);storm(g);pelt(g);
 g.normals();
 if(!a.includes('--fast'))occlusion(g,a.includes('--final')?84:22);
 pack(g,stage+(g.lite?'-lite':'')+'.glb')
}
