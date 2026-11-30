<!-- sub-skill of spline-endless-scene: read ../../SKILL.md first (shared rules, build order) -->
# Sub-skill: horizon (far layers as textured cards)

**Use for**: a skyline, mountains, a sky texture, a moon, any layer too far to show its own depth while the camera
travels. **Status**: draft from two verified demos (a curved city panorama behind an endless boulevard, a felt sky
card and a hanging moon behind a ride). TODO: a card builder script, a coverage check, a worked example with
`assets/skyline-example.png`.

## The one idea: a picture on a card, moved like the sky

A far layer is an image on a plane (or a shallow curved strip) that never travels with the pool. It only turns with
the camera's heading and drifts a bounded amount sideways, so it stays legible while the near world streaks.
[references/layers.md](../../references/layers.md) says which layers qualify: under ~2 px of own depth over the shot.

## Build

1. **Make the image** (or take the user's): a transparent PNG strip (about 3:1) on a low straight baseline, full
   tops and sides, a low long-lens eye-level view, the scene's sun direction, aerial perspective baked in (cooler
   and flatter than the near world), lower masses where the road's vanishing point falls. No sky pixels, ground,
   road, haze, people, text or logos. Sky: evenly lit, no stars, moon or vignette baked in (separate sprites). See [references/images.md](../../references/images.md) for getting it into the file.
2. **Size the card from the camera**: at distance `d`, a card of half width `w` covers the view while
   `yaw + half horizontal fov < atan(w / d)`, with `yaw` the largest heading the camera reaches (bends, cuts, orbit).
   Add a margin of 25 %. Height: the angle above the horizon it must fill, plus a skirt below the fog line.
3. **Curve it for a turning road**: a strip on an arc around the camera keeps its distance constant through a bend.
4. **Fog**: the fog colour equals the colour behind the far card (its mean near the horizon, or the background with
   `useBackgroundColor`). A different fog colour turns the card into a cut-out. Fog the card's lower edge where the
   moving district hides it.
5. **Drive it from the ride document**: the card's yaw equals the track heading; its sideways offset is the track's
   lateral offset, clamped. The road sub-skill's `ride.js` does this for its `Horizon Gardens` group.

## Rules

1. **Split by contact, not by distance**: a silhouette with no visible support goes on the card; a tower whose foot
   meets a sidewalk, a bridge end, a greenhouse roof goes on a moving piece as geometry with the image cropped onto
   it by UVs (front face plus a side return), its foot sunk into a plinth and its roof joint covered by trim.
2. **Crop the card to the silhouettes**: no painted asphalt, no bridge ends, no near objects in the image.
3. **Tile a sky texture, don't stretch it**: use it as detail over a gradient (multiply, mean ~1) so the horizon
   still equals the fog colour.
4. **Check the colour of image textures in Play**: a texture loaded by the document can be decoded twice and come
   out darker and more saturated; measure the rendered colour against the image, then correct in the shader.
5. **Re-check coverage every time the camera's range grows** (a side shot needs the half fov plus its yaw).

## Verify

From the shot camera: the card's edges out of view at the largest yaw, no hard line where it meets the fog, its
colour against the source image, and in a bend, the card turning with the road without sliding over a moving tower.
