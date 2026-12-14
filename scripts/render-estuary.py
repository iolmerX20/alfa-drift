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
sc.render.resolution_x=8192
sc.render.resolution_y=1024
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
for k,c in enumerate([(.49,.32,.254),(.285,.209,.198),(.132,.137,.178),(.059,.082,.111)]):
    v=[];f=[]
    for j in range(84):
        for i in range(3073):
            x=i/3-512
            y=j*.88
            a=noise.ridged_multi_fractal(Vector((x/52,y/44,2.1*k)),.94,2.1,7,1,1.87)
            h=(.45+.16*cos(.031*x+k)+.14*sin(x*.053)+a*.37)*(88-17*k)
            h*=.28+.72*(1-math.exp(-((x+44)/(103+14*k))**2))
            n=len(v)
            v.append((x,300-87*k+y,h*abs(sin(pi*j/83))**.89-5))
            if i and j:f.append((n-3074,n-3073,n,n-1))
    surface('Ridge '+str(k),v,f,c)
# Facades have individual setbacks, alternating bays and rooftop plant.
batches={}
def bar(x,z,x1,z1,w,c=0,y=0):
    v,f=batches.setdefault(c,([],[]))
    n=len(v)
    u=Vector((z-z1,x1-x)).normalized()*w*.5
    v.extend([(a+s*u.x,y,d+s*u.y) for a,d,s in [(x,z,1),(x,z,-1),(x1,z1,-1),(x1,z1,1)]])
    f.append((n+3,n+2,n+1,n))
palette=[(.047,.06,.085),(.088,.09,.116),(.132,.14,.166),(.18,.16,.17),(.257,.22,.21),(.39,.28,.197),
         (1,.52,.19),(.69,.77,.84),(.5,.19,.075),(.8,.046,.006)]
bar(-514,-4,514,-4,9,0,-88)
for layer in range(3):
    x=-510
    while x<510:
        x+=rand(1.3,4)
        w=rand(1.15,4.7)
        y=-layer*20+rand(-12,0)
        scale=sum(math.exp(-((x-k)/28)**2) for k in (-215,-134,12,126,209))
        h=rand(2,7)+(scale*rand(1,21) if layer<2 else 0)
        if -78<x<-14 or 35<x<87:h*=.39
        ink=random.choice([2,3,4])-layer
        bar(x,0,x,h,w,ink,y)
        bar(x+w*.38,0,x+w*.38,h,w*.24,min(ink+1,5),y-.01)
        bar(x,h,x,h+rand(.4,1.25),w*.48,ink,y)
        if h>10:
            bar(x-w*.4,0,x-w*.4,h+.6,.16,0,y-.1)
            bar(x,h+.5,x,h+rand(1.4,4),.092,ink,y-.11)
            bar(x-.5*w,h,x+w*.5,h,.2,0,y-.1)
        if h>17:
            bar(x,h+1,x,h+1.24,.23,9,y-.12)
        for floor in range(1,int(h/.56)):
            z=floor*.56
            if floor%4==0:bar(x-w*.5,z,x+w*.5,z,.083,max(0,ink-1),y-.04)
            for bay in range(int(w/.49)):
                u=x-.5*w+.18+bay*.49
                if random.random()<.3:bar(u,z,u+.28,z,.19,random.choice([6,7,8,8,5]),y-.05)
        if layer==2:
            for j in range(4):
                bar(x+j*.6,0,x+j*.6,rand(.6,1.4),.46,random.randint(1,4),-72)
for x in [-210,-196,-179,-91,42,60,78,217]:
    y=-79
    for s in [-1,1]:
        bar(x+s*3,0,x+s,11,.46,0,y)
        bar(x+s*3.4,.4,x+s*2.7,.4,.7,1,y)
    bar(x-6,10,x+15,10,.44,0,y)
    bar(x,10,x,17,.37,0,y)
    bar(x-4,10,x-4,11.45,3,1,y)
    bar(x+8,10,x+8,5,.086,0,y)
    bar(x+7.5,5,x+8.5,5,.31,0,y)
    for d in [-6,-4,6,9,15]:bar(x,17,x+d,10,.123,0,y)
    bar(x,17,x,17.29,.34,9,y)
# Needle tower with stacked observation decks.
x=16
for s in [-1,1]:
    bar(x+2*s,0,x+.27*s,29,.46,0,-77)
for i in range(21):
    w=2-i*.068
    bar(x-w,i*1.25,x+w,i*1.25+1.25,.126,1,-78)
    bar(x+w,i*1.25,x-w,i*1.25+1.25,.126,1,-78)
for z,w in [(28,4.1),(29,3.8),(33,2.3)]:
    bar(x,z,x,z+.85,w,1,-79)
    bar(x-w/2,z+.62,x+w/2,z+.62,.2,6,-80)
bar(x,26,x,41,.37,1,-78)
for z in [35,38,41]:bar(x,z,x,z+.47,.46,9,-79)
for i,(v,f) in batches.items():surface('Port '+str(i),v,f,palette[i],i>=6)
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
for source,target,quality in [('docs/estuary.png','estuary',87),('public/art/swell.png','swell',95)]:
    subprocess.run(['convert',source,'-strip','-quality',str(quality),'public/art/'+target+'.webp'],check=True)
