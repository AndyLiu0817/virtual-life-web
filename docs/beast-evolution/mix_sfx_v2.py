# sfx_beast_evolve v2 = riser rs_b (only, no rs_a) + burst ev_b, stereo preserved.
# Burst loud-point aligned to 1.35 s; ~0.6 s tail fade; -15 LUFS; peak <= -3 dBFS.
import numpy as np,subprocess,re
sr=44100
def load(f):
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(sr),'-'],capture_output=True).stdout
    return np.frombuffer(raw,dtype=np.float32).reshape(-1,2).copy()
def write(y,path):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','128k',path],input=y.astype(np.float32).tobytes(),check=True)
def probe(path):
    out=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',path,'-af','ebur128=peak=true','-f','null','-'],capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',out)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS',out)[-1])
def loudpoint(z,win=0.05):
    m=z.mean(1) if z.ndim==2 else z
    w=int(sr*win); hop=int(sr*0.005)
    env=np.array([np.sqrt(np.mean(m[i:i+w]**2)) for i in range(0,len(m)-w,hop)])
    e2=env**2; sel=e2>=e2.max()*10**(-0.3)
    t=np.arange(len(env))*hop/sr+win/2
    return (t[sel]*e2[sel]).sum()/e2[sel].sum()

rs=load('sfx_cand/rs_b.mp3'); ev=load('sfx_cand/ev_b.mp3')
rise=rs[int(0.15*sr):].copy()                     # same 0.15 s leading trim as v1
n=int(sr*0.03); rise[-n:]*=np.linspace(1,0,n)[:,None]
lp=loudpoint(ev); off=1.35-lp
print('ev_b loud-point in source %.3f s -> burst placed at %.3f s'%(lp,off))
y=np.zeros((int(sr*2.6),2),np.float32); y[:len(rise)]+=rise*0.85
burst=ev.copy(); k=int(0.01*sr); burst[:k]*=np.linspace(0,1,k)[:,None]
o=int(round(off*sr)); seg=burst[:len(y)-o]; y[o:o+len(seg)]+=seg
n=int(sr*0.6); y[-n:]*=(np.linspace(1,0,n)**1.5)[:,None]
y=np.tanh(y*1.9)/np.tanh(1.9)
out='sfx_beast_evolve.mp3'
for it in range(4):
    write(y,out); I,P=probe(out); print('iter',it,'I',I,'peak',P)
    if abs(I+15.0)<=0.1 and P<=-3.0: break
    g=-15.0-I
    if P+g>-3.0: g=-3.1-P
    y=y*10**(g/20)
