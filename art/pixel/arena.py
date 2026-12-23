"""python arena.py <名稱> <out.exr>：雙人格鬥（game20）的月下古鬥場與道具"""
import sys; from env import *
SIZE=dict(floor=(1000,110,0,-.75),stand=(1000,300,0,3.35),pillar=(90,260,0,3.0),far=(1100,420,0,4.6),crowd=(192,28,0,.35),bun=(32,28,0,0),chi=(28,34,0,0),chili=(28,32,0,0),rock1=(48,44,0,0),rock2=(48,44,0,0),rock3=(48,44,0,0))
def slab(): return mat('slab','#4d5478',rough=.75,bump=.7,scale=3,col2='#6c7298',edge='#b8bfe0')
def dark(): return mat('dkst','#2c2f52',rough=.9,bump=.9,scale=2.4,col2='#434775',edge='#7d83b8')
def rune(M,k,m):
    q=[(-.5,0),(0,.8),(.5,0),(0,-.8)]
    for i in range(4): a,b=V((q[i][0]*k,0,q[i][1]*k)),V((q[(i+1)%4][0]*k,0,q[(i+1)%4][1]*k)); tube([M@a,M@b],.022,m,res=1)
    tube([M@V((0,0,-.35*k)),M@V((0,0,.35*k))],.022,m,res=1)
def floor():
    st=slab(); dk=dark(); gl=emi('gl','#4fc8ff',2.4); go=mat('gold','#c88a3c',metal=.8,rough=.4)
    for y,h in ((-.55,1.0),(.55,1.1),(1.75,1.2)):
        x=-12.6+R.uniform(-.6,0)
        while x<12.6: w=R.uniform(1.3,2.0); block((x+w/2,y,-.14),(w-.035,h-.03,.28),st,bev=.025,jit=.008,sub=3); x+=w
    x=-12.7
    while x<12.7: w=1.27; block((x+w/2,-1.0,-.62),(w-.04,.5,.62),dk,bev=.05,jit=.03); x+=w
    block((0,-1.1,-.31),(25.6,.36,.09),go,bev=.02,jit=0,sub=1)
    x=-13
    while x<13: w=R.uniform(1.2,2.2); block((x+w/2,-.9,-1.25),(w-.05,.5,.6),dk,bev=.07,jit=.06); x+=w
    for i in range(9):
        x=(i-4)*2.54; rune(Matrix.Translation((x,-1.27,-.62)),.21,gl)
    for i in range(10):   # 裂痕
        x=R.uniform(-12,12); p=V((x,-1.262,-.36)); pts=[p]
        for k in range(4): p=p+V((R.uniform(-.13,.13),0,-R.uniform(.06,.16))); pts.append(p)
        for a,b in zip(pts,pts[1:]): tube([a,b],.014,mat('crk','#0e0c22'),res=1)
    for _ in range(22): x=R.uniform(-12.4,12.4); rock((x,-1.15,-.95+R.uniform(-.1,.1)),(.1,.08,.07),dk,sub=2,seed=x)
def brazier(x,y,z,k=1):
    ir=mat('iron','#4a4668',metal=.6,rough=.45); lathe([(.3,0),(.3,.1),(.1,.2),(.09,.9),(.16,1.0),(.42,1.2),(.5,1.45),(.42,1.45),(.38,1.36)],ir,Matrix.Translation((x,y,z))@Matrix.Scale(k,4)); light('POINT',(x,y-.6,z+1.9*k),'#ff9440',160,.2)
    ball((x,y,z+1.38*k),(.36*k,.36*k,.1*k),emi('coal','#ff7a2a',4))
def banner(x,y,z,l,c,t=0):
    m=mat('ban'+c,c,rough=.9); go=mat('gold','#c88a3c',metal=.8,rough=.4)
    def f(u,v): w=.55*(1-.0*v); s=(u-.5)*2; return V((x+s*w+.05*math.sin(v*5+x),y+.09*math.sin(s*5+v*4+x),z-v*l+(.32*abs(s) if v>.96 else 0)))
    sheet(f,m,nu=18,nv=26,solid=.03); tube([V((x-.68,y,z+.03)),V((x+.68,y,z+.03))],.05,go)
    e=emi('em'+c,'#ffd48a',.55); M=Matrix.Translation((x,y-.16,z-l*.42)); rune(M,.36,e)
def stand():
    st=dark(); s2=slab(); go=mat('gold','#c88a3c',metal=.8,rough=.4)
    # 階梯看台：中央低、兩側高
    for r_,(y,z) in enumerate([(1.2,.45),(2.2,1.15),(3.2,1.85)]):
        x=-13
        while x<13:
            w=R.uniform(1.3,2.2); c=x+w/2
            if r_==0 or abs(c)>(3.2+r_*1.1): block((c,y,z-.35),(w-.05,1.0,.72),st if (r_%2==0) else st,bev=.06,jit=.05,sub=3)
            x+=w
    block((0,.72,.86),(26,.3,.12),s2,bev=.03,jit=.0,sub=1)
    for x,h,b in ((-11.3,5.4,0),(-8.1,4.0,1),(-5.2,2.9,1),(5.0,3.4,1),(8.2,5.6,0),(11.4,4.2,1)): 
        import env; o=env.stone2; env.stone2=dark; pillar(x,2.9,h,r=.46,broken=b); env.stone2=o
    # 橫樑與戰旗
    block((-9.7,2.9,6.1),(4.4,1.0,.5),st,bev=.06,jit=.05); block((9.9,2.9,6.3),(4.6,1.0,.5),st,bev=.06,jit=.05)
    banner(-9.7,2.2,5.75,2.7,'#8a2450'); banner(9.8,2.2,5.95,2.7,'#2a4a9a'); banner(-6.6,.55,1.0,1.0,'#8a2450'); banner(6.6,.55,1.0,1.0,'#2a4a9a')
    for x in (-3.5,3.5): brazier(x,.6,.0,1.05)
    for x in (-12.2,12.2): brazier(x,.6,.9,1)
    grass(-12.5,12.5,.4,.7,.0,120,.2); 
    for _ in range(18): x=R.uniform(-12.4,12.4); vine(x,.66,.8,R.uniform(.3,.8)) if abs(x)>4 else None
def pil():
    st=slab(); dk=dark(); ir=mat('iron','#5b5870',metal=.7,rough=.4); gl=emi('gl','#4fc8ff',2.4); block((0,0,.3),(1.7,1.5,.6),dk,bev=.08,jit=.04); block((0,0,.75),(1.4,1.25,.32),st,bev=.06,jit=.03); z=.9
    while z<4.0: h=R.uniform(.75,1.0); block((0,0,z+h/2),(1.08+R.uniform(-.04,.04),1.0,h-.03),st if int(z*3)%2 else dk,bev=.07,jit=.045); z+=h
    block((0,0,z+.18),(1.6,1.45,.36),dk,bev=.07,jit=.03); block((0,0,z+.5),(1.2,1.1,.3),st,bev=.06,jit=.03); rock((0,0,z+.9),(.35,.35,.5),mat('cry','#2fb8ff',rough=.1,emit='#1f9dff',es=1.2),disp=.2,sub=2,seed=3); light('POINT',(0,-1.2,z+.9),'#3fb4ff',60,.3)
    rune(Matrix.Translation((0,-.56,2.7)),.4,gl)
    for z0,s in ((1.9,1),(3.6,-1)):   # 纏繞的鎖鏈
        for i in range(11): a=-1.35+i*.27; M=Matrix.Translation((a*.55,-.60-.06*math.cos(a),z0+s*a*.32))@Matrix.Rotation(-s*.35,4,'Y')@Matrix.Rotation(math.pi/2*(i%2)*.8,4,'X'); tube([M@V((math.cos(t)*.13,0,math.sin(t)*.075)) for t in np.linspace(0,math.tau,9)],.036,ir,res=1)
def fog(name,top,bot,z0,z1):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); q=N.new('ShaderNodeMapRange'); q.inputs[1].default_value=z0; q.inputs[2].default_value=z1; L.new(s.outputs[2],q.inputs[0])
    c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color=hexc(bot); c.color_ramp.elements[1].color=hexc(top); L.new(q.outputs[0],c.inputs[0]); e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0]); return m
def far():
    memo={}
    def flat(n,c,s=1):   # 下方起霧，往上才顯出顏色
        k='fgh'.index(n[0]); b=int(n[1]); 
        if n not in memo: memo[n]=fog(n,c,['#8a5aa6','#6a4696','#4a3480'][b],-5.5+b,1.5-b*.5)
        return memo[n]
    layers=[('#5a4a94',26,5.6,1.0),('#463a80',18,4.0,.8),('#332c68',10,2.5,.65)]
    lit=emi('win','#e08a78',.62)
    for k,(c,y,h,_) in enumerate(layers):
        m=flat(f'f{k}',c); m2=flat(f'g{k}',['#6e5aa6','#574894','#40387c'][k]); hole=flat(f'h{k}',['#4a3c84','#382e70','#272258'][k]); n=[25,19,13][k]; W=29/n
        for i in range(n):
            x=-14.5+W*(i+.5); u=abs(x)/14.5; top=h*(.62+.6*u*u)+(.35 if (i*7+k)%5==0 else 0)-(.9 if (i*5+k)%11==3 else 0)
            obj('w',[(x-W/2-.01,y,-3),(x+W/2+.01,y,-3),(x+W/2+.01,y,top),(x-W/2-.01,y,top)],[(0,1,2,3)],m,smooth=False); obj('t',[(x-W/2-.02,y-.1,top-.16),(x+W/2+.02,y-.1,top-.16),(x+W/2+.02,y-.1,top+.05),(x-W/2-.02,y-.1,top+.05)],[(0,1,2,3)],m2,smooth=False)
            for lv in range(1 if k==2 else 2):
                z=top-.55-lv*1.35; w=W*.28; a=[(x+math.cos(t)*w,y-.2,z+math.sin(t)*w) for t in np.linspace(0,math.pi,9)]; obj('a',a+[(x-w,y-.2,z-.65),(x+w,y-.2,z-.65)],[tuple(range(11))],hole if (i*3+lv*5+k)%9 else lit,smooth=False)
    for x,h,k in ((-11.2,8.6,0),(-6.4,6.6,0),(7.6,7.4,0),(12.2,8.9,0),(3.6,5.9,0)):
        m=flat('f0','#5a4a94'); m2=flat('g0','#6e5aa6'); w=.62; y=27; obj('tw',[(x-w,y,-3),(x+w,y,-3),(x+w*.85,y,h),(x-w*.85,y,h)],[(0,1,2,3)],m,smooth=False); obj('tc',[(x-w*1.3,y-.1,h),(x+w*1.3,y-.1,h),(x+w*1.3,y-.1,h+.3),(x,y-.1,h+1.9),(x-w*1.3,y-.1,h+.3)],[(0,1,2,3,4)],m2,smooth=False); obj('wi',[(x-.13,y-.2,h-1.1),(x+.13,y-.2,h-1.1),(x+.13,y-.2,h-.55),(x-.13,y-.2,h-.55)],[(0,1,2,3)],lit,smooth=False)
def far2():
    far()
    for o in bpy.context.scene.collection.objects:
        if o.type=='MESH':
            for v in o.data.vertices: v.co.z-=v.co.y*.158
def crowd():
    ms=[mat('c%d'%i,c,rough=.9) for i,c in enumerate(['#4a3f7a','#3f4a86','#5a3f74','#3a3a70'])]
    for i in range(8):
        k=i//2; f=i%2; x=(i-3.5)*.6; m=ms[k]; h=(.32,.37,.28,.34)[k]; dz=.05*f
        limb((x,0,-.05),(x,0,h+dz),[(0,.17),(.6,.15),(1,.08)],m); ball((x,0,h+.08+dz),.1,m)
        if k==0: limb((x-.04,0,h+.12+dz),(x,0,h+.3+dz),[(0,.09),(1,.005)],m)
        if k==1: [limb((x+s*.06,0,h+.13+dz),(x+s*.13,0,h+.25+dz),[(0,.04),(1,.005)],m) for s in(-1,1)]
        if k==3: ball((x,0,h+.15+dz),(.15,.12,.04),m)
        for s in (-1,1):
            if f or (k==2 and s>0): limb((x+s*.12,0,h-.06+dz),(x+s*.2,-.02,h+.22),[(0,.045),(1,.04)],m)
            else: limb((x+s*.12,0,h-.06),(x+s*.17,-.02,.08),[(0,.045),(1,.04)],m)
def bun():
    m=mat('dough','#ffe6c4',rough=.55,sss=.2); m2=mat('d2','#e8b98a',rough=.6); lathe([(.24,-.2),(.33,-.1),(.31,.05),(.2,.16),(.06,.22)],m); 
    for i in range(8): a=i/8*math.tau; tube([V((math.cos(a)*.29,math.sin(a)*.29,.05)),V((math.cos(a+.3)*.17,math.sin(a+.3)*.17,.18)),V((math.cos(a+.6)*.03,math.sin(a+.6)*.03,.25))],.02,m2,res=1)
    ball((0,0,.22),.06,m2); lathe([(.26,-.27),(.36,-.24),(.36,-.18),(.24,-.18)],mat('paper','#c23a4a',rough=.7))
def chi():
    g=mat('glass','#7a5cff',rough=.08,emit='#5a3cff',es=.9,coat=1); go=mat('gold','#f0b848',metal=.8,rough=.3); lathe([(.1,-.33),(.24,-.29),(.28,-.12),(.23,.06),(.1,.16),(.09,.24)],g); lathe([(.12,.2),(.13,.24),(.11,.28)],go); limb((0,0,.27),(0,0,.36),[(0,.07),(1,.09)],mat('cork','#c48a58')); lathe([(.255,-.31),(.27,-.27),(.24,-.25)],go)
    obj('b',[(-.04,-.29,.0),(.1,-.29,.0),(.02,-.29,-.09),(.09,-.29,-.09),(-.06,-.3,-.26),(-.01,-.3,-.13),(-.09,-.29,-.12)],[(0,1,2,3,4,5,6)],emi('bo','#c8f6ff',5),smooth=False)
def chili():
    m=mat('chil','#ff3a24',rough=.2,coat=1,emit='#ff2a10',es=.35); g=mat('stem','#5aa83a',rough=.5); tube([V((-.05,0,.18)),V((.1,0,.12)),V((.13,0,-.08)),V((-.0,0,-.24)),V((-.2,0,-.33))],lambda q:.14*(1-q)**.6+.012,m); ball((-.05,0,.19),(.12,.11,.06),g); tube([V((-.05,0,.2)),V((-.08,0,.3)),V((-.0,0,.36))],.03,g,res=2)
    for x,z,h in ((-.2,.0,.24),(.24,.05,.26),(.16,-.24,.16)): limb((x,.1,z),(x+.03,.1,z+h),[(0,.03),(.35,.075),(1,.004)],emi('fl','#ffa02a',2.2))
def boulder(i):
    d=dark(); m=mat('bou','#8a6a5a',rough=.9,bump=.8,scale=6,col2='#5a4660',edge='#e0b890'); rock((0,0,0),[(.44,.4,.4),(.5,.36,.32),(.36,.36,.42)][i],m,disp=.35,sub=3,seed=i*4+2)
    for q in range(2): tube([V((-.2+q*.25,-.42,.2)),V((-.05+q*.2,-.45,.02)),V((-.14+q*.2,-.42,-.18))],.022,emi('mg','#ffb04a',4),res=1)
if __name__=='__main__':
    n,out=sys.argv[1],sys.argv[2]; B=dict(floor=floor,stand=stand,pillar=pil,far=far2,crowd=crowd,bun=bun,chi=chi,chili=chili,rock1=lambda:boulder(0),rock2=lambda:boulder(1),rock3=lambda:boulder(2))
    render(n,out,SIZE[n],B[n],key=1.0 if n=='stand' else 1.7)
