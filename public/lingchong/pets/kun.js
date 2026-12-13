(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.kun = {
    label: '北冥鲲鹏', name: '小鲲', element: '风', tier: 'rare',
    voice: { pitch: 880, type: 'sine' },
    egg: { shell: 0x8cc4f4, spot: 0x2c56b8, glow: 0xbfe8ff },   /* the sky-blue flank, the deep blue back, the pale wind glow */
    hatchLine: '噗～小鲲从北冥游上天了，主人好！',
    lines: {
      head: ['噗～', '摸摸头，喷个水花给你看', '今晚打几局？', '本鲲可是要化鹏的'],
      belly: ['肚子白白软软的', '哈哈，别挠肚皮', '这是鲸鱼的褶褶'],
      wing: ['扇一扇，起风啦', '羽毛别揉乱了', '呼～扶摇直上！'],
      tail: ['尾巴一摆，游出三千里', '别拽我的尾鳍', '哼，甩你一身水'],
      pet: ['噗噜噜…好舒服', '主人的手好暖', '再摸摸嘛'],
      eat: ['啊呜一大口！', '嗝～喷出一朵水花', '灵果最好吃了'],
      catch: ['接住啦！一口吞！', '鲸吞，稳！', '再来一个！'],
      win: ['乘风破浪，连胜继续！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（噗——吐个泡泡）']
    },
    stageNotes: {
      baby: '小天鲸在半空游动，深蓝的背上冒出三朵小水花。',
      adult: '星斑沿着背脊散开，双鳍长成蓝白羽翼，风旋环身。',
      ascend: '金冠鹏翼展开，长尾扬起两道金线，三道气流托身而起。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,blade,hull,orb,gaze,wing,flight,filigree,jewel,wisp,finish}=K.sculpt(stage,true);
      const {head,tail,body,jaw}=R;
      const sea=[0x051742,0x0b358c,0x1261b8,0x0ca4c6], foam=[0x467ebb,0xa6ecff,0xfffff8];
      const fins=[0x122461,0x155fbb,0x4fe0ff,0xdcfff9], stars=[0x69fcff,0xfffcdd];
      R.g.userData.modelId='kun';
      R.g.scale.setScalar(baby?1.09:spirit?.813:.918);
      R.hover=true;
      R.lift=.209;
      const h=baby?.504:.836;
      head.position.set(0,h,.266);
      head.scale.set(baby?1:.798,baby?1.054:.854,baby?.892:1.101);
      R.mouth.position.set(0,-.136,.776);
      R.hand.position.set(-.513,h,.088);
      R.top.position.set(0,.694,0);
      hull(head,'head',[0xbde4ec,0x5297b4,0x1b477f,0x102e5d,0x0b1638,0x384f83],
        [[-.336,0,0,.066],[-.26,.449,.569,.056],[-.097,.596,.774,-.019],[.024,.572,.754,-.027],
          [.197,.504,.663,-.062],[.336,.351,.48,-.114],[.441,0,0,-.152]],32,8);
      jaw.position.set(0,-.14,-.024);
      hull(jaw,'belly',foam,[[-.267,0,0,.119],[-.214,.357,.511,.083],[-.114,.516,.696,.056],
        [-.01,.571,.758,.013],[.048,.519,.704,-.012],[.07,0,0,.04]],30,8);
      for(let i=-4;i<=4;i++){
        const x=i*.108;
        blade(jaw,'belly',[0x457193,0x9ec2d3],[[x,-.014,.784-.015*i*i,0],[x*.944,-.144,.729-.015*i*i,.008],[x*.618,-.244,.409-.011*i*i,0]]);
      }
      for(const s of [-1,1]){
        gaze(s,.417,.027,.511,baby?.092:.057,0x3af6ff,.764,.094,baby?1.055:.872);
        blade(head,'head',[0x061631],[[0,-.126,.756,.009],[s*.227,-.128,.704,.009],[s*.401,-.119,.557,.011],[s*.503,-.059,.411,0]]);
        for(let i=0;i<31;i++){
          const a=.157+.079*i,y=.142+.07*Math.sin(i*3.1)+.044*Math.cos(23*i);
          const r=.005+.008*Math.pow(Math.sin(i*2.166),4);
          const x=(.594-y*.348)*Math.sin(a),z=(.788-.595*y)*Math.cos(a)-.038;
          orb(head,'head',i%3?stars:[0xffd675],s*x,y,z,r,.84*r,r*1.14,4,7);
        }
        if(!baby){
          filigree(head,'head',[[0,-.066,.752,0],[s*.213,-.069,.708,.012],
            [s*.368,-.084,.593,.009],[s*.472,-.048,.455,.012],[s*.539,.021,.291,0]]);
          for(let j=0;j<3;j++){
            const a=.091*j;
            filigree(head,'head',[[s*(.274+a),.115,.556-.109*j,0],[s*(.328+a),.136,.508-.103*j,.009],
              [s*(.349+a),.104,.492-.121*j,.006],[s*(.315+a),.09,.529-.113*j,0]]);
          }
        }
        const fin=wing(body,s,s*(baby?.474:.353),h-.015,.079);
        const span=baby?.526:spirit?1.367:1.049;
        fin.rotation.y=-s*.087;
        const bend=group(fin);
        bend.rotation.z=s*(baby?-.18:.111);
        flight(bend,s,span,spirit?[0x12244c,0x475f95,0xb5cae6,0xfff0cc,0xffba57]:fins,
          [0x0a1638,0x1b3469,0x7198c7],stars,baby?5:11);
        blade(bend,'wing',[0x121a45,0x234780,0xb0cbdf],[[0,0,0,.143],[s*.45*span,.133*span,-.017,.108],[s*.83*span,.209*span,-.055,.046],[s*span,.332*span,-.139,0]],.54);
        if(spirit)filigree(bend,'wing',[[0,.056,.125,0],[s*.457,.221,.067,.028],[s*.932,.259,.022,.021],[s*span,.42,-.128,0]]);
        if(!baby){
          for(let j=0;j<3;j++)wisp(body,'wing',fins,[[s*.258,h,.32],[s*.56,h-.18,.569],
            [s*(.673+j*.051),h-.464,.217],[s*(.739+j*.072),h-.63,-.395+j*.123]],.099);
          for(let j=0;j<3;j++)filigree(bend,'wing',[[s*.046,.016,.115,0],[s*(.123+.13*j),.121+.041*j,.149,.014],
            [s*(.207+.136*j),.019+.061*j,.153,.008],[s*(.121+.138*j),.012+.052*j,.174,0]]);
        }
      }
      if(baby){
        for(let i=-1;i<=1;i++){
          blade(head,'head',fins,[[0,.388,-.162,.014],[.081*i,.584,-.212,.022],[.169*i,.681-Math.abs(i)*.08,-.241,0]],.88);
          orb(head,'head',stars,.196*i,.693-Math.abs(i)*.082,-.241,.031,.048,.035);
        }
      }else{
        for(let i=-2;i<=2;i++)blade(head,'head',spirit?[0xa25a21,0xffc15c,0xfff5ac]:fins,
          [[i*.056,.266,.167,.046],[i*.117,.432,-.149,.066],[i*.177,.701-.053*Math.abs(i),-.447,0]],.58,false,spirit?3:2);
        jewel(head,'head',0,.227,.529,.061,spirit?0xffc451:0x32eeff);
      }
      tail.position.set(0,h,-.182);
      tail.scale.setScalar(baby?.758:1);
      blade(tail,'tail',[0x102b61,0x193e74,0x385d8f,0x193364],
        [[0,0,.196,.318],[0,0,-.195,.309],[0,-.086,-.685,.223],[0,-.142,-1.117,.136],[0,.002,-1.453,.079]],1,false,8);
      const fluke=group(tail,0,0,-1.434),streamers=[];
      for(const s of [-1,1]){
        blade(fluke,'tail',fins,[[0,0,0,.06],[s*.182,.027,-.084,.119],[s*.39,.112,-.248,.092],[s*.661,.356,-.318,0]],.51,false,1);
        if(spirit){
          const streamer=group(fluke,s*.267,.051,-.138);
          streamers.push(streamer);
          wisp(streamer,'tail',[0x9e5d23,0xffcd6e,0xffe6af],[[0,0,0],[s*.417,-.781,-.371],[s*.895,-.058,-.079],[s*1.026,-.336,.146]],.029);
        }
      }
      const currents=group(body,0,h-.204,0);
      if(!baby)for(let i=0;i<(spirit?3:1);i++){
        const strand=group(currents);
        strand.rotation.y=i*2.094;
        const path=[];
        for(let j=0;j<=16;j++){
          const a=j*.25,r=.86+j*.018;
          path.push([r*Math.cos(a),j*.024-.24,r*Math.sin(a),.011*Math.sin(j*Math.PI/16)]);
        }
        blade(strand,'belly',stars,path,.65,true);
      }
      K.fx(currents);
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.26:1;
        tail.rotation.z=.091*k*Math.sin(t*2.08);
        fluke.rotation.x=k*.331*Math.sin(t*2.08-.64);
        streamers.forEach((v,i)=>{v.rotation.y=k*.34*Math.sin(t*2.12-1.42+i);});
        currents.rotation.y=t*.667;
      };
      return finish();
    }
  };
})();
