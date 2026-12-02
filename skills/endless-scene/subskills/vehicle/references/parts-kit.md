# Part-built vehicles: carts, wagons, carriages, sleds, trailers

A car is one loft with things cut into it; a horse-drawn coach is the opposite: an open running gear, spoked wheels,
springs, a box on top, rails, lamps and luggage, each a separate thing you can see. The station table does not fit
it. The parts kit (`scripts/parts/`) builds such a vehicle part by part, with the same rules as the car: numbers in
metres first, an offline check before any send, editable named meshes, shared materials. A stagecoach built this way
came to 133 meshes, 34k vertices and 16 shared materials, fitted to its reference with no Spline capture.

## Files

| File | Use |
|---|---|
| `scripts/parts/kit.js` | geometry helpers, carried by every recipe: `box`, `beam`, `rev`, `tube`, `ribbon`, `grid`, `mirZ`, `join`, `emit` |
| `scripts/parts/example-wagon/` | a complete design: `hardpoints.js` and three part files (bed, wheels, gear). Copy it |
| `scripts/parts/build.mjs` | design folder -> one recipe per part + `99-finish.js` + `meshes.json`; runs every recipe offline |
| `scripts/parts/preview.py` | side, rear and top views of the build; with `--ref`, the side view blended over the reference |
| `scripts/parts/audit.py` | floating parts, parts sunk into others, the steered set's clearance at full lock (numpy, scipy) |

## The order of work

1. **Parts list before any geometry**, grouped as base (wheels, axles), structure (frame, bed or body), mechanism
   (springs, turntable, brake), controls (pole, seat, lever) and the one subject the eye should watch. Each part rests
   on another and has a job; write its **motion role** next to it: `body` (rides on the springs), `gear` (the frame
   under them), `steer` (turns with the front axle), `wheel <id>`. One mesh, one role: a fitting meshed with an axle
   slides on the body once it bounces.
2. **Hard points from the reference's elevations**: measure a side and a rear view in pixels, divide by the pixels per
   metre (a known size, such as the rear wheel), write them as constants in `hardpoints.js`. Name the constants, not
   magic numbers in the part files: the audit and a later fix both read them.
3. **One part file per assembly** (`10-bed.js`, `20-wheels.js`...), each a `function` that fills a few meshes and
   calls `emit(name, material, mesh, at, role)`. `at` is the mesh's own origin in metres (a wheel's hub, a door's
   hinge), so it can spin or swing in place. Keep each recipe under ~150k vertices.
4. **Build and look offline**: `node scripts/parts/build.mjs <design> <out> --origin x,y,z` (the build anchor from
   `get_scene_mcp`), then `python3 scripts/parts/preview.py <out> --ref side.png --scale 177 --origin 728,497`. Fix
   numbers until the blend sits on the reference. Look at the top view too: three elevations missed a roof whose
   plan left the body's corners uncovered.
5. **Audit**: `python3 scripts/parts/audit.py <out>`. Fix every finding in the part files, or add the pair to
   `JOINTS` when it is meant (spokes mortised into the felloe, a strap round a trunk). A ray-parity test lies when its
   ray runs along a tube: read a finding before fixing it. Extra angles (`audit.py <out> 20 24 26`) find the usable
   steering lock; use it as the drive's limit.
6. **Send** each `NN-*.js` as one `run_code` call, in order, then `99-finish.js`. Compare each reported object count
   with the build's. Then set the pivots by hand: move each wheel group to its hub, the `Steer` group to the kingpin,
   and put their children back at their local offsets; read both back in the next call.
7. **Look** in Play from the reference's angles; then textures (every mesh has UVs) and materials.

## The kit

- `rev(m, profile, segments, T, facet)`: a turned part from a profile of `[s, r]` pairs round local Y (hubs, naves,
  lamp bodies, finials, bolts, rails' knobs). Knots are creases unless flagged smooth (`[s, r, 1]`).
- `tube(m, points, r, segments)`: a round section along a polyline, `r` a number or `f(0..1)` for a taper (spokes,
  rods, poles, rails, the whip). A rod or a pipe ends on a fitting, never in the air or through a part.
- `ribbon(m, points, widthDir, width, thickness)`: a flat strap along a polyline (leather straps, iron bands, leaf
  springs as stacked ribbons).
- `beam(m, centre, halfSizes, T)`: a box whose UVs run along its longest side, so wood grain follows the timber.
  `box` keeps world-axis UVs: grain across a beam reads as wrong at once.
- `grid(m, nu, nv, fn)`: any surface `fn(i, j) -> [x, y, z, u, v]` (a body panel, a roof with a crown).
- `mirZ(m)` mirrors a mesh to the other side (winding fixed); `join(a, b)` merges two.
- **A map `T` passed to a helper must be a rotation** (determinant +1): swapping two axes builds the part inside out.
  The build fails closed meshes with a negative volume; an open one shows dark from outside.

## Traps of the run_code sandbox (each cost a round trip)

- **DSL calls work at top level and inside `function` declarations only.** Inside an arrow function or an array
  callback (`forEach`, `map`, an IIFE) the calls after the first lose their target, with no error: one mesh out of
  eight, every material asset taking the last colour. `build.mjs` fails such a line.
- **A `select` filter that closes over a loop variable matches nothing**: pass the value through a function parameter,
  or list the names literally (as `99-finish.js` does).
- **Nothing persists between two calls** (`globalThis` is reset): each recipe carries the kit and the hard points.
- **A read in the call that writes sees the scene before it**: read back in the next call.
- **`updateMaterial(name, { layers: [...] })` restyles every linked mesh at once**; each layer entry needs its `type`.

## Materials

One shared asset per material, every mesh linked at creation (`useMat`), so a restyle is one `updateMaterial` call.
Physical layers: metals as conductors (metalness 1, the tint in the colour, no dielectric albedo), lacquer with a
clearcoat, leather and canvas with sheen, glass with a transmission layer (lamp glass tinted by attenuation). Polished
brass and lacquer need something to reflect: under a low sun they read flat until the light or the environment puts a
highlight on them. Judge leather and animal coats in the closest shot: one roughness for a whole generated mesh
turns plastic up close.

## On a moving scene

- A vehicle with no shadow under it floats, however good the model: check contact and cast shadows in the first Play
  capture. Where the engine's shadow map does not reach the ground (a ground drawn by a custom shader), paint them:
  the boxes and wheel discs of the build, met by the ray from the ground point toward the sun.
- Moving many objects every frame is costly in Play; a vehicle that stands still while the world slides past it
  (an endless road) animates its springs and wheels in its materials instead.
