/* 《西山经》天山。浑敦无面目，以悬空的日蚀、四翼和六足表现节拍。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.dijiang = {
    label: '蚀日帝江', name: '太初', element: '风', tier: 'gift',
    voice: { pitch: 620, type: 'sine' },
    egg: { shell: 0xff6945, spot: 0xffd065, glow: 0xffe6a3 },
    hatchLine: '闻此鼓声，万山皆应。',
    lines: {
      head: ['天地未开时，唯有这一声。'], belly: ['听，群山与我同拍。'],
      wing: ['四翼一震，风雷俱起。'], tail: ['余音未散。'], eat: ['纳入混沌。'],
      catch: ['正合节拍。'], win: ['鼓声落，胜负分。'], night: ['日月隐，万籁息。']
    },
    stageNotes: { baby:'赤核初醒，四翼拢住火种。', adult:'六足司律，玄甲内升起黑日。', ascend:'天门洞开，四翼分割昼夜，金轮逆转。' },
    ...window.LingShanhai.model('dijiang', sun)
  };
  const {atelier,wingBrush}=window.LingShanhai;

function sun(T,stage,compact,prepared){
 const A=atelier(T,stage,compact,prepared),{baby,high,group,g,body,anim,profile,tube,loft,oval,wire,loop,gem,dot,thread,hair,finish,ink,gold,white,rand}=A;
 const plume=wingBrush(A),tau=Math.PI*2;
 const cinnabar=[0x4f1029,0xaf1636,0xe83930,0xff8760],garnet=[0x190f27,0x651337,0xc62028,0xff5d2d],
 ember=[0x4b0d1d,0xc83018,0xff8831,0xffda73,0xfff0ac],
 ruby=[0x41031c,0xcc1339,0xffc867],onyx=[0x060721,0x190c31,0x531937,0x741d27],
 amber=[0xa63d11,0xf1951d,0xffed83], ivory=[0x9e5263,0xffceb3,0xffebce,0xfff7e7],
 edge=[0xf05e37,0xfec081,0xffecba],aurum=0xffc670;
 const h=baby?.796:high?1.435:1.168;
 const hull=group(body,0,h,0,'丹囊'),head=group(hull,0,0,0,'日心');
 hull.scale.setScalar(baby?.877:1);
 loft(head,[0x28112a,0x79122e,0xd0182a,0xe94227,0x852030],[
 [-.635,0,0,0],[-.591,.238,.246,0],[-.435,.506,.396,0],[-.161,.614,.512,.006],[.112,.582,.498,.007],
 [.312,.492,.416,0],[.496,.329,.297,0],[.577,.207,.182,0],[.629,0,0,0]],0,60,54);
 // 彼此错开的绒羽贴着背脊和侧腹。前胸留出玄珠的位置。
 for(const s of [-1,1]) {
   const side=group(head);side.scale.x=s;
   for(let j=0;j<12;j++){
     const a=.786+j*.206,x=Math.sin(a),z=Math.cos(a);
     for(let i=0;i<5;i++){
       const y=.38-i*.141+.047*rand(),r=[.424,.541,.603,.627,.618][i],w=r*.88+.096;
       const pal=i<2?cinnabar:i===2?garnet:j%3===0?cinnabar:onyx;
       plume(side,pal,[[x*r*.72,y+.166,z*w*.66],[x*r,y,z*w*.932],[x*(r+.048),y-.116,z*w],
          [x*(r+.036),y-.278-rand()*.065,z*w-.133]],.116,0,[x,0,z]);
     }
   }
   for(let i=0;i<6;i++) {
     const f=group(side,0,.389-i*.046,.154-i*.056);
     const l=.456+.037*i;
     plume(f,i%2?cinnabar:garnet,[[.071,.068,.017],[.269,.104,-.098],[l,.219,-.251],[l+.091,.409,-.363]],.107,1);
   }
   // 双翼分属两个肩关节。上翼直展，下翼内抱，如庙宇的挑檐。
   for(const upper of [true,false]){
     const shoulder=group(hull,s*.416,upper?.146:-.158,-.093,upper?'云翅':'垂翅');
     shoulder.scale.x=s;
     const arm=group(shoulder,0,0,0,'翼臂');
     const scale=(upper?1:.893)*(baby?.574:high?1.126:.886);
     arm.scale.setScalar(scale);
     arm.rotation.y=baby?.44:upper?.249:-.057;
     const n=upper?12:9,fronds=[];
     for(let i=0;i<n;i++){
       const u=i/(n-1),fan=group(arm,.243-u*.175,.097-u*.124,-.031-i*.018,'翎');
       const l=1.069-.392*u+.078*Math.sin(u*4.021);
       const pal=i<2?[0x541931,0xa41f39,0xde361e,0xff9842,0xffe6a1]:
         i%3===0?[0x621139,0xbf2533,0xee482d,0xffb965]:[0x26102d,0x821135,0xdd2834,0xff673a,0xffdda1];
       plume(fan,pal,[[0,0,0],[l*.377,-.061,-.053],[l*.732,.062,-.115],[l*.94,.213,-.16],[l,.423,-.163],[l*.978,.578,-.088]],.128,2);
       if(high&&i%3===0){
        plume(fan,ember,[[l*.81,.138,-.116],[l,.35,-.118],[l,.576,-.107],[l-.101,.832,-.177]],.024,0)
       }
       const base=.422-u*(upper?1.107:1.011);fan.rotation.z=base;fronds.push({fan,i,base});
     }
     for(const face of [-1,1])for(let row=0;row<3;row++){
       const count=10-row;
       for(let j=0;j<count;j++){
         const u=j/(count-1),l=.775-row*.128-u*.204;
         const x=.222-row*.109-u*.161,y=.147-u*.177,z=face*(.078+row*.055)-u*.111;
         const a=.504-u*1.36, ca=Math.cos(a),sa=Math.sin(a);
         const at=(d,h,q)=>[x+d*ca-h*sa,y+d*sa+h*ca,z+q*face];
         const pal=row===0?onyx:row===1?(j%2?garnet:cinnabar):(j%2?ember:ivory);
         plume(arm,pal,[at(0,0,-.088),at(l*.381,-.045,.019),at(l*.76,-.022,.031),at(l,.116,-.032)],.124-row*.012,0);
       }
     }
     wire(arm,gold,[[.046,-.158,.183],[.23,-.064,.231],[.438,.133,.244],[.567,.356,.16]],.009);
     for(let i=0;i<3;i++)gem(arm,.201+i*.103,-.154+.086*i,.234,.026,ruby);
     anim.push((t,dt,state)=>{
       const energy=state.flare||0,beat=Math.sin(t*2.206+(upper?0:1.397));
       arm.rotation.z=upper?(baby?.076:high?.45:.254)+beat*.088+energy*.266:
        (baby?-1.298:high?-1.117:-1.236)+beat*.107-energy*.246;
       arm.rotation.x=beat*.134;
       for(const {fan,i,base} of fronds)fan.rotation.z=base+.036*Math.sin(t*2.206-i*.218)+energy*(.147-i*.021);
     });
   }
   // 六足分别落拍。踝部是金箍，末端是三枚圆趾和暗金短爪。
   for(let j=0;j<3;j++){
     const leg=group(hull,s*(.112+j*.157),-.41+j*.065,.296-j*.235,'踏歌');
     leg.scale.x=s;
     const l=baby?.332:.436;
     tube(leg,[0x931833,0x540f31,0x280f26,0x0d1021],[[0,.106,0,.104],[.036,-l*.302,.048,.132],[.092,-l*.669,.104,.081],[.118,-l,.161,.075]],.919,0,18,24);
     loop(leg,.084,-l*.704,.109,.081,.093,.014,Math.PI*.61);
     loop(leg,.095,-l*.771,.126,.078,.088,.006,Math.PI*.61);
     for(let k=-1;k<=1;k++){
       oval(leg,onyx,.106+k*.051,-l,.174,.046,.069,.083,4,0,0,15,12);
       tube(leg,gold,[[.106+k*.051,-l,.224,.022],[.107+k*.057,-l-.03,.269,.018],[.101+k*.065,-l-.085,.294,0]],.95,3,11,12)
     }
     anim.push(t=>{
       const a=t*3.661+j*1.69+s*1.74;
       leg.rotation.z=s*(.058+j*.354+.095*Math.sin(a));
       leg.rotation.x=.279*Math.cos(a);
     })
   }
   // 脑后鎏金卷云冠
   const crest=group(side,0,.511,0,'云冠');
   crest.scale.setScalar(baby?.588:high?1.04:.893);
   for(let i=0;i<3;i++){
     const x=.083*i,y=.063*i;
     tube(crest,i===0?gold:i===1?onyx:garnet,[[.036,0,0,.049],[.15+x,.163-y,-.016,.065],[.18+x*1.49,.377-y*2,-.146,.045],[.106+x*2.22,.551-y*2.07,-.184,0]],.52,i===0?3:1,16,30)
   }
   wire(crest,gold,[[0,.027,.221],[.135,.121,.137],[.311,.242,.043],[.408,.363,-.033]],.009);
   const jewelLine=group(side,.567,.134,.364,'流苏');
   wire(jewelLine,gold,[[0,0,0],[.12,-.068,.011],[.171,-.224,.022],[.16,-.359,.066]],.007);
   for(let i=0;i<4;i++)oval(jewelLine,gold,.157,-.189-i*.051,.048,.017,.024,.016,3,0,0,12,8);
   gem(jewelLine,.16,-.436,.066,.053,ruby);
   anim.push(t=>{jewelLine.rotation.z=.068*Math.sin(t*2.27+s)});
 }
 // 黑曜内核、火焰经络和悬浮的混沌印。保持没有五官的轮廓。
 const core=group(head,0,0,.544,'蚀日');
 const r=baby?.379:.336;
 oval(core,baby?[0xba1421,0xf95218,0xffd96a]:[0x1e0819,0x0e081e,0x17091e,0x452140],0,0,0,r,r,.169,baby?8:7,0,0,56,36);
 for(const [delta,w] of [[-.008,.015],[.022,.007],[.069,.008]])loop(core,0,0,.058,r+delta,r+delta,w,0,gold,78);
 const petals=group(core,0,0,.019,'金莲');
 for(let i=0;i<20;i++){
   const k=i*Math.PI/10,cs=Math.cos(k),sn=Math.sin(k);
   const at=(a,u,z)=>[cs*a-sn*u,sn*a+cs*u,z];
   const l=i%2?.162:.229;
   plume(petals,i%2?ruby:ember,[at(r-.011,0,.019),at(r+.081,.029,.035),at(r+l*.77,.037,-.011),at(r+l,.012,-.088)],.067,0);
   wire(petals,gold,[at(r,.002,.048),at(r+.079,-.023,.048),at(r+l,.012,-.084)],.005);
   oval(petals,gold,...at(r+.045,0,.067),.019,.019,.019,3,0,0,12,9);
 }
 const symbol=group(core,0,0,.174,'日纹');
 for(let i=0;i<3;i++){
   const face=group(symbol);face.rotation.z=tau*i/3;
   tube(face,ember,[[0,0,0,.012],[.057,.069,0,.033],[.043,.133,-.012,.02],[-.043,.183,-.021,.009],[-.126,.133,-.046,0]],.426,3,16,27)
 }
 dot(symbol,0xffee8e,0,0,.013,.028);
 for(let j=0;j<52;j++){
   const a=rand()*tau,d=.081+.214*rand();
   dot(symbol,j%4?0xffb44e:white,d*Math.cos(a),d*Math.sin(a),-.029*d/.29,.0008+rand()*.0034)
 }
 gem(head,0,.568,.218,.088,ruby);
 if(high){
   const halo=group(body,0,h,-.567,'天轮');
   for(const r of [1.046,1.088,1.205])loop(halo,0,0,0,r,r,r>1.1?.005:.009,0,gold,108);
   for(let j=0;j<48;j++){
     const a=j*tau/48,p=(r,w)=>[Math.cos(a)*r-Math.sin(a)*w,Math.sin(a)*r+Math.cos(a)*w,0];
     if(j%4===0){
       tube(halo,gold,[[...p(1,0),0],[...p(1.13,0),.035],[...p(1.324,0),0]],.66,3,8,13);
       dot(halo,white,...p(1.346,0),.008)
     }else wire(halo,gold,[p(1.084,0),p(1.147,.016)],.004,3,5,4);
   }
   anim.push(t=>halo.rotation.z=.078*t);
   for(const s of [-1,1]){
    const silk=group(hull,0,-.32,-.53,'流水绫');silk.scale.x=s;
    for(let i=0;i<3;i++){
      const p=[[.121,0,0,.046],[.376,-.43-i*.046,-.35,.098],[1.04,-.66-i*.112,-.497,.092],[1.492,-.427-i*.182,-.22,.077],[1.696,-.447-i*.194,.236,0]];
      tube(silk,i%2?garnet:cinnabar,p,.148,1,16,42);
      thread(silk,gold,p.map(([x,y,z,w])=>[x,y+w*.65,z+.018]),.008)
    }
    anim.push(t=>silk.rotation.x=.201*Math.sin(t*2.099+s));
   }
 }
 body.rotation.y=-.209;
 anim.push((t,dt,state)=>{
   petals.rotation.z=-t*.131;
   symbol.rotation.z=t*.334;
   hull.position.y=h+.081*Math.sin(t*1.822);
   hull.rotation.z=.061*Math.cos(t*1.883);
   hull.rotation.y=.105*Math.sin(t*1.291);
   head.rotation.x=.031*Math.sin(t*2.14);
 });
 return finish();
}
})();
