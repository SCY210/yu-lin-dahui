/* 珍珠灵猫 · 三态共用分片曲面与骨骼。长纱散珠跟随同一片网格的形变，不请求外部贴图。 */
(function(){
 'use strict';
 const pets=window.LingPets ||= Object.create(null);
 function build(K,stage,options={}){
 if(!['baby','adult','ascend'].includes(stage))throw new Error('珍珠灵猫没有这个形态');
 const T=K.THREE,baby=stage==='baby',adult=stage==='adult',ascend=stage==='ascend';
 const size=new T.Vector3(...(baby?[.64,.63,.74]:adult?[.84,.85,.9]:[1,1,1]));
 let skeleton;

 const {sin:S,cos:C,PI,abs:A,max,min,pow}=Math,tau=2*PI,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=(v)=>new T.Color(v),mix=(a,b,t)=>a+(b-a)*t,clamp=x=>max(0,min(1,x));
 let seed=213;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function joint(p,n,x=0,y=0,z=0){const j=new T.Bone();j.name=n;j.position.set(x,y,z);j.rotation.order='ZXY';p?.add(j);return j}
 const root=joint(null,'Pearl'),trunk=joint(root,'Spine'),head=joint(trunk,'Head',192,299,74),legs=[],ears=[],eyes=[],wings=[];
 const blinkL={value:V()},blinkR={value:V()},ut={value:0}, ug={value:0}, shut={value:0};
 const vert=[
 '#include <skinning_pars_vertex>',
 'varying vec4 clearEye;',
 'attribute vec4 tint;attribute vec3 wind;varying vec4 col; varying vec2 uv0;varying vec3 N;',
 'uniform vec3 tether;',
 'uniform vec3 glintL;uniform vec3 glintR;uniform float now;uniform float greeting;uniform float shut;varying float eyeV;varying float flank;',
 'void main(){col=tint;uv0=uv;vec3 objectNormal=normal;vec3 transformed=position;',
 '#include <skinbase_vertex>',
 '#include <skinnormal_vertex>',
 '#include <skinning_vertex>',
 // 小颗粒按骨骼中心展开。半径随模型缩放，逐像素计算球面反光。
 'if(tint.w>17.5 && tint.w<19.5){',
 ' vec4 q=modelViewMatrix*vec4(transformed,1.);float radius=wind.z*length(modelViewMatrix[0].xyz);',
 ' q.xyz+=radius*vec3(uv*2.-1.,.51);gl_Position=projectionMatrix*q;',
 ' clearEye=vec4(0.);N=vec3(0.,0.,1.);flank=0.;eyeV=0.;return;}',
 'N=normalize(normalMatrix*objectNormal);vec3 p=transformed;',
 'clearEye=vec4(0.);eyeV=0.;flank=wind.z;',
 'if(tint.w>7.5&&tint.w<9.5){p+=mat3(skinMatrix)*(wind*shut+vec3(0.,0.,.84*4.*shut*(1.-shut)*uv.y));}else if(tint.w>3.5&&tint.w<4.5)eyeV=wind.y;',
 'else if(wind.x!=0.){float a=now*1.35+wind.y; p+=wind.x*vec3(sin(a)*.58,cos(a*.93)*wind.z+.6*greeting,sin(a*1.12-.2)*1.5);}',
 'if(abs(tint.w-.2901)<.00004)p+=mat3(skinMatrix)*tether*(1.-smoothstep(.0,.48,uv.y));',
 'if(tint.w< -2.||abs(tint.w-.2901)<.00004){vec3 a=(modelViewMatrix*vec4(p,1.)).xyz;vec3 b=(viewMatrix*vec4(glintL,1.)).xyz;vec3 c=(viewMatrix*vec4(glintR,1.)).xyz;clearEye=vec4(a.xy-b.xy,a.xy-c.xy)/max(.000001,length(modelMatrix[0].xyz));eyeV=smoothstep(13.,22.,min(length(clearEye.xy),length(clearEye.zw)));}',
 'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'
 ].join('\n');
 const frag=[
 'varying vec4 clearEye;',
 'varying vec4 col;varying vec2 uv0;varying vec3 N;uniform float shut;varying float eyeV;varying float flank;',
 'vec3 light(vec3 n,vec3 c,float m){',
 ' float key=clamp(dot(n,vec3(.62,.54,.56))*.6+.46,0.,1.);',
 ' float back=pow(max(0.,dot(n,normalize(vec3(-.84,.32,-.22)))),2.);',
 ' float edge=pow(1.-clamp(n.z,0.,1.),3.);',
 ' vec3 shade=mix(vec3(.52,.416,.396),vec3(1.,.98,.97),key);',
 ' vec3 t=c*shade+edge*vec3(.158,.129,.116)+back*vec3(.275,.228,.2);',
 ' float spot=max(0.,dot(n,normalize(vec3(-.26,.45,.86))));',
 ' float strip=pow(max(0.,dot(n,normalize(vec3(.7,.36,.57)))),14.);',
 // 珠母薄片沿折线反光，根部暖金，梢部近白。
 " if(m>19.5){",
 "  float q=abs(2.*uv0.x-1.),v=uv0.y;",
 "  float foil=pow(1.-q,6.)+.71*smoothstep(.71,.91,q);",
 "  float opal=pow(spot,7.)+.6*strip;",
 "  t=c*(.654+.187*key+.061*cos(q*6.+v*3.))+vec3(.107,.124,.159)*opal;",
 "  t=mix(t,vec3(1.,.942,.849),.59*foil)+vec3(.137,.124,.108)*pow(v,5.);",
 "  t=mix(t,vec3(.878,.625,.405),.54*smoothstep(.71,.99,q));",
 " }else if(m>16.5){",
 "  float shine=.5+.5*sin(n.x*6.2+n.y*5.2+n.z*3.1);",
 "  float grain=pow(.5+.5*cos(uv0.y*37.7+uv0.x*4.),6.);",
 "  float sparkle=pow(spot,17.)+strip*.52+.51*grain;",
 "  t=mix(vec3(.314,.148,.086),vec3(.927,.767,.636),.18+.46*key+.27*shine)+sparkle*vec3(.52,.48,.42)+vec3(.154,.128,.09)*edge;",
 " }else if(m>15.5){",
 "  float gloss=pow(spot,54.);",
 "  float glimmer=pow(max(0.,dot(n,normalize(vec3(.44,.48,.74)))),44.);",
 "  float shell=pow(max(0.,1.-n.z),1.19);",
 "  float mist=.5+.5*sin(n.x*3.+n.y*6.+n.z*4.);",
 "  t=mix(vec3(.666,.471,.406),vec3(.949,.886,.862),smoothstep(-.86,.89,n.y+.16*n.x));",
 "  t+=vec3(.021,.063,.151)*mist*pow(spot,4.)+vec3(.08,.071,.089)*strip;",
 "  t+=vec3(.32,.42,.49)*gloss+.094*glimmer+vec3(.3,.174,.095)*pow(max(0.,-n.y),5.);",
 "  t=mix(t,vec3(1.,.796,.656),.62*shell)+vec3(.138,.124,.152)*pow(shell,2.);",
 " }else if(m>14.5){",
 "  vec2 p=uv0*2.-1.;float r2=dot(p,p);float vein=pow(.5+.5*cos(p.x*19./(1.25+p.y)+p.y),3.);",
 "  float lip=smoothstep(.58,1.,r2);float fold=.5+.5*cos(9.*p.x+p.y*.63);",
 "  t=c*(.75+.16*key+.064*vein+.056*fold)+vec3(.12,.079,.063)*lip;",
 "  t+=vec3(.142,.122,.135)*pow(spot,7.)+vec3(.104,.086,.073)*pow(lip,4.);",
 " }else if(m>13.5){",
 " float q=abs(2.*uv0.x-1.);float v=uv0.y; float pleat=sin(q*14.+v*3.1+sin(q*9.));",
 " t=c*(.74+.23*key+.044*pleat)+vec3(.17,.13,.115)*pow(v,5.)+vec3(.118,.065,.044)*pow(q,4.)+vec3(.124,.114,.103)*pow(spot,5.);",
 " }else if(m>12.5){",
 " float flicker=sin(n.x*8.+n.y*6.-n.z*4.);",
 " t=c*(.49+.375*key+.125*flicker)+vec3(.37,.31,.29)*pow(spot,18.)+vec3(.413,.328,.277)*strip+vec3(.51,.413,.321)*pow(max(0.,1.-n.z),1.68);",
 " t+=vec3(.52,.39,.25)*pow(max(0.,dot(n,normalize(vec3(.12,-.71,.89)))),32.);",
 " }else if(m>11.5) {",
 " float wav=sin(n.x*5.-n.y*6.+.3); float fres=pow(max(0.,1.-n.z),1.2);",
 " t=c*(.52+.34*key+.137*wav)+vec3(.57,.4,.27)*(pow(spot,28.)+strip*.72)+vec3(.51,.42,.35)*fres;",
 " t+=vec3(.44,.36,.25)*pow(max(0.,dot(n,normalize(vec3(.07,-.63,.88)))),38.);",
 " } else if(m>10.5) {",
 " float lower=pow(max(0.,.37-n.y*.79+.12*n.x),1.3); float pearl=pow(max(0.,1.-n.z),1.24);",
 " t=c*(.705+.102*key)+vec3(.123,.167,.206)*pow(spot,4.)+vec3(.021,.055,.074)*pow(max(0.,n.x+.19),3.);",
 " t=mix(t,vec3(.53,.283,.24),smoothstep(.18,1.,lower)*.54);",
 " t+=vec3(.24,.23,.21)*pearl+vec3(.55,.61,.69)*pow(spot,86.)+.076*strip+vec3(.15,.077,.089)*pow(max(0.,-n.y),6.)+vec3(.14,.125,.11)*pow(max(0.,dot(n,normalize(vec3(.29,.64,.79)))),37.);",
 " } else if(m>9.5) {",
 " float v=uv0.x*2.-1.;float y=uv0.y; float lace=pow(abs(sin(v*12.7+y*.8+.43*sin(v*5.2-y))),14.);",
 " t=c*(.76+.18*key+.038*lace)+vec3(.095,.064,.04)*pow(abs(v),4.)+vec3(.12,.09,.04)*pow(y,5.);",
 " t+=vec3(.076,.072,.062)*pow(spot,4.);",
 " }",
 ' else if(m>1.5&&m<2.5) {t=c*(.48+.38*key+.15*sin(n.y*13.+n.x*6.))+pow(spot,24.)*.84+strip*.6+edge*.38+back*.56;}',
 ' else if(m>2.5&&m<3.5) {t=c*shade*.94+vec3(.145,.169,.212)*pow(spot,3.)+pow(spot,54.)*.61+strip*.22+edge*.31+back*.30+vec3(.09,.036,.015)*pow(max(0.,-n.y),5.);}',
 ' else if(m>3.5&&m<4.5){vec2 p=(uv0-.5)*2.;float r=length(p);float an=atan(p.y,p.x);',
 '   float low=1.-smoothstep(-.95,.47,p.y);',
 '   vec3 iris=mix(vec3(.288,.157,.129),vec3(.559,.42,.336),low);',
 '   iris+=.006*sin(48.*an+6.6*r)+.005*sin(91.*an-r*5.);',
 '   iris=mix(vec3(.182,.108,.085),iris,smoothstep(.299,.57,r));',
 '   iris=mix(iris,vec3(.314,.185,.134),smoothstep(.743,.963,r));',
 '   iris=mix(iris,vec3(.748,.532,.467)*(.73+.27*low),smoothstep(.923,1.139,r));',
 '   float sheen=exp(-19.*dot(p-vec2(-flank*.24,.34),p-vec2(-flank*.24,.34)));',
 '   t=iris+vec3(.021,.025,.024)+.184*sheen;',
 '   t+=vec3(.503,.535,.551)*(1.-smoothstep(.038,.177,length(p-vec2(-flank*.26,.275))));',
 '   t+=.117*exp(-125.*dot(p-vec2(.438,.221),p-vec2(.438,.221)));t+=.066*exp(-171.*pow(abs(length(p-vec2(0.,-.102))-.532),2.))*smoothstep(.078,.39,p.y);',
 '   t+=vec3(.026,.019,.016)*smoothstep(.11,.76,-p.y);',
 '   t*=1.-.179*smoothstep(.56,.966,eyeV);t+=vec3(.063,.044,.032)*(1.-smoothstep(.03,.41,abs(r-.78)))*smoothstep(.1,.77,-p.y);',
 ' }',
 ' else if(m>6.5&&m<8.5){float k=clamp(dot(n,vec3(.34,.43,.815))*.5+.485,0.,1.);',
 '   vec2 f=uv0;float wave=f.x*5.1+f.y*(.24+.64*sin(f.y*.097))+2.*sin(f.x*.32+f.y*.51);',
 '   float grain=.0031*(sin(wave*1.14)+sin(wave*1.88+1.6)+sin(wave*.4+1.));',
 '   t=c*mix(vec3(.676,.586,.548),vec3(.998,.978,.976),k)+edge*vec3(.116,.095,.073)+vec3(grain);if(m>7.5)t=mix(t,vec3(.804,.605,.535),.66*shut*uv0.y);',
 '   if(m<7.5&&f.y<61.){',
 '    float fall=smoothstep(29.,53.,abs(f.x))*smoothstep(-30.,-5.,f.y)+smoothstep(5.,30.,f.y);',
 '    t*=vec3(1.)-vec3(.081,.138,.169)*min(fall,1.);',
 '    vec2 inset=(vec2(abs(f.x),f.y)-vec2(34.,-18.2))*vec2(.079,.193);',
 '    t*=1.-vec3(.058,.136,.113)*exp(-dot(inset,inset));',
 '   }',
 '   if(m<7.5&&f.y<7.&&f.y> -33.){',
 '    float x=abs(f.x);float z=f.y+8.32;',
 '    float blue=exp(-pow(x*.111,2.)-pow(abs(z)*.195,2.));',
 '    float top=clamp(1.0+.174*z,.22,1.12);',
 '    float nose=exp(-pow(x*.227/top,3.8)-pow(abs(z+.19)*.314,3.61));',
 '    float naris=exp(-pow(abs(x-2.53)*1.044,2.)-pow(abs(z+.026)*1.04,2.));',
 '    float seam=exp(-pow(x/1.05,2.)-pow(abs(z+4.89)/3.83,2.));',
 '    float mouth=exp(-pow(x/8.31,2.)-pow(abs(f.y+17.14+x*.38)/.82,2.));',
 '    float heart=exp(-pow(x/1.79,2.)-pow(abs(f.y+17.29)/1.34,2.));',
 '    t=mix(t,vec3(1.,.774,.724),blue*.211);',
 '    t=mix(t,vec3(1.,.653,.598),nose*.74);',
 '    t=mix(t,vec3(.813,.355,.281),naris*.67);',
 '    t=mix(t,vec3(.753,.401,.349),seam*.145+heart*.26+mouth*.261);',
 '   }',
 ' }',
 ' else if(m>8.5&&m<9.5){t=c*(.89+.10*key);if(uv0.y<.99)t=mix(t,vec3(.474,.267,.24),smoothstep(.72,.955,shut));}',
 ' else if(m>4.5&&m<5.5) t=c;',
 ' else if(m>5.5) t+=.11*pow(spot,4.)+vec3(.095,.067,.012)*strip;',
 ' else if(m<1.5){float ph=uv0.x*709.+sin(uv0.y*14.+uv0.x*51.)*2.7; float g=sin(ph*3.1)+sin(ph+uv0.y*24.)+.5*sin(ph*1.49);',
 ' t*=.989+.012*g*clamp(2.-fwidth(ph),.18,1.);t+=vec3(.036,.024,.021)*pow(max(0.,dot(n,vec3(-.2,.3,.93))),7.);}',
 ' return t;}',
 'void main(){vec3 n=normalize(N);if(n.z<0.)n=-n;',
 ' float m=col.a;vec3 c;float alpha=1.;',
 'if(m>3.5&&m<4.5&&(eyeV<.285*shut||eyeV>1.-.715*shut||shut>.991))discard;',
 'if(m>17.5 && m<19.5){vec2 b=uv0*2.-1.;float rr=dot(b,b);if(rr>1.)discard;',
 ' n=vec3(b,sqrt(max(0.,1.-rr)));m=m<18.5?16.:13.;}',
 '#ifdef SHEER',
 ' float across=uv0.x;float along=uv0.y;float edge=max(0.,abs(2.*across-1.));float angular=1.-abs(n.z);',
 ' float ridges=sin(across*22.+along*7.+.95*sin(along*6.));float line=pow(abs(sin(across*20.+along*5.+sin(along*6.))),18.);',
 ' float shine=pow(max(0.,dot(n,normalize(vec3(.12,.77,.62)))),9.);',
 ' c=col.rgb*(.81+.16*n.y+.071*ridges)+vec3(.051,.055,.073)+.195*shine+.184*angular+.054*line+vec3(.085,.062,.047)*pow(abs(ridges),4.);',
 ' float rim=smoothstep(.88,.996,edge);c=mix(c,vec3(1.,.902,.805),.68*rim);',
 ' if(m>1.){',
 ' float strand=across*17.+1.8*along+.9*sin(along*4.+across*11.);',
 ' float hairs=sin(strand*2.7)*.44+sin(strand*4.6+.5)*.24+sin(strand*1.23)*.32;',
 ' float end=smoothstep(.04,.31,along)*(1.-smoothstep(.66+.19*hairs,.994,along));',
 ' float f=pow(clamp(1.-edge*edge,0.,1.),.78);',
 ' c=col.rgb*(.82+.14*n.y+.092*along+.053*hairs+.044*angular+.067*edge)+.056*shine;',
 ' c=mix(c,vec3(1.,.945,.84),.43*pow(angular,2.)+.07*max(0.,hairs));',
 ' alpha=min(.92,(m-1.)*end*f*(.76+.29*hairs+.13*along));',
 ' }else{alpha=min(.97,m+.115*line+.31*rim+.16*angular+.16*shine+.087*ridges);}',

 " if(m<0. && m> -2.){",
 " float u=across-.5;float v=along;float core=u+.022*sin(v*7.7);",
 " float wid=max(.007,fwidth(core)*.74);float mid=1.-smoothstep(.003,.007+wid,abs(core));",
 " float luster=pow(max(0.,dot(n,normalize(vec3(.41,.19,.89)))),8.);",
 " if(m>-.999){",
 " float branching=cos((v-.29*abs(core)*2.+.028*sin(7.*v+3.*u))*24.);",
 " float lace=pow(abs(branching),17.)*smoothstep(.01,.21,abs(u))*(1.-smoothstep(.26,.51,abs(u)));",
 " float fiber=pow(max(0.,cos(across*36.+.92*sin(v*8.+across*4.))),7.);",
 " float crest=clamp(mid*.64+lace*.25+rim*.88,0.,1.);",
 " float fold=cos(v*9.+u*4.4+sin(u*2.)*5.);",
 " float narrow=pow(max(0.,sin(15.*u+v*4.+fold)),18.);",
 " c=col.rgb*(.73+.14*n.y+.045*fiber+.124*fold)+vec3(.113,.072,.064)+vec3(.082,.106,.181)*luster+.087*angular;",
 " c=mix(c,vec3(1.,.903,.774),crest)+(.17*narrow+.121*shine+.042*lace);",
 " alpha=min(.93,-m*.75+.057*fiber+crest*.48+.155*angular+.106*shine+.19*(1.-v)+narrow*.22);",
 " }else{",
 " float k=-m-1.;float thread=sin(61.*u+v*5.+sin(13.*u-4.*v)*.6);float ripples=.48*sin(14.*u+6.*v)+.52*cos(21.*u-2.*v);",
 " float bend=cos(22.*u+6.*v+1.9*sin(v*11.+k*8.)+.3*sin(24.*u-12.*v));",
 " float filament=exp(-23.*bend*bend)*smoothstep(.06,.73,v);",
 " float piping=1.-smoothstep(.009,.013+fwidth(edge)*.81,abs(edge-.982));",
 " float slip=smoothstep(.15,.95,abs(n.x-.31*n.y)+.3*angular);",
 " float stream=sin(v*29.+u*4.+sin(u*29.-v*38.)*.69-k*4.);",
 " float eddy=.5+.5*stream;",
 " float laceWarp=sin(112.*u+v*29.+1.2*sin(92.*v))+sin(55.*u-213.*v+k*25.+2.7*sin(u*13.+v*11.));",
 " float fleck=smoothstep(1.42,1.99,laceWarp)*smoothstep(.21,.72,v)*smoothstep(.19,.62,abs(u)+.19*eddy)*smoothstep(.17,.61,abs(n.x)+abs(n.y));",
 " float gild=clamp(pow(eddy,3.)*filament*.61+.78*piping+.12*slip+fleck*.98,0.,1.);",
 " float prism=(.5+.5*sin(u*13.+v*19.+k*14.))*pow(max(0.,.32+.71*luster+.21*n.y),2.);",
 " c=col.rgb*(.748+.134*n.y+.074*ripples+.042*thread+.096*bend)+vec3(.084,.052,.059)+.081*angular+vec3(.053,.108,.226)*prism+.11*shine;",
 " c=mix(c,vec3(1.,.892,.765),clamp(.19*rim+.77*gild,0.,1.));",
 " c+=vec3(.171,.195,.197)*pow(max(0.,ripples+.113*eddy),4.)+vec3(.071,.109,.147)*slip;",
 " float yarn=pow(max(0.,cos(57.*u+3.*sin(4.*v+3.*u)+v*5.)),14.)*pow(eddy,3.);c+=vec3(.32,.39,.45)*fleck+vec3(.24,.205,.211)*yarn; alpha=min(.94,k*.8+.44*fleck+.071*luster+.109*angular+.12*shine+.105*rim+.043*ripples+.015*thread+.31*gild+.23*yarn);",
 " }",
 " }",
 " if(m< -3.){",
 " float w=across*16.+.61*sin(6.*along+across*4.);",
 " float hair=.43*cos(3.2*w)+.36*cos(1.7*w+along*8.)+.21*cos(w*5.7);",
 " float lock=sin(9.*across-1.+sin(7.*along+across*3.));",
 " float pearl=pow(max(0.,cos(11.*across+along*3.1+lock*.6)),4.);",
 " float safe=smoothstep(9.,13.5,min(length(clearEye.xy),length(clearEye.zw)));",
 " float tip=1.-smoothstep(.558+.198*hair,1.,along);",
 " c=col.rgb*(.804+.091*n.y+.041*hair+.044*lock+.112*along)+vec3(.059,.069,.081)*pearl+.052*shine+.022*angular;",
 " alpha=safe*tip*smoothstep(.0,.13,along)*min(.98,(-m-3.)*(.92+.19*hair+.21*pearl))*(1.-.91*pow(edge,2.4));",
 " }else if(m< -2.){",
 " float u=across;float v=along;float silkWave=sin(u*19.+v*8.+1.2*sin(v*6.+u*4.));",
 " float fine=pow(max(0.,cos(u*51.+v*5.+.84*sin(4.*u+v*9.))),4.);",
 " float roll=pow(max(0.,sin(u*9.+v*5.+.46*sin(u*7.))),2.);",
 " float hem=smoothstep(.86,.99,edge)*(1.-smoothstep(.72,1.,v));",
 " float tip=1.-smoothstep(.81+.061*silkWave,1.,v);",
 " c=col.rgb*(.86+.08*n.y+.089*silkWave+.07*fine)+vec3(.097,.056,.054)+vec3(.127,.146,.168)*roll+.08*shine;",
 " c=mix(c,vec3(.985,.861,.762),hem*.68);",
 " alpha=eyeV*tip*min(.98,(-m-2.)*(.92+.094*fine+.083*silkWave)+.142*roll+.1*angular+.127*hem);",
 " }",
 ' if(abs(m-.2901)<.00004)alpha*=smoothstep(20.,27.,min(length(clearEye.xy),length(clearEye.zw)));',
 '#else',
 ' c=light(n,col.rgb,m);',
 '#endif',
 ' gl_FragColor=vec4(c,alpha);}'
 ].join('\n');
 const mats=[0,1].map(s=>new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{now:ut,greeting:ug,shut,glintL:blinkL,glintR:blinkR},side:T.DoubleSide,defines:s?{SHEER:1}:{},transparent:!!s,depthWrite:!s}));
 const bins=new Map(),boneIndex=[],boneWeight=[],joints=[trunk];
 function bucket(j,k){if(!bins.has(j))bins.set(j,{});return bins.get(j)[k]??={pos:[],uv:[],col:[],w:[],idx:[]}}
 // 收尖处的同排顶点重合，只保留三角扇。第 1 位表示起点，第 2 位表示终点。
 function grid(j,nu,nv,col,type,fn,layer=0,poles=0){
  const b=bucket(j,layer),off=b.pos.length/3,bas=Q(col);
  for(let i=0;i<=nv;i++)for(let l=0;l<=nu;l++){
   const u=l/nu,v=i/nv,[p,c=bas,h=1,wx=0,wy=0,wz=0,x=u,y=v]=fn(u,v,l,i);
   b.pos.push(p.x,p.y,p.z);b.col.push(c.r*h,c.g*h,c.b*h,type);b.w.push(wx,wy,wz);b.uv.push(x,y);
   if(l<nu&&i<nv){
     const r=off+i*(nu+1)+l;
     if(!(poles&1)||i>0)b.idx.push(r,r+1,r+nu+1);
     if(!(poles&2)||i<nv-1)b.idx.push(r+nu+1,r+1,r+nu+2)
   }
  }
 }
 function compile(){
  const original=new Map(),packets=new Map(),p=V();
  root.updateMatrixWorld(true);
  for(const j of bins.keys())original.set(j,j.matrixWorld.clone());
  head.position.multiply(size);head.scale.setScalar(baby?.9:adult?.972:1);
  for(const l of legs){
    l.thigh.position.multiply(size);l.knee.position.multiply(size);l.paw.position.multiply(size);
    l.y=l.thigh.position.y;
  }
  wings.forEach(j=>{j.position.multiply(size);j.scale.setScalar(baby?.38:adult?.72:1)});
  plume.position.multiply(size);
  drop.position.multiply(size);drop.scale.setScalar(baby?.40:adult?.78:1);
  flight.position.multiply(size);flight.scale.setScalar(baby?.47:adult?.78:1);
  root.updateMatrixWorld(true);
  for(const j of bins.keys())if(j!==root&&!joints.includes(j))joints.push(j);
  skeleton=new T.Skeleton(joints);
  const layers=[];
  for(const [j,l] of bins)for(const [key,b] of Object.entries(l))layers.push({j,k:+key,b});
  layers.sort((a,b)=>a.k-b.k);
  for(const {j,k,b} of layers){
    const part=j===plume?'tail':wings.includes(j)?'wing':
      j===head||j===mask||eyes.includes(j)||ears.includes(j)||j===drop||j===flight?'head':'belly';
    const name=part+(k?'Silk':'Coat');
    if(!packets.has(name))packets.set(name,{part,k,pos:[],uv:[],col:[],w:[],idx:[],ids:[],wt:[]});
    const o=packets.get(name),base=o.pos.length/3,id=joints.indexOf(j);
    for(let i=0;i<b.pos.length/3;i++){
      p.fromArray(b.pos,i*3);
      if(b.col[4*i+3]===18||b.col[4*i+3]===19)b.w[3*i+2]*=j===mask?head.scale.x:j.scale.x;
      if(part==='head'||part==='wing')p.applyMatrix4(j.matrixWorld);
      else {
        p.applyMatrix4(original.get(j)).multiply(size);
        if(j===plume&&!ascend&&p.x<0){
          const q=clamp(-p.x/(349*size.x));
          p.x*=1-(baby?.41:.17)*q;
          p.y+=q*q*((baby?48:13)*clamp((155-p.y)/111)-(baby?.51:adult?.22:0)*max(0,p.y-96));
        }
      }
      o.pos.push(p.x,p.y,p.z);
      if(j===root){for(let h=4*i;h<4*i+4;h++){o.ids.push(boneIndex[h]);o.wt.push(boneWeight[h])}}
      else {o.ids.push(id,0,0,0);o.wt.push(1,0,0,0)}
    }
    for(const n of ['uv','col','w'])for(const x of b[n])o[n].push(x);
    for(const i of b.idx)o.idx.push(base+i);
  }
  for(const [name,b] of packets){
    const geo=new T.BufferGeometry();
    for(const [n,att,k] of [['position',b.pos,3],['uv',b.uv,2],['tint',b.col,4],['wind',b.w,3],['skinWeight',b.wt,4]]){
      geo.setAttribute(n,new T.Float32BufferAttribute(att,k));
    }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.ids,4));geo.setIndex(b.idx);
    geo.computeVertexNormals();geo.computeBoundingSphere();geo.boundingSphere.radius+=62;
    const material=mats[b.k?1:0];material.skinning=true;
    const mesh=new T.SkinnedMesh(geo,material);
    mesh.name=name;mesh.userData.part=b.part;
    mesh.renderOrder=b.k?({tail:.2,wing:.4,belly:.6,head:.8})[b.part]:0;
    mesh.bind(skeleton,new T.Matrix4());root.add(mesh);
  }
  bins.clear();
 }

 function sphere(j,col,x,y,z,a,b=a,c=a,k=10,m=1){
  const p=V(x,y,z);k=max(4,Math.round(k*(a<4?.42:.62)));
  grid(j,k,Math.ceil(k*.63),col,m,(u,v)=>{const a0=(u+(j===head ? .25 : -.25))*tau,d=(v-.5)*PI;return [V(C(a0)*C(d)*a,S(d)*b,-S(a0)*C(d)*c).add(p)]},0,3);
 }
 const gold=0xe6b278,cream=0xfff0e2,milk=0xfff7f1;
 // 一颗细珠只需四个随骨骼移动的顶点。大珠、珠托和主坠保留实体曲面。
 function bead(j,p,r,m=3,c=0xffe6ce){
   if((j===head||j===mask||j.name==='Pendant')&&r<4.2){
     const center=V(...p);
     grid(j,1,1,c,m===11||m===3?18:19,()=>[center,undefined,1,0,0,r]);
     return
   }
   if(r<3.18){
    const b=bucket(j,0),i=b.pos.length/3,color=Q(c);
    for(const [x,y,z] of [[0,0,1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,-1]]){b.pos.push(p[0]+x*r,p[1]+y*r,p[2]+z*r);b.uv.push(.5+.5*x,.5+.5*y);b.col.push(color.r,color.g,color.b,m);b.w.push(0,0,0)}
    for(let u=0;u<4;u++)b.idx.push(i,i+u+1,i+1+(u+1)%4,i+5,i+1+(u+1)%4,i+u+1);
   }else sphere(j,c,...p.slice(0,3),r,r,r,r<6?9:17,m);
 }
 function F(P,t){
  const n=P.length-1,z=clamp(t)*n,i=min(n-1,Math.floor(z)),s=z-i,a=P[max(0,i-1)],b=P[i],c=P[i+1],d=P[min(n,i+2)];
  return b.map((x,k)=>x+.5*s*(c[k]-a[k]+s*(2*a[k]-5*x+4*c[k]-d[k]+s*(3*x-a[k]-3*c[k]+d[k]))))
 }
 function stalk(j,P,r,col=gold,mat=2,steps=(P.length-1)*3,k=5,tip=.12){
  let a,b,d,previous=V(0,0,1),ca=Q(col);steps=max(2,Math.round(steps*.37));k=max(3,k-2); grid(j,k,steps,col,mat,(u,t,l)=>{
   if(!l){a=V(...F(P,t));d=V(...F(P,t+.002)).sub(V(...F(P,t-.002))).normalize();if(A(previous.dot(d))>.987)previous=V(0,1,0);b=d.clone().cross(previous).normalize();previous=b.clone().cross(d).normalize()}
   const rr=r*mix(1,tip,t);return [a.clone().addScaledVector(b,rr*C(u*tau)).addScaledVector(previous,rr*S(u*tau)),ca];
  });
 }
 function stack(j,P,col=cream,k=14,steps=(P.length-1)*2,deform=null){
  let last=-1,ring;
  grid(j,k,steps,col,1,(u,t)=>{
   if(t!==last){ring=F(P,t);last=t}
   const [y,x,z,rx,rz,ao=1]=ring,a=(u-.5)*tau,p=V(x+max(.015,rx)*S(a),y,z+max(.015,rz)*C(a));
   return deform?deform(p,a,t,ao):[p,undefined,ao]
  })
 }

 function patch(j,layer,nu,nv){
  const b=bucket(j,layer),off=b.pos.length/3,step=nu+1;
  function sample(u,t) {
    u=clamp(u)*nu;t=clamp(t)*nv;const i=min(nu-1,Math.floor(u)),k=min(nv-1,Math.floor(t));
    const a=off+step*k+i,x=u-i,y=t-k;
    const ids=x+y<=1?[a,a+1,a+step]:[a+step+1,a+step,a+1],wt=x+y<=1?[1-x-y,x,y]:[x+y-1,1-x,1-y];
    const sample3=attr=>[0,1,2].map(n=>ids.reduce((sum,id,index)=>sum+wt[index]*attr[3*id+n],0));
    return {p:sample3(b.pos),wind:sample3(b.w),ids,wt};
  }
  function atY(u,y) {
    let v=0;
    for(let i=0;i<nv;i++){
      const a=b.pos[(off+step*i)*3+1],b1=b.pos[(off+step*(i+1))*3+1];
      if((a-y)*(b1-y)<=0){v=(i+(y-a)/(b1-a||1))/nv;break;}
    }
    return sample(u,v)
  }
  return {sample,atY,off,j,layer};
 }
 function collar(y,a,lift=0){
  const [x,h,z]=neck.atY(.5+(PI*.5-a)/tau,y).p;
  return [x+lift*C(a),h,z+lift*S(a)]
 }
 function takeWind(j,start,w){
  const b=bucket(j,0);for(let n=start;n<b.w.length;n+=3){b.w[n]=w[0];b.w[n+1]=w[1];b.w[n+2]=w[2]}
 }
 function beadOn(j,g,uv,r,c,kind=11){
   const q=g.sample(...uv),slot=bucket(j,0),offset=slot.w.length;
   bead(j,q.p,r,kind,c);takeWind(j,offset,q.wind);
 }
 function clasp(j,P,rad=1,col=0xd79864){
   stalk(j,P,rad,col,13,Math.max(7,(P.length-1)*3),5,.72)
 }
 function sepal(j,b,e,r,turn,side=1,gold=false,light=0){
   const start=V(...b),finish=V(...e),axis=finish.clone().sub(start),d=axis.clone().normalize();
   let nr=V(.25,0,side).normalize();if(A(d.dot(nr))>.92)nr=V(0,1,0);
   const v=nr.cross(d).normalize().applyAxisAngle(d,turn),out=d.clone().cross(v).normalize();
   const c=Q(gold?0x99533c:light===2?0xa17f7e:light?0xc58576:0xba6d69);
   const end=Q(gold?0xffdda2:light===2?0xe4ccdf:light?0xf7dfd7:0xf1b4ab);
   grid(j,2,3,gold?0xf9bd86:0xffccbc,gold?13:14,(u,t)=>{
     const x=2*u-1,w=t===0?0:r*Math.pow(max(.0001,S(PI*pow(t,1.3))),gold?.79:.54);
     const kink=gold?0:t*t*t*(.084*Math.exp(-x*x*15)+.09*x*x+.034*S(x*7.+turn));
     const p=start.clone().addScaledVector(axis,t*(1-kink))
      .addScaledVector(v,w*(x+.2*S(t*4.3+2*turn)))
      .addScaledVector(out,w*(.28+.3*x*x+.16*S(t*5+x*4+turn))+.21*t*t*r);
     return [p,c.clone().lerp(end,clamp(t*.95+.15*x*x+.05*S(6*u)))];
  },0,1)
 }
 function chain(j,P,rx,studs,thick=.59){
    clasp(j,P,thick,0xd39860);
    for(const [t,r,m=11] of studs){const p=F(P,t).slice(0,3);bead(j,p,r*rx,m,m===11?0xfff0e2:0xe6a66f)}
 }

 const fit={ey: -1.99,ex:28.03,eyew:9.565,eyeh:.945,depth:2.63,cheeks:1.029,chin:1,maskX:-2.93,maskY:.73,roll:.047,yaw:.04,pitch:-.017,iris:7.65,noseY:-8.32,mouthY:-17.14};
 const mask=joint(head,'Malar',fit.maskX,fit.maskY,.03);
 mask.rotation.set(fit.pitch,fit.yaw,fit.roll,'ZXY');
 const marks={},soft=(x,y)=>Math.exp(-x*x-y*y),sq=x=>x*x;
 const PFace=[[.09,.1,-1],[22,21,-1],[33.5,32.2,-1],[40.6,39.2,-1],[45.5,43.5,-1],[49.1,46.2,-1],[51.8,47,0],[53.3,47.8,0],[54.32,48.2,.23],[54.73,48.7,.45],[54.2,48.8,.68],[52.9,49,.93],[51.21,49.12,1.21],[49.42,48.58,1.38],[46.92,47.34,1.95],[42.03,44.38,4.76],[35.08,39.9,7.58],[24.78,30.23,12.67],[.05,.05,19.41]];
 function profile(y){const v=F(PFace,(50-y)/90);v[0]*=1+(fit.cheeks-1)*Math.exp(-sq((y+13)/20));return v}
 function relief(x0,y,d){
  const x=A(x0),eye=soft((x-fit.ex)/11.5,(y-fit.ey)/9.3),brow=soft((x-26.3)/14.66,(y-8.3)/6.03);
  return Math.pow(max(.001,d),.72)*(
   -fit.depth*eye+1.78*brow+5.89*soft((x-29)/16.85,(y+14.28)/10.38)
    +3.14*soft(x/11,(y-1.6)/18.9)+2.1*soft(x/5.9,(y+6.4)/6.94)
    +11.38*soft((x-13.25)/19.61,(y+17.15)/11.16)+1.98*soft(x/15.5,(y+22.9)/6.6)
    +4.29*soft(x/24.1,(y+31.8)/7.32)+1.88*soft(x/3.46,(y-fit.noseY)/2.98)-.49*soft((x-2.46)/.81,(y-fit.noseY+.38)/.76)-.98*soft(x/2.6,(y-fit.mouthY)/1.77)-.37*soft(x/.92,(y+12.69)/2.88)
  )
 }
 function depthAt(x,y){const [w,r,o]=profile(y),d=Math.sqrt(max(0.,1-sq(x/w)));return o+d*r+relief(x,y,d)}
 function pigment(x,y,d=1){
  const c=Q(0xf2e4df);let g=.9+.1*S((50-y)/90*PI);
  if(d>.018){
   const upper=soft((x-27.95)/15.4,(y-.35)/11.86),lower=soft((x-32)/15.4,(y+11.6)/8.17);
   const brow=soft((x-28.6)/16,(y-7.5)/7.7);
   c.lerp(Q(0xb16b5d),.398*lower+.543*upper).lerp(Q(0xeeac96),.19*brow).lerp(Q(0xffefe7),.97*soft(x/37,(y+18.11)/11.5));
   g*=1-.133*upper-.033*brow+.034*soft((x-14)/20,(y+15)/14);
  }
  return [c,g]
 }
 const surf=(x,y,z=0)=>V(x,y,depthAt(x,y)+z);
 grid(mask,52,34,milk,7,(u,t)=>{
  const y=50-90*(t+.042*S(t*tau)),u0=(u-.5)*tau,a=u0-.67*S(u0),[w,r,o]=profile(y),xx=w*S(a),d=C(a),x=A(xx);
  const p=V(xx,y*(y<0?fit.chin:1),o+r*d);
  if(d>.018)p.z+=relief(xx,y,d);
  const [c,g]=pigment(x,y,d);
  return[p,c,g,0,0,0,xx,d>.0?y:100]
 });
 for(const s of [-1,1]){
  const ear=joint(head,'Pinna'+s,s*42,22,-7);ears.push(ear);
  const auricle=[[19,5,-1,.3,1],[17.7,5,-1,2.4,2],[13,5,0,7,4],[4,6,0,12,7],[-6,5,0,15,9],[-14,3,-1,13,8],[-22,-2,0,6,5],[-25,-4,0,.1,.1]];
  ear.mem=patch(ear,0,10,9);
  stack(ear,auricle,cream,10,9,(p,a,t)=>{
   const w=A(p.x-8),c=Q(0xffeee2);if(C(a)>.15){const r=soft((p.x-7)/9,(p.y-1)/14);p.z-=6*r;c.lerp(Q(0xe78984),.81*r)}
   p.x=(p.x+5+p.y*.68)*s;return[p,c]
  });

  const eye=joint(mask,'TeaIris'+s);eyes.push(eye);
  const eyelid=(q,v)=>{
   const z=Math.pow(max(0,1-q*q),.619),x=s*(fit.ex+fit.eyew*q-.147*q*q),k=fit.ey-3.21+.854*q+.064*q*q;
   const lower=k-5.02*z*fit.eyeh,upper=k+9.49*z*fit.eyeh,y=mix(lower,upper,v);
   const p=surf(x,y,.31+2.53*z*z*4*v*(1-v));return{p,x,y,lower,upper,z}
  };
  grid(eye,16,7,milk,4,(u,v)=>{
   const q=S((u-.5)*PI),{p,x,y}=eyelid(q,v);
   return[p,undefined,1,0,v,s,.5+(x-s*(fit.ex-.39))/(fit.iris*2),.5+(y-fit.ey+.37)/(fit.iris*2)]
  });
  const a=15;
  for(let upper=0;upper<2;upper++){
   const k=upper?1:-1;
   grid(eye,a,5,milk,8,(u,v)=>{
    const q=S((u-.5)*PI),open=eyelid(q,upper),close=eyelid(q,.285),edge=(upper?4.65:2.86)*open.z+.74;
    const base=open.y+edge*k*(1-v),dest=mix(open.y+k*edge,close.y-.11*k,v);
    const p=surf(open.x,base,-.26+.77*v+.08*S(v*PI));
    const tv=surf(open.x,dest,-.26+1.03*v+2.17*open.z*S(v*1.9));
    const dc=tv.sub(p);
    const [c,g]=pigment(A(open.x),base);c.multiplyScalar(g).lerp(Q(upper?0x8d5348:0xdfa698),Math.pow(v,1.85)*.84);
    return[p,c,1,dc.x,dc.y,dc.z,u,v]
   });
   grid(eye,a,2,milk,9,(u,v)=>{
    const q=S((u-.5)*PI),open=eyelid(q,upper),close=eyelid(q,.285),w=(upper?1.16:.369)*open.z+.093;
    const y=open.y+k*w*(v-.28),p=surf(open.x,y,.792+.08*S(PI*v));
    const dest=surf(open.x,close.y+k*w*(v-.28),1.14+2.21*open.z);
    const dc=dest.sub(p),c=Q(upper?0x632820:0xd9a48e).lerp(Q(upper?0xa66052:0xf2bcab),v*.55);
    return[p,c,1,dc.x,dc.y,dc.z,u,upper?1:.979]
   });
  }
  const lab=s===1?'R':'L';marks[lab+'p']=eyelid(0,.542).p;
 }
 const my=fit.mouthY;

 marks.lip=surf(0,my);
 const spine=[[-30,135,-9,1,2,.83],[-23,134,-8,31,32,.89],[-6,139,-2,45,46,.94],[23,141,7,51,48,.94],[57,148,18,45,43,.9],[91,165,29,46,40,.96],[125,179,40,59,47,.98],[154,167,49,52,44,.95],[182,176,57,38,33,.93],[195,177,62,1,1,.91]];
 grid(trunk,15,15,cream,1,(u,t)=>{
  const [x,y,z,ry,rz,a]=F(spine,t),v=tau*u;return[V(x,y+ry*C(v),z+rz*S(v)),undefined,a*(.91+.09*C(v))]
 });
 const neck=patch(trunk,0,16,15);
 stack(trunk,[[284,192,74,7,7,.75],[269,187,72,37,36,.78],[248,178,67,46,48,.87],[223,171,64,51,48,.93],[198,167,60,56,48,.93],[167,168,55,52,48,.94],[135,162,52,42,41,.91],[115,158,50,24,25,.89],[108,155,48,1,1,.83]],cream,16,15);
 for(const front of [true,false])for(const s of [-1,1]){
  const x=front?153+s*15:13-s*10,y=front?179:157,z=(front?54:4)+s*(front?32:30);
  const thigh=joint(root,(front?'Fore':'Hind')+s,x,y,z),knee=joint(thigh,'Knee',front?2:19,-(front?86:79),s*3),dx=front?s>0?29:9:s>0?43:-15,drop=front?93:78;
  const paw=joint(knee,'Wrist',dx-knee.position.x,10-drop,s*2);
  const L={front,s,thigh,knee,paw,x,y,z,dx};legs.push(L);

  const bi=joints.length;joints.push(thigh,knee,paw);
  const a=front?22.5:34,fx=dx-knee.position.x,ky=y+knee.position.y;
  const K=front?
    [[214,-7,-9,1,1,.75],[196,-6,-2,17,14,.86],[181,-7,0,22.7,20,.89],[162,-9,2,24,20,.96],[144,-11,3,20,16,.97],[121,-9,3,17.1,14.7,.99],[104,-4,4,14.6,13.7,1],[91,2+fx*.05,4,13.3,12.6,1],[69,2+fx*.37,4,11.8,10.2,1],[48,2+fx*.66,4,10.4,9.7,1],[33,2+fx*.86,4,10.7,10,.98],[23,dx-2,4,11.2,10.4,.96]]
    :[[187,-5,-11,1,1,.83],[174,-3,-5,24,19,.86],[156,-1,0,34,27,.91],[136,3,1,35.6,28,.94],[113,10,1,30,23,.95],[94,17,2,22,18,.96],[79,19,3,17.1,14.3,.99],[63,16+fx*.16,3,14.5,12,1],[46,11+fx*.34,4,10.5,9.7,.99],[34,12+fx*.57,4,10,9.4,.98],[23,14+fx*.83,4,10.5,9.8,.96]];
  K.push([16,dx-.35,5,12.45,11.6,.98],[13.2,dx+3,5,15,13.4,.98],[10.5,dx+5.9,5,16.4,14.5,.98],[7.9,dx+6.6,5,16.9,14.7,.97],[4.4,dx+6.9,5,16.5,14.9,.96],[1.8,dx+6,5,15.1,14.1,.94],[.62,dx+5,5,13,12.9,.86],[.15,dx+5,5,9,8,.74],[0,dx+4,5,.1,.1,.7]);
  const sampling=14;
  L.mem=patch(root,0,sampling,22);
  stack(root,K.map(([h,u,v,r,b,g])=>[h,u+x,s*v+z,r,b,g]),cream,sampling,22,(p,an,t,ao)=>{
    const h=p.y,at=p.z-z-s*5,toe=clamp((15.6-h)/5.5)*clamp((h+.4)/2.9)*clamp(S(an)*1.28);
    const crest=Math.pow(.5+.5*C(at*.74),.44);
    p.x+=toe*(crest*6.92-4.9);p.y+=toe*(crest*2-.5);
    const angle=(front?.53:.39)*clamp((25-h)/12),cross=p.x-x-dx-2;
    p.x+=cross*(C(angle)-1)-at*S(angle);p.z+=cross*S(angle)+at*(C(angle)-1);
    const curve=x=>{let u=clamp(x);return u*u*(3-2*u)};
    const core=curve((h-y+9)/41),shank=curve((ky+22-h)/44),pad=curve((26-h)/17);
    boneIndex.push(0,bi,bi+1,bi+2);boneWeight.push(core,1-core-shank,shank-pad,pad);
    return[p,Q(0xfff0e2).lerp(Q(0xe4ac9a),(.13+.53*(1-crest))*toe),ao*(.979+.019*C(an))*(1-.23*toe*(1-crest))]
  });
 }
 function veil(j,P,ca,cb,alpha,layer,{w=6,n=P.length*3,amp=0,phase=0,hem=.15,fold=.15,fade=true,depth=1}={}){
  const first=Q(ca),last=Q(cb);let a,r,y,z,p;const up=V(0,0,1);
  const poles=(P[0][3]<.4?1:0)|(P.at(-1)[3]<.4?2:0);
  grid(j,max(2,w-3),max(2,Math.round(n*.51)),ca,alpha,(u,t,l)=>{
   if(!l){
    p=F(P,t);a=V(...p);const tangent=V(...F(P,t+.002)).sub(V(...F(P,t-.002))).normalize();
    y=up.clone().cross(tangent);if(y.lengthSq()<.0001)y=V(0,1,0).cross(tangent);
    y.normalize().applyAxisAngle(tangent,p[4]||0);z=tangent.clone().cross(y).normalize();r=(t===0||t===1)&&p[3]<.4?0:max(.035,p[3]);
   }
   const v=u*2-1;
   const d=(1-v*v)*r*hem+fold*r*S(v*5.2+t*8+phase)*(.5+.5*S(t*10+phase));
   const pos=a.clone().addScaledVector(y,v*r*(1+.033*S(21*t+v*1.6+phase))).addScaledVector(z,d);
   const c=first.clone().lerp(last,clamp(t+.14*S(9*t+phase)+.1*v));
   const force=amp*t*(fade?1-.56*t:1);
   return[pos,c,.91+.09*t,force,t*-5+phase,depth,u,t]
  },layer,poles)
 }
 function P0(keys,j=null){
  return keys.map(([x,y,z=0,w=0,r=0])=>[x-400-(j?.x||0),431-y+z*.05889-(j?.y||0),z-(j?.z||0),w,r])
 }
 const plume=joint(root,'SilkenTrain',12,153,3);
 // 半透明外绡之下留一束弧形尾芯，避免转到后方时整条尾巴只剩侧边。
 const tailCore=[[18,159,9,7],[-42,113,7,23],[-99,72,5,28],[-151,78,6,36],
   [-204,93,15,37],[-249,79,31,43],[-275,52,47,38],[-296,32,52,26],[-330,27,64,15],[-354,38,77,0]];
 grid(plume,7,baby?18:26,0xffefdf,-1.69,(u,t)=>{
   const [x,y,z,w]=F(tailCore,t),a=tau*u+.74*S(8*t);
   const p=V(x-6*t*S(a),y+w*.76*C(a),z+w*S(a)).sub(plume.position);
   return [p,undefined,.97+.06*C(a),2.6*t,-5*t,.31]
 },1,2);
 const trailKeys=[
  [[435,264,3,7,.8],[384,296,-15,29,.26],[337,354,-27,46,-.08],[290,363,-35,54,.36],[231,337,-42,56,.71],[178,329,-40,63,.51],[122,356,-19,54,.09],[96,391,4,26,-.1],[69,409,26,.1,-.38]],
  [[430,254,13,6,.45],[386,301,7,23,.46],[344,365,7,39,.33],[281,384,13,37,.12],[222,358,18,28,-.48],[162,332,9,38,-.22],[116,356,23,30,.28],[114,393,38,19,.78],[159,412,62,7,.14],[206,396,76,.1,-.22]],
  [[414,258,-9,4,-.23],[357,301,-54,36,-.68],[306,325,-63,41,-.36],[255,303,-77,28,.32],[183,309,-71,24,.81],[122,345,-64,21,.51],[99,388,-52,17,-.28],[128,405,-46,7,-.55],[187,390,-34,.1,.11]],
  [[428,257,17,2,1.2],[385,294,32,14,.63],[332,330,42,19,.12],[287,330,31,32,.16],[212,294,23,28,.52],[158,302,32,21,.22],[115,332,54,16,-.16],[85,368,62,14,-.38],[59,396,64,7,-.6],[64,413,58,4,.2],[100,415,46,.2,1.2]],
  [[434,271,21,2,1.2],[391,309,42,21,.62],[335,355,62,24,.23],[275,366,56,17,.42],[209,352,63,22,.14],[137,357,67,13,.4],[92,376,73,9,1.04],[56,371,78,10,2.2],[37,346,75,5,2.8],[48,321,70,6,3.54],[75,314,63,4,3.96],[90,328,56,3,4.2],[76,339,52,.1,4.73]],
  [[424,275,9,2,1.23],[375,296,23,12,.46],[329,309,22,10,.23],[295,290,13,14,.12],[269,273,1,7,.71],[254,273,-3,1,1.65],[242,287,8,.1,2.07]],
  [[434,269,29,1,.42],[383,337,38,21,.91],[342,389,45,24,.44],[305,406,38,16,.22],[254,397,19,15,-.54],[223,386,23,13,.17],[174,399,27,6,.91],[111,413,30,4,.5],[79,404,21,.2,-.18]],
  [[447,264,9,1,1.22],[385,255,8,10,.67],[336,238,3,9,-.08],[289,215,5,15,-.49],[249,183,18,33,.27],[213,150,32,27,.8],[183,124,39,13,1.78],[149,111,46,7,2.84],[116,114,52,4,3.55],[90,125,58,.1,3.98]],
  [[432,273,21,1,.27],[379,258,17,8,.37],[325,237,1,15,-.49],[277,217,-8,17,-.72],[243,225,-12,10,.12],[219,208,-17,9,.89],[197,158,-25,6,.52],[167,121,-13,4,1.93],[130,111,-6,.1,3.5]],
  [[427,267,3,2,.86],[381,257,-12,6,.51],[362,223,-19,14,.24],[335,197,-23,18,.91],[300,187,-25,12,.57],[264,193,-16,8,1.42],[236,206,-3,.1,2.2]]
 ];
 const tc=[[0xfff1de,0xffead5,.76],[0xef9f98,0xffefe5,.59],[0xf5c9c2,0xfff0de,.63],[0xf3a4ab,0xfff1de,.44],[0xff928d,0xfff6e1,.49],[0xffaca2,0xffefdd,.4],[0xfa8f93,0xffedd7,.37],[0xf88585,0xffc7ba,.47],[0xff8481,0xf5dbe2,.37],[0xf7a7a2,0xf58a90,.28]];
 const silkP=(P,i)=>P0(P.map(([x,y,z,w,a])=>[x,y,z+(i===2?-24:i===6?8:i===4?71:46)*pow(clamp((413-x)/345),1.25),w,a]),plume.position);
 const silkRegions=[];
 trailKeys.forEach((P,i)=>{
   if(baby&&![0,1,3,4,7].includes(i)||adult&&i===5)return;
   const layer=i===0?2:i<=2?3:i<=5?5:6,n=(P.length-1)*(i===4?10:8),w=i<4||i===7?8:7;
   silkRegions[i]=patch(plume,layer,w-3,Math.round(n*.51));
   veil(plume,silkP(P,i),...tc[i].slice(0,2),-1-tc[i][2],layer,
     {w,n,amp:i<7?5.5:15,phase:i*.93,fold:.17,hem:.47,depth:i<7?.42:.98})
 });
 // 每根肩羽按后掠、高度和外展量定位。横截面以身体的竖轴为基准，正背面都能看见羽片。
 const chestAngle=.316,along=C(chestAngle),across=S(chestAngle);
 const wingKeys=[
   [[0,0,0,2],[36,9,36,13],[71,25,64,18],[101,52,84,11],[132,67,113,9],[158,70,133,4],[178,62,149,0]],
   [[0,0,0,2],[31,6,34,16],[64,2,63,18],[90,7,88,14],[115,10,109,8],[132,24,122,0]],
   [[0,0,0,2],[24,-15,33,12],[55,-28,52,15],[87,-36,77,9],[112,-34,100,0]],
   [[0,0,0,1],[27,11,22,10],[57,37,36,12],[87,58,66,8],[116,81,94,0]],
   [[0,0,0,1],[29,-8,26,10],[60,-14,54,14],[98,-22,82,10],[121,-14,102,0]],
   [[0,0,0,2],[22,-18,17,14],[37,-37,37,12],[62,-49,55,7],[75,-65,67,0]],
   [[0,0,0,2],[28,4,36,12],[44,12,65,10],[65,20,91,8],[85,36,109,0]]
 ];
 for(const s of [-1,1]){
   const j=joint(trunk,'Wing'+s,...collar(259,chestAngle+s*2.24,5));wings.push(j);
   const sweep=(d,h,b)=>V(-d*along-b*s*across,h,-d*across+b*s*along);
   wingKeys.slice(0,baby?2:adult?4:7).forEach((P,i)=>{
     const light=i<2||i===3,base=Q(light?0xe58178:0xc96060),tip=Q(light?0xfff9e4:i%2?0xffddd0:0xffc7ba);
     const phase=i*1.77,side=i%2?1:-1;
     let center,w,v,z;
     grid(j,4,i<2?17:11,cream,light?-.69:-.56,(u,t,l)=>{
       if(!l){
         const [d,h,b,r]=F(P,t);w=r;
         center=sweep(d,h,b+5*S(PI*t)*side);
         const dir=sweep(...F(P,t+.002)).sub(sweep(...F(P,t-.002))).normalize();
         v=V(0,1,0).addScaledVector(dir,-dir.y).normalize().applyAxisAngle(dir,s*(.42*S(6*t+phase)-.18));
         z=dir.clone().cross(v).normalize().multiplyScalar(s);
       }
       const a=2*u-1,bulge=.46*(1-a*a)+.17*S(a*4.4+5*t+phase);
       const p=center.clone().addScaledVector(v,a*w*(1+.105*C(24*t+phase+a)+.051*C(45*t-a))).addScaledVector(z,w*bulge);
       return [p,base.clone().lerp(tip,clamp(t*1.55+.12*a*a+.08*S(8*t+phase))),1,5*t,t*-4+phase,.73];
     },light?7:8,2)
   });
   if(!baby){
     // 低垂的双绡从两侧肩扣引出，与耳后的长飘带分开摆动。
     const silks=[
       [[0,0,0,1,.4],[41,-20,54,12,.18],[80,-39,111,11,.83],[123,-66,129,8,2],[150,-96,105,6,2.4],[157,-107,89,.1,3.8]],
       [[0,0,0,1,1],[37,-43,32,12,.38],[76,-76,63,18,-.34],[126,-106,105,14,.7],[164,-135,137,9,2.2],[187,-175,158,11,2.8],[198,-218,187,.1,3.6]]
     ];
     silks.slice(0,ascend?2:1).forEach((P,i)=>{
       const q=P.map(([d,h,b,r,a])=>[...sweep(d,h,b).toArray(),r,s*a]);
       veil(j,q,0xff918f,i?0xf9c1b6:0xffe6ce,-1.34,9,{w:6,n:34,amp:9,phase:2*s+i,fold:.22})
     })
   }
 }
 sphere(head,0xffedde,-6,68,11,14.55,14.65,14.55,24,16);

 const longHair=(j,P,w,shade=0xffdfca,hi=0xfff9ef,a=.91,phase=rnd()*tau,layer=11)=>{
  if(j===head&&P[0][1]<0&&P[0][2]>29)return;
  const K=P.map(([x,y,z,tw=0],i)=>[x,y,z,w*[.35,1,.62,.01][i],tw]);
  veil(j,K,shade,hi,1+a,layer,{w:2,n:4,fold:.11,hem:.31,phase})
 };
 function wisps(j,P,W,N=4,c=0xffdfc5,h=0xfff8ea,sc=.92,l=11){
  for(let k=0;k<N;k++){
   const shift=(rnd()-.5)*W*.88;
   const path=P.map(([x,y,z,t=0],i)=>{
    const m=i*.22+.15;return [x+shift+(rnd()-.5)*W*m,y+(rnd()-.5)*W*m,z+(rnd()-.5)*W*m,t+.42*(rnd()-.5)]
   });
   longHair(j,path,W*(k===0?1.06:.13+.47*rnd()),c,h,sc,rnd()*tau,l);
  }
 }
 // 脸侧的发束有独立的走向。固定两侧颈毛的种子，修改额饰时不改变身体绒毛。
 for(const s of [-1,1]){
  seed=s<0?1353997132:2235854711;
  for(let i=0;i<16;i++){
   const a=i/15*PI,xx=C(a)*s,zz=S(a)*s;
   const x=180+xx*43,z=64+zz*42;
   const end=216-39*rnd(),roll=7+22*rnd();
   longHair(trunk,[[183+xx*33,263,67+zz*36,a],[x,251,z,a],[x+xx*17-roll*.7,229,z+zz*14,a+.31],[x+xx*24-roll,end,z+zz*22,a-.15]],11+5*rnd(),0xf3beaa,0xfff5e8,.84);
   longHair(trunk,[[181+xx*34,246,64+zz*40,a],[x+xx*6,232,z+zz*7,a],[x+xx*17-roll*.32,208,z+zz*20,a+.24],[x+xx*28-roll,end-31,z+zz*26+6,a+.45]],11+4*rnd(),0xf8c1aa,0xfff5e6,.99,4+i*.5,12);
   longHair(trunk,[[174+xx*44,208,60+zz*44,a],[173+xx*55,187,59+zz*53,a],[169+xx*51,164,58+zz*54,a+.34],[159+xx*47,124+27*rnd(),55+zz*55,a-.28]],7+rnd()*8,0xeeb9a3,0xffecd4,1.02);
  }
  for(let i=0;i<8;i++){
   let a=i/7*PI,x=133-i*15,z=s*(45+3*S(a))+x*.31,y=133+17*C(a);
   longHair(trunk,[[x,y+21,z],[x-8,y,z],[x-13,y-25,z-s*8],[x-18,y-36-14*rnd(),z-s*19]],14,0xe4b0a5,0xfff0da,.8);
  }
 }
 for(const L of legs){
  const {thigh,knee,s,front,dx}=L;
  const r=front?22:31;
  for(let i=0;i<7;i++){
   let x=r*C(i/6*PI),z=s*r*.82*S(i/6*PI),u=front?dx*.5:19;
   longHair(thigh,[[x-5,-9,z],[x-5,-32,z*1.16],[x+3,-59,z],[x+u-10,-79+rnd()*18,z*.86]],10,0xe4aa97,0xffefdc,.97);
   longHair(knee,[[x*.55,4,z*.68],[x*.62+u*.16,-12,z*.71],[x*.53+u*.33,-24,z*.65],[x*.66+u*.38-6,-37+rnd()*8,z*.65]],4.9,0xf1c9b2,0xfff0dd,.93);
  }
 }


 const inv=new T.Quaternion().setFromEuler(new T.Euler(0,.065,.352,'ZXY')).invert();
 const HP=(keys)=>P0(keys,head.position).map(([x,y,z,w,r])=>[...V(x,y,z).applyQuaternion(inv).toArray(),w,r]);

 const coral=[
  [[566,81,73],[543,73,71],[518,65,58],[483,56,12],[453,43,-17],[441,24,-29]],
  [[538,71,68],[525,69,58],[513,67,53],[494,63,45],[476,57,44]],
  [[535,73,61],[520,61,51],[511,51,46],[506,36,41],[508,25,48]],
  [[519,62,47],[521,57,51],[522,49,49],[518,43,47]],
  [[504,68,59],[506,69,56],[499,72,56],[489,66,47]],
  [[568,77,65],[579,57,51],[568,38,53],[550,32,49],[529,30,38],[514,22,32]],
  [[562,36,52],[548,29,45],[540,18,40]],
  [[553,33,49],[545,39,44],[534,37,48]],
  [[572,47,51],[564,31,37],[562,25,35]],
  [[580,87,56],[599,76,45],[596,59,34],[585,36,22]],
  [[601,85,66],[611,78,56],[610,67,61]],
  [[610,86,67],[623,85,63],[634,74,63]]
 ];
 function bough(P,r,tint,end){
   let a,b,d,previous=V(0,0,1);const c1=Q(tint),c2=Q(end);
   grid(head,3,(P.length-1)*2,tint,tint===0xf38174?10:12,(u,t,l)=>{
    if(!l){a=V(...F(P,t));d=V(...F(P,t+.002)).sub(V(...F(P,t-.002))).normalize();if(A(previous.dot(d))>.987)previous=V(0,1,0);b=d.clone().cross(previous).normalize();previous=b.clone().cross(d).normalize()}
    const rr=r*(.17+.83*Math.pow(1-t,.67))*(1+.16*Math.pow(C(t*(P.length-1)*PI),6)+.06*S(9*t+u*tau*2));
    return[a.clone().addScaledVector(b,rr*C(u*tau)).addScaledVector(previous,rr*S(u*tau)),c1.clone().lerp(c2,clamp(t+.21*S(u*tau)))];
   });
 }
 function petal(j,p,r,tilt,ang,spin,blade,col,edge,metal=false){
   const quat=new T.Quaternion().setFromEuler(new T.Euler(tilt,ang,spin,'YXZ')),base=V(...p),first=Q(col),last=Q(edge);
   grid(j,2,3,col,metal?12:10,(u,t)=>{
    const q=2*u-1,bulge=Math.pow(max(.001,S(PI*Math.pow(t,.96))),metal?.81:.47),q2=q*q;
    const width=t===0?0:r*blade*(bulge*(.7+.43*t)+(metal?0:.21)*t*t);
    const y=r*t*(1-(metal?0:.117)*Math.exp(-q2/.062)*t*t*t-.068*q2*t+.025*S(spin*4.+u*6.)*t);
    const z=r*(.26*q2*bulge+.25*t*t+.052*S(u*9.+spin*1.6)*t*t-.066*t);
    const pos=V(width*q,y,z).applyQuaternion(quat).add(base);
    return[pos,first.clone().lerp(last,clamp(.06+t*.91+.095*q2+.035*C(8*u)))];
   },0,1)
 }
 function ranunculus(j,p,r,tilt,ang,spin,num=5){
  const ring=r>9?3:0;
  for(let i=0;i<num+ring;i++){
   const k=i>=num?i-num:i,w=spin+k*tau/(i>=num?ring:num)+.08*C(i*5.07+spin)+(i>=num?.58:0);
   petal(j,p,r*(.96+.12*S(2.6*i+spin))*(i>=num?.64:1),tilt+.12*C(i*3.1+spin)+(i>=num?.12:0),ang+.16*S(i*4.9),w,i>=num?.57:.54,i>=num?0xe48178:0xd98676,i>=num?0xffdebd:i%2?0xffc7ba:0xffe6d3);
  }
  const base=V(...p),frame=new T.Euler(tilt,ang,0,'YXZ');
  const point=(x,y,d)=>V(x,y,d).applyEuler(frame).multiplyScalar(r).add(base).toArray();
  bead(j,point(0,0,.24),r*.235,11,0xffeee0);
  if(r>7)for(let k=0;k<5;k++){const a=spin+tau*k/5;bead(j,point(S(a)*.287,C(a)*.287,.208),r*.093,12,0xffc15c)}
 }
 const stems=[],seats=[[-8,52,10],[0,.246],[0,.208],[2,.18],[1,.38],[5,52,3],[5,.49],[5,.58],[5,.31],[13,47,14],[24,42,19],[32,39,20]];
 const gauges=[2.42,1.31,1.66,1.08,1.01,3.54,1.75,1.25,1.31,1.57,1.26,1.32];
 for(let i=0;i<coral.length;i++){
    const P=HP(coral[i]),a=seats[i],pink=i>=5&&i<=8;
    const base=a.length===3?a:F(stems[a[0]],a[1]);
    if(a.length===3)P.unshift(base.slice(0,3));else P[0]=base.slice(0,3);
    const keys=P.map(p=>p.slice(0,3));
    if(adult&&a.length===3)for(const p of keys)if(p[1]>58){p[0]*=.74;p[1]=58+(p[1]-58)*.6;}
    stems.push(keys);
    if(baby||adult&&![0,5,9].includes(i))continue;
    bough(keys,gauges[i]*(pink?1.26:1.13),pink?0xf38174:0xe9a14e,pink?0xffc7b5:0xffe6ae);
    const tip=keys.at(-1),d=V(...tip).sub(V(...F(keys,.969))).normalize();
    const size=[.99,.53,.99,.69,.66,1.09,.84,.56,.81,.94,.71,.74][i];
    const n=V(...tip).addScaledVector(d,-.81*size);
    bead(head,n.toArray(),size*1.43,pink?10:12,pink?0xffcaba:0xffdd9d);
    if(i===2||i===8||i===10)petal(head,n.addScaledVector(d,-5.7).toArray(),6.2,-.08,.14,Math.atan2(-d.x,d.y)+.52,.23,0xcb8667,0xffd5a5,true);
 }
 for(const [j,t,r,a] of [[0,.77,5,.68],[0,.52,6,-.94],[2,.39,5,.34],[9,.73,7,-1.03],[10,.62,5.7,-.45],[5,.671,6,1.91],[5,.5,5,-.4]]){
   if(baby||adult&&![0,5,9].includes(j))continue;
   petal(head,F(stems[j],t),r,-.27,.1,a,.28,0xc17b54,0xffc7a6,true)
 }
 for(const [j,t,sign] of [[0,.35,-1],[5,.341,1],[9,.527,-1]]){
   if(baby)continue;
   const [x,y,z]=F(stems[j],t);
   stalk(head,[[x,y,z],[x+sign*3,y+1,z+2],[x+sign*5,y+5,z+4]],.63,0xe6a16c,12,8,4,.37);
   sphere(head,0xfac7b2,x+sign*5,y+5,z+4,1.31,1.73,1.31,8,11)
 }
 if(ascend)for(const [i,t,dir] of [[0,.26,1],[0,.58,-1],[5,.32,-1],[5,.57,-1],[9,.4,1]]){
    const p=F(stems[i],t),bud=[p[0]+dir*6,p[1]+6,p[2]+3];
    clasp(head,[p,[p[0]+dir*2,p[1]+4,p[2]+2],bud],.78);
    bead(head,bud,2.15,11,cream);
    sepal(head,p,[p[0]+dir*10,p[1]+.5,p[2]+3],2.7,dir*.41,1,false,1)
 }
 // 珠托、缠枝和花簪。每一朵的花瓣从低处向外翻，角度跟随头骨和耳骨。
 function blossom(j,p,r,angle,tilt,phase,num=5){
   const q=new T.Euler(tilt,angle,0,'YXZ'),c=V(...p);
   const place=(x,y,z)=>V(x*r,y*r,z*r).applyEuler(q).add(c);
   const full=r>10,inner=full?4:0;
   for(let i=0;i<num+inner;i++){
     const heart=i>=num,k=heart?i-num:i;
     const a=phase+tau*k/(heart?inner:num)+.074*S(i*3+phase)+(heart?.56:0);
     const d=(.96+.15*S(a*3+phase))*(heart?.59:1);
     const rose=Q(heart?0xbc6358:i%2?0xbc6058:0xe28375);
     const tip=Q(heart?0xffb5a3:i%2?0xffddd0:0xffc7ba);
     grid(j,full?12:8,1,cream,15,(u,v)=>{
       const x=C(tau*u)*v,y=S(tau*u)*v;
       const w=x*(.417+.096*y)*d,l=(.52+.516*y-.091*max(0,y)**9)*d;
       const b=.048+.13*x*x*d+.11*l*l+.056*S(4*x+a)*v+(heart?.47:.157+.091*C(a))*l;
       return [place(C(a)*w-S(a)*l,S(a)*w+C(a)*l,b),rose.clone().lerp(tip,clamp(.08+l/d)),1,0,0,0,(x+1)*.5,(y+1)*.5]
     },0,1)
   }
   bead(j,place(0,0,.285).toArray(),r*.201,11,cream);
   if(r>7)for(let k=0;k<6;k++){
     const a=k*tau/6+phase;
     bead(j,place(.263*C(a),.263*S(a),.26).toArray(),k%2?1.1:.93,k%3?12:11,k%3?gold:cream)
   }
 }
 function vine(P,w,studs=[],j=head){
   stalk(j,P,w,0xcd8c50,17,(P.length-1)*(w<.65?6.6:5.5),5,.65);
   for(const [t,r,m=11] of studs)bead(j,F(P,t),r,m,m===11?cream:gold)
 }
 const seat=[-5,54,28],dropA=[55,-18,32];
 sphere(head,cream,...seat,4.14,4.7,4.1,13,16);
 for(let i=1;i<8;i++){
   const a=tau*i/8;
   sepal(head,[-5,49,10],[-5+17*S(a),63+2*C(3*a),11+17*C(a)],6.9,a,1,i%3===0,1)
 }
 // 额边的花向前，耳下的小花绕到侧面。花间的珠串往下兜，两侧只在额心相接。
 for(const s of [-1,1]){
   const left=s<0,k=left?0:3;
   const at=(x,y,z)=>[x*s-3,y,z];
   const crown=at(31,45+k,26),bud=at(51.2,19.5+k,34.49),ear=at(59.4,6.1+k,15.2);
   const pin=left?at(56,-15,28):dropA;
   vine([seat,at(10,52,30),at(17,55,25),crown,at(38,36,32),bud],1.29,[[.13,1.58,13],[.33,2.52],[.57,2.43,13],[.82,1.84]]);
   vine([seat,at(6,52,26),at(13,57,22),at(16,65,17),at(14,72,13)],1.43);
   blossom(head,crown,baby?7.2:9.6,.47*s,-.65,s*.29);
   blossom(head,bud,baby?9.8:adult?12.4:left?13.98:12.81,(left?.69:.56)*s,-.23,.52*s);
   if(baby){
     vine([bud,at(54,8,36),at(56,-8,35),pin],.83,[[.19,1.42],[.44,2.1,13],[.68,1.93],[.86,1.62]]);
     bead(head,pin,2.4,11,cream);
     continue
   }
   const curl=[seat,at(10,52,32),at(23,49,32),at(30,53,28),at(24,57,23),at(14,57,25),seat];
   vine(curl,.94,[[.21,1.8],[.45,2.18,13],[.66,1.61]]);
   for(let i=0;i<3;i++){
     const p=at(10+i*8,54-3*i,27);
     sepal(head,p,at(21+i*9,64-i*8,16),4.3,.13*s,s,i===2,1);
     bead(head,p,2.4,i===1?11:12,i===1?cream:gold);
   }
   const brow=at(39,31+k,39);
   vine([seat,at(9,43,38),at(20,35+k,44),at(31,32+k,43),brow],.72,
     [[.22,1.4,13],[.32,1.21],[.44,2.32],[.56,1.67],[.71,1.27,13],[.89,1.91]]);
   const fall=[at(12,51,30),at(27,43,33),brow,at(40.1,23+k,40.8),at(41.4,11.38+3.64*k,39.2)];
   vine(fall,.99,[[.18,1.8,13],[.34,2.2],[.44,1.34],[.51,2.55,13],[.64,1.71],[.79,1.64,13],[.91,1.35]]);
   const node=fall.at(-1);
   bead(head,node,2.22,13,gold);
   sphere(head,cream,node[0],node[1]-3.54,node[2],1.92,3.55,1.92,10,11);
   const tip=at(62,-6,25);
   vine([crown,at(37,42,18),at(50,30,19),bud,ear,tip,pin],1.19,[[.24,2.14],[.41,1.88,13],[.63,2.36],[.81,2.31]]);
   blossom(head,ear,12.41,1.29*s,-.12,.53*s,5);
   const loop=[bud,at(59,10,35),at(59,-5,33.5),at(55,-16,35),at(48,-23,38),at(44,-28,35),pin];
   vine(loop,.73,[[.18,1.71],[.27,2.23,13],[.36,2.13],[.44,1.53],[.52,2.4],[.59,1.52,13],[.71,2.39],[.84,1.77]]);
   if(adult)continue;
   for(const [x,y,z,w] of [[43,57,10,5.4],[36,61,17,5.9],[46,46,16,5.1],[41,37,29,3.8]]){
     sepal(head,at(16,51,23),at(x,y,z),w,s*.41,1,x===41,1)
   }
   vine([crown,at(35,48,25),at(43,43,18),at(57,39,12),at(69,43,7),at(74,49,5)],.86,
     [[.26,1.71],[.44,1.9,13],[.73,1.45],[1,1.12]]);
   vine([at(9,53,19),at(16,60,15),at(23,62,18)],.96,[[.56,2.29],[1,2.63,13]]);
   blossom(head,at(16,53,27),6.86,s*.33,-.59,1.35,4);
   blossom(head,at(39,37,29),7.84,s*.51,-.24,.32);
   blossom(head,at(55.8,1.5,30.5),8.06,.94*s,-.09,.74*s);
   blossom(head,at(60.4,-9,3),8.77,1.63*s,.12,.43,5);
   const lace=[ear,at(64,-9,15),at(59,-18,10),at(56,-24,18),at(54,-23,26),pin];
   vine(lace,.96,[[.15,1.77,13],[.25,2.4],[.31,1.95],[.42,2.94],[.56,1.39,13],[.68,1.87],[.81,1.48]]);
   const ribbon=[bud,at(53,8,36),at(54,-1,35.6),at(53,-12,36),pin];
   vine(ribbon,.64,[[.29,1.81],[.47,1.46,13],[.65,1.5],[.82,1.31]]);
   const circlet=[crown,at(37,34,41),at(44,23,41),bud,at(62,17,24),at(63,12,16),ear];
   vine(circlet,.74,[[.11,1.56],[.19,1.48,13],[.28,1.47],[.63,1.92],[.75,1.47,13],[.94,1.86]]);
   const hook=[ear,at(64,5,10),at(68,6,-3),at(64,-1,-10),at(58,-9,-14),at(55,-19,-9),lace[3]];
   vine(hook,.68,[[.17,1.68],[.32,1.36,13],[.48,1.59],[.56,1.79,13],[.69,1.96]]);
   for(let i=0;i<4;i++){
     sepal(head,ear,at(68+i,12-i*7,8-i*5),5.2,.43*s,s,i===1,i%2);
     sepal(head,bud,at(61+i*2,30-i*6,27),4.63,.18*s,s,i===2,i%2)
   }
 }
 for(const s of [-1,1]){
   const back=[[0,52,-10],[s*15,43,-26],[s*32,33,-42],[s*43,22,-34],[s*55,15,-23],[s*59,5,21]];
   chain(head,back,1,[[.24,2.05],[.47,2.6],[.76,2.1,13]],1.04);
   if(baby)continue;
   ranunculus(head,back[2],9,-.35,s*2.52,.23);
   if(!ascend)continue;
   const jewel=[[0,26,-52],[s*13,23,-53],[s*26,23,-47],back[2]];
   chain(head,jewel,1,[[.2,1.73],[.38,1.35,13],[.51,2.15],[.77,1.63]],.82);
   // 后簪下放两束鲛绡，遮住冠带和颈毛之间的接缝。
   for(let i=0;i<2;i++){
     const a=14*i;
     const P=[[s*22,39,-24,2],[s*(22+a),23,-43,12],[s*(11+a),-4,-51,13],[s*(21+a),-26,-46,11],[s*(14+a),-60+i*15,-40,1]];
     veil(head,P,0xe5a7a4,0xffeddb,-2.43,12,{w:6,n:18,amp:2,phase:s+i})
   }
 }
 if(ascend){
   ranunculus(head,[0,24,-53],10.4,-.14,PI,.22);
   chain(head,[[0,24,-53],[1,12,-60],[0,3,-60],[-2,-16,-62],[0,-30,-57]],1,
     [[.22,2.27],[.33,1.5,13],[.44,1.56],[.61,2.39],[.78,1.66,13],[1,2.82]],.92)
 }
 // 复用原颈肩绒毛的随机序列，两侧的花数不参与采样。
 seed=1079332609;
 // 珠穗从鬓边花扣垂下，包金珠帽、扇形丝穗与两根收尾细绳共用摆动骨。
 const drop=joint(trunk,'Pendant');
 const dropPath=[[0,0,0],[4,-15,6],[9,-32,12],[20,-59,18],[31,-85,20],[37,-109,22],[41,-126,24]];
 const pearlAt=t=>F(dropPath,t);
 vine(dropPath,1.18,[[.06,2.7,13],[.15,3.1],[.22,2.8,13],[.33,2.12],[.37,2.71,13],[.51,2.5],[.58,2.34,13],[.84,2.65,13],[.96,2.31]],drop);
 for(const [t,r,m] of [[.096,3.52,13],[.26,4.71,11],[.416,3.85,13],[.544,3.26,11],[.90,3.47,11]]){
   const p=pearlAt(t);
   if(r<4.2)bead(drop,p,r,m,m===11?cream:gold);
   else sphere(drop,cream,...p,r,r*1.06,r,11,16);
   for(const s of [-1,1])bead(drop,[p[0]+s*(r+.72),p[1]-s*1.7,p[2]+1.67],s>0?1.77:1.41,s>0?13:11)
 }
 for(let i=0;i<4;i++){
   const sign=i%2?1:-1;
   const P=Array.from({length:6},(_,k)=>{
     const u=k/5,[x,y,z]=pearlAt(.012+.151*i+.173*u),b=sign*(4.35+i*.59)*S(PI*u);
     return [x+b,y+b*.22,z+3.1*S(PI*u)]
   });
   vine(P,.86,[[.23,1.32],[.41,1.47],[.57,1.82,i%2?13:11],[.74,1.38]],drop)
 }
 const jp=dropPath[4];sphere(drop,0xffedde,...jp,8.85,9.21,8.85,20,16);
 for(let i=0;i<5;i++){
   const a=tau*i/5;
   for(const s of [-1,1]){
     const at=(d,h)=>[jp[0]-h*.33+d*C(a),jp[1]+h,jp[2]+d*S(a)];
     stalk(drop,[at(0,s*12),at(6,s*8),at(9,s*4)],1.86,gold,12,6,5,.24)
   }
 }
 const end=dropPath.at(-1);
 sphere(drop,gold,...end,3.84,5.3,3.84,10,13);
 for(let i=-1;i<=1;i++){
   const P=[end,[42+2*i,-158,24+i*2],[46+3*i,-190,21+i*2],[45+i*4,-216,20+i*3],[48+i*3,-250+A(i)*3,20+i*4]];
   stalk(drop,P,.66,0xf5bd74,12,23,5,.61);
   bead(drop,P.at(-1),i?1.86:2.48,12,gold)
 }
 for(let i=-3;i<=3;i++){
   const v=i*1.91;
   const P=[[...end,.3],[41+i,-137,24+v,1.94],[43+2*i,-155,25+v,3.59],[44+3.46*i,-181+C(i)*4,23+v,.62]];
   veil(drop,P,i%2?0xfd9383:0xffb996,i%2?0xf78e86:0xffdaae,-1.69,9,{w:5,n:12,amp:3.1,phase:i*.52})
 }
 const knotEar=ears[1],cup=knotEar.mem.atY(.537,-8);
 const knotMount=V(...cup.p);
 const bridgeShift=V(),turnBack=new T.Quaternion(),scarfSocket=V();
 function advanceTie(){
    scarfSocket.copy(knotMount).applyQuaternion(knotEar.quaternion).add(knotEar.position).multiplyScalar(head.scale.x).applyQuaternion(head.quaternion).add(head.position);
    bridgeShift.copy(scarfSocket).sub(flight.position).applyQuaternion(turnBack.copy(flight.quaternion).invert());
 }
 for(const s of [-1,1]){
   const j=ears[s===1?1:0];
   for(let i=0;i<4;i++){
     const P=[[s*2,-11,7,1],[s*10,-4+i*2,9,6.7],[s*17,4+i*2,5,4.7],[s*(22+i),9+2.54*i,1,.1]];
     veil(j,P,0xe68c7f,0xffeee6,-3.8,18,{w:5,n:8,phase:i*2.7});
     const down=[[s*6,4,0,1],[s*15,2-i*2,-i*3,7],[s*18,-13,-i*5,12],[s*18,-25,-14-i*4,11],[s*(9+6*i),-39+i*5,-28-i*3,.1]];
     veil(j,down,i%2?0xd88582:0xf5ae9f,0xffe6d9,-3.83,18,{w:5,n:14,amp:1.75,phase:s*i,fold:.2})
   }
   if(!baby){
     for(let i=0;i<4;i++){
       const P=[[s*2,-6,9,1],[s*13,-10,11,7],[s*21,-12-i*4,7,6.8],[s*(28+i),-9-i*5,1,3],[s*(31+i),-1-i*6,-3,.1]];
       veil(j,P,i%2?0xf78e8b:0xf3b5a2,0xffeadf,-3.81,18,{w:5,n:13,phase:i*3.1})
     }
   }
 }

 const flight=joint(trunk,'Stole',242,321,58);
 const wraps=[
   [[642,111,58,1,.6],[665,114,50,11,.33],[685,131,44,14,.67],[709,162,28,8,1.6],[744,169,22,10,2.98],[763,181,14,6,3.8],[765,198,13,6,4.2],[751,209,6,.1,5.08]],
   [[642,129,62,1,.21],[662,166,45,11,.53],[682,196,28,11,.91],[720,216,9,16,1.9],[745,246,-1,15,2.76],[749,294,19,9,3.7],[720,337,37,12,4.6],[692,350,55,8,5.53],[676,370,61,.2,6.51]],
   [[644,140,51,1,.57],[679,177,49,10,.4],[714,211,45,9,.25],[737,249,34,11,.98],[748,291,39,8,1.62],[738,324,49,9,2.34],[715,363,54,.1,3.08]]
 ];
 wraps.forEach((p,i)=>veil(flight,[[0,0,0,.7,.5],...P0(p,flight.position).slice(1)],
   i===1?0xffbead:0xff9990,i===0?0xfff1ed:0xff9a94,.2901,5+i,{w:7,n:p.length*6,amp:11,phase:i*2,fold:.22,hem:.45}));

 // 沿颈围缝合肩扣和项链。胸坠留出长毛的厚度。
 const throat=(y,d=0)=>collar(y,chestAngle,d);
 const jewel=throat(219,18),pendant=[jewel,throat(211,18),throat(201,19),throat(192,21),throat(178,21),throat(154,18)];
 chain(trunk,pendant,1,[[.228,2.4,13],[.362,1.6],[.51,2.6],[.75,1.88,13]],1);
 ranunculus(trunk,jewel,8.5,.04,PI*.5-chestAngle,.39);
 sphere(trunk,cream,...pendant[3],5.26,6.51,5.2,15,11);
 sphere(trunk,cream,...pendant[5],2.65,4.2,2.65,9,11);
 function shoulderJewel(g,s){
   const shoulder=wings[s>0?1:0].position.toArray(),side=(y,a,d=0)=>collar(y,chestAngle+s*a,d);
   const pin=side(257,2.10,25),near=side(235,1.96,27);
   const sash=[shoulder,pin,near,side(219,1.62,13),side(201,1.51,18)];
   const ribbon=sash.map((v,i)=>[...v,[4,13,16,15,.1][i],s*.34]);
   veil(g,ribbon,0xed8d82,0xffdaca,-.72,14,{w:6,n:16,hem:.54});
   for(let i=0;i<5;i++){
     const a=2.49-.26*i;
     sepal(g,pin,side(216+5*C(i),a,16),8,s*(.22*i-.37),s,false,i%3);
     sepal(g,pin,[pin[0]-23-8*S(i),pin[1]+24-i*9,pin[2]+s*(14+i)],6,.28*s,s,i===1,1);
   }
   const lace=[pin,side(246,1.82,18),side(241,1.48,16),side(236,1.12,17),side(234,.83,17),side(229,.55,17),side(225,.29,19),jewel];
   chain(g,lace,1,[[.08,1.7],[.19,2.32,13],[.25,1.66],[.39,2.71],[.51,1.67,13],[.64,1.99],[.71,1.57,13],[.81,2.5],[.91,1.46,13]],.88);
   ranunculus(g,pin,baby?11:16.5,-.21,s>0?-.09:3.38,.51,6);
   if(!baby){
     ranunculus(g,near,9.2,.08,s>0?.11:PI,.18);
     const reverse=side(253,2.48,25);
     chain(g,[pin,reverse,near],1,[[.25,2.34],[.53,1.35,13],[.79,1.81]],1.37);
     ranunculus(g,reverse,ascend?14:10,-.28,-PI*.5-chestAngle,.36*s,6);
     if(ascend){
       const cascade=[reverse,side(238,2.45,25),side(226,2.24,28),side(208,2.31,23)];
       chain(g,cascade,1,[[.15,2.09,13],[.28,2.7],[.46,1.86],[.69,2.68],[.82,1.58,13],[1,2.81]],1.17);
       for(let i=0;i<5;i++){
         const q=side(211+8*i,2.41+i*.067,25);
         sepal(g,cascade[1],q,6.1,.37*s,s,i===2,i%3);
       }
     }
     const swag=[pin,side(244,2.58,12),side(237,2.88,12),side(230,PI,12)];
     chain(g,swag,1,[[.31,1.6],[.54,2.32,13],[.79,1.56]],.91);
     if(ascend)chain(g,[lace[1],side(233,1.66,17),side(225,1.35,17),side(224,1.03,16),lace[5]],1,[[.21,1.45],[.46,2.7],[.76,1.65,13]],.71)
   }
   return near
 }
 for(const s of [-1,1]){
  const m=(P)=>P.map(([x,y,z,t=0])=>[x,y,(x*.31)*(1-s)+s*z,t*s]);
  for(let i=0;i<6;i++){
   let x=i*12;
   wisps(trunk,m([[194-x*.3,256-i*3,113],[196-x*.76,248-i*4,120],[188-x*.79,233-i*3,124],[148-x*.64,217-i*3+9*rnd(),110]]),14,3,0xf3b5a9,0xfff8ea,.99,13);
   wisps(trunk,m([[188+x*.3,234-i*4,114],[204+x*.35,216-i*5,118],[204+x*.45,192-i*5,112],[194+x*.59,179-i*8+9*rnd(),101]]),13,3,0xe6b6aa,0xfff8ed,.93,13);
  }
  for(let i=0;i<4;i++){
   const k=i*12;longHair(trunk,m([[215-k,213,101],[221-k,188,121],[211-k,165,116],[207-k,113+18*rnd(),92]]),16,0xf2bdad,0xfff2db,.98);
  }
  const g=joint(trunk,'Mantle'+s,0,0,0);

  const gate=shoulderJewel(g,s);
  const onBack=(t,a,h=0)=>{
    const [x,y,z,ry,rz]=F(spine,t);
    return [x,y+(ry+h)*C(a),z+s*(rz+h)*S(a)]
  };
  // 背片从颈后沿脊线铺到尾根，左右两层在中线交叠。
  const nape=collar(244,chestAngle+PI,6);
  for(let i=0;i<5;i++){
    const a=i*.345,b=.18+.24*i;
    const points=[i?gate:nape,onBack(.67,a,6),onBack(.57,a+.06,10),onBack(.43,a+.09,14),onBack(.31,b,14),onBack(.18,b+.26,12),onBack(.093,b+.53,10)];
    const P=points.map((p,k)=>[...p,[2,16,22,23,21,16,.1][k],s*(PI*.5-a+.13*S(k*1.7))]);
    veil(g,P,i%2?0xd77573:0xff9f9e,i%3?0xffead9:0xfbbeb7,-.53,15,{w:6,n:18,amp:2,phase:1.6*i,hem:.4})
  }
  const ridge=[gate,onBack(.655,.95,28),onBack(.594,1.14,27),onBack(.518,1.13,28),onBack(.432,1.05,26),onBack(.338,.83,25),onBack(.235,.72,21),onBack(.173,.88,19)];
  chain(g,ridge,1,[[.1,1.91],[.24,2.75,13],[.29,1.79],[.36,2.95],[.42,1.84,13],[.56,2.23],[.68,1.75,13],[.77,2.75],[.91,1.92]],1.07);
  if(baby){
    ranunculus(g,ridge[4],7.65,-.45,s>0?.29:PI,.41);
    for(let i=0;i<3;i++){
      sepal(g,ridge[4],onBack(.28+.05*i,1.77-.18*i,15),8,.29*s,s,false,i%2)
    }
  }else{
    // 脊侧的两片长纱搭住腰侧，末端随尾裙渐窄。
    for(let i=0;i<3;i++){
      const bend=1.28+.31*i;
      const P=[ridge[1],ridge[2],onBack(.5,bend,19),onBack(.38,bend+.22,23),onBack(.25,bend+.54,28),[-27+36*i,86-i*16,s*(72-6*i)]];
      veil(g,P.map((p,k)=>[...p,[2,12,17,20,13,.1][k],s*(.22+.35*S(i+k))]),
        i?0xe59190:0xfd9392,i===1?0xffb4a7:0xffe6d4,-.54,16,{w:6,n:20,amp:4,phase:i*2.39});
    }
    const hip=ridge[5];ranunculus(g,hip,9.3,-.56,s>0?-.22:PI,.21);
    for(let i=0;i<4;i++){
      const at=ridge[1+i];
      sepal(g,at,[at[0]-26,at[1]+12-i*5,at[2]+s*4],6,.4*s,s,i===1,i%3);
      sepal(g,at,[at[0]-18,at[1]-28+i*3,at[2]+s*12],9,.5*s,s,false,(i+1)%3)
    }
  }
  if(ascend){
    for(let i=1;i<=5;i+=2){
      const p=ridge[i+1],q=[p[0],p[1]-12,p[2]+s*8];
      chain(g,[ridge[i],q,ridge[i+2]],1,[[.31,1.29],[.51,1.91,13],[.74,1.45]],.71);
    }
    const hem=[ridge[6],[-4,148,s*66],[-8,122,s*74],[-15,98,s*79],[-17,76,s*77],[-12,51,s*76],[-15,26,s*72]];
    if(s<0)hem.splice(4);
    chain(g,hem,1,[[.11,1.5],[.27,1.92,13],[.4,1.63],[.55,2.51],[.73,1.52,13],[.85,1.81]],.82);
    sphere(g,cream,...hem.at(-1),2.95,4.79,2.93,9,11);
  }
 }
 // 尾根外层的长披帛绕过臀部，宽度沿背部的横向展开。
 for(let i=-2;i<=2;i++){
   if(baby&&A(i)===2)continue;
   const o=i*17,d=6*C(i*2.7),P=[
     [126,233,39+o*.4,2],[95,215+d,30+o*.79,16],[57,202+d,18+o,20],
     [8,197+d,5+o*1.1,23],[-25,174+d,4+o*1.14,24],[-48,140+d,14+o*1.25,22],
     [-83,100+d,39+o*1.41,23],[-134,86+d,51+o*1.42,17],[-201,102+d,46+o*1.55,.1]
   ];
   const q=P.map(([x,y,z,w],k)=>[x,y-A(i)*6,z,w,PI*.5-i*.36+.43*S(k+i)]);
   veil(trunk,q,i%2?0xef9694:0xfdb6ac,i%2?0xffefe3:0xffc7ba,-.46,17,{w:6,n:38,amp:4,phase:i*2.4,hem:.46})
 }
 if(!baby){
   for(const s of [-1,1]){
     const P=[[129,231,40],[111,236,36+s*16],[91,219,28+s*28],[63,209,18+s*32],[26,208,8+s*28],[-6,202,s*16],[-24,188,s*6]];
     chain(trunk,P,1,[[.13,1.81],[.22,2.52,13],[.38,1.64],[.47,2.52],[.56,1.41,13],[.69,1.95],[.81,3.04],[.94,1.42,13]],1.03)
   }
   ranunculus(trunk,[-24,188,0],11,-.72,-PI*.5,.34);
   chain(trunk,[[-24,188,0],[-45,173,0],[-57,147,0],[-69,122,1]],1,[[.18,1.36],[.23,1.8,13],[.32,2.66],[.57,1.87],[.73,2.91,13],[1,2.83]],1.02)
 }
 for(const L of legs){
  if(!L.front||!ascend)continue;
  const {thigh,s,knee,dx}=L;
  function arm(y,ang,d=0){
    const u=s===1?.5+ang/tau:(ang>=0?1:0)-ang/tau;
    const q=L.mem.atY(u,y);
    const v=V(...q.p).sub(thigh.position);
    return v.add(V(d*S(ang),0,d*s*C(ang))).toArray();
  }
  // 裙边从前腿曲面采样，远端卷向腕骨，不把鳞片悬在肩外。
  for(let i=0;i<8;i++){
    const a=-1.24+.4*i,h=176-8*S(i*1.41),roll=s*(a*.62-.23);
    const P=[[h,0,0,1],[148,.14,4,11],[126,.35,6,9],[106,.57,7,5],[78+13*C(i*1.62),.82,5,.1]];
    const q=P.map(([y,b,d,w],k)=>[...arm(y,a+b,d),w,roll+.19*k*s]);
    veil(thigh,q,i%2?0xdf8c89:0xf7a7a2,i%3?0xffeadf:0xfed2cb,-.61,14,{w:5,n:13,amp:.8,phase:i*2.7});
    if(i===0||i===7)continue;
    for(let k=0;k<4;k++){
      const y=177-13*k-2.95*S(i*3+k),ang=a+.15*k;
      const p=arm(y,ang,4.3),t=arm(y-20-k*2,ang+.47,11.4);
      sepal(thigh,p,t,6.6,s*(.63*ang+.17),s,false,(i+k)%3);
      if((i+k)%3===1)bead(thigh,t,1.35,11,cream)
    }
  }
  for(let i=0;i<4;i++){
    const u=i*.6-.27,z=s*C(u)*14,x=S(u)*15,a=dx-2;
    const P=[[x,30,z,.1,.4],[x+2,9,z*1.3,9,.16],[x*.87+a*.21,-12,z*1.28,7,.38],[x*.59+a*.69,-27,z*1.12,6,.83],[x*.28+a*.9,-52+4*i,z*.93,.1,1.3]];
    veil(knee,P,0xe68c8c,0xffe6d9,-.51,15,{w:5,n:13,phase:i,amp:1.9});
  }
  const sleeve=[arm(167,-.91,7),arm(162,-.52,10),arm(155,.01,11.4),arm(148,.46,13),arm(136,.84,12),arm(119,1.12,9)];
  chain(thigh,sleeve,1,[[.12,1.86],[.21,2.4],[.33,1.67],[.42,2.11,13],[.51,1.3],[.58,2.34],[.721,1.48],[.817,1.36,13]],.77);

 }
 const sew=[
  [7,.853,.39,2.1],[7,.824,.34,.86],[7,.677,.16,1.58],[7,.602,.34,1.17],[7,.496,.38,1.54],[7,.475,.43,.84],[7,.363,.81,1.28],[7,.201,.55,2.03],
  [5,.616,.37,1.71],[2,.401,.56,1.83],[2,.432,.75,1.32],[2,.662,.52,1.53],
  [3,.213,.7,1.58],[3,.292,.37,1.22],[3,.409,.41,2.19],[3,.438,.45,.93],[3,.503,.6,1.65],[3,.648,.36,1.02],[3,.736,.85,1.31],[3,.814,.2,2.02],
  [4,.066,.83,1.46],[4,.186,.52,1.97],[4,.199,.59,.78],[4,.248,.18,1.41],[4,.302,.73,1.68],[4,.338,.82,.92],[4,.384,.53,2.18],[4,.411,.5,.75],[4,.447,.42,1.59],[4,.525,.52,1.72],[4,.602,.68,1.24],[4,.705,.33,1.06],[4,.769,.69,1.02],[4,.801,.65,1.68],
  [0,.503,.11,1.91],[0,.545,.27,1.35],[0,.604,.81,1.18],[0,.733,.32,1.53],[1,.606,.53,2.11],[1,.694,.77,1.18],[1,.753,.15,1.11]
 ];
 for(let k=0;k<sew.length;k++){const [i,t,u,r]=sew[k];if(!silkRegions[i]||baby&&k%3||adult&&k%4===1)continue;beadOn(plume,silkRegions[i],[u,t],r,k%7===1?0xf6be83:k%4===0?0xffdfd4:0xfff3db,k%7===1?13:11)}

 const tip=silkP([[90,125,58],[71,134,60],[54,139,62],[37,130,61],[41,114,56]],7);
 const lastCord=bucket(plume,0).w.length;
 const hem=silkRegions[7].sample(.5,.996);tip[0]=hem.p;
 stalk(plume,tip,.71,0xf8b474,2,16,5,.41);
 for(let i=0;i<5;i++)bead(plume,tip[i],i===2?3.1:1.55,3,0xffcdaa);
 takeWind(plume,lastCord,hem.wind);
 // 一对外纱在尾裙两侧落地。纵向分段跟着卷曲幅度，横向只保留四条折线。
 if(ascend)for(const s of [-1,1]){
   const P=[[121,202,38,2,.81],[56,166,68,17,.47],[-32,112,112,19,-.24],[-76,58,162,19,-.91],[-111,22,180,18,.27],[-145,13,213,12,1.31],[-191,13,244,10,1.76],[-227,29,271,15,2.56],[-222,51,288,9,3.05],[-195,57,299,4,3.63],[-169,33,309,.1,3.76]];
   const q=P.map(([x,y,z,w,a],i)=>[(s>0?x:x*.72)-plume.position.x,y-plume.position.y,
     (s===1?z*.74:-z*.95)-plume.position.z,w,s*(a+.31*S(i))]);
   veil(plume,q,0xff8584,0xffe6da,-1.47,7,{w:7,n:68,amp:6,phase:s*1.76,fold:.28,hem:.33});
 }
 function fineTufts(j,guide,R,n,c1=0xf5c4b5,c2=0xfff7df,layer=16){
  for(let i=0;i<n;i++){
   const shift=(rnd()-.5)*R*1.2,tips=(rnd()-.5)*R*.5;
   const points=guide.map(([x,y,z,tw=0],k)=>[x+shift*(1-k*.19)+tips*k*.58+(rnd()-.5)*R*.53,y+shift*.2+(rnd()-.5)*R*(.42+.18*k),z+shift*.33+R*.33*rnd(),tw+.42*(rnd()-.5)]);
   longHair(j,points,i?R*(.14+.27*rnd()):R,c1,c2,.95,rnd()*tau,layer);
  }
 }
 for(const s of [-1,1]){
  seed=s<0?3386869211:183320776;
  for(let i=0;i<5;i++){
   const P=[[208-i*12,256-i*3,111],[218-i*14,245-i*4,120],[217-i*16,229-i*5,121],[218-i*19,218-i*6,117]];
   fineTufts(trunk,P.map(([x,y,z])=>[x,y,x*.31*(1-s)+s*z]),13,3,0xe8c5ba,0xfff5df,16);
  }
  for(let i=0;i<10;i++)rnd();

 }
 for(let i=0;i<10;i++)rnd();
 // 前胸的绒毛顺着颈圈向外翻卷，避开肩扣。
 for(const s of [-1,1]){
   for(let i=0;i<11;i++){
     const a=.1+i*.154,w=13-4*C(i*2.7);
     for(let k=0;k<2;k++){
       const start=257-k*30-7*S(i*3),len=46+k*22+13*C(i*1.76+s);
       const P=[[0,0,2,1],[.23,-.09,9,w],[.45,.06,14,w*.85],[.72,.24,16,w*.62],[1,.44,12,.1]]
         .map(([u,b,d,r])=>[...collar(start-u*len,chestAngle+s*(a+b),d),r,s*(a-1.19)+.2*u]);
       veil(trunk,P,0xeebcaa,0xffefe1,1.87,17,{w:5,n:11,phase:i+k*2.37,hem:.27,fold:.11})
     }
   }
 }
 for(const {knee,s,front,dx,thigh} of legs){
  const q=dx-knee.position.x,rad=front?12:11;
  for(let i=0;i<(4);i++){
   const a=i/6*PI,x=13*C(a),z=14*s*S(a);
   longHair(knee,[[x-3,13,z],[x*.86-1,-1,z*1.17],[x*.84+q*.17,-13,z*1.05],[x+q*.26-3,-22-rnd()*9,z*.9]],8,0xf2c5ad,0xfff0de,.98,1+i*.36,17);
   longHair(knee,[[x+q*.45-3,-24,z],[x*.87+q*.65-3,-34,z*.96],[x*.9+q*.81-2,-44,z*.79],[x*.81+q*.84-4-rnd()*3,-53-rnd()*10,z*.78]],4.68,0xf8d0b4,0xffedda,.93,1+i*.35,17)
  }
 }

 for(const s of [-1,1]){
   const locks=[
     [[28,37,29,1],[43,25,33,9],[52,10,35,10],[47,-7,42,7],[39,-18,46,3],[28,-23,48,.1]],
     [[42,26,21,2],[53,12,25,9],[57,-3,25,8],[54,-18,31,9],[38,-29,41,3],[30,-24,45,.1]],
     [[38,23,29,2],[45,10,41,5],[43,-7,46,6],[51,-18,40,4],[55,-12,38,.1]],
     [[48,17,15,2],[59,2,17,11],[57,-17,23,10],[45,-32,37,7],[25,-35,41,.1]],
     [[49,0,20,2],[53,-14,23,7],[48,-23,32,6],[38,-37,37,3],[47,-45,33,.1]],
     [[50,15,8,1],[56,7,5,8],[65,2,-1,8],[76,6,-3,3],[79,12,-2,.1]],
     [[28,43,9,1],[47,34,4,7],[57,8,-3,12],[56,-12,-12,14],[57,-31,-23,10],[45,-53,-31,.1]],
     [[39,24,-7,1],[56,14,-12,11],[61,-14,-22,13],[57,-28,-33,8],[38,-42,-37,.1]],
     [[45,30,18,1],[58,26,19,3],[67,29,12,1.6],[69,35,7,.6],[65,37,8,.1]],
     [[47,5,36,1],[50,-13,41,2.4],[37,-26,48,3.8],[34,-33,45,2],[43,-40,42,.1]],
     [[34,39,26,1],[50,32,27,7],[57,8,24,7],[61,-9,29,7],[61,-31,17,5],[49,-40,5,.1]],
     [[49,11,7,1],[61,2,16,6],[66,-11,5,6],[57,-31,-14,3],[41,-38,-18,.1]],
     [[37,27,32,1],[43,15,37,2],[46,-1,42,3.1],[41,-17,49,2.6],[30,-24,47,.1]]
   ];
   locks.forEach((P,i)=>{
     const q=P.map(([x,y,z,w],k)=>[x*s,y,z,w*.93,s*(.42+.4*S(k*1.35+i))]);
     veil(head,q,i%2?0xf3b5aa:0xfce1d2,0xfff2e1,-3.77,19,{w:i<5?6:5,n:20,amp:1.6,phase:i*2.7,hem:.37,fold:.14});
     if(!baby&&i<4)veil(head,q.map(([x,y,z,w,a],k)=>[x+s*(3+3*S(k+i)),y+k*1.26,z+3,w*.21,a+.14]),0xfce3d6,0xfff8ec,-3.62,20,{w:5,n:19,amp:1,phase:i})
   })
 }
 for(const s of [-1,1]){
  // 冠毛沿头部曲面展开，先露出额心，再从耳后垂下。
  for(let i=0;i<11;i++){
    const a=1+i*.213,w=.24+.05*S(i*3.4),end=36+10*C(i*2.7),P=[
      [6,53,.13],[29,46,.08],[46,33,-.03],[55,17,-.16],[58,1,-.05],[59,-17,.1],[63,-end,.21]
    ];
    grid(head,2,7,i%2?0xffefe3:0xffe6dc,1.93,(u,t)=>{
      const [r,y,k]=F(P,t),q=2*u-1,b=a+k+q*w*(1-t*t*t)+.06*C(5*i+5*t);
      const h=r+2.7*(1-q*q)+1.62*S(i*1.41+t*6);
      return [V(s*S(b)*h,y+.9*S(7*t+i),.96*C(b)*h),undefined,.96+.07*C(i*2.9+6*t),.83*t,i-6*t,.25]
    },16)
  }
  for(let i=0;i<10;i++){
   let x=i*4.74,y=-30+11*(i/9)**2,z=33-26*(i/9)**2;
   let P=[[s*x,y+8,z+7],[s*(x+.72),y-1,z+4],[s*(x+1.6),y-6,z-.49],[s*(x+4.8),y-11-rnd()*7,z-6]];
   longHair(head,P,6.41,0xffe6d3,0xfff3e7,.83,Math.PI*rnd(),17);
  }
  for(let i=0;i<10;i++){
   let a=i/9*PI,x=184+C(a)*44*s,z=69+S(a)*42*s;
   longHair(trunk,[[189+(x-184)*.76,273,70+(z-69)*.8,a],[x,260,z+6*s,a],[x+(x-184)*.13,246,z+14*s,a-.31],[x+(x-184)*.27-14,227+7*rnd(),z+20*s,a-.39]],11,0xf5d4c3,0xfff1de,.95,rnd()*tau,16);
  }
 }
 for(const s of [-1,1]){
  for(let i=0;i<7;i++){
   let x=169+8*i,z=x*.31+s*(49-1.6*i);
   longHair(trunk,[[x,189,z],[x+5,168,z+6*s],[x-8,146,z+1*s],[x-11,120+rnd()*14,z-18*s]],12,0xeecfba,0xffecd4,.94,rnd()*tau,16);
  }
 }

 const chestSlots=[[-1.01,12],[-.73,19],[-.52,10],[-.31,18],[-.12,12],[.1,14],[.27,19],[.48,10],[.68,16],[.91,12],[1.16,13]];
 for(let i=0;i<chestSlots.length;i++){
  const [a,r]=chestSlots[i],u=C(a),v=S(a),j=9*S(i*3.2);
  const x=167+56*u,z=53+56*v;
  longHair(trunk,[[x-9,194,z,a+1.57],[x+5,162,z+4,a+1.68],[x-8,132+j,z-2,a+1.38],[x-24,112+j,z-6,a+1.51]],r,0xe9bfae,0xffead9,.96,i*.61,17);
  longHair(trunk,[[x-12,156,z,a+1.49],[x-12,138,z,a+1.68],[x-22,111-j*.4,z-6,a+1.47],[x-36,91+j,z-8,a+1.57]],r,0xe8c5b2,0xffede0,1.04,i*.75,18);
 }

 // 额钿和颊饰与脸共同蒙皮，按同一组面部起伏取弧度。
 function inlay(x,y,u,v,r,h,peach=false,bend=0){
   const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
   const base=Q(peach?0xcc7269:0xe8a784),tip=Q(peach?0xffcac1:0xfff9fa);
   grid(mask,2,5,cream,20,(s,t)=>{
     const q=2*s-1,w=r*S(t*PI)**.74;
     const bow=w*q+bend*S(t*PI);
     const a=x+t*dx+bow*dy/len,b=y+t*dy-bow*dx/len;
     const lift=h>4?mix(1.63,h,clamp((b-9.5)/13.7)):h;
     return [surf(a,b,lift+w*(1-q*q)*.51),base.clone().lerp(tip,clamp(.18+1.04*t))]
   },0,3)
 }
 const freckle=(x,y,r,h,m=11)=>bead(mask,surf(x,y,h).toArray(),r,m);
 const browHeight=6.1;
 inlay(-.61,27,.03,11.86,baby?2.1:2.77,browHeight,false,.53);
 freckle(0,28.62,1.43,6.93,12);freckle(0,10.8,1.27,1.96);
 if(!baby){
   const stitch=[];
   for(let k=0;k<5;k++){
     const x=-1.24*S(.85*k),y=28.65+k*3.45;
     stitch.push(surf(x,y,6.22).toArray());
     if(k)freckle(x,y,k%2?.83:1.24,6.67,k%2?12:11)
   }
   stalk(mask,stitch,.38,gold,17,13,5,.46)
 }
 for(const s of [-1,1]){
   inlay(s*1.75,22.2,s*8.7,30.9,1.76,6.28,false,-1.38*s);
   inlay(s*1.87,17.42,s*10.4,24.3,1.45,6.45,false,1.1*s);
   if(ascend){
     inlay(s*8.5,23,s*15.72,26.8,1.09,5.37,true,-1.05*s);
     freckle(s*9.68,32,1.16,6.74);
     freckle(s*14.8,27.6,.81,6.84,12);
   }
   inlay(s*30.6,-17.79,s*38.9,-14.97,1.58,2.21,true,-.52*s);
   inlay(s*30.05,-18.71,s*37.97,-20.26,1.16,2.38,false,-.23*s);
   freckle(s*28.5,-18.55,1.45,2.27);
   freckle(s*25.13,-18.37,.85,2.04,12);
   freckle(s*38.77,-17.58,1.01,2.34)
 }
 // 额发沿面部曲面走，在两眼上方散开。每缕都在脸部局部坐标内采样。
 function fringe(P,hue,rise,alpha,phase){
   let a;
   const dark=Q(hue),pale=Q(0xfff6ec);
   grid(mask,2,9,cream,-3-alpha,(u,t,l)=>{
     if(!l)a=F(P,t);
     const q=2*u-1,w=a[2]*q;
     const x=a[0]+w,y=a[1]+.17*w*S(phase);
     const h=rise+2.35*(1-q*q)*S(t*PI)+1.2*S(t*6+phase);
     return [surf(x,y,h),dark.clone().lerp(pale,clamp(t+.14+.12*q)),1,.29*t,phase-5*t,.27]
   },18,2)
 }
 for(const s of [-1,1]){
   const sweep=(P,c,h,a,k)=>fringe(P.map(([x,y,w])=>[s*x,y,w]),c,h,a,k);
   // 内层铺底，外层绕额心分出长短错落的卷梢。
   for(let i=0;i<5;i++){
     const x=i*7.9+1.1*s,d=S(i*4.97+s),e=C(i*3.28+s);
     const y=i===0?-1.73:i===1?3.5:9.78+4*e;
     sweep([[2+x*.49,46,1],[x*.74+1,36,9.3],[x+3.4*d,29,9.3],[x+2.7*e,17,6.6],[x+1.6*d,y,0]],i%2?0xda9e90:0xf4c3b6,2.1,.94,i+s);
     sweep([[3+x*.39,45,1.5],[x*.66+7,35,6.7],[x+5.8+2*e,28,5.6],[x+1.5*d,22,4.7],[x+1.5+4*e,5.1+5*e+i*.69,0]],i%2?0xf9dacc:0xf0c6b8,4.12,.77,i*3-s)
   }
   sweep([[16,39,2],[31,32,8],[40,20,11],[43,8,7.3],[40,-6,0]],0xe9b7ac,3.7,.95,.17);
   sweep([[30,34,2],[39,25,7],[47,14,9],[45,-2,7],[39,-13,0]],0xf8d4c7,5.8,.96,2);
   for(let i=0;i<5;i++){
     const y=-14-i*1.72;
     const P=[[s*(12+i),y,depthAt(12+i,y)+.47,.24],[s*26,y-.5,depthAt(26,y-.5)+.78,2.1],
       [s*39,y+1.4-i*.64,44,1.58],[s*53,y+1-i*2.7,37,.79],[s*(67+i*2),y-i*3.1,29,.1]];
     veil(mask,P,0xfff0e2,cream,-3.27,19,{w:5,n:10,hem:.1,fold:.05,phase:i})
   }
 }
 mats[1].uniforms.tether={value:bridgeShift};
 const dropRest=V(...dropA);compile();dropRest.multiplyScalar(head.scale.x);
 function animate(t=0,mode='idle',turn=0,tilt=null,power=0,nod=0){
  const greet=power;
  ut.value=t;ug.value=greet;
  head.rotation.z=.352+.024*S(t*1.52)+.081*greet;head.rotation.x=.023+.031*S(t*1.37)+.11*greet;head.rotation.y=.065+.05*S(t*.95)-.16*greet;
  if(tilt!==null) head.rotation.z=tilt+.024*S(t*1.52)+.081*greet;
  head.rotation.y+=turn;head.rotation.x+=nod;
  if(turn>0)head.rotateX(.193*clamp(turn/1.19));
  trunk.position.y=1.27*S(t*2.35);
  mask.updateWorldMatrix(true,false);blinkL.value.copy(marks.Lp).applyMatrix4(mask.matrixWorld);blinkR.value.copy(marks.Rp).applyMatrix4(mask.matrixWorld);
  drop.position.copy(dropRest).applyQuaternion(head.quaternion).add(head.position);
  drop.rotation.z=.034*S(t*1.74)+.11*greet-.04*clamp(turn/1.18);drop.rotation.x=.064*S(t*1.31);drop.rotation.y=.64*turn;
  flight.rotation.z=.035*S(t*1.82);flight.rotation.x=.052*S(t*1.59);
  // 脸转向侧方时长绡随耳结绕向身后，侧面轮廓绕开口鼻。
  const sweep=clamp(turn/1.18);
  flight.rotation.y=1.96*sweep;
  flight.position.set(242-57*sweep,321,58-62*sweep).multiply(size);
  const blink=Math.abs(t%4.77-3.32);ears.forEach((v,i)=>{v.rotation.y=(2*i-1)*(.18+.05*S(t*1.9+i));v.rotation.x=.055*S(t*2+i)+.21*greet;shut.value=1-clamp((blink-.012)/.101)});
  for(const [i,l] of legs.entries()){
   const gait=mode==='steps'?Math.pow(Math.max(0,S(t*3.88+(i===0||i===3?0:PI))),2):0,h=i===1?greet:0;
   l.thigh.rotation.z=.407*h+.106*gait;l.knee.rotation.z=-.424*h-.158*gait;l.paw.rotation.z=-.41*h-.06*gait;l.thigh.position.y=l.y+size.y*(22*h+11.5*gait);
  }
  wings.forEach((j,i)=>{j.rotation.z=.058*S(t*1.82+i*.16)-greet*.15;j.rotation.x=(i*2-1)*(.079*S(t*1.48)+.17*greet)});
  advanceTie();
 }

 const scale=.00488,frameY=baby?.714:adult?.894:1.003;
 const g=new T.Group(),body=new T.Group(),control=new T.Object3D(),jaw=new T.Object3D();
 const top=new T.Object3D(),hand=new T.Object3D(),mouth=new T.Object3D(),lid=new T.Object3D();
 root.scale.setScalar(scale);g.add(body);body.add(root,top,control);control.add(jaw,lid);
 mask.add(mouth);mouth.position.copy(marks.lip);
 top.position.set(182*size.x*scale,frameY*2+.11,72*size.z*scale);
 const front=legs.find(l=>l.front&&l.s===1);front.paw.add(hand);hand.scale.setScalar(1/scale);
 const reduced=!!window.LingMotion?.reduced;
 let detail=false;
 let action='',request='',begin=-5,busy=false,lastSkill='',beat=-5;
 function bookMotion(key){
   if(key==='face'||key==='full'){detail=key==='face';a0=undefined;return true}
   if(key!=='paw'&&key!=='steps')return false;
   request=key;busy=true;return true;
 }
 function update(t,dt,state={}){
   if(request){begin=t;action=request;request=''}
   const now=reduced?0:t,duration=action==='steps'?3.24:1.62,k=clamp((t-begin)/duration);
   busy=k<1;
   const move=state.act==='cast'||state.act==='lunge'||state.act==='buff'?state.skill:'';
   if(move!==lastSkill){beat=t;lastSkill=move}
   const burst=!move||reduced?0:S(PI*clamp(state.phase??(t-beat)/.8))**2;
   const paw=move==='pearlCounter'||move==='basic',guard=move==='pearlWall';
   const power=max(action==='paw'&&busy?(reduced?.65:S(PI*k)**2):0,paw?burst:0,state.pet?.37:0);
   const walk=!reduced&&(busy&&action==='steps'||state.walkSpeed>0);
   const nod=control.rotation.x*.8+jaw.rotation.x*.16+(state.act==='eat'?.084*A(S(now*9.8)):0)+.16*burst*(guard?1:-1);
   const turn=(options.battle?.89:0)+control.rotation.y*.84;
   animate(now,walk?'steps':'idle',turn,(options.battle?.112:.352)+control.rotation.z*.45,power,nod);
   if(state.sleep)shut.value=1;else shut.value=max(shut.value,clamp(1-lid.scale.y));
   plume.rotation.y=.042*S(now*1.41)+.049*power+.09*burst;
   plume.rotation.z=-.004-.003*S(now*1.59)-.084*burst;
   if(burst)for(const j of wings)j.rotation.z-=burst*(guard?.36:.23);
 }
 // 仅图鉴按首次姿态采样；拖转只做支撑点投影，常驻、全家福和对战不采样。
 let support,a0,y0,view;
 function restingHull(){
   const p=V(),points=[];
   g.updateWorldMatrix(true,true);
   for(const mesh of root.children){
     if(!mesh.isSkinnedMesh)continue;
     mesh.updateMatrixWorld(true);
     const ribbon=mesh.userData.part==='tail',wing=mesh.userData.part==='wing',n=mesh.geometry.attributes.position.count;
     const stride=ribbon||wing?3:12;
     for(let i=0;i<n;i+=stride){
       mesh.boneTransform(i,p);
       points.push(p.x*scale,p.y*scale-frameY,p.z*scale,ribbon?.104:wing?.134:.061);
     }
   }
   return new Float32Array(points);
 }
 function bookView(aspect,yaw){
   if(a0===aspect&&y0===yaw)return view;
   a0=aspect;y0=yaw;
   const a=C(yaw),b=S(yaw);
   if(detail){
     const {x,y,z}=head.position,d=head.scale.x*max(1.59,1.53/max(.1,aspect));
     const targetY=(y+14*head.scale.x)*scale,targetZ=(a*z-b*x)*scale;
     return view={x:(a*x+b*z)*scale,y:targetY+.04*d,z:targetZ+d,targetY,targetZ}
   }
   support ||= restingHull();
   const k=3.31/max(aspect,.1),q=Math.hypot(k,1);
   let lo=0,hi=0,h=3.74*frameY;
   for(let i=0;i<support.length;i+=4){
     const x=support[i],y=support[i+1],z=support[i+2],r=support[i+3];
     const u=(a*x+b*z)*k,d=-b*x+a*z,depth=.998*d+.06*y;
     lo=max(lo,depth-u+q*r);hi=max(hi,depth+u+q*r);
     h=max(h,depth+3.33*A(.998*y-.06*d)+3.48*r);
   }
   const z=max(h,(lo+hi)*.5);
   view={x:(hi-lo)*.5/k,y:frameY+.06*z,z};return view;
 }
 let done=false;
 g.userData.dispose=()=>{
   if(done)return;done=true;
   const geometries=new Set(),materials=new Set();
   g.traverse(o=>{
     if(o.geometry)geometries.add(o.geometry);
     for(const m of Array.isArray(o.material)?o.material:[o.material])if(m&&m!==K.outlineMat)materials.add(m);
   });
   geometries.forEach(o=>o.dispose());materials.forEach(o=>o.dispose());skeleton.dispose();
 };
 update(0,0);
 return {g,body,head:control,jaw,eyes:[lid],blush:[],wings:[],mouth,top,hand,update,
   bookMotion,bookView,get bookBusy(){return busy;},localBreathing:true,modelHeight:2*frameY,
   walkYaw:1.26,forwardYaw:1.06,frameY,lookK:.12,headDown:.11,centerY:frameY,
   shadowAnchor:V(.55*size.x,0,.147*size.z),footprint:baby?.78:adult?.984:1.13,bouncy:baby?.31:adult?.18:.09};
 }
 pets.pearlcat={label:'珍珠灵猫',name:'珠珠',element:'水',voice:{pitch:1750,type:'sine'},
   egg:{shell:0xf6d2c2,spot:0xe7988b,glow:0xffe7c2},
   stageNotes:{baby:'额间一点珠光，抬爪试探水纹。',adult:'初展双翼，衣褶里藏着花苞。',ascend:'珊瑚托月，长纱曳过满池星光。'},build};
})();
