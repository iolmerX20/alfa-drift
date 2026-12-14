"""Blender 4.3.2 • run from the project root. Transparent shoreline for the finale."""
import bpy as b, random, math
from mathutils import noise, Vector
from math import sin, cos, pi
import numpy as np
from pathlib import Path
random.seed(81)
rand=random.uniform
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=4
sc.cycles.max_bounces=0
sc.cycles.use_denoising=False
sc.view_settings.view_transform='Standard'
sc.render.film_transparent=True
sc.render.resolution_x=4096
sc.render.resolution_y=512
sc.render.resolution_percentage=100
b.ops.object.camera_add(location=(0,-500,54),rotation=(pi/2,0,0))
sc.camera=b.context.object
sc.camera.data.type='ORTHO'
sc.camera.data.ortho_scale=1024
sc.world=b.data.worlds.new('Amber haze')
sc.world.color=(.52,.46,.54)
b.ops.object.light_add(type='SUN',rotation=(.35,-1.23,.1))
sun=b.context.object
sun.data.energy=3
sun.data.color=(1,.55,.31)
def surface(name,verts,faces,col,glow=False):
    m=b.data.meshes.new(name)
    m.from_pydata(verts,[],faces)
    o=b.data.objects.new(name,m)
    sc.collection.objects.link(o)
    mat=b.data.materials.new(name)
    mat.use_nodes=True
    p=mat.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*col,1)
    p.inputs['Roughness'].default_value=1
    p.inputs['Emission Color'].default_value=(*col,1)
    p.inputs['Emission Strength'].default_value=2 if glow else .62
    m.materials.append(mat)
for k,c in enumerate([(.44,.286,.24),(.25,.18,.195),(.112,.104,.146),(.047,.06,.092)]):
    v=[];f=[]
    for j in range(72):
        for i in range(2049):
            x=i*.5-512
            y=j*.94
            a=noise.fractal(Vector((x/38,y/46,5.3*k)),.87,2,6)
            h=(.61+.28*sin(.043*x+k)+.16*cos(x*.094)+a*.43)*(84-17*k)
            h*=.28+.72*(1-math.exp(-((x+28)/(86+21*k))**2))
            n=len(v)
            v.append((x,300-87*k+y,h*sin(pi*j/71)**.74-3))
            if i and j:f.append((n-2050,n-2049,n,n-1))
    surface('Ridge '+str(k),v,f,c)
batches={}
def bar(x,z,x1,z1,w,c=0):
    v,f=batches.setdefault(c,([],[]))
    n=len(v)
    u=Vector((z-z1,x1-x)).normalized()*w*.5
    y=rand(-15,0)-c*16
    for a,d,s in [(x,z,1),(x,z,-1),(x1,z1,-1),(x1,z1,1)]:
        v.extend([(a+s*u.x,y,d+s*u.y),(a+s*u.x,y+1,d+s*u.y)])
    f.extend([tuple(n+i for i in face) for face in [(0,2,4,6),(0,1,3,2),(4,5,7,6),(2,3,5,4),(6,7,1,0)]])
bar(-514,-4,514,-4,9)
for i in range(850):
    x=rand(-512,512)
    h=rand(1,11)*(1.3+cos(x*.056))**2*.51
    w=rand(1.2,5)
    bar(x,-1,x,h,w,random.randint(0,1))
    if i%4==0:bar(x,h,x,h+rand(.5,3),.25)
    for j in range(int(h/1.1)):
        if random.random()<.25:bar(x-w*.3,j,x+w*.15,j,.27,2)
for x in [-210,-196,-179,48,60,78,217]:
    for s in [-1,1]:bar(x+s*3,0,x+s,15,.84,3)
    bar(x-6,13,x+16,13,.83,3)
    bar(x,13,x,22,.58,3)
    for d in [-6,9,16]:bar(x,22,x+d,13,.23,3)
    bar(x,22,x,22.48,.61,4)
for i,(v,f) in batches.items():
    surface('Harbour '+str(i),v,f,[(.11,.087,.11),(.065,.067,.095),(1,.49,.15),(.043,.047,.068),(1,.12,.02)][i],i in (2,4))
sc.render.filepath=str(Path('docs/estuary.png').resolve())
b.ops.wm.save_as_mainfile(filepath='/tmp/Estuary.blend')
b.ops.render.render(write_still=True)

# Tileable Fourier slopes at two wavelengths, plus aggregate and patch moisture.
rng=np.random.default_rng(128)
size=512
y,x=np.meshgrid(np.fft.fftfreq(size)*size,np.fft.fftfreq(size)*size)
def field(s,anisotropy=1):
    r=np.hypot(x*anisotropy,y)
    a=np.fft.fft2(rng.standard_normal(r.shape))*np.exp(-.5*((r-s)/(.53*s))**2)
    a[0,0]=0
    return a
def norm(a):
    f=np.fft.ifft2(a).real
    return f/f.std()
a=field(8,2)+field(21,1.7)*.18+field(54,1.25)*.017
img=b.data.images.new('Estuary slopes and asphalt',width=size,height=size,alpha=True)
img.colorspace_settings.name='Non-Color'
arr=np.stack([.5+.15*norm(a*x*1j),.5+.15*norm(a*y*1j),
              .48+.105*norm(field(5))+.07*norm(field(14))+.043*norm(field(44))+.108*norm(field(174)),np.ones_like(x)],axis=-1)
img.pixels.foreach_set(np.clip(arr,0,1).astype('f').ravel())
img.filepath_raw=str(Path('public/art/swell.png').resolve())
img.file_format='PNG'
img.save()

# The runtime needs only the two compressed textures.
import subprocess
for source,target,quality in [('docs/estuary.png','estuary',94),('public/art/swell.png','swell',95)]:
    subprocess.run(['convert',source,'-strip','-quality',str(quality),'public/art/'+target+'.webp'],check=True)
