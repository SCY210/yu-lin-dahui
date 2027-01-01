"""把渲染好的图裁成网页用的文件，并裁出只含用到的字的字体（docs/YEAR_REPORT.md）。
用法：python scripts/year-report/assets.py <props.py 和 sky.py 输出的目录> <NotoSerifSC-VF.ttf>
字体：Noto Serif SC，SIL Open Font License 1.1；改名 Yulin Year。woff2 的压缩借 Node 自带的 brotli。"""
import io,os,subprocess,sys,types,re
from PIL import Image,ImageEnhance,ImageFilter
src,font=sys.argv[1:3];out='public/year/'
def keep(name,size,q=84):
    im=Image.open(f'{src}/{name}.png').convert('RGBA');im=im.crop(im.getbbox());im.thumbnail((size,size),Image.LANCZOS);im.save(out+name+'.webp',quality=q,method=6)
for n,s in (('shuttle',560),('pair',560),('hole',520),('duel',400)):keep(n,s)
sky=Image.open(f'{src}/sky.png').convert('RGB')
# 宗主说风格别太夸张：降饱和、降反差，再轻轻糊一点，只当陪衬
sky=ImageEnhance.Contrast(ImageEnhance.Color(sky).enhance(.62)).enhance(.80).filter(ImageFilter.GaussianBlur(1.6))
for i in range(4):sky.crop((0,10000-2500*(i+1),900,10000-2500*i)).save(f'{out}sky{i+1}.webp',quality=76,method=6)
card=sky.crop((0,10000-6560,900,10000-6180));sh=Image.open(f'{src}/shuttle.png').convert('RGBA');sh=sh.crop(sh.getbbox());sh.thumbnail((206,206),Image.LANCZOS);card.paste(sh,(655,87),sh);card.save(out+'card.webp',quality=78,method=6)
fake=types.ModuleType('brotli');fake.MODE_FONT=2;fake.MODE_GENERIC=0;fake.MODE_TEXT=1;fake.error=Exception
fake.compress=lambda data,mode=2,**k:subprocess.run(['node','-e',"const z=require('zlib'),c=z.constants,b=[];process.stdin.on('data',d=>b.push(d)).on('end',()=>process.stdout.write(z.brotliCompressSync(Buffer.concat(b),{params:{[c.BROTLI_PARAM_MODE]:c.BROTLI_MODE_FONT,[c.BROTLI_PARAM_QUALITY]:11}})))"],input=data,capture_output=True,check=True).stdout
sys.modules['brotli']=fake
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
text=''.join(sorted(set(''.join(open(p,encoding='utf-8').read() for p in ('app/year-report.tsx','app/year-report-text.ts','app/year-report-poster.ts','lib/domain/year-report.ts')))))
chars=''.join(c for c in text if '\u4e00'<=c<='\u9fff')+'0123456789.:,，。、：→%+- '
t=instancer.instantiateVariableFont(TTFont(font),{'wght':900})
o=subset.Options();o.flavor='woff2';o.layout_features=['kern','lnum'];o.name_IDs=[0,13,14];o.hinting=False;o.notdef_outline=True
s=subset.Subsetter(o);s.populate(text=chars);s.subset(t)
for i,v in ((1,'Yulin Year'),(2,'Regular'),(4,'Yulin Year'),(6,'YulinYear-Regular')):t['name'].setName(v,i,3,1,0x409)
t.flavor='woff2';t.save(out+'year.woff2')
print(len(chars),'字');[print(f,os.path.getsize(out+f)//1024,'KB') for f in sorted(os.listdir(out))]
