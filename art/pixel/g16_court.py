"""python g16_court.py <輸出資料夾> [名稱,名稱]：投籃對決的屋頂球場、籃框、球、干擾道具與觀眾。先算 EXR 再直接打包成 PNG。"""
import sys; from env import *
import pack,pack_env; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import binary_dilation
RED,BLU='#e8283f','#2f7ae0'
def strip(pts,wx,wy,m,z=.012,loop=False):
    """地板線：前傾鏡頭把深度壓扁，所以縱深方向要畫得比較粗"""
    vs=[];fs=[];n=len(pts)
    for i in range(n):
        a=V((*pts[i-1 if loop or i else 0],0)); b=V((*pts[(i+1)%n if loop or i<n-1 else i],0)); t=(b-a).normalized(); nx,ny=-t.y,t.x; vs+=[(pts[i][0]+nx*wx,pts[i][1]+ny*wy,z),(pts[i][0]-nx*wx,pts[i][1]-ny*wy,z)]
    for i in range(n if loop else n-1): j=(i+1)%n; fs.append((2*i,2*i+1,2*j+1,2*j))
    obj('ln',vs,fs,m,smooth=False)
def box(c,s,m,bev=.03,jit=0): o=block(c,s,m,bev=bev,jit=jit,sub=1); o.rotation_euler=(0,0,0); return o
def floor():
    base=mat('asph','#45447e',rough=.75,bump=.5,scale=5,col2='#545292'); out=mat('out','#352f6a',rough=.8,bump=.5,scale=4,col2='#443c80'); ln=mat('line','#f2ecff',rough=.7,emit='#c8b8ff',es=.25); cc=mat('conc','#3a3570',rough=.9,bump=.8,scale=3,col2='#4a4488',edge='#8a84c8'); dk=mat('dkc','#241f50',rough=.95,bump=.6,scale=3)
    box((0,.6,-.2),(27,11.4,.38),out,bev=.02); box((0,0,-.2),(18.7,7.4,.4),base,bev=.004)
    def num(ch,x,m):
        bpy.ops.object.text_add(location=(x,-.1,.016)); o=bpy.context.object; o.data.body=ch; o.data.align_x='CENTER'; o.data.align_y='CENTER'; o.data.extrude=.002; o.data.offset=.03; o.scale=(1.9,6.4,1); o.data.materials.append(m)
    # 左半是玩家 1（紅），右半是玩家 2（藍）；外側深色是 3 分區
    for s,c,lo in((-1,RED,'#a8346e'),(1,BLU,'#3a62c4')):
        q=lambda n,x0,x1,m:obj(n,[(x0,-3.65,.006),(x1,-3.65,.006),(x1,3.65,.006),(x0,3.65,.006)],[(0,1,2,3) if s>0 else (3,2,1,0)],m,smooth=False)
        q('near',s*3.2,s*6.4,mat('near'+c,lo,rough=.6,bump=.4,scale=5)); q('far',s*6.4,s*9.3,mat('far'+c,c,rough=.5,bump=.4,scale=5))
        num('2',s*4.8,mat('n2'+c,{RED:'#d868a0',BLU:'#6c98ec'}[c],rough=.7)); num('3',s*7.85,mat('n3','#fff0d8',rough=.7,emit='#ffe0b0',es=.35)); [strip([(s*x,-3.65),(s*x,3.65)],.05,.17,ln) for x in(3.2,6.4)]
    strip([(-9.3,-3.65),(9.3,-3.65),(9.3,3.65),(-9.3,3.65)],.05,.17,ln,loop=True)
    # 屋頂邊緣：燈條、水泥女兒牆與通風口
    box((0,-5.2,-.12),(27,.35,.42),cc,bev=.04,jit=.01)
    for i in range(18): x=-12.75+i*1.5; box((x,-5.42,-.2),(1.3,.05,.075),emi('n1','#ff4a9a',2.6) if i%6<3 else emi('n2','#3fd8ff',2.6),bev=.01)
    for row in range(5):
        x=-13.4+(row%2)*.5
        while x<13.4: w=R.uniform(.9,1.3); box((x+w/2,-5.2,-.55-row*.42),(w-.05,.4,.38),cc if R.random()<.8 else dk,bev=.04,jit=.015); x+=w
    for x in(-10.2,-3.4,3.9,10.6): box((x,-5.42,-1.05),(1.1,.1,.6),dk,bev=.03); [box((x,-5.49,-.85-.13*i),(.95,.05,.05),mat('mt','#7a74b8',metal=.5,rough=.4),bev=.01) for i in range(4)]
def speaker(x,y,z,w,h,c):
    bx=mat('spk','#262154',rough=.6); e=emi('sp'+c,c,2.6); box((x,y,z+h/2),(w,.6,h),bx,bev=.05); g=mat('cone','#4a4490',rough=.5)
    for zz,r in((.3,.36),(.74,.2)): c0=(x,y-.32,z+h*zz); M=Matrix.Translation(c0)@Matrix.Rotation(math.pi/2,4,'X'); r*=w; lathe([(r,0),(r*.9,.03),(r*.4,-.06),(.01,-.03)],g,M); tube([V((c0[0]+math.cos(a)*r*1.06,y-.35,c0[2]+math.sin(a)*r*1.06)) for a in np.linspace(0,math.tau,22)],.025,e,res=1)
def stand():
    wd=mat('plank','#6a4a86',rough=.7,bump=.4,scale=4,col2='#7c5894'); ir=mat('iron','#4a4688',metal=.5,rough=.4); dk=mat('dkm','#2a2458',rough=.8); pk=emi('pk','#ff4a9a',2.8); cy=emi('cy','#3fd8ff',2.8); yl=emi('yl','#ffd06a',2.6)
    for s in(-1,1):
        for y,z in((4.7,.35),(5.6,.85)):
            box((s*6.7,y,z-.06),(5.6,.75,.12),wd,bev=.03); box((s*6.7,y+.1,z/2-.08),(5.5,.5,z-.1),dk,bev=.02)
            for i in range(7): box((s*6.7-2.7+i*.9,y-.3,z/2-.06),(.07,.07,z-.1),ir,bev=.01)
        # 投光燈塔
        for q in(-.14,.14): limb((s*10.2+q,5.8,0),(s*10.2+q,5.8,6.6),[(0,.05),(1,.045)],ir,n=8)
        for i in range(9): limb((s*10.2-.14,5.8,.3+i*.7),(s*10.2+.14,5.8,.65+i*.7),[(0,.025),(1,.025)],ir,n=6)
        box((s*10.2,5.7,6.8),(1.5,.3,.75),dk,bev=.05); [ball((s*10.2+(i-1)*.46,5.5,6.8+j*.17),(.17,.06,.14),emi('lamp','#fff0d8',4)) for i in range(3) for j in(-1,1)]
    # DJ 台與拱架
    box((0,4.7,.6),(2.6,.8,1.2),dk,bev=.05); box((0,4.7,1.23),(2.8,.95,.09),ir,bev=.02); [box((x,4.28,.6),(.05,.05,1.0),pk if x<0 else cy,bev=.01) for x in(-1.2,1.2)]
    tube([V((math.cos(a)*.34,4.27,.62+math.sin(a)*.34)) for a in np.linspace(0,math.tau,24)],.035,yl,res=1); tube([V((-.34,4.26,.62)),V((.34,4.26,.62))],.028,yl,res=1); tube([V((0,4.26,.28)),V((0,4.26,.96))],.028,yl,res=1)
    for x in(-.75,.75): lathe([(.34,0),(.34,.05),(.05,.07)],ir,Matrix.Translation((x,4.6,1.28)))
    for s,c in((-1,'#ff4a9a'),(1,'#3fd8ff')): speaker(s*2.05,4.8,0,1.05,1.35,c); speaker(s*2.05,4.85,1.36,.9,1.05,c)
    for s in(-1,1):
        for q in(-.16,.16): limb((s*3.05+q,5.4,0),(s*3.05+q,5.4,4.5),[(0,.045),(1,.045)],ir,n=8)
        for i in range(8): limb((s*3.05-.16,5.4,.2+i*.55),(s*3.05+.16,5.4,.5+i*.55),[(0,.028),(1,.028)],ir,n=6)
    for q in(-.17,.17): limb((-3.2,5.4,4.55+q),(3.2,5.4,4.55+q),[(0,.045),(1,.045)],ir,n=8)
    for i in range(16): limb((-3.2+i*.4,5.4,4.38),(-3.0+i*.4,5.4,4.72),[(0,.028),(1,.028)],ir,n=6)
    # 霓虹標誌：著火的籃球
    box((0,5.2,4.6),(2.1,.12,1.5),mat('sg','#1c1746',rough=.8),bev=.05); g=V((-.05,5.08,4.52)); N=lambda pts,m,r=.04:tube([g+V((x,0,z)) for x,z in pts],r,m,res=1); og=emi('og','#ff8a3a',3)
    N([(math.cos(a)*.44,math.sin(a)*.44) for a in np.linspace(0,math.tau,26)],og); N([(-.44,0),(.44,0)],og,.03); N([(0,-.44),(0,.44)],og,.03); [N([(s*.36,-.26),(s*.18,0),(s*.36,.26)],og,.03) for s in(-1,1)]
    for i,(a,l) in enumerate([(55,.42),(85,.6),(115,.5),(145,.34)]): q=D(a); p=(math.cos(q)*.55,math.sin(q)*.55); N([p,(p[0]+math.cos(q+.5)*l*.5,p[1]+math.sin(q+.3)*l*.4),(p[0]+math.cos(q-.2)*l,p[1]+math.sin(q)*l*.9)],[pk,yl,pk,cy][i],.035)
    # 自動販賣機與雜物
    for x,c,e in((-3.75,'#8a2a5c',pk),(3.75,'#2a4a94',cy)):
        box((x,5.3,1.0),(.95,.7,2.0),mat('vm'+c,c,rough=.4),bev=.05); box((x-.1,4.93,1.25),(.6,.04,1.1),emi('vs','#a8c8ff',1.1),bev=.01); [box((x-.32+i*.15,4.9,.9+j*.35),(.09,.03,.2),[pk,cy,yl,og][(i+j)%4],bev=.01) for i in range(4) for j in range(3)]; box((x,4.93,1.88),(.8,.04,.12),e,bev=.01)
    for x,y,z,s in((-9.6,4.6,.3,.6),(-10.25,4.7,.3,.6),(-9.9,4.65,.88,.55),(9.7,4.6,.35,.7)): box((x,y,z),(s,s,s),wd,bev=.04,jit=.01)
    bl=mat('spare','#ff8a3a',rough=.6); [ball((x,4.4,.22),.24,bl) for x in(9.0,-8.9+.4*0-.2)]
    for s in(-1,1):   # 燈串
        a,b=V((s*3.2,5.3,4.75)),V((s*10.2,5.6,6.3)); pts=[a.lerp(b,t)+V((0,0,-1.1*4*t*(1-t))) for t in np.linspace(0,1,15)]; tube(pts,.018,dk,res=1)
        for i,p in enumerate(pts[1:-1]): ball(p+V((0,0,-.08)),.075,[yl,pk,cy][i%3],seg=10)
    light('POINT',(0,3.6,4.4),'#ff8a5a',120,.5); light('POINT',(-3.4,3.6,1.6),'#ff4a9a',70,.4); light('POINT',(3.4,3.6,1.6),'#3fd8ff',70,.4)
def board(c):
    def f():
        wh=mat('bw','#e8e4ff',rough=.35,emit='#b8b0f0',es=.18); fr=mat('bf','#8a86d0',metal=.4,rough=.4); tc=emi('bt'+c,c,1.5); ir=mat('iron','#5a5e9a',metal=.5,rough=.4); b=lambda x,z,w,h,m,y=0:box((x,y,z),(w,.07,h),m,bev=.012)
        b(0,.62,1.62,1.1,wh,.05); [b(0,z,1.7,.08,tc) for z in(.08,1.16)]; [b(s*.82,.62,.08,1.14,tc) for s in(-1,1)]; [b(s*.33,.52,.07,.6,tc) for s in(-1,1)]; [b(0,z,.72,.07,tc) for z in(.25,.79)]
        for s in(-1,1): limb((s*.5,.1,1.15),(s*.36,.1,1.62),[(0,.045),(1,.045)],ir,n=8)
        box((0,.1,1.68),(1.0,.2,.17),mat('dkp','#26224e',rough=.7),bev=.04); [ball((s*.3,-.02,1.68),(.075,.05,.075),tc) for s in(-1,1)]; b(0,.02,.34,.14,mat('arm','#e0622a',metal=.3,rough=.4),-.05); light('POINT',(0,-1.8,1.5),'#fff0e0',30,.4)
    return f
def rim(front):
    def f():
        m=mat('rim','#ff6a2a',metal=.2,rough=.35,emit='#ff4a10',es=.35); a0=math.pi if front else 0; tube([V((math.cos(a0+a)*.5,math.sin(a0+a)*.62,0)) for a in np.linspace(0,math.pi,24)],.05,m)
    return f
def bball(i):
    def f():
        m=mat('ball','#ff7a24',rough=.55,bump=.25,scale=22,emit='#ff5a10',es=.12); ln=mat('seam','#4a1420',rough=.8); g=Matrix.Rotation(i*math.pi/8,4,'Y')@Matrix.Rotation(.5,4,'X')@Matrix.Rotation(.35,4,'Z'); ball((0,0,0),.255,m); r=.247; T_=np.linspace(0,math.tau,33); P=lambda f_:tube([g@V(f_(t))for t in T_],.021,ln,res=1)
        P(lambda t:(math.cos(t)*r,math.sin(t)*r,0)); P(lambda t:(0,math.cos(t)*r,math.sin(t)*r))
        for s in(-1,1): P(lambda t:tuple(V((s*(.62+.22*math.cos(2*t)),math.cos(t)*.85,math.sin(t)*.85)).normalized()*r))
    return f
def item(k):
    def wob():
        m=mat('gh','#a070ff',rough=.4,emit='#7a3cff',es=.35); lathe([(.3,-.28),(.27,-.05),(.28,.1),(.2,.27),(.06,.33)],m); [ball((x,0,-.28),(.1,.12,.11),m) for x in(-.2,0,.2)]
        for s in(-1,1): ball((s*.11,-.26,.09),(.07,.04,.09),emi('gw','#ffffff',1.6)); ball((s*.09,-.31,.08),(.035,.03,.045),mat('gk','#1a0c30')); limb((s*.26,-.05,.0),(s*.42,-.1,.14),[(0,.09),(1,.05)],m)
        ball((0,-.27,-.07),(.06,.04,.05),mat('gk','#1a0c30'))
    def small():
        m=mat('ig','#ffb02a',metal=.4,rough=.3,emit='#ff8a10',es=.3); g=emi('gr','#ff5a7a',2); tube([V((math.cos(a)*.13,math.sin(a)*.13,.02+math.sin(a)*.045)) for a in np.linspace(0,math.tau,20)],.045,m); wn=mat('wn','#fff6ee',rough=.7); [limb((x,-.05,-.04),(x*.6,-.05,-.24),[(0,.022),(1,.022)],wn,n=6) for x in(-.1,0,.1)]
        for s in(-1,1): limb((s*.46,-.2,.02),(s*.34,-.2,.02),[(0,.045),(1,.045)],g,n=6); limb((s*.36,-.2,.02),(s*.19,-.2,.02),[(0,.14),(1,.005)],g,n=8)
    def ice():
        m=mat('ic','#8fe4ff',rough=.25,emit='#3fb8ff',es=.45)
        for i in range(3):
            a=i*math.pi/3+math.pi/2; d=V((math.cos(a),0,math.sin(a))); limb(d*-.36,d*.36,[(0,.05),(1,.05)],m,n=6)
            for s in(-1,1):
                for t in(-.7,.7): e=V((math.cos(a+t),0,math.sin(a+t))); limb(d*s*.2,d*s*.2+e*s*.14,[(0,.035),(1,.035)],m,n=6)
        ball((0,-.03,0),.09,mat('icw','#ffffff',rough=.3,emit='#c8f4ff',es=.5))
    return dict(wobble=wob,small=small,ice=ice)[k]
def iceblock():
    m=mat('ib','#6fd0ff',rough=.2,bump=.3,scale=2,col2='#a8ecff',emit='#2f9ae0',es=.3,edge='#f0ffff'); o=block((0,0,1.16),(1.25,.9,2.3),m,bev=.12,jit=.06,sub=2)
    for x,z,h,t in((-.62,.1,.8,-.25),(.6,.05,1.0,.3),(-.4,2.0,.65,-.2),(.35,2.05,.75,.18),(.02,2.15,.5,0)): limb((x,-.2,z),(x+t*h,-.2,z+h),[(0,.2),(.6,.15),(1,.01)],m,n=5)
    for x,z,l in((-.3,1.7,.5),(.28,.9,.4),(-.38,.6,.25)): limb((x,-.5,z),(x+l*.45,-.5,z+l),[(0,.02),(.5,.045),(1,.02)],emi('ig2','#ffffff',1.6),n=6)
def crowd(g,f):
    def go():
        r=random.Random(g*31+5); C=['#6a4a9a','#4a5aa8','#8a4a86','#3f6a9a','#9a5a7a','#5a4ab0']; skin=['#b88aa0','#a07898','#8a6488']; H=['#2a2050','#4a2a5a','#6a3a6a','#8a6ab0','#38306a']
        for i in range(6):
            x=(i-2.5)*.62+r.uniform(-.06,.06); k=r.choice(C); m=mat('t'+k,k,rough=.9); hc=r.choice(H); h=mat('h'+hc,hc,rough=.8); sc=r.choice(skin); s=mat('s'+sc,sc,rough=.8); t=r.uniform(.86,1.05); kind=r.randrange(5); up=r.random()<.6; dz=.07*f if up else 0; p=mat('pt','#2c2860',rough=.9)
            for q in(-.09,.09): limb((x+q,0,0),(x+q,0,.5*t),[(0,.075),(1,.09)],p,n=8)
            limb((x,0,.42*t+dz),(x,0,.92*t+dz),[(0,.16),(.6,.18),(1,.09)],m,n=12,sy=.8); hz=1.1*t+dz; ball((x,0,hz),(.15,.14,.16),s,seg=14); ball((x+.0,.03,hz+.04),(.165,.155,.15),h,seg=14,cut=lambda c:c.y<-.3 and c.z<.45)
            for q in(-1,1): box((x+q*.055,-.145,hz-.0),(.035,.03,.06),mat('ey','#1a1230'),bev=.004)
            if kind==0: ball((x,0,hz+.09),(.165,.16,.09),m); box((x,-.17,hz+.07),(.2,.16,.03),m,bev=.01)
            if kind==1: [ball((x+q*.16,.02,hz+.1),(.075,.07,.075),h,seg=10) for q in(-1,1)]
            if kind==2: ball((x,.0,hz+.17),(.07,.07,.09),h,seg=10)
            for q in(-1,1):
                a=(x+q*.17,0,.84*t+dz)
                if up and (f or q>0): e=(x+q*.27,-.05,1.05*t+dz); b=(x+q*(.2+.07*f),-.06,1.32*t+dz)
                else: e=(x+q*.25,-.04,.64*t+dz); b=(x+q*.1,-.17,.62*t+dz)
                limb(a,e,[(0,.06),(1,.055)],m,n=8); limb(e,b,[(0,.052),(1,.05)],s if kind!=3 else m,n=8); ball(b,.06,s,seg=8)
                if up and f and kind==4 and q>0: limb(b,(b[0],b[1],b[2]+.3),[(0,.03),(1,.035)],emi('gs%d'%(i%2),['#ff6ab0','#6ae0ff'][i%2],2.2),n=6)
    return go
def cat(f):
    def go():
        m=mat('cat','#f0a05a',rough=.8); w=mat('catw','#fff0dc',rough=.8); dk=mat('ct','#241c48',rough=.6); z=-.05*f; e=emi('hp','#4ae0ff',2.4); limb((0,0,-.3),(0,0,.12+z),[(0,.25),(.6,.24),(1,.14)],mat('hd','#7a3ab0',rough=.8),sy=.8); x=.05*(1 if f else -1); c=(x,0,.34+z); ball(c,(.27,.22,.22),m); ball((x,-.16,.27+z),(.12,.08,.08),w)
        for s in(-1,1):
            limb((x+s*.16,0,.46+z),(x+s*.2,0,.72+z),[(0,.11),(1,.01)],m,n=6); box((x+s*.1,-.2,.38+z),(.1,.05,.035 if f else .08),dk,bev=.01); ball((x+s*.28,0,.36+z),(.07,.12,.12),e)
            up=(s>0)==bool(f); limb((s*.22,-.05,.02+z),(s*.42,-.2,(.42 if up else -.16)),[(0,.08),(1,.075)],mat('hd','#7a3ab0',rough=.8),n=8); ball((s*.42,-.2,.48 if up else -.18),.09,m)
        tube([V((x+math.cos(a)*.29,.0,.38+z+math.sin(a)*.27)) for a in np.linspace(.15,math.pi-.15,14)],.03,dk,res=1); ball((x,-.24,.3+z),(.025,.02,.02),dk)
    return go
B=dict(floor=((1040,170,0,-.8),floor),stand=((1040,310,0,3.7),stand),
  iceblock=((84,128,0,1.35),iceblock),**{f'board{i+1}':((76,78,0,.88),board(c)) for i,c in enumerate((RED,BLU))},rimF=((52,18,0,0),rim(1)),rimB=((52,18,0,0),rim(0)),
  **{f'ball{i}':((26,26,0,0),bball(i)) for i in range(8)},**{f'item-{k}':((42,36,0,0),item(k)) for k in('wobble','small','ice')},**{f'crowd{g}{f}':((170,64,0,.72),crowd(g,f)) for g in range(3) for f in range(2)},**{f'cat{f}':((48,56,0,.15),cat(f)) for f in range(2)})
def flat(names,png,k=30,line=(.055,.03,.12)):
    """小圖：共用色盤、描邊，橫向排成一張（顏色＋法線）"""
    L=[pack.sprite(f'{TMP}/{n}.exr') for n in names]; w=np.array([.6,.8,.5]); px=np.concatenate([c[a] for c,_,a in L])*w; pal,_=kmeans2(px,k,iter=30,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]; A=[];N=[]
    for c,n,al in L:
        q=(pal/w)[(((c*w)[:,:,None]-pal)**2).sum(-1).argmin(-1)]; ol=binary_dilation(al)&~al; im=np.zeros((*al.shape,4)); im[al,:3]=q[al]; im[ol,:3]=line; im[al|ol,3]=1; A.append(im); cs,sn=np.cos(D(9)),np.sin(D(9)); v=np.stack([n[...,0],n[...,2]*cs+n[...,1]*sn,-n[...,1]*cs+n[...,2]*sn],-1); v=np.round((v*.5+.5)*13)/13; v[~al]=.5; N.append(v)
    b=lambda q:(np.clip(np.concatenate(q,1),0,1)*255+.5).astype('uint8'); Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(png,optimize=True); Image.fromarray(b(N)).quantize(160,dither=0).save(png.replace('.png','-n.png'),optimize=True)
if __name__=='__main__':
    out=sys.argv[1]; TMP=os.environ.get('TMP16','/tmp/g16env'); os.makedirs(out,exist_ok=True); os.makedirs(TMP,exist_ok=True); only=sys.argv[2].split(',') if len(sys.argv)>2 else None
    for n,(size,fn) in B.items():
        if only and not any(n.startswith(o) for o in only): continue
        MATS.clear(); R.seed(16); render(n,f'{TMP}/{n}.exr',size,fn,key=dict(stand=.75,floor=1.3).get(n,1.7 if not n.startswith(('crowd','cat')) else 1.1))
        if n in('floor','stand'): pack_env.go(f'{TMP}/{n}.exr',out)
    G=dict(ball=[f'ball{i}' for i in range(8)],crowd=[f'crowd{g}{f}' for g in range(3) for f in range(2)],cat=['cat0','cat1'],**{n:[n] for n in('board1','board2','rimF','rimB','iceblock','item-wobble','item-small','item-ice')})
    for n,l in G.items():
        if not only or any(l[0].startswith(o) for o in only): flat(l,f'{out}/{n}.png',44 if n=='crowd' else 26)
