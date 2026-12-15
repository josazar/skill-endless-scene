# A chase camera on a rider: orbit, carve, collision, speed

The road's tracking camera ([road](../subskills/road/SUBSKILL.md)) suits a car on its lane. A rider who carves across
the whole road, leaves it, and passes under bridges needs a camera the document drives every frame. Proven on a
skater ride: a damped orbit on the rider, a low start camera, a bank into the carves, a collision against piers and
props, a pull-back and a shake at speed.

## The document drives the orbit

- **Spline's orbit cannot follow a rider.** It turns about a point fixed when the camera was created and has no
  damping. Set the file's `playControls` to none and drive the camera object from the document: pivot = the hero's
  ground point (the one its contact shadow uses, so it follows the lateral offset) plus a height (0.9 m), drag turns
  (0.006 rad/px), the wheel zooms (2 to 14 m), damped at about 5 /s, the pivot following at about 3 /s. One setting
  switches back to the fixed camera.
- **Start distance, yaw and pitch are settings of their own.** Derived from an eye position against a pivot read at
  boot, they were wrong by 1.75x: the pivot was read at the rider's rest place, before the rider block moved the rider
  3.5 m toward the camera. Either set `startDist` (and yaw, pitch) directly, or read the pivot after the first posed
  frame. Read the result back from the camera's state (`ORBIT.state().dist`), never from a pixel estimate (one was off
  by 1.75x on a wrong fov assumption).
- **A low camera sets its near plane.** At 0.28 m with fov 63, the default near plane (between 62 and 102 scene units)
  cut the closest ground: the page background showed across the bottom 11 % of the frame. `camera({ near: 1 },
  'Camera name')` in the editor DSL, then restart Play.
- **Snap to the start height at boot**, no swoop down. Frame from the owner's reference by measured fractions (horizon
  at 66 % of the frame height, the board at 72 %), and pick the pivot height that centres what they centre (the torso,
  not the knees: a pivot dropped to 0.55 m framed the knees).
- **Height keys, not a slider.** Keys (R / F, PageUp / PageDown) moving the eye from the boot height down to about
  0.2 m, with the pitch following so the hero stays framed; an on-screen slider was removed at the owner's request
  and the keys kept working from a detached value holder.

## Into the turns

- **Bank from the lateral acceleration.** Roll = `bank x aLat` (`aLat` = speed x heading rate), capped at about
  5 degrees, through a critically damped spring at 4 rad/s; the aim yaws a share (0.3) of the heading; the distance grows
  a little with `|aLat|`. Simulate the attract loop's carves offline first: a bank of 0.6 gave a 2.3 degree peak after
  the spring when 4 were wanted, 1.0 gave 3.8.
- **The pivot follows the rider through a spring with a soft saturation.** A spring whose position was overwritten at
  its 0.6 m limit gave a horizontal velocity step of 1.93 m/s at 120 Hz (2.08 at 60 Hz); a soft saturation brought it
  to 0.10 (0.20 at 60 Hz). Gate the camera's velocity step offline at both frame rates; in Play, callback intervals
  vary, so the gain is real but not guaranteed on every device.

## Collision

- **Test the pivot-to-eye segment against the obstacle boxes** (the same boxes the rider avoids,
  [obstacles.md](obstacles.md)), each grown by a margin (0.4 m), within a reach (30 m), placed with the loop's one
  formula ([loop.md](loop.md)). A hit pulls the eye in at once; it eases back out (2.5 /s). Ignore a box that holds the
  rider. Unit-test it offline: free 1, a tree 0.40, a pier 0.50, the rider inside a box 1.
- **Give the pull-in a floor.** Passing piers, the pull dropped to 0.096 (the eye 0.5 m from the pivot): a hard jump in.
  A minimum distance, or a fast but not instant pull-in, softens it (left open in the demo, the owner's call).
- **Publish the real eye.** `eye()` in world metres, set each frame after the collision. Consumers: cards that fade
  near the eye and the obstacle list that drops them, the collision itself, effects that face the camera.
- **Drive the hero to the test case.** A collision is only seen with the hero beside a pier: hold the autopilot at a
  lateral offset (16 m) and log the pull per frame (21 of 81 samples pulled in, then out within about 1.5 s).

## At speed

- **The pull-back is added before the collision**, the shake after it. The extra distance (1.3 m from 8.3 to 11.5 m/s
  through a spring at 2.5 /s) joins the orbit distance before the pier test, so a pier still pulls the camera in; the
  pitch flattens so the eye keeps its height. The shake is rotation only (three sines per axis, about 1, 2.5 and 5 Hz,
  a fraction of a degree, on the ride clock), applied after the collision, so `eye()` does not shake; most of it (60 %)
  needs the crouch held. Owner's verdict: "feels right".
- **A drop at speed respects the low limit**: the camera eased down by up to 0.155 m at full speed, never under the
  manual low setting (0.18 m stayed 0.183).
- Speed lines, grain and the speed source itself: [speed-fx](../subskills/speed-fx/SUBSKILL.md).

## Lab frames under an orbit

With an orbit on, lab frames come from wherever the owner left the camera, and judge boxes stop lining up. Force the
camera pose from the lab (`ORBIT.goal = { yaw, pitch, dist }`) for every frame that will be compared.
