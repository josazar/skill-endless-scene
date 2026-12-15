# Verifying in Play

## The loop

1. `run_code`: `stop();` then, in a separate call, `play();`. The document boots only once the Play view renders, so
   take ONE `take_screenshot` right after. That capture is often mid-load (road untextured, no rain): take a second
   one before concluding anything.
2. Judge on the second capture. Then `stop()`: an idle Play at 120 Hz heats the machine. A capture can also reboot
   the document (a second `script start` on the status beacon): a frame 2 s into a load shows a grey sky and missing
   objects. Read the beacon before reading a capture as a fault.
3. Captures are budgeted per task (a base of 3, one more per 4 edits, cap 8). Plan: one restart per send.

## First capture: measure the horizon

Sample a few rows of pixels across the frame: the background just above the horizon and the road just below.
Within ~5 levels per channel reads as a clean line. If the road is darker, raise `road.sky.fogGain` (or lower the
background); if it is lighter, the reverse. The background set in the editor and the background shown in Play differ
too (set #71aa9d, shown #5f948a): compare shown with shown.

## Debug views (a setting, one restart)

| Setting | Shows |
|---|---|
| `road.debug: 1` | masks: asphalt red, paint yellow, puddles blue, damp cyan, cracks black, kerb green |
| `road.debug: 2` | rough water red, sharp mirror blue |
| `road.debug: 3` | the cast shadow in loud green |
| `road.debug: 4` | red stripes every 2 m, a green ramp to 40 m (distances) |
| `rain.debug: true` | each rain layer opaque in its own colour |

An effect that does not show gets its mask drawn first: it tells "not drawn" from "drawn but too faint".

## When puddles vanish

The report is "the puddles disappear near the subject / under the bridge / under the lamp". Measure before any fix:
two guessed causes were wrong here.

1. **Pin everything**: freeze the ride (`WET_FREEZE`), pin the subject and the camera height, and keep the canvas
   size fixed between boots (it changed from 3024 to 1512 px and the camera height between runs: the runs did not
   compare). Play renders nothing while the Spline window is covered: rAF stalls and a lab hangs with no error.
2. **A mask of every term that changes the road after the water mix**, one loud colour each (dry band, light pools,
   ambient occlusion under a structure, the zone where the reflected ray hits a mirrored underside), swapped in per
   step. Sweep the whole loop every ~10 m before chasing one spot: one sweep found a second zone the first fix missed.
3. **A number per zone**: puddle-minus-asphalt luminance and the high-pass detail (RMS) inside puddles against the
   dry asphalt round them, by projecting the frame onto the road plane. A ratio near 1 is "no puddle". Plot it per
   distance from the camera: a crossing that follows the camera, not the subject, is a camera-distance effect.
4. **A / B / C in one boot**, one setting per variant, on the same frozen frame.

## Positions that must match an asset

Mirrored lamps, outlets, spray anchors, a cover footprint: each is a formula that must agree with a mesh built
elsewhere. Keep an offline test that samples the real asset (its recipe or its exported vertices) and compares, and
mutation-test it once (move one position by a few cm: the test must fail). Refresh the samples when the asset is
rebuilt.

## Reading numbers out of Play

The console is not visible from the MCP. The blocks call `wetBeacon(text)` for their status lines (`script start`,
`road scales ... 0 bad`, `materials: road ok`, `materials: rain ok ... (540 + 900 streaks, ...)`, a frame time every
3 s). It is a no-op; for a lab session point it at a listener on 127.0.0.1 (TEMP), and remove it before delivery.

## Iterating without a restart

`WET_ROAD.rebuild({ ... })` rebuilds the road material from the file's settings with some changed;
`WET_RAIN.set({ ... })` does the same for the rain. A lab hook that polls a local listener for a JSON round of
steps (`rebuild`, `rain`, a wait, a canvas grab posted back) turns variants into one Play run with no capture spent:
the page's largest canvas is the Play canvas, read it two animation frames after a change. `window.WET_FREEZE = t`
freezes the ride t seconds in, so variants compare on the same patch of road.

Merging a lab variant must start from the full settings: variants written against "the live defaults" silently
changed the road when the live document was an older one. And an override that names a key that does not exist
must fail (the blocks refuse unknown keys with a banner): two rounds were identical because a replace matched
nothing.

## Delivery checklist

- `check.mjs` passes on the exact document that is live (`get_html_content` to a file, compare with your copy).
- No TEMP line, no listener URL in the document.
- Play stopped.
