<!-- sub-skill of spline-endless-scene: read ../../SKILL.md first (shared rules, build order) -->
# Sub-skill: ride (a treadmill landscape under a rider)

**Use for**: a rider, cyclist, runner or animal travelling along a path through hills, a meadow, a valley, any world
that is not a city street. **Status**: draft from a verified demo (a stylised night ride, 60 fps at 1920 x 1080);
the builders below are not yet extracted into scripts. TODO: `scripts/` (strip, banks, speed table, ride document)
and an offline check.

## The model

- The hero stays at the origin, facing -z (or the axis the camera looks down). The **road strip** is one long grid
  whose `uv.y` is distance: it never moves; its shader scrolls the surface by `distance`. The strip can bend (an S
  offset with zero value and slope at both ends) and still scroll.
- **Side banks** are N >= 3 pieces per side, each one piece long, carried toward the camera by the document and
  sent back by `N x length` when they pass behind it. Everything on a bank (tufts, flowers, trees, sprites) is
  parented to that piece.
- The **landmark** (a mill, a castle, a tower) sits far enough down the road that its parallax is a few pixels: it
  does not move. The far layers belong to [horizon](../horizon/SUBSKILL.md).

## The clock (one table, integrated once)

```js
// distance is the only time the scene knows; shaders get it through one uniform
const RIDE = { cruise: 1.5, rush: 3.6, period: 14, up: [4, 5.6], down: [9.6, 11.6] };
function pace(t) { /* eased cruise -> rush -> cruise over the period */ }
distance += speed * pace(t) * dt;           // once per frame, in the document
U.ride.value = distance / speed;             // "ride time": road, tracks, dust and wander stay in step
```

Freeze time for a capture and every layer freezes at the same point. Anything tied to the rider's sideways drift
(a wander table) is read by both the document and the shaders from the same uniform.

## Rules

1. **3 bank pieces at least**: with 2 the far edge swings by a whole piece.
2. **Parent by handle, after the parent exists**: `moveInto(select(o => o.name === 'Bank L C')[0], items)`, with
   the parent built in an earlier call. A parent given by name, or created in the same call, reparents nothing
   silently. Check with `get_scene_mcp` (expanded) that the dressing sits under its piece.
3. **Low near dressing only**: big rounded masses beside the road read as static hills even when they scroll.
   Fill the corners of the frame with repeated low dressing that the scroll carries past.
4. **Vegetation on a treadmill is baked per piece** (one mesh of tufts per bank piece, roots on the piece's real
   surface, frames from its vertex normals) and parented to it. A view-following grass window is for open worlds.
5. **Tracks and dust need no geometry**: a point `back` units behind the wheel was under it `back / S` seconds ago;
   the road shader draws the groove at the wander value of that time, fixed to the surface (`world z - S * rideTime`).
   Particle meshes built at the origin need bounds spanning their real area, or they are frustum-culled.
6. **Loop budget**: a `run_code` call stops at about 1e6 loop steps. Precompute height tables instead of scanning
   vertices per vertex; split a heavy piece into its own call. `remove()` on an empty selection throws.
7. **Double-sided blades with baked normals go black** where the normal faces away from the eye (a sheen term turns
   NaN): use the local normal, face it to the eye, or light the blade with an up normal.
8. **Rush moves the camera too**: closer, a little lower, a slight downward look, banking into turns, a shake. Keep
   the landmark in frame at the rush pose.

## Verify

A full period of the speed table from the hero camera: the far edge of the banks at the recycle, the corners of
the frame at rush, the landmark at the rush pose, the track and dust staying under the wheel at both paces.
