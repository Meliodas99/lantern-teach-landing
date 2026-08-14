/* ============================================================================
   Sediment for the sundowner band.

   This used to be one job inside fossils.js, which also drew the skeletons
   that swam across the band. The skeletons are gone; the dust stays, so it
   lives here on its own now.

   Individual drifting elements rather than a tiled background — the reasoning
   is in styles.css under .dust-field, and it is a measured one, not a taste
   call.
   ========================================================================= */
(function () {
  "use strict";

  var field = document.querySelector("[data-dust]");
  if (!field) return;

  /* Sown once. Bubbles now, not sediment: each RISES through its --dy
     (negative), swaying up to --dx sideways, and the keyframes in styles.css
     fade it out before the loop ends — so risers die away instead of
     stacking against the hero seam, and the snap back to the seat happens
     at zero opacity. Seats stay off the top tenth for the same reason: a
     bubble born at the seam would fade in ON it.

     21 is a density call, not a budget one — the per-element approach was
     clocked at 121fps with 48 of them (see .dust-field in styles.css), so
     there is headroom either way; 42 simply read as too busy over the copy.
     Alpha stays capped at 0.62: the bubbles pass under real type,
     verify-band.py samples the worst tenth behind the glyphs, and the
     eyebrow row only clears its floor by 0.1. */
  var n = 21;
  var frag = document.createDocumentFragment();
  for (var i = 0; i < n; i++) {
    var m = document.createElement("i");
    /* Skewed small — squaring the roll keeps most bubbles modest and lets a
       few run large, which reads as depth. A flat range at this size band
       just looks like scattered confetti. */
    var r = Math.random();
    var s = (5 + r * r * 15).toFixed(2);
    m.style.cssText =
      "--x:" + (Math.random() * 100).toFixed(2) + "%;" +
      "--y:" + (10 + Math.random() * 90).toFixed(2) + "%;" +
      "--s:" + s + "px;" +
      "--a:" + (0.34 + Math.random() * 0.28).toFixed(2) + ";" +
      "--dx:" + (Math.random() * 190 - 95).toFixed(0) + "px;" +
      "--dy:-" + (240 + Math.random() * 260).toFixed(0) + "px;" +
      "--d:" + (13 + Math.random() * 17).toFixed(0) + "s;" +
      /* negative delay so the field starts mid-drift, not all together */
      "--delay:-" + (Math.random() * 34).toFixed(0) + "s;";
    frag.appendChild(m);
  }
  field.appendChild(frag);
})();
