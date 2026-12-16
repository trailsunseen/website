/* The planner in the banner, the enquiry form it feeds, and the story films.
   An enquiry is saved to the leads sheet (data-leads). If that is not set up, or fails, the visitor is asked
   to send the same details on WhatsApp: the page never says "thank you" for an enquiry it has lost. */
(function () {
  function planUrl(number, template, v) {
    return "https://wa.me/" + number + "?text=" + encodeURIComponent(template.replace(/\{(\w+)\}/g, function (m, k) { return k in v ? v[k] : m; }));
  }
  /* "+91 98765 43210", "098765 43210" and "9876543210" are the same number. "" when it is not an Indian mobile. */
  function mobile(text) {
    var d = String(text).replace(/\D/g, "").replace(/^(0091|91|0)(?=\d{10}$)/, "");
    return /^[6-9]\d{9}$/.test(d) ? d : "";
  }
  if (typeof document === "undefined") {   /* loaded by the tests in node */
    module.exports = { planUrl: planUrl, mobile: mobile };
    return;
  }
  function $(id) { return document.getElementById(id); }
  var form = $("plan"), query = new URLSearchParams(location.search);
  if (form) enquiry();
  films();

  function enquiry() {

  function pick(slug) {
    ["pl-c", "en-c"].forEach(function (id) {
      [].forEach.call($(id).options, function (o) { if (o.getAttribute("data-slug") === slug) $(id).value = o.value; });
    });
  }
  if (query.get("journey")) pick(query.get("journey"));

  function toForm() {
    form.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    $("en-name").focus({ preventScroll: true });
  }
  /* What is chosen in the banner is already chosen in the form. */
  ["c", "m", "n"].forEach(function (k) {
    $("pl-" + k).addEventListener("change", function () { $("en-" + k).value = $("pl-" + k).value; });
  });
  $("quick").addEventListener("submit", function (e) {
    e.preventDefault();
    ["c", "m", "n"].forEach(function (k) { $("en-" + k).value = $("pl-" + k).value; });
    toForm();
  });
  [].forEach.call(document.querySelectorAll('a[href$="#plan"]'), function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); if (a.getAttribute("data-journey")) pick(a.getAttribute("data-journey")); toForm(); });
  });
  if (location.hash === "#plan") window.addEventListener("load", function () { form.scrollIntoView({ block: "center", behavior: "auto" }); });

  function save(lead) {
    var url = form.getAttribute("data-leads"), stop, timer;
    if (!url) return Promise.resolve(false);
    stop = new AbortController(); timer = setTimeout(function () { stop.abort(); }, 25000);
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(lead), signal: stop.signal })
      .then(function (r) { return r.json(); }).then(function (r) { return r.ok === true; })
      .catch(function () { return false; }).then(function (ok) { clearTimeout(timer); return ok; });
  }
  form.addEventListener("submit", function (e) {
    var name = $("en-name").value.trim(), tel = mobile($("en-tel").value), button = form.querySelector("button"), v;
    e.preventDefault();
    $("er-name").textContent = name.length < 2 ? "Please enter your name." : "";
    $("er-tel").textContent = tel ? "" : "Please enter a 10-digit mobile number.";
    if (name.length < 2) { $("en-name").focus(); return; }
    if (!tel) { $("en-tel").focus(); return; }
    v = { circuit: $("en-c").value, month: $("en-m").value || form.getAttribute("data-no-month"), travellers: $("en-n").value, name: name };
    button.disabled = true; button.textContent = "Sending…";
    save({ name: name, mobile: tel, journey: v.circuit, month: v.month, travellers: v.travellers, website: $("en-site").value,
           from: query.get("from") || document.referrer || "direct", device: innerWidth <= 820 ? "phone" : "computer" }).then(function (saved) {
      button.disabled = false; button.textContent = "Send";
      $("done-title").textContent = saved ? "Thank you, " + name.split(" ")[0] + "." : "One last step, " + name.split(" ")[0] + ".";
      $("done-text").textContent = saved ? "We have your details and will message you on WhatsApp within a day."
        : "Tap below and press Send in WhatsApp, so your details reach us.";
      $("done-wa").href = planUrl(form.getAttribute("data-number"), form.getAttribute("data-message"), v);
      $("done-wa").hidden = saved; form.hidden = true; $("plan-done").hidden = false; $("plan-done").focus({ preventScroll: true });
      $("plan-done").scrollIntoView({ block: "center" });
    });
  });

  }

  /* Films: one clear play button over the still; one film at a time; back to the still at the end. */
  function films() {
  [].forEach.call(document.querySelectorAll(".reel"), function (box) {
    var film = box.querySelector("video"), b = document.createElement("button");
    film.controls = false; b.type = "button"; b.className = "play"; b.setAttribute("aria-label", "Play: " + film.getAttribute("aria-label"));
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>';
    b.addEventListener("click", function () {
      [].forEach.call(document.querySelectorAll(".reel video"), function (o) { if (o !== film) o.pause(); });
      b.hidden = true; box.classList.add("on"); film.controls = true; film.play();
    });
    film.addEventListener("ended", function () { b.hidden = false; box.classList.remove("on"); film.controls = false; film.load(); });
    box.appendChild(b);
  });
  }
})();
