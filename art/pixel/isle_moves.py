"""平台爭霸兩位角色的動作表，格子順序要和 render/pose.js、render/clips.js 的對格一致。
劍士沉、死神飄：劍士用整個身體帶劍，死神繞著鐮刀轉。擺姿勢的原則同 brawl_strikes.py：
起手往後拉、揮出前不放中間格，命中那格伸到最長，收招時布料慢半拍。三段連擊的武器走同一條弧線，前一招停在哪，下一招就從哪起手。
座標是公尺、角度是度；wa 武器角度（0 朝前、90 朝上、180 朝後），ca 布料角度（270 垂下、180 往後飄、90 往上飄）。"""
import math
import tween
S=math.sin; C=math.cos; TAU=math.tau
def mix(a,b,t):
    """同 tween.mix，但鐮刀翻面（wf）也取中間值，刀刃才不會瞬間跳到另一側"""
    o=tween.mix(a,b,t); x,y=a.get('wf',1),b.get('wf',1); o['wf']=max(-1,min(1,x+(y-x)*t)); return o
def ease(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def moves(who):
    K=who==0; d={}
    wide=dict(fF=(.50,.1),fB=(-.48,.13),tB=18) if K else dict(fF=(.40,.1),fB=(-.40,.15),tB=26)
    st=dict(pz=.80,lean=15,head=-5,g=(.52,.86),wa=34,gap=.26,yaw=-32,ca=226,cw=5,**wide) if K else dict(pz=.86,lean=9,head=-3,g=(-.06,1.16),wa=112,wf=-1,gap=.30,hF=(.60,1.12),yaw=-30,ca=230,cw=7,**wide)
    s=lambda **a:{**st,**a}
    # 待機：肩膀先動，膝蓋、頭、武器依序跟上
    o=[]
    for i in range(16):
        a=i/16*TAU; b=lambda q:.5+.5*C(a-q); u=.045*(b(.4)-.5); v=.04*(b(0)-.5)
        q=s(pz=st['pz']+u,lean=st['lean']+3-6*b(0),head=st['head']+4-7*b(.8),tw=3-6*b(0),g=(st['g'][0]-.02*b(0),st['g'][1]+u+v*1.3),wa=st['wa']+(5 if K else 4)*S(a-1.1),ca=st['ca']+8*S(a-1.2),cp=a*2)
        if not K: q['hF']=(st['hF'][0]+.04*S(a-.6),st['hF'][1]+u+.05*S(a-.9)); q['lift']=.03*b(.5); q['tF']=0
        o.append(q)
    d['idle']=o; I=o[0]
    # 跑步：腳著地時往後推，離地時收腿往前送；重心在兩步之間騰空
    def foot(q):
        q%=1
        if q<.36: k=q/.36; return (.56-1.10*k,.1+.02*k),-14+44*k*k
        k=(q-.36)/.64; e=ease(k); return (-.54+1.10*e+.10*S(k*math.pi),.12+(.46 if K else .54)*S(k*math.pi)**1.1),58-72*e
    o=[]
    for i in range(16):
        q=i/16; a=q*TAU; (fF,tF),(fB,tB)=foot(q),foot(q+.5); bob=C(2*a-2.3); sw=C(a)
        p=dict(pz=.86-.05*bob,lean=(34 if K else 40)+3*S(2*a),head=-20,fF=fF,fB=fB,tF=tF,tB=tB,tw=16*sw,yaw=-24,ca=184+9*C(2*a),cw=12,cp=a*2,cl=1.08)
        if K: p.update(g=(-.34-.05*sw,.80+.03*bob),wa=190+5*S(a*2),gap=.2,hF=(.34-.40*sw,1.02+.14*abs(sw)))
        else: p.update(g=(-.30,1.00+.03*bob),wa=168+5*S(a*2),wf=1,gap=.26,hF=(.44-.26*sw,.98+.10*sw))
        o.append(p)
    d['run']=o; R=o
    d['runIn']=[mix(I,{**R[0],'lean':44,'pz':.76,'fB':(-.62,.12),'tB':44},.55),mix(I,{**R[0],'lean':46,'pz':.78},.9)]
    # 煞車：身體後仰、腳往前撐，布料與武器甩到前面；轉身則是壓低重心回頭
    sk=s(pz=.72,lean=-14,head=12,fF=(.74,.1),fB=(-.18,.1),tF=-16,tB=0,g=(.28,.94) if K else (.04,1.10),wa=64 if K else 100,ca=300,cw=12,cp=2,yaw=-24)
    d['skid']=[mix(R[2],sk,.6),sk,{**mix(sk,I,.35),'ca':284},{**mix(sk,I,.75),'ca':252}]
    tn=s(pz=.64,lean=30,head=-14,fF=(.34,.1),fB=(-.80,.12),tB=30,g=(-.10,.84),wa=150,wf=1,ca=330,cw=14,cp=1,yaw=-50,**({} if K else dict(hF=(.56,.92))))
    d['turn']=[{**tn,'yaw':-78},tn,mix(tn,R[0],.5)]
    # 跳躍：蹲伸 → 拉長 → 團身過頂 → 張開下落
    j0=s(pz=1.0,lean=10,head=-16,fF=(.12,-.02),fB=(-.24,-.10),tF=40,tB=62,sq=1.08,g=(.20,1.30),wa=108,ca=278,cw=8,cp=0); j1=s(pz=1.0,lean=8,head=-10,fF=(.40,.44),fB=(-.22,.10),tF=16,tB=54,g=(.32,1.34),wa=96,ca=262,cw=10,cp=1)
    j2=s(pz=1.0,lean=16,fF=(.42,.62),fB=(-.06,.42),tF=16,tB=50,g=(.38,1.24),wa=100,ca=226,cw=12,cp=2.2); f0=s(pz=1.0,lean=20,head=8,fF=(.44,.36),fB=(-.42,.46),tF=14,tB=56,g=(-.02,1.50),wa=148,ca=120,cw=12,cp=0)
    if K:
        for q,x,w in ((j0,-.10,128),(j1,-.12,140),(j2,-.10,146)): q.update(g=(x,q['g'][1]),wa=w)
    else:
        for q in (j0,j1,j2,f0): q.update(g=(q['g'][0]-.32,q['g'][1]-.04),wa=q['wa']+14,hF=(.52,1.30))
        f0.update(g=(-.10,1.46),wa=146,hF=(.62,1.66))
    d['jump']=[mix({**I,'pz':.62},j0,.75),j0,mix(j0,j1,.7),j1]; d['apex']=[mix(j1,j2,.6),j2,mix(j2,f0,.5)]
    d['fall']=[{**f0,'cp':i/4*TAU*2,'ca':120+8*S(i/4*TAU),'fF':(.44,.36+.03*S(i/4*TAU)),'fB':(-.42,.46-.03*S(i/4*TAU))} for i in range(4)]
    tk=dict(pz=.95,lean=48,head=26,fF=(.40,.62),fB=(.22,.52),tF=30,tB=44,ca=196,cw=10,yaw=-24)
    d['flip']=[{**tk,'g':(.44,1.02),'wa':150 if K else 168,'wf':-1,'rot':i*30,'cp':i*TAU/6} for i in range(12)]
    d['roll']=[{**tk,'pz':.82,'g':(.42,.88),'wa':165,'rot':i*30,'lift':-.30,'cp':i*TAU/6,'ca':190} for i in range(12)]
    l0=s(pz=.52,lean=38,head=-14,fF=(.52,.1),fB=(-.50,.12),tB=30,g=(.58,.56) if K else (.06,.92),wa=14 if K else 96,ca=112,cw=12,cp=1,sq=.95,**({} if K else dict(hF=(.52,.40)))); l1=mix(l0,I,.35); l1.update(ca=170,pz=.60)
    d['land']=[l0,l1,{**mix(l0,I,.7),'ca':250},{**mix(l0,I,1.05),'ca':240}]
    d['teeter']=[s(pz=.90,lean=-8+16*S(a),head=10*S(a+1),fF=(.16+.08*S(a),.1+.10*max(0,C(a))),fB=(-.20,.1+.16*max(0,S(a))),g=(.02,1.44+.10*S(a)),wa=112+26*S(a),hF=(.60,1.40-.30*S(a)),ca=214+18*C(a),cp=a*2,cw=12,eye=1.5) for a in (i/8*TAU for i in range(8))]
    # 防禦：劍士把劍面橫在身前，死神用鐮柄架住
    g0=s(pz=.70,lean=18,head=-6,fF=(.52,.1),fB=(-.54,.12),tB=22,g=(.66,.74) if K else (.60,.90),wa=100 if K else 82,wf=1,gap=-.52 if K else -.50,ca=238,cw=6,yaw=-20); g0.pop('hF',None)
    d['guard']=[{**g0,'pz':.70+.012*S(i/4*TAU),'cp':i/4*TAU*2,'ca':238+5*S(i/4*TAU)} for i in range(4)]; d['guardIn']=[mix(I,g0,.45),{**mix(I,g0,1.12),'cp':1}]
    gb={**g0,'pz':.66,'lean':-4,'head':10,'g':(g0['g'][0]-.24,g0['g'][1]+.04),'fF':(.44,.1),'fB':(-.70,.14),'tB':34,'ca':296,'cw':12}
    d['block']=[gb,mix(gb,g0,.4),mix(gb,g0,.8)]
    pr=s(pz=.84,lean=-6,tw=-20,head=-8,fF=(.60,.1),fB=(-.50,.1),g=(.52,1.56),wa=150,wf=-1,ca=196,cw=14,cp=1,yaw=-16,glow=1,hF=None); d['parry']=[mix(g0,pr,.7),pr,{**pr,'wa':160,'cp':2,'ca':212},mix(pr,I,.45),mix(pr,I,.8)]
    A=lambda **k:{**s(cw=10),'hF':None,**k}
    def hit(name,wind,b,c,r,rest=3):
        """起手 → 命中 → 順勢帶完 → 收招 rest 格"""
        tail=[mix(c,r,.55),r,mix(r,I,.6)] if rest==3 else [mix(c,r,.4),mix(c,r,.8),{**r,'cp':r.get('cp',0)+.6},mix(r,I,.4),mix(r,I,.78)]
        d[name]=[*wind,b,c,*tail]
    step=dict(fF=(.72,.1),fB=(-.58,.14),tB=42); lng=dict(fF=(.92,.1),fB=(-.78,.18),tB=56)
    if K:
        # 一段：肩上直劈。二段：反手上撩。三段：掄滿一圈再踏步劈下
        a=A(pz=.84,lean=-6,tw=-30,g=(-.06,1.52),wa=132,ca=240,cp=0,yaw=-42,fF=(.36,.2),fB=(-.46,.1)); b=A(pz=.74,lean=32,tw=26,head=-14,g=(.94,1.10),wa=2,ca=176,cw=14,cp=1,yaw=-12,**step)
        c={**b,'lean':36,'g':(.84,.86),'wa':-30,'ca':186,'cp':2}; r=A(pz=.77,lean=24,tw=14,g=(.62,.80),wa=-8,ca=236,cp=3,yaw=-20,**wide)
        hit('jab1',[mix(I,a,.7),a,{**a,'lean':-12,'wa':144,'tw':-36}],b,c,r); J1=c
        a=A(pz=.68,lean=34,tw=34,g=(.10,.66),wa=-128,wf=-1,ca=210,cp=0,yaw=-10,**step); b=A(pz=.80,lean=12,tw=-14,head=-12,g=(.96,1.20),wa=16,wf=-1,ca=176,cw=14,cp=1,yaw=-24,**step)
        c={**b,'lean':-4,'tw':-26,'g':(.70,1.58),'wa':58,'ca':200,'cp':2,'yaw':-34}; r=A(pz=.82,lean=4,tw=-14,g=(.50,1.30),wa=66,wf=-1,ca=238,cp=3,yaw=-34,**wide)
        hit('jab2',[mix(c if 0 else J1,a,.55),a,{**a,'wa':-138,'tw':40}],b,c,r); J2=c
        a=A(pz=.82,lean=-10,tw=-44,g=(-.10,1.66),wa=128,ca=214,cp=0,yaw=-52,fF=(.34,.42),fB=(-.40,.1),tF=14,glow=1); a2={**a,'lean':-20,'tw':-58,'g':(-.34,1.46),'wa':166,'fF':(.48,.50),'ca':232,'cp':1}
        b=A(pz=.62,lean=42,tw=34,head=-24,g=(1.08,1.06),wa=4,ca=162,cw=16,cp=2,yaw=-8,glow=1,**lng); c={**b,'pz':.60,'lean':50,'tw':48,'g':(.96,.66),'wa':-32,'ca':178,'cp':3}; r=A(pz=.70,lean=32,tw=20,g=(.72,.68),wa=-16,ca=236,cp=4,yaw=-18,fF=(.72,.1),fB=(-.56,.12),tB=26)
        hit('jab3',[mix(J2,a,.6),a,a2,{**a2,'lean':-24,'wa':174}],b,c,r,5)
        a=A(pz=.62,lean=38,tw=20,g=(.12,.60),wa=-112,wf=-1,ca=214,cp=0,yaw=-16,**wide); a2={**a,'pz':.54,'lean':46,'tw':32,'g':(-.04,.46),'wa':-138,'cp':1}
        b=A(pz=.98,lean=2,tw=-8,head=-22,g=(.84,1.58),wa=40,wf=-1,ca=250,cw=14,cp=2,yaw=-22,fF=(.40,.12),fB=(-.40,.16),tB=62,sq=1.05); c={**b,'pz':1.04,'lean':-14,'tw':-24,'g':(.36,1.56),'wa':92,'ca':274,'cp':3,'fF':(.34,.34),'fB':(-.22,.06),'tF':24,'sq':1.08}; r=A(pz=.90,lean=-2,tw=-10,g=(.26,1.50),wa=104,wf=-1,ca=196,cp=4,**wide)
        hit('upper',[mix(I,a,.6),a,a2,{**a2,'pz':.51,'wa':-146}],b,c,r,5)
        a=A(pz=.98,lean=-12,tw=-10,head=-10,g=(.04,1.68),wa=118,wf=1,ca=262,cp=0,yaw=-32,fF=(.40,.46),fB=(-.30,.1),tF=16,glow=1); a2={**a,'pz':1.02,'lean':-20,'g':(-.10,1.74),'wa':136,'fF':(.46,.58),'cp':1}
        b=A(pz=.52,lean=54,head=-26,g=(.88,.62),wa=-28,ca=118,cw=16,cp=2,yaw=-14,glow=1,**{**lng,'fF':(.78,.1)}); c={**b,'pz':.49,'lean':58,'g':(.90,.52),'wa':-34,'ca':140,'cp':3}; r=A(pz=.64,lean=34,g=(.70,.62),wa=-14,ca=246,cp=4,yaw=-20,fF=(.62,.1),fB=(-.54,.12),tB=26)
        hit('wave',[mix(I,a,.6),a,a2,{**a2,'lean':-24,'wa':142}],b,c,r,5)
        ch=A(pz=.66,lean=4,tw=-46,head=8,g=(-.46,1.22),wa=166,wf=1,ca=216,cw=14,yaw=-46,glow=1,fF=(.66,.1),fB=(-.56,.1),tB=0)
        b=A(pz=.58,lean=46,tw=34,head=-28,g=(1.14,1.00),wa=6,ca=158,cw=18,cp=2,yaw=-6,glow=1,fF=(1.0,.1),fB=(-.90,.2),tB=62); c={**b,'pz':.55,'lean':54,'tw':52,'g':(.92,.54),'wa':-44,'ca':172,'cp':3}; r=A(pz=.66,lean=38,tw=24,g=(.70,.60),wa=-24,ca=240,cp=4,yaw=-16,fF=(.80,.1),fB=(-.62,.12),tB=30)
        a=A(pz=.72,lean=-10,tw=-44,head=6,g=(-.16,1.62),wa=140,ca=206,cp=0,yaw=-46,glow=1,fF=(.62,.34),fB=(-.50,.1),tF=8)
        hit('smash',[mix(I,ch,.6),ch,mix(ch,a,.6),a],b,c,r,5)
        # 衝刺斬：貼地滑步橫斬
        a=A(pz=.62,lean=36,tw=-40,head=-20,g=(-.40,.84),wa=186,ca=180,cw=14,cp=0,yaw=-36,fF=(.60,.12),fB=(-.66,.2),tB=60,glow=1); b=A(pz=.52,lean=48,tw=36,head=-30,g=(1.10,.84),wa=8,wy=-10,ca=160,cw=18,cp=1,yaw=-4,fF=(1.04,.1),fB=(-.86,.12),tB=70,glow=1); c={**b,'tw':54,'g':(.80,1.06),'wa':38,'cp':2,'lean':38}; r=A(pz=.66,lean=20,tw=24,g=(.52,1.06),wa=62,ca=246,cp=3,yaw=-14,fF=(.76,.1),fB=(-.56,.12),tB=30)
        hit('dashHit',[mix(R[4],a,.6),a,{**a,'tw':-52,'wa':196}],b,c,r,5)
    else:
        # 一段：反手拉斬。二段：轉鐮上撩。三段：整個人轉一圈橫掃
        a=A(pz=.90,lean=-8,tw=-32,g=(-.02,1.50),wa=134,wf=1,ca=250,cp=0,yaw=-44,fF=(.30,.26),fB=(-.36,.1)); b=A(pz=.78,lean=30,tw=28,head=-14,g=(.90,1.16),wa=10,wf=1,ca=174,cw=16,cp=1,yaw=-10,**step)
        c={**b,'lean':34,'g':(.74,.94),'wa':-26,'ca':186,'cp':2,'tw':38}; r=A(pz=.84,lean=20,tw=12,g=(.50,1.0),wa=10,wf=1,ca=240,cp=3,yaw=-20,**wide)
        hit('jab1',[mix(I,a,.7),a,{**a,'lean':-14,'wa':146,'tw':-40}],b,c,r); J1=c
        a=A(pz=.72,lean=30,tw=36,g=(.14,.78),wa=-122,wf=-1,ca=208,cp=0,yaw=2,**step); b=A(pz=.84,lean=10,tw=-14,head=-12,g=(.92,1.26),wa=12,wf=-1,ca=178,cw=16,cp=1,yaw=-26,**step)
        c={**b,'lean':-10,'tw':-28,'g':(.58,1.62),'wa':62,'ca':206,'cp':2,'yaw':-38,'fF':(.62,.22)}; r=A(pz=.88,lean=2,tw=-14,g=(.34,1.36),wa=80,wf=-1,ca=240,cp=3,yaw=-34,**wide)
        hit('jab2',[mix(J1,a,.55),a,{**a,'wa':-134,'tw':42}],b,c,r); J2=c
        w=A(pz=.80,lean=14,g=(.60,1.16),wa=4,wf=1,ca=196,cw=16,glow=1,fF=(.30,.40),fB=(-.24,.1),tF=20)
        b=A(pz=.66,lean=36,tw=30,head=-22,g=(1.02,1.06),wa=4,wf=1,ca=164,cw=18,cp=5,yaw=-10,glow=1,**lng); c={**b,'lean':42,'tw':50,'g':(.80,.94),'wa':-18,'wy':28,'cp':6}; r=A(pz=.78,lean=22,tw=16,g=(.46,1.04),wa=26,wf=1,ca=242,cp=7,yaw=-22,fF=(.62,.1),fB=(-.50,.14),tB=30)
        hit('jab3',[mix(J2,{**w,'yaw':-90},.6),{**w,'yaw':-120,'cp':1},{**w,'yaw':-200,'cp':2.3},{**w,'yaw':-290,'cp':3.6}],b,c,r,5)
        a=A(pz=.66,lean=32,tw=22,g=(.10,.70),wa=-108,wf=-1,ca=212,cp=0,yaw=-12,**wide); a2={**a,'pz':.58,'lean':40,'tw':36,'g':(-.06,.58),'wa':-140,'cp':1}
        b=A(pz=1.0,lean=0,tw=-8,head=-22,g=(.84,1.46),wa=34,wf=-1,ca=252,cw=16,cp=2,yaw=-20,fF=(.36,.36),fB=(-.30,.04),tF=20,tB=64,sq=1.05); c={**b,'pz':1.06,'lean':-16,'tw':-26,'g':(.30,1.62),'wa':98,'ca':278,'cp':3,'fF':(.34,.62),'fB':(-.20,.0),'lift':.06,'yaw':-60}; r=A(pz=.94,lean=-2,g=(.08,1.62),wa=116,wf=-1,ca=180,cp=4,fF=(.32,.12),fB=(-.34,.12),tB=20)
        hit('upper',[mix(I,a,.6),a,a2,{**a2,'pz':.55,'wa':-150}],b,c,r,5)
        a=A(pz=1.0,lean=-10,head=-10,g=(.06,1.58),wa=118,wf=1,ca=266,cp=0,yaw=-34,fF=(.30,.56),fB=(-.22,.06),tF=20,tB=40,glow=1); a2={**a,'pz':1.04,'lean':-18,'g':(-.10,1.62),'wa':136,'cp':1,'lift':.08}
        b=A(pz=.54,lean=48,head=-24,g=(.80,.78),wa=-14,wf=1,ca=116,cw=18,cp=2,yaw=-12,glow=1,**{**lng,'fF':(.74,.1)}); c={**b,'pz':.51,'lean':52,'g':(.82,.68),'wa':-20,'ca':142,'cp':3}; r=A(pz=.68,lean=30,g=(.58,.84),wa=6,wf=1,ca=250,cp=4,yaw=-20,fF=(.56,.1),fB=(-.48,.12),tB=26)
        hit('wave',[mix(I,a,.6),a,a2,{**a2,'lean':-22,'wa':142}],b,c,r,5)
        ch=A(pz=.72,lean=0,tw=-48,head=8,g=(-.44,1.26),wa=160,wf=1,ca=214,cw=18,yaw=-48,glow=1,hF=(.56,1.24),fF=(.56,.1),fB=(-.50,.1),tB=0)
        b=A(pz=.62,lean=42,tw=34,head=-26,g=(1.10,1.06),wa=8,wf=1,ca=158,cw=20,cp=2,yaw=-6,glow=1,fF=(.96,.1),fB=(-.86,.2),tB=62); c={**b,'pz':.58,'lean':48,'tw':54,'g':(.84,.70),'wa':-38,'ca':174,'cp':3}; r=A(pz=.72,lean=30,tw=22,g=(.60,.80),wa=-8,wf=1,ca=244,cp=4,yaw=-16,fF=(.70,.1),fB=(-.56,.14),tB=32)
        a=A(pz=.80,lean=-12,tw=-46,g=(-.14,1.66),wa=138,wf=1,ca=204,cp=0,yaw=-46,glow=1,fF=(.52,.44),fB=(-.40,.1),tF=10)
        hit('smash',[mix(I,ch,.6),ch,mix(ch,a,.6),a],b,c,r,5)
        a=A(pz=.74,lean=48,tw=-42,head=-28,g=(-.36,1.0),wa=176,wf=1,ca=178,cw=18,cp=0,yaw=-40,fF=(.44,.34),fB=(-.66,.36),tB=74,glow=1); b=A(pz=.64,lean=44,tw=36,head=-28,g=(1.06,.96),wa=6,wy=-10,wf=1,ca=158,cw=20,cp=1,yaw=-2,fF=(.98,.12),fB=(-.84,.24),tB=74,glow=1); c={**b,'tw':56,'g':(.76,.84),'wa':-26,'cp':2,'yaw':18}; r=A(pz=.74,lean=22,tw=20,g=(.48,.98),wa=20,wf=1,ca=248,cp=3,yaw=-12,fF=(.64,.1),fB=(-.50,.14),tB=32)
        hit('dashHit',[mix(R[4],a,.6),a,{**a,'tw':-54,'wa':188}],b,c,r,5)
    d['chargeIn']=[mix(I,ch,.35),mix(I,ch,.7),{**mix(I,ch,1.08),'cp':1}]
    d['charge']=[{**ch,'pz':ch['pz']+.014*S(i/6*TAU*2),'g':(ch['g'][0]+.015*(-1)**i,ch['g'][1]),'wa':ch['wa']+2*(-1)**i,'cp':i/6*TAU*2,'ca':216+8*S(i/6*TAU)} for i in range(6)]
    # 連段銜接：上一招停住的姿勢直接轉進下一招
    d['link']=[mix(d['jab1'][4],d['jab2'][1],.35),mix(d['jab1'][4],d['jab2'][1],.75),mix(d['jab2'][4],d['jab3'][1],.4),mix(d['jab2'][4],d['jab3'][1],.8)]
    # 空中迴旋 0-1 擰身、2-13 一整圈、14-16 收
    sp=A(pz=.98,lean=14,head=4,fF=(.34,.60),fB=(-.34,.44),tF=26,tB=62,g=(.72,1.12),wa=4,wf=-1,ca=184,cw=14,cl=1.1); w=A(pz=.96,lean=24,tw=-40,fF=(.36,.56),fB=(.0,.42),tF=26,tB=46,g=(-.20,1.10),wa=168,wf=-1,ca=210,yaw=-56,cp=0)
    d['spin']=[mix(j2,w,.6),w]+[{**sp,'yaw':-20-30*i,'cp':i*TAU/6,'fF':(.34,.60+.05*S(i)),'wa':4+6*S(i/12*TAU)} for i in range(12)]+[{**sp,'tw':30,'yaw':0,'wa':-14},mix(sp,f0,.45),mix(sp,f0,.8)]
    # 下刺 0-2 舉高、3-4 墜落、5-7 插地後起身
    a=A(pz=1.0,lean=28,head=16,fF=(.42,.70),fB=(.10,.60),tF=30,tB=50,g=(.24,1.92),wa=-112,wf=-1,ca=214,cp=0,glow=1); b=A(pz=1.04,lean=12,head=24,fF=(.24,.74),fB=(-.34,.82),tF=46,tB=80,g=(.30,.84),wa=-90,wf=-1,ca=92,cw=12,glow=1,gap=.30,cl=1.12)
    c=A(pz=.52,lean=44,head=-10,fF=(.52,.1),fB=(-.58,.12),tB=40,g=(.46,.96),wa=-84,wf=-1,ca=116,cw=14,cp=2,gap=.24); e={**c,'pz':.58,'lean':36,'ca':206,'cp':3}
    d['spike']=[mix(f0,a,.6),a,{**a,'g':(.20,2.02),'lean':20},{**b,'cp':1},{**b,'cp':3,'ca':86},c,e,mix(e,I,.55)]
    lo=dict(eye=.3)
    # 受擊：頭 0-4、腹 5-9
    a=s(pz=.82,lean=-34,head=-40,tw=-26,fF=(.60,.22),fB=(-.44,.1),tF=-24,g=(.04,1.42),wa=118,ca=316,cw=14,cp=0,**lo); a2=s(pz=.78,lean=-14,head=-10,fF=(.52,.1),fB=(-.56,.12),g=(.24,1.10),wa=84,ca=250,cp=1,**lo)
    b=s(pz=.68,lean=58,head=34,tw=18,fF=(.40,.1),fB=(-.58,.14),tB=36,g=(.62,.62),wa=-12,ca=150,cw=14,cp=0,**lo); b2=s(pz=.72,lean=36,head=20,fF=(.44,.1),fB=(-.54,.12),g=(.50,.72),wa=12,ca=210,cp=1,**lo)
    if not K: a['hF']=(.70,1.62); a2['hF']=(.56,1.2); b['hF']=(.70,.80); b2['hF']=(.56,.86)
    rx=lambda a,b:[mix(I,a,.65),mix(I,a,1.15),mix(a,b,.4),b,mix(b,I,.55)]; d['hurt']=rx(a,a2)+rx(b,b2)
    fly=s(pz=.95,lean=-28,head=-30,fF=(.58,.46),fB=(.20,.10),tF=-34,tB=-8,hF=(.62,1.56),hB=(.10,1.84),g=(.58,1.44),wa=62,ca=304,cw=16,yaw=-28,eye=.3)
    d['fly']=[{**fly,'rot':-45-i*22.5,'cp':i*TAU/8,'fF':(.58,.46+.08*S(i/16*TAU*2)),'fB':(.20,.10-.08*S(i/16*TAU*2))} for i in range(16)]
    fo=s(pz=.98,lean=62,head=34,fF=(.56,.56),fB=(.40,.40),tF=-24,tB=-12,g=(.72,.92),wa=-6,hF=(.80,1.0),ca=146,cw=16,yaw=-24,eye=.3); d['launch']=[fo,mix(fo,d['fly'][0],.4),mix(fo,d['fly'][0],.75)]
    ly=s(pz=.95,lean=-4,head=-10,fF=(.30,.24),fB=(-.08,.12),tF=-14,tB=0,g=(.44,1.28),wa=74,hF=None,rot=-88,lift=-.80,ca=262,cw=4,cp=1,eye=.3,yaw=-22); up={**ly,'lift':-.62,'rot':-72,'fF':(.50,.50),'hB':(.34,1.90)}
    d['down']=[{**ly,'lift':-.78,'lean':-10},up,mix(up,ly,.6),ly]
    ri={**l0,'rot':-34,'lift':-.28}; d['stand']=[mix(ly,ri,.35),mix(ly,ri,.75),l0,l1,mix(l0,I,.6),mix(l0,I,.9)]
    # 抓邊與爬上
    hg=dict(hold=0,yaw=-20)
    d['hang']=[dict(pz=.86,lean=5+5*S(a),head=-28,fF=(.14+.12*S(a),-.06),fB=(-.12+.12*S(a-.6),-.02),tF=40,tB=50,hF=(.42,1.80),hB=(.46,1.80),ca=262+12*S(a-.9),cw=7,cp=a*2,**hg) for a in (i/8*TAU for i in range(8))]
    a=dict(pz=1.12,lean=30,head=-14,fF=(.2,.3),fB=(-.14,.2),tF=30,tB=50,hF=(.5,1.5),hB=(.54,1.5),ca=270,cw=8,**hg); b=dict(pz=.76,lean=58,head=-24,fF=(.38,.40),fB=(-.46,.10),tB=56,hF=(.58,.60),hB=(.50,.56),ca=226,cw=8,cp=1,**hg); c=dict(pz=.66,lean=36,fF=(.42,.1),fB=(-.40,.1),tB=20,hF=(.54,.66),hB=(.46,.70),ca=214,cp=2,**hg)
    d['climb']=[a,mix(a,b,.5),b,mix(b,c,.5),c,mix(c,I,.5)]
    d['dizzy']=[s(pz=.76+.025*C(a),lean=20+13*S(a),head=24+18*S(a+1),tw=14*S(a),fF=(.36,.1),fB=(-.44,.12),g=(.46,.70),wa=-34+8*S(a+.6),ca=236+14*S(a-.7),cp=a*2,eye=.2,hF=None if K else (.34+.10*S(a),.70)) for a in (i/12*TAU for i in range(12))]
    d['caught']=[s(pz=.96,lean=-14+13*S(a),head=-14+20*C(a),tw=20*S(a),fF=(.40+.10*S(a),.28+.12*C(a)),fB=(.02-.10*S(a),.18-.12*C(a)),tF=-10,tB=20,hF=(.48,1.46+.16*S(a)),hB=(-.26,1.52-.14*S(a)),g=(.50,1.46+.12*S(a)),wa=72+14*C(a),ca=290+12*S(a),cw=14,cp=a*2,eye=.3) for a in (i/8*TAU for i in range(8))]
    # 抓：0-2 收手、3 伸到最遠、4-6 收回；lift 抓住舉起；toss 往前後丟 0-3、往上 4-7、往下 8-11
    bk=dict(g=(-.40,.90),wa=186,wf=1,gap=.10)
    a=A(pz=.78,lean=0,tw=-26,**{**wide,**bk,'hF':(.06,1.26)},yaw=-40); b=A(pz=.70,lean=36,tw=30,head=-20,**{**step,**bk,'hF':(1.24,1.30)},ca=180,cw=14,cp=1,yaw=-12); r=A(pz=.76,lean=24,tw=12,**{**wide,**bk,'hF':(.80,1.10)},ca=226,cp=2)
    d['grab']=[mix(I,a,.6),a,{**a,'tw':-34,'lean':-6},b,{**b,'hF':(1.10,1.22),'cp':2},r,mix(r,I,.6)]
    h=A(pz=.82,lean=-8,head=-16,tw=6,**{**wide,**bk,'hF':(.84,1.86)},ca=250,cp=1,yaw=-26); d['lift']=[mix(b,h,.3),mix(b,h,.7),h,{**h,'hF':(.80,1.92),'lean':-12,'cp':2}]
    f=A(pz=.64,lean=46,tw=44,head=-24,**{**lng,**bk,'hF':(1.30,.98)},ca=160,cw=18,cp=2,yaw=-4); u=A(pz=1.02,lean=-12,tw=16,head=-28,**{**wide,**bk,'hF':(.56,2.44),'tB':50},ca=276,cw=12,cp=2,sq=1.06); dn=A(pz=.52,lean=62,tw=24,head=-20,**{**step,**bk,'hF':(1.0,.30)},ca=118,cw=16,cp=2,yaw=-14)
    d['toss']=[q for x in (f,u,dn) for q in ([mix(h,x,.55)] if x is not f else [{**mix(h,x,.2),'lean':-24}])+[x,{**mix(x,I,.25),'cp':3},mix(x,I,.65)]]
    d['win']=[]
    for i in range(12):
        a=i/12*TAU
        d['win'].append(s(pz=.94+.02*S(a),lean=-6,head=-10+3*S(a),fF=(.34,.1),fB=(-.34,.1),tB=0,g=(.30,1.62+.05*S(a)),wa=72+3*S(a),hF=None,hB=(-.42,1.02),glow=1,ca=220+12*S(a-.8),cw=12,cp=a*2,yaw=-44) if K else s(pz=.96+.02*S(a),lift=.10+.05*S(a),lean=-4,head=-6,fF=(.14,.34),fB=(-.14,.06),tF=30,tB=48,g=(-.34,1.34+.03*S(a)),wa=104+3*S(a),hF=(.66,1.70+.07*S(a-.5)),glow=1,ca=224+12*S(a-.8),cw=14,cp=a*2,yaw=-38))
    # 衝刺：貼地前傾，武器拖在身後
    d['dash']=[{**R[0],'pz':.62 if K else .72,'lean':60,'head':-40,'fF':(.62,.16) if K else (.30,.42),'fB':(-.84,.34),'tF':0 if K else 30,'tB':74,'g':(-.44,.80),'wa':184+2*(-1)**i,'hF':(.60,.72) if K else (-.30,.78),'glow':1,'ca':178+5*S(i/4*TAU),'cw':16,'cp':i/4*TAU*2,'cl':1.18,'yaw':-14} for i in range(4)]
    G=dict(glow=1,cw=18)
    if K:
        # 紅蓮百裂斬：八種斬法各兩格（揮出、帶過），前一斬的終點接下一斬的起點
        P=[A(pz=.70,lean=32,tw=30,g=(.98,1.12),wa=2,ca=170,yaw=-8,**step,**G),A(pz=.72,lean=20,tw=-20,g=(.92,1.36),wa=30,wf=-1,ca=184,yaw=-30,**step,**G),A(pz=.62,lean=44,tw=44,g=(1.04,.84),wa=-14,ca=166,yaw=2,**lng,**G),A(pz=.94,lean=0,tw=-20,head=-16,g=(.70,1.72),wa=66,wf=-1,ca=236,yaw=-36,**step,**G),
           A(pz=.64,lean=40,tw=-34,g=(1.02,1.04),wa=8,wy=22,ca=168,yaw=-46,**lng,**G),A(pz=.74,lean=26,tw=36,g=(.94,1.26),wa=16,wy=-26,ca=176,yaw=10,**step,**G),A(pz=.58,lean=52,tw=20,g=(.92,.64),wa=-34,ca=150,yaw=-14,**lng,**G),A(pz=.80,lean=10,tw=-30,g=(.86,1.48),wa=40,wf=-1,ca=206,yaw=-34,**step,**G)]
        T=[(-36,(.72,.80)),(70,(.52,1.60)),(-50,(.70,.62)),(116,(.16,1.86)),(-24,(.70,.90)),(-30,(.66,.86)),(-60,(.62,.50)),(110,(.12,1.72))]; o=[]
        for i,p in enumerate(P): o+=[{**p,'cp':i*2},{**p,'cp':i*2+1,'wa':T[i][0],'g':T[i][1]}]
        d['rush']=o
        z=A(pz=.62,lean=-12,tw=-54,head=10,g=(-.36,1.44),wa=162,ca=222,cp=0,yaw=-50,fF=(.66,.1),fB=(-.56,.1),tB=0,**G); u=A(pz=1.02,lean=-10,tw=-10,head=-24,g=(.66,1.70),wa=54,wf=-1,ca=262,cp=1,yaw=-18,sq=1.06,fF=(.44,.20),fB=(-.34,.10),tB=60,**G); v={**u,'lean':-18,'tw':-22,'g':(.18,1.70),'wa':108,'cp':2,'ca':276}
        d['finish']=[mix(P[7],z,.7),z,u,v,{**v,'cp':3,'ca':240},mix(v,I,.4),mix(v,I,.75)]
    else:
        # 蒼雷魂砲：聚魂 → 推出 → 飄著持續放射
        q=A(pz=.94,lean=-10,head=6,tw=-26,g=(-.40,1.30),wa=108,hF=(.34,1.10),lift=.06,fF=(.24,.34),fB=(-.20,.08),tF=30,tB=50,ca=204,yaw=-44,**G); z=A(pz=.80,lean=30,head=-10,tw=20,g=(-.24,1.20),wa=128,hF=(1.22,1.08),fF=(.70,.1),fB=(-.72,.2),tB=60,ca=172,yaw=-10,**G)
        d['cast']=[{**q,'lift':.06+.02*S(i/6*TAU),'cp':i/6*TAU*2,'ca':204+12*S(i/6*TAU),'hF':(.34-.05*(i%2),1.10)} for i in range(6)]; d['castOut']=[mix(q,z,.45)]
        d['beam']=[{**z,'lean':30-3*(i%2),'hF':(1.22-.05*(i%2),1.08),'cp':i/6*TAU*3,'ca':172+7*S(i/6*TAU)} for i in range(6)]
        v=A(pz=.78,lean=-8,head=6,tw=-10,g=(-.24,1.24),wa=118,hF=(.90,1.40),fF=(.60,.12),fB=(-.62,.1),tB=0,ca=236,yaw=-26,cp=2,**G); d['finish']=[mix(z,v,.6),v,mix(v,I,.4),mix(v,I,.75)]
    return d
def play(who):
    """節奏大師與接歌對決的演奏動作"""
    o=[]
    for i in range(6):
        a=i/6*TAU; b=S(a)
        o.append(dict(pz=.80+.03*C(a*2),lean=-8+7*b,head=-6+16*max(0,b),tw=-8+8*b,fF=(.48,.1),fB=(-.42,.1),tF=14*max(0,-b),g=(.02,1.0),wa=30+4*b,hF=(.12+.02*b,1.02+.11*C(a*2)),hB=(.66+.1*C(a),1.4+.05*C(a)),glow=1,ca=222+14*b,cw=12,cp=a*2,yaw=-40) if who==0 else
                 dict(pz=.92+.02*C(a*2),lean=8+12*b,head=-6-8*b,tw=10*b,fF=(.34,.1),fB=(-.32,.1),tB=16*max(0,b),g=(.42+.12*b,1.12),wa=90-12*b,wf=1,hF=(.40+.12*b,1.34),hB=(-.34+.1*b,1.7+.14*C(a)),glow=1,ca=226+16*b,cw=14,cp=a*2,yaw=-38))
    return {'play':o}
def frames(who): return [(n,i,p) for n,ps in moves(who).items() for i,p in enumerate(ps)]
