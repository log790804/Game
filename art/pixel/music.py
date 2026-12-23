"""python music.py <speaker|truss|crowd> <out.exr>：節奏大師（game06）的舞台素材；play(who) 是兩位角色的演奏動作"""
import sys,math
S=math.sin; C=math.cos; TAU=math.tau
def play(who):
    out=[]
    for i in range(6):
        a=i/6*TAU; b=S(a)
        if who==0:   # 大劍當電吉他：劍柄在腰側，劍身朝前上方當琴頸
            p=dict(pz=.84+.03*C(a*2),lean=-8+7*b,head=-6+16*max(0,b),tw=-8+8*b,fF=(.42,.1),fB=(-.36,.1),tF=14*max(0,-b),g=(.02,1.0),wa=30+4*b,hF=(.12+.02*b,1.02+.11*C(a*2)),hB=(.66+.1*C(a),1.4+.05*C(a)),glow=1,ca=222+14*b,cw=12,cp=a,yaw=-40)
        else:        # 鐮刀當立式麥克風：前後搖擺，另一手高舉
            p=dict(pz=.92+.02*C(a*2),lean=8+12*b,head=-6-8*b,tw=10*b,fF=(.3,.1),fB=(-.28,.1),tB=16*max(0,b),g=(.42+.12*b,1.12),wa=90-12*b,wf=1,hF=(.40+.12*b,1.34),hB=(-.34+.1*b,1.7+.14*C(a)),glow=1,ca=226+16*b,cw=14,cp=a,yaw=-38)
        out.append(('play',i,p))
    return out
if __name__=='__main__':
    from env import *
    from arena import rune,slab,dark
    def speaker():
        st=dark(); s2=slab(); cy=mat('cry','#2fb8ff',rough=.1,emit='#1f9dff',es=1.5,coat=1); go=mat('gold','#c88a3c',metal=.8,rough=.4); gl=emi('gl','#4fe0ff',3)
        for i in range(3):
            x=(i-1)*2.0; p=(0,.16,-.08)[i]
            for z,h,r in ((.02,1.42,.5),(1.5,1.12,.38),(2.66,.3,0)):
                block((x,0,z+h/2),(1.66 if r else 1.4,1.0,h-.04),st if r else s2,bev=.08,jit=.03)
                if not r: rune(Matrix.Translation((x,-.55,z+h/2)),.17,gl); continue
                k=r*(1+p*.35); M=Matrix.Translation((x,-.5,z+h/2))@Matrix.Rotation(math.pi/2,4,'X')
                ring=lambda q,w,mm,o: tube([M@V((C(t)*q,S(t)*q,o)) for t in np.linspace(0,math.tau,26)],w,mm,res=2)
                ring(r*1.06,.085,go,.02); lathe([(r*.98,-.01),(r*.97,.02),(k*.62,.05+p*.6),(k*.42,.06+p)],mat('cone','#3a2c6e',rough=.5),M); ring(r*.80,.028,gl,.06+p*.35)
                lathe([(k*.42,.04+p),(k*.36,.14+p),(.01,.24+p)],cy,M,n=8,smooth=False)
                for sx in (-1,1):
                    for sz in (-1,1): ball((x+sx*.7,-.5,z+h/2+sz*(h/2-.13)),.06,go)
        light('POINT',(0,-2.5,1.5),'#3fc8ff',50,.5)
    def truss():
        st=slab(); ir=mat('iron','#6a6690',metal=.7,rough=.4); go=mat('gold','#c88a3c',metal=.8,rough=.4)
        for z in (-.28,.28):
            for y in (-.25,.25): tube([V((-5.05,y,z)),V((5.05,y,z))],.055,ir)
        for i in range(12): x=-4.6+i*.8; tube([V((x-.4,-.27,-.28)),V((x,-.27,.28))],.035,ir); tube([V((x,-.27,.28)),V((x+.4,-.27,-.28))],.035,ir)
        for x in (-4.7,-1.6,1.6,4.7): block((x,0,0),(.42,.75,.86),st,bev=.06,jit=.03); rune(Matrix.Translation((x,-.42,0)),.2,emi('gl','#4fe0ff',3))
        for i,x in enumerate((-3.15,0,3.15)): limb((x,-.1,-.24),(x,-.2,-.46),[(0,.12),(.4,.2),(1,.24)],go,n=12); ball((x,-.24,-.47),(.18,.1,.05),emi('lp','#fff2c0',4))
    def crowd():
        R.seed(3); P=[(i*.5+R.uniform(-.08,.08),R.uniform(.72,.98),R.random(),R.choice((-1,1)),R.randint(0,3)) for i in range(20)]
        for f in range(4):
            Z=(1.5-f)*1.9
            for i,(x0,h,q,s,t) in enumerate(P):
                for row in (0,1):
                    x=(x0+row*.25)%10-5; hh=h+(.24 if row else 0); a=f/4*math.tau+q*6; dz=.05*S(a); y=row*.5; m=mat(f'c{row}{t%2}',('#33265e','#2b2052','#4a3a80','#41347a')[row*2+t%2],rough=.95)
                    for xx in ((x,x+10) if x<-4.5 else (x,x-10) if x>4.5 else (x,)):
                        limb((xx,y,Z-.2),(xx,y,Z+hh-.26+dz),[(0,.24),(.7,.22),(1,.09)],m); ball((xx,y,Z+hh-.14+dz),(.135,.13,.15),m)
                        if t==1: [limb((xx+k*.08,y,Z+hh-.05+dz),(xx+k*.15,y,Z+hh+.12+dz),[(0,.05),(1,.005)],m) for k in (-1,1)]
                        u=.5+.5*S(a+1.2); e=V((xx+s*.2,y-.05,Z+hh-.38+dz)); hd=V((xx+s*(.26+.05*C(a)),y-.05,Z+hh-.2+.36*u)); limb(e,hd,[(0,.075),(1,.05)],m)
                        if t!=2: d=V((.10*C(a),0,.3)); limb(hd,hd+d,[(0,.035),(1,.035)],emi(('gs1','gs2','gs3','gs4')[(i+row)%4],('#4fe8ff','#ff5ab0','#ffd45a','#8a6aff')[(i+row)%4],2.4),n=6)
    n,o=sys.argv[1],sys.argv[2]; Z=dict(speaker=(240,128,0,1.5),truss=(408,48,0,-.05),crowd=(400,304,0,.65))
    render(n,o,Z[n],dict(speaker=speaker,truss=truss,crowd=crowd)[n],key=1.6)
