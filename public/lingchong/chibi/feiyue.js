// 绯月九尾。短腿、宽颊、绯红耳尖，每一条尾巴从腰后单独展开。
window.LingStyle.models.feiyue = function build(K,stage) {
  const {R,baby,spirit,group,wing,orb,hull,blade,wisp,gaze,jewel,ring,finish}=window.LingStyle.round(K,stage);
  const {head,body,tail,jaw}=R;
  const ivory=[0xb17a9b,0xffd6d5,0xfff3e7,0xfffaf3], rose=[0x8c1a47,0xe34969,0xffa496];
  const gold=[0x9e442a,0xffab35,0xfff1a3], ink=[0x250e30,0x552844];
  const h=baby?.34:.46, z=baby?.26:.39;
  R.hover=false;
  R.lift=0;
  R.centerY=h;
  R.g.scale.setScalar(baby?1.07:spirit?.87:1);
  orb(body,'belly',ivory,0,h,-.04,.337,.329,z+.188);
  head.position.set(0,h+.407,z);
  head.scale.setScalar(baby?1.09:1);
  hull(head,'head',ivory,[[-.331,0,0,.1],[-.27,.289,.264,.063],[-.139,.44,.362,.024],
    [.028,.449,.404,0],[.21,.363,.338,-.031],[.321,.215,.21,-.064],[.368,0,0,-.074]],26);
  R.mouth.position.set(0,-.194,.455);
  R.top.position.y=.699;
  jaw.position.set(0,-.208,.299);
  orb(jaw,'head',ivory,0,-.023,.073,.102,.056,.084);
  orb(head,'head',rose,0,-.218,.366,.087,.033,.062);
  orb(head,'head',ink,0,-.134,.46,.046,.029,.03);
  const legs=[],fans=[];
  for(const s of [-1,1]){
    const ear=wing(head,s,s*.283,.195,-.11);
    blade(ear,'wing',[...ivory,0xf6486e,0x952556],[[0,-.057,0,.135],[s*.036,.125,0,.163],
      [s*.098,.296,0,.093],[s*.159,.442,-.041,0]],.64);
    blade(ear,'wing',rose,[[0,.039,.096,.07],[s*.063,.208,.082,.077],[s*.135,.36,.025,0]],.3);
    for(let i=0;i<3;i++){
      const y=-.034-i*.082;
      wisp(head,'head',ivory,[[s*.212,y,.105],[s*.372,y,.167],[s*.476,y-.057,.134],[s*(.576-.042*i),y+.025-.04*i,.043]],.103);
    }
    gaze(s,.192,-.027,.357,baby?.122:.106,0xff517a,.412,.12,1.08);
    orb(head,'head',ivory,s*.067,-.168,.371,.12,.074,.081);
    blade(head,'head',rose,[[s*.258,.12,.292,0],[s*.319,.123,.241,.021],[s*.367,.15,.167,0]],.65);
    for(let i=0;i<2;i++)blade(head,'head',rose,[[s*.304,-.14-i*.032,.294,0],[s*.356,-.116-i*.042,.25,.012],[s*.393,-.091-i*.055,.19,0]],.73);
    for(const front of [-1,1]){
      const leg=group(body,s*.179,h,front*z*.74-.022);
      legs.push({leg,phase:s*front});
      hull(leg,'belly',[0x9c183d,0xe43a5b,...ivory],[[-h+.03,0,0],[-h+.093,.092,.116,.02],
        [-h*.47,.103,.119],[0,.143,.167],[.139,0,0]],12);
      orb(leg,'belly',ivory,0,-h+.073,.055,.107,.078,.134);
      if(s>0&&front>0)leg.add(R.hand);
    }
  }
  R.hand.position.set(.03,-h+.11,.167);
  blade(R.crest,'head',rose,[[0,.078,.397,0],[0,.177,.352,.036],[0,.256,.269,0]],.63);
  if(!baby){
    ring(body,0xb51b41,.287,.036,0,h+.161,z-.066).rotation.x=Math.PI/2;
    orb(body,'belly',gold,0,h+.018,z+.194,.081,.088,.081,'soft');
    orb(body,'belly',ink,0,h-.006,z+.271,.012,.023,.009,'light');
  }
  tail.position.set(0,h,-z);
  const count=baby?1:spirit?9:3;
  for(let i=0;i<count;i++){
    const a=baby?-.99:(i-(count-1)/2)*(spirit?.409:.96);
    const fan=group(tail,0,0,-Math.abs(Math.sin(a))*.119);
    const length=(baby?.94:spirit?1.31:1.101)*(1-.16*Math.cos(a)**2);
    const side=i%2?1:-1;
    fans.push({fan,a});
    const points=[[0,0,0,.082],[0,.25,-.317,.14],[side*.044,.53,-.42,.19],
      [side*.024,.77,-.386,.166],[-side*.044,.963,-.329,.087],[-side*.129,1.074,-.295,0]];
    blade(fan,'tail',[0x914064,0xffb5c3,0xffe6dd,0xfff9ea,0xfff6df,0xff6079,0x9e1547],
      points.map(([x,y,d,r])=>[x,y*length,d,r]),.97,false,7);
    fan.rotation.z=a;
  }
  if(spirit){
    jewel(R.crest,'head',0,.231,.307,.041,0xffc241);
    const halo=group(body,0,h+.364,-1);
    K.fx(halo);
    ring(halo,0xffcc81,1.029,.011);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      jewel(halo,'tail',Math.sin(a)*1.029,Math.cos(a)*1.029,0,i%3?.016:.034,0xff937d);
    }
  }
  let stride=0;
  R.update=(t,dt,state={})=>{
    const pace=Math.min(1,state.walkSpeed||0);
    stride+=dt*pace*10;
    for(const {leg,phase} of legs)leg.rotation.x=phase*Math.sin(stride)*pace*.51;
    fans.forEach(({fan,a},i)=>{
      fan.rotation.z=a+Math.sin(1.7*t+i*.83)*.051;
      fan.rotation.x=Math.cos(1.6*t+i*.94)*.077-pace*.23;
    });
  };
  return finish();
};
