# The subject contract

The road and the rain never look at the subject's meshes. They read one object on `window`, in metres, world
coordinates (y up from the road surface at 0; scene units / `core.unit`):

```js
window.WET_SUBJECT = {
  names: ['deck', 'legL', ...],          // fixed list, at most 16; a new array (not a mutated one) when it changes
  colours: { deck: '#2d6874', ... },     // sRGB albedo as the part reads under the scene's light
  cast: ['deck', 'legL', ...],           // optional: the capsules that cast a shadow (default: all)
  splash: { torso: 1.4, head: 0.4 },     // optional: share of the body drops per capsule (default 1)
  capsules: () => [[a xyz], [b xyz], radius, on] per name, same order (one reused array is fine),
  wheels: () => null or [[x, z] rear left, rear right, front left, front right],   // ground contacts
  speed: () => m/s,                      // optional: the ride speed (the road flows at it); else core.speed
  air: () => m off the ground,           // optional: fades shadows, stops the spray, bursts it on landing
  light: () => [x, y, z] toward the light or null,   // optional: the cast shadow's direction
};
```

Rules learned building it:

- **Publish from your own solved pose, not by reading the scene.** A rigged character computes its joints anyway:
  write the capsules from them each frame. Polling objects through the bridge (`findObjectByName`) is asynchronous
  and lags; it is fine only for a rigid group polled ~10 Hz.
- **World positions, checked once**: print one capsule and the footprint the road derives from it; a frame offset
  (the group's local origin) shows as a reflection beside the subject.
- **Group origin**: a group made from parts sits at the centre of its content, not at 0. Measure the capsules from the
  group's position after grouping (the subject block reads it once).
- **Keep the names stable.** The road caches the colours by the `names` array; the rain allocates the body drops by
  it. Renaming a capsule silently moves drops and colours.
- **Pivot of an orbit camera**: the road's orbit measures its start from the subject's footprint. It waits up to 2 s
  for `capsules()` to report one; a subject that moves itself into place later than that leaves the orbit pivoting
  round the old spot.
- **Rigid subject from primitives**: `blocks/subject.js` builds the contract from `config.subject.capsules` (local m,
  x forward, y up from the road, z right), animates an optional weave, lean and bob, and owns the group's transform.
  Skip it (`subject: false`) when your own code moves the subject; publish `WET_SUBJECT` from that code instead.
