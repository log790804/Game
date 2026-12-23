"""泡泡龍的發射台、砲座與場地石框：python g14_props.py <base|cannon|frame|orb> <out.exr>，再用 pack_env.py 分色"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from env import *
SIZE=dict(base=(100,64,0,.72),cannon=(56,84,0,.12),frame=(248,408,0,5),orb=(64,64,0,0))
def gold(): return mat('gold','#f0a838',metal=.85,rough=.32)
def violet(): return mat('vio','#5a3fa8',rough=.5,bump=.2,scale=8,coat=.3)
def cry(): return mat('cry','#2fb8ff',rough=.08,emit='#1f9dff',es=.7,coat=1)
def base():
    go=gold(); vi=violet(); st=mat('st','#6a6496',rough=.8,bump=.5,scale=5,col2='#8a84b4')
    lathe([(1.18,0),(1.2,.05),(1.18,.17),(1.05,.2)],st,sy=.6,n=48); lathe([(1.02,.2),(1.04,.24),(1.0,.3)],go,sy=.6,n=48); lathe([(.92,.28),(.86,.45),(.62,.62),(.45,.66)],vi,sy=.6,n=48)
    for a in (-.95,-.5,0,.5,.95): ball((S(a)*.86,-math.cos(a)*.52,.42),(.075,.05,.09),cry())
    for s in (-1,1): limb((s*.42,0,.45),(s*.5,0,.95),[(0,.13),(.7,.10),(1,.12)],go,sy=1.2)
S=math.sin
def cannon():
    """中心就是泡泡的位置：圓環托住泡泡，上方是砲口，下方是後座"""
    go=gold(); vi=violet(); ir=mat('iron','#4a4670',metal=.5,rough=.4)
    tube([V((math.cos(a)*.43,.05,S(a)*.43)) for a in [i/16*math.tau for i in range(17)]],.075,go)
    lathe([(.30,.40),(.33,.46),(.30,.52),(.29,.74),(.38,.80),(.46,.96),(.40,1.0),(.30,.94)],vi,n=32); lathe([(.32,.44),(.36,.49),(.32,.54)],go,n=32); lathe([(.43,.86),(.49,.93),(.47,1.0),(.40,1.0)],go,n=32)
    ball((0,-.30,.65),(.07,.05,.09),cry())
    lathe([(.10,-.80),(.22,-.74),(.26,-.56),(.20,-.42)],ir,n=24); lathe([(.24,-.62),(.28,-.57),(.24,-.52)],go,n=24)
    for s in (-1,1): obj('fin',[(s*.40,0,.25),(s*.66,0,.42),(s*.60,0,.05),(s*.70,0,-.22),(s*.42,0,-.2)],[(0,1,2,3,4)],cry(),smooth=False,solid=.09)
def frame():
    st=[mat(f'st{i}',c,rough=.9,bump=.9,scale=4,col2=d,moss='#2f5a44') for i,(c,d) in enumerate((('#454272','#5c5890'),('#524e84','#6a659e'),('#3a3764','#4e4a80')))]; go=mat('gold','#a86a2a',metal=.8,rough=.45); H=(.42,.78,.56,.96,.34,.68)
    for s in (-1,1):
        x=s*2.94; z=-.3; i=0
        while z<9.9:
            j=i+(s>0)*2; h=H[j%6]; block((x+s*(.012*(j%3)),0,z+h/2),(.25,.5,h-.045),st[j%3],bev=.035,jit=.02,sub=3); z+=h; i+=1
            if i%4==2: block((x,-.05,z),(.31,.56,.16),go,bev=.03,jit=0,sub=1); limb((x,-.34,z-.13),(x,-.34,z+.13),[(0,.01),(.5,.085),(1,.01)],cry(),n=6)
    n=9
    for i in range(n): block((-2.8+5.6*(i+.5)/n,0,9.86),(5.6/n-.03,.5,.30),st[i%3],bev=.03,jit=.012,sub=2)
    for x in (-1.4,0,1.4): limb((x,-.3,9.72),(x,-.3,9.98),[(0,.01),(.5,.09),(1,.01)],cry(),n=6)
def orb():
    """搗蛋球：會生氣的炸彈"""
    sk=mat('orb','#ff2f86',rough=.3,coat=.6); dk=mat('od','#5a1048',rough=.5); wh=emi('ow','#fff4e0',1.2); go=gold(); fi=emi('of','#ffd24a',5)
    ball((0,0,0),.56,sk,seg=48); tube([V((math.cos(a)*.565,S(a)*.565,-.02)) for a in [i/24*math.tau for i in range(25)]],.045,go)
    for i in range(6): a=i/6*math.tau+.52; limb((math.cos(a)*.52,0,S(a)*.52),(math.cos(a)*.76,0,S(a)*.76),[(0,.12),(1,.005)],go,n=8)
    for s in (-1,1):
        obj('eye',[(s*.07,-.55,.08),(s*.36,-.52,.26),(s*.36,-.52,.05),(s*.14,-.56,.02)],[(0,1,2,3)],wh,smooth=False,solid=.02); ball((s*.21,-.585,.105),(.045,.02,.06),mat('pp','#1a0820'))
    obj('m',[(-.28,-.54,-.12),(.28,-.54,-.12),(.17,-.56,-.31),(-.17,-.56,-.31)],[(0,1,2,3)],dk,smooth=False,solid=.02)
    for x in (-.17,-.03,.11): obj('t',[(x-.045,-.59,-.11),(x+.09,-.59,-.11),(x+.02,-.59,-.22)],[(0,1,2)],wh,smooth=False)
if __name__=='__main__':
    n,out=sys.argv[1:3]; render(n,out,SIZE[n],dict(base=base,cannon=cannon,frame=frame,orb=orb)[n],key=2.2)
