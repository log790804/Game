"""python g08_orchard.py <out dir> [名稱,名稱…]：接水果（game08）的月下果園、果汁攤與水果。40 像素 = 1 公尺（遊戲座標 64 = 1 公尺）"""
import sys,os; from env import *
from arena import fog
from brawl_rig import spike
S=math.sin; C=math.cos; TAU=math.tau; Tr=lambda x,y,z:Matrix.Translation((x,y,z)); RY=lambda a:Matrix.Rotation(D(a),4,'Y')
def within(M,fn):
    c=bpy.context.scene.collection.objects; n=len(c); fn()
    for o in list(c)[n:]: o.matrix_world=M@o.matrix_world
def wood(): return mat('wood','#6a4458',rough=.8,bump=.7,scale=5,col2='#8a5a5c',edge='#d09a84')
def wood2(): return mat('wood2','#40304f',rough=.9,bump=.7,scale=4,col2='#54405e')
def gold(): return mat('gold','#f0a838',metal=.8,rough=.35)
def leafm(k): return mat(f'lf{k}',['#28586a','#34806a','#4c9c5a','#7cc052'][k],rough=.7,sss=.05)
def leaves(c,s,n,pal=(0,1,2),l=.2,up=.2):
    """一團葉子：沿橢球表面撒葉片，剪影才會有樹葉的鋸齒"""
    for k in pal:
        vs=[];fs=[]
        for _ in range(n//len(pal)):
            d=V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(); q=R.uniform(.72,1.05); p=V((c[0]+d.x*s[0]*q,c[1]+d.y*s[1]*q,c[2]+d.z*s[2]*q))
            if (k==pal[-1] and d.z<up) or (k==pal[0] and d.z>.5): continue
            t=(d+V((R.uniform(-.7,.7),R.uniform(-.7,.7),R.uniform(-.9,.1)))).normalized(); w=t.cross(V((R.uniform(-1,1),-1,R.uniform(-1,1)))).normalized()*l*.42; ll=l*R.uniform(.8,1.5); i=len(vs)
            vs+=[p,p+t*ll*.5+w,p+t*ll,p+t*ll*.5-w]; fs.append((i,i+1,i+2,i+3))
        if vs: obj('lv',vs,fs,leafm(k),smooth=False)
def lamp(x,y,z,k=1,e=40):
    lathe([(.05,.2),(.16,.15),(.17,.12),(.13,.1),(.13,-.1),(.16,-.12),(.1,-.17)],mat('iron','#4a4060',metal=.5,rough=.5),Tr(x,y,z)@Matrix.Scale(k,4),n=12); ball((x,y-.05*k,z),(.135*k,.135*k,.11*k),emi('lamp','#ffb45a',2.6)); light('POINT',(x,y-.5,z),'#ff9a4a',e,.15)
def crate(x,y,z,w,h,rot=0,fr=None):
    a=wood(); within(Tr(x,y,z)@Matrix.Rotation(rot,4,'Z'),lambda:[block((0,0,h*.5),(w*.92,w*.8,h*.9),wood2(),jit=.01),*[block((0,-w*.42,h*(.17+.33*i)),(w,.07,h*.26),a,bev=.02,jit=.012) for i in range(3)],*[block((s*w*.45,-w*.46,h*.5),(.1,.08,h),a,bev=.02,jit=.01) for s in(-1,1)]])
    if fr: 
        for i in range(9): ball((x+(i%5-2)*w*.19,y-.12+.2*(i//5),z+h+.03+.07*(i//5)),w*.13,mat('fr'+fr,fr,rough=.35,coat=.4))
# ---- 遠景 ----
TILT=math.tan(D(9))
def level(fn):
    """鏡頭前傾 9 度，越遠的東西畫面上越高，依深度扣回來"""
    fn(); bpy.context.view_layer.update()
    for o in bpy.context.scene.collection.objects:
        if o.type in('MESH','CURVE'): p=o.data.vertices[0].co if o.type=='MESH' else o.data.splines[0].points[0].co.to_3d(); o.location.z-=(o.matrix_world@p).y*TILT
def haze(n,top,bot,z0,z1,y): return fog(n,top,bot,z0-y*TILT,z1-y*TILT)
def plane(m,y,z0=-4,z1=14): obj('pl',[(-13,y,z0),(13,y,z0),(13,y,z1),(-13,y,z1)],[(0,1,2,3)],m,smooth=False)
def ridge(m,y,f,z0=-4,n=160):
    vs=[]; 
    for i in range(n): x=-13+26*i/(n-1); vs+=[(x,y,z0),(x,y,f(x))]
    obj('rg',vs,[(i*2,i*2+2,i*2+3,i*2+1) for i in range(n-1)],m,smooth=False)
def sky():
    m=bpy.data.materials.new('sk'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=6; mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.16,1,.75); L.new(g.outputs['Position'],mp.inputs[0]); L.new(mp.outputs[0],n.inputs[0])
    a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; L.new(n.outputs[0],a.inputs[0]); a.inputs[1].default_value=4.4; L.new(s.outputs[2],a.inputs[2]); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=3-60*TILT; r.inputs[2].default_value=11.5-60*TILT; L.new(a.outputs[0],r.inputs[0])
    c=N.new('ShaderNodeValToRGB'); E=c.color_ramp.elements; E[0].position=0; E[0].color=hexc('#c878a4'); E[1].position=1; E[1].color=hexc('#14164a')
    for p,h in ((.18,'#b06aa6'),(.36,'#74509c'),(.6,'#3c3480')): x=E.new(p); x.color=hexc(h)
    L.new(r.outputs[0],c.inputs[0]); e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0]); plane(m,60)
    for q,(rr,h) in enumerate(((2.0,'#8a62aa'),(1.62,'#a074b0'),(1.42,'#cda6c8'))): obj('mo',[(.7+C(t)*rr,58-q,5.3+S(t)*rr) for t in np.linspace(0,TAU,60)[:-1]],[tuple(range(59))],emi('mo%d'%q,h,.9),smooth=False)
    for x,z,rr in ((.2,5.7,.3),(1.2,5.1,.42),(.5,4.6,.2),(1.4,6.0,.16)): obj('cr',[(x+C(t)*rr,55,z+S(t)*rr) for t in np.linspace(0,TAU,30)[:-1]],[tuple(range(29))],emi('mc','#b48cb8',.9),smooth=False)
    st=emi('star','#ffe8f4',1.0)
    for _ in range(60): x,z=R.uniform(-11,11),R.uniform(6,11); k=R.choice((.025,.025,.04)); obj('s',[(x-k,57,z-k),(x+k,57,z-k),(x+k,57,z+k),(x-k,57,z+k)],[(0,1,2,3)],st,smooth=False)
    ridge(haze('h0','#6a5296','#b478a8',.5,4.4,50),50,lambda x:3.1+.9*S(x*.45+1)+.35*S(x*1.3))
    ridge(haze('h1','#4c4488','#8a5e9e',0,3.4,46),46,lambda x:2.3+.8*S(x*.5+3.4)+.2*S(x*1.7+1))
    # 山坡上一排排果樹與風車
    for y,k,f,h in ((45,.24,lambda x:2.3+.8*S(x*.5+3.4)+.2*S(x*1.7+1),'#5a5096'),):
        m=emi('or',h,1); x=-12
        while x<12: ball((x,y,f(x)+k*.6),(k,k,k*1.05),m,seg=10); x+=R.uniform(.45,.7)
    wm=emi('wm','#4c4488',1); w2=emi('wm2','#7a62a8',1); x,z=-2.5,2.6; obj('w',[(x-.42,44,z-1),(x+.42,44,z-1),(x+.26,44,z+1.5),(x-.26,44,z+1.5)],[(0,1,2,3)],wm,smooth=False); obj('w',[(x-.36,43.9,z+1.5),(x+.36,43.9,z+1.5),(x,43.9,z+2)],[(0,1,2)],w2,smooth=False)
    for i in range(4): a=.5+i*TAU/4; d=V((C(a),0,S(a))); n_=V((-d.z,0,d.x)); b=V((x,43,z+1.55)); obj('bl',[b+d*.2,b+d*1.5,b+d*1.5+n_*.3,b+d*.2+n_*.26],[(0,1,2,3)],w2,smooth=False)
    ridge(haze('h2','#342f6c','#604890',-1,2.2,40),40,lambda x:1.2+.5*S(x*.7)+.12*S(x*2.3))
def mid():
    """中景果樹剪影，兩側高、中間讓出月亮"""
    tm=[emi('t0','#2c2a62',1),emi('t1','#393674',1),emi('t2','#4a4488',1)]; fr=emi('tf','#a85a8c',1); lp=emi('tl','#f0a868',1.1)
    for x,h,k in ((-10.4,5.2,1.5),(-7.2,3.9,1.15),(-1.9,2.5,.85),(.8,2.2,.7),(6.9,3.8,1.2),(10.2,5.3,1.5)):
        tube([(x,20,-3),(x+.1,20,h*.35),(x-.1,20,h*.7),(x,20,h)],lambda q:.26*k*(1-.6*q),tm[0],res=1)
        for i in range(9):
            a=R.uniform(0,TAU); q=R.uniform(.2,1)*k; c=(x+C(a)*q*1.1,19-i*.05,h+S(a)*q*.62)
            for t,(dz,s) in enumerate(((0,1),(.14,.8),(.27,.5))): rock((c[0]+dz*.4,c[1]-t,c[2]+dz*k),(.66*k*s,.1,.5*k*s),tm[t],disp=.3,sub=3,seed=x+i)
        for i in range(6): a=R.uniform(0,TAU); ball((x+C(a)*k*1.1,12,h+S(a)*k*.6),.075,fr,seg=8)
        ball((x+.5*k,11,h-1.0*k),.09,lp,seg=8)
    ridge(emi('t0','#2c2a62',1),18,lambda x:.55+.18*S(x*1.1)+.16*abs(S(x*5)))
# ---- 舞台 ----
def trees():
    """撐著平台的兩棵老果樹，加上圍籬與水果箱；比人物暗一階"""
    bk=mat('bark','#4a3458',rough=.95,bump=1,scale=2.4,col2='#5e4464',moss='#2f5e58',edge='#8a6a88')
    for s in (-1,1):
        x=s*4.19
        tube([(x-s*.3,1.9,-.4),(x-s*.1,1.9,1.2),(x+s*.25,1.9,3.2),(x+s*.0,1.9,5.6),(x-s*.4,1.9,8.2),(x-s*.5,1.9,11)],lambda q:.74*(1-.45*q),bk,res=4)
        for a in (-1.2,-.4,.5,1.3): tube([(x+a*.3,1.6,.9),(x+a*.8,1.35,.25),(x+a*1.35,1.1,-.12)],lambda q:.3*(1-q)+.08,bk,res=3)
        for q in ((-1,5.0,2.3,1.5),(1,5.7,2.6,1.7),(-1,6.9,1.6,1.4)): tube([(x,1.9,q[1]),(x+q[0]*q[2]*.5,1.8,q[1]+.5),(x+q[0]*q[2],1.7,q[1]+q[3])],lambda t:.3*(1-t)+.09,bk,res=3)
        for a in (-1,1): tube([(x+a*.3,1.6,1.4),(x+a*.8,1.1,2.0),(x+a*1.25,.5,2.42)],lambda t:.2*(1-t)+.1,bk,res=3)
        for c,k in (((x-1.5,1.2,7.9),.9),((x+1.5,1.3,8.1),1.0),((x,.9,8.7),1.2),((x+s*3.4,1.5,8.2),1.1),((x-2.4,1.5,6.85),.62),((x+2.6,1.5,7.5),.7),((x-1.6,1.6,8.4),.8)): leaves(c,(1.35*k,.8*k,.72*k),int(520*k),(0,0,1),.26)
        lamp(x-s*1.05,.7,4.6,1.15,60); tube([(x-s*1.05,.7,4.85),(x-s*1.0,.9,5.4),(x-s*.7,1.5,5.9)],.018,mat('rope','#8a6a74'),res=1)
        crate(s*2.35,1.9,0,.95,.72,.1*s,'#c8385a'); crate(s*6.1,1.9,0,1.0,.8,-.12*s,'#e08a30'); crate(s*6.05,2.0,.8,.72,.55,.2*s)
    w=wood2(); x=-10.6
    while x<10.6: block((x,3.0,.5),(.2,.12,1.25+R.uniform(-.06,.1)),w,bev=.03,jit=.03); x+=.62
    for z in (.35,.85): tube([(-11,2.9,z),(-4,2.9,z+.05),(4,2.9,z-.04),(11,2.9,z)],.06,w,res=1)
    # 兩樹之間的燈串
    for i in range(1,8): u=i/8; q=-4.0+8*u; z=6.1-1.05*S(u*math.pi); ball((q,1.6,z-.16),.1,emi('blb',['#ffb45a','#ff7a6a','#7ad0ff'][i%3],1.9),seg=12)
    tube([(-4+8*u,1.65,6.1-1.05*S(u*math.pi)) for u in np.linspace(0,1,14)],.02,mat('rope','#8a6a74'),res=1)
    grass(-11,11,2.2,3.2,0,500,.36)
def ground():
    st=stone(); so=mat('soil','#4a3150',rough=1,bump=1,scale=3,col2='#5e3f58'); x=-11.4
    block((0,.9,-.3),(23,3.6,.5),mat('turf','#2f6a50',rough=.95,bump=.8,scale=3,col2='#3f7e50'),bev=.05,jit=.03,sub=5)
    while x<11.4:
        w=R.uniform(.8,1.5); block((x+w/2,-.98,-.2),(w-.05,.5,.42),st,bev=.06,jit=.03); x+=w
    block((0,-.75,-1.9),(23,.5,3.0),so,bev=.02,jit=.05,sub=6)
    for _ in range(60): x=R.uniform(-11,11); rock((x,-1.0,R.uniform(-2.6,-.6)),(R.uniform(.09,.26),.12,R.uniform(.07,.17)),st if R.random()<.5 else rockm(),disp=.3,sub=2,seed=x)
    for _ in range(16): x=R.uniform(-11,11); tube([(x,-1.02,-.45),(x+R.uniform(-.2,.2),-1.05,-.9),(x+R.uniform(-.4,.4),-1.03,-1.4)],lambda q:.06*(1-q)+.02,wood2(),res=1)
    grass(-11.3,11.3,-1.25,-1.0,.0,330,.2); grass(-11.3,11.3,.9,2.4,-.04,900,.26); 
    for _ in range(26): vine(R.uniform(-11,11),-1.24,-.05,R.uniform(.25,.7))
def platform():
    a=wood(); x=-1.7
    while x<1.68: w=min(R.uniform(.3,.42),1.7-x); block((x+w/2,0,-.09),(w-.03,1.25,.18),a,bev=.025,jit=.012); x+=w
    for y in (-.5,.5): tube([(-1.62,y,-.27),(-.5,y,-.3),(.5,y,-.3),(1.62,y,-.27)],.1,wood2(),res=2)
    for s in (-1,1):
        tube([V((s*1.35+.17*C(t),-.02+.72*S(t)*.98,-.17+.13*S(t+1.2))) for t in np.linspace(0,TAU,14)],.035,mat('rope2','#d0a884',rough=.9),res=1)
        leaves((s*1.55,-.55,-.22),(.32,.2,.2),46,(1,2,3),.17,-.2)
    for _ in range(5): vine(R.uniform(-1.4,1.4),-.66,-.12,R.uniform(.2,.55))
def canopy():
    for i in range(17):
        x=-11+i*1.375; e=abs(x)/11; leaves((x,0,10.0-.55*e+.22*S(i*2.1)),(1.15,.7,.85+.45*e),330,(0,1,2),.27,.1)
    for i in range(12): x=-10.3+i*1.87; tube([(x,-.2,9.6),(x+.1,-.3,8.95),(x+.05,-.35,8.62+.2*S(i*3))],.03,mat('stemb','#4a3a50'),res=1); leaves((x,-.4,8.66+.2*S(i*3)),(.26,.2,.16),26,(1,2),.2)
def stall(i):
    a=wood(); w2=wood2(); go=gold(); c=['#d8263c','#2c6ac8'][i]; tc=mat('cloth',c,rough=.8); wh=mat('clothw','#ffeeda',rough=.8)
    for s in (-1,1): block((s*1.05,.1,1.1),(.17,.2,2.3),a,bev=.03,jit=.02); block((s*1.05,-.5,.5),(.15,.15,1.0),a,bev=.03,jit=.02)
    for k in range(5): block((-.86+k*.43,-.42,.46),(.4,.12,.86),w2 if k%2 else a,bev=.03,jit=.015)
    block((0,-.4,.98),(2.42,.75,.15),a,bev=.04,jit=.015); block((0,.6,1.2),(2.0,.1,2.0),w2,bev=.02,jit=.02)
    m=emi('sig','#ffd98a',1.1); [ball((x_,-.52,.48),(.11,.05,.11),mat('sf',['#ff5a3a','#4aa8ff'][i],emit=['#ff5a3a','#4aa8ff'][i],es=.5)) for x_ in (-.12,.12)]; tube([(-.12,-.55,.58),(0,-.55,.78),(.12,-.55,.58)],.025,m,res=1)
    for k,cc in enumerate(('#e8483a','#f0962a','#8a4ac8')):   # 檯面上的水果籃
        lathe([(.17,0),(.23,.16),(.2,.16)],a,Tr(-.7+k*.7,-.45,1.05)); [ball((-.7+k*.7+.11*C(t),-.45+.1*S(t),1.25),.09,mat('fs'+cc,cc,rough=.3,coat=.4)) for t in np.linspace(0,TAU,6)[:-1]]; ball((-.7+k*.7,-.47,1.33),.09,mat('fs'+cc,cc))
    for k in range(8):   # 條紋遮陽棚
        x0=-1.4+k*.35; f=lambda u,v,x0=x0:V((x0+u*.35,.62-1.55*v,2.42-.62*v**1.25-(.13*S(u*math.pi) if v>.95 else 0))); sheet(f,tc if k%2==0 else wh,nu=6,nv=12,solid=.05)
    block((0,.35,2.45),(2.5,.95,.16),a,bev=.04,jit=.01)
    # 頂上的大果汁瓶，液體由遊戲畫
    lathe([(.62,0),(.66,.06),(.62,.12)],go,Tr(0,.3,2.5)); lathe([(.54,0),(.58,.12),(.58,1.42),(.5,1.55),(.4,1.62)],mat('jar','#241f4c',rough=.25,coat=1),Tr(0,.3,2.6)); lathe([(.44,0),(.46,.05),(.46,.16),(.3,.24),(.08,.28)],go,Tr(0,.3,4.2)); ball((0,.3,4.55),.1,emi('kn',['#ff6a4a','#6ac8ff'][i],2))
    for s in (-1,1): lamp(s*1.2,-.75,1.62,.8,14)
def basket(front,i=0):
    """籃口在 z=0；前後兩半分開算，中間才能放水果"""
    st=mat('wk','#c8904e',rough=.8); s2=mat('wk2','#8a5636',rough=.85); c=mat('bt',['#e0263a','#2c6ac8'][i],rough=.7); rng=np.linspace(math.pi,TAU,15) if front else np.linspace(0,math.pi,15); H_=.56; rr=lambda z:.80+.20*z/.56
    if front:
        for k in range(5):
            z=-.08-k*.10; r=rr(z); vs=[V((C(t)*(r+(.03 if (j+k)%2 else -.015)),S(t)*r*.42,z)) for j,t in enumerate(np.linspace(math.pi,TAU,23))]; tube(vs,.062,st if k%2 else mat('wk3','#e0ae66',rough=.8),res=2)
        for t in rng[1:-1:2]: tube([(C(t)*.83,S(t)*.36,-.02),(C(t)*.62,S(t)*.28,-H_)],.03,s2,res=1)
        z=-.28; tube([V((C(t)*(rr(z)+.05),S(t)*(rr(z)+.05)*.42,z)) for t in np.linspace(math.pi,TAU,20)],.085,c,res=2); block((0,-.40,z),(.24,.08,.22),gold(),bev=.03,jit=0,sub=1)
    else: sheet(lambda u,v:V((C(u*math.pi)*(.82-.2*v),S(u*math.pi)*.34*(1-.2*v),-.5*v)),s2,nu=24,nv=6,solid=.05)
    tube([V((C(t)*.84,S(t)*.36,0)) for t in np.linspace(rng[0],rng[-1],20)],.07,st,res=2)
# ---- 物件 ----
def leaf(p,a,l=.2,m=None):
    d=V((C(a),0,S(a))); n=V((-d.z,0,d.x)); p=V(p); obj('lf',[p,p+d*l*.45+n*l*.3,p+d*l,p+d*l*.45-n*l*.3],[(0,1,2,3)],m or mat('leaf','#6cc048',rough=.5),smooth=False,solid=.03)
def fruit(t):
    stem=mat('stem','#5a3a34',rough=.8); g=lambda n,c,**k:mat(n,c,rough=.3,coat=.6,**k)
    if t in('apple','golden'):
        m=g('ap','#e8242e') if t=='apple' else mat('gap','#ffc02a',metal=.55,rough=.22,emit='#ff9a10',es=.45,coat=1); lathe([(.05,-.27),(.16,-.33),(.27,-.25),(.345,-.05),(.35,.1),(.29,.25),(.17,.31),(.06,.24)],m,sub=1); tube([(0,0,.2),(.01,-.03,.33),(.07,-.03,.44)],.03,stem,res=1); leaf((.04,-.06,.32),.35,.27,None if t=='apple' else mat('gl','#fff0a0',metal=.3,rough=.3,emit='#ffe060',es=.7))
    elif t=='orange': ball((0,0,0),.335,mat('orr','#ff8a1c',rough=.45,bump=.5,scale=22)); ball((0,-.03,.31),(.09,.08,.04),mat('leaf','#6cc048')); leaf((.0,-.05,.32),.5,.26)
    elif t=='grape':
        m=g('gr','#9a3ce0'); m2=g('gr2','#b65cf4')
        for z,n in ((.17,4),(.02,4),(-.13,3),(-.27,1)):
            for i in range(n): ball(((i-(n-1)/2)*.17,-.05*(i%2),z),.125,m if (i+n)%2 else m2,seg=16)
        tube([(0,0,.25),(.0,0,.36),(.07,0,.43)],.03,stem,res=1); leaf((-.02,-.12,.3),.25,.28); leaf((.02,-.1,.3),2.7,.24)
    elif t=='cherry':
        m=g('ch','#d01648'); ball((-.17,0,-.14),.195,m); ball((.18,-.02,-.1),.195,m); tube([(-.17,0,.02),(-.1,0,.22),(.06,0,.38)],.026,stem,res=1); tube([(.18,0,.06),(.16,0,.24),(.06,0,.38)],.026,stem,res=1); leaf((.05,-.03,.36),2.75,.26)
    elif t=='peach': ball((-.05,0,0),(.315,.33,.335),g('pe','#ff9a8c',col2='#ffc27a',scale=2.2)); ball((.1,.02,0),(.27,.3,.325),g('pe2','#ff7a86')); leaf((0,-.1,.28),.15,.3); leaf((0,-.1,.28),2.9,.24)
def item(t):
    if t=='bomb':
        ball((0,0,-.03),.33,mat('bm','#2e3158',metal=.5,rough=.3)); lathe([(.12,.26),(.13,.36),(.1,.36)],gold()); tube([(0,0,.34),(.06,0,.45),(.16,0,.47)],.03,mat('fu','#e0c8a0'),res=1); ball((.18,-.02,.48),.07,emi('spk','#ffd23a',5)); h=emi('hz','#ff3a24',2.2)
        for s in (-1,1): obj('ey',[(s*.2,-.33,.09),(s*.04,-.35,.0),(s*.05,-.35,-.06),(s*.19,-.33,-.01)],[(0,1,2,3)],h,smooth=False)
        obj('mo',[(-.17,-.31,-.13),(-.08,-.33,-.19),(0,-.34,-.13),(.08,-.33,-.19),(.17,-.31,-.13),(.08,-.32,-.25),(-.08,-.32,-.25)],[(0,1,6),(1,2,3,5,6),(3,4,5)],h,smooth=False)
    elif t=='magnet':
        rd=mat('mg','#e02a4a',rough=.3,coat=.6); si=mat('sv','#e8f0ff',metal=.4,rough=.3,emit='#a8c8ff',es=.2); tube([(-.25,0,-.12),(-.26,0,.08),(-.18,0,.27),(0,0,.34),(.18,0,.27),(.26,0,.08),(.25,0,-.12)],.115,rd,res=3)
        for s in (-1,1): limb((s*.25,0,-.12),(s*.25,0,-.32),[(0,.12),(1,.12)],si)
        z=emi('zz','#ffe25a',3); [tube([(s*.02+x,-.1,-.2-.1*k) for k,x in enumerate((-.06,.05,-.05))],.02,z,res=1) for s in (1,)]
    elif t=='freeze':
        m=mat('ice','#8fe4ff',rough=.1,emit='#3fb4ff',es=.7,coat=1); w=emi('icw','#eafcff',1.3)
        for i in range(6): a=i*TAU/6+math.pi/2; d=V((C(a),0,S(a))); limb((0,0,0),d*.4,[(0,.08),(.7,.075),(1,.01)],m,n=6,smooth=False); b=d*.24; [limb(b,b+V((C(a+q),0,S(a+q)))*.14,[(0,.045),(1,.01)],m,n=5,smooth=False) for q in(-.9,.9)]
        ball((0,-.06,0),.11,w)
    elif t=='shield':
        P=lambda k:[(-.3*k,0,.26*k),(0,0,.34*k),(.3*k,0,.26*k),(.28*k,0,-.06*k),(0,0,-.38*k),(-.28*k,0,-.06*k)]
        obj('sh',P(1),[tuple(range(6))],gold(),smooth=False,solid=.12,bevel=.02); obj('s2',[(x,-.09,z) for x,y,z in P(.74)],[tuple(range(6))],mat('shb','#3a8cff',rough=.3,coat=.5,emit='#2a6cff',es=.25),smooth=False,solid=.06); ball((0,-.14,.02),(.08,.05,.11),emi('sg','#fff0b0',2))
    else: fruit(t)
def melon(k):
    """西瓜：綠紋球體，裂痕越來越大，露出紅色果肉"""
    a=mat('me','#3fa04a',rough=.35,coat=.5); b=mat('me2','#1c5a40',rough=.4,coat=.5); fl=mat('fle','#ff4a56',rough=.4,emit='#ff2a3a',es=.35); ball((0,0,0),(1.16,1.05,1.13),a,seg=64)
    for i in range(9):
        t0=(i-4)*.37; pts=[]
        for j in range(15): v=.12+j/14*(math.pi-.24); q=t0+.10*S(v*9+i); pts.append((S(q)*S(v)*1.165,-C(q)*S(v)*1.055,C(v)*1.135))
        tube(pts,lambda u:.055+.06*S(u*math.pi),b,res=2)
    tube([(0,0,1.1),(.05,0,1.3),(.22,0,1.38)],.06,mat('vs','#8ab04a'),res=2); leaf((.0,-.2,1.12),.3,.42); leaf((.0,-.2,1.12),2.7,.36)
    r=np.random.default_rng(5); cr=[(.3,.5,-.9),(-.5,.15,.6),(.1,-.45,.2)][:k]
    for x,z,a0 in cr:
        for s in (0,math.pi):
            p=np.array([x,z]); pts=[]; a_=a0+s
            for j in range(6): pts.append(p.copy()); a_+=r.uniform(-.7,.7); p=p+np.array([C(a_),S(a_)])*.19
            Y=lambda q:-1.07*math.sqrt(max(.02,1-(q[0]/1.18)**2-(q[1]/1.15)**2))-.02
            for w,m,dy in ((.12,mat('rind','#eaf4b0',rough=.5),0),(.075,fl,-.05)): tube([(q[0],Y(q)+dy,q[1]) for q in pts],lambda u,w=w:w*(1-u)*(.6+.25*k)+.012,m,res=2)
def chute():
    c1=mat('p1','#ff5a5a',rough=.7); c2=mat('p2','#fff0dc',rough=.7); n=10
    for i in range(n): f=lambda u,v,i=i:V((C((i+u)/n*TAU)*S(v*1.5)*1.75,S((i+u)/n*TAU)*S(v*1.5)*1.75,C(v*1.5)*1.35+(-.1*S(u*math.pi) if v>.96 else .05*S(u*math.pi)*v))); sheet(f,c1 if i%2 else c2,nu=7,nv=14,solid=.04)
    for i in range(6): a=i/6*TAU+.3; tube([(C(a)*1.68,S(a)*1.68,.12),(C(a)*.25,S(a)*.25,-1.75)],.022,mat('rope2','#d0a884'),res=1)
def ice():
    m=mat('ic','#a8ecff',rough=.05,emit='#3fa8ff',es=.55,coat=1)
    for i in range(13): x=-.62+i*.103; h=R.uniform(.3,.85)*(1.1-abs(x)*.5); limb((x,R.uniform(-.2,.2),-.08),(x*1.25,0,h),[(0,.13),(.7,.11),(1,.004)],m,n=6,smooth=False)
B=dict(sky=(lambda:level(sky),(940,540,0,4.1)),mid=(lambda:level(mid),(940,540,0,4.1)),trees=(trees,(940,470,0,5.0)),ground=(ground,(940,150,0,-1.2)),platform=(platform,(160,64,0,-.35)),canopy=(canopy,(940,130,0,9.4)),
  stall1=(lambda:stall(0),(132,200,0,2.25)),stall2=(lambda:stall(1),(132,200,0,2.25)),bback=(lambda:basket(0),(80,40,0,-.3)),bfront1=(lambda:basket(1,0),(80,48,0,-.3)),bfront2=(lambda:basket(1,1),(80,48,0,-.3)),
  chute=(chute,(150,136,0,-.15)),ice=(ice,(80,48,0,.35)),**{f'melon{k}':((lambda k=k:melon(k)),(112,120,0,.15)) for k in range(4)})
ITEMS=['apple','orange','grape','cherry','peach','golden','bomb','magnet','freeze','shield']
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); only=sys.argv[2].split(',') if len(sys.argv)>2 else [*B,*ITEMS]
    import kit,env
    for n in only:
        kit.MATS.clear(); R.seed(4)
        if n in B:
            fn,size=B[n]
            def build(): fn(); light('SUN',(5,-9,6),'#ffe6d0',0 if n in('sky','mid','trees') else 1.3,.15,target=(0,0,0))
            render(n,f'{out}/{n}.exr',size,build,opaque=n=='sky',key={'trees':1.0,'canopy':1.3,'ground':1.0}.get(n,1.5))
        else:   # 水果與炸彈各轉 8 個角度，大小兩種（s = 籃內）
            for tag,ppm in (('',40),('s',26)):
                if tag and n in('magnet','freeze','shield','bomb'): continue
                env.PPM=ppm; k=1 if n in('magnet','freeze','shield') else 8
                for i in range(k): kit.MATS.clear(); render(n,f'{out}/item/{n}{tag}_{i:02d}.exr',(48,48,0,0),lambda:(within(RY(i*45),lambda:item(n)),light('SUN',(5,-9,6),'#fff0dc',2.2,.15,target=(0,0,0))))
            env.PPM=40
