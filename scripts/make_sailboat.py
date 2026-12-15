"""Blender --background --factory-startup --python scripts/make_sailboat.py"""
import math
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}

def material(color):
    if color not in materials:
        m = bpy.data.materials.new(name=color)
        m.diffuse_color = tuple((int(color[i:i+2],16) / 255) ** 2.2 for i in (0,2,4)) + (1,)
        m.use_nodes = True
        shader = m.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = m.diffuse_color
        shader.inputs['Roughness'].default_value = .68
        materials[color] = m
    return materials[color]

def mesh(name, points, faces, colors, indices, bevel=0):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(points, [], faces)
    for c in colors:
        geo.materials.append(material(c))
    for f, i in zip(geo.polygons, indices):
        f.material_index = i
        f.use_smooth = True
    geo.update()
    obj = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(obj)
    if bevel:
        edge = obj.modifiers.new('Painted edges','BEVEL')
        edge.width, edge.segments = bevel,3
        obj.modifiers.new('Weighted highlights','WEIGHTED_NORMAL')
    return obj

def spar(a,b,r,c):
    direction = Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r, depth=direction.length,location=(Vector(a)+Vector(b))*.5)
    o = bpy.context.object
    o.rotation_euler=direction.to_track_quat('Z','Y').to_euler()
    o.data.materials.append(material(c))

ivory, red, blue, brown, gold = 'fff7dc','f3402e','145473','ab522c','ffb531'
# Molded hull with a narrowing bow, painted waterline, and raised gunwales.
layers = [(.77,-.105,0),(.9,.064,1),(.93,.093,2),(.975,.186,0),(1,.2,3),(1.009,.256,4),(.875,.253,3),(.85,.196,4)]
points,faces,ids = [],[],[]
n=48
for j,(r,z,c) in enumerate(layers):
    for i in range(n):
        v=i*math.tau/n
        x=math.cos(v)
        points.append((r*x,r*.412*math.sin(v)*(1-.38*x),z+(.082*x**4 if x>0 else 0)))
        if j:
            a,b=(j-1)*n+i,(j-1)*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
            ids.append(c)
faces.append(tuple(range((len(layers)-1)*n,len(layers)*n)))
ids.append(4)
mesh('Marina',points,faces,[blue,red,ivory,brown,'f3ae59'],ids,.01)
spar((0,0,.19),(0,0,2.045),.032,brown)
spar((-.861,0,.42),(.075,0,.42),.025,brown)
spar((0,0,1.83),(.89,0,.318),.008,ivory)
for side in [-1,1]:
    points,faces,ids = [],[],[]
    m = 16
    for j in range(m+1):
        t=j/m
        for i in range(m+1):
            s=i/m
            x=.035+(.804 if side<0 else .74)*(1-t*.986)*s
            points.append((x*side,.2*math.sin(math.pi*s)*(1-t**2),.465+t*(1.42 if side<0 else 1.24)+s*(.062 if side<0 else -.03)))
            if i*j:
                a = j*(m+1)+i
                faces.append((a,a-1,a-m-2,a-m-1))
                ids.append(int((side<0 and j in (4,5,6,13,14,15,16)) or (side>0 and j in (2,3))))
    flag=mesh('Canvas',points,faces,[ivory,red],ids)
    flag.modifiers.new('Sewn canvas','SOLIDIFY').thickness=.018
mesh('Pennant',[(0,0,2.04),(-.45,0,1.966),(0,0,1.86)],[(0,1,2)],[red],[0]).modifiers.new('Double sided','SOLIDIFY').thickness=.02
for sign in [-1,1]:
    for x in [-.45,-.15,.15]:
        y=sign*.405*math.sqrt(1-x**2)*(1-.38*x)
        spar((x,y*.87,.142),(x,y,.142),.049,gold)
        spar((x,y,.142),(x,y*1.015,.142),.036,blue)
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'public/sailboat.glb'),export_format='GLB',export_apply=True)
