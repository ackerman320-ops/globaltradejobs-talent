/* GTJ: "Hard-to-fill role?" contingency search box under the pricing cards.
   Loaded with: <script src="https://candidates.globaltradejobs.com/gtj-contingency-box.js" defer></script>
   Runs only on pages that show the three plan cards (e.g. /pricing).
   Styles match the Job Boardly plan cards (border, radius, padding, type, button).
   Edit the text, button label or link below. */
(function () {
  var HEADING = "Hard-to-fill role? Ask about our contingency search.";
  var TEXT = "We source, screen, and present qualified customs & trade candidates directly from our network for senior and niche roles.";
  var BUTTON = "Talk to us";
  var LINK = "https://globaltradejobs.com/contact";

  var CSS =
    "#gtj-contingency-box{margin-top:16px;background:#fff;border:1px solid #e5e5e5;border-radius:12px;padding:24px;" +
    "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px 32px;box-sizing:border-box;font-family:inherit}" +
    "#gtj-contingency-box .gtj-cb-text{flex:1 1 420px;min-width:0}" +
    "#gtj-contingency-box h2{margin:0 0 8px;font-size:20px;line-height:28px;font-weight:600;color:#171717}" +
    "#gtj-contingency-box p{margin:0;font-size:14px;line-height:20px;color:#737373}" +
    "#gtj-contingency-box a{flex:0 1 260px;display:block;text-align:center;text-decoration:none;box-sizing:border-box;" +
    "padding:8px 16px;border-radius:6px;font-size:14px;line-height:20px;font-weight:500;" +
    "background:var(--button-color,#0b3a61);color:var(--button-text-color,#fff)}" +
    "#gtj-contingency-box a:hover{background:var(--button-color-hover,#082c4a)}" +
    "@media (max-width:640px){#gtj-contingency-box a{flex:1 1 100%}}";

  function findTitle(name) {
    var els = document.querySelectorAll("h1,h2,h3,h4,div,span,p");
    for (var i = 0; i < els.length; i++) {
      if (els[i].children.length === 0 && els[i].textContent.trim() === name) return els[i];
    }
    return null;
  }

  function build() {
    if (document.getElementById("gtj-contingency-box")) return true;
    var title = findTitle("Active Sourcing Pro");
    if (!title) return false;
    // Climb from the Pro title to the row that holds all three plan cards.
    var row = title;
    while (row && row.textContent.indexOf("Standard (3") === -1) row = row.parentElement;
    if (!row || !row.parentNode) return false;

    if (!document.getElementById("gtj-contingency-css")) {
      var st = document.createElement("style");
      st.id = "gtj-contingency-css";
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    var box = document.createElement("div");
    box.id = "gtj-contingency-box";
    var txt = document.createElement("div");
    txt.className = "gtj-cb-text";
    var h = document.createElement("h2");
    h.textContent = HEADING;
    var p = document.createElement("p");
    p.textContent = TEXT;
    var a = document.createElement("a");
    a.href = LINK;
    a.textContent = BUTTON;
    txt.appendChild(h);
    txt.appendChild(p);
    box.appendChild(txt);
    box.appendChild(a);
    row.parentNode.insertBefore(box, row.nextSibling);
    return true;
  }

  function start() {
    if (build()) return;
    var tries = 0;
    var t = setInterval(function () {
      if (build() || ++tries > 40) clearInterval(t);
    }, 250);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
