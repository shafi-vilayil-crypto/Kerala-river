import json,sys,numpy as np,os
def load(p):
    j=json.load(open(p)); d=os.path.dirname(p); B=[np.fromfile(os.path.join(d,b['uri']),dtype=np.uint8) for b in j['buffers']]
    T={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=np.dtype(T[a['componentType']]); n=N[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0) or t.itemsize*n; b=B[v.get('buffer',0)]
        if st==t.itemsize*n: return b[o:o+st*a['count']].copy().view(t).reshape(-1,n)
        return np.stack([b[o+k:o+k+st*a['count']-st+1:st] for k in range(t.itemsize*n)],1).copy().view(t).reshape(-1,n)
    out=[]
    def mat(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
        M=np.eye(4); x,y,z,w=n.get('rotation',[0,0,0,1]); M[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]; M[:3,:3]=M[:3,:3]*np.array(n.get('scale',[1,1,1])); M[:3,3]=n.get('translation',[0,0,0]); return M
    def walk(i,P):
        n=j['nodes'][i]; M=P@mat(n)
        if 'mesh' in n:
            for pr in j['meshes'][n['mesh']]['primitives']:
                A=pr['attributes']; p=acc(A['POSITION'])@M[:3,:3].T+M[:3,3]; nn=acc(A['NORMAL'])@np.linalg.inv(M[:3,:3]); nn=nn/np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
                m=j['materials'][pr['material']] if 'material' in pr else {}
                out.append(dict(node=n.get('name'),mat=m.get('name'),alpha=m.get('alphaMode'),pos=p.astype(np.float32),nor=nn.astype(np.float32),uv=acc(A['TEXCOORD_0']).astype(np.float32),idx=acc(pr['indices']).reshape(-1,3).astype(np.int64)))
        for c in n.get('children',[]): walk(c,M)
    for r in j['scenes'][j.get('scene',0)]['nodes']: walk(r,np.eye(4))
    return out
if __name__=='__main__':
    for p in sys.argv[1:]:
        for m in load(p): print(m['node'],m['mat'],m['alpha'],'v',len(m['pos']),'t',len(m['idx']),'min',m['pos'].min(0).round(2),'max',m['pos'].max(0).round(2))
