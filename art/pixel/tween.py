"""補間：把動作表的關鍵姿勢補成連貫的格子。關鍵姿勢仍寫在 moves.py、brawl_moves.py。
出招類動作補完後格數固定，畫面程式才能依「起手、命中、停住、收招」對格：
4 個關鍵格 → 8 格（起手 3、命中 1、停住 1、收招 3）；5 個關鍵格 → 9 格（起手 4、命中 1、停住 1、收招 3）。"""
from rig import BASE
STEP={'wf','hold','bend','gun','cap'}          # 不能取中間值的參數
SPIN={'yaw','rot'}                 # 角度走最短的一邊
def mix(a,b,t):
    a={**BASE,'glow':0,**a}; b={**BASE,'glow':0,**b}; o={}
    for k in {**a,**b}:
        x,y=a.get(k),b.get(k)
        if x is None or y is None or k in STEP: o[k]=x if t<.5 else y
        elif isinstance(x,tuple): o[k]=tuple(p+(q-p)*t for p,q in zip(x,y))
        else:
            if k in SPIN: y-=360*round((y-x)/360)
            o[k]=x+(y-x)*t
    return o
def swing(I,p):
    """出招：待機 → 起手 → 揮出 → 收招 → 待機"""
    if len(p)==4: a,b,c,d=p; return [mix(I,a,.55),a,mix(a,b,.45),b,c,mix(c,d,.5),d,mix(d,I,.55)]
    a,m,b,c,d=p; return [mix(I,a,.55),a,mix(a,m,.5),m,b,c,mix(c,d,.5),d,mix(d,I,.55)]
def strike(I,p):
    """brawl_strikes 的招式：起手 2 格 → 8 格，起手 3 格 → 9 格；揮出前沒有中間格"""
    w,b,c,r=p; return [mix(I,w[0],.6),*w,b,c,mix(c,r,.55),r,mix(r,I,.6)]
def loop(p,turn=None):
    """循環動作加倍格數；turn 是走完一圈的旋轉角（欄位, 度）"""
    o=[]
    for i,a in enumerate(p):
        b=dict(p[(i+1)%len(p)])
        if turn and i==len(p)-1: b[turn[0]]=a[turn[0]]+turn[1]/len(p)
        o+=[a,mix(a,b,.5)]
    return o
def react(I,a,b):
    """受擊：先被打歪、甩到最遠、再回穩"""
    return [mix(I,a,.6),mix(I,a,1.18),mix(a,b,.45),b,mix(b,I,.55)]
def common(d,I):
    for n in ('jab1','jab2','jab3','hook','kick','spin','upper','sweep','rush','fly','smash','wave'):
        if n in d and len(d[n]) in (4,5): d[n]=swing(I,d[n])
    h=d['hurt']; d['hurt']=react(I,h[0],h[1])+react(I,h[2],h[3])
    j=d['jump']; f=d['fall']; d['jump']=[mix(d['land'][0],j[0],.5),j[0],j[1],mix(j[1],f[0],.5)]
    a,b=d['land']; d['land']=[a,mix(a,b,.5),b,mix(b,I,.5)]
    a,b=d['down']; w={**a,'lift':a['lift']+.16,'rot':-74,'fF':(.44,.42),'hB':(.3,1.86)}; d['down']=[a,w,mix(w,b,.6),b]
    d['guardIn']=[mix(I,d['guard'][0],.45),mix(I,d['guard'][0],.85)]
    d['roll']=loop(d['roll'],('rot',360))
    return d
def brawl(d,who):
    I=d['idle'][0]; F0=d['fall'][0]; common(d,I); n=who.split('-')[0]
    from brawl_strikes import strikes
    d.update({m:strike(I,p) for m,p in strikes(n).items()})
    # 重擊踉蹌：整個人往後仰、單腳離地再踏穩
    k=1.1 if n=='rock' else 1
    big={**I,'eye':.3,'pz':I['pz']+.04,'lean':-44,'head':-40,'tw':-34,'fF':(.62*k,.34),'fB':(-.24*k,.1),'tF':-34,'hF':(.62,1.5),'hB':(-.62,1.52),'ca':318,'cw':14,'yaw':-22}
    sit={**I,'eye':.3,'pz':I['pz']-.16,'lean':20,'head':18,'tw':-6,'fF':(.34*k,.1),'fB':(-.52*k,.12),'tB':24,'hF':(.34,.86),'hB':(-.1,.84),'ca':196,'cw':10,'cp':3}
    d['stagger']=[mix(I,big,.6),big,mix(big,sit,.4),mix(big,sit,.8),sit,mix(sit,I,.55)]
    # 被打離地：先對折再翻身，接到空中旋轉
    air=d['air'][0]; fold={**I,'eye':.3,'pz':.98,'lean':58,'head':30,'fF':(.46,.46),'fB':(.3,.34),'tF':-20,'tB':-10,'hF':(.66,1.02),'hB':(.6,.92),'ca':150,'cw':14,'yaw':-24}
    d['launch']=[fold,mix(fold,air,.4),mix(fold,air,.75)]
    d['air']=loop(d['air'],('rot',-360)); d['walk']=loop(d['walk'])
    for m in ('dash','back'): a,b=d[m]; d[m]=[mix(I,a,.6),a,mix(a,b,.5),b]
    g=d['guard'][0]; a,b=d['block']; d['block']=[mix(g,a,.6),a,b,mix(b,g,.6)]
    a,b=d['throw']; d['throw']=[mix(I,a,.7),mix(a,b,.5),b,mix(b,I,.4)]
    a,b,c=d['hold']; d['hold']=[a,mix(a,b,.4),mix(a,b,.75),b,mix(b,c,.4),c,mix(c,I,.4)]
    a,b=d['grabbed']; d['grabbed']=[a,mix(a,b,.35),mix(a,b,.7),b]
    a,b=d['rise']; lie=d['down'][-1]; up={**a,'rot':-40,'lift':-.34}; d['rise']=[mix(lie,up,.55),up,a,b,mix(b,I,.55)]
    a,b,c=d['airJab']; d['airJab']=[mix(F0,a,.6),a,mix(a,b,.45),b,mix(b,c,.5),c,mix(c,F0,.55)]
    a,b,c=d['dive']; d['dive']=[mix(F0,a,.6),a,mix(a,b,.6),b,c]
    s=d['special']; u=d['ultimate']
    if n=='wind':
        d['special']=[mix(I,s[0],.55),s[0],s[1],mix(s[1],{**s[2],'yaw':-90},.5)]+loop(s[2:],('yaw',-360))+[mix(s[2],I,.4),mix(s[2],I,.75)]
        d['ultimate']=[mix(I,u[0],.55),u[0],u[1]]+loop(u[2:],('yaw',-360))+[mix(u[2],I,.5)]
    else:
        d['special']=[mix(I,s[0],.55),s[0],s[1],mix(s[1],s[2],.5),s[2],s[3],mix(s[3],I,.35),mix(s[3],I,.7)]
        if n=='flame': d['ultimate']=[mix(I,u[0],.55),u[0],u[1]]+loop(u[2:])+[mix(u[5],I,.5)]
        elif n=='volt': d['ultimate']=[mix(I,u[0],.55),u[0],u[1],mix(u[1],u[2],.5)]+u[2:]+[mix(u[2],I,.4),mix(u[2],I,.75)]
        else: d['ultimate']=[mix(I,u[0],.55),u[0],u[1],mix(u[1],u[2],.5),u[2],mix(u[2],u[3],.5),u[3],u[4],u[5],mix(u[5],I,.5)]
    return d
def island(d,who):
    I=d['idle'][0]; common(d,I)
    d['fly']=loop(d['fly'],('rot',-360)); d['flip']=loop(d['flip'],('rot',360)); d['spin']=loop(d['spin'],('yaw',-360)); d['run']=loop(d['run'])
    F0=d['fall'][0]; a,b,c,e,f=d['spike']; d['spike']=[mix(F0,a,.6),a,mix(a,b,.6),b,c,e,f,mix(f,I,.55)]
    fold={**I,'eye':.3,'hold':1,'pz':.98,'lean':56,'head':30,'fF':(.46,.46),'fB':(.3,.34),'tF':-20,'tB':-10,'g':(.6,.9),'wa':-10,'ca':150,'cw':14,'yaw':-24}
    d['launch']=[fold,mix(fold,d['fly'][0],.4),mix(fold,d['fly'][0],.75)]
    d['chargeIn']=[mix(I,d['charge'][0],.4),mix(I,d['charge'][0],.8)]
    a,b,c=d['climb']; d['climb']=[a,mix(a,b,.5),b,mix(b,c,.5),c,mix(c,I,.5)]
    d['caught']=loop(d['caught']); d['stand']=[mix(d['down'][-1],{**d['land'][0],'rot':-34,'lift':-.3},.6),d['land'][0],d['land'][1],d['land'][2]]
    if who==0:
        a,b,c=d['finish']; d['finish']=[a,mix(a,b,.5),b,c,mix(c,I,.5)]
    else:
        a,b=d['finish']; d['finish']=[a,mix(a,b,.5),b,mix(b,I,.5)]; d['castOut']=[mix(d['cast'][0],d['beam'][0],.5)]
    r=d.get('rush')
    if who==0 and r: d['rush']=[r[0]]+[q for i in range(1,6) for q in (r[i],mix(r[i],r[1+i%5],.5))]
    return d
def group(L):
    d={}
    for n,_,p in L: d.setdefault(n,[]).append(p)
    return d
def flat(d): return [(n,i,p) for n,ps in d.items() for i,p in enumerate(ps)]
def tween(L,who):
    d=group(L); return flat(island(d,who) if who in (0,1) else brawl(d,who))
def duel(L):
    """拔槍對決（g18_rig）"""
    d=group([(n,i,{'cap':1,'tilt':0,'gun':'hip','ga':0,'open':0,**p}) for n,i,p in L]); I=d['idle'][0]; W=d['tense'][0]; A=d['aim'][0]
    s=d['shoot']; d['draw']=[mix(W,s[0],.6),mix(s[0],s[1],.55)]; d['shoot']=[s[1],mix(s[1],s[2],.7),mix(s[1],s[2],1.12),mix(s[2],s[3],.55),s[3],mix(s[3],A,.5)]
    a=d['hurt'][0]; air=d['air'][0]; d['hurt']=[mix(W,a,.6),mix(W,a,1.12),mix(a,air,.35),mix(a,air,.7)]
    d['air']=loop(d['air'],('rot',-360)); d['walk']=loop(d['walk']); d['spin']=loop(d['spin'],('ga',360))
    f=d['dodge']; d['dodge']=[mix(W,f[0],.6),f[0],mix(f[0],f[1],.6)]+loop(f[1:],('rot',-360))
    a,b=d['down']; w={**a,'lift':a['lift']+.16,'rot':-74,'fF':(.44,.42),'hB':(.3,1.86)}; d['down']=[a,w,mix(w,b,.6),b]
    g,h=d['getup']; d['getup']=[mix(b,{**g,'rot':-34,'lift':-.3},.6),g,mix(g,h,.5),h,mix(h,{**I,'cap':0},.55)]
    for n in ('recover','jam','clash'): d[n]=loop(d[n])
    r=d['reload']; d['reload']=[q for i in range(4) for q in (r[i],mix(r[i],r[(i+1)%4],.5))]
    a,b,c=d['feint']; d['feint']=[mix(W,a,.6),mix(a,b,.5),b,mix(b,c,.5),c,mix(c,W,.5)]
    t=d['tip']; d['tip']=[t[0],mix(t[0],t[1],.5),t[1],mix(t[1],t[2],.5),t[2],mix(t[2],t[3],.5),t[3]]
    return flat(d)
