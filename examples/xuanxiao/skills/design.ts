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
 const tracked=me.f.stage==='ascend'&&foe.f.kind==='xuanxiao'&&foe.f.stage==='ascend'&&state(foe).locks<tide.gate;
 if(tracked&&x.cash&&x.n)state(foe).count=(state(foe).count||0)+x.n;
 if(tracked&&x.cash&&x.n&&state(foe).count>=2){
  state(foe).locks++;earn(foe,tide.refund);shift(p,id);
  const absorbed=Math.max(0,Math.min(foe.f.max-foe.hp,Math.round(foe.f.max*tide.oathHeal)));
  foe.hp+=absorbed;
  hits.push({damage:0,immune:true});step.note='断堤之誓 · 累计六印，本击被封，玄霄获得'+tide.refund+'枚潮珠，回气 '+absorbed;return
 }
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
 if(style==='early'&&(p.w||p.r)&&(ultimate||basic))return ultimate||basic;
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

// 沧海应龙。本地预设不会改变旧灵宠在其他对局的规则。
export const water=[
 {id:'yTap',name:'点水',cd:0,p:1,effect:'普攻命中积一珠。已有三珠时改为耗三珠，伤害提高至 ×1.32'},
 {id:'yRain',name:'沧溟引',cd:3,p:1.24,effect:'水系。出招积三珠'},
 {id:'yWing',name:'回澜翼',cd:3,p:1.42,effect:'风系。消耗两珠，回复气血并护住下一段直击'},
 {id:'ySea',name:'天河倒悬',cd:4,p:1.4,effect:'水系。收回全部潮珠，每枚增加 0.12 倍率'}
];
export const tide={lean:{atk:1,def:1.05,spd:1.01,hp:1.035},factor:[.83,.726,1.301],vital:1.18,oathHeal:.20,heal:.10,guard:.38,per:.12,pierce:.33,gate:1,refund:4,ward:.23,wardArt:.615};
export function state(p){return p.yt??(p.yt={n:0,veil:false,locks:0,absorbed:0})}
export function earn(p,n){const q=state(p);q.n=Math.min(8,q.n+n)}
export function catchArt(me,foe,id,hits,step){
 if(me.f.kind!=='zhencang'||me.f.stage!=='ascend'||foe.f.kind!=='xuanxiao'||foe.f.stage!=='ascend'||!['pojun','wanjian','shenlei'].includes(id)||state(foe).locks>=tide.gate)return false;
 state(foe).locks++;earn(foe,tide.refund);
 const n=Math.max(0,Math.min(foe.f.max-foe.hp,Math.round(foe.f.max*tide.oathHeal)));foe.hp+=n;
 hits.push({damage:0,immune:true});step.note='断堤之誓 · 进攻秘术被封，玄霄获得'+tide.refund+'枚潮珠，回气 '+n;return true;
}
export function oceanWard(foe,art){
 const q=state(foe);
 if(foe.f.stage==='ascend')earn(foe,1);
 let w=0;
 if(q.veil){q.veil=false;w=tide.guard}
 if(foe.f.stage==='ascend'&&q.absorbed<2){q.absorbed++;w=Math.max(w,art?tide.wardArt:tide.ward)}
 return w
}
export function yCast(me,foe,id,lvMult,hits,strike,step){
 const p=state(me),n=p.n;
 let base=water.find(x=>x.id===id).p;
 if(id==='yTap'&&n>=3)base+=.32;
 if(id==='ySea'){base+=n*tide.per;p.n=0}
 const h=strike(base*lvMult,{xsPierce:id==='ySea'&&n===8?tide.pierce:0});hits.push(h);
 if(id==='yTap'&&h.damage>0){
   if(n>=3){p.n-=3}else earn(me,1)
  }
 if(id==='yRain')earn(me,3);
 let effect='';
 if(id==='yWing'&&n>=2){
  p.n-=2;p.veil=true;
  const amount=Math.max(0,Math.min(me.f.max-me.hp,Math.round(me.f.max*tide.heal)));
  if(amount){me.hp+=amount;step.heal=amount}
  effect='回澜护体 · '
 }
 step.note=effect+(id==='ySea'?'收'+n+'珠'+(n===8?' · 满潮破防':''):'潮珠 '+p.n+'/8');
}
export function yChoose(me,foe,ready){
 const p=state(me),find=id=>ready.find(m=>m.id===id),wing=find('yWing'),rain=find('yRain'),sea=find('ySea'),tap=find('yTap');
 const pct=me.hp/me.f.max;
 if(foe.clear&&tap)return tap;
 if(wing&&p.n>=2&&pct<.53)return wing;
 if(sea&&(p.n>=7||foe.hp<foe.f.max*.27||pct<.29))return sea;
 if(rain&&p.n<7)return rain;
 if(wing&&p.n>=2&&pct<.86)return wing;
 if(sea&&p.n>=4)return sea;
 return ready.find(m=>!water.some(x=>x.id===m.id))||rain||tap||wing||sea||ready[0]
}
