# Photography

**Both hero slots are now filled by the classroom video** (`video/hero.mp4`), so
`hero-teacher.jpg` and `hero-child.jpg` are no longer referenced by anything. Delete
this note's mention of them if you're not planning to use photography in the heroes.

## No files are missing

`home-tutor.jpg` used to fill the "home-to-school link" section. That slot is gone:
it now shows the crossover payload itself (objective codes, bands, recency and a
recurring misconception) rather than a photograph. The empty gradient fallback was
holding open 475px — about 40% of the section's height — to say nothing, and the
section read as too long because of it.

If you want photography back in that section, add a slot per the recipe at the
bottom of this file; don't re-point the old markup, which no longer exists.

## Sourcing

Unsplash and Pexels bot-block their *search* pages from a terminal environment (their
image CDNs work fine, but you need a photo ID to hit one), and the keyless CC
alternatives only returned low-resolution amateur shots.

Fastest route: search **Unsplash** for `parent child homework` or `child reading book`.
The Unsplash licence allows commercial use with no attribution. Export around
**1600 px** on the long edge, JPEG quality ~80 — about 200 KB.

## Art direction

- **Warm, natural light.** The palette is cream and terracotta; cool blue-grey
  photography fights it.
- **Real homes and classrooms**, not glossy corporate stock. One or two people.
- **Room to breathe** where the caption tab sits (upper right).
- Avoid visible branding, other products, or identifiable children whose guardians
  haven't consented — for a school-facing site that matters more than usual.

## Adding more photo slots

```html
<figure class="photo" style="--par:4/4.4" data-par="0.06">
  <img src="photos/your-file.jpg" alt="…" onerror="this.remove()" />
</figure>
```

`--par` sets the aspect ratio, `data-par` the GSAP parallax strength (omit to disable).
Add `kb` to the class list for a slow ken-burns drift. Optional children: `.photo-pills`
(floating chips), `.photo-card` (glass card over the bottom), `.photo-tab` (caption tab).
