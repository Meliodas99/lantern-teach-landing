# Hero parallax — layer prompt pack (Nano Banana Pro)

**Rewritten for a 1000-character prompt box.** Every prompt below is one
complete, self-contained paste — anchor already folded in, already counted.
Do not add anything to them.

Eight layers, back to front. Generate them **in order**.

Aspect ratio **16:9**, largest size offered. Save into this folder with the
exact filenames below.

## The compression

The long style anchor is gone. What replaced it is the short tag string that
ends every prompt:

> `Ghibli-style painted background, soft brushwork, no outlines, sunrise light
> from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.`

That is ~150 characters instead of 633, and it holds the world together
because it carries the four things that actually travel between layers:
**style, light direction, palette, and the negatives.** Everything the long
version added beyond that was描述 the model was already inferring.

Keep that tail **identical** in all eight. It is the consistency mechanism now.

---

| # | File | Background |
|---|---|---|
| 01 | `01-sky.png` | opaque |
| 02 | `02-clouds-far.png` | transparent |
| 03 | `03-hills-far.png` | transparent |
| 04 | `04-schoolhouse.png` | transparent |
| 05 | `05-trees-mid.png` | transparent |
| 06 | `06-field.png` | transparent |
| 07 | `07-grass-fg.png` | transparent |
| 08 | `08-teacher.png` | transparent |

---

### 01 — `01-sky.png`   (opaque · re-roll, fixes the baked-in horizon)

```
An empty sunrise sky filling the entire frame from the very top edge to the
very bottom edge. Pale peach and cream near the bottom, warming upward into
soft apricot, cooling to dusty blue at the top. A low warm sun in the lower
left, glowing softly across the left side. CRITICAL: no land, no ground, no
field, no hills, no horizon line anywhere. Open sky visible below and around
the sun — the sun floats in clear sky and does not rest on any surface. Sky
and nothing else, edge to edge. Opaque, full bleed.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

If it still paints a horizon after 2 tries, try replacing the first sentence
with `Looking straight up into an empty sunrise sky` — that breaks the
sunrise↔horizon association. Still stuck? Send me the best one **with** the
land and I will crop and extend the sky myself. Do not burn ten rolls here.

---

### 02 — `02-clouds-far.png`   (transparent)

```
A band of soft painted cumulus clouds across the middle third of the frame,
lit warmly from the left, undersides catching peach and gold, tops soft
cream. Distant, hazy, gentle — far-away weather, not dramatic storm clouds.
Clear empty gaps between the cloud masses. Nothing else in the frame: no sky
colour, no land, no horizon. Isolated on a fully transparent background,
real alpha, PNG.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

Check the alpha is truly empty between clouds, not filled with pale sky.

---

### 03 — `03-hills-far.png`   (transparent)

```
A row of distant rolling hills far away, running horizontally across the
lower third of the frame, tops forming a soft undulating line. Hazy with
atmospheric distance — desaturated dusty sage-green and soft blue-grey,
paler and cooler than nearby land, lit from the left. Simple soft masses, no
individual trees, no detail. Nothing at all above the hilltops. No sky, no
ground below. Isolated on a fully transparent background, real alpha, PNG.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

Check: hills read **pale and cool**. If they come back saturated green they
will jump forward instead of receding.

---

### 04 — `04-schoolhouse.png`   (transparent) ← the story beat

```
A single small charming rural primary school building, front view at a
slight angle, standing alone. Two storeys, warm terracotta and clay-red
brick, gently pitched roof, a modest little bell tower on top, rows of small
warm-lit windows, simple front entrance with steps. Welcoming in scale, not
grand or institutional. Low warm sunrise light from the left. CRITICAL: the
building only — no ground, no grass, no path, no sky, no trees, no fence,
nothing beneath or around it. Isolated on a fully transparent background,
real alpha, PNG.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

Regenerate if it arrives standing on a patch of grass — it has to sit *on*
the field layer.

---

### 05 — `05-trees-mid.png`   (transparent)

```
A scattered row of full leafy deciduous trees at middle distance, spread
across the width of the frame with clear gaps of empty space between them,
canopies soft and rounded. Warm sage and olive foliage with amber highlights
catching low light from the left. Painted softly, no individual leaves. Trees
occupy the lower half; everything above the canopies is empty. No ground, no
grass, no cast shadows, no sky. Isolated on a fully transparent background,
real alpha, PNG.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

Check: real gaps between trees — the hills behind must show through.

---

### 06 — `06-field.png`   (transparent)

```
A broad open field of ripe golden wheat and dry meadow grass seen from a low
viewpoint, filling the bottom half of the frame and receding gently to a soft
line across the middle. A narrow pale dirt path curves through it from the
bottom of the frame toward the centre distance. Warm honey gold and wheat
tones, soft amber highlights, lit from the left. The entire upper half of the
frame is completely empty — no sky, no trees, no buildings, no hills.
Isolated on a fully transparent background above the field, real alpha, PNG.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

---

### 07 — `07-grass-fg.png`   (transparent) ← the one most likely to fight you

```
A close-up fringe of tall wild grasses, wheat stalks and delicate seed heads
very near the viewer, running along the bottom edge of the frame and reaching
up into the lower quarter. Slightly soft and out of focus, as foreground
close to the lens. Warm golden honey tones, backlit from the left so the
stalks glow at their edges. Only the grasses along the bottom — the upper
three quarters of the frame is completely empty. Isolated on a fully
transparent background, real alpha, PNG.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

If the alpha comes back muddy or haloed around the stalk tips, **stop and
tell me** — this layer degrades gracefully and I will composite it another
way.

---

### 08 — `08-teacher.png`   (transparent)

```
A single adult schoolteacher riding a classic upright bicycle, viewed from
BEHIND and slightly to the side, cycling away from the viewer into the
distance. Neat smart-casual clothes in muted earth tones, brown leather
satchel over one shoulder, a roll of papers tucked in it. Calm, unhurried,
upright posture. Warm low sunrise light from the left rimming the shoulder
and back. The figure and bicycle only — no ground, no road, no cast shadow,
no background. Isolated on a fully transparent background, real alpha, PNG.

Ghibli-style painted background, soft brushwork, no outlines, sunrise light
from LEFT, amber/honey/terracotta/sage palette, no text, no watermark, 16:9.
```

Check: seen from **behind**, riding away toward the school. Front-on breaks
the story.

---

## What to send me

Say "layers are in" once they are in this folder. Don't resize, convert or
optimise — I handle WebP conversion, sizing and the byte budget.

If a layer won't come right after ~3 attempts, tell me the number and what is
wrong instead of burning more rolls. Most have a fallback that costs nothing.
