"""python g23_cast.py <out dir> [part/of] [名稱開頭,…]：偵探對決（game23）的嫌疑人分層圖、兩位偵探與道具。
嫌疑人由 body（衣服）→ head（毛色與表情）→ scarf → glass → hat → item 疊起來，每層都已扣掉被下層擋住的部分。"""
import sys; from env import *; import env
FUR=[[('#8f9ac4','#dfe6ff'),('#f2d9a8','#fffaf0'),('#4c4668','#b9a8d8')],[('#f7efe8','#ffffff'),('#b98a5e','#fbe6c8'),('#e8a8b8','#fff0f2')],[('#a0683c','#f0c890'),('#e0a040','#ffe8b0'),('#6a4a58','#d0a8a0')],[('#f08030','#fff2e0'),('#d8482c','#ffe6d4'),('#e8b838','#fffbe6')]]
COAT=[('#8a4ad8','#5a2a9c'),('#2fa860','#1b6c44'),('#f0c030','#b0781c')]
gold=lambda:mat('gold','#f0a838',metal=.75,rough=.32); ink=lambda:mat('ink','#1a0e26',rough=.7)
def ell(c,s,m,rot=0,seg=24): return ball(c,s,m,rot=(0,rot,0),seg=seg)
def within(M,fn):
    c=bpy.context.scene.collection.objects; n=len(c); r=fn(); bpy.context.view_layer.update()
    for o in list(c)[n:]: o.matrix_world=M@o.matrix_world
    return r
Tr=lambda x,y,z:Matrix.Translation((x,y,z)); RZ=lambda a:Matrix.Rotation(D(a),4,'Z'); RY=lambda a:Matrix.Rotation(D(a),4,'Y'); RX=lambda a:Matrix.Rotation(D(a),4,'X')
# ---- 頭：面向 -y，中心在原點，半徑約 .46 公尺 ----
def eye(s,x,z,face,iris,y=-.4,r=.085):
    w=emi('eyew','#fffaf0',1.3); d=ink(); br=mat('brow','#2a1830',rough=.9)
    if face=='blink': tube([V((s*(x-r),y-.03,z)),V((s*x,y-.06,z-.045)),V((s*(x+r),y-.02,z))],.02,d); return
    k=1.3 if face=='shock' else 1; h=.62 if face=='sly' else 1
    ell((s*x,y,z),(r*k,.05,r*1.18*k*h),w); ell((s*x+(.03 if face=='sly' else 0),y-.045,z),(r*(.42 if face=='shock' else .62),.03,r*(.5 if face=='shock' else .85)*h),emi('ir'+iris,iris,1.1)); ell((s*x+(.03 if face=='sly' else 0),y-.065,z),(r*.32,.02,r*.45*h),d); ell((s*x+.025,y-.085,z+.035),(.016,.01,.016),w,seg=8)
    a,b=(.16,.12) if face=='sly' else (.17,.24) if face=='shock' else (.17,.18); tube([V((s*(x+r*1.1),y+.03,z+a+(.05 if face=='sly' else -.02))),V((s*(x-r*.9),y-.02,z+(b if face!='shock' else .26)))],.026,br)
def mouth(face,y,z):
    d=ink()
    if face=='shock': ell((0,y,z-.05),(.06,.03,.075),mat('mo','#7a1c3a'))
    elif face=='sly': tube([V((-.07,y+.01,z-.01)),V((.0,y-.01,z-.04)),V((.12,y+.03,z+.035))],.016,d)
    else: tube([V((-.09,y+.02,z-.03)),V((0,y,z)),V((.09,y+.02,z-.03))],.015,d,res=1)
def head(sp,fur,face='calm'):
    a,b=FUR[sp][fur]; f=mat('f'+a,a,rough=.85,sss=.05); l=mat('l'+b,b,rough=.85); pk=mat('pk','#f08a9c',rough=.7); nose=mat('nose','#2a1424',rough=.35); iris=['#2fa86a','#c0304c','#5a3018','#8a4a10'][sp]
    if sp==0:
        ell((0,0,0),(.46,.4,.4),f); [ell((s*.12,-.34,-.13),(.15,.12,.11),l) for s in(-1,1)]; ell((0,-.46,-.05),(.05,.035,.035),pk)
        for s in(-1,1):
            obj('e',[(s*.4,-.02,.16),(s*.1,-.05,.36),(s*.4,.02,.72),(s*.3,.16,.26)],[(0,1,2),(1,3,2),(3,0,2)],f,smooth=False,bevel=.03); obj('e2',[(s*.36,-.07,.27),(s*.2,-.09,.38),(s*.37,-.03,.6)],[(0,1,2)],pk,smooth=False,solid=.02)
            for q in(-1,0,1): tube([V((s*.2,-.42,-.13+q*.03)),V((s*.52,-.38,-.12+q*.09))],.01,mat('wk','#fff6ea'),res=1)
            tube([V((s*.12,-.3,.33)),V((s*.1,-.36,.22))],.03,l)
        mouth(face,-.46,-.13)
    if sp==1:
        ell((0,0,-.02),(.42,.4,.4),f); [ell((s*.11,-.35,-.15),(.14,.11,.1),l) for s in(-1,1)]; ell((0,-.46,-.07),(.045,.03,.03),pk)
        for s in(-1,1):
            within(Tr(s*.19,.04,.3)@RY(s*11),lambda:[ell((0,0,.34),(.115,.08,.42),f),ell((0,-.06,.34),(.065,.04,.32),pk)])
        [block((s*.03,-.46,-.215),(.05,.03,.09),emi('tooth','#ffffff',1),bev=.008,jit=0,sub=1) for s in(-1,1)] if face!='shock' else 0; mouth(face,-.465,-.15)
    if sp==2:
        ell((0,0,0),(.5,.42,.44),f); ell((0,-.36,-.13),(.21,.18,.16),l); ell((0,-.53,-.06),(.075,.05,.05),nose); [(ell((s*.38,.04,.34),(.15,.1,.15),f),ell((s*.38,-.04,.34),(.085,.05,.085),l)) for s in(-1,1)]; mouth(face,-.53,-.17)
    if sp==3:
        ell((0,0,.02),(.45,.38,.38),f); [obj('ch',[(s*.12,-.3,.02),(s*.62,-.06,-.12),(s*.2,-.28,-.34),(s*.3,.1,-.1)],[(0,1,2),(1,3,2),(0,3,1)],l,smooth=False,bevel=.04) for s in(-1,1)]
        limb((0,-.26,-.08),(0,-.62,-.13),[(0,.2),(.5,.13),(1,.05)],l); limb((0,-.24,-.02),(0,-.6,-.095),[(0,.2),(.5,.11),(1,.04)],f); ell((0,-.63,-.1),(.05,.04,.04),nose)
        for s in(-1,1): obj('e',[(s*.42,-.02,.14),(s*.08,-.05,.34),(s*.36,.02,.86),(s*.28,.16,.26)],[(0,1,2),(1,3,2),(3,0,2)],f,smooth=False,bevel=.03); obj('e2',[(s*.36,-.07,.3),(s*.19,-.09,.4),(s*.34,-.03,.68)],[(0,1,2)],l,smooth=False,solid=.02); obj('tp',[(s*.38,-.03,.62),(s*.3,-.04,.66),(s*.36,.0,.87)],[(0,1,2)],nose,smooth=False,solid=.06)
        mouth(face,-.47,-.24)
    ex={0:.19,1:.185,2:.19,3:.19}[sp]; [eye(s,ex,.06,face,iris,y=-.37 if sp!=2 else -.385) for s in(-1,1)]
    if face=='shock': [ell((s*.5,-.2,.3+.1*(s>0)),(.035,.03,.06),emi('swt','#8fe4ff',1.6)) for s in(-1,1)]
def torso(c):
    a,b=COAT[c]; m=mat('c'+a,a,rough=.65,bump=.25,scale=9); d=mat('d'+b,b,rough=.65); w=mat('shirt','#fff4e4',rough=.8); go=gold()
    limb((0,0,-1.25),(0,0,-.3),[(0,.56),(.5,.6),(.82,.5),(1,.2)],m,sy=.7)
    for s in(-1,1): limb((s*.5,0,-.62),(s*.62,-.12,-1.25),[(0,.17),(.2,.21),(1,.2)],m); ell((s*.47,0,-.58),(.2,.2,.18),m)
    obj('v',[(-.15,-.36,-.4),(.15,-.36,-.4),(0,-.5,-.95)],[(0,1,2)],w,smooth=False,solid=.04)
    for s in(-1,1): obj('lp',[(s*.1,-.38,-.36),(s*.36,-.36,-.5),(s*.27,-.46,-.72),(s*.02,-.52,-1.0)],[(0,1,2,3)],d,smooth=False,solid=.05); ell((s*.1,-.53,-1.12),(.04,.03,.04),go,seg=10)
    [ell((s*.09,-.45,-.47),(.09,.05,.06),mat('bow','#3a2440')) for s in(-1,1)]; ell((0,-.47,-.47),(.04,.05,.04),go,seg=10)
def scarf():
    a=mat('sc1','#ff9a4a',rough=.9,bump=.5,scale=14); b=mat('sc2','#fff4e0',rough=.9,bump=.5,scale=14)
    for i in range(12): q=math.tau*i/12; r=math.tau*(i+1.1)/12; limb((math.cos(q)*.33,math.sin(q)*.28-.05,-.42),(math.cos(r)*.33,math.sin(r)*.28-.05,-.42),[(0,.125),(.5,.14),(1,.125)],a if i%2 else b)
    for i in range(4): block((.2+.01*i,-.7,-.56-i*.14),(.22,.09,.15),b if i%2 else a,bev=.03,jit=0,sub=1)
def glasses(sp):
    go=gold(); x=.19; y=-.47
    for s in(-1,1):
        M=Tr(s*x,y,.06)@RX(90); bpy.ops.mesh.primitive_torus_add(major_radius=.145,minor_radius=.028,major_segments=40,minor_segments=8); o=bpy.context.object; o.matrix_world=M; o.data.materials.append(go)
        g=lathe([(.13,-.004),(.13,.004)],mat('lens','#bff2ff',rough=.1,emit='#8fe4ff',es=.5,alpha=.42),M); obj('gl',[(s*x-.07,y-.03,.0),(s*x-.03,y-.03,-.02),(s*x+.07,y-.03,.13),(s*x+.03,y-.03,.15)],[(0,1,2,3)],emi('shine','#ffffff',1.4),smooth=False)
        limb((s*(x+.14),y,.08),(s*.46,-.1,.1),[(0,.022),(1,.02)],go)
    tube([V((-.06,y-.01,.07)),V((0,y-.03,.1)),V((.06,y-.01,.07))],.022,go)
def hat(sp):
    m=mat('hat','#34406e',rough=.45,coat=.3); g=mat('band','#ffcf4a',metal=.3,rough=.4,emit='#ffb000',es=.15); z={0:.3,1:.29,2:.35,3:.31}[sp]
    within(Tr(0,-.03,z)@RY(7)@RX(5),lambda:[lathe([(.2,-.01),(.5,-.02),(.53,.02),(.5,.045),(.3,.03)],m),lathe([(.31,.02),(.3,.2),(.33,.46),(.32,.49),(.02,.5)],m),lathe([(.318,.045),(.312,.15)],g)])
def glove(x,z,y=-.62): w=mat('glove','#fff4e4',rough=.8); ell((x,y,z),(.13,.11,.12),w); [ell((x-.07+i*.055,y-.1,z+.02),(.035,.04,.07),w,seg=10) for i in range(4)]
def item(k):
    go=gold(); X=-.46
    if k==0:   # 收起來的雨傘
        c=mat('um','#ff6aa8',rough=.5); c2=mat('um2','#c03a80',rough=.5)
        within(Tr(X,-.55,-.8)@RY(-7),lambda:[limb((0,0,-.1),(0,0,.86),[(0,.17),(.15,.16),(.9,.05),(1,.03)],c),*[limb((math.cos(a)*.1,math.sin(a)*.1,-.08),(math.cos(a)*.02,math.sin(a)*.02,.82),[(0,.055),(1,.015)],c2) for a in np.linspace(0,math.tau,7)[:6]],limb((0,0,.84),(0,0,1.02),[(0,.022),(1,.012)],go),lathe([(.14,.2),(.16,.24),(.14,.28)],go,Tr(0,0,.0)),tube([V((0,0,-.1)),V((0,0,-.36))],.03,go)]); glove(X,-.98)
    if k==1:
        r=mat('bk','#d83a4a',rough=.6); p=mat('pg','#fff0d0',rough=.9); within(Tr(X+.04,-.6,-.82)@RY(-9)@RZ(-14),lambda:[block((0,0,0),(.5,.15,.62),r,bev=.03,jit=0,sub=1),block((.02,0,0),(.5,.09,.56),p,bev=.01,jit=0,sub=1),block((0,-.085,.0),(.34,.02,.44),go,bev=.01,jit=0,sub=1),block((0,-.1,.0),(.27,.02,.37),r,bev=.01,jit=0,sub=1),obj('st',[(0,-.12,.1),(.07,-.12,0),(0,-.12,-.1),(-.07,-.12,0)],[(0,1,2,3)],go,smooth=False,solid=.02)]); glove(X+.05,-1.08,-.72)
    if k==2:
        ir=mat('iron','#4a4668',metal=.6,rough=.4); fl=emi('flame','#ffd070',5); within(Tr(X,-.55,-.86),lambda:[lathe([(.18,-.2),(.19,-.14),(.15,-.12)],ir,n=8),lathe([(.15,-.12),(.16,.16)],mat('lg','#ffc25a',rough=.2,emit='#ff9a2a',es=2.2),n=8),ball((0,-.15,.0),(.07,.05,.1),fl),*[limb((math.cos(a)*.165,math.sin(a)*.165,-.14),(math.cos(a)*.165,math.sin(a)*.165,.18),[(0,.02),(1,.02)],ir) for a in np.linspace(0,math.tau,7)[:6]],lathe([(.2,.15),(.2,.19),(.06,.32),(.04,.34)],ir,n=8),tube([V((-.09,0,.3)),V((-.08,0,.46)),V((.08,0,.46)),V((.09,0,.3))],.022,ir)]); glove(X,-.36); light('POINT',(X,-1.0,-.8),'#ffa040',16,.1)
YAW=-14
def person(layer):
    """layer：body0-2｜head{種類}{毛色}{表情}｜scarf｜glass{種類}｜hat{種類}｜item{0-2}"""
    n=layer; s=V((0,0,0)); hold=[]
    def add(fn,h=False):
        c=bpy.context.scene.collection.objects; k=len(c); within(RZ(YAW),fn)
        if h: hold.extend(list(c)[k:])
    if n[:4]=='body': add(lambda:torso(int(n[4])))
    elif n[:4]=='head': add(lambda:head(int(n[4]),int(n[5]),dict(a='calm',b='blink',c='shock',d='sly')[n[6]]))
    elif n=='scarf': add(lambda:torso(0),True); add(lambda:head(0,0),True); add(scarf)
    elif n[:5]=='glass': add(lambda:head(int(n[5]),0),True); add(lambda:glasses(int(n[5])))
    elif n[:3]=='hat': add(lambda:hat(int(n[3])))
    elif n[:4]=='item': add(lambda:item(int(n[4])))
    for o in hold: o.is_holdout=o.type!='LIGHT'
# ---- 兩位偵探：1 赤色獵犬、2 藍色貓頭鷹 ----
P0=dict(lean=0,nod=0,turn=0,arm=(.55,-.62,-.75),off=(-.5,-.55,-1.0),face='calm',brow=0,jaw=0,glass=1,sq=1)
def lens(M):
    go=gold(); within(M,lambda:[limb((0,0,-.42),(0,0,-.02),[(0,.05),(.7,.04),(1,.03)],mat('hdl','#6a3a2a',rough=.5)),(bpy.ops.mesh.primitive_torus_add(major_radius=.2,minor_radius=.035,major_segments=36,minor_segments=8,location=(0,0,.2),rotation=(math.pi/2,0,0)),bpy.context.object.data.materials.append(go)),lathe([(.18,-.01),(.18,.01)],mat('lens2','#bff2ff',rough=.05,emit='#6fd8ff',es=.7,alpha=.6),Tr(0,0,.2)@RX(90)),obj('sh',[(-.1,-.03,.14),(-.05,-.03,.12),(.09,-.03,.3),(.05,-.03,.33)],[(0,1,2,3)],emi('shine','#ffffff',1.4),smooth=False)])
def dhead(who,p):
    f=p['face']; ey='shock' if f=='shock' else 'blink' if f=='blink' else 'sly' if f=='smirk' else 'calm'
    if who==1:
        a=mat('hd','#c07a42',rough=.85); b=mat('hl','#fff0da',rough=.85); c=mat('hk','#5a3428',rough=.9); n=mat('nose','#2a1424',rough=.3); t=mat('tw','#d8323c',rough=.8,bump=.5,scale=16,col2='#a82030'); go=gold()
        ell((0,0,0),(.43,.4,.42),a); ell((0,-.3,-.12),(.23,.24,.19),b); ell((0,-.54,-.03),(.09,.06,.06),n); ell((0,-.36,.12),(.07,.1,.2),b)
        for s in(-1,1): within(Tr(s*.4,.02,.14)@RY(s*(-14-p['nod']*.6)),lambda:[ell((s*.07,0,-.26),(.13,.1,.36),c)]); eye(s,.2,.08,ey,'#7a3a10',y=-.36,r=.09)
        if p['jaw']: ell((0,-.43,-.27),(.13,.1,.05+.08*p['jaw']),mat('mo','#7a1c3a'))
        tube([V((-.14,-.47,-.21)),V((0,-.53,-.15)),V((.14,-.47,-.21))],.017,ink(),res=1)
        within(Tr(0,-.01,.27)@RX(6),lambda:[ball((0,0,0),(.45,.43,.3),t,cut=lambda v:v.z<-.05),ell((0,-.42,-.0),(.3,.22,.035),t),ell((0,.4,-.0),(.28,.2,.035),t),lathe([(.455,-.02),(.455,.05)],mat('hb','#ffcf4a',rough=.5),sy=.96),*[ell((s*.1,0,.3),(.11,.05,.06),t) for s in(-1,1)],ball((0,-.02,.31),.045,go)])
    else:
        a=mat('ow','#5a7fd0',rough=.85,col2='#48699f',scale=9); b=mat('ol','#eaf2ff',rough=.85); n=mat('bk2','#ffb02a',rough=.4); d=mat('od','#2c3f86',rough=.85); go=gold()
        ell((0,0,0),(.48,.4,.42),a)
        for s in(-1,1):
            ell((s*.19,-.28,.04),(.22,.14,.23),b); obj('tf',[(s*.12,-.2,.3),(s*.4,-.06,.24),(s*.62,.02,.66)],[(0,1,2)],d,smooth=False,solid=.09,bevel=.02); eye(s,.19,.06,ey,'#f09a10',y=-.4,r=.115)
        limb((0,-.4,-.02),(0,-.6,-.18-.02*p['jaw']),[(0,.09),(.5,.08),(1,.01)],n)
        if p['jaw']: limb((0,-.4,-.12),(0,-.52,-.2-.1*p['jaw']),[(0,.06),(1,.02)],mat('bk3','#c0701a'))
        within(Tr(.0,-.0,.36)@RY(-10),lambda:[lathe([(.2,0),(.5,-.01),(.52,.03),(.3,.04)],d),lathe([(.32,.02),(.3,.22),(.34,.44),(.02,.46)],d),lathe([(.327,.05),(.318,.14)],mat('bb','#7fe0ff',rough=.4,emit='#3fb4ff',es=.4))])
        bpy.ops.mesh.primitive_torus_add(major_radius=.17,minor_radius=.026,major_segments=40,minor_segments=8,location=(.19,-.52,.06),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(go); tube([V((.34,-.5,.0)),V((.42,-.4,-.25)),V((.34,-.42,-.5))],.014,go,res=1)
    if f=='shock': [ell((s*.6,-.2,.25+.12*(s>0)),(.04,.03,.075),emi('swt','#8fe4ff',1.6)) for s in(-1,1)]
def detective(who,**k):
    p={**P0,**k}; side=1 if who==1 else -1
    m,d,ac=[('#d8323c','#8f1c30','#ffcf4a'),('#2f6fe0','#1c3f98','#7fe0ff')][who-1]; c=mat('dc',m,rough=.65,bump=.3,scale=9); dk=mat('dd',d,rough=.7); w=mat('shirt','#fff4e4',rough=.8); g=mat('ac',ac,metal=.3,rough=.4,emit=ac,es=.15); fur=mat('hd','#c07a42',rough=.85) if who==1 else mat('ow','#5a7fd0',rough=.85,col2='#48699f',scale=9)
    def all_():
        limb((0,0,-1.6),(0,0,-.32),[(0,.62),(.4,.6),(.8,.52),(1,.2)],c,sy=.72)
        # 斗篷領
        lathe([(.2,-.3),(.42,-.36),(.72,-.66),(.76,-.72),(.7,-.74)],dk,sy=.78); lathe([(.765,-.70),(.77,-.76),(.74,-.77)],g,sy=.78)
        for s in(-1,1): obj('lp',[(s*.05,-.42,-.34),(s*.33,-.36,-.36),(s*.38,-.5,-.62),(s*.04,-.62,-.86)],[(0,1,2,3)],w if who==1 else g,smooth=False,solid=.05)
        ell((0,-.56,-.52),(.075,.05,.075),emi('gem',ac,2.5)); [ell((0,-.62,-1.0-i*.2),(.045,.03,.045),g,seg=10) for i in range(3)]
        for key,s in(('arm',1),('off',-1)):
            q=V(p[key]); a=V((s*.52,-.06,-.62)); mid=(a+q)/2+V((s*.16,.0,-.14)); limb(a,mid,[(0,.19),(1,.17)],c); limb(mid,q,[(0,.17),(.7,.19),(.85,.2),(1,.12)],c); limb(mid.lerp(q,.8),mid.lerp(q,.93),[(0,.205),(1,.205)],g)
            u=(q-mid).normalized(); h=q+u*.1; ell(h,(.13,.12,.12),fur if who==1 else w)
            if key=='arm' and p['glass']==0: limb(h,h+u*.28,[(0,.05),(1,.035)],fur if who==1 else w); limb(h+V((0,0,.08)),h+V((0,0,.2)),[(0,.045),(1,.035)],fur if who==1 else w)
            if key=='arm' and p['glass']: lens(Tr(*(h+V((0,-.06,.3))))@RY(12*s))
        within(Tr(0,0,.12)@RZ(p['turn'])@RY(p['nod'])@Matrix.Scale(1.12,4),lambda:dhead(who,p))
    within(Tr(0,0,-1.6)@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@RY(p['lean'])@Tr(0,0,1.6)@RZ(24 if who==1 else -24)@Matrix.Diagonal((1 if who==1 else -1,1,1,1)),all_)
def mix(a,b,t): return {k:(tuple(x+(y-x)*t for x,y in zip(a.get(k,P0[k]),b.get(k,P0[k]))) if isinstance(P0[k],tuple) else a.get(k,P0[k])+(b.get(k,P0[k])-a.get(k,P0[k]))*t if isinstance(P0[k],(int,float)) and k!='glass' else (b if t>=.5 else a).get(k,P0[k])) for k in P0}
ID=dict(); TH=dict(arm=(.3,-.8,-.42),nod=5,turn=8,lean=2); UP=dict(arm=(.62,-.3,.25),lean=-7,nod=-6,glass=0,face='smirk',sq=1.04); PT=dict(arm=(1.05,-.62,-.42),lean=13,nod=4,turn=14,glass=0,jaw=1,face='calm',sq=.99)
HU=dict(arm=(.66,-.45,.0),off=(-.72,-.4,-.3),lean=-15,nod=-13,face='shock',jaw=1,sq=.95); LO=dict(arm=(.4,-.6,-1.1),off=(-.4,-.6,-1.1),lean=5,nod=15,face='blink',sq=.94); W1=dict(arm=(.62,-.3,.42),off=(-.45,-.62,-.85),lean=-4,nod=-7,jaw=1,face='smirk',sq=1.04); W2=dict(arm=(.58,-.4,.2),off=(-.45,-.62,-.85),lean=3,nod=5,jaw=.3,face='smirk',sq=.97)
ANIM=dict(idle=[ID,mix(ID,dict(sq=1.012),.5),dict(sq=1.018),mix(ID,dict(sq=1.012),.5)],blink=[dict(face='blink')],think=[mix(ID,TH,.5),TH,{**TH,'nod':7,'sq':1.01},{**TH,'nod':8,'sq':1.016},{**TH,'nod':7,'sq':1.01}],
 point=[mix(ID,UP,.5),UP,{**UP,'sq':1.06,'lean':-9},mix(UP,PT,.55),{**PT,'lean':17,'sq':.97},PT,{**PT,'lean':12}],hurt=[mix(ID,HU,.6),HU,{**HU,'lean':-18},mix(HU,LO,.35),mix(HU,LO,.75),LO],win=[mix(ID,W1,.6),W1,mix(W1,W2,.5),W2,mix(W1,W2,.5)])
# ---- 圖示 ----
def icon(n):
    def f():
        if n[:2]=='sp': within(Tr(0,0,-.12)@Matrix.Scale(.62 if n[2] in'13' else .72,4)@RZ(YAW),lambda:head(int(n[2]),0))
        elif n=='hat': within(Matrix.Scale(.72,4)@Tr(0,0,-.58),lambda:hat(0))
        elif n=='glass': within(Matrix.Scale(.78,4)@Tr(0,0,-.06),lambda:glasses(0))
        elif n=='scarf': within(Matrix.Scale(.72,4)@Tr(0,0,.6),scarf)
        elif n[:4]=='coat': within(Matrix.Scale(.5,4)@Tr(0,0,.82),lambda:torso(int(n[4])))
        elif n[:4]=='item': within(Matrix.Scale(.62 if n[4]=='0' else .8,4)@Tr(.46,0,.66 if n[4]=='0' else .82),lambda:item(int(n[4])))
        elif n=='place': b=mat('pl','#ffcf4a',rough=.5,emit='#ffb000',es=.2); d=mat('pl2','#5a6ab8',rough=.6); [block((-.24+.24*i,0,-.14+.28*j),(.19,.1,.22),b if (i,j)==(1,1) else d,bev=.03,jit=0,sub=1) for i in range(3) for j in range(2)]
    f()
SIZE={}
for c in range(3): SIZE[f'body{c}']=(68,40,0,-.86); SIZE[f'item{c}']=(68,72,0,-.52)
for s in range(4):
    SIZE[f'glass{s}']=(48,20,0,.05); SIZE[f'hat{s}']=(52,40,0,.55)
    for f in range(3):
        for e in 'abcd': SIZE[f'head{s}{f}{e}']=(60,68,0,.28)
SIZE['scarf']=(48,40,0,-.72)
IC=['sp0','sp1','sp2','sp3','hat','glass','scarf','coat0','coat1','coat2','item0','item1','item2','place']
for n in IC: SIZE['i-'+n]=(26,26,0,0)
for w in(1,2):
    for a,l in ANIM.items():
        for i in range(len(l)): SIZE[f'd{w}-{a}_{i:02d}']=(152,140,0,-.1)
def build(n):
    if n[0]=='d': w=int(n[1]); a,i=n[3:].split('_'); detective(w,**ANIM[a][int(i)])
    elif n[:2]=='i-': icon(n[2:])
    else: person(n)
if __name__=='__main__':
    out=sys.argv[1]; part,of=[int(x) for x in (sys.argv[2] if len(sys.argv)>2 else '0/1').split('/')]; flt=sys.argv[3].split(',') if len(sys.argv)>3 else ['']; os.makedirs(out,exist_ok=True)
    for i,n in enumerate([k for k in SIZE if any(k.startswith(f) for f in flt)]):
        if i%of==part: MATS.clear(); env.render(n,f'{out}/{n}.exr',SIZE[n],lambda:build(n),key=2.6)
