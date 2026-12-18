/* Counts what visitors do, for Google Analytics: loaded only when analytics_id is set in site.yaml.
   Page views are counted by the tag in base.html. This file adds the actions: asking to plan a journey,
   starting and sending the enquiry form, WhatsApp, the follow buttons, films and questions.
   It never sends a name or a mobile number. */
(function () {
  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
  }
  window.track = track;

  /* Where on the page the visitor was: the header, the bar at the bottom of a phone, or the section. */
  function place(el) {
    var s;
    if (el.closest(".site-header")) return "header";
    if (el.closest(".wa-bar")) return "bottom bar";
    if (el.closest(".site-footer")) return "footer";
    s = el.closest("section[id], div[id], form[id]");
    return s ? s.id : "page";
  }
  function text(el) { return (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100); }

  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("a[href], button.play") : null, href, film;
    if (!el) return;
    if (el.matches("button.play")) {
      film = el.parentNode.querySelector("video");
      track("film_play", { film: film ? film.getAttribute("aria-label") : "" });
      return;
    }
    href = el.getAttribute("href");
    if (/#plan$/.test(href)) track("plan_click", { place: place(el), journey: el.getAttribute("data-journey") || (/journey=([\w-]+)/.exec(href) || [])[1] || "" });
    else if (/wa\.me\//.test(href)) track("whatsapp_click", { place: place(el), label: text(el) });
    else if (/instagram\.com|youtube\.com|youtu\.be|facebook\.com/.test(href)) track("social_click", { network: /instagram/.test(href) ? "instagram" : /facebook/.test(href) ? "facebook" : "youtube", place: place(el) });
  });

  /* "ended" and "toggle" do not bubble, so they are caught on the way down. */
  document.addEventListener("ended", function (e) {
    if (e.target.tagName === "VIDEO") track("film_complete", { film: e.target.getAttribute("aria-label") || "" });
  }, true);
  document.addEventListener("toggle", function (e) {
    var q = e.target.tagName === "DETAILS" && e.target.open && e.target.querySelector("summary");
    if (q) track("question_open", { question: text(q) });
  }, true);

  document.addEventListener("submit", function (e) {
    if (e.target.id !== "quick") return;
    track("planner_submit", { journey: field("pl-c"), month: field("pl-m"), travellers: field("pl-n") });
  });
  var started = false;
  document.addEventListener("focusin", function (e) {
    if (started || !e.target.closest || !e.target.closest("form#plan")) return;
    started = true; track("form_start", {});
  });
  function field(id) { var f = document.getElementById(id); return f ? f.value : ""; }
})();
