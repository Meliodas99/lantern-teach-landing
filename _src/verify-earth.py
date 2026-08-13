#!/usr/bin/env python3
"""Contrast for the copy that sits directly on the tutor Link band's earth.

Everything else in that band sits on a cream card and is safe by construction.
These are the only pieces of type painted straight onto the ground, and the
ground is a radial gradient with drifting grit in it, so the plate behind a
word is neither flat nor known: this hides the copy, screenshots what is
actually behind each element, and runs WCAG contrast on the worst tenth of
those pixels. An average hides the motes, which is exactly where a small label
fails.

Rects come from a Range over each element's text nodes rather than from the
element box. That matters here for the same reason it does not on a flat band:
a <p> in a grid column is as wide as the COLUMN, so a gold eyebrow was being
scored against ground four hundred pixels to its right.

    python3 -m http.server 8899        # from the site root
    python3 _src/verify-earth.py

Needs playwright and pillow. Sibling of _src/verify-band.py, which does the
same job for the teach page's sundowner band. Re-run it if the gradient, the
grit or any of these colours is ever retuned.
"""
from playwright.sync_api import sync_playwright
from PIL import Image

FRAMES = 6            # screenshots per run — the grit's near layer loops in 44s
FRAME_GAP_MS = 1400   # spread them, so motes land in different places each time

SEL = ['#grownups .eyebrow', '#grownups h2', '#grownups .lk-lede',
       '#grownups .lk-who.home', '#grownups .lk-who.sch',
       '#grownups .lk-steps li', '#grownups .lk-steps b',
       '#grownups .lk-gate b', '#grownups .lk-gate > span:last-child',
       '#grownups .lk-rail .yes span', '#grownups .lk-rail .no span',
       '#grownups .lk-rail .yes i', '#grownups .lk-rail .no i',
       '#grownups .cross-link .cl-txt b', '#grownups .cross-link .cl-txt span']

def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
def lum(p): return .2126 * srgb(p[0]) + .7152 * srgb(p[1]) + .0722 * srgb(p[2])
def ratio(a, b):
    l1, l2 = lum(a), lum(b)
    return (max(l1, l2) + .05) / (min(l1, l2) + .05)
def parse(c):
    n = [float(x) for x in c[c.index("(") + 1:c.index(")")].replace("/", ",").split(",") if x.strip()]
    return n[:3]

JS = """(sel) => {
  const sec = document.querySelector('#grownups').getBoundingClientRect();
  const top = sec.y + scrollY, left = sec.x + scrollX, out = [];
  for (const s of sel) {
    for (const e of document.querySelectorAll(s)) {
      const c = getComputedStyle(e);
      const r = document.createRange(); r.selectNodeContents(e);
      for (const b of r.getClientRects()) {
        if (b.width < 6 || b.height < 4) continue;
        out.push({s, color: c.color, size: c.fontSize, weight: c.fontWeight,
                  x: Math.round(b.x + scrollX - left), y: Math.round(b.y + scrollY - top),
                  w: Math.round(b.width), h: Math.round(b.height)});
      }
    }
  }
  return {left, top, w: sec.width, h: sec.height, rows: out};
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={"width": 1440, "height": 900})
    p.goto("http://localhost:8899/tutor/index.html", wait_until="load")
    for _ in range(3):
        p.evaluate("window.scrollTo(0,document.body.scrollHeight)"); p.wait_for_timeout(700)
    p.evaluate("window.scrollTo(0,0)"); p.wait_for_timeout(400)
    p.query_selector("#grownups").scroll_into_view_if_needed(); p.wait_for_timeout(2200)
    meta = p.evaluate(JS, SEL)
    p.evaluate("""() => {
      document.querySelectorAll('header,.nav,.site-nav').forEach(e => e.style.display = 'none');
      document.querySelectorAll('#grownups .wrap').forEach(e => e.style.visibility = 'hidden');
    }""")
    p.wait_for_timeout(300)
    # Element capture, NOT full_page + clip: a full-page screenshot resizes the
    # viewport to the document height, and every vh-sized section above this
    # one moves when it does — the clip then lands on a different part of the
    # page than the rects were measured against, and the whole run scores type
    # against whatever card happens to be there. `visibility: hidden` leaves
    # layout untouched, so the offsets measured above still hold here.
    #
    # FRAMES, plural, because the grit drifts: one screenshot is one frame of a
    # 44-second loop, and a mote parked under an 11px label is exactly the case
    # this script exists to catch. Sampling across the loop turns an
    # intermittent failure into a reproducible one.
    shots = []
    for i in range(FRAMES):
        p.query_selector("#grownups").screenshot(path=f"earth-ground-{i}.png")
        shots.append(Image.open(f"earth-ground-{i}.png").convert("RGB"))
        p.wait_for_timeout(FRAME_GAP_MS)
    b.close()

W, H = shots[0].size
worst = {}
for r in meta["rows"]:
    fg = parse(r["color"]); sz = float(r["size"][:-2]); wt = int(r["weight"])
    x0, y0 = max(0, r["x"]), max(0, r["y"])
    x1, y1 = min(W, r["x"] + r["w"]), min(H, r["y"] + r["h"])
    floor = 3.0 if (sz >= 24 or (sz >= 18.66 and wt >= 700)) else 4.5
    for im in shots:
        px = [im.getpixel((x, y)) for x in range(x0, x1, 2) for y in range(y0, y1, 2)]
        if not px: continue
        px.sort(key=lambda q: -abs(lum(q) - lum(fg)))
        rr = min(ratio(fg, q) for q in (px[int(len(px) * 0.9):] or px[-1:]))
        if r["s"] not in worst or rr < worst[r["s"]][0]:
            worst[r["s"]] = (rr, r["size"], floor)

print(f"worst of {FRAMES} frames, {FRAME_GAP_MS}ms apart\n")
print(f"{'element':<40}{'size':>7}  worst-tenth  floor  verdict")
print("-" * 78)
bad = 0
for s, (rr, size, floor) in worst.items():
    ok = rr >= floor; bad += (not ok)
    print(f"{s:<40}{size:>7}  {rr:9.2f}:1  {floor:5}  {'PASS' if ok else 'FAIL'}")
print("-" * 78)
print("ALL PASS" if not bad else f"{bad} FAIL")

