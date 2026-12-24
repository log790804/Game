"""雙人排球的動作表。F＝靠鏡頭側的手腳（扣球手），B＝遠側。補間後的格數由 mix 補足，出招類才會連貫。"""
import math
from tween import mix
S=math.sin; C=math.cos; TAU=math.tau
def frames(who):
    out=[]; B=who=='2'; low=.86 if B else .9; wd=1.12 if B else 1
    def seq(name,*ps): out.extend((name,i,p) for i,p in enumerate(ps))
    st=dict(hold=1,g=(0,1),pz=low,lean=9,fF=(.26*wd,.1),fB=(-.28*wd,.1),hF=(.42,1.0),hB=(.2,1.02),yaw=-32,ca=236,cw=2)
    s=lambda **k:{**st,**k}
    cyc=lambda n:[(i,i/n*TAU) for i in range(n)]
    def chain(name,keys,mids):
        """keys 之間各插 mids[i] 格"""
        o=[]
        for i,a in enumerate(keys):
            o.append(a)
            if i<len(mids): o+=[mix(a,keys[i+1],(j+1)/(mids[i]+1)) for j in range(mids[i])]
        seq(name,*o)
    I=s(pz=low-.08,lean=16,head=-8,fF=(.36*wd,.1),fB=(-.36*wd,.1),hF=(.56,1.0),hB=(.3,1.02))
    seq('idle',*[s(pz=low-.08-.025*S(a),lean=16,head=-8,fF=(.36*wd,.1),fB=(-.36*wd,.1),cp=a,ca=236+8*S(a),cw=4,hF=(.56,1.0-.04*S(a)),hB=(.3,1.02-.04*S(a+.4))) for i,a in cyc(8)])
    def legs(a,k=1): f=lambda q:(C(q)*.48*k,.1+max(0,-S(q))*.36); return dict(fF=f(a),fB=f(a+math.pi),tF=max(0,-S(a))*50,tB=max(0,S(a))*50)
    seq('run',*[s(pz=low+.05*abs(S(a)),lean=26,head=-14,tw=-12*C(a),hF=(.12-.42*C(a),1.04+.1*abs(C(a))),hB=(.12+.42*C(a),1.04+.1*abs(C(a))),ca=196+8*S(a*2),cw=9,cp=a,yaw=-24,**legs(a)) for i,a in cyc(10)])
    seq('back',*[s(pz=low+.03*abs(S(a)),lean=2,head=-10,tw=8*C(a),hF=(.5,1.16+.05*C(a)),hB=(.3,1.2-.05*C(a)),ca=250+8*S(a*2),cw=7,cp=a,yaw=-30,**legs(-a,.8)) for i,a in cyc(8)])
    up=dict(fF=(.24,.42),fB=(-.18,.0),tF=20,tB=56); dn=dict(fF=(.26,.28),fB=(-.24,.24),tF=16,tB=40)
    crouch=s(pz=.62,lean=34,head=-14,fF=(.36*wd,.1),fB=(-.36*wd,.1),hF=(-.3,.78),hB=(-.42,.86),ca=176,cw=8)
    rise=s(pz=1.0,lean=2,head=-14,hF=(.3,1.9),hB=(.36,1.94),ca=270,cw=6,sq=1.07,fF=(.1,.06),fB=(-.14,.0),tF=44,tB=58)
    top=s(pz=1.0,lean=4,head=-12,hF=(.16,1.86),hB=(.46,1.86),ca=246,cw=8,cp=2,**up)
    chain('jump',[crouch,rise,top],[1,1])
    f0=s(pz=1.0,lean=12,head=8,hF=(.5,1.5),hB=(-.38,1.56),ca=128,cw=10,cp=0,**dn)
    seq('fall',*[{**f0,'hF':(.5,1.5+.05*S(a)),'hB':(-.38,1.56-.05*S(a)),'ca':126+8*S(a),'cp':a} for i,a in cyc(4)])
    l0=s(pz=.58,lean=36,head=-10,fF=(.42*wd,.1),fB=(-.4*wd,.1),hF=(.58,.6),hB=(-.2,.78),ca=130,cw=8)
    seq('land',l0,mix(l0,I,.4),mix(l0,I,.75))
    # 扣球：弓身蓄力、揮臂命中、壓腕帶過身體。第 3 格是命中
    a1=dict(fF=(.3,.4),fB=(-.42,.42),tF=24,tB=84)
    w1=s(pz=1.0,lean=-10,head=-12,tw=-30,hF=(-.3,1.96),hB=(.52,2.0),ca=250,cw=10,yaw=-40,glow=.5,**a1)
    w2=s(pz=1.02,lean=-24,head=-4,tw=-44,hF=(-.56,1.84),hB=(.62,1.9),ca=262,cw=14,cp=1,yaw=-46,sq=1.04,glow=1,**{**a1,'fF':(.42,.34),'fB':(-.56,.5)})
    hit=s(pz=1.04,lean=16,head=-10,tw=26,hF=(.8,2.56),hB=(-.24,1.2),ca=214,cw=14,cp=2,yaw=-14,sq=1.08,glow=1,**{**a1,'fF':(.4,.5),'fB':(-.4,.34)})
    fol=s(pz=1.0,lean=44,head=-20,tw=44,hF=(.82,1.1),hB=(-.42,1.5),ca=164,cw=16,cp=3,yaw=-6,glow=.6,fF=(.5,.5),fB=(-.34,.36),tF=0,tB=80)
    fo2=s(pz=1.0,lean=34,head=-6,tw=30,hF=(.3,.8),hB=(-.42,1.46),ca=144,cw=12,cp=4,yaw=-14,**dn)
    seq('spike',w1,mix(w1,w2,.6),w2,hit,mix(hit,fol,.45),fol,mix(fol,fo2,.6),fo2)
    # 輕吊：手腕一點
    t1=s(pz=1.0,lean=0,head=-14,hF=(.2,2.14),hB=(.4,1.6),ca=250,cw=6,**up); t2=s(pz=1.02,lean=10,head=-14,tw=10,hF=(.62,2.38),hB=(.0,1.3),ca=232,cw=8,cp=1,yaw=-22,sq=1.05,**up)
    seq('tip',t1,mix(t1,t2,.6),t2,mix(t2,f0,.35),mix(t2,f0,.7))
    # 攔網：雙手高舉、張開
    b1=s(pz=1.0,lean=-4,head=-14,hF=(.36,1.9),hB=(.4,1.86),ca=256,cw=6,**up); b2=s(pz=1.05,lean=8,head=-18,hF=(.62,2.66),hB=(.46,2.68),ca=268,cw=8,cp=1,yaw=-22,sq=1.09,glow=1,fF=(.12,.1),fB=(-.14,.04),tF=40,tB=54)
    seq('block',b1,b2,{**b2,'lean':12,'hF':(.74,2.56),'hB':(.58,2.58),'cp':2},mix(b2,f0,.55))
    # 低手接球：雙臂併攏，由下往上送
    r1=s(pz=low-.26,lean=30,head=-26,fF=(.5*wd,.1),fB=(-.42*wd,.1),hF=(.78,.74),hB=(.76,.76),ca=208,cw=6,yaw=-22,bend=.2); r2=s(pz=low+.02,lean=8,head=-22,fF=(.42*wd,.1),fB=(-.36*wd,.12),tB=20,hF=(.74,1.42),hB=(.72,1.44),ca=250,cw=10,cp=1,yaw=-22,sq=1.05,bend=.2,glow=1)
    seq('set',mix(I,r1,.6),r1,mix(r1,r2,.5),r2,{**r2,'hF':(.68,1.54),'hB':(.66,1.56),'cp':2},mix(r2,I,.6))
    # 魚躍撲球：蹬地、騰空伸展、胸口滑沙、撐起。0～1 起跳、2～3 騰空、4～5 滑行、6～8 起身
    d0=s(pz=.66,lean=46,head=-24,fF=(.4,.12),fB=(-.62,.18),tB=50,hF=(.5,1.1),hB=(.4,1.16),ca=172,cw=10,yaw=-18)
    d1=s(pz=1.0,rot=58,lift=-.42,lean=10,head=-46,hF=(.3,2.3),hB=(.26,2.26),fF=(-.06,.12),fB=(-.3,.2),tF=50,tB=66,ca=236,cw=12,cp=1,yaw=-18,sq=1.05,glow=1)
    d2=s(pz=1.0,rot=84,lift=-.68,lean=4,head=-58,hF=(.24,2.42),hB=(.16,2.38),fF=(-.1,.06),fB=(-.3,.2),tF=60,tB=74,ca=262,cw=14,cp=2,yaw=-16,sq=1.07,glow=1)
    d3=s(pz=1.0,rot=90,lift=-.80,lean=2,head=-54,hF=(.3,2.2),hB=(.1,2.24),fF=(-.06,.08),fB=(-.42,.32),tF=56,tB=88,ca=292,cw=10,cp=3,yaw=-16)
    d4=s(pz=.5,lean=62,head=-30,fF=(.12,.1),fB=(-.66,.14),tB=46,hF=(.62,.16),hB=(.5,.16),ca=176,cw=8,cp=4,yaw=-20)
    seq('dive',d0,mix(d0,d1,.6),d1,d2,d3,{**d3,'cp':4,'hF':(.34,2.12)},mix(d3,{**d4,'rot':20,'lift':-.2},.6),d4,mix(d4,I,.55))
    ow=dict(eye=.3)
    h1=s(pz=.94,lean=-28,head=-32,tw=-20,hF=(.4,1.3),hB=(-.3,1.5),fF=(.46,.24),fB=(-.12,.1),tF=-24,ca=306,cw=10,**ow); h2=s(pz=.92,lean=-20,head=-20,hF=(.6,1.56),hB=(.2,1.74),fF=(.56,.44),fB=(.2,.24),tF=-30,tB=-10,ca=296,cw=12,cp=2,rot=-30,**ow)
    seq('hurt',mix(I,h1,.6),h1,mix(h1,h2,.5),h2)
    s1=s(pz=.32,lean=-24,head=-8,hF=(-.36,.2),hB=(-.44,.24),fF=(.72,.3),fB=(.62,.14),tF=-50,tB=-36,ca=200,cw=8,cp=1,**ow); s2=s(pz=.29,lean=-14,head=14,hF=(-.34,.16),hB=(-.42,.2),fF=(.78,.14),fB=(.64,.14),tF=-44,tB=-40,ca=192,cw=6,cp=2,**ow)
    seq('sit',mix(h2,s1,.6),s1,s2,{**s2,'head':20,'cp':3})
    seq('charge',*[s(pz=low-.12+.02*S(a),lean=6,head=-16,fF=(.4*wd,.1),fB=(-.4*wd,.1),hF=(.5,1.02+.02*S(a)),hB=(-.26,1.02),ca=262+10*S(a),cw=14,cp=a,glow=1,yaw=-38) for i,a in cyc(4)])
    # 勝利：正面朝鏡頭，兩手高舉、左右腳輪流抬起
    seq('win',*[s(pz=.98+.05*abs(S(a)),lean=-4+4*S(a),head=-6,tw=10*S(a),fF=(.2,.1+.34*max(0,S(a))),fB=(-.2,.1+.34*max(0,-S(a))),tF=20*max(0,S(a)),tB=30*max(0,-S(a)),hF=(-.5,2.3+.14*S(a)),hB=(.56,2.3-.14*S(a)),ca=240+22*S(a),cw=12,cp=a,yaw=-52,glow=1,sq=1+.03*S(a*2)) for i,a in cyc(8)])
    seq('lose',*[s(pz=low-.12+.015*S(a),lean=36,head=30,hF=(.36,.6),hB=(.2,.6),fF=(.2,.1),fB=(-.2,.1),ca=216,cw=3,cp=a,eye=.3) for i,a in cyc(6)])
    return out
