/** 只依赖 Node。把关节、曲面和顶点配色写入同一份自包含的 glTF 2.0 文件。 */
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {Shape,round,max,min,sat} from './geometry.mjs';
import {shapeOf,body,water} from './body.mjs';
import {face,bow} from './face.mjs';
import {occlusion} from './occlusion.mjs';

export function make(stage) {
 const g=new Shape(),form=shapeOf(stage);
 g.stage=stage;
 body(g,form);
 const head=face(g,form);
 bow(g,form,head);
 water(g,form);
 g.normals();
 occlusion(g);
 return g;
}

export function pack(g,filename) {
 const buffers=[];
 let offset=0;
 const model={asset:{version:'2.0',generator:'潮铃水豚 · 抱心'},scene:0,scenes:[{nodes:[0]}],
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
 model.skins.push({name:'潮铃',skeleton:0,joints:keys.map((_,i)=>i),inverseBindMatrices:attribute(new Float32Array(inverse),16)});
 const linear=v=>{const c=sat(v/255);return round(255*(c<.04045?c/12.92:((c+.055)/1.055)**2.4));};
 let count=0,triangles=0;
 for(const {kind,pos,normal,colors,fiber,index,links,ao} of g.parts.values()){
  const m=links.length,ids=new Uint8Array(m*4),weights=new Uint8Array(m*4);
  const rgba=new Uint8Array(m*4),uv=new Uint16Array(m*2);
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
   rgba[i*4+3]=255;
   uv[2*i]=round(65535*sat(fiber[i]/1.25));
   // 后腿在坐姿时收在肚皮下面，起身后不能保留被遮住的深色投影。
   const moving=row[0][0].startsWith('haunch_');
   uv[2*i+1]=round(255*sat(moving?.021:ao?.[i]??0))*257;
  }
  const arr=x=>new Float32Array(x.map(v=>round(v*16384)/16384));
  const attr={POSITION:attribute(arr(pos),3,34962,false,true),NORMAL:attribute(arr(normal),3,34962),
   COLOR_0:attribute(rgba,4,34962,true),JOINTS_0:attribute(ids,4,34962),WEIGHTS_0:attribute(weights,4,34962,true)};
  if(kind==='Velvet')attr.TEXCOORD_0=attribute(uv,2,34962,true);
  const material={name:kind,pbrMetallicRoughness:{metallicFactor:kind==='Bell'?.23:0,
   roughnessFactor:kind==='Velvet'?.91:.246}};
  if(kind==='Water'){material.alphaMode='BLEND';material.pbrMetallicRoughness.baseColorFactor=[1,1,1,.62];}
  const indices=attribute(m>65534?new Uint32Array(index):new Uint16Array(index),1,34963);
  const primitive={attributes:attr,indices,material:model.materials.push(material)-1};
  const name={Velvet:'绒面',Glaze:'眼眸',Bell:'铃铛',Water:'水纹'}[kind];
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
 console.log(g.stage,keys.length,'关节',count,'顶点',triangles,'三角面',gzip.length,'压缩字节');
}
