import numpy as np, json, math, sys
from PIL import Image, ImageFilter
rng = np.random.default_rng(7)

def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16) for i in (0,2,4)],np.float32)/255
GOLD_L, GOLD, GOLD_D = hexc('#fff0b0'), hexc('#f6c64b'), hexc('#c98a22')
# light / mid / deep per element (base colours from src/data/beasts.ts elementColors)
PAL = {
 'white':   (hexc('#ffffff'), hexc('#ffffff'), hexc('#ffffff')),
 'fire':    (hexc('#ffe2b0'), hexc('#ff8a4a'), hexc('#e8613a')),
 'water':   (hexc('#e0f4ff'), hexc('#6cc1ff'), hexc('#3a8de8')),
 'wood':    (hexc('#eaffd2'), hexc('#8be07a'), hexc('#4caf50')),
 'thunder': (hexc('#fff8c8'), hexc('#ffe066'), hexc('#f2c230')),
 'earth':   (hexc('#ffecc8'), hexc('#d9a366'), hexc('#a07040')),
}
SS = 2  # supersample

def grid(S):
    y,x = np.mgrid[0:S,0:S].astype(np.float32)
    x=(x+0.5)/S*2-1; y=(y+0.5)/S*2-1
    return x,y
def sstep(a,b,x):
    t=np.clip((x-a)/(b-a+1e-9),0,1); return t*t*(3-2*t)
def over(dst,src):  # premultiplied float RGBA
    return src + dst*(1-src[...,3:4])
def mk(color,alpha):  # straight colour (H,W,3) or (3,), alpha (H,W) -> premult
    a=np.clip(alpha,0,1)[...,None]
    c=np.broadcast_to(color,(a.shape[0],a.shape[1],3))
    return np.concatenate([c*a,a],-1).astype(np.float32)
def save(arr,path,S=None):
    a=arr[...,3:4]; rgb=np.where(a>1e-4,arr[...,:3]/np.maximum(a,1e-4),0)
    out=np.clip(np.concatenate([rgb,a],-1),0,1)
    im=Image.fromarray((out*255+0.5).astype(np.uint8),'RGBA')
    if S and im.size[0]!=S: im=im.resize((S,S),Image.LANCZOS)
    im.save(path,optimize=True)
def down(arr,S):  # downsample premult arr then keep premult
    h=arr.shape[0]; f=h//S
    return arr.reshape(S,f,S,f,4).mean((1,3))

def shade_clay(height,col_l,col_m,col_d,grain=0.0,light=(-0.45,-0.6,0.66),spec=0.55):
    """height map (0..1, 0 outside) -> RGB colour with soft clay shading"""
    gy,gx=np.gradient(height)
    K=0.05*height.shape[0]
    nx,ny,nz=-gx*K,-gy*K,np.ones_like(height)
    if grain:
        n=rng.normal(0,grain,height.shape).astype(np.float32)
        from scipy.ndimage import gaussian_filter
        n=gaussian_filter(n,1.5)*6
        nx=nx+n; ny=ny+np.roll(n,3,0)
    ln=np.sqrt(nx**2+ny**2+nz**2); nx,ny,nz=nx/ln,ny/ln,nz/ln
    L=np.array(light,np.float32); L/=np.linalg.norm(L)
    d=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1)
    t=d[...,None]
    base=col_d*(1-t)+col_m*t
    base=base+(col_l-base)*np.clip((d-0.72)*3.2,0,1)[...,None]*0.75
    h=np.array([L[0],L[1],L[2]+1]);h/=np.linalg.norm(h)
    sp=np.clip(nx*h[0]+ny*h[1]+nz*h[2],0,1)**28*spec
    return np.clip(base+sp[...,None],0,1)

def blur(a,r):
    im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8))
    return np.array(im.filter(ImageFilter.GaussianBlur(r)),np.float32)/255

# ---------- primitives (return premult RGBA at size S*SS) ----------
def glow_disc(S,var,power=2.2,core=0.12):
    x,y=grid(S); r=np.sqrt(x*x+y*y)
    L,M,D=PAL[var]
    a=np.clip(np.exp(-(r/0.45)**power*2.6)*1.0,0,1)
    cmix=np.clip(r/0.55,0,1)[...,None]
    col=L*(1-cmix)+M*cmix
    if var=='white': col=np.ones_like(col)
    alpha=a*(1-sstep(0.9,1.0,r))
    return mk(col,alpha)

def torus(S,R,w,col,height_scale=1.0,mask=None):
    x,y=grid(S); r=np.sqrt(x*x+y*y)
    t=np.clip(1-((r-R)/w)**2,0,1)
    return np.sqrt(t)*height_scale

def sparkle(S,var,points=4,thin=0.5,glow=0.35,gold=False):
    """soft clay-ish star sparkle on SxS (premult)"""
    x,y=grid(S); r=np.sqrt(x*x+y*y); th=np.arctan2(y,x)
    L,M,D=PAL[var]
    if gold and var!='white': L,M,D=GOLD_L,GOLD,GOLD_D
    # star radius profile: concave star
    k=points
    prof=0.18+0.78*np.abs(np.cos(th*k/2))**(2.2/ max(thin,0.05)) 
    a=sstep(1.0,0.82,r/prof*0.98)
    # bevel -> height
    hgt=np.clip(1-(r/prof),0,1)**0.6*a
    col=shade_clay(hgt,L,M if var!='white' else L,D if var!='white' else L,spec=0.0 if var=='white' else 0.5) if var!='white' else np.ones((S,S,3),np.float32)
    star=mk(col,a)
    g=np.exp(-(r/0.5)**2*glow*10)*0.5*(1-sstep(0.85,1.0,r))
    halo=mk(M if var!='white' else np.ones(3,np.float32),g)
    core=np.exp(-(r/0.12)**2)
    out=over(halo,star)
    out=over(out,mk(L if var!='white' else np.ones(3,np.float32),core*0.9))
    return out

def bead(S,var,gold=True):
    x,y=grid(S); r=np.sqrt(x*x+y*y)
    L,M,D=PAL[var]
    if gold and var!='white': L,M,D=GOLD_L,GOLD,GOLD_D
    rr=0.62
    hgt=np.sqrt(np.clip(1-(r/rr)**2,0,1))
    a=sstep(rr,rr-0.05,r)
    if var=='white': return mk(np.ones(3,np.float32),a)
    col=shade_clay(hgt,L,M,D,spec=0.9)
    sh=mk(D*0.5,np.exp(-(r/0.75)**2*3)*0.35)
    return over(sh,mk(col,a))

def orb(S,var):
    x,y=grid(S); r=np.sqrt(x*x+y*y); L,M,D=PAL[var]
    a=np.exp(-(r/0.5)**2*2.5)
    col=np.ones(3,np.float32) if var=='white' else (L*(1-np.clip(r/0.6,0,1)[...,None])+M*np.clip(r/0.6,0,1)[...,None])
    return mk(col,a*(1-sstep(0.9,1,r)))

def diamond(S,var):
    x,y=grid(S); L,M,D=PAL[var]
    d=np.abs(x)*1.15+np.abs(y)*0.8
    a=sstep(0.7,0.66,d)
    if var=='white': return mk(np.ones(3,np.float32),a)
    hgt=np.clip(1-d/0.7,0,1)
    col=shade_clay(hgt,GOLD_L if False else L,M,D,spec=0.7)
    return mk(col,a)

def accent(S,var):
    """element-specific accent shape"""
    x,y=grid(S); L,M,D=PAL[var]
    if var in ('white','fire'):   # flame teardrop
        yy=(y+0.1)*1.0
        w=0.42*np.clip(1-((yy+0.75)/1.5),0,1)**0.9*np.sqrt(np.clip(1-((yy-0.1)/0.85)**2,0,1)+0.0)
        w=np.where((yy>-0.8)&(yy<0.78),0.46*(np.clip((0.78-yy)/1.58,0,1)**0.8)*np.sin(np.clip((yy+0.8)/1.58,0,1)*np.pi*0.0+np.pi*0.5)+0,0)
        # teardrop: wide at bottom, tip at top, with curl
        t=(yy+0.8)/1.58  # 0 top .. 1 bottom
        wid=0.44*np.sin(np.clip(t,0,1)**0.7*np.pi*0.5)*np.clip(t,0,1)**0.2
        cx=0.10*np.sin(t*3.0)*(1-t)
        a=sstep(wid+0.02,wid-0.02,np.abs(x-cx))*((t>0)&(t<1))
    elif var=='water':            # droplet
        t=(y+0.8)/1.6
        wid=0.42*np.sin(np.clip(t,0,1)**0.65*np.pi*0.5)
        a=sstep(wid+0.02,wid-0.02,np.abs(x))*((t>0)&(t<0.98))
        r=np.sqrt(x**2+(y-0.22)**2); a=np.maximum(a,sstep(0.46,0.42,r))
    elif var=='wood':             # leaf
        u=(x*0.7071+y*0.7071); v=(-x*0.7071+y*0.7071)
        a=sstep(1.0,0.96,(u/0.85)**2+(v/0.36)**2)
        a=a*(1-0.0)
    elif var=='thunder':          # bolt
        pts=[(-0.05,-0.9),(0.35,-0.9),(0.05,-0.12),(0.42,-0.12),(-0.3,0.92),(-0.08,0.1),(-0.42,0.1)]
        a=poly(S,pts)
    else:                         # earth: faceted pebble crystal
        pts=[(0,-0.85),(0.55,-0.35),(0.5,0.45),(0,0.85),(-0.5,0.45),(-0.55,-0.35)]
        a=poly(S,pts)
    a=blur(a.astype(np.float32),S/256*0.6)
    hgt=blur(a,S/256*10)
    if var=='white': return mk(np.ones(3,np.float32),a)
    col=shade_clay(hgt,L,M,D,spec=0.6)
    return mk(col,a)

def poly(S,pts):
    im=Image.new('L',(S,S),0)
    from PIL import ImageDraw
    ImageDraw.Draw(im).polygon([((px+1)/2*S,(py+1)/2*S) for px,py in pts],fill=255)
    return np.array(im,np.float32)/255

def pingring(S,var,R,w,alpha=1.0):
    x,y=grid(S); r=np.sqrt(x*x+y*y); L,M,D=PAL[var]
    a=np.exp(-((r-R)/w)**2)*alpha
    core=np.exp(-((r-R)/(w*0.35))**2)
    out=mk(M if var!='white' else np.ones(3,np.float32),a*0.8)
    out=over(out,mk(L if var!='white' else np.ones(3,np.float32),core*alpha))
    return out

# ---------- assets ----------
def make_ring(var,S=1024):
    N=S*SS; x,y=grid(N); r=np.sqrt(x*x+y*y); th=np.arctan2(y,x)
    L,M,D=PAL[var]
    if var=='white':
        a=np.exp(-((r-0.62)/0.045)**2*1.0)
        a=np.maximum(a, 0.55*np.exp(-((r-0.62)/0.16)**2))
        # beads
        for k in range(12):
            ang=k*math.pi/6; bx,by=0.62*math.cos(ang),0.62*math.sin(ang)
            a=np.maximum(a,sstep(0.05,0.04,np.sqrt((x-bx)**2+(y-by)**2)))
        inner=np.exp(-((r-0.5)/0.014)**2)
        a=np.maximum(a,inner*0.8)
        return down(mk(np.ones(3,np.float32),np.clip(a,0,1)),S)
    out=np.zeros((N,N,4),np.float32)
    # outer glow
    out=over(out,mk(M,np.exp(-((r-0.62)/0.15)**2)*0.55))
    # outer gold clay band
    hgt=np.sqrt(np.clip(1-((r-0.62)/0.05)**2,0,1))
    col=shade_clay(hgt,GOLD_L,GOLD,GOLD_D,grain=0.04,spec=0.6)
    out=over(out,mk(col,sstep(0.05,0.046,np.abs(r-0.62))))
    # inner element band (thin)
    hgt2=np.sqrt(np.clip(1-((r-0.5)/0.022)**2,0,1))
    col2=shade_clay(hgt2,L,M,D,grain=0.03,spec=0.7)
    out=over(out,mk(col2,sstep(0.022,0.02,np.abs(r-0.5))))
    # 12 small gold beads on the band, 4 element cabochons
    for k in range(12):
        ang=k*math.pi/6; bx,by=0.62*math.cos(ang),0.62*math.sin(ang)
        rr=0.036 if k%3 else 0.058
        d=np.sqrt((x-bx)**2+(y-by)**2)
        if k%3:
            hh=np.sqrt(np.clip(1-(d/rr)**2,0,1)); cc=shade_clay(hh,GOLD_L,GOLD,GOLD_D,spec=0.9)
        else:
            hh=np.sqrt(np.clip(1-(d/rr)**2,0,1)); cc=shade_clay(hh,L,M,D,spec=1.0)
        out=over(out,mk(D*0.45,np.exp(-(d/(rr*1.5))**2*3)*0.25))
        out=over(out,mk(cc,sstep(rr,rr-0.004,d)))
    # fine dotted tick ring
    for k in range(48):
        ang=k*math.pi/24; bx,by=0.73*math.cos(ang),0.73*math.sin(ang)
        d=np.sqrt((x-bx)**2+(y-by)**2)
        out=over(out,mk(L,sstep(0.011,0.007,d)*0.85))
    return down(out,S)

def make_rays(var,S=1024):
    N=S*SS; x,y=grid(N); r=np.sqrt(x*x+y*y); th=np.arctan2(y,x)
    L,M,D=PAL[var]
    a=np.zeros_like(r)
    nr=16
    for k in range(nr):
        ang=k*2*math.pi/nr+0.1
        d=np.angle(np.exp(1j*(th-ang)))
        long=1.0 if k%2==0 else 0.62
        width=(0.085 if k%2==0 else 0.06)*(1-0.78*np.clip(r/(0.95*long),0,1))
        prof=np.exp(-(d/np.maximum(width,1e-3))**2*1.0)
        fade=sstep(0.06,0.2,r)*(1-sstep(0.18*long,0.98*long,r))
        a=np.maximum(a,prof*fade)
    a*=0.9
    t=np.clip(r/0.9,0,1)[...,None]
    col=np.ones((N,N,3),np.float32) if var=='white' else (L*(1-t)+M*t)
    return down(mk(col,a),S)

def make_glow(var,S=512):
    return down(glow_disc(S*SS,var),S)

def make_shock(var,S=1024):
    N=S*SS; x,y=grid(N); r=np.sqrt(x*x+y*y); L,M,D=PAL[var]
    a=np.exp(-((r-0.8)/0.06)**2)*0.9; core=np.exp(-((r-0.8)/0.018)**2)
    c1=np.ones(3,np.float32) if var=='white' else M; c2=np.ones(3,np.float32) if var=='white' else L
    out=over(mk(c1,a*0.8),mk(c2,core))
    return down(out,S)

def make_flash(S=1024):
    N=S*SS; x,y=grid(N); r=np.sqrt(x*x+y*y); th=np.arctan2(y,x)
    a=np.exp(-(r/0.2)**2)*1.0+0.5*np.exp(-r/0.45)
    for k in range(8):
        d=np.angle(np.exp(1j*(th-k*math.pi/4)))
        w=0.035 if k%2==0 else 0.02
        a+=np.exp(-(d/w)**2)*np.exp(-r/0.55)*(0.7 if k%2==0 else 0.4)
    a=np.clip(a,0,1)*(1-sstep(0.85,1.0,r))
    return down(mk(np.ones(3,np.float32),a),S)

def paste(dst,src,cx,cy,scale=1.0,alpha=1.0,rot=0):
    """paste premult RGBA src centred at pixel cx,cy with scale/rotation (PIL based)"""
    H,W=dst.shape[:2]
    h,w=src.shape[:2]
    straight=np.where(src[...,3:4]>1e-4,src[...,:3]/np.maximum(src[...,3:4],1e-4),0)
    im=Image.fromarray((np.concatenate([straight,src[...,3:4]],-1)*255).astype(np.uint8),'RGBA')
    ns=max(1,int(round(w*scale)))
    im=im.resize((ns,ns),Image.LANCZOS)
    if rot: im=im.rotate(rot,resample=Image.BICUBIC,expand=True)
    arr=np.asarray(im,np.float32)/255
    a=arr[...,3:4]*alpha
    pm=np.concatenate([arr[...,:3]*a,a],-1)
    hh,ww=pm.shape[:2]
    x0,y0=int(round(cx-ww/2)),int(round(cy-hh/2))
    sx0,sy0=max(0,-x0),max(0,-y0); dx0,dy0=max(0,x0),max(0,y0)
    ex,ey=min(W,x0+ww),min(H,y0+hh)
    if ex<=dx0 or ey<=dy0: return dst
    reg=pm[sy0:sy0+(ey-dy0),sx0:sx0+(ex-dx0)]
    dst[dy0:ey,dx0:ex]=over(dst[dy0:ey,dx0:ex],reg)
    return dst

def make_particles(var,cell=128):
    N=cell*SS
    parts=[sparkle(N,var,4,0.5,gold=True), sparkle(N,var,4,0.9,glow=0.2), sparkle(N,var,6,0.5),
           orb(N,var), bead(N,var), diamond(N,var), accent(N,var), pingring(N,var,0.6,0.07)]
    sheet=np.zeros((cell*2,cell*4,4),np.float32)
    for i,p in enumerate(parts):
        sheet[(i//4)*cell:(i//4+1)*cell,(i%4)*cell:(i%4+1)*cell]=down(p,cell)
    return sheet

def make_burst(var,S=512,frames=8):
    sheet=np.zeros((S*2,S*4,4),np.float32)
    sp=down(sparkle(128*SS,var,4,0.5,gold=True),128); sp2=down(sparkle(128*SS,var,6,0.6),128)
    ob=down(orb(64*SS,var),64); bd=down(bead(64*SS,var),64); ac=down(accent(96*SS,var),96)
    rs=np.random.default_rng(11)
    n=22
    angs=np.sort(rs.uniform(0,2*math.pi,n)); spd=rs.uniform(0.75,1.0,n); kind=rs.integers(0,5,n); sz=rs.uniform(0.7,1.2,n); spin=rs.uniform(-60,60,n)
    for f in range(frames):
        t=f/(frames-1)
        fr=np.zeros((S,S,4),np.float32)
        # central flash star
        ct=max(0,1-t*1.35)
        if ct>0:
            fr=paste(fr,down(glow_disc(256*SS,var),256),S/2,S/2,scale=(0.9+0.9*t)*S/256,alpha=0.9*ct)
            fr=paste(fr,sp,S/2,S/2,scale=(0.7+1.9*t)*S/128*0.9,alpha=ct)
        # expanding ping ring
        rp=down(pingring(256*SS,var,0.62,0.05),256)
        fr=paste(fr,rp,S/2,S/2,scale=(0.35+1.05*(1-(1-t)**2))*S/256,alpha=(1-t)**0.8)
        # flung particles
        ease=1-(1-t)**2.2
        for i in range(n):
            R=(0.06+0.38*spd[i]*ease)*S
            cx=S/2+R*math.cos(angs[i]); cy=S/2+R*math.sin(angs[i])
            al=np.clip(1.15-t*1.05,0,1)
            sc=sz[i]*(1-0.35*t)
            k=kind[i]
            if k==0: fr=paste(fr,sp,cx,cy,sc*0.55*S/512*1.0*128/128,al,spin[i]*t)
            elif k==1: fr=paste(fr,sp2,cx,cy,sc*0.42,al,spin[i]*t)
            elif k==2: fr=paste(fr,ob,cx,cy,sc*0.5,al)
            elif k==3: fr=paste(fr,bd,cx,cy,sc*0.28,al)
            else: fr=paste(fr,ac,cx,cy,sc*0.36,al,(math.degrees(angs[i])+90) if var in('fire','water','thunder','white') else spin[i]*t)
        sheet[(f//4)*S:(f//4+1)*S,(f%4)*S:(f%4+1)*S]=fr
    return sheet

def make_levelup(var,S=256,frames=6):
    sheet=np.zeros((S*2,S*3,4),np.float32)
    sp=down(sparkle(96*SS,var,4,0.5,gold=True),96); ob=down(orb(48*SS,var),48)
    rs=np.random.default_rng(5); n=9
    xs=rs.uniform(-0.32,0.32,n); delay=rs.uniform(0,0.35,n); sp_=rs.uniform(0.7,1.0,n); kind=rs.integers(0,3,n)
    for f in range(frames):
        t=f/(frames-1); fr=np.zeros((S,S,4),np.float32)
        rp=down(pingring(256*SS,var,0.55,0.07),256)
        fr=paste(fr,rp,S/2,S*0.72,scale=(0.35+0.7*t)*1.0,alpha=(1-t)**0.9*0.9)
        for i in range(n):
            tt=np.clip((t-delay[i])/(1-delay[i]),0,1)
            if tt<=0: continue
            cy=S*(0.78-0.62*sp_[i]*(1-(1-tt)**2)); cx=S/2+xs[i]*S
            al=np.sin(min(tt,1)*math.pi)**0.7
            if kind[i]==0: fr=paste(fr,sp,cx,cy,0.5+0.25*(i%3)*0.4,al,tt*40)
            else: fr=paste(fr,ob,cx,cy,0.45,al*0.9)
        sheet[(f//3)*S:(f//3+1)*S,(f%3)*S:(f%3+1)*S]=fr
    return sheet


# ---------- v2 overrides: slimmer pointed sparkles, better accents, pixel-sized pasting ----------
def sparkle(S,var,points=4,thin=0.5,glow=0.35,gold=False):
    x,y=grid(S); r=np.sqrt(x*x+y*y); th=np.arctan2(y,x)
    L,M,D=PAL[var]
    if gold and var!='white': L,M,D=GOLD_L,GOLD,GOLD_D
    q=7.0 if thin<=0.6 else 4.5
    prof=0.07+0.80*np.abs(np.cos(th*points/2))**q
    a=sstep(1.0,0.9,r/prof)
    if var=='white':
        star=mk(np.ones(3,np.float32),a)
    else:
        hgt=blur(a.astype(np.float32),S/128*2.2)
        col=shade_clay(hgt,L,M,D,spec=0.45)
        star=mk(col,a)
    g=np.exp(-(r/0.42)**2*2.2)*0.55*(1-sstep(0.8,0.98,r))
    halo=mk(M if var!='white' else np.ones(3,np.float32),g)
    core=np.exp(-(r/0.1)**2)
    out=over(halo,star)
    out=over(out,mk(L if var!='white' else np.ones(3,np.float32),core*0.95))
    return out

def accent(S,var):
    x,y=grid(S); L,M,D=PAL[var]
    if var in ('white','fire','water'):
        t=(y+0.85)/1.7   # 0 tip(top) .. 1 bottom
        tt=np.clip(t,0,1)
        wid=0.46*np.sin(np.pi*tt**1.5)
        cx=(0.20*(1-tt)**2*(1 if var!='water' else 0))
        a=sstep(wid+0.025,wid-0.015,np.abs(x-cx))*((t>0)&(t<1))
        if var=='fire':   # small inner tongue cut for a flame feel
            pass
    elif var=='wood':
        u=(x*0.7071+y*0.7071); v=(-x*0.7071+y*0.7071)
        a=sstep(1.0,0.96,(u/0.9)**2*0.6+(v/0.34)**2*1.0+(np.abs(u)/0.9)**4*0.4)
    elif var=='thunder':
        a=poly(S,[(-0.05,-0.9),(0.38,-0.9),(0.06,-0.12),(0.44,-0.12),(-0.3,0.92),(-0.08,0.1),(-0.44,0.1)])
    else:
        a=poly(S,[(0,-0.85),(0.55,-0.35),(0.5,0.45),(0,0.85),(-0.5,0.45),(-0.55,-0.35)])
    a=blur(np.asarray(a,np.float32),S/256*0.8)
    hgt=blur(a,S/256*9)
    if var=='white': return mk(np.ones(3,np.float32),a)
    col=shade_clay(hgt,L,M,D,spec=0.6)
    return mk(col,a)

def paste_px(dst,src,cx,cy,px,alpha=1.0,rot=0):
    return paste(dst,src,cx,cy,scale=px/src.shape[1],alpha=alpha,rot=rot)

def make_burst(var,S=512,frames=8):
    sheet=np.zeros((S*2,S*4,4),np.float32)
    sp=down(sparkle(160*SS,var,4,0.5,gold=True),160); sp2=down(sparkle(160*SS,var,6,0.5),160)
    gl=down(glow_disc(256*SS,var),256); fs_=down(flash_star(256*SS,var),256)
    ob=down(orb(64*SS,var),64); bd=down(bead(64*SS,var),64); ac=down(accent(96*SS,var),96)
    rp=down(pingring(256*SS,var,0.62,0.045),256)
    rs=np.random.default_rng(11); n=20
    angs=(np.arange(n)*2*math.pi/n)+rs.uniform(-0.12,0.12,n); spd=rs.uniform(0.7,1.0,n); kind=np.array([0,2,1,3,0,2,4,3,1,2]*2)[:n]
    sz=rs.uniform(0.75,1.2,n); spin=rs.uniform(-70,70,n)
    for f in range(frames):
        t=f/(frames-1); fr=np.zeros((S,S,4),np.float32)
        ct=max(0.0,1-t*1.5)
        if ct>0:
            fr=paste_px(fr,gl,S/2,S/2,S*(0.45+0.5*t),0.9*ct)
            fr=paste_px(fr,fs_,S/2,S/2,S*(0.30+0.55*t),ct,45*t*0)
        ease=1-(1-t)**2.0
        R=(0.07+0.31*ease)*S
        fr=paste_px(fr,rp,S/2,S/2,2*R/0.62,(1-t)**0.7)
        for i in range(n):
            Ri=(0.04+0.32*spd[i]*ease)*S
            cx=S/2+Ri*math.cos(angs[i]); cy=S/2+Ri*math.sin(angs[i])
            al=float(np.clip(1.25-t*1.15,0,1)); sc=sz[i]*(1-0.3*t); k=kind[i]
            if k==0: fr=paste_px(fr,sp,cx,cy,86*sc,al,spin[i]*t)
            elif k==1: fr=paste_px(fr,sp2,cx,cy,70*sc,al,spin[i]*t)
            elif k==2: fr=paste_px(fr,ob,cx,cy,46*sc,al)
            elif k==3: fr=paste_px(fr,bd,cx,cy,22*sc,al)
            else: fr=paste_px(fr,ac,cx,cy,54*sc,al,(math.degrees(angs[i])+90) if var in ('fire','water','white') else spin[i]*t)
        sheet[(f//4)*S:(f//4+1)*S,(f%4)*S:(f%4+1)*S]=fr
    return sheet

def make_levelup(var,S=256,frames=6):
    sheet=np.zeros((S*2,S*3,4),np.float32)
    sp=down(sparkle(96*SS,var,4,0.5,gold=True),96); ob=down(orb(48*SS,var),48)
    rp=down(pingring(256*SS,var,0.62,0.05),256)
    rs=np.random.default_rng(5); n=9
    xs=rs.uniform(-0.25,0.25,n); delay=rs.uniform(0,0.35,n); sp_=rs.uniform(0.7,1.0,n); kind=np.array([0,1,0,1,0,1,0,1,0])
    for f in range(frames):
        t=f/(frames-1); fr=np.zeros((S,S,4),np.float32)
        fr=paste_px(fr,rp,S/2,S*0.66,S*(0.4+0.4*t),(1-t)**0.9*0.9)
        for i in range(n):
            tt=float(np.clip((t-delay[i])/(1-delay[i]),0,1))
            if tt<=0: continue
            cy=S*(0.80-0.54*sp_[i]*(1-(1-tt)**2)); cx=S/2+xs[i]*S
            al=math.sin(tt*math.pi)**0.7
            if kind[i]==0: fr=paste_px(fr,sp,cx,cy,52+16*(i%3),al,tt*40)
            else: fr=paste_px(fr,ob,cx,cy,26,al*0.9)
        sheet[(f//3)*S:(f//3+1)*S,(f%3)*S:(f%3+1)*S]=fr
    return sheet

def make_rays(var,S=1024):
    N=S*SS; x,y=grid(N); r=np.sqrt(x*x+y*y); th=np.arctan2(y,x)
    L,M,D=PAL[var]; a=np.zeros_like(r); nr=16
    for k in range(nr):
        ang=k*2*math.pi/nr+0.1; d=np.angle(np.exp(1j*(th-ang)))
        long=1.0 if k%2==0 else 0.6
        width=(0.12 if k%2==0 else 0.085)*(1-0.8*np.clip(r/(0.95*long),0,1))
        prof=np.exp(-(d/np.maximum(width,1e-3))**2)
        fade=sstep(0.05,0.18,r)*(1-sstep(0.2*long,0.98*long,r))
        a=np.maximum(a,prof*fade)
    a*=0.95; t=np.clip(r/0.9,0,1)[...,None]
    col=np.ones((N,N,3),np.float32) if var=='white' else (L*(1-t)+M*t)
    return down(mk(col,a),S)


def star_mask(S,points,w0,Lr=0.9,conc=1.7):
    x,y=grid(S); a=np.zeros_like(x)
    for k in range(points):
        ph=k*math.pi/points*1.0 if points%2==0 else k*math.pi/points
        c,sn=math.cos(ph),math.sin(ph)
        u=(x*c+y*sn)/Lr; v=np.abs(-x*sn+y*c)
        lim=w0*np.clip(1-np.abs(u),0,1)**conc
        a=np.maximum(a,sstep(lim+0.012,lim-0.004,v)*(np.abs(u)<1))
    return a
def sparkle(S,var,points=4,thin=0.5,glow=0.35,gold=False):
    x,y=grid(S); r=np.sqrt(x*x+y*y)
    L,M,D=PAL[var]
    if gold and var!='white': L,M,D=GOLD_L,GOLD,GOLD_D
    pts=points//2 if points%2==0 else points
    pts=2 if points==4 else 3
    a=star_mask(S,pts,0.20 if thin>0.6 else 0.15,0.9,1.6)
    a=blur(a.astype(np.float32),S/128*0.6)
    if var=='white': star=mk(np.ones(3,np.float32),a)
    else:
        hgt=blur(a,S/128*3.0)*1.6
        col=shade_clay(np.clip(hgt,0,1),L,M,D,spec=0.5)
        star=mk(col,a)
    g=np.exp(-(r/0.4)**2*2.2)*0.5*(1-sstep(0.8,0.98,r))
    halo=mk(M if var!='white' else np.ones(3,np.float32),g)
    core=np.exp(-(r/0.09)**2)
    out=over(halo,star)
    return over(out,mk(L if var!='white' else np.ones(3,np.float32),core*0.95))

def flash_star(S,var):
    L,M,D=PAL[var]
    st=mk(np.ones(3,np.float32),blur(star_mask(S,2,0.12,0.95,1.5).astype(np.float32),S/128*0.8))
    tint=np.concatenate([L,[1]]).astype(np.float32)
    st=st*np.array([*L,1],np.float32)
    x,y=grid(S); r=np.sqrt(x*x+y*y)
    return over(mk(M if var!='white' else np.ones(3,np.float32),np.exp(-(r/0.3)**2*2)*0.6),st)
if __name__=='__main__':
    out=sys.argv[1] if len(sys.argv)>1 else '/workspace/beast_evo/fx'
    only=sys.argv[2:] 
    names={'white':'white','fire':'fire','water':'water','wood':'wood','thunder':'thunder','earth':'earth'}
    save(make_flash(),f'{out}/evo_flash_white.png')
    for v in PAL:
        if only and v not in only: continue
        save(make_ring(v),f'{out}/evo_ring_{v}.png')
        save(make_rays(v),f'{out}/evo_rays_{v}.png')
        save(make_glow(v),f'{out}/evo_glow_{v}.png')
        save(make_shock(v),f'{out}/evo_shockwave_{v}.png')
        save(make_particles(v),f'{out}/evo_particles_{v}.png')
        save(make_burst(v),f'{out}/evo_burst_sheet_{v}.png')
        save(make_levelup(v),f'{out}/levelup_sparkle_sheet_{v}.png')
        print('done',v,flush=True)
