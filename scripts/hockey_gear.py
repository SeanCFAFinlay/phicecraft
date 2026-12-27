"""Procedural hockey anatomy and equipment fitted to the original first-party rig.

Rest pose: a T-pose about 1.8 m tall, facing -Y, arms along X. Garments that
cross a joint share weights between its two bones so sleeves, socks and pants
bend instead of splitting open; hard equipment stays rigid on one bone.
"""
import math
import bpy
from mathutils import Vector


def smooth(value):
    value = max(0.0, min(1.0, value))
    return value * value * (3 - 2 * value)


def build_gear(original, goalie=False):
    parts = []

    def finish(obj, bone, material):
        """`bone` is a bone name, or a function from a vertex to {bone: weight}."""
        if material:
            obj.data.materials.append(bpy.data.materials[material])
        if callable(bone):
            for vertex in obj.data.vertices:
                for name, weight in bone(vertex.co).items():
                    if weight > 0.0005:
                        group = obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)
                        group.add([vertex.index], weight, 'REPLACE')
        else:
            obj.vertex_groups.new(name=bone).add(list(range(len(obj.data.vertices))), 1, 'REPLACE')
        parts.append(obj)
        return obj

    def sphere(center, scale, bone, material, segments=16, rings=10):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=center)
        obj = bpy.context.object
        obj.scale = scale
        bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)
        return finish(obj, bone, material)

    def box(center, dimensions, radius, bone, material, rotation=(0, 0, 0), segments=2):
        bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=rotation)
        obj = bpy.context.object
        obj.scale = dimensions
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bevel = obj.modifiers.new('Rounded padding', 'BEVEL')
        bevel.width = radius
        bevel.segments = segments
        bpy.ops.object.modifier_apply(modifier=bevel.name)
        return finish(obj, bone, material)

    def from_faces(name, vertices, faces):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj

    def profile(start, end, rings, bone, material, segments=20, power=2.0, folds=0.0, bands=()):
        """Loft rings of (fraction, radius_side, radius_other[, offset_x, offset_y]).

        `power` above 2 squares the section off, which is how padding reads.
        `folds` ripples the radius like loose cloth. `bands` colours stretches
        of the loft: (from_fraction, to_fraction, material).
        """
        start, end = Vector(start), Vector(end)
        direction = (end - start).normalized()
        reference = Vector((0, 1, 0)) if abs(direction.y) < 0.9 else Vector((0, 0, 1))
        side = direction.cross(reference).normalized()
        other = direction.cross(side).normalized()
        vertices, faces, slots = [], [], []
        for ring in rings:
            fraction, radius_a, radius_b = ring[:3]
            offset = Vector((ring[3], ring[4], 0)) if len(ring) > 3 else Vector((0, 0, 0))
            center = start.lerp(end, fraction) + offset
            for index in range(segments):
                angle = index * math.tau / segments
                c, s = math.cos(angle), math.sin(angle)
                c = math.copysign(abs(c) ** (2 / power), c)
                s = math.copysign(abs(s) ** (2 / power), s)
                ripple = 1 + folds * (math.sin(angle * 5 + fraction * 7) * .6 + math.sin(angle * 9 - fraction * 11) * .4)
                vertices.append(center + side * (c * radius_a * ripple) + other * (s * radius_b * ripple))
        for ring in range(len(rings) - 1):
            middle = (rings[ring][0] + rings[ring + 1][0]) / 2
            slot = next((i + 1 for i, band in enumerate(bands) if band[0] <= middle <= band[1]), 0)
            for index in range(segments):
                nxt = (index + 1) % segments
                faces.append((ring*segments+index, ring*segments+nxt, (ring+1)*segments+nxt, (ring+1)*segments+index))
                slots.append(slot)
        faces.extend([tuple(reversed(range(segments))), tuple((len(rings)-1)*segments+i for i in range(segments))])
        slots.extend([slots[0], slots[-1]])
        obj = from_faces('Tailored equipment', vertices, faces)
        for name in [material, *(band[2] for band in bands)]:
            obj.data.materials.append(bpy.data.materials[name])
        for polygon, slot in zip(obj.data.polygons, slots):
            polygon.material_index = slot
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        return finish(obj, bone, None)

    def visor(center_y, radius_x, radius_y, z0, z1, sweep, columns=14):
        vertices, faces = [], []
        for grow, z in ((1.05, z0), (1.0, z1)):
            for column in range(columns + 1):
                angle = -sweep + 2 * sweep * column / columns
                vertices.append((math.sin(angle) * radius_x * grow, center_y - math.cos(angle) * radius_y * grow, z))
        for column in range(columns):
            faces.append((column, column + 1, columns + 2 + column, columns + 1 + column))
        return finish(from_faces('Visor', vertices, faces), 'head', 'visor')

    # The rig, materials and object are kept; only the old geometry is replaced.
    original.data.clear_geometry()

    # ---- Stick -------------------------------------------------------------
    stick_top = 1.2 if goalie else 1.66
    if goalie:
        box((0, 0, (stick_top + .62) / 2), (.024, .028, stick_top - .62), .006, 'stick', 'stick')
        box((.012, 0, .37), (.088, .022, .56), .008, 'stick', 'white')
        box((.012, 0, .56), (.090, .024, .05), .006, 'stick', 'accent')
        profile((-.03, 0, .055), (.34, 0, .055), [
            (0, .012, .046), (.15, .013, .050), (.6, .011, .052, 0, -.012), (.92, .009, .046, 0, -.034), (1, .006, .028, 0, -.040),
        ], 'stick', 'white', 12, 4)
    else:
        box((0, 0, (stick_top + .10) / 2), (.021, .029, stick_top - .10), .006, 'stick', 'stick')
        box((0, 0, .52), (.0225, .0305, .30), .006, 'stick', 'accent')
        # A curved, taped blade: the toe hooks toward the forehand.
        profile((-.012, 0, .044), (.292, 0, .044), [
            (0, .010, .024), (.08, .010, .036), (.35, .009, .037, 0, -.004), (.7, .007, .037, 0, -.018), (.93, .006, .031, 0, -.034), (1, .004, .018, 0, -.039),
        ], 'stick', 'dark', 12, 4, bands=[(0, .2, 'stick')])
        box((0, 0, .09), (.022, .027, .07), .006, 'stick', 'stick')
    for index in range(5):
        box((0, 0, stick_top - .02 - index * .028), (.027, .034, .018), .005, 'stick', 'white', segments=1)
    sphere((0, 0, stick_top), (.019, .022, .014), 'stick', 'white', 10, 6)

    # ---- Jersey ------------------------------------------------------------
    def torso_weights(co):
        if co.z < 1.12:
            blend = smooth((co.z - 1.0) / .12)
            return {'hips': 1 - blend, 'spine': blend}
        blend = smooth((co.z - 1.12) / .22)
        return {'spine': 1 - blend, 'chest': blend}

    wide = 1.13 if goalie else 1.0
    deep = 1.22 if goalie else 1.0
    profile((0, 0, .845), (0, 0, 1.515), [(f, a * wide, b * deep) for f, a, b in [
        (0, .230, .196), (.035, .234, .200), (.075, .232, .197), (.085, .231, .196), (.155, .226, .186), (.165, .225, .185),
        (.34, .212, .158), (.52, .226, .164), (.68, .246, .172), (.80, .256, .172), (.88, .240, .158), (.94, .186, .130), (.975, .122, .102), (1, .086, .084)]],
        torso_weights, 'jersey', 36, 2.5, .014, [(.035, .08, 'white'), (.08, .16, 'accent'), (.16, .17, 'white')])
    profile((0, -.004, 1.488), (0, -.006, 1.530), [(0, .096, .092), (.5, .088, .086), (1, .076, .076)], 'chest', 'accent')
    for side in (-1, 1):
        sphere((side * .185 * wide, 0, 1.448), (.105 * wide, .118 * deep, .078), 'chest', 'jersey')

    # ---- Head --------------------------------------------------------------
    profile((0, .004, 1.47), (0, -.004, 1.60), [(0, .062, .062), (.5, .054, .057), (1, .056, .062)], 'neck', 'skin', 16)
    sphere((0, .004, 1.690), (.080, .096, .100), 'head', 'skin', 20, 14)
    profile((0, -.022, 1.575), (0, -.010, 1.69), [
        (0, .022, .026), (.10, .040, .046), (.38, .062, .066), (.72, .074, .076), (1, .078, .080)], 'head', 'skin', 20, 2.3)
    profile((0, -.098, 1.690), (0, -.104, 1.640), [(0, .006, .008), (.6, .010, .015), (.9, .014, .015), (1, .009, .008)], 'head', 'skin', 10)
    for side in (-1, 1):
        sphere((side * .031, -.0855, 1.688), (.0125, .0075, .0065), 'head', 'white', 10, 6)
        sphere((side * .031, -.0915, 1.688), (.0055, .004, .0055), 'head', 'dark', 8, 6)
        box((side * .031, -.091, 1.704), (.030, .010, .006), .002, 'head', 'dark', segments=1)
    box((0, -.089, 1.612), (.040, .008, .005), .002, 'head', 'dark', segments=1)

    if goalie:
        # A one-piece mask: shell, chin, and a cage in front of the face.
        profile((0, .014, 1.700), (0, .018, 1.828), [
            (0, .112, .134), (.25, .115, .136), (.55, .104, .124), (.82, .070, .086), (.96, .030, .038), (1, .008, .010)], 'head', 'white', 28, 2.3)
        profile((0, -.012, 1.552), (0, -.004, 1.610), [
            (0, .046, .070), (.3, .070, .096), (.7, .092, .116), (1, .100, .120)], 'head', 'white', 24, 2.3)
        for side in (-1, 1):
            box((side * .099, .022, 1.655), (.026, .150, .110), .012, 'head', 'white')
            box((side * .108, .010, 1.735), (.010, .110, .020), .004, 'head', 'accent', (0, side * -.12, 0), 1)

        def cage(angle, z):
            return (math.sin(angle) * .098, -.028 - math.cos(angle) * .106, z)
        wire = [(0, .0028, .0028), (1, .0028, .0028)]
        for row in range(6):
            for step in range(6):
                profile(cage(-1.05 + step * .35, 1.612 + row * .019), cage(-.70 + step * .35, 1.612 + row * .019), wire, 'head', 'steel', 6)
        for angle in (-.62, -.3, 0, .3, .62):
            profile(cage(angle, 1.604), cage(angle, 1.716), wire, 'head', 'steel', 6)
    else:
        # Two-piece helmet with a brim, vents, ear guards, strap and visor.
        profile((0, .012, 1.712), (0, .018, 1.822), [
            (0, .098, .122), (.10, .103, .127), (.45, .099, .122), (.75, .080, .100), (.93, .044, .056), (1, .010, .012)], 'head', 'jersey', 28, 2.5)
        profile((0, .052, 1.630), (0, .040, 1.730), [(0, .070, .064), (.3, .086, .080), (1, .098, .098)], 'head', 'jersey', 24, 2.5)
        box((0, -.112, 1.722), (.150, .024, .012), .005, 'head', 'dark')
        for side in (-1, 1):
            sphere((side * .092, .016, 1.664), (.015, .036, .042), 'head', 'dark', 12, 8)
            for index in range(3):
                box((side * .044, -.058 + index * .052, 1.806 - abs(index - 1) * .010), (.010, .036, .010), .003, 'head', 'dark', (0, side * .4, 0), 1)
            profile((side * .080, -.012, 1.640), (side * .030, -.050, 1.572), [(0, .004, .004), (1, .004, .004)], 'head', 'dark', 6)
        visor(.012, .106, .134, 1.652, 1.722, 1.25)

    # ---- Arms --------------------------------------------------------------
    for sign, suffix in ((1, 'L'), (-1, 'R')):
        upper, forearm, hand = f'upperarm_{suffix}', f'forearm_{suffix}', f'hand_{suffix}'

        def sleeve_weights(co, sign=sign, upper=upper, forearm=forearm):
            reach = co.x * sign
            shoulder = (1 - smooth((reach - .17) / .09)) * .55
            elbow = smooth((reach - .385) / .11)
            return {'chest': shoulder, upper: (1 - elbow) * (1 - shoulder), forearm: elbow * (1 - shoulder)}

        bulk = 1.16 if goalie else 1.0
        profile((sign * .165, 0, 1.44), (sign * .665, 0, 1.44), [(f, a * bulk, b * bulk) for f, a, b in [
            (0, .098, .112), (.08, .112, .124), (.20, .110, .120), (.34, .097, .102), (.44, .091, .096), (.50, .093, .098), (.55, .094, .099), (.60, .092, .097),
            (.625, .091, .095), (.70, .088, .092), (.725, .087, .091), (.755, .086, .090), (.90, .076, .080), (1, .070, .073)]],
            sleeve_weights, 'jersey', 22, 2.2, .022, [(.60, .626, 'white'), (.626, .71, 'accent'), (.71, .73, 'white')])

        if not goalie:
            # Gloves: flared cuff, padded back-hand rolls, curled fingers, thumb.
            profile((sign * .622, 0, 1.44), (sign * .700, 0, 1.44), [(0, .083, .086), (.25, .086, .089), (.8, .070, .072), (1, .060, .060)], hand, 'dark', 18, 3, bands=[(0, .3, 'accent')])
            box((sign * .735, 0, 1.44), (.100, .098, .084), .026, hand, 'dark', segments=3)
            for roll in range(3):
                box((sign * (.703 + roll * .029), 0, 1.485), (.025, .092, .026), .010, hand, 'jersey')
            for finger in range(4):
                y = -.036 + finger * .024
                box((sign * .790, y, 1.456), (.044, .022, .040), .010, hand, 'dark')
                box((sign * .800, y, 1.420), (.030, .021, .044), .009, hand, 'dark')
            box((sign * .748, -.062, 1.424), (.070, .028, .034), .012, hand, 'dark', (0, 0, sign * .35))
        elif suffix == 'L':
            # Trapper: a deep pocket with a laced T and a wide cuff.
            profile((sign * .600, 0, 1.44), (sign * .700, 0, 1.44), [(0, .100, .090), (.4, .104, .092), (1, .085, .078)], hand, 'white', 18, 3)
            sphere((sign * .785, -.012, 1.455), (.140, .072, .150), hand, 'white', 24, 14)
            sphere((sign * .800, -.056, 1.460), (.104, .046, .114), hand, 'dark', 20, 10)
            box((sign * .885, -.062, 1.505), (.020, .024, .150), .008, hand, 'accent', (0, sign * -.3, 0))
            for lace in range(3):
                box((sign * (.845 + lace * .010), -.092, 1.465 + lace * .034), (.060, .008, .008), .003, hand, 'white', segments=1)
        else:
            # Blocker: a flat board on the back of a gloved hand.
            box((sign * .735, 0, 1.44), (.100, .098, .084), .026, hand, 'dark', segments=3)
            box((sign * .735, -.074, 1.455), (.215, .044, .345), .020, hand, 'white', segments=3)
            for z in (1.345, 1.565):
                box((sign * .735, -.098, z), (.170, .008, .030), .003, hand, 'accent', segments=1)

    # ---- Legs --------------------------------------------------------------
    profile((0, .004, .835), (0, .002, .99), [(0, .150, .130), (.3, .178, .142), (.7, .184, .140), (1, .172, .128)], 'hips', 'pants', 28, 2.6)
    for sign, suffix in ((1, 'L'), (-1, 'R')):
        thigh, shin, foot = f'thigh_{suffix}', f'shin_{suffix}', f'foot_{suffix}'
        x = sign * .11

        def pant_weights(co, thigh=thigh):
            blend = smooth((.97 - co.z) / .12)
            return {'hips': 1 - blend, thigh: blend}

        def sock_weights(co, thigh=thigh, shin=shin):
            blend = smooth((.69 - co.z) / .12)
            return {thigh: 1 - blend, shin: blend}

        profile((x, 0, .965), (x, 0, .575), [
            (0, .090, .098), (.12, .108, .118), (.4, .122, .140), (.7, .118, .136), (.88, .112, .128), (.95, .110, .125), (1, .100, .112)],
            pant_weights, 'pants', 24, 2.6, .016, [(.88, .96, 'accent')])
        box((sign * .228, 0, .76), (.012, .046, .29), .005, pant_weights, 'accent', (0, sign * .02, 0), 1)

        profile((x, 0, .70), (x, .004, .135), [
            (0, .066, .072), (.14, .078, .088, 0, -.008), (.26, .080, .090, 0, -.010), (.38, .072, .080, 0, -.002), (.42, .072, .081), (.46, .073, .083), (.54, .074, .085, 0, .004),
            (.58, .073, .084, 0, .004), (.62, .071, .081, 0, .003), (.80, .059, .065), (1, .052, .057)],
            sock_weights, 'jersey', 22, 2.2, .010, [(.38, .46, 'white'), (.46, .54, 'accent'), (.54, .62, 'white')])

        if goalie:
            # Leg pad: thigh rise, knee break, calf, outer roll, boot flare.
            box((x, -.125, .405), (.262, .100, .610), .036, shin, 'white', segments=3)
            box((x, -.112, .760), (.238, .080, .160), .032, shin, 'white', (-.10, 0, 0), 3)
            box((x + sign * .118, -.160, .440), (.050, .070, .660), .022, shin, 'white', segments=3)
            box((x, -.150, .105), (.250, .090, .110), .030, foot, 'white', (.25, 0, 0), 3)
            for z in (.30, .335):
                box((x - sign * .014, -.177, z), (.205, .012, .020), .004, shin, 'accent', segments=1)
            for z in (.56, .63):
                box((x - sign * .014, -.176, z), (.205, .016, .044), .008, shin, 'jersey')
            for z in (.24, .46):
                box((x, .045, z), (.150, .100, .022), .008, shin, 'dark', segments=1)

        # Skate: boot, stiff cuff, toe cap, tongue, laces, holder, steel.
        profile((x, .030, .100), (x, .040, .245), [(0, .042, .074), (.3, .047, .078), (.7, .050, .066), (1, .054, .064)], foot, 'dark', 18, 2.6)
        profile((x, .095, .098), (x, -.175, .088), [
            (0, .026, .024), (.10, .038, .040), (.40, .043, .050), (.70, .044, .042), (.90, .038, .032), (1, .018, .016)], foot, 'dark', 16, 2.6)
        box((x, -.052, .205), (.052, .022, .100), .009, foot, 'white', (.45, 0, 0))
        for lace in range(3):
            box((x, -.108 + lace * .022, .147 + lace * .022), (.058, .008, .008), .003, foot, 'white', segments=1)
        box((x, .050, .050), (.026, .070, .040), .007, foot, 'white', segments=1)
        box((x, -.095, .046), (.026, .080, .036), .007, foot, 'white', segments=1)
        box((x, -.025, .034), (.014, .250, .014), .004, foot, 'white', segments=1)
        box((x, -.027, .018), (.005, .280, .026), .002, foot, 'steel', segments=1)

    # One skinned mesh keeps the draw-call count at the material count.
    bpy.ops.object.select_all(action='DESELECT')
    original.select_set(True)
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = original
    bpy.ops.object.join()
    original.data.validate(clean_customdata=True)
    original.data.update()
    return original
