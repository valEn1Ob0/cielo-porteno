import json,os
b='/root/sim/';t=open(b+'index.tpl.html').read();m=open('/root/t/map.json').read()
js='\n'.join(open(b+f).read() for f in ['a_core.js','g_fdm.js','b_gfx.js','c_models.js','d_game.js','k_avion.js','i_audio.js','h_mision.js','f_world.js','j_destr.js','e_main.js','l_replay.js'])
assert '</script' not in js
open(b+'index.html','w').write(t.replace('/*MAPA*/',m).replace('/*SON*/',open(b+'snd.json').read()).replace('/*JS*/',js));print(os.path.getsize(b+'index.html'))
import subprocess
open('/tmp/all.js','w').write(js);r=subprocess.run(['node','--check','/tmp/all.js'],capture_output=True,text=True);print(r.stderr[:600])
