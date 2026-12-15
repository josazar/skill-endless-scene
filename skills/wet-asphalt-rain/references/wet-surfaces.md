# Wet surfaces beside the road

The road's shader carries most of the wet look. The objects beside it (cars, concrete structures, metal fittings)
read dry or plastic unless their own materials carry water too. These are shader-side recipes that held in a full
scene; lights and exposure are out of scope.

## Concrete and metal structures

- Water leaves a structure at a few places (expansion joints, post bases, drains, panel lines), and everything wet on
  it follows from there: dark wet patches round those places, drip streaks running down from them along gravity,
  mineral deposits and tide marks at the bottom, rust bloom under steel. Place them from the same outlets the runoff
  uses ([cover-and-runoff.md](cover-and-runoff.md)): stains and pours that disagree read as decals.
- A soffit (the underside) is wet and sooty, darker toward its centre, with a cool return from the wet road below.
  Measure its tone in Play: it is also what the puddles under it mirror.
- Grazing glints on wet concrete and metal are broken into short streaks, never a continuous band.
- Vary the repeat: rust and stains repeated at one period read as a pattern along a long structure.

## Cars

- **Body**: moving reflections of the sky and of the facades, softened (restrained skyline bands; strong, sharp
  bands read as chrome), droplets beaded on the horizontal panels, darker grime on the sills and arches, seals and
  door seams darker than the paint.
- **Glass**: a simulated cabin behind it (depth and a dim interior), restrained window reflections, drops that travel
  down the glass. Glass with no cabin reads as a black block.
- **Lamps**: wet lenses segmented, a soft halo; the halo is light, not water: out of scope.
- **Wipers** that sweep in bursts sell the rain on a car seen close; leave the baked blades out where animated ones
  replace them.

## Traps

- **A JS number added to a TSL node** made a string, not a node: the car bodies vanished with no error, while trim and
  reflections still drew. `check.mjs`'s stub throws on a node used as a number; give any new material the same stub.
- **Spline refuses a CustomMesh over 60 000 vertices** in Play: a detailed car batch hit it. Use exposed faces only
  on solid panels, or split the batch; test the vertex count offline.
