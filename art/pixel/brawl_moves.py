"""雙人格鬥的動作表（四位共用骨架，待機、必殺與勝利各自不同）。F＝靠鏡頭側，B＝遠側。"""
import math
S=math.sin; C=math.cos; TAU=math.tau
def frames(who):
    n=who.split('-')[0]; out=[]; R=n=='rock'; W=n=='wind'; VT=n=='volt'; F=n=='flame'
    def add(name,ps): out.extend((name,i,{**dict(hold=1,g=(0,1)),**p}) for i,p in enumerate(ps))
    def seq(name,*ps): add(name,ps)
    A=lambda **k:k
    low=.8 if R else .9 if VT else .87; wd=1.15 if R else 1
    fF,fB=(.32*wd,.1),(-.34*wd,.1)
    # 架式：手的位置
    G=dict(flame=((.52,1.34),(.30,1.22)),wind=((.56,1.16),(.12,1.46)),volt=((.46,1.12),(.36,1.42)),rock=((.62,1.0),(.42,1.12)))[n]
    st=dict(pz=low,lean=14 if R else 4 if W else 10,fF=fF,fB=fB,hF=G[0],hB=G[1],yaw=-30,ca=222)
    def s(**k): return {**st,**k}
    def bob(a,h=.03): return dict(hF=(G[0][0],G[0][1]-h*S(a+.6)),hB=(G[1][0],G[1][1]-h*S(a+.2)))
    add('idle',[s(pz=low-.028*S(i/8*TAU),cp=i/8*TAU,cw=4,ca=222+7*S(i/8*TAU),**bob(i/8*TAU,.045)) for i in range(8)])
    wk=[]
    for i in range(8):
        a=i/8*TAU; f=lambda q:(C(q)*.36*wd,.1+max(0,-S(q))*.17); wk.append(s(pz=low+.025*abs(S(a)),lean=st['lean']+5,fF=f(a),fB=f(a+math.pi),tF=max(0,-S(a))*24,tB=max(0,S(a))*24,tw=7*S(a),ca=208+6*S(a*2),cw=7,cp=a*1,**bob(a*2)))
    add('walk',wk)
    seq('dash',s(pz=low-.16,lean=40,head=-22,fF=(.52,.12),fB=(-.6,.2),tB=50,hF=(.42,.98),hB=(-.22,.96),ca=178,cw=12,yaw=-20),s(pz=low-.13,lean=44,head=-24,fF=(.2,.16),fB=(-.72,.3),tB=62,hF=(.5,1.0),hB=(-.3,1.02),ca=172,cw=14,cp=2,yaw=-20))
    seq('back',s(pz=low,lean=-14,fF=(.46,.26),fB=(-.2,.14),tF=-14,tB=20,hF=(.5,1.2),hB=(.34,1.2),ca=318,cw=8),s(pz=low-.04,lean=-8,fF=(.42,.14),fB=(-.36,.12),hF=(.52,1.22),hB=(.3,1.2),ca=300,cw=8,cp=2))
    seq('jump',s(pz=1.0,lean=6,head=-12,fF=(.26,.44),fB=(-.16,.02),tF=15,tB=50,hF=(.44,1.66),hB=(-.2,.96),ca=262,cw=6),s(pz=1.0,lean=14,fF=(.3,.56),fB=(-.1,.36),tF=20,tB=50,hF=(.5,1.3),hB=(.02,1.1),ca=240,cw=8,cp=2))
    seq('fall',s(pz=1.0,lean=12,head=12,fF=(.28,.36),fB=(-.26,.3),tF=18,tB=42,hF=(.52,1.5),hB=(-.36,1.44),ca=130,cw=10),s(pz=1.0,lean=14,head=14,fF=(.24,.26),fB=(-.28,.38),tF=22,tB=46,hF=(.48,1.58),hB=(-.4,1.52),ca=115,cw=12,cp=2))
    seq('land',s(pz=.58,lean=32,head=-8,fF=(.42*wd,.1),fB=(-.4*wd,.1),hF=(.6,.5),hB=(-.2,.74),ca=125,cw=8),s(pz=.74,lean=20,fF=(.36*wd,.1),fB=(-.36*wd,.1),hF=(.54,.96),hB=(.2,.98),ca=205,cw=6,cp=2))
    sp=dict(fF=(.5*wd,.1),fB=(-.46*wd,.13),tB=34); lg=dict(fF=(.72,.1),fB=(-.62,.16),tB=46); Y=1.42
    # 刺拳（近側手）、直拳（遠側手）
    seq('jab1',s(lean=2,tw=-16,hF=(.1,1.34),hB=(.42,1.3),yaw=-40),s(lean=20,tw=26,hF=(1.12,Y),hB=(.2,1.28),ca=186,cw=8,cp=1,yaw=-16,**sp),s(lean=17,tw=22,hF=(1.02,Y),hB=(.2,1.28),ca=196,cw=6,cp=2,yaw=-18,**sp),s(lean=12,tw=6,hF=(.72,1.36),hB=(.26,1.26),ca=212,cp=3,yaw=-26,fF=(.42*wd,.1)))
    seq('jab2',s(lean=6,tw=22,hF=(.44,1.3),hB=(-.02,1.3),yaw=-18,**sp),s(lean=24,tw=-30,hF=(.22,1.24),hB=(1.2,Y),ca=182,cw=10,cp=1,yaw=-38,**sp),s(lean=21,tw=-26,hF=(.22,1.24),hB=(1.1,Y),ca=192,cw=8,cp=2,yaw=-38,**sp),s(lean=13,tw=-8,hF=(.4,1.28),hB=(.66,1.34),ca=212,cp=3,yaw=-32,fF=(.42*wd,.1)))
    seq('hook',s(pz=low-.05,lean=-4,tw=-52,hF=(-.42,1.36),hB=(.44,1.3),ca=236,yaw=-46),s(pz=low-.08,lean=16,tw=-4,hF=(.5,1.3),hB=(.34,1.2),ca=184,cw=12,cp=1,yaw=-30,**lg),s(pz=low-.12,lean=30,tw=44,hF=(1.14,1.36),hB=(-.02,1.1),ca=170,cw=14,cp=2,yaw=-4,**lg),s(pz=low-.12,lean=33,tw=62,hF=(.96,1.22),hB=(-.12,1.08),ca=180,cw=10,cp=3,yaw=4,**lg),s(pz=low-.05,lean=20,tw=20,hF=(.66,1.18),hB=(.14,1.18),ca=206,cp=4,yaw=-20,**sp))
    seq('kick',s(pz=.94,lean=-4,fF=(.34,.72),fB=(-.1,.1),tF=24,hF=(.44,1.36),hB=(.1,1.36),ca=220,yaw=-34),s(pz=1.0,lean=-32,head=20,fF=(1.02,1.42),fB=(-.12,.1),tF=-70,hF=(.1,1.36),hB=(-.36,1.3),ca=196,cw=10,cp=1,yaw=-18),s(pz=1.0,lean=-28,head=18,fF=(.96,1.36),fB=(-.12,.1),tF=-68,hF=(.12,1.34),hB=(-.32,1.28),ca=206,cw=8,cp=2,yaw=-18),s(pz=.92,lean=-4,fF=(.46,.6),fB=(-.14,.1),tF=12,hF=(.42,1.32),hB=(.1,1.3),ca=222,cp=3,yaw=-28))
    seq('spin',s(pz=low-.04,lean=14,tw=-40,hF=(-.1,1.2),hB=(.36,1.24),ca=230,yaw=-70),s(pz=.98,lean=6,fF=(.3,.7),fB=(-.02,.1),tF=30,hF=(.4,1.3),hB=(.1,1.3),ca=206,cw=14,cp=1,yaw=-170),s(pz=1.02,lean=-22,head=14,fF=(1.06,1.3),fB=(-.08,.1),tF=-70,hF=(-.1,1.3),hB=(-.5,1.24),ca=184,cw=16,cp=2,yaw=-300),s(pz=1.0,lean=-18,head=12,fF=(1.0,1.12),fB=(-.08,.1),tF=-58,hF=(0,1.26),hB=(-.46,1.2),ca=190,cw=12,cp=3,yaw=-372),s(pz=low,lean=12,fF=(.5,.16),fB=(-.3,.1),hF=(.46,1.2),hB=(.1,1.2),ca=214,cp=4,yaw=-394))
    seq('upper',s(pz=.6,lean=38,tw=-26,hF=(.24,.5),hB=(.42,1.0),ca=214,fF=(.42,.1),fB=(-.4,.1),yaw=-36),s(pz=.86,lean=10,tw=12,hF=(.74,1.16),hB=(.2,1.06),ca=240,cw=8,cp=1,yaw=-18,fF=(.38,.1),fB=(-.36,.14),tB=40),s(pz=1.04,lean=-8,tw=24,head=-20,hF=(.52,2.12),hB=(-.1,1.0),ca=264,cw=8,cp=2,yaw=-14,fF=(.3,.5),fB=(-.14,.0),tF=30,tB=62,sq=1.08),s(pz=1.04,lean=-10,tw=26,head=-22,hF=(.4,2.14),hB=(-.16,.96),ca=262,cw=8,cp=3,yaw=-14,fF=(.28,.44),fB=(-.18,.04),tF=30,tB=60,sq=1.05),s(pz=1.0,lean=4,hF=(.42,1.66),hB=(-.1,1.1),ca=170,cw=8,cp=4,fF=(.26,.26),fB=(-.24,.22),tF=20,tB=42))
    seq('sweep',s(pz=.56,lean=26,tw=-20,hF=(.5,.8),hB=(.1,.9),fF=(.3,.12),fB=(-.3,.1),ca=214,yaw=-50),s(pz=.5,lean=-6,head=4,hF=(.2,.92),hB=(-.46,.32),fF=(1.02,.13),fB=(-.1,.1),tF=-34,ca=184,cw=12,cp=1,yaw=-16),s(pz=.5,lean=-4,hF=(.16,.9),hB=(-.46,.32),fF=(1.0,.12),fB=(-.1,.1),tF=-30,ca=192,cw=10,cp=2,yaw=2),s(pz=.62,lean=22,hF=(.46,.92),hB=(.1,.92),fF=(.5,.1),fB=(-.24,.1),ca=212,cp=3,yaw=-24))
    seq('rush',s(pz=low-.12,lean=20,tw=-30,hF=(.1,1.16),hB=(.4,1.16),ca=214,yaw=-40),s(pz=low-.14,lean=42,head=-24,tw=30,hF=(.46,1.44),hB=(-.24,1.0),bend=-2.2,ca=172,cw=14,cp=1,yaw=-10,**lg),s(pz=low-.12,lean=44,head=-26,tw=34,hF=(.5,1.42),hB=(-.28,1.0),bend=-2.2,ca=168,cw=16,cp=3,yaw=-10,fF=(.3,.12),fB=(-.76,.28),tB=60),s(pz=low-.04,lean=24,tw=10,hF=(.54,1.24),hB=(.14,1.12),ca=202,cp=4,yaw=-22,**sp))
    seq('fly',s(pz=.98,lean=22,fF=(.36,.66),fB=(.0,.44),tF=30,tB=50,hF=(.5,1.3),hB=(-.1,1.2),ca=214,cw=8),s(pz=1.0,lean=-38,head=26,fF=(1.02,.98),fB=(.1,.56),tF=-64,tB=40,hF=(.1,1.36),hB=(-.5,1.3),ca=176,cw=14,cp=1,yaw=-18),s(pz=1.0,lean=-36,head=26,fF=(1.0,.96),fB=(.08,.56),tF=-62,tB=40,hF=(.12,1.4),hB=(-.5,1.34),ca=170,cw=16,cp=3,yaw=-18),s(pz=1.0,lean=-4,fF=(.5,.5),fB=(-.1,.34),tF=0,tB=40,hF=(.44,1.36),hB=(-.2,1.3),ca=200,cp=4))
    seq('airJab',s(pz=1.0,lean=8,tw=-26,fF=(.24,.5),fB=(-.16,.4),tF=25,tB=50,hF=(-.06,1.46),hB=(.46,1.34),ca=226,yaw=-40),s(pz=1.0,lean=32,tw=30,fF=(.1,.42),fB=(-.4,.44),tF=40,tB=66,hF=(1.08,1.18),hB=(-.1,1.24),ca=186,cw=12,cp=1,yaw=-14),s(pz=1.0,lean=24,tw=18,fF=(.18,.4),fB=(-.32,.4),tF=30,tB=56,hF=(.84,1.16),hB=(.02,1.24),ca=198,cw=8,cp=2,yaw=-20))
    dv=dict(pz=1.0,lean=-30,head=34,rot=24,tF=-24,tB=60,hF=(.02,1.62),hB=(-.44,1.54),yaw=-20)
    seq('dive',s(pz=1.0,lean=34,fF=(.36,.66),fB=(.12,.5),tF=30,tB=46,hF=(.4,1.24),hB=(.1,1.2),ca=214),s(fF=(.72,.3),fB=(.14,.62),ca=128,cw=10,cp=1,glow=1,**dv),s(fF=(.72,.3),fB=(.13,.64),ca=122,cw=14,cp=3,glow=1,**dv))
    seq('guard',*[s(pz=low-.08,lean=14+i,head=8,hF=(.46,1.44+.01*i),hB=(.42,1.24),fF=(.38*wd,.1),fB=(-.4*wd,.1),yaw=-24,cp=i*2,ca=226) for i in range(2)])
    seq('block',s(pz=low-.1,lean=-10,head=6,hF=(.36,1.5),hB=(.3,1.3),fF=(.42*wd,.1),fB=(-.5*wd,.1),yaw=-26,ca=170,cw=10),s(pz=low-.09,lean=-2,head=6,hF=(.4,1.46),hB=(.36,1.26),fF=(.4*wd,.1),fB=(-.46*wd,.1),yaw=-24,ca=196,cw=8,cp=2))
    seq('throw',s(pz=low-.04,lean=14,hF=(.6,1.4),hB=(.5,1.3),yaw=-28,**sp),s(pz=low-.08,lean=32,head=-14,hF=(1.0,1.36),hB=(.98,1.2),ca=184,cw=10,cp=1,yaw=-20,**lg))
    seq('hold',s(pz=low-.02,lean=10,hF=(.72,1.42),hB=(.7,1.3),yaw=-26,**sp),s(pz=.92,lean=-10,head=-18,hF=(.34,2.06),hB=(.2,2.06),ca=250,cw=6,cp=1,fF=(.32*wd,.1),fB=(-.36*wd,.1)),s(pz=.66,lean=48,head=-10,hF=(.86,.5),hB=(.8,.44),ca=140,cw=12,cp=2,fF=(.5,.1),fB=(-.46,.12),tB=40,yaw=-20))
    ow=dict(eye=.3)
    seq('grabbed',s(pz=.94,lean=-12,head=-18,hF=(.4,1.5),hB=(.34,1.42),fF=(.22,.18),fB=(-.14,.12),tF=10,tB=20,ca=250,**ow),s(pz=.95,lean=-10,head=-28,rot=-96,hF=(.5,1.5),hB=(.1,1.8),fF=(.34,.3),fB=(-.02,.16),tF=-10,ca=280,cw=10,cp=2,**ow))
    seq('hurt',s(lean=-30,head=-36,tw=-22,hF=(.3,1.0),hB=(-.36,1.3),fF=(.44,.18),tF=-20,ca=306,cw=10,**ow),s(lean=-18,head=-16,tw=-10,hF=(.4,1.06),hB=(-.1,1.16),fF=(.38,.1),ca=276,cp=1,cw=6,**ow),s(pz=low-.1,lean=48,head=26,tw=12,hF=(.42,.84),hB=(.3,.8),ca=168,cw=10,**ow),s(pz=low-.07,lean=36,head=20,hF=(.38,.9),hB=(.26,.88),ca=196,cp=1,**ow))
    add('air',[s(pz=.95,lean=-22,head=-26,fF=(.5,.36+.06*S(i)),fB=(.22,.12),tF=-30,tB=-10,hF=(.52,1.56),hB=(-.02,1.78),rot=-45-i*45,ca=300,cw=14,cp=i,yaw=-28,**ow) for i in range(8)])
    lie=-.78 if not R else -.66
    seq('down',s(pz=.95,lean=-6,head=-14,fF=(.2,.12),fB=(-.06,.2),tF=-20,tB=10,hF=(.36,1.5),hB=(-.02,1.74),rot=-88,lift=lie+.03,ca=262,cw=4,yaw=-22,**ow),s(pz=.95,lean=-2,head=-6,fF=(.34,.3),fB=(-.06,.14),tF=-10,hF=(.06,1.3),hB=(.02,1.8),rot=-88,lift=lie,ca=264,cw=3,cp=1,yaw=-22,**ow))
    seq('rise',s(pz=.5,lean=46,head=-6,fF=(.4,.1),fB=(-.4,.12),tB=50,hF=(.5,.24),hB=(.06,.5),ca=214),s(pz=.68,lean=32,fF=(.38,.1),fB=(-.38,.1),hF=(.48,.72),hB=(.16,.86),ca=214,cp=1))
    add('roll',[s(pz=.82,lean=50,head=30,fF=(.34,.5),fB=(.16,.42),tF=40,tB=50,hF=(.5,.86),hB=(.44,.8),rot=i*60,lift=-.3 if not R else -.2,ca=190,cw=8,cp=i,yaw=-24) for i in range(6)])
    add('dizzy',[s(pz=low-.08+.02*C(i/6*TAU),lean=18+9*S(i/6*TAU),head=20+14*S(i/6*TAU+1),tw=10*S(i/6*TAU),hF=(.36+.06*S(i/6*TAU),.66),hB=(.12+.06*S(i/6*TAU+1),.68),ca=238+8*S(i/6*TAU),cp=i/6*TAU,eye=.2) for i in range(6)])
    add('clash',[s(pz=low-.12,lean=30+2*i,head=-14,hF=(.98-.02*i,1.4),hB=(.96+.02*i,1.24+.02*i),glow=1,ca=180+6*i,cw=14,cp=i*3,yaw=-22,**lg) for i in range(2)])
    q=dict(glow=1)
    if F:
        seq('special',s(pz=low-.1,lean=0,tw=-48,hF=(-.4,1.2),hB=(.5,1.3),yaw=-46,ca=226,**q),s(pz=low-.12,lean=2,tw=-52,hF=(-.44,1.2),hB=(.5,1.28),yaw=-46,ca=220,cw=12,cp=2,**q),s(pz=low-.14,lean=32,head=-12,tw=40,hF=(1.28,1.38),hB=(-.1,1.1),yaw=-6,ca=168,cw=14,cp=3,**lg,**q),s(pz=low-.12,lean=30,head=-10,tw=38,hF=(1.2,1.36),hB=(-.1,1.1),yaw=-6,ca=172,cw=16,cp=5,**lg,**q))
        r=dict(ca=172,cw=16,**lg,**q)
        seq('ultimate',s(pz=low-.12,lean=0,hF=(.16,1.02),hB=(.1,1.0),ca=262,cw=10,yaw=-36,**q),s(pz=low-.14,lean=-4,head=-10,hF=(.12,1.0),hB=(.06,.98),ca=270,cw=14,cp=2,yaw=-36,**q),s(pz=low-.14,lean=28,tw=34,hF=(1.2,1.5),hB=(.0,1.2),yaw=-8,cp=0,**r),s(pz=low-.12,lean=26,tw=-32,hF=(.1,1.2),hB=(1.24,1.28),yaw=-34,cp=2,**r),s(pz=low-.14,lean=30,tw=36,hF=(1.18,1.08),hB=(.02,1.24),yaw=-8,cp=4,**r),s(pz=low-.1,lean=24,tw=-34,hF=(.08,1.1),hB=(1.2,1.56),yaw=-34,cp=6,**r))
        add('win',[s(pz=.95+.02*S(i/6*TAU),lean=-6,head=-8,fF=(.24,.1),fB=(-.26,.1),hF=(.3,2.08+.05*S(i/6*TAU)),hB=(-.32,.98),bend=1,ca=222+9*S(i/6*TAU),cw=10,cp=i/6*TAU,yaw=-46,glow=1) for i in range(6)])
    elif W:
        k=dict(pz=1.06,lean=-26,head=18,fF=(1.02,1.12),fB=(-.1,.24),tF=-60,tB=50,hF=(-.1,1.5),hB=(-.5,1.4),cw=16,**q)
        seq('special',s(pz=.66,lean=26,tw=-34,hF=(-.1,1.0),hB=(.3,1.1),yaw=-70,ca=226,**q),s(pz=.62,lean=30,tw=-40,hF=(-.16,.96),hB=(.28,1.06),yaw=-80,ca=220,cp=2,**q),*[s(ca=186,cp=i*1.5,yaw=-18-90*i,**k) for i in range(4)])
        seq('ultimate',s(pz=.9,lean=0,fF=(.12,.56),fB=(-.04,.1),tF=30,hF=(.34,1.7),hB=(-.34,1.7),ca=262,cw=10,**q),s(pz=.92,lean=-2,head=-10,fF=(.12,.6),fB=(-.04,.1),tF=30,hF=(.38,1.8),hB=(-.38,1.8),ca=268,cw=14,cp=2,**q),*[s(ca=182,cp=i*1.5,yaw=-18-90*i,**{**k,'pz':1.08,'fF':(1.06,.98)}) for i in range(4)])
        add('win',[s(pz=.98+.015*S(i/6*TAU),lean=-4,head=-6,fF=(.16,.62),fB=(-.02,.1),tF=36,hF=(.5,1.62+.05*S(i/6*TAU)),hB=(-.44,1.5-.05*S(i/6*TAU)),ca=206+10*S(i/6*TAU),cw=12,cp=i/6*TAU,yaw=-40) for i in range(6)])
    elif VT:
        seq('special',s(lean=-6,tw=-26,hF=(-.1,1.16),hB=(-.06,1.36),yaw=-44,ca=220,**q),s(lean=-8,tw=-30,hF=(-.14,1.16),hB=(-.1,1.38),yaw=-44,ca=214,cw=12,cp=2,**q),s(pz=low-.08,lean=22,head=-8,tw=10,hF=(1.06,1.32),hB=(1.02,1.5),yaw=-20,ca=176,cw=14,cp=3,**lg,**q),s(pz=low-.07,lean=20,head=-8,tw=10,hF=(1.02,1.3),hB=(.98,1.48),yaw=-20,ca=180,cw=14,cp=5,**lg,**q))
        seq('ultimate',s(pz=.98,lean=-8,head=-14,hF=(.5,2.0),hB=(-.36,2.0),ca=250,cw=10,**q),s(pz=1.0,lean=-10,head=-16,hF=(.54,2.06),hB=(-.4,2.06),ca=256,cw=14,cp=2,**q),*[s(pz=low-.1+.01*(i%2),lean=20,head=-6,tw=10,hF=(1.0+.02*(i%2),1.26),hB=(.98,1.44),yaw=-20,ca=170+5*(i%3),cw=18,cp=i*1.57,**lg,**q) for i in range(4)])
        add('win',[s(pz=.98+.02*S(i/6*TAU),lean=-2,head=4,fF=(.14,.1),fB=(-.16,.1),hF=(.52,1.5+.04*S(i/6*TAU)),hB=(-.3,1.02),ca=214+9*S(i/6*TAU),cw=10,cp=i/6*TAU,yaw=-44,glow=1) for i in range(6)])
    else:
        seq('special',s(pz=.9,lean=-12,head=-10,hF=(.2,2.1),hB=(.06,2.1),ca=244,**q),s(pz=.92,lean=-14,head=-12,hF=(.12,2.14),hB=(-.02,2.14),ca=248,cw=10,cp=2,**q),s(pz=.56,lean=50,head=-20,hF=(.86,.3),hB=(.82,.28),ca=130,cw=14,cp=3,yaw=-20,fF=(.5,.1),fB=(-.54,.12),tB=40,**q),s(pz=.58,lean=48,head=-18,hF=(.84,.32),hB=(.8,.3),ca=160,cw=10,cp=4,yaw=-20,fF=(.5,.1),fB=(-.54,.12),tB=40,**q))
        seq('ultimate',s(pz=.72,lean=18,hF=(.36,.96),hB=(.3,1.0),ca=250,cw=10,**q),s(pz=.7,lean=14,head=-14,hF=(.4,1.0),hB=(.3,1.04),ca=262,cw=14,cp=2,**q),s(pz=1.0,lean=-16,head=-6,hF=(.1,2.12),hB=(-.06,2.12),fF=(.3,.5),fB=(-.2,.3),tF=20,tB=50,ca=262,cw=12,cp=3,**q),s(pz=1.0,lean=24,head=-6,hF=(.6,1.9),hB=(.5,1.92),fF=(.34,.54),fB=(-.24,.44),tF=20,tB=60,ca=120,cw=14,cp=4,**q),s(pz=.54,lean=54,head=-20,hF=(.88,.28),hB=(.84,.26),ca=120,cw=14,cp=5,yaw=-20,fF=(.52,.1),fB=(-.56,.12),tB=40,**q),s(pz=.58,lean=48,head=-16,hF=(.86,.3),hB=(.82,.28),ca=158,cw=10,cp=6,yaw=-20,fF=(.52,.1),fB=(-.56,.12),tB=40,**q))
        add('win',[s(pz=.86+.02*S(i/6*TAU),lean=2,head=-8,fF=(.38,.1),fB=(-.38,.1),hF=(.56-.05*(i%2),1.18+.05*S(i/6*TAU)),hB=(.44+.05*(i%2),1.2),ca=222+8*S(i/6*TAU),cw=8,cp=i/6*TAU,yaw=-50,glow=1) for i in range(6)])
    return out
