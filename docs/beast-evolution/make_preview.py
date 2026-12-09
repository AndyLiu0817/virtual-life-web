import numpy as np, math, subprocess, sys, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
R='/workspace/beast_spec/repo/'
FX='/workspace/beast_evo/fx/'
W,H,FPS,DUR=720,1560,30,3.4
VAR='fire'
def ease(x): x=min(1,max(0,x)); return x*x*(3-2*x)
def clamp(x,a=0,b=1): return max(a,min(b,x))
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(sz,idx=0): return ImageFont.truetype(FONT,sz,index=idx)  # idx 0=JP? choose TC below
# find TC index
from PIL import ImageFont as IF
def tc_font(sz):
    for i in range(6):
        try:
            f=IF.truetype(FONT,sz,index=i)
            if 'TC' in ''.join(f.getname()) : return f
        except Exception: pass
    return IF.truetype(FONT,sz,index=2)
# --- background
bg=Image.open(R+'art/battle/arena_city_portrait.png').convert('RGB')
sc=max(W/bg.width,H/bg.height); bg=bg.resize((int(bg.width*sc)+1,int(bg.height*sc)+1),Image.LANCZOS)
bg=bg.crop(((bg.width-W)//2,(bg.height-H)//2,(bg.width-W)//2+W,(bg.height-H)//2+H)).filter(ImageFilter.GaussianBlur(7))
bgn=np.asarray(bg,np.float32)/255*0.38
yy,xx=np.mgrid[0:H,0:W]; vig=1-0.55*(((xx-W/2)/(W*0.75))**2+((yy-H*0.45)/(H*0.7))**2)
bgn=np.clip(bgn*np.clip(vig,0.25,1)[...,None]*np.array([1.0,0.92,1.05]),0,1)
BG=Image.fromarray((bgn*255).astype(np.uint8)).convert('RGBA')
# --- sprites
def load_sprite(name,h):
    im=Image.open(R+f'art/beasts/{name}.png').convert('RGBA'); im=im.crop(im.getbbox())
    s=h/im.height; return im.resize((max(1,int(im.width*s)),h),Image.LANCZOS)
H1=560
S_OLD=load_sprite('spirit_beast_01_shuoxin',H1)
S_NEW=load_sprite('spirit_beast_01_stage2_yanhu',int(H1*1.1))
def whiten(im,w):
    a=im.getchannel('A'); rgb=np.asarray(im.convert('RGB'),np.float32)/255
    rgb=rgb*(1-w)+w*np.array([1,0.97,0.9]); 
    out=Image.fromarray((np.clip(rgb,0,1)*255).astype(np.uint8)).convert('RGBA'); out.putalpha(a); return out
def with_alpha(im,al):
    im=im.copy(); a=im.getchannel('A').point(lambda v:int(v*clamp(al))); im.putalpha(a); return im
def L(name): return Image.open(FX+name).convert('RGBA')
RING=L(f'evo_ring_{VAR}.png'); RAYS=L(f'evo_rays_{VAR}.png'); GLOW=L(f'evo_glow_{VAR}.png'); SHOCK=L(f'evo_shockwave_{VAR}.png')
FLASH=L('evo_flash_white.png'); PART=L(f'evo_particles_{VAR}.png'); BURST=L(f'evo_burst_sheet_{VAR}.png')
cells=[PART.crop(((i%4)*128,(i//4)*128,(i%4)*128+128,(i//4)*128+128)) for i in range(8)]
frames_b=[BURST.crop(((i%4)*512,(i//4)*512,(i%4)*512+512,(i//4)*512+512)) for i in range(8)]
def place(canvas,im,cx,cy,px=None,rot=0,alpha=1.0,scale=None):
    if scale is not None: px=im.width*scale
    if px<2 or alpha<=0.003: return
    s=px/im.width; im2=im.resize((max(1,int(im.width*s)),max(1,int(im.height*s))),Image.BILINEAR)
    if rot: im2=im2.rotate(rot,resample=Image.BICUBIC,expand=True)
    if alpha<1: im2=with_alpha(im2,alpha)
    canvas.alpha_composite(im2,(int(cx-im2.width/2),int(cy-im2.height/2))) if (cx-im2.width/2>=0 and cy-im2.height/2>=0 and cx+im2.width/2<=W and cy+im2.height/2<=H) else paste_clip(canvas,im2,cx,cy)
def paste_clip(canvas,im2,cx,cy):
    x0=int(cx-im2.width/2); y0=int(cy-im2.height/2)
    sx,sy=max(0,-x0),max(0,-y0); ex,ey=min(im2.width,W-x0),min(im2.height,H-y0)
    if ex<=sx or ey<=sy: return
    canvas.alpha_composite(im2.crop((sx,sy,ex,ey)),(x0+sx,y0+sy))
# stats (spec: round(Lv1*(1+0.1*(Lv-1))) + 15% of Lv1 on the two strong stats at evolution)
def grow(v,l): return round(v*(1+0.1*(l-1)))
base=dict(hp=28,attack=14,defense=7,speed=12)
before={k:grow(v,9) for k,v in base.items()}
after={k:grow(v,10)+(round(v*0.15) if k in('attack','speed') else 0) for k,v in base.items()}
CX,CY=W//2,690
rs=np.random.default_rng(3); NP=26
pa=rs.uniform(0,2*math.pi,NP); pr=rs.uniform(0.75,1.0,NP); pt0=rs.uniform(0.15,0.75,NP); pk=rs.integers(0,7,NP)%7; pk=np.where(pk==6,2,pk); ps=rs.uniform(36,66,NP); pdir=rs.choice([-1,1],NP)
fp=rs.uniform(0,2*math.pi,18); fx_=rs.uniform(-300,300,18); fy_=rs.uniform(-80,300,18); fs=rs.uniform(26,56,18); fd=rs.uniform(0,0.5,18); fk=rs.integers(0,6,18)
T_FLASH=1.35
def frame(t):
    c=BG.copy()
    # scrim fade-in handled by bg being dark already; add subtle pulse glow behind
    ch=ease((t-0.15)/0.5)                    # ring/glow presence
    out_ring=1-ease((t-1.65)/0.6)
    glow_a=0.8*ch*out_ring+0.0
    pre=t<T_FLASH
    white=0.0
    if pre: white=ease((t-0.2)/1.1)**1.4
    else: white=1-ease((t-1.42)/0.95)
    sprite=S_OLD if pre else S_NEW
    # breathing / squash
    if pre:
        f=0.5+3.5*ease(t/1.3); br=1-0.05*abs(math.sin(t*math.pi*f*1.0))*ease(t/0.4)
        shake=(math.sin(t*90)*3*ease((t-1.0)/0.3),math.cos(t*80)*2*ease((t-1.0)/0.3))
        sc=br*(1+0.06*ease((t-1.1)/0.25))
    else:
        u=(t-T_FLASH)
        sc=0.86+0.22*ease(u/0.28)-0.08*ease((u-0.28)/0.35); shake=(0,0)
    # glow disc + rays
    gl=0.75*ch*out_ring*(0.6+0.4*white)+(0.9*(1-ease((t-T_FLASH)/0.7)) if not pre else 0)
    place(c,GLOW,CX,CY,px=1000*(0.7+0.5*ch),alpha=clamp(gl))
    ra=ease((t-0.75)/0.55)*(1-ease((t-1.35)/0.7)) if True else 0
    if t>=T_FLASH: ra=0.9*(1-ease((t-T_FLASH)/0.7))
    place(c,RAYS,CX,CY,px=1500*(0.75+0.35*ease(t/1.4)),rot=-t*40,alpha=clamp(ra))
    # ring (behind sprite), rotation accelerating, pulse at flash
    rot=-(t*30+ 30*ease(t/1.35)*t)
    rpx=900*(0.62+0.38*ease((t-0.1)/0.5))*(1+0.1*ease((t-1.1)/0.25)*(1 if pre else 0))
    if not pre: rpx=900*(1.0+0.45*ease((t-T_FLASH)/0.8))
    place(c,RING,CX,CY+10,px=rpx,rot=rot,alpha=clamp(ch*out_ring) if pre else clamp(1-ease((t-T_FLASH)/0.8)))
    # sprite
    sp=whiten(sprite,white) if white>0.01 else sprite
    px=sp.width*sc; 
    place(c,sp,CX+shake[0],CY+ (sprite.height*0.05)+shake[1]+ (0 if pre else (S_NEW.height-S_OLD.height)*0.0),px=px)
    # converging particles
    if t<1.5:
        for i in range(NP):
            u=(t-pt0[i])/(1.3-pt0[i])
            if u<=0 or u>1.05: continue
            e=ease(u); r=520*pr[i]*(1-e)**1.2+30
            a=pa[i]+pdir[i]*(1.0+2.4*e)*math.pi
            al=min(1,u*4)*(1-clamp((u-0.9)/0.15))*clamp((r-70)/120)
            place(c,cells[pk[i]],CX+r*math.cos(a),CY+r*math.sin(a)*0.9,px=ps[i]*(1-0.3*e),rot=a*20,alpha=al)
    # shockwave + burst
    if t>=T_FLASH-0.02:
        u=t-T_FLASH
        place(c,SHOCK,CX,CY,px=300+1650*ease(u/0.55),alpha=clamp(1-u/0.6)*0.9)
        place(c,SHOCK,CX,CY,px=200+1100*ease((u-0.08)/0.55),alpha=clamp(1-(u-0.08)/0.5)*0.6)
        fi=int(u/(0.52/8)); 
        if 0<=fi<8: place(c,frames_b[fi],CX,CY,px=1500)
        # floating particles afterwards
        for i in range(18):
            v=(u-0.2-fd[i])/1.5
            if v<=0 or v>1: continue
            al=math.sin(v*math.pi)**0.8
            place(c,cells[fk[i]],CX+fx_[i]+20*math.sin(v*6+fp[i]),CY+fy_[i]-260*v,px=fs[i],rot=v*60,alpha=al*0.9)
    # flash overlay
    fa=0
    if 1.28<=t<=T_FLASH+0.05: fa=ease((t-1.28)/0.07)
    elif t>T_FLASH+0.05: fa=1-ease((t-T_FLASH-0.05)/0.5)
    if fa>0.003:
        place(c,FLASH,CX,CY,px=2600,alpha=clamp(fa*0.9))
        over=Image.new('RGBA',(W,H),(255,250,240,int(255*clamp(fa)**1.3)))
        c.alpha_composite(over)
    # captions
    d=ImageDraw.Draw(c)
    def text_c(txt,y,sz,al,fill=(255,255,255),stroke=(60,30,20),sw=5):
        if al<=0.01: return
        f=tc_font(sz); layer=Image.new('RGBA',(W,H),(0,0,0,0)); dd=ImageDraw.Draw(layer)
        w=dd.textlength(txt,font=f); dd.text(((W-w)/2,y),txt,font=f,fill=fill+(int(255*clamp(al)),),stroke_width=sw,stroke_fill=stroke+(int(255*clamp(al)),))
        c.alpha_composite(layer)
    text_c('爍芯 的身體發出光芒……',230,40,ease((t-0.05)/0.3)*(1-ease((t-1.25)/0.2)))
    if t>=1.9:
        text_c('炎弧',200,92,ease((t-1.9)/0.3),fill=(255,230,150),sw=7)
        text_c('爍芯 進化成 炎弧！',320,42,ease((t-2.15)/0.3))
    # stats panel
    pa_=ease((t-2.55)/0.4)
    if pa_>0.01:
        pw,ph=560,300; px0,py0=(W-pw)//2,1080
        lay=Image.new('RGBA',(W,H),(0,0,0,0)); dd=ImageDraw.Draw(lay)
        al=int(255*pa_)
        dd.rounded_rectangle((px0,py0,px0+pw,py0+ph),radius=26,fill=(48,30,28,int(215*pa_)),outline=(246,198,75,al),width=5)
        rows=[('HP','hp'),('攻擊','attack'),('防禦','defense'),('速度','speed')]
        f=tc_font(34)
        for i,(lab,k) in enumerate(rows):
            y=py0+26+i*52; up=after[k]>before[k]
            dd.text((px0+44,y),lab,font=f,fill=(255,236,200,al))
            dd.text((px0+250,y),f'{before[k]}',font=f,fill=(255,255,255,al))
            dd.text((px0+330,y),'→',font=f,fill=(246,198,75,al))
            dd.text((px0+390,y),f'{after[k]}',font=f,fill=((255,214,90,al) if up else (255,255,255,al)))
            if after[k]-before[k]>=3 : dd.text((px0+470,y),'▲',font=tc_font(28),fill=(255,214,90,al))
        y=py0+26+4*52+4
        dd.text((px0+44,y),'赫閃 威力',font=f,fill=(255,236,200,al)); dd.text((px0+250,y),'1.3',font=f,fill=(255,255,255,al)); dd.text((px0+330,y),'→',font=f,fill=(246,198,75,al)); dd.text((px0+390,y),'1.5',font=f,fill=(255,214,90,al))
        c.alpha_composite(lay)
    return c.convert('RGB')
if __name__=='__main__':
    mode=sys.argv[1]
    if mode=='frames':
        ts=[float(x) for x in sys.argv[2:]]
        ims=[frame(t) for t in ts]
        for t,im in zip(ts,ims): im.save(f'/workspace/beast_evo/tmp_frame_{t:.2f}.png')
    else:
        n=int(DUR*FPS)
        p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-i','/workspace/beast_evo/sfx_beast_evolve.mp3','-filter_complex','[1:a]apad=whole_dur=%s[a]'%DUR,'-map','0:v','-map','[a]','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','medium','-c:a','aac','-b:a','160k','-t',str(DUR),'/workspace/beast_evo/preview_portrait.mp4'],stdin=subprocess.PIPE)
        for i in range(n):
            p.stdin.write(frame(i/FPS).tobytes())
        p.stdin.close(); p.wait()
        print('video done',n)
