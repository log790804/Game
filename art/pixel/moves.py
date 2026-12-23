"""動作表。每格只寫和預設不同的參數；座標是公尺、角度是度。"""
import math
S=math.sin; TAU=math.tau
def lerp(a,b,t):
    if a is None or b is None: return b
    if isinstance(a,tuple): return tuple(x+(y-x)*t for x,y in zip(a,b))
    return a+(b-a)*t
def frames(who):
    out=[]
    def add(name,ps): out.extend((name,i,p) for i,p in enumerate(ps))
    K=who==0
    # 待機：騎士壓低重心持劍，死神側身扛鐮
    st=dict(pz=.86,lean=12,fF=(.32,.1),fB=(-.36,.1),g=(.34,.98),wa=52) if K else dict(pz=.9,lean=6,fF=(.26,.1),fB=(-.24,.1),g=(.36,1.05),wa=68,yaw=-36)
    add('idle',[{**st,'pz':st['pz']-.022*S(i/8*TAU),'g':(st['g'][0],st['g'][1]-.03*S(i/8*TAU+.6)),'wa':st['wa']+2.5*S(i/8*TAU),'cp':i/8*TAU,'ca':232+6*S(i/8*TAU),'cw':4} for i in range(8)])
    run=[]
    for i in range(8):
        a=i/8*TAU; s,c=S(a),math.cos(a); f=lambda s,c:(s*.52,.12+max(0,c)*.34+max(0,-s)*.16)
        run.append(dict(pz=.86+.05*abs(c),lean=30 if K else 34,head=-14,fF=f(s,c),fB=f(-s,-c),tF=max(0,-s)*55-max(0,s)*12,tB=max(0,s)*55-max(0,-s)*12,g=(.12-.05*s,.98+.04*abs(c)),wa=203+6*s if K else 196+5*s,wf=-1,tw=10*s,ca=186+8*c,cw=10,cp=a*2,cl=1.05,yaw=-26))
    add('run',run)
    add('jump',[dict(pz=1.0,lean=4,head=-10,fF=(.26,.42),fB=(-.16,.02),tF=15,tB=50,g=(.3,1.25),wa=110,ca=262,cw=6,cp=1),dict(pz=1.0,lean=8,fF=(.3,.5),fB=(-.24,.22),tF=10,tB=55,g=(.36,1.3),wa=92,ca=235,cw=10,cp=2)])
    add('fall',[dict(pz=1.0,lean=12,head=12,fF=(.26,.3),fB=(-.3,.34),tF=20,tB=45,g=(.36,1.42),wa=118,ca=128,cw=10,cp=1),dict(pz=1.0,lean=14,head=14,fF=(.22,.22),fB=(-.3,.4),tF=25,tB=50,g=(.34,1.46),wa=122,ca=112,cw=14,cp=3)])
    add('flip',[dict(pz=.95,lean=38,head=16,fF=(.3,.55),fB=(.1,.45),tF=30,tB=40,g=(.42,1.12),wa=150,rot=i*60,ca=200,cw=6,cp=i,yaw=-24) for i in range(6)])
    add('land',[dict(pz=.6,lean=34,head=-8,fF=(.38,.1),fB=(-.36,.1),g=(.5,.72),wa=18,ca=120,cw=10,cp=1),dict(pz=.76,lean=22,fF=(.34,.1),fB=(-.34,.1),g=(.42,.88),wa=36,ca=205,cw=6,cp=2)])
    add('teeter',[dict(pz=.9,lean=-6+10*S(i/4*TAU),fF=(.16,.1),fB=(-.2,.1+.12*max(0,S(i/4*TAU))),g=(.1,1.5+.1*S(i/4*TAU)),wa=128+22*S(i/4*TAU),ca=210,cp=i,cw=12,eye=1.5) for i in range(4)])
    add('guard',[dict(pz=.8,lean=16,fF=(.36,.1),fB=(-.36,.1),g=(.52,.92),wa=98,gap=-.42 if K else -.5,ca=236,cp=i*2,yaw=-22) for i in range(2)])
    # 蓄力：武器往後拉滿、發光
    add('charge',[dict(pz=.76+.012*(i%2),lean=2,tw=-30,fF=(.44,.1),fB=(-.42,.1),g=(-.22,1.22+.02*(i%2)),wa=158+3*(i%2),wf=1,glow=1,ca=196,cw=14,cp=i*1.5,yaw=-40) for i in range(4)])
    A=lambda **k:k
    def seq(name,*ps): add(name,ps)
    step=dict(fF=(.5,.1),fB=(-.42,.12),tB=30)
    # 第一段：由上往前劈
    seq('jab1',A(pz=.88,lean=-4,tw=-24,g=(.05,1.55),wa=128,ca=236,cp=0,yaw=-40),A(pz=.82,lean=24,tw=22,g=(.62,1.12),wa=-2,ca=182,cw=10,cp=1,yaw=-14,**step),A(pz=.8,lean=28,tw=26,g=(.6,.98),wa=-20,ca=190,cw=8,cp=2,yaw=-14,**step),A(pz=.84,lean=18,tw=8,g=(.46,.98),wa=8,ca=214,cp=3,yaw=-24,**step))
    # 第二段：由下往上反撩
    seq('jab2',A(pz=.78,lean=26,tw=28,g=(.18,.78),wa=-122,wf=-1,ca=212,cp=0,yaw=-16,**step),A(pz=.86,lean=8,tw=-6,g=(.66,1.12),wa=14,wf=-1,ca=188,cw=10,cp=1,yaw=-20,**step),A(pz=.88,lean=0,tw=-18,g=(.56,1.38),wa=46,wf=-1,ca=196,cw=8,cp=2,yaw=-30,**step),A(pz=.86,lean=8,g=(.42,1.2),wa=56,wf=-1,ca=220,cp=3,**step))
    # 第三段：踏步橫掃
    lng=dict(fF=(.72,.1),fB=(-.56,.14),tB=42)
    seq('jab3',A(pz=.8,lean=-10,tw=-46,g=(-.12,1.3),wa=172,ca=236,cp=0,yaw=-52,fF=(.3,.3),fB=(-.3,.1)),A(pz=.72,lean=20,tw=-6,g=(.42,1.12),wa=28,wy=-38,ca=170,cw=12,cp=1,yaw=-24,**lng),A(pz=.68,lean=34,tw=40,g=(.7,1.02),wa=-4,ca=172,cw=14,cp=2,yaw=-8,**lng),A(pz=.68,lean=38,tw=48,g=(.62,.86),wa=-34,ca=184,cw=10,cp=3,yaw=-8,**lng),A(pz=.76,lean=26,tw=20,g=(.5,.9),wa=-12,ca=208,cp=4,yaw=-18,fF=(.6,.1),fB=(-.46,.1)))
    seq('upper',A(pz=.62,lean=40,tw=24,fF=(.38,.1),fB=(-.38,.1),g=(.2,.52),wa=-118,wf=-1,ca=220,cp=0,yaw=-18),A(pz=.92,lean=4,tw=0,fF=(.34,.1),fB=(-.34,.16),tB=40,g=(.66,1.22),wa=22,wf=-1,ca=236,cw=8,cp=1,yaw=-22),A(pz=1.02,lean=-8,tw=-12,head=-18,fF=(.24,.16),fB=(-.26,.22),tF=24,tB=50,g=(.36,1.72),wa=84,wf=-1,ca=262,cw=8,cp=2),A(pz=1.0,lean=-12,tw=-20,head=-20,fF=(.24,.1),fB=(-.3,.12),tB=30,g=(.18,1.72),wa=112,wf=-1,ca=258,cp=3),A(pz=.88,lean=6,fF=(.3,.1),fB=(-.32,.1),g=(.32,1.2),wa=78,wf=-1,ca=238,cp=4))
    # 震地：高舉後插進地面
    seq('wave',A(pz=1.0,lean=-10,head=-8,fF=(.26,.14),fB=(-.3,.1),tF=20,g=(.1,1.86),wa=104,glow=1,ca=244,cp=0),A(pz=.8,lean=26,fF=(.46,.1),fB=(-.42,.12),tB=30,g=(.6,1.2),wa=20,glow=1,ca=150,cw=12,cp=1,yaw=-16),A(pz=.58,lean=46,fF=(.5,.1),fB=(-.5,.12),tB=40,g=(.72,.52),wa=-24,glow=1,ca=118,cw=14,cp=2,yaw=-14),A(pz=.6,lean=44,fF=(.5,.1),fB=(-.5,.12),tB=40,g=(.7,.54),wa=-26,ca=180,cw=8,cp=3,yaw=-14),A(pz=.78,lean=22,fF=(.4,.1),fB=(-.4,.1),g=(.48,.86),wa=12,ca=222,cp=4))
    seq('smash',A(pz=.74,lean=-4,tw=-34,fF=(.5,.24),fB=(-.42,.1),g=(-.12,1.6),wa=136,glow=1,ca=208,cp=0,yaw=-44),A(pz=.72,lean=22,tw=4,g=(.54,1.36),wa=36,glow=1,ca=164,cw=14,cp=1,yaw=-18,fF=(.84,.1),fB=(-.68,.16),tB=50),A(pz=.62,lean=42,tw=36,g=(.8,.86),wa=-14,glow=1,ca=160,cw=16,cp=2,yaw=-6,fF=(.86,.1),fB=(-.7,.16),tB=50),A(pz=.6,lean=46,tw=40,g=(.72,.68),wa=-36,ca=178,cw=10,cp=3,yaw=-8,fF=(.86,.1),fB=(-.7,.14),tB=46),A(pz=.74,lean=28,tw=14,g=(.5,.8),wa=-6,ca=210,cp=4,yaw=-18,fF=(.6,.1),fB=(-.5,.1)))
    add('spin',[dict(pz=.95,lean=16,head=6,fF=(.2,.42),fB=(-.18,.36),tF=30,tB=40,g=(.52,1.12),wa=2,wf=-1,ca=196,cw=8,cp=i,yaw=-32-i*60,cl=1.05) for i in range(6)])
    seq('spike',A(pz=1.0,lean=30,head=14,fF=(.36,.62),fB=(.02,.5),tF=30,tB=50,g=(.3,1.86),wa=-104,ca=210,cp=0,wf=-1),A(pz=1.02,lean=16,head=20,fF=(.2,.62),fB=(-.24,.7),tF=40,tB=70,g=(.26,.98),wa=-90,wf=-1,ca=94,cw=8,cp=1,glow=1),A(pz=1.02,lean=16,head=20,fF=(.18,.64),fB=(-.26,.72),tF=40,tB=70,g=(.26,.96),wa=-90,wf=-1,ca=88,cw=12,cp=3,glow=1),A(pz=.56,lean=40,fF=(.36,.1),fB=(-.42,.1),g=(.44,.98),wa=-78,wf=-1,ca=112,cw=10,cp=2),A(pz=.66,lean=30,fF=(.34,.1),fB=(-.38,.1),g=(.42,.96),wa=-60,wf=-1,ca=200,cp=3))
    loose=dict(hold=1,eye=.3)
    seq('hurt',A(pz=.88,lean=-26,head=-34,tw=-20,fF=(.42,.16),fB=(-.3,.1),tF=-20,g=(.16,1.36),wa=112,ca=300,cw=10,cp=0,**loose),A(pz=.9,lean=-16,head=-16,fF=(.36,.1),fB=(-.3,.1),g=(.24,1.2),wa=92,ca=276,cp=1,**loose),A(pz=.78,lean=44,head=26,tw=14,fF=(.3,.1),fB=(-.36,.1),g=(.36,.74),wa=-8,ca=170,cw=10,cp=0,**loose),A(pz=.8,lean=34,head=20,fF=(.28,.1),fB=(-.36,.1),g=(.36,.8),wa=8,ca=196,cp=1,**loose))
    add('fly',[dict(pz=.95,lean=-24,head=-26,fF=(.5,.36+.06*S(i)),fB=(.22,.12),tF=-30,tB=-10,hF=(.52,1.5),hB=(.2,1.72),g=(.56,1.52),wa=60,rot=-45-i*45,ca=300,cw=14,cp=i,yaw=-28,eye=.3) for i in range(8)])
    seq('down',A(pz=.95,lean=-6,head=-14,fF=(.2,.12),fB=(-.06,.2),tF=-20,tB=10,g=(.42,1.3),wa=70,rot=-88,lift=-.78,ca=262,cw=4,eye=.3,yaw=-22),A(pz=.95,lean=-2,head=-6,fF=(.34,.3),fB=(-.06,.14),tF=-10,g=(.4,1.24),wa=74,rot=-88,lift=-.8,ca=264,cw=3,cp=1,eye=.3,yaw=-22))
    add('roll',[dict(pz=.82,lean=50,head=30,fF=(.34,.5),fB=(.16,.42),tF=40,tB=50,g=(.44,.9),wa=160,rot=i*60,lift=-.3,ca=190,cw=8,cp=i,yaw=-24) for i in range(6)])
    hg=dict(hold=0,eye=1,yaw=-20)
    add('hang',[dict(pz=.86,lean=4+3*S(i/4*TAU),head=-26,fF=(.12+.08*S(i/4*TAU),-.06),fB=(-.12+.08*S(i/4*TAU),-.02),tF=40,tB=50,hF=(.42,1.80),hB=(.46,1.80),ca=262+8*S(i/4*TAU),cw=6,cp=i/4*TAU,**hg) for i in range(4)])
    seq('climb',A(pz=1.12,lean=30,head=-14,fF=(.2,.3),fB=(-.14,.2),tF=30,tB=50,hF=(.5,1.5),hB=(.54,1.5),ca=262,**hg),A(pz=.72,lean=52,head=-20,fF=(.34,.3),fB=(-.4,.06),tB=50,hF=(.56,.62),hB=(.5,.6),ca=230,cp=1,**hg),A(pz=.7,lean=36,fF=(.36,.1),fB=(-.3,.1),hF=(.52,.7),hB=(.46,.72),ca=228,cp=2,**hg))
    add('dizzy',[dict(pz=.78+.02*math.cos(i/6*TAU),lean=20+9*S(i/6*TAU),head=22+14*S(i/6*TAU+1),tw=10*S(i/6*TAU),fF=(.22,.1),fB=(-.3,.1),g=(.4,.72),wa=-40+6*S(i/6*TAU),ca=240+8*S(i/6*TAU),cp=i,eye=.2) for i in range(6)])
    add('caught',[dict(pz=.94,lean=-20+12*(i%2),head=-26+20*((i+1)%2),tw=(-1)**i*16,fF=(.36,.26),fB=(.04,.12+.1*(i%2)),tF=-10,tB=20,hF=(.42,1.4+.12*(i%2)),hB=(-.2,1.5),g=(.44,1.42+.12*(i%2)),wa=78-16*(i%2),ca=290,cw=12,cp=i*2,eye=.3) for i in range(4)])
    add('win',[dict(pz=.95+.02*S(i/6*TAU),lean=-4,head=-6,fF=(.24,.1),fB=(-.26,.1),g=(.12,1.92+.05*S(i/6*TAU)),wa=84,hB=(-.36,1.0),glow=1,ca=226+9*S(i/6*TAU),cw=10,cp=i/6*TAU,yaw=-46) for i in range(6)])
    if K:
        # 突進後亂斬，最後一記終結
        add('dash',[dict(pz=.62,lean=54,head=-34,fF=(.62,.14),fB=(-.78,.26),tB=66,g=(.34,.86),wa=-6+3*i,glow=1,ca=176+4*i,cw=12,cp=i*2,cl=1.15,yaw=-12) for i in range(2)])
        r=dict(fF=(.6,.1),fB=(-.5,.12),tB=36,glow=1)
        seq('rush',A(pz=.8,lean=-2,tw=-30,g=(.06,1.52),wa=126,ca=190,cw=14,cp=0,yaw=-38,**r),A(pz=.74,lean=28,tw=26,g=(.66,1.02),wa=-14,ca=172,cw=14,cp=1,yaw=-10,**r),A(pz=.72,lean=32,tw=30,g=(.3,.72),wa=-100,wf=-1,ca=180,cw=14,cp=2,yaw=-14,**r),A(pz=.8,lean=4,tw=-10,g=(.6,1.34),wa=40,wf=-1,ca=196,cw=14,cp=3,yaw=-24,**r),A(pz=.76,lean=20,tw=-20,g=(.2,1.24),wa=176,ca=176,cw=14,cp=4,yaw=-36,**r),A(pz=.72,lean=34,tw=36,g=(.72,1.12),wa=4,ca=170,cw=14,cp=5,yaw=-6,**r))
        seq('finish',A(pz=.7,lean=-12,tw=-44,g=(-.16,1.54),wa=146,ca=214,cw=12,cp=0,yaw=-50,**r),A(pz=.98,lean=-6,tw=-6,head=-10,g=(.5,1.7),wa=62,ca=230,cw=14,cp=1,yaw=-22,**r),A(pz=.96,lean=-14,tw=-14,head=-16,g=(.2,1.86),wa=108,ca=222,cw=14,cp=2,yaw=-26,**r))
    else:
        r=dict(fF=(.5,.1),fB=(-.5,.1),glow=1)
        add('cast',[dict(pz=.8+.012*(i%2),lean=-8,head=4,tw=-22,g=(-.18,1.3),wa=112+3*(i%2),hF=(.2,1.06),ca=200+10*(i%2),cw=16,cp=i*2,yaw=-44,**r) for i in range(3)])
        add('beam',[dict(pz=.74+.01*(i%2),lean=20,head=-4,tw=16,g=(.62,1.1),wa=76+3*(i%2),hF=(.74,1.06),ca=172+6*i,cw=18,cp=i*2.2,yaw=-16,**r) for i in range(3)])
        # 死神的終結揮
        seq('finish',A(pz=.72,lean=26,tw=20,g=(.6,1.0),wa=10,ca=190,cp=0,yaw=-14,**r),A(pz=.8,lean=16,g=(.5,1.0),wa=34,ca=214,cp=2,**r))
    return out
