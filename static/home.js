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
    if (!still) petals();
  }

  /* Marigold petals drift on plain backgrounds only, never over a picture: they are drawn inside the edges of
     those sections, and the posters and photos there sit on top of them. */
  function petals() {
    var cv = document.getElementById("petals"); if (!cv) return;
    var c = cv.getContext("2d"), W, H, d, bits = [], last = scrollY, where = $$(".plain, .tales, .day"), i;
    function size() { d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; }
    for (i = 0; i < (innerWidth < 760 ? 14 : 34); i++) bits.push({ x: Math.random(), y: Math.random(), r: 1.4 + Math.random() * 2.8, v: 0.25 + Math.random() * 0.5, a: Math.random() * 6, s: (Math.random() - 0.5) * 0.03, c: Math.random() > 0.5 ? "#ffd24a" : "#f5831f" });
    addEventListener("resize", size); size();
    (function loop() {
      var dy = scrollY - last, on = false; last = scrollY;
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
      c.save(); c.beginPath();
      where.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.bottom > 0 && r.top < H) { on = true; c.rect(0, r.top, W, r.height); } });
      c.clip();
      if (on) bits.forEach(function (b) {
        b.a += b.s; b.x += Math.sin(b.a * 2) * 0.35 / W; b.y += (b.v - dy * 0.25) / H;
        b.y = ((b.y + 0.05) % 1.1 + 1.1) % 1.1 - 0.05;
        c.globalAlpha = 0.5; c.fillStyle = b.c; c.beginPath(); c.ellipse(b.x * W, b.y * H, b.r * 1.6, b.r * 3.4, b.a, 0, 6.3); c.fill();
      });
      c.restore();
      requestAnimationFrame(loop);
    })();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
