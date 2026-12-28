import subprocess,numpy as np,sys,os,glob
def load(f,sr=44100):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True); return np.frombuffer(r.stdout,np.float32)
def info(f):
    x=load(f); 
    if len(x)<500: return f'{f} vacio'
    n=len(x)/44100; S=np.abs(np.fft.rfft(x*np.hanning(len(x))))**2; fr=np.fft.rfftfreq(len(x),1/44100); T=S.sum(); c=(S*fr).sum()/T; b=[S[(fr>=a)&(fr<z)].sum()/T*100 for a,z in [(0,120),(120,500),(500,2000),(2000,6000),(6000,22050)]]
    w=np.array([np.sqrt((x[i:i+2205]**2).mean()) for i in range(0,len(x)-2204,2205)]) if len(x)>2205 else np.array([1]); 
    return f"{f[-58:]:58s} {n:6.2f}s pk{np.abs(x).max():.2f} rms{20*np.log10(np.sqrt((x**2).mean())+1e-9):6.1f} var{(20*np.log10(w.max()/(np.median(w)+1e-6))):5.1f} c{c:6.0f} {[int(round(v)) for v in b]}"
if __name__=='__main__':
    for f in sys.argv[1:]: print(info(f))
