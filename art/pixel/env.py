"""python env.py <layer> <out.exr>：場景分層。island/gate/platA/platB/bomb/gauntlet/disc 用正交鏡頭（40 px/m），sky/mid 用透視鏡頭。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import numpy as np
PPM=40; D=math.radians
# 名稱: (寬, 高, 世界中心 x, 世界中心 z)
SIZE=dict(island=(720,300,0,-2.2),gate=(640,440,0,3.1),platA=(190,110,0,-.55),platB=(206,120,0,-.6),bomb=(56,56,0,0),gauntlet=(56,56,0,0),disc=(120,48,0,-.2),sky=(1000,620,0,0),mid=(1200,620,0,0))
def stone(): return mat('stone','#3f4c5e',rough=.8,bump=.9,scale=3.2,col2='#66747e',moss='#4a8238',edge='#b5c0c8')
def stone2(): return mat('stone2','#2b3048',rough=.9,bump=.9,scale=2.2,col2='#474d6a',moss='#2f5a44')
def rockm(): return mat('rock','#565a8c',rough=.95,bump=1,scale=1.6,col2='#8a80ae',moss='#3f8256')
def grass(x0,x1,y0,y1,z,n,h,gap=-.12):
    gm=[mat(f'grass{i}',c,rough=.6,sss=.1) for i,c in enumerate(['#2f7a44','#4f9f45','#8fc24e','#25644e'])]
    for k in range(4):
        vs=[];fs=[]
        for _ in range(n//4):
            cx=R.uniform(x0,x1); cy=R.uniform(y0,y1)
            if noise.noise(V((cx*1.1,cy*1.3,z*3)))<gap: continue
            for b in range(R.randint(4,8)):
                a=R.random()*6.28; hh=h*R.uniform(.5,1.25); bx=cx+R.uniform(-.09,.09); by=cy+R.uniform(-.09,.09); lx=math.cos(a)*hh*.5; ly=math.sin(a)*hh*.35; w=.017
                i=len(vs); vs+=[(bx-w,by,z-.03),(bx+w,by,z-.03),(bx+lx*.35+w*.8,by+ly*.35,z+hh*.6),(bx+lx*.35-w*.8,by+ly*.35,z+hh*.6),(bx+lx,by+ly,z+hh)]; fs+=[(i,i+1,i+2,i+3),(i+3,i+2,i+4)]
        if vs: obj('grass',vs,fs,gm[k],smooth=False)
def vine(x,y,z,l):
    gm=[mat(f'grass{i}','#4f9f45') for i in range(4)]
    tube([(x,y,z),(x+R.uniform(-.05,.05),y-.05,z-l*.3),(x+R.uniform(-.08,.08),y-.04,z-l*.7),(x+R.uniform(-.1,.1),y,z-l)],.014,gm[3],res=1); vs=[];fs=[]
    for i in range(int(l*11)):
        zz=z-i/11; sx=R.choice((-1,1))*R.uniform(.07,.13); k=len(vs); vs+=[(x,y-.05,zz),(x+sx*.6,y-.09,zz+.03),(x+sx*1.2,y-.07,zz-.07),(x+sx*.5,y-.05,zz-.07)]; fs.append((k,k+1,k+2,k+3))
    obj('leaf',vs,fs,gm[R.randint(0,2)],smooth=False)
def crystal(cx,cyy,cz,k,n=7,up=1,lit=40):
    cy=mat('cry','#2fb8ff',rough=.08,emit='#1f9dff',es=1.3,coat=1)
    for i in range(n):
        a=R.uniform(-.6,.6); h=R.uniform(.5,1.4)*k; d=V((math.sin(a),R.uniform(-.3,.3),up)).normalized(); p=V((cx+a*.5*k,cyy+R.uniform(-.2,.2),cz-.05*up)); M,l=frame(p,p+d*h)
        r=h*.15; lathe([(r*.8,0),(r,h*.7),(.005,h)],cy,M,n=6,smooth=False)
    light('POINT',(cx,cyy-.5,cz+.7*up),'#3fb4ff',lit*k,.3)
def lantern(x,y,z):
    ir=mat('iron','#5b5870',metal=.6,rough=.45)
    lathe([(.22,0),(.22,.08),(.075,.13),(.06,1.25),(.1,1.3),(.27,1.42),(.3,1.57),(.24,1.57)],ir,Matrix.Translation((x,y,z))); light('POINT',(x,y-.35,z+1.9),'#ff9440',70,.16)
def pillar(x,y,h,r=.42,broken=False):
    st2=stone2(); block((x,y,.16),(r*3,r*3,.34),st2,bev=.05); z=.32
    while z<h:
        hh=R.uniform(.7,1.0); prof=[(r*.97,0),(r,.03),(r,hh-.04),(r*.97,hh)]; n=40; vs=[];fs=[]
        for q,(rr,zz) in enumerate(prof):
            for i in range(n):
                a=i/n*math.tau; f=1-.07*(.5+.5*math.cos(a*12)); vs.append((math.cos(a)*rr*f,math.sin(a)*rr*f,zz))
        for j in range(3):
            for i in range(n): fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        fs.append(tuple(3*n+i for i in range(n))); obj('p',vs,fs,st2,M=Matrix.Translation((x+R.uniform(-.03,.03),y,z))@Matrix.Rotation(R.random()*6,4,'Z')); z+=hh
    if broken: rock((x,y,z),(r,r,.3),st2,disp=.4,sub=4,seed=x)
    else: block((x,y,z+.12),(r*2.7,r*2.7,.26),st2)
    return z
def island():
    st=stone(); rk=rockm(); gl=emi('glyph','#35d0ff',2.2)
    for row,(z,h) in enumerate([(-.22,.44),(-.7,.5),(-1.18,.44)]):
        e=7.66-row*.42; x=-e
        while x<e-.05:
            w=min(R.uniform(.8,1.7),e-x); w=w if e-x-w>.5 else e-x
            for y in ([-1.0,.4,1.8] if row==0 else [-.95+row*.1]): block((x+w/2,y+R.uniform(-.05,.05),z+(R.uniform(-.03,.01) if row else 0)),(w-.05,1.36,h-.03),st,bev=.06,jit=.05 if row else .035,sub=4)
            x+=w
    rock((0,.7,-2.6),(6.6,1.9,1.7),rk,disp=.5,freq=1.2,sub=6,seed=2); rock((-3.4,.4,-3.5),(2.5,1.5,1.9),rk,disp=.55,sub=6,seed=5); rock((2.7,.4,-3.9),(2.2,1.4,2.3),rk,disp=.55,sub=6,seed=8); rock((-.4,.4,-4.3),(1.5,1.2,2.2),rk,disp=.55,sub=6,seed=11)
    for i in range(8):
        x=-7+i*2; k=.1; obj('g',[(x-k,-1.76,-.68),(x,-1.76,-.68-k*1.6),(x+k,-1.76,-.68),(x,-1.76,-.68+k*1.6)],[(0,1,2,3)],gl)
    grass(-7.6,7.6,-1.66,-1.35,0,240,.2); grass(-7.6,7.6,1.4,2.4,0,900,.32); 
    for _ in range(26): vine(R.uniform(-7.4,7.4),-1.74,-.05,R.uniform(.3,1.3))
    crystal(-6.9,1.9,0,.8); crystal(6.9,1.9,0,.9); crystal(-3.6,-.9,-3.0,.9,n=5,up=-1,lit=60); crystal(3.0,-.8,-3.6,1,n=5,up=-1,lit=60)
    lantern(-3.0,1.9,0); lantern(3.0,1.9,0)
def platform(w):
    st=stone(); rk=rockm(); x=-w/2
    while x<w/2-.05:
        ww=min(R.uniform(.7,1.2),w/2-x); ww=ww if w/2-x-ww>.4 else w/2-x; block((x+ww/2,.1,-.17),(ww-.04,1.7,.34),st,bev=.05,jit=.035); x+=ww
    rock((0,.2,-.75),(w*.42,.65,.62),rk,disp=.5,sub=5,seed=w); rock((.2,.1,-1.15),(w*.2,.5,.7),rk,disp=.5,sub=5,seed=w+3)
    grass(-w/2,w/2,-.78,-.6,0,50,.17); grass(-w/2,w/2,.4,.9,0,200,.24)
    for _ in range(6): vine(R.uniform(-w*.45,w*.45),-.8,-.05,R.uniform(.25,.8))
    crystal(-w*.12,-.5,-1.0,.5,n=4,up=-1,lit=40)
    gl=emi('glyph','#35d0ff',2.2); k=.07; obj('g',[(-k,-.79,-.18),(0,-.79,-.18-k*1.5),(k,-.79,-.18),(0,-.79,-.18+k*1.5)],[(0,1,2,3)],gl)
def gate():
    st=stone2(); rk=rockm()
    for x in np.arange(-6.6,6.6,1.32): block((x+.66,0,-.22),(1.27,3,.44),st,bev=.06,jit=.05,sub=4)
    rock((0,.3,-1.6),(6.2,1.6,1.4),rk,disp=.5,freq=1.2,sub=6,seed=21)
    for x,h,b in [(-5.9,2.6,1),(-4.1,5.2,0),(4.1,5.2,0),(5.9,3.4,1)]: pillar(x,.3,h,broken=b)
    g=V((0,.6,3.15)); rg=mat('ringstone','#4a4a72',rough=.7,bump=.6,scale=4,col2='#6d6a98',edge='#a8a8d0'); n=26
    for i in range(n):
        a=(i+.5)/n*math.tau
        if i in (3,4): continue
        o=block((0,0,0),(.66,.55,.62),rg,bev=.06,jit=.03); o.matrix_world=Matrix.Translation(g+V((math.cos(a)*3.05,0,math.sin(a)*3.05)))@Matrix.Rotation(-a+math.pi/2,4,'Y'); q=.13
        obj('r',[(-q,-.3,0),(0,-.3,-q*1.5),(q,-.3,0),(0,-.3,q*1.5)],[(0,1,2,3)],emi('rune','#3fd8ff',2.2),M=o.matrix_world)
    bpy.ops.mesh.primitive_torus_add(location=g,rotation=(math.pi/2,0,0),major_radius=2.66,minor_radius=.05,major_segments=120,minor_segments=6); bpy.context.object.data.materials.append(emi('rr','#49e4ff',3)); light('POINT',(0,-1.2,3.1),'#4fe0ff',260,1.2)
    grass(-6.5,6.5,-1.5,1.4,0,700,.34); crystal(-2.6,-.9,0,.6); crystal(3.0,-.9,0,.7)
    for _ in range(18): vine(R.uniform(-6.4,6.4),-1.55,-.05,R.uniform(.4,1.4))
def bomb():
    dk=mat('bombm','#3a3f66',metal=.5,rough=.35); go=mat('gold','#f0a838',metal=.85,rough=.32); ball((0,0,0),.46,dk); tube([V((math.cos(a)*.47,-.0,math.sin(a)*.47)) for a in np.linspace(0,math.tau,24)],.045,go); limb((0,0,.4),(.02,0,.62),[(0,.15),(.6,.15),(1,.1)],go)
    for a in (0,2.094,4.188): M=Matrix.Rotation(a+.52,4,'Y'); obj('t',[M@V((-.12,-.43,.09)),M@V((.12,-.43,.09)),M@V((0,-.43,.26))],[(0,1,2)],emi('hz','#ff4a2a',3),smooth=False)
    ball((0,-.42,0),.07,emi('hz','#ff4a2a',3))
def gauntlet():
    go=mat('gold','#f0a838',metal=.85,rough=.32); rd=mat('red','#e0263a',metal=.25,rough=.4); dk=mat('dark','#4a2a30')
    limb((0,0,-.45),(0,0,.0),[(0,.27),(.3,.24),(.8,.19),(1,.21)],go); limb((0,0,-.3),(0,0,-.2),[(0,.27),(.5,.29),(1,.26)],rd); ball((0,0,.18),(.27,.23,.24),go)
    for i in range(4): limb((-.2+i*.13,-.2,.3),(-.2+i*.13,-.22,.08),[(0,.05),(.2,.085),(.8,.08),(1,.04)],go)
    limb((-.27,-.12,.0),(-.02,-.27,.12),[(0,.07),(.6,.08),(1,.05)],go); ball((0,-.22,-.12),.075,emi('rgem','#ff4a1a',5))
def disc():
    st=stone(); gl=emi('glyph','#35d0ff',3); lathe([(1.05,-.16),(1.2,-.06),(1.2,.0),(1.05,.03),(.2,.03)],st); lathe([(.9,.031),(.9,.05),(.8,.05),(.8,.031)],gl); rock((0,0,-.36),(.7,.5,.4),rockm(),disp=.5,sub=4,seed=4)
def build_far(part):
    # layered misty spires, emissive so haze is fully controlled
    def grad(name,top,bot,z0,z1):
        m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear()
        g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=z0; r.inputs[2].default_value=z1; L.new(s.outputs[2],r.inputs[0])
        c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color=hexc(bot); c.color_ramp.elements[1].color=hexc(top); L.new(r.outputs[0],c.inputs[0])
        nm=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],nm.inputs[0]); mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; mr.inputs[3].default_value=1.45; mr.inputs[4].default_value=.75; L.new(nm.outputs[0],mr.inputs[0])
        e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); L.new(mr.outputs[0],e.inputs[1]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0]); return m
    for d,(y,top,bot,hs,n) in enumerate([(70,'#5a4f9a','#b878b0',1.0,11),(44,'#3a3a80','#7d5aa6',.72,9),(26,'#23265c','#54468c',.42,7)]):
        if (part=='sky')!=(d==0): continue
        m=grad(f'far{d}',top,bot,-8*hs-2,20*hs)
        for i in range(n):
            x=(i/(n-1)*2-1)*y*.62+R.uniform(-2,2); c=abs(i/(n-1)*2-1); h=(3+R.uniform(0,9))*hs*(.25+c*1.1); w=R.uniform(2.0,4.0)*hs
            rock((x,y,-10*hs),(w,w,h+9*hs),m,disp=.4,freq=1.5,sub=5,seed=i+d*20)
            if d<2 and R.random()<.6:
                for k in range(3): 
                    xx=x+R.uniform(-1,1)*w*.4; hh=h*.9+R.uniform(1,4)*hs; lathe([(.5*hs,0),(.42*hs,hh*.35),(.62*hs,hh*.36),(.6*hs,hh*.42),(.02,hh*.62)],m,Matrix.Translation((xx,y-w*.5,-2*hs+h*.3)),n=8,smooth=False)
    if part!='sky': return
    # moon
    mo=bpy.data.materials.new('moon'); mo.use_nodes=True; nt=mo.node_tree; N=nt.nodes; L=nt.links; N.clear(); t=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=7; L.new(t.outputs['Object'],n.inputs[0]); c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].position=.4; c.color_ramp.elements[0].color=hexc('#e5b9d8'); c.color_ramp.elements[1].position=.62; c.color_ramp.elements[1].color=hexc('#fff3e0'); L.new(n.outputs[0],c.inputs[0]); e=N.new('ShaderNodeEmission'); e.inputs[1].default_value=1.25; L.new(c.outputs[0],e.inputs[0]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0])
    ball((26,95,24),9.0,mo,seg=64)
    # sky
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; N=nt.nodes; L=nt.links; bg=N['Background']
    t=N.new('ShaderNodeTexCoord'); s=N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['Generated'],s.inputs[0]); nn=N.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value=3.2; nn.inputs['Detail'].default_value=9; nn.inputs['Distortion'].default_value=.7
    mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,3.4); L.new(t.outputs['Generated'],mp.inputs[0]); L.new(mp.outputs[0],nn.inputs[0])
    a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; L.new(nn.outputs[0],a.inputs[0]); a.inputs[1].default_value=.42; L.new(s.outputs[2],a.inputs[2])
    c=N.new('ShaderNodeValToRGB'); E=c.color_ramp.elements; E[0].position=.08; E[0].color=hexc('#e58aa8'); E[1].position=.75; E[1].color=hexc('#0d1038')
    for p,h in [(.2,'#b566a8'),(.32,'#6a469c'),(.5,'#2c2a70')]: x=E.new(p); x.color=hexc(h)
    L.new(a.outputs[0],c.inputs[0]); L.new(c.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.75

def render(n,out,size,build,far=False,opaque=False,key=1.5):
    """算一層圖。其他遊戲可匯入使用：size=(寬,高,中心x,中心z)，build() 建模"""
    W,H,cx,cz=size; reset(); sc=bpy.context.scene
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
    if far:
        o.location=(0,-12.4,3.4); o.rotation_euler=(V((0,0,3.4))-V(o.location)).to_track_quat('-Z','Y').to_euler(); c.lens=36 if n=='sky' else 34; build()
    else:
        sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(.24,.20,.52,1); b.inputs[1].default_value=.8
        light('SUN',(-6,14,10),'#ff9fd0',2.2,.05,target=(0,0,0)); light('SUN',(3,-8,8),'#cfd4ff',key,.2,target=(0,0,0)); light('SUN',(9,6,7),'#6fc8ff',1.0,.1,target=(0,0,0))
        c.type='ORTHO'; c.ortho_scale=max(W,H)/PPM; e=D(9); o.location=(cx,-30*math.cos(e),cz*math.cos(e)**0+30*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0)
        build()
    r=sc.render; r.engine='CYCLES'; r.resolution_x=W; r.resolution_y=H; r.film_transparent=not opaque; r.filter_size=.6; r.threads_mode='FIXED'; r.threads=int(os.environ.get('TH','4'))
    cy=sc.cycles; cy.samples=48; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=4; cy.diffuse_bounces=2; cy.sample_clamp_indirect=4; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.04
    sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True
    try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
    except Exception: pass
    r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.filepath=out; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    n,out=sys.argv[1],sys.argv[2]; far=n in('sky','mid')
    render(n,out,SIZE[n],(lambda:build_far(n)) if far else dict(island=island,gate=gate,platA=lambda:platform(3.56),platB=lambda:platform(3.86),bomb=bomb,gauntlet=gauntlet,disc=disc)[n],far,n=='sky',.7 if n=='gate' else 1.5)
