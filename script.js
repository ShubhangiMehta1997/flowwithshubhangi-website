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
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px" }) : null;
  function initReveal() {
    document.querySelectorAll("#main .reveal:not(.is-in)").forEach(function (el) { io ? io.observe(el) : el.classList.add("is-in"); });
  }


  // Ambient sound: on by default. A calm 60-second loop (tanpura-like drone + singing bowls),
  // played as ordinary media so it works on iPhone too. Browsers only allow sound after the
  // visitor's first tap/click/key, so it starts then; it pauses when the tab is hidden.
  (function () {
    var btn = document.getElementById("soundToggle");
    if (!btn || !window.Audio) { if (btn) btn.hidden = true; return; }
    var label = btn.querySelector(".sound__label");
    var KEY = "fws-sound-v2", wanted = true, live = false, fadeTimer;
    try { wanted = localStorage.getItem(KEY) !== "off"; } catch (e) {}
    var audio = new Audio();
    audio.src = "/assets/ambient.wav";
    audio.loop = true;
    audio.preload = "none";
    audio.setAttribute("playsinline", "");
    var TARGET = .8;   // desktop volume (iPhones ignore volume; the file itself is recorded softly)

    function fadeTo(to, secs, done) {
      clearInterval(fadeTimer);
      var from = audio.volume, steps = Math.max(1, Math.round(secs * 20)), i = 0;
      fadeTimer = setInterval(function () {
        i++; try { audio.volume = Math.max(0, Math.min(1, from + (to - from) * i / steps)); } catch (e) {}
        if (i >= steps) { clearInterval(fadeTimer); if (done) done(); }
      }, 50);
    }
    function start() {
      try { audio.volume = live ? audio.volume : 0; } catch (e) {}
      var p;
      try { p = audio.play(); } catch (e) { p = null; }
      if (p && p.then) {
        p.then(function () { live = true; fadeTo(TARGET, 2.5); render(); detach(); },
               function () { live = false; render(); attach(); });
      } else if (!audio.paused) { live = true; fadeTo(TARGET, 2.5); detach(); }
      render();
    }
    function stop(secs) {
      live = false;
      fadeTo(0, secs || .01, function () { audio.pause(); });
      render();
    }
    function render() {
      var waiting = wanted && !live && !document.hidden;
      btn.setAttribute("aria-pressed", wanted);
      btn.classList.toggle("sound--waiting", waiting);
      label.textContent = waiting ? "Tap for sound" : wanted ? "Sound on" : "Sound off";
      btn.title = waiting ? "Play calm ambient sound" : wanted ? "Turn off ambient sound" : "Play calm ambient sound";
    }
    btn.addEventListener("click", function () {
      if (wanted && !live) { start(); return; }   // on, but not started yet: this tap starts it
      wanted = !wanted; try { localStorage.setItem(KEY, wanted ? "on" : "off"); } catch (e) {}
      wanted ? start() : stop(1);
      render();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { if (live) { stop(.4); live = false; } }
      else if (wanted && audio.currentTime > 0) start();
      render();
    });
    window.addEventListener("pagehide", function () { audio.pause(); });

    // First tap, click or key press anywhere on the page starts the sound. Keep listening until
    // it is really playing (some phones refuse on the first touch event but accept the next).
    var EVENTS = ["touchend", "click", "pointerup", "keydown"];
    function kick(e) {
      if (e && e.target && e.target.closest && e.target.closest("#soundToggle")) return;
      if (wanted && !live && !document.hidden) start();
    }
    function detach() { EVENTS.forEach(function (ev) { document.removeEventListener(ev, kick, true); }); }
    function attach() { EVENTS.forEach(function (ev) { document.addEventListener(ev, kick, true); }); }
    attach();
    render();
  })();

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // Booking form: preselect what the visitor clicked (contact.html?interest=private)
  function initForm() {
  var form = document.getElementById("bookingForm");
  if (!form) return;
  var interest = new URLSearchParams(location.search).get("interest");
  if (interest) {
    var opt = form.querySelector('input[name="interest"][data-key="' + interest + '"]');
    if (opt) opt.checked = true;
  }
  var focus = new URLSearchParams(location.search).get("focus"), msg = document.getElementById("f-msg");
  if (focus && msg && !msg.value) msg.value = "I'd like help with: " + focus.slice(0, 300) + ".\n\n";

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
  }

  function initPage() { initReveal(); initForm(); }
  initPage();

  // Soft page changes: links within the site swap the page content instead of reloading the
  // whole page, so the ambient sound keeps playing as visitors move around. Every page is still
  // a real, separate HTML file, so search engines, shared links and refresh behave as usual.
  var OWN_SCRIPTS = /(^|\/)(account|admin)(\.html)?$/;   // these pages run their own code: load normally
  function softTarget(a) {
    if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return null;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return null;
    var dir = function (p) { return p.slice(0, p.lastIndexOf("/") + 1); };
    if (dir(url.pathname) !== dir(location.pathname)) return null;   // live site <-> preview design: load normally
    if (OWN_SCRIPTS.test(url.pathname) || OWN_SCRIPTS.test(location.pathname)) return null;
    var last = url.pathname.split("/").pop();
    if (last.indexOf(".") !== -1 && !/\.html$/.test(last)) return null;   // files such as images or the sitemap
    if (url.pathname === location.pathname && url.search === location.search) return url.hash ? null : url;
    return url;
  }
  function go(href, push) {
    root.classList.add("is-loading");
    fetch(href, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var next = doc.getElementById("main");
        if (!next) throw new Error("no main");
        document.dispatchEvent(new Event("fws:leave"));
        if (push) history.pushState({ soft: true }, "", href);
        document.title = doc.title;
        [['meta[name="description"]', "content"], ['link[rel="canonical"]', "href"]].forEach(function (x) {
          var a = document.querySelector(x[0]), b = doc.querySelector(x[0]);
          if (a && b) a.setAttribute(x[1], b.getAttribute(x[1]));
        });
        document.body.className = doc.body.className;
        var fresh = doc.querySelectorAll("#navLinks a");
        document.querySelectorAll("#navLinks a").forEach(function (a, i) {
          if (fresh[i] && fresh[i].hasAttribute("aria-current")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
        });
        var main = document.getElementById("main");
        main.replaceWith(next);
        next.querySelectorAll("script").forEach(function (old) {   // run the page's own scripts
          if (old.type && old.type !== "text/javascript") return;
          var sc = document.createElement("script"); sc.text = old.textContent; old.replaceWith(sc);
        });
        root.classList.remove("nav-open");
        if (toggle) { toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "Open menu"); }
        var hash = new URL(href, location.href).hash, target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
        if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
        next.setAttribute("tabindex", "-1"); next.focus({ preventScroll: true });
        initPage(); onScroll();
      })
      .catch(function () { location.href = href; })
      .finally(function () { root.classList.remove("is-loading"); });
  }
  if (window.fetch && window.DOMParser && history.pushState) {
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var url = softTarget(e.target.closest && e.target.closest("a"));
      if (!url) return;
      e.preventDefault();
      go(url.href, true);
    });
    window.addEventListener("popstate", function () { go(location.href, false); });
  }
})();
