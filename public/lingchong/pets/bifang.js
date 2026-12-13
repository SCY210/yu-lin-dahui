/* 《西山经》章莪山。独脚、白喙、青羽赤纹，飞羽按腕骨展开。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.bifang = {
    label: '焚霄毕方', name: '燎原', element: '火', tier: 'gift',
    voice: { pitch: 1260, type: 'triangle' },
    egg: { shell: 0x287a98, spot: 0xfe5442, glow: 0xffc257 },
    hatchLine: '长空万里，且看我先行。',
    lines: {
      head: ['看准风向。'], belly: ['薪火未尽。'], wing: ['翼下即是燎原之势。'],
      tail: ['火痕所指，便是去路。'], catch: ['风起之前，我早已看清落点。'],
      win: ['再上九霄！'], night: ['留一星火给你照路。']
    },
    stageNotes: { baby:'玄翎初燃，收翼蓄势。', adult:'独足临风，丹火顺着羽脊流动。', ascend:'破云俯冲，翼尖拖出熔金焰迹。' },
    ...window.LingShanhai.model('bifang', bird)
  };
  const {atelier,wingBrush}=window.LingShanhai;

function bird(T,stage,compact,prepared){
 const A=atelier(T,stage,compact,prepared),{baby,high,group,g,body,anim,profile,tube,loft,oval,wire,loop,gem,dot,thread,hair,finish,ink,gold,white,rand}=A;
 const feather=wingBrush(A);
 const grey=[0x495780,0xb6cbd6,0xfff8e6,0xfffcf8],ivory=[0x8892a6,0xdce9e9,0xfff6df,0xfffeff],
 sea=[0x141935,0x1e5270,0x0c8b91,0x8dd6cb],midnight=[0x0a0c28,0x191936,0x1c3455,0x2b6982],
 sky=[0x153950,0x266684,0x62c5c6,0xf6fff9],fire=[0x420f2a,0xac1432,0xec3815,0xfb7927,0xffdd85],
 lacquer=[0x250e23,0x940d20,0xff6339,0xffeda1],jade=[0x0d334c,0x19a6ac,0xe3fbe8],
 cream=0xfff3d9,black=0x1f1123,amber=0xff952d;
 const h=baby?.71:high?1.271:1.112,len=baby?.82:1,rise=baby?.48:high?.565:1.096;
 const torso=group(body,0,h,0,'鹤身');
 const chest=group(torso);chest.rotation.x=baby?.654:high?1.076:.821;chest.scale.y=len;
 loft(chest,[0x152744,0x12677a,0x307f8a,0xd3f5ec,0xfffbe6],
 [[-.914,0,0,0],[-.747,.192,.127,-.048],[-.496,.29,.221,-.018],[-.224,.334,.322,0],
 [.065,.387,.374,0],[.244,.368,.325,0],[.401,.291,.275,.018],[.536,.186,.174,0],[.603,0,0,0]],0,46,54);
 const headZ=baby?.336:high?.907:.487,neck=group(torso,0,0,0,'引颈');
 const path=[[0,.017,.106,.251],[0,rise*.397,headZ*.825,.218],[0,rise*.669,headZ*.759,.162],
 [0,rise*.886,headZ*.742,.132],[0,rise,headZ,.153],[0,rise+.047,headZ+.121,0]];
 tube(neck,ivory,path,1.115,0,38,53);
 const head=group(torso,0,rise,headZ,'鹤首'),eyes=[];
 head.scale.setScalar(baby?1.276:high?1.112:1.013);
 loft(head,[0x8fb8be,0xfff6e8,0xfffcf1,0x6daeb0,0x173454],[
  [-.211,0,0,.059],[-.173,.128,.166,.057],[-.089,.192,.266,.063],[0,.237,.29,.018],
  [.123,.213,.256,-.024],[.207,.144,.171,-.061],[.231,0,0,-.076]],0,40,47);
 const tip=baby?.612:.853;
 tube(head,[0xa16e4b,0xffe6be,0xfff3d9,0xfefdfa,0x758790],[[0,.03,.19,.076],[0,.014,.276,.101],[0,.01,.427,.07],[0,.007,tip-.114,.033],[0,-.013,tip,.0005]],.9,4,27,42);
 const jaw=group(head,0,0,0,'下喙');
 tube(jaw,[0xbb997a,0xffecdf,0xfcf1df,0xce7d48],[[0,-.087,.174,.071],[0,-.071,.317,.083],[0,-.038,tip-.13,.031],[0,-.014,tip-.016,0]],.54,4,22,32);
 for(const s of [-1,1]){
  const face=group(head);face.scale.x=s;
  tube(face,ink,[[.088,-.049,.239,0],[.086,-.054,.348,.005],[.041,-.028,tip-.164,.005],[.001,-.017,tip,0]],1,6,7,24);
  oval(face,ink,.092,.019,.329,.007,.009,.038,6,0,-.088,14,9);
  // 眼后拖过侧颈的朱砂纹
  tube(face,midnight,[[.068,.047,.269,.002],[.168,.041,.219,.091],[.231,.076,.065,.091],[.233,.081,-.127,.059],[.264,.159,-.397,0]],.391,1,16,30);
  const orbit=group(face,.155,.05,.234,'丹瞳');orbit.rotation.y=.689;orbit.rotation.z=baby?.109:.32;
  const eye=group(orbit,0,0,0,'眼睑');eyes.push(eye);
  oval(eye,0x160f22,.007,0,0,.097,.063,.029,6);
  oval(eye,[0xffd350,0xffa121,0xb3270a,0x5c1230],0,-.003,.022,.063,.048,.025,4);
  oval(eye,0x160a1b,-.013,.003,.042,.034,.04,.011,6);
  dot(eye,white,-.029,.026,.057,.011);
  dot(eye,0xffeedc,.01,-.021,.052,.005);
  tube(eye,ink,[[-.086,.008,.024,0],[-.007,.043,.037,.014],[.073,.03,.025,.012],[.147,.072,-.021,0]],.67,6);
  tube(face,fire,[[.067,.056,.284,.008],[.141,.121,.241,.031],[.212,.163,.098,.032],[.241,.183,-.066,.028],[.315,.286,-.319,0]],.71,1);
  wire(face,gold,[[.07,.066,.291],[.14,.135,.251],[.221,.186,.108],[.267,.212,-.12]],.005);
  for(let j=0;j<7;j++){
    const u=j/6;
    hair(face,j<3?grey:sea,[[.169,.018-u*.066,.106,.018],[.222,-.021-u*.071,.036,.048],[.231,-.059-u*.138,-.124,.049],[.246+u*.026,.066-u*.213,-.331-.09*rand(),0]],.784,1,2);
  }
  for(let j=0;j<7;j++){
    const u=j/6, q=group(face);
    const length=(baby?.52:high?1.22:.964)*(.93-.417*u);
    const color=j%3===0?fire:j%3===1?midnight:sea;
    feather(q,color,[[.02,.16,.061],[.066+u*.074,.234,-.048],[.116+u*.117,.266+u*.033,-length*.412],[.132+u*.066,.211-.101*u,-length*.745],[.182,.272-.226*u,-length]],.057,1,[1,0,0]);
  }
  // 颈侧两道渐变披翎
  for(let i=0;i<8;i++){
    const t=i/7, x=.106+.083*t, y=rise*(.956-.63*t),z=headZ*(.71+.102*t),l=(baby?.66:1)*(.33+.035*rand());
    feather(neck,i%3===1?grey:ivory,[[s*x*.49,y+.096,z],[s*x,y,z-.058],[s*(x+.035),y-.102,z-.183],[s*(x+.012),y-.069,z-l]],.071,1);
  }
  // 交错覆羽紧贴胸骨，腹侧乳白，体侧过渡到孔雀青。
  for(let i=0;i<8;i++){
    const h=.39-i*.107, r=[.289,.353,.389,.405,.405,.389,.354,.301][i];
    for(let j=0;j<9;j++){
      const a=j*.342+(i%2?.13:0)+rand()*.07,x=Math.sin(a),z=Math.cos(a);
      const pal=j<3?ivory:j===3?sky:i%2?sea:midnight;
      feather(chest,pal,[[s*x*r*.73,h+.147,z*r*.76],[s*x*r,h,z*r],[s*x*r*1.065,h-.096,z*r*1.115],
        [s*x*(r+.044),h-.237+.054*rand(),z*(r+.055)]],.104,0,[s*x,0,z]);
    }
  }
  for(let j=0;j<6;j++){
    const u=j/5;
    const curve=[[s*.096,rise*.866,headZ*.827],[s*(.109+u*.092),rise*.666,headZ*.847-u*.106],
      [s*(.14+u*.081),rise*.451,headZ*.992-u*.089],[s*(.173+u*.102),rise*.274,headZ*1.126-u*.107]];
    feather(neck,j<4?ivory:j===4?lacquer:sea,curve,.063,1);
  }
  const wing=group(torso,s*.241,.175,-.018,'肩翼');
  wing.scale.set(s,1,1);
  const arm=group(wing,0,0,0,'翼臂');
  const outer=group(arm,.471,.108,-.116,'腕翼');
  // 每枚飞羽沿不同的弧线长出。靠近身体的羽片低垂，翼尖始终张开。
  const size=baby?.545:high?1.11:.874;
  arm.scale.setScalar(size);
  const feathers=[];
  for(let j=0;j<13;j++){
    const u=j/12,fan=group(outer,-u*.238,-.126*u,-.223*u,'初级飞羽');
    const l=1.575-.762*u, y=.329+.076*Math.sin(j*.94);
    const tint=j<3?[0x131833,0x134968,0x248493,0xe65829,0xffca71]:j%3===0?[0x1d1b3c,0x145474,0x7dc7cb,0xe9f9ee]:[0x0b102b,0x143e62,0x097889,0x368f99,0xf5c78b];
    feather(fan,tint,[[0,0,0],[l*.261,-.041,-.016],[l*.584,-.024,-.095],[l*.828,y*.36,-.16],[l,y,-.319]],.149-.034*u,2);
    const angle=.798-1.742*u;
    fan.rotation.z=angle;
    feathers.push({fan,angle,j});
    if(high&&j<5){
     const root=group(fan,l*.816,y*.38,-.16);
     feather(root,fire,[[0,0,0],[.142,.092,-.069],[.27,.218,-.141],[.391,.441,-.255],[.52,.526,-.497]],.046,1);
    }
  }
  // 承托主羽的骨架与正反两面的层叠覆羽
  tube(arm,[0x0f2146,0x148291,0x1e465c],[[0,-.076,0,.167],[.23,.087,-.071,.207],[.543,.121,-.134,.14],[.769,.221,-.165,0]],.797,1,20,36);
  for(const side of [-1,1])for(let row=0;row<3;row++){
    const n=[11,10,8][row];
    for(let j=0;j<n;j++){
      const u=j/(n-1),v=group(arm,.299-row*.088-u*.114,.154-.156*u,-.113+side*(.139+row*.052)-.033*u);
      const l=.882-row*.169-.241*u;
      v.rotation.z=.726-u*1.723-row*.102;
      v.userData.staticFeather=true;
      let colors=row===0?[0x1d2846,0x185b79,0x198f9b,0xa7e3dd]:row===1?[0x11223a,0x157892,0x8bcbcb,0xffefc6]:j%3===0?lacquer:midnight;
      feather(v,colors,[[0,0,0],[l*.318,-.038,side*.046],[l*.673,-.05,side*.013],[l,.021,-side*.049]],.122-row*.007,1);
    }
  }
  for(let j=0;j<4;j++)feather(arm,j%2?gold:fire,[[.009,.081,.167],[.142,.124-j*.036,.231],[.422,.183-j*.059,.166],[.731,.367-j*.122,.031]],.044,1);
  anim.push((t,dt,state)=>{
    const rhythm=(state.flare||0)+.3*(state.walk||0);
    arm.rotation.order='YXZ';
    arm.rotation.y=(baby?1.184:high?.237:.752)-rhythm*.54;
    arm.rotation.z=(baby?-.694:high?.064:-.539)+Math.sin(t*1.86)*(high?.113:.05)+rhythm*.46;
    outer.rotation.z=.091*Math.sin(t*1.86-.48)+rhythm*.106;
    for(const {fan,j,angle} of feathers)fan.rotation.z=angle+.036*Math.sin(t*2.15-.126*j)+rhythm*(.094-j*.018);
  });
 }
 gem(head,0,.149,.209,.029,fire);
 // 冠顶单独的朱翎和背后的长飘羽
 for(let j=0;j<5;j++){
  const i=j-2;
  feather(head,i%2?sea:fire,[[i*.021,.146,.11],[i*.047,.262,-.043],[i*.061,.318,-.254],[i*.096,.366,-.514],[i*.129,.543-Math.abs(i)*.121,-.773]],.076,2,[0,1,0]);
 }
 for(const s of [-1,1])for(let i=0;i<8;i++){
   const u=i/8;
   hair(neck,ivory,[[s*.113*u,rise*.552,headZ*.79+.031,.014],[s*.164*u,rise*.396,headZ*.794+.164-u*.076,.054],
    [s*.207*u,rise*.25,headZ*.835+.211-u*.079,.056],[s*.279*u,rise*.071+.091*u+.054*rand(),headZ*.818+.249-u*.109,0]],.831,s,2)
 }
 const foot=group(torso,0,-.128,0,'独足');
 foot.rotation.x=high?.929:0;
 const L=h-.15;
 tube(foot,[0x142839,0x9c3e21,0xb4562f,0x5e191a,0xcc863c],[[0,.122,.061,.123],[0,-L*.227,.021,.081],[0,-L*.455,-.108,.039],[0,-L*.583,-.108,.049],[0,-L*.897,.014,.031],[0,-L,.083,.05]],.87,4,21,38);
 for(let j=0;j<2;j++)loop(foot,0,-L*(.784+j*.046),-.041+j*.017,.043,.045,.009,Math.PI/2+.319);
 for(const s of [-1,0,1])tube(foot,[0xc87a38,0xc96a32,0x221523],[[0,-L,.081,.042],[s*.078,-L+.009,.162,.024],[s*.134,-L,.246,.021],[s*.149,-L-.032,s?.274:.319,0]],1,4,12,22);
 for(let i=-1;i<=1;i++)tube(foot,ink,[[i*.126,-L,.241,.015],[i*.145,-L-.009,i?.276:.315,.013],[i*.162,-L-.052,i?.29:.339,0]],.79,4,10,14);
 const tail=group(torso,0,baby?-.206:-.278,baby?-.269:-.426,'流火长翎');
 for(let i=-6;i<=6;i++){
   const k=i/6,v=group(tail,0,0,0),l=(baby?.726:high?2.176:1.415)*(1-.416*Math.abs(k));
   const pal=i%3===0?fire:i%2?sky:midnight;
   const h=baby?-.077:high?.319:-.194;
   feather(v,pal,[[0,0,.172],[0,-.077,-l*.322],[.032,h-.117,-l*.626],[0,h-.071,-l*.864],[.031,h+.119+.118*k,-l]],.116,2,[0,1,0]);
   v.rotation.y=k*.722;
   anim.push(t=>{v.rotation.x=.114*Math.sin(t*1.93+i*.368)});
 }
 for(const s of [-1,1]){
  wire(neck,gold,[[s*.194,rise*.41,headZ*.813+.012],[s*.181,rise*.386,headZ*.819+.163],[s*.109,rise*.318,headZ*.821+.252],[0,rise*.269,headZ*.818+.295]],.009);
 }
 const drop=group(neck,0,rise*.269,headZ*.818+.295);
 gem(drop,0,-.053,0,.044,lacquer);
 loop(drop,0,-.049,0,.052,.066,.005);
 anim.push(t=>drop.rotation.z=.137*Math.sin(t*2.9));
 body.rotation.y=high?-.268:baby?-.484:-.793;
 anim.push((t,dt,state)=>{
  const walking=state.walk||0;
  foot.rotation.x=(high?.929:0)+walking*.26*Math.sin(state.step||0);
  body.position.y=(high?.095:.012)*Math.sin(t*1.91);
  body.rotation.x=high?.074*Math.sin(t*1.84):.014*Math.sin(t*1.39);
  head.rotation.y=(high?.11:baby?.216:.412)+.105*Math.sin(t*.92);head.rotation.z=.056*Math.sin(t*1.42);
  for(const eye of eyes)eye.scale.y=Math.max(.036,1-Math.pow(Math.max(0,Math.sin(t*1.72)),301));
 })
 return finish()
}
})();
