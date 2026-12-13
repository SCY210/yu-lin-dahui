/* 演武场山海试用。所有形状由曲线放样，角、面罩、羽扇与尾绫各自随骨架运动。 */
(function(scope){
'use strict';
const {sin,cos,PI,pow,abs,min,max,sqrt}=Math,turn=PI*2;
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
 qiongqi:{skin:[0x181325,0x242439,0x343753,0x555b79],mane:smoke,beard:[0x605365,0xb79c8f,0xeddfc7,0xfaf0df]},
 taowu:{skin:[0x28111d,0x521c21,0x823333,0xb06238],mane:[0x31121e,0x6a2a27,0xd97531,0xf7b064],beard:copper},
 taotie:{skin:[0x12212a,0x1f4241,0x497169,0x919074],mane:mint,beard:ivory},
 xiezhi:{skin:[0x8c8386,0xc0b6b0,0xeee7d8,0xfff5dc],mane:ebony,beard:pearl},
 pixiu:{skin:[0x8c4817,0xe09b38,0xffd77c,0xffedb5],mane:[0x7e370e,0xce731e,0xffc553,0xffed98],beard:ivory}
};
function build(K,id,stage,compact=compactPage){
 const T=K.THREE,A=scope.LingShanhai.atelier(T,stage,!!compact);
 const {V,group,tube,loft,oval,wire,loop,dot,gem,patch,body,g,gold,ink,white,baby,high,profile}=A;
 const {skin,mane,beard}=breed[id],choose=(a,b,c)=>baby?a:high?c:b;
 const serpent=id==='qinglong'||id==='zhulong',bird=id==='zhuque',ox=id==='taotie',
   boar=id==='taowu',lion=id==='pixiu',cat=id==='qiongqi',deer=id==='xiezhi';
 const frame=group(body),neck=group(frame),head=group(neck),jaw=group(head,0,-.09,.24),
   top=group(head),mouth=group(head),crest=group(head),tail=group(frame),hand=group(body);
 const eyes=[],wings=[],bones=[],fans=[],accessories=[],waves=[];
 head.userData.part='head';tail.userData.part='tail';
 const leftRight=[-1,1];
 function mirror(parent,s,x=0,y=0,z=0){
  const o=group(parent,x*s,y,z);o.scale.x=s;return o;
 }
 function wing(parent,s,x,y,z){
  const ctrl=group(parent,x*s,y,z);
  ctrl.userData.s=s;wings.push(ctrl);
  const local=mirror(parent,s,x,y,z);
  local.userData.part='wing';fans.push({ctrl,local,s});
  return local;
 }
 function plume(o,pal,p,d=.54,kind=1,n=10){
  tube(o,pal,p,d,kind,n,max(12,(p.length-1)*4));
 }
 function line(o,p,w=.009,pal=gold){wire(o,pal,p,w,3,7,max(9,p.length*3))}
 function horn(o,p,pal=gold,rings=0){
  tube(o,pal,p,.91,3,14,24);
  for(let i=0;i<rings;i++){
   const k=.14+.127*i;
   tube(o,i%2?copper:gold,[k-.023,k,k+.024].map(t=>{
    const v=profile(p,t);v[3]*=1.09;return v;
   }),.91,3,12,4);
  }
 }
 function medallion(p,x,y,z,r,pal=jade){
  const o=group(p,x,y,z);
  loop(o,0,0,0,r,r,.013,0,gold,24);
  gem(o,0,0,.017,r*.63,pal);
 }
 function eye(o,where,slant=.21,size=1,iris=amber){
  const orbit=group(o,...where);
  orbit.rotation.set(0,.394,slant,'YXZ');orbit.scale.setScalar(size*(baby?1.19:1));
  const lid=group(orbit,0,0,0,'眼睑');eyes.push(lid);
  oval(lid,ink,0,0,0,.111,.063,.029,6,0,0,18,12);
  oval(lid,iris,-.009,-.004,.021,.071,.052,.022,4,0,0,18,12);
  oval(lid,0x160b20,-.018,.001,.04,.027,.046,.012,6,0,0,14,10);
  dot(lid,white,-.044,.019,.053,.011);dot(lid,0xffb459,.017,-.022,.049,.004);
  plume(lid,ink,[[-.105,-.003,.009,.002],[-.045,.049,.026,.014],[.064,.05,.023,.013],[.143,.045,0,0]],.62,6);
 }
 function fireTuft(o,x,y,z,sz,pal=blood){
  for(let i=-1;i<=1;i++){
   const l=sz*(1-.23*abs(i));
   plume(o,pal,[[x,y,z,.014],[x+i*l*.14,y+l*.31,z-.018,l*.167],
     [x+i*l*.29+l*.076,y+l*.652,z-.01,l*.09],[x+i*l*.383-l*.125,y+l,z+.037,0]],.65);
  }
 }
 function faceTufts(o,pal,count,reach,lift,root=.29){
  for(let i=0;i<count;i++){
   const f=i/max(1,count-1),z=.084-.07*f,y=.174-f*.387;
   plume(o,i%3===0?beard:pal,[[root*.775,y,z,.041],[root+.04,y-.045,z-.072,.097],
    [root+reach*.659,y+.016+lift*.43-.144*f,z-.208,.066],
    [root+reach*(1-.197*f),y+lift-.189*f,z-.346-.127*f,0]],.733);
  }
 }
 function ear(o,r=1,inside=0x9c5e51){
   const p=group(o);p.scale.setScalar(r);
   plume(p,skin,[[0,0,0,.058],[.035,.069,-.041,.103],[.115,.141,-.07,.076],[.18,.231,-.158,0]],.54);
   plume(p,[0x412739,inside,beard.at(-1)],[[.023,.047,.034,0],[.064,.097,.008,.057],[.121,.158,-.039,.042],[.163,.207,-.118,0]],.32);
 }
 function paws(o,s,cloven=false){
   if(cloven){
    for(const d of [-1,1])oval(o,gold,d*.038,.061,.014,.041,.064,.091,3,.091*d,0,13,9);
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
   const hip=choose(.494,deer?.895:boar||ox?.586:.679,deer?.936:boar||ox?.702:.748);
   const length=choose(.729,cat?1.18:deer?1.094:1,cat?1.22:1.074);
   const stout=boar||ox,depth=stout?.436:deer?.246:.314;
   const torso=group(frame,0,hip,0);
   torso.scale.set(stout?1.099:1,baby?.89:1,length);
   tube(torso,skin,[[0,.049,.68,0],[0,.042,.486,depth*.81],[0,.018,.247,depth*1.07],
    [0,0,-.106,depth*.88],[0,.031,-.399,depth*.97],[0,.033,-.555,depth*.72],[0,.044,-.667,0]],1.106,0,28,38,[0,1,0]);
   const hy=hip+(baby?.254:deer?.556:ox?.183:boar?.207:lion?.413:.231);
   const hz=length*.49+.158;
   neck.position.set(0,hy,hz);head.scale.setScalar(choose(1.09,1,1.034)*(deer?.798:1));
   tube(frame,skin,[[0,hip-.064,.258*length,depth*.743],[0,hip+.122,.347*length,depth*1.043],
      [0,hy-.127,hz-.128,depth*.84],[0,hy+.026,hz,.161]],1,0,22,23);
   for(const s of leftRight)for(const front of [true,false]){
     const x=(stout?.296:deer?.146:.223),z=length*(front?.332:-.394),u=group(frame,s*x,hip,z);
     const fore=front?1:-1,r=deer?.092:stout?.184:.14;
     const foot=group(u,s*.047,-hip,fore*.071);
     const frontHigh=lion&&front&&s===1&&!baby;
     if(frontHigh)foot.position.y+=.23;
     const y=foot.position.y;
     tube(u,skin,[[0,.169,0,.024],[.009*s,0,0,r*1.126],[s*.036,y*.299,fore*.017,r*1.063],
        [s*.048,y*.57,front?-.057:.132,r*.78],[s*.044,y*.758,front?-.023:-.041,r*.612],
        [s*.047,y+.083,.071*fore,r*.596],[s*.047,y+.044,.071*fore,0]],1.02,0,16,24);
     paws(foot,s,deer);
     if(!baby){
       const band=group(foot,0,.153,front?-.052:.047);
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
     if(frontHigh){
       const coin=group(frame,s*(x+.046),.118,z+.173,'金钱');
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
       const shoulder=group(flank,depth+.025,.051,.23);shoulder.rotation.y=1.12;
       if(stout||lion){
         oval(shoulder,ox?mint:jade,0,0,0,.157,.139,.043,4,0,0,18,12);
         loop(shoulder,0,0,.022,.152,.133,.012,0,gold,25);
         line(shoulder,[[.108,-.079,.053],[.103,.054,.053],[.02,.083,.053],[-.083,.014,.053],[-.053,-.048,.053],[.039,-.039,.053],[.026,.018,.053]],.012);
       }
     }
   }
   if(!baby){
    medallion(frame,0,hip+.061,length*.621,.079,lion||deer?jade:amber);
    if(deer||lion)for(const s of leftRight)line(frame,[[0,hip+.061,length*.621],[s*.121,hip+.14,length*.565],[s*.217,hip+.266,length*.436],[s*.155,hip+.339,length*.353]],.012);
  }
   return {torso,hip,length};
 }


 function beastHead(){
   const w=deer?.302:boar?.389:.394;
   loft(head,skin,[[-.311,0,0,.048],[-.261,w*.588,.197,.09],[-.139,w*.92,.29,.034],[.019,w,.342,.003],[.169,w*.867,.294,-.026],[.28,w*.521,.207,-.064],[.321,0,0,-.071]],0,32,28);
   const length=deer?.552:boar?.478:.427;
   // 鼻梁、上唇与可动下颌。
   tube(head,boar?skin:beard,[[0,.039,.127,.212],[0,-.05,.268,.181],[0,-.088,length-.068,boar?.184:.139],[0,-.11,length,boar?.139:.103],[0,-.11,length+.022,0]],.638,0,20,19,[0,1,0]);
   oval(jaw,beard,0,-.102,.098,.136,.083,length*.342,0,0,0,18,14);
   oval(jaw,0x390e21,0,-.067,.106,.129,.041,length*.336,6,0,0,18,12);
   mouth.position.set(0,-.153,length+.086);
   if(boar){
     oval(head,[0x541925,0xb44b39,0x712921],0,-.071,length,.154,.102,.069,4);
     for(const s of leftRight)oval(head,ink,s*.067,-.072,length+.061,.029,.045,.009,6,.2*s);
   }else{
     oval(head,ink,0,-.072,length+.008,deer?.089:.105,.061,.056,6);
     for(const s of leftRight)oval(head,beard,.081*s,-.133,length-.016,.093,.069,.074,0);
   }
   for(const s of leftRight){
     const f=mirror(head,s);
     eye(f,[w*.521,.048,.282],baby?.088:cat||boar?.363:deer?.112:.214,deer?.864:1,cat?amber:lion?jade:amber);
     plume(f,boar?copper:cat?pearl:mane,[[.064,.093,.321,.008],[w*.469,.139,.321,.041],[w*.803,.191,.221,.067],[w+.042,.252,.051,0]],.639);
     faceTufts(f,mane,baby?3:5,deer?.139:boar?.153:.22,deer?.16:.17,w*.751);
     if(!deer){
       horn(f,[[.133,-.125,.369,.03],[.146,-.182,.397,.022],[.142,-.259,.384,0]],ivory);
     }
     if(boar){
       const r=choose(.59,1,1.197);
       const fang=group(f,.192,-.189,.341);fang.scale.setScalar(r);
       horn(fang,[[0,0,0,.041],[.092,-.041,.033,.077],[.208,.024,.072,.077],
        [.26,.145,.093,.053],[.267,.32,.052,.026],[.224,.429,0,0]],ivory,2);
     }
     if(boar||lion||cat){
       const N=boar?9:lion?8:4;
       for(let j=0;j<N;j++){
        const a=j/(N-1),h=.293-.623*a,x=.118+.206*sin(a*PI);
        const z=lion?-.627:boar?-.783:-.383;
        const col=j%3===0?(lion?sun:boar?copper:pearl):mane;
        plume(f,col,[[x*.69,h*.63,.049,.043],[x+.041,h+.042,-.067,.119],
          [x+.119,h+.144,-.221,.105],[x+.2,h+.267,z*.68,.066],
          [x+.183,h+(boar?.432:.242),z*(baby?.73:1),0]],.68);
        if(lion){
         const q=group(f,x+.089,h+.036,-.151);
         plume(q,mane,[[0,0,0,.067],[.127,.075,.088,.083],[.197,.154,.035,.038],[.147,.204,.014,.025],[.108,.158,.037,.002]],.767);
        }
       }
     }
   }
   if(deer){
    horn(crest,[[0,.207,.142,.08],[0,.386,.216,.063],[0,.604,.302,.038],[0,.852,.471,0]],gold,4);
    if(baby)crest.scale.setScalar(.76);
    for(let i=0;i<8;i++){
     const a=i/7;
     plume(head,i%3?ebony:smoke,[[0,.241-a*.34,-.131,.06],[-.062+.153*a,.376-a*.381,-.246,.092],[.107*sin(i),.426-a*.486,-.549,.082],[.168*cos(i),.339-a*.519,-.79,.039],[.252*cos(i),.405-a*.661,-.92,0]],.681);
    }
    for(const s of leftRight){
      const o=mirror(head,s);
      plume(o,ebony,[[.014,.141,.32,.0],[.088,.195,.247,.067],[.234,.29,.137,.076],[.36,.391,-.203,0]]);
    }
   }else if(lion){
     for(const s of leftRight)horn(crest,[[.139*s,.213,.04,.063],[.199*s,.353,-.084,.078],[.289*s,.398,-.231,.043],[.312*s,.516,-.317,0]],gold,1);
   }else if(boar)for(let i=-1;i<=1;i++)plume(head,copper,[[i*.084,.144,.171,.029],[i*.154,.337,.028,.104],[i*.184,.586,-.211,.069],[i*.288,.742,-.533,0]]);
   if(!baby)gem(head,0,.149,.315,.041,lion||deer?jade:blood);
   top.position.set(0,deer?.965:boar?.834:.67,0);
 }
 function bat(o){
   // 展开的骨翼，翼膜在指骨间向内弯成弧形。
   const ends=[[.252,.056,-.402],[.448,.028,-.443],[.859,.091,-.395],[1.128,.223,-.24],[1.381,.455,-.126]];
   if(high)for(let i=0;i<ends.length;i++){
    const t=i/(ends.length-1);
    ends[i][0]+=.116*t;
    ends[i][1]+=.559*t*t-.07;
    ends[i][2]-=.743*t;
   }
   const start=high?[.586,1.19,-.207]:[.584,.836,-.079];
   plume(o,copper,[[0,0,0,.071],[.316,.361,-.117,.067],[.421,.694,-.127,.058],[...start,.033],[.794,start[1]+.121,start[2]+.106,.001]],1,3);
   for(let j=0;j<4;j++){
    const a=ends[j],b=ends[j+1];
    patch(o,high?[0x211327,0x4c376d,0x736798,0x171427]:[0x211327,0x482039,0x702d46,0x331737],14,16,4,(t,u,v)=>{
      const f=(u+1)*.5,p=V(...a).lerp(V(...b),f);
      p.y+=.161*sin(PI*f);p.z-=.057*sin(PI*f);
      return V(...start).lerp(p,t).add(V(0,.098*sin(PI*t),.067*sin(PI*t)+v*.008*t));
    });
   }
   ends.forEach((p,i)=>{
    const mid=start.map((x,j)=>(x+p[j])*.5);
    mid[1]+=.092;mid[2]+=.067;
    plume(o,i===4?gold:ebony,[[...start,.041],[...mid,.027],[...p,.004]],.81,3);
   });
   if(high){
    const [x,y,z]=start;
    horn(o,[[x,y-.134,z,.042],[x-.025,y+.079,z-.037,.063],[x+.09,y+.236,z-.144,.028],[x+.257,y+.347,z-.32,0]],ivory,1);
    for(let i=0;i<4;i++){
      const t=i/3;
      plume(o,i%2?beard:smoke,[[.067,.106,-.042,.034],[.26,.447-.122*t,-.127,.106],[.391+.158*t,.738-.398*t,-.302-.21*t,.081],
        [.534+.211*t,.913-.518*t,-.711-.277*t,.039],[.669+.276*t,1.107-.566*t,-.792-.409*t,0]],.599);
    }
    for(const [x,y,z] of ends.slice(1))horn(o,[[x-.051,y+.036,z+.037,.026],[x+.048,y-.062,z-.063,.022],[x+.153,y-.101,z-.196,0]],pearl);
   }else horn(o,[[.606,.79,-.062,.026],[.539,.871,.021,.032],[.481,.993,.112,0]],ivory);
 }
 function beastTail(){
   const L=choose(.673,1,1.174);tail.scale.setScalar(L);
   if(deer){
     for(let j=0;j<8;j++){
       const t=j/7;
       plume(tail,j<2?ebony:pearl,[[0,.0,0,.051],[.093*sin(j),.177,-.259,.095],
         [.15*cos(j),.302+.157*t,-.527,.112],[.24*sin(j),.21-.205*t,-.812,.089],
         [.336*cos(j),.096-.224*t,-1.147,.034],[.336*cos(j),.267-.25*t,-1.283,0]],.696);
     }
   }else if(lion){
    plume(tail,mane,[[0,.0,0,.08],[.05,.03,-.31,.066],[.176,.203,-.651,.051],[.266,.493,-.694,.094],
      [.27,.674,-.478,.124],[.179,.576,-.316,.086],[.154,.48,-.41,.03],[.176,.535,-.48,0]],.828);
    for(const s of leftRight)plume(tail,sun,[[.207,.424,-.714,.053],[.216+.12*s,.761,-.599,.083],[.318+.18*s,.704,-.361,.042],[.371+.21*s,.846,-.376,0]]);
   }else if(ox){
    plume(tail,mint,[[0,.01,0,.096],[.01,.176,-.306,.107],[.088,.419,-.372,.076],[.132,.569,-.281,0]],.774,4);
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
    tube(tail,skin,path,.956,0,13,44);
    const [x,y,z]=path[6];
    for(let i=-1;i<=1;i++)plume(tail,i===0?beard:mane,[[x+.06,y+.028,z-.061,.028],[x-.03,y+.019+i*.049,z+.044,.057],[x-.081,y-.069+i*.09,z+.168,.041],[x-.071,y-.23+i*.124,z+.244,0]]);
   }
 }
 function mask(){
   // 夔纹铜面；嘴为真实开口，内壁、上齿和下颚分别成形。
   loft(head,mint,[[-.23,.391,.181,-.156],[-.109,.559,.247,-.091],[.132,.597,.331,-.008],
     [.327,.521,.262,-.059],[.402,.369,.146,-.051],[.43,0,0,-.055]],4,40,26);
   oval(head,[0x230f18,0x5c1524,0x270c17],0,-.136,.247,.429,.229,.072,6,0,0,28,21);
   jaw.position.set(0,-.187,.202);
   loft(jaw,skin,[[-.214,.105,.056,.113],[-.184,.312,.138,.101],[-.095,.416,.186,.078],[-.023,.417,.146,.039],[.041,.218,.048,.018]],4,25,14);
   line(jaw,[[-.363,-.074,.159],[-.199,-.073,.241],[0,-.075,.289],[.199,-.073,.241],[.363,-.074,.159]],.022);
   for(const s of leftRight){
     const f=mirror(head,s),j=mirror(jaw,s);
     eye(f,[.298,.162,.302],.18,1.18,amber);
     horn(f,[[.319,.277,.019,.106],[.526,.361,-.044,.169],[.697,.508,-.067,.142],[.722,.703,.021,.087],[.607,.848,.143,.001]],copper,3);
     plume(f,mint,[[.316,.287,.101,.084],[.532,.372,.099,.111],[.68,.527,.051,.097],[.711,.688,.073,.043],[.603,.834,.137,0]],.647,4);
     const ridge=[[.012,.253,.309],[.147,.208,.361],[.334,.268,.317],[.519,.259,.203],[.57,.387,.179]];
     wire(f,skin,ridge,.077,4,11,22);
     line(f,ridge.map(([x,y,z])=>[x,y+.01,z+.072]),.014);
     line(f,[[.049,.182,.394],[.134,.136,.354],[.137,.329,.32],[.27,.336,.284],[.292,.411,.182]],.015);
     plume(f,mint,[[.397,.127,.225,.113],[.48,.013,.231,.135],[.451,-.129,.241,.124],[.339,-.267,.307,.045]],.783,4);
     line(f,[[.391,-.214,.321],[.525,-.118,.261],[.542,.061,.274],[.437,.067,.349],[.425,-.036,.367],[.477,-.042,.351]],.012);
     horn(f,[[.311,.003,.311,.048],[.296,-.087,.374,.043],[.262,-.202,.364,0]],ivory);
     for(let i=0;i<3;i++){
      const x=.044+.079*i;
      horn(f,[[x,.019,.319,.035],[x,-.018,.351,.032],[x,-.064,.346,0]],ivory);
      horn(j,[[x,-.064,.205,.035],[x,-.031,.207,.026],[x,.015,.19,0]],ivory);
     }
     horn(j,[[.297,-.077,.163,.048],[.334,.01,.198,.032],[.318,.139,.181,0]],ivory);
   }
   oval(head,mint,0,.046,.342,.148,.096,.096,4);
   for(const s of leftRight)oval(head,ink,s*.067,.043,.423,.037,.022,.021,6);
   line(head,[[0,.121,.425],[0,.216,.389],[0,.38,.29]],.022);
   gem(head,0,.318,.341,.049,amber);
   top.position.set(0,.949,0);mouth.position.set(0,-.144,.478);
 }


 function dragonHead(){
  const azure=id==='qinglong';
  loft(head,skin,[[-.236,.091,.14,.084],[-.181,.259,.26,.042],[.021,.336,.323,0],[.238,.268,.256,-.029],[.311,.121,.112,-.071],[.318,0,0,-.074]],4,30,27);
  tube(head,skin,[[0,.039,.127,.186],[0,-.017,.278,.169],[0,-.051,.502,.126],[0,-.064,.608,.137],[0,-.081,.661,.069],[0,-.085,.673,0]],.781,4,22,25,[0,1,0]);
  oval(head,ink,0,-.162,.431,.118,.043,.202,6);
  oval(jaw,beard,0,-.122,.181,.122,.069,.232,0);
  for(const s of leftRight){
   const f=mirror(head,s);
   eye(f,[.173,.067,.267],.377,.983,amber);
   plume(f,azure?gold:copper,[[.048,.078,.328,.017],[.173,.156,.298,.059],[.314,.194,.163,.048],[.426,.32,-.008,0]],.5,3);
   oval(f,ink,.079,.002,.599,.031,.023,.048,6);
   horn(f,[[.104,-.116,.559,.024],[.118,-.183,.557,.019],[.099,-.221,.532,0]],ivory);
   for(let j=0;j<4;j++)horn(f,[[.13,-.11,.448-j*.043,.015],[.132,-.144,.448-j*.043,.01],[.136,-.17,.447-j*.043,0]],ivory);
   faceTufts(f,mane,baby?3:6,.254,.222,.249);
   const p=wing(crest,s,0,0,0);
   if(azure){
    horn(p,[[.124,.162,-.067,.093],[.19,.334,-.203,.063],[.222,.505,-.366,.049],[.348,.658,-.418,.034],[.366,.842,-.49,0]],gold,2);
    horn(p,[[.195,.372,-.243,.053],[.114,.548,-.223,.031],[.13,.683,-.196,0]],gold);
    horn(p,[[.244,.529,-.363,.045],[.243,.655,-.568,.023],[.24,.767,-.629,0]],gold);
    const whisker=group(f,.124,-.082,.514,'龙须');
    tube(whisker,ivory,[[0,0,0,.014],[.246,-.076,.13,.012],[.519,.024,.18,.009],[.67,.226,.173,.006],[.592,.28,.155,.004],[.554,.207,.139,0]],1,1,7,34);
    waves.push({o:whisker,phase:s});
   }else{
    horn(p,[[.147,.151,-.05,.092],[.244,.294,-.201,.097],[.354,.44,-.272,.056],[.352,.641,-.394,.031],[.489,.803,-.496,0]],blood,3);
    horn(p,[[.27,.136,-.068,.068],[.403,.213,-.242,.047],[.481,.345,-.453,0]],copper);
   }
   for(let j=0;j<(baby?3:7);j++){
    const t=j/6;
    plume(f,j%3===0?beard:mane,[[.063,.175-t*.213,-.117,.05],[.158+t*.13,.259-t*.353,-.269,.119],
      [.179+.121*sin(PI*t),.335-t*.54,-.453,.118],[.286,.262-t*.611,-.68,.057],[.365,.402-t*.681,-.819,0]],.752);
   }
  }
  if(azure){
   gem(head,0,.183,.264,.039,blue);
   for(let j=-1;j<=1;j++)plume(jaw,pearl,[[j*.043,-.119,.302,.017],[j*.069,-.221,.269,.046],[j*.141,-.348,.171,.035],[j*.196,-.359,.029,0]],.621);
  }else{
   const eye3=group(head,0,.181,.289,'昼夜竖瞳');eye3.rotation.x=-.432;
   loop(eye3,0,0,.008,.087,.146,.014,0,gold,28);
   oval(eye3,[0xf52407,0xffac20,0xffe66e,0xff6103],0,0,.017,.081,.142,.037,5);
   oval(eye3,0x621017,0,.004,.046,.023,.123,.012,6);
   dot(eye3,white,-.016,.031,.061,.014);
   waves.push({o:eye3,blink:true});
  }
  if(baby)crest.scale.setScalar(.753);
  top.position.set(0,.944,-.074);mouth.position.set(0,-.136,.707);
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
   const rowCount=compact?33:72;
   const frames=[];
   let axis=V(0,0,1);
   for(let j=0;j<=rowCount;j++){
     const t=j/rowCount,[x,y,z,r]=profile(path,t);
     const d=V(...profile(path,min(1,t+.004))).sub(V(...profile(path,max(0,t-.004)))).normalize();
     const side=V().crossVectors(d,axis).normalize();axis=V().crossVectors(side,d).normalize();
     frames.push({p:V(x,y,z),side,axis,r});
   }
   const pos=(i,a,m=1)=>{
    const f=frames[i];return f.p.clone().addScaledVector(f.axis,f.r*cos(a)*m).addScaledVector(f.side,f.r*sin(a)*m);
   };
   const rows=compact?24:32;
   const b=A.raw(frame),offset=b.p.length/3, colors=skin.map(c=>A.C(c)),light=A.C(azure?0xf8e3b2:0xde8041);
   for(let i=0;i<=rowCount;i++)for(let j=0;j<rows;j++){
     const a=j*turn/rows,p=pos(i,a),k=offset+i*rows+j,l=offset+i*rows+(j+1)%rows;
     const c=colors[1].clone().lerp(colors[3],.29+.215*sin(i*.617)+.19*cos(a*3));
     if(cos(a)>.683)c.lerp(light,.941);
     b.p.push(...p.toArray());b.c.push(c.r,c.g,c.b);b.g.push(cos(a),i/rowCount,4,.93);
     if(i)b.i.push(k-rows,k,l,l,l-rows,k-rows);
   }
   const step=compact?3:4;
   for(let i=3;i<rowCount-2;i+=step){
     const f=frames[i],r=f.r;
     line(frame,[-.768,-.41,0,.41,.768].map(a=>pos(i,a,1.011).toArray()),.005,azure?copper:gold);
     for(const s of leftRight){
      if(!compact)for(const a of [1.01,1.517,2.067,2.602]){
       line(frame,[[i,a-.228],[i+1,a],[i,a+.228]].map(([k,b])=>pos(k,s*b,1.013).toArray()),.0038,azure?jade:copper);
      }
     }
     const tuft=pos(i,PI,.853);
     const end=tuft.clone().addScaledVector(f.axis,-r*1.135).add(V(.017,.051,-r));
     plume(frame,azure?mane:blood,[[...tuft.toArray(),r*.252],[...tuft.clone().lerp(end,.446).toArray(),r*.439],[...end.toArray(),0]],.603);
   }
   if(azure)for(const s of leftRight)for(const front of [true,false]){
     const p=V(...path[front?2:6]),limb=mirror(frame,s,s*p.x,p.y,p.z);
     const w=front?.55:.453,h=front?-.34:-.49;
     tube(limb,skin,[[0,0,0,.078],[.198,-.126,-.08,.121],[.314,-.27,-.11,.091],[w,h,.067,.065]],1,4,14,20);
     oval(limb,skin,w,h,.086,.084,.063,.071,4);
     for(let j=-1;j<=1;j++)horn(limb,[[w+j*.038,h,.111,.032],[w+j*.088,h+.016,.193,.026],[w+j*.107,h-.059,.242,0]],gold);
     bones.push({u:limb,s,fore:front?1:-1,swim:true});
   }
   const last=path.at(-1);tail.position.set(...last.slice(0,3));
   const tailPoints=azure&&high?
    [[0,0,0,.092],[.133,-.134,-.257,.087],[.479,-.036,-.311,.123],[.732,.304,-.193,.116],[.769,.734,-.07,.085],[.686,.987,-.092,.049],[.581,1.091,-.141,0]]:
    azure?[[0,0,0,.092],[-.227,-.212,.049,.076],[-.559,-.232,.196,.059],[-.804,-.034,.316,.044],[-.77,.274,.247,0]]:
    [[0,0,0,.11],[-.156,.027,.342,.102],[-.021,.261,.569,.079],[.147,.396,.533,.048],[.201,.489,.382,0]];
   tube(tail,skin,tailPoints,1,4,16,24);
   const tip=tailPoints.at(-1);
   if(azure&&high){
    // 化形后潮尾绕到身侧，末端一束海浪状的分叉长鳍。
    for(let i=0;i<8;i++){
      const u=i/7,fin=group(tail,.7,.362,-.189,'潮鳍');
      const p=[[.008,.013,0,.052],[.066+.147*u,.303,-.034*u,.116],
       [.088+.416*u,.747-.225*u,-.172*u,.124],[.046+.525*u,.993-.4*u,-.095*u,.077],
       [-.077+.668*u,1.233-.471*u,.008,.031],[.043+.785*u,1.378-.612*u,.046,0]];
      plume(fin,i%3===0?pearl:i%3===1?blue:jade,p,.59);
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
    oval(orb,blue,0,0,0,.098,.098,.098,4);waves.push({o:orb,phase:0});
   }
   if(!azure&&high){
     const disk=group(frame,0,1.226,-.581,'日蚀');
     loop(disk,0,0,0,.918,.918,.016,0,blood,68);
     loop(disk,0,0,0,.859,.859,.005,0,gold,64);
     for(let i=0;i<8;i++){const a=i*turn/8;gem(disk,.915*cos(a),.915*sin(a),0,.032,sun)}
     accessories.push(disk);
   }
   hand.position.set(.521,.947,.422);
 }


 function vermilion(){
   const feather=scope.LingShanhai.wingBrush(A);
   const flame=[0x641129,0xcf2016,0xf95712,0xff931e,0xffea9d],red=[0x3c0d23,0xa3112a,0xe42919,0xfc6341],
    cream=[0xa21a10,0xfe8120,0xffc757,0xffefb5];
   const breast=group(frame,0,.837,0);
   loft(breast,[0x700b14,0xd6310d,0xf88a1a,0xffe6a7],[
    [-.461,0,0,-.196],[-.272,.186,.259,-.116],[0,.301,.348,0],[.179,.241,.282,.091],[.325,.168,.182,.161],[.624,.13,.127,.241],[.73,0,0,.274]],0,32,31);
   neck.position.set(0,1.467,.232);head.scale.setScalar(baby?1.236:1);
   loft(head,cream,[[-.219,0,0,.024],[-.146,.178,.182,.059],[0,.224,.251,.014],[.124,.197,.224,-.032],[.207,.105,.173,-.088],[.229,0,0,-.092]],0,27,24);
   plume(head,gold,[[0,.013,.142,.077],[0,.033,.281,.088],[0,.006,.374,.043],[0,-.093,.439,0]],1,3);
   jaw.position.set(0,-.038,.174);
   plume(jaw,copper,[[0,0,0,.063],[0,-.007,.119,.052],[0,-.029,.208,.015]],.546,3);
   for(const s of leftRight){
    const f=mirror(head,s);
    plume(f,red,[[.046,.028,.242,.029],[.167,.036,.208,.073],[.221,.082,.041,.09],[.317,.077,-.212,0]],.706);
    eye(f,[.131,.046,.233],.275,.756,amber);
    for(let i=0;i<4;i++){
      const path=[[s*.034,.103,.08],[s*(.048+i*.051),.2,-.023],[s*(.156+i*.046),.211+i*.061,-.277],[s*(.207+i*.062),.192+i*.106,-.46]];
      feather(crest,i%2?red:flame,path,.062,1);
    }
    const arm=wing(frame,s,.191,1.049,-.019);
    arm.scale.multiplyScalar(choose(.601,.88,1.039));
    tube(arm,red,[[0,0,0,.104],[.291,.016,-.05,.162],[.548,.137,-.097,.142],[.841,.355,-.098,.083],[1.113,.612,-.183,0]],1,1,16,24);
    for(let j=0;j<12;j++){
     const u=j/11;
     const x=.421+u*.932+.225*sin(PI*u),y=-.453+1.54*pow(u,1.49),z=-.267-.197*sin(PI*u);
     feather(arm,j%3===0?flame:red,[[.019+.406*u,.028,-.067],[.218+.344*u,.094+.169*u,z*.37],
      [.294+.879*u,y*.409,z],[x,y,z-.072],[x-.024+.074*sin(PI*u),y+.066*u,z-.103]],.172-.039*u,high?2:1);
    }
    for(let row=0;row<2;row++)for(let j=0;j<9;j++){
     const u=j/8,x=(.267+u*.851)*(1-row*.133),y=-.263+.761*pow(u,1.56)+.142*row;
     feather(arm,row?cream:flame,[[.047+.311*u,.132+.096*u,.041+.023*row],[x*.65,y*.48+.101,.049+.01*row],[x,y,-.13+.089*row]],.126-row*.016,1);
    }
    line(arm,[[0,.069,.096],[.347,.133,.139],[.595,.291,.097],[.939,.557,.044]],.018);
    medallion(arm,.486,.198,.136,.083,jade);
    for(let j=0;j<6;j++){
     const f=j/5;
     feather(breast,j%2?cream:flame,[[s*.069,.512-.133*f,.317],[s*(.114+.121*f),.296,.346-.146*f],[s*(.18+.059*f),.117-.211*f,.307-.119*f]],.084,1);
    }
    const leg=mirror(breast,s,.114,-.244,.052);
    plume(leg,copper,[[0,0,0,.063],[.034,-.121,-.015,.031],[.043,-.27,.065,.023]],1,3);
    for(let j=-1;j<=1;j++)horn(leg,[[.041,-.245,.071,.019],[.046+j*.043,-.282,.167,.018],[.053+j*.068,-.333,.203,0]],gold);
   }
   fireTuft(crest,0,.139,.04,baby?.242:.38,flame);
   tail.position.set(0,.616,-.129);
   const total=choose(3,3,5);
   for(let j=0;j<total;j++){
    const u=j/(total-1)*2-1;
    const o=group(tail,0,0,0,'曳羽');
    const end=[u*(baby?.565:1.04),-.594+.214*abs(u),-1.304+.769*abs(u)];
    const p=[[0,0,0],[u*.293,-.241,-.342],[u*.454,-.687,-.512],[u*.884,-.716+.132*u,-.67],[...end]];
    feather(o,j%2?flame:red,p,.102,2);
    const [x,y,z]=end;
    plume(o,gold,[[x*.86,y-.061,z+.123,0],[x,y,z,.096],[x+u*.11,y+.064,z-.15,0]],.43,3);
    oval(o,jade,x,y+.012,z+.034,.043,.039,.037,4);
    waves.push({o,phase:j});
   }
   if(high){
    const ring=group(frame,0,1.535,-.431,'日轮');
    for(let j=0;j<2;j++)loop(ring,0,0,0,.5+j*.056,.5+j*.056,j?.008:.017,0,sun,58);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      dot(ring,0xffce6b,.555*cos(a),.555*sin(a),0,.017);
    }
    accessories.push(ring);
   }
   mouth.position.set(0,-.047,.465);top.position.set(0,.669,0);hand.position.set(.235,.733,.235);
 }
 if(serpent)dragon();
 else if(bird)vermilion();
 else{
  const {hip,length}=quadruped();
  if(ox)mask();else beastHead();
  beastTail();
  for(const s of leftRight){
   if(cat||lion){
    const arm=wing(frame,s,.154,hip+.184,.099*length);
    if(cat){arm.scale.multiplyScalar(choose(.56,.844,1));bat(arm)}
    else{
      const feather=scope.LingShanhai.wingBrush(A),k=choose(.478,.718,.901);arm.scale.multiplyScalar(k);
      for(let i=0;i<8;i++){
        const f=i/7;
        feather(arm,i===0?gold:jade,[[0,0,.0],[.251,.08,-.167],[.436+.2*f,.287-.21*f,-.381],
          [.627+.18*f,.731-.777*f,-.697-.119*f]],.105,1);
      }
      line(arm,[[0,.057,0],[.211,.154,-.118],[.476,.312,-.354],[.611,.63,-.681]],.026);
    }
    ear(mirror(head,s,.259,.175,-.077),.823);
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
      const o=group(frame,0,hip+.333,.151-i*.166);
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
     const n=group(frame,0,hip+.391,-.264,'三瑞');
     for(let i=0;i<3;i++){
      const a=PI*(.205+.295*i),x=1.244*cos(a),y=1.348*sin(a);
      const q=group(n,x,y,0,'金珠');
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
     const n=group(frame,0,1.397,.062,'法轮');
     loop(n,0,0,0,.637,.637,.011,0,gold,54);
     for(const s of leftRight)gem(n,s*.637,0,0,.053,jade);
     accessories.push(n);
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
   footprint:baby?.776:1,pitchK:baby?1.17:1,bouncy:flight?.48:.91};
}
function register(id,details){
 const pets=scope.LingPets=scope.LingPets||{};
 pets[id]={...details,build:(K,stage,compact)=>build(K,id,stage,compact)};
}
scope.LingMythic={register};
})(window);
