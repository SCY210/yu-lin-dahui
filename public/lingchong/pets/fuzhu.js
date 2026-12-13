/* 《中山经》敖岸之山。四支独立的角，前短后长，角尖凝霜成冰。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.fuzhu = {
    label: '霜冕夫诸', name: '寒川', element: '水', tier: 'gift',
    voice: { pitch: 980, type: 'sine' },
    egg: { shell: 0xe7fff9, spot: 0x318e99, glow: 0x80fced },
    hatchLine: '山川解冻之前，我已听见你的脚步。',
    lines: {
      head: ['别靠太近，霜会沿指尖结冰。'], belly: ['这副冰甲，挡过千年的风雪。'],
      wing: ['北风带来了谁的战书？'], tail: ['跟紧我的足迹。'], catch: ['踏冰而来，分毫不差。'],
      win: ['此路已开。'], night: ['你且歇息，长夜由我守。']
    },
    stageNotes: { baby:'寒潭醒角，初踏霜原。', adult:'背负冰脊，四角擎霜。', ascend:'白鬃化作极光，鹿角托起冰川。' },
    ...window.LingShanhai.model('fuzhu', deer)
  };
  const {atelier,coat}=window.LingShanhai;

function deer(T,stage,compact,prepared){
 const A=atelier(T,stage,compact,prepared),{baby,high,group,g,body,anim,profile,tube,loft,oval,wire,loop,gem,dot,thread,hair,finish,ink,gold,white,rand}=A;
 const fur=[0xbba7a0,0xeee1ce,0xfffcf4,0xfff9f0], winter=[0x7183a3,0xdae4eb,0xfffcf4,0xffffff],plume=[0x829fb0,0xfff4df,0xeaffff,0xa0ebed],
 blue=[0x091b40,0x174478,0x23879e,0x9fe5da], river=[0xefffff,0x93d9df,0x1e8fa7,0x1b4778,0x89e2e1],
 opal=[0x082c50,0x0485a6,0xb7fff2],pale=0xfffff5, azure=0x1d708c;
 const h=baby?.62:high?1.225:1.126, len=baby?.77:1, rise=baby?.57:high?1.03:.963;
 const trunk=group(body,0,h,0,'雪身'),head=group(body,0,h+rise,.791*len,'鹿首');
 head.scale.setScalar(baby?1.131:1.068);
 const nod=high?.031:baby?-.15:.048;
 // 胸骨、腰、髋由一条连续截面塑形
 const torso=group(trunk);torso.rotation.x=Math.PI/2;torso.scale.y=len;torso.scale.z=baby?.9:1;
 const neck=group(trunk,0,0,.427*len,'颈');
 const strokes=[
  [[[0,.014,-.609*len,.317],[0,.011,-.384*len,.278],[0,-.021,-.068*len,.249],
    [0,-.036,.153*len,.306],[0,-.041,.414*len,.32],[0,.034,.51*len,.284]],.081],
  [[[0,.103,.444*len,.256],[0,rise*.397,.51*len,.229],[0,rise*.705,.562*len,.19],
    [0,rise*.928,.684*len,.153],[0,rise,.782*len,.133]],.147]
 ];
 // 由短吻连续过渡到颧骨，面中不拼球
 loft(head,[0xd6c2b9,0xfff0df,0xfff8ee,0xfffff9,0xe5f2ef],[
 [-.245,0,0,.247],[-.225,.083,.115,.269],[-.177,.136,.214,.189],[-.101,.209,.322,.081],
 [-.065,.248,.313,.026],[.012,.269,.291,-.005],[.11,.255,.259,-.029],[.205,.211,.211,-.052],
 [.28,.121,.148,-.091],[.306,0,0,-.116]],0,54,60);
 oval(head,[0x38222b,0x171323,0x404550],0,-.13,.391,.059,.034,.033,6);
 dot(head,0xede8ec,-.018,-.111,.416,.009);
 tube(head,[0x72494a,0x341e2b,0x6f383c],[[-.068,-.187,.377,0],[0,-.18,.404,.003],[.077,-.173,.373,0]],.81,6,9,20);
 const lidGroups=[];
 for(const s of [-1,1]){
  const face=group(head);face.scale.x=s;
  const eye=group(face,.169,.017,.206,'眼');eye.rotation.y=.677;eye.rotation.z=baby?.082:.294;
  const lid=group(eye,0,0,0,'眼睑');lidGroups.push(lid);
  if(baby)lid.scale.setScalar(1.13);
  const goldIris=[0x9cf7f5,0x0cb1c7,0x154567,0x061325];
  oval(lid,0x21172c,.008,0,-.006,.095,.064,.03,6,.05,0,32,20);
  oval(lid,0xffeed9,0,-.004,.003,.088,.054,.029,5,0,0,32,18);
  oval(lid,goldIris,-.012,-.003,.022,.053,.054,.02,4,0,0,30,22);
  oval(lid,[0x101530,0x0b1021],-.016,.008,.036,.031,.041,.013,6);
  dot(lid,white,-.034,.026,.046,.013);
  dot(lid,0xb3ffff,.004,-.027,.042,.006);
  tube(lid,ink,[[-.093,-.012,.013,0],[-.041,.035,.038,.009],[.025,.049,.034,.014],[.087,.038,.009,.014],[.158,.085,-.04,0]],.78,6);
  for(let j=0;j<3;j++)tube(lid,ink,[[.064,.035,.02,.006],[.107,.046+j*.008,.003,.005],[.141-j*.009,.077+j*.018,-.003,0]],.49,6,6,12);
  thread(eye,azure,[[-.087,.067,.002],[-.023,.095,.017],[.081,.113,-.013],[.122,.141,-.046]],.011);
  tube(face,blue,[[.166,-.044,.253,0],[.211,-.049,.183,.009],[.271,-.007,.106,.007],[.283,.048,.052,0]],.49,2);
  for(let j=0;j<3;j++)dot(face,0xebae40,.208+.017*j,-.076+.008*j,.163-.028*j,.008);
  const ear=group(face,.171,.144,-.142,'鹿耳');
  ear.rotation.z=baby?.21:-.04;
  tube(ear,winter,[[0,0,0,.034],[.122,.029,-.035,.089],[.244,.101,-.065,.111],[.374,.198,-.104,.061],[.451,.282,-.106,0]],.585,1,24,34);
  tube(ear,[0x603948,0xbe817c,0xf3b7a1,0x9c7777],[[.075,.012,.029,0],[.184,.068,.017,.07],[.274,.126,-.002,.073],[.397,.224,-.06,0]],.29,1,18,30);
  for(let j=0;j<8;j++){
    const u=rand();
    hair(ear,winter,[[.037,.018,.021,.01],[.102,.038-u*.072,.044,.026],[.181,.061-u*.071,.036,.026],[.191+.083*rand(),.096-u*.105,.032,0]],.61,s,1)
  }
  anim.push(t=>{ear.rotation.x=.066*Math.sin(t*2.7+.3*s)+.18*Math.pow(Math.max(0,Math.sin(t*1.14+s)),24)});
  // 两对鹿角。外角向两侧抽枝，内角高挑，枝头渐变为淡金。
  for(const outer of [true,false]){
   const horn=group(face,outer?.176:.074,outer?.181:.231,outer?-.161:-.046,'玉角');
   horn.scale.setScalar((baby?.38:high?.969:.751)*(outer?1:.79));
   const stem=outer?[[0,0,0,.067],[.084,.18,-.116,.056],[.296,.34,-.204,.047],[.481,.409,-.242,.039],[.656,.574,-.201,.027],[.698,.764,-.102,.017],[.646,.955,.008,0]]
    :[[0,0,0,.053],[.035,.206,.006,.049],[.162,.418,.109,.04],[.221,.621,.119,.026],[.173,.824,.107,.015],[.062,1.031,.076,0]];
   const jade=[0x132745,0x0b4360,0x1b939d,0x89efe5,0xeaffeb,0xe3aa54];
   tube(horn,jade,stem,1,4,20,48);
   for(const at of [.083,.125]){
    const p=profile(stem,at),q=profile(stem,at+.01);
    const band=group(horn,...p.slice(0,3));
    band.quaternion.setFromUnitVectors(A.V(0,0,1),A.V(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize());
    loop(band,0,0,0,p[3],p[3],.009)
   }
   if(outer)for(const [at,dx,dy,dz] of (baby?[[.43,.017,.374,.101]]:[[.234,-.025,.279,-.016],[.379,.08,.409,.108],[.51,.017,.574,.113],[.558,.425,.142,-.006],[.669,.283,.257,.012]])){
     const [x,y,z,r]=profile(stem,at);
     const branch=[[x,y,z,r*.884],[x+dx*.353+.034,y+dy*.253,z+dz*.41,r*.69],[x+dx*.913+.011,y+dy*.631,z+dz*.767,r*.386],[x+dx,y+dy,z+dz,0]];
     tube(horn,[0x137283,0x5cd2d6,0xebf8cc,0xffb84f],branch,1,4,14,25);
     if(high&&dy>.37){
       for(let j=0;j<3;j++){
        const [u,v,w]=profile(branch,.48+.14*j);
        tube(horn,plume,[[u,v,w,0],[u+.044,v+.032,w+.026,.019],[u+.078,v+.092,w+.047,0]],.37,1,10,14);
       }
     }
   }
   if(!baby&&outer){
     const u=profile(stem,.305),v=profile(stem,.701);
     for(const hang of [.132,.201]){
       const p=[];for(let i=0;i<7;i++){const t=i/6;p.push([u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1])-hang*4*t*(1-t),u[2]+t*(v[2]-u[2])+.047*Math.sin(t*Math.PI)])}
       wire(horn,gold,p,.005);
       for(let i=1;i<6;i++)oval(horn,gold,...p[i],.011,.012,.011,3,0,0,10,6);
       if(hang>.15){
         const drop=group(horn,...p[3],'珠坠');
         loop(drop,0,-.026,0,.013,.024,.004);
         gem(drop,0,-.102,0,.036,opal);
         anim.push(t=>{drop.rotation.z=.162*Math.sin(2.5*t+s*.53)});
       }
     }
   }
  }
  // 化形后水绫从肩后绕过身侧，尾梢以不同相位飘起。
  if(high){
   const sash=group(neck,0,.628,0,'流水绫');sash.scale.x=s;
   const pts=[[.109,.109,-.055,0],[.408,.009,-.156,.098],[.647,.095,-.55,.155],
    [.708,.458,-.988,.201],[.691,.657,-1.426,.179],[.638,.639,-1.911,.091],[.614,.791,-2.163,.041],[.615,1.103,-2.225,0]];
   const flowing=[0xdbf8f6,0x235282,0x13859a,0x68dbd3,0xe3fbf9];
   tube(sash,flowing,pts,.294,1,26,70,[1,0,0]);
   for(let j=0;j<5;j++){
     const v=j/4;
     const ribbon=pts.map(([x,y,z,r],i)=>[x+.066*Math.sin(v*4+i),y-r*(.294+v)+.089*Math.sin(i-v)*v*Math.sin(i*Math.PI/7),z+Math.sin(i*Math.PI/7)*.09*v,r*.295]);
     tube(sash,flowing,ribbon,.32,1,11,45,[1,0,0]);
   }
   const lace=pts.map(([x,y,z,r],i)=>[x+.027,y+.454*r,z+.007]);
   wire(sash,gold,lace,.0051,3,7,64);
   const second=group(sash);second.rotation.z=-.34;
   const train=[[.193,.209,-.156,0],[.291,.181,-.355,.083],[.36,.213,-.7,.148],
    [.495,.171,-1.098,.119],[.727,.031,-1.482,.107],[.779,.094,-1.793,.073],[.69,.359,-1.942,0]];
   tube(second,[0x41778a,0xbbe3d3,0xf5ebca,0x7dc7cf,0x197694],train,.287,1,18,53,[1,0,0]);
   anim.push(t=>{second.rotation.x=.108*Math.sin(t*2.013+s+.69)});
   for(let j=0;j<3;j++){
    const [x,y,z]=profile(pts,.449+j*.088);
    const drop=group(sash,x,y-.057,z);
    wire(drop,gold,[[.008,0,0],[.021,-.089,0],[0,-.17-j*.029,.024]],.004);
    gem(drop,0,-.19-j*.029,.024,.021,opal);
    anim.push(t=>drop.rotation.x=.242*Math.sin(t*2.7+j));
   }
   anim.push(t=>{sash.rotation.x=.093*Math.sin(1.7*t+s);sash.rotation.y=.061*Math.cos(t*2.11+s*.37)});
  }

  // 眉心金饰和脸颊柔软的白色毛簇
  wire(face,gold,[[.001,.103,.257],[.071,.153,.211],[.139,.182,.137],[.181,.211,.029]],.006);
  for(let j=0;j<9;j++){
   const u=j/8;
   hair(face,winter,[[.166,-.049-u*.066,.097,.012],[.238,-.078-u*.065,.075,.039],[.293,-.064-u*.094,-.033,.036],[.325+.046*rand(),.034-u*.189,-.155-.06*rand(),0]],.637,s,3);
  }
  // 柔毛自耳后沿颈侧下垂，内层托起肩线，外层只在末端分开。
  for(let row=0;row<3;row++){
   const mantle=group(neck,0,rise-.065,.134,'鬃层');mantle.scale.x=s;
   const cols=baby?6:9;
   for(let j=0;j<cols;j++){
    const u=j/(cols-1),y=-u*rise*.65+.073*rand(),x=.147+.071*u;
    const spread=x+.081+.074*rand()+.04*row;
    const z=.119-row*.107-u*.143;
    const d=(high?.683:.382)*(.72+.423*rand())+.139*u;
    const a=rand(),curl=.118*Math.sin(j*1.487+row);
    const color=row===2?river:row===1?plume:j%3===0?winter:fur;
    hair(mantle,color,[[x*.64,y+.124,z,.012],[x*.98,y-.01,z-.029,.084],[spread*.84,y-.128,z-d*.32,.094],[spread-.026,y-.228-.031*a,z-d*.68,.056],[spread+.034,y-.203+curl,z-d,0]],.782,s,3);
   }
   anim.push(t=>{mantle.rotation.x=.055*Math.sin(1.78*t-row*.65);mantle.rotation.z=.03*Math.sin(t*1.56-row*.29)});
  }
  for(let row=0;row<3;row++)for(let j=0;j<8;j++){
   const u=(j+.21*rand())/8,x=.012+.195*u,y=.65*rise-row*.134+.014*u+.058*rand(),z=.291-.207*u*u-.028*row;
   const l=(.494+.103*rand())*(baby?.802:1);
   hair(neck,row===2?winter:fur,[[s*x,y+.132,z-.077,.011],[s*x*1.061,y-.041,z+.076,.062],
    [s*x*1.291,y-l*.413,z+.149,.063],[s*x*1.537,y-l*.726+.083*u,z+.199,.046],
    [s*x*(1.71+rand()*.291),y-l+.186*u+.052*rand(),z+.229+.05*rand(),0]],.686,s,3);
  }
  // 颈链、腿部肌肉与分趾蹄
  wire(neck,gold,[[s*.212,rise*.622,.172],[s*.232,rise*.519,.362],[s*.123,rise*.423,.501],[0,rise*.36,.544]],.013);
  // 侧面随肌肉的轮廓过渡到四肢。
  for(const front of [true,false]){
   const x=s*(front?.165:.158),z=(front?.459:-.574)*len;
   const leg=group(trunk,x,0,z,front?'前肢':'后肢');
   const lifted=front&&s===1&&!baby;
   leg.scale.y=h;
   const p=front?lifted?[[0,.221,0,0],[0,.055,0,.123],[0,-.168,.041,.104],[0,-.303,.254,.086],[0,-.347,.42,.061],[0,-.417,.548,.069],[0,-.573,.434,.047],[0,-.774,.37,.056]]
   :[[0,.228,0,0],[0,.059,0,.134],[0,-.174,.023,.114],[0,-.317,.059,.084],[0,-.508,.046,.054],[0,-.608,.033,.042],[0,-.803,.016,.034],[0,-.904,.065,.044]]
   :[[0,.282,0,0],[0,.05,0,.164],[0,-.117,.012,.139],[0,-.291,.099,.128],[0,-.397,.054,.078],[0,-.581,-.12,.06],[0,-.728,-.116,.038],[0,-.902,-.027,.043]];
   if(s<0)for(const n of p)n[2]+=n[1]*.212;
   if(!front){
    p[0][1]=.215;
    p[1][3]=.146;
    p[2][3]=.181;
    p[3][3]=.115;
    if(high)leg.position.z+=.052;
   }
   if(front&&high)leg.position.z-=.072;
   leg.rotation.x=high?(front?(lifted?-.319:-1.028):(s>0?.31:.768)):lifted?-.29:0;
   leg.updateMatrix();
   const coords=p.map(([x,y,z,r])=>{
     const v=A.V(x,y,z).applyMatrix4(leg.matrix);
     return [v.x,v.y,v.z,Math.max(.026,r)];
   });
   for(let i=1;i<coords.length;i++)coords[i][3]*=i>=5?1.162:1.101;
   strokes.push([coords,baby?.082:front?.091:.109]);
   const end=p.at(-1),hoof=group(leg,0,end[1],end[2],'蹄');
   for(const side of [-1,1]){
    const split=group(hoof,side*.022,0,0);
    split.rotation.y=side*.095;
    loft(split,[0x14101a,0x21182d,0x143649,0x295469],[[-.092,0,0,.03],[-.089,.036,.089,.056],[-.065,.038,.086,.049],[-.012,.035,.065,.016],[.034,.024,.046,.006],[.056,0,0,0]],4,18,18);
   }
   loop(hoof,0,.007,0,.055,.064,.006,Math.PI/2);
   const cuffs=[];
   if(high){
    loop(hoof,0,.05,-.012,.055,.063,.004,Math.PI/2);
    for(let i=0;i<5;i++){
      const p=coords[5],q=coords[6],u=.22+i*.056;
      const t=group(trunk,(p[0]+q[0])*.5,(p[1]+q[1])*.5,(p[2]+q[2])*.5);
      cuffs.push([t,t.position.clone()]);
      hair(t,i%2?plume:river,[[0,.047,.006,.003],[s*i*.008,.009,-.092,.034],
        [s*.026,.057,-u*.818,.026],[s*.03,.163-.033*i,-u,0]],.611,s,2);
    }
   }
   if(lifted)hoof.rotation.x=.248;
   // 对角步态：在躯干局部坐标算蹄位，再将同一位移传给连续体表和蹄饰。
   const offset=A.steps[(s>0?2:0)+(front?0:1)];
   const rest=hoof.position.clone(),inverse=leg.quaternion.clone().invert();
   const last=coords.at(-1);
   anim.push((t,dt,state)=>{
     const walk=state.walk||0,angle=(state.step||0)+(s*(front?1:-1)<0?Math.PI:0);
     const gaitHeight=Math.max(0,Math.sin(angle))*.167;
     if(high){
       // 化形腾空时保持前肢舒展，不把悬空的蹄强拉到地面。
       offset.set(0,.097*walk*Math.sin(angle),.173*walk*Math.cos(angle));
     }else{
       offset.set(0,walk*(gaitHeight-h*.903-last[1]),
         walk*((front?.481:-.586)*len-last[2]+(baby?.194:.31)*Math.cos(angle)));
     }
     for(const [cuff,pos] of cuffs)cuff.position.copy(pos).addScaledVector(offset,.87);
     hoof.position.copy(offset).applyQuaternion(inverse).divide(leg.scale).add(rest);
   });
  }
 }
 coat(A,trunk,strokes,h);
 // 眉心的泪滴、胸前的玉佩
 gem(head,0,.115,.251,.035,opal);
 tube(head,gold,[[0,.159,.217,.015],[0,.219,.153,.014],[0,.304,.043,0]],.49,3);
 const pendant=group(neck,0,.36*rise,.552,'坠饰');
 loop(pendant,0,-.064,0,.054,.08,.009);
 gem(pendant,0,-.073,0,.041,opal);
 wire(pendant,gold,[[0,-.141,0],[0,-.187,0]],.006);dot(pendant,white,0,-.187,0,.013);
 for(let j=0;j<10;j++)hair(head,winter,[[0,.199,-.072,.026],[(rand()-.5)*.167,.292,-.116,.066],[(rand()-.5)*.209,.346,-.202,.037],[(rand()-.5)*.263,.396,-.31,0]],.64,1,2);
 const plumeRoot=group(trunk,0,.087,-.747*len,'流苏尾');
 for(let i=0;i<12;i++){
  const t=i/11, tuft=group(plumeRoot,0,0,0,'尾束');
  tuft.rotation.y=.37+(t-.5)*.757;
  const l=(baby?.48:high?1.21:.626)*(.75+.43*rand());
  hair(tuft,i%3?plume:river,[[0,0,0,.072],[0,.016-t*.11,-l*.295,.157],[0,.278-t*.24,-l*.567,.159],[.081,.532-t*.321,-l*.73,.087],[.2,.64-t*.39+.141*rand(),-l,0]],.818,1,7);
  anim.push(time=>{tuft.rotation.x=.071*Math.sin(2.5*time-i*.25)})
 }
 const scale=1;
 body.rotation.order='YXZ';body.rotation.y=high?-.971:-.902;
 anim.push((t,dt,state)=>{
  const blink=Math.max(.035,1-Math.pow(Math.max(0,Math.cos(t*1.94+1.93)),236));
  for(const lid of lidGroups)lid.scale.y=(baby?1.13:1)*blink;
  head.rotation.order='YXZ';
  head.rotation.y=.61+.139*Math.sin(t*.947)+.21*(state.flare||0);head.rotation.z=nod+.032*Math.sin(1.83*t);head.rotation.x=(high?.195:.024)+.046*Math.sin(1.3*t);
  plumeRoot.rotation.y=.134*Math.sin(t*2);
  pendant.rotation.z=.092*Math.sin(2.9*t);
  if(high){body.rotation.x=-.215+.028*Math.sin(1.8*t)-.096*(state.flare||0);body.position.y=.17+.06*Math.sin(1.7*t)}
  body.scale.y=scale+.009*Math.sin(t*2.5);
 });
 return finish()
}
})();
