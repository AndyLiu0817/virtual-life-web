import sys
from PIL import Image
d=sys.argv[1]; v=sys.argv[2]
bg=(40,34,56,255)
def over(f,scale=1.0):
    im=Image.open(f).convert('RGBA'); b=Image.new('RGBA',im.size,bg); b.alpha_composite(im)
    if scale!=1: b=b.resize((int(b.width*scale),int(b.height*scale)),Image.LANCZOS)
    return b.convert('RGB')
over(f'{d}/evo_particles_{v}.png',2).save(f'{d}/prev_particles_{v}.png')
over(f'{d}/evo_burst_sheet_{v}.png',0.75).save(f'{d}/prev_burst_{v}.png')
over(f'{d}/levelup_sparkle_sheet_{v}.png',1).save(f'{d}/prev_levelup_{v}.png')
