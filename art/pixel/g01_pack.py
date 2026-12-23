"""python g01_pack.py <exr dir> <輸出圖片資料夾> <輸出 JSON 資料夾>：翻牌（game01）的素材打包，cards 與 runes 另外輸出切格資料"""
import sys,os,json,glob
from pack_env import go
if __name__=='__main__':
    src,out,js=sys.argv[1:4]; os.makedirs(out,exist_ok=True)
    for p in sorted(glob.glob(src+'/*.exr')): go(p,out)
    cell=lambda x,y,w,h:[x,y,w,h,-w//2,h//2]
    skins=['back']+[f'{t}{k}' for t in('light','dark') for k in range(5)]
    json.dump(dict(w=520,h=360,anims={n:[cell((s%2*5+i)*52,s//2*60,52,60) for i in range(5)] for s,n in enumerate(skins)}),open(js+'/cards.json','w'),separators=(',',':'))
    json.dump(dict(w=320,h=80,anims={'rune':[cell(i%8*40,i//8*40,40,40) for i in range(16)]}),open(js+'/runes.json','w'),separators=(',',':'))
