"""Run with blender -b --factory-startup -P scripts/audit-fleet.py."""
from pathlib import Path
import bpy, json, numpy as np

base = Path(__file__).resolve().parents[1] / 'public'
for car in ('italia','concept','antons'):
    data = (base / (car+'.bin')).read_bytes()
    size = int.from_bytes(data[:4],'little')
    pos = 4+size+size%2
    triangles = repairs = zero = 0
    for name, mat, parent, count, length in json.loads(data[4:4+size]):
        buf = np.frombuffer(data,'<i2',count*6,pos).reshape(-1,6)
        pos += count*12
        indices = np.frombuffer(data,'<u2',length,pos).reshape(-1,3)
        pos += length*2
        assert indices.max()<count
        normals = np.linalg.norm(buf[:,3:]/32767.,axis=1)
        zero += int((normals<.99).sum())
        # Blender regards opposite winding as duplicate topology. Only accept
        # the two known pairs in the 458 interior with reversed normals.
        if car=='italia' and name=='interior_dark' and mat=='Interior_light':
            _,first,counts=np.unique(np.sort(indices,axis=1),axis=0,return_index=True,return_counts=True)
            assert (counts==2).sum()==2 and counts.max()==2
            for i in first[counts==2]:
                a,b=indices[(np.sort(indices,axis=1)==np.sort(indices[i])).all(axis=1)]
                assert any(np.array_equal(np.roll(a[::-1],j),b) for j in range(3))
            print('458 interior: 2 opposite-winding pairs retained')
            indices=indices[np.sort(first)]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata((buf[:,:3]/10000.).tolist(),[],indices.tolist())
        if mesh.validate():
            repairs += 1
            print(name, mat, parent, length//3-len(mesh.polygons))
        triangles += len(mesh.polygons)
        bpy.data.meshes.remove(mesh)
    assert pos==len(data) and repairs==zero==0
    print(car, triangles, 'triangles, meshes requiring repairs',repairs,'short normals',zero)
