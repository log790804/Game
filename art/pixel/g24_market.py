"""雙塔大戰的塔、湯鍋、圖示與夜市場景。python g24_market.py <out dir> <tower|icon|scene> [part/of] [名稱,名稱]
tower、icon 輸出 EXR 給 g24_pack.py；scene 輸出 EXR 給 pack_env.py。塔面向右上方的鏡頭，藍隊在遊戲裡左右翻面，所以招牌不放文字。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from g24_snacks import *
import env
def box(c,s,m,bev=.03,rot=None):
    o=obj('box',[(x*s[0]/2,y*s[1]/2,z*s[2]/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,smooth=False,bevel=bev); o.matrix_world=T(*c)@(rot or Matrix()); return o
def lantern(x,y,z,c,r=.15,e=.85):
    dk=mat('lcap','#4a2230',rough=.7); ball((x,y,z),(r,r,r*1.18),emi('lan'+c,c,e),seg=18)
    for s in(-1,1): limb((x,y,z+s*r*1.08-.02),(x,y,z+s*r*1.08+.02),[(0,r*.55),(1,r*.55)],dk,n=10)
    limb((x,y,z-r*1.2),(x,y,z-r*1.9),[(0,.02),(1,.03)],mat('tas','#ffd05a',rough=.6),n=6)
def awning(z,w,y,cols,n=8,d=.55,h=.34):
    q=w/n
    for i in range(n):
        x=-w/2+i*q; m=cols[i%2]; obj('aw',[(x,y,z),(x+q,y,z),(x+q,y-d,z-h),(x,y-d,z-h)],[(0,1,2,3)],m,smooth=False,solid=.05); a=[(x+q/2+C(t)*q/2,y-d-.02,z-h-S(t)*.12) for t in np.linspace(0,math.pi,8)]; obj('sc',a,[tuple(range(8))],m,smooth=False,solid=.05)
def eaves(z,w,d,m,trim,h=.42):
    """兩端上翹的飛簷"""
    n=16; vs=[];fs=[]
    for i in range(n+1):
        u=i/n*2-1; x=u*w/2; up=.26*abs(u)**3; vs+=[(x,-d/2-.12,z+up),(x*.80,0,z+h+up*.3),(x,d/2+.12,z+up)]
    for i in range(n): a=i*3; fs+=[(a,a+3,a+4,a+1),(a+1,a+4,a+5,a+2)]
    obj('ev',vs,fs,m,solid=.09,smooth=False); tube([V(vs[i*3])+V((0,-.03,0)) for i in range(n+1)],.05,trim); tube([V(vs[i*3+1])+V((0,0,.04)) for i in range(n+1)],.055,trim)
    for i in range(1,n,2): tube([V(vs[i*3])+V((0,-.02,.05)),V(vs[i*3+1])+V((0,-.02,.05))],.028,trim,res=1)
    for s in(-1,1): ball((s*w/2,-d/2-.14,z+.30),.075,trim,seg=12)
def tower(p,t):
    lv,state=p['lv'],p['state']; m,d,l=mats(t)
    wd=mat('wd','#c8824a',rough=.7,bump=.3,scale=4,col2='#b06c3a'); dk=mat('dkw','#6a3826',rough=.8); wl=mat('wall','#ffdfa8',rough=.75,bump=.15,scale=3,col2='#f7cc8c'); wh=mat('aww','#fff6e8',rough=.7); go=mat('gold','#ffc23a',metal=.6,rough=.3,emit='#ffa020',es=.10); warm=emi('warm','#ffb24a',1.5); hole=mat('hole','#5a1c22',rough=.9)
    dead=state=='dead'
    def body():
        z0=.42 if lv==1 else .12
        if lv==1:
            for x in(-.72,.72):   # 木輪
                tube([V((x+C(a)*.34,-.60,.36+S(a)*.34)) for a in [i/20*TAU for i in range(21)]],.065,dk); [limb((x,-.60,.36),(x+C(a)*.32,-.60,.36+S(a)*.32),[(0,.03),(1,.03)],wd,n=6) for a in [i/6*TAU for i in range(6)]]; ball((x,-.64,.36),.09,go,seg=12)
            box((-1.42,-.1,.95),(.55,.10,.10),wd,rot=Ry(18))
        else: box((0,-.02,.08),(2.5,1.36,.16),dk)
        box((0,0,(z0+2.12)/2),(2.2,1.1,2.12-z0),wl,bev=.10)
        for x in(-1.08,1.08): box((x,-.52,(z0+2.1)/2),(.14,.14,2.1-z0),wd)
        # 嘴巴：出餐口與檯面
        q=p['mouth']; box((0,-.545,.98),(1.02,.05,.30+.10*q),hole,bev=.06); 
        if not dead: box((0,-.55,1.06+.04*q),(.86,.04,.10),warm,bev=.03)
        box((0,-.66,.78-.05*q),(1.3,.36,.10),wd); [box((x,-.66,.60-.05*q),(.09,.20,.28),dk) for x in(-.5,.5)]
        for x,c in((-.36,'#ff7a5a'),(.0,'#ffe08a'),(.34,'#8ad05a')): lathe([(.05,0),(.11,.09),(.115,.10)],mat('bowl'+c,c,rough=.4),T(x,-.74,.84-.05*q),n=14)
        f=lambda x,z:-.56; P=dict(eye={'ok':'a' if lv==3 else 'o','hurt':'o','low':'x','dead':'x'}[state],mouth=0); 
        def eyes():
            face(P,f,1.46,.46,.165,mz=99,blush='#ff7f6a')
        eyes(); br={'ok':[0,-9,14][lv-1],'hurt':-16,'low':-20,'dead':-24}[state]   # 招牌當眉毛
        for s in(-1,1): box((s*.47,-.64,1.755),(.52,.10,.12),d,bev=.03,rot=Ry(s*br))
        if state!='ok':   # OK 繃、煤灰與裂痕
            bd=mat('band','#ffd8b8',rough=.7); [box((.80,-.585,1.18),(.36,.05,.13),bd,bev=.03,rot=Ry(a)) for a in(40,-40)]; ck=mat('crk','#7a4028',rough=.9); tube([V((x,-.57,z)) for x,z in((-1.0,1.95),(-.84,1.72),(-.92,1.52),(-.80,1.36))],.022,ck)
        if state in('low','dead'):
            so=mat('soot','#6a4a48',rough=.95); [ball((x,-.54,z),(r,.03,r*.8),so,seg=14) for x,z,r in((-.86,.72,.2),(.9,1.86,.16))]; ck=mat('crk','#7a4028',rough=.9); tube([V((x,-.57,z)) for x,z in((.98,.9),(.84,.72),(.94,.56))],.022,ck)
            if not dead: [ball((x,-.62,z),(.05,.03,.08),mat('sweat','#7ad8ff',rough=.1,emit='#4ab8ff',es=.4),seg=10) for x,z in((-.98,1.55),(1.0,1.62))]
        awning(2.42,2.62,-.38,(m,wh)); box((0,.1,2.36),(2.45,1.2,.16),wd)
        lit=[emi('ln1','#ff6a3a',1.7),0]
        lantern(1.28,-.66,1.72,'#ff7a3a',.17)
        top=2.44
        if lv>=2:
            lantern(-1.28,-.66,1.72,'#ff7a3a',.17)
            box((0,.06,2.98),(1.76,.92,1.08),wl,bev=.07); [box((x,-.36,2.98),(.12,.12,1.06),wd) for x in(-.86,.86)]
            for x in(-.44,.44): box((x,-.415,2.86),(.44,.04,.44),warm if not dead else hole,bev=.02); box((x,-.44,2.86),(.05,.05,.46),dk,bev=.005); box((x,-.44,2.86),(.46,.05,.05),dk,bev=.005)
            sg=emi('neon'+str(t),TEAM[t][2] if not dead else '#5a4a5a',.8); ring_=[V((C(a)*.20,-.50,3.30+S(a)*.20)) for a in [i/18*TAU for i in range(19)]]; tube(ring_,.035,sg,res=2); obj('st',[(C(a)*(.15 if i%2==0 else .065),-.50,3.30+S(a)*(.15 if i%2==0 else .065)) for i,a in enumerate([math.pi/2+k*math.pi/5 for k in range(10)])],[tuple(range(10))],emi('star','#ffd23a' if not dead else '#5a4a5a',.9),smooth=False,solid=.04)
            awning(3.70,2.1,-.26,(m,wh),7,.42,.26); box((0,.1,3.64),(1.96,1.0,.14),wd); top=3.72
            for x in(-1.02,1.02): lantern(x,-.48,3.10,'#ffb03a',.13)
        if lv>=3:
            box((0,.08,4.14),(1.36,.80,.86),wl,bev=.06); [box((x,-.30,4.14),(.11,.11,.86),wd) for x in(-.66,.66)]
            for x in(-.3,.3): box((x,-.335,4.10),(.36,.04,.40),warm if not dead else hole,bev=.02); box((x,-.355,4.10),(.045,.04,.42),dk,bev=.005)
            eaves(4.56,2.3,1.1,m,go); eaves(2.50,3.15,1.5,m,go,.30); top=4.92
            for i in range(5): lantern(-1.2+i*.6,-.92,2.20-.05*abs(i-2)*0,['#ffb03a','#ff6a3a'][i%2],.115)
            hat=mat('hat','#ffffff',rough=.8,emit='#fff0f0',es=.1); within(T(-.86,-.35,4.98)@Ry(-16),lambda:[lathe([(.17,0),(.17,.16)],hat,n=18),*[ball((C(a)*.13,S(a)*.12,.25),.14,hat,seg=14) for a in(0,1.6,3.1,4.7)]])
        if dead:
            limb((.5,-.2,top-.3),(.75,-.25,top+.9),[(0,.03),(1,.025)],dk,n=8); obj('wf',[(.75,-.25,top+.88),(1.35,-.3,top+.74),(1.28,-.3,top+.36),(.65,-.25,top+.42)],[(0,1,2,3)],wh,smooth=False,solid=.03)
    M=Rz(16)
    if dead: M=T(0,0,-.10)@Ry(-7)@M@Matrix.Diagonal((1.03,1,.90,1))
    within(M,body)
def pot(p,t):
    g=p['lv']; a=[mat('pot1','#8a96b8',metal=.5,rough=.35),mat('pot2','#b8c4e0',metal=.5,rough=.3),mat('pot3','#ffc23a',metal=.6,rough=.28,emit='#ff9a1a',es=.12)][g-1]; so=mat('soup','#ff8a2a',rough=.2,emit='#ff6a10',es=.7); k=1+.08*g
    def go():
        lathe([(.30,.0),(.46,.10),(.52,.30),(.50,.50),(.57,.54),(.57,.60),(.48,.60),(.46,.50),(.001,.49)],a,n=30); ball((0,0,.50),(.46,.46,.05 if not p['boil'] else .10),so)
        for s in(-1,1): tube([V((s*.50,-.08,.38)),V((s*.68,-.08,.42)),V((s*.68,.08,.42)),V((s*.50,.08,.38))],.045,mat('hdl','#5a2a2a',rough=.6))
        for i,(x,y) in enumerate(((-.2,-.2),(.14,-.26),(.26,.05))): ball((x,y,.55+(.06*((i+p['boil'])%2) if p['boil'] else 0)),.085,[mat('egg0','#fff2d0',rough=.4),mat('fb','#e8b870',rough=.6),mat('gr','#7ac050',rough=.6)][i],seg=12)
        ball((0,-.51,.30),(.13,.05,.13),mat('tm%d'%t,TEAM[t][0],rough=.55),seg=14)
    within(Matrix.Scale(k,4),go)
# ---------- 圖示（中心在原點，約 0.8 公尺） ----------
GC=dict(rock='#ffc02a',scissors='#a860f0',paper='#3ed08a',none='#d8c4a0')
def hand_(g):
    m=mat('hd'+g,GC[g],rough=.5,emit=GC[g],es=.12)
    if g=='none': return within(T(0,0,-.40)@Matrix.Scale(.66,4),lambda:tea_({**BASE,'yaw':0,'wob':0},0))
    ball((0,0,-.12),(.27,.16,.24),m); limb((0,.02,-.42),(0,.02,-.2),[(0,.16),(1,.17)],m,n=14)
    F=dict(rock=[(-.19,.10,.0,.08),(-.065,.13,.0,.08),(.065,.13,.0,.08),(.19,.10,.0,.08)],scissors=[(-.19,-.04,0,.08),(-.10,.42,-.12,.075),(.10,.42,.12,.075),(.20,-.02,0,.08)],paper=[(-.23,.28,-.12,.068),(-.08,.42,-.03,.07),(.07,.42,.04,.07),(.22,.30,.12,.068)])[g]
    for x,h,dx,r in F: limb((x,-.04,-.05),(x+dx,-.06,h),[(0,r),(.8,r),(1,r*.6)],m,n=12) if h>.2 else ball((x,-.13,h-.02),(r,.09,.12),m,seg=14)
    if g=='paper': limb((.2,-.05,-.2),(.42,-.07,.02),[(0,.08),(.8,.07),(1,.04)],m,n=12)
    else: limb((-.2,-.16,-.16),(.10,-.22,-.10),[(0,.08),(1,.06)],m,n=12)
def star(r,m,z=0,x=0,y=0,k=.45,n=5): return obj('st',[(x+C(a)*(r if i%2==0 else r*k),y,z+S(a)*(r if i%2==0 else r*k)) for i,a in enumerate([math.pi/2+j*math.pi/n for j in range(2*n)])],[tuple(range(2*n))],m,smooth=False,solid=.10,bevel=.02)
def icon(n):
    ye=mat('ye','#ffc83a',rough=.5,emit='#ffb020',es=.35); bl=mat('blu','#5ab8ff',rough=.3,emit='#3a98ff',es=.35); wh=mat('wh','#f4f8ff',rough=.6,emit='#d0e0ff',es=.2); gy=mat('gy','#b8c8e8',rough=.7)
    if n in GC: return hand_(n)
    if n=='day':
        ball((0,-.1,0),(.25,.15,.25),ye); [limb((C(a)*.31,0,S(a)*.31),(C(a)*.44,0,S(a)*.44),[(0,.055),(1,.03)],ye,n=8) for a in [i/8*TAU for i in range(8)]]
    if n=='sunset':
        for x,z,r,c in((-.12,.08,-35,'#ff8a2a'),(.16,-.14,30,'#e8482a')): within(T(x,-.1,z)@Ry(r),lambda:[lathe([(.005,-.30),(.13,-.12),(.15,.02),(.09,.18),(.005,.30)],mat('lf'+c,c,rough=.6,emit=c,es=.2),n=16,sy=.3),tube([V((0,-.05,-.42)),V((0,-.05,.2))],.018,mat('vein','#8a2a1a'),res=1)])
    if n=='night': lantern(0,0,.02,'#ff5a2a',.27,.8); limb((0,0,.32),(0,0,.42),[(0,.02),(1,.02)],mat('lcap','#4a2230'),n=6)
    if n=='rain':
        [ball((x,0,z),r,gy,seg=20) for x,z,r in((-.2,.12,.16),(.02,.2,.21),(.22,.12,.16),(0,.08,.18))]; [limb((x,-.1,-.12),(x-.06,-.1,-.34),[(0,.02),(.7,.05),(1,.02)],bl,n=10) for x in(-.2,.03,.26)]
    if n=='cold':
        for i in range(3): a=i*math.pi/3; limb((-C(a)*.40,0,-S(a)*.40),(C(a)*.40,0,S(a)*.40),[(0,.05),(1,.05)],bl,n=8); [limb((s*C(a)*.24,-.02,s*S(a)*.24),(s*C(a)*.24+C(a+b)*s*.13,-.02,s*S(a)*.24+S(a+b)*s*.13),[(0,.035),(1,.03)],wh,n=6) for s in(-1,1) for b in(-.8,.8)]
    if n=='coin': limb((0,.05,0),(0,-.06,0),[(0,.30),(1,.30)],ye,n=26); star(.18,mat('go2','#fff0a0',rough=.4,emit='#ffe060',es=.4),0,0,-.10)
    if n=='tower': within(T(0,0,-.40)@Matrix.Scale(.24,4),lambda:tower(dict(lv=1,state='ok',mouth=0),0))
    if n=='income':
        limb((0,.05,-.10),(0,-.06,-.10),[(0,.21),(1,.21)],ye,n=24); [limb((x,.1,z),(x,0,z),[(0,.15),(1,.15)],mat('ye2','#f0a020',rough=.5),n=20) for x,z in((-.2,-.22),(.22,-.22))]; g=mat('grn','#5ee07a',rough=.5,emit='#30c050',es=.4); obj('ar',[(-.10,-.2,.05),(-.10,-.2,.20),(-.22,-.2,.20),(0,-.2,.44),(.22,-.2,.20),(.10,-.2,.20),(.10,-.2,.05)],[tuple(range(7))],g,smooth=False,solid=.08)
    if n=='soup':
        within(T(-.1,0,-.05)@Ry(38)@Matrix.Scale(.62,4)@T(0,0,-.3),lambda:pot(dict(lv=2,boil=0),0)); s=mat('soup2','#ff8a2a',rough=.2,emit='#ff6a10',es=.7); tube([V((.22,-.1,.1)),V((.36,-.12,.02)),V((.38,-.12,-.18)),V((.34,-.12,-.36))],lambda u:.10-.03*u,s); ball((.33,-.1,-.36),(.13,.08,.06),s,seg=12)
    if n=='treat':
        h=mat('hrt','#ff5a7a',rough=.35,coat=.5,emit='#ff3a5a',es=.25); [ball((s*.13,-.05,.10),(.18,.12,.18),h,seg=20) for s in(-1,1)]; lathe([(.01,-.34),(.14,-.17),(.27,.04),(.24,.14)],h,n=24,sy=.45); c=mat('crs','#ffffff',emit='#ffffff',es=.4); box((0,-.20,.02),(.24,.06,.08),c,bev=.01); box((0,-.20,.02),(.08,.06,.24),c,bev=.01)
    if n=='stick': limb((-.42,0,0),(.38,0,0),[(0,.045),(.85,.045),(1,.005)],mat('stick','#ffe0a0',rough=.6,emit='#ffd080',es=.3),n=8); ball((-.42,0,0),.07,mat('stk2','#f07a4a'),seg=10)
    if n=='pearl': ball((0,0,0),.16,mat('pearl','#4a2a20',rough=.1,coat=1,emit='#6a3a20',es=.3))
    if n=='gold': ball((0,0,0),.18,mat('gp','#ffd84a',rough=.15,coat=1,emit='#ffb020',es=.6))
    if n=='fish': ball((0,0,0),(.17,.17,.15),mat('fb','#ffd08a',rough=.5,emit='#ffb050',es=.25)); ball((0,-.1,.06),(.09,.08,.05),mat('fb2','#fff0c8'),seg=12)
ICONS=['rock','scissors','paper','none','day','sunset','night','rain','cold','coin','tower','income','soup','treat','stick','pearl','gold','fish']
# ---------- 場景 ----------
def stall(x,y,c,k,seed):
    r=random.Random(seed); wd=mat('sw%d'%(seed%3),['#8a5a5a','#7a5068','#94664e'][seed%3],rough=.8,bump=.3,scale=4); dk=mat('sd','#3e2444',rough=.9); cl=mat('sc'+c,c,rough=.8); wh=mat('scw','#f0dcd0',rough=.8); w=r.uniform(2.5,3.0); h=r.uniform(2.3,2.7); wa=mat('swarm','#a86a50',rough=.9)
    box((x,y+.5,h/2),(w-.2,.2,h),dk); box((x,y+.38,h*.62),(w-.5,.05,h*.42),wa,bev=.01); box((x,y-.3,.5),(w,.6,1.0),wd); box((x,y-.35,1.04),(w+.2,.8,.10),mat('stp','#c08a68',rough=.7))
    for q in(.50,.68): box((x,y+.28,h*q),(w-.5,.16,.05),wd,bev=.01); [box((x-w/2+.45+i*(w-.9)/7,y+.26,h*q+.12),(.13,.1,r.uniform(.14,.24)),mat('jar%d'%(i*3%4),['#d85a4a','#e8b050','#5aa08a','#a070b0'][i*3%4],rough=.6),bev=.02) for i in range(8) if r.random()<.8]
    for s in(-1,1): box((x+s*(w/2-.05),y-.55,h/2),(.10,.10,h),dk)
    within(T(x,y,0),lambda:awning(h+.35,w+.4,.1,(cl,wh),7,.95,.48))
    kd=seed%5
    for i in range(5):
        a=x-w/2+.35+i*(w-.7)/4
        if kd==0: ball((a,y-.5,1.22),.17,mat('or','#ff9a3a',rough=.5),seg=12)
        elif kd==1: limb((a,y-.5,1.08),(a,y-.5,1.62),[(0,.02),(1,.02)],wd,n=6); [ball((a,y-.5,1.3+j*.17),.10,mat('sk%d'%j,['#e84a3a','#fff0c0','#7ac050'][j],rough=.5),seg=10) for j in range(3)]
        elif kd==2: limb((a,y-.5,1.08),(a,y-.5,1.45),[(0,.10),(1,.14)],mat('cpp%d'%(i%2),['#e8b07a','#f07aa0'][i%2],rough=.3),n=12)
        elif kd==3: ball((a,y-.5,1.25),(.18,.15,.15),mat('bun','#fff0e0',rough=.7),seg=12)
        else: box((a,y-.5,1.2),(.28,.3,.22),mat('bx%d'%(i%3),['#e8c04a','#4ab0a0','#e86a5a'][i%3],rough=.7))
    sg=mat('ssg','#2c1a40',rough=.8); box((x,y-.15,h+.72),(1.5,.12,.60),sg); e=emi('sg'+c,c,1.4)
    if k==0: ring((x,y-.24,h+.72),.001,.02,e); tube([V((x+C(a)*.18,y-.25,h+.72+S(a)*.18)) for a in np.linspace(0,TAU,16)],.035,e,res=1); [box((x+s*.48,y-.25,h+.72),(.26,.04,.07),e,bev=.01) for s in(-1,1)]
    elif k==1: star(.22,e,h+.72,x,y-.25); [ball((x+s*.5,y-.25,h+.72),.06,e,seg=10) for s in(-1,1)]
    else: [tube([V((x-.45+i*.3,y-.25,h+.58)),V((x-.38+i*.3,y-.25,h+.72)),V((x-.45+i*.3,y-.25,h+.86))],.03,e,res=1) for i in range(4)]
def tree(x,y,h,seed):
    r=random.Random(seed); limb((x,y,0),(x+.1,y,h*.6),[(0,.2),(1,.12)],mat('trk','#5a3a50',rough=.9),n=10); G=[mat('lv%d'%i,c,rough=.9,bump=.8,scale=5) for i,c in enumerate(['#3f7a6a','#4f9478','#356458'])]
    for i in range(9): a=i*2.4; q=.95*math.sqrt(i/9); rock((x+C(a)*q,y+S(a)*q*.6,h*.72+.45*S(i*1.7)+.3*(1-q)),(.62,.6,.5),G[i%3],disp=.3,sub=3,seed=i)
def street():
    P=[(-12.2,'#e8583a',0),(-8.9,'#3fa8a0',1),(-5.5,'#e8a030',2),(-2.0,'#c84a7a',1),(1.5,'#4a8ad0',0),(5.0,'#e8583a',2),(8.6,'#8a5ac8',1),(12.1,'#e8a030',0)]
    for i,(x,c,k) in enumerate(P): stall(x,3.2+.3*(i%2),c,k,i+3)
    for x,h,s in((-10.6,4.4,1),(-3.7,4.9,2),(3.3,4.6,3),(10.4,4.8,4)): tree(x,5.0,h,s)
    dk=mat('wire','#3a2048',rough=.8); cs=['#ff7a3a','#ffc04a','#ff5a5a','#ffa03a']
    for s in range(-3,5): limb((s*4.0-2,2.3,0),(s*4.0-2,2.3,4.5),[(0,.07),(1,.05)],dk,n=8)
    for s in range(-4,4):
        a,b=V((s*4.0-2+4*0,2.3,4.4)),V((s*4.0+2,2.3,4.4)); pts=[a.lerp(b,t)+V((0,0,-.65*4*t*(1-t))) for t in np.linspace(0,1,13)]; tube(pts,.02,dk,res=1)
        for i in range(5): t=(i+.5)/5; q=a.lerp(b,t)+V((0,0,-.65*4*t*(1-t)-.2)); lantern(q.x,q.y,q.z,cs[(i+s)%4],.14,.95)
def far():
    r=random.Random(11); A=[mat('b%d'%i,c,rough=.95) for i,c in enumerate(['#6a5a94','#5a4c86','#7a669e'])]; w=emi('win','#ffd07a',.9); w2=mat('win2','#4a3c70',rough=.9)
    x=-15
    while x<15:
        q=r.uniform(1.3,2.4); h=r.uniform(2.2,5.0)*(1+.25*C(x*.3)); y=9+r.uniform(-1,1); box((x+q/2,y,h/2),(q*.96,1,h),r.choice(A),bev=.02)
        for i in range(int(q/.42)):
            for j in range(int(h/.55)):
                if r.random()<.75: box((x+.25+i*.42,y-.52,h-.4-j*.55),(.18,.04,.24),w if r.random()<.42 else w2,bev=.005)
        if r.random()<.4: limb((x+q/2,y,h),(x+q/2,y,h+.8),[(0,.04),(1,.02)],A[1],n=6)
        x+=q
    m=mat('whl','#9a7ac0',rough=.8); cx,cz,R0=6.4,4.25,2.35   # 摩天輪
    for q in(R0,R0*.86): tube([V((cx+C(a)*q,7,cz+S(a)*q)) for a in np.linspace(0,TAU,41)],.05,m,res=2)
    for i in range(12): a=i/12*TAU; limb((cx,7,cz),(cx+C(a)*R0,7,cz+S(a)*R0),[(0,.03),(1,.03)],m,n=6); ball((cx+C(a)*R0,6.9,cz+S(a)*R0-.12),(.2,.2,.19),mat('gd%d'%(i%4),['#f07a7a','#f0c060','#70c0c0','#c080d0'][i%4],rough=.7),seg=12)
    for s in(-1,1): limb((cx,7,cz),(cx+s*1.3,7,0),[(0,.07),(1,.1)],m,n=8)
def floor():
    A=[mat('t%d'%i,c,rough=.9,bump=.4,scale=3) for i,c in enumerate(['#c0a08c','#b2927e','#c8aa94','#a88878'])]; g=mat('grt','#94787a',rough=1); box((0,1,-.12),(30,16,.1),g,bev=.01); r=random.Random(3)
    for j in range(16):
        y=-6.4+j*.72
        for i in range(27): x=-14+i*1.08+(j%2)*.54; box((x,y,-.04+r.uniform(-.012,.012)),(1.02,.66,.1),r.choice(A),bev=.035)
    ln=mat('line','#ffe8b0',rough=.8); 
    for x in np.arange(-13.6,14,1.5): box((x,1.6,.02),(.9,.10,.03),ln,bev=.01)
    cu=mat('curb','#8a7488',rough=.9); [box((-14+i*1.4,4.3,.10),(1.34,.4,.26),cu,bev=.05) for i in range(21)]
SCENE=dict(far=((1160,300,0,3.6),far,1.0),street=((1160,250,0,2.75),street,.9),floor=((1160,190,0,-.95),floor,1.25))
if __name__=='__main__':
    out,what=sys.argv[1:3]; part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; only=sys.argv[4].split(',') if len(sys.argv)>4 else None; os.makedirs(out,exist_ok=True)
    if what=='scene':
        for i,(n,(size,fn,key)) in enumerate(SCENE.items()):
            if i%of==part and(not only or n in only): MATS.clear(); env.render(n,f'{out}/{n}.exr',size,fn,key=key)
        sys.exit()
    setup(int(os.environ.get('TH','1'))); sc=bpy.context.scene; r=sc.render; c=sc.camera; e=D(9)
    W_,H_,F_,P_=(240,330,30,48) if what=='tower' else {'mini':(28,28,14,25),'tiny':(18,18,9,15)}.get(what,(44,44,22,40)); r.resolution_x=W_; r.resolution_y=H_; c.data.ortho_scale=max(W_,H_)/P_; cz=(H_/2-F_)/P_; c.location=(0,-20*C(e),cz+20*S(e)); c.rotation_euler=(math.pi/2-e,0,0)
    if what=='tower':
        L=[(f'tower{t+1}-{s}{lv}_00',lambda lv=lv,s=s,t=t:tower(dict(lv=lv,state=s,mouth=0 if s=='ok' else .6),t)) for t in(0,1) for lv in(1,2,3) for s in('ok','hurt','low','dead')]+[(f'pot{t+1}-pot{lv}_{b:02d}',lambda lv=lv,b=b,t=t:pot(dict(lv=lv,boil=b),t)) for t in(0,1) for lv in(1,2,3) for b in(0,1,2)]
    else: L=[(f'{what}-{n}_00',lambda n=n:icon(n)) for n in ICONS]
    for i,(n,fn) in enumerate(L):
        if i%of==part and(not only or any(o in n for o in only)): clear(); fn(); r.filepath=f'{out}/{n}.exr'; bpy.ops.render.render(write_still=True)
