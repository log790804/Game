"""python g14_faces.py <d1 前綴> <d2 前綴> <輸出資料夾>：從待機第一格裁出頭像"""
import sys,json; from PIL import Image
for i,(pre,cx,top) in enumerate(((sys.argv[1],8,68),(sys.argv[2],8,66))):
    x,y,w,h,ox,oy=json.load(open(pre+'.json'))['anims']['idle'][0]; A=Image.open(pre+'.png').convert('RGBA').crop((x,y,x+w,y+h)); a=cx-ox-22; b=oy-top; A.crop((a,b,a+44,b+44)).save(f'{sys.argv[3]}/face{i+1}.png')
