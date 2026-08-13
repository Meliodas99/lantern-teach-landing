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

  /* Sown once. It drifts DOWN — sediment settling through the earth rather
     than embers rising into it — though `alternate` means each mote spends
     equal time on both sides of that motion regardless of the sign. */
  var n = 15;
  var frag = document.createDocumentFragment();
  for (var i = 0; i < n; i++) {
    var m = document.createElement("i");
    var s = (1 + Math.random() * 2.6).toFixed(2);
    m.style.cssText =
      "--x:" + (Math.random() * 100).toFixed(2) + "%;" +
      "--y:" + (Math.random() * 100).toFixed(2) + "%;" +
      "--s:" + s + "px;" +
      "--a:" + (0.22 + Math.random() * 0.34).toFixed(2) + ";" +
      "--dx:" + (Math.random() * 80 - 40).toFixed(0) + "px;" +
      "--dy:" + (60 + Math.random() * 120).toFixed(0) + "px;" +
      "--d:" + (16 + Math.random() * 28).toFixed(0) + "s;" +
      /* negative delay so the field starts mid-drift, not all together */
      "--delay:-" + (Math.random() * 44).toFixed(0) + "s;";
    frag.appendChild(m);
  }
  field.appendChild(frag);
})();
