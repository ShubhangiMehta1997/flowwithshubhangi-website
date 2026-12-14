/* flowwithshubhangi portal — shared helpers (client + admin) */
(function () {
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // Set after the Worker is deployed (see README). Local testing talks to `wrangler dev`.
  var API_BASE = LOCAL ? "http://127.0.0.1:8787" : "https://fws-portal-api.fws-portal-api.workers.dev";
  var KEY = "fws-token";
  var WHATSAPP = "919930133366";

  function token() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function setToken(t) { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) {} }

  function api(method, path, body) {
    var h = { "Content-Type": "application/json" };
    if (token()) h.Authorization = "Bearer " + token();
    return fetch(API_BASE + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return { ok: false, error: "Unexpected response." }; }).then(function (d) {
          if (r.status === 401 && d.code === "AUTH") { setToken(""); }
          if (!r.ok || d.ok === false) { var e = new Error(d.error || "Something went wrong."); e.status = r.status; e.code = d.code; throw e; }
          return d;
        });
      }, function () { throw new Error("Can't reach the server. Check your connection and try again."); });
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(d) { if (!d) return "—"; var p = String(d).slice(0, 10).split("-"); return +p[2] + " " + MONTHS[+p[1] - 1] + " " + p[0]; }
  function fmtShort(d) { var p = String(d).slice(0, 10).split("-"); return +p[2] + " " + MONTHS[+p[1] - 1]; }
  function fmtMonth(m) { var p = m.split("-"); return MONTHS[+p[1] - 1]; }
  function rupees(paise) { return "₹" + Math.round((paise || 0) / 100).toLocaleString("en-IN"); }
  function time12(hhmm) { var p = hhmm.split(":"), h = +p[0]; return (h % 12 || 12) + ":" + p[1] + (h < 12 ? " am" : " pm"); }
  function waLink(phone, text) { // not wa.me: its redirect turns emojis into "\uFFFD"
    return "https://api.whatsapp.com/send?phone=" + String(phone || WHATSAPP).replace(/\D/g, "") + (text ? "&text=" + encodeURIComponent(text) : ""); }
  var KIND_LABEL = { group: "Group", online: "Online", home: "1 on 1", trial: "Trial", other: "Other" };
  function todayMumbai() { return new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // Add-to-calendar: a weekly repeating event for a batch (Mumbai time)
  function icsFor(b) {
    var map = { Sun: "SU", Mon: "MO", Tue: "TU", Wed: "WE", Thu: "TH", Fri: "FR", Sat: "SA" };
    var days = String(b.days).split(",").map(function (d) { return map[d]; }).join(",");
    var start = new Date(b.starts || Date.now());
    var local = new Date(start.getTime() + 330 * 60e3);
    var ymd = local.toISOString().slice(0, 10).replace(/-/g, "");
    var t = b.start_time.replace(":", "") + "00";
    var endMin = +b.start_time.split(":")[0] * 60 + +b.start_time.split(":")[1] + (b.duration_min || 45);
    var te = String(Math.floor(endMin / 60) % 24).padStart(2, "0") + String(endMin % 60).padStart(2, "0") + "00";
    var body = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//flowwithshubhangi//portal//EN",
      "BEGIN:VEVENT", "UID:batch-" + b.batch_id + "@flowwithshubhangi.com",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
      "DTSTART;TZID=Asia/Kolkata:" + ymd + "T" + t, "DTEND;TZID=Asia/Kolkata:" + ymd + "T" + te,
      "RRULE:FREQ=WEEKLY;BYDAY=" + days,
      "SUMMARY:" + b.name + " · flowwithshubhangi",
      "DESCRIPTION:Join from your account: https://flowwithshubhangi.com/account",
      "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:Yoga in 15 minutes", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    return URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  }

  window.FWS = { api: api, token: token, setToken: setToken, esc: esc, fmtDate: fmtDate, fmtShort: fmtShort, fmtMonth: fmtMonth,
    rupees: rupees, time12: time12, waLink: waLink, KIND_LABEL: KIND_LABEL, todayMumbai: todayMumbai, $: $, $$: $$, icsFor: icsFor, WHATSAPP: WHATSAPP };
})();
