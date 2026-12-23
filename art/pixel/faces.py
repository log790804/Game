"""python faces.py <atlas prefix 1> <atlas prefix 2> <out dir>：由待機格裁出 HUD 頭像"""
import sys,json; from PIL import Image
for i,p in enumerate(sys.argv[1:3]):
    J=json.load(open(p+'.json')); x,y,w,h,ox,oy=J['anims']['idle'][0]; A=Image.open(p+'.png').convert('RGBA'); cx=x-ox+(6 if i==0 else 5); top=y+oy-(97 if i==0 else 98); S=34
    c=A.crop((cx-S//2-(0 if i else 1),top+(6 if i==0 else 2),cx+S//2,top+(6 if i==0 else 2)+S)); c=c if i==0 else c.transpose(0); c.save(f'{sys.argv[3]}/face{i+1}.png')
