(function(){
 const LP=window.LingPets=window.LingPets||{};
 LP["psyduck"]={
  label:"墨沼水獭",name:"小沼",element:"水",voice:{pitch:445,type:'triangle'},egg:{shell:7034947,spot:2437943,glow:5406584},
  hatchLine:'一束灵光破壳而出。',stageNotes:["贴地长身、圆耳和短胡须，抱一枚水珠。", "墨青毛背、宽掌与扁长尾，动作像掠水游泳。", "两侧掀起水帘，仍保留水獭的长身和宽吻。"],
  lines:{head:['我认得你的脚步。'],belly:['轻一点，会痒。'],wing:['看我的本事！'],tail:['等等，不要拽。'],pet:['今天也一起修行吧。'],eat:['灵果真香！'],night:['晚安。']},
  build(K,stage){
   const {R,baby,spirit,orb,blade,wing,group,gaze,jewel,wisp,finish}=K.sculpt(stage,true);
   const {g,head,body,tail}=R, T=K.THREE;
   const coat=[2437943,7034947,5406584],light=[7034947,14994082,0xfff0cc],edged=[2437943,5406584,14994082],inks=[2437943,0x141d2a];
   const legs=[],dangles=[];
   const s=baby?.86:spirit?1.12:1;
   g.userData.modelId="psyduck";g.userData.originalPet=true;
   const O=(p,tag,col,x,y,z,a,b,c,mode=2,n=16)=>orb(p,tag,col,x,y,z,a,b,c,mode,n);
   const paw=(x,y,z,rx,ry,rz)=>{const a=group(body,x,y,z);legs.push(a);O(a,'belly',coat,0,-.099,.02,rx,ry,rz,0,14);O(a,'belly',light,0,-.16,.077,rx*.83,ry*.43,rz*.6,0,12);return a};
   const eyes=(x,y,z,r,col,yaw=.44)=>{for(const t of [-1,1])gaze(t,x,y,z,r,col,yaw,.12,.87)};
   const leaf=(p,tag,colors,path,w=.55)=>blade(p,tag,colors,path,w,false,1);
   
   R.lift=.015;
   const p=baby?.81:spirit?1.12:1;
   const back=[0x20262b,0x4c4946,0x68817f], fur=[0x7c6c5a,0xbeb099,0xe2d6c1];
   head.position.set(0,(baby?.45:spirit?.57:.38)*p,.46*p);R.mouth.position.set(0,-.061,.33*p);
   // One loft for chest, barrel and haunches; coherent dorsal-to-ventral fur colors.
   const loft=(parent,tag,sections,facial=false)=>{
    const verts=[],colors=[],indices=[],n=42,rows=(sections.length-1)*7+1;
    const ventral=new T.Color(facial?0xe6d9bf:0xcbb99c),flank=new T.Color(facial?0x887663:0x5d5b54),dorsal=new T.Color(facial?0x514f47:0x293d3b),guard=new T.Color(0x897a62);
    const c=new T.Color();
    const sample=(k,t,i)=>{
      const p=sections[k][i],q=sections[k+1][i],l=sections[Math.max(0,k-1)][i],r=sections[Math.min(k+2,sections.length-1)][i];
      return p+.5*t*(q-l+t*(2*l-5*p+4*q-r+t*(3*(p-q)+r-l)));
    };
    for(let i=0;i<rows;i++){
      const u=i/7,k=Math.min(sections.length-2,Math.floor(u)),t=u-k;
      const z=sample(k,t,0),cy=sample(k,t,1),ry=Math.max(.001,sample(k,t,2)),rx=Math.max(.001,sample(k,t,3));
      for(let j=0;j<n;j++){
        const a=j/n*Math.PI*2,h=Math.cos(a),xi=Math.sin(a);
        const strands=Math.sin(a*16+z*13)*.4+Math.sin(a*30-z*21)*.22+Math.sin(a*8+z*17)*.38;
        const pl=1+strands*.021;
        verts.push(p*rx*xi*pl,p*(cy+ry*h*pl),p*z);
        c.copy(h<-.1?ventral:flank).lerp(h<-.1?flank:dorsal,h<-.1?Math.max(0,Math.min(1,(h+.78)/.68)):Math.min(1,(h+.1)/.82));
        c.lerp(guard,Math.max(0,strands)*.18).multiplyScalar(1+strands*.105);colors.push(c.r,c.g,c.b);
        if(i>0){const v=i*n+j,x=i*n+(j+1)%n; indices.push(v,x,v-n,x,x-n,v-n);}
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));m.userData.part=tag;parent.add(m);
   };
   if(baby){
    R.lift=.012;
    head.position.set(0,.495,.338);R.mouth.position.set(0,-.045,.266);
    const mantle=[0x3e433d,0x6a6153,0x95836b], chin=[0xbba68c,0xe5d6bd,0xeee2cf], nose=[0x19171a,0x383232,0x766050];
    loft(body,'belly',[[-.647,.23,0,0],[-.486,.26,.23,.238],[-.222,.288,.256,.269],[.093,.302,.255,.261],[.291,.361,.201,.21],[.399,.402,.16,.149],[.494,.482,0,0]]);
    // Continuous head rings, cream jaw band and short broad otter muzzle.
    loft(head,'head',[[-.313,.064,0,0],[-.225,.059,.172,.177],[-.067,.054,.202,.247],[.114,.021,.167,.233],[.231,-.015,.113,.202],[.29,-.036,.073,.131],[.329,-.032,0,0]],true);
    O(head,'head',nose,0,-.016,.26,.049,.029,.035,0,18);
    leaf(head,'head',[0x3b2420,0x663e34,0x7f4e3b],[[-.074,-.07,.224,.003],[-.031,-.084,.238,.009],[.023,-.082,.245,.01],[.074,-.069,.224,.004]],.65);
    const paws=[],pearl=group(body,0,.159,.58);
    O(pearl,'belly',[0x96a890,0xc0e5df,0xfdf1dc],0,0,0,.075,.075,.075,2,22);
    for(const a of [-1,1]){
      const ear=group(head,a*.185,.161,-.091);
      O(ear,'head',mantle,0,0,0,.063,.052,.044,0,16);
      O(ear,'head',[0x52493c,0x8e7261,0xaa9782],a*.005,.003,.031,.038,.033,.014,0,16);
      gaze(a,.113,.071,.202,.042,0x7b4e23,.58,.055,.85);
      for(let j=0;j<5;j++){
       const q=j/4;leaf(head,'head',chin,[[a*.093,-.037-q*.029,.213,.002],[a*(.176+q*.029),-.045-q*.052,.231,.0025],[a*(.254+q*.050),-.045-q*.070,.176,0]],.5);
       leaf(head,'head',q<.25?mantle:chin,[[a*.12,.008-q*.047,.188,.009],[a*.184,-.03-q*.037,.164,.013],[a*(.224+q*.005),-.044-q*.041,.091,0]],.48);
      }
      const foot=group(body,a*.105,.081,-.296);
      O(foot,'belly',mantle,0,0,.082,.084,.069,.151,0,18);
      const hand=group(body,a*.168,.178,.425);paws.push(hand);
      leaf(hand,'belly',mantle,[[a*.032,.068,-.128,.087],[a*.009,-.02,-.018,.078],[-a*.025,-.065,.079,.065],[-a*.077,-.037,.134,.043],[-a*.111,-.014,.159,0]],.71);
      O(hand,'belly',mantle,-a*.083,-.045,.125,.061,.041,.067,0,17);
      for(let j=0;j<4;j++){
        const d=j*.023;
        leaf(hand,'belly',j===3?chin:mantle,[[-a*(.068+d*.6),-.055+d*.45,.129+d*.36,.016],[-a*(.117+d*.25),-.069+d*.63,.154+d*.5,.014],[-a*(.14+d*.07),-.06+d*.69,.158+d*.46,0]],.77);
      }
    }
    tail.position.set(0,.13,-.454);
    leaf(tail,'tail',mantle,[[0,0,0,.105],[.032,-.01,-.172,.092],[.107,-.025,-.304,.063],[.215,.024,-.389,.029],[.264,.081,-.398,0]],.77);
    R.hand.position.set(-.135,.221,.61);R.top.position.set(0,.194,0);
    const built=finish();
    built.update=(t,dt,opt={})=>{
      const grab=opt.act==='cast'?1:0,sway=Math.sin(t*2.9)*.01;
      for(let i=0;i<2;i++){const a=i===0?-1:1;
       paws[i].rotation.y=a*(.035+Math.sin(t*2.2)*.032+.13*grab);
       paws[i].position.y=.178+sway+.055*grab;
      }
      pearl.position.y=.159+sway+.055*grab;
      tail.rotation.x=.064*Math.sin(t*2.3);tail.rotation.y=.118*Math.sin(t*2.1);
    };
    return built;
   }
   const end=baby?-.625:-.968,front=spirit?.519:.493;
   loft(body,'belly',[[end,.258,0,0],[end*.77,.274,.162,.204],[-.385,.27,.189,.232],[-.102,.281,.206,.268],[.21,.278,.215,.255],[.388,spirit?.38:.301,spirit?.205:.157,.21],[front,spirit?.468:.367,.11,.138],[front+.097,spirit?.478:.367,0,0]]);
   O(head,'head',back,0,-.011,0,.227*p,.169*p,.263*p,1,26);
   leaf(head,'head',fur,[[0,-.092,-.088,.193*p],[0,-.075,.13*p,.221*p],[0,-.064,.245*p,.154*p],[0,-.046,.34*p,.072*p]],.54);
   O(head,'head',inks,0,-.031,.333*p,.058*p,.028*p,.045*p,1,18);
   for(const a of [-1,1]){
    const ear=group(head,a*.192*p,.103*p,-.07);
    O(ear,'head',back,0,0,0,.055*p,.06*p,.036,1,18);
    O(ear,'head',[0x453b34,0x766050,0x9c7d68],.005*a,.006,.03,.035*p,.036*p,.009);
    gaze(a,.151*p,.025*p,.235*p,(baby?.048:.036)*p,0x7a5137,.55,.09,.81);
    for(let i=0;i<5;i++){
      const j=i/4;leaf(head,'head',[0x928678,0xcdbfa9,0xeee6d4],[[a*(.077+j*.05)*p,(-.061-j*.038)*p,.274*p,.002],[a*(.159+j*.06)*p,(-.049-j*.073)*p,.269*p,.003],[a*(.269+j*.091)*p,(-.03-j*.13)*p,.185*p,0]],.62);
    }
    for(const z of [-.54,.34]){
      const f=group(body,a*(z<0?.194:.173)*p,.183*p,z*p);legs.push(f);
      O(f,'belly',back,0,-.057,(baby?.06:.098)*p,.093*p,.076*p,.148*p,1,18);
      for(let j=-1;j<=1;j++)O(f,'belly',fur,.04*j*p,-.087,(.184-Math.abs(j)*.016)*p,.022*p,.024*p,.043*p,1,12);
    }
   }
   tail.position.set(0,.216*p,-(baby?.54:.692)*p);
   leaf(tail,'tail',back,[[0,0,0,.151*p],[.033,.04,-.24*p,.117*p],[.125,.134,-.485*p,.069*p],[.201,.277,-.669*p,.035*p],[.236,.312,-.758*p,0]],.76);
   if(baby){
    O(body,'belly',[0x5e948e,0xcfe8e0,0xffeee8],0,.157,.638*p,.074,.074,.074,1,20);
   }
   if(spirit){
    for(const a of [-1,1]){
     leaf(body,'belly',[0x354e45,0x587462,0x937e4a],[[a*.18,.528,.257,.038],[a*.17,.469,.472,.065],[a*.083,.3,.547,.077],[0,.224,.52,0]],.25);
     leaf(body,'belly',[0x68543d,0xaa9a64,0xd9c38b],[[a*.21,.516,.263,.01],[a*.204,.448,.484,.017],[a*.113,.321,.578,.014],[0,.215,.546,0]],.34);
    }
    const curl=group(tail,0,.085,-.15);
    for(let j=0;j<3;j++)wisp(curl,'tail',[0x4f8885,0xaad7d0,0xe5f2e7],[[0,0,.08],[.14,.28+j*.031,-.28],[.163,.58+j*.05,-.36],[.053,.727+j*.034,-.163],[-.12,.768+j*.025,.005]],.034+j*.012,.35);
   }
   R.hand.position.set(-.19,.17,.58);R.top.position.set(0,.24,0);
   const moveExtra=(t,opt,active)=>{tail.rotation.y=.27*Math.sin(t*2.1)+(active?.33:0);tail.rotation.x=.06*Math.cos(t*2.1)};

   const built=finish();
   const bob=R.lift;
   R.update=(t,dt,opt={})=>{
    const active=opt.act&&['lunge','cast','buff','hop'].includes(opt.act);
    const stride=(opt.walkSpeed||0)*1.25;
    for(let i=0;i<legs.length;i++)legs[i].rotation.x=Math.sin(t*9+(i%2===0?0:Math.PI)+(i>1?Math.PI:0))*stride;
    for(let i=0;i<dangles.length;i++){
     dangles[i].rotation.y=Math.sin(t*1.6+i*.8)*.21+(active?.22:0);
     dangles[i].rotation.x=Math.sin(t*1.8+i)*.13;
    }
    moveExtra(t,opt,active,bob);
   };
   return built;
  }
 };
})();
