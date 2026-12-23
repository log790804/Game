"""高樓疊疊樂（game03）站在樓頂的兩位工人與動作表。python g03_worker.py <1|2> <輸出資料夾> [part/of] [動作名稱]
1＝紅隊老師傅：大鬍子、吊帶褲；2＝藍隊女技師：高馬尾、護目鏡。算完用 pack.py 拼圖集。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from brawl_rig import face
from g03_tower import hammer
S=math.sin; C=math.cos; TAU=math.tau
SIZE=.80
COL=[('#ff4238','#a81c34'),('#2f8cff','#1c3f9c')]
def worker(p,i):
    a,b=COL[i]; sh=mat('shirt',a,rough=.75); s2=mat('shirt2',b,rough=.8); pt=mat('pant','#6a5238' if i==0 else '#4a4a78',rough=.85); br=mat('boot','#5a3426' if i==0 else '#38345a',rough=.6); gl=mat('glove','#ffc648',rough=.7); go=mat('gold','#ffc24a',metal=.6,rough=.35); hv=mat('vest','#ffb21e',rough=.7,emit='#ff8a10',es=.12); rf=mat('ref','#f4f4ff',rough=.4,emit='#d8e0ff',es=.35); sk='#e8a27a' if i==0 else '#f4c4a0'
    big=1.12 if i==0 else .86
    body(p,dict(th=pt,plate=pt,shin=pt,trim=pt,boot=br,up=sh,fore=sh,glove=gl,torso=hv,belly=hv,rib=hv,belt=br,tk=big,ak=big*.92,lk=big*.95,sw=.29 if i==0 else .24,hs=1.26,band=gl)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    def chest():
        for s in (-1,1): tube([V((.12*big,s*.15,.27)),V((.285*big,s*.13,.04)),V((.24*big,s*.12,-.26))],.034,rf,res=2)
        lathe([(.268*big,-.03),(.292*big,.02),(.27*big,.07)],rf,T(0,0,-.17),sy=.93); ball((0,0,.27),(.17*big,.17*big,.08),s2)
    within(Mc,chest); lathe([(.262*big,-.03),(.275*big,.02),(.255*big,.06)],br,T(pel.x,0,pel.z+.02),sy=.9); ball(pel+V((.27*big,0,.04)),(.03,.07,.05),go)
    for y in (-.22,.2): block(tuple(pel+V((.03,y*big*1.15,-.04))),(.15,.1,.16),br,bev=.02,jit=0,sub=1)
    def head():
        face(p,sk,'#5a2a14' if i==0 else '#1a6ad8','#5a2c1c' if i==0 else '#c86a2a',.0); hr=mat('hair','#7a3a20' if i==0 else '#ff9a3a',rough=.7)
        if i==0:
            ball((.07,0,-.13),(.165,.17,.13),hr); ball((.17,0,-.09),(.07,.13,.04),mat('hair2','#a85a30',rough=.7))
            for s in (-1,1): ball((.0,s*.15,-.03),(.08,.05,.12),hr)
        else:
            ball((-.05,0,.0),(.2,.19,.2),hr,cut=lambda c:c.x>.35)
            for s in (-1,1): tube([V((.13,s*.14,.1)),V((.13,s*.185,-.03)),V((.08,s*.18,-.16))],lambda q:.045*(1-q)+.01,hr,res=2)
        hm=mat('helm',a,metal=.1,rough=.3,coat=.8); ball((-.015,0,.07),(.25,.235,.24),hm,cut=lambda c:c.z<.05); lathe([(.24,.06),(.31,.055),(.31,.085),(.235,.12)],hm,T(.03,0,0),sy=.86)
        limb((.0,0,.29),(-.01,0,.325),[(0,.1),(1,.05)],s2); tube([V((.23,0,.14)),V((.12,0,.29)),V((-.05,0,.325)),V((-.2,0,.22))],.032,rf,res=2); ball((.235,-.0,.15),(.045,.07,.055),emi('hl','#fff2b0',5))
        if i==1: [ball((.19,s*.075,.115),(.05,.065,.05),mat('gog','#7ae0ff',rough=.15,emit='#3ab8ff',es=.6)) for s in (-1,1)]
    within(Mh,head)
    if i==1:
        b_=Mh@V((-.2,0,.02))
        for k in range(3): ribbon(b_,205-12*k,p['ca']+k*9,.62-.08*k,.07,12+p['cw'],p['cp']+k*.6,mat('hair','#ff9a3a'),nu=5,nv=14,spread=.4,fold=.012)
    if p['ham']: within(p['_Mw']@Ry(90)@Matrix.Scale(.74,4)@T(0,0,.62),lambda:hammer(i))
def pose(who,**k):
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,'ham':1,**k,'who':9}; piv=T(p['px'],0,p['pz']+.1)
    M=T(0,0,p['lift'])@Matrix.Scale(SIZE,4)@Rz(p['yaw'])@piv@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@piv.inverted(); within(M,lambda:worker(p,who-1))
def frames(who):
    out=[]
    def seq(n,*ps): out.extend((n,i,p) for i,p in enumerate(ps))
    st=dict(pz=.86,lean=3,fF=(.24,.1),fB=(-.24,.1),yaw=-34,ca=240,cw=4); s=lambda **k:{**st,**k}; q=lambda i,n:i/n*TAU
    # 大槌扛在肩上、抬頭看吊車
    seq('idle',*[s(pz=.86-.022*S(q(i,6)),head=-10,g=(.24,1.12-.02*S(q(i,6)+.5)),wa=128+2*S(q(i,6)),gap=.02,hB=(-.46,.96),cp=q(i,6),ca=238+7*S(q(i,6))) for i in range(6)])
    # 鐵球飛來：壓低重心、槌子拉到身後
    seq('ready',*[s(pz=.74-.015*S(q(i,4)),lean=14,tw=-22,head=-6,fF=(.40,.1),fB=(-.40,.1),g=(-.02,1.26+.02*S(q(i,4))),wa=140+4*S(q(i,4)),gap=.26,cp=q(i,4),ca=214,cw=8) for i in range(4)])
    wide=dict(fF=(.50,.1),fB=(-.44,.12),tB=24)
    seq('swing',s(pz=.76,lean=4,tw=-14,g=(.12,1.42),wa=104,gap=.24,**wide),s(pz=.72,lean=20,tw=18,g=(.56,1.20),wa=22,gap=.24,ca=180,cw=14,**wide),s(pz=.70,lean=28,tw=28,g=(.54,.96),wa=-24,gap=.24,ca=170,cw=16,cp=1,**wide),s(pz=.76,lean=16,tw=12,g=(.40,1.0),wa=34,gap=.24,ca=200,cw=10,cp=2,**wide))
    seq('hop',s(pz=.62,lean=24,fF=(.26,.1),fB=(-.26,.1),g=(.30,.98),wa=122,gap=.02,hB=(-.34,.70),ca=250),s(pz=.92,lean=-2,head=-8,fF=(.24,.34),fB=(-.12,.22),tF=10,tB=30,g=(.30,1.34),wa=120,gap=.02,hB=(-.74,1.50),ca=286,cw=10,cp=1),s(pz=.94,lean=6,fF=(.30,.40),fB=(-.02,.36),tF=14,tB=34,g=(.30,1.30),wa=124,gap=.02,hB=(-.78,1.40),ca=300,cw=12,cp=2))
    # 連續完美與獲勝：高舉大槌
    seq('cheer',*[s(pz=.88+.05*S(q(i,4)),lean=-6,head=-12,fF=(.24,.1+.0*i),fB=(-.24,.1),g=(.36,1.78+.08*S(q(i,4))),wa=(92,84,92,100)[i],gap=.02,hB=(-.70,1.62+.14*S(q(i,4)+.6)),cp=q(i,4),ca=250+10*S(q(i,4)),cw=9) for i in range(4)])
    # 快倒了：單腳站、手臂亂揮
    seq('wobble',*[s(pz=.84,lean=(-20,-4,18,4)[i],head=(-8,0,10,0)[i],fF=((.34,.30),(.24,.1),(.22,.1),(.24,.1))[i],fB=((-.12,.1),(-.24,.1),(-.34,.34),(-.24,.1))[i],tF=(-24,0,0,0)[i],tB=(0,0,30,0)[i],hF=((.52,1.52),(.56,1.24),(.60,.98),(.56,1.26))[i],hB=((-.82,1.24),(-.86,1.50),(-.76,1.76),(-.86,1.46))[i],ham=0,eye=1.35,ca=(270,240,200,240)[i],cw=12,cp=i*1.5) for i in range(4)])
    seq('hurt',s(pz=.84,lean=-28,head=-26,tw=-16,fF=(.40,.24),tF=-24,fB=(-.20,.1),hF=(.62,1.50),hB=(-.74,1.60),ham=0,eye=.25,ca=310,cw=12),s(pz=.70,lean=-14,head=-6,fF=(.40,.1),fB=(-.30,.1),hF=(.36,1.0),hB=(-.36,.90),ham=0,eye=.4,ca=270,cw=8,cp=1))
    seq('fall',*[s(pz=.94,lean=-10,head=-14,fF=((.42,.40),(.20,.30))[i],fB=((-.10,.26),(-.30,.42))[i],tF=-10,tB=24,hF=((.44,1.80),(.60,1.56))[i],hB=((-.80,1.66),(-.66,1.90))[i],ham=0,eye=1.4,ca=95,cw=16,cp=i*2) for i in range(2)])
    # 拔河：抓緊往下拉
    seq('pull',*[s(pz=(.70,.60)[i],lean=(-18,-30)[i],head=-10,fF=(.44,.1),fB=(-.30,.1),hF=(.40,(1.66,1.40)[i]),hB=(.34,(1.52,1.26)[i]),ham=0,eye=.4,ca=(226,250)[i],cw=8,cp=i*2) for i in range(2)])
    seq('sad',*[s(pz=.74-.012*S(q(i,4)),lean=26,head=26,fF=(.26,.1),fB=(-.20,.1),g=(.44,.72),wa=-58,gap=.02,hB=(.08,.72),eye=.3,ca=258,cp=q(i,4)) for i in range(4)])
    return out
if __name__=='__main__':
    import render_sprites as rs
    who=int(sys.argv[1]); out=sys.argv[2]; os.makedirs(out,exist_ok=True); part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    rs.setup(int(os.environ.get('TH','1'))); L=[f for f in frames(who) if not flt or f[0] in flt or f'{f[0]}_{f[1]}' in flt]
    for i,(n,k,ps) in enumerate(L):
        if i%of!=part: continue
        pose(who,**ps); bpy.context.scene.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
