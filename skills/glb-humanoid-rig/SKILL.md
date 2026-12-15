---
name: glb-humanoid-rig
description: Turn a generated or downloaded humanoid GLB (an image-to-3D character, a stylised person in baggy clothes, a skater, a runner, any two-legged mesh with no skeleton) into a rigged, weighted character with Mixamo bone names and identity-rest bones, posed and checked in headless Blender, then dropped into a Spline scene driven through the Spline MCP - with a pose bench that measures mesh stretch, a foot-IK bench that plants feet on the ground or on a prop (a skateboard, a pedal, a step), and an image-to-video motion reference turned into keypose timings. Use whenever the user wants to rig a character GLB, add bones or weights to a person, pose or animate a generated human, make a character ride, push, crouch, jump or sit, get keyposes or timing from a generated video, or reports the typical defects - automatic weights that leave the mesh still or torn, the neck or hood tearing when the head turns, a jacket or torso following the arm, gloves or shoes that bend like rubber, feet that do not reach the ground or the board, shoes that look like they hover over a dark board, a character frozen stiff while holding a pose, a turn that feels slow instead of arcade, a head turned the wrong way, a rig that comes in twisted in Spline, a character giant or misplaced in the editor while Play is right, splashes, reflections or shadows that do not follow the body, no visible shadow on the board, a jolt at every push, feet that slip off the deck in alternating turns.
---

# Rig a GLB humanoid and pose it for Spline

A static humanoid GLB becomes a skinned character with 23 bones, posed by code: feet planted by IK on the ground or on
a prop, the spine, neck and arms by FK. Blender builds the skeleton and the weights and checks every pose on the
skinned mesh before anything reaches the scene. Proven on a 1.75 m stylised character in an oversized hooded jacket,
baggy trousers, gloves and chunky shoes (54k vertices, 532 KB GLB), posed on a skateboard: nine poses, every foot
placed, stretch p99.9 under 2.1; then a 1.70 m skater in shorts riding in Play by live IK (push, carve, ollie, flip).

**The one idea**: weights are not trusted, they are measured. Every pose is run on the skinned mesh and scored by
its most stretched edges, and each failure names the bone that owns them. A rigid part (head, glove, shoe) never
meets the heat weights in a step: it fades out by distance.

## Pipeline (scripts in `scripts/`, details in `references/pipeline.md`)

1. **Look first** `blender -b -P blender/inspect.py -- in.glb`: mesh count, vertices, height, which way it faces.
   Image-to-3D characters usually face +x and stand 1 m tall.
2. **Prep** `blender -b -P blender/prep.py -- in.glb out/ HEIGHT [TURN_DEG]`: weld, recalculated normals, scaled to
   HEIGHT metres, feet on z = 0, facing -y (TURN -90 for a +x character); four ortho views with a 10 cm grid.
3. **Joints** `blender -b -P blender/joints.py -- out/prep.blend out/ [overrides.json]`: 27 joints measured on 300k
   surface samples (crotch scan, shoe tips, an A-pose arm line). Check `joints_front.png` and `joints_side.png`
   (x-ray dots): every dot inside its joint; fix any by hand in the overrides file.
4. **Rig + weights** `blender -b -P blender/rig.py -- out/prep.blend out/joints.json out/`: Mixamo names, a WRig
   for heat weights and an export Rig with every bone +Z, roll 0. Voxel proxy + heat, transferred, then part rules
   (`references/pipeline.md`). Reports unweighted and filled vertices: both must be 0.
5. **Pose bench** `blender -b -P blender/bench.py -- out/rig.blend poses.json out/` (FK only) and
   **IK bench** `blender -b -P blender/ik_bench.py -- out/rig.blend poses.json out/` (feet planted, prop stand-in):
   renders each pose from side, chase and three-quarter, and reports stretch max / p99.9, the worst bones and each
   foot's error. Pose format and axes: `references/poses.md`.
6. **Gate** `python3 check.py out/ik_bench.json out/weights_report.json`: stretch max <= 9, p99.9 <= 2.5, feet within
   1 cm, no unweighted vertex. Fix weights or poses here, not in Spline.
7. **Soles** (optional) `blender -b -P blender/sole_bake.py -- out/rig.blend out/rig_soles.blend 0.05 0.45 out/sole`:
   darkens the shoe texels near the ground in the rest pose so a planted foot does not read as hovering; before /
   after close-ups. Export that blend.
8. **Export** `blender -b -P blender/export.py -- out/rig.blend out/char.glb PREFIX "Label"`: Draco, WebP texture,
   all bones exported (no leaf bones), identity rest checked in the GLB JSON.
9. **Motion reference** (optional): `blender/render.py` renders one pose cleanly (`SAVE=<pose>` on the IK bench
   writes its blend), an image-to-video model animates it, frames are read at 4 fps and turned into an event table
   (`references/motion-video.md`). It gives timing and weight shifts, not foot angles.
10. **Into Spline**: the bridge cannot import a GLB: ask the user to drop it in the open scene, then read it with
   `get_scene` (group named after the file, the rig, the mesh, the bones by prefixed name). Driving the bones from
   the scene's HTML-content document, with the bench's IK run live (a push foot locked to the road, a ballistic
   ollie, springs, a balance layer on held poses, an arcade carve), and publishing the body as capsules for effects and
   shadows: `references/spline.md`.

## Rules that each cost a round trip

- **A rigid part ends in a distance falloff, never a step.** A rigid head next to heat-weighted hood and collar
  vertices tore 3 to 6 mm edges 12.9x on a head turn (116 of the 120 worst vertices on Head). A linear ramp along
  the throat made it worse (21x); Head weight fading over 7 cm of distance to the rigid head brought it to 6.1x, and
  4.5x with the turn spread down the spine. `HEAD_FALL=0` brings the step back: the gate fails on it.
- **Export bones are not world-aligned.** Every export bone points +Z with roll 0, so its local axes are x, z, -y of
  the world. A pose written in world-axis degrees is conjugated (`MB^T R MB`, `MB = ((1,0,0),(0,0,-1),(0,1,0))`);
  written raw, a head turn tilted the head.
- **Spread a turn over the chain.** A 75 degree head yaw on Neck and Head alone stretched 6.1x with good
  weights; spine 8 + 12, neck 25, head 25 stays under 4.5. The same for bends: split a crouch over Spine and Spine1.
- **Check the sign of every yaw in the chase view.** With the hips turned -90 for a sideways stance, looking down
  the road is +z: the first bench had the character looking backwards, which only the view from behind showed.
- **Check the side of every foot on the ground in the view from behind.** In the bench frame +x is the character's
  left: a push foot written at x +0.2 planted on the heel side, behind the other leg, with 0 cm IK error and a passing
  gate; it read as a twisted leg in the scene. A regular-stance push plants on the toe side.
- **A longer prop in the scene than on the bench digs in when it tilts.** A 24 degree ollie pitch about the centre of
  an 80 cm deck put its tail 5 cm into the road. The scene code lifts the prop and the hips together by the depth of the
  prop's lowest point, so the feet stay on it. Take the deck's points from the real mesh (its lowest vertex for each
  pitch and roll on a grid) and each wheel from its centre: a wheel's rest contact turned with the board is R (1 - cos)
  too high (5 mm for a 7 cm wheel at 24 degrees); the lowest point of a tilted disc is centre - R sqrt(1 - a²) - w |a|,
  a the axle's vertical component. Test the lift against every vertex of the prop's meshes, not against the same list.
- **Plan reach from the leg, not from the picture.** Stylised characters have short legs (hip at 0.35 of the
  height): a push foot 26.7 cm out of reach until the hips dropped from 0.62 to 0.50 m. The IK bench reports it.
- **Root does not deform**, so it has no vertex group: index groups by name with a guard.
- **Heat weights fail silently on floating islands**: keep the proxy's largest island and transfer; `rig.py`
  retries voxel sizes and reports the weighted fraction.
- **The trouser crotch is not the hip.** Baggy trousers hang 10 cm low: a hip joint put at the crotch + 6 cm (0.35 of the
  height) bent the thighs inside the trousers and pushed the seat out in every crouch. At 0.39 of the height the bend
  starts under the jacket hem. And on a board the feet stand 10 cm higher: raise the hips with them (a ride at the
  standing hip height is a 70 degree squat).
- **Put the knee on the mesh's kneecap, not on a proportion.** Render the bare or tight-clad legs from the side and the
  front (clay and textured, studio light) with height lines every 5 cm, and read the kneecap bump and the hollow behind
  it: the joint goes there. A width profile alone misled twice (a 3 mm narrowing, then the midway rule): generated
  characters can have short thighs and long shins (0.29 m against 0.47 m here), and the owner sees the fold out of
  step with the bump. Place the hips first (about 0.50 of the height on a skater in shorts), then the knee.
- **A crisp knee fold**: heat weights spread the thigh / shin split over about 10 cm, so the bend reads soft and high.
  `KNEE_BAND=0.04 rig.py ...` sets the split by distance along the leg (all shin 4 cm below the knee, all thigh 4 cm
  above). At 0.03 the bench's stretch rose on the deepest bends (p99.9 2.46 -> 2.58); at 0.04 it matched no band.
- **Oversized clothes move the joints**: the shoulder joint sits under a dropped seam (0.785 of the height, 0.095
  out), the neck follows the head's depth (a hood biases the torso slice backwards).
- **Every re-export is a new GLB in the scene**: new file name and bone prefix, even for a texture fix, and the
  document's names follow. Have that edit ready before asking for the drop and send it right after: the old group
  is often deleted at once, and until the edit lands the character stands beside its prop with its feet in the air.
- **A held pose must breathe.** A solved hold is perfectly still and reads as dead: add a life layer on top of the
  springs (incommensurate sines on hips, spine, arms; arms lagging the hips), faded by a critically damped spring
  with a fast release, or a jump steps the hips (`references/spline.md`, Life on held poses).
- **Generated shoes float on dark props**: an evenly lit sole on black griptape reads as hovering whatever the
  scene's shadows do; darken the soles in the texture (`sole_bake.py`).
- **EEVEE ignores viewport colours**: a render with stand-in props sets each material's base colour.
- **Set the GLB's editor transform to what the document writes at load** (scale `unit / (hips units / hips metres)`,
  yaw, feet on the prop): posed only by code, the skater stood 5 m tall beside the board in the editor.
- **Publish the solved body as capsules** (`anchors()`, world units, cached per pose, checked by forward kinematics
  mid-turn): splashes, reflections and shadows on a guessed pose drifted off the body.
- **A shadow on the prop is weighted by contact**: the whole body cast at full strength darkened 76 % of the deck
  evenly and read as no shadow; fading each capsule with its height toward the light left foot shapes on a lit deck.
- **A stroke's speed gain drains in over about 0.25 s**: added in the frames the foot is down, it jolted the whole rider.
- **Feet and prop turn through the same rotation order** (local roll, then world yaw): mixed orders left the ankles
  27 mm off the deck in alternating turns.

## Not covered

Facial rig, fingers (each hand is one rigid bone), cloth simulation, baked clips with NLA strips (the poses are
driven by code), retargeting a video's motion onto the bones.
