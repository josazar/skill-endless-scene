# The water model

Everything below is in `blocks/road.js`, settings `road.wet`, `road.ground`, `road.detail`. Units: metres. The road
runs along +x, centre line at z = 0, +z to the right of travel; the shader reads u = x + distance.

## Masks, in order

1. **Layout**: asphalt (|z| < halfWidth), kerb, sidewalk, beyond. Paint: a yellow centre pair, white edges, dashed
   lane lines (`dash` of every `dashEvery` m). Paint wears by whole Voronoi cells (`chipVor`): smooth noise reads as
   camouflage, flakes read as paint.
2. **Asphalt albedo**: two grain noises, clump and mottle fbm, then aggregate: thresholded speckle stretched along the
   road (`aggScale` [50, 120] per m) and faded per axis where a pixel spans its cell. Seen grazing from a low camera a
   pixel spans ~1 cm along x at 3 m, so isotropic 2 cm grain faded to nothing. The aggregate factor is clamped
   (0.45 .. 1.8): unclamped at x3.5 it drove the albedo negative (crushed black).
3. **Water field**: a domain-warped fbm stretched along the road (`puddleScale` 0.2, `puddleStretch` 5, `warp` 0.9),
   plus a bias in the four wheel ruts (`rutWater`), the gutters, the open cracks (`crackWater`), the paint edges
   (`laneRunoff`) and an optional extra on the left lanes (`leftWater`). `puddleCover` 0.71 puts 23-30 % of the near
   road under water, in broken streaks. `rutWater` 0.3 joined the puddles into stripes along each wheel path:
   keep it near 0.12. `ragged` breaks the waterline with fine noise; `halo` is the soaked ring round each puddle.
4. **Gloss**: the film's base gloss, polished ruts, sheen patches (0.5-1.5 m of thin standing film), long glossy
   streaks far away (`farStreaks`), less on paint and patches, 1 in the water.

## Film and water

- The **film** (wet asphalt) mirrors a blurred, slightly raised sky, weighted by `film` (near) / `farFilm`, by an
  uneven field (`filmVar`) and by `distGain` (`mirrorNear` 0.9 under `mirrorFrom` 2 m, `mirrorMid` 0.3 past
  `mirrorTo` 6 m).
- The **water** mirrors the true reflected ray (capped at `waterMax`, tinted `waterTint`).
- The two are shaded apart and mixed by the water mask. Mixing the inputs instead (gloss, sky) lit every half-covered
  edge pixel with the film's bright sky at water strength: a rim round every puddle.
- **Fresnel floors**: real Fresnel at 0.5-1 m eye height is ~0.03 under the camera, so the near film is dead.
  `fresnelFloor` (film, scaled by the sheen patches) and `waterFloor` (puddles) are a painterly minimum.

## Roughness

`wet.rough`: a slow selector field (`selScale`) keeps `sharpShare` of the deep puddles as sharp mirrors; everywhere
else `rgh` (0..1, varied by `vary` / `fieldScale`, fading by `farDrop` from `farFrom` to `farTo` m) jitters the
reflected ray's elevation by `stretch` rad and its side by `spread`, per cell of 1/`streakX` x 1/`streakZ` m.

- A smooth value-noise jitter at 6 cells/m shifted whole rows together: wavy horizontal bands, not blur.
- A hash per cell gave the right speckle from a 1 m camera and blocks from 0.2 m. Value noise at the same cell size
  works at both.
- `contrast` compresses bright reflections where rough (lamps lose their punch); `see` weakens the mirror where rough
  so the asphalt shows through; `subjectSoft` widens the mirrored subject's edge.
- Debug: `road.debug: 2` paints rough red, sharp blue.

## Rain on the road

Ring ripples (3 cell scales, `ringShare` of cells active) tilt the puddle normal, wind ripples on top, runoff
streams along the gutters, splash crowns flash on the water (`drops`, and `dropsDry` on the film), glints on wet
stone tops near the camera (`glints`, `glintLo`).

## Tuning order (what moved the look, in a judge loop against a reference)

1. Black point by albedo (`ground.asphalt`, `asphaltLight`), never by the mirror.
2. What the water mirrors: give the environment darks and brights (city occluder band, decks, lamps, windows); a
   bare sky gives a flat grey road whatever the gloss.
3. Puddle share and shape (`puddleCover`, `puddleStretch`, `rutWater`), then the rough share.
4. Matte vs shiny: `film`, `filmGloss`, `farGloss`, `sheen`, `darken`. Lowering only the film made the road darker,
   not matte (median luma 48 -> 28 against a target of 52): the film was its main light source.
5. A dark square in the road after an albedo change: the repair patches keep their own colour; scale it with the
   asphalt or leave `patches` at 0.
6. Check a judge's measuring box against the reference's content before chasing its numbers: one box sat on cars and
   walls in the reference, not road, and cost seven rounds.
