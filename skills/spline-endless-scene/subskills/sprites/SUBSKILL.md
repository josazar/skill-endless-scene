<!-- sub-skill of spline-endless-scene: read ../../SKILL.md first (shared rules, build order) -->
# Sub-skill: sprites (2.5D cut-outs from generated images)

**Use for**: a character, a rider, trees, props or a moon as flat images in a 3D scene, a "paper theatre" or
stop-motion look, a hero seen mostly from one side. **Status**: draft from a verified demo (a cut-out rider puppet
with pedalling loops and turned views, sprite trees on scrolling banks). TODO: keying and atlas-layout scripts
(Node, no packages), the sprite material as a document snippet, an offline check of the layout table.

## When a sprite beats a mesh

The camera sees the subject from a narrow range of angles (a chase camera behind a rider, trees passing at the
side), and the image carries the style (felt, paint, paper) better than a material would. Outside that range, use
turned views (below) or a mesh.

## Pipeline

1. **One sheet per subject**, all parts at the same scale, on a flat chroma green, from the camera's angle: parts
   separate (body, each leg, vehicle, loose accessories) so they can be rigged. For trees: kinds x sway frames.
2. **Key to alpha** and find the parts by connected components; write a **layout table** (rect, pivot, foot point
   per part or frame) by script, never by eye. Align frames on the foot so they don't jitter.
3. **One texture for all parts**, read by a sprite material that picks the rect: alpha cut-out, the same mask in the
   shadow pass (`maskShadowNode`), so shadows have the part's shape.
4. **Rig**: each part a plane under a pivot Empty at its joint; the document animates the pivots. Planes a few units
   apart in depth for overlap and parallax.
5. **Life**: frame loops at a low rate with a per-instance phase from a coordinate that does not scroll (world x, not
   z on a treadmill); a 12 fps "boil"; squash, sway, a travelling wave on soft parts.

## Rules

1. **Warp or cut**: soft parts (scarf, hair, pompom) bend as one piece with a warp; rigid parts that move far
   (a swinging lantern) are erased and redrawn turned (two lookups). A warp inside a tight rect clips; a cut through a
   soft part shows a seam.
2. **Explicit mip level**: when the lookup coordinate switches per pixel (atlas rows, dithers, bends), sample with a
   level computed from the smooth coordinate, or the GPU picks the smallest mip and flashes the sheet's average.
3. **Volume without a mesh**: bulge a normal from the alpha gradient at a few radii and paint the light in the shader
   (rim on the key side, darker contour on the shadow side). Mark the "cut ends" of parts cut in the picture itself
   (a scarf at the neck), where bevel and rim must not apply.
4. **Turned views** come from the same sheet as reference: generate the two bounding views first, then the halfway one
   with both attached. Check which side a view is by the road's direction in a capture, not by the prompt's words.
   Switch with thresholds plus hysteresis, and force the switch when a fast swing changes side.
5. **Measure sizes between views** with forced poses at the same camera and instant; rescale per view and anchor on
   the contact point (the wheel, the feet).
6. **Dither thresholds** compare as `step(threshold, hash)` with the hash in [0, 1): an exact 0 leaks.

## Verify

Frozen mid-loop and mid-switch frames from the shot camera; a fast swing both ways; the shadow's shape; the rendered
colour against the sheet.
