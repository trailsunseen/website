/* The home page and the story pages, apart from the scenes themselves (story.js) and the form (plan.js).
   Loaded in the head so that the page is marked as scripted at once. Without it everything still reads:
   the pictures stand still and the day is a strip you swipe. */
(function () {
  document.documentElement.className += " js";
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function $$(s) { return [].slice.call(document.querySelectorAll(s)); }
  function mix(a, b, k) { return "rgb(" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * k); }).join(",") + ")"; }

  function start() {
    var pics = $$(".land picture, .hero .film, .close picture"), day = document.querySelector(".day"), strip = document.querySelector(".strip"), sun = document.querySelector(".sun"),
        /* The sky over a day: above, and at the horizon. First light, morning, afternoon, sunset, dusk, night. */
        SKY = [[[58, 36, 62], [232, 138, 84]], [[138, 70, 42], [226, 152, 88]], [[150, 78, 40], [232, 160, 92]], [[126, 44, 40], [240, 120, 44]], [[44, 22, 48], [150, 62, 44]], [[8, 8, 22], [34, 20, 34]]],
        run = 0;

    function measure() {
      if (!day || still) return;
      run = Math.max(0, strip.scrollWidth - innerWidth); day.style.height = "calc(100vh + " + run * 0.8 + "px)";
    }
    var trail = $$(".trail a"), stops = trail.map(function (a) { return document.querySelector(a.getAttribute("href")); });
    function paint() {
      var vh = innerHeight, here = -1, side = document.querySelector(".trail");
      if (side) side.classList.toggle("on-plain", $$(".plain, .close").some(function (el) { var r = el.getBoundingClientRect(); return r.top < vh / 2 && r.bottom > vh / 2; }));
      document.getElementById("head").classList.toggle("on-plain", $$(".plain, .close").some(function (el) { var r = el.getBoundingClientRect(); return r.top < 36 && r.bottom > 36; }));
      /* The day's pictures run under the dots, across people's faces: step aside there. */
      if (side && day) { var b = day.getBoundingClientRect(); side.classList.toggle("away", b.top < vh * 0.7 && b.bottom > vh * 0.3); }
      stops.forEach(function (el, i) { if (el.getBoundingClientRect().top < vh * 0.5) here = i; });
      trail.forEach(function (a, i) { a.classList.toggle("on", i === here); });
      $$(".rise:not(.in)").forEach(function (el) { if (el.getBoundingClientRect().top < vh * 0.88) el.classList.add("in"); });
      if (!still) pics.forEach(function (p) {
        var r = p.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return;
        p.style.setProperty("--zoom", (1.16 - 0.16 * clamp((vh - r.top) / (vh + r.height), 0, 1)).toFixed(4));
      });
      if (day && !still) {
        var d = day.getBoundingClientRect(), p = clamp(-d.top / Math.max(1, d.height - vh), 0, 1), k = p * (SKY.length - 1), i = Math.min(SKY.length - 2, Math.floor(k));
        if (d.bottom > 0 && d.top < vh) {
          strip.style.transform = "translateX(" + -run * p + "px)";
          day.style.background = "linear-gradient(" + mix(SKY[i][0], SKY[i + 1][0], k - i) + "," + mix(SKY[i][1], SKY[i + 1][1], k - i) + ")";
          sun.style.transform = "translate(" + (8 + 84 * p) + "vw," + (64 - 58 * Math.sin(Math.PI * clamp(p * 1.12, 0, 1))) + "vh)"; sun.style.opacity = clamp((0.92 - p) * 8, 0, 0.45);
        }
      }
    }
    var queued = false;
    function ask() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; paint(); }); } }
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", function () { measure(); ask(); });
    addEventListener("load", function () { measure(); paint(); });
    measure(); paint();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
