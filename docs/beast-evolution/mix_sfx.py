import numpy as np,subprocess,re
sr=44100
def load(f):
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout
    return np.frombuffer(raw,dtype=np.float32).copy()
def write(y,path):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-ac','2','-c:a','libmp3lame','-b:a','128k',path],input=y.astype(np.float32).tobytes(),check=True)
def lufs(y):
    out=subprocess.run(['ffmpeg','-hide_banner','-nostats','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','ebur128=peak=true','-f','null','-'],input=y.astype(np.float32).tobytes(),capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',out)[-1])
def norm(y,target=-14.5,ceil=0.84):
    y=y*10**((target-lufs(y))/20); pk=np.abs(y).max()
    return y*(ceil/pk) if pk>ceil else y
rs_b=load('sfx_cand/rs_b.mp3'); rs_a=load('sfx_cand/rs_a.mp3'); ev=load('sfx_cand/ev_a.mp3'); lv=load('sfx_cand/lv_a.mp3')
lv=lv[:sr].copy(); n=int(sr*0.12); lv[-n:]*=np.linspace(1,0,n)
write(norm(np.tanh(lv*1.5)/np.tanh(1.5)),'sfx_beast_levelup.mp3')
m=min(len(rs_a),len(rs_b)); rise=(rs_b[:m]+0.45*rs_a[:m])[int(0.15*sr):].copy()
n=int(sr*0.03); rise[-n:]*=np.linspace(1,0,n)
y=np.zeros(int(sr*2.6),np.float32); y[:len(rise)]+=rise*0.85
off=int(1.05*sr); burst=ev[:int(sr*1.5)].copy(); n=int(sr*0.6); burst[-n:]*=np.linspace(1,0,n)**1.5
k=int(0.01*sr); burst[:k]*=np.linspace(0,1,k)
y[off:off+len(burst)]+=burst
yn=norm(np.tanh(y*1.9)/np.tanh(1.9)); write(yn,'sfx_beast_evolve.mp3')
for f in ['sfx_beast_levelup.mp3','sfx_beast_evolve.mp3']:
    z=load(f); print(f,round(len(z)/sr,2),'I',lufs(z),'peak dB',round(float(20*np.log10(np.abs(z).max())),1))
env=np.array([np.sqrt(np.mean(yn[i:i+4410]**2)) for i in range(0,len(yn)-4410,4410)])
print('evolve rms/0.1s dB',[round(float(20*np.log10(e+1e-9))) for e in env])
