# Three instrumental cues. All oscillators, percussion and effects generated here.
# Run from the repository root with Python, NumPy, SciPy and FFmpeg.
# python scripts/render-score.py 0   (also 1 and 2)
from pathlib import Path
import subprocess
import sys
import tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile
sr=32000
j=int(sys.argv[1])
if j not in range(3):
 raise SystemExit('Choose 0 (Apex 95), 1 (Bayside) or 2 (Midnight Run)')
rng=np.random.default_rng(349+j*137)
bpm=[142,128,156][j]; base=[31,30,29][j]
q=60/bpm/4; bars=56 if j!=1 else 48
duration=bars*16*q
N=int(sr*duration)
track=[np.zeros((N,2),dtype=np.float32) for i in range(5)]
freq=lambda a:440*2**((a-69)/12)
T=lambda d:np.arange(round(d*sr))/sr
s=lambda a:np.sin(2*np.pi*a)
def filt(a,f,kind='low',order=2):
 return signal.sosfilt(signal.butter(order,f,kind,fs=sr,output='sos'),a,axis=0)
def add(group,t,sig,amp=1,pan=0):
 k=round(q*t*sr)
 if k>=N:return
 if k<0:sig=sig[-k:];k=0
 sig=sig[:N-k]
 track[group][k:k+len(sig),0]+=sig*amp*np.sqrt(1-pan)
 track[group][k:k+len(sig),1]+=sig*amp*np.sqrt(1+pan)
def noise(t):return rng.normal(size=len(t))
t=T(.38);kick=np.tanh(2.1*(s((52+j*2)*t-4.9*np.exp(-35*t)-.46*np.exp(-250*t))*np.exp(-15*t)+noise(t)*.23*np.exp(-470*t)))*np.minimum(1,t*3600)
t=T(.39);clap=filt(noise(t),[850,10400],'band')*(.3*np.exp(-12*t)+np.exp(-66*t)+sum(.7*np.exp(-95*abs(t-k)) for k in [.012,.024,.038]))
snare=np.tanh(1.34*(s(194*t-.74*np.exp(-46*t))*np.exp(-22*t)+clap*.69+filt(noise(t),[285,2400],'band')*np.exp(-16*t)))
t=T(.43);metal=np.prod([np.sign(s(f*t)) for f in [650,981,1543]],axis=0)
hat=filt(noise(t)+metal*.39,6800,'high')*np.exp(-56*t)
opened=filt(noise(t)+metal*.21,[4800,13200],'band')*np.exp(-11*t)
t=T(.18);rim=filt(noise(t)*.24+s(701*t)+.64*s(1280*t),480,'high')*np.exp(-62*t)
def bass(note,n,glide):
 t=T(n*q);f=freq(base+note)
 phase=f*t-.8*np.exp(-44*t)
 if glide:
  x=np.clip(t-t[-1]+q*1.35,0,None)
  phase+=.5*f*x*x/(q*1.35)
 body=s(phase)+s(phase*1.999)*.235+s(phase*3.003)*.105
 return np.tanh(body*[2.4,1.67,3.8][j])*np.minimum(t*220,1)*np.minimum(1,(t[-1]-t)*68)*np.exp(-.8*t)
def bell(note):
 t=T(.63);f=freq(base+note+36)
 a=s(t*f-.05*np.exp(-99*t));b=s(t*f*1.482+.04)
 body=np.tanh(((a+.67*b)*1.8+np.sign(b)*.36+s(t*f*3.04)*.55*np.exp(-27*t)+noise(t)*.12*np.exp(-67*t)))*np.exp(-t*[10,7,13][j])
 return filt(body,5400,'low')*np.minimum(1,t*900)
patterns=[[(0,12),(3,7),(6,12),(8,15),(10,14),(14,7)],[(0,7),(2,12),(5,14),(8,15),(11,19),(14,12)],[(0,0),(2,12),(3,12),(6,10),(8,7),(9,8),(12,7),(14,3)]]
roots=[[0,0,-2,-4],[0,-5,-2,-4],[0,3,-2,-4]][j]
kicks=[[0,6,8,11],[0,4,8,12],[0,3,7,10,14]][j]
duck=np.ones(N)
for b in range(bars):
 st=16*b
 rise=b in [3,19,27,bars-5];quiet=20<=b<24 or b<2 or b>=bars-2
 theme=roots[(b//2)%4];r=theme
 if not quiet:
  hits=([0,8] if b<4 or b>=bars-4 else kicks[:])
  if b%8==7:hits=[0,5,8,11,14,15]
  for i in hits:
   if rise and i>9:continue
   add(0,st+i,kick,.91)
   k=int((st+i)*q*sr);env=.18+.82*(1-np.exp(-np.maximum(0,T(.32)-.035)*14))
   duck[k:k+len(env)]=np.minimum(duck[k:k+len(env)],env)
  for i in [4,12] if j!=2 else [8]:
   add(0,st+i,snare,.51)
   add(0,st+i+.074,clap,.25,(-1)**b*.25)
  if b%4==3:add(0,st+15,snare,.21)
  if b>=4:
   notes=[0,6,11] if j==0 else [0,7,12] if j==1 else [0,3,7,10,14]
   for i,end in zip(notes,notes[1:]+[16]):
    if rise and i>9:continue
    add(1,st+i,bass(r+(12 if i==7 and b%2 else 0),end-i-.05,b%4==3 and end==16),.58)
 for i in range(0,16,2):
  add(0,st+i+.036*(i%4==2),hat,rng.uniform(.09,.17)*(.5 if quiet else 1),.18)
  if not quiet and i%4==2:add(0,st+i,opened,.097,-.24)
  if not quiet and i in [2,10] and b%2==1:add(0,st+i+1.12,rim,.117,.42)
  if (b%4==3 and i==14) or rise and i>7:
   for n in range(1,4):add(0,st+i+n*.5,hat,.112,-.41+n*.2)
 if rise:
  for i in range(8):add(0,st+8+i,snare,.06+.036*i,i*.05-.15)
 if b%8 in [0,4]:
  t=T(4.5*q*4);a=filt(noise(t),[1400,8000],'band')*np.exp(-3.3*t)
  add(4,st,a,.14,.12)
  if b>0:add(4,st-12,a[::-1],.145,-.31)
 if b%2==0:
  t=T(q*32);fade=np.minimum(1,t*4)*np.minimum(1,(t[-1]-t)*7)
  for n in [0,7,15 if r==0 else 16,22]:
   f=freq(base+r+24+n)
   for side in (-1,1):
    a=signal.sawtooth(6.283*t*f*(1+side*.0035),width=.72)
    add(3,st,filt(a,1200)*fade*(.69+.31*s(t*.61)),.074,side*.77)
 if 20<=b<24 or b>=bars-2:continue
 for i,n in patterns[j]:
  if b%2 and i>=8:n+=[-2,3,-5][j]
  if b%4==3 and i>=10:n=[15,12,10][j]
  if rise and i>9:continue
  if b<4 and i not in (0,6,8,11):continue
  if b%8==5 and i==0:n+=12
  add(2,st+i,bell(n),.221 if b>=4 else .143,(rng.random()-.5)*.24)
  if (12<=b<20 or 32<=b<40) and i in [0,8]:
   add(2,st+i+.031,bell(n+12),.086,-.24)
 if 8<=b<20 or 30<=b<bars-5:
  for i,n in enumerate([0,7,12,15]):
   t=T(q*2.7);f=freq(base+24+n+r);p=f*t
   add(3,st+2+4*i,(s(p+.26*s(p*2)*np.exp(-11*t))+.41*s(p*1.004))*np.exp(-10*t)*np.minimum(1,t*200),.18,(-1)**i*.5)
drums,sub,lead,pad,fx=track
for k in range(1,5):
 n=int(k*3*q*sr);fx[n:]+=lead[:-n,::(-1 if k%2 else 1)]*.32**k
for k in [2171,3201,4312,5545,6851,7799,9273,11321,14369]:
 fx[k:]+=lead[:-k]*.052
lead[:int(4*16*q*sr)]=filt(lead[:int(4*16*q*sr)],830)
out=np.tanh(1.22*(drums+(sub+lead+pad)*duck[:,None]+fx))
out[-sr:]*=np.linspace(1,0,sr)[:,None]
with tempfile.TemporaryDirectory() as tmp:
 path=Path(tmp)/'track.wav'
 wavfile.write(path,sr,(out*30600).astype('int16'))
 subprocess.run(['ffmpeg','-y','-v','error','-i',str(path),'-af',
                 'loudnorm=I=-15:LRA=7:TP=-1.4','-ar','32000','-b:a','96k',
                 f'public/sound/night-{j}.mp3'],check=True)
