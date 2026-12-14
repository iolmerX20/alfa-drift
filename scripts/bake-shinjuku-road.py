"""Generate road material, puddle response and ironwork in SHINJUKU metres.

The simulation and the shader read the same retention samples. This is a
rendering asset. It never changes race elevation, traction or collision.
Run with Python 3, numpy and scipy. No images or scene files are inputs.
"""
from pathlib import Path
import argparse
import gzip
import struct
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

W,H,S = 320,3072,256
DATA = Path(__file__).resolve().parents[1]/'public/art/metro/shinjuku-road.bin.gz'
# One record per 16 m cell starting at 80 m. x, station, diameter, atlas tile.
# Keep the entire footprint inside that cell so neighbouring samples agree.
LIDS = [
    (-2.03,92.45,.78,0), (5.71,108.36,.74,2), (-5.85,116.6,.68,3),
    (1.84,132.13,.77,0), (-6.39,148.72,.72,2), (2.43,163.32,.68,3),
    (-1.88,180.17,.77,2), (6.21,196.84,.77,0), (-5.4,214.65,.68,3),
    (.63,234.13,.78,0), (-2.18,249.35,.67,3), (4.92,262.97,.74,2),
    (-6.48,275.81,.72,0)
]

def smooth(a,b,t):
    v=np.clip((t-a)/(b-a),0,1)
    return v*v*(3-2*v)

def material():
    rng=np.random.default_rng(41176)
    x,s=np.meshgrid(((np.arange(W)+.5)/W-.5)*22,76+(np.arange(H)+.5)*208/H)
    def noise(dx,dy):
        a,b=round(208/dy)+5,round(22/dx)+5
        arr=rng.standard_normal((a,b))
        return map_coordinates(arr,[(s-76)/dy+2,(x+11)/dx+2],order=3,mode='nearest')
    wide=noise(2.4,5.1)
    small=noise(.54,.91)
    fleck=noise(.155,.233)
    haze=noise(5.3,17.)
    detail=noise(.074,.123)
    drift=.064*noise(1.3,7.3)+.014*small
    ax=np.abs(x)
    slope=.314159265*np.sin((s-35)*np.pi/210)
    # A shallow camber, two compacted ruts and a slight crown between them.
    across=np.abs(np.mod((x+drift)*.98+2.86,5.72)-2.86)
    rut=np.exp(-((across-.795)/.287)**2)
    crown=np.exp(-(across/.75)**2)
    oil=np.exp(-(across/.37)**2)
    shoulder=smooth(7.9,8.52,ax)
    seam=np.zeros_like(x)
    brightness=.54+.038*wide+.028*small+.018*fleck+.028*haze
    rough=.58+.054*wide+.043*small+.025*fleck+.052*haze
    # Depression in mm. Positive numbers hold water. Local drainage can
    # remove that water even in a low spot. Micro relief is shaded separately.
    mm=1.64+.81*wide+.37*small+.18*fleck+.46*haze
    mm+=1.46*rut-.42*crown+.27*np.abs(slope)*np.sign(x)
    mm+=1.79*np.exp(-((ax-8.47)/.42)**2)
    brightness-=.071*rut+.039*oil
    rough-=.147*rut+.051*oil
    edge=.009*fleck+.016*small+.016*detail
    # Longitudinal paving passes, with a different age on each side.
    for n,(x0,w,delta) in enumerate([(-7.82,.043,.012),(-3.04,.061,-.044),
            (-.26,.035,.063),(3.17,.059,-.036),(7.22,.053,.025)]):
        line=x-x0-.033*np.sin(s*.38+n)-edge
        weight=.68+.28*np.sin(.052*s+n)+.13*small
        seam=np.maximum(seam,(1-smooth(w*.16,w+.048,np.abs(line)))*weight)
        brightness+=delta*smooth(-.04,.04,line)
        rough+=delta*.7*smooth(-.04,.04,line)
    def box(cx,cz,w,h,slant,skew,bevel,wear):
        u=x-cx-skew*(s-cz)
        v=s-cz-slant*(x-cx)
        dx,dz=np.abs(u)-w*.5+bevel,np.abs(v)-h*.5+bevel
        return (np.minimum(np.maximum(dx,dz),0)+np.hypot(np.maximum(dx,0),np.maximum(dz,0))
                -bevel+wear*edge)
    # Irregular hand-placed resurfacing, narrow utility trenches and saw cuts.
    # x, station, width, length, skew of ends and sides, albedo, roughness, depth.
    patches=[
      ( 4.12, 89.2,3.8, 4.9, .06, .021,.405,.42,-.33),
      (-.94, 98.3,2.1, 4.4,-.14,-.024,.388,.49, .85),
      ( 5.54,107.2,1.8, 6.7, .07, .018,.62,.68, .47),
      (-4.12,112.3,7.2,  .5, .15, .005,.35,.47, .72),
      (-5.21,119.8,4.7,13.8,-.08, .012,.365,.43,-.43),
      ( 1.95,123.6,2.2, 2.8,-.14,-.028,.45,.61, .47),
      ( 1.42,132.3,4.4, 6.7, .09, .034,.335,.37,-.59),
      ( 6.31,141.4,2.6, 8.3, .12,-.042,.365,.36, .34),
      (-2.92,143.5,2.2, 2.6, .17,-.017,.61,.72, .46),
      (-6.18,148.3,1.8, 3.2,-.08, .012,.374,.47,-.15),
      ( 2.01,156.1,8.3, .62,-.13, .004,.365,.35, .59),
      (-1.62,167.3,3.7, 9.5,-.05,-.017,.447,.42, .41),
      ( 5.48,173.3,4.5, 6.2, .08,-.033,.344,.48,-.41),
      ( -.69,180.6,9.3, .95, .18, .008,.309,.39, .87),
      (-5.34,189.6,2.9, 3.4, .11, .047,.582,.77, .35),
      ( 1.66,194.7,2.4,10.7,-.14, .027,.393,.44, .67),
      ( 5.36,203.5,3.9,21.5, .08, .011,.331,.477,-.57),
      (-1.13,213.6,7.9, 1.3,-.05, .021,.38,.42, .58),
      (  .93,227.2,1.3, 5.9, .14,-.079,.317,.44, .45),
      (-4.71,237.8,4.6,11.3,-.08,-.026,.427,.43, .32),
      ( 4.68,247.5,2.7, 4.9,-.08, .051,.618,.68, .14),
      (-2.25,249.2,1.4, 2.5, .17, .026,.362,.48,-.51),
      ( 3.81,265.1,6.6, 8.1,-.12, .013,.395,.37,-.42),
      (-1.91,272.6,1.8, 4.1, .11,-.023,.417,.49, .34)]
    for i,(cx,cz,w,h,slant,skew,albedo,grit,sink) in enumerate(patches):
        signed=box(cx,cz,w,h,slant,skew,.078 if i%4 else .18,.73 if i%3 else 1.6)
        k=1-smooth(-.039,.044,signed)
        cut=1-smooth(.008,.101,np.abs(signed))
        milled=.012*np.sin((x-.017*s)*27)
        inside=albedo+.027*small+.013*fleck+.014*wide+milled
        brightness=brightness*(1-k)+k*(inside-.044*rut)
        rough=rough*(1-k)+k*(grit+.035*small+.018*fleck-.09*rut)
        mm+=k*sink+.43*cut
        seam=np.maximum(seam,cut*(.72+.091*fleck))
    # Branching sealed cracks. Each path is evaluated in a small bounding box.
    def crack(start,end,amp,radius,power=.91):
        x0,y0=start;x1,y1=end
        lo=max(0,int((min(y0,y1)-amp*4-76)*H/208)-2)
        hi=min(H,int((max(y0,y1)+amp*4-76)*H/208)+3)
        if hi<=lo:return
        sl=np.s_[lo:hi,:]
        u,v=x[sl]-x0,s[sl]-y0
        dx,dy=x1-x0,y1-y0
        length=np.hypot(dx,dy)
        a=np.clip((dx*u+dy*v)/(length*length),0,1)
        n=max(5,int(length*2.7))
        path=np.interp(a,np.linspace(0,1,n),np.r_[0,rng.normal(size=n-2),0])*amp
        path+=np.sin(a*np.pi)*(.033*detail[sl]+.045*fleck[sl])
        r=np.hypot(u-dx*a+dy/length*path,v-dy*a-dx/length*path)
        out=(1-smooth(.0,radius,r))*power
        seam[sl]=np.maximum(seam[sl],out)
        mm[sl]+=.3*out
    for i in range(39):
        xx=rng.uniform(-7.9,7.9);zz=rng.uniform(84,276)
        ex,ez=xx+rng.uniform(-1.6,1.6),zz+rng.uniform(2,8)
        if i%4==0:ex,ez=xx+np.sign(-xx)*rng.uniform(1,6),zz+rng.uniform(-.7,1.4)
        crack((xx,zz),(ex,ez),.067,.096)
        for j in range(1+i%3):
            a=rng.uniform(.13,.96)
            x0,y0=xx+(ex-xx)*a,zz+(ez-zz)*a
            crack((x0,y0),(x0+rng.uniform(-1,1),y0+rng.uniform(.1,1.3)),.038,.074,.64)
    # Local wheel depressions are interrupted by humps and shallow repairs.
    for xc,zc,rx,rz,k in [
      (-2.34,103.1,.71,2.4,2.3),(5.16,111.2,.65,2.9,2.1),(1.22,118.5,.74,3.2,2.5),
      (-4.41,128.6,1.3,3.6,2.2),(6.47,133.7,.76,4.1,2.15),(-.83,143.5,.86,2.5,2.31),
      (3.,149.4,.74,1.7,2.36),(-5.84,165.4,.98,3.7,2.2),
      (6.3,168.25,1.03,3.45,3.34),(1.01,177.64,.92,3.57,2.75),
      (-2.18,181.5,1.13,2.2,2.77),(5.63,188.4,.71,3.5,2.11),
      (-5.37,210.23,1.45,2.9,2.86),(-.52,224,.81,4.7,2.39),(2.17,236.34,.95,3.2,1.83),
      (-1.28,249.33,.79,3.85,2.28),(6.21,258.51,1.18,3.36,2.41)]:
        mm+=k*np.exp(-((x-xc+.066*small)/rx)**2-((s-zc)/rz)**2)
    # Service channel, jointed concrete and drains lower than the adjoining lane.
    curb=smooth(8.336,8.51,ax)
    slot=8.674
    gutter=smooth(8.43,8.47,ax)*(1-smooth(8.91,8.96,ax))
    grate=((s-86.-(x>0)*6.+8)%16)-8.
    mm+=gutter*.88
    mm-=4.8*np.exp(-((ax-slot)/.52)**2-(grate/1.49)**2)
    brightness=brightness*(1-curb)+curb*(.673+.03*small+.02*fleck-.183*gutter)
    rough=rough*(1-curb)+curb*(.68+.037*small-.23*gutter)
    seam=np.maximum(seam,.86*(1-smooth(.0,.069,np.abs(ax-8.42))))
    seam=np.maximum(seam,.68*curb*(1-smooth(.01,.072,np.abs(((s+1.63)%3.2)-1.6))))
    for cx,cz,diam,index in LIDS:
        d=np.hypot(x-cx,s-cz)-diam*.5
        ring=np.exp(-(d/.094)**2)
        mm+=1.12*ring-.38*(d<0)
        seam=np.maximum(seam,.81*ring)
        brightness-=.036*ring
    # R: local water retention; G: diffuse value; B: perceptual roughness;
    # A: bitumen seam coverage. Quantise to useful precision before packing.
    channels=[np.clip(mm/5.65,0,1),brightness,rough,seam]
    field=np.stack([np.rint(np.clip(a,0,1)*bits)*(255/bits) for a,bits in zip(channels,[63,31,31,15])],axis=-1)
    return np.rint(field).astype('u1')

def casting(index):
    """Sample cast-iron height profiles and derive bevel normals analytically."""
    g=(np.arange(S)+.5)/S-.5
    x,y=np.meshgrid(g,g)
    r=np.hypot(x,y)
    angle=np.arctan2(y,x)+np.pi/2
    def rim(d,width):return 1-smooth(width-.002,width+.003,np.abs(d))
    def ring(d,width):return rim(r-d,width)
    def disk(rad):return 1-smooth(rad-.002,rad+.002,r)
    def box(w,h,rad=.012,x=x,y=y):
        dx,dz=np.abs(x)-w+rad,np.abs(y)-h+rad
        v=np.minimum(np.maximum(dx,dz),0)+np.hypot(np.maximum(dx,0),np.maximum(dz,0))-rad
        return 1-smooth(-.002,.002,v)
    def studs(t,n,rad,phase=.0):
        a=((angle+phase+np.pi/n)%(2*np.pi/n))-np.pi/n
        return 1-smooth(rad-.002,rad+.002,np.hypot(r*np.cos(a)-t,r*np.sin(a)))
    def lines(axis,pitch,w):return rim((axis+pitch*.5)%pitch-pitch*.5,w)
    if index in (0,2):
        mask=disk(.482)
        rim1=ring(.411,.014)+ring(.366,.006)+ring(.456,.005)
        bolts=studs(.43,8,.014,.196)
        holes=studs(.306,2,.022,np.pi*.5)
        height=.004*(ring(.473,.008)+ring(.386,.009)+ring(.353,.007))-.008*rim1
        height+=bolts*.006-.018*holes
        light=.365-.212*rim1+.32*bolts-.346*holes+.18*ring(.476,.004)
        if index==0:
            # Petals, centre and concentric interrupted ribs.
            petal=angle%(.4*np.pi)-np.pi*.2
            ell=np.hypot((r*np.cos(petal)-.142)/.086,r*np.sin(petal)/.052)
            groove=rim(ell-1,.092)
            blossom=1-smooth(.91,1.,ell)
            centre=ring(.054,.009)+disk(.022)
            detail=centre+.82*blossom+ring(.244,.006)
            ribs=.73*lines(r,.039,.004)*disk(.352)*(1-disk(.246))
            cross=.76*rim(np.sin(18*angle+.88),.17)*disk(.352)*(1-disk(.243))
            height+=.005*(detail+ribs+cross)-.004*groove
            light+=.17*(detail+ribs+cross)-.22*groove
        else:
            tread=(lines(x+y,.067,.006)+lines(y-x,.067,.006))*disk(.344)
            tread=np.maximum(tread*(1-disk(.102)),ring(.107,.01)+ring(.082,.005)+studs(.05,5,.009))
            height+=.004*tread
            light+=.185*tread
    elif index==1:
        mask=box(.475,.481,.024)
        opening=box(.413,.433,.011)
        bars=np.maximum(lines(y,.076,.0105),lines(x,.249,.022))
        aperture=opening*(1-bars)
        bolts=box(.013,.009,.006,np.abs(x)-.436,np.abs(y)-.44)
        lip=mask-box(.458,.47,.02)
        height=.003*mask-.027*aperture+.003*bars*opening-.006*lip+.004*bolts
        light=.39-.382*aperture+.18*bars*opening-.196*lip+.34*bolts
    else:
        mask=box(.47,.47,.035)
        groove=(mask-box(.453,.453,.024))+(box(.42,.42,.019)-box(.401,.401,.014))
        tread=lines(x+.36*y*np.sign(x),.053,.009)*box(.342,.34)
        bolts=box(.014,.014,.009,np.abs(x)-.373,np.abs(y)-.371)
        handle=box(.075,.019,.016,x,np.abs(y)-.28)
        height=.003*tread-.008*groove+.004*bolts-.016*handle
        light=.38+.21*tread-.25*groove+.27*bolts-.45*handle
    height=gaussian_filter(height*mask,.88)
    dy,dx=np.gradient(height)
    a=1/np.sqrt(1+(dx*S)**2+(dy*S)**2)
    channels=[.5-.5*a*dx*S,.5-.5*a*dy*S,light*mask,mask]
    return np.rint(np.clip(np.stack(channels,-1),0,1)*255).astype('u1')

def encode(data,terrain):
    # Planar scanlines predict adjacent material samples more accurately
    # than interleaving four independent streams. Preserve decoded RGBA8.
    blobs=[]
    for i,channel in enumerate(data.transpose(2,0,1)):
        if terrain:
            n=[63,31,31,15][i]
            packed=np.rint(channel.astype('f8')*n/255).astype('u1')
            packed[1:]-=packed[:-1].copy()
        else:
            packed=channel.copy()
        blobs.append(packed.tobytes())
    return b''.join(blobs)

def build(file):
    field=material()
    atlas=np.concatenate([np.concatenate([casting(n),casting(n+1)],axis=1) for n in (0,2)])
    header=struct.pack('<4sHHHHI',b'R4S2',W,H,S*2,S*2,len(LIDS))
    raw=header+np.array(LIDS,dtype='<f4').tobytes()+encode(field,True)+encode(atlas,False)
    blob=gzip.compress(raw,compresslevel=9,mtime=0)
    file.write_bytes(blob)
    print(file.name,len(blob),'bytes',len(raw),'unpacked')
    print('depth, albedo, roughness, seam percentiles',np.percentile(field,[5,50,80,95],axis=(0,1)))
if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--out',type=Path,default=DATA)
    build(args.parse_args().out)
