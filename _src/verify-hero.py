#!/usr/bin/env python3
"""Measure real rendered contrast in the hero, over moving footage.

The sundowner band is a painted ground, so `verify-band.py` can sample it once.
The hero is not: video/hero.* is a slow push-in across a sunrise field, and the
plate behind a word at t=0 is not the plate behind it at t=7. This samples
across the loop and keeps the worst reading.

Same core method as verify-band.py — hide the glyphs, screenshot what is
actually behind them, composite each element's own colour per pixel, take the
worst tenth rather than the mean.

    python3 _src/verify-hero.py            # 1440 and 390
    python3 _src/verify-hero.py 1024       # one width

Needs a local server on :8899 (python3 -m http.server 8899) plus playwright
and pillow. See _src/contrast-hero.md.

Why it plays the clip instead of seeking it: `http.server` answers no Range
requests, so Chrome reports `seekable = [[0,0]]` and every `currentTime =` is
silently snapped back to 0 — a sampler built on seeking measures frame 0 nine
times and reports a pass it never tested. Sampling during playback needs no
Range support. If you ever swap in a server that has it, seeking is the more
precise instrument; check `video.seekable` before trusting it.
"""
import sys
from playwright.sync_api import sync_playwright
from PIL import Image

URL = "http://localhost:8899/index.html"
SAMPLES = 6          # frames across the ~9s loop
SETTLE_MS = 1200     # play time between samples


def srgb(c):
    c /= 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def lum(p):
    return 0.2126 * srgb(p[0]) + 0.7152 * srgb(p[1]) + 0.0722 * srgb(p[2])


def ratio(a, b):
    l1, l2 = lum(a), lum(b)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)


def over(fg, fa, bg):
    return [fg[i] * fa + bg[i] * (1 - fa) for i in range(3)]


def parse(css):
    """rgb()/rgba() and the color(srgb …) that color-mix() resolves to.

    The scroll cue is a color-mix, and Chrome hands those back as
    `color(srgb 0.95 0.94 0.90)` — 0-1 components, not 0-255. Fed to the 0-255
    path it reads as near-black and the cue 'passes' against a value it never
    had. Scale it here."""
    body = css[css.index("(") + 1:css.index(")")]
    scaled = body.startswith("srgb")          # color() is space-separated
    body = body.replace("srgb", "").replace("/", " ").replace(",", " ")
    n = [float(x) for x in body.split() if x.strip()]
    rgb = [c * 255 for c in n[:3]] if scaled else n[:3]
    return rgb, (n[3] if len(n) > 3 else 1.0)


TARGETS = """() => {
  const R = e => { const r = e.getBoundingClientRect();
    return {l:r.left, t:r.top, r:r.right, b:r.bottom}; };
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
  return [].concat(
    pick('.hero-v5 h1','h1',null),
    pick('.hero-v5 h1 em','h1 em',null),
    pick('.hero-v5 .hs-lede','lede',null),
    pick('.hero-rail .hr-l','eyebrow',null),
    pick('.hero-tags span','tag',null),
    pick('.hero-scroll','scroll cue',3.0)
  );
}"""

# Everything whose glyphs must go before the plate behind them is captured.
HIDE = ('.hero-v5 h1, .hero-v5 .hs-lede, .hero-rail, .hero-tags, '
        '.hero-scroll, .hero-cta')


def measure(width, height=900):
    results, errs = {}, []
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome",
                               args=["--autoplay-policy=no-user-gesture-required"])
        p = b.new_page(viewport={"width": width, "height": height},
                       device_scale_factor=1)
        p.on("pageerror", lambda e: errs.append("PAGEERROR: " + str(e)))
        p.goto(URL)
        p.wait_for_timeout(3200)

        state = p.evaluate("""()=>{const v=document.querySelector('[data-hero-video]');
            if (v) return {on:v.classList.contains('on'), w:v.videoWidth, src:v.currentSrc};
            const img = document.querySelector('.hero-poster');
            return {on:false, w:0, poster: !!img,
                    src: img ? '(poster — motion.js MOBILE path)' : '(canvas fallback)'};}""")
        # Below MOBILE, motion.js deletes the video and shows the poster on
        # purpose, so the plate we sample there is the poster — measuring it is
        # the point, not a failure. Only a hero with neither is wrong.
        if not state["on"] and not state.get("poster"):
            errs.append("hero has no video and no poster: " + str(state))

        targets = p.evaluate(TARGETS)
        for i in range(SAMPLES):
            p.evaluate(f"()=>{{document.querySelectorAll('{HIDE}')"
                       ".forEach(e=>e.style.visibility='hidden')}")
            p.wait_for_timeout(120)
            p.screenshot(path=f"/tmp/hero_plate_{i}.png")
            p.evaluate(f"()=>{{document.querySelectorAll('{HIDE}')"
                       ".forEach(e=>e.style.visibility='')}")

            img = Image.open(f"/tmp/hero_plate_{i}.png").convert("RGB")
            W, H = img.size
            for tg in targets:
                bx = tg["box"]
                x0, y0 = max(0, int(bx["l"]) + 2), max(0, int(bx["t"]) + 2)
                x1, y1 = min(W, int(bx["r"]) - 2), min(H, int(bx["b"]) - 2)
                if x1 <= x0 or y1 <= y0:
                    continue
                px = [img.getpixel((x, y))
                      for y in range(y0, y1, 2) for x in range(x0, x1, 2)]
                if not px:
                    continue
                rgb, a = parse(tg["color"])
                rs = sorted(ratio(over(rgb, a, bg) if a < 1 else rgb, bg) for bg in px)
                w = rs[len(rs) // 10]
                key = tg["label"]
                results.setdefault(key, {"floor": tg["floor"], "worst": 99,
                                         "plate": None, "size": tg.get("size"),
                                         "at": None})
                if w < results[key]["worst"]:
                    results[key]["worst"] = w
                    results[key]["plate"] = tuple(
                        round(sum(q[i] for q in px) / len(px)) for i in range(3))
                    results[key]["at"] = i
            p.wait_for_timeout(SETTLE_MS)

        b.close()
    return results, errs, state


def report(width, results, errs, state):
    print(f"\n=== hero · {width}px · worst tenth over {SAMPLES} frames ===")
    print(f"source: {state['src']}")
    print(f"{'element':<14} {'size':>5} {'worst':>9}  {'floor':>5}   "
          f"{'plate behind':<20} verdict")
    print("-" * 78)
    ok = True
    for k, v in results.items():
        good = v["worst"] >= v["floor"]
        ok = ok and good
        pl, sz = v["plate"], f"{v['size']}px" if v.get("size") else "—"
        print(f"{k:<14} {sz:>5} {v['worst']:>6.1f}:1  {v['floor']:>5.1f}   "
              f"rgb({pl[0]:>3},{pl[1]:>3},{pl[2]:>3}) @f{v['at']}     "
              f"{'PASS' if good else '*** FAIL ***'}")
    print("-" * 78)
    print("ALL PASS" if ok else "SOME BELOW FLOOR")
    if errs:
        print("errors:", errs)
    return ok


widths = [int(a) for a in sys.argv[1:] if a.isdigit()] or [1440, 390]
allok = True
for w in widths:
    r, e, s = measure(w, 844 if w < 500 else 900)
    allok = report(w, r, e, s) and allok
sys.exit(0 if allok else 1)
