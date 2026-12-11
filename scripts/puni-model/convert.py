"""将流火夜 CC BY 4.0 的谱尼 3MF 转成网页蒙皮模型。
用法：python scripts/puni-model/convert.py 普尼.3mf
依赖：numpy==2.5.5 trimesh==5.2.4 fast-simplification==0.2.0
原件需从 sources.json 里的作者页面下载；校验不符时停止，绝不抓取登录凭据。
"""
import sys, json, struct, hashlib, zipfile
from pathlib import Path
import xml.etree.ElementTree as ET
import numpy as np
import trimesh

source = Path(sys.argv[1])
raw = source.read_bytes()
assert hashlib.sha256(raw).hexdigest() == '79166c84abb428c20bae1cf37cb6bde6a3edc68af30e55eecd6198893aaec23a', '源模型校验不符'
z = zipfile.ZipFile(source)
ns = {'m': 'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'}
meshes = {}
for name in z.namelist():
    if not name.endswith('.model') or 'Objects' not in name:
        continue
    r = ET.fromstring(z.read(name))
    oid = r.find('.//m:object', ns).get('id')
    if oid not in ['1', '5', '13']:
        continue
    v = np.array([[float(e.get(k)) for k in ['x', 'y', 'z']] for e in r.findall('.//m:vertex', ns)])
    f = np.array([[int(e.get(k)) for k in ['v1', 'v2', 'v3']] for e in r.findall('.//m:triangle', ns)])
    # 打印坐标 Z 朝上；正面为 Y 正方向。只保留作者本体、圆环和一块封印牌，移除底座和支撑杆。
    v = v[:, [0, 2, 1]] * [-1, 1, 1] / 296
    mesh = trimesh.Trimesh(vertices=v, faces=f, process=True)
    if oid == '1':
        mesh = mesh.simplify_quadric_decimation(face_count=30000)
        mesh.vertices[:, 1] += 1
        # 打印用平底尾端收成悬浮尖端，不带平切的摆件接合面。
        tail = mesh.vertices[:, 1] < .72
        factor = np.clip(mesh.vertices[tail, 1] / .72, .025, 1)
        mesh.vertices[tail, 0] *= factor
        mesh.vertices[tail, 2] = .3 + (mesh.vertices[tail, 2] - .3) * factor
        # 参照用户的鎏金圣光图：沿用六触角原网格，向上舒展，减薄横截面。
        crown = (np.abs(mesh.vertices[:, 0]) < .16) & (mesh.vertices[:,1] > 1.3)
        mesh.vertices[crown,1] = 1.3+(mesh.vertices[crown,1]-1.3)*1.8
        wing = np.abs(mesh.vertices[:, 0]) > .16
        blend = np.clip((np.abs(mesh.vertices[wing, 0])-.16)/.65,0,1)
        mesh.vertices[wing, 1] += np.maximum(0,mesh.vertices[wing,1]-.98)*blend*.68
        mesh.vertices[wing, 2] = .14+(mesh.vertices[wing,2]-.14)*(.65+.35*(1-blend))
    meshes[oid] = mesh

binary = bytearray()
gltf = {'asset': {'version': '2.0', 'generator': '羽林大会谱尼适配', 'copyright': '流火夜 / Makeronline，CC BY 4.0；赛尔号角色权利归原权利人'},
        'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'Puni', 'children': []}],
        'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': [
            {'name': '圣灵金', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': .48, 'roughnessFactor': .29}},
            {'name': '圣光环', 'pbrMetallicRoughness': {'baseColorFactor': [.92, .68, .18, 1], 'metallicFactor': .5, 'roughnessFactor': .3}, 'emissiveFactor': [.15, .09, .01]}]}

def accessor(data, typ, component, target=None):
    global binary
    data = np.ascontiguousarray(data)
    while len(binary) % 4:
        binary += b'\0'
    start = len(binary)
    binary += data.tobytes()
    bv = {'buffer': 0, 'byteOffset': start, 'byteLength': data.nbytes}
    if target:
        bv['target'] = target
    vi = len(gltf['bufferViews']); gltf['bufferViews'].append(bv)
    acc = {'bufferView': vi, 'componentType': component, 'count': len(data), 'type': typ}
    if typ == 'VEC3' and component == 5126:
        acc['min'] = data.min(0).tolist(); acc['max'] = data.max(0).tolist()
    ai = len(gltf['accessors']); gltf['accessors'].append(acc)
    return ai

# 世界坐标中的关节；每个分枝平滑过渡到根，轻微摆动时保持连接完整。
joints = [('Root', [0, 1, 0]), ('Head', [0, 1.3, .35]), ('Tail', [0, .8, .3])]
for side in [-1, 1]:
    for i in range(3):
        joints.append((('L' if side < 0 else 'R') + 'Ribbon' + str(i), [side * .14, .98, .13]))
joint_nodes = []
for name, pos in joints:
    idx = len(gltf['nodes']); gltf['nodes'].append({'name': name, 'translation': pos}); joint_nodes.append(idx); gltf['nodes'][0]['children'].append(idx)
ibms = []
for _, pos in joints:
    mat = np.eye(4); mat[:3, 3] = -np.array(pos); ibms.append(mat.T.flatten())
gltf['skins'] = [{'name': '圣灵触角骨架', 'joints': joint_nodes, 'inverseBindMatrices': accessor(np.array(ibms, dtype='<f4'), 'MAT4', 5126)}]

for oid, mesh in meshes.items():
    v = np.array(mesh.vertices, dtype='<f4'); n = np.array(mesh.vertex_normals, dtype='<f4')
    attrs = {'POSITION': accessor(v, 'VEC3', 5126, 34962), 'NORMAL': accessor(n, 'VEC3', 5126, 34962)}
    node = {'name': 'Body' if oid == '1' else 'Seal' if oid == '13' else 'Halo' + oid, 'mesh': len(gltf['meshes'])}
    if oid == '1':
        x, y, depth = v.T; ax = np.abs(x)
        gold = np.array([.35, .22, .06]); pale = np.array([.87, .69, .34])
        gradient = np.clip((y - .25) / 1.6, 0, 1)
        colors = gold[None, :] * (1 - gradient[:, None]) + pale[None, :] * gradient[:, None]
        # 原模型面部凹面补色；保持雕刻的边缘与六条触角，不用新造型代替原网格。
        face = (ax < .105) & (y > 1.08) & (y < 1.48) & (depth > .385)
        colors[face] = [.68, .47, .19]
        rim = np.clip((.38-np.abs(n[:,2]))/.38,0,1)*.52
        colors = colors*(1-rim[:,None])+np.array([.98,.91,.69])[None,:]*rim[:,None]
        recessed = np.clip((np.abs(n[:,2])-.65)/.25,0,1)*.38
        colors *= (1-recessed[:,None])
        attrs['COLOR_0'] = accessor(np.column_stack([colors, np.ones(len(v))]).astype('<f4'), 'VEC4', 5126, 34962)
        ids = np.zeros((len(v), 4), dtype='uint8'); weights = np.zeros((len(v), 4), dtype='<f4'); weights[:, 0] = 1
        for i, (vx, vy, vz) in enumerate(v):
            a = abs(vx)
            if a > .15:
                angle = np.arctan2(vy - .98, a)
                branch = 0 if angle > .6 else 1 if angle > .01 else 2
                joint = 3 + (3 if vx > 0 else 0) + branch
                w = min(1., max(0., (a - .15) / .7)); w = w*w*(3-2*w)
            elif vy > 1.02:
                joint = 1; w = min(1., max(0., (vy-1.02)/.18)) * min(1., ( .2-a)/.08)
            elif vy < .8:
                joint = 2; w = min(1., (.8-vy)/.4)
            else:
                joint = 0; w = 0
            ids[i, 1] = joint; weights[i, 0] = 1-w; weights[i, 1] = w
        attrs['JOINTS_0'] = accessor(ids, 'VEC4', 5121, 34962)
        attrs['WEIGHTS_0'] = accessor(weights, 'VEC4', 5126, 34962)
        node['skin'] = 0
    indices = accessor(np.array(mesh.faces, dtype='<u2').flatten(), 'SCALAR', 5123, 34963)
    gltf['meshes'].append({'name': node['name'], 'primitives': [{'attributes': attrs, 'indices': indices, 'material': 0 if oid == '1' else 1}]})
    gltf['nodes'][0]['children'].append(len(gltf['nodes'])); gltf['nodes'].append(node)

gltf['buffers'] = [{'byteLength': len(binary)}]
js = json.dumps(gltf, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
js += b' ' * ((-len(js)) % 4); binary += b'\0' * ((-len(binary)) % 4)
out = struct.pack('<III', 0x46546c67, 2, 12+8+len(js)+8+len(binary)) + struct.pack('<II', len(js), 0x4e4f534a) + js + struct.pack('<II', len(binary), 0x004e4942) + binary
path = Path('public/lingchong/models/puni.glb'); path.write_bytes(out)
print(path, len(out), hashlib.sha256(out).hexdigest(), {k: len(v.faces) for k,v in meshes.items()})
