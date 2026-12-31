/* The planner in the banner, the enquiry form it feeds, and the story films.
   An enquiry is saved to the leads sheet (data-leads) and, in the same tap, WhatsApp opens with the same details
   typed in, so the visitor only has to press Send. WhatsApp is opened inside the tap itself (browsers block it
   later), and the save is sent with keepalive so it finishes even when the phone switches to WhatsApp.
   The page says "Thank you" only once the enquiry is saved. If it is not, the visitor is asked to press Send. */
(function () {
  function planUrl(number, template, v) {
    return "https://wa.me/" + number + "?text=" + encodeURIComponent(template.replace(/\{(\w+)\}/g, function (m, k) { return k in v ? v[k] : m; }));
  }
  /* The number typed, with the country picked beside it. An Indian mobile comes back as its 10 digits, any other
     number as "+" and all its digits, and "" when it cannot be a phone number. A number typed with + or 00 says its
     own country, whatever is picked. "+91 98765 43210", "098765 43210" and "9876543210" are the same number. */
  function mobile(text, code) {
    var t = String(text).trim(), d = t.replace(/\D/g, "");
    if (code === undefined) code = "91";
    if (/^\(?(\+|00)/.test(t)) { d = d.replace(/^00/, ""); code = (d.match(/^(91|1)/) || [""])[0]; d = d.slice(code.length); }
    else if (!code) return "";
    d = d.replace(/^0+/, "");
    if (code === "91") { d = d.replace(/^91(?=\d{10}$)/, ""); return /^[6-9]\d{9}$/.test(d) ? d : ""; }
    if (code === "1") { d = d.replace(/^1(?=\d{10}$)/, ""); return /^[2-9]\d{9}$/.test(d) ? "+1" + d : ""; }
    if (code && d.indexOf(code) === 0 && d.length - code.length >= 8) d = d.slice(code.length);
    return /^[1-9]\d{7,14}$/.test(code + d) && d.length >= 7 ? "+" + code + d : "";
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

  /* What to type depends on the country picked. */
  function hint() {
    var code = $("en-cc").value;
    $("en-tel").placeholder = code ? "WhatsApp number" : "+ code and number";
    $("er-tel").textContent = "";
  }
  $("en-cc").addEventListener("change", hint); hint();

  function save(lead) {
    var url = form.getAttribute("data-leads"), stop, timer;
    if (!url) return Promise.resolve(false);
    stop = new AbortController(); timer = setTimeout(function () { stop.abort(); }, 25000);
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(lead), signal: stop.signal, keepalive: true })
      .then(function (r) { return r.json(); }).then(function (r) { return r.ok === true; })
      .catch(function () { return false; }).then(function (ok) { clearTimeout(timer); return ok; });
  }
  form.addEventListener("submit", function (e) {
    var name = $("en-name").value.trim(), code = $("en-cc").value, tel = mobile($("en-tel").value, code), first = name.split(" ")[0], v, wa, tab = null;
    e.preventDefault();
    $("er-name").textContent = name.length < 2 ? "Please enter your name." : "";
    $("er-tel").textContent = tel ? "" : code === "91" ? "Please enter a 10-digit mobile number, or pick your country." : code ? "Please check the number." : "Please start with + and your country code.";
    if (name.length < 2) { $("en-name").focus(); return; }
    if (!tel) { $("en-tel").focus(); return; }
    v = { circuit: $("en-c").value, month: $("en-m").value || form.getAttribute("data-no-month"), travellers: $("en-n").value, name: name };
    wa = planUrl(form.getAttribute("data-number"), form.getAttribute("data-message"), v);
    /* A robot that filled the hidden field gets no WhatsApp. */
    if (!$("en-site").value) { tab = window.open(wa, "_blank"); if (tab) tab.opener = null; }
    $("done-title").textContent = "One last step, " + first + ".";
    $("done-text").textContent = tab ? "WhatsApp has opened with your details. Press Send there and we will reply within a day."
      : "Tap below and press Send in WhatsApp, so we can reply within a day.";
    $("done-wa").textContent = tab ? "Open WhatsApp again" : "Send on WhatsApp";
    $("done-wa").href = wa; $("done-wa").hidden = false;
    form.hidden = true; $("plan-done").hidden = false; $("plan-done").focus({ preventScroll: true });
    $("plan-done").scrollIntoView({ block: "center" });
    save({ name: name, mobile: tel, journey: v.circuit, month: v.month, travellers: v.travellers, website: $("en-site").value,
           from: query.get("from") || document.referrer || "direct", device: innerWidth <= 820 ? "phone" : "computer" }).then(function (saved) {
      if (saved) $("done-title").textContent = "Thank you, " + first + ".";
      else {   /* "may not": when the answer is lost on the way, the sheet can still have the enquiry */
        $("done-text").textContent = "Your details may not have reached us. Press Send in WhatsApp and we will reply within a day.";
        $("done-wa").textContent = "Send on WhatsApp";
      }
      /* Counted without the name or the number. generate_lead is Google Analytics' own name for an enquiry. */
      if (window.track) window.track(saved ? "generate_lead" : "enquiry_not_saved", { journey: v.circuit, month: v.month, travellers: v.travellers, from: query.get("from") || "", whatsapp: tab ? "opened" : "blocked" });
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
