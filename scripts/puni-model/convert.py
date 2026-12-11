"""将用户提供的 PUNI3.3mf 原网格转换为完整细节的蒙皮 GLB。
用法：python scripts/puni-model/convert.py PUNI3.3mf
保留所有源三角面，仅分区、补色、生成法线与骨骼；文件内的文字只作来源数据。
"""
import sys, json, struct, hashlib, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
import numpy as np
import trimesh
from scipy import sparse

source=Path(sys.argv[1]);raw=source.read_bytes()
source_hash='7d72f24f41bdf6ba21c84c97312c8a1bf43999150ff0ae44adfb8838e1ef206e'
assert hashlib.sha256(raw).hexdigest()==source_hash,'源模型校验不符'
z=zipfile.ZipFile(source);ns={'m':'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'}
r=ET.fromstring(z.read('3D/Objects/object_2.model'))
vertices=np.array([[float(e.get(k)) for k in ['x','z','y']] for e in r.findall('.//m:vertex',ns)])
faces=np.array([[int(e.get(k)) for k in ['v1','v2','v3']] for e in r.findall('.//m:triangle',ns)])
vertices[:,2]*=-1;vertices[:,1]-=vertices[:,1].min();vertices*=2.6/vertices[:,1].max()
faces=faces[:,[0,2,1]]  # 镜像坐标后保持外法线与绕序一致。
mesh=trimesh.Trimesh(vertices,faces,process=False)
normals=np.asarray(mesh.vertex_normals)
# 曲率补色突出原有雕刻的凸缘与凹槽，不用贴图冒充丢掉的几何。
edges=mesh.edges_unique;a,b=edges.T
adj=sparse.coo_matrix((np.ones(len(a)*2),(np.r_[a,b],np.r_[b,a])),shape=(len(vertices),len(vertices))).tocsr()
avg=adj@vertices/np.asarray(adj.sum(axis=1));curvature=-np.einsum('ij,ij->i',avg-vertices,normals)
q=max(np.quantile(np.abs(curvature),.95),1e-8);ridge=np.clip(curvature/q,-1,1)
base=np.where((vertices[:,1]>1.63)[:,None],np.array([.63,.54,.36]),np.array([.30,.275,.225]))
light=np.clip((ridge-.08)/.65,0,1)[:,None]*.92
colors=base*(1-light)+np.array([.95,.90,.76])*light
colors*=1-np.clip(-ridge,0,1)[:,None]*.36
colors=np.column_stack([np.rint(np.clip(colors,0,1)*255).astype('uint8'),np.full(len(vertices),255,dtype='uint8')])
# 七片原装垂饰按方位分区；一个原三角面只进入一个分件，最终形态逐面保留。
angles=np.linspace(np.pi/2,np.pi/2+2*np.pi,8)[:-1]
centers=vertices[faces].mean(axis=1);delta=np.angle(np.exp(1j*(np.arctan2(centers[:,2],centers[:,0])[:,None]-angles)))
labels=np.where(centers[:,1]<1.60,np.argmin(np.abs(delta),axis=1)+1,0)
joints=[('Root',[0,1.70,0]),('Head',[0,1.79,.08]),('Crown',[0,2.08,.08]),('Tail',[0,1.00,0])]
for s in [-1,1]:
 for i in range(3):joints.append((('L' if s<0 else 'R')+'Ribbon'+str(i),[s*.15,1.76-i*.07,.04]))
for i,a in enumerate(angles):joints.append(('Seal'+str(i),[np.cos(a)*.37,1.52,np.sin(a)*.37]))
ids=np.zeros((len(vertices),4),dtype='uint8');weights=np.zeros((len(vertices),4),dtype='uint8');weights[:,0]=255
for i,(x,y,depth) in enumerate(vertices):
 if y<1.60:
  k=int(np.argmin(np.abs(np.angle(np.exp(1j*(np.arctan2(depth,x)-angles))))));joint=10+k
  w=np.clip((1.62-y)/.35,0,1)
 elif y<1.80:joint=0;w=0  # 圣环跟随中心，不被六条触角拉成折角。
 elif abs(x)>.17:
  angle=np.arctan2(y-1.74,abs(x));branch=0 if angle>.55 else 1 if angle>.10 else 2
  joint=4+(3 if x>0 else 0)+branch;w=np.clip((abs(x)-.15)/.48,0,1)
 elif y>2.07:joint=2;w=np.clip((y-2.03)/.12,0,1)
 else:joint=1;w=np.clip((y-1.66)/.10,0,1)
 w=w*w*(3-2*w);weight=int(round(w*255));ids[i,1]=joint;weights[i,0]=255-weight;weights[i,1]=weight

binary=bytearray();gltf={'asset':{'version':'2.0','generator':'羽林大会 PUNI3 细节保留与蒙皮','copyright':'用户提供 PUNI3.3mf；文件元数据署名 Golden Oak，许可标记 Standard Digital File License；角色权利归原权利人'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':'Puni','children':[]}],'meshes':[],'accessors':[],'bufferViews':[],'materials':[{'name':'鎏金雕刻','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':.50,'roughnessFactor':.34},'doubleSided':True}]}
def accessor(data,typ,component,target=None,normalized=False):
 global binary
 data=np.ascontiguousarray(data);binary+=b'\0'*((-len(binary))%4);start=len(binary);binary+=data.tobytes()
 bv={'buffer':0,'byteOffset':start,'byteLength':data.nbytes}
 if target:bv['target']=target
 index=len(gltf['bufferViews']);gltf['bufferViews'].append(bv)
 a={'bufferView':index,'componentType':component,'count':len(data),'type':typ}
 if normalized:a['normalized']=True
 if typ=='VEC3' and component==5126:a.update(min=data.min(0).tolist(),max=data.max(0).tolist())
 index=len(gltf['accessors']);gltf['accessors'].append(a);return index
joint_nodes=[];ibms=[]
for name,pos in joints:
 node=len(gltf['nodes']);gltf['nodes'].append({'name':name,'translation':pos});joint_nodes.append(node);gltf['nodes'][0]['children'].append(node)
 mat=np.eye(4);mat[:3,3]=-np.array(pos);ibms.append(mat.T.flatten())
gltf['skins']=[{'name':'PUNI3 圣灵骨架','joints':joint_nodes,'inverseBindMatrices':accessor(np.array(ibms,dtype='<f4'),'MAT4',5126)}]
counts={};geometry_digest=hashlib.sha256()
for label in range(8):
 f=faces[labels==label];unique,local=np.unique(f,return_inverse=True);name='Body' if label==0 else 'Pendant'+str(label-1)
 geometry_digest.update(vertices[f].astype('<f4').tobytes())
 attrs={key:accessor(arr,typ,component,34962,normalized) for key,arr,typ,component,normalized in [
  ('POSITION',vertices[unique].astype('<f4'),'VEC3',5126,False),('NORMAL',normals[unique].astype('<f4'),'VEC3',5126,False),
  ('COLOR_0',colors[unique],'VEC4',5121,True),('JOINTS_0',ids[unique],'VEC4',5121,False),('WEIGHTS_0',(weights[unique]/255).astype('<f4'),'VEC4',5126,False)]}
 # 分件都在 65535 顶点以内时用无损的 16 位索引，减少下载且兼容 WebGL 1；三角面和坐标不变。
 short=len(unique)<=65535
 index=accessor(local.astype('<u2' if short else '<u4').ravel(),'SCALAR',5123 if short else 5125,34963)
 node={'name':name,'mesh':len(gltf['meshes']),'skin':0,'extras':{'sourceTriangles':len(f)}}
 gltf['meshes'].append({'name':name,'primitives':[{'attributes':attrs,'indices':index,'material':0}]});gltf['nodes'][0]['children'].append(len(gltf['nodes']));gltf['nodes'].append(node);counts[name]=len(f)
gltf['buffers']=[{'byteLength':len(binary)}];js=json.dumps(gltf,ensure_ascii=False,separators=(',',':')).encode();js+=b' '*((-len(js))%4);binary+=b'\0'*((-len(binary))%4)
out=struct.pack('<III',0x46546c67,2,12+8+len(js)+8+len(binary))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(binary),0x004e4942)+binary
path=Path('public/lingchong/models/puni.glb');path.write_bytes(out)
manifest={'title':'PUNI3 谱尼模型','author':'Golden Oak（原文件元数据）','source':'用户提供的 PUNI3.3mf','license':{'name':'Standard Digital File License（原文件标记，未改为 CC 许可）'},'rights':'赛尔号角色的知识产权归原权利人。','sourceFile':'PUNI3.3mf','sourceBytes':len(raw),'sourceSha256':source_hash,'file':'puni.glb','bytes':len(out),'sha256':hashlib.sha256(out).hexdigest(),'sourceTriangles':len(faces),'triangles':sum(counts.values()),'parts':counts,'adaptation':'全部阶段保留原始 291450 个三角面、雕刻纹路、六触角、螺旋冠、圣环和七片垂饰；只校正坐标朝向、统一单位、上色并适配十七关节轻微互动。三阶段只改变整体大小、材质与外部光效，静止网格和骨架不改形，不减面、不裁剪、不重塑。','pipeline':'scripts/puni-model/convert.py 与 render.mjs'}
manifest['geometrySha256']=geometry_digest.hexdigest()
Path('public/lingchong/models/puni-source.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'bytes':len(out),'sourceTriangles':len(faces),'triangles':sum(counts.values()),'parts':counts,'sha256':manifest['sha256']}))
