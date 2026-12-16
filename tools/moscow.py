import bpy, json, math
from math import pi
bpy.ops.wm.read_factory_settings(use_empty=True)
data={}
def piece(color,x,y,z,w,d,h,n=0,top=0):
    if n:
        bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=1,radius2=top,depth=2)
    else:
        bpy.ops.mesh.primitive_cube_add()
    o=bpy.context.object
    o.scale=(w/2,d/2,h/2)
    o.location=(x,y,z+h/2)
    bpy.context.view_layer.update()
    m=o.data
    m.calc_loop_triangles()
    a=data.setdefault(color,[])
    for f in m.loop_triangles:
        for i in f.vertices:
            u,v,t=o.matrix_world @ m.vertices[i].co
            a.extend(round(k,3) for k in (u,t,-v))
    bpy.data.objects.remove(o,do_unlink=True)
def save(name):
    assert all(len(v)%9==0 for v in data.values())
    with open('public/'+name+'.json','w') as f: json.dump(data,f,separators=(',',':'))
    data.clear()
red='943e32'
stone='e6c9a2'
gold='ffc560'
green='215750'
for z,w,h in [(0,14,24),(25,11,9),(35,8,6)]:
    piece(red,0,0,z,w,w,h)
    piece(stone,0,0,z+h,w+1,w+1,1)
    for i in (-1,1):
        for j in (-1,1):
            piece(stone,i*w*.48,j*w*.48,z,.5,.5,h+2)
            piece(green,i*w*.48,j*w*.48,z+h+2,1.5,1.5,3,8)
    for j in (-1,1):
        for i in range(-2,3):
            piece('251d24',j*w*.501,i*w*.15,z+1,.12,w*.08,h*.46)
piece(green,0,0,42,11,11,19,8)
piece(gold,0,0,60,.3,.3,4)
for s in [-1,1]:
    for radius,depth,col in [(3,5.56,gold),(2.68,5.68,'171928')]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=radius,depth=.1,location=(s*depth,0,30),rotation=(0,pi/2,0))
        o=bpy.context.object
        bpy.context.view_layer.update()
        o.data.calc_loop_triangles()
        for tri in o.data.loop_triangles:
            for i in tri.vertices:
                u,v,t=o.matrix_world @ o.data.vertices[i].co
                data.setdefault(col,[]).extend(round(k,3) for k in (u,t,-v))
    for i in range(12):
        a=i*pi/6
        piece(gold,s*5.79,2.32*math.sin(a),29.86+2.32*math.cos(a),.1,.24,.28)
    piece(gold,s*5.8,0,30,.1,.16,1.9)
    piece(gold,s*5.8,.64,30,.1,1.3,.16)
save('moscow-clock')
for y,w,h in [(0,32,94),(-27,19,54),(27,19,54),(0,23,112),(0,13,124)]:
    piece('bda286',0,y,0,w,w,h)
    piece(stone,0,y,h,w+1,w+1,2)
    for i in range(-3,4):
        for s in [-1,1]:
            piece('513d34',s*w*.503,y+i*w*.125,4,.4,w*.066,h-6)
            for j in range(7,h-2,8):
                if (i+j//8)%3: piece(gold,s*(w*.5+.36),y+i*w*.125,j,.24,w*.055,2)
    for s in [-1,1]:
        piece(stone,0,y+s*w*.46,h,2,2,6)
piece(stone,0,0,126,9,9,12,8,.42)
piece(gold,0,0,138,3,3,26,8)
save('moscow-spire')
