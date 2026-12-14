/* flowwithshubhangi — admin studio for Shubhangi */
(function () {
  var F = window.FWS, $ = F.$, $$ = F.$$, esc = F.esc;
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var KIND_LABEL = F.KIND_LABEL;
  var PRESETS = [
    ["group", 12, 0, "Group · 12 sessions"], ["group", 20, 0, "Group · Mon–Fri"],
    ["online", 12, 0, "Online · 12 sessions"], ["online", 20, 0, "Online · Mon–Fri"],
    ["home", 12, 0, "1 on 1 · 12 sessions"], ["home", 20, 0, "1 on 1 · Mon–Fri"],
    ["trial", 1, 0, "Trial session"]];
  var CHECKS = ["flexibility", "strength", "energy", "sleep", "calm", "pain"];
  var clients = [], showArchived = false, batches = [], current = null;

  if (!F.token()) { location.href = "account.html"; return; }

  /* ---------------- helpers */
  function toast(t) { var el = document.createElement("div"); el.className = "toast"; el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 3000); }
  function fail(err) { if (err.status === 401) { location.href = "account.html"; return; } toast(err.message); }
  function form(el) { var o = {}; $$("[name]", el).forEach(function (i) { o[i.name] = i.type === "checkbox" ? i.checked : i._phone ? i._phone() : i.value; }); return o; }
  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (sel ? " selected" : "") + ">" + esc(label) + "</option>"; }
  function inviteUrl(tok) { return location.origin + "/setup?k=" + tok; }
  function inviteText(name, tok, reset) {
    return "Namaste " + String(name).split(" ")[0] + " 🙏\n\n" + (reset ? "*Click here to set a new password:*" : "Welcome to the Flow Family!\n\n*Click here for Account Setup:*") + "\n" + inviteUrl(tok) +
      (reset ? "\n\nThe link works for 7 days." : "\n\nOnce you're set up, you can join your online classes, see your sessions and track your progress.\n\nThe link works for 7 days. After that, sign in at flowwithshubhangi.com/account with your phone number.");
  }
  function inviteBlock(c, tok) {
    return '<div class="panel panel--sand" style="margin-top:14px"><p style="margin:0 0 10px"><strong>Invite link for ' + esc(c.name) + "</strong> (valid 7 days)</p>" +
      '<input readonly style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--stone);background:var(--cream)" value="' + esc(inviteUrl(tok)) + '">' +
      '<div class="btn-row" style="margin-top:12px"><a class="btn btn--small" target="_blank" rel="noopener" href="' + F.waLink(c.phone, inviteText(c.name, tok, c.has_password)) + '">Send on WhatsApp</a>' +
      '<button class="btn btn--small btn--ghost" type="button" data-copy="' + esc(inviteUrl(tok)) + '">Copy link</button></div></div>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copy]");
    if (b) { navigator.clipboard.writeText(b.getAttribute("data-copy")).then(function () { toast("Copied"); }); }
  });

  /* ---------------- tabs */
  $$(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () { openTab(b.dataset.tab); });
  });
  function openTab(name) {
    $$(".tabs button").forEach(function (x) { x.setAttribute("aria-selected", x.dataset.tab === name); });
    ["today", "clients", "batches", "payments", "activity"].forEach(function (t) { $("#tab-" + t).hidden = t !== name; });
    ({ today: loadToday, clients: loadClients, batches: loadBatches, payments: loadPayments, activity: loadActivity })[name]();
  }

  $("#aLogout").addEventListener("click", function () {
    F.api("POST", "/api/logout").catch(function () {}).finally(function () { F.setToken(""); location.href = "account.html"; });
  });

  F.api("GET", "/api/me").then(function (d) {
    if (d.user.role !== "admin") { location.href = "account.html"; return; }
    $("#aName").textContent = d.user.name.split(" ")[0];
    $("#aLoading").hidden = true; $("#aApp").hidden = false;
    loadToday();
  }).catch(fail);

  /* ---------------- Today */
  function loadToday() {
    var box = $("#tab-today");
    F.api("GET", "/api/admin/overview").then(function (d) {
      box.innerHTML =
        '<div class="grid grid--4">' +
        tile("Flow Family", d.active_clients, "active members" + (d.clients > d.active_clients ? ", " + (d.clients - d.active_clients) + " archived" : ""), "tile--accent") +
        tile("Received this month", F.rupees(d.month_revenue_paise), d.month_payments + " payments") +
        tile("Classes today", d.todays_classes.length, F.fmtDate(d.today)) +
        tile("Running low", d.low_sessions.length, "members with 2 or fewer sessions", d.low_sessions.length ? "tile--warn" : "") +
        '</div><div class="grid grid--2" style="margin-top:18px">' +
        '<div class="panel"><h2>Today&rsquo;s classes</h2>' + (d.todays_classes.length ? d.todays_classes.map(function (c) {
          return '<div class="note" style="margin-bottom:14px"><p><strong>' + F.time12(c.start_time) + "</strong> · " + esc(c.name) + ' <span class="pill">' + esc(KIND_LABEL[c.kind]) + "</span></p>" +
            '<time>' + c.members + " members · " + (c.kind === "home" && !c.has_link ? "mark attendance from the member’s page" : c.joined.length + " joined" + (c.joined.length ? ": " + esc(c.joined.join(", ")) : "")) + "</time></div>";
        }).join("") : '<p class="empty">No classes scheduled today.</p>') + "</div>" +
        '<div class="panel"><h2>Renewals due</h2>' + (d.low_sessions.length ? '<table class="table"><tbody>' + d.low_sessions.map(function (c) {
          return '<tr><td><button class="linkish" data-open="' + c.id + '">' + esc(c.name) + '</button></td><td class="num">' + c.remaining + ' left</td><td class="num"><a class="linkish" target="_blank" rel="noopener" href="' +
            F.waLink(c.phone, "Namaste " + c.name.split(" ")[0] + " 🙏 Just a gentle note: you have " + c.remaining + " session" + (c.remaining === 1 ? "" : "s") + " left in your package. Would you like to renew so your practice continues smoothly?") + '">Remind on WhatsApp</a></td></tr>';
        }).join("") + "</tbody></table>" : '<p class="empty">Everyone has sessions left.</p>') + "</div></div>" +
        '<div class="panel" style="margin-top:18px"><h2>Recent payments</h2>' + payTable(d.recent_payments) + "</div>";
      $$("[data-open]", box).forEach(function (b) { b.addEventListener("click", function () { openTab("clients"); openClient(+b.dataset.open); }); });
    }).catch(fail);
  }
  function tile(label, num, sub, cls) { return '<div class="tile ' + (cls || "") + '"><div class="tile__label">' + label + '</div><div class="tile__num">' + num + '</div><p class="tile__sub">' + esc(sub) + "</p></div>"; }
  function payTable(list, withDelete) {
    if (!list.length) return '<p class="empty">No payments yet.</p>';
    return '<div class="table-wrap"><table class="table"><thead><tr><th>Date</th>' + (list[0].name ? "<th>Member</th>" : "") + '<th>Method</th><th class="num">Amount</th>' + (withDelete ? "<th></th>" : "") + "</tr></thead><tbody>" +
      list.map(function (p) {
        return "<tr><td>" + F.fmtDate(p.paid_on) + "</td>" + (p.name ? "<td>" + esc(p.name) + "</td>" : "") + "<td>" + esc(p.method.toUpperCase()) + (p.ref ? ' <span class="p-small p-muted">' + esc(p.ref) + "</span>" : "") +
          '</td><td class="num">' + F.rupees(p.amount_paise) + "</td>" + (withDelete ? '<td class="num"><button class="linkish" data-del="payments/' + p.id + '">Remove</button></td>' : "") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* ---------------- Clients list */
  function loadClients() {
    var box = $("#tab-clients");
    box.innerHTML = '<p class="empty">Loading…</p>';
    F.api("GET", "/api/admin/clients").then(function (d) {
      clients = d.clients;
      box.innerHTML = '<div class="panel__head"><input id="cSearch" placeholder="Search by name, phone or email" style="flex:1;max-width:360px;padding:12px 14px;border-radius:999px;border:1px solid var(--stone);background:var(--cream);font:300 15px var(--sans)">' +
        '<button class="btn btn--small" type="button" id="cAddBtn">Add member</button></div>' +
        '<form class="panel mini" id="cAdd" hidden style="margin-bottom:18px"><h3>New Flow Family member</h3><div class="row">' +
        '<label>Full name<input name="name" required></label><label>Phone (WhatsApp)<input name="phone" type="tel" placeholder="98200 12345" required></label><label>Email (optional)<input name="email" type="email"></label></div>' +
        '<div><button class="btn btn--small" type="submit">Create &amp; get invite link</button></div><div id="cAddOut"></div></form>' +
        '<div class="seg seg--list" role="group" aria-label="Show"><button type="button" data-arch="0"></button><button type="button" data-arch="1"></button></div>' +
        '<div class="panel"><div class="table-wrap" id="cTable"></div></div>';
      $$("[data-arch]", box).forEach(function (b) { b.addEventListener("click", function () { showArchived = b.dataset.arch === "1"; drawClients($("#cSearch").value); }); });
      drawClients("");
      $("#cSearch").addEventListener("input", function (e) { drawClients(e.target.value); });
      $("#cAddBtn").addEventListener("click", function () { $("#cAdd").hidden = !$("#cAdd").hidden; });
      F.phoneInput($("#cAdd").phone);
      $("#cAdd").addEventListener("submit", function (e) {
        e.preventDefault();
        var bad = e.target.phone._phoneError(); if (bad) { toast(bad); return; }
        var v = form(e.target);
        F.api("POST", "/api/admin/clients", v).then(function (r) {
          $("#cAddOut").innerHTML = inviteBlock({ name: v.name, phone: v.phone }, r.invite_token) +
            '<p class="p-small" style="margin-top:10px"><button class="linkish" type="button" data-open="' + r.id + '">Open ' + esc(v.name) + "’s page to add a package →</button></p>";
          $("[data-open]", $("#cAddOut")).addEventListener("click", function () { openClient(r.id); });
          F.api("GET", "/api/admin/clients").then(function (d2) { clients = d2.clients; drawClients(""); });
          toast("Added to the Flow Family");
        }).catch(fail);
      });
    }).catch(fail);
  }
  function drawClients(q) {
    q = q.toLowerCase().trim();
    var gone = clients.filter(function (c) { return !c.active; }).length;
    if (!gone) showArchived = false;
    $$("[data-arch]").forEach(function (b) {
      var a = b.dataset.arch === "1"; b.setAttribute("aria-pressed", a === showArchived);
      b.textContent = a ? "Archived (" + gone + ")" : "Active (" + (clients.length - gone) + ")"; b.parentNode.hidden = !gone;
    });
    var list = clients.filter(function (c) { return !c.active === showArchived; }).filter(function (c) { return !q || c.name.toLowerCase().indexOf(q) >= 0 || (c.email || "").indexOf(q) >= 0 || c.phone.indexOf(q.replace(/\D/g, "") || "~") >= 0; });
    $("#cTable").innerHTML = list.length ? '<table class="table"><thead><tr><th>Member</th><th class="num">Left</th><th class="num">Done</th><th>Last session</th><th>Account</th></tr></thead><tbody>' +
      list.map(function (c) {
        return '<tr class="click" data-id="' + c.id + '"><td><strong>' + esc(c.name) + '</strong><br><span class="p-small p-muted">' + esc(F.fmtPhone(c.phone)) + (c.email ? "<br>" + esc(c.email) : "") + "</span></td>" +
          '<td class="num"><span class="pill ' + (c.remaining <= 2 ? "pill--warn" : "pill--ok") + '">' + c.remaining + '</span></td><td class="num">' + c.total_sessions + "</td><td>" + (c.last_session ? F.fmtDate(c.last_session) : "—") + "</td>" +
          "<td>" + (!c.active ? '<span class="pill pill--off">Archived</span>' : c.has_password ? '<span class="pill pill--ok">Signed up</span>' : '<span class="pill">Invite sent</span>') + "</td></tr>";
      }).join("") + "</tbody></table>" : '<p class="empty">' + (clients.length ? (q ? "No match." : "Everyone is archived at the moment.") : "Your Flow Family starts here. Add your first member above.") + "</p>";
    $$("tr.click", $("#cTable")).forEach(function (r) { r.addEventListener("click", function () { openClient(+r.dataset.id); }); });
  }

  /* ---------------- Client detail */
  function openClient(id) {
    var box = $("#tab-clients");
    box.innerHTML = '<p class="empty">Loading…</p>';
    F.api("GET", "/api/admin/clients/" + id).then(function (d) {
      current = d; var u = d.user, s = d.stats;
      var intake = u.intake || {};
      // packages that can still take a session: running ones first (oldest first), then expired ones for late entries
      var openPkgs = d.packages.filter(function (p) { return (p.status === "active" || p.status === "expired") && p.remaining > 0; })
        .sort(function (a, b) { return (a.status === "expired") - (b.status === "expired") || (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id); });
      function pkgName(p) { return p.title + " (" + p.used + "/" + p.total + ")" + (p.status === "active" || p.status === "used" ? "" : " · " + p.status); }
      box.innerHTML = '<button class="back" type="button" id="backList">Flow Family</button>' +
        '<div class="dash-head" style="margin-bottom:20px"><div><h2 style="margin:0;font-size:44px">' + esc(u.name) + '</h2><p class="p-muted" style="margin:6px 0 0">' + esc(F.fmtPhone(u.phone)) + (u.email ? " · " + esc(u.email) : "") +
        " · member since " + F.fmtDate(u.created_at) + (u.active ? "" : ' · <span class="pill pill--off">Archived</span>') + "</p></div>" +
        '<div class="dash-actions"><a class="btn btn--small" target="_blank" rel="noopener" href="' + F.waLink(u.phone, "Namaste " + u.name.split(" ")[0] + " 🙏 ") + '">WhatsApp</a>' +
        (u.active ? '<button class="btn btn--small btn--ghost" id="newInvite" type="button">' + (u.has_password ? "Password reset link" : "New invite link") + "</button>" : '<button class="btn btn--small" type="button" data-active="1">Restore</button>') + "</div></div>" +
        (u.active ? "" : '<div class="panel panel--sand" style="margin-bottom:18px"><p style="margin:0">' + esc(u.name.split(" ")[0]) + " is archived: they can’t sign in and don’t appear in your classes or lists. Everything is kept, and Restore brings it all back.</p></div>") +
        '<div id="inviteOut" style="margin-bottom:18px"></div>' +
        '<div class="grid grid--4">' + tile("Sessions left", s.remaining, "", s.remaining <= 2 ? "tile--warn" : "tile--accent") + tile("Sessions done", s.total, s.first_session ? "since " + F.fmtShort(s.first_session) : "") +
        tile("This month", s.this_month, "") + tile("Week streak", s.streak_weeks, "best " + s.best_streak_weeks) + "</div>" +

        '<div class="grid grid--2" style="margin-top:18px">' +
        // Packages
        '<div class="panel"><div class="panel__head"><h3>Packages</h3></div>' +
        (d.packages.length ? '<table class="table"><tbody>' + d.packages.map(function (p) {
          return "<tr><td>" + esc(p.title) + '<br><span class="p-small p-muted">' + KIND_LABEL[p.kind] + " · from " + F.fmtShort(p.start_date) + (p.expires_on ? " · until " + F.fmtShort(p.expires_on) : "") + '</span></td><td class="num">' + p.used + "/" + p.total +
            '</td><td class="num"><span class="pill ' + (p.status === "active" ? "pill--ok" : "pill--off") + '">' + p.status + "</span><br>" +
            (p.status === "active" ? '<button class="linkish" data-close="' + p.id + '">Close</button>' : p.status === "closed" ? '<button class="linkish" data-reopen="' + p.id + '">Reopen</button>' : "") +
            ' <button class="linkish" data-del="packages/' + p.id + '">Delete</button></td></tr>';
        }).join("") + "</tbody></table>" : '<p class="empty">No packages yet.</p>') +
        '<form class="mini" id="pkgForm" style="margin-top:18px"><span class="p-small p-muted">Quick add</span><div class="presets">' +
        PRESETS.map(function (p, i) { return '<button type="button" data-preset="' + i + '">' + esc(p[3]) + (p[2] ? " · " + F.rupees(p[2] * 100) : "") + "</button>"; }).join("") + "</div>" +
        '<div class="row"><label>Type<select name="kind">' + Object.keys(KIND_LABEL).map(function (k) { return opt(k, KIND_LABEL[k]); }).join("") + "</select></label>" +
        '<label>Sessions<input name="sessions_total" type="number" min="1" value="12"></label><label>Price ₹<input name="price" inputmode="decimal" value="0"></label></div>' +
        '<div class="row"><label>Starts<input name="start_date" type="date" value="' + F.todayMumbai() + '"></label><label>Valid until (optional)<input name="expires_on" type="date"></label><label>Title<input name="title" placeholder="auto"></label></div>' +
        '<label class="check"><input type="checkbox" name="record_payment" checked> Also record this as paid</label>' +
        '<div class="row"><label>Paid by<select name="method">' + ["upi", "cash", "bank", "razorpay", "other"].map(function (m) { return opt(m, m.toUpperCase()); }).join("") + '</select></label><label>Reference (optional)<input name="ref"></label></div>' +
        '<div><button class="btn btn--small" type="submit">Add package</button></div></form></div>' +

        // Attendance
        '<div class="panel"><div class="panel__head"><h3>Sessions</h3></div>' +
        '<form class="mini" id="attForm"><div class="row"><label>Date<input name="date" type="date" value="' + F.todayMumbai() + '"></label><label>Type<select name="kind">' +
        ["home", "online", "group"].map(function (k) { return opt(k, KIND_LABEL[k], openPkgs[0] && openPkgs[0].kind === k); }).join("") + '</select></label></div><label>Count towards<select name="package_id">' +
        openPkgs.map(function (p, i) { return opt(p.id, pkgName(p), i === 0); }).join("") + opt("none", "No package") + '</select></label>' +
        (openPkgs.length ? "" : '<p class="p-small p-muted" style="margin:0">There is no open package. Add one on the left first, or mark the session now and assign it later.</p>') + '<div><button class="btn btn--small" type="submit">Mark session done</button></div></form>' +
        (d.attendance.length ? '<div class="table-wrap" style="margin-top:14px;max-height:340px;overflow:auto"><table class="table att-table"><tbody>' + d.attendance.map(function (a) {
          return "<tr><td>" + F.fmtDate(a.date) + '<br><span class="p-small p-muted">' + esc(a.batch || KIND_LABEL[a.kind] || a.kind) + " · " + (a.source === "join" ? "joined online" : "marked") +
            '</span></td><td><select class="att-pkg' + (a.package_id ? "" : " is-none") + '" data-att="' + a.id + '" aria-label="Package for ' + F.fmtDate(a.date) + '">' +
            d.packages.filter(function (p) { return p.id === a.package_id || openPkgs.indexOf(p) >= 0; }).map(function (p) { return opt(p.id, pkgName(p), p.id === a.package_id); }).join("") +
            opt("none", "No package", !a.package_id) + "</select></td>" +
            '<td class="num"><button class="linkish" data-del="attendance/' + a.id + '">Remove</button></td></tr>';
        }).join("") + "</tbody></table></div>" : '<p class="empty" style="margin-top:12px">No sessions yet.</p>') + "</div></div>" +

        '<div class="grid grid--2" style="margin-top:18px">' +
        // Payments
        '<div class="panel"><h3>Payments</h3>' + payTable(d.payments, true) +
        '<form class="mini" id="payForm" style="margin-top:14px"><div class="row"><label>Amount ₹<input name="amount" inputmode="decimal" required></label><label>Date<input name="paid_on" type="date" value="' + F.todayMumbai() + '"></label>' +
        '<label>Method<select name="method">' + ["upi", "cash", "bank", "razorpay", "other"].map(function (m) { return opt(m, m.toUpperCase()); }).join("") + "</select></label></div>" +
        '<div class="row"><label>For package<select name="package_id">' + opt("", "—") + d.packages.map(function (p) { return opt(p.id, p.title); }).join("") + '</select></label><label>Reference<input name="ref"></label></div>' +
        '<div><button class="btn btn--small btn--ghost" type="submit">Record payment</button></div></form></div>' +
        // Goals & intake & private note
        '<div class="panel"><h3>About ' + esc(u.name.split(" ")[0]) + "</h3>" +
        '<p class="p-small p-muted" style="margin:0">Goals</p><p>' + ((u.goals || []).length ? u.goals.map(function (g) { return '<span class="pill">' + esc(g) + "</span>"; }).join(" ") : "Not chosen yet") + "</p>" +
        (intake.experience ? '<p class="p-small p-muted" style="margin:0">Experience</p><p>' + esc(intake.experience) + "</p>" : "") +
        (intake.health ? '<p class="p-small p-muted" style="margin:0">Shared health notes</p><p style="white-space:pre-wrap">' + esc(intake.health) + "</p>" : "") +
        '<p class="p-small p-muted" style="margin:0">Consent</p><p>' + (u.consent_at ? "Agreed on " + F.fmtDate(u.consent_at) : "Not yet (asked when they set their password)") + "</p>" +
        '<form class="mini" id="privForm"><label>Private note (only you see this)<textarea name="private_note">' + esc(u.private_note) + '</textarea></label><div><button class="btn btn--small btn--ghost" type="submit">Save note</button></div></form></div></div>' +

        '<div class="grid grid--2" style="margin-top:18px">' +
        // Notes to client
        '<div class="panel panel--sand"><h3>Notes to ' + esc(u.name.split(" ")[0]) + '</h3><p class="p-small p-muted" style="margin-top:-4px">They see these on their dashboard.</p>' +
        '<form class="mini" id="noteForm"><textarea name="body" placeholder="Lovely work on your balance today. Keep softening the shoulders in downward dog."></textarea><div><button class="btn btn--small" type="submit">Send note</button></div></form>' +
        '<div class="stack" style="margin-top:16px">' + d.notes.map(function (n) { return '<div class="note"><p>' + esc(n.body) + "</p><time>" + F.fmtDate(n.created_at) + ' · <button class="linkish" data-del="notes/' + n.id + '">Remove</button></time></div>'; }).join("") + "</div></div>" +
        // Home plan
        '<div class="panel panel--sand"><h3>Home practice plan</h3><form class="mini" id="planForm"><textarea name="body" style="min-height:200px" placeholder="Morning: 5 rounds of sun salutation&#10;Evening: 5 minutes of box breathing">' + esc(d.plan ? d.plan.body : "") +
        '</textarea><div><button class="btn btn--small" type="submit">Save plan</button></div></form></div></div>' +

        // Check-ins
        '<div class="panel" style="margin-top:18px"><h3>Check-ins</h3>' + (d.checkins.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Date</th>' + CHECKS.map(function (c) { return '<th class="num">' + c + "</th>"; }).join("") + "<th>Note</th></tr></thead><tbody>" +
          d.checkins.slice().reverse().map(function (r) { return "<tr><td>" + F.fmtDate(r.date) + "</td>" + CHECKS.map(function (c) { return '<td class="num">' + (r[c] == null ? "–" : r[c]) + "</td>"; }).join("") + "<td>" + esc(r.note || "") + "</td></tr>"; }).join("") +
          "</tbody></table></div>" : '<p class="empty">No check-ins yet.</p>') + "</div>" +

        // Journal entries the client chose to share
        '<div class="panel" style="margin-top:18px"><h3>Shared journal</h3><p class="p-small p-muted" style="margin-top:-4px">Only entries ' + esc(u.name.split(" ")[0]) + " chose to share with you. Private entries never appear here.</p>" +
        ((d.journal || []).length ? '<div class="stack">' + d.journal.map(function (j) { return '<div class="note"><p>' + esc(j.body) + "</p><time>" + F.when(j.created_at) + (j.mood ? " · " + esc(j.mood) : "") + "</time></div>"; }).join("") + "</div>" : '<p class="empty">Nothing shared yet.</p>') + "</div>" +

        // Edit details
        '<details class="panel" style="margin-top:18px"><summary style="cursor:pointer">Edit details</summary><form class="mini" id="editForm" style="margin-top:14px"><div class="row">' +
        '<label>Name<input name="name" value="' + esc(u.name) + '"></label><label>Phone<input name="phone"></label><label>Email<input name="email" value="' + esc(u.email || "") + '"></label></div>' +
        '<div class="btn-row" style="margin-top:4px"><button class="btn btn--small" type="submit">Save</button></div></form></details>' +

        // Archive or delete
        '<details class="panel" id="leave" style="margin-top:18px"><summary style="cursor:pointer">Archive or delete member</summary><div class="grid grid--2" style="margin-top:18px">' +
        "<div><h3>" + (u.active ? "Archive" : "Restore") + '</h3><p class="p-small p-muted">' + (u.active ? "For someone taking a break. They can’t sign in and leave your active list, but all their records stay safe. You can restore them at any time." : "They can sign in again with the same password, and their classes, packages and records return as they were.") +
        '</p><button class="btn btn--small' + (u.active ? " btn--ghost" : "") + '" type="button" data-active="' + (u.active ? 0 : 1) + '">' + (u.active ? "Archive member" : "Restore member") + "</button></div>" +
        '<form class="mini" id="delForm"><h3 style="margin:0">Delete permanently</h3><p class="p-small p-muted" style="margin:0">Erases their account, contact details, packages, sessions, notes, health information, check-ins and journal. <strong>This can’t be undone.</strong>' +
        (d.payments.length ? " Their " + (d.payments.length === 1 ? "payment stays" : d.payments.length + " payments stay") + " in your accounts as “Deleted member”, so your totals remain right. If you need their name in your records, download the CSV from Payments first." : "") +
        '</p><label><span>Type <strong>' + esc(u.name) + '</strong> to confirm</span><input name="confirm" autocomplete="off" autocapitalize="off"></label><div><button class="btn btn--small btn--danger" type="submit" disabled>Delete permanently</button></div></form></div></details>';

      wireClient(id);
    }).catch(fail);
  }

  function wireClient(id) {
    var u = current.user, box = $("#tab-clients");
    $("#backList").addEventListener("click", loadClients);
    if ($("#newInvite")) $("#newInvite").addEventListener("click", function () {
      F.api("POST", "/api/admin/clients/" + id + "/invite").then(function (r) { $("#inviteOut").innerHTML = inviteBlock(u, r.invite_token); }).catch(fail);
    });
    $$("[data-preset]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var p = PRESETS[+b.dataset.preset], f = $("#pkgForm");
        f.kind.value = p[0]; f.sessions_total.value = p[1]; if (p[2]) f.price.value = p[2]; f.title.value = p[3];
        if (p[0] !== "trial") { var d = new Date(F.todayMumbai() + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + (p[1] >= 20 ? 31 : 45)); f.expires_on.value = d.toISOString().slice(0, 10); }
        else f.expires_on.value = "";
      });
    });
    submit("#pkgForm", "/api/admin/clients/" + id + "/packages", "POST", "Package added");
    submit("#attForm", "/api/admin/clients/" + id + "/attendance", "POST", "Session marked");
    // choosing a package also sets the matching session type
    $("#attForm").package_id.addEventListener("change", function (e) {
      var p = current.packages.filter(function (x) { return String(x.id) === e.target.value; })[0];
      if (p && ["home", "online", "group"].indexOf(p.kind) >= 0) $("#attForm").kind.value = p.kind;
    });
    $$("[data-att]", box).forEach(function (s) {
      s.addEventListener("change", function () {
        s.disabled = true;
        F.api("PATCH", "/api/admin/attendance/" + s.dataset.att, { package_id: s.value })
          .then(function () { toast(s.value === "none" ? "Removed from package" : "Counted towards the package"); }).catch(fail).finally(function () { openClient(id); });
      });
    });
    submit("#payForm", "/api/admin/clients/" + id + "/payments", "POST", "Payment recorded");
    submit("#noteForm", "/api/admin/clients/" + id + "/notes", "POST", "Note sent");
    submit("#planForm", "/api/admin/clients/" + id + "/plan", "PUT", "Plan saved");
    submit("#privForm", "/api/admin/clients/" + id, "PATCH", "Saved");
    F.phoneInput($("#editForm").phone, u.phone);
    submit("#editForm", "/api/admin/clients/" + id, "PATCH", "Details saved");
    $$("[data-active]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var on = b.dataset.active === "1";
        if (!on && !confirm("Archive " + u.name + "? They won't be able to sign in until you restore them. Nothing is deleted.")) return;
        F.api("PATCH", "/api/admin/clients/" + id, { active: on }).then(function () { toast(u.name.split(" ")[0] + (on ? " is back in the Flow Family" : " is archived")); if (on) { showArchived = false; openClient(id); } else loadClients(); window.scrollTo(0, 0); }).catch(fail);
      });
    });
    var tidy = function (v) { return v.trim().replace(/\s+/g, " ").toLowerCase(); }, del = $("#delForm"), delBtn = $("button", del);
    del.confirm.addEventListener("input", function () { delBtn.disabled = tidy(del.confirm.value) !== tidy(u.name); });
    del.addEventListener("submit", function (e) {
      e.preventDefault();
      if (delBtn.disabled) return;
      delBtn.disabled = true;
      F.api("DELETE", "/api/admin/clients/" + id, { confirm: del.confirm.value }).then(function () { toast(u.name + " was deleted"); loadClients(); window.scrollTo(0, 0); })
        .catch(function (err) { delBtn.disabled = false; fail(err); });
    });
    $$("[data-close],[data-reopen]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        F.api("PATCH", "/api/admin/packages/" + (b.dataset.close || b.dataset.reopen), { status: b.dataset.close ? "closed" : "active" }).then(function () { openClient(id); }).catch(fail);
      });
    });
    wireDeletes(box, function () { openClient(id); });
  }
  function submit(sel, path, method, okMsg, after) {
    var f = $(sel); if (!f) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = f.phone && f.phone._phoneError ? f.phone._phoneError() : ""; if (bad) { toast(bad); return; }
      var btn = f.querySelector("button[type=submit]"); btn.disabled = true;
      F.api(method, path, form(f)).then(function (r) { toast(okMsg); if (after) after(r); openClient(current.user.id); })
        .catch(fail).finally(function () { btn.disabled = false; });
    });
  }
  function wireDeletes(root, done) {
    $$("[data-del]", root).forEach(function (b) {
      b.addEventListener("click", function () {
        if (!confirm("Remove this? This can't be undone.")) return;
        F.api("DELETE", "/api/admin/" + b.dataset.del).then(function () { toast("Removed"); done(); }).catch(fail);
      });
    });
  }

  /* ---------------- Batches */
  function loadBatches() {
    var box = $("#tab-batches");
    box.innerHTML = '<p class="empty">Loading…</p>';
    Promise.all([F.api("GET", "/api/admin/batches"), F.api("GET", "/api/admin/clients")]).then(function (r) {
      batches = r[0].batches; clients = r[1].clients;
      box.innerHTML = '<div class="panel__head"><p class="p-muted" style="margin:0;max-width:640px">A batch is a repeating class, either a group or a regular 1 on 1 slot. Members see it on their dashboard. For online batches, the <strong>Join</strong> button opens your class link 10 minutes before start, only for members with sessions left, and records attendance automatically.</p>' +
        '<button class="btn btn--small" type="button" id="bNew">New batch</button></div><div id="bEdit"></div><div class="stack" id="bList"></div>';
      $("#bNew").addEventListener("click", function () { editBatch(null); });
      $("#bList").innerHTML = batches.length ? batches.map(function (b) {
        return '<div class="panel"><div class="panel__head"><h3>' + esc(b.name) + ' <span class="pill">' + KIND_LABEL[b.kind] + "</span>" + (b.public ? ' <span class="pill pill--ok">On public schedule</span>' : "") + (b.active ? "" : ' <span class="pill pill--off">Paused</span>') +
          '</h3><div class="dash-actions"><button class="btn btn--small btn--ghost" data-edit="' + b.id + '">Edit</button><button class="btn btn--small btn--ghost" data-members="' + b.id + '">Members (' + b.members.length + ')</button>' +
          '<button class="btn btn--small btn--ghost" data-remind="' + b.id + '">Copy reminder</button></div></div>' +
          '<p style="margin:0">' + esc(b.days.split(",").join(", ")) + " · " + F.time12(b.start_time) + " · " + b.duration_min + " min" + (b.location ? " · " + esc(b.location) : "") +
          (b.kind !== "home" || b.meet_url ? " · " + (b.meet_url ? "class link set" : '<span style="color:var(--clay-dark)">no class link yet</span>') : "") + "</p>" +
          '<p class="p-small p-muted" style="margin:8px 0 0">' + (b.members.length ? esc(b.members.map(function (m) { return m.name; }).join(", ")) : "No members yet") + '</p><div data-slot="' + b.id + '"></div></div>';
      }).join("") : '<p class="empty">No batches yet. Create your first class schedule.</p>';
      $$("[data-edit]", box).forEach(function (b) { b.addEventListener("click", function () { editBatch(batches.filter(function (x) { return x.id === +b.dataset.edit; })[0]); }); });
      $$("[data-members]", box).forEach(function (b) { b.addEventListener("click", function () { editMembers(+b.dataset.members); }); });
      $$("[data-remind]", box).forEach(function (b) {
        b.addEventListener("click", function () {
          var x = batches.filter(function (y) { return y.id === +b.dataset.remind; })[0];
          var t = "Namaste 🙏 Gentle reminder: " + x.name + " today at " + F.time12(x.start_time) + "." + (x.kind !== "home" || x.meet_url ? " Join from your account: flowwithshubhangi.com/account (the Join button opens 10 minutes before)." : "") + " See you on the mat.";
          navigator.clipboard.writeText(t).then(function () { toast("Reminder copied. Paste it in WhatsApp"); });
        });
      });
    }).catch(fail);
  }
  function editBatch(b) {
    var x = b || { name: "", kind: "online", days: "Mon,Wed,Fri", start_time: "07:00", duration_min: 45, meet_url: "", location: "", public: 0, active: 1 };
    var days = x.days.split(",");
    $("#bEdit").innerHTML = '<form class="panel mini" id="bForm" style="margin:16px 0"><h3>' + (b ? "Edit batch" : "New batch") + '</h3><div class="row">' +
      '<label>Name<input name="name" value="' + esc(x.name) + '" placeholder="Morning online flow" required></label>' +
      '<label>Type<select name="kind">' + opt("group", "Group", x.kind === "group") + opt("online", "Online", x.kind === "online") + opt("home", "1 on 1", x.kind === "home") + "</select></label>" +
      '<label>Start time (Mumbai)<input name="start_time" type="time" value="' + esc(x.start_time) + '"></label><label>Minutes<input name="duration_min" type="number" min="10" max="180" value="' + x.duration_min + '"></label></div>' +
      '<div><span class="p-small p-muted">Days</span><div class="daypick chips" style="margin-top:6px">' + DAYS.map(function (d) { return '<label class="chip"><input type="checkbox" data-day="' + d + '"' + (days.indexOf(d) >= 0 ? " checked" : "") + "><span>" + d + "</span></label>"; }).join("") + "</div></div>" +
      '<div class="row"><label>Class link (Google Meet / Zoom)<input name="meet_url" value="' + esc(x.meet_url || "") + '" placeholder="https://meet.google.com/..."></label><label>Location (in person)<input name="location" value="' + esc(x.location || "") + '" placeholder="e.g. Bandra West"></label></div>' +
      '<label class="check"><input type="checkbox" name="public"' + (x.public ? " checked" : "") + "> Show on the public Schedule page (time and days only, never the link)</label>" +
      '<label class="check"><input type="checkbox" name="active"' + (x.active ? " checked" : "") + "> Active</label>" +
      '<div class="btn-row" style="margin-top:4px"><button class="btn btn--small" type="submit">Save batch</button>' + (b ? '<button class="btn btn--small btn--ghost" type="button" id="bDelete">Delete batch</button>' : "") +
      '<button class="btn btn--small btn--ghost" type="button" id="bCancel">Cancel</button></div></form>';
    $("#bCancel").addEventListener("click", function () { $("#bEdit").innerHTML = ""; });
    if (b) $("#bDelete").addEventListener("click", function () {
      if (!confirm("Delete this batch? Past attendance stays in members’ records.")) return;
      F.api("DELETE", "/api/admin/batches/" + b.id).then(function () { toast("Batch deleted"); loadBatches(); }).catch(fail);
    });
    $("#bForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = form(e.target); delete v[""];
      v.days = $$("[data-day]", e.target).filter(function (i) { return i.checked; }).map(function (i) { return i.dataset.day; });
      F.api(b ? "PATCH" : "POST", "/api/admin/batches" + (b ? "/" + b.id : ""), v).then(function () { toast("Batch saved"); loadBatches(); }).catch(fail);
    });
    $("#bEdit").scrollIntoView({ behavior: "smooth" });
  }
  function editMembers(id) {
    var b = batches.filter(function (x) { return x.id === id; })[0], ids = b.members.map(function (m) { return m.id; });
    var slot = $('[data-slot="' + id + '"]');
    slot.innerHTML = '<form class="mini" style="margin-top:16px"><div class="memberlist">' + clients.filter(function (c) { return c.active; }).map(function (c) {
      return '<label class="check"><input type="checkbox" value="' + c.id + '"' + (ids.indexOf(c.id) >= 0 ? " checked" : "") + "> " + esc(c.name) + "</label>";
    }).join("") + '</div><div><button class="btn btn--small" type="submit">Save members</button></div></form>';
    $("form", slot).addEventListener("submit", function (e) {
      e.preventDefault();
      var sel = $$("input:checked", e.target).map(function (i) { return +i.value; });
      F.api("PUT", "/api/admin/batches/" + id + "/members", { user_ids: sel }).then(function () { toast("Members saved"); loadBatches(); }).catch(fail);
    });
  }

  /* ---------------- Payments */
  function loadPayments(month) {
    var box = $("#tab-payments");
    month = month || F.todayMumbai().slice(0, 7);
    F.api("GET", "/api/admin/payments?month=" + month).then(function (d) {
      var total = d.payments.reduce(function (n, p) { return n + p.amount_paise; }, 0);
      box.innerHTML = '<div class="panel__head"><label class="p-small p-muted">Month <input type="month" id="pMonth" value="' + month + '" style="margin-left:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--stone);background:var(--cream)"></label>' +
        '<button class="btn btn--small btn--ghost" type="button" id="pCsv">Download CSV</button></div>' +
        '<div class="grid grid--4" style="margin-bottom:18px">' + tile("Received", F.rupees(total), d.payments.length + " payments", "tile--accent") + "</div>" +
        '<div class="panel">' + payTable(d.payments, true) + "</div>";
      $("#pMonth").addEventListener("change", function (e) { loadPayments(e.target.value); });
      $("#pCsv").addEventListener("click", function () {
        var rows = [["Date", "Member", "Method", "Reference", "Amount (INR)"]].concat(d.payments.map(function (p) { return [p.paid_on, p.name, p.method, p.ref || "", (p.amount_paise / 100).toFixed(2)]; }));
        var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "payments-" + month + ".csv"; a.click();
      });
      wireDeletes(box, function () { loadPayments(month); });
    }).catch(fail);
  }

  /* ---------------- Activity */
  function loadActivity() {
    F.api("GET", "/api/admin/audit").then(function (d) {
      $("#tab-activity").innerHTML = '<div class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>When (UTC)</th><th>Who</th><th>What</th><th>Details</th></tr></thead><tbody>' +
        d.entries.map(function (e) { return "<tr><td>" + esc(e.ts) + "</td><td>" + esc(e.actor) + "</td><td>" + esc(e.action.replace("client", "member").replace(/_/g, " ")) + "</td><td>" + esc([e.target, e.details].filter(Boolean).join(" · ")) + "</td></tr>"; }).join("") +
        "</tbody></table></div></div>";
    }).catch(fail);
  }
})();
