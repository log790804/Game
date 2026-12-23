"""python g13_garden.py <名稱> <out.exr>：五子棋（game13）的月夜櫻庭、棋盤、棋子與道具。
俯角 45 度左右，讓棋盤一格剛好是 24 x 17 像素。"""
import sys; from env import *; import env
from rig import within,T,Rx,Ry,Rz
ELEV=math.asin(17/24); S_,C_=math.sin(ELEV),math.cos(ELEV)
# 寬、高（像素）、畫面中心的畫面座標 x、y（公尺，棋盤正中央為原點）、俯角
SIZE=dict(ground=(1020,600,0,.55,ELEV),board=(430,356,0,-.35,ELEV),black=(32,30,0,0,ELEV),white=(32,30,0,0,ELEV),seal=(32,36,0,.12,ELEV),crater=(32,28,0,0,ELEV),icon_seal=(40,40,0,0,.2),icon_smash=(40,40,0,0,.2),icon_rush=(40,40,0,0,.2),icon_push=(40,40,0,0,.2))
BZ=.95   # 棋盤面高度：畫面座標 0 對應盤面中央
GY=-BZ*C_/S_
def gp(sx,sy): return (sx,(sy/S_)+0.0)   # 畫面座標 → 地面 y（z=0）
def petals(c,r,n,s,mats,flat=.75):
    """一團櫻花：表面撒滿小花瓣，越上面越亮"""
    buf=[([],[]) for _ in mats]
    for _ in range(n):
        d=V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(); q=V(c)+V((d.x*r,d.y*r,d.z*r*flat))*R.uniform(.72,1.06)
        t=d.z*.5+d.y*-.15+R.uniform(-.35,.35); k=0 if t>.38 else 1 if t>.05 else 2 if t>-.3 else 3
        a=V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(); u=(d+a*.8).normalized(); v=u.cross(a).normalized(); w=u.cross(v); z=s*R.uniform(.7,1.3); vs,fs=buf[k]; i=len(vs)
        vs+=[q-v*z-w*z*.6,q+v*z-w*z*.6,q+v*z*.7+w*z,q-v*z*.7+w*z]; fs.append((i,i+1,i+2,i+3))
    for (vs,fs),m in zip(buf,mats):
        if vs: obj('pt',vs,fs,m,smooth=False)
def pinks(): return [mat('pk%d'%i,c,rough=.7,sss=.1,emit=c,es=e) for i,(c,e) in enumerate([('#ffd0e0',.10),('#f790b8',.07),('#c85a96',.05),('#7a3a80',.04)])]
def sakura(x,y,k=1,flip=1):
    bk=mat('bark','#4a3448',rough=.9,bump=.8,scale=5,col2='#2e2238',edge='#8a6a80'); P=lambda a,b,c:V((x+a*k*flip,y+b*k,c*k))
    tube([P(0,0,-.1),P(.12,0,.8),P(-.1,.05,1.6),P(.15,0,2.5)],lambda q:(.36-.18*q)*k,bk,res=3)
    for a,b,c in ((-1.5,.1,3.0),(1.5,-.2,3.1),(.2,.6,3.7),(-.7,-.7,2.7)): tube([P(0,.02,1.7),P(a*.4,b*.4,2.2),P(a*.8,b*.8,c*.9),P(a,b,c)],lambda q:(.17-.12*q)*k,bk,res=2)
    for i in range(5): a=i*1.26; tube([P(0,0,.2),P(math.cos(a)*.35,math.sin(a)*.3,.08),P(math.cos(a)*.75,math.sin(a)*.6,-.05),P(math.cos(a)*.9,math.sin(a)*.7,-.1)],lambda q:(.15-.1*q)*k,bk,res=2)
    ms=pinks()
    for a,b,c,r in ((-1.5,.1,3.1,1.0),(1.5,-.2,3.2,1.05),(.1,.5,3.9,1.15),(-.7,-.8,2.8,.75),(.8,-.8,2.75,.7),(-2.2,-.2,2.6,.62),(2.25,-.1,2.6,.6)): petals(P(a,b,c),r*k,int(900*r*r*k),.075,ms)
def tallstone(x,y,k=1):
    st=mat('lst','#5a608c',rough=.85,bump=.6,scale=5,col2='#434870',edge='#a0a8d8',moss='#3a6a58'); M=T(x,y,0)@Matrix.Scale(k,4)
    within(M,lambda:[block((0,0,.1),(.8,.8,.2),st,bev=.04,jit=.02),lathe([(.3,.2),(.17,.32),(.15,.95),(.28,1.05)],st),block((0,0,1.12),(.66,.66,.14),st,bev=.03,jit=.01),*[block((a,b,1.38),(.12,.12,.42),st,bev=.02,jit=.0,sub=1) for a in(-.2,.2) for b in(-.2,.2)],ball((0,0,1.36),(.15,.15,.17),emi('lamp','#ffc26a',6)),lathe([(.62,1.58),(.52,1.68),(.2,1.92),(.08,1.98)],st,n=6,smooth=False),ball((0,0,2.05),.1,st)])
    light('POINT',(x,y-.5*k,1.35*k),'#ff9a48',95*k,.15)
def ground():
    # 白砂枯山水：以石組為中心的同心圓耙紋
    rocks=[(-7.9,3.6,1.0),(8.2,3.9,1.1),(-10.6,-3.2,.9),(10.4,-3.6,.95),(-3.2,7.4,.7),(3.4,7.6,.7)]
    nx,ny=520,360; vs=[];fs=[]
    for j in range(ny):
        for i in range(nx):
            x=(i/(nx-1)-.5)*27; y=(j/(ny-1)-.5)*24+.6; d=min(math.hypot(x-a,(y-b))/c for a,b,c in rocks); w=max(0,min(1,(3.1-d)/.35)); h=(math.sin(d*13)*w+math.sin(y*13+math.sin(x*.5)*1.4)*(1-w))*.035+noise.noise(V((x*3,y*3,0)))*.015; vs.append((x,y,h-.02))
    for j in range(ny-1):
        for i in range(nx-1): a=j*nx+i; fs.append((a,a+1,a+nx+1,a+nx))
    obj('sand',vs,fs,mat('sand','#8f86a6',rough=.95,col2='#7d7598',scale=2))
    rk=mat('grock','#4e5284',rough=.9,bump=1,scale=2.5,col2='#6a6a9c',moss='#3f8a62',edge='#9aa0d0')
    for i,(x,y,k) in enumerate(rocks):
        rock((x,y,.1),(.75*k,.6*k,.8*k),rk,disp=.45,sub=5,seed=i+3); rock((x+.9*k,y-.35*k,.0),(.42*k,.36*k,.36*k),rk,disp=.4,sub=4,seed=i+13); rock((x,y,-.12),(1.45*k,1.15*k,.2),mat('moss','#2f7a5a',rough=1,bump=1,scale=9,col2='#4a9a5e'),disp=.3,sub=5,seed=i+23)
        env.grass(x-1.1*k,x+1.1*k,y-.9*k,y+.4*k,.05,40,.16,gap=-1)
    # 中央木台
    wd=mat('deck','#6a4458',rough=.7,bump=.5,scale=4,col2='#553650',edge='#b08094'); w2=mat('deck2','#4a2f4c',rough=.8,bump=.5,scale=4,col2='#3a2744'); go=mat('gold','#c88a3c',metal=.8,rough=.4)
    cy=GY
    for i in range(22): x=-5.25+i*.5; block((x,cy-.1,.14),(.47,11.6,.2),wd if i%3 else mat('deck3','#74506a',rough=.7,bump=.5,scale=4,col2='#5c3e58',edge='#b08094'),bev=.03,jit=.012,sub=3)
    for y in (cy-5.95,cy+5.75): block((0,y,.16),(11.5,.34,.34),w2,bev=.04,jit=.01)
    for x in (-5.62,5.62): block((x,cy-.1,.16),(.34,12.0,.34),w2,bev=.04,jit=.01)
    for x in (-5.62,5.62):
        for y in (cy-5.95,cy+5.75): block((x,y,.2),(.5,.5,.42),go,bev=.05,jit=.0,sub=1)
    # 兩側棋手的圓石台
    sl=mat('slab','#5e6596',rough=.75,bump=.7,scale=3,col2='#4a5080',edge='#aab2e4')
    for s,c in ((-1,'#ff5a3a'),(1,'#3fb0ff')):
        x,y=7.2*s,-1.9; lathe([(1.5,-.1),(1.5,.16),(1.4,.24),(.1,.24)],sl,T(x,y,0),n=48); g=emi('rg%d'%s,c,2.6)
        for r in (1.22,.86): tube([V((x+math.cos(a)*r,y+math.sin(a)*r,.25)) for a in np.linspace(0,math.tau,49)],.03,g,res=1)
        for i in range(8): a=i/8*math.tau+.2; b=a+.785*3; tube([V((x+math.cos(a)*.86,y+math.sin(a)*.86,.25)),V((x+math.cos(b)*.86,y+math.sin(b)*.86,.25))],.018,g,res=1)
        light('POINT',(x,y-.2,1.2),c,60,.6)
        for i in range(5): xx=x+R.uniform(-.4,.4); yy=y-2.5-i*1.15; ball((xx,yy,-.02),(.52,.42,.13),sl)
    for x,y in ((-6.9,4.6),(6.9,4.6),(-11.2,.6),(11.2,.6)): tallstone(x,y,1.05)
    for x in (-10.4,10.4): tallstone(x,-6.4,1.0)
    sakura(-9.9,4.4,1.05,1); sakura(10.1,4.6,1.1,-1); sakura(-12.6,-1.8,.9,-1); sakura(12.8,-2.0,.9,1); sakura(0,9.6,1.0,1); sakura(-5,9.2,.9,1); sakura(5.2,9.3,.95,-1)
    ms=pinks()
    for m,n in ((ms[0],420),(ms[1],520)):
        vs=[];fs=[]
        for _ in range(n):
            x=R.gauss(0,1)*2.6+R.choice((-9.6,9.6,-8,8,0)); y=R.uniform(-8,9); a=R.random()*6.3; k=R.uniform(.04,.075); z=.32 if abs(x)<6 and abs(y-cy)<6 else .06; i=len(vs); u=V((math.cos(a),math.sin(a),0))*k; v=V((-u.y,u.x,0))*.7; p=V((x,y,z)); vs+=[p-u,p-v,p+u,p+v]; fs.append((i,i+1,i+2,i+3))
        obj('fall',vs,fs,m,smooth=False)
def wood(n,c,c2,sc,stretch):
    """順著 x 方向的木紋"""
    if n in MATS: return MATS[n]
    m=mat(n,c,rough=.42,coat=.35); nt=m.node_tree; N=nt.nodes; L=nt.links; b=N['Principled BSDF']; g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch; L.new(g.outputs['Position'],mp.inputs[0]); t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=sc; t.inputs['Detail'].default_value=5; t.inputs['Distortion'].default_value=1.2; L.new(mp.outputs[0],t.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.36; e[0].color=hexc(c2); e[1].position=.62; e[1].color=hexc(c); L.new(t.outputs[0],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color']); return m
def board():
    top=wood('kaya','#d2a062','#bd8a50',1.6,(.22,2.4,1)); side=wood('kaya2','#b8702e','#8c4c24',1.6,(.25,1,3)); dk=mat('leg','#5a2c30',rough=.5,bump=.3,scale=5,col2='#401f2c'); go=mat('gold','#f0a838',metal=.85,rough=.3); h=4.2+.62
    # 原點是盤面中央，盤面 z=0
    block((0,0,-.36),(h*2,h*2,.72),side,bev=.05,jit=0,sub=1).rotation_euler=(0,0,0); obj('top',[(-h,-h,.003),(h,-h,.003),(h,h,.003),(-h,h,.003)],[(0,1,2,3)],top,smooth=False)
    block((0,0,-.74),(h*2+.16,h*2+.16,.12),dk,bev=.03,jit=0,sub=1)
    for x in (-1,1):
        for y in (-1,1):
            for a,b in ((.42,.1),(.1,.42)): block((x*(h-a+.05),y*(h-b+.05),-.34),(a*2,b*2,.78),go,bev=.03,jit=0,sub=1)
            lathe([(.2,-1.05),(.42,-.95),(.46,-.86),(.3,-.78)],dk,T(x*(h-.5),y*(h-.5),0))
    gl=emi('bg','#ffcf6a',1.6)
    for i in range(-3,4):
        x=i*1.18; q=[(x-.2,-.38),(x,-.24),(x+.2,-.38),(x,-.52)]
        for k in range(4): a,b=q[k],q[(k+1)%4]; tube([V((a[0],-h-.01,a[1])),V((b[0],-h-.01,b[1]))],.025,go,res=1)
        ball((x,-h-.0,-.38),(.06,.04,.06),gl)
def stone_(m,ring,e):
    r=.285; lathe([(.05,.0),(r*.8,.02),(r,.10),(r*.86,.19),(r*.5,.245),(.02,.26)],m,n=40)
    tube([V((math.cos(a)*r*.50,math.sin(a)*r*.50,.243)) for a in np.linspace(0,math.tau,25)],.021,emi(ring,e[0],e[1]),res=1)
def black(): stone_(mat('obs','#2a2036',rough=.16,coat=1),'rb',('#ff4a2a',2.6))
def white(): stone_(mat('jade','#eef2ff',rough=.25,coat=1,sss=.2,emit='#c0d4ff',es=.12),'rw',('#2f8cff',1.5))
def talis(M,k=1):
    pa=mat('paper','#ffe9b8',rough=.8,emit='#ffe0a0',es=.25); rd=emi('ink','#e02a3a',1.0)
    def f(): 
        block((0,0,0),(.42*k,.03,.74*k),pa,bev=.01,jit=.0,sub=2)
        for a,b in (((-.12,.24),(.12,.24)),((0,.3),(0,-.26)),((-.13,.08),(.13,.08)),((-.1,-.08),(.1,-.08)),((-.13,-.26),(.13,-.26))): tube([V((a[0]*k,-.03,a[1]*k)),V((b[0]*k,-.03,b[1]*k))],.028*k,rd,res=1)
    within(M,f)
def seal():
    g=emi('sg','#c07aff',3); st=mat('sst','#5a4a90',rough=.5,coat=.4,edge='#c0a8ff'); lathe([(.3,0),(.3,.09),(.24,.13),(.02,.13)],st,n=6,smooth=False); tube([V((math.cos(a)*.27,math.sin(a)*.27,.12)) for a in np.linspace(0,math.tau,7)],.022,g,res=1); talis(T(0,-.03,.38)@Rx(-14),.74)
def crater():
    d=mat('cr','#2a1620',rough=1); h=emi('cl','#ff6a2a',3); ball((0,0,-.02),(.27,.27,.05),d); e=mat('crw','#c8803a',rough=.8)
    for i in range(9): a=i/9*math.tau+R.uniform(-.2,.2); r=R.uniform(.23,.29); rock((math.cos(a)*r,math.sin(a)*r,.03),(.075,.065,.06),e,sub=2,seed=i)
    for i in range(5): a=i/5*math.tau+.4; tube([V((0,0,.05)),V((math.cos(a+.3)*.1,math.sin(a+.3)*.1,.05)),V((math.cos(a)*.21,math.sin(a)*.21,.05))],.022,h,res=1)
def icon_smash():
    ir=mat('ir','#8a90b8',metal=.5,rough=.35,edge='#ffffff'); go=mat('gold','#f0a838',metal=.85,rough=.3); wd=mat('hd','#8a4a34',rough=.6); M=Ry(38)
    within(M,lambda:[limb((0,0,-.42),(0,0,.2),[(0,.055),(1,.05)],wd),limb((-.34,0,.2),(.34,0,.2),[(0,.2),(.16,.2),(.2,.16),(.8,.16),(.84,.2),(1,.2)],ir,n=8,smooth=False),limb((-.07,0,.2),(.07,0,.2),[(0,.19),(1,.19)],go,n=8,smooth=False),ball((0,-.18,.2),.07,emi('hz','#ff5a2a',4))])
def icon_rush():
    go=mat('gold','#f0a838',metal=.85,rough=.3); gl=mat('gls','#bfe4ff',rough=.1,emit='#7ac0ff',es=.35,coat=1); sd=emi('snd','#ffd45a',1.8)
    within(Ry(14),lambda:[lathe([(.29,-.42),(.29,-.33),(.24,-.31)],go),lathe([(.24,.31),(.29,.33),(.29,.42)],go),lathe([(.2,-.31),(.21,-.2),(.05,-.0),(.21,.2),(.2,.31)],gl),lathe([(.212,-.31),(.216,-.2),(.09,-.1)],sd),lathe([(.06,.03),(.17,.14),(.17,.16)],sd),*[limb((s*.26,-.02,-.36),(s*.26,-.02,.36),[(0,.03),(1,.03)],go) for s in(-1,1)]])
def icon_push():
    st=mat('jade','#dfe6ff',rough=.25,coat=1,emit='#a8bcff',es=.12); go=mat('gold','#f0a838',metal=.8,rough=.3,emit='#ffb02a',es=.35); wi=emi('wind','#5fe0d0',1.6)
    ball((-.02,0,0),(.24,.14,.24),st); tube([V((-.02+math.cos(a)*.12,-.13,math.sin(a)*.12)) for a in np.linspace(0,math.tau,17)],.022,emi('pr','#2f8cff',2),res=1)
    tube([V((.24,-.1,.27)),V((.43,-.1,0)),V((.24,-.1,-.27))],.062,go,res=1)
    for z,a,b in ((.2,-.44,-.24),(0,-.47,-.31),(-.2,-.44,-.24)): tube([V((a,-.05,z)),V((b,-.05,z))],.032,wi,res=1)
def render13(n,out):
    W,H,cx,cy,e=SIZE[n]; reset(); sc=bpy.context.scene; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
    c.type='ORTHO'; c.ortho_scale=max(W,H)/PPM; c.clip_end=200; up=V((0,math.sin(e),math.cos(e))); fw=V((0,math.cos(e),-math.sin(e))); o.location=V((cx,0,0))+up*cy-fw*40; o.rotation_euler=(math.pi/2-e,0,0)
    sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=((.26,.22,.42,1) if n=='ground' else (.24,.21,.55,1)); b.inputs[1].default_value=.62 if n=='ground' else .8
    if n=='ground': light('SUN',(-7,5,10),'#c8c4f0',1.25,.08,target=(0,0,0)); light('SUN',(8,8,9),'#ff9fd0',.8,.1,target=(0,0,0))
    else: light('SUN',(-6,3,10),'#fff0dc',2.3 if n=='board' else 2.9,.12,target=(0,0,0)); light('SUN',(7,9,6),'#ff9fd0',1.0,.05,target=(0,0,0)); light('SUN',(6,-8,5),'#6fc8ff',.7,.1,target=(0,0,0))
    dict(ground=ground,board=board,black=black,white=white,seal=seal,crater=crater,icon_seal=lambda:talis(Ry(-12)@Rz(18),1.12),icon_smash=icon_smash,icon_rush=icon_rush,icon_push=icon_push)[n]()
    r=sc.render; r.engine='CYCLES'; r.resolution_x=W; r.resolution_y=H; r.film_transparent=n!='ground'; r.filter_size=.6; r.threads_mode='FIXED'; r.threads=int(os.environ.get('TH','4'))
    q=sc.cycles; q.samples=int(os.environ.get('SPP','48')); q.use_denoising=True; q.denoiser='OPENIMAGEDENOISE'; q.max_bounces=3; q.diffuse_bounces=2; q.sample_clamp_indirect=4; q.use_adaptive_sampling=True; q.adaptive_threshold=.05
    sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True
    try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
    except Exception: pass
    r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.filepath=out; bpy.ops.render.render(write_still=True)
if __name__=='__main__': render13(sys.argv[1],sys.argv[2])
