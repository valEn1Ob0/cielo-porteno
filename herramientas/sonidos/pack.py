import sys,subprocess,os,json,base64; sys.path.insert(0,'.')
import numpy as np
from an import load
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve
SR=32000; O='gse/package/public/sounds/'; A=O+'opengameart/'; Z=O+'freesound/'; C='CC0-Public-Domain-Sounds/'; E='f16/Sounds/Effects/'; H='f16/Sounds/'; T='f-14b/Sounds/'; BF=C+'75-cc0-breaking-falling-hit-sfx/bfh1_'
used=set()
def L(f,a=0,b=None,r=1.0,v=1.0):
    used.add(f); x=load(f,int(SR/r)).astype(np.float64); s=int(a*SR/1); x=x[s:] if b is None else x[s:int(b*SR)]; return x/max(1e-6,np.abs(x).max())*v
def filt(x,lo=None,hi=None):
    if lo: x=sosfilt(butter(2,lo,'hp',fs=SR,output='sos'),x)
    if hi: x=sosfilt(butter(2,hi,'lp',fs=SR,output='sos'),x)
    return x
def mix(*q):
    n=max(int(t*SR)+len(x) for t,x in q); o=np.zeros(n)
    for t,x in q: i=int(t*SR); o[i:i+len(x)]+=x
    return o
def fo(x,d=.15,i=.002):
    m=min(len(x),int(d*SR)); x=x.copy(); x[-m:]*=np.linspace(1,0,m)**1.5; k=max(1,int(i*SR)); x[:k]*=np.linspace(0,1,k); return x
def ex(x,k,t0=0): t=np.arange(len(x))/SR; return x*np.exp(-np.maximum(0,t-t0)*k)
def sat(x,g): x=x/np.abs(x).max(); return np.tanh(x*g)/np.tanh(g)
rg=np.random.default_rng(4)
def ir(d,k,hi): x=rg.standard_normal(int(d*SR)); t=np.arange(len(x))/SR; return filt(x,None,hi)*np.exp(-t*k)
def verb(x,d=1.6,k=3.2,hi=2600,w=.3):
    y=fftconvolve(x,ir(d,k,hi)); y/=np.abs(y).max(); z=np.zeros(len(y)); z[:len(x)]=x/np.abs(x).max(); return z+y*w
def lev(x,db): # nivel RMS para bucles
    x=x/np.sqrt((x**2).mean())*10**(db/20); p=np.abs(x).max(); return x/p*.98 if p>.98 else x
S={}
# --- bucles (con cola extra para el empalme)
S['mil']=(lev(L(H+'GEED/full_mil_aft_mono.wav'),-14),1,56)
S['abE']=(lev(L(H+'GEED/afterburner_exterior.wav',.3,5.6),-12),1,56)
S['abI']=(lev(L(H+'GEED/afterburner_interior.wav',.3,5.2),-14),1,40)
S['cabM']=(lev(L(H+'GEED/interior_full_mil_stereo.wav',.5,7),-14),1,40)
S['fresco']=(lev(filt(L(H+'GEED/mil_exterior.wav'),500),-17),1,72)
S['ralenti']=(lev(filt(L(H+'GEED/exterior_ground_idle_loop_mono.wav',1,6),300),-17),1,64)
S['viento']=(lev(L(H+'Timi/F-16_In_G-left.wav',1,8),-15),1,48)
S['rueda']=(lev(L(H+'ground_roll.wav'),-15),1,40)
S['bufet']=(lev(np.concatenate([L(H+'stall-buffet.wav')]*4),-16),1,40)
S['grunido']=(lev(L(H+'aim-9-growl.wav'),-15),1,48)
S['respira']=(lev(L(H+'breathing.wav'),-22),1,40)
S['ciudad']=(lev(L(Z+'traffic-5.mp3',.3,10.2),-17),1,48)
S['hinchada']=(lev(L(A+'crowd-1.mp3',1,13),-15),1,56)
ow=[L(A+f'ocean_wave-{i}.mp3') for i in (1,4,3,2)]; S['olas']=(lev(mix((0,fo(ow[0],1,.4)),(2.4,fo(ow[1],1,.5)),(4.8,fo(ow[2],.8,.5)),(6.2,fo(ow[3],.8,.4)),(1.3,.5*fo(ow[2],.8,.5))),-19),1,48)
S['lluvia']=(lev(L(A+'rain-2.mp3',.5,8),-17),1,56); S['parab']=(lev(L(E+'rain-windshield.wav'),-15),1,48)
S['fuego']=(lev(L(A+'campfire-1.mp3',.5,7.5),-20),1,48)
g=L(T+'M61A1.wav'); S['canon']=(lev(g,-9),1,72)
# --- golpes sueltos
S['canonFin']=(fo(ex(verb(g[:int(.05*SR)],1.5,4,3000,1.0),.6),.4),0,56)
S['tiro']=(fo(L(A+'gunshot-2.mp3',0,1.3),.4),0,56)
met=[C+'75-cc0-breaking-falling-hit-sfx/bfh1_metal_hit_02.ogg',C+'75-cc0-breaking-falling-hit-sfx/bfh1_metal_hit_04.ogg',C+'75-cc0-breaking-falling-hit-sfx/bfh1_metal_hit_06.ogg']
for i,f in enumerate(met): S[f'golpe{i}']=(fo(mix((0,L(f)),(0,.6*L(T+'fuselage-strike.wav')))),0,56)
expl=lambda r: L(E+'aircraft-explode.wav',r=r)
bg=lambda i,r: L(C+f'25-CC0-bang-sfx/{i}.ogg',r=r)
S['golpazo']=(fo(sat(mix((0,L(E+'aircraft-crash.wav')),(0,.8*bg('cannon_03',.7)),(.03,.45*L(C+'100-CC0-wood-metal-SFX/metal_slam_01.ogg',r=.7)),(.25,.3*L(A+'chain-2.mp3',r=.8)),(.1,.35*L(BF+'metal_falling_01.ogg',r=.75))),1.5),.5),0,56)
rocks=lambda n,t0,t1,r0,r1,v,seed: [(q.uniform(t0,t1),v*q.uniform(.3,1)*L(BF+f'rock_falling_0{q.integers(1,10)}.ogg',r=q.uniform(r0,r1))) for q in [np.random.default_rng(seed)] for _ in range(n)]
th6=L(E+'thunder6.wav'); th7=L(E+'thunder7.wav')
S['boom0']=(fo(sat(mix((0,expl(1.)),(0,.7*bg('cannon_05',.6)),(.12,.42*ex(filt(th7[int(.6*SR):int(4.6*SR)],None,900),.7)),*rocks(9,.5,2.4,.6,.9,.10,1)),1.7),.9),0,64)
S['boom1']=(fo(sat(mix((0,expl(.82)),(0,.8*bg('bang_03',.7)),(.02,.6*bg('fw_01',.55)),(.15,.4*ex(filt(th6[int(.4*SR):int(4.4*SR)],None,900),.7)),*rocks(9,.5,2.6,.5,.9,.10,2)),1.7),.9),0,64)
S['boom2']=(fo(sat(mix((0,expl(.68)),(0,.8*bg('cannon_02',.5)),(.05,.6*L(C+'100-CC0-SFX/explosion.ogg',r=.5)),(.2,.5*ex(filt(th7[int(1*SR):int(5.4*SR)],None,700),.6)),*rocks(12,.6,3,.5,.8,.12,3)),1.8),1),0,64)
S['misil']=(fo(mix((0,.9*fo(L(H+'cruise-missile-launch.wav',0,3.6),1.5)),(0,.7*L(H+'hydra70.wav'))),1.2),0,64)
S['cohete']=(lev(L(H+'missile.wav',1,5),-15),1,56)
S['bengala']=(fo(mix((0,L(H+'Effects/cmds-release.wav')),(.02,.5*L(H+'flare.wav')),(.02,.25*filt(L(A+'hiss-1.mp3'),1500))),.2),0,56)
S['tren']=(fo(mix((0,L(H+'gear-open.wav')),(.7,.7*fo(L(H+'gear-transit.wav',0,2.2),.3,.3)),(2.6,1.1*L(H+'gear-lock.wav'))),.3),0,48)
S['goma']=(fo(mix((0,L(T+'tyre-squeal.wav')),(0,.8*L(H+'touchdown.wav')),(.02,.35*L(Z+'tire_skid-1.mp3',0,.7))),.2),0,56)
S['cable']=(fo(mix((0,.9*L(H+'touchdown.wav')),(.02,.7*ex(L(T+'fuselage-scrape.wav',r=1.2),1.2)),(.05,.5*ex(L(T+'tyre-squealing-sideslip.wav',r=.8),1)),(.3,.35*L(A+'chain-1.mp3'))),.4),0,56)
hs=filt(L(A+'hiss-3.mp3',r=.8),200); hs=np.tile(hs,8)[:int(2.05*SR)]
S['catapulta']=(fo(sat(mix((0,.8*L(H+'boom_contact.wav')),(0,.75*hs/np.abs(hs).max()*np.linspace(.35,1,len(hs))),(0,.5*L(H+'exhaust_loop.wav',0,2.05)*np.linspace(.4,1,int(2.05*SR))),(2.0,1.2*L(C+'100-CC0-wood-metal-SFX/metal_slam_01.ogg',r=.5)),(2.0,1.*bg('cannon_03',.6))),1.4),.5),0,56)
S['agua']=(fo(mix((0,L(E+'aircraft-water-crash.wav',0,3)),(.05,.4*L(C+'40-cc0-water-splash-slime-sfx/splash_01.ogg',r=.6)),(.3,.3*L(A+'ocean_wave-4.mp3'))),.6),0,56)
S['trueno0']=(fo(mix((0,.8*bg('fw_01',.7)),(0,th7[int(.75*SR):int(8.5*SR)])),1.5),0,40)
S['trueno1']=(fo(L(E+'thunder4.wav',.5,10),2),0,32); S['trueno2']=(fo(L(E+'thunder6.wav',.4,8.5),1.5),0,40)
S['bang']=(fo(L(T+'engine-tf-30-compressor-stall.wav')),0,48)
S['eyec']=(fo(mix((0,.9*bg('cannon_03',.9)),(.0,.7*L(H+'f16_canopy_lock.wav',0,.5)),(.15,L(H+'hydra70.wav',r=.6)),(.2,.7*fo(L(H+'cruise-missile-launch.wav',0,1.3),.5)),(1.2,.45*fo(L(A+'whoosh-3.mp3',r=.6),.3)))[:int(2.7*SR)],.5),0,56)
S['roto0']=(fo(mix((0,L(BF+'rock_breaking_02.ogg',r=.75)),(.0,.7*L(A+'ground_slam-1.mp3',r=.8)),*rocks(7,.05,.9,.7,1.1,.6,5),(.05,.35*L(BF+'glass_breaking_06.ogg'))),.4),0,56)
S['roto1']=(fo(mix((0,L(A+'ground_slam-2.mp3',r=.7)),(.0,.6*L(BF+'rock_breaking_03.ogg',r=.7)),*rocks(7,.05,1.1,.6,1.,.6,6),(.1,.4*L(BF+'glass_falling_02.ogg'))),.4),0,56)
rum=filt(L(E+'thunder5.wav',1,7.5),30,700)
def der(seed,d): 
    env=np.interp(np.arange(len(rum))/SR,[0,.5,1.6,d,d+1.8],[.25,.8,1,.55,0]); q=np.random.default_rng(seed)
    return fo(sat(mix((0,1.1*rum*env),(.15,.6*L(E+'aircraft-crash.wav',r=.6)),(1.0,.7*L(E+'aircraft-crash.wav',r=.45)),*[(q.uniform(0,d),q.uniform(.3,.8)*L(A+f'ground_slam-{q.integers(1,6)}.mp3',r=q.uniform(.45,.8))) for _ in range(9)],*rocks(34,.1,d+1.2,.5,1.,.42,seed+9),*[(q.uniform(0,d*.7),.22*L(BF+f'glass_breaking_0{q.integers(1,7)}.ogg')) for _ in range(4)],(.6,.3*L(BF+'metal_falling_01.ogg',r=.6)),(1.6,.3*L(C+'100-CC0-wood-metal-SFX/metal_falling_01.ogg',r=.6))),1.6),1.2)
S['derrumbe0']=(der(21,2.6),0,56); S['derrumbe1']=(der(33,3.4),0,56)
S['choque']=(fo(L(A+'car_crash-1.mp3'),.2),0,56)
al=L(A+'car_horn-1.mp3'); S['alarma']=(fo(np.concatenate([np.concatenate([fo(al[:int(.32*SR)],.03),np.zeros(int(.22*SR))]) for _ in range(6)]),.05),0,40)
S['sirena']=(fo(L(A+'siren-1.mp3',3.2,7.2),.6,.3),0,40)
S['ex14']=(lev(L(T+'engine-jet-exhaust.wav'),-14),1,48); S['ab14']=(lev(L(T+'engine-jet-afterburner.wav'),-13),1,48)
S['suelta']=(fo(L(H+'gbu_release.wav',0,1.1),.3),0,40); S['cohetes']=(fo(mix((0,L(H+'hydra70.wav')),(.05,.5*fo(L(H+'cruise-missile-launch.wav',.1,1.1),.6))),.4),0,56)
os.makedirs('mp3',exist_ok=True); J={}; tot=0
for k,(x,loop,br) in S.items():
    if not loop: x=x/np.abs(x).max()*.92
    p=f'mp3/{k}.mp3'; r=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',f'{br}k',p],input=x.astype(np.float32).tobytes(),capture_output=True); assert r.returncode==0,r.stderr
    b=open(p,'rb').read(); tot+=len(b); J[k]=base64.b64encode(b).decode(); print(f'{k}:{len(x)/SR:.1f}s',end=' ')
json.dump(J,open('/root/sim/snd.json','w')); print('\ntotal KB',tot//1024,'base64',os.path.getsize('/root/sim/snd.json')//1024); open('usados.txt','w').write('\n'.join(sorted(used)))
