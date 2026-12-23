"""python g15_sea.py <名稱> <out.exr>：大魚吃小魚（game15）的沉沒古城海底"""
import sys; from env import *
SIZE=dict(far=(1040,520,0,1.2),ruin=(1040,460,0,3.4),floor=(1040,110,0,-.55),reef=(140,120,0,1.05),reefF=(140,60,0,.35),kelpA=(70,190,0,2.2),kelpB=(60,120,0,1.35),bubble=(48,48,0,0))
def fogm(name,top,bot,z0,z1):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); q=N.new('ShaderNodeMapRange'); q.inputs[1].default_value=z0; q.inputs[2].default_value=z1; L.new(s.outputs[2],q.inputs[0])
    c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color=hexc(bot); c.color_ramp.elements[1].color=hexc(top); L.new(q.outputs[0],c.inputs[0]); e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0]); return m
def far():
    def poly(p,y,m): z0=-y*.158; obj('p',[(x,y,z+z0) for x,z in p],[tuple(range(len(p)))],m,smooth=False)
    def bx(x,w,z0,z1,y,m): poly([(x-w,z0),(x+w,z0),(x+w,z1),(x-w,z1)],y,m)
    for k,(y,a,b,h0,win) in enumerate([(30,'#3a5cae','#2c4a9c',1,None),(22,'#2f4796','#253b88',.8,'#5f9fd8'),(14,'#263578','#1e2d70',.62,'#6fc0e0')]):
        m=fogm(f'a{k}',a,b,-6-y*.158,5-y*.158); dk=fogm(f'd{k}',b,b,-6,5); lit=emi(f'w{k}',win,.55) if win else dk
        rr=random.Random(40+k); x=-13.5
        poly([(-13.5,-6)]+[(-13.5+i*.5,-3.6+h0*(1.1*noise.noise(V((i*.13,k*5,0)))+.4*noise.noise(V((i*.6,k*9,0))))+(1-h0)*-.8) for i in range(55)]+[(13.5,-6)],y-.5,m)
        while x<13.5:
            t=rr.choice('ctadt'); w=rr.uniform(.5,1.1)*(1+.3*(1-h0)); H=(rr.uniform(2.0,6.2) if t!='a' else rr.uniform(2,3.4))*h0*(.55+.6*(abs(x)/13)**1.2+.1); b0=-5
            if t=='c':   # 斷柱列
                for i in range(3): hh=b0+H*(1-.23*((i*7+k)%3))+2.2; bx(x+i*w*.9,w*.2,b0,hh,y,m); bx(x+i*w*.9,w*.3,hh-.2,hh,y-.1,m)
                x+=w*2.4
            elif t=='a': # 拱橋
                c=x+w*1.6; r=w*1.1; top=b0+H+1.8; pts=[(c-w*1.7,b0),(c-w*1.7,top),(c+w*1.7,top),(c+w*1.7,b0),(c+r,b0)]+[(c+math.cos(q)*r,top-r-.35+math.sin(q)*r) for q in np.linspace(0,math.pi,10)]+[(c-r,b0)]; poly(pts,y,m); x+=w*3.6
            elif t=='d': # 圓頂
                c=x+w*1.2; top=b0+H+1.4; bx(c,w*1.2,b0,top,y,m); poly([(c+math.cos(q)*w*1.25,top+math.sin(q)*w*1.2) for q in np.linspace(0,math.pi,12)],y,m); bx(c,.06,top+w,top+w*2.1,y,m)
                for i in (-1,0,1): bx(c+i*w*.6,w*.13,top-1.1,top-.5,y-.2,lit)
                x+=w*3
            else:        # 高塔
                top=b0+H+2.6; tilt=rr.uniform(-.25,.25); c=x+w; poly([(c-w*.62,b0),(c+w*.62,b0),(c+w*.5+tilt,top),(c-w*.5+tilt,top)],y,m); poly([(c-w*.75+tilt,top),(c+w*.75+tilt,top),(c+w*.75+tilt,top+.25),(c+tilt*1.6,top+w*2.2),(c-w*.75+tilt,top+.25)],y-.1,m)
                for i in range(3):
                    if rr.random()<.75: bx(c+tilt*(1-i*.25),w*.13,top-.9-i*1.2,top-.4-i*1.2,y-.2,lit)
                x+=w*2.4
            x+=rr.uniform(.1,.9)
def coral(x,y,z,k,c,kind=0,es=.25):
    m=mat('cor'+c,c,rough=.55,emit=c,es=es,sss=.1)
    if kind==0:   # 鹿角
        def br(p,d,l,r,n):
            q=p+d*l; limb(p,q,[(0,r),(1,r*.75)],m,n=10); ball(q,r*.78,m,seg=8)
            if n:
                for s in (-1,1): e=(d+V((s*R.uniform(.45,.9),R.uniform(-.3,.3),R.uniform(-.05,.3)))).normalized(); br(q,e,l*R.uniform(.6,.85),r*.72,n-1)
        br(V((x,y,z-.05)),V((R.uniform(-.2,.2),0,1)).normalized(),.36*k,.095*k,3)
    elif kind==1: # 扇形
        for i in range(9): a=(i/8-.5)*2.1; L=k*(1.05-.25*abs(a)); tube([V((x,y,z)),V((x+math.sin(a)*L*.5,y,z+math.cos(a)*L*.5)),V((x+math.sin(a*1.15)*L,y+R.uniform(-.05,.05),z+math.cos(a*1.15)*L))],lambda u:.045*k*(1.3-u*.7),m,res=1)
        for j in (.4,.62,.84): tube([V((x+math.sin((i/10-.5)*2.2)*k*j,y,z+math.cos((i/10-.5)*2.2)*k*j)) for i in range(11)],.022*k,m,res=1)
    elif kind==2: # 腦紋
        rock((x,y,z+.12*k),(.42*k,.36*k,.3*k),mat('br'+c,c,rough=.7,bump=1,scale=14,emit=c,es=es*.5),disp=.12,sub=4,seed=x)
    else:         # 管狀
        for i in range(5): a=R.uniform(-.35,.35); h=R.uniform(.4,1)*k; M,_=frame(V((x+(i-2)*.14*k,y+R.uniform(-.15,.15),z-.05)),V((x+(i-2)*.14*k+a*h*.5,y,z+h))); lathe([(.05*k,0),(.075*k,h*.6),(.11*k,h),(.08*k,h),(.05*k,h*.7)],m,M,n=12)
def sst(): return mat('sst','#34508a',rough=.85,bump=.8,scale=3,col2='#4a70a6',moss='#2f8a86',edge='#8ab4d8')
def column(x,y,z,h,r,broken,tilt=0):
    st=sst(); M=Matrix.Translation((x,y,z))@Matrix.Rotation(tilt,4,'Y'); q=0
    while q<h:
        hh=R.uniform(.8,1.1); n=36; prof=[(r*.96,0),(r,.04),(r*.98,hh-.05),(r*.94,hh)]; vs=[];fs=[]
        for rr,zz in prof:
            for i in range(n): a=i/n*math.tau; f=1-.09*(.5+.5*math.cos(a*12)); vs.append((math.cos(a)*rr*f,math.sin(a)*rr*f,zz+q))
        for j in range(3):
            for i in range(n): fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        fs.append(tuple(3*n+i for i in range(n))); obj('c',vs,fs,st,M=M); q+=hh
    top=M@V((0,0,q))
    if broken: rock(top,(r,r,.28),st,disp=.45,sub=4,seed=x)
    else: block(top+V((0,0,.14)),(r*2.9,r*2.7,.3),st,bev=.05); block(top+V((0,0,-.12)),(r*2.4,r*2.3,.2),st,bev=.05)
    block((x,y,z+.14),(r*3,r*2.8,.34),st,bev=.06); return top
def ruin():
    st=sst(); gl=emi('gl','#4fe8ff',1.7); 
    for x,h,b,t in ((-10.8,6.2,0,0),(-8.2,4.4,1,0),(-5.6,2.0,1,.08),(5.4,2.6,1,-.06),(8.0,6.4,0,0),(10.7,5.4,0,0)): column(x,2.6,0,h,.55,b,t)
    block((9.35,2.6,7.05),(4.6,1.4,.7),st,bev=.08,jit=.06); block((-10.9,2.6,7.2),(3.0,1.4,.7),st,bev=.08,jit=.06)
    # 中央巨石像：半埋的海神頭像
    f=mat('stat','#3c5a92',rough=.8,bump=.6,scale=4,col2='#5580b0',edge='#90bcdc',moss='#2f8a86'); c=V((0,3.4,1.5)); ball(c,(1.75,1.5,2.0),f); ball(c+V((0,-1.45,-.15)),(.26,.42,.62),f); 
    for s in (-1,1): ball(c+V((s*.68,-1.12,.35)),(.44,.4,.22),mat('soc','#101a48',rough=.9)); ball(c+V((s*.68,-1.36,.33)),.12,emi('eye','#6ff4ff',3)); limb(c+V((s*1.2,-1.05,.62)),c+V((s*.2,-1.5,.55)),[(0,.1),(.5,.19),(1,.14)],f); limb(c+V((s*.1,-1.45,-.72)),c+V((s*.75,-1.2,-.95)),[(0,.14),(1,.04)],f)
    for i in range(9): a=(i/8-.5)*2.5; p=c+V((math.sin(a)*1.25,-.9+abs(a)*.25,-1.0-.2*math.cos(a))); tube([p,p+V((math.sin(a)*.2,-.2,-.5)),p+V((math.sin(a)*.4+.12*math.sin(i*2),-.1,-1.2))],lambda u:.2*(1.15-u),f,res=2)
    lathe([(1.62,0),(1.72,.1),(1.7,.35),(1.55,.4)],mat('crown','#b88a4a',metal=.7,rough=.45,bump=.4),Matrix.Translation(c+V((0,0,1.05))),sy=.9); 
    for i in range(7): a=(i/6-.5)*2.6; p=c+V((math.sin(a)*1.62,-math.cos(a)*1.42,1.42)); limb(p,p+V((math.sin(a)*.18,0,.75 if i%2 else 1.05)),[(0,.2),(.4,.14),(1,.01)],mat('crown','#b88a4a'))
    light('POINT',(0,1.0,2.2),'#4fe8ff',90,.6)
    # 沉船船首
    wd=mat('wood','#5a4a72',rough=.85,bump=.9,scale=5,col2='#7a6290',moss='#2f7a80'); 
    def hull(u,v): z=v*2.3; k=.35+.65*v**.6; return V((3.0+u*4.4+.5*v*u,2.1-(1-u**2.2)*1.0*k,z-.35+.55*u*u))
    for j in range(6): sheet(lambda u,v:hull(u,(j+v*.93)/6),wd,nu=26,nv=3,solid=.09,sub=0)
    for q in (.1,.35,.6,.82): tube([hull(q,v)+V((0,-.08,0)) for v in np.linspace(0,1,6)],.07,wd,res=1)
    limb(hull(1,1),hull(1,1)+V((1.6,0,.7)),[(0,.11),(1,.05)],wd); tube([V((4.2,2.4,1.6)),V((4.5,2.4,5.2))],.12,wd); tube([V((3.3,2.35,4.0)),V((5.7,2.35,4.4))],.07,wd)
    sheet(lambda u,v:V((3.4+u*2.2+.1*math.sin(v*6),2.3-.35*math.sin(u*3.1)*math.sin(v*3),4.1+u*.36-v*(1.9-.6*abs(math.sin(u*7))))),mat('sail','#6a6aa8',rough=.9,sss=.2),nu=20,nv=14,solid=.03)
    for x in np.arange(-13,13,1.5): rock((x,2.2+R.uniform(-.3,.3),-.35),(1.0,.8,.7),st,disp=.45,sub=4,seed=x)
    for x,k,c,t in ((-9.5,1.1,'#d05a9a',1),(-6.9,1.0,'#7a5ae0',0),(-4.0,.8,'#e08a5a',3),(2.4,.8,'#d05a9a',0),(6.9,1.1,'#5a8ae0',1),(9.4,1.0,'#d05a9a',3),(-12.2,1.0,'#5a8ae0',3),(12.2,1.1,'#7a5ae0',1)): coral(x,1.4,.1,k,c,t,.12)
def floor():
    sd=mat('sand','#5a78b0',rough=.95,bump=.5,scale=7,col2='#86a2cc'); st=mat('fst','#22306c',rough=.9,bump=.9,scale=3,col2='#34508c',edge='#6f98cc')
    vs=[(-13+i*.2,-1.3+j*.2,.09*noise.noise(V((i*.12,j*.2,1)))+.05*math.sin(i*.9+j*.8)) for j in range(20) for i in range(131)]; obj('s',vs,[(j*131+i,j*131+i+1,(j+1)*131+i+1,(j+1)*131+i) for j in range(19) for i in range(130)],sd)
    x=-13
    while x<13: w=R.uniform(.7,1.3); rock((x+w/2,-1.35,-.55),(w*.68,.5,.52),st,disp=.35,sub=4,seed=x); rock((x+w/2,-1.5,-1.25),(w*.7,.5,.5),st,disp=.4,sub=4,seed=x+3); x+=w
    P=['#ff6aa8','#ff9a4a','#9a6aff','#4fd8c8','#ffd45a']
    for i,(x,k,t) in enumerate(((-11.6,.7,0),(-10.2,.7,2),(-5.0,.65,3),(-3.6,.6,0),(-2.2,.55,2),(-.6,.6,1),(1.0,.5,3),(2.4,.65,0),(4.1,.6,2),(5.2,.7,1),(9.9,.7,3),(11.2,.75,0),(12.2,.6,2),(-12.6,.6,1))): coral(x,-.6+R.uniform(-.3,.5),.0,k,P[(i*3)%5],t,.3)
    wd=mat('chw','#8a4a3a',rough=.7,bump=.6); go=mat('gold','#ffb83a',metal=.7,rough=.3,emit='#ff9a1a',es=.25); block((3.2,-.5,.22),(.8,.5,.42),wd,bev=.04,rot=.2); block((3.2,-.28,.55),(.8,.12,.4),wd,bev=.05,rot=.2)
    for q in (-.3,.3): block((3.2+q,-.55,.22),(.08,.54,.46),go,bev=.01,jit=0,rot=.2)
    for _ in range(26): ball((3.2+R.gauss(0,.35),-.6+R.gauss(0,.15),.42+R.uniform(-.1,.08)),(.07,.07,.03),go,rot=(R.random(),R.random(),0),seg=8)
    for _ in range(12): x=R.uniform(-12.5,12.5); ball((x,-1.0,.03),(.1,.1,.05),mat('shell','#ffd8e8',rough=.4),seg=8)
def anem(front):
    pk=[mat('an%d'%i,c,rough=.35,emit=c,es=.35,sss=.3) for i,c in enumerate(('#ff5aa0','#ff8ac0','#d03a9a'))]; tip=emi('antip','#fff0b8',1.5); bs=mat('anb','#7a2a7a',rough=.7,bump=.6)
    rock((0,.1,-.05),(1.35,.6,.35),bs,disp=.25,sub=4,seed=2)
    n=30 if not front else 15
    for i in range(n):
        a=(i/(n-1)-.5)*2.7; L=(R.uniform(1.55,2.05) if not front else R.uniform(.55,.95)); y=.3+R.uniform(-.2,.4) if not front else -.55+R.uniform(-.15,.1); b=V((math.sin(a)*.95,y,.12)); d=V((math.sin(a)*.75,0,math.cos(a*.75))); s=R.uniform(-.25,.25)
        p=[b,b+d*L*.4+V((s*.4,0,0)),b+d*L*.75+V((-s*.3,0,0)),b+d*L+V((s,0,0))]; tube(p,lambda u:.10*(1.15-.5*u),pk[i%3],res=2); ball(p[-1],.095,tip,seg=10)
def kelp(h,n,c1,c2):
    m=mat('ke'+c1,c1,rough=.5,emit=c1,es=.12); m2=mat('ke'+c2,c2,rough=.5,emit=c2,es=.2)
    for k in range(n):
        x0=(k-(n-1)/2)*.42; hh=h*R.uniform(.7,1); f=lambda z,x0=x0,k=k:V((x0*(1+.2*z/h)+.13*math.sin(z*1.7+k*2),k*.1,z)); tube([f(z) for z in np.linspace(-.1,hh,8)],lambda u:.05*(1.1-u*.7),m,res=1); z=.25; s=1
        while z<hh:
            p=f(z); L=.42*(1.1-.5*z/hh); obj('l',[p,p+V((s*L*.4,-.06,.16)),p+V((s*L,-.02,.30)),p+V((s*L*.55,-.05,.02))],[(0,1,2,3)],m2 if (s>0) else m,smooth=False,solid=.02); z+=.17; s=-s
def bubble():
    g=mat('bub','#7fdcff',rough=.05,emit='#4fb8ff',es=.5,coat=1); bpy.ops.mesh.primitive_torus_add(rotation=(math.pi/2,0,0),major_radius=.46,minor_radius=.045); bpy.context.object.data.materials.append(g); ball((-.17,-.3,.2),(.11,.05,.08),emi('hl','#ffffff',3),rot=(0,-.6,0)); ball((.2,-.3,-.22),(.05,.05,.05),emi('hl','#ffffff',3))
if __name__=='__main__':
    n,out=sys.argv[1:3]; B=dict(far=far,ruin=ruin,floor=floor,reef=lambda:anem(0),reefF=lambda:anem(1),kelpA=lambda:kelp(4.2,3,'#1f8a6a','#5fd08a'),kelpB=lambda:kelp(2.5,3,'#3a5ac0','#6fb0f0'),bubble=bubble)
    render(n,out,SIZE[n],B[n],key=.75 if n=='ruin' else 1.5)
