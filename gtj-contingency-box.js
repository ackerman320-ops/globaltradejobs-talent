/* GTJ: "Hard-to-fill role?" contingency search box under the pricing cards.
   Loaded with: <script src="https://candidates.globaltradejobs.com/gtj-contingency-box.js" defer></script>
   Runs only on pages that show the three plan cards (e.g. /pricing).
   Edit the text, button label or link below. */
(function () {
  var HEADING = "Hard-to-fill role? Ask about our contingency search.";
  var TEXT = "We source, screen, and present qualified customs & trade candidates directly from our network for senior and niche roles.";
  var BUTTON = "Talk to us";
  var LINK = "https://globaltradejobs.com/contact";

  function findCard(name) {
    var els = document.querySelectorAll("h1,h2,h3,h4,h5,div,span,p");
    for (var i = 0; i < els.length; i++) {
      if (els[i].children.length === 0 && els[i].textContent.trim() === name) return els[i];
    }
    return null;
  }

  function build() {
    if (document.getElementById("gtj-contingency-box")) return true;
    var proTitle = findCard("Active Sourcing Pro");
    if (!proTitle) return false;

    // Climb from the title to the card, then to the row holding all three cards.
    var card = proTitle;
    while (card.parentElement && card.parentElement.textContent.indexOf("Standard (3") === -1) {
      card = card.parentElement;
    }
    var row = card.parentElement;
    if (!row) return false;
    var cardStyle = getComputedStyle(card);
    var btn = card.querySelector("a,button");
    var btnStyle = btn ? getComputedStyle(btn) : null;
    var titleStyle = getComputedStyle(proTitle);

    var box = document.createElement("div");
    box.id = "gtj-contingency-box";
    box.className = card.className; // same card styling as the plans
    box.style.cssText = [
      "display:flex", "flex-wrap:wrap", "align-items:center", "justify-content:space-between",
      "gap:24px 40px", "box-sizing:border-box", "margin-top:24px", "width:100%",
      "border:" + cardStyle.border, "border-radius:" + cardStyle.borderRadius,
      "background:" + cardStyle.backgroundColor, "padding:" + cardStyle.padding,
      "box-shadow:" + cardStyle.boxShadow
    ].join(";");

    var left = document.createElement("div");
    left.style.cssText = "flex:1 1 480px;min-width:0;display:flex;flex-direction:column;gap:16px";

    var h = document.createElement("h3");
    h.textContent = HEADING;
    h.style.cssText = "margin:0;font-size:" + titleStyle.fontSize + ";font-weight:" + titleStyle.fontWeight +
      ";color:" + titleStyle.color + ";font-family:" + titleStyle.fontFamily;

    var p = document.createElement("p");
    p.textContent = TEXT;
    var desc = card.querySelector("p");
    if (desc) {
      var ds = getComputedStyle(desc);
      p.style.cssText = "margin:0;font-size:" + ds.fontSize + ";line-height:" + ds.lineHeight + ";color:" + ds.color;
    } else {
      p.style.cssText = "margin:0;color:#6b6b6b";
    }

    var a = document.createElement("a");
    a.href = LINK;
    a.textContent = BUTTON;
    if (btn) a.className = btn.className; // same button styling as "Post a Job"
    a.style.cssText = "flex:0 1 360px;display:block;text-align:center;text-decoration:none;box-sizing:border-box" +
      (btnStyle ? ";background:" + btnStyle.backgroundColor + ";color:" + btnStyle.color +
        ";border-radius:" + btnStyle.borderRadius + ";padding:" + btnStyle.padding +
        ";font-size:" + btnStyle.fontSize + ";font-weight:" + btnStyle.fontWeight : "");

    left.appendChild(h);
    left.appendChild(p);
    box.appendChild(left);
    box.appendChild(a);
    row.parentNode.insertBefore(box, row.nextSibling);
    return true;
  }

  function start() {
    if (build()) return;
    // Pricing cards may render a moment after load; keep trying briefly.
    var tries = 0;
    var t = setInterval(function () {
      if (build() || ++tries > 40) clearInterval(t);
    }, 250);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
