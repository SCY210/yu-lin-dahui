/* 三种潭兽。与羽林大会的灵宠使用同一套曲面工具，脸、肢节和尾部独立运动。 */
function makeBeast(K,id) {
 const T=K.THREE, A=K.sculpt('ascend',true,false);
 const {R,group,orb,hull,blade,ring,gaze,glow,wisp,filigree,scalePlate,jewel,scute,finish}=A;
 const {g,body,head,jaw,tail}=R, v=K.V, pi=Math.PI;
 const bold=[0x050b22,0x263552,0x386077], gold=[0x883718,0xffbc41,0xfff0a3,0xd58432], pearl=[0x6979ae,0xe5fafa,0xfffcdd];
 const orange=[0x8c270a,0xff8d1d,0xffdc79],ink=[0x03122b,0x151f39], ruby=[0x54172d,0xd83f3c,0xffbf4b];
 const line=(o,col,pts,d=1,mode=2)=>blade(o,'belly',col,pts,d,false,mode);
 const gem=(o,x,y,z,r,col)=>jewel(o,'belly',x,y,z,r,col);
 const ball=(o,col,x,y,z,a,b=a,c=a,mode=2)=>orb(o,'belly',col,x,y,z,a,b,c,mode,20);
 const circles=(o,x,y,z,r,t,col=0xffdb88)=>{let b=ring(o,col,r,t,x,y,z);b.rotation.x=pi/2;return b};
 const legs=[],fins=[];
 R.hover=false;R.lift=0;R.centerY=.85;R.forwardYaw=0;
 if(id==='lamp'){
  // 荷叶伞下，铜灯芯悬在小妖的心口。
  R.hover=true;R.lift=.1;
  head.position.set(0,.76,0);
  hull(head,'head',[0xb0391a,0xe15d1a,0xffc448,0xffe980,0xfe9321,0xc13e1d],
    [[-.42,.07,.07],[-.37,.23,.23],[-.21,.36,.33],[.02,.413,.382],[.22,.366,.33],[.336,.22,.21],[.38,0,0]],28,4);
  for(let i=0;i<10;i++){
    const a=pi*.2*i,ray=group(head);ray.rotation.y=a;
    line(ray,[0x8b3a23,0xba5326,0xffbc4b,0x924428],[[0,-.394,.166,.019],[0,-.235,.322,.016],[0,0,.386,.017],[0,.21,.349,.017],[0,.335,.203,.022]],1);
    line(ray,[0x05353d,0x13655e,0x40b398,0x9fe0a2],[[0,.46,0,.025],[0,.399,.222,.135],[0,.31,.392,.15],[0,.353,.609,.008]],.36,8)
  }
  hull(head,'head',[0x021124,0x0a283a,0x174157],[[.255,.07,.03,.307],[.16,.33,.13,.245],[-.05,.364,.152,.246],[-.22,.226,.083,.262],[-.235,.04,0,.311]],20);
  for(const s of [-1,1]){
    gaze(s,.148,.029,.389,.072,0xffb429,.34,.06,1.36);
    ball(head,[0xff7443],s*.233,-.088,.345,.056,.017,.024,4);
    const fin=group(head,s*.359,-.137,0);fin.userData.s=s;fins.push(fin);
    for(let i=0;i<3;i++)line(fin,[0x046464,0x5bddbf,0xffeca8],[[0,0,0,.035],[s*.131,.19-i*.09,-.063,.089],[s*(.22+i*.035),.23-i*.15,-.12,.025],[s*(.34-i*.014),.336-i*.22,-.22,0]],.5,8);
    line(head,ink,[[0,-.062,.408,.009],[s*.03,-.078,.402,.008],[s*.066,-.053,.397,.003]]);
    ball(head,gold,s*.118,-.37,.075,.075,.076,.082,3)
  }
  circles(head,0,-.385,0,.161,.026);circles(head,0,.372,0,.242,.029);
  gem(head,0,.14,.394,.033,0x61faef);
  const fire=group(head,0,.445,0);
  line(fire,[0xff401e,0xffaa24,0xfff1a2],[[0,0,0,.028],[-.054,.099,0,.119],[.051,.232,.033,.08],[.017,.391,0,0]],.87,4);
  glow(fire,0xffab39,.33,0,.138,0);
  tail.position.set(0,.382,0);
  for(let i=-1;i<=1;i++)line(tail,i?ruby:gold,[[i*.035,0,0,.032],[i*.047,-.128,0,.021],[i*.044,-.234,.049,.036],[i*.106,-.365+Math.abs(i)*.08,.063,0]],.6);
  R.update=(t,dt,s)=>{
    fins.forEach(f=>f.rotation.z=f.userData.s*.24*Math.sin(t*5));
    fire.rotation.z=Math.sin(t*4.2)*.16;fire.scale.y=1+.1*Math.sin(t*6.9);
    tail.rotation.z=.27*Math.sin(t*3);tail.position.y=.38+Math.sin(t*2.9)*.028;
  }
 }else if(id==='crab'){
  // 青岩螯：礁甲开合，石缝中有金色脉络。
  head.position.set(0,.548,.121);
  ball(head,[0x0e2531,0x1e6973,0x47c3b6,0x5ebd96],0,.057,-.123,.646,.46,.54,8);
  hull(head,'head',[0x804527,0xe3ad65,0xffebae],[[ -.295,.12,.08,.2],[-.15,.42,.169,.217],[.03,.47,.12,.299],[.1,.244,.09,.282]],18);
  const armor=group(body,0,.84,-.13);
  R.armor=armor;
  for(let i=0;i<7;i++){
    const a=(i-1)*pi/3,plate=group(armor,i?.411*Math.sin(a):0,i?.012:.166,i?.365*Math.cos(a):0);
    plate.scale.setScalar(i?.294:.349);plate.rotation.set(i?Math.cos(a)*.56:0,.26,i?-Math.sin(a)*.56:0);
    scute(plate)
  }
  for(const s of [-1,1]){
    line(armor,[0x113846,0x2d6872,0x84e7be,0xffdfa0],[[s*.21,.02,-.04,.12],[s*.26,.276,-.035,.152],[s*.315,.468,-.091,.084],[s*.42,.605,-.142,0]],1,8);
    const eye=group(head,s*.282,.163,.321);
    ball(eye,bold,0,0,0,.146,.143,.122);
    gaze(s,.282,.157,.427,.101,0xffb334,.28,.34,.84);
    line(head,gold,[[s*.12,.237,.45,0],[s*.253,.259,.434,.033],[s*.426,.34,.332,.05],[s*.499,.426,.268,0]],.73,3);
    for(let i=0;i<3;i++){
      const leg=group(body,s*.414,.427,.19-.262*i);
      line(leg,[0x053244,0x1f7e82,0x6bbfa0,0x073648,0x132f45],[[0,0,0,.081],[s*.21,.079,0,.093],[s*(.397+i*.04),-.014,0,.091],[s*(.484+i*.012),-.271,0,.05],[s*(.552-i*.017),-.418,.042,.006]],.96,8);
      legs.push(leg)
    }
    const arm=group(body,s*.44,.448,.244);arm.userData.s=s;fins.push(arm);
    line(arm,bold,[[0,0,0,.112],[s*.23,-.032,.04,.113],[s*.31,.11,.15,.142],[s*.32,.275,.232,.115]]);
    ball(arm,gold,s*.26,.03,.085,.127,.127,.132,3);
    const claw=group(arm,s*.315,.315,.29);claw.rotation.z=-s*.12;
    const c=[0x501535,0xcb3b30,0xf56b30,0xffbd59];
    ball(claw,c,0,0,0,.25,.239,.23,8);
    line(claw,c,[[s*.034,.017,0,.148],[s*.102,.235,.018,.155],[s*.071,.411,.043,.09],[-s*.076,.514,.037,0]],1,8);
    line(claw,c,[[-s*.08,0,.058,.094],[-s*.159,.184,.076,.107],[-s*.194,.351,.069,.018]],1,8);
    gem(claw,0,0,.237,.06,0x90fff0);
  }
  gem(head,0,.017,.455,.051,0x5eead2);
  R.update=(t,dt,s)=>{
   legs.forEach((f,i)=>f.rotation.x=.095*Math.sin(t*4+i*1.6));
   fins.forEach((f,i)=>{f.rotation.x=.1*Math.sin(t*2.7+i*2)+.51*s.strike;f.rotation.z=f.userData.s*(.16*Math.sin(t*2+i)-.41*s.strike)});
   armor.rotation.y=.041*Math.sin(t*1.7)
  }
 }else{
  // 潭底月螭。脊线连续，鳞片和背鳍沿同一组局部坐标铺开。
  const blood=id==='blood';
  const skin=blood?[0x320d39,0x731a52,0xab284d,0xfa6144]:[0x0d1336,0x162d58,0x08647f,0x36d5c3];
  const mane=blood?[0x581637,0xe73940,0xff924f,0xffdb87]:[0x095776,0x28b2c6,0x92efe1,0xfff2c3];
  const glowC=blood?0xff7357:0x62f9ee;
  const pale=blood?[0x983445,0xffb48a,0xffe3bf]:[0x48919b,0xb7ecdd,0xfaffdc];
  const stripe=blood?[0x68384c,0xfd8b43,0xffd568]:[0x22677a,0x41bdbc,0xa9ffe3];
  R.worldFacing=true;R.centerY=.99;
  head.position.set(-.42,1.385,.27);head.rotation.y=-.83;
  const curve=new T.CatmullRomCurve3([[-.40,1.31,.23],[.123,1.305,.025],[.298,1.056,-.044],[.107,.848,-.082],[-.245,.68,-.102],[-.459,.433,-.046],[-.29,.274,.204],[.231,.225,.254],[.682,.28,.145],[.925,.57,-.156],[.922,.875,-.34],[.831,1.084,-.441]].map(p=>v(...p)));
  const spine=curve.getSpacedPoints(53);
  const radius=t=>.22+.048*Math.sin(Math.PI*t)-.14*Math.pow(t,2);
  line(body,skin.slice(0,3).reverse(),spine.filter((p,i)=>i%2===0||i===53).map((p,i)=>[p.x,p.y,p.z,radius(i/27)]),1,8);
  for(let i=1;i<53;i++){
    let p=spine[i],d=spine[i+1].clone().sub(spine[i-1]).normalize(),a=i/53,r=radius(a);
    const across=v(0,0,1).cross(d).normalize(),out=d.clone().cross(across).normalize();
    for(let j=-3;j<=3;j++){
      const ang=(j+(i%2?.5:0))*.44;
      const radial=out.clone().multiplyScalar(Math.cos(ang)).addScaledVector(across,Math.sin(ang));
      const pigment=(j===-2&&i%2===0)?gold:j<=-2?pale:(i+j)%3===0?stripe:skin;
      scalePlate(body,pigment,p,d,radial,r,.094);
    }
    if(i%2!==0&&i<48){
      const o=p.clone().addScaledVector(across,r*.82),b=o.clone().addScaledVector(d,.088).addScaledVector(across,r*.51),e=o.clone().addScaledVector(d,.202).addScaledVector(across,r*.99);
      line(body,i%4===1?mane:gold,[[...o.toArray(),.049],[...b.toArray(),.063],[...e.toArray(),0]],.53,6)
    }
  }
  tail.position.copy(spine.at(-1));
  for(let i=-3;i<=3;i++){
    line(tail,i%2?mane:stripe,[[0,-.125,0,.054],[i*.047,.065,-.026,.082],[i*.09-.119,.29-i*i*.014,-.085,.073],[i*.12-.13,.606-i*i*.03,-.027,0]],.53,1)
  }
  const cheek=group(head);
  hull(cheek,'head',skin,[[-.367,0,0,.16],[-.279,.316,.337,.1],[-.023,.479,.432,.018],[.227,.427,.399,-.036],[.34,.265,.279,-.089],[.376,0,0,-.084]],29,8);
  hull(head,'head',pale,[[-.269,.054,.072,.46],[-.215,.19,.228,.456],[-.15,.235,.273,.433],[-.041,.214,.215,.384],[.067,.132,.122,.367],[.123,0,0,.336]],22,7);
  ball(head,skin,0,-.088,.631,.159,.079,.102,8);
  jaw.position.set(0,-.241,.245);
  ball(jaw,pale,0,-.034,.213,.178,.068,.236,7);
  R.mouth.position.set(0,-.205,.717);
  for(const s of [-1,1]){
    const cut=(o,c,path,depth=.6,mode=0)=>line(o,c,path.map(([x,...rest])=>[s*x,...rest]),depth,mode);
    gaze(s,.273,.017,.379,.096,blood?0xff5029:0xffae22,.62,.22,.66);
    ball(head,ink,s*.081,-.074,.715,.036,.021,.022);
    cut(head,ink,[[0,-.205,.678,.004],[.124,-.219,.671,.011],[.222,-.21,.493,.011],[.256,-.154,.368,.001]]);
    cut(head,pearl,[[.146,-.194,.621,.031],[.158,-.252,.625,.025],[.162,-.298,.612,0]],1,3);
    cut(head,gold,[[.078,.022,.453,0],[.214,.147,.396,.056],[.412,.2,.26,.049],[.554,.347,.167,0]],.75,3);
    cut(head,mane,[[.147,.11,.414,.014],[.269,.204,.365,.061],[.411,.284,.227,.039],[.54,.456,-.029,0]],.7,0);
    for(let i=0;i<5;i++){
      cut(cheek,i%2?mane:pale,[[.25,.211-i*.077,.08,.138],[.426,.251-i*.066,-.041,.131],[.529+.035*i,.29-i*.094,-.252,.088],[.591+.051*i,.462-i*.107,-.534,0]],.54,0)
    }
    cut(head,skin,[[.3,.15,-.134,.133],[.427,.292,-.235,.089],[.59,.396,-.31,0]],.5,8);
    const horn=group(head,s*.223,.283,-.072);
    cut(horn,gold,[[0,-.044,0,.113],[.09,.154,-.08,.09],[.151,.36,-.219,.059],[.249,.493,-.364,.035],[.274,.696,-.44,0]],.88,3);
    cut(horn,gold,[[.101,.216,-.114,.07],[.052,.383,-.15,.047],[.076,.537,-.166,0]],.91,3);
    cut(horn,gold,[[.198,.448,-.287,.039],[.354,.532,-.332,.035],[.411,.645,-.356,0]],.89,3);
    ball(horn,mane,0,.025,-.024,.119,.083,.108,8);
    const whisker=group(head,s*.181,-.15,.595);fins.push(whisker);
    cut(whisker,[0xffcc66,0xffefa8,0xfffcd3],[[0,0,0,.019],[.224,-.096,.051,.016],[.467,-.062,.124,.012],[.522,.13,.032,.009],[.473,.213,-.049,0]],.91,4);
    for(let j=0;j<3;j++){
      cut(jaw,pale,[[j*.057,-.024,.274,.041],[j*.052,-.15,.287,.043],[.04+j*.072,-.219,.253,.03],[.083+j*.069,-.332+.045*j,.138,0]],.64)
    }
    const claw=group(body,.044+s*.171,1.129,.098+s*.12);legs.push(claw);
    cut(claw,skin,[[0,.08,0,.081],[.108,-.079,.089,.092],[.047,-.191,.22,.066],[.058,-.214,.34,.072]],1,8);
    ball(claw,gold,s*.06,-.194,.289,.076,.046,.078,3);
    for(let i=-1;i<=1;i++){
      cut(claw,pale,[[.06,-.211,.305,.04],[.06+i*.069,-.266,.404,.031],[.04+i*.089,-.223,.48,0]],.86,3);
    }
  }
  for(let i=-2;i<=2;i++)line(head,mane,[[.055*i,.215,-.218,.16],[i*.072,.398,-.23,.119],[i*.061,.5,-.35,.067],[i*.092,.62-.045*i*i,-.56,0]],.56,0);
  gem(head,0,.211,.321,.093,blood?0xff4b28:0x24ecd9);
  glow(head,glowC,.245,0,.215,.34);
  R.update=(t,dt,s)=>{
    tail.rotation.z=.125*Math.sin(t*2.11);tail.rotation.x=.19*Math.cos(t*1.92);
    head.position.y=1.385+.031*Math.sin(t*2.48);head.rotation.y=-.83+.076*Math.sin(t*1.5);
    fins.forEach((o,i)=>{o.rotation.x=.19*Math.sin(t*3+i*.7);o.rotation.y=.08*Math.sin(t*2.6-i)});
    legs.forEach((o,i)=>o.rotation.x=.16*Math.sin(t*1.9+i*.7)-s.strike*.79);
  };
 }
 return finish();
}
