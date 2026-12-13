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
    build(K,stage) {
      const { R,baby,spirit,group,wing,hull,blade,glow,ring, tuft, filigree, jewel, finish } = K.sculpt(stage);
      const { body,head,tail } = R;
      const voidBlue = 0x080619, grape = 0x351246, wine = 0x800730, red = 0xef1838, amber = 0xff921b, white = 0xfff0a3;
      const bronze = [0x621130,0xf98822,0xffdb76,0xffffd6], lava = [wine,red,amber,white], obsidian = [voidBlue,grape,0x7d214a,voidBlue];
      const y = baby ? 0.647 : spirit ? 1.203 : 0.942;
      R.g.scale.setScalar(baby ? 0.755 : spirit ? 0.823 : 0.92);
      R.hover = false;
      R.lift = spirit ? 0.264 : baby ? 0.067 : 0.128;
      R.g.userData.modelId = 'dijiang';
      R.centerY = y;
      head.position.y = y;
      R.top.position.y = spirit ? 1.249 : 0.871;
      R.mouth.position.set(0,0,0.533);
      R.hand.position.set(0.54,y-0.276,0.163);
      // 玄甲分瓣包住内核。正面只留同心的日蚀，没有五官。
      hull(head,'head',[0x150321,wine,red,0x520528,voidBlue],[[-0.536,0,0],[-0.383,0.353,0.342],[-0.129,0.513,0.419],[0.124,0.487,0.423],[0.352,0.33,0.325],[0.501,0,0]],16);
      const core = group(head,0,0,0.407);
      const eclipse = new K.THREE.Mesh(new K.THREE.SphereGeometry(0.269,24,16),K.basic(baby ? 0xb7230e : 0x07031a));
      eclipse.userData.part = 'belly';
      eclipse.scale.z = 0.39;
      core.add(eclipse);
      const dial = group(core,0,0,0.019);
      ring(dial,white,0.263,0.016);
      ring(dial,red,0.286,0.009);
      const pulse = glow(core,baby ? amber : red,baby ? 0.492 : 0.314,0,0,0.124);
      for(let i=0;i<18;i++) {
        const tooth = group(dial);
        tooth.rotation.z = Math.PI*i/9;
        blade(tooth,'belly',[white,amber,red],[[0,0.259,0,0.009],[0.007,0.289,0,0.021],[0.056,i%3 ? 0.322 : 0.369,0,0]],0.48,true);
      }
      const seal = group(core,0,0,0.121);
      seal.scale.setScalar(baby ? 1 : spirit ? 0.76 : 0.447);
      for (let i=0;i<3;i++) {
        const mark = group(seal);
        mark.rotation.z = i*2*Math.PI/3;
        blade(mark,'belly',[white,amber,red],[[0,0,0,0.012],[0.012,0.083,0,0.031],[0.103,0.143,0,0.013],[0.164,0.091,0,0]],0.48,true);
      }
      // 核心外圈是密排的莲瓣，赤釉和金边随日轮逆向转动。
      const crown=group(head,0,0,.371);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,sw=Math.sin(a),cw=Math.cos(a);
        const point=(r,w,z)=>[cw*r-sw*w,sw*r+cw*w,z];
        const high=i%4===0?.479:i%2?.395:.429;
        tuft(crown,'belly',[wine,0xb61c37,0xff8829],point(.248,0,0),point(.343,.029,.01),point(high,.012,-.071),.067,2);
        filigree(crown,'belly',[[...point(.276,.007,.039),.004],[...point(.347,.065,.044),.012],[...point(high,.012,-.042),.001]]);
      }
      // 背面的漩纹由前后两层弧形鳞片构成，尾根从鳞片之间长出。
      for(let i=0;i<14;i++){
        const a=i*Math.PI/7,sw=Math.sin(a),cw=Math.cos(a);
        const spin=(r,w,z)=>[cw*r-sw*w,sw*r+cw*w,z];
        for(let j=0;j<2;j++) {
          const start=.082+j*.121;
          tuft(head,'head',j?[grape,wine,0xc34048]:[voidBlue,0x652054,red],
            spin(start,0,-.394+j*.066),spin(start+.106,.026,-.454+j*.075),
            spin(start+.194,.159,-.419+j*.061),.081+j*.022,2);
        }
        filigree(head,'head',[[...spin(.176,.007,-.482),.005],[...spin(.232,.044,-.477),.008],[...spin(.276,.154,-.442),0]]);
      }
      const feet = [], vanes = [], pinions=[];
      for(const s of [-1,1]) {
        const shard = (parent,tag,colors,path,d,lit) =>
          blade(parent,tag,colors,path.map(([x,...rest])=>[x*s,...rest]),d,lit);
        for(let i=0;i<4;i++) {
          const plate = group(head,0,0.227-i*0.119,0);
          shard(plate,'head',i%2 ? obsidian : [voidBlue,0x711435,0xc41c2c,voidBlue],[
            [0.196,-0.063,0.236,0.069],[0.414,0.012,0.203,0.142],[0.521,0.063,-0.067,0.096],[0.532,0.153,-0.391,0]],0.842);
          shard(plate,'head',bronze,[[0.231,-0.059,0.343,0],[0.445,0.029,0.325,0.024],[0.558,0.107,0.015,0]],0.57);
        }
        // 上翼折成向内的月牙，下翼垂向地面，合拢时环抱内核
        for(const upper of [true,false]) {
          const pivot = wing(body,s,s*0.374,y+(upper ? 0.173 : -0.115),-0.104);
          const base = group(pivot);
          base.rotation.z = s*(upper ? (baby ? -0.433 : spirit ? 0.32 : 0.187) : (baby ? -1.897 : spirit ? -1.226 : -1.681));
          base.rotation.y = s*(baby ? -0.834 : upper ? 0.125 : 0.441);
          base.scale.setScalar((upper ? 1 : 0.786)*(baby ? 0.575 : spirit ? 1.14 : 0.936));
          // 翼肩的短羽位于前后两侧，压在大翼根部之上
          for(const face of [-1,1])for(let row=0;row<2;row++){
            for(let j=0;j<5;j++){
              const u=j/4,x=.094+row*.126,h=.156-.316*u,z=face*(.203-row*.053)-.084*u;
              const par=row===0?[0x260d31,0xb42540,0xff8138]:[voidBlue,0x56123e,0xd73039];
              tuft(base,'wing',par,[s*x,h*.67,z*.35],[s*(x+.179),h*1.17,z+.024*face],
                [s*(x+.403-u*.109),h*1.98+.054,z*.89],.114-row*.012,1);
            }
          }
          const count = baby ? 3 : spirit ? 7 : 5;
          for(let i=0;i<count;i++) {
            const v = group(base,s*(0.183-i*0.025),0.076-i*0.058,-i*0.043);
            v.rotation.z = s*(0.607-i*0.943/count);
            const l = 1.082-i*0.046;
            v.name='pinion';
            pinions.push({v,s,i,rest:v.rotation.z});
            // 同一片主羽的表面和背面各有一排分叉的细羽，金纹顺着羽脊。
            for(const face of [-1,1]){
              const tone=i%2?[0x250921,0x872340,0xf16227]:[0x4c102e,0xba2941,0xffa02c];
              for(let j=0;j<3;j++){
                const x=.36+j*.139,z=face*(.067-.009*j)-.032*j;
                tuft(v,'wing',tone,[s*x,-.059,z],[s*(x+.137),-.109+j*.031,z+face*.025],
                  [s*(x+.253),-.202+.073*j,z-.043],.062-j*.004,1);
              }
              filigree(v,'wing',[[s*.358,-.05,face*.08,.004],[s*l*.737,-.04,face*.072-.039,.013],
                [s*l*.919,.091,face*.069-.07,.011],[s*l,.318,face*.051-.058,0]]);
            }
            shard(v,'wing',i%2 ? [voidBlue,0x5d0c49,wine,red] : [grape,0x6d0f2c,0xe43126,amber],
              [[0,0,0,0.108],[0.449,-0.069,0,0.153],[l*0.865,0.016,-0.094,0.107],[l,0.236,-0.061,0.056],[l*1.03,0.473,0,0]],0.485,false,1);
            shard(v,'wing',i%2 ? bronze : [red,amber,white],[[0.155,-0.043,0.059,0],[0.473,-0.113,0.081,0.039],[l*0.899,0.019,-0.033,0.017],[l,0.301,0.001,0]],0.53,true);
            if (spirit && i%2===0) {
              shard(v,'wing',bronze,[[l*0.91,0.074,0.051,0],[l*1.027,0.235,0.018,0.035],[l*1.06,0.62,0.025,0]],0.62);
              glow(v,red,0.218,s*l,0.332,0.054);
            }
          }
          shard(base,'wing',[voidBlue,grape,wine,0xfe5822],[[0,0,0,0.097],[0.289,0.097,0.078,0.183],[0.524,0.239,0.059,0.119],[0.638,0.526,0.013,0]],0.694);
          shard(base,'wing',bronze,[[0.078,0.011,0.142,0],[0.314,0.061,0.196,0.048],[0.536,0.213,0.132,0.022],[0.618,0.409,0.061,0]],0.431);
          vanes.push({base,s,upper});
        }
        for(let i=0;i<3;i++) {
          const leg = group(body,s*(0.112+0.133*i),y-(0.378-i*0.055),0.246-i*0.161);
          leg.name = 'foot';
          leg.scale.setScalar(baby ? 0.557 : spirit ? 1.119 : 0.909);
          leg.rotation.z = s*(0.064+i*0.395);
          shard(leg,'belly',obsidian,[[0,0,0,0.081],[0.055,-0.189,0.012,0.089],[0.041,-0.353,0.09,0.067],[-0.056,-0.504,0.205,0]]);
          shard(leg,'belly',bronze,[[0.053,-0.13,0.1,0],[0.068,-0.218,0.131,0.063],[0.049,-0.326,0.159,0.041],[-0.055,-0.504,0.213,0]]);
          feet.push({leg,phase:i*2.094+s*1.57});
        }
        const temple=group(head,s*.406,.037,.254);
        jewel(temple,'head',0,0,0,.063,red);
        if(!baby){
          filigree(temple,'head',[[0,0,0,.014],[s*.077,-.137,.034,.01],[s*.049,-.27,.031,.007]]);
          jewel(temple,'head',s*.049,-.302,.031,.037,amber);
        }
        const diadem = group(R.crest,0,0.29,0.045);
        diadem.scale.setScalar(baby ? 0.51 : spirit ? 1.161 : 0.853);
        shard(diadem,'head',obsidian,[[0,0,0,0.104],[0.255,0.181,0,0.135],[0.342,0.429,-0.126,0.067],[0.285,0.743,-0.259,0]]);
        shard(diadem,'head',bronze,[[0.024,-0.007,0.301,0.014],[0.221,0.171,0.155,0.043],[0.321,0.394,-0.011,0.028],[0.285,0.738,-0.224,0]],0.39,true);
      }
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const q=.057*i;
          tuft(R.crest,'head',i===1?bronze:obsidian,[s*.076,.261,.154],[s*(.229+q),.33,.108],
            [s*(.442+q),.464-q,-.128],.06,2);
        }
      }
      blade(R.crest,'head',bronze,[[0,0.279,0.17,0],[0,0.499,0.164,0.124],[0,baby?0.682:0.952,-0.042,0]],0.743);
      jewel(R.crest,'head',0,.507,.249,.056,red);
      tail.position.set(0,y,-0.389);
      for(const s of [-1,1])for(let i=0;i<5;i++){
        const h=i*.054;
        tuft(tail,'tail',[grape,wine,0xe62b41,amber],[s*.073,h*.29,0],[s*(.212-i*.023),h-.162,-.346],
          [s*(.461-i*.076),h+.086,-.886],.092,1);
      }
      for(let i=-1;i<=1;i++) blade(tail,'tail',lava,[[0,0,0,0.085],[i*0.233,-0.084,-0.424,0.093],[i*0.406,0.157,-0.967,0.053],[i*0.557,0.508,-1.239,0]],0.572);
      const gate = group(body,0,y,-0.584);
      if (spirit) {
        for(const s of [-1,1]) {
          const crescent = group(body,0,y,-0.277);
          for(let i=0;i<3;i++) {
            const tine = group(crescent,s*0.151,i*0.084,-i*0.04);
            blade(tine,'wing',i===0?bronze:lava,[[s*0.284,0.101,0,0],[s*0.808,0.616,0,0.054],[s*0.684,0.991,0,0.052],[s*0.242,1.278,0,0]],0.671);
          }
        }
        ring(gate,0xff6023,1.005,0.012);
        ring(gate,0xffce62,1.129,0.006);
        for(let i=0;i<36;i++) {
          const mark = group(gate);
          mark.rotation.z = i*Math.PI/18;
          blade(mark,'tail',i%3 ? [red,amber] : bronze,[[0,0.95,0,0],[0,1.074,0,i%3?0.012:0.049],[0,i%3?1.137:1.324,0,0]],0.41,true);
        }
        K.fx(gate);
      }
      R.update = (t,dt,state) => {
        const beat = t*(state?.sleep ? 1.2 : 4.3);
        dial.rotation.z = t*0.34;
        crown.rotation.z = -t*.093;
        for(const {v,s,i,rest} of pinions)v.rotation.z=rest+s*.045*Math.sin(beat*.66-i*.371);
        gate.rotation.z = -t*0.107;
        seal.rotation.z = -t*0.61;
        pulse.material.opacity = (baby?0.49:0.185)+0.124*Math.sin(beat);
        for(const {leg,phase} of feet) leg.rotation.x = 0.479*Math.sin(beat+phase);
        for(const {base,s,upper} of vanes) base.rotation.x=0.186*s*Math.sin(beat*0.524+(upper ? 0 : 1.526));
      };
      return finish();
    }
  };
})();
