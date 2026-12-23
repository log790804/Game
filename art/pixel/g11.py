"""python g11.py <群組> <out dir> [part/of] [名稱過濾]：坦克大戰（G11）素材算成 EXR。
群組：p1 p2 base1 base2 tiles props ground face。俯視鏡頭由正上方前傾 35 度，地面補拉長，1 公尺 = 40 像素。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
TILT=math.radians(35); PPM=40
I=Matrix()
T=lambda x,y,z:Matrix.Translation((x,y,z))
RZ=lambda a:Matrix.Rotation(a,4,'Z')

def setup(w,h,ppm=PPM,tilt=TILT,samples=32,look=(0,0,0),rim=1,sun=3.7):
    reset(); kit.MATS.clear(); kit.R.seed(4); sc=bpy.context.scene
    sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; bg=sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.32,.29,.58,1); bg.inputs[1].default_value=.8
    light('SUN',(-3.2,-3.4,6.4),'#fff0dc',sun,.12,target=(0,0,0))
    if rim: light('AREA',(-3.6,4.2,2.6),'#ff8fd0',420*rim,1.6,target=(0,0,.3)); light('AREA',(4.2,3.4,2.4),'#6fc8ff',420*rim,1.6,target=(0,0,.3))
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; c.type='ORTHO'; c.sensor_fit='HORIZONTAL'; c.ortho_scale=w/ppm; c.clip_end=200
    o.location=V(look)+V((0,-math.sin(tilt),math.cos(tilt)))*40; o.rotation_euler=(tilt,0,0)
    r=sc.render; r.engine='CYCLES'; r.resolution_x=w; r.resolution_y=h; r.film_transparent=True; r.filter_size=.7; r.threads_mode='FIXED'; r.threads=int(os.environ.get('TH','1'))
    if tilt==TILT: r.pixel_aspect_x=1/math.cos(tilt); r.pixel_aspect_y=1; c.ortho_scale=w/ppm
    cy=sc.cycles; cy.samples=samples; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=3; cy.diffuse_bounces=2; cy.glossy_bounces=2; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.05
    sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True
    try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
    except Exception: pass
    r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'
def render(p): bpy.context.scene.render.filepath=p; bpy.ops.render.render(write_still=True)

# ---- 形狀 ----
def prism(pts,z0,z1,m,top=1,M=I,bevel=.03,shift=(0,0)):
    """把平面多邊形拉高；top 為頂面縮放，可做斜面裝甲"""
    n=len(pts); vs=[(x,y,z0) for x,y in pts]+[(x*top+shift[0],y*top+shift[1],z1) for x,y in pts]
    fs=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    return obj('prism',vs,fs,m,smooth=False,bevel=bevel,M=M)
def box(x,y,z,sx,sy,sz,m,M=I,top=1,bevel=.03): return prism([(-sx/2,-sy/2),(sx/2,-sy/2),(sx/2,sy/2),(-sx/2,sy/2)],0,sz,m,top,M@T(x,y,z),bevel)
def cyl(p,q,r,m,M=I,r2=None,n=20): 
    F,l=frame(V(p),V(q)); return lathe([(r*.86,0),(r,min(.03,l*.2)),(r if r2 is None else r2,l-min(.03,l*.2)),((r if r2 is None else r2)*.86,l)],m,M@F,n=n)

# ---- 坦克 ----
def tracks(y,w,l,h,m,link,M,phase,pitch=.2):
    """履帶：深色帶身加上會移動的亮色履帶片"""
    box(0,y,0,l,w,h,m,M,bevel=.1)
    n=int(l/pitch)+2
    for i in range(n):
        x=-l/2+((i+phase)*pitch)%(n*pitch)-pitch*.5
        if abs(x)<l/2-.05: box(x,y,h-.015,pitch*.46,w*1.04,.05,link,M,bevel=.012)
def hull1(M,ph):
    red=mat('red','#e8262f',metal=.25,rough=.42); dk=mat('dkred','#7c1530',metal=.3,rough=.5); gold=mat('gold','#ffb52e',metal=.7,rough=.3); tr=mat('track','#241c30',rough=.8); ln=mat('link','#75658a',metal=.4,rough=.5)
    for s in (-1,1):
        tracks(s*.38,.27,1.2,.32,tr,ln,M,ph)
        box(-.02,s*.40,.33,.62,.22,.07,red,M,bevel=.02)                         # 擋泥板
        cyl((-.14,s*.40,.41),(.12,s*.40,.41),.045,gold,M,n=10)
    box(-.03,0,.12,1.02,.56,.36,red,M,top=.9,bevel=.05)
    prism([(-.1,-.42),(.1,-.3),(.1,.3),(-.1,.42)],.08,.36,gold,.86,M@T(.58,0,0),bevel=.03)  # 撞角
    box(.33,0,.47,.2,.4,.03,dk,M,bevel=.01)
    box(-.44,0,.4,.2,.44,.12,dk,M)                                                # 引擎蓋
    for y in (-.12,0,.12): box(-.44,y,.52,.14,.05,.03,gold,M,bevel=.008)
def turret1(M,k):
    red=mat('red','#e8262f',metal=.25,rough=.42); dk=mat('dkred','#7c1530',metal=.3,rough=.5); gold=mat('gold','#ffb52e',metal=.7,rough=.3); st=mat('barrel','#8d86a8',metal=.6,rough=.35)
    prism([(-.3,-.2),(-.2,-.28),(.16,-.28),(.27,-.17),(.27,.17),(.16,.28),(-.2,.28),(-.3,.2)],.5,.76,red,.84,M,bevel=.04)
    cyl((-.08,0,.74),(-.08,0,.82),.15,gold,M); cyl((-.08,0,.8),(-.08,0,.85),.09,dk,M)
    b=-.13*k
    cyl((.18,0,.63),(.62+b,0,.63),.095,st,M); cyl((.54+b,0,.63),(.8+b,0,.63),.145,gold,M); cyl((.785+b,0,.63),(.81+b,0,.63),.085,mat('hole','#140a1c'),M)
def hull2(M,ph):
    bl=mat('blue','#2272f2',metal=.35,rough=.34); nv=mat('navy','#1b2470',metal=.4,rough=.45); wh=mat('silver','#a9c8f4',metal=.5,rough=.3); gl=emi('cyan','#3cf0ff',2.4); tr=mat('track','#1c1d38',rough=.8); ln=mat('link','#5d6a9a',metal=.4,rough=.5)
    for s in (-1,1):
        tracks(s*.35,.2,1.1,.24,tr,ln,M,ph)
        prism([(-.46,-.06),(.34,-.06),(.56,.04),(.3,.09),(-.52,.09)] if s>0 else [(-.52,-.09),(.3,-.09),(.56,-.04),(.34,.06),(-.46,.06)],.12,.33,bl,.96,M@T(-.02,s*.44,0),bevel=.02)  # 側裙
        box(-.1,s*.45,.33,.5,.05,.02,gl,M,bevel=.004)
    prism([(.68,-.05),(.68,.05),(.3,.31),(-.5,.27),(-.56,.16),(-.56,-.16),(-.5,-.27),(.3,-.31)],.1,.38,bl,.8,M,bevel=.03,shift=(-.06,0))
    prism([(.44,-.04),(.44,.04),(.16,.2),(.16,-.2)],.36,.41,wh,.9,M,bevel=.01)
    for s in (-1,1): cyl((-.6,s*.12,.26),(-.42,s*.12,.3),.075,nv,M); cyl((-.625,s*.12,.255),(-.6,s*.12,.26),.055,gl,M)
def turret2(M,k):
    bl=mat('blue','#2272f2',metal=.35,rough=.34); nv=mat('navy','#1b2470',metal=.4,rough=.45); wh=mat('silver','#a9c8f4',metal=.5,rough=.3); gl=emi('cyan','#3cf0ff',2.4)
    prism([(.3,-.1),(.3,.1),(.02,.24),(-.3,.17),(-.4,.06),(-.4,-.06),(-.3,-.17),(.02,-.24)],.38,.56,bl,.72,M,bevel=.025,shift=(-.02,0))
    prism([(.1,0),(0,.1),(-.14,0),(0,-.1)],.55,.63,gl,.6,M@T(-.05,0,0),bevel=.01)
    b=-.14*k
    for s in (-1,1): cyl((.14,s*.105,.47),(.8+b,s*.105,.47),.05,wh,M,n=12); cyl((.56+b,s*.105,.47),(.68+b,s*.105,.47),.075,nv,M,n=12); cyl((.79+b,s*.105,.47),(.83+b,s*.105,.47),.045,gl,M,n=12)
    cyl((-.27,.12,.5),(-.33,.13,.92),.014,wh,M,n=6); ball(M@V((-.33,.13,.93)),.03,gl,seg=8)
def tank_jobs(w):
    H,U=(hull1,turret1) if w==1 else (hull2,turret2); L=[]
    for d in range(16):
        M=RZ(-d*math.tau/16)
        for f in range(4): L.append(('hull',d*4+f,lambda M=M,f=f:H(M,f/4)))
        for k in range(2): L.append(('turret',d*2+k,lambda M=M,k=k:U(M,k)))
    def wreck():
        M=RZ(-.35); H(M,0); 
        for n,c in (('red','#30222c'),('dkred','#1c121c'),('gold','#5a3a2c'),('blue','#262c40'),('silver','#3c4458'),('navy','#161828'),('link','#38303e')):
            if n in kit.MATS: kit.MATS[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=hexc(c); kit.MATS[n].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=0
        ch=mat('char','#2a2028',rough=.95); hot=emi('hot','#ff6a1e',2.6)
        cyl((-.02,0,.44),(-.02,0,.53),.24,ch); cyl((-.02,0,.5),(-.02,0,.54),.16,hot); rock((.2,.2,.45),(.14,.1,.1),ch,seed=3,sub=2); rock((-.3,-.18,.45),(.12,.14,.09),ch,seed=5,sub=2)
    L.append(('wreck',0,wreck)); return L

# ---- 基地 ----
def base(w,st):
    if w==1: A=mat('red','#d9242f',metal=.2,rough=.45); B=mat('dkred','#5c1230',metal=.2,rough=.55); C=mat('gold','#ffb52e',metal=.7,rough=.3); G=emi('core','#ffb14a',3)
    else: A=mat('blue','#2272f2',metal=.3,rough=.38); B=mat('navy','#1b2470',metal=.3,rough=.5); C=mat('silver','#a9c8f4',metal=.5,rough=.3); G=emi('cyan','#3cf0ff',3)
    stn=mat('bst','#57527a',rough=.85,bump=.5,scale=5,col2='#726c98')
    if st==2:
        box(0,0,0,1.12,1.0,.14,stn,bevel=.05)
        for i in range(15): a=i*2.4; r=.1+.36*(i%5)/4; rock((math.cos(a)*r,math.sin(a)*r*.8,.2+.12*(i%3)),(.17,.14,.13),[B,stn,A,mat('char','#2a2028',rough=.95)][i%4],seed=i,sub=2)
        cyl((-.1,0,.2),(-.1,0,.34),.13,emi('hot','#ff6a1e',2.4)); box(.2,.18,.2,.16,.16,.42,A,Matrix.Rotation(.3,4,'Y'),bevel=.03); return
    box(0,0,0,1.14,1.02,.16,stn,bevel=.05)
    if w==1:
        box(0,0,.14,.9,.8,.42,A,top=.88,bevel=.05); box(0,0,.54,.62,.56,.08,C,bevel=.02); box(0,0,.6,.46,.4,.2,B,top=.9)
        for x in (-1,1):
            for y in (-1,1):
                if st==1 and x==1 and y==-1: rock((.4,-.36,.3),(.13,.12,.14),B,seed=2,sub=2); continue
                box(x*.38,y*.34,.14,.2,.2,.66,A,bevel=.03); box(x*.38,y*.34,.78,.24,.24,.07,C,bevel=.02)
        box(0,-.405,.2,.26,.05,.24,C,bevel=.01); box(0,-.435,.23,.16,.03,.17,G,bevel=.004)
        ball((0,0,.92),.17,G,seg=16)
    else:
        P=[(math.cos(i*math.pi/3)*.46,math.sin(i*math.pi/3)*.42) for i in range(6)]; prism(P,.14,.42,A,.84,bevel=.03); prism([(x*.8,y*.8) for x,y in P],.4,.47,C,1,bevel=.015); prism([(x*.62,y*.62) for x,y in P],.46,.7,A,.7,bevel=.03)
        for i in range(6):
            if st==1 and i==4: continue
            a=i*math.pi/3+math.pi/6; M=RZ(a)@T(.42,0,.14); prism([(-.09,-.06),(.09,-.03),(.09,.03),(-.09,.06)],0,.62,B,.25,M,bevel=.012,shift=(-.08,0)); box(.05,0,.02,.03,.05,.3,G,M,bevel=.004)
        prism([(.15,0),(0,.13),(-.15,0),(0,-.13)],.7,1.1,G,.12,bevel=.01)
    if st==1:
        ch=mat('char','#1a1020',rough=.95)
        for x,y,z,s in ((.2,-.41,.34,.13),(-.26,-.38,.42,.1),(.12,-.2,.62,.12),(-.3,.1,.55,.12)): rock((x,y,z),(s,s*.7,s*.8),ch,seed=x*9,sub=2,disp=.5)
        cyl((.16,-.2,.68),(.16,-.2,.73),.05,emi('hot','#ff6a1e',3))

# ---- 地形 ----
TH=dict(meadow=dict(b=['#6c6590','#7d749c','#5d5682'],m='#2c2648',moss='#4d8a5a',st='#7f88b4',e='#c4d0f4',leaf=['#2f8f5c','#46b066','#1f6a54','#7ed07a']),
 ice=dict(b=['#6f8cc4','#86a4d8','#5a74ac'],m='#2c3464',moss='#dcecff',st='#7686b4',e='#d4e4ff',leaf=['#6fa8c8','#a4d4ec','#4a7ca8','#e4f6ff']),
 desert=dict(b=['#a8685a','#bc7c62','#8c5358'],m='#46283c',moss=None,st='#8c86a4',e='#e0d4ec',leaf=['#b08a4a','#cca85a','#80603e','#e8cc7a']),
 night=dict(b=['#54508c','#655fa2','#454078'],m='#1e1a40',moss='#3a6a78',st='#6470a8',e='#b0bcf4',leaf=['#4a4ab0','#6a62d0','#30307c','#8adcf0']))
def brick(th,v,cr):
    c=TH[th]; R.seed(v*7+3); ms=[mat(f'b{i}',h,rough=.75,bump=.35,scale=7,col2=c['b'][(i+1)%3]) for i,h in enumerate(c['b'])]; mo=mat('mortar',c['m'],rough=.95)
    box(0,0,0,.998,.998,.34,mo,bevel=.004)
    for row in range(3):
        y=-.333+row*.333; cuts=[-.5,0,.5] if (row+v)%2 else [-.5,-.22,.28,.5]
        for i in range(len(cuts)-1):
            if cr and (row*3+i+v)%4==1: continue
            w=cuts[i+1]-cuts[i]; z=(R.uniform(-.06,.0) if cr else R.uniform(-.015,.015)); block(((cuts[i]+cuts[i+1])/2,y,.28+z),(w-.045,.29,.24),ms[R.randrange(3)],bev=.035,jit=.03 if cr else .012,sub=2)
    for i,(x0,x1) in enumerate([(-.5,-.05),(-.05,.5)] if v==0 else [(-.5,.15),(.15,.5)]):
        if not (cr and i==v): block(((x0+x1)/2,-.44,.14),(x1-x0-.045,.13,.27),ms[(i+v)%3],bev=.03,jit=.012,sub=2)
    if cr:
        for i in range(5): rock((R.uniform(-.36,.36),R.uniform(-.3,.3),.38),(.08,.07,.06),ms[i%3],seed=i,sub=1)
    if th=='meadow' and not cr:
        for i in range(4): rock((R.uniform(-.4,.4),R.choice((-.17,.17,.4)),.39),(.1,.06,.03),mat('mossy',c['moss'],rough=.9),seed=i+v*5,sub=2)
    if th=='ice': 
        for i in range(3): rock((R.uniform(-.25,.25),-.33+i*.34,.39),(.24,.11,.05),mat('snow',c['moss'],rough=.7),seed=i+v*5,sub=2)
    if th=='night' and not cr and v: box(0,0,.4,.16,.05,.02,emi('gly','#4ad8ff',2),bevel=.004); box(0,0,.4,.05,.16,.02,emi('gly','#4ad8ff',2),bevel=.004)
def steel(th):
    c=TH[th]; a=mat('st','#465078',metal=.3,rough=.6); e=mat('ste','#66739f',metal=.3,rough=.5); hi=mat('sth',c['e'],metal=.5,rough=.28); d=mat('std','#343458',metal=.4,rough=.6)
    box(0,0,0,.998,.998,.36,d,bevel=.01); box(0,0,.3,.72,.72,.1,a,top=.94,bevel=.03)
    for s in (-1,1): box(s*.43,0,.3,.13,.99,.13,e,bevel=.025); box(0,s*.43,.3,.99,.13,.13,e,bevel=.025); box(s*.44,-.48,.02,.11,.04,.32,e,bevel=.01); box(0,-.485,.02+.24*(s>0),.98,.03,.08,a,bevel=.01)
    for s in (-1,1):
        box(0,0,.38,.8,.1,.05,e,RZ(s*math.pi/4),bevel=.012)
        for t in (-1,1): cyl((s*.43,t*.43,.42),(s*.43,t*.43,.47),.075,hi,n=10)
def bush(th,k):
    c=TH[th]['leaf']; R.seed(11); ms=[mat(f'l{i}',h,rough=.6,sss=.05) for i,h in enumerate(c)]; sway=(0,.07,-.07)[k]
    for i in range(9): ball((R.uniform(-.36,.36),R.uniform(-.34,.34),.16),(.24,.22,.16),ms[2],seg=10)
    for q in range(4):
        vs=[];fs=[]
        for _ in range(34 if q!=3 else 13):
            x=R.uniform(-.44,.44); y=R.uniform(-.44,.44); a=R.random()*6.28; h=R.uniform(.3,.55); w=R.uniform(.04,.065); lx=math.cos(a)*.2+sway; ly=math.sin(a)*.18; px,py=-math.sin(a)*w,math.cos(a)*w
            j=len(vs); vs+=[(x-px,y-py,0),(x+px,y+py,0),(x+lx*.4+px*1.2,y+ly*.4+py*1.2,h*.65),(x+lx*.4-px*1.2,y+ly*.4-py*1.2,h*.65),(x+lx*1.2,y+ly*1.2,h)]; fs+=[(j,j+1,j+2,j+3),(j+3,j+2,j+4)]
        obj('leaf',vs,fs,ms[q],smooth=False)
    if th=='night':
        g=emi('spore','#7af0ff',2)
        for i in range(4): ball((R.uniform(-.35,.35)+sway,R.uniform(-.35,.3),.5),.035,g,seg=8)
    if th=='desert':
        f=mat('flo','#ff7a8a',rough=.5)
        for i in range(3): ball((R.uniform(-.3,.3)+sway,R.uniform(-.3,.3),.5),.055,f,seg=8)

# ---- 道具 ----
def prop(n,k):
    st=mat('st','#7f88b4',metal=.55,rough=.38); lt=mat('ste','#c8d4f6',metal=.5,rough=.28); dk=mat('std','#33305a',metal=.4,rough=.6); gold=mat('gold','#ffb52e',metal=.7,rough=.3)
    def shell(x,y,z,r,l,m,tip,rot=0): M=T(x,y,z)@RZ(rot); cyl((-l/2,0,0),(l*.15,0,0),r,m,M); lathe([(r,0),(r*.8,l*.2),(r*.35,l*.38),(.005,l*.44)],tip,M@T(l*.13,0,0)@Matrix.Rotation(math.pi/2,4,'Y'),n=16)
    if n=='barrel':
        r=mat('oil','#f59a1e',metal=.2,rough=.4); y=mat('yel','#241828',rough=.6); cyl((0,0,0),(0,0,.72),.31,r,n=24)
        for z in (.04,.34,.66): cyl((0,0,z),(0,0,z+.07),.335,mat('oild','#241828',rough=.6),n=24)
        cyl((0,0,.7),(0,0,.745),.25,mat('oill','#ffd04a',metal=.2,rough=.4),n=24); prism([(0,.15),(-.14,-.1),(.14,-.1)],.74,.775,y,1,bevel=.005); box(0,-.02,.775,.035,.12,.01,dk,bevel=.001)
    elif n in('mine1','mine2'):
        c='#e8262f' if n=='mine1' else '#2272f2'; m=mat('m',c,metal=.3,rough=.4); lathe([(.24,0),(.25,.05),(.17,.13),(.1,.15)],m,n=20)
        for i in range(6): a=i*math.pi/3; cyl((math.cos(a)*.2,math.sin(a)*.2,.05),(math.cos(a)*.29,math.sin(a)*.29,.07),.035,lt,n=8)
        ball((0,0,.15),.085,emi('on','#fff0a0' if k else c,3 if k else .35),seg=12)
    elif n=='crate':
        box(0,0,0,.66,.62,.5,mat('cr','#5f6aa8',metal=.4,rough=.45),bevel=.03)
        for s in (-1,1): box(s*.29,0,-.01,.11,.65,.54,lt,bevel=.02); box(0,s*.27,.47,.66,.1,.06,lt,bevel=.02)
        box(0,-.32,.12,.22,.03,.22,gold,bevel=.01)
    elif n=='chute':
        a=mat('ca','#f4ecff',rough=.7); b=mat('cb','#ff8a3a',rough=.7)
        for i in range(8):
            t0=i*math.tau/8; vs=[];fs=[]
            for j in range(6):
                ph=j/5*math.pi*.47
                for q in range(4): t=t0+q/3*math.tau/8; bulge=1+.05*math.sin(q/3*math.pi); vs.append((math.sin(ph)*.66*bulge*math.cos(t),math.sin(ph)*.6*bulge*math.sin(t),.5+math.cos(ph)*.42))
            for j in range(5):
                for q in range(3): s=j*4+q; fs.append((s,s+1,s+5,s+4))
            obj('ch',vs,fs,a if i%2 else b)
            tube([(math.cos(t0)*.64,math.sin(t0)*.58,.52),(0,0,0)],.012,lt,res=1)
    elif n=='meteor':
        M=Matrix.Rotation(k*math.pi/2,4,V((.4,1,.3)).normalized()); rk=mat('rk','#6a2c48',rough=.9,bump=.6,scale=4,col2='#8a3c4c'); hot=emi('hot','#ffa23a',3)
        o=rock((0,0,0),(.36,.34,.33),rk,disp=.45,freq=1.5,sub=4,seed=4); o.matrix_world=M; i=rock((0,0,0),(.34,.32,.31),hot,disp=.12,sub=3,seed=9); i.matrix_world=M
    elif n=='triple':
        for i,y in enumerate((-.15,0,.15)): shell(-.02+(.05 if i==1 else 0),y,.1,.065,.42,gold,mat('or','#ff7a2a',rough=.4))
    elif n=='pierce': shell(-.02,0,.1,.085,.6,mat('pu','#9a4cff',metal=.3,rough=.35),emi('pt','#e8c8ff',1.6)); cyl((-.2,0,.1),(-.12,0,.1),.12,lt)
    elif n=='homing':
        m=mat('pk','#ff4a86',metal=.2,rough=.4); shell(-.02,0,.12,.1,.5,mat('wh','#f0e8ff',rough=.4),m)
        for s in (-1,1): prism([(-.3,0),(-.1,0),(-.2,s*.17),(-.32,s*.17)][::s],.09,.15,m,1,bevel=.008)
        cyl((-.32,0,.12),(-.27,0,.12),.07,emi('hot','#ffa23a',3))
    elif n=='mine':
        lathe([(.22,0),(.23,.05),(.15,.12),(.08,.14)],mat('gm','#4cc04a',metal=.2,rough=.4),n=20); ball((0,0,.14),.08,emi('gr','#d8ff9a',2),seg=12)
        for i in range(6): a=i*math.pi/3; cyl((math.cos(a)*.18,math.sin(a)*.18,.05),(math.cos(a)*.27,math.sin(a)*.27,.07),.035,lt,n=8)
    elif n=='shield':
        P=[(0,-.29),(.17,-.14),(.24,.08),(.23,.24),(0,.29),(-.23,.24),(-.24,.08),(-.17,-.14)]; prism(P,0,.08,lt,1,bevel=.02); prism([(x*.74,y*.74) for x,y in P],.07,.12,mat('cy','#1fc0e8',metal=.2,rough=.3,emit='#1fc0e8',es=.5),.9,bevel=.02)
    elif n=='repair':
        M=RZ(.78); y=mat('yl','#ffc62e',metal=.4,rough=.35); box(0,0,0,.4,.11,.09,y,M,bevel=.02)
        for s in (-1,1): lathe([(.13,0),(.145,.03),(.145,.07),(.13,.1)],y,M@T(s*.21,0,0),n=16); box(s*.29,0,.0,.13,.09,.12,dk,M,bevel=.005)

# ---- 地面 ----
def ground(th):
    R.seed(21); c=dict(meadow=('#47696a','#577c6e','#3b5560','#7c8c90'),ice=('#66789f','#7a8db4','#566790','#94a6c8'),desert=('#857488','#9c8a90','#6c5c76','#b4a4a4'),night=('#4c4c74','#5c5c86','#3c3b60','#7c7ca8'))[th]
    m=mat('g0',c[0],rough=.95,bump=.22,scale=.55,col2=c[1]); pv=[mat('pv0',c[3],rough=.9,bump=.3,scale=4,col2=c[1]),mat('pv1',c[1],rough=.9,bump=.3,scale=4,col2=c[0])]; dk=mat('g2',c[2],rough=.95)
    obj('g',[(-15,-11,0),(15,-11,0),(15,11,0),(-15,11,0)],[(0,1,2,3)],m,smooth=False)
    # 半埋的石板小徑：左右基地之間，低矮不影響判讀
    for i in range(150):
        x=R.uniform(-12.3,12.3); y=R.gauss(0,.9) if i<70 else R.uniform(-6.3,6.3)
        if noise.noise(V((x*.35,y*.35,2)))<-.05 and i>=70: continue
        block((round(x/.5)*.5,round(y/.5)*.5,-.02),(.46,.46,.07),pv[i%2],bev=.03,jit=.03,rot=0,sub=2)
    for i in range(420):
        x=R.uniform(-12.4,12.4); y=R.uniform(-6.4,6.4); s=R.uniform(.03,.075)
        if noise.noise(V((x*.5,y*.5,9)))>.0: rock((x,y,0),(s,s*.8,s*.7),pv[i%2] if i%3 else dk,sub=1,seed=i)
    lf=TH[th]['leaf']; gm=[mat(f'gr{i}',h,rough=.7) for i,h in enumerate((lf[2],lf[0]))]
    for q in range(2):
        vs=[];fs=[]
        for _ in range({'meadow':1900,'ice':250,'desert':420,'night':800}[th]):
            x=R.uniform(-12.4,12.4); y=R.uniform(-6.4,6.4)
            if noise.noise(V((x*.45,y*.45,4)))<.08: continue
            for b in range(4):
                a=R.random()*6.28; h=R.uniform(.08,.17); w=.022; bx=x+R.uniform(-.07,.07); by=y+R.uniform(-.07,.07); j=len(vs); vs+=[(bx-w,by,0),(bx+w,by,0),(bx+math.cos(a)*.07,by+math.sin(a)*.05,h)]; fs.append((j,j+1,j+2))
        obj('gr',vs,fs,gm[q],smooth=False)
    # 場邊：石砌矮牆與外側岩石
    st=mat('curb',TH[th]['st'],rough=.8,bump=.5,scale=4,col2=TH[th]['b'][2]); w=.86
    for s in (-1,1):
        x=-13.4
        while x<13.4: l=R.uniform(.8,1.5); block((x+l/2,s*(6.5+.2),.12),(l-.05,.36,.34),st,bev=.05,sub=2); x+=l
        y=-6.9
        while y<6.9: l=R.uniform(.8,1.4); block((s*(12.5+.2),y+l/2,.12),(.36,l-.05,.34),st,bev=.05,sub=2); y+=l
    rk=mat('rk',TH[th]['b'][2],rough=.95,bump=.6,scale=2,col2=TH[th]['m'],moss=TH[th]['moss'])
    for i in range(34): rock((-13.6+i*.82,7.45+R.uniform(-.1,.3),.0),(.55,.4,R.uniform(.3,.6)),rk,disp=.4,sub=4,seed=i)

def jobs(g):
    if g in('p1','p2'): return (112,112),tank_jobs(int(g[1]))
    if g in('base1','base2'): return (72,96),[(n,0,lambda i=i:base(int(g[4]),i)) for i,n in enumerate(('idle','hurt','down'))]
    if g=='tiles': 
        L=[]
        for th in TH: L+=[(f'{th}-brick',v,lambda th=th,v=v:brick(th,v,0)) for v in (0,1)]+[(f'{th}-crack',v,lambda th=th,v=v:brick(th,v,1)) for v in (0,1)]+[(f'{th}-steel',0,lambda th=th:steel(th))]+[(f'{th}-bush',k,lambda th=th,k=k:bush(th,k)) for k in range(3)]
        return (72,96),L
    if g=='props': return (72,96),[(n,k,lambda n=n,k=k:prop(n,k)) for n,c in (('barrel',1),('mine1',2),('mine2',2),('crate',1),('chute',1),('meteor',4),('triple',1),('pierce',1),('homing',1),('mine',1),('shield',1),('repair',1)) for k in range(c)]
    if g=='ground': return (1100,640),[(f'ground-{t}',0,lambda t=t:ground(t)) for t in TH]
    if g=='face':
        def face(w): M=RZ(-math.pi/2+(.45 if w==1 else -.45)); (hull1 if w==1 else hull2)(M,0); (turret1 if w==1 else turret2)(M,0)
        return (64,64),[(f'face{w}',0,lambda w=w:face(w)) for w in (1,2)]
if __name__=='__main__':
    g,out=sys.argv[1:3]; part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    os.makedirs(out,exist_ok=True); (w,h),L=jobs(g); L=[j for j in L if not flt or j[0] in flt or f'{j[0]}_{j[1]}' in flt]
    for i,(n,k,f) in enumerate(L):
        if i%of!=part: continue
        if g=='face': setup(w,h,ppm=46,tilt=math.radians(62),samples=96,look=(0,0,.36))
        elif g=='ground': setup(w,h,samples=24,rim=0,sun=2.6)
        else: setup(w,h,rim=.45 if g=='tiles' else 1)
        f(); render(f'{out}/{n}_{k:02d}.exr')
