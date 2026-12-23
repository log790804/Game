"""python g03_tower.py <輸出資料夾> <名稱…>：高樓疊疊樂（game03）的樓層、機具與夜景。鏡頭不前傾，樓層才能無縫疊放"""
import sys; import env; from env import *
env.D=lambda _:0
SIZE=dict(**{k:(128,64,0,0) for k in ('a','b','c','d','e','f','gold','bonus','steel')},wide=(160,64,0,0),tall=(112,128,0,0),
 trolley0=(60,36,0,0),trolley1=(60,36,0,0),hook=(36,48,0,0),claw0=(208,128,0,0),claw1=(208,128,0,0),hammer0=(60,104,0,0),hammer1=(60,104,0,0),ball1=(52,52,0,0),ball2=(60,60,0,0),ball3=(76,76,0,0),
 hat0=(56,56,0,0),hat1=(56,56,0,0),yard=(520,260,0,-.25),mid=(1040,300,0,0),near=(1040,260,0,0))
def box(x0,x1,z0,z1,y0,y1,m,bev=.02): return block(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0),m,bev=bev,jit=0,sub=0)
def shell(w,h,wall,trim,dark='#1c1430',brick=None):
    """牆面、上下樑與兩側柱；外緣深色，疊起來才分得出每一層"""
    light('SUN',(-2,-9,3),'#fff0dc',1.5,.3,target=(0,0,0)); W,H=w/2,h/2; m=mat('wall',wall,rough=.85,bump=.25,scale=5); t=mat('trim',trim,rough=.6); d=mat('edge',dark,rough=.9)
    box(-W-.2,W+.2,-H-.2,H+.2,.35,.6,d); box(-W+.05,W-.05,-H+.05,H-.05,0,.4,m)
    if brick:
        b=mat('brick',brick,rough=.9); z=-H+.2; r=0
        while z<H-.15:
            x=-W+.12+(r%2)*.16
            while x<W-.3:
                if R.random()<.55: box(x,x+.27,z,z+.1,-.03,.05,b,bev=.01)
                x+=.33
            z+=.15; r+=1
    box(-W+.05,W-.05,H-.17,H-.05,-.16,.2,t); box(-W+.05,W-.05,-H+.05,-H+.15,-.16,.2,t)
    for s in (-1,1): box(s*(W-.13)-.08,s*(W-.13)+.08,-H+.05,H-.05,-.1,.2,t)
def glow(n='win',c='#ffd98a',s=1.05): return emi(n,c,s)
def window(x,z,w,h,frame,pane=None,cross=True,sill=True,y=-.02):
    f=mat('fr'+frame,frame,rough=.5); W,H=w/2,h/2; box(x-W-.06,x+W+.06,z-H-.06,z+H+.06,y-.05,.1,f,bev=.015); box(x-W,x+W,z-H,z+H,y-.07,y-.02,pane or glow(),bev=.005)
    if cross: box(x-.025,x+.025,z-H,z+H,y-.1,y-.05,f,bev=.005); box(x-W,x+W,z+H*.2-.025,z+H*.2+.025,y-.1,y-.05,f,bev=.005)
    if sill: box(x-W-.1,x+W+.1,z-H-.12,z-H-.05,y-.2,.1,f,bev=.015)
def awning(x0,x1,z,h,c1,c2,out=.42):
    n=max(4,round((x1-x0)/.2)); k=(x1-x0)/n
    for i in range(n):
        m=mat('aw'+(c1 if i%2 else c2),c1 if i%2 else c2,rough=.75); a=x0+i*k; b=a+k
        obj('aw',[(a,-.05,z),(b,-.05,z),(b,-out,z-h*.7),(a,-out,z-h*.7),(b,-out,z-h),((a+b)/2,-out,z-h-.05),(a,-out,z-h)],[(0,3,2,1),(3,6,5,4,2)],m,smooth=False,solid=.02)
def sign(x,z,w,h,back,face,s=1.2):
    box(x-w/2,x+w/2,z-h/2,z+h/2,-.3,-.05,mat('sg'+back,back,rough=.5)); return emi('sf'+face,face,s)
def plant(x,z,k=1,flower=None):
    box(x-.13*k,x+.13*k,z,z+.14*k,-.34,-.12,mat('pot','#c8643a',rough=.7),bev=.02); g=[mat('lf%d'%i,c,rough=.6) for i,c in enumerate(('#3f9a4a','#7fcf52','#256a48'))]
    for i in range(9): ball((x+R.uniform(-.15,.15)*k,-.26+R.uniform(-.08,.05),z+(.2+R.uniform(0,.16))*k),(.075*k,.06*k,.07*k),g[i%3],seg=8)
    if flower:
        for i in range(5): ball((x+R.uniform(-.15,.15)*k,-.36,z+(.2+R.uniform(0,.18))*k),.04*k,emi('fw'+flower,flower,.9),seg=8)
def door(x,w,h,c,H=.8):
    m=mat('dr'+c,c,rough=.5); z=-H+.15; box(x-w/2-.05,x+w/2+.05,z,z+h+.05,-.08,.1,mat('dfr','#3a2540')); box(x-w/2,x+w/2,z,z+h,-.12,.0,m); box(x-w/2+.08,x+w/2-.08,z+h*.45,z+h-.08,-.14,-.1,glow()); ball((x+w/2-.08,-.16,z+h*.35),.03,mat('gold','#f0b848',metal=.8,rough=.3),seg=8)
def lamp(x,z): ball((x,-.3,z),.075,emi('lamp','#fff0b8',2.4),seg=10); box(x-.03,x+.03,z+.05,z+.13,-.32,-.02,mat('ir','#4a4668',metal=.6)); light('POINT',(x,-.45,z-.05),'#ffb060',9,.1)
def fa():  # 麵包店
    shell(3.2,1.6,'#f0c08a','#a8543a',brick='#dca070'); window(-.45,-.12,1.45,.62,'#7a3a2a',cross=False); door(1.0,.5,.95,'#b8483a')
    b=mat('bread','#d8843a',rough=.6); b2=mat('bread2','#f0b060',rough=.6)
    for i in range(6): ball((-1.05+i*.24,-.14,-.33),(.11,.05,.075),(b,b2)[i%2],seg=12)
    for i in range(4): limb((-.95+i*.32,-.14,-.08),(-.8+i*.32,-.14,.08),[(0,.03),(.5,.05),(1,.03)],(b2,b)[i%2])
    box(-1.17,.27,-.16,-.12,-.13,-.05,mat('sh','#8a4a30')); awning(-1.35,1.35,.55,.32,'#f04a4a','#fff0dc'); lamp(-1.36,-.05)
def fb():  # 花店
    shell(3.2,1.6,'#6fcfae','#2a7a6a'); window(-.85,.0,.75,.6,'#f4f0e0'); window(.75,.0,.75,.6,'#f4f0e0'); door(-.05,.5,.95,'#e86a90'); awning(-.45,.36,.58,.24,'#ff8ab0','#fff4f0',.36)
    for x,c in ((-1.15,'#ff5a8a'),(-.8,'#ffd84a'),(-.5,'#ff8a4a'),(.45,'#c88aff'),(.8,'#ff5a8a'),(1.15,'#ffd84a')): plant(x,-.6,1,c)
    g=mat('lf0','#3f9a4a')
    for i in range(26): x=R.uniform(-1.4,1.4); ball((x,-.2,.6-R.uniform(0,.13)-(.2 if abs(x)>1.25 else 0)),(.08,.06,.06),(g,mat('lf1','#7fcf52'))[i%2],seg=8)
def fc():  # 書店
    shell(3.2,1.6,'#3a56a8','#e0a84a',brick='#4a6ac0'); window(-.5,-.08,1.5,.78,'#22305e',cross=False); door(1.0,.5,.95,'#8a4a2a')
    cs=['#e8504a','#4ab8c8','#f0b83a','#7a5ac8','#58b868','#f08a5a']
    for z in (-.42,-.02):
        x=-1.2; box(-1.25,.25,z-.05,z,-.2,-.05,mat('shelf','#6a3a28'))
        while x<.16: w=R.choice((.055,.08,.1)); h=R.uniform(.2,.3); box(x,x+w,z,z+h,-.17,-.09,mat('bk%d'%(k:=R.randrange(6)),cs[k],rough=.6),bev=.006); x+=w+.012+(.12 if R.random()<.14 else 0)
    f=sign(-.5,.51,1.2,.2,'#e0a84a','#fff0b8'); [box(-.95+i*.3,-.8+i*.3,.47,.55,-.33,-.28,f,bev=.005) for i in range(4)]; lamp(1.0,.4)
def fd():  # 公寓
    shell(3.2,1.6,'#d8705a','#f0dcc0',brick='#b8503f'); cu=mat('cur','#f0f4ff',rough=.8); cb=mat('cur2','#6ab8f0',rough=.8)
    for i,x in enumerate((-.98,0,.98)):
        window(x,.08,.56,.74,'#f4e8d4',glow() if i!=1 else emi('wn2','#8ad8ff',.8))
        for s in (-1,1): box(x+s*.21-.06,x+s*.21+.06,-.25,.42,-.12,-.08,(cu,cb,cu)[i],bev=.01)
    ir=mat('rail','#2c2848',metal=.5,rough=.4)
    for x in (-.98,.98):
        box(x-.44,x+.44,-.24,-.2,-.42,-.36,ir,bev=.005); box(x-.46,x+.46,-.62,-.54,-.46,.0,mat('trim','#f0dcc0'))
        for i in range(8): box(x-.42+i*.114,x-.38+i*.114,-.55,-.22,-.41,-.37,ir,bev=.004)
    plant(-1.2,-.54,.8,'#ff5a8a'); plant(.8,-.54,.8,'#ffd84a'); box(-.25,.25,-.6,-.32,-.35,-.05,mat('ac','#dfe6f4',rough=.4)); lathe([(.1,0),(.1,.03)],mat('acf','#5a6488'),Matrix.Translation((.1,-.36,-.46))@Matrix.Rotation(math.pi/2,4,'X'))
def arch(x,z,w,h,frame,pane):
    f=mat('fr'+frame,frame,rough=.5)
    def poly(r,y,m,b): obj('ar',[(x+math.cos(t)*r,y,z+h/2-r+math.sin(t)*r) for t in np.linspace(0,math.pi,13)]+[(x-r,y,z-h/2-b),(x+r,y,z-h/2-b)],[tuple(range(15))],m,smooth=False,solid=.05)
    poly(w/2+.07,-.03,f,.07); poly(w/2,-.09,pane,0); box(x-.022,x+.022,z-h/2,z+h/2,-.15,-.1,f,bev=.004); box(x-w/2,x+w/2,z-.02,z+.02,-.15,-.1,f,bev=.004)
def fe():  # 咖啡廳
    shell(3.2,1.6,'#f0b04a','#8a5038'); [arch(x,-.02,.56,.9,'#6a3a2c',glow('cw','#fff0b0',1.05)) for x in (-1.0,-.3)]; door(.42,.48,.95,'#2a8a80'); f=sign(1.05,.12,.6,.62,'#4a2a30','#fff4e0')
    lathe([(.13,0),(.17,.2)],f,Matrix.Translation((1.02,-.33,-.03)),n=16); tube([V((1.17,-.34,.13)),V((1.28,-.34,.1)),V((1.26,-.34,.02)),V((1.14,-.34,.02))],.025,f,res=1); [tube([V((x,-.34,.23)),V((x+.03,-.34,.28)),V((x-.02,-.34,.33)),V((x+.01,-.34,.38))],.016,f,res=1) for x in (.97,1.08)]
    awning(-1.35,.75,.63,.2,'#2a9a8c','#fff0dc',.36); w=mat('wood','#8a4a2a'); [(box(x-.2,x+.2,-.42,-.37,-.5,-.25,w,bev=.01),box(x-.025,x+.025,-.65,-.4,-.4,-.35,w,bev=.004)) for x in (-1.0,-.3)]; plant(1.05,-.65,.9)
def ff():  # 玩具店
    shell(3.2,1.6,'#9a62e0','#ffd84a'); window(-.42,-.1,1.6,.7,'#fff0f8',emi('pw','#ffc8f0',.9),cross=False); door(1.05,.5,.95,'#38b8e8')
    cs=['#ff5050','#3aa0f0','#ffc83a','#4ac868']; [box(-1.1+i*.2,-.93+i*.2,-.43+j*.17,-.27+j*.17,-.22,-.08,mat('ty%d'%((i+j)%4),cs[(i+j)%4],rough=.35),bev=.015) for i in range(3) for j in range(3-i)]
    b=mat('bear','#b8703a',rough=.8); ball((0,-.16,-.3),(.13,.08,.14),b,seg=16); ball((0,-.18,-.1),(.11,.08,.1),b,seg=16); [ball((s*.09,-.18,-.01),.04,b,seg=8) for s in (-1,1)]
    [ball((-.42+R.uniform(-.1,.1)+i*.17,-.16,.12),(.07,.05,.085),emi('bl%d'%i,c,.8),seg=12) for i,c in enumerate(cs)]; awning(-1.35,1.35,.63,.2,'#ff6ab0','#fff0a0',.34)
    st=emi('star','#fff0a0',2); q=[(math.cos(math.pi/2+i*math.pi/5)*(.15 if i%2==0 else .065)+1.05,-.4,math.sin(math.pi/2+i*math.pi/5)*(.15 if i%2==0 else .065)+.5) for i in range(10)]; obj('st',q,[tuple(range(10))],st,smooth=False)
def fgold():
    m='#f8b830'; shell(3.2,1.6,m,'#ffd860',dark='#5a2a14'); MATS['wall'].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.35; g=emi('gem','#ff4a7a',1.4)
    for x in (-1.0,0,1.0): arch(x,0,.58,.88,'#a85a1a',emi('gw','#fff0a8',1))
    for x in (-.5,.5): M=Matrix.Translation((x,-.18,.05)); k=.15; obj('g',[M@V(v) for v in ((-k,0,0),(0,0,-k*1.5),(k,0,0),(0,0,k*1.5),(0,-.12,0))],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],g,smooth=False)
def fbonus():
    shell(3.2,1.6,'#34508a','#e8f4ff'); [window(x,.02,.82,.94,'#e8f4ff',emi('gh','#9af0d0',.7),sill=False) for x in (-.98,0,.98)]
    for x,c in zip(np.linspace(-1.25,1.25,8),['#ff6aa0','#ffd84a','#ff8a4a','#c88aff']*2): plant(x,-.66,1.15,c)
    for x in np.linspace(-1.2,1.2,7):
        for i in range(5): ball((x+R.uniform(-.05,.05),-.25,.6-i*.09*R.uniform(.6,1.2)),(.06,.05,.055),mat('lf%d'%(i%2),('#3f9a4a','#7fcf52')[i%2]),seg=8)
def fsteel():  # 鋼骨樓層：交叉鋼樑與盾徽，可以擋一次鐵球
    shell(3.2,1.6,'#33406a','#aebcd8',dark='#0e1024'); st=mat('stl','#c4d0e8',metal=.55,rough=.35); s2=mat('stl2','#6f80a8',metal=.5,rough=.4); hz=mat('hz','#ffbe2a',rough=.5); bk=mat('hk','#241c38',rough=.6)
    for c in (-.95,.95):
        for q in (-1,1): limb((c-.42,-.12-.03*q,-.52*q),(c+.42,-.12-.03*q,.52*q),[(0,.085),(1,.085)],(s2,st)[q>0],n=4,smooth=False)
        ball((c,-.2,0),.12,hz,seg=12); [ball((c+a*.42,-.18,b*.52),.06,st,seg=10) for a in (-1,1) for b in (-1,1)]
    for i in range(20): box(-1.5+i*.15,-1.35+i*.15,-.74,-.62,-.24,-.1,(hz,bk)[i%2],bev=.005); box(-1.5+i*.15,-1.35+i*.15,.62,.74,-.24,-.1,(st,s2)[i%2],bev=.005)
    q=[(-.4,.46),(0,.56),(.4,.46),(.38,-.02),(.22,-.34),(0,-.54),(-.22,-.34),(-.38,-.02)]; obj('sd',[(x*1.14,-.16,z*1.12) for x,z in q],[tuple(range(8))],st,smooth=False,solid=.08); obj('sd2',[(x*.94,-.24,z*.93) for x,z in q],[tuple(range(8))],emi('shd','#38b8ff',.95),smooth=False,solid=.04); obj('sd3',[(x*.94,-.28,z*.93) for x,z in q[1:5]]+[(0,-.28,-.5)],[(0,1,2,3,4)],emi('shd2','#8ae4ff',1),smooth=False)
def fwide():  # 超市
    shell(4.0,1.6,'#e8eef8','#38a0c8'); [window(x,-.14,.86,.62,'#3a5a8a',emi('sw','#d8ffff',.95),cross=False) for x in (-1.45,1.45)]; box(-.75,.75,-.65,.22,-.1,.1,mat('fd','#2a4a78')); [box(x,x+.62,-.63,.18,-.14,-.08,emi('sw','#d8ffff',.95)) for x in (-.68,.06)]
    cs=['#ff5a4a','#ffc83a','#58c868','#ff8a3a','#c86ae0']; [ball((sx*1.45-.33+i*.165,-.2,z),(.07,.05,.07),mat('fr%d'%((i+j)%5),cs[(i+j)%5],rough=.4),seg=10) for sx in (-1,1) for i in range(5) for j,z in enumerate((-.37,-.2))]
    f=sign(0,.46,3.4,.32,'#e84a5a','#fff8e0',1.4); [box(x,x+w,.38,.54,-.34,-.28,f,bev=.01) for x,w in ((-1.45,.3),(-1.05,.12),(-.83,.3),(-.42,.2),(-.12,.34),(.32,.14),(.56,.3),(.96,.18),(1.24,.26))]
def ftall():  # 玻璃帷幕
    shell(2.8,3.2,'#1e4a78','#b8d8f0'); ps=[emi('g0','#ffe0a0',1),emi('g1','#7ad8ff',.75),mat('g2','#2a7ab8',rough=.15,coat=1),mat('g3','#3a9ad0',rough=.15,coat=1),emi('g4','#a8f0ff',.7)]
    for i in range(4):
        for j in range(5): x=-.93+i*.62; z=-1.2+j*.6; box(x-.27,x+.27,z-.25,z+.25,-.08,.05,ps[R.choice((0,0,1,2,2,3,3,4))],bev=.01)
    t=mat('trim','#b8d8f0'); [box(-.62*k-.03,-.62*k+.03,-1.45,1.45,-.17,.05,t,bev=.01) for k in (-1,0,1)]; box(-1.25,1.25,-.06,.06,-.24,.05,mat('mid','#ff9a4a')); box(-.3,.3,-1.5,-.95,-.2,.05,mat('fr2','#24405e')); box(-.24,.24,-1.46,-1.0,-.23,-.15,glow())
TE=[('#ff4a4a','#8a1c3a'),('#3a9cff','#1c3a90')]
def team(i): return mat('tm',TE[i][0],metal=.25,rough=.35,coat=.6),mat('td',TE[i][1],rough=.5),mat('st','#c8c4e0',metal=.8,rough=.3),mat('go','#ffc040',metal=.6,rough=.35),mat('dk','#38325a',metal=.5,rough=.5)
def trolley(i):
    t,d,s,g,k=team(i); box(-.62,.62,-.28,.2,-.3,.3,t,bev=.07); box(-.64,.64,-.12,.0,-.33,.3,d); box(-.2,.2,-.2,.12,-.36,-.2,emi('win','#ffe9a0',1.6)); [lathe([(.13,0),(.13,.12)],s,Matrix.Translation((x,-.3,.26))@Matrix.Rotation(math.pi/2,4,'X')) for x in (-.4,.4)]; box(-.12,.12,-.4,-.2,-.15,.15,k)
def hook():
    t,d,s,g,k=team(0); box(-.05,.05,.3,.58,-.05,.05,s); box(-.24,.24,.02,.34,-.2,.2,g,bev=.05); [box(x-.03,x+.03,.05,.31,-.23,-.18,k,bev=.005) for x in (-.12,.02,.16)]; box(-.36,.36,-.14,-.02,-.1,.1,k); [box(x-.05,x+.05,-.52,-.05,-.1,.1,s) for x in (-.31,.31)]; box(-.06,.06,-.05,.05,-.12,.1,k)
def claw(i):
    t,d,s,g,k=team(i); box(-.5,.5,.85,1.5,-.4,.4,t,bev=.1); box(-.36,.36,1.0,1.36,-.46,-.3,k); [box(-.3+j*.22,-.16+j*.22,1.06,1.3,-.5,-.4,emi('ey','#ffe27a',2.2)) for j in range(3)]; box(-2.3,2.3,.42,.86,-.3,.3,d,bev=.08); box(-2.2,2.2,.56,.74,-.36,-.2,t,bev=.03)
    for x in np.linspace(-1.5,1.5,6): ball((x,-.34,.64),.07,g,seg=10)
    for q in (-1,1): lathe([(.26,-.1),(.26,.1)],g,Matrix.Translation((q*2.12,-.32,.6))@Matrix.Rotation(math.pi/2,4,'X')); limb((q*2.18,0,.55),(q*2.3,0,-.6),[(0,.2),(.5,.24),(1,.18)],t); ball((q*2.3,-.02,-.65),.24,g,seg=16); limb((q*2.3,0,-.7),(q*1.85,0,-1.45),[(0,.2),(.6,.16),(1,.03)],s)
def hammer(i):
    t,d,s,g,k=team(i); w=mat('hw','#a8643a',rough=.6); limb((0,0,-1.25),(0,0,.6),[(0,.09),(.1,.08),(1,.07)],w); limb((0,0,-1.2),(0,0,-.75),[(0,.1),(1,.1)],k); limb((-.5,0,.78),(.5,0,.78),[(0,.36),(.0,.36),(1,.36)],t); [limb((q*.5,0,.78),(q*.7,0,.78),[(0,.4),(.8,.4),(1,.34)],s) for q in (-1,1)]; [limb((q*.3-.04,0,.78),(q*.3+.04,0,.78),[(0,.4),(1,.4)],g) for q in (-1,1)]; ball((0,-.36,.78),.13,emi('ey','#ffe27a',2),seg=12)
def iron(p):
    m=mat('ib',('#c4c0dc','#c8602e','#d82a3a')[p-1],metal=.55,rough=.35); r=.5+.08*p; ball((0,0,0),r,m); q=mat('ibd',('#6a6890','#5a2030','#4a1030')[p-1],metal=.4,rough=.5); bpy.ops.mesh.primitive_torus_add(rotation=(math.pi/2,.5,0),major_radius=r*.99,minor_radius=.06); bpy.context.object.data.materials.append(q)
    if p>1:
        for _ in range(4+p*2): a=R.random()*6.28; b=R.uniform(.1,.42); c=V((math.cos(a)*b,-(r*r-b*b)**.5,math.sin(a)*b)); tube([c,c+V((R.uniform(-.14,.14),-.01,R.uniform(-.14,.14)))],.03,emi('lv','#ffb040',3.5),res=1)
    if p>2:
        for i in range(8): a=i*math.tau/8; v=V((math.cos(a),0,math.sin(a))); limb(v*r*.9,v*(r+.22),[(0,.13),(1,.01)],mat('sp','#e8e0f8',metal=.7,rough=.3))
def hat(i):  # 頭像：兩隊的工地安全帽
    t,d,s,g,k=team(i); ball((0,0,-.12),(.5,.46,.6),t,seg=32,cut=lambda c:c.z<0); lathe([(.52,-.2),(.62,-.17),(.62,-.1),(.5,-.05)],d); limb((0,-.3,.36),(0,-.52,-.08),[(0,.09),(1,.11)],g); ball((0,-.52,.1),.13,emi('ey','#fff0a0',2.4),seg=14); [limb((q*.27,-.22,.32),(q*.33,-.44,-.08),[(0,.03),(1,.05)],d) for q in (-1,1)]; ball((0,.0,-.32),(.36,.32,.2),mat('sk','#ffd0a0',rough=.7),seg=20); [ball((q*.13,-.32,-.29),(.045,.03,.07),mat('eye','#1a1030'),seg=8) for q in (-1,1)]
def haze(n,c,lo,z0,z1):
    from arena import fog
    return fog(n,c,lo,z0,z1)
def quadz(x0,x1,z0,z1,y,m): return obj('q',[(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)],[(0,1,2,3)],m,smooth=False)
def skyline(rows,base,H,seed):
    """平面剪影分層：每棟有亮面、暗面、屋頂線與成排窗戶"""
    import random; r=random.Random(seed); win=[emi('w0','#f0b878',.8),emi('w1','#e88aa0',.6),emi('w2','#7ab8e8',.6)]
    for k,(c,side,low,top,wmin,wmax,y) in enumerate(rows):
        m=haze(f'm{k}',c,low,base,base+top*.7); m2=haze(f's{k}',side,low,base,base+top*.7); edge=haze(f'e{k}','#8a78c8' if k==0 else '#6a5ab0',low,base,base+top*.6); dark=haze(f'd{k}',side,low,base,base+top*.5); x=-13.4
        while x<13.4:
            w=r.uniform(wmin,wmax); h=top*r.uniform(.45,1); z=base+h; quadz(x,x+w,base-1,z,y,m); quadz(x+w*.7,x+w,base-1,z,y-.1,m2); quadz(x,x+.055,base-1,z,y-.12,edge); quadz(x+w*.7,x+w*.7+.03,base-1,z,y-.12,dark); quadz(x-.04,x+w+.04,z-.14,z-.05,y-.14,m2); quadz(x-.04,x+w+.04,z-.05,z+.02,y-.15,edge); t=r.random()
            if r.random()<.3: a=x+w*r.uniform(.1,.6); quadz(a,a+.05,z,z+r.uniform(.2,.5),y,m2); quadz(a+.12,a+.17,z,z+.28,y,m2); quadz(a-.02,a+.19,z+.24,z+.3,y-.05,edge)
            if t<.25: quadz(x+w*.2,x+w*.65,z,z+.35,y,m); quadz(x+w*.2,x+w*.65,z+.3,z+.35,y-.1,edge)
            elif t<.45: quadz(x+w*.45,x+w*.45+.05,z,z+.95,y,m2); quadz(x+w*.45-.03,x+w*.45+.08,z+.9,z+1.0,y-.1,emi('rd','#ff5a6a',1.2))
            elif t<.6: obj('rf',[(x,y,z),(x+w,y,z),(x+w*.5,y,z+w*.35)],[(0,1,2)],m2,smooth=False)
            elif t<.75 and k>0:
                a=x+w*.5; [quadz(a+q-.025,a+q+.025,z,z+.4,y,m2) for q in (-.22,.2)]; quadz(a-.32,a+.32,z+.38,z+.95,y,m2); quadz(a-.32,a-.1,z+.38,z+.95,y-.1,m); obj('rf',[(a-.38,y-.12,z+.95),(a+.38,y-.12,z+.95),(a,y-.12,z+1.2)],[(0,1,2)],edge,smooth=False)
            elif t<.88 and w>1.2:   # 屋頂看板
                a=x+w*.18; b=x+w*.82; q=emi('bb%d'%r.randrange(3),['#e8609a','#58b8e0','#f0a050'][r.randrange(3)],.55); [quadz(a+(b-a)*u-.03,a+(b-a)*u+.03,z,z+.3,y,m2) for u in (.15,.5,.85)]; quadz(a-.05,b+.05,z+.25,z+.95,y-.05,m2); quadz(a,b,z+.3,z+.9,y-.1,q); quadz(a+.1,a+(b-a)*.45,z+.42,z+.78,y-.15,m2); [quadz(a+(b-a)*.55,b-.1,z+h_,z+h_+.08,y-.15,m2) for h_ in (.45,.65)]
            gx,gz=(.2,.27) if k==0 else (.3,.4); s=.075 if k==0 else .13; zz=z-.35
            while zz>base:
                xx=x+.14
                while xx<x+w-.18:
                    q=r.random(); 
                    if q<.17: quadz(xx,xx+s,zz,zz+s*1.35,y-.2,win[0 if q<.1 else 1 if q<.14 else 2])
                    elif q<.6: quadz(xx,xx+s,zz,zz+s*1.35,y-.2,dark)
                    xx+=gx
                zz-=gz
            x+=w+r.choice((0,0,.08))
def yard():  # 工地街道：路緣、圍籬、街燈與下方擋土牆
    c=mat('conc','#7a6aa0',rough=.8,bump=.3,scale=4); b1=mat('b1','#5a4680',rough=.9,bump=.3); b2=mat('b2','#6a5090',rough=.9,bump=.3); b3=mat('b3','#4a3a70',rough=.9); ir=mat('ir','#4a4668',metal=.6,rough=.4)
    box(-6.6,6.6,-.16,.0,-.7,1.2,c,bev=.03); x=-6.6
    while x<6.6: box(x,x+.92,-.34,-.17,-.62,.2,mat('curb','#a898c8',rough=.7),bev=.02); x+=.95
    z=-.5; r=0
    while z>-3.7:
        x=-6.7-(r%2)*.3
        while x<6.7: box(x,x+.57,z-.22,z,-.3+R.uniform(-.03,.03),.2,R.choice((b1,b1,b2,b3)),bev=.02); x+=.6
        z-=.25; r+=1
    ye=mat('ye','#ffc030',rough=.5); bk=mat('bk','#2a2040',rough=.6); rd=mat('rd','#f05040',rough=.5); wh=mat('wh','#f4ecff',rough=.5)
    for q in (-1,1):
        for i in range(6):   # 圍籬
            x=q*(3.15+i*.52); box(x-.23,x+.23,.12,.74,.5,.58,(rd,wh)[i%2],bev=.02); box(x-.03,x+.03,-.02,.86,.45,.52,ir,bev=.005)
        x=q*5.75; limb((x,.1,0),(x,.1,2.5),[(0,.12),(.06,.06),(1,.045)],ir); tube([V((x,.1,2.45)),V((x-q*.2,.0,2.68)),V((x-q*.55,-.1,2.66))],.04,ir,res=2); limb((x-q*.6,-.1,2.52),(x-q*.6,-.1,2.66),[(0,.2),(1,.07)],ir); ball((x-q*.6,-.12,2.5),(.13,.13,.08),emi('lampb','#fff0b8',3),seg=12); light('POINT',(x-q*.6,-1.0,2.1),'#ffb060',90,.2)
        x=q*4.1; box(x-.2,x+.2,-1.45,-1.3,-.7,-.3,ir); ball((x,-.62,-1.5),(.12,.1,.09),emi('lampb','#fff0b8',3),seg=12); light('POINT',(x,-1.1,-1.75),'#ff9a50',70,.15)
        for x_,k in ((3.2,.9),(3.6,.7)): x=q*x_; limb((x,-.35,0),(x,-.35,.5*k),[(0,.17*k),(1,.03)],mat('cone','#ff7a2a',rough=.5)); limb((x,-.35,.18*k),(x,-.35,.3*k),[(0,.125*k),(1,.09*k)],wh)
    box(4.35,5.15,.0,.42,-.45,.1,mat('crate','#a86a3a',rough=.8,bump=.3),bev=.03); box(4.5,5.0,.42,.8,-.4,.05,mat('crate','#a86a3a'),bev=.03); [lathe([(.17,-.4),(.17,.4)],mat('pipe','#58a8c8',metal=.3,rough=.4),Matrix.Translation((-4.7+i*.36-(.18 if j else 0)*-1,-.3,.18+j*.3))@Matrix.Rotation(math.pi/2,4,'X')) for j in range(2) for i in range(3-j)]
    tube([V((-6.6,-.42,-2.5)),V((-2.4,-.42,-2.5))],.09,mat('pipe','#58a8c8'),res=3); tube([V((-2.4,-.42,-2.5)),V((-2.4,-.42,-3.8))],.09,mat('pipe','#58a8c8'),res=3)
    [box(-1.9+i*.32,-1.6+i*.32,-1.25,-.95,-.42,-.3,(ye,bk)[i%2],bev=.01) for i in range(12)]
def mid(): skyline([('#453c7c','#3a326c','#b0609c',6.4,.9,1.9,20),('#332c62','#292350','#84488e',4.4,1.0,2.1,12)],-3.75,7.5,5)
def near(): skyline([('#2a2456','#211b46','#5c3a7c',4.6,1.7,3.0,20),('#1e1940','#171332','#3c2860',2.9,2.0,3.6,12)],-3.25,6.5,11)
B=dict(a=fa,b=fb,c=fc,d=fd,e=fe,f=ff,gold=fgold,bonus=fbonus,steel=fsteel,wide=fwide,tall=ftall,hook=hook,yard=yard,mid=mid,near=near,**{f'{n}{i}':(lambda f=f,i=i:f(i)) for n,f in (('trolley',trolley),('claw',claw),('hammer',hammer),('hat',hat)) for i in (0,1)},**{f'ball{p}':(lambda p=p:iron(p)) for p in (1,2,3)})
if __name__=='__main__':
    for n in sys.argv[2:]: R.seed(4); MATS.clear(); render(n,f'{sys.argv[1]}/{n}.exr',SIZE[n],B[n],key=1.6)
