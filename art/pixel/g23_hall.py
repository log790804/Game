"""python g23_hall.py <名稱> <out.exr>：偵探對決（game23）的月夜宅邸：wall 牆面、cell 嫌疑人小間、bars 鐵柵、slip 證詞紙、env 密封信、desk 桌面、machine 測謊機、lens 放大鏡、card_* 技能牌（大小兩種）"""
import sys; from env import *; import env
SIZE=dict(wall=(1040,470,0,0),cell=(76,114,0,0),bars=(70,106,0,0),slip=(136,42,0,0),letter=(136,42,0,0),desk=(452,86,0,0),machine=(150,110,0,0),lens=(72,96,0,0),**{f'card_{k}{t}':(*z,0,0) for k in('first','dare','check') for t,z in(('',(34,44)),('_big',(102,132)))})
wd=lambda k=0:mat(f'wd{k}',['#5a3a5e','#472c50','#6e4660','#38244a'][k],rough=.55,bump=.5,scale=5,col2=['#46304e','#382342','#583a52','#2c1c3c'][k],edge='#a87a88')
go=lambda:mat('gold','#f0a838',metal=.75,rough=.35)
def B(x,y,z,w,d,h,m,bev=.03,jit=.004,sub=1): o=block((x,y,z),(w,d,h),m,bev=bev,jit=jit,sub=sub); o.rotation_euler=(0,0,0); return o
def torch(x,z,y=-.5):
    g=go(); limb((x,y+.3,z-.35),(x,y,z-.1),[(0,.05),(1,.07)],g); lathe([(.05,-.1),(.2,.0),(.22,.08)],g,Matrix.Translation((x,y,z))); ball((x,y,z+.25),(.15,.15,.26),emi('fl','#ffc25a',4)); ball((x,y-.05,z+.2),(.08,.12,.15),emi('fl2','#fff3c0',5)); light('POINT',(x,y-.6,z+.3),'#ff9440',90,.2)
def window(x,z,w,h):
    n=24; sky=bpy.data.materials.new('sk'); sky.use_nodes=True; nt=sky.node_tree; N=nt.nodes; L=nt.links; N.clear(); g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],s.inputs[0]); r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=z-h/2; r.inputs[2].default_value=z+h/2; L.new(s.outputs[2],r.inputs[0]); c=N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color=hexc('#7a4a9a'); c.color_ramp.elements[1].color=hexc('#1a1c58'); L.new(r.outputs[0],c.inputs[0]); e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); o=N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0],o.inputs[0])
    top=[(x+math.cos(a)*w/2,.55,z+h/2-w/2+math.sin(a)*w/2) for a in np.linspace(0,math.pi,n)]; obj('win',[(x-w/2,.55,z-h/2),(x+w/2,.55,z-h/2)]+top,[tuple(range(n+2))],sky,smooth=False)
    if x>0: ball((x-.5,.52,z+h/2-1.35),(.52,.02,.52),emi('moon','#fff0d8',1.5))
    f=wd(3); tube([V((x-w/2,.3,z-h/2)),*[V((p[0],.3,p[2])) for p in top[::-1]],V((x+w/2,.3,z-h/2))],.12,f); B(x,.3,z-h/2,w+.5,.5,.2,f); B(x,.4,z,.09,.12,h,f)
    for q in np.linspace(-.3,.3,3): B(x,.4,z+q*h,w,.12,.08,f)
def curtain(x,z,w,h,s):
    m=mat('cur','#8a2a5a',rough=.8,col2='#6a1c4c',scale=3); sheet(lambda u,v:V((x+s*(u*w*(1-.45*math.sin(min(1,v*1.25)*math.pi)*.9)),.05-.12*math.sin(u*22),z+h/2-v*h)),m,nu=60,nv=20); lathe([(.05,-.05),(.05,.05)],go(),Matrix.Translation((x+s*w*.45,-.1,z-.3)))
def wall():
    B(0,1.3,0,30,.1,14,mat('wpb','#2e2560',rough=.9))
    for x in np.arange(-13,13.1,1.3): B(x,1.0,0,1.26,.2,11.8,mat('wp','#4a3a7a',rough=.9,bump=.3,scale=7,col2='#3e3068'),bev=.01)
    for x in np.arange(-13,13,1.3):   # 壁紙花紋
        for z in np.arange(-5,6,1.1): k=.16; obj('d',[(x+.65-k,.86,z),(x+.65,.86,z-k*1.6),(x+.65+k,.86,z),(x+.65,.86,z+k*1.6)],[(0,1,2,3)],mat('wpd','#6a56a8',rough=.8),smooth=False,solid=.03)
    for s in(-1,1): window(s*9.2,1.2,3.0,6.4); curtain(s*11.2,1.4,1.5,7.6,-s); curtain(s*7.2,1.4,1.5,7.6,s); torch(s*6.25,3.3)
    # 中央的陳列櫃：放 12 個小間
    B(0,.55,.4,12.4,.5,7.2,wd(1),bev=.06); B(0,.2,4.0,12.9,.8,.36,wd(2),bev=.06); B(0,.1,4.3,13.3,.9,.2,wd(0),bev=.06); 
    for s in(-1,1): B(s*6.2,.1,.4,.44,.7,7.2,wd(2),bev=.08); [lathe([(.26,-.12),(.3,0),(.26,.12)],go(),Matrix.Translation((s*6.2,-.2,z)),sy=.6) for z in(3.6,.45,-2.7)]
    obj('cr',[(-1.2,-.4,4.4),(1.2,-.4,4.4),(.7,-.4,4.95),(0,-.4,5.35),(-.7,-.4,4.95)],[(0,1,2,3,4)],wd(2),smooth=False,solid=.3,bevel=.05); ball((0,-.62,4.8),(.2,.1,.2),emi('gem','#7fe0ff',2.4))
    B(0,-.5,-5.2,27,1.6,1.3,wd(1),bev=.06); B(0,-.8,-4.5,27,1.9,.16,wd(2),bev=.04)
    for x in np.arange(-13,13.5,1.7): B(x,-1.34,-5.25,1.3,.1,.8,wd(0),bev=.04)
    light('AREA',(0,-5,7),'#ffd9a0',420,4,target=(0,0,0))
    for s in(-1,1): light('POINT',(s*9,-1,2.5),'#8fa8ff',120,1)
def cell():
    B(0,.4,0,1.84,.1,2.8,mat('in','#f0cfae',rough=.9,emit='#e8b89a',es=.38),bev=.01)
    for i,z in enumerate(np.arange(-.9,1.35,.28)): B(-.0,.33,z,1.7,.02,.035,mat('ln'+str(i%2),'#b07a80' if i%2 else '#96606e'),bev=.005,jit=0)
    f=wd(2); [B(s*.88,.0,0,.13,.7,2.84,f,bev=.03) for s in(-1,1)]; [B(0,.0,s*1.37,1.88,.7,.13,f,bev=.03) for s in(-1,1)]; [ball((s*.88,-.36,t*1.36),(.09,.06,.09),go()) for s in(-1,1) for t in(-1,1)]
    light('POINT',(0,-.3,1.1),'#ffd9a0',9,.2)
def bars():
    m=mat('ir','#8d93b8',metal=.7,rough=.35); d=mat('ir2','#5a5f88',metal=.7,rough=.4)
    for x in np.linspace(-.7,.7,6): limb((x,0,-1.28),(x,0,1.28),[(0,.055),(1,.055)],m)
    for z in(-1.2,0,1.2): B(0,-.05,z,1.68,.1,.13,d,bev=.02,jit=0)
    B(0,-.14,0,.34,.14,.4,go(),bev=.04,jit=0); ball((0,-.24,.04),(.06,.03,.06),mat('k','#2a1430')); B(0,-.23,-.06,.05,.04,.14,mat('k','#2a1430'),bev=.005,jit=0)
def paper(): return mat('pp','#fff0d2',rough=.95,emit='#ffe8c0',es=.3)
def slip():
    B(0,0,0,3.28,.05,.92,paper(),bev=.02,jit=.012,sub=4); B(-1.24,-.04,0,.62,.02,.7,mat('ph','#e2bf92',rough=.95),bev=.01,jit=0); ball((0,-.08,.42),(.075,.05,.075),mat('pin','#f0a838',metal=.6,rough=.3))
def letter():
    p=mat('ev','#eccb98',rough=.95,emit='#e8bc80',es=.25); B(0,0,0,3.28,.06,.92,p,bev=.02,jit=.008,sub=3); e=mat('ev2','#b08a68',rough=.95)
    for s in(-1,1): tube([V((s*1.6,-.05,.42)),V((0,-.05,-.1))],.018,e,res=1); tube([V((s*1.6,-.05,-.42)),V((s*.4,-.05,.02))],.012,e,res=1)
def desk():
    B(0,.1,0,11.1,.3,2.0,wd(1),bev=.08); B(0,-.06,0,10.7,.1,1.72,mat('felt','#2a2458',rough=.95,bump=.2,scale=12,col2='#241e4e'),bev=.04)
    for s in(-1,1): [ball((s*5.42,-.12,t*.88),(.11,.06,.11),go()) for t in(-1,1)]
def machine():
    m=mat('mc','#6a4a5e',rough=.45,bump=.2); g=go(); B(0,0,-.5,3.3,1.2,1.5,m,bev=.12); B(0,-.1,.5,2.9,.9,.7,wd(2),bev=.1); B(0,-.64,-.42,2.9,.1,1.1,mat('mcp','#2c2350',rough=.6),bev=.05,jit=0)
    for s in(-1,1):
        M=Matrix.Translation((s*.76,-.72,-.38))@Matrix.Rotation(math.pi/2,4,'X'); lathe([(.52,-.04),(.56,.02),(.5,.05)],g,M); lathe([(.48,.03),(.48,.05)],emi('dial','#fff0cc',1.0),M)
        for a in np.linspace(-.9,.9,5): tube([V((s*.76+math.sin(a)*.38,-.79,-.38+math.cos(a)*.38)),V((s*.76+math.sin(a)*.46,-.79,-.38+math.cos(a)*.46))],.02,mat('tk','#4a2a40'),res=1)
        ball((s*1.1,-.2,1.0),(.17,.17,.2),emi('lamp'+str(s),'#ff5a5a' if s<0 else '#4aa8ff',2.6)); lathe([(.2,-.1),(.2,.0)],g,Matrix.Translation((s*1.1,-.2,.86)))
    B(0,-.4,.52,1.3,.4,.3,paper(),bev=.02,jit=0); [ball((x,-.72,-1.05),(.06,.04,.06),g) for x in(-1.2,-.4,.4,1.2)]
def lens():
    g=go(); limb((0,0,-1.12),(0,0,-.12),[(0,.13),(.1,.15),(.7,.1),(1,.07)],mat('hd','#7a3a3a',rough=.45,coat=.4)); limb((0,0,-.3),(0,0,-.1),[(0,.13),(1,.1)],g); bpy.ops.mesh.primitive_torus_add(major_radius=.62,minor_radius=.1,major_segments=48,minor_segments=12,location=(0,0,.46),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(g)
def poly(p,y,m,d=.16,bev=.04): return obj('pl',[(x,y,z) for x,z in p],[tuple(range(len(p)))],m,smooth=False,solid=d,bevel=bev)
def card(kind):
    """先照大張（102x132）建模；小張整組縮成三分之一"""
    c,c2=dict(first=('#c8862a','#8a4a1e'),dare=('#c83a4a','#7a1a3a'),check=('#2a8aa8','#1a4a78'))[kind]; g=go()
    B(0,.12,0,2.46,.16,3.2,g,bev=.16,jit=0); B(0,.0,0,2.2,.14,2.94,mat('cb'+kind,c,rough=.6,col2=c2,scale=1.6),bev=.12,jit=0)
    for s in(-1,1): [ball((s*.9,-.1,t*1.26),(.1,.07,.1),g) for t in(-1,1)]
    if kind=='first':   # 搶答鈴與閃電
        bpy.ops.mesh.primitive_torus_add(major_radius=.86,minor_radius=.07,major_segments=48,location=(0,-.08,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(mat('w1','#ffe9b0',emit='#ffd070',es=.4))
        poly([(.22,1.12),(-.62,-.12),(-.08,-.12),(-.3,-1.12),(.64,.24),(.08,.24),(.5,1.12)],-.24,mat('bt','#fff0a0',emit='#ffd84a',es=.9,rough=.4))
    elif kind=='dare':  # 火焰與怒目
        poly([(0,1.2),(-.3,.62),(-.52,.78),(-.86,-.1),(-.7,-.78),(-.3,-1.08),(.3,-1.08),(.7,-.78),(.86,-.05),(.56,.6),(.36,.38)],-.16,mat('f1','#ff9a3a',emit='#ff7a2a',es=.7,rough=.5))
        poly([(0,.42),(-.5,-.2),(-.46,-.7),(-.2,-.94),(.2,-.94),(.46,-.7),(.5,-.2)],-.3,mat('f2','#ffe27a',emit='#ffd04a',es=.8,rough=.5),d=.12)
        k=mat('fk','#4a1026',rough=.5)
        for s in(-1,1): poly([(s*.38,-.08),(s*.06,-.3),(s*.1,-.44),(s*.38,-.36)],-.42,k,d=.08,bev=.01)
        poly([(-.24,-.62),(.24,-.62),(.14,-.76),(-.14,-.76)],-.42,k,d=.08,bev=.01)
    else:               # 放大鏡與打勾
        limb((.34,-.18,-.42),(.78,-.18,-1.08),[(0,.12),(1,.16)],mat('hd','#7a3a3a',rough=.45,coat=.4)); bpy.ops.mesh.primitive_torus_add(major_radius=.62,minor_radius=.12,major_segments=48,location=(-.1,-.2,.24),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(g)
        lathe([(.0,0),(.56,.0)],mat('gl','#cff6ff',emit='#9fe8ff',es=.5,rough=.2),Matrix.Translation((-.1,-.12,.24))@Matrix.Rotation(math.pi/2,4,'X'))
        poly([(-.44,.26),(-.28,.42),(-.14,.24),(.18,.62),(.32,.48),(-.12,-.06)],-.34,mat('ck','#2ab86a',emit='#1a9a50',es=.3),d=.1,bev=.02)
def small(f):
    f(); bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects):
        if o.type=='MESH' and not o.parent: o.matrix_world=Matrix.Scale(1/3,4)@o.matrix_world
for _k in('first','dare','check'): globals()[f'card_{_k}_big']=(lambda k:lambda:card(k))(_k); globals()[f'card_{_k}']=(lambda k:lambda:small(lambda:card(k)))(_k)
if __name__=='__main__':
    n,o=sys.argv[1:3]; env.render(n,o,SIZE[n],globals()[n],key=.75 if n=='wall' else 1.9)
