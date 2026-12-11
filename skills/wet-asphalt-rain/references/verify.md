# Verifying in Play

## The loop

1. `run_code`: `stop();` then, in a separate call, `play();`. The document boots only once the Play view renders, so
   take ONE `take_screenshot` right after. That capture is often mid-load (road untextured, no rain): take a second
   one before concluding anything.
2. Judge on the second capture. Then `stop()`: an idle Play at 120 Hz heats the machine.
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
