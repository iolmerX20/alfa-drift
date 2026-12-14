"""Standalone Cycles view of the split. Run after render-estuary.py."""
import bpy as b, math, random
from pathlib import Path
from mathutils import Vector
from math import pi, atan
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=12
sc.cycles.max_bounces=3
sc.cycles.use_denoising=False
sc.render.resolution_x=1600
sc.render.resolution_y=900
sc.render.resolution_percentage=100
sc.world=b.data.worlds.new('Morning')
sc.world.use_nodes=True
world=sc.world.node_tree
sky=world.nodes.new('ShaderNodeTexSky')
sky.sky_type='NISHITA'
sky.sun_elevation=.11
sky.sun_rotation=.09
sky.air_density=1.35
sky.dust_density=3
sky.sun_size=.025
bg=world.nodes.get('Background')
world.links.new(sky.outputs[0],bg.inputs[0])
bg.inputs[1].default_value=.31
def material(title,color,rough=.4,metal=0):
    m=b.data.materials.new(title)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    return m
def bump(m,freq,strength,depth):
    graph=m.node_tree
    def node(t):return graph.nodes.new('ShaderNode'+t)
    a=node('TexNoise')
    a.inputs['Scale'].default_value=freq
    a.inputs['Detail'].default_value=5
    scale=node('VectorMath')
    scale.operation='MULTIPLY'
    scale.inputs[1].default_value=(.35,1,1)
    graph.links.new(node('TexCoord').outputs['Object'],scale.inputs[0])
    graph.links.new(scale.outputs[0],a.inputs[0])
    normal=node('Bump')
    normal.inputs['Strength'].default_value=strength
    normal.inputs['Distance'].default_value=depth
    graph.links.new(a.outputs[0],normal.inputs['Height'])
    shader=graph.nodes.get('Principled BSDF')
    graph.links.new(normal.outputs[0],shader.inputs['Normal'])
    if m.name=='Bitumen':
        ramp=node('ValToRGB')
        ramp.color_ramp.elements[0].position=.35
        ramp.color_ramp.elements[0].color=(.09,.09,.09,1)
        ramp.color_ramp.elements[1].position=.65
        ramp.color_ramp.elements[1].color=(.61,.61,.61,1)
        graph.links.new(a.outputs[0],ramp.inputs[0])
        graph.links.new(ramp.outputs[0],shader.inputs['Roughness'])
sea=material('Tide',(.009,.058,.079),.115,.31)
bump(sea,1.3,.41,.13)
road=material('Bitumen',(.041,.045,.053),.28)
bump(road,3,.18,.022)
steel=material('Galvanised',(.46,.48,.51),.31,.84)
cement=material('Precast',(.19,.178,.169))
paint=material('Ivory',(.9,.86,.72))
gold=material('Amber',(.98,.48,.05))
batches={}
def box(mat,x,y,z,w,d,h,dx=0):
    v,f=batches.setdefault(mat,([],[]))
    n=len(v)
    for k in (-1,1):
        for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:
            v.append((x+(w*i+dx*j)/2,y+d*j/2,z+h*k/2))
    for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        f.append([n+i for i in face])
box(sea,0,100,-5.1,900,570,.2)
def bend(t):
    t=max(t-34,0)
    return t*t*.004 if t<40 else .32*(t-20)
for s in (-1,1):
    for i in range(0,224,2):
        x=s*(2.65+(bend(i)+bend(i+2))/2)
        dx=s*(bend(i+2)-bend(i))
        box(road,x,i+1,-.068,5.3,2,.136,dx)
        box(cement,x,i+1,-.52,5.25,2,.78,dx)
        for k in (-1,1):
            box(paint if k==1 else gold,x+s*k*2.28,i+1,.003,.13,2,.006,dx)
            if k==-1 and i<46:continue
            u=x+s*k*2.56
            box(cement,u,i+1,.05,.22,2,.1,dx)
            for z,h in ((.35,.065),(.55,.18),(.69,.055)):
                box(steel,u,i+1,z,.115,2,h,dx)
            box(steel,u,i+1,.32,.11,.11,.61)
            if i%6==0:box(gold,u,i+.90,.54,.144,.082,.08)
        if i%20==0:
            box(cement,x,i+1,-3,1.6,2,5)
            box(cement,x,i+1,-1.23,5.1,2.4,.69)
    for t in (96,174):
        x=s*(bend(t)+5.65)
        box(cement,x,t,6.5,1.06,1.59,23)
        box(steel,x,t-.81,9,.56,.05,18)
        for k in (-1,1):
            for i in range(8):
                y=t+k*(6+i*3.35)
                z=10+i*1.04
                a=Vector((x,t,z))
                u=Vector((s*(bend(y)+5.32),y,.22))
                b.ops.mesh.primitive_cylinder_add(vertices=10,radius=.049,depth=(u-a).length,location=(u+a)/2)
                o=b.context.object
                o.rotation_euler=(u-a).to_track_quat('Z','Y').to_euler()
                o.data.materials.append(steel)
for mat,(v,f) in batches.items():
    mesh=b.data.meshes.new(mat.name)
    mesh.from_pydata(v,[],f)
    obj=b.data.objects.new(mat.name,mesh)
    sc.collection.objects.link(obj)
    mesh.materials.append(mat)
for s,name,t in [(-1,'Priora-E',73),(1,'Roadster',74)]:
    old=set(sc.objects)
    b.ops.import_scene.gltf(filepath=str(Path('public/fleet/'+name+'-High.glb').resolve()))
    root=b.data.objects.new(name+' drive',None)
    sc.collection.objects.link(root)
    for o in set(sc.objects)-old-{root}:
        if not o.parent:o.parent=root
    root.location=(s*(2.49+bend(t)),t,.014)
    root.rotation_euler.z=-s*atan(.008*min(40,t-34))
b.ops.mesh.primitive_plane_add(size=2,location=(0,221,26.64),rotation=(pi/2,0,0))
plate=b.context.object
plate.scale=(300,37.5,1)
mat=material('Port',(1,1,1))
plate.data.materials.append(mat)
g=mat.node_tree
shader=g.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value=(0,0,0,1)
pic=g.nodes.new('ShaderNodeTexImage')
pic.image=b.data.images.load(str(Path('docs/estuary.png').resolve()))
g.links.new(pic.outputs[0],shader.inputs['Emission Color'])
shader.inputs['Emission Strength'].default_value=1.34
g.links.new(pic.outputs[1],shader.inputs['Alpha'])
b.ops.object.camera_add(location=(0,50,5.8))
sc.camera=b.context.object
sc.camera.rotation_euler=(Vector((0,76,1.6))-sc.camera.location).to_track_quat('-Z','Y').to_euler()
sc.camera.data.lens=30
sc.render.filepath=str(Path('docs/crossing.jpg').resolve())
sc.render.image_settings.file_format='JPEG'
sc.render.image_settings.quality=93
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath='/tmp/Crossing.blend')
b.ops.render.render(write_still=True)
