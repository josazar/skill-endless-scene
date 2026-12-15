# Poses: format, axes and a worked set

## Axes

Poses are written in the prepped Blender frame: x = the character's left, y = its back, z up. A bone's entry is
`[rx, ry, rz]` degrees about those axes, applied in its parent's frame (Euler XYZ). Signs that are easy to get wrong:

- `+rx` on the spine leans forward (the front is -y).
- `-ry` raises the left arm sideways, `+ry` the right one.
- `+rz` turns left. With the hips at `rz -90` (a regular stance, chest facing -x) the head looks down the road
  (-y) with a **positive** yaw on Neck and Head.

The scripts convert each local rotation into the export bone's frame (`MB^T R MB`). Writing the angles straight into
`rotation_euler` tilts what should turn, because export bones point +Z.

## IK bench file

```json
"carve_toe": {"board": [0, 0, -9], "hips": [-0.10, 0.0, 0.54], "hipsRot": [0, -12, -80],
  "fk": {"Spine": [18, 0, 0], "Neck": [-10, 0, 25], "Head": [-5, 0, 25], "LeftArm": [-20, -25, 0]},
  "feet": {"Left": {"x": 0.0, "y": -0.2, "yaw": -75}, "Right": {"x": 0.0, "y": 0.23, "yaw": -100}}}
```

- `board`: height, pitch about x, roll about y (degrees). The stand-in is a deck along y (nose at -y), top at
  0.105 m, kicked nose and tail, two trucks, four wheels.
- `hips`: world position (m); `hipsRot`: world rotation.
- `feet`: `on` = `deck` (default, board coordinates) or `ground` (world, with `z`), a `yaw`, and an optional `tilt`
  (toe down). Knees bend towards the foot's forward direction.
- `fk`: every other bone. Bones not listed stay at rest.

The bench prints each foot's error in cm. An error means the target is out of reach: lower the hips or bring the
foot in, never stretch the leg.

## A worked set: a regular-stance skater

From reference images of a skater riding, pushing, crouching, sitting on the heels, carving and jumping
(`scripts/examples/skate_poses.json`). Measured on a 1.75 m character, hip at 0.615 m:

| Pose | Hips (m) | Key angles | Stretch max / p99.9 |
|---|---|---|---|
| cruise | z 0.60, rot -80 | spine 6; turn spread Spine1 8, Spine2 12, Neck 25, Head 25 | 4.5 / 1.6 |
| push | z 0.50, rot -15 | front foot on the deck, back foot on the ground 0.22 m behind | 6.9 / 1.8 |
| push_reach | z 0.52 | back foot forward beside the board | 4.1 / 1.7 |
| crouch | z 0.44 | spine 30 + 8, arms out for balance | 7.5 / 2.0 |
| sit | z 0.33 | spine 36 + 10, arms forward | 8.0 / 2.1 |
| carve_toe / heel | z 0.54 / 0.52, roll -12 / +12 | board roll -9 / +9, hips over the edge | 4.6 / 1.7, 6.5 / 1.8 |
| ollie_pop | z 0.58 | board pitched -24, back foot on the tail | 5.0 / 1.8 |
| ollie_air | z 0.94 | board at 0.42, knees tucked | 5.4 / 1.9 |

The push needs the hips at 0.50 m: at 0.62 the back foot was 26.7 cm out of reach. Stylised characters have
short legs; plan every grounded foot from the leg length (hip to ankle 0.53 m here), not from the picture.
