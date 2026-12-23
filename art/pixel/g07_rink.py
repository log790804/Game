"""python g07_rink.py <out dir> [名稱,名稱…]：空氣曲棍球（game07）的場地、球桿、圓盤與道具，算成 EXR
俯視 30 度的斜角：先把模型的 y 拉長 1/cos30，桌面就會以 1:1 投影，圓盤與判定才對得上。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from env import *
T=D(30); W2,H2,G=9.4,5.2,2.0   # 半寬、半高、球門半寬（與 sim.js 的 RINK 相同）
SIZE=dict(arena=(1024,600,0,1),m1=(92,100,0,.12),m2=(92,100,0,.12),b1=(128,136,0,.16),b2=(128,136,0,.16),post=(72,92,0,.3),multi=(84,84,0,0),big=(84,84,0,0),wall=(84,84,0,0),ice=(84,84,0,0),fansA=(400,40,0,.4),fansB=(400,40,0,.4))
for i in range(6): SIZE[f'puck{i}']=(48,48,0,0)
RED,BLU='#e0263a','#2468f0'
gold=lambda: mat('gold','#e8a23a',metal=.85,rough=.32)
def dk(): return mat('dk','#2a2850',rough=.9,bump=.8,scale=2.4,col2='#3f3d70',edge='#6a66a6')
def rim(): return mat('rim','#454a78',rough=.7,bump=.6,scale=3,col2='#62689a',edge='#b4badf')
def flat(pts,z,m): obj('f',[(x,y,z) for x,y in pts],[tuple(range(len(pts)))],m,smooth=False)
def strip(x0,y0,x1,y1,w,z,m):
    d=V((x1-x0,y1-y0)).normalized()*w/2; n=V((-d.y,d.x)); flat([(x0+n.x,y0+n.y),(x1+n.x,y1+n.y),(x1-n.x,y1-n.y),(x0-n.x,y0-n.y)],z,m)
def arc(cx,cy,r,a0,a1,w,z,m,n=72):
    A=np.linspace(a0,a1,n); v=[(cx+math.cos(a)*(r+s*w/2),cy+math.sin(a)*(r+s*w/2),z) for s in (-1,1) for a in A]; obj('a',v,[(i,i+1,n+i+1,n+i) for i in range(n-1)],m,smooth=False)
def ice():
    m=bpy.data.materials.new('ice'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=.35; b.inputs['Coat Weight'].default_value=.4
    g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=-W2; r.inputs[2].default_value=W2; L.new(s.outputs[0],r.inputs[0])
    c=N.new('ShaderNodeValToRGB'); E=c.color_ramp.elements; E[0].color=hexc('#4c2a50'); E[1].color=hexc('#1e3a66'); x=E.new(.5); x.color=hexc('#2d3264'); L.new(r.outputs[0],c.inputs[0])
    v=N.new('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=.55; n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.3; n.inputs['Detail'].default_value=6; L.new(g.outputs['Position'],n.inputs[0])
    a=N.new('ShaderNodeMix'); a.data_type='VECTOR'; a.inputs[0].default_value=.35; L.new(g.outputs['Position'],a.inputs[4]); L.new(n.outputs[1],a.inputs[5]); L.new(a.outputs[1],v.inputs[0])
    k=N.new('ShaderNodeMapRange'); k.inputs[1].default_value=.0; k.inputs[2].default_value=.05; k.inputs[3].default_value=.2; k.inputs[4].default_value=0; L.new(v.outputs[0],k.inputs[0])
    q=N.new('ShaderNodeMapRange'); q.inputs[1].default_value=.5; q.inputs[2].default_value=.75; q.inputs[3].default_value=0; q.inputs[4].default_value=.13; L.new(n.outputs[0],q.inputs[0]); mx=N.new('ShaderNodeMath'); mx.operation='MAXIMUM'; L.new(k.outputs[0],mx.inputs[0]); L.new(q.outputs[0],mx.inputs[1])
    z=N.new('ShaderNodeMix'); z.data_type='RGBA'; L.new(mx.outputs[0],z.inputs[0]); L.new(c.outputs[0],z.inputs[6]); z.inputs[7].default_value=hexc('#86aede'); L.new(z.outputs[2],b.inputs['Base Color']); L.new(z.outputs[2],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.12; return m
def torch(x,y,z,k=1):
    ir=mat('iron','#4a4668',metal=.6,rough=.45); lathe([(.34,0),(.34,.12),(.12,.24),(.1,.8),(.2,.95),(.46,1.15),(.52,1.4),(.44,1.4),(.38,1.3)],ir,Matrix.Translation((x,y,z))@Matrix.Scale(k,4)); ball((x,y,z+1.33*k),(.4*k,.4*k,.12*k),emi('coal','#ff7a2a',4)); light('POINT',(x,y-.4,z+2.2*k),'#ff9440',150,.3)
def arena():
    d,s,go=dk(),rim(),gold(); z0=-1.1
    # 地面石板
    y=-9.5
    while y<11:
        h=R.uniform(1.0,1.5); x=-14+R.uniform(-1,0)
        while x<14: w=R.uniform(1.2,2.2); block((x+w/2,y+h/2,z0-.2+R.uniform(-.05,.03)),(w-.06,h-.06,.4),d,bev=.05,jit=.03,sub=2); x+=w
        y+=h
    # 球桌：底座、金邊、框石、冰面
    block((0,0,-.62),(W2*2+1.7,H2*2+1.7,.95),d,bev=.12,jit=.0,sub=1); block((0,0,-.2),(W2*2+1.45,H2*2+1.45,.16),go,bev=.04,jit=0,sub=1)
    flat([(-W2-.1,-H2-.1),(W2+.1,-H2-.1),(W2+.1,H2+.1),(-W2-.1,H2+.1)],-.0,ice())
    for sy in (-1,1):
        x=-W2-.62
        while x<W2+.6:
            w=min(R.uniform(1.1,1.7),W2+.62-x); w=w if W2+.62-x-w>.6 else W2+.62-x; block((x+w/2,sy*(H2+.31),.06),(w-.04,.6,.5),s,bev=.06,jit=.02,sub=3); x+=w
        for i in range(-3,4):
            q=.14; X=i*2.6; flat([(X-q,sy*(H2+.31)),(X,sy*(H2+.31)-q*1.3),(X+q,sy*(H2+.31)),(X,sy*(H2+.31)+q*1.3)],.335,emi('gl'+('r' if X<-.1 else 'b' if X>.1 else 'v'),'#ff4a5a' if X<-.1 else '#3fa8ff' if X>.1 else '#c48aff',2.4))
    for sx,c,e in ((-1,RED,'#ff4a5a'),(1,BLU,'#3fa8ff')):
        pm=mat('side'+c,c,metal=.35,rough=.35,bump=.2,edge='#ffffff'); gl=emi('ln'+c,e,1.5)
        for sy in (-1,1):
            L=H2-G-.2; n=2
            for i in range(n): block((sx*(W2+.31),sy*(G+.2+L*(i+.5)/n),.06),(.58,L/n-.04,.52),pm,bev=.07,jit=.012,sub=3)
            block((sx*(W2+.31),sy*(H2+.31),.14),(.86,.86,.7),s,bev=.09,jit=.02); rock((sx*(W2+.31),sy*(H2+.31),.62),(.24,.24,.36),mat('cr'+c,c,rough=.1,emit=e,es=1.1),disp=.2,sub=2,seed=sx+sy)
            # 球門柱：金色尖角
            lathe([(.34,-.1),(.36,.1),(.28,.22),(.24,.5),(.3,.6),(.2,.72)],go,Matrix.Translation((sx*(W2+.3),sy*(G+.02),0))); tube([V((sx*(W2+.3),sy*(G+.02),.6)),V((sx*(W2+.34),sy*(G+.05),1.0)),V((sx*(W2+.1),sy*(G-.05),1.35)),V((sx*(W2-.2),sy*(G-.12),1.5))],lambda t:.2*(1-t)+.02,go)
        # 球門：發光的深淵
        x0,x1=sx*W2,sx*(W2+.86); flat([(x0,-G),(x1,-G),(x1,G),(x0,G)][::sx],.01,mat('pit','#0a0618',rough=1)); 
        for i in range(5): strip(x0+sx*(.12+i*.16),-G+.2,x0+sx*(.12+i*.16),G-.2,.04,.02,emi('pt%d'%i+c,e,1.6-i*.3))
        arc(sx*W2,0,G*1.32,math.pi/2 if sx>0 else -math.pi/2,math.pi*1.5 if sx>0 else math.pi/2,.1,.012,gl); strip(sx*W2*.5,-H2,sx*W2*.5,H2,.06,.012,gl)
    v=emi('ctr','#b89aff',1.3); strip(0,-H2,0,-1.75,.1,.012,v); strip(0,1.75,0,H2,.1,.012,v); arc(0,0,1.75,0,math.tau,.1,.012,v); arc(0,0,1.5,0,math.tau,.04,.012,v)
    for i in range(8):   # 中央星芒符文
        a=i*math.pi/4; r=1.2 if i%2==0 else .75; p=lambda k,b:(math.cos(a+b)*k,math.sin(a+b)*k); flat([p(.28,-.39),p(r,0),p(.28,.39)],.012,emi('st%d'%(i%2),'#8f74e0' if i%2 else '#c4acff',.75 if i%2 else 1.05))
    # 場邊：火盆、水晶、後方看台
    for x,y in ((-11.6,5.4),(11.6,5.4),(-11.6,-5.6),(11.6,-5.6)): torch(x,y,z0,.95)
    for x,y,k in ((-12.3,2.6,.8),(12.3,2.6,.8)): crystal(x,y,z0,k,n=6,lit=30)
    for i,(yy,zz) in enumerate(((7.9,.0),(9.1,.7),(10.3,1.4))):
        x=-14
        while x<14: w=R.uniform(1.5,2.4); block((x+w/2,yy,z0+zz),(w-.05,1.15,.9),s if i==0 else d,bev=.06,jit=.04); x+=w
def mallet(i,k=1):
    c,e=((RED,'#ff5a4a'),(BLU,'#4ab0ff'))[i]; go=gold() if i==0 else mat('silver','#c8d4f0',metal=.85,rough=.28); m=mat('mb'+c,c,metal=.35,rough=.3,coat=.5); dkk=mat('mdk','#2a2440',metal=.3,rough=.5); M=Matrix.Scale(k,4)
    lathe([(.7,.0),(.80,.04),(.82,.12),(.80,.22),(.74,.27)],go,M,n=40); lathe([(.75,.2),(.72,.29),(.6,.33),(.5,.3),(.3,.3)],m,M,n=40); lathe([(.46,.3),(.44,.36),(.36,.38)],go,M,n=32)
    for j in range(6):
        a=j*math.tau/6+(.0 if i else math.pi/6); p=M@V((math.cos(a)*.61,math.sin(a)*.61,.34)); ball(p,.055*k,emi('gem'+c,e,2.2))
    if i==0:   # 赤紅：帶角的龍盔
        lathe([(.3,.34),(.34,.5),(.33,.66),(.22,.8),(.04,.88)],m,M,n=24); 
        for s in (-1,1): tube([M@V((s*.26,0,.62)),M@V((s*.5,.02,.68)),M@V((s*.62,0,.88)),M@V((s*.56,-.02,1.12))],lambda t:k*(.11*(1-t)+.012),go)
        flat_=[(-.2,-.34,.5),(.2,-.34,.5),(.17,-.35,.62),(-.17,-.35,.62)]; obj('v',[M@V(p) for p in flat_],[(0,1,2,3)],emi('visor','#ffd86a',3),smooth=False); tube([M@V((0,-.3,.74)),M@V((0,-.1,.9)),M@V((0,.2,.88)),M@V((0,.36,.66))],lambda t:k*.06,go)
    else:      # 蒼藍：六角冰晶
        lathe([(.3,.34),(.34,.42),(.26,.5)],go,M,n=24)
        cy=mat('mcry','#3fb4ff',rough=.08,emit='#2f9dff',es=.8,coat=1); lathe([(.2,.4),(.29,.75),(.005,1.22)],cy,M,n=6,smooth=False)
        for j in range(4): a=j*math.pi/2+.78; p=V((math.cos(a)*.24,math.sin(a)*.24,.42)); q=p+V((math.cos(a)*.26,math.sin(a)*.26,.4)); X,l=frame(M@p,M@q); lathe([(.05*k,0),(.085*k,l*.6),(.004,l)],cy,X,n=6,smooth=False)
def puck(i):
    a=i*math.tau/18; st=mat('pst','#f0f2ff',metal=.5,rough=.3); d=mat('pdk','#2a2048',rough=.4,metal=.4); go=gold()
    lathe([(.4,.0),(.455,.05),(.46,.14),(.42,.2)],st,n=40); lathe([(.4,.18),(.38,.215),(.1,.215)],d,n=36)
    for j in range(3):
        b=a+j*math.tau/3; p=lambda r,t:(math.cos(b+t)*r,math.sin(b+t)*r); flat([p(.06,-1),p(.2,-.3),p(.33,.5),p(.24,.75),p(.12,.6),p(.06,1)],.23,emi('pe','#ffcf4a',1.7))
def post():
    s=rim(); go=gold(); cy=mat('pc','#a45cff',rough=.1,emit='#8a3cff',es=1.0,coat=1); lathe([(.58,-.02),(.6,.1),(.56,.2)],go,n=36); lathe([(.54,.15),(.5,.32),(.4,.36)],s,n=36); lathe([(.34,.34),(.4,.5),(.3,.95),(.01,1.3)],cy,n=7,smooth=False)
    for j in range(6): b=j*math.tau/6; ball((math.cos(b)*.48,math.sin(b)*.48,.33),.055,emi('pg','#e0b0ff',2.5))
def orb(kind):
    c={'multi':'#ff8a2a','big':'#ffc83a','wall':'#2fd0a0','ice':'#4fc8ff'}[kind]; lathe([(.56,-.06),(.6,0),(.56,.06),(.5,.06)],gold(),n=40); ball((0,0,0),(.5,.5,.12),mat('ob','#241a48',rough=.3,coat=1)); e=emi('oe',c,1.8); z=.2
    if kind=='multi':
        for j in range(3): a=j*math.tau/3+math.pi/2; ball((math.cos(a)*.22,math.sin(a)*.22,z),(.15,.15,.06),e)
    elif kind=='big': flat([(0,.38),(-.3,.04),(-.13,.04),(-.13,-.32),(.13,-.32),(.13,.04),(.3,.04)],z,e)
    elif kind=='ice':
        for j in range(6):
            a=j*math.tau/6; p=lambda r,b:(math.cos(b)*r,math.sin(b)*r); x,y=p(.4,a); strip(0,0,x,y,.075,z,e); m=p(.24,a)
            for s in (-1,1): t=p(.15,a+s*.8); strip(m[0],m[1],m[0]+t[0],m[1]+t[1],.06,z+.005,e)
        ball((0,0,z),(.09,.09,.04),emi('oe3','#e8fbff',2))
    else: flat([(0,.34),(-.29,.22),(-.27,-.06),(0,-.36),(.27,-.06),(.29,.22)],z,e); flat([(0,.22),(-.18,.14),(-.17,-.04),(0,-.22)],z+.03,emi('oe2','#c8fff0',1.5))
def fans(f):
    ms=[mat('c%d'%i,c,rough=.9) for i,c in enumerate(['#6a4a9a','#4a5aa8','#8a4a86','#4a4a94'])]
    for i in range(16):
        x=(i-7.5)*.62+.1*math.sin(i*7); k=(i*5)%4; m=ms[k]; h=(.42,.5,.38,.46)[k]; up=((i*3)%4<2)==bool(f); dz=.1 if up else 0
        limb((x,0,-.1),(x,0,h+dz),[(0,.19),(.6,.17),(1,.09)],m); ball((x,0,h+.1+dz),.13,m)
        if k==1: [limb((x+s*.07,0,h+.17+dz),(x+s*.15,0,h+.34+dz),[(0,.05),(1,.006)],m) for s in (-1,1)]
        if up: [limb((x+s*.13,0,h-.04+dz),(x+s*.23,0,h+.3+dz),[(0,.05),(1,.045)],m) for s in (-1,1)]
def shoot(n,out):
    W,H,cx,cy=SIZE[n]; reset(); MATS.clear(); R.seed(4); sc=bpy.context.scene
    sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(.24,.20,.52,1); big=n=='arena'; b.inputs[1].default_value=.7
    {'arena':arena,'m1':lambda:mallet(0),'m2':lambda:mallet(1),'b1':lambda:mallet(0,1.45),'b2':lambda:mallet(1,1.45),'post':post,'fansA':lambda:fans(0),'fansB':lambda:fans(1)}.get(n,(lambda:puck(int(n[-1]))) if n[:4]=='puck' else (lambda:orb(n)))()
    if n[:4]!='fans':
        q=1.5 if n in ('multi','big','wall','ice') else 1; S=Matrix.Diagonal((q,q/math.cos(T),q,1)); bpy.context.view_layer.update()
        for o in sc.collection.objects: o.matrix_world=S@o.matrix_world if o.type!='LIGHT' else Matrix.Translation(S@o.location)
    light('SUN',(-4,-3,9),'#fff0dc' if not big else '#cfd4ff',2.6 if not big else 1.5,.15,target=(0,0,0)); light('SUN',(-7,8,4),'#ff8fd0',1.6,.1,target=(0,0,0)); light('SUN',(8,7,5),'#6fc8ff',1.4,.1,target=(0,0,0))
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; c.type='ORTHO'; c.ortho_scale=max(W,H)/PPM; c.clip_end=200
    t=T if n[:4]!='fans' else math.pi/2; u=V((0,math.cos(t),math.sin(t))); o.location=V((cx,0,0))+u*cy+V((0,-math.sin(t),math.cos(t)))*50; o.rotation_euler=(t,0,0)
    r=sc.render; r.engine='CYCLES'; r.resolution_x=W; r.resolution_y=H; r.film_transparent=True; r.filter_size=.6; r.threads_mode='FIXED'; r.threads=int(os.environ.get('TH','1')); cc=sc.cycles; cc.samples=40; cc.use_denoising=True; cc.denoiser='OPENIMAGEDENOISE'; cc.max_bounces=3; cc.diffuse_bounces=2; cc.sample_clamp_indirect=4; cc.use_adaptive_sampling=True; cc.adaptive_threshold=.05
    sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True
    try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
    except Exception: pass
    r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.filepath=f'{out}/{n}.exr'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True)
    for n in (sys.argv[2].split(',') if len(sys.argv)>2 else SIZE): shoot(n,sys.argv[1])
