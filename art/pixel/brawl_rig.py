"""雙人格鬥（game20）的四位角色。沿用 rig.py 的骨架，全部徒手；隊伍色套在布料與主裝甲。"""
from rig import *
import rig
SIZE=dict(flame=1.0,wind=.96,volt=1.0,rock=1.13)
TEAM={'1':('#e0263a','#98123a','#ff5a4a'),'2':('#2c6ac8','#1c3a8a','#5aa4ff')}
def spike(a,b,r,m,n=7): limb(a,b,[(0,r),(.5,r*.72),(1,.004)],m,n=n,smooth=False)
def hand(p,k):
    """手部座標系：x 朝前臂方向"""
    s,e,h=p[k]; d=(h-e).normalized(); z=V((0,0,1)); z=(z-d*z.dot(d)); z=z.normalized() if z.length>.05 else V((-1,0,0)); y=z.cross(d); M=Matrix((d,y,z)).transposed().to_4x4(); M.translation=h; return M
def shin(p,k):
    a,b,c,Mf=p[k]; d=(c-b).normalized(); f=V((1,0,0)); f=(f-d*f.dot(d)); f=f.normalized() if f.length>.05 else V((0,0,1)); y=d.cross(f); M=Matrix((f,y,d)).transposed().to_4x4(); M.translation=b; return M,(c-b).length
def cols(t): a,b,c=TEAM[t]; return mat('team',a,metal=.2,rough=.45),mat('team2',b,metal=.15,rough=.55),mat('teamc',a,rough=.85),mat('teamc2',c,rough=.8)
def face(p,skin,iris,brow,by=0):
    sk=mat('skin',skin,rough=.6,sss=.1); ball((0,0,0),(.2,.175,.215),sk); ball((.03,0,-.09),(.165,.14,.14),sk); ball((.205,0,-.035),(.03,.025,.03),sk); dk=mat('ink','#1c1230',rough=.9)
    for s in (-1,1):
        e=.3+.7*min(1.3,p['eye']); obj('w',[(.155,s*.135,.045*e+.0),(.205,s*.045,.03*e),(.21,s*.045,-.04*e),(.16,s*.13,-.035*e)],[(0,1,2,3)],emi('eyew','#fff6ee',1.6),smooth=False,solid=.012)
        obj('i',[(.172,s*.112,.036*e),(.208,s*.058,.028*e),(.213,s*.058,-.036*e),(.176,s*.112,-.032*e)],[(0,1,2,3)],emi('iris',iris,1.2),smooth=False,solid=.02)
        tube([V((.15,s*.155,.085+by)),V((.218,s*.035,.052+by))],.02,mat('brow',brow,rough=.9),res=1)
    tube([V((.183,-.07,-.112)),V((.2,-.0,-.122)),V((.183,.07,-.112))],.012,dk,res=1)
def flame(p,t):
    tm,t2,tc,tc2=cols(t); br=mat('bronze','#d8792a',metal=.8,rough=.35); go=mat('gold','#ffc44a',metal=.8,rough=.32); lava=mat('lava','#3a2430',metal=.2,rough=.6); hot=emi('hot','#ff7a1e',5+p['glow']*4); sk=mat('skin','#e8a272',rough=.6,sss=.1); dk=mat('dark','#2b2036',rough=.7); pt=mat('pant','#4a3a56',rough=.85)
    body(p,dict(th=pt,plate=pt,shin=tm,trim=go,boot=dk,up=sk,fore=sk,glove=lava,torso=tm,belly=dk,rib=t2,belt=go,tk=.98,ak=.95,hs=1.24,band=br)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    within(Mc,lambda:[tube([V((.16,-.25,.2)),V((.30,-.03,.02)),V((.12,.24,-.2))],.03,go),ball((.285,-.02,.03),(.05,.07,.07),hot)])
    # 特大熔岩拳甲
    for k in ('_AF','_AB'):
        def g():
            limb((-.36,0,0),(-.08,0,0),[(0,.17),(.12,.2),(.8,.15),(1,.14)],br,n=10,smooth=False); limb((-.37,0,0),(-.31,0,0),[(0,.2),(1,.21)],go); SC=Matrix.Scale(1.28,4); return within(SC,fist)
        def fist():
            block((.03,0,0),(.32,.34,.34),lava,bev=.08,jit=.015)
            for q in range(4): z=-.12+.08*q; block((.2,0-.02,z),(.11,.3,.07),lava,bev=.02,jit=0,sub=1); block((.262,-.02,z),(.02,.24,.03),hot,bev=.005,jit=0,sub=1)
            for a,w in ((-1,-1),(.4,-1),(-1,1),(.4,1)): tube([V((-.12,w*.17,a*.09)),V((.0,w*.18,a*.09+.07)),V((.05,w*.18,a*.09-.02)),V((.16,w*.17,a*.09+.05))],.022,hot,res=1); tube([V((-.04,-.12,.15)),V((.06,-.03,.2)),V((.14,.05,.17))],.016,hot,res=1)
            block((.04,-.19*1,-.1),(.16,.09,.08),lava,bev=.02,jit=0,sub=1)
        within(hand(p,k),g)
    # 單側焰形肩甲（靠鏡頭側）
    def pad():
        ball((0,-.05,.04),(.25,.23,.21),br,rot=(-.5,0,0),cut=lambda c:c.z<-.1); ball((0,-.05,.035),(.265,.245,.16),lava,rot=(-.5,0,0),cut=lambda c:c.z<-.12 or c.z>.1)
        for i,(x,h) in enumerate([(.1,.24),(-.02,.4),(-.15,.3)]): tube([V((x,-.1,.18)),V((x-.02,-.17,.18+h*.5)),V((x-.12,-.15,.2+h*.75)),V((x-.1,-.2,.2+h))],lambda q:.075*(1-q)+.006,emi('fl%d'%i,['#ff8a1e','#ff5a14','#ffb03a'][i],1.15),res=2)
    within(T(*p['_sF'])@p['_Rt'],pad); within(T(*p['_sB'])@p['_Rt'],lambda:ball((0,.03,.03),(.17,.16,.15),t2))
    for a,w in ((0.15,.16),(-.75,.14),(1.0,.14)): ribbon(pel+V((math.cos(a)*.2,math.sin(a)*.2,.04)),262+a*6,(p['ca']+262*2)/3+a*5,.42,w,8+p['cw']*.5,p['cp']+a,tc,nu=8,nv=12,spread=1.3,fold=.02)
    def head():
        face(p,'#e8a272','#7a2a10','#7a2412',.01); hr=mat('hair','#7a1e2e',rough=.6); h2=mat('hair2','#ff7a24',rough=.6,emit='#ff6a10',es=.45)
        ball((-.045,0,.055),(.205,.195,.2),hr,cut=lambda c:c.x>.35 and c.z<.35)
        for i,(x,z,a,l) in enumerate([(.1,.19,104,.17),(.0,.23,128,.26),(-.09,.2,146,.34),(-.16,.12,162,.38),(-.2,.02,178,.34),(-.18,-.09,200,.26)]):
            for y in ((-.09,.09) if i%2 else (0,-.14,.14)):
                q=D(a+6*math.sin(p['cp']+i)); b=V((x,y,z)); spike(b,b+V((math.cos(q),y*1.2,math.sin(q)))*l,.085,h2 if (i+int(y*50))%3==0 else hr)
        lathe([(.212,-.03),(.222,0),(.212,.035)],tc,T(-.0,0,.105)@Ry(-8),sy=.93); 
    within(Mh,head); b=Mh@V((-.21,0,.08))
    for k in range(2): ribbon(b,205-20*k,p['ca']+(-8 if k else 10),.95+.15*k,.055,16+p['cw'],p['cp']+k*1.1,tc2 if k else tc,nu=5,nv=22,spread=1.5,fold=.012)
def wind(p,t):
    tm,t2,tc,tc2=cols(t); jd=mat('jade','#2fc48d',metal=.35,rough=.35); lt=mat('mint','#b9ffd9',metal=.2,rough=.3,emit='#5affb0',es=.25+p['glow']*.6); wh=mat('ivory','#eef4f0',rough=.5); dk=mat('dark','#1f3340',rough=.75); si=mat('silver','#cfe4e6',metal=.7,rough=.3); sk=mat('skin','#f0c0a0',rough=.6,sss=.1); gg=emi('gg','#7affc4',4)
    body(p,dict(th=dk,plate=dk,shin=jd,trim=si,boot=jd,up=sk,fore=wh,glove=sk,torso=tm,belly=dk,rib=t2,belt=si,tk=.74,ak=.62,lk=.84,sw=.235,hs=1.16,band=jd)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    within(Mc,lambda:[ball((.17,0,.04),(.05,.05,.07),gg),*[tube([V((.12,s*.15,.2)),V((.2,s*.02,.05)),V((.13,s*.1,-.18))],.018,si) for s in(-1,1)]])
    for s,y in ((p['_sF'],-1),(p['_sB'],1)): within(T(*s)@p['_Rt'],lambda:[ball((0,y*.02,.03),(.13,.12,.11),jd),*[spike(V((-.02,y*.06,.05-.05*i)),V((-.26+.03*i,y*.16,.16-.13*i)),.05,lt if i else wh,5) for i in range(3)]])
    # 刀刃腿甲：小腿後側三片翼刃、腳尖長刃
    for k in ('_LF','_LB'):
        M,l=shin(p,k)
        def leg():
            for i,(z,h) in enumerate([(.0,.40),(.13,.34),(.26,.26)]): obj('fin',[(-.05,0,z+.15),(-.09,0,z),(-.13-h*.75,0,z-h*.75),(-.17,0,z+.07)],[(0,1,2,3)],lt if i%2 else si,smooth=False,solid=.05)
            obj('kn',[(.06,-.09,.05),(.06,.09,.05),(.13,0,-.17),(.15,0,.12)],[(0,1,2),(0,2,3),(1,3,2),(0,3,1)],si,smooth=False)
        within(M,leg); within(p[k][3],lambda:obj('tb',[(.1,0,.04),(.3,0,.03),(.5,0,-.01),(.34,0,-.07),(.1,0,-.06)],[(0,1,2,3,4)],lt,smooth=False,solid=.05))
    for i,a in enumerate((.1,-1.5,1.5,3.1)): ribbon(pel+V((math.cos(a)*.15,math.sin(a)*.14,.05)),264+8*math.cos(a),(p['ca']+264)/2+12*math.cos(a),.44,.12,8+p['cw']*.5,p['cp']+a,tc if i%2 else tc2,nu=8,nv=12,spread=1.6,fold=.02)
    # 雙片長披帛，從背後飄出
    for k,y in enumerate((-.16,.16)): ribbon(Mc@V((-.12,y,.17)),190-30*k,p['ca']-12+24*k,1.35,.075,22+p['cw'],p['cp']+k*1.3,tc if k else tc2,nu=6,nv=30,spread=1.5,y0=0,sway=.1*(1 if y>0 else -1),fold=.015)
    def head():
        face(p,'#f0c0a0','#127a5a','#0f5a4a'); hr=mat('hair','#1f8a72',rough=.55); h2=mat('hair2','#58e0b0',rough=.5)
        ball((-.04,0,.05),(.21,.195,.205),hr,cut=lambda c:c.x>.45 and c.z<.42)
        for s in (-1,1):
            tube([V((.1,s*.15,.17)),V((.15,s*.2,.05)),V((.1,s*.2,-.1)),V((.12,s*.17,-.2))],lambda q:.05*(1-q)+.008,hr,res=2)
            # 羽翼面具
            obj('mk',[(.2,s*.02,.06),(.19,s*.12,.1),(.1,s*.2,.13),(.09,s*.215,.0),(.17,s*.15,-.035),(.215,s*.03,-.01)],[(0,1,4,5),(1,2,3,4)],wh,smooth=False,solid=.03)
            obj('ey',[(.205,s*.05,.036),(.17,s*.15,.06),(.18,s*.14,.012),(.218,s*.055,.0)],[(0,1,2,3)],emi('weye','#5affb8',5),smooth=False,solid=.035)
            for i in range(3): spike(V((.05-.05*i,s*.2,.08-.03*i)),V((-.2-.05*i,s*(.3+.03*i),.38-.17*i)),.055,wh if i!=1 else lt,5)
        ball((-.2,0,.17),(.075,.075,.075),jd); lathe([(.215,-.03),(.226,0),(.215,.03)],tm,T(-.015,0,.13)@Ry(-10),sy=.95); ball((.205,0,.165),(.035,.05,.05),gg)
    within(Mh,head); b=Mh@V((-.24,0,.2))
    for k in range(4): ribbon(b,150-10*k,p['ca']+k*9-14,.85-.1*k,.06,14+p['cw'],p['cp']+k*.5,mat('hair','#1f8a72') if k%2 else mat('hair2','#58e0b0'),nu=5,nv=18,spread=.5,fold=.012)
def volt(p,t):
    tm,t2,tc,tc2=cols(t); vi=mat('violet','#9a5cff',metal=.4,rough=.35); ye=mat('brass','#f0c83a',metal=.8,rough=.3); dk=mat('dark','#241c3c',rough=.75); cr=mat('cry','#c8a0ff',metal=.1,rough=.15,emit='#9a4aff',es=1.2+p['glow']*2); arc=emi('arc','#fff27a',5+p['glow']*4)
    body(p,dict(th=dk,plate=t2,shin=dk,trim=ye,boot=dk,up=tc,fore=dk,glove=vi,torso=tm,belly=dk,rib=t2,belt=ye,tk=.76,ak=.68,lk=.8,sw=.25,hs=1.2,band=arc)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    # 懸浮的電弧晶體手甲
    for j,k in enumerate(('_AF','_AB')):
        def g():
            limb((-.3,0,0),(-.05,0,0),[(0,.17),(.3,.12),(1,.13)],vi,n=6,smooth=False); ball((.02,0,0),(.1,.1,.1),arc)
            for i in range(5):
                a=i/5*math.tau+p['cp']*.35+j; c=V((.06,math.cos(a)*.235,math.sin(a)*.235)); limb(c+V((-.17,0,0)),c+V((.24,0,0)),[(0,.004),(.4,.07),(1,.004)],cr,n=5,smooth=False)
            pts=[V((.05+.05*math.sin(i*5+p['cp']),math.cos(i/10*math.tau)*.2*(1+.18*(-1)**i),math.sin(i/10*math.tau)*.2*(1+.18*(-1)**i))) for i in range(11)]
            for q in range(10): tube([pts[q],pts[q+1]],.012,arc,res=1)
        within(hand(p,k),g)
    def mantle(u,v):
        a=u*math.tau; r=.1+.27*v; return V((-.02+math.cos(a)*r,math.sin(a)*r*1.1,.33-.25*v**1.4-(.16*abs(math.sin(a*3.5)) if v>.9 else 0)))
    within(Mc,lambda:[sheet(mantle,tm,nu=64,nv=14),ball((.24,0,.12),(.05,.06,.06),arc)])
    for i,a in enumerate((-2.5,-1.7,-.8,.8,1.7,2.5,3.14)): ribbon(pel+V((math.cos(a)*.17-.02,math.sin(a)*.17,.06)),262+10*math.cos(a),(p['ca']*1.4+262*.6)/2+10*math.cos(a),.78+.1*math.sin(i*3),.115,10+p['cw']*.7,p['cp']+i*.8,(tc,tc2,t2)[i%3],nu=9,nv=20,jag=.3,spread=1.45,fold=.03)
    def head():
        def hood(u,v):
            a=(u-.5)*4.5; w=v*math.pi*.9; r=math.sin(w); x=math.cos(a)*r; y=math.sin(a)*r; k=max(0,1-w/1.15)
            return V((-(x*.27)-.02-.46*k**1.5,y*.24,math.cos(w)*.27+.02+.16*k**1.2-.22*k**3))
        sheet(hood,tm,nu=40,nv=30,solid=.035); ball((-.01,0,-.01),(.185,.18,.215),mat('void','#0c0620',rough=1))
        tube([V((.03,.225*math.sin(D(w)),.02+.265*math.cos(D(w)))) for w in range(-140,141,20)],.024,ye,res=2)
        for s in (-1,1): e=p['eye']; obj('e',[(.15,s*.15,.07+.03*e),(.2,s*.035,.015),(.205,s*.04,-.03),(.16,s*.13,.0)],[(0,1,2,3)],emi('veye','#fff27a',8),smooth=False,solid=.012)
        obj('mk',[(.2,0,-.06),(.13,-.15,-.05),(.13,.15,-.05),(.16,0,-.24)],[(0,1,3),(0,3,2)],vi,smooth=False,solid=.03)
    within(Mh,head)
def rock(p,t):
    import kit
    tm,t2,tc,tc2=cols(t); st=mat('stone','#b98a5a',rough=.8,bump=.5,scale=9,col2='#8a6248'); s2=mat('stone2','#6d5060',rough=.85,bump=.5,scale=9,col2='#574058'); am=mat('amber','#f0902a',rough=.2,emit='#ff6a10',es=.4+p['glow']*1.6); go=mat('gold','#e8a83a',metal=.8,rough=.35); hot=emi('amb','#ffd27a',4+p['glow']*4)
    body(p,dict(th=s2,plate=tc,shin=st,trim=go,boot=s2,up=st,fore=st,glove=s2,torso=st,belly=s2,rib=s2,belt=go,tk=1.42,ak=1.5,lk=1.22,sw=.45,hs=1.0,st=1.7,band=tm)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    def chest():
        for s in (-1,1): block((.2,s*.17,.08),(.34,.32,.3),tm,bev=.06,jit=.015); block((.3,s*.13,-.17),(.16,.2,.15),st,bev=.04,jit=.015)
        ball((.38,0,.06),(.07,.09,.1),hot); tube([V((.3,-.34,.24)),V((.41,-.06,.06)),V((.41,.06,.06)),V((.3,.34,.24))],.028,go); block((-.2,0,.12),(.3,.6,.42),s2,bev=.08,jit=.03)
    within(Mc,chest)
    for s,y,n in ((p['_sF'],-1,3),(p['_sB'],1,2)):
        def pad():
            block((0,y*.08,.09),(.46,.4,.34),tm,bev=.09,jit=.03); block((0,y*.1,-.03),(.5,.42,.09),go,bev=.03,jit=.005,sub=1)
            for i in range(n): x=.1-.15*i; limb((x,y*.12,.2),(x-.08*i,y*(.18+.05*i),.62-.08*abs(i-1)),[(0,.09),(.65,.1),(1,.005)],am,n=6,smooth=False)
        within(T(*s)@p['_Rt'],pad)
    for k in ('_AF','_AB'):
        def g():
            limb((-.42,0,0),(-.1,0,0),[(0,.2),(.2,.26),(.8,.25),(1,.2)],st,n=9,smooth=False); limb((-.4,0,0),(-.31,0,0),[(0,.265),(1,.275)],go,n=9,smooth=False)
            block((.08,0,0),(.4,.42,.42),s2,bev=.1,jit=.03)
            for q in range(3): block((.27,-.02,-.14+.14*q),(.13,.38,.12),st,bev=.035,jit=.01,sub=1)
            for a in (-1,1): tube([V((-.06,-.225,a*.06)),V((.06,-.235,a*.13)),V((.16,-.225,a*.08))],.018,hot,res=1)
        within(hand(p,k),g)
    for a,w in ((0,.2),(3.1,.24)): ribbon(pel+V((math.cos(a)*.3,0,.02)),266+math.cos(a)*6,(p['ca']+266*2)/3+8*math.cos(a),.52,w,7+p['cw']*.4,p['cp']+a,tc,nu=10,nv=12,jag=.15,spread=1.1,fold=.02)
    def head():
        block((0,0,0),(.34,.32,.36),st,bev=.07,jit=.015); block((.03,0,.145),(.36,.37,.11),tm,bev=.04,jit=.01); block((.1,0,-.17),(.26,.28,.14),s2,bev=.04,jit=.015)
        block((.17,0,.0),(.02,.27,.1),mat('void','#1a0c14',rough=1),bev=.005,jit=0,sub=1)
        for s in (-1,1):
            e=p['eye']; obj('e',[(.19,s*.125,.035*e+.01),(.19,s*.04,.015),(.19,s*.04,-.03),(.19,s*.12,-.02)],[(0,1,2,3)],emi('ryey','#ffd23a',8),smooth=False,solid=.02); limb((-.03,s*.16,.1),(-.12,s*.27,.3),[(0,.06),(1,.004)],am,n=5,smooth=False)
        limb((-.02,0,.16),(-.1,0,.42),[(0,.08),(.5,.08),(1,.004)],am,n=6,smooth=False)
    within(Mh,head)
WHO=dict(flame=flame,wind=wind,volt=volt,rock=rock)
def pose(who,**k):
    n,t=who.split('-')
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,'glow':0,**k,'who':n}; piv=T(p['px'],0,p['pz']+.1)
    M=T(0,0,p['lift'])@Matrix.Scale(SIZE[n],4)@Rz(p['yaw'])@piv@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@piv.inverted()
    within(M,lambda:WHO[n](p,t))
