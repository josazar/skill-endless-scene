# Reflections without a reflection pass

There is no reflection probe or screen-space reflection to switch on for a custom material, and a mirrored copy of
the scene doubles the cost. A glossy surface's shader builds its own reflected ray and asks what that ray sees.
Three tiers, cheapest first; most scenes need the first two, a close-up hero needs the third.

The wet road (film, puddles, roughness, the mirror's Fresnel floors) is the `wet-asphalt-rain` skill's: its
`references/reflections.md` holds the full analytic environment and the capsule code for a road. This page is the
general method, for any glossy surface (a floor, a car body, wet cloth, glass).

## Tier 1: the world, described analytically

The shader traces its reflected ray against a description of the world in shader code: the sky (the same function
as the visible sky, with the same clock, so clouds drift together and a flash in the sky flashes in the reflection),
an occluder band for the city's darks, decks and bridges as planes with a centre line, lamp rows, car lamps, lit
windows.

- **Reflected lamps come from the code that places the real ones** (same centre line, spacing, phase, height), and
  an offline test shoots ideal reflected rays at the real lamp positions; a shift of a few centimetres must fail. A
  reflection that does not line up with its lamp is worse than none.
- **Trace in world space, in each object's own frame.** Traced in a bent road's coordinates, mirrored lamps landed
  2.4 to 3 m off their real axes in a curve (none on the straight). One world ray, projected into each reflected
  object's transform (grade and curve included).
- **A mirrored structure takes the colour the real one shows in Play.** A soffit mirrored as a guessed near-black
  made the reflections under it read +7 levels over the ground around; the colour sampled from a Play capture gave
  +25 to +30. Sample, don't guess.
- **Cost**: switching the mirrored decks, towers, cars and windows off one at a time moved GPU use within noise.

## Tier 2: the subject as capsules

Up to ~16 capsules (segments with a radius) from the subject's solved pose, written each frame into uniforms (two
vec4 per capsule). For each, the shader finds the closest approach between the reflected ray and the segment;
coverage is a soft step on the radius whose edge **widens with the ray's length** (and with the surface's
roughness); the nearest covering capsule gives the colour: its albedo under the scene's light x ~0.8.

- **Colours are sampled** from flat areas of a Play capture under the scene's light, brightened a little: estimates,
  not texture reads. Publish them with the capsule names, and keep a fallback colour per capsule for a boot where the
  subject has not published yet; keep that fallback equal to what the subject publishes.
- **Anchors are world positions, checked once**: print one capsule and compare it with the contact shadow's
  position. A frame offset shows as a reflection beside the subject.
- **Read the pose the subject solved this frame**, never a polled object position (a 10 Hz poll put wheel contacts
  14 to 19 cm off in turns).
- No measurable GPU cost on the night street. It reads as a soft coloured shape that moves with the subject: right
  for rough or distant water, a blob for a close mirror.

## Tier 3: the subject's mesh, ray-cast on the CPU into a small texture

When the subject is large in frame over a sharp mirror, capsules read as blobs. The method that held:

1. **At load**, read the subject's geometry (`spline.getGeometry(name, { space: 'local' })`) and its texture
   (`spline.getTexture(name)`), copied once into a 512 x 512 canvas so its pixels can be read. Bind each vertex to
   its two nearest bones (distance to each bone segment, a blend weight from the difference), so the CPU can skin it.
   Read the texture **before** any custom material replaces the subject's own: afterwards `getTexture` no longer
   finds it.
2. **Each frame**: skin the vertices with the bone matrices the rig already computed; build a **virtual eye mirrored
   under the ground** (the camera's eye with its height negated), aimed at the subject's hips; for each triangle,
   project, take its screen bounding box, and for each pixel of a small canvas (144 x 192) intersect the pixel's ray
   with the triangle, keep the nearest hit (z-buffer), write the texel colour from the interpolated UV. Board,
   wheels and other rigid parts are added with their own transform and a flat tint.
3. **In the ground shader**, project the reflected ray into the virtual eye's frame (three vec4 uniforms: forward
   with the zoom, right, up), sample the canvas texture there, and use its alpha as the subject's coverage and its
   colour (decoded to linear, lit by the light at the subject) as the radiance. The capsules stay in the shader as
   the result when the texture is off.
4. **Fallbacks, in order**: the texture cannot be read (no image, a format the canvas cannot take, a material already
   replaced) -> a flat colour per bone from the capsule palette; any error while drawing -> the capsules, and the
   error is shown; nothing hit -> the capsules.
5. **Budget the main thread.** Redraw every frame while a draw costs under ~9 ms, otherwise at most every ~32 ms
   (about 30 Hz). Time each draw (`performance.now()`) and publish it. A key toggles it for an A/B in the same boot.

What is measured and what is not: the draw time is self-reported per frame; its total main-thread cost was never
isolated against the capsules in one boot (the scene that carried it read 4.0 to 4.5 ms main-thread p50, another
build of the same street without it 2.3 to 2.5 ms, but those were different scenes). Measure it in your scene with
the toggle, on and off alternated within one boot ([measure.md](measure.md)), before keeping it.

## Reflections on other surfaces (a car body, wet cloth, glass)

A glossy surface that is not the ground traces its reflected ray against a handful of **oriented boxes** refreshed
each frame from the CPU: the four nearest vehicles and their cabins, the building blocks along the street, the
nearest four deck spans, the six nearest lights (22 slots held). Each box is a centre, half sizes, a yaw (cos, sin)
and a type id. The shader does a slab test per box, keeps the nearest hit, and colours it by type (paint by vehicle,
lit windows in bands on buildings, a ribbed soffit with a lamp line, lamps as small emissive boxes, lamp lenses at
the ends of vehicle boxes). Below the horizon the ray hits the ground plane (asphalt with a lane stripe); above it,
the shared sky. Pick the boxes by distance to the subject on the CPU, never by testing every object in the shader.

## Reflections that vanish

When a reflection disappears in one place (near the camera, under a structure, under a lamp), measure before fixing:

- **Contrast, not brightness**: a reflection is visible by its difference from the surface around it. Measure
  reflection-minus-surroundings luminance (and the high-pass detail inside it) in masked regions, as a **curve per
  camera distance**, with the subject, the camera, the ride and the canvas size pinned. On the night street, puddles
  20 to 45 levels darker than the film at 6 to 20 m turned brighter than it near the camera, crossing zero at a few
  metres: a camera-distance effect, not the subject.
- **Test one hypothesis per mask colour, in one run.** The obvious cause (the occluder band in the mirrored sky)
  was tested and was wrong: a taller band darkened the far puddles and left the crossing where it was.
- **Any term applied after the mix can erase it**: a dry band under a deck that replaced the water, a light pool
  added on top of everything, a mirrored structure too dark. Spare the reflecting material in each such term, and
  sweep the whole route with a mask of every darkening and lightening term before chasing one spot.
