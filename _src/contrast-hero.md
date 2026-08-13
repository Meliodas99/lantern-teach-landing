# Hero — measured contrast over the sunrise clip

The hero's readability used to be bought by two paint layers over the footage:
a `screen`-blended daylight lift on `.hero-media::after` and a paper plate
behind the copy. Both are **zero on the cream skin now** (`--hero-daylight`,
`--hero-copy-plate` in `styles.css`), because `video/hero.*` changed from a
photographed classroom interior to an illustrated sunrise that is already light
where the type sits. Lifting it again only bleached it.

This is the evidence for that being safe rather than lucky.

## Method

`_src/verify-hero.py` (Playwright + Pillow) — the same core as
`verify-band.py`:

1. Load `index.html` at each width.
2. Set `visibility: hidden` on the hero's glyphs, then screenshot. Everything
   else stays, so the captured pixels are exactly what sits *behind* each
   string — footage, scrim and whatever plate is still switched on.
3. Composite each element's own `color` (honouring alpha) over each sampled
   pixel and compute the WCAG ratio **per pixel**.
4. Take the **worst tenth**, not the mean.
5. Repeat over 6 frames of the loop and keep the worst reading of all of them.

Step 5 is the one the band doesn't need. The band is a painted ground; the hero
is a slow push-in, so the plate behind a word at t=0 is not the plate behind it
at t=7. Every row below records which frame produced its worst case.

**It samples during playback rather than seeking.** `python3 -m http.server`
answers no Range requests, so Chrome reports `video.seekable = [[0,0]]` and
every `currentTime =` assignment is silently snapped back to 0. A sampler built
on seeking measures frame 0 six times and reports a pass it never tested — this
was caught only because five "different" samples returned byte-identical
screenshots. If you point the script at a server with Range support, seeking is
the more precise instrument; check `video.seekable` before trusting it.

## Current numbers — 1440px, worst tenth over the loop

| element    | size  | measured | floor | plate behind    |
|------------|-------|----------|-------|-----------------|
| h1         | 88px  | 13.4:1   | 3.0   | rgb(236,223,204) |
| h1 em      | 88px  | 3.8:1    | 3.0   | rgb(250,226,197) |
| lede       | 21px  | 13.9:1   | 4.5   | rgb(252,223,188) |
| eyebrow    | 14px  | 13.8:1   | 4.5   | rgb(228,224,214) |
| tag 1      | 14px  | 5.9:1    | 4.5   | rgb(236,210,163) |
| tag 2      | 14px  | 5.3:1    | 4.5   | rgb(193,150,117) |
| scroll cue | 12px  | 4.6:1    | 3.0   | rgb(194,164,128) |

Re-measured after the copy moved to the top of the frame (`.hero-v5` went
`align-items: center` → `flex-start`). The trade is worth recording: the lede
gained 8 points because it now sits over open sky, and the **tags lost 3**
(8.1/7.6 → 5.9/5.3) because they moved down toward the treeline. They are the
tightest small text on the page now. Anything that pushes the copy block
further down — a longer headline, another proof tag, a taller lede — walks
them into the grass, so re-run this before shipping that.

At 390px `motion.js` deletes the video and shows `hero-poster.jpg` instead, so
the plate there is the poster. Everything clears its floor by 8× or more —
the crop at that aspect is almost entirely sky.

## Things that will break it

- **The red `em` is the tightest row at 3.8:1** against a 3.0 floor, and it is
  the only string with no headroom to spare. It sits on the brightest part of
  the frame — the sun coming up left of the schoolhouse. Any clip whose
  top-left is brighter than this one's needs this row re-measured first.
- **The scroll cue is ink now, not cream.** Cream at 78% was correct over the
  classroom's dark floor and measured **2.0:1** over the sunrise field — cream
  on cream, a real fail that the swap introduced. If the footage ever goes dark
  again, that rule (`body.has-dusk .hero-scroll`) has to flip back.
- **Don't switch the wash knobs back on to buy margin.** There is 4–11 points
  of headroom on every row. The knobs cost the artwork far more than they buy:
  at `--hero-daylight: 0.5` the schoolhouse fell to a 2 L\* separation from the
  sky behind it, which is the subject of the shot disappearing.
- **Re-run this script, don't reason about it.** The footage moves, and the
  worst frame is not the one you would pick by eye — the h1's worst case lands
  on frame 5 of 6, well into the push-in.

## The planner window — `verify-board.py`

`verify-hero.py` covers the hero's own copy and has never sampled `.uidemo`,
which is how the v11 green board kept a 4.36:1 row for a while without anyone
noticing. `_src/verify-board.py` closes that gap. Same method, two differences
that matter and that will bite anyone who copies the hero script instead:

- **Transparent glyphs, not `visibility: hidden`.** Everything in the window
  sits on a background of its own — the rows' white veil, `.ud-gen`'s chip.
  Hiding the element hides that background too, so the type gets measured
  against glass it never touches: the cream `Generate` label "failed" at
  1.3:1 that way, against a plate it does not have. It is 15.2:1 in reality.
- **Sample the label, not its container.** `.ud-head` spans the dark
  `Generate` chip, so its worst tenth lands on pixels the label never covers
  (1.1:1 against the button). Target `.ud-head > span`.

Both readings look like real failures and neither is. If this script ever
reports something under floor, confirm the element's own background survives
the screenshot before changing a colour.

Current numbers — 1440px, worst tenth over 5 frames, sky-pane board (v20):

| element    | measured | floor |
|------------|----------|-------|
| chrome url | 5.9:1    | 4.5   |
| head       | 15.2:1   | 4.5   |
| Generate   | 15.2:1   | 4.5   |
| rows       | 12.5–13.3:1 | 4.5 |
| row icons  | 3.8–4.2:1 | 3.0  |

## Seam

`--seam` (the colour the hero hands off to the sundowner band on) is measured
the same way: the hero's last 14 rows, scrim off, averaged over 8 frames of the
loop. The sunrise clip ends on rgb(188,158,123), against rgb(166,133,97) for
the classroom. With the old value in place the join carried a visible dark lip;
re-derived, the step across it measures **0.62 luma** with a worst local
row-to-row jump of 1.27.
