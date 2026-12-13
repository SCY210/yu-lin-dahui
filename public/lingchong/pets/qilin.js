(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.qilin = {
    label: '碧玉麒麟', name: '麟宝', element: '土', tier: 'rare',
    voice: { pitch: 1250, type: 'sine' },
    egg: { shell: 0x5cc497, spot: 0xf0c04e, glow: 0xffe38a },   /* jade body lightened a touch, the gold scale-rim / hoof colour, the pale-gold spirit-flame glow */
    hatchLine: '呦呦！小麟踏云而来，主人吉祥！',
    lines: {
      head: ['呦～', '摸摸麟角，好运加倍！', '今晚打几局？', '本麟可是瑞兽哦'],
      belly: ['鳞片会痒的啦！', '哈哈，别数我的鳞片', '肚子软软的，不是玉做的'],
      wing: ['耳朵一扇，祥云就来', '呼～抖抖鬃毛', '别揉乱我的鬃毛！'],
      tail: ['尾巴卷卷，福气圈圈！', '别拽，这是祥瑞尾巴', '哼，转一圈给你看'],
      pet: ['呦呦…好舒服', '主人的手好暖', '再摸摸鬃毛嘛'],
      eat: ['好甜！灵气满满', '嗝～吐出一朵小云', '灵果最好吃了'],
      catch: ['接住啦！踏云一跃！', '瑞兽接杀，稳！', '再来一个！'],
      win: ['麒麟送福，连胜继续！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（祥云飘飘）']
    },
    stageNotes: {
      baby: '圆滚滚的小麒麟崽：大脑袋配小鹿一样的薄荷色鼻头，两颗软软的金色鹿角芽，头顶一撮祥云卷毛，脑后两缕卷鬃，四条小短腿踩着金色小蹄，尾巴尖一朵小云卷。',
      adult: '四脚站立的碧玉麒麟：向后扬起的金色分叉龙角，鹿一样的薄荷色口鼻，从头顶顺着后颈一道奶白云纹卷鬃，两肋各一排金边玉鳞，细长的腿配金蹄和白色蹄毛，尾巴末端一簇云卷。',
      ascend: '踏着一朵祥云昂首迈步，一只前蹄高抬，整片鬃毛化作一道金色灵焰向后飞扬，尾巴也燃成大片云焰，更大的龙角通体发光、角间浮着翠玉，蹄下铺开一层金云。'
    },
    ...window.LingShanhai.model('qilin',kirin)
  };

  function kirin(T,stage,compact,prepared){
    const A=window.LingShanhai.atelier(T,stage,compact,prepared);
    const {body,group,anim,baby,high,profile,tube,loft,oval,wire,gem,loop,hair,dot,rand,gold,ink,white}=A;
    const pearl=[0x9b8982,0xeedbc1,0xfffcf6,0xfff8ea],silk=[0x99827b,0xeee1d4,0xfff6df,0xffffff];
    const mint=[0x998e75,0xead8b8,0xc7ddbb,0x7db799,0x508777];
    const jade=[0x054338,0x0aa57d,0x62ffd5],flame=[0xa05717,0xf4b94e,0xffedb5,0xffffef];
    const h=baby?.709:high?1.172:1.113, len=baby?.811:1.082, rise=baby?.608:high?.961:.923;
    // 卷鬃、尾毛和云气沿光滑的曲线生长，较长的发束在转折处增加采样。
    function curl(parent,pal,path,width,depth=.68){
      const shape=path.map(([x,y,z,r])=>[x,y,z,r*width]);
      tube(parent,pal,shape,depth,1,12,path.length*6,[1,0,0]);
      if(compact)return;
      for(let j=0;j<4;j++){
        const a=2.399*j+rand(),k=.03+.11*rand();
        const silk=shape.map(([x,y,z,r],i)=>{
          const u=i/(shape.length-1),q=r*.88+.04*u*u;
          return [x+q*Math.cos(a),y+q*Math.sin(a),z+q*.5*Math.sin(a+.6),r*k];
        });
        tube(parent,pal,silk,.63,1,5,21,[1,0,0]);
      }
    }
    const trunk=group(body,0,h,0,'麟身'),neck=group(trunk,0,0,.446*len,'颈');
    const head=group(body,0,h+rise,.774*len,'鹿首');
    head.scale.setScalar(baby?1.03:.963);
    const strokes=[
      [[[0,.052,-.608*len,.305],[0,.043,-.389*len,.277],[0,.053,-.118*len,.224],
        [0,.034,.112*len,.266],[0,.016,.393*len,.328],[0,.041,.488*len,.283]],.094],
      [[[0,.026,.419*len,.268],[0,rise*.351,.559*len,.241],[0,rise*.68,.611*len,.193],
        [0,rise*.856,.677*len,.151],[0,rise,.783*len,.129]],.13]
    ];
    // 额头与口鼻是一整片曲面。鼻梁向眼窝过渡时略收，颊侧留出金色云纹的位置。
    loft(head,mint,[[-.215,0,0,.244],[-.194,.091,.143,.264],[-.148,.137,.251,.182],
      [-.103,.163,.301,.132],[-.065,.214,.312,.061],[.019,.238,.286,.003],
      [.103,.224,.239,-.027],[.188,.174,.196,-.052],[.246,.111,.14,-.066],[.268,0,0,-.073]],0,44,40);
    oval(head,[0x692d2e,0xd97556,0xffcc9d],0,-.107,.419,.056,.031,.023,4);
    dot(head,white,-.016,-.096,.44,.007);
    const jaw=group(head,0,-.186,.163,'下喙');
    oval(jaw,pearl,0,-.001,.115,.098,.039,.127,0);
    const lids=[];
    for(const s of [-1,1]){
      const face=group(head);face.scale.x=s;
      const eye=group(face,.154,.009,.222);
      eye.rotation.y=.716;eye.rotation.z=baby?.11:.26;
      // 眉弓自前额接到耳根，沿眼角向后收细。
      tube(face,[0x599a78,0xc2d5a5,0xebca6d],[[.031,.076,.279,0],[.117,.089,.224,.023],
        [.181,.137,.118,.026],[.249,.191,.012,0]],.521,0,10,26);
      const lid=group(eye,0,0,0,'眼睑');lids.push(lid);
      lid.scale.setScalar(baby?1.066:.777);
      oval(lid,ink,.006,0,.006,.08,.056,.026,6,.037,0,24,16);
      oval(lid,[0xe69d2b,0xffdf7c,0x9f4b12,0x28141a],-.006,-.003,.022,.059,.046,.023,4);
      oval(lid,0x18111b,-.018,.001,.038,.033,.039,.012,6,0,0,17,14);
      dot(lid,white,-.031,.021,.051,.011);
      dot(lid,0xffe6aa,.014,-.027,.046,.005);
      tube(lid,ink,[[-.083,-.011,.016,0],[-.02,.049,.021,.007],[.041,.043,.017,.012],[.107,.069,-.021,0]],.81,6,8,16);
      tube(face,0x503538,[[0,-.136,.433,.003],[.066,-.153,.409,.004],[.109,-.143,.343,0]],.77,6,7,13);
      tube(face,gold,[[.048,.079,.267,0],[.157,.112,.171,.011],[.196,.158,.061,.014],[.222,.182,-.056,0]],.59,3);
      for(let j=0;j<3;j++){
        const x=.164+j*.022,y=-.057-.029*j,z=.219-.043*j;
        tube(face,gold,[[x,y,z,0],[x+.038,y-.01,z-.046,.007],[x+.066,y+.013,z-.128,.006],
          [x+.052,y+.029,z-.079,.004],[x+.033,y+.017,z-.05,0]],.86,3,7,17);
      }
      const ear=group(face,.149,.111,-.118,'鹿耳');
      tube(ear,mint,[[0,0,0,.031],[.121,.041,-.066,.093],[.229,.097,-.119,.081],
        [.341,.168,-.147,.028],[.382,.204,-.161,0]],.589,0,18,24);
      tube(ear,[0x653d35,0xd58c62,0xffdb9c],[[.069,.026,.008,0],[.159,.067,-.022,.057],
        [.229,.102,-.065,.049],[.334,.174,-.124,0]],.37,1,16,24);
      for(let j=0;j<4;j++){
        tube(ear,silk,[[.048,.022,.021,0],[.104,.036+.009*j,.023,.021],
          [.174,.051+.014*j,-.006,.013],[.236,.079+.014*j,-.052,0]],.45,2,8,14);
      }
      anim.push(t=>{ear.rotation.x=.06*Math.sin(t*2.7+.3*s)+.17*Math.pow(Math.max(0,Math.sin(t*1.14+s)),24);});
      // 耳根覆住金线和鬓毛根部，短毛与后颈的长鬃分开摆动。
      for(let j=0;j<5;j++){
        const a=j/5;
        hair(face,j%2?mint:silk,[[.114,.105-a*.143,-.068,.011],
          [.214,.097-a*.161,-.091,.056],[.246,.065-a*.156,-.167,.043],
          [.303,.085-a*.224,-.231-.043*rand(),0]],.651,s,3);
      }
      const horn=group(face,.113,.148,-.038,'玉角');
      horn.scale.setScalar(baby?.432:high?1.316:1.027);
      const stem=[[0,0,0,.058],[.071,.126,-.118,.052],[.159,.191,-.298,.043],[.312,.296,-.499,.04],
        [.405,.32,-.744,.029],[.478,.351,-.922,.016],[.495,.489,-1.052,0]];
      tube(horn,gold,stem,1,3,16,43);
      for(const [a,dx,dy,dz] of (baby?[[.353,.04,.205,-.189]]:[[.166,.027,.275,-.136],[.312,.119,.149,-.166],
        [.479,.019,.283,-.185],[.65,.116,.16,-.184],[.801,.026,.222,-.112]])){
        const [x,y,z,r]=profile(stem,a);
        tube(horn,gold,[[x,y,z,.82*r],[x+dx*.5,y+dy*.371,z+dz*.243,.643*r],
          [x+dx,y+dy*.726,z+dz*.957,.379*r],[x+dx-.034,y+dy,z+dz,0]],.89,3,12,22);
      }
      for(let i=0;i<5;i++){
        const t=i/5;
        hair(face,pearl,[[.022,.17,.041,.007],[.05+.084*t,.229,-.011,.039],[.071+t*.075,.225,-.16,.037],
          [.116+.062*t,.271+.029*Math.cos(i),-.295,0]],.75,s,2);
      }
      if(high)wire(face,gold,[[.468,.752,-.947],[.339,.821,-.859],[.147,.868,-.801],[0,.885,-.771]],.006);
      // 同一条颈线上的内层短绒、长鬃和透光细丝错开相位。
      for(let row=0;row<2;row++){
        const mane=group(neck,0,rise,.184,'云鬃');
        mane.scale.x=s;
        for(let i=0;i<(baby?4:8);i++){
          const a=i/8,x=.114+.057*a+.025*row,y=.023-a*rise*.516+.061*rand();
          const d=(baby?.432:high?1.532:1.12)*(.619+.34*rand())+.088*row;
          const wave=(rand()-.5)*.216, lift=.109*Math.sin(a*7.1+row*.817);
          const path=[[x*.631,y,.051,0],[x+.062,y+.027,-d*.153,.878],[x+.119,y-.09+lift*.751,-d*.28,1.076],
            [x+.108,y-.146+wave,-d*.452,.862],[x+.053,y-.119+wave,-d*.639,.672],
            [x+.056,y+.002+lift,-d*.823,.351],[x+.098,y+.026+lift,-d*.961,.137],
            [x+.161,y-.031+wave+lift,-d*1.1,0]];
          curl(mane,high&&row&&i%2?flame:i%3?silk:pearl,path,.081-.022*row,.894);
        }
        anim.push(t=>{mane.rotation.x=.066*Math.sin(t*2.13+s+row*.88);});
      }
      for(let i=0;i<9;i++){
        const t=i/9,x=.012+.144*t,y=.778*rise-.054*rand(),z=.291-.144*t*t;
        hair(neck,pearl,[[s*x*.59,y+.174,z-.083,.015],[s*x*.862,y-.024,z+.072,.072],
          [s*x,y-.201,z+.082,.071],[s*x*1.18,y-.396+.05*t,z+.144,.051],
          [s*x*1.286,y-.512+.105*t+.041*rand(),z+.048,0]],.9,s,2);
      }
      if(!baby){
        // 从肩胛向背侧挑起的鎏金云肩。
        tube(trunk,gold,[[s*.21,.302,.568,0],[s*.318,.142,.501,.021],[s*.351,.105,.394,.016],
          [s*.31,.186,.388,.013],[s*.302,.162,.463,0]],.71,3,9,23);
        tube(trunk,gold,[[s*.322,.138,.416,.01],[s*.292,.167,.224,.011],[s*.241,.191,.063,0]],1,3,8,19);
        wire(neck,gold,[[s*.198,.465,.104],[s*.246,.352,.236],[s*.164,.294,.399],[0,.191,.443]],.019);
        wire(neck,gold,[[s*.209,.416,.072],[s*.239,.311,.221],[s*.176,.246,.373],[0,.149,.45]],.007);
        for(let j=0;j<4;j++)dot(neck,0xffd69a,s*(.064+j*.038),.187+j*.021,.441-j*.018,.013);
      }
      for(let j=0;j<3;j++){
        const a=.044*j;
        tube(trunk,gold,[[s*.21,.336-a,.639,0],[s*(.312+a*.3),.172-a,.581,.013],
          [s*.366,.027-a,.514,.018],[s*.364,.058-a,.392,.014],
          [s*.332,.141-a,.32,.009],[s*.277,.145-a,.183,0]],.768,3,7,23);
      }
      for(const front of [true,false]){
        const lifted=front&&s===-1&&!baby, x=s*(front?.165:.158), z=(front?.459:-.578)*len;
        const path=front?lifted?[[.19,0,.068],[.036,0,.179],[-.145,.054,.148],[-.239,.182,.115],
          [-.31,.329,.096],[-.398,.402,.083],[-.548,.327,.061],[-.687,.259,.056]]:
          [[.216,0,.064],[0,0,.172],[-.184,.038,.147],[-.307,.073,.105],[-.462,.094,.084],
           [-.57,.087,.063],[-.769,.127,.053],[-.912,.199,.063]]:
          [[.189,0,.076],[.049,0,.204],[-.117,.012,.196],[-.254,.091,.153],[-.374,.032,.108],
           [-.532,-.127,.074],[-.674,-.124,.056],[-.912,-.183,.06]];
        const leg=path.map(([y,d,r])=>[x,y*h,z+d+(front?0:(s<0?-.283*y:0)),r]);
        strokes.push([leg,baby?.078:front?.094:.115]);
        const end=leg.at(-1),hoof=group(trunk,...end.slice(0,3),'蹄');
        if(!baby){
          const border=group(trunk,0,0,0,'腿甲');
          const line=leg.slice(1,6).map(([x,y,z,r],i)=>[x+s*(r+.004),y,z+.005+.022*Math.sin(i*3),[.0,.019,.012,.008,0][i]]);
          tube(border,gold,line,.86,3,7,18);
          const [a,b,c]=line[1];
          tube(border,gold,[[a,b,c,0],[a+s*.01,b-.073,c+.027,.016],[a-s*.038,b-.101,c+.071,.013],[a-s*.048,b-.058,c+.086,0]],.96,3,7,18);
          anim.push(()=>border.position.copy(A.steps[(s>0?2:0)+(front?0:1)]).multiplyScalar(.112));
        }
        if(lifted)hoof.rotation.x=.512;
        for(const j of [-1,1]){
          const half=group(hoof,j*.026,0,0);
          half.rotation.y=j*.087;
          loft(half,gold,[[-.094,0,0,.038],[-.089,.041,.084,.049],[-.057,.042,.079,.042],
            [.004,.038,.06,.017],[.047,.031,.048,0],[.064,0,0,0]],3,17,15);
        }
        for(let j=0;j<7;j++){
          const a=j*.897,dx=Math.sin(a),dz=Math.cos(a);
          hair(hoof,silk,[[0,.239,-.026,.007],[.051*dx,.146,.069*dz,.051],
            [.062*dx,.092,.073*dz,.057],[.077*dx,.029,.074*dz-.04,.038],
            [.103*dx,.014+.05*rand(),.089*dz-.136,0]],.741,s,2);
        }
        const offset=A.steps[(s>0?2:0)+(front?0:1)],rest=hoof.position.clone();
        anim.push((t,dt,state)=>{
          const w=state.walk||0,f=(state.step||0)+(s*(front?1:-1)<0?Math.PI:0);
          offset.set(0,w*(.142*Math.max(0,Math.sin(f))-.909*h-end[1]),w*((front?.49:-.58)*len-end[2]+(baby?.185:.296)*Math.cos(f)));
          hoof.position.copy(rest).add(offset);
        });
      }
    }
    window.LingShanhai.coat(A,trunk,strokes,h,true);
    gem(head,0,.128,.187,.029,jade);
    if(!baby){
      const pendant=group(neck,0,.179,.45,'坠饰');
      loop(pendant,0,0,0,.074,.093,.017);
      gem(pendant,0,0,.014,.066,jade);
      wire(pendant,gold,[[0,-.081,0],[0,-.187,0]],.007);
      dot(pendant,0x1ac198,0,-.189,0,.019);
      anim.push(t=>{pendant.rotation.z=.112*Math.sin(2.4*t);});
    }
    if(high){
      wire(head,gold,[[0,.885,-.771],[0,.788,-.771]],.009);
      gem(head,0,.665,-.771,.086,jade);
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const q=i*.083;
        curl(body,i===1?flame:silk,[[s*.156,.161,-1.071,0],[s*.255,.052,-.873,.527],
          [s*(.299+q),.113-q*.772,-.327,.741],[s*(.286-q),.023+q*.378,.294,.614],
          [s*.197,.033,.678+q,.919],[s*.207,.17+q,.969,.438],[s*.293,.273+q,.741,0]],.064);
      }
    }
    // 云尾由腰后抽出，先上扬，再向内卷成完整的一道弧。
    const tail=group(trunk,0,.069,-.766*len,'流苏尾');
    tail.scale.setScalar(baby?.584:high?1.071:.846);
    tube(tail,mint,[[0,0,0,.087],[0,-.034,-.181,.065],[.063,.043,-.358,.049],[.083,.177,-.465,.071]],.884,0);
    for(let i=0;i<15;i++){
      const bundle=group(tail,0,0,0,'尾束'),a=2*Math.PI*i/15,r=.105+.129*rand();
      const x=.104+r*Math.cos(a),q=r*Math.sin(a),u=rand(),curlY=.067*Math.cos(4*a);
      const path=[[.042,.016,-.196,0],[x*.389,.064+q*.353,-.387,.67],
        [x*.677,.339+q*.697,-.506,1.01],[x,.469+q,-.794-curlY,1.1],
        [x+.056,.38+q*.683,-.981-q,.91],[x+.095,.117,-1.107-q,.738],
        [x+.088,-.131-q,-1.046-q,.63],[x+.063,-.306-q,-.884-.352*q,.458],
        [x+.023,-.479-q*.937,-.771+.081*u,high?.517:.237],
        [x+.031,-.607-q*.718,-.81+.105*u,high?.426:0]];
      if(high)path.push([x+.065,-.788,-.887+.138*u,.356],[x+.103,-.918,-.774,.246],[x+.129,-.965,-.528,0]);
      curl(bundle,high&&i%3===0?flame:i%2?pearl:silk,path,.092,.774);
      anim.push(t=>{bundle.rotation.x=.066*Math.sin(1.84*t-i*.29);});
    }
    body.rotation.order='YXZ';body.rotation.y=-1.018;
    anim.push((t,dt,state)=>{
      const blink=Math.max(.051,1-Math.pow(Math.max(0,Math.cos(t*1.9+1.4)),206));
      for(const lid of lids)lid.scale.y=(baby?1.066:.777)*blink;
      head.rotation.order='YXZ';head.rotation.y=.311+.077*Math.sin(t*.971);
      head.rotation.x=(baby?-.112:-.087)+.035*Math.sin(t*1.84)+(state.skill==='butt'?.25:0)*(state.flare||0);
      body.scale.y=1+.009*Math.sin(t*2.03);
      tail.rotation.y=.128*Math.sin(t*1.846);
    });
    return A.finish();
  }
})();
