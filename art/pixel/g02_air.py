"""空戰射擊的俯視素材。
python g02_air.py render <輸出資料夾> [名稱,名稱…]：算成 EXR
python g02_air.py pack <EXR 資料夾> <圖集路徑，不含副檔名> <JSON 路徑>：分色、描邊、拼成一張圖集
鏡頭由正上方往下看，x 向右、y 向上、z 朝鏡頭；玩家機頭朝上，敵機朝下。"""
import sys,os,glob,json,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
PPM=40
SIZE=dict(ship=64,foe=56,boss=136,supply=88,item=30,face=64)

def models():
    from kit import mat,emi,limb,ball,tube,obj,lathe,V
    import bpy
    def slab(pts,z,h,m,bev=.02,mirror=False,tilt=0):
        """俯視多邊形擠出成板；tilt 讓翼尖抬高或下垂"""
        for s in ((1,-1) if mirror else (1,)):
            p=[(x*s,y) for x,y in pts]; p=p if s>0 else p[::-1]; n=len(p); a=sum(p[i][0]*p[(i+1)%n][1]-p[(i+1)%n][0]*p[i][1] for i in range(n))
            if a<0: p=p[::-1]
            vs=[(x,y,z-h/2+abs(x)*tilt) for x,y in p]+[(x,y,z+h/2+abs(x)*tilt) for x,y in p]
            fs=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
            obj('slab',vs,fs,m,smooth=False,bevel=bev)
    def pair(f):
        for s in (1,-1): f(s)
    M=dict(
        red=mat('red','#e0202c',.25,.3,coat=.6),dred=mat('dred','#7c1026',.3,.4),blue=mat('blue','#1f6cf0',.25,.3,coat=.6),dblue=mat('dblue','#14308e',.3,.4),
        white=mat('white','#f2ecf6',.1,.35),gold=mat('gold','#ffb52e',.7,.3),steel=mat('steel','#7d7a94',.7,.4),dark=mat('dark','#262038',.5,.5),
        plum=mat('plum','#6d4a9c',.35,.4),dplum=mat('dplum','#3b2766',.4,.45),mauve=mat('mauve','#a483cc',.3,.4),
        glass=mat('glass','#38e0ff',.1,.08,emit='#1fa8e0',es=.5,coat=1),amber=mat('amber','#ffcf4a',.1,.1,emit='#ff9a1a',es=.6,coat=1),
        hot=emi('hot','#ff8a2a',3.2),cyan=emi('cyan','#4ae6ff',3),lamp=emi('lamp','#ffd06a',4),rose=emi('rose','#ff4a86',3))
    G=lambda k:M[k]
    def ring(R,r,z,m): tube([(math.cos(a)*R,math.sin(a)*R,z) for a in (i*math.tau/40 for i in range(41))],r,m)
    def ship1():   # 前掠翼：尖、長、有稜角
        limb((0,-.42,.03),(0,.62,0),[(0,.1),(.2,.14),(.5,.125),(.75,.08),(.93,.032),(1,.006)],G('red'))
        slab([(.07,-.3),(.09,.02),(.5,.34),(.56,.3),(.5,-.0),(.2,-.36)],0,.05,G('red'),mirror=True,tilt=.08)
        slab([(.37,.13),(.5,.34),(.56,.3),(.5,-.0)],.02,.055,G('white'),mirror=True,tilt=.08)
        slab([(.05,.3),(.06,.42),(.22,.3),(.22,.25)],.02,.035,G('gold'),mirror=True)
        slab([(.07,-.3),(.09,-.12),(.3,-.48),(.24,-.52)],.06,.05,G('dred'),mirror=True,tilt=.25)
        pair(lambda s:(limb((s*.12,-.5,.02),(s*.12,-.16,.03),[(0,.075),(.25,.085),(1,.055)],G('steel')),ball((s*.12,-.5,.02),(.05,.03,.05),G('hot')),limb((s*.52,.02,.045),(s*.52,.5,.045),[(0,.028),(.7,.026),(1,.004)],G('steel'))))
        slab([(-.028,-.3),(.028,-.3),(.018,.1),(-.018,.1)],.17,.03,G('white'),.008)
        ball((0,.2,.1),(.062,.15,.07),G('amber'))
    def ship2():   # 寬三角翼：圓、厚、像魟魚
        ball((0,.02,0),(.2,.46,.13),G('blue'))
        slab([(.1,.34),(.24,.2),(.6,-.24),(.58,-.36),(.3,-.3),(.1,-.38)],0,.08,G('blue'),.035,mirror=True,tilt=-.03)
        slab([(.42,-.02),(.6,-.24),(.58,-.36),(.46,-.33)],.02,.085,G('white'),.03,mirror=True,tilt=-.03)
        pair(lambda s:(lathe([(.13,-.03),(.145,.05),(.12,.07),(.09,.05)],G('dblue'),__import__('mathutils').Matrix.Translation((s*.3,-.1,.02))),ball((s*.3,-.1,.05),(.085,.085,.03),G('cyan')),limb((s*.15,-.47,.0),(s*.15,-.26,.02),[(0,.06),(.3,.07),(1,.05)],G('steel')),ball((s*.15,-.47,0),(.042,.03,.04),G('cyan'))))
        slab([(.1,.3),(.16,.42),(.2,.4),(.2,.22)],.02,.05,G('gold'),.012,mirror=True)
        slab([(-.03,-.42),(.03,-.42),(.02,-.12),(-.02,-.12)],.13,.07,G('white'),.01)
        ball((0,.2,.08),(.1,.15,.09),G('glass'))
    def grunt():
        limb((0,.24,0),(0,-.32,0),[(0,.07),(.3,.12),(.7,.08),(1,.01)],G('plum'))
        slab([(.05,.18),(.3,.3),(.33,.22),(.24,-.12),(.17,-.14),(.06,-.08)],0,.06,G('mauve'),mirror=True,tilt=.15)
        slab([(.24,.26),(.3,.3),(.33,.22),(.24,-.12),(.19,-.02)],.03,.06,G('dplum'),mirror=True,tilt=.15)
        ball((0,-.05,.1),(.062,.075,.05),G('lamp')); ball((0,.25,0),(.05,.03,.05),G('rose'))
    def raider():
        ball((0,.02,0),(.2,.34,.15),G('dplum')); slab([(-.13,.24),(.13,.24),(.17,-.02),(.08,-.3),(-.08,-.3),(-.17,-.02)],.12,.08,G('mauve'),.03)
        slab([(.12,.2),(.42,.26),(.46,.06),(.36,-.2),(.14,-.12)],0,.09,G('plum'),.03,mirror=True)
        pair(lambda s:(limb((s*.35,.2,.06),(s*.35,-.4,.03),[(0,.06),(.3,.075),(.62,.07),(.66,.04),(1,.038)],G('steel')),ball((s*.35,-.4,.04),(.03,.02,.03),G('hot')),ball((s*.12,.34,0),(.05,.04,.05),G('rose'))))
        ball((0,-.1,.17),(.075,.095,.05),G('lamp')); slab([(-.03,.0),(.03,.0),(.03,.22),(-.03,.22)],.18,.04,G('gold'),.01)
    def heavy():
        slab([(-.24,.4),(.24,.4),(.32,.2),(.28,-.3),(.12,-.46),(-.12,-.46),(-.28,-.3),(-.32,.2)],0,.2,G('dplum'),.05)
        slab([(-.15,.3),(.15,.3),(.2,.1),(.12,-.3),(-.12,-.3),(-.2,.1)],.14,.12,G('plum'),.04)
        slab([(.28,.26),(.54,.34),(.58,.02),(.42,-.22),(.28,-.1)],-.02,.12,G('mauve'),.03,mirror=True)
        pair(lambda s:(lathe([(.13,-.02),(.15,.06),(.11,.1),(.085,.05)],G('steel'),__import__('mathutils').Matrix.Translation((s*.42,.12,.06))),ball((s*.42,.12,.09),(.08,.08,.03),G('rose')),limb((s*.17,-.1,.16),(s*.17,-.56,.12),[(0,.05),(.5,.05),(.52,.034),(.9,.034),(.92,.05),(1,.05)],G('steel')),ball((s*.17,-.55,.13),(.034,.02,.03),G('hot'))))
        ball((0,-.12,.2),(.1,.12,.07),G('lamp')); slab([(-.1,.22),(.1,.22),(.08,.14),(-.08,.14)],.22,.04,G('gold'),.01)
    def drone():
        lathe([(.2,-.05),(.27,0),(.25,.05),(.14,.11),(.02,.13)],G('mauve')); lathe([(.29,-.03),(.32,0),(.29,.03),(.25,0)],G('dplum'))
        for i in range(3):
            a=i*math.tau/3+.5; c,s=math.cos(a),math.sin(a)
            limb((c*.18,s*.18,.03),(c*.4,s*.4,.03),[(0,.05),(.8,.06),(1,.02)],G('steel')); ball((c*.35,s*.35,.09),(.04,.04,.025),G('rose'))
        ball((0,0,.12),(.095,.095,.06),G('lamp'))
    def boss1(hurt=False):   # 紅：甲蟲般的巨鉗砲艦
        slab([(-.3,.95),(.3,.95),(.55,.5),(.5,-.35),(.22,-.8),(-.22,-.8),(-.5,-.35),(-.55,.5)],0,.4,G('dred'),.09)
        slab([(-.2,.8),(.2,.8),(.38,.42),(.33,-.25),(.12,-.62),(-.12,-.62),(-.33,-.25),(-.38,.42)],.26,.2,G('red'),.06)
        slab([(.4,.55),(1.05,.8),(1.32,.35),(1.25,-.2),(1.0,-.42),(.92,.05),(.48,.1)],-.02,.22,G('red'),.06,mirror=True)
        slab([(1.02,.3),(1.32,.35),(1.25,-.2),(1.02,-.95),(.88,-.98),(1.0,-.42)],.08,.24,G('dred'),.05,mirror=True)
        slab([(.62,.42),(.98,.56),(1.08,.32),(.62,.22)],.13,.08,G('gold'),.025,mirror=True)
        slab([(1.1,.18),(1.24,.2),(1.18,-.2),(1.08,-.45),(1.06,-.1)],.24,.06,G('white'),.02,mirror=True)
        def side(s):
            for x,y,l,r in ((.72,.12,.75,.06),(.46,-.2,.62,.05)):
                limb((s*x,y,.16),(s*x,y-l,.12),[(0,r*1.5),(.3,r*1.5),(.32,r),(.88,r),(.9,r*1.4),(1,r*1.4)],G('steel')); ball((s*x,y-l,.12),(r,r*.5,r),G('hot'))
            for x in (.2,.5): limb((s*x,.75,.05),(s*x,1.0,.03),[(0,.1),(.6,.13),(1,.12)],G('steel')); ball((s*x,1.0,.04),(.09,.05,.08),G('hot'))
            ball((s*.96,-.93,.12),(.05,.07,.05),G('rose')); ball((s*.24,.5,.38),(.045,.045,.03),G('lamp')); ball((s*.29,.3,.38),(.045,.045,.03),G('lamp'))
            tube([(s*.3,.7,.3),(s*.55,.62,.25),(s*.72,.5,.16)],.035,G('gold'))
        pair(side)
        lathe([(.26,.3),(.27,.42),(.2,.47),(.17,.4)],G('gold'),__import__('mathutils').Matrix.Translation((0,-.12,0))); ball((0,-.12,.38),(.18,.18,.12),G('rose' if hurt else 'hot'))
        slab([(-.05,.75),(.05,.75),(.07,.3),(0,.18),(-.07,.3)],.4,.12,G('white'),.02)
        if hurt: wreck([(.32,.35),(-.75,.4),(.85,-.05)])
    def boss2(hurt=False):   # 藍：環形要塞
        T=__import__('mathutils').Matrix.Translation
        ring(.92,.15,0,G('blue')); ring(.92,.045,.15,G('white')); ring(.7,.035,.06,G('gold'))
        ball((0,0,.02),(.52,.6,.26),G('dblue')); slab([(-.18,.85),(.18,.85),(.3,.3),(.24,-.5),(0,-.95),(-.24,-.5),(-.3,.3)],.2,.2,G('blue'),.07)
        for i in range(8):
            a=i*math.tau/8+math.pi/8; c,s=math.cos(a),math.sin(a); limb((c*.4,s*.4,.0),(c*.84,s*.84,.02),[(0,.08),(1,.06)],G('steel')); lathe([(.12,0),(.13,.12),(.09,.15),(.07,.1)],G('dblue'),T((c*.92,s*.92,.12)),n=16); ball((c*.92,s*.92,.22),(.065,.065,.03),G('cyan'))
        def side(s):
            slab([(s*.98,.3),(s*1.34,.55),(s*1.4,.3),(s*1.2,-.35),(s*1.12,-.7),(s*1.04,-.3)],.0,.16,G('dblue'),.05); slab([(s*1.1,.25),(s*1.28,.36),(s*1.3,.22),(s*1.16,-.25)],.1,.06,G('gold'),.02)
            ball((s*1.12,-.66,.06),(.04,.07,.04),G('cyan')); limb((s*.3,.6,.05),(s*.3,.98,.02),[(0,.09),(.6,.12),(1,.11)],G('steel')); ball((s*.3,.98,.03),(.08,.05,.08),G('cyan')); ball((s*.15,.5,.32),(.04,.04,.03),G('lamp'))
        pair(side)
        lathe([(.27,.26),(.28,.36),(.21,.42),(.17,.34)],G('gold'),T((0,-.05,0))); ball((0,-.05,.32),(.18,.18,.13),G('rose' if hurt else 'cyan'))
        slab([(-.04,.78),(.04,.78),(.06,.4),(0,.26),(-.06,.4)],.32,.08,G('white'),.02)
        if hurt: wreck([(.7,.6),(-.5,-.75),(-.25,.35)])
    def wreck(spots):
        for i,(x,y) in enumerate(spots):
            # 斜向撕裂的裂口：不規則黑色破洞，火焰由遊戲畫面即時噴出
            c,d=math.cos(i*1.9+.6),math.sin(i*1.9+.6); rag=(1,.62,.95,.5,.8,.55,1,.6,.9,.5,.85,.6)
            def gash(L,W): return [(x+c*u-d*v,y+d*u+c*v) for u,v in ((math.cos(k*math.tau/12)*L*rag[(k+i*5)%12],math.sin(k*math.tau/12)*W*rag[(k*5+i)%12]) for k in range(12))]
            slab(gash(.33,.2),.42,.03,G('dark'),.004)
    def supply(k=0):
        slab([(-.2,.5),(.2,.5),(.26,.1),(.2,-.5),(.08,-.62),(-.08,-.62),(-.2,-.5),(-.26,.1)],.02,.22,G('white'),.07)
        slab([(.2,.16),(.82,.02),(.86,-.14),(.8,-.2),(.2,-.2)],.0,.09,G('white'),.03,mirror=True); slab([(.6,.07),(.82,.02),(.86,-.14),(.8,-.2),(.6,-.2)],.02,.1,G('gold'),.03,mirror=True)
        slab([(.05,.42),(.34,.6),(.36,.48),(.14,.34)],.06,.06,G('gold'),.02,mirror=True)
        def side(s):
            limb((s*.46,.18,.05),(s*.46,-.32,.04),[(0,.06),(.4,.1),(.9,.09),(1,.03)],G('steel')); a=k*.9+.4
            slab([(s*.46+math.cos(a)*x-math.sin(a)*y,-.32+(math.sin(a)*x+math.cos(a)*y)*.35) for x,y in ((-.2,-.05),(.2,-.05),(.2,.05),(-.2,.05))],.08,.03,G('dark'),.008); ball((s*.8,-.08,.1),(.04,.04,.03),G('cyan' if k else 'lamp'))
        pair(side)
        lathe([(.19,.12),(.2,.17),(.16,.19)],G('gold'),n=28); lathe([(.155,.12),(.155,.18)],G('dark'),n=28); ball((0,-.46,.1),(.09,.08,.07),G('glass'))
    def coin(m):
        lathe([(.27,-.05),(.28,.02),(.24,.07),(.21,.05)],G('gold')); lathe([(.21,0),(.21,.05)],G(m))
    def power(): coin('dred'); slab([(0,.17),(.15,.0),(.065,.0),(.065,-.15),(-.065,-.15),(-.065,.0),(-.15,.0)],.1,.06,G('lamp'),.01)
    def missile(): coin('dplum'); limb((0,-.12,.12),(0,.18,.12),[(0,.05),(.6,.05),(1,.005)],G('white')); slab([(.03,-.02),(.13,-.15),(.03,-.12)],.12,.04,G('rose'),.005,mirror=True)
    def shield(): coin('dblue'); slab([(-.13,.12),(0,.17),(.13,.12),(.11,-.05),(0,-.17),(-.11,-.05)],.1,.06,G('cyan'),.015)
    def energy(): coin('dark'); slab([(.04,.18),(-.12,-.02),(-.01,-.02),(-.05,-.18),(.12,.04),(.01,.04)],.1,.06,G('lamp'),.005)
    return locals()

# 名稱：[(格名, 建模函式, 參數, 繞機身軸角度, 畫布)]
def table():
    T=[]
    for s in ('ship1','ship2'):
        T+=[(f'{s}bank',k,s,{},a,'ship') for k,a in enumerate((-45,-30,-15,0,15,30,45))]+[(f'{s}roll',k,s,{},k*30,'ship') for k in range(12)]
    for s in ('grunt','raider','heavy'): T+=[(s,k,s,{},a,'foe') for k,a in enumerate((-32,-16,0,16,32))]
    T+=[('drone',k,'drone',{},('z',k*20),'foe') for k in range(6)]
    for s in ('boss1','boss2'): T+=[(s,k,s,dict(hurt=bool(k)),0,'boss') for k in range(2)]
    T+=[('supply',k,'supply',dict(k=k),0,'supply') for k in range(2)]+[(s,0,s,{},0,'item') for s in ('power','missile','shield','energy')]+[(f'face{i}',0,f'ship{i}',{},'face','face') for i in (1,2)]
    return T

def render(out,flt):
    import bpy
    from kit import light,reset,MATS
    from mathutils import Matrix
    os.makedirs(out,exist_ok=True)
    for name,k,fn,kw,ang,size in table():
        if flt and fn not in flt and name not in flt: continue
        reset(); MATS.clear(); sc=bpy.context.scene
        sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; bg=sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.34,.3,.6,1); bg.inputs[1].default_value=.8
        models()[fn](**kw)
        a=Matrix.Rotation(math.radians(-32),4,'Z')@Matrix.Rotation(math.radians(-28),4,'X')@Matrix.Rotation(math.radians(24),4,'Y') if ang=='face' else Matrix.Rotation(math.radians(ang[1]),4,'Z') if isinstance(ang,tuple) else Matrix.Rotation(math.radians(ang),4,'Y')
        for o in list(sc.collection.objects): o.matrix_world=a@o.matrix_world
        light('SUN',(-3.6,4.4,5),'#fff0dc',3.1,.15,target=(0,0,0)); light('AREA',(-3.4,-2.6,.9),'#ff8fd0',260,1.4,target=(0,0,0)); light('AREA',(3.4,-1.6,.9),'#6fc8ff',300,1.4,target=(0,0,0))
        W=SIZE[size]; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; c.type='ORTHO'; c.ortho_scale=1.12 if size=='face' else W/PPM; o.location=(0,0,10)
        r=sc.render; r.engine='CYCLES'; r.resolution_x=r.resolution_y=W; r.film_transparent=True; r.filter_size=.7; r.threads_mode='FIXED'; r.threads=int(os.environ.get('TH','1'))
        cy=sc.cycles; cy.samples=48; cy.use_denoising=False; cy.max_bounces=3
        sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True
        try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
        except Exception: pass
        r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.filepath=f'{out}/{name}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)

def pack(src,out,js):
    import numpy as np
    from scipy.ndimage import binary_dilation
    from scipy.cluster.vq import kmeans2
    from PIL import Image
    from pack import read,tone
    groups={}
    for name,k,fn,_,_,_ in table():
        p=f'{src}/{name}_{k:02d}.exr'
        if os.path.exists(p): groups.setdefault('item' if fn in ('power','missile','shield','energy') else name if name[:4]=='face' else fn,[]).append((name,k,p))
    w=np.array([.6,.8,.5]); items=[]
    for g,fs in groups.items():
        D=[]
        for name,k,p in fs:
            rgb,n,z=read(p); al=rgb[...,3]>.45; c=tone(rgb); z=np.where(al,z,99); line=np.zeros_like(al)
            for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
                q=np.roll(z,(dy,dx),(0,1)); line|=al&(q<50)&(z-q>.09)
            D.append((name,k,np.where(line[...,None],c*.45+np.array([.03,.015,.08]),c),n,al))
        px=np.concatenate([c[a] for _,_,c,_,a in D]); pal,_=kmeans2(px*w,40,iter=30,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]; dark=np.array([.05,.03,.12])
        for name,k,c,n,a in D:
            H,W=a.shape; q=(pal/w)[(((c*w)[:,:,None]-pal[None,None])**2).sum(-1).argmin(-1)]; ol=binary_dilation(a)&~a; img=np.zeros((H,W,4)); img[a,:3]=q[a]; img[ol,:3]=dark; img[a|ol,3]=1
            nm=np.zeros((H,W,4)); nm[a,:3]=(np.round((n*.5+.5)*15)/15)[a]; nm[ol,:3]=.5; nm[a|ol,3]=1
            ys,xs=np.where(a|ol); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; items.append((name,k,img[y0:y1,x0:x1],nm[y0:y1,x0:x1],x0-W//2,H//2-y0))
    for f in [i for i in items if i[0][:4]=='face']:
        im=f[2]; h,w_=im.shape[:2]; c=np.zeros((64,64,4)); h,w_=min(h,64),min(w_,64); c[(64-h)//2:(64-h)//2+h,(64-w_)//2:(64-w_)//2+w_]=im[:h,:w_]; Image.fromarray((c*255+.5).astype('uint8')).save(os.path.join(os.path.dirname(out),f[0]+'.png'),optimize=True)
    items=[i for i in items if i[0][:4]!='face']
    SW=512; x=y=rh=0; pos={}
    for i in sorted(range(len(items)),key=lambda i:-items[i][2].shape[0]):
        h,w_=items[i][2].shape[:2]
        if x+w_+1>SW: x=0; y+=rh+1; rh=0
        pos[i]=(x,y); x+=w_+1; rh=max(rh,h)
    SH=y+rh; A=np.zeros((SH,SW,4)); N=np.zeros((SH,SW,4)); J={}
    for i,(name,k,im,nm,ox,oy) in enumerate(items):
        x,y=pos[i]; h,w_=im.shape[:2]; A[y:y+h,x:x+w_]=im; N[y:y+h,x:x+w_]=nm; J.setdefault(name,[]).append([int(v) for v in (x,y,w_,h,ox,oy)])
    b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
    Image.fromarray(b(A)).save(out+'.png',optimize=True); Image.fromarray(b(N[...,:3])).quantize(256,dither=0).save(out+'-n.png',optimize=True)
    json.dump({'w':SW,'h':SH,'anims':J},open(js,'w'),separators=(',',':')); print(out,SW,SH,len(items),[os.path.getsize(out+e)//1024 for e in ('.png','-n.png')])

if __name__=='__main__':
    if sys.argv[1]=='render': render(sys.argv[2],sys.argv[3].split(',') if len(sys.argv)>3 else None)
    else: pack(*sys.argv[2:5])
