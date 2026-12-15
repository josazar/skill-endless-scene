# Exposure, bloom and the final image

The last step of the pass: the frame's tones, the bloom on the highlights, and the screen effects (grain, vignette,
lens streaks). Do it **in Play, not in the editor**: Play renders brighter than the editor's capture camera, and the
native bloom acts only in Play. On a lantern-lit coach, ten judge rounds were scored in the editor without bloom;
the first Play capture then clipped the lantern panes, turned the windows neon and the black lacquer brown.

## Tones first

- **Measure, then change**: median and 99th-percentile luma of the frame and of the subject, at the same canvas size
  and camera, against the reference if there is one. A night storm street went from median / p99 76 / 162 to 67 / 180
  against a reference at 50 / 209: darker midtones, brighter peaks. A comparison across canvas sizes is indicative
  only.
- **Lower the diffuse midtones, protect the bright reflections**: a separate curve in linear light on the diffuse
  part of each custom material (not on its reflections) darkens the frame without killing the highlights that make
  it read wet and lit.
- **Fix exposure before colour**: a clipped region turns every colour saturated and hides the real tint.
- **Clipping check**: count the pixels at 255 in the subject and in each glow; an effect that adds light on a pale
  surface clips first ([faked-light.md](faked-light.md), "Blending").

## Bloom: the native page effect

The native bloom is a page effect set through `run_code`; it lives in the Spline file, **outside** the HTML-content
document:

```js
fx('bloom', { intensity: 0.26, opacity: 0.8, luminanceThreshold: 0.54, luminanceSmoothing: 0.28, blurScale: 0.84 });
```

- **Keep that exact command in the project's notes**: a rebuilt or duplicated file, or a fresh document, does not
  carry it, and nothing in the document reports its absence.
- **Highlights only**: the values above left the median luma unchanged at five stations and lifted only the
  brightest details (lamps, lens cards, wet glints). Intensity 0.45 washed another scene's whole frame (background
  196 -> 205); it was reverted.
- **Check with one isolated A/B** in the same boot (bloom off, on), comparing the median and the top percentile.
- Glows that must stay shaped (a lamp's round halo, a brake lamp) are drawn in shaders; the bloom only softens their
  peaks.

## Screen effects: never sample the viewport

A transparent screen quad that reads `viewportTexture` gave a black frame in Play with a WebGPU
`currentPass.end` error, and a material reading the scene depth (`viewportDepthTexture`) breaks Play the same way
under the temporal AA. A grain, vignette or lens quad draws its own pattern and blends it; it never copies the frame.
Every screen quad: depth test off, fog off, no shadow, hidden when its level is 0.

## Grain and vignette

- **Darkening grain only.** A grain with a light share lifted the tones under 20/255 by +3.6 (+9.4 at x 6): milky
  blacks. Darkening only (`dark` 0.3, `light` 0) changed tones under 20 by -0.1, 80 to 130 by -1.4, over 130 by -2.1.
- **Temporal AA keeps about a sixth of a 2 px grain**: a gain that looks right in one frame is invisible in Play.
  Sweep the gain live with a lab hook, grab PNG frames, and compare the high-pass RMS of flat areas per tone band
  with and without the grain.
- **A level read from the scene drives the screen effects, not the scene**: a smoothed estimate of the light at the
  subject (0.77 in the open, 0.35 under a covered gallery) set the vignette and the grain amount; the scene's own
  exposure stayed native. A screen effect that tries to re-expose the frame fights the tone mapping.

## Lens, shutter and streaks

- **Lens streaks on lamps** are camera-facing additive quads, depth-tested ([faked-light.md](faked-light.md)), not
  a full-screen anamorphic pass.
- **Diffusion on lamp cards, a little chromatic shift on peripheral details, a directional "shutter" on near detail
  at speed**: local terms in the materials that need them, bounded, never a constant RGB shift over the frame.
- **A screen line or streak competes with the scene's own streaks**: speed lines at alpha 0.16 were lost among rain
  streaks; x 1.6 read as subtle, x 2.4 as clear. Sweep the gain live and judge at 1:1.

## What not to change in this step

The camera, the subject's materials and the scene's geometry. If a tone problem comes from a material (a surface
that is too bright everywhere), fix its albedo in its own pass, then come back.
