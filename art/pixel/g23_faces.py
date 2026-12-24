"""python g23_faces.py <out dir>：偵探對決的 HUD 頭像（40x40）"""
import sys; from g23_cast import *; from brawl_faces import out
for w in(1,2):
    MATS.clear(); env.render('f',f'/tmp/_g23f{w}.exr',(40,40,.05 if w==1 else -.05,.2),lambda:within(Matrix.Scale(.92,4),lambda:detective(w,face='smirk',arm=(.55,-.62,-1.2),glass=0)),key=2.6); out(f'/tmp/_g23f{w}.exr',f'{sys.argv[1]}/face{w}.png',[.055,.03,.12],32)
