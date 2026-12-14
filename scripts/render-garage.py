"""blender -b --factory-startup --python-exit-code 1 -P scripts/render-garage.py"""
import bpy, gzip, random
from math import sin, cos, tau, pi
from mathutils import Vector
from pathlib import Path
from collections import defaultdict

root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
random.seed(64)
materials={}
def finish(name,hexcolor,metal=0,glow=0):
    m=materials[name]=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF').inputs
    color=tuple((v/255)**2.2 for v in bytes.fromhex(hexcolor))+(1,)
    p['Base Color'].default_value=color
    p['Metallic'].default_value=metal
    p['Roughness'].default_value=.44
    if glow:
        p['Emission Color'].default_value=color
        p['Emission Strength'].default_value=glow
    return name

iron=finish('Gunmetal','263041',.65)
steel=finish('Satin','78838c',.76)
wall=finish('Concrete','363945')
black=finish('Carbon','10131c')
red=finish('Enamel','b5221d',.43)
brass=finish('Ochre','de8c31',.36)
sky=finish('Dusk','202b54',0,.52)
tower=finish('Towers','101428',0,.29)
ice=finish('Arc','a6e2ff',0,4)
warm=finish('Tungsten','ffab59',0,5)
neon=finish('Vermilion','ff2416',0,5)
office=finish('Offices','486882',0,.44)
window=finish('Amber','ae7541',0,.48)
bins=defaultdict(lambda:([],[]))
def xyz(x,y,z):return Vector((x,-z,y))
def parts(m,v,f):
    verts,faces=bins[(section,m)]
    i=len(verts)
    verts.extend(v)
    faces.extend(tuple(i+j for j in face) for face in f)
def box(m,x,y,z,w,h,d,a=0):
    v=[xyz(x+u*cos(a)-t*sin(a),y+t*cos(a)+u*sin(a),z+s)
       for s in (-d/2,d/2) for t in (-h/2,h/2) for u in (-w/2,w/2)]
    parts(m,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(1,3,7,5),(0,4,6,2)])
def tube(m,a,b,r,n=12):
    a,b=xyz(*a),xyz(*b)
    normal=(b-a).normalized()
    u=normal.orthogonal().normalized()*r
    v=normal.cross(u)
    parts(m,[p+u*cos(i*tau/n)+v*sin(i*tau/n) for p in (a,b) for i in range(n)],
          [tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)])
def sign(m,x,y,z,text,size):
    bpy.ops.object.text_add(location=xyz(x,y,z),rotation=(pi/2,0,0))
    obj=bpy.context.object
    f=obj.data
    f.body=text
    f.align_x=f.align_y='CENTER'
    f.size=size
    f.extrude=.006
    f.resolution_u=4
    f.materials.append(materials[m])
    bpy.ops.object.convert(target='MESH')

section='Dock'
box(sky,0,4,-13,36,14,.2)
for i in range(31):
    x=i*.78-11.7
    h=random.uniform(2,5.9)
    z=-11+random.uniform(-1,1)
    box(tower,x,h/2,z,.79,h,.64)
    if i%3==0:
        tube(iron,(x,h,z),(x,h+.55,z),.023)
        box(neon,x,h+.55,z,.052,.045,.052)
    for j in range(5,int(h/.175)):
        for k in range(4):
            if random.random()<.225:
                box(random.choice([office,office,window]),x-.27+k*.18,j*.175,z+.33,.122,.052,.02)
# Mullions, parapet and structural columns
box(wall,0,.4,-6.8,16,.8,.4)
box(iron,0,.82,-6.8,16,.07,.53)
box(wall,0,4.73,-6.8,16,1.3,.38)
for x in range(-7,8):
    box(iron,x,2.47,-6.79,.075,3.33,.16)
for y in (1.55,2.63,3.75,4.06):
    box(iron,0,y,-6.8,16,.05,.18)
for x in [-7,-3,3,7]:
    box(wall,x,2.6,-6.52,.42,5.2,.53)
    for dx in [-.19,.19]:box(iron,x+dx,2.6,-6.24,.05,5.2,.12)
    box(neon if x<0 else ice,x,2.19,-6.23,.04,3.7,.05)
for s in [-1,1]:
    box(wall,7.36*s,2.6,0,.2,5.2,14)
    for j in range(7):
        z=-6+j*2
        box(iron,s*7.2,2.6,z,.26,5.2,.24)
        box(warm,s*7.04,2.9,z,.04,2.6,.05)
        for k in range(10):box(iron,7.23*s,1.35,z+k*.2,.08,2.7,.036)
for j in range(4):
    y=3.82+.116*j
    tube(red if j==0 else steel,(-7,y,-6.09),(7,y,-6.09),.043)
for x in range(-6,7,2):box(iron,x,4,-6.08,.067,.52,.15)
box(black,-1.47,3.32,-6.37,2.88,.75,.19)
sign(ice,-1.24,3.32,-6.24,'A L F A   /   D R I F T',.25)
for i in range(3):box(neon,-2.61+i*.12,3.32,-6.24,.074,.37,.045,-.32)
# Two-post lift in the adjacent service bay
for x in [-6.42,-3.47]:
    box(iron,x,.05,-3.84,.64,.1,.76)
    box(red,x,1.94,-3.84,.31,3.78,.41)
    box(iron,x,1.97,-3.62,.21,3.37,.05)
    box(steel,x,1.97,-3.59,.055,3.37,.03)
    box(black,x,.42,-3.84,.39,.45,.52)
    box(brass,x,.66,-3.84,.41,.068,.54)
    box(warm,x,3.49,-3.57,.14,.11,.08)
    for s in [-1,1]:
        a=(x,.17,-3.84)
        b=(x+(.68 if x<-5 else -.68),.17,-3.84+s*.96)
        tube(brass,a,b,.106,6)
        tube(black,b,(b[0],.28,b[2]),.124)
box(red,-4.945,3.83,-3.84,3.33,.26,.4)
box(warm,-4.945,3.67,-3.84,2.64,.045,.12)
sign(ice,-4.95,3.82,-3.62,'B A Y    0 2',.16)
# Bench, instrument drawers, tool board, electrical leads and monitor
box(iron,4.92,1.21,-5.95,3.17,2.4,.15)
for j in range(18):box(black,4.92,1.1+j*.066,-5.85,3.12,.025,.048)
for x in (3.97,5.02,6.07):
    box(black,x,.52,-5.57,1.04,.98,.69)
    for i in range(5):
        box(red if x!=5.02 else iron,x,.17+i*.18,-5.2,1,.166,.07)
        box(steel,x,.22+i*.18,-5.15,.88,.023,.04)
box(steel,5.02,1.04,-5.55,3.34,.09,.92)
for i in range(11):
    x=4.66+.153*i
    tube(steel,(x,1.56-i*.025,-5.78),(x,1.95,-5.78),.018+i*.001)
    tube(red if i<5 else brass,(x,1.5-i*.025,-5.78),(x,1.67-i*.025,-5.78),.033)
box(black,3.96,1.63,-5.61,.91,.58,.13)
box(office,3.96,1.63,-5.53,.81,.47,.02)
for i in range(6):box(iron,3.92,1.47+i*.059,-5.51,.57-i%3*.1,.024,.01)
for j in range(9):
    x=3.61+j*.104
    tube([steel,red,black][j%3],(x,1.08,-5.32),(x,1.27+j%3*.04,-5.32),.041)
box(black,5,2.39,-5.71,3.4,.21,.65)
box(ice,5,2.26,-5.42,3.26,.05,.11)
sign(warm,4.78,3.18,-6.3,'0 1    /    S E R V I C E',.31)
for j in range(4):
    y=.153+j*.304
    tube(black,(5.71,y-.145,-3.57),(5.71,y+.145,-3.57),.435,36)
    for dy in [-.08,0,.08]:tube(iron,(5.71,y+dy,-3.57),(5.71,y+dy+.012,-3.57),.436,36)
tube(iron,(5.71,1.217,-3.57),(5.71,1.222,-3.57),.28,36)
section='Canopy'
box(black,0,5.35,0,15,.17,14)
for z in (-5,-2,1,4):
    for y in (4.38,5.1):box(iron,0,y,z,14.7,.14,.23)
    for j in range(-9,9):box(steel,j*.8+.4,4.74,z,1.06,.062,.1,.74*(-1)**j)
    for s in (-1,1):
        box(iron,s*3.1,4.22,z,5.35,.17,.38)
        box(ice if z<0 else warm,s*3.1,4.12,z,5.21,.04,.22)
for x in (-5.85,5.85):
    tube(steel,(x,4,-6.4),(x,4,6),.21,24)
    for z in range(-6,7):tube(iron,(x,4,z),(x,4,z+.08),.225,24)
for (section,m),(verts,faces) in bins.items():
    mesh=bpy.data.meshes.new(m)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(materials[m])
    obj=bpy.data.objects.new(section+'_'+m,mesh)
    scene.collection.objects.link(obj)
    if m in (red,iron,steel,brass,black):
        bevel=obj.modifiers.new('Edges','BEVEL')
        bevel.width=.009
        bevel.segments=1
        bevel.harden_normals=True
path=Path('/tmp/bay.glb')
bpy.ops.export_scene.gltf(filepath=str(path),export_apply=True,export_texcoords=False,export_animations=False)
(root/'public/art/bay.glb.gz').write_bytes(gzip.compress(path.read_bytes(),mtime=0))
# Floor, photographic lights and camera only for the Cycles proof.
section='Floor'
bpy.ops.mesh.primitive_plane_add(size=40)
bpy.context.object.data.materials.append(materials[iron])
for x,z,color in [(-4,-3,(1,.32,.11)),(4,-4,(.27,.61,1)),(0,2,(.66,.74,1))]:
    bpy.ops.object.light_add(type='AREA',location=xyz(x,3.92,z))
    light=bpy.context.object.data
    light.energy=425
    light.size=4
    light.color=color
bpy.ops.object.camera_add(location=xyz(0,1.46,5.6))
scene.camera=bpy.context.object
scene.camera.rotation_euler=(xyz(0,1.65,-5)-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.lens=23
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=False
scene.render.resolution_x=1440
scene.render.resolution_y=810
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='JPEG'
scene.render.filepath=str(root/'docs/bay.jpg')
bpy.ops.render.render(write_still=True)
