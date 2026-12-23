"""投籃對決（game16）的兩位球員。沿用 rig.py 的骨架：p1 緋櫻（高馬尾、修長）、p2 蒼雷（刺蝟頭、連帽背心、壯碩）。"""
from brawl_rig import *
import render_sprites as rs
def slab(c,s,m,bev):
    o=block((0,0,0),s,m,bev=bev,jit=0,sub=1); o.matrix_world=T(*c); return o   # 直接寫入矩陣，within() 才讀得到位置
def shorts(p,cl,trim,w):
    pel=p['_pel']; limb(pel+V((0,0,-.13)),pel+V((0,0,.1)),[(0,.24*w),(.6,.25*w),(1,.21*w)],cl,sy=.92)
    for k in ('_LF','_LB'):
        a,b,c,_=p[k]; q=a.lerp(b,.86); limb(a+V((0,0,.03)),q,[(0,.17*w),(.4,.2*w),(1,.235*w)],cl); limb(a.lerp(b,.76),a.lerp(b,.88),[(0,.236*w),(1,.246*w)],trim)
def shoe(p,up,sole,st,k=1):
    for n in ('_LF','_LB'):
        a,b,c,Mf=p[n]; limb(b.lerp(c,.62),b.lerp(c,1.05),[(0,.125*k),(.3,.145*k),(1,.15*k)],up)
        def f():
            limb((-.15,0,-.03),(.33,0,-.04),[(0,.09),(.2,.135),(.65,.125),(.92,.085),(1,.03)],up,sy=1.05); slab((.1,0,-.115),(.54,.27,.08),sole,.03); slab((.1,-.15,.0),(.2,.03,.06),st,.005)
        within(Mf@Matrix.Scale(k,4),f)
def sakura(p):
    tm=mat('team','#e8283f',metal=.05,rough=.6); t2=mat('team2','#8f1238',rough=.7); wh=mat('white','#fff2e6',rough=.6); go=mat('gold','#ffc44a',metal=.6,rough=.35); sk=mat('skin','#f2bf9c',rough=.6,sss=.1); dk=mat('dark','#33233f',rough=.75); hr=mat('hair','#7a1a3c',rough=.5); h2=mat('hair2','#ff6f9c',rough=.5,emit='#ff4a80',es=.25+p['glow']*.7); pk=emi('petal','#ffb0cc',2.2)
    body(p,dict(th=sk,plate=sk,shin=sk,trim=sk,boot=wh,up=sk,fore=sk,glove=sk,torso=tm,belly=tm,rib=tm,belt=wh,tk=.76,ak=.62,lk=.8,sw=.235,hs=1.2,band=sk)); Mc,Mh=p['_Mc'],p['_Mh']
    shorts(p,dk,tm,.84); shoe(p,wh,tm,go,.95)
    within(Mc,lambda:[tube([V((.0,-.2,.24)),V((.17,-.1,.17)),V((.2,0,.08)),V((.17,.1,.17)),V((.0,.2,.24))],.022,wh),*[tube([V((-.02,s*.215,.16)),V((.0,s*.225,-.06)),V((.0,s*.18,-.28))],.03,wh) for s in(-1,1)],*[obj('pt',[(.214,-.035+math.cos(a)*.02,-.03+math.sin(a)*.02),(.224,-.035+math.cos(a-.45)*.075,-.03+math.sin(a-.45)*.075),(.224,-.035+math.cos(a+.45)*.075,-.03+math.sin(a+.45)*.075)],[(0,1,2)],pk,smooth=False,solid=.02) for a in [i*math.tau/5+1.57 for i in range(5)]]])
    s,e,h=p['_AF']; limb(s.lerp(e,.55),e,[(0,.088),(1,.082)],dk); limb(e,e.lerp(h,.9),[(0,.09),(.3,.105),(1,.09)],dk); limb(e.lerp(h,.8),e.lerp(h,.93),[(0,.105),(1,.105)],go)
    s,e,h=p['_AB']; limb(e.lerp(h,.7),e.lerp(h,.92),[(0,.1),(1,.1)],wh)
    b,c=p['_LB'][1],p['_LB'][2]; limb(b.lerp(p['_LB'][0],.1),b.lerp(c,.3),[(0,.13),(1,.12)],dk)
    def head():
        face(p,'#f2bf9c','#b01848','#5a1230'); ball((-.04,0,.055),(.212,.2,.21),hr,cut=lambda c:c.x>.42 and c.z<.40)
        for y,l,x in ((-.13,.24,.10),(-.04,.13,.145),(.06,.17,.14),(.14,.24,.09)): spike(V((x,y,.18)),V((x+.075,y*1.3,.18-l)),.055,hr)
        for s in(-1,1): tube([V((.07,s*.185,.12)),V((.09,s*.215,-.04)),V((.06,s*.2,-.2))],lambda q:.05*(1-q)+.006,hr,res=2)
        lathe([(.222,-.032),(.234,0),(.222,.032)],wh,T(-.01,0,.125)@Ry(-10),sy=.95); ball((-.17,0,.22),(.075,.09,.075),go)
    within(Mh,head); b=Mh@V((-.2,0,.25))
    for k in range(5): ribbon(b+V((0,(k-2)*.03,0)),158-9*k,p['ca']+(k-2)*9,1.02-.07*k,.075,15+p['cw'],p['cp']+k*.45,h2 if k in(1,4) else hr,nu=6,nv=22,spread=.45,fold=.014)
    b=Mh@V((-.21,0,.1))
    for k in range(2): ribbon(b,200-18*k,p['ca']+12-22*k,.5,.035,16+p['cw'],p['cp']+k+2,wh,nu=4,nv=14,spread=1.4,fold=.01)
def raiden(p):
    tm=mat('team','#2f7ae0',metal=.05,rough=.6); t2=mat('team2','#1c3a94',rough=.7); ve=mat('vest','#20305e',rough=.8); wh=mat('white','#e8f2ff',rough=.6); ye=mat('yel','#ffd23a',metal=.3,rough=.4); sk=mat('skin','#c98a62',rough=.6,sss=.1); dk=mat('dark','#1e2444',rough=.75); hr=mat('hair','#dfeaff',rough=.5); h2=mat('hair2','#6fd8ff',rough=.5,emit='#3fb4ff',es=.5+p['glow']); arc=emi('arc','#fff27a',3.5+p['glow']*3); fur=mat('fur','#cfdcf6',rough=.95)
    body(p,dict(th=sk,plate=sk,shin=sk,trim=dk,boot=dk,up=sk,fore=sk,glove=sk,torso=tm,belly=tm,rib=tm,belt=ye,tk=1.04,ak=.96,lk=.98,sw=.33,hs=1.2,band=arc,st=1.5)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    shorts(p,t2,ye,1.0); shoe(p,dk,wh,arc,1.12)
    # 連帽背心：背後與兩側，正面敞開露出球衣
    def vest():
        def f(u,v):
            a=.78+u*(math.tau-1.56); r=.305+.05*math.sin(v*2.2); return V((math.cos(a)*r*.98-.015,math.sin(a)*r*1.04,.27-.62*v-.03*math.sin(a*3)*v))
        sheet(f,ve,nu=30,nv=12,solid=.04)
        for s in(-1,1): tube([V((.215,s*.225,.25)),V((.235,s*.24,.0)),V((.2,s*.25,-.33))],.026,ye)
        for i in range(11): a=.75+i/10*(math.tau-1.5); ball((math.cos(a)*.25-.03,math.sin(a)*.29,.29+.02*math.sin(i*2.4)),(.095,.095,.085),fur,seg=10)
        ball((-.25,0,.2),(.13,.19,.15),ve)
        obj('bz',[(.265,.03,.12),(.265,-.06,.12),(.285,-.02,-.02),(.285,-.08,-.02),(.265,.03,-.19),(.285,.01,-.05),(.285,.07,-.05)],[(0,1,3,2),(2,3,4,5),(0,2,5,6)],arc,smooth=False,solid=.02)
    within(Mc,vest)
    for k in('_AF','_AB'):
        s,e,h=p[k]; limb(e.lerp(h,.45),e.lerp(h,.93),[(0,.145),(1,.14)],dk); limb(e.lerp(h,.58),e.lerp(h,.7),[(0,.158),(1,.156)],arc)
    def head():
        face(p,'#c98a62','#1f6adf','#8fa4d8',.0); ball((-.045,0,.05),(.215,.205,.205),hr,cut=lambda c:c.x>.4 and c.z<.42)
        for i,(x,z,a,l) in enumerate([(.13,.17,62,.24),(.09,.22,88,.33),(.0,.24,112,.38),(-.09,.21,134,.38),(-.16,.13,156,.36),(-.2,.02,180,.32),(-.17,-.09,204,.24)]):
            for y in ((-.1,.1) if i%2 else (0,-.15,.15)):
                q=D(a+4*math.sin(p['cp']+i)); b=V((x,y,z)); spike(b,b+V((math.cos(q),y*1.7,math.sin(q)))*l,.095,h2 if (i+int(y*20))%3==1 else hr,6)
        for s in(-1,1): spike(V((.07,s*.18,.08)),V((.1,s*.23,-.12)),.05,hr,5)
        lathe([(.222,-.03),(.232,0),(.222,.03)],dk,T(-.01,0,.13)@Ry(-10),sy=.97)
        for s in(-1,1): limb((.18,s*.085,.165),(.245,s*.095,.165),[(0,.085),(.8,.085),(1,.06)],dk,n=14); limb((.235,s*.093,.165),(.255,s*.096,.165),[(0,.058),(1,.05)],emi('lens','#7fe6ff',2.6),n=12)
    within(Mh,head)
    for k,y in enumerate((-.2,.0,.2)): ribbon(pel+V((-.2,y,.12)),262,(p['ca']+262)/2+(k-1)*7,.44,.13,8+p['cw']*.6,p['cp']+k*.9,ve,nu=7,nv=12,jag=.12,spread=1.25,fold=.02)
WHO={'1':sakura,'2':raiden}; SCALE={'1':.98,'2':1.03}
def pose(who,**k):
    """回傳雙手在畫面上的位置（像素，相對腳底中心）"""
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,'glow':0,**k,'who':'g16'+who}; piv=T(p['px'],0,p['pz']+.1)
    M=T(0,0,p['lift'])@Matrix.Scale(SCALE[who],4)@Rz(p['yaw'])@piv@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@piv.inverted()
    within(M,lambda:WHO[who](p)); cz=(rs.H/2-60)/rs.PPM; out=[]
    for n in('_AF','_AB'): q=M@p[n][2]; out+=[round(q.x*rs.PPM),round((cz+q.y*math.sin(D(9))+(q.z-cz)*math.cos(D(9)))*rs.PPM)]
    return out
