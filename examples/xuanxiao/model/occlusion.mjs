/** 短程环境遮蔽烘焙。按球面等面积取样，只保留附近曲面的遮挡，避免远处的肢体在走动时留下投影。 */
import {min,max,sqrt,cos,sin,abs,round,sat} from './geometry.mjs';

export function occlusion(shape,rays=82) {
 const N=752, span=8.94, scale=(N-6)/span;
 const parts=[...shape.parts.values()].filter(g=>!['Bolt','Rune','WheelGlow','WheelBand','WheelMetal','WheelJade','WheelScroll','Wind','Glow'].includes(g.kind));
 const count=parts.reduce((n,g)=>n+g.pos.length,0)/3;
 const positions=new Float32Array(count*3),normals=new Float32Array(count*3),faces=[];
 const xx=new Float32Array(count),yy=xx.slice(),zz=xx.slice(),sum=xx.slice(),total=xx.slice();
 const shadow=new Float32Array(N*N);
 let start=0;
 for(const g of parts){
  positions.set(g.pos,start*3);normals.set(g.normal,start*3);
  for(const i of g.index)faces.push(i+start);
  start+=g.links.length;
 }
 const triangles=new Uint32Array(faces);
 function draw(i,j,k){
  const x=xx[i],y=yy[i],z=zz[i],x1=xx[j],x2=xx[k],y1=yy[j],y2=yy[k];
  const left=Math.ceil(min(x,x1,x2)),right=Math.floor(max(x,x1,x2));
  if(left>right)return;
  const bottom=Math.ceil(min(y,y1,y2)),top=Math.floor(max(y,y1,y2));
  if(bottom>top)return;
  const a=x1-x,b=y1-y,c=x2-x,d=y2-y,det=a*d-b*c;
  if(abs(det)<1e-8)return;
  const inv=1/det,z1=zz[j]-z,z2=zz[k]-z;
  for(let v=bottom;v<=top;v++){
   const h=(v-y)*c,q=(v-y)*a;
   for(let u=left;u<=right;u++){
    const t=((u-x)*d-h)*inv,r=(q-(u-x)*b)*inv;
    if(t<0||r<0||t+r>1)continue;
    const id=v*N+u;
    shadow[id]=max(shadow[id],z+t*z1+r*z2);
   }
  }
 }
 for(let s=0;s<rays;s++){
  const y=(s+.5)/rays*2-1,w=sqrt(1-y*y),a=2.39996323*s;
  const sa=sin(a),ca=cos(a),x=w*sa,z=w*ca;
  for(let i=0;i<count;i++){
   const px=positions[3*i],py=positions[3*i+1]-1.5,pz=positions[3*i+2];
   xx[i]=(ca*px-sa*pz)*scale+N/2;
   yy[i]=(w*py-y*(sa*px+ca*pz))*scale+N/2;
   zz[i]=px*x+py*y+pz*z;
  }
  shadow.fill(-99);
  for(let i=0;i<triangles.length;i+=3)draw(triangles[i],triangles[i+1],triangles[i+2]);
  for(let i=0;i<count;i++){
   const dot=normals[3*i]*x+normals[3*i+1]*y+normals[3*i+2]*z;
   if(dot<=0)continue;
   const gap=shadow[round(yy[i])*N+round(xx[i])]-zz[i];
   const gain=dot*(1+.58*y);
   if(gap>.003+.004/max(.12,dot))sum[i]+=gain*(.56+.44/(1+gap*5));
   total[i]+=gain;
  }
 }
 start=0;
 for(const g of parts){
  const n=g.links.length,indices=g.index;
  const values=new Float32Array(n),sums=values.slice(),weights=values.slice();
  for(let i=0;i<n;i++)values[i]=sat(sum[start+i]/(total[start+i]||1));
  for(let k=0;k<4;k++){
   sums.fill(0);weights.fill(0);
   for(let j=0;j<indices.length;j+=3){
    const a=indices[j],b=indices[j+1],c=indices[j+2];
    sums[a]+=values[b]+values[c];sums[b]+=values[a]+values[c];sums[c]+=values[a]+values[b];
    weights[a]+=2;weights[b]+=2;weights[c]+=2;
   }
   for(let i=0;i<n;i++)values[i]=.38*values[i]+.62*sums[i]/(weights[i]||1);
  }
  g.ao=values;start+=n;
 }
}
