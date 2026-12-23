import bpy, bmesh, math, random
from mathutils import Vector as V, Matrix, Quaternion, noise
R=random.Random(4)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def hexc(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
MATS={}
def mat(name,col='#888888',metal=0,rough=.6,emit=None,es=0,bump=0,scale=6,col2=None,moss=None,alpha=1,sss=0,coat=0,edge=None):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True
    nt=m.node_tree; N=nt.nodes; L=nt.links; b=N['Principled BSDF']
    b.inputs['Base Color'].default_value=hexc(col); b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    b.inputs['Alpha'].default_value=alpha; b.inputs['Coat Weight'].default_value=coat; b.inputs['Subsurface Weight'].default_value=sss
    if emit: b.inputs['Emission Color'].default_value=hexc(emit); b.inputs['Emission Strength'].default_value=es
    out=None
    if bump or col2 or moss or edge:
        tc=N.new('ShaderNodeNewGeometry')
        n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=8; n.inputs['Roughness'].default_value=.62; L.new(tc.outputs['Position'],n.inputs['Vector'])
        fac=n.outputs[0]
        if bump:
            bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.08; L.new(fac,bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
        def mix(a,bc,f):
            x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(f,x.inputs[0])
            if isinstance(a,tuple): x.inputs[6].default_value=a
            else: L.new(a,x.inputs[6])
            x.inputs[7].default_value=bc; return x.outputs[2]
        def ramp(f,a,c):
            r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=a; r.inputs[2].default_value=c; L.new(f,r.inputs[0]); return r.outputs[0]
        out=hexc(col)
        if col2: out=mix(out,hexc(col2),ramp(fac,.35,.65))
        if edge:
            out=mix(out,hexc(edge),ramp(tc.outputs['Pointiness'],.52,.6))
        if moss:
            s=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Normal'],s.inputs[0])
            a=N.new('ShaderNodeMath'); a.operation='MULTIPLY'; L.new(s.outputs[2],a.inputs[0]); L.new(fac,a.inputs[1])
            out=mix(out,hexc(moss),ramp(a.outputs[0],.36,.5))
        if not isinstance(out,tuple): L.new(out,b.inputs['Base Color'])
    MATS[name]=m; return m
def emi(name,col,s):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    e=nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=hexc(col); e.inputs[1].default_value=s
    o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],o.inputs[0]); MATS[name]=m; return m
def obj(name,verts,faces,m,smooth=True,sub=0,solid=0,bevel=0,M=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts],[],faces); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    if M is not None: o.matrix_world=M
    if solid: s=o.modifiers.new('s','SOLIDIFY'); s.thickness=solid; s.offset=0
    if bevel: s=o.modifiers.new('b','BEVEL'); s.width=bevel; s.segments=3; s.limit_method='ANGLE'
    if sub: s=o.modifiers.new('u','SUBSURF'); s.levels=sub; s.render_levels=sub
    return o
def frame(p,q):
    d=(q-p); return Matrix.Translation(p)@d.to_track_quat('Z','Y').to_matrix().to_4x4(), d.length
def lathe(prof,m,M=Matrix(),n=28,sx=1,sy=1,**k):
    vs=[];fs=[]
    for r,z in prof:
        for i in range(n):
            a=i/n*math.tau; vs.append((math.cos(a)*r*sx,math.sin(a)*r*sy,z))
    for j in range(len(prof)-1):
        for i in range(n):
            fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    fs.append(tuple(range(n))[::-1]); fs.append(tuple((len(prof)-1)*n+i for i in range(n)))
    return obj('lathe',vs,fs,m,M=M,**k)
def limb(p,q,prof,m,**k):
    """prof: [(t,r)] along p->q"""
    M,l=frame(V(p),V(q)); return lathe([(r,t*l) for t,r in prof],m,M,**k)
def ball(c,s,m,rot=(0,0,0),seg=32,cut=None):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=1)
    if cut is not None:
        for v in [v for v in bm.verts if cut(v.co)]: bm.verts.remove(v)
    me=bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new('ball',me); me.materials.append(m); bpy.context.scene.collection.objects.link(o)
    from mathutils import Euler
    s=(s,s,s) if isinstance(s,(int,float)) else s
    o.matrix_world=Matrix.Translation(V(c))@Euler(rot).to_matrix().to_4x4()@Matrix.Diagonal((*s,1))
    if cut is not None: q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.06; q.offset=-1
    return o
def sheet(f,m,nu=24,nv=32,solid=.012,sub=1):
    vs=[f(i/(nu-1),j/(nv-1)) for j in range(nv) for i in range(nu)]
    fs=[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(nv-1) for i in range(nu-1)]
    return obj('sheet',vs,fs,m,solid=solid,sub=sub)
def tube(pts,r,m,n=10,res=6):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=res; c.use_fill_caps=True
    s=c.splines.new('NURBS' if len(pts)>3 else 'POLY'); s.points.add(len(pts)-1)
    for i,p in enumerate(pts):
        s.points[i].co=(*p,1); s.points[i].radius=r(i/(len(pts)-1)) if callable(r) else r
    if len(pts)>3: s.use_endpoint_u=True; s.order_u=4
    o=bpy.data.objects.new('t',c); c.materials.append(m); bpy.context.scene.collection.objects.link(o); return o
def rock(c,s,m,disp=.25,freq=1.4,sub=5,seed=0,rot=0,flat=None):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    o3=V((seed*7.3,seed*3.1,seed*1.7))
    for v in bm.verts:
        p=v.co.copy(); p.z*=max(1,min(4,s[2]/max(s[0],s[1])*.55)); n=noise.fractal(p*freq+o3,.9,2.1,5); r=noise.voronoi(p*freq*1.3+o3)[0]; 
        v.co=v.co*(1+disp*n-disp*.7*r[0])
        v.co=V((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
        if flat is not None and v.co.z>flat: v.co.z=flat+(v.co.z-flat)*.06
    me=bpy.data.meshes.new('rock'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=False
    o=bpy.data.objects.new('rock',me); me.materials.append(m); bpy.context.scene.collection.objects.link(o); o.location=c; o.rotation_euler[2]=rot; return o
def block(c,s,m,bev=.05,jit=.03,rot=0,sub=3):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=s,verts=bm.verts); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=2,affect='EDGES')
    bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=sub,use_grid_fill=True)
    o3=V((R.random()*99,R.random()*99,0))
    for v in bm.verts: v.co+=noise.noise_vector(v.co*1.8+o3)*jit+noise.noise_vector(v.co*7+o3)*jit*.35
    me=bpy.data.meshes.new('block'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('block',me); me.materials.append(m); bpy.context.scene.collection.objects.link(o); o.location=c; o.rotation_euler=(R.uniform(-.01,.01),R.uniform(-.015,.015),rot); 
    for p in me.polygons: p.use_smooth=True
    return o
def light(kind,loc,col,e,size=1,target=None,spot=.8):
    l=bpy.data.lights.new('l',kind); l.color=hexc(col)[:3]; l.energy=e
    if kind=='AREA': l.size=size
    elif kind=='SUN': l.angle=size
    else: l.shadow_soft_size=size
    if kind=='SPOT': l.spot_size=spot; l.spot_blend=.8
    o=bpy.data.objects.new('l',l); bpy.context.scene.collection.objects.link(o); o.location=loc
    if target is not None: o.rotation_euler=(V(target)-V(loc)).to_track_quat('-Z','Y').to_euler()
    return o
