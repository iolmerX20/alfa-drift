"""Daybreak. Original 12-beat cue for the exit ramps, no external samples.
Run from the root with NumPy, SciPy and FFmpeg.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal

RATE = 44100
LENGTH = 8.6
BEAT = 60/86
rng = np.random.default_rng(116)
mix = np.zeros((round(LENGTH*RATE),2))
def seconds(n):
    return np.arange(round(RATE*n))/RATE

def add(wave, beat, level, pan=0):
    start = int((.013+beat*BEAT)*RATE)
    length = min(len(wave),len(mix)-start)
    mix[start:start+length] += wave[:length,None]*level*np.sqrt([1-pan,1+pan])

def noise(t, low, high):
    filt = signal.butter(2,[low,high],btype='bandpass',fs=RATE,output='sos')
    return signal.sosfilt(filt,rng.standard_normal(len(t)))

def piano(note,beat,volume,hold=2.35):
    t = seconds(hold+.75)
    hz = 440*2**((note-69)/12)
    hit = noise(t,520,3700)*np.exp(-65*t)*.071
    # Coupled strings with small tuning offsets, stretched partials,
    # separate hammer and damper envelopes.
    for i,level in enumerate([1,.57,.29,.118,.074,.044,.036,.012,.014,.006],1):
        a = 2*np.pi*hz*i*np.sqrt(1+.000079*i*i)*t
        decay = .82+.21*i+hz*.00085
        wave = np.sin(a)+.38*np.sin(a*1.00117+.094)+.29*np.sin(a*.99907)
        hit += level*wave*(np.exp(-decay*t)+.18*np.exp(-decay*.41*t))
    add(hit*(1-np.exp(-420*t))*np.exp(-np.maximum(t-hold,0)*7.4),
        beat,volume*.084,np.clip((note-62)/48,-.56,.52))

def strings(note,beat,volume,pan):
    t = seconds(3.2)
    hz = 440*2**((note-69)/12)
    for detune in [-.0029,.0019,.00025]:
        phase = 2*np.pi*rng.random()
        cycle = 2*np.pi*hz*(1+detune)*t+.12*np.sin(2*np.pi*5.2*t+phase)
        voice = sum(np.sin(i*cycle+phase)/i**1.52 for i in range(1,9))
        envelope = (1-np.exp(-4.1*t))*np.exp(-2.87*np.maximum(t-1.42,0))
        add(voice*envelope,beat,volume*.016,pan+rng.uniform(-.26,.26))

# Three-quarter time. Suspensions resolve as the camera clears the median.
for bar,(root,chord) in enumerate([(41,[53,60,64,69]),(40,[52,57,60,67]),
                                  (38,[50,57,64,65]),(36,[48,55,62,64])]):
    at = 3*bar
    piano(root,at,.97)
    piano(root+7,at+.51,.43)
    for i,n in enumerate(chord):
        piano(n,at+.038*i,.44-.02*i)
        strings(n,at,.59+.14*bar,[-.27,.41,-.49,.17][i])
    piano(chord[1],at+1.48,.41)
    piano(chord[2],at+2.01,.36)
    t = seconds(2.62)
    sub = np.sin(2*np.pi*440*2**((root-81)/12)*t)
    add(sub*(1-np.exp(-11*t))*np.exp(-t*1.44),at,.096)
for b,n,v in [(0,76,1),(.98,81,.78),(1.54,79,.64),(2.5,72,.72),
              (3,76,.99),(4.5,74,.68),(5,72,.79),(6,69,.85),(6.48,72,.51),
              (7,77,.86),(7.98,76,.62),(8.56,74,.54),(9,67,.83),
              (9.04,76,.71),(10,72,.66),(10.53,79,.37)]:
    piano(n,b,v)
# Soft low-end pulse and brushed backbeat.
for b in (3,5.5,6,8.5,9):
    t = seconds(.64)
    add(np.sin(2*np.pi*(53*t+1.1*(1-np.exp(-32*t))))*np.exp(-8*t),b,.155)
for b in (4,7):
    t = seconds(.44)
    add(noise(t,830,5500)*np.exp(-17*t),b,.059,.18)
for b in np.arange(3,9,.5):
    t = seconds(.11)
    add(noise(t,7400,14200)*np.exp(-53*t),b,.021 if b%1 else .014,-.4)

# Stereo room reflections and long diffuse tail.
for ch in range(2):
    t = seconds(2.28)
    impulse = noise(t,170,5560)*np.exp(-t*2.7)*(1-np.exp(-22*t))
    impulse /= np.linalg.norm(impulse)
    for dt,amount in [(.022,.31),(.039,.26),(.068,.17),(.118,.13)]:
        impulse[int(RATE*dt*(1.03 if ch else 1))] += amount
    mix[:,ch] += .32*signal.fftconvolve(mix[:,ch],impulse)[:len(mix)]
mix *= np.clip((LENGTH-seconds(LENGTH))/.92,0,1)[:,None]**1.5
mix = np.tanh(mix*1.71)
mix *= .89/np.max(abs(mix))
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(RATE),
                '-ac','2','-i','-','-map_metadata','-1','-b:a','192k',
                '-metadata','title=Daybreak','-metadata','artist=Alfa Drift',
                str(Path('public/sound/daybreak.mp3'))],
               input=mix.astype('<f4').tobytes(),check=True)
