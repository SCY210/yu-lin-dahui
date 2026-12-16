// 风雷犼草案，独立于正式版，只用于本地试招和对局测试。
export const kit=[
 {id:'zClaw',name:'叩云爪',cd:0,p:1,effect:'普通攻击，收印'},
 {id:'zWind',name:'长风入律',cd:3,p:1.25,effect:'点亮三枚风印'},
 {id:'zBolt',name:'天鼓鸣霆',cd:3,p:1.4,effect:'点亮三枚雷印'},
 {id:'zOrder',name:'风雷敕令',cd:4,p:1.60,effect:'收印'}
];
export const config={vital:1.25,ward:.25,wardArt:.60,charges:3,factor:[.83,.99,1.65],lean:{atk:1,def:.98,hp:1,spd:1.03},extra:.20,drain:.25,cap:.10,pierce:.40};
export function getOrder(p,id){
 const n=(p.w?1:0)+(p.r?1:0),cash=id==='zClaw'||id==='zOrder';
 const tone=cash&&n?p.last:null;
 const move=kit.find(m=>m.id===id);
 return {tone,n,amount:move.p+(cash?n*config.extra:0),element:id==='zClaw'?null:id==='zWind'?'风':id==='zBolt'?'雷':tone||'雷',cash}
}
export function shift(p,id){
 if(id==='zBolt'){p.r=true;p.last='雷'}
 if(id==='zWind'){p.w=true;p.last='风'}
 if(id==='zOrder'||id==='zClaw'){p.w=p.r=false;p.last=null}
}
export function zCast(me,foe,id,lvMult,hits,strike,step){
 const p=me.zt??(me.zt={});
 const x=getOrder(p,id),hp0=foe.hp;
 const h=strike(x.amount*lvMult,{xsPierce:x.tone==='雷'?config.pierce:0});
 hits.push(h);
 shift(p,id);
 step.note=!x.cash?(p.last+'印 · '+((p.w?3:0)+(p.r?3:0))+'/6'):x.n?x.tone+'令 · 收'+3*x.n+'印':'空印';
 if(x.tone==='风'&&me.hp>0){
  const n=Math.min(Math.max(0,Math.round((hp0-foe.hp)*config.drain)),Math.floor(me.f.max*config.cap),me.f.max-me.hp);
  if(n>0){me.hp+=n;step.heal=n}
 }
}
export function zChoose(me,foe,ready,steps){
 const p=me.zt||{},find=id=>ready.find(m=>m.id===id);
 const w=find('zWind'),r=find('zBolt'),ultimate=find('zOrder'),basic=find('zClaw');
 const style=me.f.style||'smart';
 if(foe.clear&&basic&&!(p.w||p.r))return basic;
 if(style==='rush'&&ultimate)return ultimate;
 if(p.w&&p.r&&(ultimate||basic))return ultimate||basic;
 if(w&&r){
  const advantage=steps('风')-steps('雷');
  const windEnd=style==='wind'||style==='smart'&&(advantage>0||advantage===0&&me.hp/me.f.max<.72);
  return windEnd?r:w;
 }
 if(w&&!p.w)return w;
 if(r&&!p.r)return r;
 if(p.w||p.r)return ultimate||basic||ready[0];
 return ready.find(m=>m.id!=='zClaw'&&m.id!=='zOrder')||basic||ultimate||ready[0]
}
