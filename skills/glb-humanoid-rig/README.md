# Turn a static GLB character into a rigged, posable 3D character

An agent skill for Claude Code, Codex, Cursor and Gemini CLI that does 3D animation and 3D design in
[Spline](https://spline.design/?utm_source=github&utm_medium=readme&utm_campaign=glb-humanoid-rig): give it a humanoid
GLB with no skeleton (an image-to-3D character, a library model in baggy clothes) and it rigs and weights it in
headless Blender, poses it with feet planted on the ground or on a prop, checks every pose on the skinned mesh, and
exports a GLB ready to drive from the scene's code.

> Status: draft. The Blender pipeline, benches and checks are verified, and so is the scene step: a skater rides in
> Spline Play, posed every frame by live IK (push, carve, ollie, flip).

![A generated character rigged and posed riding a skateboard](examples/posed-character.jpg)

![Nine skate poses on the skinned mesh: side, chase and three-quarter views](examples/ik-bench-skate-poses.jpg)

![A rigged skater riding in Spline Play, posed by live IK](examples/riding-in-play.jpg)

One-line installs for each agent are in the repository's [INSTALL.md](../../INSTALL.md).

Or copy the `glb-humanoid-rig` folder into the folder your agent loads skills from. It needs Blender 4.2 or later (run
headless), Python 3 with numpy and Pillow, ffmpeg for the optional motion reference, and the Spline MCP.

## What it does

- Cleans the GLB (welds split seams, fixes flipped normals, scales it to metres, turns it to face front) and measures
  27 joints from the surface itself: crotch, knees, ankles, the balls of the shoes, a shoulder line under an
  oversized jacket, wrists from the finger tips. X-ray renders show every joint as a dot.
- Builds a 23-bone rig with Mixamo bone names and identity-rest bones, and weights it through a voxel proxy with the
  rules generated clothes need: rigid head, gloves and shoes, no jacket on the arm bones, and a distance falloff
  around every rigid part so a head turn twists the neck instead of tearing the hood.
- Poses it by code: legs by two-bone IK with the feet on the ground or on a board, the rest by FK. Each pose is
  scored on the real mesh (edge stretch, the bones that own the worst edges, each foot's error) and exported as bone
  rotations ready for the scene.
- Keeps a held pose alive (weight shifting toe to heel, arms catching the balance) and makes turns read like an
  arcade game, with the stretch of each extreme pose measured on the mesh.
- Publishes the posed body as capsules every frame, so rain drops, reflections and shadows follow it: a soft shadow on
  the ground thrown along the light, and a shadow on the board weighted by contact so the feet read on the deck.
- Darkens the shoes where they meet the ground, in the texture itself, so a planted foot never looks like it hovers
  (before and after below).
- Optionally turns a render of the character into a video with an image-to-video model and reads it as a table of
  keypose timings (a push stroke, a crouch, a jump).
- Ships a gate that fails on a bad pose or a broken rest pose, mutation-tested: removing the head falloff makes it
  fail.

| Joints measured on the mesh | Motion reference, 4 frames per second |
|---|---|
| ![Front and side x-ray renders with the joints as dots](examples/joints-xray.jpg) | ![Frames of a generated skate video with their times](examples/motion-reference-4fps.jpg) |

| Soles before (top) and after the contact darkening |
|---|
| ![Shoe close-ups before and after the sole darkening](examples/sole-darkening-before-after.jpg) |

## Measured on the example (a 1.75 m stylised skater, 54k vertices)

- GLB: 532 KB with Draco and a WebP texture, 23 joints, identity rest.
- Nine poses on a board (cruise, push, push return, crouch, sit, carve toe and heel side, ollie pop and air): every
  foot placed, edge stretch p99.9 1.6 to 2.1.
- The same riding pose (head turned 70 degrees down the road): edge stretch p99.9 3.2 with a hard seam at the head,
  1.6 with the distance falloff.

## Keywords

3d animation, 3d design, character rigging, auto rig, skinning weights, glb rig, gltf skeleton, mixamo bones,
image to 3d character, blender headless, pose library, inverse kinematics, procedural animation, idle motion,
contact darkening, texture bake, skateboarder, Spline 3D.

Other skills in the family: [glb-gait-rig](../glb-gait-rig/README.md) (four-legged animals),
[car-controller](../car-controller/README.md), [endless-scene](../endless-scene/README.md).
