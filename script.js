(function () {
  var root = document.documentElement;

  // Mobile menu
  var toggle = document.getElementById("navToggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = root.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open);
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    document.querySelectorAll("#navLinks a").forEach(function (a) {
      a.addEventListener("click", function () { root.classList.remove("nav-open"); });
    });
  }

  // Header shadow once the page scrolls
  var nav = document.getElementById("nav");
  var onScroll = function () { nav && nav.classList.toggle("is-scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Reveal on scroll
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("is-in"); });
  }

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // Booking form: preselect what the visitor clicked (contact.html?interest=private)
  var form = document.getElementById("bookingForm");
  if (!form) return;
  var interest = new URLSearchParams(location.search).get("interest");
  if (interest) {
    var opt = form.querySelector('input[name="interest"][data-key="' + interest + '"]');
    if (opt) opt.checked = true;
  }

  var status = document.getElementById("formStatus");
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    status.className = "form__status";
    status.textContent = "Sending…";
    fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok || String(res.d.success) === "false") throw new Error(res.d.message || "Failed");
        form.reset();
        status.className = "form__status is-ok";
        status.textContent = "Thank you — your message is on its way. I’ll be in touch soon.";
      })
      .catch(function () {
        status.className = "form__status is-error";
        status.innerHTML = 'Sorry, that didn’t send. Please email <a href="mailto:hello@flowwithshubhangi.com">hello@flowwithshubhangi.com</a>.';
      })
      .finally(function () { btn.disabled = false; });
  });
})();
