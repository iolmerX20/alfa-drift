"""Standalone Cycles view of the split. Run after render-estuary.py."""
import bpy as b, math, random
from pathlib import Path
from mathutils import Vector
from math import pi, atan
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=20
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
bump(sea,1.48,.46,.165)
road=material('Bitumen',(.041,.045,.053),.28)
bump(road,1.4,.12,.018)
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
# Extra bridge objects exported in two groups for the two reflection planes.
import gzip
random.seed(114)
r=random.uniform
iron=material('Web steel',(.053,.073,.086),.39,.51)
zinc=material('Zinc',(.34,.347,.36),.38,.58)
stone=material('Pale ash',(.36,.323,.284))
shade=material('Portal recess',(.006,.009,.014))
brass=material('Signal brass',(.87,.285,.015),.35)
led=material('Lamp',(.96,.75,.41))
p=led.node_tree.nodes.get('Principled BSDF')
p.inputs['Emission Color'].default_value=(1,.62,.23,1)
p.inputs['Emission Strength'].default_value=3
foliage=[material('Pine%d'%i,col) for i,col in enumerate([(.029,.049,.043),(.057,.075,.052),(.095,.107,.068)])]
basalt=[material('Breakwater%d'%i,col) for i,col in enumerate([(.096,.099,.106),(.185,.156,.143),(.22,.193,.162)])]
for m in foliage+basalt:
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=.97
    p.inputs['Specular IOR Level'].default_value=.06
def strut(mat,a,b1,w):
    a=Vector(a);delta=Vector(b1)-a
    rot=delta.to_track_quat('Z','Y')
    box(mat,0,0,delta.length*.5,w,w,delta.length)
    v=batches[mat][0]
    v[-8:]=[tuple(a+rot@Vector(q)) for q in v[-8:]]
def rock(mat,x,y,z,w,h):
    v,f=batches.setdefault(mat,([],[]))
    n=len(v)
    for k in (0,1):
        for i in range(6):
            a=i*pi/3+r(-.18,.18)
            d=w*r(.66,1.08)*(1-k*.42)
            v.append((x+d*math.cos(a),y+d*math.sin(a),z+h*(k+r(-.23,.13))))
    for i in range(6):
        j=(i+1)%6
        f.extend([(n+i,n+j,n+j+6),(n+i,n+j+6,n+i+6)])
    f.append(tuple(range(n+6,n+12)))
def emit(prefix):
    for mat,(v,f) in batches.items():
        mesh=b.data.meshes.new(prefix+mat.name)
        mesh.from_pydata(v,[],f)
        obj=b.data.objects.new(mesh.name,mesh)
        sc.collection.objects.link(obj)
        mesh.materials.append(mat)
        obj.select_set(True)
    batches.clear()
batches.clear()
b.ops.object.select_all(action='DESELECT')
for s in (-1,1):
    for i in range(46,220,4):
        x=s*(bend(i)+.08)
        dx=s*(bend(i+4)-bend(i))
        for z,w,h in [(-.29,.17,.091),(-.84,.22,.11),(-.6,.096,.065)]:
            box(iron,x+dx/2,i+2,z,w,4,h,dx)
        box(zinc,x,i,-.51,.19,.16,.68)
        strut(iron,(x,i,-.88),(x+dx/2,i+2,-.25),.081)
        strut(iron,(x+dx/2,i+2,-.25),(x+dx,i+4,-.88),.081)
    for t in range(58,220,21):
        x=s*(bend(t)+2.6)
        for z,w,d in [(-4.91,3.8,4.2),(-4.53,3.1,3.5),(-1.64,2.4,2.06)]:
            box(iron if z==-4.53 else stone,x,t,z,w,d,.38)
        for k in (-1,1):
            strut(stone,(x,t,-3.35),(x+k*2.15,t,-1.2),.53)
emit('Below_')
for s in (-1,1):
    for edge,start in [(5.22,-16),(.075,46)]:
        for i in range(start,220,4):
            x=s*(bend(i)+edge)
            box(iron,x,i,.166,.195,.32,.065)
            box(zinc,x,i,.47,.151,.22,.16)
            if (i-start)%8==0:
                box(iron,x,i,.78,.142,.112,.23)
                box(led if edge>1 else brass,x,i-.062,.804,.108,.028,.106)
    for i in (27,56,81,114,141,164,193):
        x=s*(bend(i)+5.48)
        box(iron,x,i,.52,.33,.31,1.12)
        box(zinc,x,i,3.28,.116,.116,6.56)
        strut(zinc,(x,i,6.4),(x-s*1.65,i,7.07),.101)
        strut(iron,(x,i,5.86),(x-s*.86,i,6.77),.052)
        box(iron,x-s*1.92,i,7.04,.96,.28,.16)
        box(led,x-s*1.94,i,6.94,.76,.24,.055)
    for t in (96,174):
        x=s*(bend(t)+5.65)
        for k in (-1,1):
            box(stone,x+k*.425,t,9,.185,1.52,18)
        for z in [1,3,5,7,9,17.92]:
            box(iron,x,t,z,1.094,1.58,.087)
        for i in range(8):
            z=10+i*1.04
            box(iron,x,t,z,1.05,1.77,.34)
            for k in (-1,1):
                y=t+k*(6+i*3.35)
                foot=s*(bend(y)+5.32)
                box(iron,foot,y,.38,.27,.54,.79)
                strut(zinc,(foot,y,.24),(foot+(x-foot)*.06,y+(t-y)*.06,.24+(z-.24)*.06),.183)
    # Shoreline retaining walls and recessed tunnel portals.
    x=s*(bend(208)+2.65)
    for k in (-1,1):
        box(stone,x+3.46*k,209,1,1.1,4,10)
        box(iron,x+3.11*k,206.91,2.36,.24,.24,4.76)
        box(brass,x+3.11*k,206.74,.96,.24,.12,1.92)
        for j in range(6):
            box(shade,x+3.11*k,206.65,.18+j*.31,.26,.12,.143)
        for j in range(15):
            u=x+k*(4.4+j*1.12)
            coast=205+.35*j+2.7*math.sin(j*.55+s)
            h=max(.15,1-(j/14)**1.35)
            if j<3:box(iron,u,209,-2,1.19,4,6.1)
            for _ in range(3):
                rock(random.choice(basalt),u+r(-.6,.6),coast-r(0,2.1),-6,r(.9,2.1),r(1.7,3.8))
            rock(random.choice(basalt),u,coast+2,-6.8,r(2.4,3.1),3+6*h)
            for _ in range(4):
                height=r(1.1,3.2)*h
                a=u+r(-.7,.7)
                y=coast+r(1.3,4)
                rock(random.choice(foliage),a,y,-4+5*h,r(.7,1.64),1.5+height)
                if j%2==0:
                    rock(random.choice(foliage),a,y,-3+5*h,r(.31,.75),.7+1.6*height)
    box(stone,x,209,5.56,8.4,4,1.65)
    box(iron,x,206.85,4.78,6.4,.25,.32)
    box(shade,x,211,2.43,7.5,.1,5.1)
    for i in (-1,0,1):box(led,x+i*1.58,206.69,4.84,.61,.12,.11)
emit('Upper_')
b.ops.export_scene.gltf(filepath='/tmp/viaduct.glb',use_selection=True,export_format='GLB',export_animations=False,export_cameras=False)
Path('public/art/viaduct.glb.gz').write_bytes(gzip.compress(Path('/tmp/viaduct.glb').read_bytes(),mtime=0))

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
