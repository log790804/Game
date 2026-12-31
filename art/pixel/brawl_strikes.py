"""雙人格鬥的待機與主要招式。擺姿勢的原則：
・起手往後拉、放慢，揮出前不放中間格，速度感來自兩格之間的落差。
・命中那一格是整招最長的一條線，手腳都要從身體剪影伸出去。
・呼吸由肩膀先動，膝蓋、頭依序跟上；吐得慢、停一下、吸得快。
每招寫成（起手幾格, 命中, 停住, 收招），由 tween.py 的 strike() 補成固定格數。F＝靠鏡頭側，B＝遠側。"""
import math
# low 重心、wd 步幅、lean 前傾、tw 扭腰、reach 手長、deep 起手下沉、hF/hB 架式的手
KIND=dict(
    flame=dict(low=.77,wd=1.0,lean=15,tw=1.0,reach=1.0,deep=1.0,breath=.050,hF=(.76,1.09),hB=(.30,1.19)),
    wind=dict(low=.81,wd=1.02,lean=6,tw=.9,reach=.97,deep=.8,breath=.040,hF=(.74,1.12),hB=(-.02,1.40)),
    volt=dict(low=.83,wd=.86,lean=9,tw=.85,reach=1.0,deep=.7,breath=.046,hF=(.72,1.04),hB=(.40,1.44)),
    rock=dict(low=.73,wd=1.08,lean=16,tw=1.0,reach=1.02,deep=1.15,breath=.044,hF=(.84,.92),hB=(.44,1.06)))
def stance(who):
    k=KIND[who]; w=k['wd']
    return dict(pz=k['low'],lean=k['lean'],head=-4,fF=(.56*w,.1),fB=(-.56*w,.13),tB=18,hF=k['hF'],hB=k['hB'],yaw=-30,ca=222,cw=4)
def ease(t): return t*t*(3-2*t)
def breath(p):
    """1＝吸滿、0＝吐盡"""
    p%=1
    if p<.10: return 1
    if p<.50: return 1-ease((p-.10)/.40)
    if p<.64: return 0
    return ease((p-.64)/.36)
def idle(who,n=16):
    k=KIND[who]; st=stance(who); h=k['breath']; o=[]
    for i in range(n):
        p=i/n; a=p*math.tau; ch,kn,hd=breath(p),breath(p-.07),breath(p-.13); up=h*(kn-.5)+h*1.1*(ch-.5)
        o.append({**st,'pz':st['pz']+h*(kn-.5),'lean':st['lean']+3-6*ch,'head':-8+8*hd,'tw':3-6*ch,'hF':(st['hF'][0]+.015-.03*ch,st['hF'][1]+up),'hB':(st['hB'][0]-.015+.03*ch,st['hB'][1]+up),'sq':1+.012*(ch-.5),'ca':222+9*math.sin(a*2-1),'cp':a*2,'cw':5})
    return o
def strikes(who):
    k=KIND[who]; L=k['low']; w=k['wd']; q=k['reach']; T=k['tw']; d=k['deep']; st=stance(who); R=who=='rock'; ln=k['lean']-15
    def s(**a): return {**st,**a}
    def far(a): return dict(fF=(.70*w*a,.1),fB=(-.66*w*a,.18),tB=48)      # 跨步
    back=dict(fF=(.62*w,.1),fB=(-.60*w,.14),tB=26)
    H=lambda x,z:(x*q,z-(.08 if R else 0))
    o={}
    # 刺拳：近側手
    a=s(pz=L+.02,lean=4+ln*.4,tw=-24*T,hF=H(.18,1.22),hB=H(.44,1.34),yaw=-44,ca=232)
    b=s(pz=L-.01,lean=26+ln*.5,head=-10,tw=24*T,hF=H(1.30,1.40),hB=H(.12,1.28),yaw=-18,ca=184,cw=8,cp=1,**far(1))
    o['jab1']=([a,{**a,'lean':a['lean']-4,'tw':-32*T,'hF':H(.06,1.22)}],b,{**b,'lean':b['lean']-3,'tw':20*T,'hF':H(1.18,1.38),'ca':196,'cp':2},s(pz=L+.01,lean=17+ln*.6,tw=8,hF=H(.86,1.24),hB=H(.26,1.28),yaw=-24,ca=214,cp=3,**back))
    # 直拳：遠側手
    a=s(pz=L,lean=8+ln*.4,tw=26*T,hF=H(.56,1.30),hB=H(-.16,1.22),yaw=-14,**far(1))
    b=s(pz=L-.02,lean=30+ln*.5,head=-12,tw=-40*T,hF=H(.14,1.16),hB=H(1.36,1.40),yaw=-42,ca=180,cw=10,cp=1,**{**far(1),'fF':(.66*w,.1),'tB':58})
    o['jab2']=([a,{**a,'lean':a['lean']-4,'tw':34*T,'hB':H(-.28,1.2)}],b,{**b,'lean':b['lean']-3,'tw':-34*T,'hB':H(1.24,1.38),'ca':192,'cp':2},s(pz=L+.01,lean=18+ln*.6,tw=-10,hF=H(.44,1.22),hB=H(.76,1.30),yaw=-34,ca=212,cp=3,**back))
    # 重勾拳：重心壓到後腳，拳頭拉到身後最遠
    m=dict(hB=H(.62,1.28),fB=(-.60*w,.1),tB=0)
    a1=s(pz=L-.01,lean=0,tw=-34*T,head=6,hF=H(-.40,1.20),yaw=-36,ca=236,**{**m,'fF':(.54*w,.14),'tF':-8})
    a2=s(pz=L-.09*d,lean=-14,tw=-46*T,head=16,hF=H(-.86,1.16),yaw=-32,ca=246,cw=8,cp=1,**{**m,'fF':(.52*w,.2),'tF':-16})
    a3={**a2,'pz':L-.11*d,'lean':-19,'tw':-54*T,'hF':H(-.98,1.04),'fF':(.60*w,.28),'cp':2}
    lg=dict(fF=(.86*w,.1),fB=(-.80*w,.2),tB=60)
    b=s(pz=L-.09*d,lean=38+ln*.4,tw=34*T,head=-24,hF=H(1.44,1.34),hB=H(-.40,1.02),yaw=-14,ca=168,cw=14,cp=2,**lg)
    o['hook']=([a1,a2,a3],b,{**b,'pz':L-.10*d,'lean':44+ln*.4,'tw':48*T,'head':-26,'hF':H(1.20,1.02),'hB':H(-.46,1.06),'yaw':-10,'ca':158,'cp':3},s(pz=L-.05,lean=28+ln*.5,tw=26*T,head=-10,hF=H(.86,1.04),hB=H(.06,1.14),yaw=-16,ca=196,cw=8,cp=4,**{**back,'tB':36}))
    # 側踢：膝蓋先收到胸前，踢出時上身後仰，成一條斜線
    kz=.88 if R else 1.0; top=1.18 if R else 1.36; fl=dict(fB=(-.10,.1),tB=0)
    a=s(pz=L+.07,lean=14+ln*.3,fF=(.36,.44),tF=26,hF=H(.50,1.30),hB=H(.18,1.34),yaw=-34,**fl)
    a2=s(pz=kz-.04,lean=-10,head=10,fF=(.34,.92),tF=30,hF=H(.50,1.40),hB=H(-.10,1.30),yaw=-40,ca=232,**fl)
    b=s(pz=kz,lean=-40,head=30,fF=(1.24,top),fB=(-.12,.1),tB=0,tF=-66,hF=H(.02,1.20),hB=H(-.70,1.34),yaw=-14,ca=186,cw=12,cp=1)
    o['kick']=([a,a2],b,{**b,'lean':-35,'head':26,'fF':(1.14,top-.08),'ca':198,'cp':2},s(pz=L+.10,lean=2,fF=(.54,.56),tF=8,hF=H(.50,1.26),hB=H(-.02,1.26),yaw=-28,cp=3,**fl))
    # 迴旋踢：先反向擰緊再轉身
    a=s(pz=L-.06*d,lean=20,tw=-34*T,hF=H(-.20,1.12),hB=H(.44,1.20),yaw=-62,ca=230)
    a2=s(pz=L-.09*d,lean=24,tw=-48*T,hF=H(-.40,1.04),hB=H(.46,1.16),yaw=-78,ca=236,cp=1)
    a3=s(pz=kz-.04,lean=10,fF=(.40,.82),fB=(-.02,.1),tB=0,tF=30,hF=H(.44,1.26),hB=H(.0,1.26),ca=206,cw=14,cp=2,yaw=-190)
    b=s(pz=kz+.02,lean=-34,head=24,fF=(1.24,top-.08),fB=(-.08,.1),tB=0,tF=-64,hF=H(-.20,1.36),hB=H(-.78,1.16),ca=182,cw=16,cp=3,yaw=-372)
    o['spin']=([a,a2,a3],b,{**b,'pz':kz,'lean':-26,'head':18,'fF':(1.10,top-.28),'tF':-52,'hF':H(-.06,1.30),'hB':H(-.64,1.12),'yaw':-384,'cp':4},s(pz=L+.02,lean=14,fF=(.62*w,.16),fB=(-.40*w,.1),tB=10,hF=H(.62,1.16),hB=H(.20,1.18),yaw=-392,ca=212,cp=5))
    # 昇拳：蹲到最低，再整個人拉直離地
    a=s(pz=L-.12*d,lean=30,tw=-22*T,hF=H(.10,.80),hB=H(.52,1.06),yaw=-38,ca=216)
    a2=s(pz=L-.22*d,lean=40,tw=-34*T,head=-6,hF=H(-.16,.50),hB=H(.56,.98),yaw=-40,ca=210,cp=1)
    a3={**a2,'pz':L-.24*d,'lean':43,'tw':-38*T,'hF':H(-.26,.46),'cp':2}
    b=s(pz=1.06,lean=-12,tw=26*T,head=-24,hF=H(.62,2.50 if not R else 2.44),hB=H(-.34,.92),ca=266,cw=8,cp=3,yaw=-16,fF=(.36,.62),fB=(-.20,-.02),tF=34,tB=64,sq=1.09)
    o['upper']=([a,a2,a3],b,{**b,'lean':-15,'head':-26,'hF':H(.50,2.52),'hB':H(-.40,.90),'fF':(.32,.54),'cp':4,'sq':1.05},s(pz=1.0,lean=6,hF=H(.66,1.66),hB=H(-.16,1.10),ca=170,cw=8,cp=5,fF=(.30,.28),fB=(-.30,.24),tF=20,tB=42))
    # 掃堂腿：身體壓低，前腿貼地伸到最遠
    z=.50 if not R else .54
    a=s(pz=z+.12,lean=30,tw=-20*T,hF=H(.42,.76),hB=H(.0,.80),fF=(.30,.12),fB=(-.42,.1),ca=214,yaw=-50)
    a2=s(pz=z+.05,lean=32,tw=-32*T,hF=H(.20,.62),hB=H(-.30,.62),fF=(.14,.14),fB=(-.40,.1),ca=218,yaw=-62,cp=1)
    b=s(pz=z-.03,lean=-16,head=14,hF=H(.30,.96),hB=H(-.72,.26),fF=(1.20,.13),fB=(-.14,.1),tB=30,tF=-32,ca=180,cw=12,cp=2,yaw=-14)
    o['sweep']=([a,a2],b,{**b,'lean':-12,'fF':(1.14,.12),'yaw':0,'ca':190,'cp':3},s(pz=z+.13,lean=20,hF=H(.58,.90),hB=H(.10,.92),fF=(.58,.1),fB=(-.38,.1),ca=212,cp=4,yaw=-24))
    return o
