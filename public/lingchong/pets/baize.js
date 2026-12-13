(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.baize = {
    label: '昆仑白泽', name: '白泽', element: '火', tier: 'gift',
    voice: { pitch: 880, type: 'sine' },
    egg: { shell: 0xf3f5fa, spot: 0x6c83ad, glow: 0x8fb6ff },   /* white fur, the blue antlers, the blue spirit fire */
    hatchLine: '……你好呀。昆仑山上的事，我都知道哦。',
    lines: {
      head: ['嗯？', '小心别碰到角', '今晚打几局？我算算…', '额头的云纹会发光哦'],
      belly: ['嘿嘿，好痒', '胸毛最软了', '别挠啦！'],
      wing: ['耳朵听得见很远的声音', '别捏耳朵嘛', '我听见羽毛球的风声了'],
      tail: ['尾巴尖是灰色的', '别拽我尾巴', '尾巴扫扫～'],
      pet: ['好舒服…', '主人的手好暖', '再摸摸下巴'],
      eat: ['好吃！', '这颗灵果我认识，很甜', '嗝～'],
      catch: ['接住啦！', '我早就算到它会落在这儿', '再来一个！'],
      win: ['我就知道会赢', '主人好厉害！', '天下万物，今晚属你最强'],
      night: ['Zzz…（角尖亮着一点蓝光）']
    },
    stageNotes: {
      baby: '小白泽端坐着，角芽刚刚分叉，额心藏着一朵小蓝云。',
      adult: '蓝色鹿角向上舒展，三道云纹映着紫瞳，深蓝尾尖回卷，胸前垂着一颗青金坠。',
      ascend: '坐在一团云上，周身燃着蓝色的灵火，鹿角和云纹发出蓝光，身后一圈光环上跳着八簇蓝焰，身旁浮着一卷展开的白泽图。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,tuft,wisp,lock,filigree,jewel,face,wing,nimbus,glow,finish}=K.sculpt(stage,true);
      const {head,body,tail,crest}=R;
      const snow=[0x434786,0xb5c6ef,0xeaf5ff,0xfffffb], silk=[0x6880be,0xfff3e7,0xfffffb,0xd8dbff];
      const night=[0x151637,0x434579,0x898eba], azure=[0xc0eaff,0x6180ec,0x172b76,0x1b1245];
      const flame=[0x242394,0x416bff,0x77faff,0xffffff], blue=[0x172761,0x366cef,0x70defe];
      R.g.userData.modelId='baize';
      R.g.scale.setScalar(baby?1.09:spirit?.85:.91);
      const y=baby?.944:1.518;
      head.position.set(0,y,.338);
      head.scale.set(baby?.913:.709,baby?1:.766,baby?1.03:.961);
      R.top.position.set(0,baby?.697:1.13,0);
      R.hand.position.set(-.19,.12,.43);
      orb(body,'belly',snow,0,y*.377,-.13,.321,y*.402,.398,0,22);
      blade(body,'belly',silk,[[0,y*.382,-.109,.301],[0,y*.654,.122,.303],
        [0,y*.852,.21,.211],[0,y,.301,.176]],1,false,0);
      face(silk,blue,0xc0adff);
      const ears=[],wisps=[];
      for(const s of [-1,1]){
        const ear=wing(head,s,s*.258,.111,-.037);
        ears.push(ear);
        lock(ear,'wing',silk,[[0,0,0,.091],[s*.146,.047,0,.146],[s*.303,.148,-.026,.091],[s*.437,.303,-.089,0]]);
        blade(ear,'wing',[0x42347e,0xd198cb,0xffdeee],[[s*.064,.032,.069,0],[s*.172,.073,.092,.084],[s*.338,.206,.014,0]],.41);
        const horn=group(head,s*.212,.242,-.08);
        horn.scale.setScalar(baby?.632:spirit?1.366:1.16);
        blade(horn,'head',azure,[[0,0,0,.093],[s*.095,.282,-.043,.074],[s*.322,.464,-.107,.046],
          [s*.408,.627,-.177,.043],[s*.416,.743,-.151,.026],[s*.348,.878,-.084,0]],.94,false,8);
        for(let i=0;i<(baby?1:3);i++){
          const [x,h,z,dx]=[[.122,.284,-.055,-.076],[.266,.429,-.091,.337],[.365,.539,-.143,-.127]][i];
          blade(horn,'head',azure.slice(1),[[s*x,h,z,.046],[s*(x+dx*.61),h+.114,z+.022,.032],
            [s*(x+dx),h+.284,z+.018,0]],.92);
        }
        if(!baby)filigree(horn,'head',[[0,0,.079,0],[s*.038,.17,.036,.014],[s*.143,.34,-.021,.009],[s*.332,.48,-.064,0]]);
        if(!baby){
          for(let i=0;i<3;i++){
            const a=.066+i*.041;
            filigree(horn,'head',[[s*(a*.22-.073),a+.017,-.036,0],[s*a*.26,a,.067,.009],[s*(a*.26+.071),a-.027,-.03,0]]);
          }
          for(let i=0;i<5;i++)tuft(ear,'wing',silk,[s*.063,.005,.028],[s*.112,.047+i*.014,.123],
            [s*(.211+.018*i),.093+i*.022,.091],.023);
        }
        if(spirit)glow(horn,0x69beff,.172,s*.403,.823,-.199);
        // 披肩向两侧翻卷，内层顺着胸骨下垂。
        for(let i=0;i<11;i++){
          const a=i*.159,x=.305*Math.sin(a),z=.179+.284*Math.cos(a);
          const end=y-.831+.303*Math.sin(a);
          for(let j=0;j<3;j++){
            const ripple=.081*Math.sin(i*3.86+j*1.446);
            wisp(body,'belly',j===1?silk:snow,[[s*x*.53,y-.026,.273],
              [s*x*1.12,y-.293,z+.149-.026*j],
              [s*x*.86,y-.423,z+.036+ripple],
              [s*x*(1.71+j*.083),end+.051*j+ripple,z-.067-.073*j]],j===2?.023:.089);
          }
          if(!baby)wisp(body,'belly',silk,[[s*.113,y-.039,.206],[s*(.169+i*.028),y-.236,-.14],
            [s*.31,y-.242-i*.072,-.177],[s*(.371+.069*Math.sin(i)),y-.195-i*.072,-.363-.136*Math.sin(i*1.25)]],.065);
        }
        for(let i=0;i<6;i++){
          const h=y*.565-i*.058;
          tuft(body,'belly',snow,[s*.161,h,-.064],[s*.349,h-.011,-.132],
            [s*(.481-.012*i),h-.141,-.341-.02*i],.076);
        }
        orb(body,'belly',snow,s*.278,.268,-.237,.216,.281,.354,0);
        blade(body,'belly',[0xeef4ff,0xd1e4ff,0xf5ebdf,0x9dacce],[[s*.176,y*.628,.179,.104],
          [s*.156,y*.424,.226,.103],[s*.159,.297,.261,.068],[s*.163,.114,.341,.074]],.99,false,0);
        for(const [x,z] of [[.173,.383],[.397,.006]]){
          orb(body,'belly',snow,s*x,.078,z,.109,.089,.147,0,12);
          for(let i=-1;i<=1;i++)orb(body,'belly',silk,s*x+i*.053,.052,z+.086,.039,.051,.081,0,8);
          for(let i=-1;i<2;i++)tuft(body,'belly',night,[s*x+.06*i,.099,z+.115],[s*x+.06*i,.067,z+.154],[s*x+.06*i,.041,z+.171],.018);
        }
        if(!baby)blade(head,'head',blue,[[s*.044,.193,.268,0],[s*.121,.159,.272,.017],
          [s*.191,.184,.217,.015],[s*.171,.209,.204,0]],.72);
      }
      for(let i=-3;i<=3;i++){
        const wisp=group(crest,i*.043,.189,.013);
        wisps.push(wisp);
        blade(wisp,'head',snow,[[0,0,0,.048],[i*.017,.094,.035,.092],
          [i*.03,.212-Math.abs(i)*.041,-.044,.064],[i*.048+.048,.368-Math.abs(i)*.068,-.239,0]],.88,false,0);
      }
      blade(head,'head',blue,[[0,.054,.369,0],[-.064,.126,.316,.017],[0,.226,.237,.033],
        [.067,.133,.309,.021],[.013,.111,.331,.012],[0,.162,.302,0]],.72);
      if(!baby){
        for(const s of [-1,1])filigree(body,'belly',[[s*.376,y-.316,.216,0],[s*.206,y-.464,.542,.017],[0,y-.591,.583,.012]]);
        jewel(body,'belly',0,y-.648,.597,.071,0x3866ff);
      }
      tail.position.set(0,.222,-.366);
      const plume=[0x7d8fcc,0xf5f2ee,0xc0cef3,0x645da3,0x28204d];
      blade(tail,'tail',plume,[[0,0,0,.117],[.45,.021,-.207,.187],[.83,.158,-.157,.213],
        [1.029,.514,-.06,.178],[.974,.816,-.044,.096],[.672,.928,-.053,0]],.951,false,0);
      for(let i=0;i<13;i++){
        const a=i/12, r=.747+a*.472, h=.639+.397*a+.064*Math.sin(5.1*i);
        const z=.126*Math.sin(i*19.7);
        wisp(tail,'tail',plume,[[.068,.022,0],[.654,-.146+a*.127,-.149+z],
          [r,.314+a*.051,.076+z*.516],[r-.062,h-.148,.037+z*.556]],.12);
        const dusk=[0xa7b0dc,0x8482c4,0x554791,0x2d265f,0x645da3];
        wisp(tail,'tail',dusk,[[.635,.171,z*.21],[r+.235,.342,z+.021],
          [r+.019,h+.34,z],[r-.397-.048*Math.sin(i),h+.055*Math.cos(i),z-.09]],.106);
        wisp(tail,'tail',dusk,[[.714,.235,z*.63],[r+.191,.321,z+.069],[r+.043,h+.314,z],
          [r-.437,h+.081*Math.sin(i),z-.087]],.019);
      }
      const wheel=spirit&&nimbus(1.079,-.804,1.016,0x8fbaff,8);
      if(wheel){
        for(let i=0;i<8;i++){
          const fire=group(wheel);
          fire.rotation.z=i*Math.PI/4;
          blade(fire,'tail',flame,[[0,.966,0,0],[0,1.074,0,.064],[.048,1.142,0,.03],[.042,1.24,0,0]],.75);
        }
        K.fx(wheel);
        const scroll=group(body,-.808,.744,.077);
        scroll.rotation.set(-.15,.39,-.23);
        blade(scroll,'belly',[0xffe6aa,0xfff7dc,0xf1c783],[[-.239,0,0,.161],[0,0,-.056,.161],[.239,0,0,.161]],.103);
        for(const s of [-1,1])filigree(scroll,'belly',[[s*.239,-.211,0,.023],[s*.239,0,0,.027],[s*.239,.211,0,.023]]);
        for(let i=-3;i<=3;i++)for(let j=0;j<4;j++)blade(scroll,'belly',azure,
          [[i*.052-.012,.1-j*.058,-.035+i*i*.005,.008],[i*.052+.013,.109-j*.058,-.035+i*i*.005,.009]],.9);
        for(let i=-2;i<=2;i++)orb(body,'belly',snow,i*.231,-.053,0,.31,.123,.456,0,12);
      }
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.22:1;
        ears.forEach((v,i)=>{v.rotation.y=k*.189*Math.sin(2*t+i)**9;});
        wisps.forEach((v,i)=>{v.rotation.x=k*.104*Math.sin(t*2.7-i*.371);});
        tail.rotation.z=k*.095*Math.sin(t*1.72);
        if(wheel)wheel.rotation.z=-t*.124;
      };
      return finish();
    }
  };
})();
