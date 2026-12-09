import sys; sys.path.insert(0,'/workspace/beast_evo/tools')
import make_fx as m
for v in m.PAL:
    m.save(m.make_burst(v),f'/workspace/beast_evo/fx/evo_burst_sheet_{v}.png')
    m.save(m.make_levelup(v),f'/workspace/beast_evo/fx/levelup_sparkle_sheet_{v}.png'); print(v,flush=True)
