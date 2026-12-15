# Shadows drawn in shaders

An unlit custom material receives no engine shadow, and the engine's shadow maps are the costliest thing a light
does. So the subject's shadows are drawn by the materials they fall on, from the same capsules the reflection uses,
along one published light direction.

## The light direction, published once

One block publishes the key's direction (`light()` returning a world vector toward the light, or null) each frame;
every shadow term reads it. A deck shadow that assumed "the directional light aims at the origin" was never measured
and disagreed with the ground's cast shadow. Until the block has published, use the settings' direction, the same
one the sky and the real directional light use ([faked-light.md](faked-light.md), "One key direction").

## Contact shadow

Three terms, multiplied into the receiving surface's base colour **and into its reflection** (a contact shadow that
leaves the mirrored sky bright under the subject reads as a hole):

1. a wide soft ellipse under the footprint, oriented by the heading (strength ~0.6);
2. a tight super-gaussian core under the wheelbase or the feet (strength ~0.9);
3. a spot under each wheel or foot (radius ~5 cm).

Place them from the subject's solved anchors each frame (they follow its lateral motion, yaw and flips), and fade
them with the height off the ground. From a chase camera the subject hides most of it; from a low camera a dark band
shows under the wheels. Judge it from the camera it will be seen from.

## Cast shadow on the ground

Each casting capsule is projected along the light onto the plane through the ground point; the 2D distance to the
projected segment gives the occlusion, `1 - smoothstep(0.7 r, 1.3 r + 0.08 t, d)`, where `t` is the distance toward
the light: feet sharp, head soft. The strongest capsule wins; halve it in the air.

- **Strength for a dark ground**: at 0.5 the shadow did not read on dark wet asphalt ("no shadow at all"); 0.9, with
  the board added as one flat capsule along its centre line, read clearly behind the subject.
- **Debug it in a loud colour first** (one frame): it shows the shape and where it falls before anyone judges a
  strength.

## Shadow on a small surface (a deck, a seat, a table)

A tall caster over a small surface under a high light covers almost all of it: the body covered 76 % of a
skateboard's grip, which read as an evenly darker grip, not a shadow. Weight each capsule by its height toward the
light, `cover x mix(1, 0.15, smoothstep(0.05, 0.6, t))`: overcast contact shadows, 22 % of the grip, two foot-and-shin
shapes with lit grip between. Add a contact darkening within ~4.5 cm of the feet, and fade it out when the surface
turns over.

The receiving surface's own albedo caps what any shadow can do: a black grip at 45 to 55 grey levels had no room to
show one. If the shadow must read, the surface must be lighter: that is a material choice for the user, not a
shadow setting.

## Cutouts and effects in the shadow pass

- **The shadow pass does not read `opacityNode`.** A cutout drawn in the fragment stage (a leaf card, a fence, a
  sign) casts its whole quad unless `material.maskShadowNode` carries the same mask: square shadows under every
  card.
- **Effects never cast**: mist, spray, glows and screen quads get `castShadow = false`, and their
  `castShadowPositionNode` collapsed (all vertices to one point) so no shadow pass draws them.
- **Thin or drop shadows by distance** with `castShadowPositionNode` (collapse far instances) rather than leaving
  every far card in the shadow map.
- A `maskShadowNode` on a mesh that casts nothing is dead code: remove it when shadows are off.

## When an engine shadow is still the right call

Keep the directional light's shadow when the subject must shadow native geometry it does not own (a car on a lit
showroom floor, a character on editor-made stairs) and the frame time allows it: measure it on and off in one boot
([measure.md](measure.md)). Under an overcast or night key, a hard sun shadow reads wrong anyway; the soft shader
shadows match the sky.
