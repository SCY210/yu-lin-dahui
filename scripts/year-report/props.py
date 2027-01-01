# 年度总结的插图（docs/YEAR_REPORT.md）：blender -b -P props.py -- <输出目录> shuttle,pair,hole,duel,court
import bpy,math,sys,random
from mathutils import Vector,Matrix,Euler
out=sys.argv[sys.argv.index('--')+1];want=sys.argv[sys.argv.index('--')+2].split(',')
random.seed(7)
import os
VIEW=eval(os.environ.get('VIEW','(24,26,.2,98)'));SUF=os.environ.get('SUF','')
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES';p=bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX','CUDA'):
        try:
            p.compute_device_type=t;p.get_devices()
            for d in p.devices:d.use=d.type==t
            s.cycles.device='GPU';break
        except Exception:pass
    s.cycles.samples=160;s.cycles.use_denoising=True
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True
    return s
def mat(name,col,rough=.5,metal=0,emit=0,trans=0,coat=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat
    if emit:b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=emit
    if trans:
        t=nt.nodes.new('ShaderNodeBsdfTranslucent');t.inputs['Color'].default_value=(*col,1);x=nt.nodes.new('ShaderNodeMixShader');x.inputs[0].default_value=trans
        o=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0];nt.links.new(b.outputs[0],x.inputs[1]);nt.links.new(t.outputs[0],x.inputs[2]);nt.links.new(x.outputs[0],o.inputs['Surface'])
    return m
def mesh(name,v,f,m,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.data.materials.append(m)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    return o
def tube(name,pts,r,m,cyc=False,res=4,kind='POLY'):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=res
    sp=c.splines.new('NURBS' if kind=='N' else 'POLY');sp.points.add(len(pts)-1)
    for q,p in zip(sp.points,pts):q.co=(*p,1)
    sp.use_cyclic_u=cyc
    if kind=='N':sp.order_u=4;sp.use_endpoint_u=not cyc;c.resolution_u=12
    o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);c.materials.append(m);return o
def lathe(name,prof,m,n=48):
    v=[];f=[]
    for r,z in prof:
        for i in range(n):a=2*math.pi*i/n;v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(n):f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    return mesh(name,v,f,m)
def empty(kids):
    e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
    for k in kids:k.parent=e
    return e
def feather():
    """白羽：半透光，顺着羽枝方向有很细的斜纹"""
    m=mat('feather',(.96,.955,.93),.62,trans=.30);nt=m.node_tree;b=nt.nodes['Principled BSDF'];N=nt.nodes.new
    uv=N('ShaderNodeUVMap');sp=N('ShaderNodeSeparateXYZ');ab=N('ShaderNodeMath');ab.operation='ABSOLUTE';mu=N('ShaderNodeMath');mu.operation='MULTIPLY_ADD';mu.inputs[1].default_value=-.16
    fr=N('ShaderNodeMath');fr.operation='MULTIPLY';fr.inputs[1].default_value=430;sn=N('ShaderNodeMath');sn.operation='SINE';bp=N('ShaderNodeBump');bp.inputs['Strength'].default_value=.08;bp.inputs['Distance'].default_value=.004
    L=nt.links.new;L(uv.outputs[0],sp.inputs[0]);L(sp.outputs[0],ab.inputs[0]);L(ab.outputs[0],mu.inputs[0]);L(sp.outputs[1],mu.inputs[2]);L(mu.outputs[0],fr.inputs[0]);L(fr.outputs[0],sn.inputs[0]);L(sn.outputs[0],bp.inputs['Height']);L(bp.outputs[0],b.inputs['Normal'])
    return m
def shuttle(band=(.50,.035,.025)):
    """按真球的比例：十六片圆头羽毛，一片压一片；两道线；球托加一圈色带"""
    fe=feather();qu=mat('quill',(.93,.90,.82),.35,coat=.2);ck=mat('cork',(.95,.945,.92),.38,coat=.35);bd=mat('band',band,.32,coat=.3);th=mat('thread',(.96,.96,.94),.6)
    R=.128;ks=[lathe('cork',[(.0005,-.25)]+[(R*math.sin(a),-.25+R*(1-math.cos(a))) for a in [x*math.pi/2/16 for x in range(1,17)]]+[(R+.001,-.06),(R,-.008),(R-.006,0),(.0005,.001)],ck,96),lathe('band',[(R+.0008,-.050),(R+.0022,-.047),(R+.0022,-.016),(R+.0008,-.013)],bd,96)]
    n=16;H=.66;r0,r1=.098,.325;rad=lambda t:r0+(r1-r0)*(.86*t+.14*t*t);tilt=math.radians(10)
    for i in range(n):
        a=2*math.pi*i/n;c=Vector((math.cos(a),math.sin(a),0));s=Vector((-math.sin(a),math.cos(a),0));d=(c*(r1-r0)+Vector((0,0,H))).normalized();o=s.cross(d).normalized()
        if o.dot(c)<0:o=-o
        side=s*math.cos(tilt)+o*math.sin(tilt);at=lambda t:c*rad(t)+Vector((0,0,H*t))
        q=tube('q',[at(t/24)+o*.0035 for t in range(-1,24)],.0068,qu,res=3)
        for k,pt in enumerate(q.data.splines[0].points):pt.radius=1-.72*(k/24)
        ks.append(q);v=[];f=[];uvs=[];seg=72;cr=12
        for j in range(seg+1):
            u=(1-math.cos(math.pi*j/seg))/2;t=.375+.625*u;w=.046+.043*u
            # 下端收得快，顶端是半圆
            if u<.13:w*=math.sqrt(max(0,1-(1-u/.13)**2))
            if u>.83:w*=math.sqrt(max(0,1-((u-.83)/.17)**2))
            for k in range(cr+1):
                x=k/cr*2-1;off=w*x*(1.06 if x>0 else .94);v.append(at(t)+side*off-o*(off*off*1.9));uvs.append((x*w/.08,t))
        for j in range(seg):
            for k in range(cr):x=j*(cr+1)+k;f.append((x,x+1,x+cr+2,x+cr+1))
        g=mesh('v',v,f,fe);lay=g.data.uv_layers.new(name='UVMap')
        for l in g.data.loops:lay.data[l.index].uv=uvs[l.vertex_index]
        ks.append(g)
    for t in (.15,.27):
        r=rad(t);ks.append(tube('t',[((r+.006+.0035*math.cos(n*b))*math.cos(b),(r+.006+.0035*math.cos(n*b))*math.sin(b),H*t) for b in [2*math.pi*i/256 for i in range(256)]],.0052,th,True,3))
    return empty(ks)
def racket(hole=0,frame=(.05,.22,.16),grip=(.80,.27,.10)):
    fr=mat('frame',frame,.22,.35,coat=.8);sh=mat('shaft',(.04,.05,.05),.2,.4,coat=.6);gr=mat('grip',grip,.75);st=mat('string',(.95,.93,.82),.35);gd=mat('gold',(.90,.62,.22),.25,1)
    A,B=.43,.545;ks=[tube('f',[(A*math.sin(t)*(1-.06*math.cos(t)),0,B*math.cos(t)) for t in [2*math.pi*i/120 for i in range(120)]],.021,fr,True,6)]
    def inside(x,z):t=math.atan2(x/A,z/B);return (x/(A*(1-.06*math.cos(t))))**2+(z/B)**2<.985
    def line(p,d,L):
        seg=[];n=260;run=[]
        for i in range(n+1):
            u=(i/n*2-1)*L;q=(p[0]+d[0]*u,p[1]+d[1]*u);ok=inside(*q)
            if ok and hole:
                g=hole*(1+.16*math.sin(3*math.atan2(q[1]-.05,q[0]-.03)+.6)+.10*math.sin(7*math.atan2(q[1]-.05,q[0]-.03)));ok=math.hypot(q[0]-.03,q[1]-.05)>g
            if ok:run.append(q)
            elif run:seg.append(run);run=[]
        if run:seg.append(run)
        return seg
    i=0
    for ax in (0,1):
        R=A if ax==0 else B;k=-R+.03
        while k<R-.01:
            for run in line((k,0) if ax==0 else (0,k),(0,1) if ax==0 else (1,0),.62):
                if len(run)<4:continue
                pts=[(x,.0035*(1 if (ax+int((z if ax==0 else x)/.044))%2 else -1),z) for x,z in run]
                # 断掉的线头卷起来
                for end in (0,-1):
                    x,z=run[end]
                    if hole and math.hypot(x-.03,z-.05)<hole*1.45:
                        a=math.atan2(z-.05,x-.03);L=random.uniform(.03,.10);s=random.choice((-1,1));ex=[]
                        for j in range(1,9):
                            t=j/8;ex.append((x-math.cos(a)*L*t+math.sin(a)*s*.05*t*t,-.07*t*t*random.uniform(.9,1.1),z-math.sin(a)*L*t-math.cos(a)*s*.05*t*t))
                        pts=list(reversed(ex))+pts if end==0 else pts+ex
                ks.append(tube('s',pts,.0036,st,res=1))
            k+=.044;i+=1
    ks.append(lathe('neck',[(.030,-.60),(.034,-.57),(.030,-.535)],fr));ks.append(tube('shaft',[(0,0,-.55),(0,0,-1.42)],.0155,sh))
    ks.append(lathe('cone',[(.018,-1.34),(.040,-1.42),(.046,-1.46)],gd))
    pr=[(.046,-1.46)];z=-1.46
    while z>-2.12:pr+=[(.0475,z-.006),(.0475,z-.048),(.0435,z-.055)];z-=.058
    pr+=[(.054,z-.01),(.056,z-.05),(.0005,z-.055)];ks.append(lathe('grip',pr,gr));return empty(ks)
def area(loc,to,size,e,col):
    l=bpy.data.lights.new('l','AREA');l.size=size;l.energy=e;l.color=col;o=bpy.data.objects.new('l',l);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o)
def cam(loc,to,lens,w,h,roll=0):
    c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_fit='HORIZONTAL';o=bpy.data.objects.new('c',c);o.location=loc;q=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y');o.rotation_euler=(q.to_matrix()@Matrix.Rotation(roll,3,'Z')).to_euler();bpy.context.collection.objects.link(o)
    s=bpy.context.scene;s.camera=o;s.render.resolution_x=w;s.render.resolution_y=h;return o
def studio(s):
    s.render.film_transparent=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.10,.16,.20,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    area((2.4,-3,3.2),(0,0,0),1.6,210,(1,.86,.66));area((-3,-1.5,1),(0,0,0),2.4,70,(.55,.80,.95));area((.5,3,2.2),(0,0,.2),1.2,190,(1,.80,.55))
def white(s):
    """只给羽毛球用：暖的主光从左上来，背后一道边光，补光几乎不带颜色"""
    for o in [o for o in bpy.data.objects if o.type=='LIGHT']:bpy.data.objects.remove(o)
    s.world.node_tree.nodes['Background'].inputs[0].default_value=(.62,.70,.76,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.16
    area((-2.2,-2.6,3.0),(0,0,.1),1.1,290,(1,.94,.85));area((2.6,-1.2,.6),(0,0,.1),2.4,30,(.84,.92,1));area((1.6,2.6,2.2),(0,0,.2),1.0,260,(1,.92,.80));s.view_settings.exposure=.12
def save(s,n):s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.filepath=out+'/'+n+'.png';bpy.ops.render.render(write_still=True)
if 'shuttle' in want:
    s=reset();studio(s);white(s);o=shuttle();o.rotation_euler=(math.radians(VIEW[0]),math.radians(VIEW[1]),VIEW[2]);m=o.rotation_euler.to_matrix()@Vector((0,0,.21));cam((m.x,-3.4,m.z),m,VIEW[3],900,900);save(s,'shuttle'+SUF)
if 'pair' in want:
    s=reset();studio(s);white(s);red=mat('red',(.50,.025,.02),.5);ends=[]
    for sx,band in ((-1,(.02,.20,.13)),(1,(.50,.035,.025))):
        b=shuttle(band);b.location=(sx*.34,0,0);b.rotation_euler=(math.radians(20),math.radians(sx*22),.2*sx);M=b.rotation_euler.to_matrix();at=lambda x,y,z:tuple(M@Vector((x,y,z))+b.location)
        # 红绳绕在球托上面那一截
        for z in (.022,.046):tube('k',[at(.121*math.cos(x),.121*math.sin(x),z) for x in [2*math.pi*i/48 for i in range(48)]],.011,red,True)
        ends.append([at(-sx*.10,-.07,.03),at(-sx*.16,-.12,.0)])
    K=(0,-.20,-.06);tube('k3',[*ends[0],K,*reversed(ends[1])],.011,red,kind='N')
    for sx in (-1,1):
        tube('bow',[K,(sx*.05,-.23,.03),(sx*.135,-.23,.035),(sx*.14,-.22,-.065),(sx*.06,-.22,-.085),K],.011,red,kind='N')
        tube('tail',[K,(sx*.025,-.22,-.14),(sx*.055,-.21,-.23),(sx*.04,-.22,-.32)],.011,red,kind='N')
    tube('knot',[(-.016,-.215,-.06),(.016,-.215,-.06)],.022,red)
    cam((0,-3.6,.50),(0,0,.16),62,1100,900);save(s,'pair')
if 'hole' in want:
    s=reset();studio(s);white(s);r=racket(.20);r.rotation_euler=(0,math.radians(33),math.radians(-20));r.location=(.28,0,.34)
    b=shuttle();b.location=(.18,-.42,.44);b.rotation_euler=(math.radians(64),math.radians(-16),.3);b.scale=(.44,)*3
    cam((0,-4.6,.35),(-.10,0,-.18),58,900,960);save(s,'hole')
if 'duel' in want:
    s=reset();studio(s)
    for sx,f,g in ((-1,(.05,.24,.17),(.90,.72,.36)),(1,(.50,.07,.05),(.12,.12,.13))):
        r=racket(0,f,g);r.rotation_euler=(0,math.radians(sx*36),math.radians(sx*-8));r.location=(sx*.66,sx*.06,.62)
    cam((0,-6.2,.1),(0,0,-.02),62,1000,940);save(s,'duel')
if 'court' in want:
    s=reset();s.cycles.samples=220;s.render.film_transparent=False
    bg=s.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.010,.022,.026,1);bg.inputs[1].default_value=.5
    fl=mat('floor',(.012,.115,.078),.26,coat=.25);nt=fl.node_tree;no=nt.nodes.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=5;rp=nt.nodes.new('ShaderNodeMapRange');rp.inputs[3].default_value=.18;rp.inputs[4].default_value=.40;nt.links.new(no.outputs[0],rp.inputs[0]);nt.links.new(rp.outputs[0],nt.nodes['Principled BSDF'].inputs['Roughness'])
    mesh('fl',[(-14,-12,0),(14,-12,0),(14,22,0),(-14,22,0)],[(0,1,2,3)],fl,False)
    ln=mat('line',(.86,.86,.78),.5);W,L=6.1,13.4
    def bar(x0,y0,x1,y1):mesh('l',[(x0,y0,.003),(x1,y0,.003),(x1,y1,.003),(x0,y1,.003)],[(0,1,2,3)],ln,False)
    t=.045
    for x in (-3.05,-2.59,2.59,3.05):bar(x-t/2,-6.7,x+t/2,6.7)
    for y in (-6.7,-5.94,-1.98,1.98,5.94,6.7):bar(-3.05,y-t/2,3.05,y+t/2)
    bar(-t/2,-6.7,t/2,-1.98);bar(-t/2,1.98,t/2,6.7)
    pole=mat('pole',(.10,.11,.11),.3,.8);tape=mat('tape',(.92,.91,.85),.6);nm=mat('net',(.05,.045,.04),.8)
    for x in (-3.05,3.05):tube('p',[(x,0,0),(x,0,1.56)],.03,pole)
    sag=lambda x:1.524+.026*(x/3.05)**2
    v=[];f=[]
    for i in range(41):x=-3.05+6.1*i/40;v+=[(x,-.008,sag(x)),(x,-.008,sag(x)-.075)]
    for i in range(40):f.append((2*i,2*i+2,2*i+3,2*i+1))
    mesh('tp',v,f,tape)
    for i in range(0,162):x=-3.05+6.1*i/161;tube('n',[(x,0,.78),(x,0,sag(x)-.07)],.0022,nm,res=0)
    for j in range(20):tube('n',[(-3.05+6.1*i/20,0,.78+(sag(-3.05+6.1*i/20)-.85)*j/19) for i in range(21)],.0022,nm,res=0)
    lamp=mat('lamp',(1,.80,.52),emit=26);beam=mat('beam',(.05,.06,.06),.6,.5)
    for y in (-3.5,1.5,6.5,11.5,16.5):
        for x in (-3.9,3.9):
            mesh('lp',[(x-.16,y-.8,6.6),(x+.16,y-.8,6.6),(x+.16,y+.8,6.6),(x-.16,y+.8,6.6)],[(3,2,1,0)],lamp,False);area((x,y,6.55),(x*.72,y,0),.8,260,(1,.82,.58))
    for y in range(-4,20,3):tube('bm',[(-9,y,7.2),(-4.5,y,8.1),(0,y,8.45),(4.5,y,8.1),(9,y,7.2)],.06,beam);tube('bm2',[(-9,y,6.9),(-4.5,y,7.7),(0,y,8.0),(4.5,y,7.7),(9,y,6.9)],.03,beam)
    wall=mat('wall',(.018,.040,.040),.8);mesh('w',[(-14,20,0),(14,20,0),(14,20,12),(-14,20,12)],[(0,1,2,3)],wall,False)
    for x in (-9,9):mesh('w',[(x,-12,0),(x,20,0),(x,20,9),(x,-12,9)],[(0,1,2,3)],wall,False)
    vo=bpy.data.materials.new('fog');vo.use_nodes=True;vn=vo.node_tree;vn.nodes.clear();o=vn.nodes.new('ShaderNodeOutputMaterial');vs=vn.nodes.new('ShaderNodeVolumeScatter');vs.inputs['Density'].default_value=.020;vs.inputs['Color'].default_value=(.82,.95,.90,1);vs.inputs['Anisotropy'].default_value=.45;vn.links.new(vs.outputs[0],o.inputs['Volume'])
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,4,4.4));c=bpy.context.object;c.scale=(17.8,31,8.9);c.data.materials.append(vo)
    cam((0,-10.6,1.75),(0,2.4,3.15),24,900,1700);save(s,'court')
