# 年度总结的长背景（docs/YEAR_REPORT.md）：在放 court.png 的目录里运行，写出 sky.png。全部用算式画，没有照片
import numpy as np,sys
from scipy.ndimage import zoom,gaussian_filter,gaussian_filter1d
from PIL import Image,ImageDraw,ImageFilter
W,H=900,10000;R=np.random.default_rng(20261231)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
rgb=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)/255
def noise(w,h,cx,cy,oct=5,p=.5):
    o=np.zeros((h,w),np.float32);a=1;t=0
    for i in range(oct):
        gx,gy=max(2,int(w/cx*2**i))+3,max(2,int(h/cy*2**i))+3;g=R.random((gy,gx)).astype(np.float32)
        z=zoom(g,(h/(gy-3)+1e-6,w/(gx-3)+1e-6),order=3 if i<4 else 1)[:h,:w];o+=a*z;t+=a;a*=p
    o/=t;return (o-o.min())/(o.max()-o.min())
# y 从底往上量；img 先按自下而上存，最后翻过来
Y=np.arange(H)[:,None].astype(np.float32);X=np.arange(W)[None,:].astype(np.float32)
stops=[(0,'#0a1517'),(1700,'#0b191c'),(2000,'#3a3626'),(2250,'#23403c'),(2700,'#16343a'),(3250,'#1d3440'),(3560,'#8a4a34'),(3720,'#b5653f'),(3900,'#8a4b48'),(4200,'#49384a'),(4600,'#2b303c'),(5050,'#1f2a33'),(5450,'#2f4b4f'),(5800,'#3b5a5b'),(6080,'#a8704f'),(6200,'#d0905f'),(6420,'#8f6c69'),(6800,'#3f5570'),(7250,'#1e3c60'),(7900,'#122a4a'),(8600,'#0b1a36'),(10000,'#070f22')]
ys=[a for a,_ in stops];im=np.stack([np.interp(np.arange(H),ys,[rgb(c)[k] for _,c in stops]) for k in range(3)],1);im=gaussian_filter1d(im,45,axis=0)
img=np.repeat(im[:,None,:],W,1).astype(np.float32)
def over(y0,y1,col,a):  # col 可以是一个颜色，也可以是整块
    a=a[...,None];img[y0:y1]=img[y0:y1]*(1-a)+col*a
def glow(cx,cy,r,col,k):
    y0,y1=int(max(0,cy-r*2)),int(min(H,cy+r*2));d=np.hypot(X-cx,Y[y0:y1]-cy);img[y0:y1]+=np.exp(-(d/r)**2*3)[...,None]*rgb(col)*k
# 星空
def stars(y0,y1,n,lo,hi,dens=None):
    lay=np.zeros((y1-y0,W),np.float32);xs=R.integers(2,W-2,n);yy=R.integers(0,y1-y0,n)
    if dens is not None:k=R.random(n)<dens[yy,xs];xs,yy=xs[k],yy[k]
    b=lo+(hi-lo)*R.random(len(xs))**4;np.maximum.at(lay,(yy,xs),b);return lay
def addstars(y0,lay,s,k,col=(1,.96,.88)):img[y0:y0+lay.shape[0]]+=(gaussian_filter(lay,s)*k)[...,None]*np.array(col)
fade=ss(6700,8100,Y[6600:H])
d=np.repeat(fade,W,1);addstars(6600,stars(6600,H,5200,.25,1,d),.55,2.4);addstars(6600,stars(6600,H,300,.5,1,d),1.0,7);addstars(6600,stars(6600,H,70,.7,1,d),2.2,30,(1,.88,.68));addstars(6600,stars(6600,H,40,.6,1,d),4.5,80,(.55,.75,1))
# 银河
y0=7900;h=H-y0;yy=np.arange(h)[:,None];c=560-(yy-650)*.34+60*np.sin(yy/300);n=noise(W,h,300,300,6,.58);dist=(X-c)/(190+70*n);band=np.exp(-dist**2)*ss(0,500,yy)
dust=ss(.50,.72,noise(W,h,150,260,6,.6))*np.exp(-((X-c-20)/95)**2)
neb=band*(.35+.9*n)*(1-.62*dust);img[y0:]+=neb[...,None]*np.array([.20,.24,.36])+(neb**2)[...,None]*np.array([.20,.13,.08])
addstars(y0,stars(y0,H,26000,.1,.8,np.clip(band*(1-.7*dust),0,1)),.5,1.5)
# 云：密度大的地方从上面受光
def clouds(y0,y1,cx,cy,thr,soft,light,shade,alpha,env,oct=6,rim=.22,sh=26):
    h=y1-y0;n=noise(W,h,cx,cy,oct,.52);e=env(np.arange(h)[:,None]/h);den=ss(thr,thr+soft,n*.62+e*.5)*ss(0,.16,np.arange(h)[:,None]/h)*(1-ss(.84,1,np.arange(h)[:,None]/h))
    up=np.roll(n,-sh,0);lit=np.clip((n-up)*3.4+.42,0,1);lit=gaussian_filter(lit,2)
    col=rgb(shade)*(1-lit[...,None])+rgb(light)*lit[...,None];col=col+(ss(.2,.9,den)*(1-ss(.5,1,den)))[...,None]*rgb(light)*rim
    over(y0,y1,col,np.clip(den*alpha,0,1))
bump=lambda a,b,c,d:(lambda t:ss(a,b,t)*(1-ss(c,d,t)))
# 山脊
def ridge(base,amp,seed,rough,tilt=0,pts=None):
    x=np.arange(W);g=np.zeros(W);a=1;r=np.random.default_rng(seed)
    for i in range(9):
        k=3+int(rough*2**i);v=r.random(k+4);q=np.interp(np.linspace(0,k,W),np.arange(k+4),v);g+=a*(1-np.abs(2*q-1)) if i<4 else a*q;a*=.5
    g=(g-g.min())/(g.max()-g.min());g=base+amp*g+tilt*(x/W-.5)
    if pts is not None:g=base+(g-base)*.45+np.interp(x,*zip(*pts))
    return g
def mount(top,bottom,light,shade,mist,mh,seed,tex=.5):
    y0,y1=int(bottom),int(top.max())+4;h=y1-y0;yy=np.arange(y0,y1)[:,None];a=np.clip(top[None,:]-yy+.5,0,1)
    n=noise(W,h,120,200,6,.6);depth=np.clip(top[None,:]-yy,0,None)
    # 山脊往下散开：越往下，取的坡度离峰顶越偏，再混进岩石本身的起伏，就不会一条条竖着
    warp=noise(W,h,210,230,4,.55)-.5;sl=gaussian_filter1d(np.gradient(top),9);px=np.clip(X+warp*depth*2.6+(noise(W,h,60,70,3)-.5)*40,0,W-1).astype(int);slope=sl[px]
    rock=noise(W,h,170,150,6,.56);gx=gaussian_filter(np.gradient(rock,axis=1),2)*150+gaussian_filter(np.gradient(rock,axis=0),2)*60
    side=ss(-.9,.9,-slope*1.15*np.exp(-depth/520)+gx*.95);lit=side*(.35+.65*np.exp(-depth/420))
    col=rgb(shade)*(1-lit[...,None])+rgb(light)*lit[...,None];m=1-ss(0,mh,yy-y0);m=np.clip(m+(n-.5)*.35*m,0,1)[...,None];col=col*(1-m)+rgb(mist)*m
    over(y0,y1,col,a*(1-ss(.75,1,m[...,0])*.85))
# 城里：楼群三层
def city(base,lo,hi,col,win,seed,lamp,w0,w1,top):
    r=np.random.default_rng(seed);x=-20
    while x<W:
        w=r.integers(w0,w1);h=int(r.integers(lo,hi));y1=base+h;c=rgb(col)*(.9+.2*r.random());xa,xb=max(0,x),min(W,x+w)
        if xb>xa:
            g=np.linspace(1.35,.85,y1-(base-300))[:,None,None];img[base-300:y1,xa:xb]=c*g
            img[y1-3:y1,xa:xb]=c*2.1
            if r.random()<.35:img[y1:y1+r.integers(30,80),min(W-2,max(0,x+w//2)):min(W,x+w//2+3)]=c*1.2
            s=r.integers(13,18);ww=int(s*.48);hh=int(s*.72)
            for wy in range(base-260,y1-16,int(s*1.9)):
                for wx in range(x+9,x+w-ww-5,int(s*1.15)):
                    if 0<=wx<W-ww:
                        q=r.random();k=lamp*(.45+.75*r.random()) if q<win else 0
                        img[wy:wy+hh,wx:wx+ww]=img[wy:wy+hh,wx:wx+ww]*.72+(rgb('#ffc477')*k if k else rgb('#31565a')*.16)
        x+=w+r.integers(-4,16)
glow(450,1990,620,'#d9903f',.16)
city(1900,420,760,'#22403f',.10,3,.45,70,130,0);over(1700,2500,rgb('#3c4a3e'),(1-ss(1750,2450,Y[1700:2500]))*.35*np.ones((800,W)))
city(1800,260,560,'#16302f',.14,8,.75,90,170,0)
city(1720,90,330,'#0d1e1f',.16,11,1,110,210,0)
# 远山和晚霞
for i,(b,a,s,rg,li,sh,mi,mh) in enumerate([(3060,420,21,2.2,'#9c5a4a','#5d4350','#9a5842',330),(2960,330,5,2.6,'#6b4a50','#38384a','#6b4a4c',300),(2850,260,9,3.1,'#39444f','#1f2f3a','#2a3f48',260)]):mount(ridge(b+120,a,s,rg),b-120,li,sh,mi,mh,s)
glow(600,3640,420,'#ffb26a',.34);glow(600,3640,80,'#ffe0ac',.55)
clouds(3350,4150,520,120,.60,.25,'#f2a873','#7d4a50',.72,bump(0,.35,.6,1),rim=.3,sh=12)
# 雨云
clouds(4050,5250,430,330,.50,.22,'#8b8f9c','#20252f',.97,bump(0,.28,.72,1),rim=.10,sh=34)
clouds(4250,5000,260,200,.62,.2,'#a9a7ab','#2b303b',.75,bump(0,.35,.65,1),rim=.12,sh=22)
glow(640,4700,300,'#b9c4e6',.12)
# 两座对峙的山
mount(ridge(5230,420,31,2.4),5060,'#6f8c8a','#37545a','#557071',420,31)
mount(ridge(5120,300,41,4,pts=[(0,920),(150,980),(300,640),(430,240),(520,90),(900,0)]),4990,'#7f9a90','#1d3638','#3f5c5e',380,41)
mount(ridge(5120,300,43,4,pts=[(0,0),(400,60),(520,230),(640,600),(760,1010),(900,900)]),4990,'#8b8a78','#1b2f34','#3f5c5e',380,43)
# 云海
glow(330,6210,520,'#ffce8e',.32);glow(330,6215,95,'#fff0cf',.75)
clouds(5750,6330,600,150,.44,.22,'#ffd9ab','#8a6a68',.92,bump(0,.3,.70,1),rim=.18,sh=16)
mount(ridge(5950,330,55,3,pts=[(0,0),(520,40),(700,250),(790,330),(900,210)]),5820,'#e0a57c','#4a4c5c','#b98568',240,55)
clouds(5600,6130,420,130,.40,.22,'#ffe2ba','#7c6468',.95,bump(0,.35,.72,1),rim=.16,sh=14)
clouds(6350,7150,700,90,.66,.25,'#d6b9a8','#5d6f88',.45,bump(.05,.4,.5,1),rim=.2,sh=8)
# 球场
ct=np.asarray(Image.open('court.png').convert('RGB')).astype(np.float32)/255;ct=ct[::-1]
g=ct.mean(-1,keepdims=True);ct=np.clip(ct+(ct-g)*.35,0,1);ct=ct**1.28*1.12;ct=ct*(np.array([.80,.98,.98])*(1-g)+np.array([1.05,1,.88])*g)
m=1-ss(1200,1540,Y[:1700]);img[:1560]=rgb('#081314');img[:1700]=img[:1700]*(1-m[...,None])+ct*m[...,None]
# 球馆屋顶：弧形剪影，上面一线灯光
x=np.arange(W);roof=1600+90*np.cos((x-450)/450*1.25);yy=Y[1380:1760];a=np.clip(roof[None,:]-yy,0,1);over(1380,1760,rgb('#081314'),a*ss(1380,1500,yy));e=np.exp(-((yy-roof[None,:])/3)**2);img[1380:1760]+=e[...,None]*rgb('#ffc477')*.55+np.exp(-np.clip(yy-roof[None,:],0,None)/26)[...,None]*(yy>roof[None,:])[...,None]*rgb('#ffb15e')*.10
img+=(R.normal(0,1,(H,W,1))*.011).astype(np.float32)
out=Image.fromarray((np.clip(img[::-1],0,1)*255).astype(np.uint8));out.save('sky.png')
t=out.resize((360,4000),Image.LANCZOS);c=Image.new('RGB',(360*5+40,800),'#fff')
for i in range(5):c.paste(t.crop((0,4000-800*(i+1),360,4000-800*i)),(i*370,0))
c.save('skysheet.png')
