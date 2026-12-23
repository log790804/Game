"""迷宮競速（game17）的俯視素材。需要的環境與 README.md 相同。
python g17_maze.py env <名稱,…> <out 資料夾> [0/4]           場景與道具
python g17_maze.py hero <0|1> <out 資料夾> [0/4] [動作_格,…]  角色
python g17_maze.py pack <out 資料夾> <輸出資料夾> [圖集名稱]  場景與道具打包（道具 boot、wisp、swap 另外打包成 items）
python g17_maze.py sheet <角色 out> <輸出前綴> <0|1>          角色圖集打包
鏡頭俯角：場景 52 度（地面拉長，讓 1 公尺仍是 40×40 像素），角色 34 度。"""
import sys,os,glob,json,re; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
PITCH_ENV,PITCH_HERO=52,34
sin=lambda d:np.sin(np.radians(d)); cos=lambda d:np.cos(np.radians(d))
C,RW,P,W,LANE=13,7,1.6,.6,1.0
HGT=.8
# 名稱: (寬, 高, 俯角)；畫面中心 = 世界原點
SZ=dict(board=(1000,600,52),south=(940,80,52),postA=(48,80,52),postB=(48,80,52),
  **{k+v:(64,96,52) for k in 'hv' for v in ('A','B','C','X','1','2')},
  goal1=(80,130,52),goal2=(80,130,52),ringp=(64,64,52),**{f'key_{i:02d}':(44,60,20) for i in range(8)},**{f'gem_{i:02d}':(24,28,20) for i in range(6)},
  **{f'mask_{i:02d}':(76,84,20) for i in range(4)},
  **{f'{n}_{i:02d}':(60,64,20) for n in('boot','wisp0','wisp1','wisp2','swap') for i in range(6)})
if len(sys.argv)>1 and sys.argv[1] in('env','hero'):
    from env import *
    from kit import R
    ST=1/float(sin(PITCH_ENV))
    def camera(W_,H_,pitch,ppm,cy=0):
        """cy：畫面中心往上移的像素"""
        sc=bpy.context.scene; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
        c.type='ORTHO'; c.ortho_scale=max(W_,H_)/ppm; e=D(pitch); up=V((0,math.sin(e),math.cos(e))); o.location=V((0,-40*math.cos(e),40*math.sin(e)))+up*(cy/ppm); o.rotation_euler=(math.pi/2-e,0,0)
    def quality(W_,H_,out,samples=48):
        sc=bpy.context.scene; r=sc.render; r.engine='CYCLES'; r.resolution_x=W_; r.resolution_y=H_; r.film_transparent=True; r.filter_size=.65; r.threads_mode='FIXED'; r.threads=int(os.environ.get('TH','1'))
        cy=sc.cycles; cy.samples=samples; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=3; cy.diffuse_bounces=2; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.04
        sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True
        try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
        except Exception: pass
        r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.filepath=out
    # ---- 材質 ----
    def top(): return mat('top','#8087ae',rough=.8,bump=.8,scale=3.4,col2='#a2a6c6',moss='#5d8a80',edge='#dfe2f4')
    def dk(): return mat('dk','#4a4f7c',rough=.9,bump=.9,scale=2.6,col2='#5f6592',edge='#9aa0cc')
    def flr(k): return mat(f'fl{k}',['#22264a','#282c54','#1e2142','#252b56'][k],rough=.85,bump=.5,scale=3,col2=['#2b2f56','#30355f','#25294c','#2c3462'][k],edge='#474d80')
    def gold(): return mat('gold','#f0a838',metal=.85,rough=.32)
    def sand(): return mat('sand','#b98a72',rough=.9,bump=1,scale=3,col2='#d0a688',edge='#ffe2c0')
    def T3(x,y,z): return Matrix.Translation((x,y,z))
    def wallbit(w,d,h,m,m2,seed):
        """一段牆：下層石塊、上層壓頂石，頂面比較亮"""
        R.seed(seed); n=2 if max(w,d)>.8 else 1
        for i in range(n):
            a=(i+.5)/n-.5; s=(w/n if w>=d else w,d if w>=d else d/n); c=(a*w if w>=d else 0,0 if w>=d else a*d)
            block((c[0],c[1],h*.36),(s[0]-.02,s[1]-.06,h*.72),m2,bev=.04,jit=.03)
            block((c[0],c[1],h*.86),(s[0]-.015,s[1],h*.3),m,bev=.045,jit=.03)
    def piece(n):
        k,v=n[0],n[1]; w,d=(LANE,W) if k=='h' else (W,LANE)
        if v in 'AB':
            wallbit(w,d,HGT,top(),dk(),ord(v)*7+ord(k))
            if v=='B': grass(-w/2,w/2,-d/2,d/2,HGT,60,.12)
        elif v=='C':   # 有裂痕：偏橘的砂岩，斷成幾塊，縫裡發光
            m=sand(); R.seed(5); block((0,0,.26),(w*.8,d*.8,.5),emi('hotc','#ff8a3a',2.2),jit=0)
            for i in range(3):
                for j in range(2):
                    a,b=((i+.5)/3-.5),((j+.5)/2-.5); sx,sy=(w/3,d/2) if k=='h' else (w/2,d/3); x,y=(a*w,b*d) if k=='h' else (b*w,a*d)
                    block((x,y,.2+R.uniform(-.02,.02)),(sx-.05,sy-.05,.4),m,bev=.04,jit=.05,rot=R.uniform(-.1,.1)); block((x+R.uniform(-.02,.02),y,.57+R.uniform(-.06,.05)),(sx-.06,sy-.06,.32),m,bev=.05,jit=.06,rot=R.uniform(-.2,.2))
        elif v=='X':   # 碎石，牆破後留在地上
            R.seed(9)
            for i in range(9): x=R.choice((-1,1))*R.uniform(.25,.5)*w; y=R.uniform(-.45,.45)*d; s=R.uniform(.05,.1); rock((x,y,s*.6),(s,s*.9,s*.8),sand(),sub=2,seed=i)
        else:          # 玩家變出的牆：紅方熔岩、藍方冰晶
            R.seed(3 if v=='1' else 4)
            cm=mat('cr1','#ff5a3a',rough=.25,emit='#ff3a1a',es=.8,coat=1) if v=='1' else mat('cr2','#5ac8ff',rough=.1,emit='#1f8dff',es=.8,coat=1); c2=mat('cr3','#5a2030',rough=.8,bump=.8,scale=3,col2='#8a2c34') if v=='1' else mat('cr4','#24408c',rough=.6,col2='#3a62c0')
            block((0,0,.08),(w*.98,d*.96,.18),c2,bev=.03,jit=.02)
            for i in range(15):
                x=R.uniform(-.43,.43)*w; y=R.uniform(-.4,.4)*d; h=R.uniform(.55,1.15)*(1-.25*abs(x/w)); r=R.uniform(.09,.15); p=V((x,y,.02)); t=V((R.uniform(-.14,.14),R.uniform(-.1,.1),1)).normalized(); M,_=frame(p,p+t)
                lathe([(r*.85,0),(r,h*.62),(r*.62,h*.84),(.006,h)],cm if i%3 else c2,M,n=5 if v=='1' else 6,smooth=False)
    def post(v):
        R.seed(ord(v)); block((0,0,.36),(W-.02,W-.04,.72),dk(),bev=.05,jit=.03); block((0,0,.86),(W+.05,W+.02,.22),top(),bev=.05,jit=.025)
        if v=='A': lathe([(.14,0),(.15,.05),(.02,.1)],gold(),T3(0,0,.96),n=4,smooth=False)
        else: grass(-.25,.25,-.25,.25,.96,40,.13)
    X,Y=C*P/2+W/2,RW*P/2+W/2
    def wallrow(x0,x1,y0,y1,seed):
        R.seed(seed); hz=(x1-x0)>(y1-y0); a,b=(x0,x1) if hz else (y0,y1); q=a
        while q<b-.05:
            s=min(R.uniform(.75,1.2),b-q); s=s if b-q-s>.4 else b-q; m=q+s/2; cx,cy=(m,(y0+y1)/2) if hz else ((x0+x1)/2,m); sx,sy=(s-.03,y1-y0) if hz else (x1-x0,s-.03)
            h=HGT+R.uniform(-.02,.06); block((cx,cy,h*.36),(sx,sy-.04,h*.72),dk(),bev=.05,jit=.03); block((cx,cy,h*.87),(sx,sy,h*.3),top(),bev=.05,jit=.03); q+=s
    def board():
        R.seed(11); gl=emi('gl','#4fc8ff',1.8); cxs=[(c-6)*P for c in range(C)]; cys=[(r-3)*P for r in range(RW)]
        for x in cxs:
            for y in cys:
                t=R.random()
                if t<.45: block((x,y,-.12),(.97,.97,.24),flr(R.randint(0,3)),bev=.03,jit=.012,sub=2)
                elif t<.75: [block((x+a,y,-.12),(.475,.97,.24),flr(R.randint(0,3)),bev=.03,jit=.012,sub=2) for a in(-.245,.245)]
                else: [block((x,y+a,-.12),(.97,.475,.24),flr(R.randint(0,3)),bev=.03,jit=.012,sub=2) for a in(-.245,.245)]
        obj('base',[(-X,-Y,-.2),(X,-Y,-.2),(X,Y,-.2),(-X,Y,-.2)],[(0,1,2,3)],mat('basem','#0c0d24',rough=1),smooth=False)
        gx=[q-P/2 for q in cxs]+[cxs[-1]+P/2]; gy=[q-P/2 for q in cys]+[cys[-1]+P/2]
        for x in gx:   # 牆位底下的石溝：較暗，沒有牆時看得出是門檻
            for y in cys: block((x,y,-.15),(.56,.95,.24),flr(2),bev=.04,jit=.02,sub=2)
        for y in gy:
            for x in cxs: block((x,y,-.15),(.95,.56,.24),flr(2),bev=.04,jit=.02,sub=2)
            for x in gx: block((x,y,-.14),(.58,.58,.24),flr(0),bev=.04,jit=.02,sub=2)
        # 中央鑰匙台
        lathe([(.46,-.02),(.46,.05),(.38,.07),(.3,.07)],gold(),n=8,smooth=False); tube([V((math.cos(a)*.27,math.sin(a)*.27,.08)) for a in np.linspace(0,math.tau,24)],.03,gl)
        # 外牆：上、左、右
        wallrow(-X,X,Y-W,Y,1); wallrow(-X,-X+W,-Y+W,Y-W,2); wallrow(X-W,X,-Y+W,Y-W,3)
        # 外緣平台與崖面
        q=-X-.55
        while q<X+.5:
            s=min(R.uniform(.9,1.6),X+.55-q)
            block((q+s/2,-Y-.28,-.3),(s-.04,.56,.5),dk(),bev=.06,jit=.05); block((q+s/2,-Y-.1,-1.0),(s-.05,.5,.8),dk(),bev=.07,jit=.07); block((q+s/2,Y+.22,-.3),(s-.04,.46,.5),dk(),bev=.06,jit=.05); q+=s+.001
        q=-Y
        while q<Y:
            s=min(R.uniform(.9,1.5),Y-q)
            for sg in(-1,1): block((sg*(X+.28),q+s/2,-.3),(.54,s-.04,.5),dk(),bev=.06,jit=.05)
            q+=s+.001
        for i in range(11): x=(i-5)*1.95; k=.12; obj('g',[(x-k,-Y-.58,-.34),(x,-Y-.58,-.34-k*1.6),(x+k,-Y-.58,-.34),(x,-Y-.58,-.34+k*1.6)],[(0,1,2,3)],gl)
        rk=mat('rock','#454a7c',rough=.95,bump=1,scale=1.6,col2='#6a639a',moss='#3f7a5a')
        for i in range(13): x=-X+i*X/6; h=.7+.8*R.random()+(1-abs(x/X))*.5; rock((x,-Y+.2,-1.5-h*.4),(1.3,.6,h),rk,disp=.5,sub=5,seed=i)
        grass(-X,X,Y-W,Y,HGT+.02,220,.14); grass(-X-.4,X+.4,Y,Y+.4,-.06,240,.2); grass(-X-.5,-X,-Y,Y,-.06,150,.2); grass(X,X+.5,-Y,Y,-.06,150,.2)
        for c in cxs:
            for y in cys:
                if R.random()<.3: grass(c-.5,c+.5,y+.32,y+.5,0,14,.1)
        for sx in(-1,1):
            for sy in(-1,1): crystal(sx*(X+.2),sy*(Y-.6)+.2,-.05,.6,n=6,lit=0)
    def south(): wallrow(-X,X,-W/2,W/2,6); grass(-X,X,-W/2,W/2,HGT+.02,150,.12)
    def goal(v):   # 終點兩側的燈柱
        cm=mat('g1','#ff4a4a',rough=.2,emit='#ff2a2a',es=1.6,coat=1) if v=='1' else mat('g2','#4ab8ff',rough=.1,emit='#1f8dff',es=1.6,coat=1)
        block((0,0,.1),(.46,.46,.24),dk(),bev=.04); lathe([(.17,.2),(.13,.3),(.11,1.15),(.2,1.25),(.22,1.35),(.1,1.36)],top(),n=8,smooth=False); lathe([(.22,1.2),(.235,1.25),(.22,1.3)],gold(),n=8)
        lathe([(.02,1.4),(.17,1.68),(.13,1.86),(.005,2.15)],cm,n=6,smooth=False)
    def ringp():
        for i in range(8): a=i/8*math.tau; block((math.cos(a)*.52,math.sin(a)*.52,.05),(.3,.2,.14),top(),bev=.03,jit=.02,rot=a+math.pi/2,sub=1)
        tube([V((math.cos(a)*.42,math.sin(a)*.42,.08)) for a in np.linspace(0,math.tau,24)],.03,emi('vi','#b06aff',3))
    def key(i):
        M=Matrix.Rotation(i/8*math.pi,4,'Z'); go=mat('gkey','#ffbe3a',metal=.75,rough=.28,emit='#ff9a1a',es=.25)
        put=lambda o:(bpy.context.view_layer.update(),setattr(o,'matrix_world',M@o.matrix_world))
        put(tube([V((math.cos(a)*.24,0,.36+math.sin(a)*.24)) for a in np.linspace(0,math.tau,20)],.075,go)); put(limb((0,0,.14),(0,0,-.62),[(0,.075),(1,.075)],go)); put(limb((0,0,.16),(0,0,.04),[(0,.08),(.5,.13),(1,.08)],go))
        for z,w in((-.55,.3),(-.36,.22)): put(block((w/2,0,z),(w,.11,.12),go,bev=.02,jit=0,sub=1))
        put(ball((0,0,.36),.12,emi('kg','#5fe6ff',4)))
    def gem(i): lathe([(.005,-.26),(.17,.0),(.17,.05),(.005,.28)],mat('gem','#7affc8',rough=.1,emit='#1fd89a',es=.9,coat=1),Matrix.Rotation(i/6*math.tau/6,4,'Z'),n=6,smooth=False)
    def mask(i):   # 石像守衛：浮空的石面具；2、3 格為暈眩
        st=mat('mst','#5c5a86',rough=.85,bump=.9,scale=3,col2='#7a78a6',edge='#c8c6ee'); go=gold(); daze=i>1; ey=emi('eye0','#ff3a6a',7) if not daze else emi('eye1','#6a6aa0',.8)
        limb((0,.1,-.78),(0,.05,.62),[(0,.12),(.2,.34),(.5,.58),(.78,.62),(1,.42)],st,sy=.62,sub=1)
        block((0,-.33,.2),(.98,.24,.17),st,bev=.05,jit=.03); limb((0,-.42,.2),(0,-.5,-.2),[(0,.07),(1,.13)],st)
        for s in(-1,1):
            obj('e',[(s*.12,-.44,.04),(s*.4,-.36,.12),(s*.38,-.36,-.06),(s*.16,-.44,-.08)],[(0,1,2,3)],ey,smooth=False,solid=.03)
            tube([V((s*.5,0,.35)),V((s*.8,0,.5)),V((s*.92,-.05,.8)),V((s*.78,-.1,1.02))],lambda t:.13*(1-t)+.01,go); block((s*.62,0,-.1),(.2,.3,.4),st,bev=.05)
        jaw=.0 if i%2==0 else .1; block((0,-.28,-.56-jaw),(.56,.26,.2),st,bev=.05); obj('m',[(-.25,-.38,-.36),(.25,-.38,-.36),(.2,-.38,-.46-jaw),(-.2,-.38,-.46-jaw)],[(0,1,2,3)],ey,smooth=False)
        lathe([(.1,0),(.14,.06),(.005,.26)],emi('mgem1','#6a6aa0',.8) if daze else emi('mgem','#ff3a6a',4),T3(0,-.36,.46),n=4,smooth=False)
    # ---- 道具：疾風靴、追蹤靈火（0 為地上的、1 與 2 為兩位玩家放出的）、換位鏡 ----
    def boot(i):
        a=math.sin(i/6*math.tau); g=mat('bt','#25b872',rough=.45,emit='#0d7a48',es=.25,coat=.6); go=gold(); so=mat('bs','#5a3426',rough=.8); wm=mat('bw','#fff6e0',rough=.5,emit='#ffe9b0',es=.35)
        block((.08,0,-.46),(.74,.34,.1),so,bev=.03,jit=0); block((-.2,0,-.52),(.18,.34,.1),so,bev=.02,jit=0)
        limb((-.17,0,-.3),(.36,0,-.33),[(0,.17),(.4,.2),(.8,.18),(1,.1)],g,sub=1); limb((-.16,0,-.36),(-.18,0,.24),[(0,.22),(.5,.22),(1,.25)],g,sub=1)
        lathe([(.25,0),(.29,.03),(.29,.12),(.25,.15)],go,T3(-.18,0,.18),n=14); lathe([(.06,-.06),(.09,0),(.06,.06)],emi('bg','#7affc8',3),T3(-.02,-.17,-.16)@Matrix.Rotation(math.pi/2,4,'X'),n=8)
        for k in range(3):
            t=.75+k*.42+a*.28; L=.74-.14*k; q=V((-.1,-.26,.02-.1*k)); limb(q,q+V((-math.cos(t-.55)*L,-.05,math.sin(t-.55)*L+.05)),[(0,.07),(.45,.12),(1,.02)],wm,sy=.5)
    def wisp(i,v):
        a=i/6*math.tau; c,e,h=[('#b45cff','#8a2aff','#f3dcff'),('#ff6a3a','#ff3414','#ffe9a0'),('#4ab4ff','#1a74ff','#e4fbff')][v]
        m=mat(f'ws{v}',c,rough=.3,emit=e,es=1.3); hm=emi(f'wh{v}',h,1.6); ink=mat('wk','#180a26',rough=.4)
        ball((0,0,-.2),.29,m)
        for x,l,o in((0,.74,0),(-.17,.5,1.7),(.17,.52,3.4)):
            w=math.sin(a+o)*.09; tube([V((x,0,-.14)),V((x*1.15+w*.4,0,.05)),V((x*.95-w,0,-.14+l*.65)),V((x*.6+w*1.6,0,-.14+l))],lambda t:.2*(1-t)**.8+.006,m)
        ball((0,-.13,-.26),.2,hm)
        for x in(-1,1): limb((x*.095,-.33,-.27),(x*.095,-.33,-.17),[(0,.035),(.5,.05),(1,.035)],ink)
    def swapper(i):
        M=Matrix.Rotation(-i/6*math.pi,4,'Y'); put=lambda o:(bpy.context.view_layer.update(),setattr(o,'matrix_world',M@o.matrix_world))
        for s,c,e in((0,'#ff5a8a','#ff2a5a'),(1,'#4ad4ff','#1a9aff')):
            m=mat(f'sw{s}',c,rough=.3,emit=e,es=.5,coat=.6); P_=lambda q,r=.4:V((math.cos(q)*r,0,math.sin(q)*r)); b=s*math.pi
            put(tube([P_(b+t) for t in np.linspace(.15,2.05,14)],.075,m)); q=P_(b+2.0); d=(P_(b+2.5)-q).normalized(); F,_=frame(q,q+d); put(lathe([(.005,0),(.19,.005),(.005,.32)],m,F,n=10,smooth=False))
        put(ball((0,0,0),.15,emi('swc','#fff0b0',2.2)))
    def env_main(n,out):
        W_,H_,pitch=SZ[n]; reset(); sc=bpy.context.scene; sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(.24,.21,.5,1); b.inputs[1].default_value=.85
        light('SUN',(-5,-3,9),'#fff0e0',2.6,.12,target=(0,0,0)); light('SUN',(8,6,6),'#6fb8ff',1.1,.1,target=(0,0,0)); light('SUN',(-6,8,5),'#ff9fd0',.9,.1,target=(0,0,0))
        base=re.sub(r'_\d+$','',n); i=int(n[-2:]) if '_' in n else 0
        dict(board=board,south=south,ringp=ringp,key=lambda:key(i),gem=lambda:gem(i),mask=lambda:mask(i),boot=lambda:boot(i),wisp0=lambda:wisp(i,0),wisp1=lambda:wisp(i,1),wisp2=lambda:wisp(i,2),swap=lambda:swapper(i),postA=lambda:post('A'),postB=lambda:post('B'),goal1=lambda:goal('1'),goal2=lambda:goal('2')).get(base,lambda:piece(n))()
        if pitch==PITCH_ENV:
            bpy.context.view_layer.update(); S=Matrix.Diagonal((1,ST,1,1))
            for o in sc.collection.objects:
                if o.type in('MESH','CURVE'): o.matrix_world=S@o.matrix_world
        camera(W_,H_,pitch,40); quality(W_,H_,f'{out}/{n}.exr'); bpy.ops.render.render(write_still=True)
    # ---- 角色 ----
    HW,HH,FOOT,HPPM=160,120,40,22
    TURN=dict(r=0,d=-62,u=118)
    def hero_frames(who):
        from moves import frames; from tween import tween   # 已補間：run 16、jab3 9、hurt 前 5 格
        A={}
        for n,k,p in tween(frames(who),who): A.setdefault(n,[]).append(p)
        pick=dict(idle=[0,2,4,6],run=range(16),slash=[('jab3',i) for i in range(1,9)],hurt=range(5),cast=[('chargeIn',1)]+[('charge',i) for i in range(4)])
        out=[]
        for n,ix in pick.items():
            for d,t in TURN.items():
                for j,q in enumerate(ix):
                    p=dict(A[q[0]][q[1]] if isinstance(q,tuple) else A[n][q]); y=p.get('yaw',-32); p['yaw']=(-18 if d=='r' else -14 if d=='d' else 0)+(y+32)*.5+t; out.append((f'{n}-{d}',j,p))
        for n in('dizzy','win'):
            for j,p in enumerate(A[n]): p=dict(p); p['yaw']=-66; out.append((n,j,p))
        return out
    def hero_main(who,out,part='0/1',flt=None):
        import rig; from render_sprites import setup
        old=rig.body   # 俯視時放大頭部與手腳，小尺寸才看得清楚
        rig.body=lambda p,m:old(p,{**m,'hs':1.62,'tk':m['tk']*1.05,'ak':1.12,'lk':1.1})
        a,b=[int(x) for x in part.split('/')]; setup(1); bpy.data.objects.remove(bpy.context.scene.camera); light('SUN',(-3,-4,9),'#fff0e0',1.4,.12,target=(0,0,0))
        camera(HW,HH,PITCH_HERO,HPPM,HH/2-FOOT); quality(HW,HH,'',28)
        L=[f for f in hero_frames(who) if not flt or f'{f[0]}_{f[1]}' in flt.split(',')]
        for i,(n,k,p) in enumerate(L):
            if i%b!=a: continue
            rig.pose(who,**p); bpy.context.scene.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
    os.makedirs(sys.argv[3],exist_ok=True)
    if sys.argv[1]=='env':
        names=[n for n in SZ if n.startswith(tuple(sys.argv[2].split(',')))]; pt,of=[int(x) for x in (sys.argv[4] if len(sys.argv)>4 else '0/1').split('/')]
        for i,n in enumerate(names):
            if i%of==pt: MATS.clear(); env_main(n,sys.argv[3])
    else: hero_main(int(sys.argv[2]),*sys.argv[3:])
    sys.exit()

# ---- 打包 ----
from pack import read,tone
from scipy.cluster.vq import kmeans2
from scipy.ndimage import binary_dilation,median_filter,label
from PIL import Image
B4=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
w3=np.array([.6,.8,.5]); u8=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
def clean(p,cut):
    rgb,n,z=read(p); al=rgb[...,3]>.5; L,k=label(al)
    for i in range(1,k+1):
        if (L==i).sum()<4: al[L==i]=False
    c=tone(rgb); zz=np.where(al,z,99); line=np.zeros_like(al)
    for dy,dx in((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,(dy,dx),(0,1)); line|=al&(q<90)&(zz-q>cut)
    return np.where(line[...,None],c*.45+np.array([.03,.02,.09]),c),n,al
def normal(n,al,pitch):
    v=np.stack([n[...,0],n[...,1]*sin(pitch)+n[...,2]*cos(pitch),-n[...,1]*cos(pitch)+n[...,2]*sin(pitch)],-1); v=np.round((v*.5+.5)*15)/15; v[~al]=.5; return v
def palette(D,k):
    px=np.concatenate([c[a] for c,_,a in D]); s=px[np.random.default_rng(1).integers(0,len(px),24000)]; pal,_=kmeans2(s*w3,k,iter=30,minit='++',seed=3); return pal[np.isfinite(pal).all(1)]
def snap(c,pal,d=0):
    H,W_=c.shape[:2]; x=c+np.tile(B4,(H//4+1,W_//4+1))[:H,:W_,None]*d; return np.stack([(pal/w3)[(((r*w3)[:,None]-pal)**2).sum(-1).argmin(-1)] for r in x])
def finish(c,al,ink=(.05,.03,.12)):
    ol=binary_dilation(al)&~al; im=np.zeros((*al.shape,4)); im[al,:3]=c[al]; im[ol,:3]=ink; im[al|ol,3]=1; return im
def save(im,nm,o): Image.fromarray(u8(im)).quantize(256,method=2,dither=0).save(o+'.png',optimize=True); Image.fromarray(u8(nm)).quantize(200,dither=0).save(o+'-n.png',optimize=True)
def atlas(items,o,SW):
    order=sorted(range(len(items)),key=lambda i:-items[i][2].shape[0]); x=y=rh=0; pos={}
    for i in order:
        h,w_=items[i][2].shape[:2]
        if x+w_+1>SW: x=0; y+=rh+1; rh=0
        pos[i]=(x,y); x+=w_+1; rh=max(rh,h)
    SH=y+rh; A=np.zeros((SH,SW,4)); N=np.full((SH,SW,3),.5); J={}
    for i,(n,k,im,nm,ox,oy) in enumerate(items): x,y=pos[i]; h,w_=im.shape[:2]; A[y:y+h,x:x+w_]=im; N[y:y+h,x:x+w_]=nm; J.setdefault(n,[]).append([int(v) for v in(x,y,w_,h,ox,oy)])
    save(A,N,o); json.dump({'w':SW,'h':SH,'anims':J},open(o+'.json','w'),separators=(',',':')); print(o,SW,SH,len(items),[os.path.getsize(o+e)//1024 for e in('.png','-n.png')])
def crop(im,nm,cx,cy):
    ys,xs=np.where(im[...,3]>0); a,b,c,d=xs.min(),xs.max()+1,ys.min(),ys.max()+1; return im[c:d,a:b],nm[c:d,a:b],a-cx,cy-c
if len(sys.argv)>1 and sys.argv[1]=='sheet':
    src,o,who=sys.argv[2:5]; fs=sorted(glob.glob(src+'/*.exr')); D=[clean(f,.16) for f in fs]; pal=palette(D,44); it=[]
    for f,(c,n,a) in zip(fs,D):
        im=finish(snap(c,pal),a,(.09,.03,.10) if who=='0' else (.03,.05,.16)); m=re.match(r'(.+)_(\d+)\.exr',os.path.basename(f)); H,W_=a.shape; it.append((m[1],int(m[2]),*crop(im,normal(n,a,PITCH_HERO),W_//2,H-40)))
    atlas(it,o,1024)
elif len(sys.argv)>1 and sys.argv[1]=='pack':
    src,o=sys.argv[2:4]; os.makedirs(o,exist_ok=True); fs=sorted(glob.glob(src+'/*.exr')); it=[]
    stone=[f for f in fs if re.match(r'(post|[hv])[AB]\.',os.path.basename(f))]; pal=palette([clean(f,.3) for f in stone],26) if stone else None
    for f in fs:
        n=os.path.basename(f)[:-4]; big=n in('board','south'); c,nn,a=clean(f,.1 if re.match('key|gem|mask|boot|wisp|swap',n) else .3)
        if big: c=np.stack([median_filter(c[...,i],3) for i in range(3)],-1)*.35+c*.65
        im=finish(snap(c,pal if f in stone else palette([(c,nn,a)],40 if n=='board' else 24),.05 if big else .02),a); nm=normal(nn,a,SZ[n][2])
        if big: save(im,nm,f'{o}/{n}'); print(n,os.path.getsize(f'{o}/{n}.png')//1024); continue
        m=re.match(r'(.+?)_(\d+)$',n); H,W_=a.shape; it.append((m[1] if m else n,int(m[2]) if m else 0,*crop(im,nm,W_//2,H//2)))
    if it: atlas(it,f'{o}/{sys.argv[4] if len(sys.argv)>4 else "props"}',512)
