# Sundowner band — measured contrast

The band is a painted ground now, not footage — but drifting dust still passes
under the type and the cards are translucent, so the worst case is worth
measuring rather than computing from the CSS alone.

## Method

`_src/verify-band.py` (Playwright + Pillow):

1. Load the page, scroll the band to the top of a 1440×1440 viewport.
2. Freeze the dust motes where they lie.
3. Set `visibility: hidden` on every text node in the band and
   screenshot. The cards, chips and pools stay — only the glyphs go — so the
   captured pixels are exactly what sits *behind* each piece of type — the
   painted ground, the pool, and whatever motes happen to be there.
4. For every element, composite its own `color` (honouring alpha) over each
   sampled pixel and compute the WCAG ratio **per pixel**.
5. Take the **worst tenth**, not the mean. An average hides the bright motes,
   and a mote behind a translucent card is exactly where one fails.

Floors follow WCAG: 4.5:1 for body text, 3:1 for "large" text (≥24px, or
≥18.66px at weight ≥700), 3:1 for icon glyphs as non-text UI.

## Current numbers (1440px, worst tenth)

| element              | size  | measured | floor | plate behind    |
|----------------------|-------|----------|-------|-----------------|
| statement h2         | 104px | 4.4:1    | 3.0   | rgb(145,103,60) |
| statement body       | 17px  | 5.8:1    | 4.5   | rgb(130,89,47)  |
| coverage h3          | 52px  | 10.4:1   | 3.0   | rgb(82,54,27)   |
| coverage lede 1      | 12px  | 7.5:1    | 4.5   | rgb(98,66,33)   |
| coverage lede 2      | 16px  | 9.4:1    | 4.5   | rgb(74,49,24)   |
| card heading (×4)    | 20px  | 7.9–8.2  | 4.5   | rgb(79–82,…)    |
| card body (×4)       | 14px  | 6.5–6.8  | 4.5   | rgb(79–81,…)    |
| card icon (×4)       | 17px  | 6.7–7.8  | 3.0   | rgb(51–53,…)    |
| coverage footnote    | 15px  | 9.7:1    | 4.5   | rgb(64,42,19)   |

Measured after the ground was re-saturated (see below) and after the v13 green
card film. The statement headline is the tightest row at 4.4:1 — still 1.5×
its floor, but it is the one to watch if the band's top is ever lightened.

## Things that will break it

Four decisions here are load-bearing. Changing any one of them drops something
below its floor — each was measured failing before it was fixed.

- **Don't let the cards' fill get lighter.** A light film over a light ground
  lifts the background as much as it lifts the type. That was the original
  failure, measured at 4.1:1, and it is why these are dark-tinted.
- **Keep the pool wide.** At 62% it faded out before the outer cards and the
  fourth measured 4.1:1 while its neighbours sat near 7. It runs to 104% with a
  0.14 floor, masked top and bottom so its box edge is not a visible seam.
- **Keep the icon chip opaque-ish.** As a translucent tint of its own hue it
  tracked whatever was behind it instead of separating from it — 2.2:1 on the
  brightest card. `rgba(22,15,7,.5)` holds every icon at 7:1 or better.
- **Don't darken the painted ground to buy contrast.** There are 3–5 points of
  headroom on every element, and the band failed a review once for reading as
  night — spend that headroom on light, not on safety margin.

## Also worth knowing

`.pathc`, `.tile`, `.card` and `.cross-link` carry `data-fade`, so GSAP writes
`transform` on reveal. Their hover lift therefore animates the independent
`translate` property instead — a CSS `transition: transform` on the same element
chases GSAP frame by frame and strands it partway (measured: cards stuck 36.6px
low, permanently). Run `_src/verify-band.py --strand` after touching any reveal.

## Why there is no video, and no tiled backgrounds

Both went for the same reason, found three separate times: on this band the cost
is the AREA of anything that changes each frame, not what is drawn into it.

- A canvas spanning the band, for two 58px planes, measured 44fps against 112
  with the planes removed. Simplifying the geometry and baking the craft to a
  sprite changed nothing. Shrinking the canvas to a test strip jumped it to 62,
  which is what identified the layer. Planes are small transformed elements now.
- Dust as three tiled background layers measured 47fps. Swapping CSS gradients
  for an SVG tile moved it to 51 — again, the fill was never the problem. As 48
  individual mote elements it is 121fps, i.e. free.
- The coverage cards carried `backdrop-filter`, so all four re-filtered whenever
  anything moved beneath them. Over a painted ground a blur returns the same
  flat colour, so it was pure cost and is gone.

Net: 44fps to 121fps, and ~2.8MB of mp4/webm no longer shipped.

## The planes' path

They cross the lower half on a fixed 20-degree north-east climb, passing BEHIND
the copy — planes sit at z-index 4, every text block at 5. An earlier version
threaded them through the vertical gaps between the copy blocks, measured from
the DOM; a diagonal this long cannot be threaded, so that machinery is gone.

Flying under the copy is only affordable because the cards no longer carry
`backdrop-filter`. While they did, anything moving beneath forced all four to
re-filter every frame.

Density is two aloft, held by three numbers: `CFG.dur` (18s to cross), `CFG.gap`
(a launch every 9s, i.e. half of dur) and `CFG.max` (a hard ceiling of 2). The
gap alone averages two, but the jitter on both it and `dur` lets a third slip in
now and again, so the ceiling is what actually holds the count. Measured over
90s at 1440: never more than 2, one or two on screen at any moment, mean 1.5,
never none.

## The hero-to-band join

`--seam` is the classroom floor MEASURED off the rendered hero where the two
sections meet: rgb(166,133,97). The hero grades down to it over its last 240px
and the band's gradient opens on the same value, so there is no step to soften.

`--seam` is deliberately NOT part of the band's warming pass — the stops below
it were re-saturated, the seam itself was left at the measured floor colour so
the match at the join stays provable. Verified after that change: step across
the join ≤0.13 L*, steepest local step 0.43 L*/px, no upward lip, at 1440/1120/
820 wide.

Two things drew a visible line here and both are worth not reintroducing:

- The band's scrim used to wash `--paper` across its own first 12%. Cream is
  lighter than the floor above it, so it read as a bright bar lying on the join.
- A warm bloom layered over the band's top lifted its first rows above the
  hero's last ones — measured as a 5.9 luma step exactly on the boundary. With
  it gone the largest step across the join is 0.9, the same as the gradient's
  own drift either side.

Check with `_src/verify-band.py` after any change to the band's background: if
the top stops matching `--seam`, the seam comes back.
