import {png} from './fiber.mjs';
let stored;
export function vane(){
 if(stored)return stored;
 const w=256,h=512,pixels=Buffer.alloc(w*h*4);
 const {sin,cos,abs,round,exp,max,min}=Math;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const t=(j+.5)/h,x=abs(2*(i+.5)/w-1),k=4*(i+j*w);
  const a=307*t-39*x-4.9*x*x+sin(t*12)+.45*sin(219*t-26*x);
  const barbs=(.42*sin(a)+.21*cos(1.47*a)+.28*sin(a*2.412))*(13+7*x);
  const wave=exp(-((x/.051)**2))*28;
  const shade=236-16*x*x+barbs+wave-11*exp(-(((x-.101)/.063)**2))-10*cos(38*t-6*x)*x;
  for(let n=0;n<3;n++)pixels[k+n]=min(255,max(0,round(shade+n*3)));
  pixels[k+3]=255
 }
 return stored=png(w,h,pixels)
}
