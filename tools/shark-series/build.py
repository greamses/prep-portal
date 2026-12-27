# build.py EPISODE_SHOTS OUT.js   the skill's starter helpers and machine, plus our shapes, light and shots
import sys
import os
H=os.path.dirname(os.path.abspath(__file__))+'/'
S=open(H+'../../.claude/skills/equation-films/assets/starter/scene.js').read()
lib=S[S.index('const LIB='):S.index('// ---------- 1. SHAPES')].replace('vec4 P[8]','vec4 P[24]')
blur=S[S.index('const BLUR='):S.index('const GRADE=')]
helpers=S[S.index('// ---------- small helpers'):S.index('const base=')]
machine=S[S.index('// ---------- the machine'):].replace('length:32','length:96')
open(H+sys.argv[2],'w').write(lib+open(H+'parts.glsl.js').read()+blur+open(H+'grade.js').read()+helpers+open(H+sys.argv[1]).read()+machine)
