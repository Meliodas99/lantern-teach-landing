#!/usr/bin/env python3
"""Check the Lantern Link gate's disc sits on the crossing's centre line.

The middle column of the link bridge is a hand-tuned `padding-top` (styles.css,
`body.tutor .lk-mid`) and it is tuned against three things that all move when
anyone edits the section:

  * the .lk-who label above each card, which the column must clear;
  * the disc's offset inside its own box — the caption hangs below it, so the
    arrow is NOT the gate's midpoint and centring the box floats it high;
  * the two cards' heights, which differ, so there is no single value that
    centres against both. The padding splits the difference.

Add a row to the report or a turn to the conversation and the split moves. This
re-measures it, so the number in the stylesheet stays honest.

    python3 _src/verify-gate.py

Needs a local server on :8899 (python3 -m http.server 8899) and playwright.
"""
import sys
from playwright.sync_api import sync_playwright

URL = "http://localhost:8899/tutor/"
TOL = 14.0  # px from each card centre; the cards differ by ~43px, so ~11 is floor

MEASURE_JS = """() => {
  const box = s => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {top: r.top, height: r.height, mid: r.top + r.height / 2};
  };
  const chat = box('.lk-chat'), rep = box('.lk-report'),
        arrow = box('.lk-arrow'), gate = box('.lk-gate'), who = box('.lk-who');
  if (!chat || !rep || !arrow || !gate || !who) return null;
  return {
    chatMid: chat.mid, repMid: rep.mid, arrowMid: arrow.mid,
    whoH: who.height,
    gateH: gate.height,
    discInGate: arrow.mid - gate.top,   // vs gateH/2 — the asymmetry
    cardGap: chat.height - rep.height,  // why no single value centres both
  };
}"""


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1440, "height": 1000})
        pg.emulate_media(reduced_motion="reduce")
        try:
            pg.goto(URL, wait_until="networkidle")
        except Exception as e:
            sys.exit(f"could not load {URL} — is `python3 -m http.server 8899` up?\n{e}")
        # the bridge only draws its bars once revealed; the geometry we want is
        # laid out either way, but reveal it so this measures the shipped state
        pg.evaluate("document.querySelectorAll('[data-fade]').forEach(e=>e.classList.add('in'))")
        pg.wait_for_timeout(800)
        m = pg.evaluate(MEASURE_JS)
        b.close()

    if m is None:
        sys.exit("the link bridge is missing — did .lk-gate / .lk-chat get renamed?")

    d_chat = m["arrowMid"] - m["chatMid"]
    d_rep = m["arrowMid"] - m["repMid"]
    d_mean = m["arrowMid"] - (m["chatMid"] + m["repMid"]) / 2

    print(f"  .lk-who label      {m['whoH']:6.1f}px   (column clears this + 12px margin)")
    print(f"  disc inside gate   {m['discInGate']:6.1f}px of {m['gateH']:.1f}px box"
          f"  → {m['discInGate'] - m['gateH']/2:+.1f}px off its own centre")
    print(f"  card height gap    {m['cardGap']:6.1f}px   (chat taller than report)")
    print()
    print(f"  disc vs chat card centre    {d_chat:+7.1f}px")
    print(f"  disc vs report card centre  {d_rep:+7.1f}px")
    print(f"  disc vs midpoint of both    {d_mean:+7.1f}px")

    worst = max(abs(d_chat), abs(d_rep))
    if abs(d_mean) > 2.0:
        print(f"\nFAIL: disc is {d_mean:+.1f}px off the midpoint of the two cards.")
        print("Adjust `padding-top` on `body.tutor .lk-mid` by that much (sign follows).")
        return 1
    if worst > TOL:
        print(f"\nFAIL: {worst:.1f}px from a card centre, over the {TOL:.0f}px tolerance.")
        print("The two cards have drifted far apart in height — recheck the section.")
        return 1
    print(f"\nOK: centred between both, {worst:.1f}px from each.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
