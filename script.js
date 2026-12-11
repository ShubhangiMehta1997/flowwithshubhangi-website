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


  // Ambient sound: on by default, generated live (soft drone + occasional singing bowl).
  // Fades out whenever the tab is hidden or the window is minimised; remembers the visitor's choice.
  (function () {
    var btn = document.getElementById("soundToggle");
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!btn || !AC) { if (btn) btn.hidden = true; return; }
    var label = btn.querySelector(".sound__label");
    // v2: earlier test choices are forgotten once, so everyone starts with sound on.
    var KEY = "fws-sound-v2", ctx, master, bowlTimer, on = false, wanted = false;
    // On by default; a visitor's "off" choice is remembered.
    wanted = true;
    try { wanted = localStorage.getItem(KEY) !== "off"; } catch (e) {}

    function build() {
      // iPhone/iPad: play like music (as YouTube does) rather than as a muted-by-silent-switch effect.
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0;
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
      master.connect(lp); lp.connect(ctx.destination);
      // Tanpura-like drone: Sa and Pa with slow shimmer
      [[110, .05], [165, .03], [220, .022], [110.6, .03]].forEach(function (p) {
        var o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
        o.type = "sine"; o.frequency.value = p[0]; g.gain.value = p[1];
        lfo.frequency.value = .05 + Math.random() * .08; lg.gain.value = p[1] * .6;
        lfo.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(master); o.start(); lfo.start();
      });
    }
    function bowl() {
      if (!on) return;
      var t = ctx.currentTime, base = [261.6, 293.7, 329.6, 392][Math.floor(Math.random() * 4)];
      [[1, .09, 9], [2.71, .035, 6], [5.4, .012, 3.5]].forEach(function (p) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = base * p[0];
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p[1], t + .02);
        g.gain.exponentialRampToValueAtTime(.0001, t + p[2]);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + p[2] + .1);
      });
      bowlTimer = setTimeout(bowl, 14000 + Math.random() * 12000);
    }
    function fade(to, secs) {
      var t = ctx.currentTime; master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(to, t + secs);
    }
    function playing() { return on && ctx && ctx.state === "running"; }
    function start() {
      if (!ctx) build();
      var p = ctx.resume();
      on = true; fade(.55, 3); clearTimeout(bowlTimer); bowlTimer = setTimeout(bowl, 2500);
      if (p && p.then) p.then(render, render); else render();
    }
    function stop(secs) {
      on = false; clearTimeout(bowlTimer);
      if (!ctx) return;
      fade(0, secs); setTimeout(function () { if (!on) ctx.suspend(); }, secs * 1000 + 100);
    }
    function render() {
      var waiting = wanted && !playing() && !document.hidden;
      btn.setAttribute("aria-pressed", wanted);
      btn.classList.toggle("sound--waiting", waiting);
      label.textContent = waiting ? "Tap for sound" : wanted ? "Sound on" : "Sound off";
      btn.title = waiting ? "Play calm ambient sound" : wanted ? "Turn off ambient sound" : "Play calm ambient sound";
    }
    btn.addEventListener("click", function () {
      // If sound is meant to be on but the browser hasn't let it start yet, this tap starts it.
      if (wanted && !playing()) { start(); return; }
      wanted = !wanted; try { localStorage.setItem(KEY, wanted ? "on" : "off"); } catch (e) {}
      render(); wanted ? start() : stop(1.2);
    });
    // Pause when the visitor switches tab, minimises or leaves; resume gently when they return.
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(.6); else if (wanted && ctx) start();
      render();
    });
    window.addEventListener("pagehide", function () { stop(.2); });
    // Browsers only allow audio after the visitor's first tap, click or key press on the page.
    // Start then (unless that first tap is on the sound button itself, which toggles instead).
    // Keep listening until the audio is actually running (a touch "pointerdown" alone is not
    // enough for mobile browsers; the following "touchend" or "click" is).
    var EVENTS = ["pointerdown", "pointerup", "touchend", "click", "keydown"];
    function resume(e) {
      if (e && e.target && e.target.closest && e.target.closest("#soundToggle")) return;
      if (!wanted || document.hidden) return;
      if (!playing()) start();
      if (ctx && ctx.state === "running") EVENTS.forEach(function (ev) { document.removeEventListener(ev, resume, true); });
    }
    EVENTS.forEach(function (ev) { document.addEventListener(ev, resume, true); });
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
