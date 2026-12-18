(function(){
 const LP=window.LingPets=window.LingPets||{};
 LP["pikachu"]={
  label:"霆针灵猬",name:"针针",element:"雷",voice:{pitch:575,type:'triangle'},egg:{shell:6055821,spot:2435134,glow:12024646},
  hatchLine:'一束灵光破壳而出。',stageNotes:["短圆耳与灰蓝针背，鼻尖朝前。", "针背分层向后，短腿贴地，针尖蓄电。", "晶针形成低伏的雷脊，跃起时依次发亮。"],
  lines:{head:['我认得你的脚步。'],belly:['轻一点，会痒。'],wing:['看我的本事！'],tail:['等等，不要拽。'],pet:['今天也一起修行吧。'],eat:['灵果真香！'],night:['晚安。']},
  build(K,stage){
   const {R,baby,spirit,orb,blade,wing,group,gaze,jewel,wisp,finish}=K.sculpt(stage,true);
   const {g,head,body,tail}=R, T=K.THREE;
   const coat=[2435134,6055821,12024646],light=[6055821,14996664,0xfff0cc],edged=[2435134,12024646,14996664],inks=[2435134,0x141d2a];
   const legs=[],dangles=[];
   const s=baby?.86:spirit?1.12:1;
   g.userData.modelId="pikachu";g.userData.originalPet=true;
   const O=(p,tag,col,x,y,z,a,b,c,mode=2,n=16)=>orb(p,tag,col,x,y,z,a,b,c,mode,n);
   const paw=(x,y,z,rx,ry,rz)=>{const a=group(body,x,y,z);legs.push(a);O(a,'belly',coat,0,-.099,.02,rx,ry,rz,0,14);O(a,'belly',light,0,-.16,.077,rx*.83,ry*.43,rz*.6,0,12);return a};
   const eyes=(x,y,z,r,col,yaw=.44)=>{for(const t of [-1,1])gaze(t,x,y,z,r,col,yaw,.12,.87)};
   const leaf=(p,tag,colors,path,w=.55)=>blade(p,tag,colors,path,w,false,1);
   
   R.lift=.01; const p=baby?.83:spirit?1.12:1;
   head.position.set(0,.29*p,.35*p);R.mouth.position.set(0,-.055,.33*p);
   const fur=[0x675543,0xa48d76,0xe7d2b1], facefur=[0x987e68,0xd4bea1,0xeee2ca];
   const pelt=[0x202237,0x393e58,0x70688a], gold=[0x74576a,0x9b766d,0xc9a783];
   O(body,'belly',fur,0,.26*p,-.078*p,.371*p,.22*p,.635*p,1,24);
   O(head,'head',facefur,0,.009,.038,.226*p,.174*p,.24*p,1,24);
   // Three tapered cross sections blend into the head; no separate round muzzle.
   leaf(head,'head',facefur,[[0,-.016,.028,.204*p],[0,-.051,.15*p,.169*p],[0,-.059,.252*p,.101*p],[0,-.053,.357*p,.038*p]],.79);
   O(head,'head',inks,0,-.048,.356*p,.042*p,.023*p,.023*p,1,18);
   for(const a of [-1,1]){
    const ear=group(head,a*.188*p,.092*p,.008);ear.rotation.z=-a*.27;
    O(ear,'head',fur,0,0,0,.064*p,.072*p,.036,1,16);
    O(ear,'head',[0x80584f,0xb58a75,0xdcb29a],0,.006,.029,.042*p,.053*p,.011,1,16);
    gaze(a,.142*p,.019,.237*p,(baby?.057:.049)*p,0xc2903f,.62,-.09,.86);
    leaf(head,'head',fur,[[a*.061*p,.044,.247*p,.012],[a*.137*p,.079,.217*p,.025],[a*.19*p,.082,.141*p,.016],[a*.21*p,.068,.107*p,0]],.6);
    for(let i=0;i<7;i++){
      const k=i/6;leaf(head,'head',i%3===0?facefur:fur,[[a*(.09+.096*k)*p,(-.056+.099*k)*p,(.207-.143*k)*p,.032*p],[a*(.165+.059*k)*p,(-.107+.11*k)*p,(.151-.13*k)*p,.024*p],[a*(.231+.026*k)*p,(-.15+.095*k)*p,(.044-.13*k)*p,0]],.47);
    }
    for(const z of [-.42,.285]){
       const f=group(body,a*(z>0?.19:.245)*p,.132*p,z*p);legs.push(f);
       O(f,'belly',fur,0,-.035,.04,.074*p,.075*p,.127*p,1,16);
       for(let j=-1;j<2;j++) {
        const d=j*.034*p;O(f,'belly',facefur,d,-.078,.133*p,.022*p,.032*p,.052*p,1,12);
        leaf(f,'belly',gold,[[d,-.072,.162*p,.012],[d,-.091,.195*p,.008],[d,-.103,.207*p,0]],.63);
       }
    }
   }
   const ridge=group(body,0,.31*p,-.095*p);
   // Quills wrap over the crown and down both flanks, instead of sprouting in one row.
   for(let row=0;row<(baby?6:8);row++)for(let j=-5;j<=5;j++){
     const a=j*.239+Math.sin(row*1.98+j)*.07,k=row/(baby?5:7);
     const z=(.52-k*1.045)*p+Math.cos(j*2.7+row)*.024;
     const shape=Math.sqrt(Math.max(.12,1-(z/.66)**2));
     const x=Math.sin(a)*.37*p*shape,y=Math.cos(a)*(.263+(spirit?.075:0))*p*shape;
     const l=(.227+k*.089+Math.sin(j*3.1+row*4.2)*.049)*(baby?.79:spirit?1.47:1);
     const r=(.041+.01*Math.abs(Math.sin(j*1.6+row*2.1)))*(spirit?1.17:1);
     const outward=Math.sin(a)*l*.52,up=Math.cos(a)*l*(.87-k*.55);
     leaf(ridge,'back',(j+row*2)%7===0?gold:pelt,[[x,y,z,r*.55],[x+outward*.34,y+up*.54,z-l*.2,r],[x+outward*.84,y+up*.83,z-l*.69,r*.54],[x+outward,y+up,z-l,0]],.37);
   }
   tail.position.set(0,.195,-.64*p);
   R.hand.position.set(-.19,.13,.48);R.top.position.set(0,.28,0);
   const moveExtra=(t,opt,active)=>{ridge.rotation.x=.021*Math.sin(t*3)+(active?-.05:0)};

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
