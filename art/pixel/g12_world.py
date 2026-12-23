"""python g12_world.py <名稱> <out.exr>：砲彈對決（game12）的場景、地形剖面、砲彈與道具。
sky/mid 為三個場地的遠景與中景；soil 是地底剖面、top 是地表那一條，遊戲依地形高度即時裁切。"""
import sys; from env import *
import env
W0=904   # 場地寬 22.2 公尺，左右各多留一點
SIZE={}
for i in range(3): SIZE.update({f'sky{i}':(1000,600,0,0),f'mid{i}':(1000,600,0,0),f'soil{i}':(W0,300,0,0),f'top{i}':(W0,56,0,-.1)})
SIZE.update(tree=(170,170,0,1.9),ruin=(150,150,0,1.7),lamp=(50,90,0,.95),pine=(110,160,0,1.8),icicle=(130,130,0,1.4),totem=(80,140,0,1.55),spire=(130,160,0,1.8),brazier=(80,90,0,.95),bones=(150,120,0,1.3),
  ball0=(28,28,0,0),ball1=(28,28,0,0),mega0=(56,56,0,0),mega1=(56,56,0,0),ice=(36,36,0,0),drill=(44,28,0,0),meteor0=(48,48,0,0),meteor1=(48,48,0,0),heal=(28,32,0,0),crate=(56,52,0,0),chute=(104,64,0,0),block=(108,104,0,0),
  deb0=(16,16,0,0),deb1=(16,16,0,0),deb2=(16,16,0,0),wood=(20,12,0,0))
T=Matrix.Translation
for _n in ('triple','mega','ice','drill','heal'): SIZE['icon'+_n]=(24,24,0,0)
# ---- 天空與遠景 ----
SKY=[  # 由地平線到天頂
 (['#f0909a','#c46aa8','#7a4aa6','#38307e','#14143e'],'#ffe0c8',(20,95,16),7.0),
 (['#5fb4cc','#4478bc','#38489e','#22246c','#0a0c32'],'#eef4ff',(-26,95,28),4.2),
 (['#e8785a','#b0486a','#702c74','#36205e','#140e34'],'#ffd08a',(4,95,9),10.5)]
def flat(name,top,bot,z0,z1,lit=.34):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); q=N.new('ShaderNodeMapRange'); q.inputs[1].default_value=z0; q.inputs[2].default_value=z1; L.new(s.outputs[2],q.inputs[0])
    c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color=hexc(bot); c.color_ramp.elements[1].color=hexc(top); L.new(q.outputs[0],c.inputs[0]); nm=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],nm.inputs[0]); mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; mr.inputs[3].default_value=1-lit; mr.inputs[4].default_value=1+lit; L.new(nm.outputs[0],mr.inputs[0])
    e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); L.new(mr.outputs[0],e.inputs[1]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0]); MATS[name]=m; return m
def world(cols,k):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; N=nt.nodes; L=nt.links; bg=N['Background']
    t=N.new('ShaderNodeTexCoord'); s=N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['Generated'],s.inputs[0]); nn=N.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value=3.4; nn.inputs['Detail'].default_value=9; nn.inputs['Distortion'].default_value=[.7,2.2,1.1][k]
    mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=[(1,1,3.6),(2.4,1,.8),(1,1,5)][k]; mp.inputs['Location'].default_value=(k*3.1,0,k*1.7); L.new(t.outputs['Generated'],mp.inputs[0]); L.new(mp.outputs[0],nn.inputs[0])
    a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; L.new(nn.outputs[0],a.inputs[0]); a.inputs[1].default_value=.42; L.new(s.outputs[2],a.inputs[2])
    c=N.new('ShaderNodeValToRGB'); E=c.color_ramp.elements; E[0].position=.06; E[0].color=hexc(cols[0]); E[1].position=.72; E[1].color=hexc(cols[4])
    for p,h in ((.18,cols[1]),(.31,cols[2]),(.48,cols[3])): x=E.new(p); x.color=hexc(h)
    L.new(a.outputs[0],c.inputs[0]); L.new(c.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.72
def windows(x,y,z,w,h,n,c,seed):
    e=emi('win'+c,c,1.1); q=random.Random(seed)
    for _ in range(n): a=x+q.uniform(-w,w); b=z+q.uniform(0,h); obj('w',[(a-.16,y,b),(a+.16,y,b),(a+.16,y,b+.55),(a,y,b+.75),(a-.16,y,b+.55)],[(0,1,2,3,4)],e,smooth=False)
def tower(x,y,z,r,h,m,roof,n=10,c='#ffb070',seed=0):
    lathe([(r*1.08,0),(r,h*.05),(r*.92,h*.8),(r*1.2,h*.82),(r*1.2,h*.9),(r*1.02,h*.9)],m,T((x,y,z)),n=n,smooth=False); lathe([(r*1.35,h*.88),(r*.5,h*1.18),(.02,h*1.5)],roof,T((x,y,z)),n=n,smooth=False); windows(x,y-r*1.25,z+h*.3,r*.5,h*.45,3,c,seed)
def spires(m,y,n,hs,base,seed,wmin=2,wmax=4,disp=.4,mid=.3):
    q=random.Random(seed)
    for i in range(n):
        u=i/(n-1)*2-1; x=u*y*.62+q.uniform(-1.5,1.5); h=(3+q.uniform(0,8))*hs*(mid+abs(u)*1.0); w=q.uniform(wmin,wmax)*hs; rock((x,y,base),(w,w,h-base*.2),m,disp=disp,freq=1.5,sub=5,seed=seed+i*3)
def sky(k):
    cols,mc,mp,mr=SKY[k]; world(cols,k); mo=bpy.data.materials.new('moon'); mo.use_nodes=True; nt=mo.node_tree; N=nt.nodes; L=nt.links; N.clear(); t=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.4; n.inputs['Detail'].default_value=6; L.new(t.outputs['Object'],n.inputs[0]); c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].position=.4; c.color_ramp.elements[0].color=hexc(['#e8a8b8','#a8b8e8','#ff9a4a'][k]); c.color_ramp.elements[1].position=.62; c.color_ramp.elements[1].color=hexc(mc); L.new(n.outputs[0],c.inputs[0]); e=N.new('ShaderNodeEmission'); e.inputs[1].default_value=1.15; L.new(c.outputs[0],e.inputs[0]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0]); ball(mp,mr,mo,seg=64)
    if k==0:
        spires(flat('f','#6a4a9c','#c87aae',-6,16),70,12,.95,-9,3); m=flat('g','#54408e','#a068a8',-4,14); r=flat('r','#7a3a86','#a068a8',-4,14)
        for x,h,w,s in ((-22,13,1.7,1),(-17,17,2.1,2),(-12.4,11,1.5,3),(-27,9,1.4,4)): tower(x,56,-3,w,h,m,r,seed=s)
        obj('wall',[(-30,57,-6),(-9,57,-6),(-9,57,4),(-30,57,4)],[(0,1,2,3)],m,smooth=False)
        for i in range(9): block((-29+i*2.4,56.8,4.4),(1.1,1,1),m,bev=.02,jit=0,sub=1)
        for x,z,s in ((14,17,2.6),(27,10,1.9),(4,21,1.5)):   # 浮空島
            rock((x,58,z),(s*1.5,s,s*1.2),m,disp=.5,sub=5,seed=int(x),flat=.1); lathe([(s*1.45,-.1),(s*1.5,.1),(.1,.35)],flat('gr','#4a7a86','#4a7a86',0,1),T((x,57.5,z+.2)),n=20)
    if k==1:
        spires(flat('f','#4058a4','#5a96b8',-6,18),72,11,1.15,-9,14,2.2,4.4,.5); m=flat('g','#2e3c86','#5080b4',-4,16); 
        for i,(x,h) in enumerate(((-9,9),(-5.5,15),(-1.5,20),(2.8,14),(6,8))):
            M=T((x+6,54,-3)); lathe([(1.7-abs(i-2)*.25,0),(1.5-abs(i-2)*.2,h*.6),(.02,h)],m,M,n=6,smooth=False); windows(x+6,52.2,h*.15,.7,h*.3,3,'#a8f0ff',i)
    if k==2:
        m=flat('f','#5c2c6c','#b45868',-6,14); q=random.Random(5)
        for i in range(9):   # 平頂山
            x=(i/8*2-1)*46; h=6+q.uniform(0,9)*(.4+abs(i/4-1)); w=q.uniform(3,5.5); lathe([(w*1.7,-9),(w*1.15,h*.35),(w*1.02,h*.4),(w*.95,h*.85),(w*1.02,h*.88),(w*.9,h),(.1,h+.1)],m,T((x,70,0)),n=9,smooth=False)
        v=flat('v','#3a1a50','#84385c',-4,14); lathe([(17,-8),(9,3),(4.2,11),(2.6,13.5),(1.6,12.6)],v,T((-19,58,0)),n=22,smooth=False); la=emi('lava','#ff8a2a',1.7)
        for a in ((-19,-17.5,-20,-16),(-18.4,-21,-22,-25),(-19.4,-20.2,-18.2,-19)): tube([V((a[0],54.2,13.0)),V((a[1],52,9)),V((a[2],49,5)),V((a[3],45,0))],lambda t:.16+.28*t,la,res=1)
        ball((-19,57,13.4),(2.4,1.4,.5),la)
def hill(m,y,z,amp,seed,lean=.05):   # 連綿的地面，讓中景不會浮在空中
    n=160; xs=[(i/(n-1)*2-1)*22 for i in range(n)]; h=[z+abs(x)*lean+amp*noise.fractal(V((x*.16,seed*3.7,0)),1,2.1,5)+.1*noise.noise(V((x*3,seed,0))) for x in xs]
    obj('hill',[(x,y,b) for x,b in zip(xs,h)]+[(x,y,-14) for x in xs],[(i,i+1,n+i+1,n+i) for i in range(n-1)],m,smooth=False)
def mid(k):
    if k==0:
        spires(flat('m','#33306e','#7a58a0',-4,9),32,11,.5,-7,21,mid=.2); m=flat('m2','#2a2860','#66508e',-3,8); r=flat('r2','#4a2a66','#66508e',-3,9)
        for x,h in ((8.6,8.5),(-15,6.5)):   # 風車
            lathe([(1.5,0),(1.05,h*.8),(1.25,h*.82),(.1,h*1.1)],m,T((x,28,-3.4)),n=9,smooth=False); c=V((x,26.4,-3.4+h*.86)); windows(x,26.4,-2,.4,h*.4,2,'#ffb070',int(h))
            for i in range(4):
                a=.5+i*math.pi/2; d=V((math.cos(a),0,math.sin(a))); n=V((-d.z,0,d.x)); L=h*.55; tube([c,c+d*L],.09,m,res=1); obj('sail',[c+d*L*.2,c+d*L,c+d*L+n*.95,c+d*L*.2+n*.95],[(0,1,2,3)],r,smooth=False)
        q=random.Random(2); hill(m,25.5,-3.4,1.3,2)
        for i in range(30):   # 圓樹林
            x=q.uniform(-19,19); h=q.uniform(1.4,2.6); z=-3.9+abs(x)*.05; tube([V((x,24.6,z-.6)),V((x,24.6,z+h*.6))],.08,m,res=1)
            for j in range(4): u=q.uniform(.5,.95); rock((x+q.uniform(-.55,.55),24.4-j*.1,z+h*(.62+.14*j)),(u*(1.1-j*.16),u,u*.62),r if i%3==0 else m,disp=.5,freq=2.4,sub=3,seed=i*4+j)
        hill(flat('m3','#1e1c52','#4c3a78',-7,1),23,-4.6,.9,7)
    if k==1:
        spires(flat('m','#25307a','#4468ac',-4,9),32,11,.52,-7,33,disp=.55,mid=.2); m=flat('m2','#182058','#34569a',-5,5); q=random.Random(4); hill(m,24.8,-3.6,1.2,4); hill(flat('m3','#141a4c','#2a4080',-7,1),22.6,-4.7,.8,9)
        for i in range(34):
            x=q.uniform(-19,19); h=q.uniform(2.6,5.4); z=-6.2+abs(x)*.06
            for j in range(4): lathe([(h*.27*(1-j*.2),0),(.02,h*.42)],m,T((x,24+q.uniform(-1,1),z+h*(.12+j*.2))),n=7,smooth=False)
    if k==2:
        m=flat('m','#331848','#6c305c',-6,8); q=random.Random(9)
        for i in range(10):
            u=i/9*2-1; x=u*20; h=(2+q.uniform(0,5))*(.35+abs(u)); w=q.uniform(1.2,2.4); lathe([(w*1.6,-8),(w*1.1,h*.3),(w,h*.4),(w*.9,h*.85),(w*1.05,h*.9),(w*.85,h),(.1,h+.1)],m,T((x,30,-1)),n=8,smooth=False)
        for i in range(17):   # 天然石拱
            t=i/16*math.pi; r_=1.25-.35*math.sin(t); rock((12.4-4.6*math.cos(t),28,-4+8.2*math.sin(t)),(r_*1.15,r_,r_),m,disp=.4,freq=1.6,sub=4,seed=i+70)
        n=flat('m2','#22103a','#54264e',-6,3); hill(n,24.8,-3.6,1.5,11); hill(flat('m3','#1a0c30','#3e1c44',-7,1),22.6,-4.7,.9,13)
        for i in range(13):   # 枯樹
            x=q.uniform(-18,18); z=-3.9+abs(x)*.05; h=q.uniform(1.5,3.2); tube([V((x,24.4,z-.4)),V((x+.1,24.4,z+h*.5)),V((x-.15,24.4,z+h))],lambda t:.13*(1-t)+.02,n,res=1)
            for j in range(4): u=z+h*(.4+.15*j); d=(-1)**j; tube([V((x,24.4,u)),V((x+d*.5,24.4,u+.35)),V((x+d*.7,24.4,u+.85))],lambda t:.07*(1-t)+.015,n,res=1)
# ---- 地底剖面與地表 ----
DIRT=[('#4a3660','#6e4f7c','#2b2246','#8a78a8','#5c5684'),('#3a5a9a','#5c86c4','#223468','#a8d4f0','#6a9ad0'),('#5a2a48','#8a3f52','#2e1634','#b0705c','#7a3a4c')]
def soil(k):
    a,b,c,d,e=DIRT[k]; dk=mat('dk',c,rough=.95,bump=1,scale=1.1,col2=a); m1=mat('m1',a,rough=.9,bump=.9,scale=3,col2=b); m2=mat('m2',e,rough=.8,bump=.8,scale=3.4,col2=d,edge=d); hw=W0/80+.3
    vs=[];nx,nz=220,70
    for j in range(nz):
        for i in range(nx): x=(i/(nx-1)*2-1)*hw; z=(j/(nz-1)*2-1)*4.1; p=V((x*.9,0,z*1.6)); vs.append((x,.4-.35*noise.fractal(p,1,2.1,5)-.25*abs(math.sin(z*2.6+noise.noise(V((x*.35,0,1)))*3)),z))
    obj('wall',vs,[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(nz-1) for i in range(nx-1)],dk)
    q=random.Random(k+3)
    for i in range(210):
        x=q.uniform(-hw,hw); z=q.uniform(-3.9,3.9); s=q.choice((.12,.16,.22,.3,.45)); rock((x,.15,z),(s*q.uniform(1,1.7),s,s*q.uniform(.7,1)),m2 if q.random()<.45 else m1,disp=.35,freq=1.6,sub=3,seed=i,rot=q.random()*6)
    if k==0:
        for i in range(26): x=q.uniform(-hw,hw); z=q.uniform(-1,3.6); tube([V((x,-.1,z)),V((x+q.uniform(-.3,.3),-.16,z-.4)),V((x+q.uniform(-.4,.4),-.12,z-.8)),V((x+q.uniform(-.7,.7),-.05,z-1.3))],lambda t:.045*(1-t)+.01,mat('root','#8a5a4a',rough=.8),res=2)
        for x,z in ((-8,-1.2),(-3.6,-2.4),(3.1,-1.4),(8.4,-2.2),(-10.4,1.2),(6,1.4)): crystal(x,-.05,z,.42,n=5,up=1,lit=22)
        go=mat('gold','#f0a838',metal=.85,rough=.32)
        for x,z in ((-5.7,.4),(.4,-2.8),(10,.6)):
            for j in range(9): lathe([(.09,0),(.1,.02),(.09,.04)],go,T((x+q.uniform(-.3,.3),-.2,z+q.uniform(-.15,.15)))@Matrix.Rotation(q.uniform(.6,1.8),4,'X'),n=12)
    if k==1:
        for i in range(17): crystal(q.uniform(-hw,hw),-.05,q.uniform(-3.4,3.2),q.uniform(.3,.55),n=5,up=q.choice((-1,1)),lit=16)
        bo=mat('bone','#dfe8ff',rough=.6)
        for x,z in ((-6,-1),(5.4,-1.8)):
            tube([V((x-1.2,-.12,z)),V((x-.4,-.2,z+.2)),V((x+.5,-.2,z+.12)),V((x+1.4,-.1,z-.1))],.05,bo)
            for j in range(7): xx=x-.8+j*.26; tube([V((xx,-.2,z+.15)),V((xx+.12,-.34,z-.12)),V((xx+.02,-.26,z-.42))],lambda t:.035*(1-t)+.01,bo,res=2)
            ball((x-1.45,-.18,z+.04),(.26,.16,.19),bo); ball((x-1.55,-.32,z+.07),.055,mat('hole','#101436'))
    if k==2:
        la=emi('lava','#ff7a22',3.2)
        for i in range(24):
            p=V((q.uniform(-hw,hw),-.18,q.uniform(-3.6,2.6))); pts=[p]
            for j in range(6): p=p+V((q.uniform(-.42,.42),0,-q.uniform(.12,.4))); pts.append(p)
            tube(pts,lambda t:.045*math.sin(math.pi*min(1,t+.15))+.012,la,res=1)
            if i%3==0: light('POINT',(pts[3].x,-.9,pts[3].z),'#ff6a2a',22,.3)
        for i in range(8): x,z=q.uniform(-hw,hw),q.uniform(-3,3); rock((x,-.05,z),(.24,.14,.2),mat('ob','#2a1838',rough=.12,coat=1),disp=.3,sub=2,seed=i)
def top(k):
    q=random.Random(k+8); hw=W0/80+.3; c=DIRT[k]
    if k==0:
        st=mat('lip','#6a4a5e',rough=.9,bump=.8,scale=3,col2='#8a6a76',moss='#4f9f45')
        x=-hw
        while x<hw: w=q.uniform(.35,.8); rock((x+w/2,.25,-.2),(w*.62,.42,.2),st,disp=.25,sub=3,seed=int(x*9)+99); x+=w
        grass(-hw,hw,-.3,.3,.0,900,.24,gap=-.6); grass(-hw,hw,-.34,-.2,-.08,420,.15,gap=-.3)
        for _ in range(46): vine(R.uniform(-hw,hw),-.36,-.02,R.uniform(.15,.42))
        for _ in range(38): x=R.uniform(-hw,hw); ball((x,-.32,R.uniform(.05,.2)),.045,emi('fl%d'%R.randint(0,1),R.choice(('#ffd0f0','#ffe07a')),1.2),seg=8)
    if k==1:
        sn=mat('snow','#e4f2ff',rough=.6,sss=.25,bump=.25,scale=4); ic=mat('ic','#8fd8ff',rough=.1,emit='#3a9cf0',es=.35,coat=1)
        x=-hw
        while x<hw: w=q.uniform(.4,1.0); ball((x+w/2,.1,-.1),(w*.75,.5,q.uniform(.15,.23)),sn,seg=20); x+=w*.7
        x=-hw
        while x<hw: h=q.uniform(.12,.42); limb((x,-.3,-.14),(x+.01,-.32,-.18-h),[(0,.055),(.5,.032),(1,.004)],ic,n=7); x+=q.uniform(.1,.34)
    if k==2:
        st=mat('crust','#4a2440',rough=.85,bump=1,scale=3,col2='#7a3a4a',edge='#d08a6a'); la=emi('lava','#ff8a2a',3); x=-hw
        while x<hw: w=q.uniform(.3,.75); rock((x+w/2,.2,-.17),(w*.6,.42,q.uniform(.18,.26)),st,disp=.35,freq=1.8,sub=3,seed=int(x*9)+99); x+=w*.92
        ball((0,.5,-.24),(hw,.2,.12),la)
        for _ in range(60): x=q.uniform(-hw,hw); limb((x,-.1,-.05),(x+q.uniform(-.1,.1),-.1,q.uniform(.1,.26)),[(0,.06),(1,.004)],st,n=5)
        for _ in range(16): x=q.uniform(-hw,hw); tube([V((x,-.36,-.12)),V((x+.1,-.4,-.24)),V((x+.02,-.38,-.4))],.022,la,res=1)
# ---- 地面道具 ----
def leaves(c,s,m,seed): rock(c,s,m,disp=.55,freq=2.2,sub=4,seed=seed)
def tree():
    b=mat('bark','#6a4458',rough=.85,bump=.7,scale=5,col2='#8a5e66'); l=[mat(f'lf{i}',c,rough=.7,bump=.5,scale=7,col2=d) for i,(c,d) in enumerate((('#d85a9a','#ff9ac0'),('#a83c86','#d86aa8')))]
    tube([V((0,0,-.3)),V((.06,0,.5)),V((-.12,0,1.1)),V((.1,0,1.9))],lambda t:.2*(1-t)+.07,b); tube([V((-.08,0,1.0)),V((-.5,0,1.5)),V((-.85,0,1.9))],lambda t:.09*(1-t)+.03,b); tube([V((.02,0,1.2)),V((.5,0,1.6)),V((.8,0,2.1))],lambda t:.08*(1-t)+.03,b)
    for i,(x,z,s) in enumerate(((-.85,2.15,.55),(.85,2.3,.55),(.1,2.75,.8),(-.4,2.5,.55),(.55,2.85,.5),(-.95,2.55,.4))): leaves((x,-.1*(i%2),z),(s,s*.7,s*.7),l[i%2],i)
def ruin():
    pillar(-.75,0,2.2,r=.28,broken=False); pillar(.85,.0,1.3,r=.28,broken=True); st=stone2(); block((-.55,0,2.55),(1.3,.6,.3),st,bev=.05,jit=.04); grass(-1.4,1.4,-.5,.2,0,40,.2); vine(-.55,-.35,2.4,.9); vine(-.2,-.35,2.4,.5)
def lamp(): lantern(0,0,0); ball((0,0,1.75),(.15,.15,.22),emi('fl','#ffb04a',5))
def pine():
    b=mat('bark','#4a4470',rough=.85); g=mat('pn','#2a5a9a',rough=.7,bump=.6,scale=6,col2='#3f7ac0'); s=mat('snow','#e4f2ff',rough=.6,sss=.2); limb((0,0,-.2),(0,0,.8),[(0,.13),(1,.1)],b)
    for i in range(5): r=.95-.17*i; z=.45+i*.55; lathe([(r,0),(r*.92,.05),(.06,.85)],g,T((0,0,z)),n=9,smooth=False); lathe([(r*.8,.17),(r*.62,.34),(.03,.92)],s,T((.02,-.03,z)),n=9,smooth=False)
def icicle(): crystal(0,0,-.1,1.7,n=9,lit=90); crystal(.5,-.3,-.1,.9,n=5,lit=20); ball((0,.1,-.05),(1.2,.4,.2),mat('snow','#e4f2ff',rough=.6,sss=.2))
def totem():
    st=mat('ts','#5a78b8',rough=.8,bump=.8,scale=4,col2='#7a9cd8',edge='#c8e4ff'); s=mat('snow','#e4f2ff',rough=.6,sss=.2); block((0,0,.2),(1.0,.8,.4),st,bev=.06); z=.4
    for i in range(3):
        block((0,0,z+.36),(.72-.05*i,.66,.7),st,bev=.09,jit=.03)
        for sx in (-1,1): obj('e',[(sx*.08,-.36,z+.42),(sx*.26,-.36,z+.52),(sx*.24,-.36,z+.38)],[(0,1,2)],emi('te','#59e8ff',5),smooth=False)
        block((0,-.36,z+.18),(.4,.08,.07),mat('hole','#141a44'),bev=.01,jit=0,sub=1); z+=.72
    ball((0,0,z+.05),(.42,.4,.16),s); [tube([V((sx*.3,0,1.9)),V((sx*.62,0,2.1)),V((sx*.7,0,2.5))],lambda t:.08*(1-t)+.01,st) for sx in (-1,1)]
def spire():
    o=mat('ob','#3a1c48',rough=.2,coat=1,bump=.4,scale=3,col2='#5a2c58',edge='#c06a7a'); la=emi('lava','#ff7a22',4)
    for x,h,r,t in ((0,2.9,.42,.05),(-.55,1.8,.32,-.25),(.6,2.1,.33,.22),(1.0,1.0,.22,.4),(-1.0,.9,.2,-.4)): M,l=frame(V((x,0,-.2)),V((x+t*h,0,h))); lathe([(r,0),(r*.86,h*.4),(r*.6,h*.75),(.01,h)],o,M,n=6,smooth=False)
    tube([V((.0,-.4,.1)),V((.08,-.36,.7)),V((-.02,-.3,1.2)),V((.08,-.22,1.9))],.03,la,res=1); tube([V((.55,-.33,.1)),V((.68,-.28,.7)),V((.8,-.24,1.2))],.024,la,res=1); light('POINT',(0,-1,.4),'#ff6a2a',60,.3)
def braz():
    ir=mat('iron','#5a3a5a',metal=.6,rough=.45); lathe([(.42,0),(.42,.1),(.16,.22),(.12,.8),(.2,.9),(.52,1.1),(.62,1.38),(.52,1.38),(.46,1.26)],ir); ball((0,0,1.28),(.46,.46,.14),emi('coal','#ff7a2a',4)); light('POINT',(0,-.6,1.9),'#ff9440',120,.2)
    for i in range(6): a=i/6*math.tau; limb((math.cos(a)*.56,math.sin(a)*.56,1.3),(math.cos(a)*.72,math.sin(a)*.72,1.62),[(0,.05),(1,.004)],ir,n=6)
def bones():
    b=mat('bone','#e8cdb0',rough=.6,bump=.4,scale=6,col2='#b8907a'); hole=mat('hole','#1c0a24'); ball((-.2,0,.72),(.62,.5,.55),b); limb((.1,0,.6),(1.15,0,.42),[(0,.42),(.5,.3),(1,.18)],b); limb((.0,0,.3),(1.05,0,.16),[(0,.24),(1,.12)],b); ball((.12,-.42,.86),(.17,.12,.15),hole); ball((.14,-.5,.86),.05,emi('ey','#ff8a2a',4)); ball((.98,-.17,.52),(.07,.06,.05),hole)
    for i in range(6): limb((.4+i*.12,-.24+.02*i,.36),(.42+i*.12,-.26+.02*i,.2),[(0,.045),(1,.004)],b,n=6)
    for s in (-1,1): tube([V((-.4,s*.3,1.05)),V((-.8,s*.45,1.4)),V((-.7,s*.5,1.9)),V((-.25,s*.5,2.2))],lambda t:.14*(1-t)+.01,b)
# ---- 砲彈與道具 ----
def shot(k,r):
    d=mat('d','#35304e' if k==0 else '#1c3a9a',metal=.5,rough=.28); e=emi('e','#ff8a1e' if k==0 else '#6fe8ff',5); g=mat('g','#f0a838' if k==0 else '#d2def6',metal=.8,rough=.3); ball((0,0,0),r,d); tube([V((math.cos(a)*r*1.02,-.0,math.sin(a)*r*1.02)) for a in np.linspace(0,math.tau,20)],r*.13,g)
    for a in range(3): t=a*math.tau/3+.5; tube([V((0,-r,0)),V((math.cos(t)*r*.45,-r*.93,math.sin(t)*r*.45)),V((math.cos(t+.35)*r*.8,-r*.62,math.sin(t+.35)*r*.8))],r*.09,e,res=1)
    ball((0,-r*.94,0),r*.24,e)
def mega(k):
    r=.52; d=mat('d','#3a2a4a' if k==0 else '#1c3a9a',metal=.45,rough=.32); e=emi('e','#ff7a1e' if k==0 else '#59e0ff',4.5); g=mat('g','#f0a838' if k==0 else '#d2def6',metal=.8,rough=.3); w=mat('w','#f4f0ff',rough=.4); ball((0,0,0),r,d); 
    for a in range(8): t=a*math.tau/8+.39; q=V((math.cos(t),0,math.sin(t))); limb(q*r*.9,q*r*1.27,[(0,.12),(.35,.1),(1,.005)],g,n=8)
    for s in (-1,1): obj('ey',[(s*.07,-.52,.03),(s*.36,-.42,.24),(s*.33,-.46,.03),(s*.2,-.52,-.03)],[(0,1,2,3)],e,smooth=False,solid=.04)
    obj('mo',[(-.34,-.44,-.12),(.34,-.44,-.12),(.24,-.47,-.32),(-.24,-.47,-.32)],[(0,1,2,3)],e,smooth=False,solid=.03)
    for i in range(5): x=-.26+i*.13; limb((x,-.5,-.11),(x,-.51,-.22),[(0,.06),(1,.005)],w,n=6); limb((x+.06,-.5,-.33),(x+.06,-.51,-.23),[(0,.055),(1,.005)],w,n=6)
def iceb():
    m=mat('i','#a8f0ff',rough=.08,emit='#38b4ff',es=.9,coat=1); w=mat('iw','#f0fcff',rough=.15,emit='#a8e8ff',es=.5); ball((0,0,0),.2,w)
    for a in range(8): t=a*math.tau/8; d=V((math.cos(t),-.15,math.sin(t))); M,l=frame(V((0,0,0)),d*.42); lathe([(.07,.0),(.1,.24 if a%2 else .2),(.004,.42 if a%2==0 else .33)],m,M,n=5,smooth=False)
def drill():
    s=mat('s','#d2def6',metal=.7,rough=.25); g=mat('g','#f0a838',metal=.8,rough=.3); d=mat('d','#4a4668',metal=.5,rough=.4); limb((-.42,0,0),(-.02,0,0),[(0,.14),(.15,.23),(.85,.24),(1,.26)],d); limb((-.1,0,0),(.02,0,0),[(0,.27),(1,.27)],g); limb((0,0,0),(.52,0,0),[(0,.25),(1,.01)],s)
    tube([V((.02+t*.48,math.cos(t*16)*.25*(1-t),math.sin(t*16)*.25*(1-t))) for t in np.linspace(0,.95,40)],.028,g,res=1); ball((-.44,0,0),.1,emi('e','#ff8a2a',5)); [obj('f',[V((-.4,0,z*.15)),V((-.16,0,z*.2)),V((-.46,0,z*.33))],[(0,1,2)],g,smooth=False,solid=.05) for z in (-1,1)]
def meteor(k):
    m=mat('m','#5a3040' if k==0 else '#2a3a86',rough=.9,bump=.9,scale=6,col2='#8a4a4a' if k==0 else '#4a6ac0'); e=emi('e','#ff8a22' if k==0 else '#6fe8ff',5); rock((0,0,0),(.38,.36,.36),m,disp=.4,sub=4,seed=5+k)
    for i in range(6): a=i*1.05; tube([V((math.cos(a)*.08,-.4,math.sin(a)*.08)),V((math.cos(a+.3)*.24,-.36,math.sin(a+.3)*.24)),V((math.cos(a+.1)*.38,-.2,math.sin(a+.1)*.38))],.032,e,res=1)
def heal():
    g=mat('gl','#ff5a8a',rough=.08,emit='#ff2a6a',es=.8,coat=1); go=mat('g','#f0b848',metal=.8,rough=.3); lathe([(.12,-.33),(.26,-.27),(.29,-.1),(.2,.06),(.09,.14),(.09,.22)],g); lathe([(.12,.2),(.13,.24),(.1,.28)],go); ball((0,0,.32),.075,mat('cork','#c48a58')); e=emi('c','#ffffff',4); block((0,-.3,-.12),(.07,.03,.22),e,bev=.01,jit=0,sub=1); block((0,-.3,-.12),(.22,.03,.07),e,bev=.01,jit=0,sub=1)
def crate():
    w=mat('w','#a8623c',rough=.7,bump=.5,scale=7,col2='#c8824a'); g=mat('g','#f0a838',metal=.85,rough=.32); b=mat('b','#3a2a66',rough=.6); block((0,0,0),(1.0,.8,.9),w,bev=.03,jit=.01)
    for x in (-.46,.46): block((x,0,0),(.13,.9,1.0),g,bev=.02,jit=0,sub=1)
    for z in (-.42,.42): block((0,0,z),(1.06,.9,.12),g,bev=.02,jit=0,sub=1)
    cyl=ball((0,-.4,0),(.33,.08,.33),b); tube([V((math.cos(a)*.33,-.45,math.sin(a)*.33)) for a in np.linspace(0,math.tau,20)],.04,g)
def chute():
    a_=mat('a','#ff4a5a',rough=.8); b_=mat('b','#fff0dc',rough=.8); c_=mat('c','#3f8cf0',rough=.8)
    for i in range(8):
        a0,a1=i/8*math.tau,(i+1)/8*math.tau; m=(a_,b_,c_,b_)[i%4]
        def f(u,v): a=a0+(a1-a0)*u; r=1.22*math.sin(v*1.5)*(1+.03*math.sin(u*math.pi)); return V((math.cos(a)*r,math.sin(a)*r,1.0*math.cos(v*1.5)-.35-.06*math.sin(u*math.pi)*(v>.95)))
        sheet(f,m,nu=8,nv=14,solid=.02)
    for a in np.linspace(0,math.tau,9)[:-1]: tube([V((math.cos(a)*1.2,math.sin(a)*1.2,-.28)),V((math.cos(a)*.35,math.sin(a)*.3,-.85))],.018,mat('r','#e8d8c0'),res=1)
def iceblock():
    m=mat('i','#8fe0ff',rough=.06,emit='#3aa0f0',es=.35,coat=1); w=mat('iw','#f0fcff',rough=.15,emit='#a8e8ff',es=.5); rock((0,0,0),(1.05,.5,1.0),m,disp=.18,freq=.9,sub=2,seed=3)
    for x,z,h,t in ((-.8,-.6,1.0,-.5),(.8,-.7,1.1,.5),(-.5,.6,.7,-.3),(.45,.65,.65,.35),(0,-.8,.6,0)): M,l=frame(V((x,-.3,z)),V((x+t*h,-.35,z+h*.7))); lathe([(.13,0),(.17,h*.5),(.004,h)],w if x>0 else m,M,n=5,smooth=False)
def deb(i): rock((0,0,0),[(.16,.14,.12),(.12,.12,.15),(.17,.12,.1)][i],mat('d','#b0a8c0',rough=.9,bump=.6,scale=8,col2='#807896'),disp=.4,sub=2,seed=i+2)
def wood(): block((0,0,0),(.4,.12,.16),mat('w','#a8623c',rough=.7,bump=.5,scale=9,col2='#d8924a'),bev=.02,jit=.02)
def icon(fn,k):   # 空投箱上的小圖示：同一個模型縮小重算
    fn(); bpy.context.view_layer.update()
    for o in bpy.context.scene.collection.objects:
        if o.type in('MESH','CURVE'): o.matrix_world=Matrix.Scale(k,4)@o.matrix_world
def trio():
    for i,(x,z) in enumerate(((-.27,-.2),(.27,-.2),(0,.26))):
        n=len(bpy.context.scene.collection.objects); shot(0,.27); bpy.context.view_layer.update()
        for o in list(bpy.context.scene.collection.objects)[n:]: o.matrix_world=T((x,0,z))@o.matrix_world
ONE=dict(icontriple=lambda:icon(trio,.5),iconmega=lambda:icon(lambda:mega(0),.42),iconice=lambda:icon(iceb,.62),icondrill=lambda:icon(drill,.5),iconheal=lambda:icon(heal,.75),tree=tree,ruin=ruin,lamp=lamp,pine=pine,icicle=icicle,totem=totem,spire=spire,brazier=braz,bones=bones,ice=iceb,drill=drill,heal=heal,crate=crate,chute=chute,block=iceblock,wood=wood)
if __name__=='__main__':
    n,out=sys.argv[1],sys.argv[2]; b=n.rstrip('0123456789'); k=int(n[len(b):] or 0); far=b in('sky','mid')
    fn=ONE.get(n) or dict(sky=sky,mid=mid,soil=soil,top=top,ball=lambda k:shot(k,.27),mega=mega,meteor=meteor,deb=deb)[b]
    render(n,out,SIZE[n],(lambda:fn(k)) if n not in ONE else fn,far,b=='sky',1.5)
