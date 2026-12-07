/* ============================================================
   GTJ Featured Profile popup (bottom-left), shared by every GTJ site.
   Loaded with:
   <script src="https://candidates.globaltradejobs.com/gtj-popup.js" defer></script>

   TO ADD OR REMOVE A NAME: edit the SIGNUPS list below and commit.
   Vercel updates every site within about a minute.
   Only list real people who purchased a Featured Profile.
   ============================================================ */
(function () {
  // ================== EDIT THIS LIST ==================
  // One person per line: first name and a short job title (2-4 words).
  var SIGNUPS = [
    { name: "Rodney",   title: "Trade Compliance Analyst" },
    { name: "Destinee", title: "Licensed Customs Broker" },
    { name: "Steven",   title: "Export Compliance Leader" },
    { name: "Jenny",    title: "Licensed Customs Broker" },
    { name: "Kimberly", title: "Customs Broker" },
    { name: "Annette",  title: "Licensed Customs Broker" },
    { name: "Lynne",    title: "Trade Compliance Consultant" },
    { name: "Fabian",   title: "Entry Writer" }
  ];

  // ================== SETTINGS ==================
  var SETTINGS = {
    message:    "purchased a Featured Profile", // shown after the name
    firstDelay: 4,   // seconds after a page loads before the next name shows
    displayFor: 6,   // seconds each popup stays up
    interval:   8,   // seconds of quiet between popups
    link:       ""   // optional: e.g. "https://globaltradejobs.com/candidate-pricing"
  };
  // Each person shows ONCE per visit, continuing across pages and across all
  // globaltradejobs.com sites. When everyone has been shown, it stops until
  // the visitor's next visit (a new browser session).
  // =====================================================

  // ================== PAGES WITH NO POPUP ==================
  // Employer and job-posting pages. A page is skipped when its path equals one
  // of these or starts with one of them followed by "/".
  var NO_POPUP_PATHS = [
    "/employers",   // employer landing page
    "/pricing",     // employer pricing
    "/jobs/new",    // job posting form
    "/employer",    // employer account: dashboard, posted jobs, billing, applications
    "/checkout"     // checkout pages
  ];
  // =====================================================

  if (window.__gtjSpLoaded) return;          // never run twice on one page
  window.__gtjSpLoaded = true;
  try { if (window.top !== window.self) return; } catch (e) { return; } // skip inside iframes (globes)

  // ---- skip employer / job-posting pages ----
  var path = location.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  for (var p = 0; p < NO_POPUP_PATHS.length; p++) {
    var np = NO_POPUP_PATHS[p];
    if (path === np || path.indexOf(np + "/") === 0) return;
  }
  if (/[?&](session_id|checkout_session_id|checkout)=/i.test(location.search)) return; // payment return pages

  var list = SIGNUPS.filter(function (s) { return s && s.name; });
  if (!list.length) return;

  // ---- visit memory: a session cookie shared across *.globaltradejobs.com ----
  var COOKIE = "gtj_sp";
  var host = location.hostname;
  var domainAttr = /(^|\.)globaltradejobs\.com$/.test(host) ? "; domain=.globaltradejobs.com" : "";
  function readState() {
    var m = document.cookie.match(/(?:^|;\s*)gtj_sp=([^;]*)/);
    if (!m) return null;
    try { return JSON.parse(decodeURIComponent(m[1])); } catch (e) { return null; }
  }
  function writeState(st) {
    try {
      document.cookie = COOKIE + "=" + encodeURIComponent(JSON.stringify(st)) +
        "; path=/" + domainAttr + "; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    } catch (e) {}
  }

  var state = readState();
  if (state && state.closed) return;
  if (!state || !state.order) {
    var order = list.map(function (s) { return s.name; });
    for (var i = order.length - 1; i > 0; i--) {   // shuffle once per visit
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    state = { order: order, shown: [] };
  }
  // Anyone added since this visit started goes at the end of the line.
  list.forEach(function (s) { if (state.order.indexOf(s.name) === -1) state.order.push(s.name); });

  var remaining = state.order
    .filter(function (n) { return state.shown.indexOf(n) === -1; })
    .map(function (n) { return list.filter(function (s) { return s.name === n; })[0]; })
    .filter(Boolean);                               // skips anyone removed from the list
  writeState(state);
  if (!remaining.length) return;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var CSS =
    '#gtj-sp{position:fixed;left:20px;bottom:20px;z-index:99999;max-width:340px;background:#fff;' +
    'border:1px solid #e5e7eb;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.12);' +
    'padding:14px 38px 16px 14px;display:flex;align-items:center;gap:12px;' +
    'opacity:0;transform:translateY(16px);transition:opacity .35s ease,transform .35s ease;' +
    'pointer-events:none;overflow:hidden;box-sizing:border-box}' +
    '#gtj-sp.show{opacity:1;transform:none;pointer-events:auto}' +
    '#gtj-sp .gtj-sp-icon{flex:0 0 44px;height:44px;border-radius:50%;background:#FDF6E3;' +
    'display:flex;align-items:center;justify-content:center}' +
    '#gtj-sp .gtj-sp-icon svg{width:22px;height:22px;fill:#D4A017}' +
    '#gtj-sp .gtj-sp-text{font-size:15px;line-height:1.35;color:#111827;text-decoration:none;' +
    'font-family:Inter,"Inter var",-apple-system,"Segoe UI",sans-serif}' +
    '#gtj-sp .gtj-sp-text b{font-weight:600}' +
    '#gtj-sp .gtj-sp-title{display:block;font-size:13px;color:#6b7280;margin-top:2px}' +
    '#gtj-sp .gtj-sp-close{position:absolute;top:6px;right:8px;background:none;border:0;' +
    'font-size:18px;color:#9ca3af;cursor:pointer;line-height:1;padding:4px}' +
    '#gtj-sp .gtj-sp-close:hover{color:#374151}' +
    '#gtj-sp .gtj-sp-bar{position:absolute;left:0;bottom:0;height:3px;width:100%;background:#D4A017}' +
    '@media (max-width:600px){#gtj-sp{left:10px;right:10px;bottom:10px;max-width:none}}';

  function start() {
    // job posting form shown again after an error (its address is /jobs, like the job list)
    if (document.querySelector('form[method="post"][action$="/jobs"], form[method="POST"][action$="/jobs"]')) return;
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var el = document.createElement("div");
    el.id = "gtj-sp";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    var tag = SETTINGS.link ? "a" : "div";
    el.innerHTML =
      '<div class="gtj-sp-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></div>' +
      '<' + tag + ' class="gtj-sp-text"' + (SETTINGS.link ? ' href="' + esc(SETTINGS.link) + '"' : '') + '></' + tag + '>' +
      '<button class="gtj-sp-close" aria-label="Close">&times;</button>' +
      '<div class="gtj-sp-bar"></div>';
    document.body.appendChild(el);

    var textEl = el.querySelector(".gtj-sp-text");
    var bar = el.querySelector(".gtj-sp-bar");
    var hideTimer, nextTimer;

    function showNext() {
      if (!remaining.length) return;
      var s = remaining.shift();
      var st = readState() || state;             // pick up progress from other tabs/sites
      if (st.closed) return;
      if (st.shown.indexOf(s.name) !== -1) { showNext(); return; }
      st.shown.push(s.name);
      state = st;
      writeState(state);
      textEl.innerHTML = "<b>" + esc(s.name) + "</b> " + esc(SETTINGS.message) +
        (s.title ? '<span class="gtj-sp-title">' + esc(s.title) + "</span>" : "");
      el.classList.add("show");
      bar.style.transition = "none";
      bar.style.width = "100%";
      void bar.offsetWidth;
      bar.style.transition = "width " + SETTINGS.displayFor + "s linear";
      bar.style.width = "0%";
      hideTimer = setTimeout(hide, SETTINGS.displayFor * 1000);
    }
    function hide() {
      el.classList.remove("show");
      if (remaining.length) nextTimer = setTimeout(showNext, SETTINGS.interval * 1000);
    }
    el.querySelector(".gtj-sp-close").addEventListener("click", function () {
      clearTimeout(hideTimer); clearTimeout(nextTimer);
      el.classList.remove("show");
      state.closed = true;
      writeState(state);
    });

    setTimeout(showNext, SETTINGS.firstDelay * 1000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

/* ============================================================
   Employer link on job pages (globaltradejobs.com/jobs/<job>).
   Adds "Hiring for a role like this? Post a job ->" under the
   Apply card, linking to /employers. Clicks are sent to GA4 as
   the event "employer_link_click".
   ============================================================ */
(function () {
  if (window.self !== window.top) return;
  if (location.hostname.replace(/^www\./, "") !== "globaltradejobs.com") return;
  if (!/^\/jobs\/[^\/]+\/?$/.test(location.pathname) || /^\/jobs\/new\/?$/.test(location.pathname)) return;

  function addLink() {
    if (document.getElementById("gtj-hire-link")) return true;
    var apply = null, links = document.querySelectorAll("a, button");
    for (var i = 0; i < links.length; i++) {
      if (/^\s*Apply now\s*$/i.test(links[i].textContent)) { apply = links[i]; break; }
    }
    if (!apply) return false;
    var card = apply.closest(".rounded-xl") || apply.parentElement;
    if (!card) return false;

    var box = document.createElement("div");
    box.id = "gtj-hire-link";
    box.setAttribute("style", "margin-top:14px;padding-top:12px;border-top:1px solid #E2E8F0;font-family:Inter,sans-serif;font-size:12px;line-height:18px;color:#64748B;");
    box.appendChild(document.createTextNode("Hiring for a role like this? "));
    var a = document.createElement("a");
    a.href = "/employers";
    a.textContent = "Post a job →";
    a.setAttribute("style", "color:#0B3A61;font-weight:500;text-decoration:underline;text-underline-offset:2px;white-space:nowrap;");
    a.addEventListener("click", function () {
      if (typeof window.gtag === "function") {
        window.gtag("event", "employer_link_click", { link_location: "job_page" });
      }
    });
    box.appendChild(a);
    card.appendChild(box);
    return true;
  }

  function start() {
    if (addLink()) return;
    var tries = 0, t = setInterval(function () {
      if (addLink() || ++tries > 20) clearInterval(t);
    }, 250);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
