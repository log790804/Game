"""python g18_pack.py <exr dir> <out dir>：沿用 pack_env 的分色；小道具用小圖設定（不抖色），天空不套用月亮處理"""
import sys,os,shutil,tempfile; from pack_env import go; from g18_town import SMALL
src,out=sys.argv[1:3]; only=sys.argv[3].split(',') if len(sys.argv)>3 else None; os.makedirs(out,exist_ok=True)
for f in sorted(os.listdir(src)):
    n=f[:-4]
    if not f.endswith('.exr') or (only and n not in only): continue
    a='bomb' if n in SMALL else 'far' if n in('sky','mid') else n; d=tempfile.mkdtemp(); shutil.copy(f'{src}/{f}',f'{d}/{a}.exr'); go(f'{d}/{a}.exr',d)
    for e in('','-n'):
        if os.path.exists(f'{d}/{a}{e}.png'): shutil.move(f'{d}/{a}{e}.png',f'{out}/{n}{e}.png')
    shutil.rmtree(d)
