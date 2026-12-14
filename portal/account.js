/* flowwithshubhangi — client account */
(function () {
  var F = window.FWS, $ = F.$, $$ = F.$$, esc = F.esc;
  var GOALS = ["Flexibility", "Strength", "Weight management", "Pain relief", "Posture & mobility", "Stress & calm",
    "Better sleep", "Breath awareness", "Pregnancy & postpartum", "Balance", "Recovery", "Overall fitness"];
  var CHECKS = [
    ["flexibility", "Flexibility", "higher is better"], ["strength", "Strength", "higher is better"],
    ["energy", "Energy", "higher is better"], ["sleep", "Sleep", "higher is better"],
    ["calm", "Calm", "higher is better"], ["pain", "Pain", "lower is better"]];
  var MOODS = ["Calm", "Grateful", "Joyful", "Energised", "Tired", "Anxious", "Tender", "Restless"];
  var VIEWS = ["vLogin", "vInvite", "vOnboard", "vDash", "vLoading"];
  var data = null, tickTimer = null, lastReload = 0;

  function show(id) { VIEWS.forEach(function (v) { $("#" + v).hidden = v !== id; }); window.scrollTo(0, 0); }
  function msg(el, text, ok) { el.textContent = text || ""; el.className = "msg " + (text ? (ok ? "msg--ok" : "msg--error") : ""); }
  function firstName(n) { return String(n || "").split(" ")[0]; }

  $("#forgotLink").href = F.waLink(F.WHATSAPP, "Hi Shubhangi, I've forgotten my password for my flowwithshubhangi account. Could you send me a new link?");

  /* ---------------- start */
  var invite = new URLSearchParams(location.search).get("invite");
  if (invite) startInvite(invite);
  else if (F.token()) load();
  else show("vLogin");

  /* ---------------- sign in */
  var byEmail = false;
  F.phoneInput($("#lPhone"));
  $$(".seg button").forEach(function (b) {
    b.addEventListener("click", function () {
      byEmail = b.dataset.by === "email";
      $$(".seg button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      $("#lPhoneRow").hidden = byEmail; $("#lEmailRow").hidden = !byEmail;
      msg($("#loginMsg"), ""); (byEmail ? $("#lEmail") : $("#lPhone")).focus();
    });
  });
  $("#loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var m = $("#loginMsg"), btn = e.target.querySelector("button[type=submit]"), bad = byEmail ? "" : $("#lPhone")._phoneError();
    if (bad) return msg(m, bad);
    btn.disabled = true; msg(m, "Signing in…", true);
    F.api("POST", "/api/login", byEmail ? { email: $("#lEmail").value, password: $("#lPass").value } : { phone: $("#lPhone")._phone(), password: $("#lPass").value })
      .then(function (d) {
        F.setToken(d.token);
        if (d.role === "admin") { location.href = "admin.html"; return; }
        load();
      })
      .catch(function (err) { msg(m, err.message); })
      .finally(function () { btn.disabled = false; });
  });

  /* ---------------- invite link */
  function startInvite(tok) {
    show("vLoading");
    F.api("GET", "/api/invite?token=" + encodeURIComponent(tok)).then(function (d) {
      $("#invName").textContent = firstName(d.name);
      if (!d.firstTime) $("#invEyebrow").textContent = "Set a new password";
      if (d.phone) $("#invPhone").textContent = F.fmtPhone(d.phone);
      $("#consentRow").hidden = !d.needsConsent;
      show("vInvite");
    }).catch(function (err) {
      show("vLogin"); msg($("#loginMsg"), err.message);
    });
    $("#inviteForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#inviteMsg"), p1 = $("#iPass").value, p2 = $("#iPass2").value;
      if (p1 !== p2) return msg(m, "The two passwords don't match.");
      var btn = e.target.querySelector("button"); btn.disabled = true;
      F.api("POST", "/api/invite", { token: tok, password: p1, consent: $("#iConsent").checked })
        .then(function (d) {
          F.setToken(d.token);
          history.replaceState(null, "", location.pathname);
          if (d.role === "admin") { location.href = "admin.html"; return; }
          load(true);
        })
        .catch(function (err) { msg(m, err.message); })
        .finally(function () { btn.disabled = false; });
    });
  }

  /* ---------------- onboarding */
  function goalChips(box, selected) {
    box.innerHTML = GOALS.map(function (g, i) {
      return '<label class="chip"><input type="checkbox" value="' + esc(g) + '"' + (selected.indexOf(g) >= 0 ? " checked" : "") +
        '><span>' + esc(g) + "</span></label>";
    }).join("");
  }
  function chosen(box) { return $$("input:checked", box).map(function (i) { return i.value; }); }

  function onboard() {
    goalChips($("#goalChips"), data.user.goals || []);
    $("#oEmail").value = data.user.email || "";
    show("vOnboard");
  }
  $("#onboardForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var body = { goals: chosen($("#goalChips")), intake: { experience: $("#oExp").value, health: $("#oHealth").value }, email: $("#oEmail").value };
    F.api("POST", "/api/profile", body).then(function () { load(); }).catch(function (err) { msg($("#onboardMsg"), err.message); });
  });
  $("#skipOnboard").addEventListener("click", function () { try { sessionStorage.setItem("fws-skip-onboard", "1"); } catch (e) {} render(); });

  /* ---------------- load + render */
  function load(fresh) {
    show("vLoading");
    F.api("GET", "/api/me").then(function (d) {
      if (d.user.role === "admin") { location.href = "admin.html"; return; }
      data = d;
      var skipped = false; try { skipped = sessionStorage.getItem("fws-skip-onboard") === "1"; } catch (e) {}
      if ((fresh || !(d.user.goals || []).length) && !skipped && !(d.user.goals || []).length) onboard();
      else render();
    }).catch(function (err) {
      if (err.status === 401) { show("vLogin"); return; }
      show("vLogin"); msg($("#loginMsg"), err.message);
    });
  }

  function render() {
    var d = data, s = d.stats;
    $("#dName").textContent = firstName(d.user.name);
    renderNext(); renderTiles(); renderCalendar(); renderMonths(); renderMilestones(); renderChecks();
    renderNotes(); renderTables(); loadJournal();
    show("vDash");
    var cal = $(".cal"); if (cal) cal.scrollLeft = cal.scrollWidth;   // phones: start at the latest weeks
    clearInterval(tickTimer); tickTimer = setInterval(renderNext, 30000);
    var standalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
    $("#installHint").hidden = standalone;
  }

  function renderNext() {
    var box = $("#nextBox"), up = data.upcoming || [];
    if (!up.length) {
      box.innerHTML = '<div class="panel panel--forest"><p class="next__label">Your next class</p><p class="next__name">No class scheduled yet</p>' +
        '<p class="next__when">Shubhangi will add you to your class schedule. <a style="color:#D9A58F" href="' + F.waLink(F.WHATSAPP, "Hi Shubhangi, could you add me to a class schedule?") + '" target="_blank" rel="noopener">Message her</a></p></div>';
      return;
    }
    var c = up[0], now = Date.now(), mins = Math.round((c.starts - now) / 60000);
    var live = now >= c.starts && now < c.ends;
    var opensIn = Math.round((c.starts - 10 * 60000 - now) / 60000);
    if (!c.joinable && opensIn <= 0 && now < c.ends && now - lastReload > 60000) { lastReload = now; load(); return; }   // join window just opened: refresh (at most once a minute)
    var when = (c.date === F.todayMumbai() ? "Today" : weekday(c.date) + ", " + F.fmtShort(c.date)) + " · " + F.time12(c.start_time) + " · " + c.duration_min + " min";
    var count = live ? "Class is on now" : mins < 60 ? "Starts in " + mins + " min" : mins < 1440 ? "Starts in " + Math.floor(mins / 60) + " h " + (mins % 60) + " min" : "";
    var action;
    if (c.kind === "home" && !c.has_link) action = '<span class="pill">In person</span>';
    else if (data.stats.remaining <= 0) action = '<a class="btn btn--light" href="' + F.waLink(F.WHATSAPP, "Hi Shubhangi, I'd like to renew my yoga package.") + '" target="_blank" rel="noopener">Renew to join</a>';
    else if (c.can_join) action = '<button class="btn btn--light" type="button" id="joinBtn" data-batch="' + c.batch_id + '">Join class now</button>';
    else action = '<button class="btn btn--light" type="button" disabled>Join opens 10 min before</button>';
    box.innerHTML = '<div class="panel panel--forest next"><div><p class="next__label">Your next class</p><p class="next__name">' + esc(c.name) + "</p>" +
      '<p class="next__when">' + esc(when) + (c.location ? " · " + esc(c.location) : "") + "</p>" + (count ? '<p class="next__count">' + count + "</p>" : "") +
      '</div><div class="next__side">' + action + '<a href="#" id="icsLink">Add to my calendar</a>' +
      (up.length > 1 ? '<span class="p-small" style="color:var(--mist)">Then: ' + esc(up[1].name) + ", " + F.fmtShort(up[1].date) + " " + F.time12(up[1].start_time) + "</span>" : "") +
      '<p class="msg" id="joinMsg" style="color:#F3C9B8"></p></div></div>';
    var jb = $("#joinBtn");
    if (jb) jb.addEventListener("click", function () {
      jb.disabled = true; jb.textContent = "Opening…";
      F.api("POST", "/api/join", { batch_id: +jb.dataset.batch }).then(function (r) { location.href = r.url; })
        .catch(function (err) { $("#joinMsg").textContent = err.message; jb.disabled = false; jb.textContent = "Join class now"; });
    });
    $("#icsLink").addEventListener("click", function (e) {
      e.preventDefault();
      var a = document.createElement("a"); a.href = F.icsFor({ batch_id: c.batch_id, name: c.name, days: daysOf(c), start_time: c.start_time, duration_min: c.duration_min, starts: c.starts });
      a.download = "yoga-" + c.batch_id + ".ics"; document.body.appendChild(a); a.click(); a.remove();
    });
  }
  function daysOf(c) { return c.days || weekday(c.date).slice(0, 3); }
  function weekday(d) { return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date(d + "T00:00:00Z").getUTCDay()]; }

  function renderTiles() {
    var s = data.stats;
    var active = data.packages.filter(function (p) { return p.status === "active"; });
    var exp = active.filter(function (p) { return p.expires_on; }).map(function (p) { return p.expires_on; }).sort()[0];
    $("#tiles").innerHTML =
      tile("Sessions remaining", s.remaining, exp ? "Valid until " + F.fmtShort(exp) : active.length ? "In your current package" : "No active package", s.remaining <= 2 ? "tile--warn" : "tile--accent") +
      tile("Sessions done", s.total, s.first_session ? "Since " + F.fmtDate(s.first_session) : "Your journey starts soon") +
      tile("This month", s.this_month, "sessions practised") +
      tile("Week streak", s.streak_weeks, "Best: " + s.best_streak_weeks + (s.best_streak_weeks === 1 ? " week" : " weeks"));
  }
  function tile(label, num, sub, cls) {
    return '<div class="tile ' + (cls || "") + '"><div class="tile__label">' + label + '</div><div class="tile__num">' + num + '</div><p class="tile__sub">' + esc(sub) + "</p></div>";
  }

  // 20 weeks × 7 days, Monday first; one hue = practised
  function renderCalendar() {
    var done = {}; data.attendance.forEach(function (a) { done[a.date] = (done[a.date] || 0) + 1; });
    var today = new Date(F.todayMumbai() + "T00:00:00Z"), dow = (today.getUTCDay() + 6) % 7;
    var start = new Date(today.getTime() - (dow + 19 * 7) * 864e5), cells = [], count = 0;
    for (var i = 0; i < 140; i++) {
      var d = new Date(start.getTime() + i * 864e5), key = d.toISOString().slice(0, 10), fut = d > today;
      if (done[key]) count++;
      cells.push('<i class="' + (fut ? "future" : done[key] ? "on" : "") + '" data-tip="' + F.fmtDate(key) + (fut ? "" : done[key] ? " · practised" : " · no session") + '"></i>');
    }
    $("#cal").innerHTML = cells.join("");
    $("#cal").setAttribute("aria-label", count + " practice days in the last 20 weeks");
    $("#calCaption").textContent = count + " days in the last 20 weeks";
  }

  // Single-series bar chart, value labels on top (6 bars, so every value is readable)
  function renderMonths() {
    var m = data.stats.months, W = 420, H = 150, pad = 22, bw = 34;
    var max = Math.max(4, Math.max.apply(null, m.map(function (x) { return x.sessions; })));
    var step = (W - pad * 2) / m.length;
    var bars = m.map(function (x, i) {
      var h = Math.round((x.sessions / max) * (H - 50)), X = pad + i * step + (step - bw) / 2, Y = H - 24 - h;
      return (h ? '<path class="bar" tabindex="0" data-tip="' + F.fmtMonth(x.month) + ": " + x.sessions + ' sessions" d="M' + X + "," + (H - 24) + "V" + (Y + 4) +
        "q0,-4 4,-4h" + (bw - 8) + "q4,0 4,4V" + (H - 24) + 'Z"/>' : "") +
        '<text class="val" x="' + (X + bw / 2) + '" y="' + (Y - 6) + '" text-anchor="middle">' + x.sessions + "</text>" +
        '<text x="' + (X + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + F.fmtMonth(x.month) + "</text>";
    }).join("");
    $("#monthChart").innerHTML = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Sessions per month">' +
      '<line class="axis" x1="' + pad + '" x2="' + (W - pad) + '" y1="' + (H - 24) + '" y2="' + (H - 24) + '"/>' + bars + "</svg>";
  }

  function renderMilestones() {
    var s = data.stats;
    $("#badges").innerHTML = s.milestones.map(function (m) {
      return '<div class="badge' + (m.reached ? " is-on" : "") + '" title="' + m.n + (m.n === 1 ? " session" : " sessions") + (m.reached ? " · reached" : "") + '"><span><strong>' + m.n + "</strong>" + (m.n === 1 ? "first" : "sessions") + "</span></div>";
    }).join("");
    $("#nextMilestone").textContent = s.next_milestone ? (s.next_milestone - s.total) + " to go until " + s.next_milestone : "Every milestone reached 🌿";
    var w = s.streak_weeks;
    $("#streakBox").innerHTML = '<div class="tile"><div class="tile__label">Consistency</div><p style="margin:8px 0 0;font:400 22px/1.4 var(--serif)">' +
      (w >= 4 ? "You've practised " + w + " weeks in a row. That steadiness is where the change happens." :
       w >= 1 ? w + (w === 1 ? " week" : " weeks") + " in a row. One session a week keeps your streak alive." :
       s.total ? "Start a new streak this week. Even one session counts." : "Your first session starts your streak.") + "</p></div>";
  }

  /* ---- check-ins: one small chart per measure (single series each, fixed 1–10 scale) */
  function renderChecks() {
    var list = data.checkins || [];
    $("#sparks").innerHTML = CHECKS.map(function (c) {
      var pts = list.filter(function (x) { return x[c[0]] != null; }).map(function (x) { return { d: x.date, v: x[c[0]] }; });
      var last = pts.length ? pts[pts.length - 1].v : null, first = pts.length ? pts[0].v : null;
      var delta = pts.length > 1 ? last - first : 0;
      var better = c[0] === "pain" ? delta < 0 : delta > 0;
      var trend = pts.length > 1 && delta !== 0 ? (better ? "▲ improved by " + Math.abs(delta) : "▼ " + Math.abs(delta) + " since first") : pts.length > 1 ? "steady" : "";
      return '<div class="spark"><div class="spark__head"><span>' + c[1] + ' <span class="spark__hint">(' + c[2] + ')</span></span><strong>' + (last == null ? "–" : last) + "</strong></div>" +
        spark(pts) + '<div class="spark__hint">' + (pts.length ? trend || "First check-in recorded" : "No check-ins yet") + "</div></div>";
    }).join("");
    var rows = list.slice().reverse();
    $("#checkinTable").innerHTML = rows.length ? '<table class="table"><thead><tr><th>Date</th>' + CHECKS.map(function (c) { return '<th class="num">' + c[1] + "</th>"; }).join("") +
      "<th>Note</th></tr></thead><tbody>" + rows.map(function (r) {
        return "<tr><td>" + F.fmtDate(r.date) + "</td>" + CHECKS.map(function (c) { return '<td class="num">' + (r[c[0]] == null ? "–" : r[c[0]]) + "</td>"; }).join("") + "<td>" + esc(r.note || "") + "</td></tr>";
      }).join("") + "</tbody></table>" : '<p class="empty">No check-ins yet.</p>';
  }
  function spark(pts) {
    var W = 240, H = 64, px = 6, py = 8;
    if (!pts.length) return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><line class="axis" x1="0" x2="' + W + '" y1="' + (H - py) + '" y2="' + (H - py) + '"/></svg>';
    var xs = function (i) { return pts.length === 1 ? W / 2 : px + i * (W - px * 2) / (pts.length - 1); };
    var ys = function (v) { return H - py - (v - 1) / 9 * (H - py * 2); };
    var path = pts.map(function (p, i) { return (i ? "L" : "M") + xs(i).toFixed(1) + "," + ys(p.v).toFixed(1); }).join("");
    var dots = pts.map(function (p, i) {
      return '<circle class="hit" r="12" cx="' + xs(i) + '" cy="' + ys(p.v) + '" tabindex="0" data-tip="' + F.fmtDate(p.d) + ": " + p.v + '/10"/>' +
        '<circle class="dot" r="4" cx="' + xs(i) + '" cy="' + ys(p.v) + '"/>';
    }).join("");
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Trend over ' + pts.length + ' check-ins"><line class="axis" x1="0" x2="' + W + '" y1="' + (H - py) + '" y2="' + (H - py) + '"/>' +
      (pts.length > 1 ? '<path class="line" d="' + path + '"/>' : "") + dots + "</svg>";
  }

  $("#checkinBtn").addEventListener("click", function () {
    var f = $("#checkinForm");
    if (!f.hidden) { f.hidden = true; return; }
    var last = (data.checkins || [])[data.checkins.length - 1] || {};
    f.innerHTML = '<div class="grid grid--2">' + CHECKS.map(function (c) {
      var v = last[c[0]] || 5;
      return '<label class="range"><span>' + c[1] + '</span><input type="range" min="1" max="10" name="' + c[0] + '" value="' + v + '"><output>' + v + "</output></label>";
    }).join("") + '</div><label>Anything you noticed this month? (optional)<textarea name="note" style="min-height:70px"></textarea></label>' +
      '<div><button class="btn btn--small" type="submit">Save check-in</button></div><p class="msg" id="checkMsg"></p>';
    $$("input[type=range]", f).forEach(function (r) { r.addEventListener("input", function () { r.nextElementSibling.textContent = r.value; }); });
    f.hidden = false;
  });
  $("#checkinForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var body = {}; $$("input[type=range]", e.target).forEach(function (r) { body[r.name] = +r.value; });
    body.note = e.target.note.value;
    F.api("POST", "/api/checkin", body).then(function () { e.target.hidden = true; toast("Check-in saved. Lovely work."); load(); })
      .catch(function (err) { msg($("#checkMsg"), err.message); });
  });

  /* ---------------- journal */
  var jEntries = [], jEditing = null;
  $("#jMoods").innerHTML = MOODS.map(function (x) { return '<label class="chip"><input type="checkbox" value="' + x + '"><span>' + x + "</span></label>"; }).join("");
  $("#jMoods").addEventListener("change", function (e) { $$("input", $("#jMoods")).forEach(function (i) { if (i !== e.target) i.checked = false; }); });   // one mood, or none
  function loadJournal(older) {
    var last = older && jEntries.length ? jEntries[jEntries.length - 1].id : "";
    F.api("GET", "/api/journal" + (last ? "?before=" + last : "")).then(function (d) {
      jEntries = last ? jEntries.concat(d.entries) : d.entries;
      $("#jMore").hidden = !d.more;
      $("#jList").innerHTML = jEntries.length ? jEntries.map(function (j) {
        return '<div class="note"><p>' + esc(j.body) + "</p><time>" + F.when(j.created_at) + (j.mood ? " · " + esc(j.mood) : "") + (j.updated_at ? " · edited" : "") + '</time> <span class="pill' + (j.shared ? " pill--ok" : "") + '">' + (j.shared ? "Shared with Shubhangi" : "Private") +
          '</span> <button class="linkish" type="button" data-jedit="' + j.id + '">Edit</button> <button class="linkish" type="button" data-jdel="' + j.id + '">Delete</button></div>';
      }).join("") : '<p class="empty">Your first entry will appear here.</p>';
    }).catch(function (err) { msg($("#journalMsg"), err.message); });
  }
  function jReset() {
    jEditing = null; var f = $("#journalForm"); f.reset();
    f.querySelector("button[type=submit]").textContent = "Save entry"; $("#jCancel").hidden = true; msg($("#journalMsg"), "");
  }
  $("#jMore").addEventListener("click", function () { loadJournal(true); });
  $("#jCancel").addEventListener("click", jReset);
  $("#jList").addEventListener("click", function (e) {
    var ed = e.target.closest("[data-jedit]"), del = e.target.closest("[data-jdel]"), f = $("#journalForm");
    if (ed) {
      var j = jEntries.filter(function (x) { return x.id === +ed.dataset.jedit; })[0];
      jEditing = j.id; f.body.value = j.body; f.shared.checked = !!j.shared;
      $$("input", $("#jMoods")).forEach(function (i) { i.checked = i.value === j.mood; });
      f.querySelector("button[type=submit]").textContent = "Save changes"; $("#jCancel").hidden = false; msg($("#journalMsg"), "");
      f.scrollIntoView({ behavior: "smooth", block: "center" }); f.body.focus({ preventScroll: true });
    }
    if (del && confirm("Delete this entry? This can't be undone.")) {
      F.api("DELETE", "/api/journal/" + del.dataset.jdel).then(function () { if (jEditing === +del.dataset.jdel) jReset(); toast("Entry deleted"); loadJournal(); })
        .catch(function (err) { msg($("#journalMsg"), err.message); });
    }
  });
  $("#journalForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    F.api(jEditing ? "PATCH" : "POST", "/api/journal" + (jEditing ? "/" + jEditing : ""), { body: f.body.value, mood: chosen($("#jMoods"))[0] || null, shared: f.shared.checked })
      .then(function () { toast(f.shared.checked ? "Saved and shared with Shubhangi" : "Saved privately"); jReset(); loadJournal(); })
      .catch(function (err) { msg($("#journalMsg"), err.message); }).finally(function () { btn.disabled = false; });
  });

  function renderNotes() {
    var n = data.notes || [];
    $("#notes").innerHTML = n.length ? n.map(function (x) { return '<div class="note"><p>' + esc(x.body) + "</p><time>" + F.fmtDate(x.created_at) + "</time></div>"; }).join("")
      : '<p class="empty">Shubhangi’s notes after your sessions will appear here.</p>';
    $("#plan").innerHTML = data.plan ? '<pre class="plan">' + esc(data.plan.body) + '</pre><p class="p-small p-muted" style="margin-top:8px">Updated ' + F.fmtDate(data.plan.updated_at) + "</p>"
      : '<p class="empty">Your personal home practice will appear here once Shubhangi shares it.</p>';
  }

  function renderTables() {
    var pk = data.packages;
    $("#packages").innerHTML = pk.length ? '<table class="table"><thead><tr><th>Package</th><th class="num">Used</th><th class="num">Left</th><th>Status</th></tr></thead><tbody>' +
      pk.map(function (p) {
        var pill = p.status === "active" ? "pill--ok" : p.status === "used" ? "" : "pill--off";
        return "<tr><td>" + esc(p.title) + '<br><span class="p-small p-muted">From ' + F.fmtShort(p.start_date) + (p.expires_on ? " · until " + F.fmtShort(p.expires_on) : "") + '</span></td><td class="num">' + p.used + "/" + p.total +
          '</td><td class="num">' + p.remaining + '</td><td><span class="pill ' + pill + '">' + ({ active: "Active", used: "Completed", expired: "Expired", closed: "Closed" }[p.status]) + "</span></td></tr>";
      }).join("") + "</tbody></table>" : '<p class="empty">No packages yet.</p>';
    var pay = data.payments;
    $("#payments").innerHTML = pay.length ? '<table class="table"><thead><tr><th>Date</th><th>Method</th><th class="num">Amount</th></tr></thead><tbody>' +
      pay.map(function (p) { return "<tr><td>" + F.fmtDate(p.paid_on) + "</td><td>" + esc(p.method.toUpperCase()) + (p.ref ? ' <span class="p-small p-muted">' + esc(p.ref) + "</span>" : "") + '</td><td class="num">' + F.rupees(p.amount_paise) + "</td></tr>"; }).join("") +
      "</tbody></table>" : '<p class="empty">No payments recorded yet.</p>';
    var h = data.attendance;
    $("#history").innerHTML = h.length ? '<table class="table"><thead><tr><th>Date</th><th>Class</th><th>Type</th></tr></thead><tbody>' +
      h.slice(0, 60).map(function (a) { return "<tr><td>" + F.fmtDate(a.date) + "</td><td>" + esc(a.batch || "Session") + "</td><td>" + esc(F.KIND_LABEL[a.kind] || a.kind) + "</td></tr>"; }).join("") +
      "</tbody></table>" + (h.length > 60 ? '<p class="p-small p-muted">Showing your latest 60 of ' + h.length + " sessions.</p>" : "") : '<p class="empty">Your sessions will be listed here.</p>';
  }

  /* ---------------- profile, sign out, print */
  $("#profileBtn").addEventListener("click", function () {
    var p = $("#profilePanel"); p.hidden = !p.hidden;
    $("#pPhone").value = F.fmtPhone(data.user.phone);
    $("#pEmail").value = data.user.email || "";
    goalChips($("#pGoals"), data.user.goals || []);
    if (!p.hidden) p.scrollIntoView({ behavior: "smooth" });
  });
  $("#closeProfile").addEventListener("click", function () { $("#profilePanel").hidden = true; });
  $("#goalsForm").addEventListener("submit", function (e) {
    e.preventDefault();
    F.api("POST", "/api/profile", { email: $("#pEmail").value, goals: chosen($("#pGoals")) })
      .then(function () { msg($("#goalsMsg"), "Saved.", true); data.user.goals = chosen($("#pGoals")); data.user.email = $("#pEmail").value.trim().toLowerCase(); })
      .catch(function (err) { msg($("#goalsMsg"), err.message); });
  });
  $("#pwForm").addEventListener("submit", function (e) {
    e.preventDefault();
    F.api("POST", "/api/password", { current: $("#pwCur").value, next: $("#pwNew").value })
      .then(function () { msg($("#pwMsg"), "Password changed.", true); e.target.reset(); })
      .catch(function (err) { msg($("#pwMsg"), err.message); });
  });
  $("#logoutBtn").addEventListener("click", function () {
    F.api("POST", "/api/logout").catch(function () {}).finally(function () { F.setToken(""); location.href = "account.html"; });
  });
  $("#printBtn").addEventListener("click", function () { window.print(); });

  /* ---------------- tooltips for charts & calendar */
  var tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; document.body.appendChild(tip);
  function showTip(el) { var r = el.getBoundingClientRect(); tip.textContent = el.getAttribute("data-tip"); tip.style.left = (r.left + r.width / 2) + "px"; tip.style.top = r.top + "px"; tip.hidden = false; }
  document.addEventListener("mouseover", function (e) { var t = e.target.closest && e.target.closest("[data-tip]"); if (t) showTip(t); else tip.hidden = true; });
  document.addEventListener("focusin", function (e) { if (e.target.getAttribute && e.target.getAttribute("data-tip")) showTip(e.target); });
  document.addEventListener("focusout", function () { tip.hidden = true; });

  function toast(t) { var el = document.createElement("div"); el.className = "toast"; el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 3200); }
})();
