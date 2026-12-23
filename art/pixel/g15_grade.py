"""python g15_grade.py <png 資料夾>：背景層降飽和、壓低對比，讓魚跳出來；再從圖集裁出頭像。只在 pack_env.py 之後執行一次。"""
import sys,json,numpy as np; from PIL import Image
D=sys.argv[1]
for n,sat,tint,con,lift in (('far',.45,(.62,.86,1.25),.62,(.05,.10,.20)),('ruin',.50,(.72,.92,1.18),.72,(.035,.06,.13)),('floor',.72,(.86,.95,1.1),.92,(.02,.03,.06))):
    a=np.asarray(Image.open(f'{D}/{n}.png').convert('RGBA'))/255.; c=a[...,:3]; g=(c@np.array([.3,.5,.2]))[...,None]; q=(g*np.array(tint)*1.25*(1-sat)+c*sat)*con+np.array(lift); r=np.dstack([np.clip(q,0,1),a[...,3]]); Image.fromarray((r*255+.5).astype('uint8')).quantize(256,method=2,dither=0).save(f'{D}/{n}.png',optimize=True)
for p,i in (('p1',1),('p2',2)):
    J=json.load(open(sys.argv[2]+f'/{p}.json')); x,y,w,h,ox,oy=J['anims']['2o'][0]; A=Image.open(f'{D}/{p}.png').convert('RGBA'); c=A.crop((x+w-34,y,x+w,y+min(h,34))); o=Image.new('RGBA',(34,34)); o.paste(c,(0,(34-c.height)//2)); o.save(f'{D}/face{i}.png')
