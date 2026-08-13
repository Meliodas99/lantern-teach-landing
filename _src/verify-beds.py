#!/usr/bin/env python3
"""Check every bedded fossil in beds.svg against the band it sits in.

Two failure modes, both of which look fine in a generator and only show up in
the browser: a specimen whose bounding box runs off the edge of the canvas gets
sliced in half, and one that lands on a content box sits behind text. Both are
cheap to check and expensive to notice by eye, so they are checked here.

The content boxes are measured live from the running page rather than pasted in,
so they follow the layout when the copy changes.

    python3 -m http.server 8899        # from the site root
    python3 _src/verify-beds.py
"""
import re
import sys
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = "http://localhost:8899/index.html"
MARGIN = 6          # px of slack allowed against the canvas edge
CLEAR = 10          # px a specimen must stay clear of any content box
BURIED = 130        # px a floor specimen may run past the foot of the band


def band_boxes(page):
    """Every visible text/card box inside the band, in the band's own
    coordinate space — which is also beds.svg's viewBox space, because the
    layer is stretched 1:1 over the band."""
    return page.evaluate("""() => {
      const d = document.querySelector('[data-dusk]');
      const r = d.getBoundingClientRect(), top = r.top + scrollY;
      const out = [];
      d.querySelectorAll('*').forEach(el => {
        if (el.closest('[data-beds]') || el.closest('[data-fossils]')) return;
        const s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden') return;
        const b = el.getBoundingClientRect();
        if (b.width < 40 || b.height < 16) return;
        const isCard = el.classList.contains('pathc');
        /* "Leaf" used to mean childless, which quietly excused every piece of
           copy on this page that contains a link or an emphasis — .paths-foot
           (an <a>), .dusk h2 and .mission-copy h3 (an <em>). A triceratops sat
           across the coverage footnote for a full run with this reporting all
           clear. A line of text is still one box if everything inside it is
           inline, so that is the test now; anything with a block child is
           skipped as before, because its children get measured on their own. */
        const INLINE = /^(A|B|I|U|S|EM|STRONG|SPAN|CODE|SMALL|SUP|SUB|BR|svg)$/;
        const inlineOnly = [...el.children].every(c => INLINE.test(c.tagName));
        if (el.children.length && !inlineOnly && !isCard) return;
        if (!el.textContent.trim() && !isCard) return;
        out.push({label: (el.className || el.tagName).toString().slice(0, 26),
                  x: b.left, y: b.top + scrollY - top, w: b.width, h: b.height});
      });
      return {w: r.width, h: r.height, boxes: out};
    }""")


def fossil_boxes(page, svg_text, vw, vh):
    """Render beds.svg inline and read each placed <use>'s real bounds.

    Two traps here, both of which quietly produce nonsense. getBBox() on a
    <use> reports the bound of what it references in that element's OWN
    coordinates, with the use's translate/rotate/scale left out — so every
    specimen comes back sitting at the origin. getBoundingClientRect() does
    include the transform chain, so that is what is used, measured relative to
    the svg's own rect. And only the <use>s outside <defs> are placements; the
    ones inside are the shared vertebra and rib being assembled into bodies."""
    return page.evaluate(
        """([svg, vw, vh]) => {
      const host = document.createElement('div');
      host.style.cssText =
        'position:absolute;left:0;top:0;width:' + vw + 'px;height:' + vh + 'px';
      host.innerHTML = svg;
      document.body.appendChild(host);
      const el = host.querySelector('svg');
      el.setAttribute('width', vw); el.setAttribute('height', vh);
      const origin = el.getBoundingClientRect();
      const out = [...el.querySelectorAll('use')]
        .filter(u => !u.closest('defs'))
        .map(u => {
          const b = u.getBoundingClientRect();
          return {id: u.getAttribute('href'), x: b.left - origin.left,
                  y: b.top - origin.top, w: b.width, h: b.height};
        });
      host.remove();
      return out;
    }""", [svg_text, vw, vh])


def overlap(a, b, pad):
    return not (a["x"] + a["w"] + pad <= b["x"] or b["x"] + b["w"] + pad <= a["x"] or
                a["y"] + a["h"] + pad <= b["y"] or b["y"] + b["h"] + pad <= a["y"])


def main():
    svg = (ROOT / "beds.svg").read_text()
    vb = re.search(r'viewBox="0 0 (\d+) (\d+)"', svg)
    VW, VH = int(vb.group(1)), int(vb.group(2))

    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={"width": 1440, "height": 900})
        p.goto(URL)
        p.wait_for_timeout(3000)
        band = band_boxes(p)
        fossils = fossil_boxes(p, svg, VW, VH)
        b.close()

    # the band is measured in css px at 1440 wide; beds.svg is stretched over
    # it, so scale the content boxes into viewBox space before comparing
    sx, sy = VW / band["w"], VH / band["h"]
    boxes = [{**bx, "x": bx["x"] * sx, "y": bx["y"] * sy,
              "w": bx["w"] * sx, "h": bx["h"] * sy} for bx in band["boxes"]]

    print(f"band {band['w']:.0f}x{band['h']:.0f}  ->  viewBox {VW}x{VH}")
    print(f"{len(fossils)} placements against {len(boxes)} content boxes\n")

    bad = 0
    for f in fossils:
        name = f["id"].lstrip("#")
        problems = []
        if f["x"] < -MARGIN or f["x"] + f["w"] > VW + MARGIN:
            problems.append(f"off canvas horizontally ({f['x']:.0f}..{f['x']+f['w']:.0f})")
        # Running past the BOTTOM is allowed and intended: the specimens on
        # the floor are meant to be half-buried, and the next section's rounded
        # sheet slides up over the band's last rows to hide the cut. Running
        # past the top or either side is always a slice with nothing over it.
        if f["y"] < -MARGIN:
            problems.append(f"off the top ({f['y']:.0f})")
        if f["y"] + f["h"] > VH + BURIED:
            problems.append(f"more than {BURIED}px buried ({f['y']+f['h']:.0f} vs {VH})")
        for bx in boxes:
            if overlap(f, bx, CLEAR):
                problems.append(f"behind <{bx['label']}>")
                break
        if problems:
            bad += 1
            print(f"  FAIL  {name:<14} at {f['x']:.0f},{f['y']:.0f} "
                  f"{f['w']:.0f}x{f['h']:.0f}  — {'; '.join(problems)}")

    if bad:
        print(f"\n{bad} of {len(fossils)} placements need moving.")
        sys.exit(1)
    print(f"all {len(fossils)} placements clear of the copy and inside the canvas.")


if __name__ == "__main__":
    main()
