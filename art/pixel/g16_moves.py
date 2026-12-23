"""投籃對決的動作表。F＝靠鏡頭側的手腳（運球手），B＝遠側。球不畫在圖裡，由遊戲依手的位置疊上。"""
import math
S=math.sin; C=math.cos; TAU=math.tau
def frames(who):
    out=[]; B=who=='2'; low=.86 if B else .9; wd=1.12 if B else 1
    def seq(name,*ps): out.extend((name,i,p) for i,p in enumerate(ps))
    st=dict(hold=1,g=(0,1),pz=low,lean=9,fF=(.26*wd,.1),fB=(-.28*wd,.1),hF=(.42,1.0),hB=(.2,1.02),yaw=-32,ca=236,cw=2)
    s=lambda **k:{**st,**k}
    cyc=lambda n:[(i,i/n*TAU) for i in range(n)]
    seq('idle',*[s(pz=low-.02*S(a),cp=a,ca=236+6*S(a),hF=(.42,1.0-.03*S(a)),hB=(.16,1.02-.03*S(a+.4))) for i,a in cyc(8)])
    seq('guard',*[s(pz=low-.14-.025*S(a),lean=20,head=-10,fF=(.42*wd,.1),fB=(-.42*wd,.1),hF=(.8,1.3+.07*S(a)),hB=(-.5,1.5-.07*S(a)),ca=222+6*S(a),cp=a,cw=4,yaw=-20) for i,a in cyc(6)])
    seq('drib',*[s(pz=low-.05-.015*C(a),lean=14,head=-4,hF=(.5,.95+.13*C(a)),hB=(-.06,1.02),fF=(.24*wd,.1),fB=(-.34*wd,.1),ca=230+5*S(a),cp=a,cw=3) for i,a in cyc(6)])
    def legs(a,k=1): f=lambda q:(C(q)*.46*k,.1+max(0,-S(q))*.34); return dict(fF=f(a),fB=f(a+math.pi),tF=max(0,-S(a))*50,tB=max(0,S(a))*50)
    seq('run',*[s(pz=low+.05*abs(S(a)),lean=24,head=-12,tw=-12*C(a),hF=(.12-.42*C(a),1.02+.1*abs(C(a))),hB=(.12+.42*C(a),1.02+.1*abs(C(a))),ca=190+6*S(a*2),cw=9,cp=a,yaw=-24,**legs(a)) for i,a in cyc(8)])
    seq('runball',*[s(pz=low-.03+.05*abs(S(a)),lean=26,head=-14,tw=5*C(a),hF=(.6,.94+.15*C(a)),hB=(.06+.3*C(a),1.06),ca=192+6*S(a*2),cw=9,cp=a,yaw=-24,**legs(a)) for i,a in cyc(8)])
    up=dict(fF=(.24,.42),fB=(-.18,.0),tF=20,tB=56); dn=dict(fF=(.26,.28),fB=(-.24,.24),tF=16,tB=40)
    seq('jump',s(pz=1.0,lean=6,head=-12,hF=(.42,1.76),hB=(-.2,1.1),ca=262,cw=6,**up),s(pz=1.0,lean=10,head=-6,hF=(.5,1.5),hB=(-.12,1.3),ca=244,cw=8,cp=2,**up))
    seq('fall',*[s(pz=1.0,lean=12,head=10,hF=(.5,1.5+.06*i),hB=(-.38,1.5+.06*i),ca=128-12*i,cw=10,cp=i*2,**dn) for i in range(2)])
    seq('land',s(pz=.6,lean=34,head=-10,fF=(.4*wd,.1),fB=(-.38*wd,.1),hF=(.58,.62),hB=(-.2,.8),ca=130,cw=8),s(pz=.76,lean=20,fF=(.34*wd,.1),fB=(-.34*wd,.1),hF=(.5,.92),hB=(.1,.96),ca=206,cw=6,cp=2))
    seq('hold',s(pz=1.0,lean=4,head=-8,hF=(.44,1.5),hB=(.42,1.46),ca=256,cw=6,**up),s(pz=1.0,lean=8,head=2,hF=(.46,1.44),hB=(.44,1.4),ca=140,cw=8,cp=2,**dn))
    # 投籃：由腰間舉到頭頂，放手後壓腕
    G=[(.42,.98,-.14,22),(.44,1.34,-.17,14),(.4,1.86,-.13,4),(.32,2.28,-.05,-4)]
    seq('aim',*[s(pz=low+d,lean=l,head=-8-2*i,hF=(x,z),hB=(x-.03,z-.1),fF=(.24*wd,.1),fB=(-.2*wd,.1),ca=232+6*i,cw=3,cp=i,yaw=-26,glow=i/3) for i,(x,z,d,l) in enumerate(G)])
    seq('aimAir',*[s(pz=1.0,lean=l*.5,head=-8-2*i,hF=(x,z),hB=(x-.03,z-.1),fF=(.16,.14+.05*(3-i)),fB=(-.14,.02+.06*(3-i)),tF=30,tB=52,ca=238+6*i,cw=5,cp=i,yaw=-26,glow=i/3) for i,(x,z,d,l) in enumerate(G)])
    seq('shoot',s(pz=1.03,lean=-3,head=-14,hF=(.44,2.34),hB=(.2,2.1),fF=(.1,.06),fB=(-.12,.04),tF=40,tB=48,ca=262,cw=5,yaw=-24,sq=1.06),s(pz=1.02,lean=0,head=-14,hF=(.62,2.24),hB=(.14,1.86),fF=(.1,.06),fB=(-.14,.05),tF=36,tB=46,ca=258,cw=6,cp=1,yaw=-24,sq=1.03),s(pz=1.0,lean=3,head=-12,hF=(.68,2.06),hB=(.16,1.6),fF=(.14,.08),fB=(-.16,.08),tF=24,tB=36,ca=246,cw=6,cp=2,yaw=-26))
    lg=dict(fF=(.66,.1),fB=(-.6,.16),tB=46)
    seq('cross',s(pz=low-.2,lean=30,tw=26,head=-16,hF=(.36,.66),hB=(.44,.8),ca=214,cw=8,yaw=-60,fF=(.4,.1),fB=(-.4,.1)),s(pz=low-.26,lean=44,tw=-24,head=-26,hF=(.62,.52),hB=(-.3,.98),ca=182,cw=12,cp=1,yaw=-14,**lg),s(pz=low-.2,lean=42,tw=-10,head=-26,hF=(.66,.62),hB=(-.34,1.06),ca=176,cw=14,cp=3,yaw=-18,fF=(.3,.14),fB=(-.72,.28),tB=62),s(pz=low-.1,lean=28,head=-14,hF=(.58,.8),hB=(-.1,1.06),ca=196,cw=8,cp=4,yaw=-26,fF=(.4,.1),fB=(-.4,.14),tB=30))
    seq('dash',s(pz=low-.18,lean=42,head=-24,fF=(.54,.12),fB=(-.6,.2),tB=50,hF=(-.36,.98),hB=(.5,1.1),ca=178,cw=12,yaw=-20),s(pz=low-.14,lean=46,head=-26,fF=(.2,.18),fB=(-.72,.32),tB=62,hF=(-.42,1.06),hB=(.56,1.14),ca=172,cw=14,cp=2,yaw=-20))
    seq('steal',s(pz=low-.14,lean=16,tw=-30,hF=(-.1,.96),hB=(.36,1.1),ca=226,yaw=-46,fF=(.36,.1),fB=(-.36,.1)),s(pz=low-.26,lean=46,head=-26,tw=34,hF=(1.12,.82),hB=(-.3,1.12),ca=178,cw=12,cp=1,yaw=-10,**lg),s(pz=low-.24,lean=44,head=-24,tw=44,hF=(1.0,.6),hB=(-.32,1.08),ca=184,cw=10,cp=2,yaw=-4,**lg),s(pz=low-.16,lean=30,head=-8,tw=10,hF=(.62,.72),hB=(.1,.92),ca=208,cp=3,yaw=-24,fF=(.46,.1),fB=(-.44,.12),tB=20))
    a1=dict(fF=(.16,.36),fB=(-.3,.12),tF=24,tB=66)
    seq('block',s(pz=1.0,lean=-14,head=-16,tw=-26,hF=(-.34,2.0),hB=(.4,1.5),ca=250,yaw=-40,**a1),s(pz=1.04,lean=6,head=-18,tw=18,hF=(.44,2.5),hB=(-.36,1.24),ca=262,cw=8,cp=1,yaw=-18,sq=1.08,**a1),s(pz=1.03,lean=14,head=-14,tw=26,hF=(.86,2.18),hB=(-.4,1.2),ca=220,cw=10,cp=2,yaw=-14,sq=1.04,**a1),s(pz=1.0,lean=22,head=-6,tw=26,hF=(.92,1.5),hB=(-.34,1.2),ca=180,cw=8,cp=3,yaw=-16,**dn))
    d1=dict(fF=(.36,.62),fB=(-.22,.12),tF=34,tB=66,glow=1)
    seq('dunk',s(pz=1.0,lean=16,head=-18,hF=(.4,1.5),hB=(.36,1.44),ca=222,cw=8,**d1),s(pz=1.02,lean=0,head=-16,hF=(.1,2.2),hB=(.36,1.7),ca=240,cw=10,cp=1,yaw=-26,**d1),s(pz=1.02,lean=-16,head=-6,tw=-22,hF=(-.34,2.26),hB=(.46,1.7),ca=252,cw=12,cp=2,yaw=-30,**{**d1,'fF':(.42,.52),'fB':(-.36,.36),'tB':84}),s(pz=1.02,lean=10,head=-4,tw=14,hF=(.52,2.3),hB=(-.1,1.5),ca=214,cw=14,cp=3,yaw=-18,**{**d1,'fF':(.34,.44),'fB':(-.34,.44),'tB':84}),s(pz=1.0,lean=34,head=8,tw=26,hF=(.92,1.62),hB=(-.36,1.4),ca=150,cw=16,cp=4,yaw=-14,**{**d1,'fF':(.28,.36),'fB':(-.36,.42),'tB':74}))
    seq('hang',*[s(pz=.96,lean=-6+10*i,head=-4,hF=(.66,2.3),hB=(.6,2.26),fF=(.3+.12*i,.3+.1*i),fB=(-.1+.16*i,.22),tF=20,tB=60-20*i,ca=250-20*i,cw=8,cp=i*2,yaw=-22,sq=1.05) for i in range(2)])
    seq('spin',*[s(pz=1.0,lean=6,head=-8,hF=(.12,2.3),hB=(.4,1.4),ca=200,cw=16,cp=i*1.2,yaw=-26-45*i,**d1) for i in range(8)])
    seq('quake',s(pz=1.04,lean=-14,head=-12,hF=(.1,2.3),hB=(.0,2.26),fF=(.3,.52),fB=(-.24,.4),tF=26,tB=70,ca=262,cw=10,glow=1),s(pz=.56,lean=52,head=-18,hF=(.78,.24),hB=(.7,.24),fF=(.5,.1),fB=(-.5,.12),tB=40,ca=130,cw=14,cp=2,yaw=-22,glow=1),s(pz=.62,lean=44,head=-12,hF=(.76,.3),hB=(.66,.3),fF=(.48,.1),fB=(-.46,.12),tB=34,ca=170,cw=10,cp=3,yaw=-22))
    ow=dict(eye=.3)
    seq('hurt',s(pz=.94,lean=-26,head=-30,tw=-20,hF=(.4,1.3),hB=(-.3,1.5),fF=(.46,.24),fB=(-.12,.1),tF=-24,ca=306,cw=10,**ow),s(pz=.92,lean=-20,head=-20,hF=(.5,1.5),hB=(.1,1.7),fF=(.5,.4),fB=(.16,.2),tF=-30,tB=-10,ca=296,cw=12,cp=2,rot=-26,**ow))
    seq('dizzy',*[s(pz=low-.06+.02*C(a),lean=16+9*S(a),head=18+14*S(a+1),tw=10*S(a),hF=(.36+.06*S(a),.72),hB=(.08+.06*S(a+1),.74),ca=238+8*S(a),cp=a,eye=.2) for i,a in cyc(6)])
    # 被晃倒：向後跌坐
    seq('sit',s(pz=.7,lean=-30,head=-16,hF=(-.1,1.3),hB=(-.5,1.2),fF=(.52,.34),fB=(.3,.14),tF=-30,tB=-14,ca=300,cw=10,**ow),s(pz=.3,lean=-24,head=-8,hF=(-.36,.2),hB=(-.44,.24),fF=(.72,.3),fB=(.62,.14),tF=-50,tB=-36,ca=262,cw=8,cp=1,**ow),s(pz=.27,lean=-18,head=14,hF=(-.34,.16),hB=(-.42,.2),fF=(.78,.14),fB=(.64,.14),tF=-44,tB=-40,ca=250,cw=4,cp=2,**ow))
    seq('press',*[s(pz=1.02,lean=16+2*i,head=-10,tw=16,hF=(.72+.03*i,2.2-.03*i),hB=(.1,1.6),ca=196+6*i,cw=12,cp=i*3,yaw=-20,**{**d1,'fB':(-.36,.34)}) for i in range(2)])
    seq('push',*[s(pz=1.02,lean=8-3*i,head=-16,tw=10,hF=(.68-.03*i,2.26),hB=(.5,2.0),ca=206+6*i,cw=12,cp=i*3,yaw=-22,glow=1,**dn) for i in range(2)])
    seq('win',*[s(pz=.97+.05*abs(S(a)),lean=-6,head=-10,fF=(.24,.1),fB=(-.24,.1),hF=(-.1,2.5+.08*S(a*2)) if B else (.42,1.28),hB=(-.3,1.06) if B else (-.12,2.34+.06*S(a*2)),ca=226+10*S(a),cw=8,cp=a,yaw=-40,glow=1) for i,a in cyc(6)])
    seq('lose',*[s(pz=low-.1+.015*S(a),lean=34,head=30,hF=(.36,.62),hB=(.2,.62),fF=(.2,.1),fB=(-.2,.1),ca=246,cw=3,cp=a,eye=.3) for i,a in cyc(4)])
    if B:   # 頭髮較高，舉手動作再抬高一些才看得到手
        for _,_,p in out:
            for k in('hF','hB'):
                if p[k][1]>1.8: p[k]=(p[k][0],p[k][1]+.14)
    return out
