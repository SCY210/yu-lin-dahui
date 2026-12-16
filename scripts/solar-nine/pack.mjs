import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {round,min,max,sat} from './loom.mjs';

export function pack(g,filename) {
 const buffers=[];
 let offset=0;
 const model={asset:{version:'2.0',generator:'凶水双灵 · 曲面与蒙皮'},scene:0,scenes:[{nodes:[0]}],
  nodes:[],meshes:[],materials:[],skins:[],accessors:[],bufferViews:[],buffers:[]};
 function attribute(array,n,target,normalized=false,extents=false) {
  const size=array.byteLength,pad=(4-size%4)%4;
  const type=array instanceof Float32Array?5126:array instanceof Uint32Array?5125:array instanceof Uint16Array?5123:5121;
  const view={buffer:0,byteOffset:offset,byteLength:size};
  if(target)view.target=target;
  const a={componentType:type,type:n===1?'SCALAR':n===16?'MAT4':'VEC'+n,count:array.length/n,
   bufferView:model.bufferViews.push(view)-1};
  if(!array.every(Number.isFinite)||!Number.isInteger(a.count)||!a.count)throw Error('模型属性不完整');
  if(normalized)a.normalized=true;
  if(extents){
   a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);
   for(const [i,v] of array.entries()){a.min[i%n]=min(v,a.min[i%n]);a.max[i%n]=max(v,a.max[i%n]);}
  }
  buffers.push(Buffer.from(array.buffer,array.byteOffset,size),Buffer.alloc(pad));
  offset+=size+pad;
  return model.accessors.push(a)-1;
 }
 const keys=g.bones.map(b=>b.name),inverse=[];
 for(const {name,parent,p} of g.bones){
  const pid=keys.indexOf(parent),base=pid<0?[0,0,0]:g.bones[pid].p;
  const id=model.nodes.push({name,translation:p.map((x,j)=>x-base[j])})-1;
  if(parent)(model.nodes[pid].children??=[]).push(id);
  inverse.push(1,0,0,0,0,1,0,0,0,0,1,0,-p[0],-p[1],-p[2],1);
 }
 model.skins.push({name:g.kind,skeleton:0,joints:keys.map((_,i)=>i),inverseBindMatrices:attribute(new Float32Array(inverse),16)});
 const linear=v=>{const c=sat(v/255);return 16*round(4095*(c<.04045?c/12.92:((c+.055)/1.055)**2.4));};
 let count=0,triangles=0;
 for(const {kind,pos,normal,colors,fiber,index,links} of g.parts.values()){
  const m=links.length,ids=new Uint8Array(m*4),weights=new Uint8Array(m*4);
  const rgba=new Uint16Array(m*4),uv=new Uint16Array(m*2),coat=kind==='Armor'?new Uint16Array(m*2):null;
  for(let i=0;i<m;i++){
   const row=links[i];
   let sum=0;
   for(let j=0;j<row.length;j++){
    const [bone,w]=row[j],k=keys.indexOf(bone);
    if(k<0||j>3)throw Error('关节未定义 '+bone);
    ids[i*4+j]=k;
    const value=j===row.length-1?255-sum:round(255*sat(w));
    weights[i*4+j]=value;sum+=value;
   }
   for(let j=0;j<3;j++)rgba[i*4+j]=linear(colors[i*3+j]);
   rgba[4*i+3]=65535;
   const [x,t]=Array.isArray(fiber[i])?fiber[i]:[0,0];
   uv[2*i]=round(sat(.5+x*.5)*65535);uv[2*i+1]=round(sat(t)*65535);
   if(coat){coat[2*i]=round(sat(fiber[i][2])*65535);coat[2*i+1]=round(sat(fiber[i][3])*65535);}
  }
  const arr=x=>new Float32Array(x.map(v=>round(v*16384)/16384));
  const attr={POSITION:attribute(arr(pos),3,34962,false,true),NORMAL:attribute(arr(normal),3,34962),
   COLOR_0:attribute(rgba,4,34962,true),JOINTS_0:attribute(ids,4,34962),WEIGHTS_0:attribute(weights,4,34962,true)};
  if(['Silk','Scale','Down','Seal','Armor'].includes(kind))attr.TEXCOORD_0=attribute(uv,2,34962,true);
  if(coat)attr.TEXCOORD_1=attribute(coat,2,34962,true);
  const material={name:kind,pbrMetallicRoughness:{metallicFactor:kind==='Gold'?.52:kind==='Gem'?.18:0,
   roughnessFactor:kind==='Silk'?.76:kind==='Scale'||kind==='Armor'?.6:kind==='Down'?.82:.265}};
  if(['Shine','Ember'].includes(kind)){material.extensions={KHR_materials_unlit:{}};model.extensionsUsed=['KHR_materials_unlit'];}
  const indices=attribute(m>65534?new Uint32Array(index):new Uint16Array(index),1,34963);
  const primitive={attributes:attr,indices,material:model.materials.push(material)-1};
  const name=kind+'_'+g.kind;
  const mesh=model.meshes.push({name,primitives:[primitive]})-1;
  model.scenes[0].nodes.push(model.nodes.push({name,mesh,skin:0})-1);
  count+=m;triangles+=index.length/3;
 }
 model.buffers.push({byteLength:offset});
 const json=Buffer.from(JSON.stringify(model));
 const source=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
 function ints(...items){const bytes=Buffer.alloc(items.length*4);items.forEach((v,i)=>bytes.writeUInt32LE(v,4*i));return bytes;}
 const asset=Buffer.concat([ints(0x46546c67,2,28+source.length+offset,source.length,0x4e4f534a),
  source,ints(offset,0x004e4942),...buffers]);
 const gzip=gzipSync(asset,{level:9});
 writeFileSync(filename,asset);writeFileSync(filename+'.gz',gzip);
 console.log(g.kind,g.stage,keys.length,'关节',count,'顶点',triangles,'三角面',gzip.length,'压缩字节');
}
