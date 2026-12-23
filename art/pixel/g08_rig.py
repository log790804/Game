"""接水果（game08）的兩位搬運工：赤虎（玩家 1，精瘦、長圍巾與虎尾）與蒼狼（玩家 2，寬肩、鬃毛與短披風）。雙手把籃子頂在頭上。
python g08_rig.py <tiger|wolf> <out dir> [part/of] [動作名稱]；python g08_rig.py face <out dir> 產生 HUD 頭像"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from brawl_rig import spike
import render_sprites as RS
S=math.sin; TAU=math.tau
RS.PPM=30   # 籃口在 86 像素高，身高約 62 像素
def eyes(p,c,x=.17,y=.1,z=.045):
    dk=mat('ink','#1c1230',rough=.9)
    for s in (-1,1):
        e=.25+.75*min(1.3,p['eye']); obj('e0',[(x-.06,s*(y+.075),z+.07),(x+.045,s*(y-.065),z+.045),(x+.05,s*(y-.065),z-.05),(x-.055,s*(y+.07),z-.045)],[(0,1,2,3)],dk,smooth=False,solid=.02)
        obj('e1',[(x-.035,s*(y+.05),z+.034*e),(x+.05,s*(y-.035),z+.008*e),(x+.055,s*(y-.035),z-.036*e),(x-.03,s*(y+.045),z-.026*e)],[(0,1,2,3)],emi('eye'+c,c,2.2),smooth=False,solid=.03)
def tiger(p):
    fu=mat('fur','#f08a2c',rough=.75); wh=mat('fur2','#fff0dc',rough=.8); st=mat('stripe','#3a1c2c',rough=.8); rd=mat('red','#e0263a',rough=.6); r2=mat('red2','#98123a',rough=.7); go=mat('gold','#ffc44a',metal=.7,rough=.35); pt=mat('pant','#4a3056',rough=.85); bt=mat('boot','#6a3a34',rough=.7)
    body(p,dict(th=pt,plate=pt,shin=r2,trim=go,boot=bt,up=fu,fore=wh,glove=fu,torso=rd,belly=wh,rib=r2,belt=go,tk=.82,ak=.8,lk=.86,sw=.26,hs=1.34,band=rd)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    within(Mc,lambda:[obj('v',[(.2,-.11,.22),(.235,.0,.22),(.2,.11,.22),(.27,0,-.12)],[(0,1,3),(1,2,3)],wh,smooth=False,solid=.02),*[tube([V((.12,s*.17,.25)),V((.25,s*.06,.05)),V((.24,0,-.14))],.024,go) for s in(-1,1)]])
    for k in ('_AF','_AB'):   # 上臂虎紋
        s,e,h=p[k]
        for t in (.45,.72): limb(s.lerp(e,t),s.lerp(e,t+.12),[(0,.118),(1,.112)],st)
    for a in (.5,-.6,1.5,-1.6): ribbon(pel+V((math.cos(a)*.17,math.sin(a)*.17,.03)),265+a*5,p['ca']+16+a*4,.36,.12,8,p['cp']+a,rd,nu=7,nv=10,spread=1.3,fold=.02)
    q=[pel+V((-.16,.03,.0))]; ang=D(205+8*S(p['cp']))   # 虎尾
    for i in range(13): ang+=D(-13-3*S(p['cp']+i*.3)+(6 if i<4 else 0)); q.append(q[-1]+V((math.cos(ang)*.085,.012,math.sin(ang)*.085)))
    tube(q,.062,fu,res=3)
    for i in (4,7,10): tube(q[i:i+2],.068,st,res=3)
    tube(q[11:],.07,wh,res=3)
    def head():
        ball((-.02,0,.02),(.215,.205,.21),fu); ball((.15,0,-.075),(.105,.12,.085),wh); ball((.09,0,-.13),(.1,.1,.06),wh); ball((.25,0,-.035),(.03,.04,.026),st)
        for s in (-1,1):
            ball((.06,s*.15,-.09),(.11,.07,.09),wh); limb((-.03,s*.13,.13),(-.07,s*.25,.31),[(0,.1),(.5,.085),(1,.02)],fu,n=10,sx=.6); limb((.015,s*.145,.15),(-.02,s*.24,.27),[(0,.055),(1,.01)],st,n=8,sx=.4)
            for z,l in ((.0,.11),(-.075,.1)): limb((.02,s*.19,z),(.02-l,s*.205,z+.035),[(0,.03),(1,.008)],st,n=6)
            spike(V((-.02,s*.18,-.1)),V((-.1,s*.26,-.22)),.07,wh,6)
        for y in (-.07,0,.07): limb((.13,y,.165),(.02,y*1.3,.225),[(0,.018),(.5,.03),(1,.012)],st,n=6)
        eyes(p,'#ffe25a')
        lathe([(.222,-.03),(.232,0),(.222,.03)],rd,T(-.02,0,.125)@Ry(-8),sy=.95)
    within(Mh,head); nk=Mc@V((.0,0,.24)); lathe([(.13,-.06),(.2,-.02),(.19,.05),(.12,.08)],rd,T(*nk)@p['_Rt'])
    for k in range(2): ribbon(nk+V((-.13,.08-k*.12,.02)),200-24*k,p['ca']-34+k*16,.95-.2*k,.075,18+p['cw'],p['cp']+k*1.2,rd if k==0 else r2,nu=6,nv=24,spread=1.5,fold=.015)
def wolf(p):
    fu=mat('wfur','#8fa0c8',rough=.8); wh=mat('wfur2','#eef4ff',rough=.8); dk=mat('dark','#232a4e',rough=.8); bl=mat('blue','#2c6ac8',rough=.6); b2=mat('blue2','#1c3a8a',rough=.75); si=mat('silver','#cdd9f2',metal=.7,rough=.3); pt=mat('wpant','#3a3f66',rough=.85); lt=mat('lth','#6a5870',rough=.7)
    body(p,dict(th=pt,plate=pt,shin=lt,trim=si,boot=dk,up=mat('wfur3','#6a7ab0',rough=.8),fore=b2,glove=fu,torso=bl,belly=dk,rib=b2,belt=lt,tk=1.02,ak=1.0,lk=1.0,sw=.32,hs=1.36,band=si)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    within(Mc,lambda:[tube([V((.12,-.27,.22)),V((.31,-.04,.03)),V((.14,.25,-.2))],.034,lt),ball((.3,-.04,.03),(.035,.055,.055),si)])
    for s,y in ((p['_sF'],-1),(p['_sB'],1)): within(T(*s)@p['_Rt'],lambda:[ball((0,y*.05,.02),(.2,.18,.17),si,rot=(y*.5,0,0),cut=lambda c:c.z<-.15),ball((0,y*.05,-.03),(.21,.19,.12),b2,rot=(y*.5,0,0),cut=lambda c:c.z<-.1 or c.z>.3)])
    ribbon(Mc@V((-.19,0,.2)),250,p['ca'],.78*p['cl'],.31,11+p['cw'],p['cp'],bl,jag=.18,spread=1.5); ribbon(Mc@V((-.17,0,.2)),252,p['ca']+7,.72*p['cl'],.29,11+p['cw'],p['cp'],b2,jag=.1,spread=1.5)
    q=[pel+V((-.17,-.05,-.02))]; ang=D(222+6*S(p['cp']+1))
    for i in range(8): ang+=D(3+5*S(p['cp']+i*.6)); q.append(q[-1]+V((math.cos(ang)*.1,0,math.sin(ang)*.1)))
    tube(q[:7],lambda t:.05+.085*S(min(1,t*1.2)*math.pi*.7),fu,res=3); tube(q[5:],lambda t:.125*(1-t)+.01,wh,res=3)
    def head():
        ball((-.03,0,.02),(.205,.2,.2),fu); limb((.05,0,-.03),(.35,0,-.075),[(0,.15),(.4,.115),(.85,.075),(1,.05)],fu,sy=.9); limb((.06,0,-.095),(.32,0,-.12),[(0,.12),(.5,.085),(1,.045)],wh,sy=.85); ball((.36,0,-.05),(.035,.045,.035),dk)
        for s in (-1,1):
            limb((-.05,s*.12,.13),(-.11,s*.19,.39),[(0,.095),(.5,.07),(1,.004)],fu,n=8,sx=.6); limb((-.0,s*.125,.16),(-.065,s*.185,.33),[(0,.05),(1,.004)],dk,n=8,sx=.4)
            for z,l,m in ((.03,.2,fu),(-.07,.24,wh),(-.16,.18,fu)): spike(V((-.02,s*.16,z)),V((-.02-l*.75,s*.29,z-l*.55)),.085,m,6)
            tube([V((.13,s*.15,.1)),V((.21,s*.05,.07))],.026,dk,res=1)
        for i,(z,l) in enumerate(((.16,.2),(.05,.27),(-.08,.3),(-.2,.27))):
            for y in (-.1,0,.1): spike(V((-.13,y,z)),V((-.15-l,y*1.7,z-l*.45)),.09,dk if i%2 else fu,6)
        eyes(p,'#6fe6ff',.165,.095,.04)
    within(Mh,head)
    within(Mc,lambda:[spike(V((math.cos(a)*.12,math.sin(a)*.13,.27)),V((math.cos(a)*.27,math.sin(a)*.3,.1)),.085,wh,6) for a in np.linspace(0,TAU,11)[:-1]])
WHO=dict(tiger=tiger,wolf=wolf)
def frames(who):
    out=[]; F=who=='tiger'; A=lambda **k:k
    def add(n,ps): out.extend((n,i,p) for i,p in enumerate(ps))
    U=dict(hF=(.06,1.98),hB=(.0,1.97),bend=2.6); st=dict(pz=.83,lean=4,head=-4,fF=(.2,.1),fB=(-.2,.1),yaw=-34,**U)
    add('idle',[{**st,'pz':.83-.016*S(i/6*TAU),'cp':i/6*TAU,'ca':236+5*S(i/6*TAU),'cw':3} for i in range(6)])
    run=[]
    for i in range(8):
        a=i/8*TAU; f=lambda s,c:(s*.46,.12+max(0,c)*.3+max(0,-s)*.16); s,c=S(a),math.cos(a)
        run.append({**st,'pz':.8+.045*abs(c),'lean':15,'head':-10,'fF':f(s,c),'fB':f(-s,-c),'tF':max(0,-s)*55-max(0,s)*12,'tB':max(0,s)*55-max(0,-s)*12,'tw':8*s,'ca':196+8*c,'cw':10,'cp':a*2,'yaw':-28})
    add('run',run)
    add('jump',[{**st,'fF':(.26,.44),'fB':(-.16,.04),'tF':15,'tB':50,'ca':262,'cw':6,'cp':i*1.4,'lean':6} for i in range(2)])
    add('fall',[{**st,'fF':(.28,.28+.05*i),'fB':(-.26,.36),'tF':20,'tB':45,'lean':2,'ca':130-12*i,'cw':12,'cp':i*2} for i in range(2)])
    add('land',[{**st,'pz':.62,'lean':16,'fF':(.36,.1),'fB':(-.32,.1),'ca':140,'cw':10,'cp':1,'hF':(.2,1.8),'hB':(.02,1.8)}])
    # 衝撞：前肩壓低往前頂，後手扶住籃子
    d=dict(yaw=-18,cw=10,ca=184,eye=1.3); add('dash',[{**st,**d,'pz':.72,'lean':30,'tw':18,'head':-16,'fF':(.42,.12),'fB':(-.4,.14),'tB':35,'hF':(.52,1.02),'hB':(-.12,1.9),'cp':0},{**st,**d,'pz':.7,'lean':38,'tw':30,'head':-22,'fF':(.5,.12),'fB':(-.56,.2),'tB':55,'hF':(.6,1.05),'hB':(-.14,1.86),'cp':1.6},{**st,**d,'pz':.71,'lean':36,'tw':28,'head':-22,'fF':(.3,.26),'fB':(-.5,.3),'tB':60,'hF':(.6,1.0),'hB':(-.14,1.87),'cp':3.2}])
    add('throw',[{**st,'lean':-10,'tw':-24,'hF':(-.28,1.8),'hB':(.02,1.94),'cp':0},{**st,'lean':22,'tw':26,'pz':.78,'fF':(.42,.1),'fB':(-.34,.12),'hF':(.8,1.45),'hB':(-.04,1.93),'yaw':-20,'cp':1.5,'ca':200},{**st,'lean':16,'tw':16,'pz':.8,'fF':(.36,.1),'fB':(-.3,.12),'hF':(.6,1.1),'hB':(-.02,1.95),'yaw':-24,'cp':3}])
    add('hurt',[{**st,'lean':-24,'head':-18,'pz':.8,'fF':(.34,.24),'fB':(-.3,.1),'hF':(.5,1.66),'hB':(-.4,1.72),'eye':-.1,'ca':300,'cw':14,'cp':0},{**st,'lean':-30,'head':-22,'pz':.76,'fF':(.42,.2),'fB':(-.3,.1),'hF':(.46,1.5),'hB':(-.5,1.6),'eye':-.1,'ca':290,'cw':14,'cp':2},{**st,'lean':10,'head':14,'pz':.7,'fF':(.28,.1),'fB':(-.28,.1),'hF':(.24,1.84),'hB':(.0,1.84),'eye':.0,'cp':3.4}])
    # 抱緊籃子：壓低重心，雙手環抱；煞車：身體後仰、前腳頂住
    add('guard',[{**st,'pz':.6-.02*i,'lean':20,'head':-6,'fF':(.36,.1),'fB':(-.38,.1),'hF':(.56,.98),'hB':(.5,.9),'bend':1,'eye':1.2,'yaw':-26,'cp':i*1.6,'cw':6} for i in range(2)])
    add('skid',[{**st,'pz':.7,'lean':-16,'head':10,'fF':(.52,.1),'fB':(-.1,.12),'tF':-14,'ca':150,'cw':12,'cp':1,'yaw':-24}])
    add('win',[{**st,'lean':-4,'head':-10,'lift':.12*abs(S(i/6*TAU)),'fF':(.2,.1+.1*abs(S(i/6*TAU))),'hF':(.0,2.03),'hB':(.06,2.03),'eye':1.2,'yaw':-40,'cp':i/6*TAU,'cw':8} for i in range(6)])
    add('lose',[{**st,'lean':34,'head':22,'pz':.56+.012*S(i/4*TAU),'fF':(.16,.1),'fB':(-.42,.12),'tB':40,'hF':(.5,.42),'hB':(.3,.4),'eye':.0,'cp':i/4*TAU} for i in range(4)])
    return out
def pose(who,**k):
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,**k,'who':who}; piv=T(p['px'],0,p['pz']+.1); within(T(0,0,p['lift'])@Rz(p['yaw'])@piv@Ry(p['rot'])@piv.inverted(),lambda:WHO[who](p))
if __name__=='__main__':
    who,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); RS.setup(int(os.environ.get('TH','1'))); sc=bpy.context.scene
    if who=='face':
        from brawl_faces import out as save
        r=sc.render; o=sc.camera; r.resolution_x=r.resolution_y=40; o.data.ortho_scale=40/48; e=D(6); r.filepath='/tmp/_g08f.exr'
        for i,w in enumerate(('tiger','wolf')):
            pose(w,**{**frames(w)[0][2],'yaw':-44,'hF':(.4,.9),'hB':(.2,.9),'eye':1.1}); cx,cz=((.12,1.86),(.17,1.86))[i]; o.location=(cx,-20*math.cos(e),cz+20*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0); bpy.ops.render.render(write_still=True); save('/tmp/_g08f.exr',f'{out}/face{i+1}.png',[.055,.03,.12],32)
        sys.exit()
    part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    for i,(n,k,ps) in enumerate([f for f in frames(who) if not flt or f[0] in flt]):
        if i%of!=part: continue
        pose(who,**ps); sc.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
