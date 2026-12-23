"""打地鼠的場地：python g09_field.py <field|lip> <out.exr>，再用 pack_env.py 分色。
三層石階花園，鏡頭俯角 20 度；畫面座標 = z*cos20 + y*sin20，最前排洞口在畫面 y=.95 公尺，每排相差 2.5。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from env import *
S,C=math.sin,math.cos; E=D(20); DY,DZ=2.6,1.7145; CX=4.6; DX=2.5
SIZE=dict(field=(960,440,0,4.55),lip=(96,40,0,0))
def cam(cy):
    o=bpy.context.scene.camera; up=V((0,S(E),C(E))); o.rotation_euler=(math.pi/2-E,0,0); o.location=up*cy+V((0,-40*C(E),40*S(E)))
def dirt(): return mat('dirt','#a8744e',rough=.95,bump=.8,scale=5,col2='#7a4c44')
def mound(x,y,z,a0=0,a1=math.tau):
    pr=[(1.10,-.02),(1.02,.10),(.92,.20),(.80,.25),(.72,.20),(.68,.02),(.64,-.5)]; n=56; vs=[];fs=[]
    for i in range(n+1):
        a=a0+(a1-a0)*i/n
        for r,h in pr:
            k=1+.05*noise.noise(V((C(a)*2+x,S(a)*2+y,z)))*(r>.8)+.02*S(a*9+x); vs.append((x+C(a)*r*k,y+S(a)*r*k,z+h*(1+.25*noise.noise(V((C(a)*3,S(a)*3,x))))))
    m=len(pr)
    for i in range(n):
        for j in range(m-1): fs.append((i*m+j,(i+1)*m+j,(i+1)*m+j+1,i*m+j+1))
    obj('mound',vs,fs,dirt()); 
    if a1-a0>4: obj('pit',[(x+C(i/32*math.tau)*.74,y+S(i/32*math.tau)*.74,z+.22) for i in range(32)],[tuple(range(32))],emi('pit','#0c0616',1))
    for i in range(9):
        a=a0+(a1-a0)*(i+.5)/9+.2*S(i*7+x); rock((x+C(a)*1.06,y+S(a)*1.02,z+.03),(.10,.09,.07),dirt(),disp=.3,sub=2,seed=i)
def lip(): cam(0); mound(0,0,0,math.pi,math.tau)
def wall(x0,x1,y,z,h,team):
    st=[mat(f'w{i}',a,rough=.9,bump=.8,scale=3,col2=b,moss='#4a7a58') for i,(a,b) in enumerate((('#6a5a7c','#8a7690'),('#7c688a','#9c869c'),('#5a4c70','#776684')))]; rows=4; hh=h/rows
    for r in range(rows):
        x=x0+(.0 if r%2 else -.4)
        while x<x1-.05:
            w=R.uniform(.7,1.15); a,b=max(x,x0),min(x+w,x1)
            if b-a>.12: block(((a+b)/2,y+.2+R.uniform(-.04,.03),z-h+hh*(r+.5)),(b-a-.04,.5,hh-.035),st[R.randint(0,2)],bev=.05,jit=.03,sub=2)
            x+=w
def flower(x,y,z,c):
    limb((x,y,z),(x,y-.02,z+.20),[(0,.02),(1,.015)],mat('stem','#3f8a5a'),n=5); m=emi('fl'+c,c,.9)
    for i in range(5): a=i/5*math.tau; ball((x+C(a)*.065,y-.03,z+.23+S(a)*.065),(.05,.03,.05),m,seg=8)
    ball((x,y-.06,z+.23),.035,emi('flc','#fff0a0',1.6),seg=8)
def shroom(x,y,z,k,c):
    limb((x,y,z),(x,y,z+.26*k),[(0,.07*k),(1,.05*k)],mat('shs','#d8c8e8')); lathe([(.24*k,0),(.23*k,.05*k),(.14*k,.15*k),(.01,.19*k)],mat('sh'+c,c,rough=.4,emit=c,es=.8,coat=.4),Matrix.Translation((x,y,z+.22*k)),n=20)
def lamp(x,y):
    lantern(x,y,0); ball((x,y-.02,1.72),(.15,.15,.20),emi('fla','#ffb84a',5)); lathe([(.30,0),(.20,.10),(.03,.20)],mat('gold','#c88a3a'),Matrix.Translation((x,y,1.92)),n=20)
def bush(x,y,z,k,sd):
    ms=[mat(f'bu{i}',c,rough=.9,bump=1,scale=7,col2=d) for i,(c,d) in enumerate((('#3a7a5e','#5aa070'),('#2f6858','#478a68')))]
    for i,(a,b,c,q) in enumerate(((0,0,.45,.62),(-.6,.1,.32,.46),(.62,.05,.34,.48),(.1,-.25,.28,.46),(-.2,.2,.85,.42))): rock((x+a*k,y+b*k,z+c*k),(q*k,q*k*.9,q*k*.92),ms[i%2],disp=.35,sub=5,seed=sd*7+i)
    for i in range(7): a=i*2.4+sd; ball((x+C(a)*.55*k,y-.50*k,z+(.42+.32*S(a*1.7))*k),.055,emi('be',('#ff9ac8','#ffc86a')[sd%2],1.5),seg=8)
def field():
    cam(4.55-.95); w=bpy.context.scene.world.node_tree.nodes['Background']; w.inputs[0].default_value=(.36,.30,.46,1); w.inputs[1].default_value=.9; light('SUN',(-4,-9,7),'#ffd8b0',1.3,.25,target=(0,0,0))
    for i,c in enumerate(('#3a8a5e','#4fa46a','#86c47a','#2c6e5c')): mat(f'grass{i}',c,rough=.7)
    mat('stone2','#75668c',rough=.9,bump=.9,scale=2.2,col2='#947e9c',moss='#4a7a58')
    top=mat('turf','#3f8a62',rough=.95,bump=1,scale=6,col2='#2f6e5a'); go=mat('gold','#c88a3a',metal=.8,rough=.4)
    team=[mat('t1','#b83a48',rough=.7,bump=.3),mat('t2','#4a70c0',rough=.7,bump=.3)]
    for s in (-1,1):
        t=team[s>0]
        for r in range(4):
            y,z=r*DY,r*DZ; x0,x1=sorted((s*.98,s*12.2))
            if r==3: x0,x1=sorted((s*.98,s*12.2)); 
            wall(x0,x1,y-1.18,z,1.72,t)
            block(((x0+x1)/2,y+.35,z-.12),(x1-x0,2.75,.2),top,bev=.03,jit=.02,sub=5)
            # 石階邊緣：亮色壓條，看得出高低差
            x=x0
            while x<x1-.1:
                w=min(R.uniform(.8,1.2),x1-x); block((x+w/2,y-1.10,z-.05),(w-.03,.44,.20),mat('cap','#a894b0',rough=.8,bump=.6,scale=4,col2='#c4b0c4',edge='#e8d8e0'),bev=.05,jit=.02,sub=2); x+=w
            grass(x0+.1,x1-.1,y-.85,y+1.3,z,900,.17,gap=-.05)
            if r<3:
                for i in (-1,0,1): mound(s*CX+i*DX,y,z)
                for i in (-1,0,1):   # 隊伍色旗幟垂在石階正面，讓兩邊一眼可分
                    bx=s*CX+i*DX; obj('ban',[(bx-.34,y-1.40,z-.12),(bx+.34,y-1.40,z-.12),(bx+.34,y-1.42,z-1.0),(bx,y-1.42,z-1.30),(bx-.34,y-1.42,z-1.0)],[(0,1,2,3,4)],t,smooth=False,solid=.03); ball((bx,y-1.46,z-.62),(.14,.03,.18),go); limb((bx-.42,y-1.42,z-.10),(bx+.42,y-1.42,z-.10),[(0,.05),(1,.05)],go,n=8)
                for k in range(9):
                    fx=R.uniform(x0+.3,x1-.3)
                    if min(abs(fx-(s*CX+i*DX)) for i in (-1,0,1))>.95: flower(fx,y+R.uniform(-.8,.6),z,R.choice(('#ff9ac8','#c8a0ff','#8ad8ff')))
                shroom(s*9.25,y-.75,z,1.1,('#ff6a8a','#4ab8ff')[s>0])
                vine(s*8.3,y-1.44,z-.05,1.1); vine(s*1.35,y-1.44,z-.05,.8); vine(s*5.85,y-1.44,z-.05,.9)
        # 外側的落石與晶簇
        for r in range(4): bush(s*(10.0+.25*(r%2)),r*DY+.35,r*DZ,1.0+.12*(r%2),r)
        crystal(s*11.4,-.3,-.1,.8,n=5,lit=10)
        # 後方：斷柱與拱門
        for x,h,b in ((2.2,1.1,True),(4.6,1.5,False),(7.0,1.0,True),(9.4,1.6,False)): within0(lambda:pillar(s*x,DY*3+.35,h,.30,b),DZ*3)
        for r in range(3): within0(lambda:lamp(s*8.75,r*DY-.70),r*DZ)
    # 中央階梯
    st=mat('step','#66587c',rough=.9,bump=.7,scale=3,col2='#806e92',edge='#a894b0'); n=18
    for i in range(n): f=i/(n-1); block((0,-1.4+f*(DY*3+1.2),-1.3+f*(DZ*3+1.0)-.35),(1.96,.62,.62),st,bev=.04,jit=.02,sub=2)
    block((0,DY*3+.55,DZ*3-.35),(1.9,1.2,1.0),mat('w1','#7c688a'),bev=.06); block((0,DY*3+.4,DZ*3+.10),(1.5,.8,.22),mat('cap','#a894b0'),bev=.06)
    crystal(0,DY*3+.5,DZ*3+.2,.85,n=8,lit=16)
def within0(f,z):
    c=bpy.context.scene.collection.objects; n=len(c); f(); bpy.context.view_layer.update()
    for o in list(c)[n:]: o.matrix_world=Matrix.Translation((0,0,z))@o.matrix_world
if __name__=='__main__': n=sys.argv[1]; render(n,sys.argv[2],SIZE[n],globals()[n],key=2.2)
