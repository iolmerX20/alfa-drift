"""Moscow riverside kit. Blender Z-up, facade faces +X. Units are metres."""
import bpy, math, struct
from math import sin, cos, pi
bpy.ops.wm.read_factory_settings(use_empty=True)
V,F,C=[],[],[]
brick,trim,roof,dark,lit,gold='ab4330','ebd6ae','176056','202437','ffcf82','ffb83b'

def solid(col,lo,hi):
    n=len(lo)
    base=len(V)
    V.extend(lo+hi)
    F.append(tuple(reversed(range(base,base+n))))
    F.append(tuple(range(base+n,base+2*n)))
    for i in range(n):
        a,b=base+i,base+(i+1)%n
        F.append((a,b,b+n,a+n))
    C.extend([col]*(n+2))

def box(c,x,y,z,w,d,h,t=1):
    def ring(s,l):
        return [(x+i*w*s/2,y+j*d*s/2,l) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    solid(c,ring(1,z),ring(t,z+h))

def crown(c,x,y,z,r,h,t=.02,n=8):
    def ring(s,l):
        return [(x+r*s*cos(i*2*pi/n),y+r*s*sin(i*2*pi/n),l) for i in range(n)]
    solid(c,ring(1,z),ring(t,z+h))

def relief(c,x,y,z,points,depth=.14):
    def ring(b): return [(b,y+u,z+v) for u,v in points]
    solid(c,ring(x),ring(x+depth))

def arch(c,x,y,z,w,h):
    r=w/2
    relief(c,x,y,z,[(-r,0),(r,0)]+[(r*cos(i*pi/10),h-r+r*sin(i*pi/10)) for i in range(11)])

def star(z,r):
    relief('ff2634',-.14,0,z,[(sin(i*pi/5)*r*(.42 if i%2 else 1),cos(i*pi/5)*r*(.42 if i%2 else 1)) for i in range(10)],.28)

def bake(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(V,[],F)
    mesh.update()
    assert not mesh.validate()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.calc_loop_triangles()
    # Per-face warm architectural lighting, packed sRGB. One batch per module.
    with open('public/msk-'+name+'.bin','wb') as file:
        for tri in mesh.loop_triangles:
            c=C[tri.polygon_index]
            nx,ny,nz=tri.normal
            shade=1 if c in (gold,lit,'ff2634') else max(.35,.6+.26*nx-.17*ny+.18*nz)
            rgb=[round(v*shade) for v in bytes.fromhex(c)]
            for k in tri.vertices:
                x,y,z=mesh.vertices[k].co
                file.write(struct.pack('<hhhBBB',round(100*x),round(100*z),round(-100*y),*rgb))
    print(name,len(mesh.loop_triangles))
    V.clear();F.clear();C.clear()

# Spasskaya. Recessed arched portal, white stone bands, four clock faces.
box(brick,0,0,-4,15,15,30)
for z,w,h in [(0,15.6,1),(10,15.4,.4),(23,15.5,.6),(24,16,.35),(25,16.4,.9)]:
    box(trim,0,0,z,w,w,h)
for i in [-1,1]:
    for j in [-1,1]:
        box(trim,7.32*i,7.32*j,0,.65,.65,25)
        crown(roof,7*i,7*j,26,1.1,5)
        crown(gold,7*i,7*j,31,.22,.45)
for j in range(-3,4):
    arch(trim,7.5,j*2,12,1.68,9.6)
    arch('742a25',7.65,j*2,12.2,1.26,8.9)
    arch(dark,7.8,j*2,17,.68,3.1)
arch(trim,7.5,0,0,6.6,9.8)
arch('612822',7.65,0,0,5.8,9.3)
arch(dark,7.8,0,0,5.1,8.9)
for k in range(17):
    box(gold,7.98,(k-8)*.28,0,.14,.05,5.8)
for z,w,h in [(26,11,11),(37,8,7),(44,6,4)]:
    box(brick,0,0,z,w,w,h)
    box(trim,0,0,z+h-.6,w+1,w+1,.65)
    for s in [-1,1]:
        for j in [-1,1]:
            box(trim,s*w/2,j*w/2,z,.5,.5,h+1)
            crown(roof,s*w/2,j*w/2,z+h,1,3.8)
    if z>26:
        for j in range(-1,2):
            arch(trim,w/2,j*1.84,z,1.75,h-.6)
            arch(dark,w/2+.15,j*1.84,z,1.35,h-.94)
for side in range(4):
    first=len(V)
    if side:
        for j in range(-3,4):
            arch(trim,7.5,j*2,11,1.65,11.6)
            arch('832c22',7.65,j*2,11.1,1.31,11)
            arch(dark,7.81,j*2,17,.72,3.5)
        for z,w,h in [(37,8,7),(44,6,4)]:
            for j in range(-1,2):
                arch(trim,w/2,j*1.84,z,1.75,h-.6)
                arch(dark,w/2+.15,j*1.84,z,1.35,h-.94)
    def disk(c,x,r):
        relief(c,x,0,31.3,[(r*cos(i*2*pi/48),r*sin(i*2*pi/48)) for i in range(48)])
    disk(trim,5.5,4.65)
    disk(gold,5.66,4.36)
    disk('121625',5.82,4.16)
    for i in range(60):
        a=i*pi/30
        def tick(x,l,h,b):
            relief(gold,x,0,31.3,[(u*cos(a)+v*sin(a),v*cos(a)-u*sin(a)) for u,v in [(-b,l),(b,l),(b,h),(-b,h)]],.07)
        tick(6,3.12 if i%5==0 else 3.78,4,.105 if i%5==0 else .045)
        if i in (51,10): tick(6.1,-.45,2.45 if i==51 else 3.22,.116)
    for k in range(first,len(V)):
        x,y,z=V[k]
        for _ in range(side): x,y=-y,x
        V[k]=x,y,z
crown(roof,0,0,48,5.2,17,.09)
for i in range(1,8):
    crown('338877',0,0,48+i*2,5.38-.56*i,.18,.98)
crown(gold,0,0,65,.5,3,.3)
star(69,2.6)
bake('clock')

# Kremlin wall section, 16 m. Split merlons and inset blind arches.
box(brick,-1,0,-3,2,16.1,12)
for z,h in [(0,.48),(7.2,.22),(8.6,.4)]: box('d3855a',0,0,z,.45,16.1,h)
for y in (-6,-2,2,6):
    arch('7b3028',.03,y,.5,3.6,6.45)
    arch('943329',.18,y,.5,3.15,6)
    arch(dark,.33,y,3,.2,1.35)
for i in range(10):
    relief(brick,-.55,i*1.6-7.2,9,[(-.61,0),(.61,0),(.61,1.65),(.42,1.65),(0,1.21),(-.42,1.65),(-.61,1.65)],.7)
bake('wall')

# Stepped high-rise and its two wings.
for y,w,h in [(0,34,88),(-29,23,51),(29,23,51),(-47,13,32),(47,13,32),(0,24,108),(0,14,122)]:
    bottom=88 if h==108 else 108 if h==122 else 0
    box('b09a80',0,y,bottom,w,w,h-bottom)
    for z in (bottom+2,h-4,h): box(trim,0,y,z,w+1.6,w+1.6,1)
    for s in (-1,1):
        for j in (-1,1):
            box(trim,s*w*.47,y+j*w*.47,bottom,2,2,h-bottom+4)
            crown(trim,s*w*.47,y+j*w*.47,h+4,1.5,6)
    for i in range(-4,5):
        u=y+i*w*.095
        box('584c43',w/2,u,bottom+3,.45,w*.062,h-bottom-8)
        box(trim,w/2,u+w*.043,bottom+3,1,.32,h-bottom-6)
        for z in range(bottom+4,h-5,4):
            box(lit if (i*31+z*7+y)%11<5 else dark,w/2+.29,u,z,.25,w*.05,2.2)
    for j in [-1,1]:
        for i in range(-3,4):
            box('625146',i*w*.118,y+j*w*.5,bottom+4,w*.08,.6,h-bottom-9)
            for z in range(bottom+5,h-5,6):
                if (i+z)%5<3: box(lit,i*w*.118,y+j*(w*.5+.4),z,w*.06,.3,2)
for z,r,h in [(123,8,8),(131,5,9),(140,3,20)]: crown(trim,0,0,z,r,h,.45)
crown(gold,0,0,159,1,8,.15)
star(169,3)
bake('spire')

for variant,paint in enumerate(['dca374','9db5ac','ebc593']):
    h=14+variant*3
    box(paint,-5,0,-4,10,16.4,h+4)
    box('433e41',-5,0,h,11,16.7,3,.47)
    box('674844',-3,4,h+1,1,1,2.6)
    for z in [0,4.6,h-1,h]:
        box(trim,0,0,z,.8,16.5,.36)
    for j in range(-2,3):
        y=j*3
        arch(trim,.01,y,0,2.75,4.35)
        arch('3e302d',.17,y,0,2.32,4.03)
        arch(lit if j else dark,.32,y,.36,1.93,3.36)
        box('493a32',.52,y,.34,.12,.1,3.25)
        for k in range(3+variant):
            z=5.3+k*2.85
            box(trim,.08,y,z,.35,1.73,2.37)
            box(dark if (k*7+j+variant)%5<3 else lit,.29,y,z+.16,.12,1.41,2.03)
            box('584538',.4,y,z+.14,.1,.09,2.08)
            box('584538',.4,y,z+1.57,.1,1.45,.08)
            box(trim,.32,y,z,.68,2,.17)
            if k==0:
                relief(trim,.24,y,z+2.35,[(-1,0),(1,0),(0,.46)],.28)
                if j%2==0:
                    box(trim,.83,y,z-.12,1.55,2.6,.23)
                    box(dark,1.55,y,z+.86,.12,2.52,.1)
                    for t in range(-5,6): box(dark,1.55,y+t*.24,z,.06,.055,.88)
    for j in (-1,1): box(trim,.15,7.71*j,0,.7,.62,h)
    bake('house'+str(variant))
