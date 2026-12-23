"""節奏大師的舞台素材。python g06_stage.py <名稱> <out.exr>，再用 pack_env.py 打包。"""
from env import *
SIZE=dict(organ=(520,380,0,4.5),floor=(560,190,0,-1.7),speaker0=(100,150,0,1.75),speaker1=(100,150,0,1.75),speaker2=(100,150,0,1.75),truss=(560,84,0,0),crowd0=(480,84,0,.7),crowd1=(480,84,0,.7),crowd2=(480,84,0,.7),crowd3=(480,84,0,.7))
def gold(): return mat('g6gold','#d9963a',metal=.8,rough=.3)
def dark(): return mat('g6dark','#2c2650',metal=.3,rough=.45,bump=.3,scale=5,col2='#453a78')
def gem(c,r,name='g6cy',col='#35d0ff',s=2.6): return ball(c,r,emi(name,col,s),seg=16)
def organ():
    # 魔法管風琴：中央高、兩側漸低再揚起的金屬管，底座嵌水晶
    pipe=mat('pipe','#7a6cc0',metal=.75,rough=.28,col2='#5a4ca4',scale=2); go=gold(); dk=dark(); st=stone2()
    n=19
    for i in range(n):
        u=(i-(n-1)/2)/((n-1)/2); x=u*4.9; h=3.6+3.2*math.cos(u*math.pi*1.5)**2*(1-abs(u)*.35)+(.3 if i==n//2 else 0); r=.19 if i%2 else .235; y=.25*(i%2)
        lathe([(r*.55,0),(r,.45),(r,h-.12),(r*1.16,h-.06),(r*1.16,h),(r*.9,h)],pipe,Matrix.Translation((x,y,1.5)),n=24)
        lathe([(r*1.12,0),(r*1.2,.05),(r*1.2,.11),(r*1.12,.16)],go,Matrix.Translation((x,y,1.5+h*.62)),n=24)
        block((x,y-r*.93,1.5+.95),(r*1.0,.06,.24),emi(f'slot{i%2}','#ff7ad8' if i%2 else '#35d0ff',2.4),bev=.02,jit=0,sub=0)
    block((0,0,.75),(10.6,1.7,1.5),dk,bev=.1,jit=.03,sub=5); block((0,-.1,1.5),(10.9,1.9,.2),go,bev=.05,jit=.01); block((0,-.1,.06),(10.9,2,.2),go,bev=.05,jit=.01)
    for i in range(9):
        x=(i-4)*1.18; block((x,-.88,.78),(.86,.1,.86),mat('pan','#3f3480',metal=.3,rough=.5),bev=.04,jit=0); k=.24
        obj('g',[(x-k,-.96,.78),(x,-.96,.78-k*1.3),(x+k,-.96,.78),(x,-.96,.78+k*1.3)],[(0,1,2,3)],emi(f'rune6{i%2}','#3fd8ff' if i%2 else '#ff6ad0',2.2))
    for s in (-1,1):
        limb((s*5.5,-.2,0),(s*5.5,-.2,4.9),[(0,.34),(.05,.26),(.95,.22),(1,.34)],st); crystal(s*5.5,-.2,4.9,.9,n=6,lit=50)
        # 兩側的喇叭號角
        limb((s*4.3,-.9,2.3),(s*3.3,-2.0,3.3),[(0,.08),(.45,.13),(.8,.3),(1,.62)],go); ball((s*3.36,-1.96,3.26),(.42,.42,.42),mat('horn','#3a1f5a',rough=.6))
    light('POINT',(0,-3,4),'#8a6aff',260,1.5); light('POINT',(0,-2.5,1),'#ff70d0',90,1)
def floor():
    st=mat('fl','#4a4478',rough=.55,bump=.5,scale=3,col2='#5f5796',edge='#a59ae0'); go=gold(); dk=dark()
    for row in range(3):
        w=13-row*.0
        for i in range(12):
            x=(i-5.5)*1.1; block((x,-1.1+row*1.1,-.16),(1.06,1.06,.32),st,bev=.04,jit=.012)
    block((0,-1.75,-.36),(13.4,.24,.16),go,bev=.04,jit=.005); block((0,-1.62,-1.1),(13,.3,1.4),dk,bev=.05,jit=.02,sub=5)
    for i in range(13):
        x=(i-6)*1.0; gem((x,-1.86,-.72),.12,*(('g6cy','#35d0ff',2.6) if i%2 else ('g6pk','#ff5ac0',2.6)))
        if i<12: block((x+.5,-1.8,-1.22),(.62,.1,.5),mat('grille','#17122e',rough=.9),bev=.03,jit=0); block((x+.5,-1.86,-1.22),(.5,.03,.05),go,bev=.01,jit=0,sub=0); block((x+.5,-1.86,-1.36),(.5,.03,.05),go,bev=.01,jit=0,sub=0); block((x+.5,-1.86,-1.08),(.5,.03,.05),go,bev=.01,jit=0,sub=0)
    block((0,-1.7,-1.86),(13.4,.4,.2),go,bev=.04,jit=.005)
    rock((-3.4,.2,-2.7),(2.7,1.2,1.2),rockm(),disp=.5,seed=3); rock((3.2,.2,-2.8),(2.9,1.2,1.3),rockm(),disp=.5,seed=6); rock((0,.3,-3),(3,1.2,1.4),rockm(),disp=.5,seed=9)
def speaker(f):
    # 疊兩層的水晶音箱，f：0 靜止、1 鼓起、2 回縮
    dk=dark(); go=gold(); push=(0,.16,-.07)[f]; k=1+(0,.05,-.02)[f]
    for j,(z,h,w) in enumerate([(.95,1.8,1.9),(2.55,1.3,1.7)]):
        block((0,0,z),(w*k,1.2,h*k),dk,bev=.09,jit=.01)
        for s in (-1,1):
            for t in (-1,1): block((s*w*.45*k,-.52,z+t*h*.42*k),(.22,.3,.22),go,bev=.04,jit=0)
        r=(.66,.44)[j]
        M=Matrix.Translation((0,-.62,z))@Matrix.Rotation(math.pi/2,4,'X')
        lathe([(r*1.12,-.02),(r*1.16,.06),(r*1.02,.09),(r*.98,.0)],go,M,n=36)
        lathe([(r*.98,0),(r*.9,.05+push*.6),(r*.45,-.12+push),(r*.4,-.1+push)],mat('cone','#4a2f86',rough=.6),M,n=36)
        ball((0,-.62-push*.9+.04,z),(r*.4,r*.26,r*.4),emi('dome','#4fe0ff',(1.6,3.6,1.2)[f]),seg=24)
        lathe([(r*.78,.03+push*.7),(r*.8,.07+push*.7),(r*.74,.07+push*.7)],emi('ringl','#ff5ac0',(1.4,3.2,1)[f]),M,n=36)
    crystal(0,0,3.2*k,.42,n=4,lit=(16,34,12)[f])
def truss():
    ir=mat('tr','#6a62a0',metal=.6,rough=.4); go=gold()
    for z in (.42,-.02): tube([(-7,0,z),(7,0,z)],.06,ir); tube([(-7,.5,z),(7,.5,z)],.05,ir)
    for i in range(24): x=-6.9+i*.6; tube([(x,-.02,-.02 if i%2 else .42),(x+.6,-.02,.42 if i%2 else -.02)],.035,ir)
    for i in range(8):
        x=(i-3.5)*1.72; limb((x,-.1,.0),(x,-.1,-.2),[(0,.05),(1,.05)],ir); limb((x,-.1,-.16),(x,-.16,-.6),[(0,.12),(.25,.2),(1,.25)],dark()); ball((x,-.24,-.58),(.21,.2,.1),emi('lampa' if i%2 else 'lampb','#8ff0ff' if i%2 else '#ffb0ea',3.4),seg=16)
        lathe([(.24,0),(.27,.03),(.27,.07),(.24,.1)],go,Matrix.Translation((x,-.15,-.6)),n=20)
def crowd(f):
    # 觀眾背影：每人高低與相位不同，雙手舉發光棒
    rr=random.Random(6); cols=['#ff5ac0','#4fe0ff','#ffd24a','#8cf06a']; bodies=[mat(f'cb{i}',c,rough=.9) for i,c in enumerate(['#33235c','#3d2a6a','#2a2354','#46306e'])]
    for row in (1,0):
        n=15
        for i in range(n):
            x=(i-(n-1)/2)*.8+row*.4+rr.uniform(-.08,.08); ph=(f+rr.choice((0,0,1)))%4; up=(0,.16,.24,.1)[ph]; z=-.55+row*.45+rr.uniform(-.06,.1)+up*.5; y=row*1.2; b=bodies[rr.randrange(4)]
            limb((x,y,z-1),(x,y,z+.42),[(0,.3),(.6,.33),(.9,.22),(1,.12)],b); ball((x,y,z+.62),(.2,.2,.22),b,seg=20)
            t=rr.randrange(4)
            if t==0: 
                for s in (-1,1): limb((x+s*.12,y,z+.76),(x+s*.2,y,z+1.0),[(0,.07),(1,.01)],b)
            elif t==1: ball((x,y,z+.84),(.09,.09,.09),b,seg=12)
            for s in ((-1,1) if rr.random()<.55 else (rr.choice((-1,1)),)):
                sw=(-.12,.05,.14,0)[ph]; h=V((x+s*.34+sw,y-.05,z+.74+up)); limb((x+s*.24,y,z+.24),h,[(0,.09),(1,.06)],b); c=rr.randrange(4)
                limb(h,h+V((sw*.7+s*.05,0,.42)),[(0,.045),(.9,.05),(1,.02)],emi(f'st{c}',cols[c],3))
if __name__=='__main__':
    n,out=sys.argv[1],sys.argv[2]; f=int(n[-1]) if n[-1].isdigit() else 0
    render(n,out,SIZE[n],dict(organ=organ,floor=floor,speaker=lambda:speaker(f),truss=truss,crowd=lambda:crowd(f))[n.rstrip('0123456789')],key=dict(organ=.8,crowd=.35).get(n.rstrip('0123456789'),1.4))
