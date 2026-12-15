# Performance: fewer objects, not fewer triangles

An endless scene gets hot because of how many objects it has, not because of their polygons. Spline's renderer
spends about 30 µs of main-thread time per visible mesh per frame, whatever the mesh's size. On a test scene, hiding
a 100k-triangle road changed nothing, while a 551-mesh car cost 8 ms per frame. So:

- Cutting polygons, or hiding geometry the camera can't see, saves almost nothing.
- Copies made with `cloneObject` or `spawnObject` are not instanced: each copy costs as much as a separate object.
- What pays off is merging many meshes that share a material into one custom mesh.

## Measure first

- **Measure the main thread, not the frame time.** On a 120 Hz display the frame time stays stuck at the cap.
  Instead, record the time from the rAF timestamp to a callback scheduled late in the frame, and keep its median
  over 3 s windows.
- **Rank the layers.** In one boot, hide one layer per phase (the hero, the sun's shadow, each pool, the far
  props) and rank them by how much the time drops. GPU utilisation doesn't separate the layers: it reads 85–96 %
  whatever you turn off.
- **Check the sun's shadow.** It can cost as much as the hero. Turn it off with `updateLight({ shadows: false })`
  from the editor DSL, then restart Play. Shadow props changed at runtime are ignored.
- **Make each fix one revertible setting** (`batch: true / false`) and compare A and B in the same session.

## Batch a static hero (a vehicle, a prop) at load

Use this when a hero is many meshes that only move as a whole.

1. **Keep out the parts that move or need their own pass**: wheels and their subtrees, glass and transparent films,
   lights that pulse.
2. **Read each remaining mesh while the hero stands still.** Call `getGeometry(id, { space: 'world' })`, take two
   readings and keep them only if they match.
3. **Bring the geometry into the hero's local frame.** Subtract the position, apply the inverse rotation and divide
   by the scale (multiply the normals by the scale).
4. **Merge by material asset name**, in chunks of 60k vertices or fewer:

   ```js
   const o = await spline.createObject('CustomMesh', { name: 'Hero batch ' + material, parent: hero.id, visible: false,
     vertices, normals, uvs, indices, material }); // material: the shared asset's name
   ```

5. **Swap visibility only once every chunk exists**: show the batches, then hide the originals.
6. **Keep a setting to switch it off.** If the build fails, show a banner and leave the originals on screen.

The run_code filter `select(o => o.material.name === 'X')` lists the meshes that use one material asset.
`getMaterial().usedBy` only gives a count.

Result on a 551-mesh car: 70 batches. Main-thread time dropped from 16.2 to 11.2 ms while driving. A close-up
differed by 2/255 on average.

## Batch a recycled pool (posts, bollards, spans)

A pool of N copies of a K-mesh template costs N × K objects. To shrink it:

1. **Make one custom mesh per material asset per pool**, holding N copies of every template mesh in that material.
2. **Rewrite a copy's vertices when it recycles to its next place.** For each vertex, `v' = at + R(S ∘ v)` and
   `n' = normalize(R(n / S))`.
3. **Send each changed mesh once per frame** through the vertex channel:

   ```js
   spline.updateObject(mesh.id, { geometry: { vertices, normals } }); // same vertex count and indices
   ```

4. **Add bounds keepers.** Six extra vertices forming two zero-area triangles at ±1e7 keep the mesh's bounds wide.
   Without them, the renderer culls a mesh whose vertices moved outside the bounds it computed when the mesh was
   created.
5. **Stretch spans (wires, rails) between two places** with a rotation (`atan2` on the gap) and an x scale of
   `gap length / template length`.
6. **Keep the clone path as a fallback**, behind the same setting.

Result on a pole pool and a bollard pool: about 180 cloned meshes became 12 batches (scene objects 923 → 755). The rewrites cost about 0.1 ms per frame,
and the main thread dropped from about 9.5 to 6.4 ms while driving. Check a full recycle cycle in Play for popping
and missing spans.

## Costly shader branches

- **Gate a costly branch behind a bounding sphere.** A road shader that traced a car's mirrored image for every pixel
  cost about 0.5 ms while driving. Running that work only for rays that pass within a 3 m sphere round the car (a TSL
  `If` inside a `Fn`, the outputs packed in one `vec4`) brought it back to the old, simpler reflection's cost, with no
  visible change. Keep the radius a uniform: setting it to 1e3 turns the gate off, so one boot gives the A/B.
- **A pass that puts many layers on screen at no measurable cost** (particle clouds, grass rings, fences, HUD
  canvases) is normal: the cost is per object, so one mesh with its placement in the vertex stage, written once,
  costs about nothing. Measure it by toggling its visibility in the same boot: two boots differ by more than the
  effect.

## Slower the longer it runs

- **Read every per-frame loop first**: nothing created per frame, every clock wrapped, beacons no-ops. Then a long run
  (7 to 8 minutes of autopilot, several km) logging objects, JS heap and main-thread time per second. A healthy scene
  shows a constant object count and a GC sawtooth with no growth.
- **Check the machine before the scene.** A slowdown blamed on the scene was an orphaned script at 100 % of a core for
  4 hours, plus other browser tabs at 50 to 85 % CPU. List the processes by CPU (`ps -Ao pcpu,etime,args -r | head`)
  before any A/B.
- **A step in main-thread time that then stays flat** (2.0 to 3.3 ms at one moment of a long run) is the machine's
  clock or thermal state, not a leak; a leak is a ramp.

## A/B inside one boot

- **Compare within one boot, alternating** (off, on, off, on, 3 to 4 s windows). Two boots differ by more than most
  effects: a second boot ran at 68 to 88 fps and decayed to 36 to 47 while the first held 120, because another
  instance of the document (the owner's preview) was running. A `stop()` that leaves the beacon running is the sign.
- **Mesh or arithmetic**: swap a layer's material for a flat colour. If the cost goes with it, it is the shader's
  arithmetic, not the mesh or its passes; then switch the shader's terms off one at a time. On a road shader, the
  flat colour cost the same as the road hidden, and no single term stood out (albedo noises +16 points, reflections
  and fog +12): a real cut means a visible simplification or a far LOD.
- **The document cannot lower the frame's cost itself**: overriding `devicePixelRatio` and resizing leaves the canvas
  at full size, and wrapping `requestAnimationFrame` does not throttle the renderer. The biggest saving is a Play left
  idle at 120 Hz: stop it after each lab round.

## Per-frame waste to look for

None of these showed at 120 fps on the demo machine; they matter on a slower one. An audit of an eight-block document
found:

- an array literal per obstacle box per frame (`for (const k of [-1, 0, 1])`): use a counted loop;
- one result recomputed by each reader (the rider's body anchors three times a frame, the obstacle list twice): cache
  it per frame or per pose, with a dirty flag;
- transforms re-sent unchanged (bones that stay at identity, about 22 `updateObject` calls a frame with the same
  transform): write once, or only on change;
- a DOM query per frame (`querySelectorAll('canvas')` to read a height): cache it, refresh on resize;
- shader terms computed then mixed at 0 (a fog at share 0, a feature at weight 0): skip them in JS when the material is
  built (`D.stones ? noise(...) : T.float(0)`);
- uniforms written every frame for a disabled effect: guard with its `on` setting;
- a lab hook's debug branch left in six materials (a `mix` and a `step` per pixel): remove or compile it out.
