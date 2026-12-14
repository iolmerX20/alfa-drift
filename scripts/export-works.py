"""blender -b Garage-Priora.blend --python-exit-code 1 -P scripts/export-works.py
Export the workshop only. Keep the vehicle instance and Cycles setup private.
The reflective deck, wear and lighting are recreated in the renderer.
"""
import bpy, gzip, tempfile
from pathlib import Path
from collections import defaultdict


scene=bpy.context.scene
graph=bpy.context.evaluated_depsgraph_get()
bins=defaultdict(lambda:([],[]))
palette={
 'Concrete':('96938b',0,.78),'Carbon':('131619',.12,.58),
 'Gunmetal':('313941',.45,.44),'Satin':('8a9196',.72,.34),
 'Graphite':('383d40',.35,.49),'Tin':('a5a39d',.64,.34),
 'Rubber':('23262a',.02,.68),'Soft grip':('181920',0,.56),
 'Forged chrome':('c3c6c9',.8,.24),'Oxide':('9f241b',.26,.38),
 'Ink':('282828',0,.69),'Chalk':('dedbd3',0,.59),
 'Warning':('e49e3c',0,.53),'Lacquer':('bc281a',.22,.47)}
for ob in list(scene.objects):
 if ob.type not in ('MESH','FONT','CURVE') or ob.hide_render: continue
 if ob.name.startswith('Ground_'): continue
 assert not any(c.name[:2].isdigit() for c in ob.users_collection),ob.name
 mat=ob.active_material
 if not mat: continue
 if ob.type=='FONT': ob.data.resolution_u=3;ob.data.bevel_depth=0;ob.data.extrude=0
 if ob.type=='CURVE': ob.data.resolution_u=6;ob.data.bevel_resolution=1
 for mod in ob.modifiers:
  if mod.type=='BEVEL':mod.show_viewport=False
bpy.context.view_layer.update()
for ob in list(scene.objects):
 if ob.type not in ('MESH','FONT','CURVE') or ob.hide_render or ob.name.startswith('Ground_'): continue
 mat=ob.active_material
 if not mat: continue
 key=('Canopy' if ob.name.startswith('Canopy_') else 'Works',mat.name)
 verts,faces=bins[key]
 obj=ob.evaluated_get(graph);mesh=obj.to_mesh();mesh.calc_loop_triangles()
 offset=len(verts)
 verts.extend(tuple(round(t,4) for t in (ob.matrix_world@v.co)) for v in mesh.vertices)
 faces.extend(tuple(offset+i for i in tri.vertices) for tri in mesh.loop_triangles if tri.area>1e-10)
 obj.to_mesh_clear()
bpy.ops.object.select_all(action='DESELECT')
mats={}
for (section,name),(vertices,faces) in bins.items():
 if not faces:continue
 if name not in mats:
  src=bpy.data.materials[name].node_tree.nodes['Principled BSDF'].inputs
  m=mats[name]=bpy.data.materials.new('Bay_'+name);m.use_nodes=True
  dst=m.node_tree.nodes['Principled BSDF'].inputs
  for k in ('Base Color','Metallic','Roughness','Emission Color','Emission Strength'):dst[k].default_value=src[k].default_value
  if name in palette:
   rgb,metal,rough=palette[name]
   dst['Base Color'].default_value=tuple((x/255)**2.2 for x in bytes.fromhex(rgb))+(1,)
   dst['Metallic'].default_value=metal;dst['Roughness'].default_value=rough
  m.use_backface_culling=name not in ('Ink','Chalk','Carbon','Warning','Porcelain','Lacquer','Forged chrome','Gunmetal','Satin','Tin')
 mesh=bpy.data.meshes.new(section+'_'+name)
 mesh.from_pydata(vertices,[],faces);mesh.validate();mesh.materials.append(mats[name])
 ob=bpy.data.objects.new(mesh.name,mesh);scene.collection.objects.link(ob);ob.select_set(True)
print('Garage groups',list(bins))
with tempfile.TemporaryDirectory() as d:
 path=Path(d)/'works.glb'
 bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_animations=False,export_normals=False,export_texcoords=False,export_cameras=False,export_lights=False,export_extras=False)
 out=Path(__file__).resolve().parents[1]/'public/art/works.glb.gz'
 out.write_bytes(gzip.compress(path.read_bytes(),compresslevel=9,mtime=0))
 print(out,out.stat().st_size)
