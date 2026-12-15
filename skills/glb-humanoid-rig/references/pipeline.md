# Pipeline details

All scripts run headless (`blender -b -P script.py -- args`) on Blender 4.2 or later. Axes after prep: x = the
character's left, -y = its front, z up, metres. `rig.json` and the GLB are in the glTF frame: `G(p) = [x, z, -y]`.

## 1. Inspect and prep

- `inspect.py` prints mesh and vertex counts, bounds and texture sizes. Image-to-3D characters: one mesh, 40 to 60k
  vertices split at UV seams, often 50+ islands (buttons, laces, hair cards), facing +x, 1 m tall.
- `prep.py in.glb out HEIGHT TURN`: welds by distance (53.9k -> 20.3k vertices on the example), recalculates normals
  (534 were flipped), scales to HEIGHT, feet on z = 0, centred on x and y, turned so the front is -y. Writes
  `prep.blend`, `prep.json` (body slices every 5 cm: width, depth, centre) and four ortho views (front, right, back,
  left) on a 10 cm grid, thicker every 50 cm. Read the views before trusting the joints.

## 2. Joints (`joints.py`)

300k area-weighted surface samples, then:

| Joint | How |
|---|---|
| Crotch | lowest height above 0.35 m where the centre line (abs x < 2 cm) is filled |
| Hips, UpLeg | crotch + 6 cm, but never under 0.389 of the height (baggy trousers drop the crotch); UpLeg at 77 % of the thigh slice's centre x |
| Foot (ankle) | z 8.5 cm, centre of the leg slice at 16 cm |
| Leg (knee) | on the kneecap bump, read on side and front renders of the legs with height lines (clay and textured); the leg centre there, a little behind it. Not a proportion: generated legs can have short thighs. `KNEE_BAND=0.04` for a crisp fold |
| ToeEnd, ToeBase | the most forward shoe point under 6 cm; the ball at 0.68 of the way to it |
| Spine, Spine1, Spine2 | 0.2 / 0.45 / 0.7 between hips and neck, depth blended from the torso slice to the neck |
| Neck, Head | 0.835 and 0.885 of the height; depth follows the head (a hood biases the torso slice backwards) |
| Shoulder, Arm | 0.785 of the height; Arm at 0.095 of the height out, Shoulder at 3.5 cm (a dropped seam) |
| Hand, ForeArm | the outermost-lowest arm point is the finger tip; wrist 0.105 of the height back along the arm, elbow at 0.46 |

Tuned on a 1.75 m character in oversized clothes; the absolute offsets (cm) hold from about 1.5 to 1.9 m. Check the
x-ray renders; any joint can be overridden in a JSON passed as the third argument (`{"LeftLeg": [x, y, z]}`).

## 3. Rig and weights (`rig.py`)

- 23 bones, Mixamo names: Root (non-deforming), Hips, Spine, Spine1, Spine2, Neck, Head, and per side Shoulder, Arm,
  ForeArm, Hand, UpLeg, Leg, Foot, ToeBase. Fingers are not split: a glove or hand is one rigid bone.
- Two armatures with the same heads. **WRig** has anatomical tails (each bone points at its child) and only exists
  for heat weights. **Rig** is exported: every bone points +Z with roll 0, so the glTF rest rotations are identity
  and the scene can set a bone's local rotation as `D(parent)^T D(bone)` from world rotations.
- Heat weights run on a voxel proxy (remesh at 12 mm, largest island only, tried at 12, 13, 11, 15, 18 mm until 100 %
  of the proxy is weighted), then a Data Transfer to the real mesh. Heat on the raw generated mesh fails silently
  (all zero, one console warning) because of its floating islands.
- Part rules, in order:
  1. No limb weight across the midline (moved to Spine2 or Hips).
  2. No arm weight on the torso under the armpit, inside the shoulder line (moved to Spine2): an arm raise otherwise
     drags the jacket's side.
  3. Head rigid above Head.z - 3.5 cm within 17 cm of the centre, except the hood behind the neck.
  4. **Head falloff**: every vertex within 7 cm (`HEAD_FALL`) of the rigid head blends towards Head by a smoothstep of
     the distance. This is the rule that keeps a head turn from tearing the throat and the hood edge.
  5. Gloves rigid on Hand past the wrist (radius 12 cm). Shoes on Foot and ToeBase only, below the ankle + 1.5 cm,
     split at the ball with a 4 cm blend.
  6. Four smoothing passes on the mesh graph, skipping rigid vertices; Root zeroed; 4 influences, normalised; any
     vertex left at zero takes its nearest weighted neighbour's weights.
- Outputs: `rig.blend`, `rig.json` (joints and bones in the glTF frame), `weights_report.json` (proxy tries,
  unweighted, filled, vertices per bone).

## 4. Benches

- `bench.py`: FK only, poses as world-axis degrees per bone (see `poses.md`). Heat map of stretch as vertex colours
  with `HEAT=1`.
- `ik_bench.py`: feet planted on the ground or on a board stand-in, legs by analytic 2-bone IK, the rest by FK.
  Writes `ik_bench.json` (stretch, worst bones, foot error, lowest point), `spline_poses.json` (per pose: each bone's
  local rotation in Spline's Euler order and the hips offset in metres, glTF frame) and three renders per pose.
- Stretch = deformed edge length / rest length on the real mesh, edges under 2 mm ignored. Read p99.9 first; a max
  alone can be one sliver. The example's gate: max 9, p99.9 2.5.
- Worst bones = the dominant group of the 60 most stretched edges' vertices. It points at the rule to fix: on the
  example, Head 116 / 120 before the falloff, Spine after (a deep crouch).

## 5. Contact darkening on the soles (`sole_bake.py`, optional)

Generated shoes are evenly lit down to the sole, so a planted foot reads as hovering over the ground or the board,
and a scene shadow cannot fix that on a near-black surface (black griptape is 45 to 55 grey levels lit).
`sole_bake.py rig.blend out.blend [H1 KMIN PREVIEW]` multiplies every texel under H1 (0.05 m) in the rest pose by a
factor from KMIN (0.45) at the ground to 1 (smoothstep), by rasterising those triangles in UV space with their
interpolated height, with 3 px of bleed past the islands; PREVIEW writes a before / after close-up of the shoes. On
the example: 673 triangles, 2 % of a 2048 texture, the sole rim from 165 to about 100 grey levels
(`examples/sole-darkening-before-after.jpg`). In the rest pose only the shoes are that low; a long coat or a hand
reaching the ground would darken too: read the preview. Export the result with a new name and bone prefix (a texture
change is still a new GLB in the scene) and compare the re-encoded texture with the old one outside the shoes (mean
difference 3.5 levels on the example: WebP re-encoding).

## 6. Export (`export.py`)

Renames bones with a prefix (two characters in one scene must not share bone names), removes WRig, exports Rig +
Body in rest pose, Draco level 7, WebP texture, `export_def_bones=False` (keeps Root), no leaf bones. It then reads
the GLB JSON back: joint count, non-identity rest rotations (must be empty), Root translation, vertex count, image
sizes. Example: 532 KB, 23 joints, 54k vertices, a 144 KB WebP.
