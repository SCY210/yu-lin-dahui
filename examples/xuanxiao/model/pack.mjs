/** 只依赖 Node。把关节、曲面和顶点配色写入同一份自包含的 glTF 2.0 文件。 */
import {aureole} from './tidewheel.mjs';
import {animate} from './rig.mjs';
import {irisMap} from './painting.mjs';
import {vane} from './vane.mjs';
import {fibers} from './fiber.mjs';
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {round,min,max,sat} from './core.mjs';

export function pack(g,filename) {
 const buffers=[];
 let offset=0;
 const model={asset:{version:'2.0',generator:'沧海应龙 · 玄霄'},scene:0,scenes:[{nodes:[0]}],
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
 const maps={};
 for(const k of ['Mane','Coat','Tuft','Iris','Feather','WheelGlow']){
  if(!g.parts.has(k))continue;
  const data=k==='WheelGlow'?aureole():k==="Iris"?irisMap(g):k==="Feather"?vane():fibers(k),pad=(4-data.length%4)%4;
  const bufferView=model.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;
  const source=(model.images??=[]).push({name:k,bufferView,mimeType:'image/png'})-1;
  maps[k]=(model.textures??=[]).push({source})-1;
  buffers.push(data,Buffer.alloc(pad));offset+=data.length+pad;
 }
 if(maps.Tuft!==undefined)maps.Down=maps.Tuft;else if(g.parts.has("Down"))maps.Down=maps.Coat;
 const keys=g.bones.map(b=>b.name),inverse=[];
 for(const {name,parent,p} of g.bones){
  const pid=keys.indexOf(parent),base=pid<0?[0,0,0]:g.bones[pid].p;
  const id=model.nodes.push({name,translation:p.map((x,j)=>x-base[j])})-1;
  if(parent)(model.nodes[pid].children??=[]).push(id);
  inverse.push(1,0,0,0,0,1,0,0,0,0,1,0,-p[0],-p[1],-p[2],1);
 }
 model.skins.push({name:'玄霄',skeleton:0,joints:keys.map((_,i)=>i),inverseBindMatrices:attribute(new Float32Array(inverse),16)});
 const linear=v=>{const c=sat(v/255);return 16*round(4095*(c<.04045?c/12.92:((c+.055)/1.055)**2.4));};
 let count=0,triangles=0;
 // 每个图元都能使用 16 位索引，分割落在完整的曲面之间。
 function* pieces(g){
  for(const part of g.parts.values()){
   const end=part.links.length;
   if(end<65535){yield part;continue}
   let start=0,base=0,last=0,idx=0;
   for(const [to,at] of [...part.patches,[end,part.index.length]]){
    if(to-start>65534||to===end){
     const boundary=to-start>65534?last:to,stop=boundary===to?at:idx;
     const slice=(a,n=1)=>a?.slice(start*n,boundary*n);
     yield {kind:part.kind,pos:slice(part.pos,3),normal:slice(part.normal,3),colors:slice(part.colors,3),
       fiber:slice(part.fiber),index:part.index.slice(base,stop).map(x=>x-start),links:slice(part.links),ao:slice(part.ao)};
     start=boundary;base=stop;
     if(to===end&&boundary!==end)yield {kind:part.kind,pos:part.pos.slice(start*3),normal:part.normal.slice(start*3),colors:part.colors.slice(start*3),fiber:part.fiber.slice(start),index:part.index.slice(base).map(x=>x-start),links:part.links.slice(start),ao:part.ao?.slice(start)};
    }
    last=to;idx=at
   }
  }
 }
 const used=new Map();
 for(const {kind,pos,normal,colors,fiber,index,links,ao} of pieces(g)){
  const m=links.length,ids=new Uint8Array(m*4),weights=new Uint8Array(m*4);
  const rgba=new Uint16Array(m*4),uv=new Uint16Array(m*2);
  for(let i=0;i<m;i++){
   const row=links[i];
   let sum=0;
   for(let j=0;j<row.length;j++){
    const [bone,w]=row[j],k=keys.indexOf(bone);
    if(k<0||j>3)throw Error('关节未定义 '+bone);
    ids[i*4+j]=k;
    const value=j===row.length-1?255-sum:min(255-sum,round(255*sat(w)));
    weights[i*4+j]=value;if(value===0)ids[i*4+j]=0;sum+=value;
   }
   for(let j=0;j<3;j++)rgba[i*4+j]=linear(colors[i*3+j]*(1-(ao?.[i]??0)*(['Iris','Glow','Ink','Rune','WheelMetal','WheelBand','WheelGlow','WheelJade','WheelScroll','Bolt','Wind'].includes(kind)?0:kind==="Visage"?.227:['Feather','Mane','Tuft','Silk'].includes(kind)?.244:.371)));
   rgba[i*4+3]=65535;
   const [u,v]=Array.isArray(fiber[i])?fiber[i]:[Math.sin(pos[i*3]*8.21+pos[i*3+2]*7.43),.5+.5*Math.sin(pos[3*i+1]*5.05)];
   uv[2*i]=round(65535*sat(.5+.5*u));
   uv[2*i+1]=round(65535*sat(v));
  }
  const arr=x=>new Float32Array(x.map(v=>round(v*16384)/16384));
  const attr={POSITION:attribute(arr(pos),3,34962,false,true),NORMAL:attribute(arr(normal),3,34962),
   COLOR_0:attribute(rgba,4,34962,true),JOINTS_0:attribute(ids,4,34962),WEIGHTS_0:attribute(weights,4,34962,true)};

  if(kind in maps)attr.TEXCOORD_0=attribute(uv,2,34962,true);
  const material={name:kind,doubleSided:true,pbrMetallicRoughness:{
   metallicFactor:kind==='Gold'?.308:kind==='Plate'?.126:0,roughnessFactor:['Coat','Mane','Silk','Pad'].includes(kind)?.72:['Ink','Pore','Nose','Lid'].includes(kind)?.648:kind==='Plate'?.701:.366}};
  if(kind in maps){
   material.pbrMetallicRoughness.baseColorTexture={index:maps[kind]};
   material.pbrMetallicRoughness.roughnessFactor=.87;
  }
  if(kind==="Iris")material.pbrMetallicRoughness.roughnessFactor=.361;
  if(kind==='Tuft'||kind==='Down'){material.alphaMode='MASK';material.alphaCutoff=kind==="Tuft"?.38:.301}
  if(kind==='WheelBand'){material.alphaMode='BLEND';material.pbrMetallicRoughness.baseColorFactor=[1,1,1,.62]}
  if(kind==='WheelGlow'){material.alphaMode='BLEND';material.pbrMetallicRoughness.baseColorFactor=[1,1,1,.41]}
  if(kind==='GlassDrop'){material.alphaMode='BLEND';material.pbrMetallicRoughness.baseColorFactor=[1,1,1,.62]}
  if(kind==='Whisker'){material.alphaMode='BLEND';material.pbrMetallicRoughness.baseColorFactor=[1,1,1,.881]}
  if(kind==='Aura'||kind==='Wind'){
   material.alphaMode='BLEND';material.pbrMetallicRoughness.baseColorFactor=[1,1,1,kind==='Wind'?.393:.22];
  }
  if(['Glow','Rune','WheelMetal','WheelBand','WheelGlow','WheelJade','WheelScroll','Bolt','Wind','Aura','Whisker','Iris','BubbleLight'].includes(kind)){material.extensions={KHR_materials_unlit:{}};model.extensionsUsed=['KHR_materials_unlit'];}
  if(m>65534||index.some(x=>x<0||x>=m))throw Error('分片超出索引范围');
  const indices=attribute(new Uint16Array(index),1,34963);
  const primitive={attributes:attr,indices,material:model.materials.push(material)-1};
  const n=used.get(kind)||0;used.set(kind,n+1);
  const name=kind+'_'+g.stage+(n?'_'+n:'');
  const mesh=model.meshes.push({name,primitives:[primitive]})-1;
  model.scenes[0].nodes.push(model.nodes.push({name,mesh,skin:0})-1);
  count+=m;triangles+=index.length/3;
 }
 animate(g,model,attribute);
 model.buffers.push({byteLength:offset});
 const json=Buffer.from(JSON.stringify(model));
 const source=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
 function ints(...items){const bytes=Buffer.alloc(items.length*4);items.forEach((v,i)=>bytes.writeUInt32LE(v,4*i));return bytes;}
 const asset=Buffer.concat([ints(0x46546c67,2,28+source.length+offset,source.length,0x4e4f534a),
  source,ints(offset,0x004e4942),...buffers]);
 const gzip=gzipSync(asset,{level:process.argv.includes('--fast')?1:9});
 writeFileSync(filename,asset);if(process.argv.includes('--gzip'))writeFileSync(filename+'.gz',gzip);
 console.log(g.stage,keys.length,'关节',count,'顶点',triangles,'三角面',gzip.length,'压缩字节');
}
