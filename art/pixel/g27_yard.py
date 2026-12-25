"""python g27_yard.py <名稱> <out.exr>：成語接龍炸彈（game27）的元宵夜書院：yard 庭院與戲台、scroll 卷軸、tile 木牌、bomb 圓炸彈。用 pack_env.py 打包"""
import sys; from env import *; import env
SIZE=dict(yard=(1040,470,0,0),scroll=(440,132,0,0),tile=(148,48,0,0),bomb=(60,68,0,0))
go=lambda:mat('gold','#f0a838',metal=.8,rough=.32)
red=lambda:mat('red','#c23a44',rough=.4,bump=.2,scale=4,col2='#9a2a3c',edge='#ff8a7a')
wd=lambda k=0:mat(f'wd{k}',['#6a3a34','#472636','#8a5440'][k],rough=.5,bump=.35,scale=5,col2=['#54302f','#38203a','#74443a'][k],edge='#c89a7a')
def B(x,y,z,w,d,h,m,bev=.04,jit=.003,sub=1): o=block((x,y,z),(w,d,h),m,bev=bev,jit=jit,sub=sub); o.rotation_euler=(0,0,0); return o
def disc3(x,y,z,r,m,d=.1): lathe([(0,-d),(r,-d),(r,d),(0,d)],m,Matrix.Translation((x,y,z))@Matrix.Rotation(math.pi/2,4,'X'),n=56)
def lampion(x,y,z,s,e=2.2):
    g=go(); shade=mat('sh','#ff5a3a',rough=.6,emit='#ff5a2a',es=e)
    lathe([(.16,-.62),(.44,-.46),(.62,-.18),(.64,.08),(.5,.4),(.18,.6)],shade,Matrix.Translation((x,y,z))@Matrix.Scale(s,4),n=28)
    for a in(-1.0,-.5,0,.5,1.0): tube([V((x+math.sin(a)*q*s*1.02,y-math.cos(a)*q*s*1.02,z+h*s)) for q,h in((.44,-.46),(.62,-.18),(.64,.08),(.5,.4),(.2,.58))],.022*s,mat('rib','#a82a34',rough=.6),res=3)
    for k in(-.62,.6): lathe([(.2,k-.05),(.24,k),(.2,k+.06)],g,Matrix.Translation((x,y,z))@Matrix.Scale(s,4),n=20)
    for i in range(3): limb((x+(i-1)*.07*s,y-.05,z-.66*s),(x+(i-1)*.1*s,y-.05,z-1.0*s),[(0,.03*s),(1,.02*s)],go())
def roof(x0,x1,z,y,n):
    tile_=mat('rf','#4a4a86',rough=.5,col2='#36366c',bump=.2,scale=3,edge='#9a9ae0'); w=(x1-x0)/n
    for i in range(n):
        x=x0+w*(i+.5); limb((x,y-.9,z),(x,y+.6,z+1.1),[(0,w*.46),(1,w*.4)],tile_); disc3(x,y-1.0,z,w*.42,mat('rt','#6a6ab0',rough=.4,edge='#b0b0f0'),.05)
    B((x0+x1)/2,y+.6,z+1.2,x1-x0+.3,.3,.32,tile_)
def ring(x,y,z,r,w,m): tube([V((x+math.sin(a)*r,y,z+math.cos(a)*r)) for a in np.linspace(0,math.tau,61)],w,m,res=1)
def yard():
    sky=mat('sk','#231d58',rough=.95,col2='#191544',scale=1.5); wall=mat('wa','#584a92',rough=.85,col2='#483c80',scale=3,bump=.25); trim=mat('tr','#33296a',rough=.7)
    B(0,4,0,28,.2,13,sky,jit=0)
    disc3(5.9,3.7,3.5,1.05,mat('mo','#fff0c0',emit='#ffe6a0',es=1.7),.06)
    r=random.Random(5)
    for i in range(46): ball((r.uniform(-13,13),3.8,r.uniform(.8,5.8)),(.035,.03,.035),emi('st','#cfd4ff',2.2))
    # 遠處屋脊
    for x,w,z in((-9.5,6,.7),(9.8,6.5,.5),(-1.5,5,1.0)): roof(x-w/2,x+w/2,z,3.2,int(w*2)); B(x,3.4,z-1.2,w-.8,.3,2.4,trim)
    # 院牆與中央月洞門
    for s in(-1,1): B(s*8.3,1.6,-2.2,10.4,.4,4.2,wall); roof(s*8.3-5.4,s*8.3+5.4,-.05,1.5,22)
    # 門框（lathe 會把兩端封起來，圓環要用 tube）
    ring(0,1.5,-1.8,3.12,.3,wall); ring(0,1.2,-1.8,2.86,.09,go())
    for s in(-1,1):
        # 花窗
        disc3(s*7.4,1.36,-2.2,1.0,trim,.05); ring(s*7.4,1.3,-2.2,1.02,.08,go())
        for k in(-.5,0,.5): B(s*7.4+k,1.28,-2.2,.07,.06,1.8 if not k else 1.55,wd(2),bev=.01); B(s*7.4,1.27,-2.2+k,1.8 if not k else 1.55,.06,.07,wd(2),bev=.01)
        # 竹叢
        bam=mat('bm','#3f8a6a',rough=.5,col2='#2f6a5a',edge='#8ae0a8'); lf=mat('lf','#4aa070',rough=.6,col2='#2f7a5c')
        for i in range(6):
            x=s*(10.6+i*.42); h=r.uniform(4.2,6.4); limb((x,.6,-4.6),(x+s*.3,.6,-4.6+h),[(0,.09),(1,.06)],bam)
            for k in range(9): a=r.uniform(-.9,.9); z=-4.6+h*r.uniform(.35,1.02); obj('lf',[(x,.45,z),(x+math.sin(a)*.34-.07,.4,z-.2),(x+math.sin(a)*.9,.4,z-.5),(x+math.sin(a)*.34+.09,.4,z-.12)],[(0,1,2,3)],lf)
        # 掛燈籠的紅柱
        B(s*12.4,-.4,0,.5,.5,11,red(),bev=.12); B(s*4.7,.8,-1.8,.34,.34,6.2,red(),bev=.1)
        light('POINT',(s*6.2,-1.2,2.6),'#ff8a4a',190,.8)
    B(0,-.3,5.35,27,.5,.42,red(),bev=.08); B(0,-.42,5.0,27,.3,.16,go(),bev=.04)
    for i in range(7):
        x=(i-3)*3.9
        if i!=3: limb((x,-.5,5),(x,-.5,4.3),[(0,.03),(1,.03)],go()); lampion(x,-.5,3.75,.72,.75)
    # 戲台地板
    fl=wd(2)
    for i in range(24): B((i-11.5)*1.12,-.4,-4.72,1.08,3.6,.24,fl,bev=.03)
    B(0,-2.3,-4.98,27,.24,.2,go(),bev=.05); B(0,-2.2,-5.6,27,.3,1.1,red(),bev=.05)
    for i in range(14): disc3((i-6.5)*1.9,-2.42,-5.5,.26,go(),.05)
    light('AREA',(0,-6,7),'#a8a0ff',420,6,target=(0,1,0)); light('POINT',(0,2.2,-1.6),'#ffb070',14,1)
def scroll():
    pa=mat('pa','#fff0d0',rough=.8,emit='#ffe8c0',es=.32,col2='#f6dfb4',scale=2); B(0,.1,0,9.7,.1,2.5,pa,bev=.03,jit=0)
    for z in(-1.24,1.24): B(0,-.0,z,9.8,.12,.2,mat('bd','#b03048',rough=.6,col2='#8c2440'),bev=.02,jit=0)
    for s in(-1,1):
        limb((s*5.0,-.1,-1.3),(s*5.0,-.1,1.3),[(0,.2),(1,.2)],wd(1))
        for t in(-1,1): ball((s*5.0,-.1,t*1.42),(.24,.24,.16),go())
def tile():
    B(0,.1,0,3.56,.3,1.06,wd(0),bev=.14,jit=0); B(0,-.08,.0,3.3,.16,.84,mat('fc','#ffe6b8',rough=.7,emit='#ffdca0',es=.35,col2='#ffdca4',scale=2),bev=.08,jit=0)
    for s in(-1,1): ball((s*1.62,-.2,0),(.07,.05,.07),go())
def bomb():
    b=mat('bo','#2c2850',rough=.22,coat=.7,edge='#7a78c8'); ball((0,0,-.14),(.62,.62,.62),b); ball((-.24,-.52,.16),(.13,.06,.1),mat('hi','#c8d0ff',emit='#c8d0ff',es=.5))
    lathe([(.2,.0),(.22,.14),(.16,.18)],go(),Matrix.Translation((0,0,.44)),n=24); limb((0,0,.58),(.02,0,.74),[(0,.06),(1,.05)],mat('rp','#e8c890',rough=.8))
    obj('bg',[(-.3,-.62,-.18),(0,-.66,.12),(.3,-.62,-.18),(0,-.62,-.48)],[(0,1,2,3)],mat('bgm','#e8404a',emit='#e8404a',es=.4)); 
if __name__=='__main__':
    n,o=sys.argv[1:3]; env.render(n,o,SIZE[n],globals()[n],key=.75 if n=='yard' else 1.4)
