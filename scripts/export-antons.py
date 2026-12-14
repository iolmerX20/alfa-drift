"""blender -b AntonsCar-v2.blend -P scripts/export-antons.py
Run node scripts/pack-cars.cjs afterwards. Game coordinates are Y,Z,X.
"""
import array, json, struct
from pathlib import Path
import bpy

parts = {}
# Retain the moulded edges, collapse intermediate bevel rings.
for obj in bpy.context.scene.objects:
    for mod in obj.modifiers:
        if mod.type == 'BEVEL':
            mod.segments = 1
graph = bpy.context.evaluated_depsgraph_get()
for obj in bpy.context.scene.objects:
    if obj.type != 'MESH' or obj.dimensions.x > 100 or obj.name.startswith(('Push','Steering','Fresnel')):
        continue
    parent = 'body'
    if obj.parent:
        if obj.name.startswith('Rim lip') and obj.active_material.name != 'Alloy':
            continue
        if obj.parent.name.startswith('Rear'):
            continue  # The rear axle uses the same hubs.
        parent = 'wheel_f' + obj.parent.name[-1].lower()
    elif obj.location.x > 8 and obj.location.z > 4 or (
            obj.name.startswith('Slope') and min(v.co.x for v in obj.data.vertices)>7 and
            max(v.co.z for v in obj.data.vertices)>4):
        parent = 'wing'
    material = obj.active_material.name
    if obj.name.startswith('Tyre'):
        material = 'Tires'
    ob = obj.evaluated_get(graph)
    mesh = ob.to_mesh()
    mesh.calc_loop_triangles()
    normal_matrix = ob.matrix_world.to_3x3().inverted().transposed()
    vertices, indices, lookup = parts.setdefault((material,parent), (array.array('h'), array.array('H'), {}))
    for tri in mesh.loop_triangles:
        for i in tri.loops:
            x,y,z = ob.matrix_world @ mesh.vertices[mesh.loops[i].vertex_index].co
            nx,ny,nz = (normal_matrix @ mesh.corner_normals[i].vector).normalized()
            vertex = tuple(round(v*2200) for v in (y,z,x)) + tuple(round(v*32767) for v in (ny,nz,nx))
            if vertex not in lookup:
                lookup[vertex] = len(lookup)
                vertices.extend(vertex)
            indices.append(lookup[vertex])
    ob.to_mesh_clear()
# Keep the first occurrence, including original winding and hard-edge normals.
ids = parts[('Rubber','body')][1]
seen = set()
clean = array.array('H')
for offset in range(0,len(ids),3):
    face = tuple(ids[offset:offset+3])
    key = min(face,face[1:]+face[:1],face[2:]+face[:2])
    if key not in seen:
        seen.add(key)
        clean.extend(face)
ids[:] = clean
header = json.dumps([[m,m,p,len(l),len(i)] for (m,p),(v,i,l) in parts.items()], separators=(',',':')).encode()
print(header)
with (Path(__file__).resolve().parents[1]/'public/antons.bin').open('wb') as out:
    out.write(struct.pack('<I',len(header))+header+bytes(len(header)%2))
    for vertices, indices, _ in parts.values():
        vertices.tofile(out)
        indices.tofile(out)
