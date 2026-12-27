import json,os
b='/root/sim/';t=open(b+'index.tpl.html').read();m=open('/root/t/map.json').read()
js='\n'.join(open(b+f).read() for f in ['a_core.js','b_gfx.js','c_models.js','d_game.js','f_world.js','e_main.js'])
assert '</script' not in js
open(b+'index.html','w').write(t.replace('/*MAPA*/',m).replace('/*JS*/',js));print(os.path.getsize(b+'index.html'))
