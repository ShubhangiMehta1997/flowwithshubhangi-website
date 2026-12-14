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
  function fmtPhone(d) {
    d = String(d || "").replace(/\D/g, ""); if (!d) return "";
    var c = splitPhone(d);
    return "+" + c.dial + " " + (c.dial === "91" && c.rest.length === 10 ? c.rest.slice(0, 5) + " " + c.rest.slice(5) : c.rest);
  }
  function when(ts) {   // UTC "YYYY-MM-DD HH:MM:SS" in the reader's own time
    return new Date(String(ts).replace(" ", "T") + "Z").toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  }

  /* ---- phone numbers: a country picker in front of a normal number box.
     Where a code is shared, the first country listed wins when reading a saved number. */
  var DIALS = ("IN91 AE971 US1 GB44 SG65 AU61 CA1 AF93 AL355 DZ213 AD376 AO244 AG1268 AR54 AM374 AW297 AT43 AZ994 BS1242 BH973 BD880 BB1246 BY375 BE32 BZ501 BJ229 BM1441 BT975 BO591 BA387 BW267 BR55 BN673 BG359 BF226 BI257 KH855 CM237 CV238 KY1345 CF236 TD235 CL56 CN86 CO57 KM269 CG242 CD243 CR506 CI225 HR385 CU53 CW599 CY357 CZ420 DK45 DJ253 DM1767 DO1809 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 ET251 FJ679 FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 GL299 GD1473 GP590 GU1671 GT502 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 ID62 IR98 IQ964 IE353 IL972 IT39 JM1876 JP81 JO962 KE254 KI686 KW965 RU7 KZ7 KG996 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MQ596 MR222 MU230 MX52 FM691 MD373 MC377 MN976 ME382 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 NI505 NE227 NG234 MK389 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 PR1787 QA974 RE262 RO40 RW250 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SK421 SI386 SB677 SO252 ZA27 KR82 SS211 ES34 LK94 LC1758 KN1869 VC1784 SD249 SR597 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TO676 TT1868 TN216 TR90 TM993 TC1649 TV688 UG256 UA380 UY598 UZ998 VU678 VE58 VN84 YE967 ZM260 ZW263")
    .split(" ").map(function (x) { return { cc: x.slice(0, 2), dial: x.slice(2) }; });
  var KEEP_ZERO = /^(39|378|225|242)$/;   // countries whose full numbers really do start with 0
  var names = null; try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}
  function cName(cc) { try { return names ? names.of(cc) : cc; } catch (e) { return cc; } }
  function splitPhone(d) {
    var best = null;
    DIALS.forEach(function (c) { if (d.indexOf(c.dial) === 0 && (!best || c.dial.length > best.dial.length)) best = c; });
    return best ? { cc: best.cc, dial: best.dial, rest: d.slice(best.dial.length) } : { cc: "IN", dial: "91", rest: d };
  }
  function phoneInput(input, saved) {
    var box = document.createElement("span"); box.className = "phone";
    var common = DIALS.slice(0, 7), rest = DIALS.slice().sort(function (a, b) { return cName(a.cc).localeCompare(cName(b.cc)); });
    var o = function (c) { return '<option value="' + c.cc + '">' + esc(cName(c.cc)) + " (+" + c.dial + ")</option>"; };
    box.innerHTML = '<span class="phone__cc"><span class="phone__show" aria-hidden="true"></span><select aria-label="Country code"><optgroup label="Common">' + common.map(o).join("") +
      '</optgroup><optgroup label="All countries">' + rest.map(o).join("") + "</optgroup></select></span>";
    input.parentNode.insertBefore(box, input); box.appendChild(input);
    var sel = box.querySelector("select"), shown = box.querySelector(".phone__show");
    function dial() { return DIALS.filter(function (c) { return c.cc === sel.value; })[0].dial; }
    function paint() { shown.textContent = sel.value + " +" + dial(); }
    function fill(digits) { var p = splitPhone(digits); sel.value = p.cc; input.value = p.rest; paint(); }
    input.type = "tel"; input.inputMode = "tel"; sel.value = "IN"; paint();
    if (saved) fill(String(saved).replace(/\D/g, ""));
    sel.addEventListener("change", function () { paint(); input.focus(); });
    // a pasted or autofilled full number (+44 …) sets the country by itself
    input.addEventListener("input", function () {
      var v = input.value.trim(), d = v.replace(/\D/g, "").replace(/^00/, "");
      if (/^(\+|00)/.test(v) && d.length >= 10) fill(d);
    });
    input._phone = function () {
      var d = input.value.replace(/\D/g, ""), c = dial();
      if (!d) return "";
      if (/^\s*\+/.test(input.value)) return "+" + d;
      if (!KEEP_ZERO.test(c)) d = d.replace(/^0+/, "");
      if (c === "91" && d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
      return "+" + c + d;
    };
    input._phoneError = function () {
      var v = input._phone();
      if (!v) return "Please enter a phone number.";
      if (v.indexOf("+91") === 0 && v.length !== 13) return "Indian mobile numbers have 10 digits. Please check the number.";
      return v.length < 9 || v.length > 16 ? "Please check the phone number and country code." : "";
    };
    return input;
  }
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
    rupees: rupees, time12: time12, waLink: waLink, KIND_LABEL: KIND_LABEL, fmtPhone: fmtPhone, phoneInput: phoneInput, when: when, todayMumbai: todayMumbai, $: $, $$: $$, icsFor: icsFor, WHATSAPP: WHATSAPP };
})();
