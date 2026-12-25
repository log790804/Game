"""python g25_land.py <out dir> [part/of]：合成召喚大戰（game25）的塔（兩隊各三種毀損）、地面、遠林與合成祭壇。再用 pack_env.py 打包。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from env import *
sin,cos,TAU=math.sin,math.cos,math.tau
SIZE={**{f'tower{t}{b}':(150,176,0,2.05) for t in (1,2) for b in (0,1,2)},'ground':(1000,64,0,-.35),'mid':(1000,150,0,1.7),'altar':(292,186,0,0)}
def tower(team,hurt):
    st=mat('st','#6a6a92',rough=.85,bump=.8,scale=4,col2='#8c8cb0',moss='#4a9a5a'); dk=mat('dk','#3a3560',rough=.9,bump=.7,scale=3); wd=mat('wd','#7a4a2c',rough=.8,bump=.6); go=mat('go','#ffc84a',metal=.7,rough=.3)
    tc=['#e8323c','#2f7df0'][team-1]; tl=['#ff8a4a','#6fdcff'][team-1]; cl=mat('cl',tc,rough=.6,sss=.1); gl=emi('gl',tl,[2.4,1.6,1.0][hurt]); R.seed(team*0+5)
    rows=7
    for z in range(rows):   # 一圈圈石磚
        r=1.12-.05*z+(.0 if z else .16); n=12
        for i in range(n):
            a=(i+.5*(z%2))/n*TAU
            if hurt and z>1 and sin(a)<.1 and R.random()<.16*hurt: continue
            o=block((0,0,0),(r*TAU/n*.97,.42,.40),st if (i+z)%5 else dk,bev=.05,jit=.03); o.matrix_world=Matrix.Translation((cos(a)*r,sin(a)*r,.2+z*.41))@Matrix.Rotation(a+math.pi/2,4,'Z')
    lathe([(.95,0),(.8,2.8)],dk); T=rows*.41
    for i in range(10):
        a=i/10*TAU+.2
        if hurt>0 and i in ((7,) if hurt==1 else (6,7,9,1)): continue
        o=block((0,0,0),(.46,.36,.46),st,bev=.05,jit=.03); o.matrix_world=Matrix.Translation((cos(a)*1.02,sin(a)*1.02,T+.2))@Matrix.Rotation(a+math.pi/2,4,'Z')
    lathe([(1.12,0),(1.16,.06),(1.1,.12)],go if hurt<2 else dk,Matrix.Translation((0,0,T-.08)))
    # 門與發光的窗
    block((0,-1.22,.62),(.66,.22,1.1),wd,bev=.08); [block((x,-1.3,.6),(.12,.24,1.2),dk,bev=.03) for x in (-.4,.4)]; block((0,-1.3,1.26),(.94,.24,.16),dk,bev=.03); ball((.18,-1.36,.6),.05,go)
    for x in (-.62,.62): block((x,-.94,1.85),(.22,.16,.42),gl if hurt<2 or x<0 else dk,bev=.05)
    # 隊旗
    sheet(lambda u,v:V(((u-.5)*.62,-1.1-.06*sin(u*6),2.62-v*(.98-.22*abs(u-.5)*2*0+.22*(1-abs(u-.5)*2)))),cl,nu=12,nv=12,solid=.03); ball((0,-1.17,2.18),(.14,.04,.14),go)
    # 塔頂的巢與召喚蛋
    for i in range(16): a=i/16*TAU; tube([(cos(a)*.7,sin(a)*.7,T+.16),(cos(a+.5)*.78,sin(a+.5)*.78,T+.36),(cos(a+1)*.66,sin(a+1)*.66,T+.26)],.06,wd,res=1)
    eg=mat('eg','#fff2dc',rough=.35,coat=.6); ball((0,0,T+.78),(.5,.5,.66),eg,rot=(0,.25 if hurt==2 else 0,0))
    for i in range(7): a=i*2.4; z=.45*cos(i*1.3); q=math.sqrt(max(0,1-(z/.66)**2))*.5; ball((cos(a)*q,-abs(sin(a))*q,T+.78+z),(.14,.1,.14),cl,seg=14)
    if hurt:
        for x,s in ((-.5,1),(.55,-1),(.1,1))[:hurt+1]: tube([(x,-1.18,2.4),(x+.12*s,-1.24,2.0),(x-.06*s,-1.28,1.7),(x+.14*s,-1.3,1.25)],.028,mat('ck','#140c28',rough=1),res=1)
        tube([(-.1,-.47,T+1.2),(.05,-.52,T+.98),(-.08,-.54,T+.8),(.1,-.52,T+.6)],.024,gl,res=1); 
        for i in range(3*hurt): rock((R.uniform(-1.4,1.4),-1.5,.1),(.2,.18,.16),st,disp=.3,sub=3,seed=i)
    light('POINT',(0,-1.9,T+.9),tl,50,.4)
def ground():
    st=mat('gs','#4a4470',rough=.9,bump=.9,scale=2.6,col2='#665c8c',moss='#3f8a52'); x=-13
    while x<13: w=R.uniform(.7,1.5); block((x+w/2,.2,-.4),(w-.04,3.4,.8),st,bev=.06,jit=.05); block((x+w/2+.3,.1,-1.1),(w-.05,3.0,.6),st,bev=.06,jit=.05); x+=w
    grass(-12.6,12.6,-1.5,-1.25,0,260,.16); grass(-12.6,12.6,1.0,1.9,0,900,.24)
def mid():
    tr=mat('tr','#3a2c5c',rough=.9); L=[mat(f'lv{i}',c,rough=.9,bump=.6,scale=5) for i,c in enumerate(('#3a4a7c','#4a5c92','#3f3f78'))]
    for i in range(30):
        x=-12.6+i*.88+R.uniform(-.3,.3); y=R.uniform(0,4); h=R.uniform(1.0,2.7)*(.65+.35*abs(x)/12); limb((x,y,-.3),(x+R.uniform(-.1,.1),y,h),[(0,.16),(1,.1)],tr)
        for k in range(4): lathe([(.02,.9),(.42-.07*k,.12),(.62-.1*k,0),(.3,.05)],L[(i+k)%3],Matrix.Translation((x,y,h*.45+k*.42)),n=9,smooth=False)
    for i in range(9): x=-12+i*3+R.uniform(-1,1); rock((x,5,-.2),(1.8,1,R.uniform(.8,1.7)),L[2],disp=.4,sub=4,seed=i)
def altar():
    st=mat('as','#3a3264',rough=.8,bump=.7,scale=3,col2='#4c4280'); fr=mat('af','#7a68b8',rough=.6,bump=.4,scale=6,edge='#b0a0e8'); ho=mat('ah','#4a3c86',rough=.9,bump=.3); go=mat('go','#e8b04a',metal=.7,rough=.35)
    block((0,.5,0),(7.1,.6,4.45),st,bev=.12,jit=.03,sub=5); CW,CH=1.35,1.3
    for q in range(5):
        for r_ in range(3):
            x,z=(q-2)*CW,(1-r_)*CH; block((x,.16,z),(1.18,.1,1.14),ho,bev=.03,jit=.0)
    for q in range(6): block(((q-2.5)*CW,.1,0),(.13,.3,3.95),fr,bev=.03,jit=.012)
    for r_ in range(4): block((0,.1,(1.5-r_)*CH),(6.85,.3,.13),fr,bev=.03,jit=.012)
    for x in (-3.38,3.38):
        for z in (-1.98,1.98): ball((x,-.1,z),(.17,.14,.17),go)
if __name__=='__main__':
    out=sys.argv[1]; part,of=[int(x) for x in (sys.argv[2] if len(sys.argv)>2 else '0/1').split('/')]; os.makedirs(out,exist_ok=True)
    for i,(n,s) in enumerate(SIZE.items()):
        if i%of==part: MATS.clear(); R.seed(4); render(n if n!='mid' else 'woods',f'{out}/{"woods" if n=="mid" else n}.exr',s,(lambda n=n:tower(int(n[5]),int(n[6]))) if n.startswith('tower') else dict(ground=ground,mid=mid,altar=altar)[n],key=1.0 if n in('mid','altar') else 1.6)
