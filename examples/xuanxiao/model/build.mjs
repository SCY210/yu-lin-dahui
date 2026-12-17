import {filigree} from './filigree.mjs';
import {adorn} from './adorn.mjs';
import {Ying} from './core.mjs';
import {frameBody,ridge} from './spine.mjs';
import {face} from './face.mjs';
import {limbs} from './limbs.mjs';
import {wings} from './flight.mjs';
import {crest,halo} from './crest.mjs';
import {occlusion} from './occlusion.mjs';
import {pack} from './pack.mjs';
const a=process.argv.slice(2);
for(const stage of ['baby','adult','ascend']){
 if(a[0]&&a[0]!=='all'&&a[0]!==stage)continue;
 const g=new Ying(stage,a.includes('--lite'));
 frameBody(g);limbs(g);face(g);wings(g);ridge(g);crest(g);halo(g);adorn(g);filigree(g);
 g.normals();
 if(!a.includes('--fast'))occlusion(g,a.includes('--final')?72:22);
 pack(g,stage+(g.lite?'-lite':'')+'.glb')
}
