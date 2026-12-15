# A motion reference from an image-to-video model

An image-to-video model (Seedance 2.5 was used) animates a clean render of the rigged character. The video is read
for **timing and weight shifts**: when each event happens and how long it holds. It is not retargeted onto the bones:
generated motion drifts in stance and props (the board flipped at the pop, the stance opened to face the camera).

## The start frame

- Pose the character in the bench's most common pose (`SAVE=cruise` on `ik_bench.py` writes `pose_cruise.blend`),
  then `render.py pose_cruise.blend out.png toeside_tq`: EEVEE, 1280x720, plain grey floor and sky, one sun, full
  body with margin (5 m away at 50 mm for a 1.75 m character; 3.7 m cut the head off).
- The `back` view (behind the character at 6.6 m, aimed at 0.8 m) shows the push foot and the knees over the deck.
  Pose the start frame with bent knees: a straight-legged cruise reads as a character standing too low in its clothes.
- Stand-in props need a base colour on their material: EEVEE renders viewport colours as white.

## The prompt (a template)

> Motion reference for animating this exact 3D character. The [character] [action] across an empty plain grey studio
> floor. The camera tracks smoothly alongside at the same speed, eye level, keeping the full body [and the prop]
> centred and in frame the entire time; no cuts, no zoom. Sequence: [event 1]; [event 2]; ... Natural weight shifts,
> arms loose for balance, head looking ahead in the direction of travel. Keep the outfit, proportions and the plain
> background unchanged. No other people, no text.

A tracking camera keeps the body large and in frame; a static camera loses the character within a second. 10 s at
720p held identity and outfit for the whole clip.

## Reading it

```bash
ffmpeg -v error -i clip.mp4 -vf "fps=4,scale=320:-1" frames/f_%03d.png
```

Lay the frames out 8 per row with their time (`(i + 0.5) / 4` s) and write an event table. Measured on a skate
clip (24 fps, 10 s):

| Event | Duration |
|---|---|
| push stroke (foot down, push, foot forward) | about 0.7 s |
| drop into a crouch | 0.25 s |
| carve, per side | about 0.5 s held |
| deepest crouch to pop | 0.25 s |
| air | about 0.5 s |
| landing absorb | 0.4 s |

These become the blend times between the bench's poses in the scene. Without a file, the page's own video element
can be paused and seeked (`video.currentTime = t`) and each frame captured, but the file gives exact frames.

## Real clips instead

Short screen recordings of skaters (a game, a tutorial) give the same events with truer physics than a generated
clip: read them the same way (frames at 4 to 8 fps, a sheet, an event table). Measured on two: push cycle about
1.2 s with a strong forward lean; ollie = 0.1 s crouch, pop, knees tucked high with the board under the feet, about
0.5 s of air, landing into a crouch. Use them for timing and the shape of a move; the procedural moves in
`spline.md` then make it at any speed.
