"""python g09_faces.py <moles 圖集前綴> <moles.json> <輸出資料夾>：把兩支木槌裁成玩家頭像"""
import sys,json; from PIL import Image
A=Image.open(sys.argv[1]+'.png').convert('RGBA'); J=json.load(open(sys.argv[2]))['anims']
for i in (1,2):
    x,y,w,h,ox,oy=J[f'ham{i}-swing'][1]; a=max(0,min(w-46,(w-46 if i==1 else 0))); A.crop((x+a,y,x+a+46,y+46)).save(f'{sys.argv[3]}/face{i}.png')
