"""貪食蛇（game05）素材。斜俯視：鏡頭仰角 54 度，一格 = 0.9 公尺 = 36x29 像素。
python g05_snake.py snake <0|1> <out> [part/of] [名稱過濾]　兩條龍蛇：頭（閉嘴、張嘴、暈眩）、身體三種粗細、尾巴，各 16 個方向
python g05_snake.py prop <out> [名稱過濾]　食物、道具、障礙、荊棘、頭像
python g05_snake.py field <0|1|2> <out>　三種場地"""
import sys,math; from env import *
E=math.asin(29/36); C=.9; COLS,ROWS=20,14; N=16
def camera(w,h,cz=0,key=2.6,e=E,rim=1,cy=0):
    reset(); MATS.clear(); sc=bpy.context.scene; sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(.27,.24,.55,1); b.inputs[1].default_value=.8
    light('SUN',(-5,-3,9),'#fff0dc',key,.12,target=(0,0,0)); light('SUN',(7,7,5),'#6fc8ff',1.5*rim,.1,target=(0,0,0)); light('SUN',(-7,8,4),'#ff8fd0',1.5*rim,.1,target=(0,0,0))
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; c.type='ORTHO'; c.ortho_scale=max(w,h)/40; c.clip_end=200
    o.location=(0,cy-40*math.cos(e),cz+40*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0)
    r=sc.render; r.engine='CYCLES'; r.resolution_x=w; r.resolution_y=h; r.film_transparent=True; r.filter_size=.6; r.threads_mode='FIXED'; r.threads=int(os.environ.get('TH','1'))
    cy_=sc.cycles; cy_.samples=36; cy_.use_denoising=True; cy_.denoiser='OPENIMAGEDENOISE'; cy_.max_bounces=3; cy_.diffuse_bounces=1; cy_.use_adaptive_sampling=True; cy_.adaptive_threshold=.05
    sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True
    try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
    except Exception: pass
    r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'
def save(p): bpy.context.scene.render.filepath=p; bpy.ops.render.render(write_still=True)
def turn(a,k=1,at=(0,0,0)):   # 把目前的模型整組轉向、縮放（燈光與鏡頭不動）
    M=Matrix.Translation(V(at))@Matrix.Rotation(a,4,'Z')@Matrix.Scale(k,4); bpy.context.view_layer.update()
    for o in bpy.context.scene.collection.objects:
        if o.type in ('MESH','CURVE') and not o.get('done'): o.matrix_world=M@o.matrix_world; o['done']=1

# ---------- 龍蛇 ----------
def skin(who):
    if who==0: return dict(a=mat('a','#c81e30',rough=.38,bump=.35,scale=16,col2='#8e1230',coat=.4),b=mat('b','#ff5a34',rough=.35,coat=.5),d=mat('d','#3a1026',rough=.5),h=mat('h','#ffc04a',metal=.55,rough=.28),e=emi('e','#fff06a',5),g=emi('g','#ff8a2a',3.2),m=mat('m','#7a1024',rough=.4),t=mat('t','#fff2d8',rough=.3))
    return dict(a=mat('a','#2f78e0',rough=.32,bump=.3,scale=16,col2='#1c48b0',coat=.5),b=mat('b','#b8ecff',rough=.25,coat=.7),d=mat('d','#141a4a',rough=.5),h=mat('h','#7fe8ff',rough=.08,emit='#2fb0ff',es=.9,coat=1),e=emi('e','#e8ffff',5),g=emi('g','#5fe8ff',2.8),m=mat('m','#2a2a86',rough=.4),t=mat('t','#ffffff',rough=.3))
def crystal_(p,q,r,m): M,l=frame(V(p),V(q)); lathe([(r*.7,0),(r,l*.55),(.004,l)],m,M,n=5,smooth=False)
def body(who):
    s=skin(who); ball((0,0,.27),(.30,.35,.27),s['d'])
    ball((-.02,0,.29),(.27,.375,.28),s['a']); ball((-.05,0,.36),(.2,.27,.25),s['b'])
    for y in (-1,1):
        if who==0: limb((-.02,y*.3,.3),(-.2,y*.47,.3),[(0,.075),(1,.004)],s['h'])
        else: crystal_((0,y*.3,.3),(-.16,y*.46,.34),.06,s['h'])
        ball((.1,y*.27,.36),(.05,.05,.05),s['g'])
    if who==0: limb((.02,0,.52),(-.24,0,.84),[(0,.1),(.4,.075),(1,.004)],s['h'])
    else: crystal_((.02,0,.5),(-.14,0,.98),.095,s['h']); 
def tail(who):
    s=skin(who); limb((.22,0,.2),(-.3,0,.16),[(0,.2),(.5,.14),(1,.05)],s['a'])
    if who==0:
        lathe([(.03,0),(.2,.2),(.17,.34),(.005,.62)],s['h'],Matrix.Translation((-.2,0,.17))@Matrix.Rotation(-math.pi/2,4,'Y'),sx=.45,n=16); ball((-.32,0,.24),(.09,.05,.04),s['g'])
    else:
        for y,l in ((0,.62),(-.3,.42),(.3,.42)): crystal_((-.16,y*.2,.18),(-.2-l,y,.26),.085,s['h'])
def head(who,mood):
    s=skin(who); op=dict(c=0,o=1,d=.45)[mood]; U=Matrix.Translation((-.05,0,.34))@Matrix.Rotation(-.42*op,4,'Y')@Matrix.Translation((.05,0,-.34)); L=Matrix.Translation((-.05,0,.26))@Matrix.Rotation(.5*op,4,'Y')@Matrix.Translation((.05,0,-.26))
    def up(o): bpy.context.view_layer.update(); o.matrix_world=U@o.matrix_world; return o
    def lo(o): bpy.context.view_layer.update(); o.matrix_world=L@o.matrix_world; return o
    w=1 if who==0 else .86
    ball((-.2,0,.3),(.32,.36,.29),s['d']); up(ball((0,0,.4),(.42,.4*w,.27),s['a'])); up(ball((.36,0,.33),(.34,.27*w,.17),s['a'])); up(ball((.2,0,.5),(.42,.15,.13),s['b'])); up(ball((.52,0,.36),(.17,.2*w,.12),s['b']))
    lo(ball((.24,0,.17),(.42,.27*w,.1),s['m'])); lo(ball((.24,0,.22),(.36,.2*w,.07),mat('tongue','#ff6a8a' if who==0 else '#8a7bff',rough=.4)))
    if op:
        for y in (-1,1):
            for x,l in ((.56,.22),(.4,.14),(.26,.12)): up(limb((x,y*.17*w,.26),(x+.02,y*.17*w,.26-l),[(0,.05),(1,.004)],s['t'])); 
            lo(limb((.52,y*.15*w,.22),(.54,y*.15*w,.38),[(0,.04),(1,.004)],s['t']))
    for y in (-1,1):
        up(ball((.62,y*.09,.43),(.035,.03,.03),s['d']))
        up(ball((.2,y*.265*w,.5),(.15,.1,.11),s['d']))
        if mood=='d':
            for a in (.8,-.8): c=V((.21,y*.31*w,.6)); q=V((math.cos(a)*.13,math.sin(a)*.13,0)); up(tube([c-q,c+q],.032,s['t'],res=1))
        else:
            up(ball((.22,y*.3*w,.55),(.115,.075,.085),s['e'])); up(ball((.255,y*.325*w,.6),(.035,.03,.045),s['d']))
            up(limb((.02,y*.33*w,.62),(.38,y*.2*w,.58),[(0,.075),(.5,.07),(1,.01)],s['a' if who==0 else 'b']))
        if who==0:
            up(tube([V((-.1,y*.24,.56)),V((-.34,y*.36,.76)),V((-.62,y*.42,.8)),V((-.86,y*.32,.98))],lambda t:.105*(1-t)**.7+.006,s['h'])); up(limb((-.02,y*.34,.36),(-.3,y*.6,.36),[(0,.08),(1,.004)],s['h'])); up(limb((.12,y*.32,.28),(-.06,y*.52,.24),[(0,.055),(1,.004)],s['h']))
        else:
            up(crystal_o((-.12,y*.2,.5),(-.62,y*.42,.92),.1,s['h'])); up(crystal_o((-.08,y*.3,.4),(-.42,y*.64,.52),.075,s['h'])); up(tube([V((.5,y*.16,.3)),V((.5,y*.42,.34)),V((.2,y*.6,.4)),V((-.1,y*.66,.5))],lambda t:.026*(1-t)+.008,s['g'],res=1))
    if who==0: up(limb((.34,0,.5),(.36,0,.74),[(0,.075),(1,.004)],s['h'])); up(ball((-.06,0,.66),(.1,.05,.03),s['g']))
    else: up(crystal_o((-.06,0,.56),(-.46,0,1.14),.12,s['h'])); up(ball((.16,0,.64),(.06,.05,.03),s['g']))
def crystal_o(p,q,r,m): M,l=frame(V(p),V(q)); return lathe([(r*.7,0),(r,l*.5),(.004,l)],m,M,n=5,smooth=False)
def wings(who):   # 狂龍形態的翅膀
    s=skin(who); w=mat('wg','#ff8a2a',rough=.4,emit='#ff4a1a',es=.5)
    for y in (-1,1):
        r_=V((-.12,y*.3,.44))
        if who==0:
            T=[V((-.05,y*1.12,1.0)),V((-.5,y*1.2,.72)),V((-.86,y*.86,.5)),V((-.86,y*.4,.4))]
            for q in T[:3]: tube([r_,(r_+q)/2+V((.06,0,.1)),q],lambda t:.06*(1-t)+.012,s['h'],res=1)
            for q0,q1 in zip(T,T[1:]): obj('w',[r_,q0,(q0+q1)/2*.86+r_*.14,q1],[(0,1,2,3)],w,solid=.02,smooth=False)
        else:
            for q,k in ((V((.02,y*1.14,1.0)),.11),(V((-.4,y*1.16,.76)),.1),(V((-.72,y*.9,.56)),.09),(V((-.86,y*.56,.42)),.08)): crystal_(r_,q,k,s['h'])
def snake(who,out,part,of,flt):
    L=[(f'h{m}',(lambda m=m:head(who,m)),1.05) for m in 'cod']+[(f'b{i}',lambda:body(who),k) for i,k in enumerate((1,.8,.6))]+[('t',lambda:tail(who),1),('hr',lambda:(head(who,'o'),wings(who)),1.34),('br',lambda:body(who),1.24)]; j=0
    for n,f,k in L:
        for i in range(N):
            j+=1
            if (flt and n not in flt) or j%of!=part: continue
            q=180 if n=='hr' else 104; camera(q,q,cz=.36,key=3.4); f(); turn(i/N*math.tau,k); save(f'{out}/{n}_{i:02d}.exr')

# ---------- 道具 ----------
def leafy(x,z,a=0,m=None): m=m or mat('lf','#58c24a',rough=.5); obj('lf',[(x,0,z),(x+.12,-.09,z+.09),(x+.28,-.03,z+.07),(x+.13,.08,z+.09)],[(0,1,2,3)],m,solid=.03)
def apple(c='#ff2a34',c2='#b00f3a'): lathe([(.05,-.27),(.2,-.29),(.3,-.12),(.33,.06),(.26,.2),(.1,.23),(.03,.16)],mat('ap'+c,c,rough=.18,coat=1,col2=c2,scale=3,emit=c,es=.12),Matrix.Translation((0,0,.32))); tube([V((0,0,.46)),V((.02,0,.6)),V((.08,0,.7))],.032,mat('stem','#7a4a2a'),res=1); leafy(.03,.6)
def pear(): lathe([(.05,-.28),(.22,-.28),(.31,-.1),(.26,.06),(.15,.2),(.13,.32),(.03,.38)],mat('pr','#a8e83a',rough=.2,coat=1,col2='#5cb02c',scale=3,emit='#8adc2a',es=.12),Matrix.Translation((0,0,.31))); tube([V((0,0,.66)),V((.05,0,.8))],.032,mat('stem','#7a4a2a'),res=1); leafy(.02,.7)
def plum():
    m=mat('pl','#a04aff',rough=.16,coat=1,col2='#6a1fd0',scale=3,emit='#8a2aff',es=.2)
    for x,y,z in ((-.17,-.05,.2),(.17,-.05,.2),(0,-.16,.18),(0,.12,.24),(-.08,-.02,.44),(.12,0,.42)): ball((x,y,z),.17,m)
    leafy(-.03,.56); tube([V((0,0,.5)),V((.02,0,.7))],.03,mat('stem','#7a4a2a'),res=1)
def gold():
    g=mat('gd','#ffc02a',metal=.75,rough=.18,emit='#ff9a1a',es=.35); lathe([(.05,-.3),(.22,-.32),(.34,-.12),(.37,.08),(.29,.24),(.1,.27),(.03,.18)],g,Matrix.Translation((0,0,.36))); tube([V((0,0,.54)),V((.02,0,.68)),V((.1,0,.8))],.036,mat('stem','#8a4a1a'),res=1)
    for a in (0,2.1,4.2): leafy(.03,.66,m=mat('gl','#fff0a0',metal=.6,rough=.2,emit='#ffd86a',es=.5)); turn(a) if a<4 else None
def scrap(who):
    m=mat('sc',('#ff3a4a','#3aa0ff')[who],rough=.12,coat=1,emit=('#ff2a2a','#2a8aff')[who],es=.5); 
    for p,q,r in (((-.02,0,.02),(.08,-.02,.46),.15),((-.12,-.05,.02),(-.3,-.1,.3),.1),((.1,-.05,.02),(.32,-.1,.26),.1)): crystal_(p,q,r,m)
def magnet(): 
    tube([V((-.24,0,.68)),V((-.25,0,.4)),V((-.17,0,.18)),V((0,0,.1)),V((.17,0,.18)),V((.25,0,.4)),V((.24,0,.68))],.1,mat('mg','#ff2a3a',rough=.25,coat=1,emit='#ff1a2a',es=.15)); w=mat('mw','#f4f4ff',metal=.5,rough=.25)
    for x in (-.245,.245): limb((x,0,.6),(x,0,.82),[(0,.115),(1,.115)],w)
def storm():
    ball((0,0,.4),.33,mat('st','#7a3cff',rough=.1,coat=1,emit='#5a1fe0',es=.7)); go=mat('gd','#ffc02a',metal=.8,rough=.25); lathe([(.24,0),(.28,.05),(.2,.14),(.24,.18)],go)
    obj('b',[(.02,-.36,.68),(-.17,-.36,.38),(-.02,-.36,.40),(-.1,-.36,.14),(.17,-.36,.46),(.03,-.36,.45),(.12,-.36,.66)],[(0,1,2,3,4,5,6)],emi('bo','#fff27a',6),smooth=False)
def shield():
    b=mat('sh','#1f8ae0',rough=.2,coat=1,emit='#1a7ae0',es=.3); go=mat('gd','#ffd05a',metal=.8,rough=.25); P=[(-.3,.74),(0,.82),(.3,.74),(.29,.42),(.17,.18),(0,.04),(-.17,.18),(-.29,.42)]
    obj('s',[(x,-.02-.1*(1-abs(x)/.3),z) for x,z in P],[tuple(range(8))],b,solid=.08,smooth=False); tube([V((x,-.09,z)) for x,z in P+P[:1]],.045,go,res=2); crystal_((0,-.2,.3),(0,-.2,.66),.09,emi('gm','#aef4ff',3))
def bomb_():
    k=len(bpy.data.objects); bomb(); bpy.context.view_layer.update()
    for o in list(bpy.data.objects)[k:]: o.matrix_world=Matrix.Translation((0,0,.42))@Matrix.Rotation(.75,4,'X')@Matrix.Scale(.86,4)@o.matrix_world
def crown():
    g=mat('gd','#ffc83a',metal=.8,rough=.2,emit='#ff9a1a',es=.25); lathe([(.2,0),(.22,.02),(.22,.12),(.17,.12)],g)
    for i in range(6): a=i/6*math.tau+.3; p=V((math.cos(a)*.2,math.sin(a)*.2,.08)); limb(p,p*1.25+V((0,0,.24)),[(0,.075),(1,.005)],g)
    ball((0,-.22,.07),.05,emi('rb','#ff3a5a',3))
def rock_():
    s=slab(1); block((0,0,.12),(.88,.88,.26),s,bev=.05,jit=.03); lathe([(.36,0),(.38,.05),(.35,.12),(.34,.5),(.37,.56)],s,Matrix.Translation((0,0,.22)),n=14,smooth=False); rock((0,0,.82),(.34,.34,.16),s,disp=.4,sub=4,seed=3); g=emi('rn','#49c8ff',2.6)
    q=.13; obj('r',[(-q,-.4,.48),(0,-.42,.48-q*1.4),(q,-.4,.48),(0,-.4,.48+q*1.4)],[(0,1,2,3)],g); grass(-.44,.44,-.46,-.36,.0,26,.2)
def hole():
    s=slab(1)
    for i in range(12): a=(i+.5)/12*math.tau; o=block((0,0,0),(.22,.21,.2),s,bev=.03,jit=.02); o.matrix_world=Matrix.Translation((math.cos(a)*.42,math.sin(a)*.42,.08))@Matrix.Rotation(a+math.pi/2,4,'Z')
def thorn(i):
    r=random.Random(i*9+1); m=mat('th','#7a1f5a',rough=.4,bump=.5,scale=9,col2='#401040'); t=mat('tp','#ff4a7a',rough=.3,emit='#ff2a5a',es=.5)
    for k in range(4):
        a=r.random()*6.28; p=[V((math.cos(a)*.52,math.sin(a)*.52,.02)),V((math.cos(a+.9)*.3,math.sin(a+.9)*.3,.34)),V((math.cos(a+2)*.26,math.sin(a+2)*.26,.46)),V((math.cos(a+3.1)*.52,math.sin(a+3.1)*.52,.02))]; tube(p,.075,m,res=2)
        for q in p[1:3]:
            for _ in range(2): d=V((r.uniform(-1,1),r.uniform(-1,1),r.uniform(.5,1.4))).normalized(); limb(q*.93,q*.93+d*.36,[(0,.065),(1,.004)],t)
PROP=dict(f0=(44,48,apple),f1=(44,52,pear),f2=(48,48,plum),gold=(56,60,gold),s0=(44,44,lambda:scrap(0)),s1=(44,44,lambda:scrap(1)),magnet=(48,52,magnet),storm=(48,48,storm),shield=(48,52,shield),bomb=(52,56,bomb_),crown=(36,32,crown),rock=(56,72,rock_),hole=(56,48,hole),th0=(56,56,lambda:thorn(0)),th1=(56,56,lambda:thorn(1)),th2=(56,56,lambda:thorn(2)))
def prop(out,flt):
    for n,(w,h,f) in PROP.items():
        if flt and n not in flt: continue
        camera(w,h,cz=dict(crown=.12,hole=.05,rock=.45).get(n,.36),key=3.4); f(); save(f'{out}/{n}.exr')
    for who in (0,1):
        if flt and 'face' not in flt: continue
        camera(68,68,cz=.62,key=3.2,e=.35); head(who,'c'); turn(-1.05 if who==0 else math.pi+1.05,1.08); save(f'{out}/face{who+1}.exr')

# ---------- 場地 ----------
THEME=[dict(f=('#47485a','#565766','#3b3c4e'),s='#363d66',s2='#444c7a',d='#2b3058',moss=None,gl='#49c8ff',ed='#6f7cae',gr=500),dict(f=('#40524e','#46654f','#33443f'),s='#33464e',s2='#46584f',d='#273840',moss='#3f8a4a',gl='#7dffb0',ed='#789082',gr=1500),dict(f=('#4f4456','#635468','#423848'),s='#44345e',s2='#553f70',d='#342852',moss=None,gl='#ff7ae0',ed='#8a6cb0',gr=350)]
TH=0
def slab(k=0): t=THEME[TH]; return mat(f'sl{k}',t['s'] if k else t['s'],rough=.8,bump=.7,scale=3,col2=t['s2'],moss=t['moss'],edge=t['ed'])
def field(who,out):
    global TH; TH=who; t=THEME[who]; W,HH=1060,620; camera(W,HH,key=1.7,cy=1.0,rim=.55); R.seed(who*7+3)
    a=mat('ta',t['s'],rough=.85,bump=.55,scale=3,col2=t['s2'],edge=t['ed'],moss=t['moss']); b=mat('tb',t['d'],rough=.85,bump=.55,scale=3,col2=t['s'],edge=t['s2'],moss=t['moss']); dk=mat('dk','#1a1c3a',rough=.9,bump=.9,scale=2,col2=t['d'],edge=t['s'],moss=t['moss']); gl=emi('gl',t['gl'],2.6)
    f=t['f']; fa=mat('fa',f[0],rough=.85,bump=.6,scale=3,col2=f[1],edge=f[1]); fb=mat('fb',f[2],rough=.85,bump=.6,scale=3,col2=f[0],edge=f[0])
    X,Y=COLS*C/2,ROWS*C/2
    for i in range(COLS):
        for j in range(ROWS):
            block((-X+(i+.5)*C,-Y+(j+.5)*C,-.1+R.uniform(-.012,.012)),(C-.035,C-.035,.2),fa if (i+j)%2 else fb,bev=.03,jit=.012,sub=2)
    obj('base',[(-X,-Y,-.16),(X,-Y,-.16),(X,Y,-.16),(-X,Y,-.16)],[(0,1,2,3)],dk)
    # 中央與四角的符文
    def rune(x,y,k,n=4):
        for r_ in (k,k*.72): tube([V((x+math.cos(q)*r_,y+math.sin(q)*r_,.012)) for q in np.linspace(0,math.tau,40)],.022,mat('rl',t['gl'],emit=t['gl'],es=.12),res=1)
        for q in range(n): g=q/n*math.tau; p=V((x+math.cos(g)*k*.86,y+math.sin(g)*k*.86,.02)); obj('d',[p+V((-.12,0,0)),p+V((0,-.16,0)),p+V((.12,0,0)),p+V((0,.16,0))],[(0,1,2,3)],mat('rl',t['gl']))
    rune(0,0,2.3,8)
    obj('gnd',[(-16,-13,-.6),(16,-13,-.6),(16,14,-.6),(-16,14,-.6)],[(0,1,2,3)],mat('gd2','#161a34',rough=.95,bump=.8,scale=1.2,col2='#22304a',moss='#24523e')); grass(-13.5,13.5,-Y-2.2,-Y-1,-.58,t['gr']*2,.34)
    # 圍牆：後高前低
    for y,h,s_ in ((Y+.42,1.0,1),(-Y-.42,.02,-1)):
        x=-X-.8
        while x<X+.75: w=min(R.uniform(.8,1.5),X+.8-x); block((x+w/2,y,h/2-.3),(w-.04,.74,h+.6),dk,bev=.06,jit=.05); block((x+w/2,y-.02*s_,h+.05),(w-.02,.9,.16),a,bev=.04,jit=.03); x+=w
    for sx in (-1,1):
        y=-Y-.4
        while y<Y+.4: w=min(R.uniform(.8,1.4),Y+.45-y); block((sx*(X+.42),y+w/2,-.05),(.74,w-.04,.95),dk,bev=.06,jit=.05); block((sx*(X+.42),y+w/2,.44),(.9,w-.02,.16),a,bev=.04,jit=.03); y+=w
    # 後方：斷柱、拱牆、火盆底座、水晶
    ir=mat('iron','#5b5870',metal=.6,rough=.45); go=mat('gold','#d8963c',metal=.8,rough=.35)
    for sx in (-1,1):
        for x,y,h,r_ in ((X+.42,Y+.45,2.3,.42),(X+.42,-Y-.42,.9,.42),(6.1,Y+.6,1.7,.36),(X+.42,0,1.0,.38)):
            block((sx*x,y,.3),(r_*2.7,r_*2.7,.8),a,bev=.06,jit=.04); lathe([(r_,0),(r_*.94,.08),(r_*.88,h),(r_*1.1,h+.08),(r_*1.15,h+.2)],a,Matrix.Translation((sx*x,y,.65)),n=12,smooth=False)
            if y!=0 and h!=1.7: lathe([(.16,0),(.34,.12),(.42,.3),(.36,.3)],go,Matrix.Translation((sx*x,y,.85+h))); light('POINT',(sx*x,y-.5,1.9+h),'#ff9440',90,.3); ball((sx*x,y,1.1+h),(.34,.34,.06),emi('coal','#ff7a2a',4))
            else: crystal(sx*x,y,.85+h,.55,n=6,lit=25)
        for i in range(7): x=R.uniform(X+1.5,X+4); y=-Y+i*2.0+R.uniform(-.5,.5); rock((sx*x,y,-1.2),(R.uniform(.9,1.5),R.uniform(.9,1.4),R.uniform(.7,1.3)),rockm(),disp=.5,sub=5,seed=i+sx*3+who)
        for i in range(3): crystal(sx*R.uniform(X+1.5,X+2.8),-Y+1.5+i*4.2,-.4,R.uniform(.7,1.1),n=6,lit=30)
        grass(min(sx*(X+.95),sx*(X+3.4)),max(sx*(X+.95),sx*(X+3.4)),-Y,Y,-.5,t['gr']*2,.36)
    for i in range(9): rock((-X+i*2.4,Y+2.3+R.uniform(0,.8),-.6),(1.5,1.1,R.uniform(.9,1.6)),rockm(),disp=.5,sub=5,seed=i+20+who)
    for i in range(8): x=-X+1+i*2.4; q=.14; obj('g',[(x-q,Y+.02,.45),(x,Y+.02,.45-q*1.5),(x+q,Y+.02,.45),(x,Y+.02,.45+q*1.5)],[(0,1,2,3)],gl)
    grass(-X-.8,X+.8,Y+.35,Y+.8,1.1,t['gr'],.3); grass(-X,X,-Y-.75,-Y-.5,.42,t['gr']//2,.2)
    for x0,x1,y0,y1 in ((-X,X,Y-.22,Y-.02),(-X,X,-Y+.02,-Y+.1),(-X,-X+.12,-Y,Y),(X-.12,X,-Y,Y)): grass(x0,x1,y0,y1,0,t['gr']//5,.2)
    bpy.context.scene.cycles.samples=48; save(f'{out}/field{who}.exr')
if __name__=='__main__':
    k=sys.argv[1]
    if k=='snake': p,o=[int(v) for v in (sys.argv[4] if len(sys.argv)>4 else '0/1').split('/')]; snake(int(sys.argv[2]),sys.argv[3],p,o,sys.argv[5].split(',') if len(sys.argv)>5 else None)
    elif k=='prop': prop(sys.argv[2],sys.argv[3].split(',') if len(sys.argv)>3 else None)
    else: field(int(sys.argv[2]),sys.argv[3])
