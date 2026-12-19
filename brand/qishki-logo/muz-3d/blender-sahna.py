import bpy, math, random, sys
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
RES=int(args[0]) if args else 512; SAMP=int(args[1]) if len(args)>1 else 32; OUT=args[2] if len(args)>2 else '/home/user/r/out.png'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
random.seed(7)

def rrect(cx,cy,w,h,r,n=12):
    pts=[]
    for (ox,oy,a0) in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for i in range(n+1):
            a=math.radians(a0+90*i/n); pts.append((cx+ox+r*math.cos(a),cy+oy+r*math.sin(a)))
    return pts
def curve_obj(name,loops,depth,bev):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'
    cu.extrude=depth; cu.bevel_depth=bev; cu.bevel_resolution=4
    for L in loops:
        sp=cu.splines.new('POLY'); sp.points.add(len(L)-1)
        for i,(x,y) in enumerate(L): sp.points[i].co=(x,y,0,1)
        sp.use_cyclic_u=True
    o=bpy.data.objects.new(name,cu); sc.collection.objects.link(o); return o

# logo (in XY, later rotated upright)
S=1.0
frame=curve_obj('frame',[rrect(0,0,2.0,2.0,0.55,16),rrect(0,0,1.58,1.58,0.36,16)],0.06,0.045)
bars=[curve_obj('b%d'%i,[rrect(x,0,0.24,h,0.119,10)],0.06,0.045) for i,(x,h) in enumerate([(-0.37,1.13),(0.0,0.73),(0.37,0.40)])]
objs=[frame]+bars
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active=frame
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
logo=bpy.context.active_object; logo.name='logo'
m=logo.modifiers.new('rm','REMESH'); m.mode='VOXEL'; m.voxel_size=0.012
tex=bpy.data.textures.new('icn','CLOUDS'); tex.noise_scale=0.25; tex.noise_depth=2
d=logo.modifiers.new('disp','DISPLACE'); d.texture=tex; d.strength=0.015; d.mid_level=0.5
sm=logo.modifiers.new('sm','SMOOTH'); sm.iterations=3; sm.factor=0.5
logo.rotation_euler=(math.radians(90),math.radians(-4),math.radians(-15))
logo.location=(0,0,0.93)
bpy.ops.object.shade_smooth()

def nodes(mat):
    mat.use_nodes=True; nt=mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt,nt.nodes,nt.links
# ice material
ice=bpy.data.materials.new('ice'); nt,N,L=nodes(ice)
out=N.new('ShaderNodeOutputMaterial')
p=N.new('ShaderNodeBsdfPrincipled')
p.inputs['Base Color'].default_value=(0.62,0.9,1.0,1)
p.inputs['Transmission Weight'].default_value=1.0
p.inputs['IOR'].default_value=1.31
p.inputs['Roughness'].default_value=0.06
# cracks bump
vor=N.new('ShaderNodeTexVoronoi'); vor.feature='DISTANCE_TO_EDGE'; vor.inputs['Scale'].default_value=9
cr=N.new('ShaderNodeMapRange'); cr.inputs['From Min'].default_value=0.0; cr.inputs['From Max'].default_value=0.03
L.new(vor.outputs['Distance'],cr.inputs['Value'])
nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=28; nz.inputs['Detail'].default_value=8
mx=N.new('ShaderNodeMath'); mx.operation='MULTIPLY'
L.new(cr.outputs['Result'],mx.inputs[0]); L.new(nz.outputs['Fac'],mx.inputs[1])
bump=N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=0.2; bump.inputs['Distance'].default_value=0.02
L.new(mx.outputs[0],bump.inputs['Height']); L.new(bump.outputs['Normal'],p.inputs['Normal'])
# volume absorption for blue depth
va=N.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value=(0.35,0.75,1.0,1); va.inputs['Density'].default_value=2.6
# frost: white on edges (pointiness) + noise
geo=N.new('ShaderNodeNewGeometry')
pr=N.new('ShaderNodeValToRGB'); pr.color_ramp.elements[0].position=0.505; pr.color_ramp.elements[1].position=0.56
L.new(geo.outputs['Pointiness'],pr.inputs['Fac'])
fn=N.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value=60; fn.inputs['Detail'].default_value=10
fr=N.new('ShaderNodeValToRGB'); fr.color_ramp.elements[0].position=0.4; fr.color_ramp.elements[1].position=0.6
L.new(fn.outputs['Fac'],fr.inputs['Fac'])
mm=N.new('ShaderNodeMath'); mm.operation='MULTIPLY'; L.new(pr.outputs['Color'],mm.inputs[0]); L.new(fr.outputs['Color'],mm.inputs[1])
# frost also on top-facing surfaces
sep=N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'],sep.inputs[0])
up=N.new('ShaderNodeMapRange'); up.inputs['From Min'].default_value=0.6; up.inputs['From Max'].default_value=0.95
L.new(sep.outputs['Z'],up.inputs['Value'])
mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L.new(up.outputs['Result'],mu.inputs[0]); L.new(fn.outputs['Fac'],mu.inputs[1])
mxm=N.new('ShaderNodeMath'); mxm.operation='MAXIMUM'; L.new(mm.outputs[0],mxm.inputs[0]); L.new(mu.outputs[0],mxm.inputs[1])
frost=N.new('ShaderNodeBsdfPrincipled'); frost.inputs['Base Color'].default_value=(0.95,0.98,1,1); frost.inputs['Roughness'].default_value=0.7
frost.inputs['Subsurface Weight'].default_value=0.3
mix=N.new('ShaderNodeMixShader'); L.new(mxm.outputs[0],mix.inputs['Fac']); L.new(p.outputs[0],mix.inputs[1]); L.new(frost.outputs[0],mix.inputs[2])
L.new(mix.outputs[0],out.inputs['Surface']); L.new(va.outputs[0],out.inputs['Volume'])
logo.data.materials.append(ice)

# snow material
def snowmat(name,rock=False):
    m=bpy.data.materials.new(name); nt,N,L=nodes(m)
    o=N.new('ShaderNodeOutputMaterial'); p=N.new('ShaderNodeBsdfPrincipled')
    p.inputs['Base Color'].default_value=(0.78,0.86,1,1); p.inputs['Roughness'].default_value=0.55
    p.inputs['Subsurface Weight'].default_value=0.4; p.inputs['Subsurface Radius'].default_value=(0.3,0.5,0.9)
    nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=40 if not rock else 2; nz.inputs['Detail'].default_value=12
    b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=0.25 if not rock else 0.6
    L.new(nz.outputs['Fac'],b.inputs['Height']); L.new(b.outputs['Normal'],p.inputs['Normal'])
    if rock:
        g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],s.inputs[0])
        n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=0.6; n2.inputs['Detail'].default_value=10
        ad=N.new('ShaderNodeMath'); ad.operation='ADD'; L.new(s.outputs['Z'],ad.inputs[0]); L.new(n2.outputs['Fac'],ad.inputs[1])
        cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=1.0; cr.color_ramp.elements[0].color=(0.12,0.17,0.26,1)
        cr.color_ramp.elements[1].position=1.03; cr.color_ramp.elements[1].color=(0.85,0.9,1,1)
        L.new(ad.outputs[0],cr.inputs['Fac']); L.new(cr.outputs['Color'],p.inputs['Base Color'])
    L.new(p.outputs[0],o.inputs['Surface']); return m

# ground
bpy.ops.mesh.primitive_grid_add(x_subdivisions=200,y_subdivisions=200,size=60,location=(0,20,0))
g=bpy.context.active_object
t2=bpy.data.textures.new('gn','CLOUDS'); t2.noise_scale=3
dm=g.modifiers.new('d','DISPLACE'); dm.texture=t2; dm.strength=0.35
bpy.ops.object.shade_smooth(); g.data.materials.append(snowmat('snow'))
# snow mound around logo base
bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=1,location=(0.05,0.0,-0.02))
md=bpy.context.active_object; md.scale=(1.5,0.75,0.16); md.hide_render=True
tm=bpy.data.textures.new('md','CLOUDS'); tm.noise_scale=0.35
dd=md.modifiers.new('d','DISPLACE'); dd.texture=tm; dd.strength=0.08
bpy.ops.object.shade_smooth(); md.data.materials.append(bpy.data.materials['snow'])
# mountains
bpy.ops.mesh.primitive_grid_add(x_subdivisions=500,y_subdivisions=250,size=1,location=(0,150,-14))
mt=bpy.context.active_object; mt.scale=(420,180,1)
t3=bpy.data.textures.new('mn','CLOUDS'); t3.noise_scale=55; t3.noise_depth=6; t3.noise_basis='VORONOI_F1' if False else 'BLENDER_ORIGINAL'
dm=mt.modifiers.new('d','DISPLACE'); dm.texture=t3; dm.strength=1; dm.texture_coords='GLOBAL'; dm.mid_level=0.35
mt.modifiers['d'].strength=135
bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.shade_smooth(); mt.data.materials.append(snowmat('mrock',True))

# falling snow
sn=bpy.data.materials.new('flake'); nt,N,L=nodes(sn)
o=N.new('ShaderNodeOutputMaterial'); e=N.new('ShaderNodeBsdfPrincipled'); e.inputs['Base Color'].default_value=(1,1,1,1); e.inputs['Emission Color'].default_value=(0.8,0.9,1,1); e.inputs['Emission Strength'].default_value=0.6
L.new(e.outputs[0],o.inputs['Surface'])
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=0.012); base=bpy.context.active_object; base.data.materials.append(sn)
for i in range(260):
    y=random.uniform(-3,25); c=base.copy(); c.location=(random.uniform(-6,6)*(1+y/8),y,random.uniform(-0.5,6)*(1+y/10)); s=random.uniform(0.6,1.6)*(1+max(0,y)/6); c.scale=(s,s,s)
    sc.collection.objects.link(c)
base.hide_render=True

# world: blue hour sky
w=bpy.data.worlds.new('w'); sc.world=w; nt,N,L=nodes(w)
o=N.new('ShaderNodeOutputWorld'); bg=N.new('ShaderNodeBackground')
tc=N.new('ShaderNodeTexCoord'); sp=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'],sp.inputs[0])
rp=N.new('ShaderNodeValToRGB'); e=rp.color_ramp.elements
e[0].position=0.0; e[0].color=(0.42,0.55,0.72,1); e[1].position=0.45; e[1].color=(0.03,0.09,0.22,1)
m1=e.new(0.08); m1.color=(0.22,0.36,0.58,1)
cl=N.new('ShaderNodeTexNoise'); cl.inputs['Scale'].default_value=3.5; cl.inputs['Detail'].default_value=12; cl.inputs['Roughness'].default_value=0.6
L.new(tc.outputs['Generated'],cl.inputs['Vector'])
cr2=N.new('ShaderNodeValToRGB'); cr2.color_ramp.elements[0].position=0.5; cr2.color_ramp.elements[1].position=0.75
L.new(cl.outputs['Fac'],cr2.inputs['Fac'])
mk=N.new('ShaderNodeMapRange'); mk.inputs['From Min'].default_value=0.02; mk.inputs['From Max'].default_value=0.35; mk.inputs['To Min'].default_value=0.0; mk.inputs['To Max'].default_value=1.0
L.new(sp.outputs['Z'],mk.inputs['Value'])
mm=N.new('ShaderNodeMath'); mm.operation='MULTIPLY'; L.new(cr2.outputs['Color'],mm.inputs[0]); L.new(mk.outputs['Result'],mm.inputs[1])
mm2=N.new('ShaderNodeMath'); mm2.operation='MULTIPLY'; mm2.inputs[1].default_value=0.45; L.new(mm.outputs[0],mm2.inputs[0])
L.new(sp.outputs['Z'],rp.inputs['Fac'])
mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(mm2.outputs[0],mx.inputs['Factor']); L.new(rp.outputs['Color'],mx.inputs[6]); mx.inputs[7].default_value=(0.45,0.55,0.7,1)
L.new(mx.outputs[2],bg.inputs['Color']); bg.inputs['Strength'].default_value=1.6
L.new(bg.outputs[0],o.inputs['Surface'])
# key light (cool moon/back) + rim
bpy.ops.object.light_add(type='SUN',location=(0,0,10)); s=bpy.context.active_object; s.data.energy=2.2; s.data.color=(0.85,0.92,1); s.data.angle=math.radians(3)
s.rotation_euler=(math.radians(62),0,math.radians(160))
bpy.ops.object.light_add(type='AREA',location=(-2.5,2.2,2.5)); a=bpy.context.active_object; a.data.energy=180; a.data.size=2; a.data.color=(0.6,0.85,1)
a.rotation_euler=(Vector((0,0,1.0))-a.location).to_track_quat('-Z','Y').to_euler()

# camera
bpy.ops.object.camera_add(location=(0.75,-5.6,0.7)); cam=bpy.context.active_object; sc.camera=cam
cam.data.lens=52
tgt=Vector((0.05,0,1.25)); cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.dof.use_dof=True; cam.data.dof.focus_distance=(tgt-cam.location).length; cam.data.dof.aperture_fstop=2.8

sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=SAMP; sc.cycles.use_denoising=True
sc.cycles.max_bounces=16; sc.cycles.transmission_bounces=16; sc.cycles.volume_bounces=2
sc.render.resolution_x=RES; sc.render.resolution_y=RES
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=0.0
sc.render.filepath=OUT
bpy.ops.render.render(write_still=True)
