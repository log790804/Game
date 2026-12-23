import sys,json; from PIL import Image
o,pre,z=sys.argv[1],sys.argv[2],int(sys.argv[3]); names=sys.argv[4].split(",") if len(sys.argv)>4 and sys.argv[4] else None
J=json.load(open(pre+'.json')); A=Image.open(pre+'.png').convert('RGBA'); L=[(n,f) for n,fs in J['anims'].items() if not names or n in names for f in fs]; CW,CH=int(sys.argv[5]) if len(sys.argv)>5 else 150,130; C=max(1,1800//(CW*z)); R=-(-len(L)//C); S=Image.new('RGBA',(C*CW,R*CH),(92,72,120,255))
for i,(n,(x,y,w,h,ox,oy)) in enumerate(L): S.alpha_composite(A.crop((x,y,x+w,y+h)),(max(0,(i%C)*CW+CW//2+ox-8),max(0,(i//C)*CH+CH-22-oy)))
S.resize((S.width*z,S.height*z),0).convert('RGB').save(o)
