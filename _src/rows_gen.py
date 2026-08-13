#!/usr/bin/env python3
"""Generate rows.svg — the furrow corrugations in the sundowner band.

The band's first pass carried the idea that the ground IS the hero clip's
last rows: the field's plowed furrows running on under the soil. Flat
repeating-gradient stripes were tried for this once and removed — dead
straight lines read as banding, not earth. These are not that: each crest
wanders (two incommensurate sine terms, so no visible repeat), the spacing
opens up as the rows come toward the viewer, and the whole group is blurred
so a crest is a soft corrugation rather than a rule.

Drawn as wavy ribbons, crest to crest, each filled with a vertical gradient:
a lit lip at the top of the ribbon falling to a shadowed trough at the
bottom — the sun is still low-left in the hero, so the light side of a
furrow is its top edge. Alpha is kept low on purpose; the copy sits straight
on this ground and _src/verify-band.py has to keep passing. Re-run it after
touching AMP, LIP_A or TROUGH_A.

    python3 _src/rows_gen.py            # writes rows.svg into the site root

Consumed as a background layer on .dusk (see styles.css), stretched 100% 100%
like beds.svg, so the crests are placed in the same 1440-wide frame the rest
of the band is designed against.
"""
import math
import os
import random

W, H = 1440, 1100          # the design frame the band is tuned at
# First crest sits BELOW the seam ramp. It was 26, which put the topmost crest
# inside the ramp: measured down the rendered column that crest printed as a
# -1.72 L* per 10px spike and then a +0.72 BRIGHTENING reversal, right where the
# eye is already reading the hero-to-ground join, so the blend looked stepped.
# Move the crest; do NOT scale a single ribbon's alpha down instead. Ribbons are
# drawn crest-to-crest, so fading one edge unbalances the lip/trough pair into a
# bright bar sitting on a dark one — tried, and far worse than the problem.
FIRST_Y = 210
FIRST_GAP = 135            # crest spacing at the top of the band...
GAP_GROWTH = 1.14          # ...opening up by this factor per row (perspective)
AMP_NEAR, AMP_FAR = 15, 6  # wander grows as the rows come closer
BLUR = 9                   # softens ribbon edges into corrugation
LIP_A, TROUGH_A = 0.065, 0.075   # the whole effect lives in these two alphas
LIP, TROUGH = "255,236,206", "26,15,5"

rng = random.Random(33)    # the band's own hue, for want of a better seed


def crest(y0, amp):
    """One wandering crest line, sampled every 30px."""
    l1 = rng.uniform(620, 980)       # two wavelengths with no common period,
    l2 = rng.uniform(230, 350)       # so the wander never visibly repeats
    p1 = rng.uniform(0, math.tau)
    p2 = rng.uniform(0, math.tau)
    pts = []
    for x in range(-40, W + 41, 30):
        y = (y0 + amp * math.sin(math.tau * x / l1 + p1)
                 + amp * 0.35 * math.sin(math.tau * x / l2 + p2))
        pts.append((x, y))
    return pts


# crest y-positions, spacing opening toward the viewer
ys, y, gap = [], FIRST_Y, FIRST_GAP
while y < H + gap:
    ys.append(y)
    y += gap
    gap *= GAP_GROWTH

depth = lambda i: i / max(1, len(ys) - 1)
crests = [crest(y0, AMP_FAR + (AMP_NEAR - AMP_FAR) * depth(i))
          for i, y0 in enumerate(ys)]

ribbons, grads = [], []
for i in range(len(crests) - 1):
    top, bot = crests[i], crests[i + 1]
    d = (" ".join(f"{'M' if j == 0 else 'L'}{x},{y:.1f}" for j, (x, y) in enumerate(top))
         + " " + " ".join(f"L{x},{y:.1f}" for x, y in reversed(bot)) + " Z")
    # far rows sit lighter on the ground than near ones — haze with distance
    fade = 0.55 + 0.45 * depth(i)
    grads.append(
        f'<linearGradient id="r{i}" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="rgb({LIP})" stop-opacity="{LIP_A * fade:.3f}"/>'
        f'<stop offset="0.42" stop-color="rgb({LIP})" stop-opacity="0"/>'
        f'<stop offset="0.78" stop-color="rgb({TROUGH})" stop-opacity="{TROUGH_A * fade:.3f}"/>'
        f'<stop offset="1" stop-color="rgb({TROUGH})" stop-opacity="{TROUGH_A * 0.5 * fade:.3f}"/>'
        f"</linearGradient>")
    ribbons.append(f'<path d="{d}" fill="url(#r{i})"/>')

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
    'preserveAspectRatio="none">'
    f"<defs>{''.join(grads)}"
    f'<filter id="soft" x="-5%" y="-5%" width="110%" height="110%">'
    f'<feGaussianBlur stdDeviation="{BLUR}"/></filter></defs>'
    f'<g filter="url(#soft)">{"".join(ribbons)}</g></svg>')

out = os.path.join(os.path.dirname(__file__), "..", "rows.svg")
with open(out, "w") as f:
    f.write(svg)
print(f"rows.svg: {len(ys)} crests, {len(svg)/1024:.1f}KB")
