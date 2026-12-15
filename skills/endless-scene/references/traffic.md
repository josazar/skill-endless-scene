# Traffic in batches, and a loop that never plays twice the same

Other road users and small events are what keep an endless loop from reading as a loop. Both are cheap when nothing
is created per frame: one mesh per fleet, moved in the vertex stage, and events planned per lap. Proven on a ride with
two elevated fleets (trucks and cars, two directions), parked and slow street cars, a lead car ahead of the rider, and
seven rare events, all at the 120 Hz cap with no measurable cost.

## A fleet is one batch

- **One `CustomMesh` per fleet**, built at load. Each vehicle's code sits in its UVs (the integer part of `uv.y`, say);
  the material's `positionNode` moves every vertex of that vehicle by the same displacement: body, glass, wheels, lamp
  lenses and the light cards in front of them. Lamps and bodies drifted apart whenever two meshes moved them.
- **Looping streams, not a traffic simulation.** Each lane has a shared travel (its speed wave) plus a bounded
  individual motion per vehicle (a sine of a few metres). The order then holds lap after lap: slow lanes (trucks, a
  slow car) outside, faster lanes inside. Check it offline: sample every stream at 20 Hz for 180 s of ride, gate the
  smallest gap between two vehicles of a lane (above 2 m), and mutation-test the gate once (force a catch-up: it must
  fail).
- **A lead vehicle ahead of the hero** at a varying separation sells the speed more than anything far away. Its body,
  lamps and every projection of it (shadow, reflection) read the same longitudinal offset.
- **Variety from one atlas.** Liveries, panel spacing and wheel faces come from one shared canvas texture addressed by
  UV (eight truck liveries in a 2048 x 1792 canvas); no mesh per variant. Wheels turn with the road distance plus the
  vehicle's own motion relative to the rider.
- **60 000 vertices per mesh**, enforced at Play, not at build: a trim batch was refused mid-Play. Trim on the exposed
  faces of solid panels only, and assert the limit in the offline test of the batch.
- A trim or body that vanishes while its lamps and reflections still draw is the TSL trap (a JS number added to a
  node, [traps.md](traps.md)): the whole pipeline of that material is skipped.

## Anything that hangs on a vehicle uses its frame

- **Project in the vehicle's frame, published from the same transform as its mesh.** Lamp light on the road was traced
  in the road's curved coordinates and missed the real lamps by 2.4 to 3 m in a bend. Publish each vehicle's frame
  (position, heading, grade) per frame from the code that moves the mesh, and have every projection (light pools,
  shadows, reflections, spray, brake glow) use it. Check it offline against the real lamp centres read from the mesh
  (within a millimetre; a 39 mm shift must fail).
- **A fleet copied on the GPU needs a JS twin of the copy.** A second copy of a fleet (the same batch drawn again,
  shifted by a shader function onto a crossing) is the one the camera sees in places; effects hung on the first copy
  played out of sight. Write the shift in JS too, test it against the shader's formula over many vehicles and times
  (0 m apart), and hang each effect on whichever copy is nearer the eye. Factoring the twin found a length / width swap
  that had spread a spray over half the vehicle sideways.

## Per-loop variation (rare events)

Two laps should be told apart: a wiper burst on a parked car, brake taps on the lead car, a lamp that flickers on one
lap and is dead on the next, a gust through the trees and the rain, lightning in the clouds, steam from a few
manholes.

- **A plan per lap, seeded by the lap index.** `plan(L)` draws from a small seeded generator (`seed * 7919 + L * 104729`)
  which lamps are faulty, which manholes steam, the timing seeds; the same `L` always gives the same plan, so a frozen
  capture and a second visit agree. Keep the last few plans in a map (six) and drop the oldest.
- **Hang each event on its object's frame**, so it follows the bends and the moving vehicle: a wiper on the car's
  window frame, steam on the road shader's own map of the manhole, a brake glow on the tail lens. Check each one
  offline against the asset it hangs on (wiper rest against the baked blade, brake card against the lens: within 2 cm).
- **Pool at load, move per frame.** A few pooled meshes made once; the frame hook only moves objects and sets
  uniforms. Measured within one boot, alternating off / natural / all forced: no measurable cost.
- **One `on` setting and one forcing hook per event** (`EVENTS_LAB({ lightning: 1 })`), so a lab can show each event
  on demand, and load banners for what can break silently (a hook never called, a pool over budget, a baked part not
  found).
- **Prove the hook with an exaggerated value, then size by measured levels.** At default strength a gust tilted the
  rain 2 to 3 degrees and a steam plume added 2.4 grey levels: both read as broken. An 8x value proved each hook works;
  the final values were set by measuring the change on screen (lightning +24 levels on the sky, steam +6.6 in its
  plume). A lamp that "goes dark" must dim its own emission, not the light it casts on a poster: dimming the wash made
  the poster lighter.
- **Coupled events come from one queue.** When one event triggers another (a flash, then its thunder), the first
  writes a queue entry `{ at, ... }` the second reads, never two timers: the later one can then never fire before the
  earlier.
