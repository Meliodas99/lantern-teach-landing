#!/usr/bin/env python3
"""Measure real rendered contrast in the sundowner band.

The band is a painted ground with drifting dust, so the plate behind a word is
mostly known — but the motes still pass under the type. This hides the glyphs,
screenshots what is actually behind them, and runs WCAG contrast per pixel,
taking the worst tenth: an average hides the motes, which is exactly where
translucent cards fail.

    python3 _src/verify-band.py            # contrast table
    python3 _src/verify-band.py --strand   # find reveals stranded mid-animation

Needs a local server on :8899 (python3 -m http.server 8899) plus
playwright and pillow. See _src/contrast.md.
"""
import sys
from playwright.sync_api import sync_playwright
from PIL import Image
import json

URL = "http://localhost:8899/index.html"

def srgb(c):
    c /= 255.0
    return c/12.92 if c <= 0.03928 else ((c+0.055)/1.055) ** 2.4
def lum(p): return 0.2126*srgb(p[0]) + 0.7152*srgb(p[1]) + 0.0722*srgb(p[2])
def ratio(a, b):
    l1, l2 = lum(a), lum(b)
    return (max(l1,l2)+0.05)/(min(l1,l2)+0.05)
def over(fg, fa, bg): return [fg[i]*fa + bg[i]*(1-fa) for i in range(3)]
def parse(css):
    n = [float(x) for x in css[css.index("(")+1:css.index(")")].replace("/", ",").split(",") if x.strip()]
    return n[:3], (n[3] if len(n) > 3 else 1.0)


STRAND_JS = """() => {
  /* A reveal that finished leaves no translation. Anything still offset is
     either legitimate layout (the hero figure centres itself with
     translateY(-50%)) or a tween that was stranded — usually by a CSS
     `transition: transform` racing GSAP on the same property. */
  const bad = [];
  document.querySelectorAll('[data-fade]').forEach(e => {
    const m = getComputedStyle(e).transform;
    if (m === 'none') return;
    const n = m.match(/matrix\\(([^)]+)\\)/); if (!n) return;
    const v = n[1].split(',').map(parseFloat);
    if (Math.abs(v[4]) < 0.5 && Math.abs(v[5]) < 0.5) return;
    const cs = getComputedStyle(e);
    bad.push({cls: e.className, dy: +v[5].toFixed(1),
              transition: cs.transitionProperty, dur: cs.transitionDuration,
              layoutCentred: Math.abs(v[5] + e.getBoundingClientRect().height / 2) < 8});
  });
  return bad;
}"""


def strand_check(pages=("index.html", "tutor/index.html")):
    """Scroll each page end to end and report reveals that never resolved."""
    from playwright.sync_api import sync_playwright as _sp
    rc = 0
    with _sp() as pw:
        b = pw.chromium.launch()
        for page in pages:
            p = b.new_page(viewport={"width": 1440, "height": 1000})
            p.goto(f"http://localhost:8899/{page}")
            p.wait_for_timeout(2500)
            h, y = p.evaluate("document.body.scrollHeight"), 0
            while y < h:
                y += 700
                p.evaluate(f"scrollTo(0,{y})")
                p.wait_for_timeout(320)
            p.wait_for_timeout(2500)
            rows = [r for r in p.evaluate(STRAND_JS) if not r["layoutCentred"]]
            print(f"{page}: {len(rows)} stranded")
            for r in rows:
                rc = 1
                print(f"   {r['cls']:<28} dy={r['dy']:>7}  "
                      f"transition: {r['transition']} / {r['dur']}")
            p.close()
        b.close()
    return rc


if "--strand" in sys.argv:
    sys.exit(strand_check())

TARGETS = """() => {
  const R = e => { const r = e.getBoundingClientRect();
    return {l:r.left, t:r.top, r:r.right, b:r.bottom}; };
  /* WCAG: "large text" is >=24px, or >=18.66px at weight >=700. Large text
     takes the 3:1 floor; everything else 4.5:1; non-text (icons) 3:1. */
  const floorOf = e => {
    const cs = getComputedStyle(e);
    const px = parseFloat(cs.fontSize), w = parseInt(cs.fontWeight, 10) || 400;
    return (px >= 24 || (px >= 18.66 && w >= 700)) ? 3.0 : 4.5;
  };
  const pick = (sel, label, floor) => [...document.querySelectorAll(sel)].map((e,i) => ({
    label: label + (document.querySelectorAll(sel).length>1 ? ' '+(i+1) : ''),
    box: R(e), color: getComputedStyle(e).color,
    size: Math.round(parseFloat(getComputedStyle(e).fontSize)),
    floor: floor === null ? floorOf(e) : floor
  }));
  /* The band no longer opens on a display statement and no longer ends in a
     four-card coverage grid: the mission block took the top slot and coverage
     is one strip on its bottom row. These are the elements actually painted on
     the brown now. Leaving the old .pathc/.dusk-in picks in place would have
     reported ALL PASS off an empty target list. */
  return [].concat(
    pick('.mission-in .eyebrow','mission eyebrow',null),
    pick('.mission-in h3','statement h3',null),
    /* The emphasised word carries its own colour, so the h3 pick above (which
       uses the h3's computed cream) never measures it. Picked separately. */
    pick('.mission-in h3 .kw','statement keyword',null),
    pick('.mission-lede','statement body',null),
    pick('.mission-pledge b','pledge',null),
    pick('.mission-pledge > div > span','pledge body',null),
    pick('.mission-pledge svg','pledge tick',3.0),
    pick('.mission-tiles-lbl','figures label',null),
    pick('.mission-tile b','figure',null),
    pick('.mission-tile > span','figure label',null),
    pick('.cover-strip > b','coverage board',null),
    pick('.cover-live','coverage live chip',null),
    pick('.cover-sub','coverage scope',null),
    pick('.cover-next','coverage next',null)
  );
}"""

results = {}
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    p = b.new_page(viewport={"width":1440,"height":1440}, device_scale_factor=1)
    p.on("pageerror", lambda e: errs.append("PAGEERROR: "+str(e)))
    p.goto(URL)
    p.wait_for_timeout(3500)
    p.evaluate("document.querySelector('[data-dusk]').scrollIntoView({block:'start'})")
    p.wait_for_timeout(2500)
    targets = p.evaluate(TARGETS)
    plate_note = {}

    # The band is painted now, not filmed: one sample is enough. The dust
    # drifts, so motes are frozen rather than seeked through.
    for t in [0.0]:
        p.evaluate("""()=>{
            document.querySelectorAll('.dust-field i').forEach(e=>{e.style.animation='none'});
            const pl=document.querySelector('[data-planes]'); if (pl) pl.style.display='none';
        }""")
        p.wait_for_timeout(400)
        p.evaluate("""()=>{document.querySelectorAll(
            '.mission-in .eyebrow, .mission-in h3, .mission-in h3 .kw, .mission-lede, .mission-pledge b, .mission-pledge > div > span, .mission-pledge svg, .mission-tiles-lbl, .mission-tile b, .mission-tile > span, .cover-strip > b, .cover-live, .cover-sub, .cover-next'
          ).forEach(e=>e.style.visibility='hidden')}""")
        p.wait_for_timeout(250)
        p.screenshot(path=f"/tmp/plate_{t}.png")
        p.evaluate("""()=>{document.querySelectorAll(
            '.mission-in .eyebrow, .mission-in h3, .mission-in h3 .kw, .mission-lede, .mission-pledge b, .mission-pledge > div > span, .mission-pledge svg, .mission-tiles-lbl, .mission-tile b, .mission-tile > span, .cover-strip > b, .cover-live, .cover-sub, .cover-next'
          ).forEach(e=>e.style.visibility='')}""")

        img = Image.open(f"/tmp/plate_{t}.png").convert("RGB")
        IW, IH = img.size
        for tg in targets:
            bx = tg["box"]
            # Clamp to the shot: an element that starts on screen can still end
            # past its bottom edge, and getpixel() raises rather than clipping.
            x0,y0 = max(0, int(bx["l"])+2), max(0, int(bx["t"])+2)
            x1,y1 = min(IW, int(bx["r"])-2), min(IH, int(bx["b"])-2)
            if x1<=x0 or y1<=y0: continue
            px = [img.getpixel((x,y)) for y in range(y0,y1,2) for x in range(x0,x1,2)]
            if not px: continue
            rgb,a = parse(tg["color"])
            rs = sorted(ratio(over(rgb,a,bg) if a<1 else rgb, bg) for bg in px)
            w = rs[len(rs)//10]
            key = tg["label"]
            results.setdefault(key, {"floor": tg["floor"], "worst": 99, "plate": None, "size": tg.get("size")})
            if w < results[key]["worst"]:
                results[key]["worst"] = w
                results[key]["plate"] = tuple(round(sum(q[i] for q in px)/len(px)) for i in range(3))

    b.close()

print(f"{'element':<18} {'size':>5} {'worst-tenth':>11}  {'floor':>5}   plate behind        verdict")
print("-"*80)
ok = True
for k,v in results.items():
    good = v["worst"] >= v["floor"]
    ok = ok and good
    pl = v["plate"]
    sz = f"{v['size']}px" if v.get('size') else "icon"
    print(f"{k:<18} {sz:>5} {v['worst']:>8.1f}:1  {v['floor']:>5.1f}   rgb({pl[0]:>3},{pl[1]:>3},{pl[2]:>3})    {'PASS' if good else '*** FAIL ***'}")
print("-"*80)
print("ALL PASS" if ok else "SOME BELOW FLOOR")
print("errors:", errs or "none")
