/* 演武场山海试用。所有形状由曲线放样，角、面罩、羽扇与尾绫各自随骨架运动。 */
(function(scope){
'use strict';
const {sin,cos,PI,pow,abs,min,max}=Math,turn=PI*2;
const compactPage=typeof document!=='undefined'&&document.currentScript?.dataset.compact==='true';
const pearl=[0x977867,0xe9c999,0xfff0ce,0xfff8e6],amber=[0xed5015,0xffcc48,0xf5a523,0x701916],
 jade=[0x07343c,0x096657,0x46aa8f,0xc0e8bc],blue=[0x142946,0x1d8396,0x74e1d6,0xe2efd8],
 blood=[0x390e21,0x931c22,0xe74014,0xffae33,0xffe6a8],smoke=[0x110e21,0x252031,0x45496a,0x9799a9],
 ivory=[0x79625b,0xd1b279,0xffe5b3,0xfff8e5],copper=[0x572618,0xa65a28,0xffbd60,0xe59545],
 sun=[0x91331b,0xe79424,0xffdb7a,0xffefd2],ebony=[0x0e0b19,0x252335,0x555169,0x847889],
 mint=[0x0e292c,0x22585a,0x419c92,0xb7d4be];
const breed={
 qinglong:{skin:[0x0b3847,0x135e68,0x239584,0x6ab499],mane:[0x083041,0x14505a,0x479c89,0xe8edce],beard:pearl},
 zhulong:{skin:[0x27142f,0x48152a,0x941b22,0xd7461a],mane:[0x1a1025,0x521023,0xd72b19,0xffb33e],beard:copper},
 zhuque:{skin:blood,mane:sun,beard:ivory},
 qiongqi:{skin:[0x0c1026,0x141b39,0x2a3050,0x45496a],mane:smoke,beard:[0x423045,0xaaabbf,0xe3e6e5,0xf9f1e2]},
 taowu:{skin:[0x28111d,0x521c21,0x823333,0xb06238],mane:[0x31121e,0x6a2a27,0xd97531,0xf7b064],beard:copper},
 taotie:{skin:[0x12212a,0x1f4241,0x497169,0x919074],mane:mint,beard:ivory},
 xiezhi:{skin:[0x6a7287,0xa4b2c4,0xe2e1d7,0xfffaeb],mane:ebony,beard:pearl},
 pixiu:{skin:[0x813518,0xbd6223,0xf4af4a,0xffda8b],mane:[0x421521,0xa53a12,0xe48222,0xffcd6e],beard:ivory}
};
function build(K,id,stage,compact=compactPage){
 const T=K.THREE,A=scope.LingShanhai.atelier(T,stage,!!compact);
 const {V,group,tube,loft,wire,loop,dot,patch,body,g,gold,ink,white,baby,high,profile}=A;
 const {skin,mane,beard}=breed[id],choose=(a,b,c)=>baby?a:high?c:b;
 const serpent=id==='qinglong'||id==='zhulong',bird=id==='zhuque',ox=id==='taotie',
   boar=id==='taowu',lion=id==='pixiu',cat=id==='qiongqi',deer=id==='xiezhi';
 const frame=group(body),neck=group(frame),head=group(neck),jaw=group(head,0,-.09,.24),
   top=group(head),mouth=group(head),crest=group(head),tail=group(frame),hand=group(body);
 const eyes=[],wings=[],bones=[],fans=[],accessories=[],waves=[],gestures=[];
 head.userData.part='head';tail.userData.part='tail';
 const leftRight=[-1,1];
 function mirror(parent,s,x=0,y=0,z=0){
  const o=group(parent,x*s,y,z);o.scale.x=s;return still(o);
 }
 function wing(parent,s,x,y,z){
  const ctrl=group(parent,x*s,y,z);
  ctrl.userData.s=s;wings.push(ctrl);
  const local=mirror(parent,s,x,y,z);
  local.userData.staticFeather=false;local.userData.part='wing';fans.push({ctrl,local,s});
  return local;
 }
 // 细线、小爪、瞳孔不沿用大躯干的细分。环、镶边和毛束仍写进同一关节的顶点色网格。
 const ice=[0x13203d,0x126882,0x5edfe2,0xf2f9ed],snow=[0x665b75,0xc0c7d0,0xfff0d7,0xfffdf2],
   dusk=[0x110e21,0x242643,0x313d63,0x8795bd],patina=[0x0d1826,0x13383e,0x196254,0x69c39e],
   flame=[0x2a0a22,0x861c27,0xd64418,0xff9931,0xffedb2],bronze=[0x431d21,0x8c4e27,0xe29b47,0xffde90];
 function still(o){o.userData.staticFeather=true;return o}
 function oval(o,pal,x,y,z,a,b,c,mode=0,tilt=0,spin=0,n=24,m=16){
  const r=max(a,b,c),q=r<.049?9:r<.144?14:20;
  A.oval(o,pal,x,y,z,a,b,c,mode,tilt,spin,min(n,q),min(m,Math.ceil(q*.62)));
 }
 function gem(o,x,y,z,r,pal){
  const mount=still(group(o,x,0,0));
  loft(mount,pal,[[y-r*1.52,0,0,z],[y-r*.34,r,r*.75,z],[y+r*.12,r*.92,r*.74,z],[y+r*1.39,0,0,z]],4,10,8);
  oval(o,white,x-.21*r,y+r*.24,z+.72*r,r*.18,r*.235,r*.09,5);
 }
 function plume(o,pal,p,d=.54,kind=1,n=9){
  tube(o,pal,p,d,kind,min(9,n),max(8,(p.length-1)*3));
 }
 function line(o,p,w=.009,pal=gold){wire(o,pal,p,w,3,5,max(7,p.length*2))}
 function horn(o,p,pal=gold,rings=0){
  const r=max(...p.map(v=>v[3]));
  tube(o,pal,p,.91,3,r>.055?12:7,r>.055?17:8);
  for(let i=0;i<rings;i++){
   const k=.14+.127*i;
   tube(o,i%2?copper:gold,[k-.023,k,k+.024].map(t=>{
    const v=profile(p,t);v[3]*=1.09;return v;
   }),.91,3,10,3);
  }
 }
 // 顺着毛束的法向挑出两道明丝；小窗保留毛束轮廓，不单画发丝。
 function silk(o,pal,p,d=.63,edge=pearl){
  plume(o,pal,p,d);
  if(compact)return;
  for(const s of [-1,1]){
   const q=p.map(([x,y,z,r],i)=>{
    const a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1];
    const f=i/(p.length-1),k=(r*.72+.019*f*f)*s/(Math.hypot(dx,dy)||1);
    return [x-dy*k,y+dx*k,z+r*d*.747,.001+r*(s>0?.079:.047)];
   });
   tube(o,s>0?edge:pal,q,1,1,4,8);
  }
 }
 function medallion(p,x,y,z,r,pal=jade){
  loop(p,x,y,z,r,r,.013,0,gold,20);
  gem(p,x,y,z+.017,r*.63,pal);
 }
 function eye(o,where,slant=.21,size=1,iris=amber){
  const orbit=group(o,...where);
  orbit.rotation.set(0,.394,slant,'YXZ');orbit.scale.setScalar(size*(baby?1.19:1));
  const lid=group(orbit,0,0,0,'眼睑');eyes.push(lid);
  const h=baby?.084:.057;
  // 眼线包裹弧形虹膜，瞳底的亮月牙与主高光分开，眨眼时整组收拢。
  patch(lid,ink,6,20,6,(t,u,v)=>V(.122*t*u,h*1.19*t*v*(1-.46*u*u),.031*(1-t*t)));
  patch(lid,iris,8,20,1,(t,u,v)=>V(-.009+.081*t*u,h*t*v*(1-.31*u*u),.029+.023*(1-t*t)),
   (t,u,v)=>.69-.47*v+.16*cos(u*21+t*4));
  oval(lid,0x130c21,-.019,.008,.047,baby?.054:.029,h*.903,.014,6);
  dot(lid,white,-.044,.021,.063,baby?.019:.015);dot(lid,0xffe6be,.019,-.022,.058,.007);
  plume(lid,ink,[[-.111,-.002,.013,.001],[-.046,h*.91,.026,.012],[.064,h*.93,.023,.017],[.166,.084,0,0]],.62,6);
 }
 function fireTuft(o,x,y,z,sz,pal=blood){
  for(let i=-1;i<=1;i++){
   const l=sz*(1-.23*abs(i));
   plume(o,pal,[[x,y,z,.014],[x+i*l*.14,y+l*.31,z-.018,l*.167],
     [x+i*l*.29+l*.076,y+l*.652,z-.01,l*.09],[x+i*l*.383-l*.125,y+l,z+.037,0]],.65);
  }
 }
  function ear(o,r=1,inside=0x9c5e51){
   const p=still(group(o));p.scale.setScalar(r);
   plume(p,skin,[[0,0,0,.058],[.035,.069,-.041,.103],[.115,.141,-.07,.076],[.18,.231,-.158,0]],.54);
   plume(p,[0x412739,inside,beard.at(-1)],[[.023,.047,.034,0],[.064,.097,.008,.057],[.121,.158,-.039,.042],[.163,.207,-.118,0]],.32);
 }
 function paws(o,s,cloven=false){
   if(cloven){
    for(const d of [-1,1]){
     oval(o,dusk,d*.037,.063,.023,.042,.071,.089,4,.094*d,0,13,9);
     plume(o,gold,[[d*.046,.122,.056,.003],[d*.039,.071,.096,.011],[d*.026,.024,.104,0]],.5,3);
    }
    return;
   }
   oval(o,skin,0,.075,.026,.122,.083,.162,0,0,0,17,10);
   for(let j=-1;j<=1;j++){
    const z=.128-.013*abs(j);
    oval(o,skin,.076*j,.06,z,.055,.061,.083,0,0,0,12,8);
    horn(o,[[.076*j,.073,z+.034,.023],[.081*j,.064,z+.075,.021],[.091*j,.018,z+.121,.002]],lion||ox?gold:ivory);
   }
 }
 // 连续曲线从肩胛伸到踝部。四爪对角交替，站立时脚底贴住台面。
 function quadruped(){
   const hip=choose(.465,deer?.837:boar||ox?.648:cat?.591:.665,deer?.956:boar||ox?.738:cat?.681:.77);
   const length=choose(.729,cat?1.18:deer?1.094:1,cat?1.22:1.074);
   const stout=boar||ox,depth=stout?.436:deer?.246:.314;
   const torso=group(frame,0,hip,0);
   torso.scale.set(stout?1.099:1,baby?.89:1,length);
   tube(torso,skin,[[0,.049,.68,0],[0,.042,.486,depth*.81],[0,.018,.247,depth*1.07],
    [0,0,-.106,depth*.88],[0,.031,-.399,depth*.97],[0,.033,-.555,depth*.72],[0,.044,-.667,0]],1.106,0,28,38,[0,1,0]);
   const hy=hip+(baby?.279:deer?.586:ox?.257:boar?.201:lion?.425:.162);
   const hz=length*(cat?.612:.49)+.158;
   neck.position.set(0,hy,hz);head.scale.setScalar(choose(1.025,.977,1.015)*(deer?.837:ox?.89:1));
   tube(frame,skin,[[0,hip-.064,.258*length,depth*.743],[0,hip+.122,.347*length,depth*1.043],
      [0,hy-.127,hz-.128,depth*.84],[0,hy+.026,hz,.161]],1,0,22,23);
   for(const s of leftRight)for(const front of [true,false]){
     const x=(stout?.296:deer?.146:.223),z=length*(front?.332:-.394),u=group(frame,s*x,hip,z);
     const fore=front?1:-1,r=deer?.092:stout?.184:.14;
     const foot=group(u,s*.047,-hip,fore*.071);
     const frontHigh=front&&s===1&&(lion&&!baby||deer&&high);
     if(frontHigh)foot.position.y+=.23;
     if(deer&&frontHigh)foot.position.z=.229;
     if(cat&&front&&!baby)foot.position.z+=.124;
     const y=foot.position.y;
     tube(u,skin,[[0,.169,0,.024],[.009*s,0,0,r*1.126],[s*.036,y*.299,fore*.017,r*1.063],
        [s*.048,y*.57,front?-.057:.132,r*.78],[s*.044,y*.758,front?foot.position.z*.52-.054:-.041,r*.612],
        [s*.047,y+.083,foot.position.z,r*.596],[s*.047,y+.044,foot.position.z,0]],1.02,0,15,20);
     paws(foot,s,deer);
     if(!baby&&(front||deer)){
      const trim=deer?dusk:cat?snow:boar?flame:lion?bronze:patina;
      for(let j=0;j<(high?3:2);j++){
       const x=s*(.033+.061*j),h=.118+j*.038;
       plume(foot,trim,[[x*.69,h,.031,.019],[x,h+.067,-.033,.049],
        [x+s*.021,h+.119,-.133,.033],[x+s*.038,h+.171,-.196-.04*j,0]],.67);
      }
     }
     if(!baby){
       const band=still(group(foot,0,.137,front?-.041:.047));
       loop(band,0,0,0,r*.691,r*.796,.012,PI/2,gold,20);
       if(high)loop(band,0,.042,0,r*.746,r*.891,.008,PI/2,gold,18);
       if(high&&boar&&front){
         for(let j=0;j<3;j++){
          const y=.114+j*.071;
          plume(band,j===1?copper:skin,[[0,y-.067,.011,.094],[0,y,.034,.166],[.023*s,y+.164,-.1,.068],[.081*s,y+.222,-.166,0]],.905,3);
         }
       }
     }
     bones.push({u,s,fore,hip,foot,frontHigh});
     if(frontHigh&&lion){
       const coin=group(frame,s*(x+.046),.127,z+.191,'金钱');
       loop(coin,0,0,0,.116,.116,.026,0,gold,32);
       loop(coin,0,0,.006,.078,.078,.025,0,copper,29);
       line(coin,[[-.044,.044,.022],[.044,.044,.022],[.044,-.044,.022],[-.044,-.044,.022],[-.044,.044,.022]],.013);
       accessories.push(coin);
     }
   }
   tail.position.set(0,hip+.061,-length*.516);
   hand.position.set(.416,hip-.227,.578);
   for(const s of leftRight){
     const flank=mirror(torso,s);
     if(cat)for(let i=0;i<5;i++){
       const z=.282-i*.155,r=depth*[1.056,.993,.928,.879,.94][i];
       plume(flank,[0x4d4658,0xd8cfba,0xffe4bf],[[.061,r*1.056,z-.073,.001],[r*.667,r*.806,z+.03,.043],[r*.989,r*.241,z-.021,.038],[r*.899,-r*.382,z+.057,0]],.482);
     }
     if(!cat&&!baby){
       if(!deer)line(flank,[[.016,.031,.649],[.147,.128,.541],[depth*.938,.182,.351],[depth*1.045,.101,.21]],.018);
       if(stout&&high){
         // 肩胛上三叠压片顺身体后掠；纹路也在压片自身的曲面内。
         for(let j=0;j<3;j++){
          const x=depth+.03-j*.029,z=.198-j*.151,h=.037+j*.026;
          const plate=[[x-.066,h+.216,z-.073,.009],[x,h+.107,z,.139],
            [x+.023,h-.049,z-.014,.156],[x+.026,h-.183,z-.121,.057],[x-.027,h-.223,z-.237,0]];
          tube(flank,boar?bronze:patina,plate,.326,boar?3:4,9,13,[1,0,0]);
          line(flank,plate.map(([x,y,z,r])=>[x+r*.314,y,z+r*.336]),.009,boar?flame:gold);
         }
        }
        const shoulder=group(flank,depth+(stout&&high?.098:.025),.051,.23);shoulder.rotation.y=1.12;
       if(stout||lion){
         oval(shoulder,ox?mint:jade,0,0,0,.157,.139,.043,4,0,0,18,12);
         loop(shoulder,0,0,.022,.152,.133,.012,0,gold,25);
         line(shoulder,[[.108,-.079,.053],[.103,.054,.053],[.02,.083,.053],[-.083,.014,.053],[-.053,-.048,.053],[.039,-.039,.053],[.026,.018,.053]],.012);
       }
     }
   }
   // 披肩从胸骨分向两侧，露出下颌；肩甲附着在肩胛，不再是体侧一枚浮动的圆片。
   if(!ox){
    const fur=deer?dusk:cat?snow:boar?flame:pearl;
    for(const s of leftRight){
     const n=baby?3:high?7:5;
     for(let i=0;i<n;i++){
      const a=i/(n-1),x=depth*s,z=length*.53;
      const y=hip+(deer?.312:lion?.211:.111)-.042*a;
      const end=hip-(baby?.173:deer?.286:.348)+a*(deer?.404:.347)+.047*sin(8*a);
      const points=[[x*.36,y,z-.11,.034],[x*(.31+.64*a),y-.089,z+.038-.13*a,.094],
       [x*(.367+.821*a),end+.153,z+.106-.226*a,.083],
       [x*(.141+1.184*a),end+.058,z+.127-.247*a,.041],
       [x*(.093+1.416*a+.061*sin(12*a)),end,z+.088-.311*a-.031*cos(11*a),0]];
      if(i%3===0&&high)silk(frame,fur,points,.62,deer?ice:gold);
      else plume(frame,i%3===1&&deer?ebony:fur,points,.61);
     }
    }
   }
   if(!baby){
    const y=hip+(deer?.079:lion?.022:-.114),z=length*.53+(ox?.039:.147);
    const jewel=deer?ice:lion?jade:cat?blood:amber;
    medallion(frame,0,y,z,.082,jewel);
    if(deer||lion||cat)for(const s of leftRight){
     const p=[[0,y,z],[s*.147,y+.057,z-.034],[s*.256,y+.131,z-.136],[s*.214,y+.241,z-.231]];
     line(frame,p,.011);line(frame,p.map(([x,y,z])=>[x,y-.038,z-.012]),.007,bronze);
    }
    if(deer||lion){
     const pendant=group(frame,0,y-.06,z,'垂缨');
     gem(pendant,0,-.061,0,.046,deer?blood:jade);
     for(const i of [-1,0,1])plume(pendant,deer?blood:patina,[[0,-.099,0,.009],[i*.021,-.139,0,.018],[.032*i,-.229,.042,0]]);
     gestures.push((t,b)=>{pendant.rotation.z=.127*b;pendant.rotation.x=.066*sin(t*3)});
    }
   }
   return {torso,hip,length};
 }


 // 四足各有颅骨、口鼻和鬃毛轮廓。额纹与眉弓是贴上面颊的曲面，不画在屏幕上。
 function beastHead(){
   const w=deer?.283:boar?.396:cat?.384:.414;
   const length=deer?.541:boar?.482:cat?.401:.372;
   const fur=deer?snow:cat?pearl:lion?ivory:skin;
   const brow=deer?dusk:lion?bronze:cat?snow:copper;
   loft(head,skin,[[-.311,0,0,.026],[-.248,w*.603,.176,.088],[-.13,w*.936,.286,.034],
    [.019,w,.334,.002],[.157,w*.908,.304,-.018],[.276,w*.611,.207,-.038],[.338,0,0,-.071]],0,25,22);
   const bridge=deer?.101:boar?.186:.138;
   tube(head,fur,[[0,.106,.161,.119],[0,.028,.259,.173],[0,-.056,length-.069,bridge],
    [0,-.097,length,bridge*.805],[0,-.11,length+.019,0]],.651,0,17,14,[0,1,0]);
   jaw.position.set(0,-.096,length-.172);
   oval(jaw,fur,0,-.104,.094,.132,.068,.134);
   oval(jaw,0x390e21,0,-.062,.099,.123,.039,.127,6);
   mouth.position.set(0,-.158,length+.072);
   if(boar){
     oval(head,[0x281328,0x743334,0xc97950],0,-.077,length,.163,.099,.063,4);
     for(const s of leftRight){
      oval(head,ink,s*.067,-.072,length+.055,.032,.044,.013,6,.29*s);
      line(head,[[s*.108,-.07,length+.04],[s*.079,-.027,length+.057],[s*.033,-.027,length+.066]],.007,copper);
     }
   }else{
     const r=deer?.073:cat?.091:.107;
     loft(head,ink,[[-.137,.006,.003,length+.032],[-.103,r*.78,.038,length+.032],
      [-.066,r,.052,length+.033],[-.035,r*.7,.044,length+.023],[-.028,0,0,length+.021]],6,15,12);
     for(const s of leftRight){
      oval(head,fur,(deer?.049:.083)*s,-.135,length-.021,deer?.056:.101,.071,.074);
      if(!deer)for(let i=0;i<3;i++){
       const z=length+.025-i*.004;
       oval(head,0x603837,s*(.092+.021*i),-.111-i*.016,z+.014,.008,.006,.008,6);
       if(!compact&&i!==1)plume(head,ivory,[[s*.097,-.119-i*.014,z,.004],
        [s*.253,-.146-i*.027,z+.044,.003],[s*.407,-.153-i*.052,z+.038,0]],.8,1,5);
      }
     }
   }
   for(const s of leftRight){
    const f=mirror(head,s);
    const x=w*(deer?.591:.548),z=deer?.273:.276;
    eye(f,[x,.039,z],baby?.013:cat?.276:boar?.269:deer?.178:.148,deer?.812:lion?1.063:1,
     deer?ice:cat?[0x721226,0xf5451e,0xffd253,0x8c3210]:lion?jade:amber);
    silk(f,brow,[[.061,.083,.322,.004],[x*.86,.127,.308,.029],
      [w*.761,.182,.2,.043],[w*.929,.234,.133,.029],[w+.076,.332,-.119,0]],.543,cat?snow:gold);
    // 颊毛向耳后分缕，不再让左右的鬃块盖住额头。
    for(let i=0;i<(baby?3:5);i++){
     const a=i/4,r=cat?.247:deer?.204:boar?.135:.138;
     const p=[[w*.629,.123-.284*a,.143,.037],[w*.905,.087-.273*a,.117,.077],
      [w+.035,.084-.229*a,.001,.079],[w+r*.683,.115-.281*a,-.14,.046],
      [w+r,.208-.329*a,-.211-.087*a,0]];
     if(i%2)silk(f,cat?snow:deer?ebony:lion?sun:mane,p,.641,brow);
     else plume(f,i===0?brow:fur,p,.65);
    }
    if(!deer){
     horn(f,[[.136,-.126,length-.029,.031],[.149,-.186,length+.002,.022],[.131,-.258,length-.024,0]],ivory);
    }
    if(cat){
     // 虎额三横、白颊和耳上的黑色短纹。
     for(let i=0;i<3;i++){
      const y=.126+i*.071;
      const z=[.308,.268,.185][i];
      plume(f,ice,[[0,y,z,.014],[.088,y+.006,z-.009,.021],
       [.144+i*.024,y+.051,z-.046,.012],[.173+i*.029,y+.066,z-.102,0]],.711,4);
     }
     for(let i=0;i<2;i++){
      const y=-.067-i*.052;
      plume(f,ebony,[[.178,y,.293,.002],[.296,y+.011,.232,.023],[.397,y+.087,.136,.013],[.501,y+.142,.082,0]],.757);
     }
     const ear=still(group(f,.236,.192,-.094));
     silk(ear,dusk,[[0,-.014,0,.078],[.052,.083,-.006,.112],[.128,.181,-.039,.061],[.162,.269,-.044,0]],.71,snow);
     plume(ear,[0x621b28,0xcf6a58,0xffd5a1],[[0,.005,.056,0],[.056,.081,.071,.053],[.146,.225,-.022,0]],.51);
    }
    if(boar){
     const fang=still(group(f,.163,-.17,.348));fang.scale.setScalar(choose(.42,.924,1.116));
     horn(fang,[[0,0,0,.051],[.093,-.064,.047,.087],[.214,-.036,.12,.08],
       [.312,.079,.151,.059],[.339,.286,.086,.026],[.283,.419,.015,0]],ivory,2);
     line(fang,[[.118,-.131,.077],[.208,-.079,.166],[.306,.067,.201],[.351,.255,.128]],.006,copper);
     for(let j=0;j<2;j++)plume(f,copper,[[.074,-.006,.344,.008],[.166,-.063,.33,.021],
       [.251,-.039-j*.047,.276,.018],[.347,.045-j*.064,.144,0]],.661,3);
    }
    if(lion){
     // 卷鬃从额顶顺着脸侧包到颌下，保留金狮鬃毛的螺旋而非一层层圆环。
     const n=baby?4:high?7:6;
     for(let i=0;i<n;i++){
      const a=i/(n-1),u=.107+sin(a*PI)*.322,y=.292-a*.546;
      const k=baby?.812:1;
      const curl=still(group(f,u,y,-.066-.044*sin(a*PI)));
      curl.rotation.z=(.39-a)*2.6;curl.scale.setScalar(k);
      const points=[[0,0,0,.074],[.105,.073,-.1,.145],[.218,.16,-.094,.109],
       [.257,.28,-.087,.076],[.181,.312,-.033,.063],[.146,.241,.011,.036],[.194,.232,.033,0]];
      silk(curl,i%3===0?bronze:mane,points,.814,sun);
     }
     plume(f,bronze,[[.019,.189,.289,.009],[.092,.217,.227,.044],[.18,.324,.066,.059],[.29,.466,-.054,0]],.653,3);
     plume(f,ivory,[[.064,-.15,.271,.019],[.167,-.219,.208,.052],[.248,-.236,.138,.042],[.35,-.167,.097,0]],.55);
    }
   }
   if(cat)plume(head,ice,[[0,.114,.302,.027],[0,.203,.264,.021],[0,.288,.149,.032],[0,.336,.014,0]],.74,4);
   if(deer){
    // 獬豸仅有一支法角，双面金脊沿同一支角的曲率扭转上升。
    const p=[[0,.223,.126,.071],[0,.387,.143,.069],[0,.609,.17,.047],[0,.842,.26,.038],[0,1.029,.412,0]];
    horn(crest,p,[0x0b1634,0x13566c,0x64ced5,0xfff6d2],2);
    for(const s of leftRight){
     const ridge=[];
     for(let i=0;i<=12;i++){
      const [x,y,z,r]=profile(p,.081+i*.071);
      ridge.push([x+s*r*cos(i*.641),y,z+s*r*sin(i*.641)]);
     }
     line(crest,ridge,.008);
     const f=mirror(head,s);
     // 墨鬓沿脸侧掠过，白绒和耳尖保留负形。
     silk(f,dusk,[[.019,.114,.305,.001],[.082,.182,.232,.046],[.176,.231,.129,.054],
      [.252,.289,-.102,.044],[.301,.409,-.281,0]],.52,ice);
     for(let i=0;i<(baby?3:high?7:5);i++){
      const a=i/6,r=.632+.479*a;
      const q=group(f,.027+.11*a,.237-.398*a,-.091,'墨鬃');
      if(i!==2||!high)still(q);
      const tufts=[[0,0,0,.037],[.058,.151,-.193,.104],[.136,.122,-.436,.115],
        [.221,.012-.319*a,-r*.693,.096],[.256,.07-.352*a,-r*.897,.038],[.218,.266-.43*a,-r,0]];
      if(i%2)silk(q,i===3?snow:dusk,tufts,.518,ice);else plume(q,ebony,tufts,.576);
      if(i===2&&high)gestures.push((t,b,k)=>{q.rotation.x=.114*sin(t*2.35-a)-.126*k});
     }
     plume(f,ice,[[.112,-.055,.292,.004],[.179,-.086,.263,.014],[.279,-.121,.164,.013],[.368,-.092,.074,0]],.79,4);
    }
    crest.scale.setScalar(choose(.432,.791,1));
   }else if(lion&&!high){
    for(const s of leftRight)horn(crest,[[.132*s,.217,.032,.064],[.193*s,.37,-.089,.066],
     [.257*s,.436,-.134,.043],[.283*s,(baby?.472:.575),-.227,0]],gold,1);
   }else if(boar){
    // 鬃从眉心向背脊散开；末端呈卷曲的火焰，幼崽尚未长出背甲。
    for(const s of leftRight){
     const f=mirror(head,s);
     for(let i=0;i<(baby?5:high?10:8);i++){
      const a=i/(baby?4:high?9:7),h=.27-.488*a,x=.089+.279*sin(PI*a);
      const lock=still(group(f,x,h,-.072));lock.scale.setScalar(baby?.659:1);
      const y=.362-.246*a+.083*cos(i*1.72),z=-.737-.239*a-.056*sin(i*1.71);
      const p=[[0,0,0,.061],[.081,.169,-.116,.132],[.156,y,-.306,.113],
       [.231,y-.079,z*.609,.083],[.278,y+.058,z*.812,.049],[.164+.073*sin(i*2),y+.232+.06*sin(i*1.36),z,0]];
      if(i%2)silk(lock,flame,p,.826,copper);else plume(lock,i%4?copper:mane,p,.774);
     }
     if(!baby)horn(crest,[[.097*s,.227,.03,.063],[.126*s,.375,-.044,.077],
       [.188*s,.487,-.117,.027],[.257*s,.604,-.213,0]],bronze,1);
    }
    silk(crest,flame,[[0,.191,.176,.061],[0,.32,.037,.103],[0,.478,-.214,.078],[0,.681,-.363,0]],.761,gold);
   }
   if(!baby){
    const r=deer?.036:.046;
    gem(head,0,.158,.298,r,lion?jade:deer?ice:blood);
    for(const s of leftRight)line(head,[[0,.089,.323],[s*r*1.17,.153,.31],[0,.228,.248]],.007);
   }
   top.position.set(0,deer?1.064:boar?.834:.67,0);
 }
 function bat(o){
   o.name='骨翼';
   // 骨翼按弧长依次收尖。指骨与翼膜从同一个截面取点，不再有镂空断面。
   const root=high?[.622,1.026,-.231]:[.619,.787,-.126];
   const tips=[[.145,.021,-.469],[.431,-.071,-.506],[.828,-.014,-.522],
    [1.124,.137,-.412],[1.433,.339,-.264],[1.571,.723,-.095]];
   if(high)tips.forEach((p,i)=>{
    const u=i/5;p[0]+=.116*u;p[1]+=.399*u*u;p[2]-=.357*u;
   });
   const base=high?[0x211532,0x45264b,0x633664,0x151529]:[0x1d152c,0x482039,0x892b3c,0x351533];
   silk(o,ebony,[[0,0,0,.094],[.244,.312,-.112,.105],[.369,.623,-.099,.069],
    [...root,.059],[.882,root[1]+.183,root[2]-.043,0]],.87,snow);
   const span=(i,t,u=0,v=0)=>{
    const p=V(...tips[i]).lerp(V(...tips[min(5,i+1)]),u);
    p.y+=.159*sin(PI*u);p.z-=.051*sin(PI*u);
    return V(...root).lerp(p,t).add(V(0,.096*sin(PI*t),.072*sin(PI*t)+v*.008*t));
   };
   for(let j=0;j<5;j++){
    patch(o,base,14,16,4,(t,u,v)=>span(j,t,(u+1)*.5,v));
    const hem=[];
    for(let i=0;i<=6;i++)hem.push(span(j,.981,i/6,.56).toArray());
    line(o,hem,.008,high?snow:bronze);
    if(!compact&&high)for(const d of [.123,.826]){
     const p=[.134,.334,.617,.841].map((t,i)=>[...span(j,t,d,.815).toArray(),i===1?.018:i===2?.012:.001]);
     plume(o,[0x371632,0x8b3c4c,0xee8864],p,.55,4,6);
    }
   }
   tips.forEach((p,i)=>{
    const mid=span(i,.5,0,.68);
    plume(o,i===5?gold:ebony,[[...root,.044],[...mid.toArray(),.028],[...p,.008]],.91,3);
    if(i>0&&high)horn(o,[[p[0]-.041,p[1]+.057,p[2]+.031,.021],[...p,.031],[p[0]+.095,p[1]-.116,p[2]-.097,0]],ivory);
   });
   const [x,y,z]=root;
   horn(o,[[x-.032,y-.101,z,.045],[x,y+.043,z,.069],[x+.093,y+.243,z-.072,.033],[x+.235,y+.331,z-.151,0]],ivory,high?2:0);
   medallion(o,x,y,z+.064,.082,blood);
   const n=high?8:baby?4:6;
   for(let i=0;i<n;i++){
    const a=i/(n-1),h=.051+.384*a;
    const p=[[.072,.106,-.011,.036],[.186+.133*a,h,-.007,.106],
     [.423+.144*a,.091+.619*a,-.069,.089],[.594+.221*a,.123+.689*a,-.161,.048],
     [.715+.306*a,.069+.846*a,-.226,0]];
    if(high&&i%2)silk(o,i%3?snow:dusk,p,.514,snow);
    else plume(o,i%3?dusk:snow,p,.508);
   }
   for(let i=0;i<4;i++){
    const a=i/3;
    plume(o,i%2?beard:smoke,[[.076,.121,.011,.036],[.177,.194+.163*a,.079,.087],
     [.255,.376+.24*a,.084,.062],[.384,.513+.31*a,-.003,0]],.62);
   }
 }
 function beastTail(){
   if(boar)tail.name='铁尾';
   const L=choose(.673,1,1.174);tail.scale.setScalar(L);
   if(deer){
    // 长尾如开锋的水墨笔，外侧两绺拖出墨色，根部同向、末梢错拍。
    const n=baby?4:high?9:6;
    for(let i=0;i<n;i++){
     const a=i/(n-1),f=a*2-1;
     const o=group(tail,0,0,0,'雪尾');
     if(i%4)still(o);
     const p=[[0,.019,0,.051],[.057*f,.173,-.284,.116],[.145*f,.329+.18*f,-.548,.127],
      [.189*f,.251+.23*f,-.796,.118],[.266*f,.096+.31*f,-1.043,.089],
      [.348*f,.174+.357*f,-1.231,.047],[.414*f,.374+.416*f,-1.386+.183*abs(f),0]];
     const pal=i===0||i===n-1?dusk:i===2?ice:snow;
     if(i%2)silk(o,pal,p,.61,ivory);else plume(o,pal,p,.66);
     if(i%4===0)gestures.push((t,b,k)=>{o.rotation.x=.104*sin(2.42*t+a)+k*.118;o.rotation.z=f*.112*b});
    }
   }else if(lion){
    plume(tail,mane,[[0,.0,0,.08],[.05,.03,-.31,.066],[.176,.203,-.651,.051],[.266,.493,-.694,.094],
      [.27,.674,-.478,.124],[.179,.576,-.316,.086],[.154,.48,-.41,.03],[.176,.535,-.48,0]],.828);
    for(const s of leftRight)plume(tail,sun,[[.207,.424,-.714,.053],[.216+.12*s,.761,-.599,.083],[.318+.18*s,.704,-.361,.042],[.371+.21*s,.846,-.376,0]]);
   }else if(ox){
    silk(tail,patina,[[0,.01,0,.093],[.01,.188,-.291,.098],[.116,.434,-.344,.083],
     [.204,.481,-.221,.049],[.182,.382,-.165,0]],.782,bronze);
   }else{
    const path=[[0,.021,0,.074],[.209,.024,-.319,.058],[.411,boar?.206:-.113,-.668,.054],[.7,boar?.556:.071,-.839,.036],
     [.75,boar?.971:.376,-.659,.032],[.694,boar?1.162:.48,-.366,.038],[.579,boar?1.1:.391,-.239,.01]];
    if(boar){
      for(const point of path){point[1]*=baby?.793:high?.734:.84;point[3]*=high?2.23:1.482}
      if(high)path[6][3]=.041;
      if(high)for(let i=0;i<6;i++){
       const f=i/5;
       plume(tail,i%2?mane:copper,[[.693,.331+.376*f,-.728+.277*f,.032],
        [.789,.468+.392*f,-.812+.33*f,.095],[.703,.568+.433*f,-.949+.389*f,.058],
        [.529-.231*f,.701+.362*f,-.958+.471*f,0]],.781);
      }
    }
    tube(tail,skin,path,.956,0,12,31);
    const [x,y,z]=path[6];
    if(cat)for(let i=0;i<5;i++){
     const f=.23+i*.109;
     tube(tail,beard,[f-.021,f,f+.021].map(t=>{const v=profile(path,t);v[3]*=1.053;return v}),1,1,8,4);
    }
    for(let i=-2;i<=2;i++)plume(tail,i===0?beard:boar&&i%2?flame:mane,
     [[x+.066,y+.046,z-.087,.039],[x-.027,y+.027+i*.049,z+.042,.067],
      [x-.103,y-.079+i*.097,z+.178,.038],[x-.156,y-.297+i*.133,z+.277,0]]);
    gestures.push((t,b,k)=>{tail.rotation.y=.097*sin(t*1.72)-.126*k});
   }
 }
 function mask(){
   // 先做向内凹的口腔，再围出四边铜面。下巴与舌头绕同一铰点，张嘴时口腔随之延伸。
   loft(head,patina,[[-.267,.234,.149,-.081],[-.166,.471,.231,-.053],
    [.082,.617,.342,-.026],[.249,.577,.301,-.045],[.376,.391,.162,-.039],[.438,0,0,-.082]],4,32,24);
   const palate=group(head,0,-.012,.284,'吞云');
   const bevel=u=>Math.sign(u)*pow(abs(u),.69);
   patch(palate,[0x030615,0x0c0413,0x481020,0x95222d],11,36,6,(t,u,v)=>
    V(.438*t*bevel(u),-.159+.218*t*bevel(v),.014+.077*t*t));
   jaw.position.set(0,-.221,.112);
   loft(jaw,patina,[[-.218,0,0,.151],[-.173,.356,.151,.117],[-.107,.436,.196,.107],
     [-.045,.382,.143,.137],[.013,.228,.057,.137]],4,23,13);
   oval(jaw,[0x2d0b1c,0x8c1f37,0xf57557],0,-.057,.211,.271,.071,.104,0,0,0,16,10);
   line(jaw,[[-.382,-.092,.208],[-.193,-.119,.292],[0,-.147,.302],[.193,-.119,.292],[.382,-.092,.208]],.016);
   for(const s of leftRight){
    const f=mirror(head,s),j=mirror(jaw,s);
    const y=baby?.151:.163;
    eye(f,[.283,y,.308],baby?.094:.214,baby?1.062:1.259,amber);
    const twist=still(group(f,.284,.221,-.026));twist.scale.setScalar(choose(.583,.957,1.043));
    const arc=[[.013,0,.089,.092],[.161,.04,.034,.176],[.397,.182,.008,.156],
      [.529,.41,.062,.105],[.492,.602,.152,.069],[.288,.702,.181,.036],[.226,.62,.139,0]];
    horn(twist,arc,[0x491d20,0xa85c2c,0xf3bd59,0x8f4b27],3);
    plume(twist,patina,[[.045,.013,.211,.089],[.19,.084,.162,.116],[.398,.232,.129,.124],
      [.502,.416,.146,.077],[.453,.593,.198,.033],[.311,.676,.204,0]],.685,4);
    line(twist,[[.076,.071,.29],[.207,.126,.248],[.39,.264,.216],[.476,.433,.196],[.414,.6,.232]],.009);
    const ridge=[[.012,.254,.293],[.164,.202,.361],[.332,.251,.344],[.521,.29,.221],[.603,.413,.18]];
    wire(f,patina,ridge,.076,4,9,16);
    line(f,ridge.map(([x,y,z])=>[x,y-.006,z+.078]),.015);
    line(f,[[.054,.185,.38],[.127,.167,.378],[.129,.312,.313],[.248,.327,.258],[.31,.397,.166]],.012);
    plume(f,patina,[[.401,.144,.237,.119],[.496,.014,.243,.153],[.476,-.126,.238,.137],[.348,-.294,.317,.057]],.825,4);
    // 夔纹从颧骨顺到下颌，内外两层镶边沿铜面的弧度收口。
    const curl=[[.359,-.261,.353],[.493,-.197,.367],[.573,-.069,.36],[.547,.062,.353],
     [.444,.078,.368],[.408,.005,.387],[.467,-.067,.389],[.502,-.032,.388]];
    line(f,curl,.022,bronze);
    line(f,curl.map(([x,y,z])=>[x,y+.006,z+.02]),.006);
    line(f,[[.308,.061,.372],[.341,-.061,.416],[.351,-.216,.358],[.389,-.312,.295]],.014);
    horn(f,[[.294,.019,.359,.059],[.279,-.094,.423,.047],[.229,-.227,.393,0]],ivory);
    for(let i=0;i<3;i++){
     const x=.039+.079*i;
     horn(f,[[x,.041,.351,.044],[x,-.008,.382,.034],[x-.011,-.049-.023*(i%2),.386,0]],ivory);
     horn(j,[[x,-.101,.273,.038],[x,-.061,.286,.031],[x+.013,-.009,.276,0]],ivory);
    }
    horn(j,[[.282,-.106,.198,.055],[.343,.006,.273,.039],[.323,.098,.28,0]],ivory);
    plume(j,patina,[[.264,-.037,.211,.058],[.319,-.13,.185,.079],[.163,-.241,.207,.04],[0,-.281,.161,0]],.66,4);
    line(j,[[.052,-.15,.297],[.136,-.205,.257],[.247,-.162,.237],[.269,-.13,.254]],.01);
   }
   oval(head,patina,0,.068,.36,.158,.099,.091,4);
   for(const s of leftRight){
    oval(head,ink,s*.067,.056,.442,.039,.024,.016,6);
    line(head,[[s*.113,.046,.428],[s*.115,.105,.423],[s*.037,.129,.44],[0,.226,.398],[0,.37,.295]],.016);
   }
   gem(head,0,.297,.357,.058,amber);
   const throat=group(palate,0,-.156,.027,'涡心');
   for(let j=0;j<3;j++){
    const p=[];
    for(let i=0;i<=7;i++){
     const a=j*turn/3+i*.374,r=.012+.024*i;
     p.push([cos(a)*r,sin(a)*r*.604,.012*i/7,.014*sin(PI*i/7)]);
    }
    plume(throat,[0xffd173,0xe54412,0x671025],p,.45,5);
   }
   gestures.push((t,b,k)=>{
    palate.scale.y=1+.168*max(0,jaw.rotation.x)+.041*k;
    throat.scale.setScalar(.71+.146*b+.427*k);throat.rotation.z=t*.62+k*.74;
   });
   top.position.set(0,.957,0);mouth.position.set(0,-.151,.478);
 }
 function dragonHead(){
  const azure=id==='qinglong',crestColor=azure?jade:flame;
  loft(head,skin,[[-.227,.022,.069,.056],[-.182,.271,.259,.022],[.044,.344,.324,0],
   [.207,.288,.269,-.036],[.299,.174,.198,-.081],[.361,0,0,-.116]],4,25,21);
  const nose=azure?.607:.534;
  tube(head,skin,[[0,.054,.116,.176],[0,.012,.249,.163],[0,-.039,nose-.114,.133],
   [0,-.044,nose,.156],[0,-.073,nose+.061,.105],[0,-.088,nose+.083,0]],.684,4,18,18,[0,1,0]);
  oval(head,ink,0,-.137,nose-.152,.127,.046,.202,6);
  oval(jaw,beard,0,-.118,nose-.443,.124,.062,.201);
  for(const s of leftRight){
   const f=mirror(head,s);
   eye(f,[.181,.061,.282],baby?.123:.286,1.027,azure?amber:[0x701426,0xf64f1a,0xffac20,0xffdf8b]);
   silk(f,azure?pearl:sun,[[.048,.084,.331,.007],[.164,.137,.311,.036],[.305,.179,.172,.037],
    [.392,.241,.001,.025],[.468,.389,-.096,0]],.53,gold);
   oval(f,ink,.079,.023,nose+.019,.038,.018,.036,6,-.22);
   plume(f,azure?jade:copper,[[.032,.023,nose+.054,0],[.083,.04,nose-.032,.02],
    [.143,-.016,nose+.013,.018],[.151,-.064,nose+.05,0]],.872,4);
   horn(f,[[.104,-.113,nose-.027,.028],[.122,-.169,nose-.023,.019],[.099,-.221,nose-.051,0]],ivory);
   for(let j=0;j<3;j++)horn(f,[[.127,-.11,nose-.123-j*.049,.016],
    [.132,-.133,nose-.126-j*.049,.016],[.132,-.164,nose-.138-j*.049,0]],ivory);
   const p=wing(crest,s,0,0,0);
   if(azure){
    // 玉角分叉向后掠，长须各从唇角起，在静息和出招时分开摆动。
    horn(p,[[.114,.186,-.018,.083],[.164,.368,-.146,.062],[.228,.522,-.27,.048],
     [.413,.673,-.391,.039],[.438,.914,-.474,0]],ivory,2);
    horn(p,[[.171,.396,-.169,.049],[.09,.523,-.179,.033],[.094,.699,-.118,0]],gold);
    horn(p,[[.273,.562,-.311,.038],[.267,.684,-.516,.03],[.286,.844,-.598,0]],gold);
    horn(p,[[.369,.634,-.383,.032],[.464,.676,-.327,.024],[.532,.796,-.351,0]],ivory);
    const whisker=group(f,.121,-.083,nose-.082,'龙须');
    whisker.scale.setScalar(choose(.677,.872,.94));
    const q=[[0,0,0,.026],[.146,-.069,.074,.017],[.384,-.16,.104,.013],
     [.701,-.113,.113,.009],[.948,.166,.003,.008],[.924,.344,-.061,.006],
     [.773,.367,-.041,.004],[.769,.248,.041,0]];
    tube(whisker,ivory,q,1,1,7,30);
    if(high)tube(whisker,gold,q.map(([x,y,z,r],i)=>[x*.847,y-.057*i,z-.032,r*.61]),.7,3,5,21);
    waves.push({o:whisker,phase:s});
   }else{
    horn(p,[[.131,.168,-.031,.083],[.241,.326,-.137,.109],[.391,.488,-.172,.076],
     [.424,.673,-.293,.054],[.348,.878,-.287,.033],[.422,.981,-.344,0]],bronze,3);
    horn(p,[[.241,.141,-.109,.064],[.414,.237,-.246,.052],[.527,.412,-.476,0]],copper);
    silk(p,flame,[[.122,.204,-.101,.049],[.226,.492,-.262,.093],[.341,.594,-.319,.072],
     [.26,.776,-.424,.041],[.334,.919,-.422,0]],.767,gold);
   }
   for(let j=0;j<(baby?5:high?11:8);j++){
    const t=j/(baby?4:high?10:7),h=.173-t*.311;
    const lock=still(group(f,.134+.076*sin(t*PI),h,-.041));
    const rise=(azure?.331:.433)-.317*t+.067*cos(j*1.39),reach=(j%3===0?1.107:.906)*(baby?.67:1);
    const q=[[0,0,.047,.063],[.109,.117-.223*t,-.113,.119],[.26,rise*.633,-.326,.106],
     [.313,rise*.5-.056,-.543,.083],[.379,rise*.551,-.738*reach,.042],[.327+.076*t,rise+.089-.137*t,-.989*reach,0]];
    if(j%2)silk(lock,crestColor,q,.722,azure?ice:sun);
    else plume(lock,j%4?mane:beard,q,.687);
   }
   for(let i=0;i<3;i++){
    const t=i*.42;
    silk(f,i===0?beard:crestColor,[[.151,-.054-.083*t,.214,.018],[.29,-.086-.064*t,.16,.053],
     [.46,-.053-.082*t,.027,.039],[.565,.041-.133*t,-.168,0]],.57,azure?ice:gold);
   }
   const hook=group(jaw,0,0,0,'龙髯');
   for(let j=0;j<3;j++){
    const x=(j+.21)*.043*s;
    silk(hook,azure?pearl:flame,[[x,-.103,.291,.016],[x*1.424,-.21,.245,.042],
     [x*1.584,-.278-j*.028,.127,.044],[x*1.614,-.34-j*.052,-.039,.02],[x*.86,-.42-j*.023,-.113,0]],.611,azure?snow:sun);
   }
   gestures.push((t,b,k)=>{hook.rotation.x=.114*sin(t*2.35+s)-.178*k;hook.rotation.z=s*.07*b});
  }
  if(azure){
   gem(head,0,.184,.259,.064,ice);
   for(const s of leftRight)line(head,[[0,.111,.319],[s*.087,.192,.268],[s*.118,.281,.084],[s*.089,.336,-.044]],.009);
  }else{
   const eye3=group(head,0,.196,.269,'昼夜竖瞳');eye3.rotation.x=-.432;
   for(const s of leftRight){
    silk(eye3,bronze,[[0,-.158,.006,.003],[s*.082,-.04,.013,.019],[s*.079,.053,.006,.015],
      [s*.037,.156,-.02,.011],[s*.073,.242,-.058,0]],.65,sun);
   }
   const pupil=group(eye3,0,0,0,'烛心');
   oval(pupil,[0xc21313,0xff9d12,0xffee8b,0xff6606],0,0,.02,.077,.148,.037,5);
   oval(pupil,0x310c15,0,.004,.046,.023,.121,.013,6);
   dot(pupil,white,-.016,.031,.061,.014);
   gestures.push((t,b,k)=>{pupil.scale.x=.767+.196*b+.24*k-.583*pow(max(0,cos(t*.831)),53)});
  }
  crest.scale.setScalar(choose(.581,.875,1));
  top.position.set(0,.964,-.074);mouth.position.set(0,-.124,nose+.119);
 }
 function dragon(){
   const azure=id==='qinglong';
   const path=azure?
    [[0,1.533,.558,.169],[-.093,1.378,.464,.206],[-.211,1.054,.348,.237],[-.161,.766,.126,.269],[.068,.624,-.144,.254],[.372,.719,-.322,.191],[.507,.955,-.51,.162],[.398,1.089,-.768,.137],[.134,.942,-.934,.104],[-.096,.616,-.98,.085]]:
    [[0,1.53,.513,.18],[-.292,1.457,.271,.204],[-.426,1.123,.125,.23],[-.285,.84,.059,.257],[.116,.622,.254,.279],[.483,.426,.433,.235],[.646,.324,.214,.19],[.589,.294,-.269,.171],[.238,.259,-.558,.139],[-.172,.248,-.584,.124],[-.538,.222,-.261,.113],[-.594,.226,.122,.104]];
   if(baby)for(const p of path){p[1]=.196+(p[1]-.196)*.686;p[0]*=.742;p[2]*=.84}
   const [x,y,z]=path[0];
   neck.position.set(x,y,z);
   head.scale.setScalar(choose(1.073,.932,1));
   dragonHead();
   // 旋转的脊柱截面同时带着腹甲、背鳞和鬃刺。
   const rows=compact?34:88,segments=compact?16:27;
   let axis=V(0,0,1);
   const frames=[];
   for(let j=0;j<=rows;j++){
    const t=j/rows,[x,y,z,r]=profile(path,t);
    const dir=V(...profile(path,min(1,t+.004))).sub(V(...profile(path,max(0,t-.004)))).normalize();
    const side=V().crossVectors(dir,axis).normalize();axis=V().crossVectors(side,dir).normalize();
    frames.push({p:V(x,y,z),side,axis,r,dir});
   }
   const pos=(i,a,m=1)=>{
    const f=frames[min(rows,max(0,Math.round(i)))];
    return f.p.clone().addScaledVector(f.axis,f.r*cos(a)*m).addScaledVector(f.side,f.r*sin(a)*m);
   };
   const b=A.raw(frame),colors=skin.map(c=>A.C(c)),light=A.C(azure?0xf9dfaa:0xce6636);
   function vertex(p,c,a,t){
    b.p.push(p.x,p.y,p.z);b.c.push(c.r,c.g,c.b);b.g.push(cos(a),t,4,1);
   }
   function connect(k,l,stride){b.i.push(k-stride,k,l,l,l-stride,k-stride)}
   for(let i=0;i<=rows;i++){
    const start=b.p.length/3;
    for(let j=0;j<segments;j++){
     const a=j*turn/segments,c=colors[0].clone().lerp(colors[2],.477+.193*cos(a*3));
     if(cos(a)>.688)c.lerp(light,.871+.074*cos(a));
     vertex(pos(i,a),c,a,i/rows);
     if(i)connect(start+j,start+(j+1)%segments,segments);
    }
   }
   // 双排错缝叠鳞。按脊柱同一截面放样根部、隆起面和薄边，避免金线陷进弯曲的躯干。
   const band=compact?3:6,gap=compact?3:4,div=compact?3:6;
   const shade=azure?[0x092e39,0x176867,0x2a9e90,0xa9d7bb]:[0x291025,0x771623,0xc5331e,0xff9451];
   const pal=shade.map(a=>A.C(a));
   for(let i=1;i<rows-2;i+=gap){
    const f=frames[i],r=f.r;
    const ribs=Array.from({length:9},(_,j)=>pos(i,-.793+.198*j,1.024).toArray());
    line(frame,ribs,compact?.005:.007,azure?bronze:copper);
    for(const s of leftRight)for(let k=0;k<band;k++){
     const angle=.814+(k+.5)*2.328/band;
     const center=i+(k%2?Math.floor(gap/2):0);
     for(let j=0;j<=div;j++){
      const u=j/div*2-1,a=s*(angle+u*1.221/band);
      const n=b.p.length/3,h=1-u*u;
      vertex(pos(center-gap*.5,a,.983),pal[0],a,0);
      vertex(pos(center+1,a,1.014+.039*h),pal[1].clone().lerp(pal[2],.313+.627*h),a,.53);
      vertex(pos(center+1+Math.round(h*(gap-1)),a,1.029+.056*h),pal[2].clone().lerp(pal[3],.19+.511*h),a,1);
      if(j){connect(n+1,n,3);connect(n+2,n+1,3)}
     }
    }
    const root=pos(i,PI,.819),end=root.clone().addScaledVector(f.axis,-r*1.099).addScaledVector(f.dir,r*.813).add(V(0,.063,-.059));
    const mid=root.clone().lerp(end,.484).addScaledVector(f.axis,-.055);
    const points=[[...root.toArray(),r*.234],[...mid.toArray(),r*.419],[...end.toArray(),0]];
    plume(frame,azure?mane:flame,points,.583);
   }
   if(azure)for(const s of leftRight)for(const front of [true,false]){
     const p=V(...path[front?2:6]),limb=mirror(frame,s,s*p.x,p.y,p.z);
     limb.userData.staticFeather=false;
     const w=front?.529:.414,h=front?-.296:-.403;
     tube(limb,skin,[[0,0,0,.088],[.194,-.157,-.064,.132],[.316,-.259,-.096,.091],
      [w*.875,h-.033,.075,.068],[w,h,.216,.063]],1,4,13,16);
     oval(limb,jade,w,h,.227,.098,.064,.095,4);
     for(let j=-1;j<=1;j++)horn(limb,[[w+j*.038,h,.26,.034],[w+j*.089,h+.014,.333,.028],
      [w+j*.114,h-.041,.386,.017],[w+j*.107,h-.117,.381,0]],ivory);
     horn(limb,[[w-.039,h,.186,.032],[w-.136,h-.071,.233,.021],[w-.119,h-.099,.269,0]],gold);
     for(let j=0;j<3;j++)plume(limb,j===1?pearl:blue,[[.234,-.204,-.021,.013],
      [.329,-.17+j*.035,-.106,.054],[.403+j*.037,-.167+j*.067,-.218,.044],[.491+j*.037,-.116+j*.063,-.398,0]],.631);
     if(!baby){
      for(let j=0;j<4;j++){
       const u=j/3,x=.143+u*.181,y=-.111-.137*u,z=-.061-.035*u;
       plume(limb,j%2?jade:blue,[[x-.073,y+.017,z,.022],[x,y+.067,z+.031,.087],
          [x+.041,y+.071,z+.087,.059],[x+.13,y+.025,z+.041,0]],.56,4);
      }
      const wrist=still(group(limb,w*.949,h,.144));wrist.rotation.y=.397;
      loop(wrist,0,0,0,.079,.081,.013,0,gold,16);
      if(high)loop(wrist,0,0,-.043,.082,.084,.007,0,ivory,16);
     }
     bones.push({u:limb,s,fore:front?1:-1,swim:true});
   }
   const last=path.at(-1);tail.position.set(...last.slice(0,3));
   const tailPoints=azure&&high?
    [[0,0,0,.092],[.133,-.134,-.257,.087],[.479,-.036,-.311,.123],[.732,.304,-.193,.116],[.769,.734,-.07,.085],[.686,.987,-.092,.049],[.581,1.091,-.141,0]]:
    azure?[[0,0,0,.092],[-.227,-.212,.049,.076],[-.559,-.232,.196,.059],[-.804,-.034,.316,.044],[-.77,.274,.247,0]]:
    [[0,0,0,.11],[-.156,.027,.342,.102],[-.021,.261,.569,.079],[.147,.396,.533,.048],[.201,.489,.382,0]];
   tube(tail,skin,tailPoints,1,4,16,24);
   if(!azure||high){
    for(let i=0;i<8;i++){
     const a=.046+.081*i;
     const f=profile(tailPoints,a),r=f[3];
     const band=[a-.014,a,a+.014].map(t=>{const p=profile(tailPoints,t);p[3]*=1.066;return p});
     tube(tail,i%3===0?bronze:azure?jade:flame,band,1,3,10,3);
     const [x,y,z]=f;
     for(const s of leftRight)plume(tail,azure?ice:flame,[[x+s*r*.47,y,z,.02],[x+s*r*.83,y+.074,z-.014,r*.516],
       [x+s*r*1.37,y+.121,z-.046,r*.342],[x+s*r*1.344,y+.206,z-.121,0]],.66);
    }
   }
   const tip=tailPoints.at(-1);
   if(azure&&high){
    // 化形后潮尾绕到身侧，末端一束海浪状的分叉长鳍。
    for(let i=0;i<8;i++){
      const u=i/7,fin=group(tail,.687,.314,-.189,'潮鳍');
      const p=[[.008,.013,0,.052],[.066+.147*u,.303,-.034*u,.116],
       [.088+.416*u,.747-.225*u,-.172*u,.124],[.046+.525*u,.993-.4*u,-.095*u,.077],
       [-.077+.668*u,1.233-.471*u,.008,.031],[.043+.785*u,1.378-.612*u,.046,0]];
      silk(fin,i%3===0?pearl:i%3===1?blue:jade,p,.594,i%2?jade:pearl);
      if(i%2===0)line(fin,p.map(([x,y,z])=>[x,y,z+.042]),.008);
      waves.push({o:fin,phase:i*.541});
    }
    for(const s of leftRight){
     const ribbon=mirror(neck,s,.146,-.054,-.218);
     plume(ribbon,pearl,[[0,.003,0,.004],[.116,.056,-.324,.035],[.306,-.106,-.632,.051],[.319,-.349,-.991,.039],[.441,-.381,-1.198,.022],[.554,-.299,-1.32,0]],.465);
    }
   }else for(let j=-2;j<=2;j++){
    const [x,y,z]=tip;
    plume(tail,j===0?gold:mane,[[...tailPoints[2].slice(0,3),.038],[x-.025,y-.121,z+j*.046,.084],
     [x+j*.117,y+.066,z+j*.051,.06],[x+.136+j*.168,y+.294-.04*abs(j),z+j*.063,0]]);
   }
   if(azure&&!baby){
    const orb=group(frame,-.468,.658,.7,'潮珠');
    if(high){
      orb.scale.setScalar(1.34);loop(orb,0,0,0,.143,.111,.008,.621,gold,28);
      for(let j=0;j<3;j++)dot(orb,white,.112*cos(j*turn/3),.092*sin(j*turn/3),.051,.019);
    }
    medallion(orb,0,0,0,.101,blue);
     gestures.push((t,b,k)=>{orb.position.y=.629+.041*b+.149*k;orb.position.z=.732+.238*k});
    oval(orb,blue,0,0,0,.098,.098,.098,4);waves.push({o:orb,phase:0});
   }
   if(!azure&&high){
     const disk=group(frame,.011,1.214,-.541,'日蚀');
     loop(disk,0,0,0,.984,.984,.016,0,blood,62);
     loop(disk,0,0,0,.937,.937,.008,0,gold,61);
     for(let i=0;i<12;i++){
      const a=i*turn/12,u=cos(a),v=sin(a);
      const dial=still(group(disk,.969*u,.969*v,0));dial.rotation.z=a-PI/2;
      if(i%3===0){
       gem(dial,0,.023,.013,.054,i===0||i===6?ice:sun);
       for(const s of leftRight)plume(dial,bronze,[[s*.069,-.01,0,.009],[s*.047,.078,0,.029],
        [0,.137,0,.021],[0,.197,0,0]],.561,3);
      }else plume(dial,gold,[[0,-.069,0,0],[0,.013,0,.021],[0,.076,0,0]],.714,3);
      if(i%3!==0)line(dial,[[-.161,-.109,0],[0,-.083,.005],[.163,-.112,0]],.008,flame);
     }
     accessories.push(disk);
   }
   hand.position.set(.521,.947,.422);
 }


 function vermilion(){
   const feather=scope.LingShanhai.wingBrush(A);
   const cinnabar=[0x45102b,0x911124,0xe53317,0xfd8e27,0xffdb80],
    red=[0x280e27,0x671030,0xbb1824,0xf43a11,0xfe9a39],
    cream=[0x8c321b,0xef7222,0xffbe66,0xffefbd];
   const breast=group(frame,0,.998,0,'丹胸');
   loft(breast,[0x44112c,0x971c23,0xe64b12,0xffbc53,0xffebad],[
    [-.444,0,0,-.196],[-.273,.186,.253,-.117],[0,.298,.352,0],[.191,.247,.286,.097],
    [.329,.178,.208,.172],[.496,.139,.164,.286],[.672,.141,.129,.367],[.719,0,0,.372]],0,25,24);
   neck.position.set(0,1.654,.397);head.scale.setScalar(baby?1.272:1.034);
   loft(head,cream,[[-.227,0,0,.014],[-.151,.179,.191,.047],[0,.233,.247,.016],
    [.127,.202,.228,-.028],[.219,.138,.187,-.093],[.273,0,0,-.124]],0,24,18);
   plume(head,bronze,[[0,.013,.157,.082],[0,.023,.274,.087],[0,-.004,.358,.051],[0,-.108,.408,0]],1,3);
   jaw.position.set(0,-.042,.186);
   plume(jaw,ink,[[0,0,0,.072],[0,-.012,.094,.058],[0,-.039,.176,.015]],.554,6);
   for(const s of leftRight){
    const f=mirror(head,s);
    plume(f,red,[[.039,.024,.219,.019],[.153,.016,.143,.091],[.19,.052,.026,.097],[.307,.103,-.168,0]],.697);
    eye(f,[.131,.042,.237],baby?.134:.268,.697,amber);
    silk(f,red,[[.021,.096,.221,0],[.108,.114,.19,.031],[.217,.161,.048,.045],
     [.293,.205,-.135,.018],[.344,.387,-.322,0]],.624,sun);
    for(let i=0;i<4;i++){
     const a=i/3;
     const path=[[s*.048,.152,.078],[s*(.083+.083*a),.261,-.04],
      [s*(.11+.193*a),.254+.216*a,-.303],[s*(.231+.201*a),.163+.457*a,-.602+.114*a]];
     feather(crest,i%2?red:cinnabar,path,.076,1);
     plume(f,i%2?red:ivory,[[.073,-.073,.176,.029],[.192,-.124,.043,.039],
      [.239+.054*a,-.136-.182*a,-.164,.036],[.353+.052*a,-.036-.314*a,-.389,0]],.57);
    }
    const arm=wing(frame,s,.172,1.153,-.014);
    arm.scale.multiplyScalar(choose(.521,.886,1));
    tube(arm,red,[[0,0,0,.11],[.31,.043,-.043,.161],[.553,.189,-.093,.131],
     [.754,.443,-.11,.069],[.86,.774,-.141,0]],1,1,13,16);
    // 翼臂抬起之后腕部再开扇。分组关节而非每羽一个网格，翼缘由十二条不同弧线排出。
    for(let k=0;k<3;k++){
     const tip=group(arm,.367,.12,-.137,'朱雀腕');
     for(let j=0;j<4;j++){
      const u=(k*4+j)/11;
      const x=.481+1.213*sin(2.427*u),y=-.576+2.113*pow(u,1.437),z=-.247-.263*sin(PI*u);
      const points=[[.066+.352*u,.076+.123*u,-.091],[.254+.429*u,.092+.236*u,z*.452],
       [.432+.817*sin(u*2.186),y*.42+.16*u,z],[x*.944+.107,y*.805+.069*u,z-.071],
       [x-.197*pow(u,3),y,z-.11]];
      feather(tip,k===2?red:j%2?cinnabar:red,points.map(([x,y,z])=>[x-.367,y-.12,z+.137]),
       .167-.04*u,high&&j%2===0?2:1);
     }
     gestures.push((t,b,c,w)=>{tip.rotation.z=(.038+k*.027)*sin(t*(3.92+w)-.42*k)+.039*k*c});
    }
    for(let row=0;row<3;row++)for(let j=0;j<8;j++){
     const u=j/7,x=(.327+1.045*sin(u*2.082))*(1-row*.187);
     const y=-.38+.992*pow(u,1.454)+.086*row;
     feather(arm,[red,cinnabar,cream][row],
      [[.084+.294*u,.133+.131*u,.027+.046*row],[x*.74,y*.392+.063,.047+.029*row],
       [x,y,-.149+.113*row]],.154-row*.014,row===2?0:1);
    }
    line(arm,[[0,.087,.107],[.281,.167,.147],[.533,.332,.105],[.761,.552,.044]],.015);
    medallion(arm,.424,.282,.127,.067,sun);
    for(let j=0;j<8;j++){
     const a=j/7;
     const p=[[s*.052,.532-.083*a,.379],[s*(.071+.149*a),.353,.422-.171*a],
      [s*(.106+.136*a),.132,.371-.116*a],[s*(.062+.21*a),-.123+.086*a,.286-.085*a]];
     feather(breast,j<3?ivory:j%2?cream:cinnabar,p,.077,j%2);
    }
    const leg=mirror(breast,s,.112,-.241,.057);
    plume(leg,copper,[[0,0,0,.069],[.033,-.124,-.012,.029],[.048,-.273,.056,.021]],1,3);
    for(let j=-1;j<=1;j++)horn(leg,[[.044,-.241,.057,.017],[.046+j*.043,-.279,.148,.019],[.051+j*.072,-.348,.186,0]],gold);
   }
   fireTuft(crest,0,.196,.03,baby?.224:.519,flame);
   gem(head,0,.15,.167,.029,blood);
   tail.position.set(0,.847,-.163);
   // 尾翎先垂后挑，外翎往两侧翻卷，尖端的碧眼与金边跟着整根羽轴动。
   const total=choose(3,3,5);
   for(let j=0;j<total;j++){
    const u=j/(total-1)*2-1,a=abs(u),o=group(tail,0,0,0,'曳羽');
    const end=[u*(baby?.671:1.235),-1.026+.591*a,-.667+.382*a];
    const p=[[0,0,0],[u*.376,-.227,-.357],[u*.573,-.578,-.528],
      [u*.864,-.976+.106*a,-.652+.193*a],end,[end[0]+u*.206,end[1]+.278-.497*(1-a),end[2]+.025]];
     feather(o,j%2?cinnabar:red,p,.149-.026*a,2);
     if(!compact){
      const edge=p.map(([x,y,z],i)=>[x-.027*u,y,z+.082,i===0||i===5?0:i===3?.036:.019]);
      plume(o,j%2?cream:flame,edge,.49,3);
     }
    const [x,y,z]=end;
    plume(o,gold,[[x*.861,y-.129+.247*(1-a),z+.138,0],[x,y,z+.138,.091],[x+u*.091,y+.164-.318*(1-a),z+.078,0]],.47,3);
    oval(o,patina,x,y+.012,z+.165,.053,.068,.052,4);
    dot(o,white,x-.017,y+.046,z+.214,.013);
    gestures.push((t,b,k)=>{
     o.rotation.x=.114*sin(t*2.28+j*.461)+k*.131;
     o.rotation.y=.041*cos(t*1.711+j*.533);o.rotation.z=.068*b-.146*u*k;
    });
   }
   if(high){
    const ring=group(frame,0,1.647,-.507,'日轮');
    for(let j=0;j<2;j++)loop(ring,0,0,0,.607+j*.061,.607+j*.061,j?.009:.017,0,sun,46);
    for(let i=0;i<12;i++){
     const a=i*PI/6,o=still(group(ring,.664*cos(a),.664*sin(a),0));
     o.rotation.z=a-PI/2;
     plume(o,i%2?gold:flame,[[0,-.042,0,.011],[0,.013,0,.037],[.039,.104,0,.023],
      [.007,i%2?.141:.223,0,0]],.46,3);
    }
    accessories.push(ring);
   }
   mouth.position.set(0,-.063,.421);top.position.set(0,.765,0);hand.position.set(.235,.733,.235);
 }
 if(serpent)dragon();
 else if(bird)vermilion();
 else{
  const {hip,length}=quadruped();
  if(ox)mask();else beastHead();
  beastTail();
  for(const s of leftRight){
   if(cat||lion){
    const arm=wing(frame,s,.154,hip+.194,.064*length);
    if(cat){arm.scale.multiplyScalar(choose(.453,.748,.901));bat(arm)}
    else{
      // 金缘翡翠翼与金鬃错开，次级飞羽覆盖羽根，抬掌时能看见完整翼面。
      const feather=scope.LingShanhai.wingBrush(A);
      arm.scale.multiplyScalar(choose(.531,.832,1.047));
      for(let i=0;i<8;i++){
        const f=i/7;
        feather(arm,i===0?gold:i%3===1?jade:patina,[[0,0,0],[.296,.113,-.165],
          [.503+.239*f,.404-.338*f,-.295],[.694+.388*f,.783-.832*f,-.462-.191*f],
          [.67+.46*f,1.043-1.071*f,-.514-.334*f]],.115,i%2);
      }
      for(let i=0;i<5;i++){
       const f=i/4;
       feather(arm,i%2?ivory:gold,[[.015,.034,.03],[.328,.218-.065*f,-.077],
        [.554+.302*f,.639-.627*f,-.301]],.084,0);
      }
      line(arm,[[0,.066,.094],[.213,.184,-.055],[.45,.42,-.19],[.62,.729,-.346]],.024);
    }
    if(lion)ear(mirror(head,s,.235,.213,.041),.76);
   }else{
    const flap=wing(head,s,deer?.188:.302,deer?.103:.182,-.104);
    if(ox){
      for(let i=0;i<3;i++)horn(flap,[[.133,.033-i*.103,-.041,.079],[.259,-i*.091,-.122,.057],[.352,.04-i*.106,-.292,0]],mint);
    }else ear(flap,deer?1.16:.817);
   }
  }
  if(high){
   if(boar||ox){
    for(let i=0;i<5;i++){
      const o=still(group(frame,0,hip+.333,.151-i*.166));
      horn(o,[[0,0,0,.073],[0,.136,-.06,.067],[0,.314-.033*i,-.168,0]],boar?copper:mint,1);
    }
   }
   if(ox){
     // 仿古铜面上方饰回纹脊，两道副角与嘴部错开。
     for(const s of leftRight){
       const f=mirror(crest,s);
       horn(f,[[.137,.327,.134,.078],[.224,.472,.073,.099],[.287,.662,.028,.058],[.271,.763,.061,.033],[.208,.846,.097,0]],mint,3);
       line(f,[[.048,.34,.293],[.042,.515,.216],[.157,.531,.149],[.198,.452,.143],[.113,.417,.212],[.074,.47,.228]],.019);
     }
     gem(crest,0,.456,.227,.072,amber);
   }else if(lion){
     // 金珠依次划过背后的弧线，避开脸与抬起的前爪。
     const n=group(frame,0,hip+.353,-.411,'三瑞');
     for(const s of leftRight){
      const o=mirror(n,s);
      line(o,[[0,1.304,0],[.395,1.231,.021],[.779,1.056,.016],[1.038,.76,0],[1.098,.464,-.087]],.009);
      for(let j=0;j<3;j++){
       const f=j/2;
       plume(o,j%2?patina:gold,[[.158,.684,.029,.039],[.395,.744,.031,.083],
        [.713,.937+.143*f,.032,.066],[.826,.994+.179*f,.013,.024],[.786,1.086+.183*f,-.053,0]],.489,3);
      }
     }
     for(let i=0;i<3;i++){
      const a=PI*(.205+.295*i),x=1.244*cos(a),y=1.348*sin(a);
      const q=group(n,x,y,0,'金珠');
      gestures.push((t,b,k)=>{q.position.y=y+.042*sin(2.34*t+i*1.82)+.098*k;q.rotation.z=t*(i%2?-.291:.291)});
      oval(q,sun,0,0,0,.104,.104,.104,3,0,0,18,14);
      loop(q,0,0,0,.137,.137,.01,0,copper,29);
      loop(q,0,0,0,.166,.166,.009,.31,gold,29);
      gem(q,0,0,.096,.034,jade);
     }
     for(const s of leftRight){
      const o=mirror(crest,s);
      horn(o,[[.174,.243,.007,.084],[.262,.437,-.067,.096],[.347,.611,-.228,.054],[.324,.833,-.286,.041],[.208,.948,-.267,0]],jade,3);
     }
     waves.push({o:n,phase:.67});
   }else if(deer){
     // 法轮两侧的秤盘各自悬垂；判罚时一低一高，停手后回正。
     const n=group(frame,0,1.358,-.15,'法轮');
     loop(n,0,0,0,.762,.762,.015,0,gold,48);
     loop(n,0,0,0,.696,.696,.006,0,ice,46);
     for(const s of leftRight){
      const f=mirror(n,s);
      line(f,[[0,.747,.023],[.293,.624,.035],[.625,.315,.041],[.804,.221,.039],[.984,.26,.061]],.019);
      plume(f,ice,[[.574,.426,0,.037],[.803,.388,0,.052],[.925,.485,0,0]],.66,4);
      gem(f,.826,.24,.051,.041,ice);
      const pan=group(n,s*.906,.247,.043,'衡盘');
      for(const k of leftRight)line(pan,[[0,0,0],[k*.107,-.293,0],[k*.144,-.403,.022]],.006);
      loft(pan,bronze,[[-.492,.025,.024,0],[-.456,.117,.112,0],[-.408,.153,.144,0],[-.402,0,0,0]],3,14,9);
      gem(pan,0,-.377,0,.058,ice);
      gestures.push((t,b,k)=>{pan.rotation.z=-n.rotation.z+.054*sin(t*2.7+s);pan.position.y=.247+.023*sin(t*2+s)});
     }
     gestures.push((t,b,k)=>{n.rotation.z=b*.042-k*.194});
   }
  }
 }
 const built=A.finish(),flight=serpent||bird;
 g.traverse(o=>{
   if(!o.isMesh)return;
   let node=o.parent;
   while(node&&!node.userData.part)node=node.parent;
   o.userData.part=node?.userData.part||'belly';
 });
 const bounds=K.bounds(g),span=bounds.getSize(V()),scale=min(choose(1.47,1.955,2.218)/span.y,choose(2.18,2.647,2.918)/max(span.x,span.z));
 g.scale.setScalar(scale);
 const baseY=-bounds.min.y+.014;
 frame.position.y=baseY;
 const lift=flight?choose(.129,.161,.195):0;
 const yaw=serpent?-.419:bird?-.124:ox?-.176:-.388;
 frame.rotation.y=yaw;
 let phase=.45,glide=0,cast=0,cycle=0;
 function update(t,dt=.016,state={}){
   dt=min(.08,max(0,dt));
   glide+=((state.sleep?0:min(1,(state.walkSpeed||0)*1.59))-glide)*(1-Math.exp(-dt*9));
   cast+=((['lunge','cast','flap','cheer','buff'].includes(state.act)?1:0)-cast)*(1-Math.exp(-dt*8));
   phase+=dt*(state.sleep?.37:1);cycle+=dt*(6.4+glide*3.1);
   const breath=sin(phase*2.08),roll=sin(cycle)*glide;
   frame.position.y=baseY+(flight?.033*breath:.009*abs(roll));
   neck.rotation.set(.024*breath+.053*glide-.136*cast,.063*sin(phase*1.42)+.061*roll,.027*breath);
   for(const {u,s,fore,swim,hip,foot,frontHigh} of bones){
     const f=cycle+(s===fore?0:PI),k=max(0,sin(f));
     if(swim){u.rotation.x=.215*sin(phase*1.832+fore)+.173*cast;continue}
     const rise=(.099*k*k-(frontHigh?.23:0))*glide;
     u.scale.y=1-rise/hip;
     u.rotation.x=glide*.169*cos(f);
     foot.rotation.x=-u.rotation.x+glide*k*.196;
   }
   for(const {ctrl,local,s} of fans){
     const open=(s*ctrl.rotation.z-(bird?.42:.06));
     local.rotation.z=s*(bird?.222*sin(phase*(3.92+glide*2))+.419*open+.325*cast:cat||lion?.064*breath+.175*open+.204*cast:.147*open+.073*breath);
     local.rotation.y=s*((cat||lion?.16:.054)*sin(phase*1.971)+.129*cast);
   }
   for(const a of accessories){
    if(a.name==='金钱')a.visible=glide<.136;
    else a.rotation.z=phase*.143;
   }
   for(const {o,phase:k,blink} of waves){
    if(blink)o.scale.x=.814+.177*breath+.123*cast;
    else o.rotation.set(.153*sin(phase*2.24+k),.159*cos(phase*1.703+k),.066*breath);
   }
   tail.rotation.z=.115*sin(phase*1.91)+roll*.119;
   for(const fn of gestures)fn(phase,breath,cast,glide,state);
 }
 let disposed=false;
 g.userData.dispose=()=>{
  if(disposed)return;disposed=true;
  built.dispose();
  for(const geo of built.geometries.values())geo.dispose();
  g.traverse(o=>{if(o.isMesh&&!o.geometry.attributes.grain){o.geometry.dispose();o.material.dispose()}});
 };
 const height=span.y*scale;
 return {g,body,head,tail,crest,eyes,wings,jaw,hand,mouth,top,blush:[],update,lift,hover:bird,localBreathing:true,
   modelHeight:height,frameY:height*.509+lift,centerY:height/scale*.47,forwardYaw:yaw,walkYaw:yaw,lookK:.456,headDown:.142,
   footprint:baby?.776:1,pitchK:baby?1.17:1,bouncy:ox?.46:flight?.48:.91,trialFraming:true};
}
function register(id,details){
 const pets=scope.LingPets=scope.LingPets||{};
 pets[id]={...details,build:(K,stage,compact)=>build(K,id,stage,compact)};
}
scope.LingMythic={register};
})(window);
