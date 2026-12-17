(function(){
 const LP=window.LingPets=window.LingPets||{};
 LP["fairy"]={
  label:"铃茸兽",name:"阿铃",element:"风",voice:{pitch:794,type:'triangle'},egg:{shell:12420430,spot:6768430,glow:11575629},
  hatchLine:'一束灵光破壳而出。',stageNotes:["草叶耳贴着短绒，额前一粒铃种。", "双叶披翼舒展开，尾梢挂着风铃种。", "三层叶翼悬空展开，青金铃阵随风旋转。"],
  lines:{head:['我认得你的脚步。'],belly:['轻一点，会痒。'],wing:['看我的本事！'],tail:['等等，不要拽。'],pet:['今天也一起修行吧。'],eat:['灵果真香！'],night:['晚安。']},
  build(K,stage){
   const {R,baby,spirit,orb,blade,wing,group,gaze,jewel,wisp,finish}=K.sculpt(stage,true);
   const {g,head,body,tail}=R, T=K.THREE;
   const coat=[6768430,12420430,11575629],light=[12420430,15918543,0xfff0cc],edged=[6768430,11575629,15918543],inks=[6768430,0x141d2a];
   const legs=[],dangles=[];
   const s=baby?.86:spirit?1.12:1;
   g.userData.modelId="fairy";g.userData.originalPet=true;
   const O=(p,tag,col,x,y,z,a,b,c,mode=2,n=16)=>orb(p,tag,col,x,y,z,a,b,c,mode,n);
   const paw=(x,y,z,rx,ry,rz)=>{const a=group(body,x,y,z);legs.push(a);O(a,'belly',coat,0,-.099,.02,rx,ry,rz,0,14);O(a,'belly',light,0,-.16,.077,rx*.83,ry*.43,rz*.6,0,12);return a};
   const eyes=(x,y,z,r,col,yaw=.44)=>{for(const t of [-1,1])gaze(t,x,y,z,r,col,yaw,.12,.87)};
   const leaf=(p,tag,colors,path,w=.55)=>blade(p,tag,colors,path,w,false,1);
   
   R.hover=true;R.lift=baby?.09:spirit?.28:.20;
   head.position.set(0,.62*s,.36*s);R.mouth.position.set(0,-.085,.27);
   O(body,'belly',coat,0,.38*s,-.09,.29*s,.26*s,.42*s,0,20);
   O(head,'head',coat,0,0,0,.244*s,.217*s,.239*s,0,20);
   leaf(head,'head',light,[[0,-.132,.053,.172*s],[0,-.107,.197,.133*s],[0,-.083,.284,.048*s],[0,-.074,.304,0]],.62);
   const bib=leaf(body,'belly',[0x8d6743,0xdac29b,0xf6e5c4],[[0,.326,.003,.164*s],[0,.44,.237,.207*s],[0,.54,.333,.19*s],[0,.691,.299,.1*s]],.55);
   for(const a of [-1,1])for(let i=0;i<5;i++){
    const t=i/4;leaf(head,'head',t>.51?coat:light,[[a*.081,.005,.203,.027],[a*(.121+t*.085),-.023,.218-t*.065,.035],[a*(.184+t*.077),-.119,.131-t*.089,0]],.57);
   }
   
   eyes(.136*s,.027,.207,.078*s,0xa96421,.53);
   O(head,'head',inks,0,-.074,.307,.027,.017,.021);
   for(const t of [-1,1]){
    for(const z of [-.21,.19]) {const foot=paw(t*(baby?.19:spirit?.45:.31)*s,baby?.25:(z>0?.51:.32)*s,z,.083,.086,.14);if(!baby)foot.rotation.z=t*.4;}
    O(head,'head',coat,t*.199,.147,-.023,.102,.107,.049,0,16);
    O(head,'head',[0xb47655,0xd9a487,0xeaab82],t*.21,.156,.016,.063,.071,.016,0,16);
    const e=group(head,t*.125,.173,-.068); dangles.push(e);
    leaf(e,'head',[0x676742,0x9b934e,0xe8c05d],[[0,0,0,.027],[t*.071,.108,-.011,.052],[t*.167,.134,-.102,.044],[t*.21,.113,-.148,0]],.43);
    const w=wing(body,t,t*.132,.427*s,.017);
    // Single curved patagium with a scalloped edge; front and rear rays point back to the limb pivots.
    const tip=baby?.3:spirit?.88:.64, spread=baby?.26:spirit?.71:.55;
    const ribs=[[0,-.045,.22,.077],[t*tip,.137,spread*.56,.08],[t*tip*.91,.085,spread*.30,.075],[t*tip*.95,.052,-.007,.085],[t*tip*.72,-.015,-spread*.45,.09],[t*tip*.59,-.106,-spread,.064]];
    const skin=new T.Shape();skin.moveTo(0,0);
    skin.bezierCurveTo(t*.2,spread*.52,t*tip*.71,spread*.64,t*tip,spread*.47);
    skin.bezierCurveTo(t*(tip*.84),spread*.23,t*(tip*1.04),spread*.14,t*tip*.92,0);
    skin.bezierCurveTo(t*tip*.95,-spread*.25,t*tip*.73,-spread*.42,t*tip*.71,-spread*.58);
    skin.bezierCurveTo(t*tip*.69,-spread*.7,t*tip*.48,-spread,t*tip*.35,-spread*.93);
    skin.quadraticCurveTo(t*tip*.045,-spread*.72,0,0);
    const sg=new T.ShapeGeometry(skin,18);
    const sp=sg.attributes.position;
    for(let i=0;i<sp.count;i++)sp.setZ(i,Math.sin(Math.PI*Math.min(1,Math.abs(sp.getX(i))/tip))*.12);
    sg.computeVertexNormals();
    const shades=[],v0=new T.Color(spirit?0x8e7838:0x716741),v1=new T.Color(spirit?0xc7ab61:0x9f884b),vcol=new T.Color();
    for(let i=0;i<sp.count;i++){
      const ramp=Math.min(1,Math.sqrt(Math.abs(sp.getX(i))/tip));
      vcol.copy(v0).lerp(v1,ramp*.86+.04*Math.sin(i*2));shades.push(vcol.r,vcol.g,vcol.b);
    }
    sg.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    const skinMesh=new T.Mesh(sg,new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide}));
    skinMesh.rotation.x=spirit?-.52:-.71;skinMesh.userData.part='wing';w.add(skinMesh);
    const veins=new T.LineBasicMaterial({color:spirit?0xf9dc83:0xc9a66a,transparent:true,opacity:.65});
    for(let v=0;v<(spirit?5:3);v++){
      const ey=(.35-v*.292)*spread,ex=t*tip*(.94-v*.095), points=[];
      for(let j=0;j<=12;j++){const h=j/12,x=ex*h,y=ey*h+Math.sin(Math.PI*h)*spread*.08;points.push(new T.Vector3(x,y,Math.sin(Math.PI*Math.min(1,Math.abs(x)/tip))*.12+.028));}
      const vein=new T.Line(new T.BufferGeometry().setFromPoints(points),veins);skinMesh.add(vein);
    }
    for(let j=1;j<ribs.length;j++){
     const [a,b,c]=ribs[j];leaf(w,'wing',[0x807240,0xa48f52,0xc0ad61],[[0,0,.03,.019],[a*.48,b*.54+.04,c*.47,.019],[a,b,c,0]],.43);
    }
    if(spirit)for(let j=0;j<3;j++){
     const z=-.21-.115*j;leaf(w,'wing',[0x857348,0xa18d3f,0xe7c75d],[[t*.24,.035,z,.045],[t*(tip*.69),.087,z-.09,.102],[t*(tip*.93-j*.053),.16,z-.22,0]],.25);
    }
   }
   for(const a of [-1,1])leaf(body,'belly',[0x59402c,0x956743,0xb38a5a],[[a*.151,.585,.238,.013],[a*.072,.507,.334,.012],[0,.473,.353,.011]],.57);
   O(body,'belly',[0x68512d,0xc18a30,0xffd66a],0,.442,.361,baby?.044:.058,.063,.042,1,18);
   leaf(body,'belly',[0x424425,0x77653e,0xb49051],[[0,.385,.369,.012],[.024,.335,.384,.017],[.038,.294,.389,0]],.56);
   tail.position.set(0,.39,-.38);
   leaf(tail,'tail',coat,[[0,0,0,.089],[.027,-.039,-.2,.111],[.13,.006,-.4,.155],[.24,.15,-.59,.189],[.319,.35,-.65,.116],[.343,.465,-.595,0]],.64);
   for(let j=0;j<7;j++){
    const q=(j-3)*.035;
    leaf(tail,'tail',j%3===0?light:coat,[[.089+q,.026,-.355,.023],[.193+q,.133,-.57,.055],[.301+q,.298,-.672,.052],[.343+q*.5,.399+j*.014,-.694+q*.5,0]],.42);
   }
   if(!baby)for(let k=0;k<(spirit?5:3);k++)leaf(tail,'tail',[0x776b39,0xad963b,0xe0b75d],[[.113,.26,-.46,.015],[.24+k*.024,.31+k*.027,-.53,.045],[.34+k*.024,.39+k*.052,-.58-k*.043,.072],[.405+k*.034,.45+k*.043,-.66-k*.06,0]],.41);
   jewel(tail,'tail',.1,.22,-.54,baby?.035:.069,11575629);
   R.hand.position.set(-.37,.48,.36);R.top.position.set(0,.34,0);
   const moveExtra=(t,opt,active)=>{tail.rotation.z=.18*Math.sin(t*2)+(active?.21:0)};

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
