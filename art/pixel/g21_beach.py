"""python g21_beach.py <輸出資料夾> [名稱,名稱]：雙人排球的夕陽沙灘。sky、isle 逐像素畫，其餘用 Blender 算完直接打包成 PNG。"""
import sys; from env import *
import pack_env, g16_court; from g16_court import box, flat, bball as _b; from g16_sky import fbm, ramp, bay, hx, save, zoom
from PIL import Image
RED,BLU='#e8283f','#2f7ae0'
def sky(out):
    H,W=560,1100; r=np.random.default_rng(21); Y,X=np.mgrid[0:H,0:W]; d=bay(H,W); hz=360
    v=Y/hz+.08*(fbm(r,H,W,420,110)-.5); g=np.exp(-((X-W/2)/420.)**2)*.10; im=ramp(np.clip(v+g*np.clip(Y/hz,0,1),0,1),['#1a1650','#251c62','#3a2478','#562d8a','#7a3a98','#a04a9c','#c85e98','#ea7f8e','#ffa884','#ffcf94'],d*.95)
    st=r.random((H,W))<.0013*(1-np.clip(Y/170,0,1)); im[st]=hx('#d8ccff')
    for x,y in zip(r.integers(0,W,18),r.integers(0,120,18)): im[y,max(0,x-1):x+2]=hx('#a090e8'); im[max(0,y-1):y+2,x]=hx('#a090e8'); im[y,x]=1
    # 大夕陽：外圈暈光、橫向雲帶切過
    mx,my,mr=W//2,302,74; q=np.hypot(X-mx,Y-my)/mr; gl=np.clip(1-(q-1)/2.4,0,1)**2; im+=(np.round((gl*.42+d*.05)*9)/9).clip(0)[...,None]*hx('#ff9a78')*(q>1)[...,None]
    s=ramp(np.clip((Y-my+mr)/(2*mr),0,1),['#fffbe0','#fff0b8','#ffdc88','#ffb868','#ff8f66'],d*.8); cut=((Y-my)>6)&(((Y-my-6)%15)<(1+(Y-my)/15.)); im=np.where(((q<1)&~cut)[...,None],s,im)
    c=fbm(r,H,W,300,34,6)-.5+.15*np.exp(-((Y-215)/60.)**2)-.13+.10*np.exp(-((Y-70)/50.)**2); up=np.roll(c,4,0); k=np.clip(c*7,0,1); al=k>.12; sh=np.clip((c-up)*18+.42,0,1); lo=np.clip((Y-40)/240,0,1)
    cl=ramp(sh,['#4a2a80','#7a3c94','#b4559a','#f08a90','#ffd0a0'],d*.9)*(.66+.42*lo)[...,None]; im[al]=(cl*.88+im*.12)[al]; save(im,out+'/sky.png')
def isle(out):
    """遠方的島與帆船"""
    H,W=170,1240; r=np.random.default_rng(5); im=np.zeros((H,W,4)); X=np.arange(W); d=bay(H,W); base=H-6
    def ridge(x0,x1,h,cs,sd):
        rr=np.random.default_rng(sd); n=zoom(rr.random(40),W/39.9,order=3)[:W]; n2=zoom(rr.random(200),W/199.5,order=1)[:W]; t=np.clip((X-x0)/(x1-x0),0,1); top=(base-h*np.sin(t*np.pi)**.6*(.55+.6*n)-5*n2*(t>0)*(t<1)); 
        for x in range(max(0,x0),min(W,x1)):
            y0=int(top[x]); sl=top[min(W-1,x+2)]-top[max(0,x-2)]
            for y in range(max(0,y0),base):
                k=np.clip(.5+sl*.09+(y-y0)/60+d[y,x]*.5+(.18 if ((x*7+y*3+int(n2[x]*60))%11)<3 else 0),0,.99); im[y,x,:3]=hx(cs[int(k*len(cs))]); im[y,x,3]=1
            if y0>0: im[y0,x,:3]=hx(cs[0])*1.12
    ridge(60,330,86,['#a05a9e','#8a4c96','#74418c','#623884'],1); ridge(-60,170,60,['#844a94','#6c3e88','#58347c','#4a2e72'],2); ridge(905,1190,98,['#a05a9e','#8a4c96','#74418c','#623884'],3); ridge(1080,1300,62,['#844a94','#6c3e88','#58347c','#4a2e72'],4)
    # 燈塔
    lx,ly=1010,52
    for y in range(ly,ly+40):
        w=3+(y-ly)//12
        for x in range(lx-w,lx+w+1): im[y,x,:3]=hx('#f0c0c0' if ((y-ly)//8)%2 else '#b04a7a')*(1.05 if x<lx else .8); im[y,x,3]=1
    im[ly-7:ly,lx-3:lx+4,:3]=hx('#fff0b0'); im[ly-7:ly,lx-3:lx+4,3]=1; im[ly-10:ly-7,lx-4:lx+5,:3]=hx('#5a2e6e'); im[ly-10:ly-7,lx-4:lx+5,3]=1
    for bx,s in((400,1),(812,-1),(730,1)):   # 帆船
        h=34 if bx!=730 else 22
        for y in range(h):
            w=int(y*.5); xs=range(bx,bx+s*w,s) if w else []
            for x in xs: im[base-8-h+y,x,:3]=hx('#ffd8b8' if (x-bx)*s<w*.6 else '#e0a0b0'); im[base-8-h+y,x,3]=1
        im[base-8-h:base-4,bx-s,:3]=hx('#4a2a6a'); im[base-8-h:base-4,bx-s,3]=1; im[base-7:base-3,bx-9:bx+11,:3]=hx('#5a2c66'); im[base-7:base-3,bx-9:bx+11,3]=1; im[base-7,bx-9:bx+11,:3]=hx('#c06a8a')
    b=(np.clip(im,0,1)*255+.5).astype('uint8'); Image.fromarray(b).quantize(128,method=2,dither=0).save(out+'/isle.png',optimize=True)
def sand(): return mat('sand','#dcae70',rough=.95,bump=.55,scale=3.2,col2='#c8925e')
def strip(p,q,w,m,z=.02):
    p,q=V((*p,z)),V((*q,z)); t=(q-p).normalized(); n=V((0,w*3.4,0)) if abs(t.x)>.5 else V((w,0,0)); obj('ln',[p-n,q-n,q+n,p+n],[(0,1,2,3)],m,smooth=False)
def floor():
    s=sand(); n=150; k=46
    vs=[];fs=[]
    for j in range(k):
        for i in range(n):
            x=-13.6+27.2*i/(n-1); y=-6.6+14.6*j/(k-1); e=max(0,(-y-3.6)); z=noise.noise(V((x*.8,y*1.3,0)))*.05+noise.noise(V((x*2.6,y*4.2,3)))*.03-e*.16; z*=1 if abs(y)>1.2 else .5; vs.append((x,y,z))
    for j in range(k-1):
        for i in range(n-1): a=j*n+i; fs.append((a,a+1,a+n+1,a+n))
    obj('sand',vs,fs,s); 
    for c,sx in((RED,-1),(BLU,1)):   # 場地邊線：織帶
        m=mat('tape'+c,c,rough=.6,emit=c,es=.25); wh=mat('tw','#fff4e6',rough=.6)
        for y in(-2.7,2.7): strip((sx*.1,y),(sx*7.7,y),.055,m,.07)
        strip((sx*7.65,-2.7),(sx*7.65,2.7),.07,m,.07); [ball((sx*7.65,y,.09),(.13,.2,.08),wh) for y in(-2.7,2.7)]
    dk=mat('peb','#8a5c86',rough=.8); sh=mat('shell','#ffe0d0',rough=.5); st=mat('star','#ff7a5a',rough=.7); gr=mat('weed','#3a7a6a',rough=.8)
    for _ in range(70): x,y=R.uniform(-13,13),R.choice([R.uniform(-5.8,-3.2),R.uniform(3.1,6.5)]); ball((x,y,max(0,-y-3.6)*-.16+.02),(R.uniform(.05,.13),R.uniform(.06,.14),.06),R.choice([dk,dk,sh]),seg=10)
    for x,y in((-9.4,-4.4),(5.2,-4.9),(-2.3,-5.2),(10.6,-4.2)):
        z=(-y-3.6)*-.16+.05
        for i in range(5): a=i*math.tau/5+x; limb((x,y,z),(x+math.cos(a)*.3,y+math.sin(a)*.6,z),[(0,.1),(1,.025)],st,n=8)
    for x,y in((-5.8,-4.8),(1.6,-4.6),(8.0,-5.0),(-11.6,-4.9)):
        z=(-y-3.6)*-.16; [obj('sh',[(x,y,z+.02),(x+math.cos(a-.17)*.26,y-.05,z+.02+math.sin(a-.17)*.26),(x+math.cos(a+.17)*.26,y-.05,z+.02+math.sin(a+.17)*.26)],[(0,1,2)],sh if i%2 else mat('sh2','#f0a0a8'),smooth=False,solid=.05) for i,a in enumerate(np.linspace(.3,math.pi-.3,7))]
def palm(x,y,h,lean,seed):
    tr=mat('trunk','#7a4a62',rough=.85,bump=.5,scale=5,col2='#8f5a68'); t2=mat('trunk2','#5a3458',rough=.9); r=random.Random(seed); n=22; P=[V((x+lean*(i/n)**1.6*h*.3,y,h*i/n)) for i in range(n+1)]
    for i in range(n): limb(P[i],P[i+1]+(P[i+1]-P[i])*.2,[(0,.2-.09*i/n),(.85,.225-.09*i/n),(1,.19-.09*i/n)],tr if i%2 else t2,n=12)
    top=P[-1]; G=[mat('leaf%d'%i,c,rough=.7) for i,c in enumerate(['#2f7a6e','#3f9a72','#256060','#58b478'])]
    for i in range(11):
        a=i/11*math.tau+r.uniform(-.2,.2); L=r.uniform(1.9,2.6); up=r.uniform(.35,.95); d=V((math.cos(a),math.sin(a)*.8,0)); m=G[i%4]; vs=[];fs=[]; q=16; pts=[top+d*L*t+V((0,0,up*math.sin(t*2.1)*1.0-1.5*t*t)) for t in np.linspace(0,1,q)]
        sd=V((-d.y,d.x,0))
        for j in range(q-1):   # 羽狀葉片
            w=.52*math.sin((j+1.2)/q*math.pi)**.7+.05; c=pts[j]; f=(pts[j+1]-pts[j])
            for s in(-1,1): b=len(vs); vs+=[c,c+f*1.0,c+f*2.4+sd*s*w+V((0,0,-w*.55))]; fs.append((b,b+1,b+2))
        obj('fr',vs,fs,m,smooth=False,solid=.02); tube(pts,lambda t:.035*(1-t)+.008,G[3],res=1)
    for i in range(4): ball(top+V((math.cos(i*1.7)*.2,-.18+.1*i%2,-.16)),.15,mat('coco','#5a3040',rough=.7),seg=14)
def lamp(p,c,r=.2):
    ball(p,(r,r,r*1.15),emi('lamp'+c,c,2.3),seg=16); dk=mat('cap','#3a2048',rough=.8); [limb((p[0],p[1],p[2]+q*r*1.1-.03),(p[0],p[1],p[2]+q*r*1.1+.03),[(0,r*.5),(1,r*.5)],dk,n=10) for q in(-1,1)]
def hut(x,y,c,sign):
    wd=mat('plank','#7a4668',rough=.75,bump=.4,scale=4,col2='#8c5270'); dk=mat('dkw','#4a2a56',rough=.85); th=mat('thatch','#b87a5e',rough=.95,bump=1,scale=9,col2='#94586a'); cl=mat('cl'+c,c,rough=.8); wh=mat('clw','#ffe8d8',rough=.8)
    for q in(-1.5,1.5): [limb((x+q,y+z,0),(x+q,y+z,2.7),[(0,.09),(1,.08)],wd,n=10) for z in(-.7,.8)]
    box((x,y-.6,.55),(3.1,.35,1.1),wd,bev=.03); [box((x-1.4+i*.4,y-.8,.55),(.05,.04,1.0),dk,bev=.005) for i in range(8)]; box((x,y-.65,1.13),(3.4,.6,.1),dk,bev=.03); box((x,y+.8,1.4),(3,.1,2.6),dk,bev=.02)
    for i in range(9): w=.4; xx=x-1.6+i*w; obj('aw',[(xx,y-.65,2.72),(xx+w,y-.65,2.72),(xx+w,y-1.25,2.3),(xx+w/2,y-1.27,2.18),(xx,y-1.25,2.3)],[(0,4,3,2,1)],cl if i%2 else wh,smooth=False,solid=.03)
    for k in range(4): w=2.3-.42*k; zz=2.75+.32*k; obj('rf',[(x-w,y-1.0+.2*k,zz),(x+w,y-1.0+.2*k,zz),(x+w-.42,y-.4+.2*k,zz+.5),(x-w+.42,y-.4+.2*k,zz+.5)],[(0,1,2,3)],th,smooth=False,solid=.12,bevel=.03)
    sg=mat('sgb','#2c1a48',rough=.8); box((x,y-1.1,3.25),(1.7,.1,.62),sg,bev=.05); e=emi('sg'+c,c,2.4)
    if sign=='ball': tube([V((x+math.cos(a)*.22,y-1.2,3.25+math.sin(a)*.22)) for a in np.linspace(0,math.tau,22)],.03,e,res=1); [tube([V((x+math.cos(a+b)*.22*t,y-1.2,3.25+math.sin(a+b*t)*.22*t)) for t in np.linspace(0,1,7)],.022,e,res=1) for a,b in((0,.9),(2.1,.9),(4.2,.9))]; [box((x+s*.58,y-1.18,3.25),(.3,.04,.06),e,bev=.01) for s in(-1,1)]
    else: obj('ic',[(x-.2,y-1.2,3.32),(x+.2,y-1.2,3.32),(x,y-1.2,2.99)],[(0,1,2)],emi('icw','#ffd8a0',1.8),smooth=False,solid=.03); ball((x,y-1.2,3.38),(.19,.05,.15),e); [box((x+s*.58,y-1.18,3.25),(.3,.04,.06),e,bev=.01) for s in(-1,1)]
    for i in range(4): xx=x-1.0+i*.66; g=['#ff8a5a','#5fe0d0','#ffd45a','#ff6a9a'][i]; limb((xx,y-.75,1.18),(xx,y-.75,1.45),[(0,.06),(1,.1)],mat('gl'+g,g,rough=.3,emit=g,es=.5),n=10); tube([V((xx,y-.75,1.4)),V((xx+.08,y-.75,1.62))],.015,wh,res=1)
    light('POINT',(x,y-1.6,1.9),'#ffb070',70,.4)
def stand():
    wd=mat('plank','#7a4668',rough=.75,bump=.4,scale=4,col2='#8c5270'); dk=mat('dkw','#4a2a56',rough=.85); wh=mat('clw','#ffe8d8',rough=.8)
    hut(-3.9,7.4,'#ff5a6a','ball'); hut(3.9,7.4,'#4aa8ff','ice')
    for s in(-1,1):   # 觀眾看台
        for y,z in((5.0,.38),(5.9,.88)):
            box((s*8.6,y,z-.06),(5.2,.8,.12),wd,bev=.03); [box((s*8.6-2.5+i*1.0,y-.25,z/2-.06),(.1,.1,z-.1),dk,bev=.01) for i in range(6)]; box((s*8.6,y+.25,z/2),(5.1,.1,z-.14),dk,bev=.02)
    palm(-11.0,7.6,6.6,.9,1); palm(11.0,7.6,6.9,-.9,2); palm(-7.0,8.4,5.2,-.5,3); palm(7.1,8.4,5.0,.55,4)
    for x,c,c2,t in((-1.5,'#ff6a7a','#ffe0c8',-9),(-.95,'#ffc84a','#ff7a5a',4),(1.35,'#4ac8d8','#e8f8ff',-5)):   # 衝浪板
        M=T_(x,7.0,1.15)@Matrix.Rotation(D(t),4,'Y'); lathe([(.02,-1.25),(.2,-1.0),(.29,-.3),(.28,.3),(.17,.95),(.02,1.3)],mat('sb'+c,c,rough=.35,coat=.5),M,sy=.2); obj('sbs',[M@V((q,-.075,z)) for q,z in((-.06,-1),(.06,-1),(.06,1),(-.06,1))],[(0,1,2,3)],mat('ss'+c2,c2,rough=.4),smooth=False)
    ir=mat('post','#5a3a70',rough=.7)   # 燈籠串
    for s in(-1,1): limb((s*6.0,6.3,0),(s*6.0,6.3,4.6),[(0,.08),(1,.06)],ir,n=10)
    cs=['#ffb84a','#ff6a7a','#ffe0a0','#ff8a4a']
    for a,b,n in((V((-6,6.3,4.5)),V((0,6.6,4.35)),7),(V((0,6.6,4.35)),V((6,6.3,4.5)),7),(V((-11.2,6.9,5.2)),V((-6,6.3,4.5)),5),(V((6,6.3,4.5)),V((11.2,6.9,5.2)),5)):
        pts=[a.lerp(b,t)+V((0,0,-.85*4*t*(1-t))) for t in np.linspace(0,1,17)]; tube(pts,.016,dk,res=1)
        for i in range(n): t=(i+.5)/n; q=a.lerp(b,t)+V((0,0,-.85*4*t*(1-t)-.2)); lamp(q,cs[i%4],.155)
    lamp(V((0,6.6,4.25)),'#ff6a4a',.26)
    for x,y,z,w in((-6.1,5.2,.28,.56),(6.15,5.2,.28,.56),(6.0,5.3,.8,.45)): box((x,y,z),(w,w,w),wd,bev=.04,jit=.01)
    cb=mat('cool','#3fb0c8',rough=.4); box((.3,6.2,.28),(.8,.45,.5),cb,bev=.06); box((.3,6.2,.57),(.86,.5,.12),wh,bev=.04)
def T_(x,y,z): return Matrix.Translation((x,y,z))
def wall(c,s):
    def f():
        bm=mat('bam','#c89a5a',rough=.55,col2='#b07a58',scale=5); b2=mat('bam2','#a87a50',rough=.6); jt=mat('jt','#7a4a4a',rough=.8); rp=mat('rope','#ffe8c8',rough=.9); fl=mat('flag'+c,c,rough=.8,emit=c,es=.15); w2=mat('flw','#fff0e0',rough=.8)
        for i,y in enumerate(np.linspace(-2.6,2.8,9)):
            x=s*(.18+.05*(i%2))+s*(y*.05); h=5.4+.35*math.sin(i*2.3); limb((x,y,-.2),(x,y,h),[(0,.17),(1,.155)],bm if i%2 else b2,n=14)
            for z in np.arange(.5+.2*(i%3),h,.95): limb((x,y,z),(x,y,z+.06),[(0,.185),(1,.185)],jt,n=14)
        for z in(.9,2.7,4.5): tube([V((s*(.0+y*.05),y,z)) for y in np.linspace(-2.75,2.95,14)],.07,rp,res=2); [limb((s*(.0+y*.05),y-.07,z),(s*(.0+y*.05),y+.07,z),[(0,.11),(1,.11)],mat('rp2','#c88a7a',rough=.9),n=10) for y in np.linspace(-2.5,2.7,8)]
        limb((s*.12,-2.8,-.2),(s*.12,-2.8,6.5),[(0,.09),(1,.07)],jt,n=10); ball((s*.12,-2.8,6.55),.13,mat('gold','#ffc44a',metal=.6,rough=.35))
        def fg(u,v): return V((s*(.12+1.25*u),-2.82+.10*math.sin(u*6),6.35-.62*v-.35*u*(v-.5)*1.2-.12*u))
        g=sheet(fg,fl,nu=14,nv=10,solid=.02)
        ball((s*.68,-2.95,5.98),(.16,.04,.16),w2)
    return f
def net():
    ps=mat('npost','#8a5a7a',rough=.6,col2='#7a4a70'); pd=mat('npad','#f0b04a',rough=.6); pr=mat('npr',RED,rough=.6); pb=mat('npb',BLU,rough=.6); wh=mat('nw','#fff6e8',rough=.6,emit='#ffe0c0',es=.2); ln=mat('nl','#d8b0c8',rough=.8); Y=1.75; X=.30; top=2.5
    P=lambda t,z:V((X*(1-2*t)*-1,-Y+2*Y*t,z))
    for t in(0,1): q=P(t,0); limb((q.x,q.y,-.2),(q.x,q.y,top+.14),[(0,.10),(1,.085)],ps,n=14); ball((q.x,q.y,top+.17),.12,mat('gold','#ffc44a',metal=.6,rough=.35))
    for i in range(4): q=P(0,0); limb((q.x,q.y,.1+i*.32),(q.x,q.y,.1+i*.32+.32),[(0,.155),(.1,.17),(.9,.17),(1,.155)],[pr,wh,pb,wh][i],n=14)
    for i in range(12): t=i/11; tube([P(t,.75),P(t,top)],.018,ln,res=1)
    for z in np.arange(.75,top,.22): tube([P(0,z),P(1,z)],.018,ln,res=1)
    for z,w in((top-.02,.1),(.75,.05)): tube([P(0,z),P(1,z)],w,wh,res=2)
    for t,m in((.12,pr),(.88,pb)): tube([P(t,.8),P(t,top+.75)],.035,m,res=1)
def vball(i):
    """原創沙灘球：白、珊瑚、金三色旋渦"""
    def f():
        g=Matrix.Rotation(i*math.pi/8,4,'Y')@Matrix.Rotation(.55,4,'X')@Matrix.Rotation(.4,4,'Z'); r=.485; C=[mat('b0','#fff6e8',rough=.45,emit='#ffe8d0',es=.12),mat('b1','#ff6a4a',rough=.45,emit='#ff4a20',es=.12),mat('b2','#ffc93a',rough=.45,emit='#ffa010',es=.12)]; ln=mat('seam','#5a2440',rough=.8); n=6
        def P(a,t): th=t*math.pi; b=a+.9*math.sin(th-math.pi/2); return g@V((math.sin(th)*math.cos(b)*r,math.sin(th)*math.sin(b)*r,math.cos(th)*r))
        for k in range(n):
            a0=k*math.tau/n; w=math.tau/n; sheet(lambda u,v:P(a0+u*w,v*.98+.01),C[k%3],nu=8,nv=22,solid=.01); tube([P(a0,t)*1.005 for t in np.linspace(.02,.98,18)],.018,ln,res=1)
        for s in(1,-1): ball(g@V((0,0,s*r*.985)),.075,ln,seg=12)
    return f
def crowd(g,f):
    def go():
        r=random.Random(g*17+3); C=['#8a4a8a','#5a5aa8','#a8567a','#4a7a9a','#a8705a']; F=[('#c88a7a','#f0d0b8'),('#a87898','#e8c8d8'),('#8a88b8','#e0dcf0'),('#b89a78','#f0e0c0'),('#7a6a98','#c8b8d8')]
        for i in range(5):
            x=(i-2)*.86+r.uniform(-.06,.06); k=r.choice(C); m=mat('t'+k,k,rough=.9); a,b=r.choice(F); s=mat('s'+a,a,rough=.85); w=mat('w'+b,b,rough=.85); t=r.uniform(.86,1.05); kind=r.randrange(4); up=r.random()<.65; dz=.08*f if up else 0; ink=mat('ey','#1e1030')
            for q in(-.1,.1): limb((x+q,0,0),(x+q,0,.42*t),[(0,.09),(1,.1)],s,n=8)
            limb((x,0,.36*t+dz),(x,0,.92*t+dz),[(0,.2),(.5,.215),(1,.11)],m,n=12,sy=.8); hz=1.12*t+dz; ball((x,0,hz),(.215,.19,.195),s,seg=16); ball((x,-.13,hz-.06),(.1,.09,.075),w,seg=12); ball((x,-.215,hz-.035),(.032,.02,.024),ink,seg=8)
            for q in(-1,1):
                box((x+q*.085,-.17,hz+.035),(.04,.03,.065 if not(f and up) else .025),ink,bev=.004)
                if kind==0: limb((x+q*.13,0,hz+.12),(x+q*.2,0,hz+.34),[(0,.085),(1,.01)],s,n=7)
                if kind==1: ball((x+q*.17,0,hz+.17),(.085,.05,.085),s,seg=12); ball((x+q*.17,-.035,hz+.17),(.05,.03,.05),w,seg=10)
                if kind==2: limb((x+q*.08,0,hz+.14),(x+q*.12,.02,hz+.52),[(0,.05),(.5,.07),(1,.02)],s,n=8,sy=.6)
                if kind==3: limb((x+q*.17,0,hz+.1),(x+q*.29,-.02,hz-.1),[(0,.06),(.6,.075),(1,.03)],w,n=8)
                A=(x+q*.2,0,.82*t+dz)
                if up and(f or q>0): e=(x+q*.32,-.05,1.05*t+dz); h=(x+q*(.26+.08*f),-.06,1.42*t+dz)
                else: e=(x+q*.28,-.04,.62*t+dz); h=(x+q*.12,-.2,.6*t+dz)
                limb(A,e,[(0,.07),(1,.06)],s,n=8); limb(e,h,[(0,.06),(1,.055)],s,n=8); ball(h,.07,w,seg=8)
                if up and f and q>0 and i%2==g%2: fc=[RED,BLU][(i+g)%2]; limb(h,(h[0],h[1],h[2]+.4),[(0,.02),(1,.02)],ink,n=5); obj('pf',[(h[0],h[1],h[2]+.4),(h[0]+.3,h[1],h[2]+.3),(h[0],h[1],h[2]+.18)],[(0,1,2)],mat('pf'+fc,fc,rough=.8,emit=fc,es=.3),smooth=False,solid=.02)
    return go
B=dict(floor=((1040,170,0,-.8),floor),stand=((1040,380,0,4.5),stand),wall1=((110,320,-.3,3.1),wall(RED,-1)),wall2=((110,320,.3,3.1),wall(BLU,1)),net=((60,190,0,1.7),net),
  **{f'ball{i}':((44,44,0,0),vball(i)) for i in range(8)},**{f'crowd{g}{f}':((190,72,0,.8),crowd(g,f)) for g in range(3) for f in range(2)})
if __name__=='__main__':
    out=sys.argv[1]; g16_court.TMP=TMP=os.environ.get('TMP21','/tmp/g21env'); os.makedirs(out,exist_ok=True); os.makedirs(TMP,exist_ok=True); only=sys.argv[2].split(',') if len(sys.argv)>2 else None; ok=lambda n:not only or any(n.startswith(o) for o in only)
    if ok('sky'): sky(out)
    if ok('isle'): isle(out)
    for n,(size,fn) in B.items():
        if not ok(n): continue
        MATS.clear(); R.seed(21); render(n,f'{TMP}/{n}.exr',size,fn,key=dict(stand=.8,floor=1.15).get(n,1.6 if not n.startswith('crowd') else 1.1))
        if n in('floor','stand'): pack_env.go(f'{TMP}/{n}.exr',out)
    G=dict(ball=[f'ball{i}' for i in range(8)],crowd=[f'crowd{g}{f}' for g in range(3) for f in range(2)],wall1=['wall1'],wall2=['wall2'],net=['net'])
    for n,l in G.items():
        if ok(l[0]) : flat(l,f'{out}/{n}.png',44 if n=='crowd' else 30)
