# Into Spline (verified in Play on the skater example)

Verified in Play: two skaters (a 1.75 m man, then a 1.70 m woman swapped in four times as her rig was refined), 23
identity-rest bones with a name prefix, every rotation set per frame by the scene's HTML-content document from a live
IK solve: pushes with the foot locked to the road, carves, ollies, a flip, and a balance layer on held poses.

## Getting the GLB in

- The bridge cannot import a GLB: ask the user to drop it into the open scene.
- `get_scene` then shows a group named after the file, an inner `<Label>_Rig` (spaces become underscores), the
  mesh, and the bones by prefixed name (`hmHips`, `hmLeftUpLeg`...). The import rescales the GLB: measure units per
  metre inside it at load (Root to Hips height against `rig.json`) and set the group's scale from that.
- **Swapping in another character** on a working setup: export it with a new bone prefix, so lookups by name cannot
  reach the old bones while both GLBs are in the scene, and hide the old group from the document rather than delete
  it. Keep the old rig's pose set and refit only the hips heights by the leg-length difference, then rerun the bench:
  a leg 8.6 % longer (+5 cm at the hips) took +3 cm (the full +5 cm left a stretched leg short of the board in the ollie pop, kept at its
  old height). A pose that fails the stretch limit on the new mesh may be the arms, not the spine: reaching forward
  stretched a jacket's shoulders (p99.9 2.73), and 60 % of the reach passed (2.30). Keep the load check on a joint
  offset (hip joint from the hips) so an old export raises the banner instead of a wrong pose. Prune the hide list
  once the owner deletes the old groups: names left in it cost a failed lookup at every load.
- **Set the GLB's editor transform to what the document writes.** A GLB posed only by code at load keeps its import
  transform in the editor: a skater stood 5 m tall beside the board, facing the wrong way, while Play was right. Once,
  when the GLB is dropped, set its editor scale to `unit / (hips units / hips metres)` (the same number the document
  computes), its yaw to the document's, and its position on the prop: 1.70 m tall, feet on the deck. Nothing changes in
  Play, since the document writes the transform absolutely before the first posed frame; check that nothing else reads
  the group's transform first.
- **Much longer legs: scale the poses, not only the stance.** A rig whose hip-to-ankle grew from 0.604 to 0.765 m
  (the hips moved up to the real thigh) needs every pose's hips scaled by that ratio above the deck plus the ankle
  height, which keeps every knee bend; the flight heights of a jump scale the same way, except where the prop's lift
  guard bites (a scaled pop lifted the board 6.5 cm; a lower one 1.5).
- **Every re-export is a new GLB**: a weight fix or a texture change still gets a new file name and bone prefix
  (`char2.glb` with prefix `c2`, then `char3` and `c3`...), the document's names and the hide list follow. Prepare that edit *before*
  asking for the drop and send it right after: owners often delete the old group once the new one is in, and in
  between the document looks for a name that is gone (the character stood beside the board with its feet in the air).

## Baked clips or poses driven by code

For a character the player controls, drive the bones from the document, not from clips baked in the GLB:

- A controlled character needs its motion to follow the input: how hard it turns sets how far it leans, speed sets
  how often it pushes, a jump starts when the key is pressed. A baked clip plays at its own length and amplitude.
- Per-frame bone updates are cheap: on the quadruped scenes, two rigs of 33 bones updated every frame cost nothing
  measurable.
- The poses are already data: `ik_bench.py` writes `spline_poses.json`, each bone's local rotation in Spline's
  Euler order (R = Rx Ry Rz, degrees) and the hips offset in metres. The document holds that pose library and
  blends between poses by state, with blend times from the motion reference (`motion-video.md`).
- Feet stay on a prop if the character is parented to it and every pose was solved with the feet on the same
  prop spots. Blending two such poses moves a foot by at most a few cm; a per-frame two-bone IK on the legs (the
  same law of cosines as the bench) removes even that.
- Baked clips (NLA strips exported as glTF animations) remain the choice for a character that only plays a
  sequence (a cutscene, an idle loop). Whether the document can pick, time and blend imported clips at runtime is
  not checked here.

## The pose blend

- Blend rotations as quaternions (slerp), never as Euler angles: two Euler triples far apart interpolate through
  a wrong path.
- Spread every turn over the chain as the bench does (spine, neck, head): the weights were checked that way.
- Fail loudly at load: every bone found, units per metre sane, the pose library's bone set equal to the rig's; a
  red banner in Play otherwise.

## Live IK and procedural moves (the smooth version)

A pose library eased by slerp still slides: a pushing foot blended between two poses skates on the road, and an ollie
made of three held poses looks like three poses. What fixed both on the skater:

- **Run the bench's solver in the document.** Port `ik_bench.py`'s solve to JS (FK spine and arms, analytic two-bone
  legs, the pole from the foot's forward direction, locals as `parent^T * world`, conjugated into the glTF frame,
  then Spline's Euler). Check the port against the bench's `spline_poses.json` offline (it matched to 0.0005 deg)
  before any Play run. The document now holds pose *specs* (hips, spine angles, foot targets), not bone rotations,
  and every frame lands the feet exactly where the spec says.
- **Follow the spec with critically damped springs**, one stiffness per channel group (arms slower than the hips,
  so they lag), and ease the target itself first so a new hold starts as an S-curve, not a kick. Hand a spring the
  velocity it must keep when a move ends (a landing gives the hips' fall speed to a softer spring) instead of
  snapping its state: the snap shows as a jump in velocity.
- **A push foot is locked to the ground, not animated.** Three phases: in (a curve from the deck to the plant point),
  down (the foot's position along the travel advances by exactly the board's travel this frame, so it stays still on
  the road), out (lift back and up, then to the deck). Run the ride physics *before* the moves in each frame, or the
  foot slips by one frame of travel (3 to 5 mm a frame at 5 m/s). Contact time is set by speed and stroke length
  (0.08 to 0.12 s at 5 m/s over 0.44 m): to show a longer push, ride slower, never slide the foot.
- **Short legs and a high deck: plan the push stance, do not dip into it.** With 0.6 m from hip to ankle and a
  0.2 m deck, the push foot reaches the road only if the hips come down, and every centimetre bends the standing
  knee. Search the stance offline for the highest hips that still reach (pelvis rolled 10 to 15 degrees down on the
  push side with the spine rolled back, the foot just off the deck edge between the trucks, the stroke centred under
  the hip): the front knee went from 113 to 87 degrees. A calm push is slower phases (in about 0.45 s, out 0.55 s),
  the foot back on the deck and a short glide before the next stroke (a cycle of about 1.4 s), and a lower cruise
  speed: the contact time is the stroke divided by the speed, whatever the animation does.
- **A stroke's speed gain drains into the speed over about 0.25 s.** Added while the foot was down (4 frames at 8 m/s),
  it jolted the whole rider: the hips stepped 0.7 m/s in one frame. Fed through a `thrust` reservoir that empties over
  0.25 s, the step fell to 0.48. At a higher cruise, cap the foot's follow speed in the out phase: it trailed further
  behind with the speed, and the reach guard dropped the hips 10 cm to keep it.
- **Reset a spring's target with its state.** At touchdown the board's lift was set to 0 but its target was still
  easing out of the air pose, and the board rose 8 cm after landing.
- **An ollie is ballistic.** Wind-up crouch with the back foot sliding to the tail, a pop (constant acceleration to
  the take-off speed over about 0.09 s), then a parabola; the hips over the deck go pop -> tuck -> reach; the board
  pitches up then levels. When the board pitches about its centre the tail foot drops: lift the board by that drop
  or the tail digs into the road. Queue a jump pressed mid-push until the foot is back on the deck.
- **A flip trick: the board leaves the feet.** An ollie with the board glued to the soles reads as a hop. Give the
  solver a second board frame for the deck feet (`feetBoard`): the feet stay on it while the real board drops under
  them (about 20 cm, a sine over the flip) and turns once about its long axis (`360 * (1 - (1 - s)^2)`: kicked fast,
  caught slowly), then both frames meet again before landing (about 0.1 s before, as filmed skaters do). Turn the
  board about its own centre, not the ground point under it: shift its pivot by `R0 c - R1 c` (lift and a sideways
  offset, turned with the yaw). A face-level gaze also needs measuring: a neck tilted back to offset a forward lean
  had the head looking 16 to 19 degrees up in the crouch; solve the neck pitch per pose for a gaze slightly down.
- **A reach guard**: when a foot target is out of the leg's reach, lower the hips (eased, a few mm short at most)
  rather than letting the leg straighten and the foot miss.
- **Clearance in the scene's frame**: the prop's lowest point depends on its pitch, roll *and* yaw; a clearance
  computed without the yaw put the board 0.14 to 0.26 units under the road in carves. Lift it again after the final
  transform.
- **Check it offline**: simulate the attract loop and a keyed ride at 60 fps through the solver and gate deck feet
  and the planted foot (mm), the planted foot's slip per frame, the prop's lowest point, and the largest
  frame-to-frame step of the hips' velocity (a foot may start or stop at once; the hips may not). Mutation-test the
  gate once (move the push's end so the foot cannot stay locked: it must fail). Bench a hundred frames of the loop on
  the skinned mesh for stretch before sending.
- **Check the bone updates themselves, mid-turn.** Record every update the document sends to a mock bridge (Euler
  XYZ per bone, the group's place, yaw and scale), rebuild the joints by forward kinematics from the rest offsets,
  and require them to equal the solver's joints (0.00 units on the example). Take one snapshot mid-carve: a yaw-sign
  mutation passed at the end of the attract loop, where the yaw was near zero, and failed at 14 degrees.
- **Deeper holds steal from moves that reuse them.** Lowering the crouch 9 cm for a lower board also deepened the
  ollie's wind-up, which used the crouch pose, and the board no longer lifted. Give the move its own pose
  (`ollie_load`, the old depth) when a hold changes.

## Life on held poses

A held pose solved exactly is dead still: 8 s of a held cruise moved nothing (every range 0), and owners see it at
once. Riders balance all the time. A life layer on top of the sprung pose (never fed into the springs):

- Hips sway toe / heel and nose / tail (1 to 2 cm), the prop rolls on its edge (1 degree), the knees give (8 mm) plus
  a small road buzz at speed, the spine sways, leans and twists (2 to 3 degrees) with the head taking the twist back
  so the gaze stays ahead; the arms answer the hips 0.3 s later (they catch the balance) and spread with the turn rate.
- Sums of three incommensurate sines per channel (smooth by construction, never repeating), weighted per pose
  (cruise 1, crouch 0.8, sit 0.9).
- **Fade it with a critically damped spring, slow in, fast out** (2.5 and 15 rad/s). A first-order fade stepped the
  hips by 0.83 m/s in one frame at an ollie: the jump writes the hips' height while the life was still fading. With
  the spring's fast release: 0.45.
- Check offline that it moves (a probe over 8 s of held pose: hips about 2 cm, spine 3.5 degrees, an arm 12 degrees,
  failing with the layer off) and bench the poses at the layer's extremes, all channels peaking together, for
  stretch: they sit a little above the plain poses (p99.9 2.3 to 2.7); read the renders before accepting it.

## Riding by keys

- Ease the shown pose towards a target every frame (per-bone slerp by `1 - exp(-dt * rate)`, hips and prop numbers
  mixed the same way) instead of blending two fixed poses: moves then cut into each other at any moment. A fast rate
  (about 30/s) for a jump, about 10/s for holds.
- A move is a short key list played once: a push is reach, stroke, return; speed is added only during the stroke
  window and the move restarts from the stroke while the key is held. A jump may cut a push. Holds (carve, crouch)
  are a target pose while their key is down.
- Keys by position (`event.code`), so WASD and ZQSD both work; clear held keys on blur. Let the authored timeline play
  until the first key and again after some idle seconds: the scene stays alive for whoever does not touch it.
- Expose what the rest of the scene needs as functions on one window object (speed in m/s, lateral offset, height of
  the prop off the ground) and let the scrolling world and the contact shadow read them. Give the scene an autopilot
  hook (`window.<NAME>_AUTO = { push: 1 }`) so a lab run can drive it without a keyboard. Write each published value's
  unit next to it (a heading in degrees fed to a controller in radians flapped and held the rider at 0), and let one
  lab round drive the hook at a time: two lab lines driving it fight.
- **A steady pace**: below a cruise speed (8 m/s) roll and drag are off and the speed eases back to it after a carve
  (`cruisePull` 0.5); pushes go above it and decay back. Without it the speed sagged between pushes.
- **A held crouch is a tuck**: it eases the speed to a higher target (11.5 m/s, `tuckPull` 0.6), never during a jump.
  Publish `tuck()` (0 to 1, eased) beside `speed()`: a camera pull-back, speed lines and a shake read them. Asked for
  speed effects, the first finding was that crouching changed nothing to sell.
- Turning the prop and the rider: yaw both with the heading of the carve; with the prop pivoting on the ground under
  its centre, its position is the pivot plus `h` times the second column of its rotation matrix (Spline's Euler order,
  R = Rx Ry Rz).
- Steering that feels smooth across a wide road: ease the key itself (a first-order filter, about 6/s), let the yaw
  follow it on a critically damped spring (about 3 rad/s), and move sideways by `v sin(yaw)`. The yaw rate then never
  steps, so the lateral acceleration never steps either (about 2 m/s2 at 8 m/s and 16 degrees). Released, the yaw
  springs back to straight; the attract loop alone adds a pull toward the axis, through the yaw, never by sliding the
  rider sideways.
- Edges without a wall: a spring sent to 0 now still carries the rider `v (2 yaw + yaw_rate / w) / w` further (radians,
  w the spring's rate). Cap the yaw target by the room left minus that predicted drift, falling to 0 over about 1.5 m:
  he rounds off along the edge. A cap on the room alone came too late and left the rider pinned on the hard clamp; keep
  the clamp only as a safety net, and have the offline check fail if it is ever used.
- **Feet and prop turn through the same rotation order.** With the deck rolled in its local frame then yawed, but the
  feet solved yaw-then-roll, alternating turns left the ankles 27 mm off the deck normal; the same local roll followed
  by the world yaw for both brought it under 0.01 mm. Ease the roll at a wheel hand-over, filter the arm spread on
  heading changes, and filter the frame interval (callbacks arrive at uneven intervals) with phase recovery, or Play
  shows spikes the offline run never had.
- Lean from the yaw, not from the key: mix the carve pose into the base pose by `yaw / yaw_full`, so the body leans
  in as the turn builds and straightens with it. Offline, check the lateral acceleration's change per frame (a quick
  zigzag gives about 0.3 m/s2, an unfiltered key 0.55, a hard clamp 50) and that the lean reaches the carve pose.
- **An arcade carve** (faster and more cinematic, as owners ask for): board yaw 16 -> 24 degrees, the yaw spring 3 ->
  5 rad/s, the key ease 6 -> 10/s, board roll 9 -> 16 degrees, hips 20 to 24 cm into the turn, 5 to 7 cm lower,
  leaning 22 degrees, arms out at shoulder height, head into the turn. Arms raised higher threw the lead hand above the
  helmet and stretched the jacket (p99.9 2.93 / 3.01): about 12 degrees less raise gave 2.61 / 2.71, in the range of
  the other deep poses. Such a turn pulls 0.7 g and reverses in about 0.4 s by design: raise the offline limits on
  lateral acceleration and its change per frame with the measured values and say so, rather than softening the turn.

## Body anchors (what splashes, shadows and reflections hang on)

Effects on a moving rider (drops popping off the body, a cast shadow, a reflection, a shadow on the prop) need the
solved body, not a guess. A rain block first shipped its splashes on a rough standing pose placed on the board.

- **Publish the body as capsules**: `anchors()` returns `{ name: [a xyz, b xyz, radius m] }` in world scene units, from
  the last frame's IK solve (bench frame to GLB local `(x, z, -y)`, then the GLB's yaw, place and scale) and the prop's
  own transform: `head`, `torso` (neck to hips), `upperArmL/R`, `foreArmL/R` (elbow to past the wrist), `thighL/R`,
  `legL/R` (knee to ankle), `footL/R` (heel to toe), the prop's long edges, and an axle per wheel pair (wheel centre to
  wheel centre, radius = the wheel's). List the names in `anchorNames`. Let the contract follow the first consumer's
  format when it shipped first.
- **One reused object, cached per pose** (a dirty flag set when the pose is applied, `null` before the first pose):
  three readers each recomputing it cost about 60 arrays a frame each.
- **Check it by forward kinematics, mid-turn.** Rebuild the joints from the bone updates the document sent to a mock
  bridge (Euler XYZ per bone, rest offsets, the group's place, yaw and scale) and require them on the anchors (0.00
  units) at the end of the attract loop and mid-carve at 14 degrees of yaw. A first test (front foot near the deck
  line) passed three axis mutations; the FK test fails five (a bench axis sign twice, the yaw sign, the lateral offset,
  swapped prop axes).
- **Publish the colours too, once.** `anchorColours` (albedo per segment) lets a reflection colour each capsule. Measure
  them from the texture (its linear mean), not from a Play capture. A consumer's fallback copy went stale when the deck
  changed from teal to charcoal: keep one copy, or align every fallback in the same change.
- Also publish the light direction the rider's shadows assume (`light()`), so every block casts the same way.

## Shadows from the anchors

The light's own shadows suit a rider badly: its shadow map covers a footprint centred on the light, often metres away;
meshes the document builds at runtime cannot be put in the shadow pass from the editor; and a hard sun shadow reads
wrong under an overcast or night sky. Fake shadows from the anchors held:

- **On the ground**: project each capsule along the light onto the plane through the ground point, take the 2D
  distance to the segment, occlusion `1 - smoothstep(0.7 r, 1.3 r + 0.08 t, d)` with `t` the height toward the light
  (sharp at the feet, soft at the head); the strongest capsule wins; halved in the air. Include the prop as a flat
  capsule. At 0.7 the shadow did not read on a dark ground; 0.9 with the board did, checked in a loud debug colour first.
- **On the prop, weight by contact.** The whole body cast at full strength covered 76 % of the deck: the owner saw an
  evenly darker grip, "no shadow", twice. Multiply each capsule's cover by `mix(1, 0.15, smoothstep(0.05, 0.6, t))`:
  22 % of the grip shaded, two foot-and-shin shapes with lit grip between, full dark under the soles. Fade it out while
  the prop is upside down (a flip). Compute the cover on a CPU twin offline (quad placement through the prop's recorded
  update, the light, the capsules) and mutation-test it (transposed matrix, light sign, the prop among its own casters).
- **Clamp a patch to the prop by its outline**, not by an anchor's mid-point: the foot anchor's middle sits 7 to 10 cm off
  the deck's centre line (its toe end runs past the toes), and a clamp on it collapsed every patch to 2 cm.
- **A near-black surface has no room for a shadow**: lit black griptape is 45 to 55 grey levels. Darken the soles in the
  texture (`sole_bake.py`) and tell the owner that a lighter grip or graphic would show the shadow.

## Changing a prop's texture

A canvas texture regenerated under the same name (`generateTexture(name, ...)`) replaces its pixels in place, and a
material edit reaches a running Play with no restart, unlike an HTML edit. Draw it from a function that also runs in
Node for a preview, and lay it on the prop's UVs (u along the length, v across) so the drawing follows its outline.
