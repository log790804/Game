"""python g26_stage.py <名稱> <out.exr>：接歌對決（game26）的月光歌廳：hall 布幕與舞台、juke 大點唱機、tile0～3 選字牌、disc 唱片、mic 立架麥克風、ball 鏡球。用 pack_env.py 打包"""
import sys; from env import *; import env
SIZE=dict(hall=(1040,470,0,0),juke=(600,410,0,0),disc=(72,72,0,0),mic=(36,92,0,0),ball=(64,64,0,0),**{f'tile{i}':(96,44,0,0) for i in range(4)})
go=lambda:mat('gold','#f0a838',metal=.8,rough=.32)
wd=lambda k=0:mat(f'wd{k}',['#5c2f56','#43204a','#7a4066'][k],rough=.4,bump=.3,scale=5,col2=['#46244a','#34193e','#5e3056'][k],edge='#b8809a')
def B(x,y,z,w,d,h,m,bev=.04,jit=.003,sub=1): o=block((x,y,z),(w,d,h),m,bev=bev,jit=jit,sub=sub); o.rotation_euler=(0,0,0); return o
def drape(x0,x1,z0,z1,m,y=0,n=9,dep=.28,tie=0):
    # 打摺的絨布；tie 往某一側收束
    def f(u,v):
        k=math.sin(min(1,v*1.3)*math.pi)*.55*abs(tie); x=x0+(x1-x0)*u
        if tie>0: x=x1-(x1-x)*(1-k)
        if tie<0: x=x0+(x-x0)*(1-k)
        return V((x,y-dep*math.sin(u*n*math.tau)*(.6+.4*v),z1+(z0-z1)*v))
    sheet(f,m,nu=n*12,nv=26)
def hall():
    back=mat('bk','#3a2466',rough=.85,col2='#2c1b54',scale=2); red=mat('rd','#a02a5c',rough=.7,col2='#7c1f4c',scale=2,sss=.05); g=go()
    drape(-13.2,13.2,-5.8,6,back,y=2.2,n=26,dep=.3)
    for s in(-1,1): drape(s*13.2 if s<0 else 8.6,-8.6 if s<0 else 13.2,-4.9,6,red,y=.4,n=5,dep=.34,tie=-s); lathe([(.12,-.22),(.2,0),(.12,.22)],g,Matrix.Translation((s*12.2,-.2,.2)),sx=3)
    # 上緣的垂幕
    for i in range(9):
        x=(i-4)*2.9
        sheet(lambda u,v,x=x:V((x+(u-.5)*3.1,-.3-.12*math.sin(u*28),5.7-v*(.7+1.0*math.sin(u*math.pi)))),red,nu=50,nv=14)
        ball((x+1.45,-.62,5.0),(.16,.12,.2),g); tube([V((x+(u-.5)*3.1,-.5,5.7-(.7+1.0*math.sin(u*math.pi)))) for u in np.linspace(0,1,14)],.05,g,res=1)
    B(0,-.5,5.75,27,.5,.3,g)
    # 舞台地板與腳燈
    fl=mat('fl','#6a3f72',rough=.25,bump=.15,scale=4,col2='#583464',edge='#b88ab8')
    for i in range(24): B((i-11.5)*1.12,-.4,-4.72,1.08,3.6,.24,fl,bev=.03)
    B(0,-2.3,-5.0,27,.24,.2,g,bev=.05); B(0,-2.2,-5.6,27,.3,1.1,wd(1),bev=.05)
    for i in range(17):
        x=(i-8)*1.55; lathe([(.3,0),(.34,.12),(.24,.2)],g,Matrix.Translation((x,-2.35,-4.95)),n=20); ball((x,-2.42,-4.8),(.2,.16,.16),emi('ft'+str(i%2),'#ffd98a' if i%2 else '#ff8ad0',3))
    for s in(-1,1): light('SPOT',(s*5,-9,8),'#ffd0f0',1500,.4,target=(s*7.4,0,-4),spot=.5)
    light('AREA',(0,-6,7),'#b890ff',420,6,target=(0,1,0)); light('POINT',(0,-2,-4),'#ff80c8',160,1)
def arch(w,h,r,z0,y,rad,m):
    # 圓頂拱形的霓虹管：左下往上、繞過頂端、再到右下
    pts=[V((-w,y,z0))]+[V((-w+r-math.cos(a)*r,y,h-r+math.sin(a)*r)) for a in np.linspace(0,math.pi/2,10)]+[V((w-r+math.sin(a)*r,y,h-r+math.cos(a)*r)) for a in np.linspace(0,math.pi/2,10)]+[V((w,y,z0))]
    p=[]
    for a,b in zip(pts,pts[1:]):
        n=max(1,int((b-a).length/.25)); p+=[a+(b-a)*(i/n) for i in range(n)]
    tube(p+[pts[-1]],rad,m,res=5)
def juke():
    g=go(); body=wd(0); dark=mat('dk','#1c1238',rough=.6)
    # 機身：上半寬、圓肩；中央是歌詞螢幕的位置（畫面另外畫字）
    def slab(w,h,r,z0,y,d,m,bev=.06):
        c=[(-w,z0)]+[(-w+r-math.cos(a)*r,h-r+math.sin(a)*r) for a in np.linspace(0,math.pi/2,12)]+[(w-r+math.sin(a)*r,h-r+math.cos(a)*r) for a in np.linspace(0,math.pi/2,12)]+[(w,z0)]
        obj('sl',[(x,y,z) for x,z in c],[tuple(range(len(c)))],m,smooth=False,solid=d,bevel=bev)
    slab(6.9,4.9,2.2,-4.9,.5,1.0,body); slab(6.55,4.55,2.0,-4.9,.0,.3,wd(1))
    arch(6.72,4.72,2.1,-4.7,-.2,.13,emi('n1','#ff5ac0',2.6)); arch(6.4,4.4,1.9,-4.7,-.26,.1,emi('n2','#ffc24a',2.6)); arch(6.12,4.12,1.75,-4.7,-.3,.09,emi('n3','#4fd8ff',2.6))
    # 頂端的扇形飾板
    for i in range(7):
        a=(i-3)*.26; limb((math.sin(a)*.3,-.35,3.98),(math.sin(a)*1.15,-.35,4.0+math.cos(a)*.92),[(0,.07),(.6,.12),(1,.05)],g)
    ball((0,-.5,4.12),(.24,.14,.24),emi('gem','#ff7ad8',2.4))
    # 螢幕：金框與深色玻璃
    B(0,-.3,1.9,11.3,.4,3.7,g,bev=.16); B(0,-.5,1.9,10.9,.24,3.34,wd(1),bev=.12); B(0,-.62,1.9,10.6,.1,3.06,dark,bev=.1,jit=0)
    for s in(-1,1):
        for t in(-1,1): ball((s*5.42,-.62,1.9+t*1.62),(.13,.08,.13),g)
    # 下半：格柵與唱片艙
    B(0,-.2,-2.55,11.4,.3,4.5,dark,bev=.1)
    for i in range(23):
        x=(i-11)*.5
        if abs(x)>1.3: limb((x,-.42,-4.7),(x,-.42,-.45),[(0,.07),(1,.07)],mat('br','#8a5a7a',metal=.6,rough=.4))
    for z in(-.42,-4.72): B(0,-.45,z,11.6,.3,.18,g)
    M=Matrix.Translation((0,-.5,-2.4))@Matrix.Rotation(math.pi/2,4,'X'); lathe([(1.36,-.05),(1.42,.1),(1.24,.16),(1.2,.0)],g,M,n=48); lathe([(0,.02),(1.22,.02)],mat('pit','#120a26',rough=.8),M,n=48)
    light('POINT',(0,-2.5,-2.4),'#ff9ae0',60,.8); light('AREA',(0,-7,4),'#ffd9b0',260,4,target=(0,0,0))
def tile(i):
    c=['#ff5a8a','#ffb52e','#35b6f0','#58c85a'][i]; m=mat(f't{i}',c,rough=.35,coat=.4,emit=c,es=.15); B(0,.1,0,2.26,.3,.98,m,bev=.14,jit=0); B(0,-.1,.02,2.02,.16,.76,mat('face','#fff1da',rough=.7,emit='#ffe9c8',es=.35),bev=.08,jit=0)
def disc():
    M=Matrix.Rotation(math.pi/2,4,'X'); v=mat('vn','#241a44',rough=.22,coat=.6); lathe([(0,.0),(.84,.0),(.86,.03),(.84,.05),(0,.05)],v,M,n=64)
    for r in(.76,.66,.56,.46): lathe([(r,.05),(r+.02,.065),(r-.02,.05)],mat('gr','#5a4a8a',rough=.3),M,n=64)
    lathe([(0,.07),(.34,.07)],mat('lb','#ff5a8a',emit='#ff5a8a',es=.3),M,n=40); obj('w',[(0,-.09,0),(.33,-.09,.0),(.23,-.09,.23),(0,-.09,.33)],[(0,1,2,3)],mat('lb2','#ffe27a',emit='#ffe27a',es=.3)); obj('w',[(0,-.09,0),(-.33,-.09,.0),(-.23,-.09,-.23),(0,-.09,-.33)],[(0,1,2,3)],mat('lb2','#ffe27a')); ball((0,-.1,0),(.06,.03,.06),mat('h','#120a26'))
    for a in(.7,.7+math.pi): obj('sh',[(math.cos(a+d)*r,-.075,math.sin(a+d)*r) for d,r in((-.14,.4),(.14,.4),(.14,.82),(-.14,.82))],[(0,1,2,3)],mat('shi','#8a7ac8',rough=.3))
def mic():
    g=go(); st=mat('st','#a8b0d0',metal=.8,rough=.3); lathe([(.38,0),(.4,.06),(.12,.14),(.05,.2)],g,Matrix.Translation((0,0,-1.1)),n=30); limb((0,0,-1.0),(0,0,.45),[(0,.045),(1,.045)],st); limb((0,0,.36),(0,-.08,.62),[(0,.09),(1,.14)],g); ball((0,-.12,.82),(.24,.22,.27),mat('hd','#d8dcf0',metal=.7,rough=.35)); 
    for z in(.72,.82,.92): B(0,-.3,z,.36,.06,.03,mat('sl','#4a4068'),bev=.005,jit=0)
    B(0,-.22,.82,.05,.24,.46,g,bev=.01,jit=0)
def ball_():
    limb((0,0,.6),(0,0,.8),[(0,.05),(1,.03)],go()); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=16,v_segments=11,radius=.62); me=bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('b',me); bpy.context.scene.collection.objects.link(o)
    for i,c in enumerate(['#8fa0e8','#d8e4ff','#ff9ad8','#7ad8ff']): me.materials.append(mat(f'm{i}',c,metal=.5,rough=.2,emit=c,es=.2))
    r=random.Random(3)
    for p in me.polygons: p.material_index=r.choice((0,0,1,2,3)); p.use_smooth=False
if __name__=='__main__':
    n,o=sys.argv[1:3]; env.render(n,o,SIZE[n],{'hall':hall,'juke':juke,'disc':disc,'mic':mic,'ball':ball_}.get(n) or (lambda:tile(int(n[-1]))),key=.7 if n=='hall' else 1.1 if n=='juke' else 1.7)
