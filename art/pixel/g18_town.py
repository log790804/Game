"""python g18_town.py <名稱> <out.exr>：拔槍對決（game18）的黃昏西部小鎮與道具"""
import sys; from env import *; import env
from g18_rig import hat as rig_hat
SIZE=dict(sky=(1000,620,0,0),mid=(1200,620,0,0),town=(1100,400,0,3.6),floor=(1000,120,0,-.95),blades=(150,150,0,0),front=(1100,120,0,.6),
  signA=(190,96,0,0),signB=(190,96,0,0),barrel=(52,60,0,.55),crates=(84,84,0,.85),cactus=(80,120,0,1.2),weed=(44,44,0,0),crow1=(48,44,0,0),crow2=(48,44,0,0),coin=(18,18,0,0),poster=(26,32,0,0),hat1=(56,34,0,.1),hat2=(56,40,0,.15),
  **{f'fan{i}{p}':(56,64,0,.62) for i in range(4) for p in 'ab'})
SMALL=[k for k in SIZE if k not in('sky','mid','town','floor','front','blades')]
def wood(k=0): return mat(f'wood{k}',['#6a4a5e','#54405c','#7d5660','#463654'][k],rough=.85,bump=.7,scale=5,col2=['#4e3650','#3e304c','#5e404e','#342a44'][k],edge='#a87f88')
def lit(c='#ffb04a',s=2.0): return emi('lit'+c+str(s),c,s)
def planks(x0,x1,z0,z1,y,k=0,h=.24,t=.1):
    z=z0
    while z<z1-.02: q=min(h,z1-z); block(((x0+x1)/2,y+R.uniform(-.012,.012),z+q/2),(x1-x0,t,q-.02),wood(k),bev=.015,jit=.008,sub=2); z+=h
def window(x,y,z,w,h,c='#ffb04a',on=True):
    block((x,y+.02,z),(w,.06,h),lit(c,1.5) if on else mat('glass','#1c1836',rough=.3),bev=.01,jit=0,sub=1); f=wood(2)
    for a,b in ((-w/2,0),(w/2,0)): block((x+a,y-.05,z),(.09,.12,h+.12),f,bev=.012,jit=0,sub=1)
    for b in (-h/2,0,h/2): block((x,y-.05,z+b),(w+.12,.12,.07),f,bev=.012,jit=0,sub=1)
    block((x,y-.05,z),(.05,.1,h),f,bev=.01,jit=0,sub=1)
    if on: light('POINT',(x,y-.7,z),c,14,.3)
def posts(x0,x1,y,z,n,k=3):
    for i in range(n): x=x0+(x1-x0)*i/(n-1); block((x,y,z/2),(.14,.14,z),wood(k),bev=.02,jit=.01)
def shingle(x0,x1,y,z,d=1.0,k=3):   # 斜屋簷
    o=block((0,0,0),(x1-x0,d,.09),wood(k),bev=.02,jit=.015); o.matrix_world=Matrix.Translation(((x0+x1)/2,y,z))@Matrix.Rotation(.32,4,'X')
    x=x0+.2
    while x<x1: q=block((0,0,0),(.05,d,.12),wood(1),bev=.01,jit=0,sub=1); q.matrix_world=Matrix.Translation((x,y,z+.02))@Matrix.Rotation(.32,4,'X'); x+=.42
def board(x,y,z,w,h,c,shape):
    block((x,y,z),(w,.1,h),wood(2),bev=.03,jit=.01); block((x,y-.06,z),(w-.16,.04,h-.16),mat('bd'+c,c,rough=.8),bev=.01,jit=0,sub=1); g=mat('brass','#e0a850',metal=.6,rough=.4); Y=y-.1
    if shape=='mug':
        block((x-.05,Y,z),(.28,.05,.34),g,bev=.03,jit=0,sub=1); tube([V((x+.1,Y,z+.09)),V((x+.24,Y,z+.09)),V((x+.24,Y,z-.09)),V((x+.1,Y,z-.09))],.028,g); ball((x-.05,Y,z+.19),(.19,.05,.08),mat('foam','#f4e6dc'))
        for s in(-1,1): 
            for k in range(3): ball((x+s*(.55+k*.22),Y,z),.05,g)
    if shape=='star':
        vs=[V((x+math.sin(i*math.pi/5)*(.26 if i%2==0 else .11),Y,z+math.cos(i*math.pi/5)*(.26 if i%2==0 else .11))) for i in range(10)]; obj('s',vs,[tuple(range(10))],g,smooth=False,solid=.04)
        for s in(-1,1): block((x+s*.62,Y,z),(.4,.04,.07),g,bev=.01,jit=0,sub=1)
    if shape=='coin':
        for k in(-1,0,1): lathe([(.17,-.02),(.17,.02)],g,Matrix.Translation((x+k*.42,Y,z))@Matrix.Rotation(math.pi/2,4,'X'))
def house(x,w,h,k,door='swing',roof='flat',sign=None,story=1,y=1.2):
    x0,x1=x-w/2,x+w/2; planks(x0,x1,0,h,y,k)
    for q in(x0,x1): block((q,y-.03,h/2),(.16,.2,h),wood(3),bev=.02,jit=.01)
    if roof=='flat': block((x,y-.05,h+.08),(w+.3,.36,.18),wood(3),bev=.03,jit=.01); block((x,y-.02,h+.4),(w*.62,.16,.6),wood(k),bev=.03,jit=.01); block((x,y-.05,h+.74),(w*.7,.26,.12),wood(3),bev=.02,jit=.01)
    else:
        obj('gb',[(x0-.2,y,h),(x1+.2,y,h),(x,y,h+w*.36)],[(0,1,2)],wood(k),smooth=False,solid=.16)
        for s in(-1,1): o=block((0,0,0),(w*.68,.5,.12),wood(3),bev=.02,jit=.01); o.matrix_world=Matrix.Translation((x+s*w*.27,y-.05,h+w*.185))@Matrix.Rotation(s*.62,4,'Y')
    if door=='swing':   # 酒館彈簧門
        block((x,y-.02,.85),(1.2,.06,1.7),lit('#ff9a3a',1.6),bev=.01,jit=0,sub=1); light('POINT',(x,y-1.0,1.0),'#ff9a3a',50,.4)
        for s in(-1,1):
            block((x+s*.29,y-.14,.85),(.52,.07,.85),wood(2),bev=.02,jit=0,sub=1)
            for q in range(4): block((x+s*.29,y-.19,.58+q*.18),(.42,.05,.07),wood(1),bev=.01,jit=0,sub=1)
        for q in(-.66,.66): block((x+q,y-.1,.95),(.13,.2,1.9),wood(3),bev=.02,jit=0,sub=1)
    elif door: block((x,y-.06,.85),(.85,.1,1.7),wood(3),bev=.02,jit=.01); ball((x+.28,y-.13,.85),.05,mat('brass','#e0a850',metal=.6,rough=.4))
    if sign: board(x,y-.2,h+.12 if roof=='flat' else h-.35,min(2.2,w*.75),.62,*sign)
def lamp(x,y,z=1.9):
    ir=mat('iron','#3a3654',metal=.6,rough=.45); tube([V((x,y+.3,z+.45)),V((x,y,z+.45)),V((x,y,z+.3))],.03,ir,res=1); lathe([(.05,.3),(.15,.22),(.12,.16),(.12,-.06),(.15,-.1)],ir,Matrix.Translation((x,y,z)),n=8); ball((x,y-.03,z+.05),(.115,.115,.11),lit('#ffc85a',4)); light('POINT',(x,y-.45,z),'#ffa040',45,.12)
def town():
    # 木棧道
    x=-14
    while x<14: w=R.uniform(.3,.42); block((x+w/2,.2,.10),(w-.03,1.7,.12),wood(2),bev=.015,jit=.01,sub=2); x+=w
    block((0,-.66,.02),(28,.12,.2),wood(3),bev=.02,jit=.01)
    house(-10.6,3.4,3.0,1,'shut','gable'); window(-11.6,1.12,1.2,.6,.8); window(-10.6,1.12,2.6,.6,.6,on=False)
    # 酒館：兩層、陽台
    house(-6.3,4.9,5.2,0,'swing','flat',('#7a2440','mug')); window(-8.0,1.12,1.25,.8,1.0); window(-4.6,1.12,1.25,.8,1.0)
    for q in(-7.9,-6.3,-4.7): window(q,1.12,3.75,.75,1.15,'#ff8a5a' if q==-6.3 else '#ffb04a',q!=-4.7)
    block((-6.3,.55,2.66),(5.2,1.5,.13),wood(3),bev=.02,jit=.01); posts(-8.8,-3.8,-.1,2.6,5)
    for q in np.linspace(-8.8,-3.8,17): block((q,-.12,3.0),(.07,.07,.56),wood(2),bev=.01,jit=0,sub=1)
    block((-6.3,-.12,3.32),(5.2,.12,.1),wood(3),bev=.02,jit=0,sub=1); lamp(-7.25,-.1); lamp(-5.35,-.1)
    # 鐘塔：正中央，真訊號就是鐘聲
    planks(-1.5,1.5,0,4.2,1.8,3); 
    for q in(-1.5,1.5): block((q,1.72,2.1),(.2,.26,4.2),wood(1),bev=.02,jit=.01)
    block((0,1.7,4.25),(3.5,.7,.2),wood(1),bev=.03,jit=.01)
    for q in(-1.2,1.2): block((q,1.8,5.3),(.24,.3,2.0),wood(3),bev=.02,jit=.01)
    block((0,1.8,6.35),(3.1,.7,.2),wood(1),bev=.03,jit=.01); obj('rf',[(-1.7,1.5,6.45),(1.7,1.5,6.45),(0,1.8,7.75),(1.7,2.2,6.45),(-1.7,2.2,6.45)],[(0,1,2),(1,3,2),(4,0,2)],wood(1),smooth=False,bevel=.03); ball((0,1.6,7.8),.12,mat('brass','#e0a850',metal=.6,rough=.4))
    lathe([(.52,-.72),(.5,-.6),(.34,-.25),(.3,0),(.16,.14),(.03,.18)],mat('bell','#f0b850',metal=.75,rough=.3,emit='#ff9a2a',es=.12),Matrix.Translation((0,1.7,5.95)),sub=1); ball((0,1.5,5.2),.11,mat('iron','#3a3654')); light('POINT',(0,.4,5.6),'#ffb050',60,.3)
    window(0,1.72,3.0,.9,.9,'#ff9a5a'); block((0,1.7,.95),(1.3,.14,1.9),wood(1),bev=.02,jit=.01); lamp(-1.1,1.2); lamp(1.1,1.2)
    # 警長辦公室
    house(4.6,3.9,3.3,2,'shut','flat',('#2c3e7a','star')); window(3.3,1.12,1.3,.8,.9); window(5.95,1.12,1.3,.8,.9)
    for q in(5.75,5.95,6.15): block((q,1.0,1.3),(.05,.05,.9),mat('iron','#3a3654',metal=.6,rough=.45),bev=.01,jit=0,sub=1)
    shingle(2.5,6.7,.45,2.42); posts(2.7,6.5,-.05,2.25,3); lamp(5.3,-.05,1.55)
    # 銀行
    house(8.9,4.0,4.5,1,'shut','flat',('#3a5a4a','coin')); window(7.7,1.12,1.3,.8,1.0); window(10.1,1.12,1.3,.8,1.0,on=False); window(8.1,1.12,3.3,.7,.9,on=False); window(9.7,1.12,3.3,.7,.9)
    for q in(7.1,10.7): lathe([(.24,0),(.17,.15),(.15,2.5),(.24,2.7)],wood(2),Matrix.Translation((q,-.05,.1)),n=14)
    block((8.9,.4,2.85),(4.2,1.2,.2),wood(3),bev=.03,jit=.01); lamp(8.2,-.05)
    # 風車塔身（葉片另外轉）
    for a,b in((12.2,-.1),(13.8,.1)): limb((a,2.4,0),(13+(a-13)*.25,2.4,5.6),[(0,.08),(1,.06)],wood(1),n=6)
    for z in(1.4,2.8,4.2): e=.8-.6*z/5.6; block((13,2.4,z),(e*2+.1,.08,.08),wood(1),bev=.01,jit=0,sub=1)
    block((-13.4,1.4,2.0),(2.2,.2,4.0),wood(3),bev=.03,jit=.04)
def floor():
    m=mat('dirt','#9a6a70',rough=.95,bump=.9,scale=3.4,col2='#7a4e62',edge='#d8a48e'); dk=mat('dirt2','#4e3450',rough=.95,bump=1,scale=2,col2='#37284a',edge='#8a6078')
    n=140; ny=16; vs=[]; fs=[]
    for j in range(ny):
        for i in range(n):
            x=-13+26*i/(n-1); y=-1.15+3.6*j/(ny-1); rut=-.05*math.exp(-((y-.35)/.14)**2)-.05*math.exp(-((y-1.2)/.14)**2); vs.append((x,y,.03*noise.noise(V((x*1.3,y*2,0)))+.02*noise.noise(V((x*5,y*5,3)))+rut-.02))
    for j in range(ny-1):
        for i in range(n-1): a=j*n+i; fs.append((a,a+1,a+n+1,a+n))
    obj('ground',vs,fs,m)
    x=-13
    while x<13: w=R.uniform(1.4,2.6); rock((x+w/2,-1.0,-.55),(w*.62,.34,.52),dk,disp=.3,sub=5,seed=x,flat=.36); rock((x+w/2+.4,-.9,-1.5),(w*.7,.4,.8),dk,disp=.35,sub=5,seed=x+40); x+=w
    for _ in range(46): x=R.uniform(-12.6,12.6); y=R.uniform(-1.0,1.9); r=R.uniform(.03,.09); rock((x,y,.0),(r*1.4,r,r),m if R.random()<.6 else dk,sub=2,seed=x)
    bn=mat('bone','#e8d8c8',rough=.7)
    for x in(-5.6,6.4):   # 崖面露出的牛頭骨
        ball((x,-1.42,-.72),(.17,.12,.15),bn); ball((x,-1.47,-.9),(.1,.09,.15),bn)
        for s in(-1,1): tube([V((x+s*.13,-1.42,-.66)),V((x+s*.34,-1.42,-.66)),V((x+s*.44,-1.42,-.5)),V((x+s*.42,-1.42,-.38))],lambda q:.045*(1-q)+.01,bn,res=2); ball((x+s*.075,-1.53,-.74),.04,mat('void','#150c20'))
    gm=[mat(f'grass{i}',c,rough=.8) for i,c in enumerate(['#8a7a4a','#a88a50','#c8a05a','#6a6048'])]
    grass(-12.8,12.8,-1.1,-.85,.0,90,.2); grass(-12.8,12.8,1.4,2.2,.0,90,.26)
def front():   # 最前景剪影：欄杆與乾草
    w=mat('sil','#241a38',rough=.9,bump=.6,edge='#4a3560')
    for x in list(np.arange(-13,-7.5,1.6))+list(np.arange(7.9,13.5,1.6)): block((x,0,.55),(.2,.2,1.5),w,bev=.03,jit=.03,rot=R.uniform(-.1,.1))
    for a,b in((-13.6,-7.7),(7.7,13.6)):
        for z in(.5,1.0): block(((a+b)/2,-.05,z),(b-a,.1,.16),w,bev=.02,jit=.03)
def blades():
    m=wood(2)
    for i in range(8): a=i/8*math.tau; M=Matrix.Rotation(a,4,'Y'); obj('bl',[M@V(q) for q in((.25,-.04,-.05),(1.65,-.09,-.22),(1.65,.05,.2),(.25,.02,.06))],[(0,1,2,3)],m,smooth=False,solid=.05)
    bpy.ops.mesh.primitive_torus_add(rotation=(math.pi/2,0,0),major_radius=1.15,minor_radius=.03); bpy.context.object.data.materials.append(m); ball((0,-.08,0),.2,mat('brass','#e0a850',metal=.6,rough=.4))
def sign(real):
    fr=mat('sgf','#8a4a2a',rough=.6,bump=.4) if real else mat('sgf','#3a2440',rough=.7,bump=.4); fc=mat('sgc','#fff0c8',rough=.7,emit='#ffe0a0',es=.45) if real else mat('sgc','#c22a44',rough=.7,emit='#a01838',es=.35); go=mat('gold','#ffc44a',metal=.8,rough=.32)
    block((0,.05,-.12),(4.3,.2,1.75),fr,bev=.12,jit=.012); block((0,-.08,-.12),(3.9,.08,1.36),fc,bev=.05,jit=0,sub=1)
    for s in(-1,1):
        ball((s*1.95,-.1,.6),.1,go); ball((s*1.95,-.1,-.84),.1,go)
        for i in range(4): tube([V((s*1.3+math.cos(t)*(.05 if i%2 else .09),0,.82+i*.12+math.sin(t)*.09)) for t in np.linspace(0,math.tau,9)],.025,mat('iron','#5a5678',metal=.6,rough=.4),res=1)
    if real:
        for i in range(11):
            for z in(.70,-.94): ball(((i-5)*.36,-.1,z),.062,lit('#ffe27a',4))
def barrel():
    w=mat('brl','#9a5a3a',rough=.7,bump=.5,scale=7,col2='#74402e',edge='#d89a68'); ir=mat('iron','#5b5870',metal=.7,rough=.4); lathe([(.4,0),(.5,.3),(.53,.55),(.5,.82),(.4,1.1),(.36,1.1),(.36,1.03)],w,n=20); 
    for z,r in((.16,.465),(.4,.53),(.72,.53),(.96,.465)): lathe([(r,-.035),(r+.015,0),(r,.035)],ir,Matrix.Translation((0,0,z)))
def crates():
    w=mat('brl','#9a6444',rough=.8,bump=.5,scale=7,col2='#7a4a36',edge='#d8a070'); f=mat('frm','#6a3e34',rough=.8)
    for x,z,s,r in((-.42,.42,.84,.1),(.48,.4,.8,-.12),(.0,1.2,.76,.25)):
        block((x,0,z),(s,s,s),w,bev=.02,jit=.01,rot=r)
        for a in(-1,1): block((x,0,z+a*(s/2-.06)),(s+.06,s+.06,.12),f,bev=.02,jit=.01,rot=r,sub=1)
def cactus():
    g=mat('cac','#3f8a5a',rough=.7,bump=.5,scale=9,col2='#2c6a54',edge='#8ad088'); limb((0,0,-.1),(0,0,2.4),[(0,.24),(.1,.27),(.85,.25),(.97,.15),(1,.03)],g,n=16)
    for s,z,h in((-1,1.0,.95),(1,.75,.8)): tube([V((0,0,z)),V((s*.45,-.02,z-.02)),V((s*.62,-.02,z+.1)),V((s*.62,-.02,z+h))],.155,g)
    fl=mat('flw','#ff5a8a',emit='#ff3a6a',es=.4); ball((0,-.05,2.42),(.13,.13,.09),fl); ball((-.62,-.05,1.98),(.09,.09,.07),fl)
def weed():
    m=mat('wd','#c08a4e',rough=.9); m2=mat('wd2','#7a4e3a',rough=.9)
    for i in range(34):
        q=Quaternion((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized().to_matrix(); r=R.uniform(.3,.46); pts=[q@V((math.cos(t)*r,math.sin(t)*r*R.uniform(.8,1),.08*math.sin(t*3))) for t in np.linspace(0,R.uniform(3,5.6),9)]; tube(pts,.022,m if i%3 else m2,res=1)
def crow(up):
    b=mat('crw','#2c2450',rough=.5,edge='#7a68c0'); w=mat('crw2','#4a3c80',rough=.5); ball((0,0,0),(.3,.15,.15),b,rot=(0,-.15,0)); ball((-.3,0,.09),(.13,.11,.12),b); obj('bk',[(-.4,-.03,.12),(-.4,.03,.12),(-.6,0,.05),(-.4,0,.03)],[(0,1,2),(0,2,3),(1,3,2)],mat('beak','#ffb03a'),smooth=False,solid=.02); ball((-.36,-.1,.12),.03,emi('ce','#ffe27a',5))
    obj('tl',[(.22,-.08,0),(.22,.08,0),(.56,.1,-.02),(.56,-.1,-.06)],[(0,1,2,3)],b,smooth=False,solid=.04); z=.42 if up else -.34
    for s,m in((-1,w),(1,b)): obj('wg',[(-.14,s*.1,.05),(.16,s*.1,.05),(.42,s*.36,z*.9),(.16,s*.44,z*1.1),(-.06,s*.32,z*.75)],[(0,1,2,3,4)],m,smooth=False,solid=.04)
def coin(): g=mat('gold','#ffc83a',metal=.5,rough=.3,emit='#ff9a1a',es=.35); M=Matrix.Rotation(math.pi/2,4,'X'); lathe([(.18,-.04),(.2,-.02),(.2,.02),(.18,.04)],g,M); lathe([(.12,.04),(.12,.055),(.07,.055)],mat('g2','#fff0a0',emit='#ffd45a',es=.5),M)
def poster():
    p=mat('pp','#f0d8a8',rough=.9); k=mat('ink','#6a3038'); obj('p',[(-.27,0,-.35),(.27,0,-.35),(.26,-.05,.35),(-.26,-.05,.35)],[(0,1,2,3)],p,smooth=False,solid=.03)
    for z,w in((.24,.36),(-.2,.3),(-.28,.2)): block((0,-.08,z),(w,.02,.05),k,bev=.005,jit=0,sub=1)
    ball((0,-.08,.0),(.1,.02,.11),mat('sk','#c88a68')); block((0,-.1,.09),(.28,.02,.04),k,bev=.005,jit=0,sub=1); block((0,-.1,.13),(.14,.02,.08),k,bev=.005,jit=0,sub=1)
def fan(i,p):
    sk=mat('sk',['#d89a78','#f0c0a0','#b87858','#e8b090'][i],rough=.6); cl=mat('cl',['#7a5a4a','#a04a78','#4a6a5a','#6a5a9a'][i],rough=.8); hc=mat('hc',['#4a3040','#f0c878','#c89a5a','#3a3a5a'][i],rough=.8); dk=mat('ink','#1c1230')
    up=p=='b'; limb((0,0,-.3),(0,0,.62),[(0,.3),(.5,.32),(.9,.24),(1,.1)],cl,sy=.75); H=V((0,-.03,.86)); ball(H,(.22,.2,.24),sk)
    for s in(-1,1):
        ball(H+V((s*.08,-.19,.03)),(.03,.02,.045),dk)
        a=V((s*.27,0,.48)); b=V((s*.5,-.05,.72)) if up else V((s*.36,-.1,.24)); c=V((s*.46,-.05,1.12)) if up else V((s*.2,-.28,.18)); limb(a,b,[(0,.09),(1,.075)],cl); limb(b,c,[(0,.075),(1,.065)],cl); ball(c,.085,sk)
    if up: ball(H+V((0,-.19,-.1)),(.07,.03,.06),dk)
    if i==1: ball(H+V((0,.05,.05)),(.26,.2,.27),hc); ball(H+V((0,.03,.33)),(.13,.13,.12),hc); ball(H+V((0,-.02,0)),(.21,.2,.22),sk)
    elif i==3: ball(H+V((0,.03,.16)),(.24,.22,.15),hc); lathe([(.34,.13),(.34,.16),(.2,.17)],hc,Matrix.Translation(H)); lathe([(.19,.15),(.18,.44),(.02,.45)],hc,Matrix.Translation(H))
    else: lathe([(.40,.13),(.41,.16),(.21,.17),(.2,.3),(.15,.36),(.02,.34)],hc,Matrix.Translation(H)); limb(H+V((-.12,-.18,-.08)),H+V((.12,-.18,-.08)),[(0,.02),(.5,.045),(1,.02)],hc) if i==0 else None
def grad(name,top,bot,z0,z1):   # 遠景用自發光漸層，霧的濃淡才能固定
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=z0; r.inputs[2].default_value=z1; L.new(s.outputs[2],r.inputs[0])
    c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color=hexc(bot); c.color_ramp.elements[1].color=hexc(top); L.new(r.outputs[0],c.inputs[0]); nm=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],nm.inputs[0]); mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; mr.inputs[3].default_value=.72; mr.inputs[4].default_value=1.4; L.new(nm.outputs[0],mr.inputs[0])
    e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); L.new(mr.outputs[0],e.inputs[1]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0]); return m
def mesa(x,y,w,h,m,seed):
    o3=V((seed*3.7,seed,0)); n=72; ps=[(1.7,-9),(1.35,h*.2),(1.12,h*.42),(1.0,h*.45),(.95,h*.7),(1.0,h*.73),(.93,h*.97),(.86,h),(.3,h*1.02)]; vs=[]; fs=[]
    for r,z in ps:
        for i in range(n): a=i/n*math.tau; k=1+.22*noise.noise(V((math.cos(a)*1.6,math.sin(a)*1.6,0))+o3)+.09*noise.noise(V((math.cos(a)*7,math.sin(a)*7,z*.1))+o3); vs.append((x+math.cos(a)*r*w*k,y+math.sin(a)*r*w*.6*k,z+.3*noise.noise(V((a*2,z,seed)))))
    for j in range(len(ps)-1):
        for i in range(n): fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    fs.append(tuple((len(ps)-1)*n+i for i in range(n))); obj('mesa',vs,fs,m,smooth=False)
def mid():
    a=grad('m1','#8a5296','#d87890',0,13); b=grad('m2','#4c357c','#8a4c80',-1,10)
    for i,(x,w,h) in enumerate([(-33,7,13),(-17,3.4,9),(-9.5,1.3,10.5),(11,1.5,12),(18,4.6,10),(35,8,14)]): mesa(x,58,w,h,a,i+1)
    for i,(x,w,h) in enumerate([(-24,5,7.5),(-13.5,1.0,7.6),(24,5.6,7.2),(14.4,.9,6.2)]): mesa(x,36,w,h,b,i+11)
    rock((0,45,-6),(70,12,6.2),b,disp=.12,sub=5,seed=3)
def sky():
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; N=nt.nodes; L=nt.links; bg=N['Background']; t=N.new('ShaderNodeTexCoord'); s=N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['Generated'],s.inputs[0]); nn=N.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value=2.6; nn.inputs['Detail'].default_value=8; nn.inputs['Distortion'].default_value=.5
    mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,6.5); L.new(t.outputs['Generated'],mp.inputs[0]); L.new(mp.outputs[0],nn.inputs[0]); a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; L.new(nn.outputs[0],a.inputs[0]); a.inputs[1].default_value=.36; L.new(s.outputs[2],a.inputs[2])
    c=N.new('ShaderNodeValToRGB'); E=c.color_ramp.elements; E[0].position=.12; E[0].color=hexc('#ff9a70'); E[1].position=.72; E[1].color=hexc('#1c1650')
    for p,h in[(.2,'#f0708a'),(.3,'#b04c92'),(.42,'#6a3a90'),(.56,'#3a2874')]: x=E.new(p); x.color=hexc(h)
    L.new(a.outputs[0],c.inputs[0]); L.new(c.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.8
def build(n):
    if n.startswith('fan'): return lambda:fan(int(n[3]),n[4])
    return dict(signA=lambda:sign(1),signB=lambda:sign(0),crow1=lambda:crow(1),crow2=lambda:crow(0),hat1=lambda:rig_hat(Matrix.Scale(1.3,4),1),hat2=lambda:rig_hat(Matrix.Scale(1.3,4),2)).get(n) or globals()[n]
if __name__=='__main__':
    out=sys.argv[2]; os.makedirs(out,exist_ok=True)
    for n in sys.argv[1].split(','):
        R.seed(sum(map(ord,n))); MATS.clear(); render(n,f'{out}/{n}.exr',SIZE[n],build(n),n in('sky','mid'),n=='sky',{'town':.75,'front':.4}.get(n,1.7))
