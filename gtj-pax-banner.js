/* ============================================================
   GTJ top banner ad (currently PAX AI), shared by every GTJ site
   hosted in this repo. Same banner as the one on the Job Boardly site.
   Loaded with:
   <script src="https://candidates.globaltradejobs.com/gtj-pax-banner.js" defer></script>

   TO CHANGE OR REMOVE THE AD: edit BANNER below and commit.
   Set enabled: false to hide it everywhere.
   Vercel updates every site within about a minute.
   ============================================================ */
(function () {
  // ================== EDIT THIS ==================
  var BANNER = {
    enabled:  true,
    // Keep the tracking tags (utm_...) exactly as the advertiser gave them.
    link:     "https://www.paxai.com/?utm_source=globaltradejobs&utm_medium=banner&utm_campaign=globaltradejobs_2026&utm_content=site_banner",
    image:    "https://i.postimg.cc/59sFWTRc/pax-linkedin-banner-1584x396-(1).png",
    alt:      "PAX AI Banner",
    maxWidth: "900px"   // same size as the Job Boardly banner
  };
  // ===============================================

  if (!BANNER.enabled) return;
  if (window.__gtjBannerLoaded) return;      // never run twice on one page
  window.__gtjBannerLoaded = true;
  try { if (window.top !== window.self) return; } catch (e) { return; } // skip inside iframes (globes)

  function addBanner() {
    if (document.getElementById('top-site-ad')) return;

    var adBanner = document.createElement('div');
    adBanner.id = 'top-site-ad';
    adBanner.style.cssText =
      'background-color: #ffffff; text-align: center; padding: 0; ' +
      'width: 100%; border-bottom: 1px solid #e2e8f0;';

    var a = document.createElement('a');
    a.href = BANNER.link;
    a.target = '_blank';
    a.style.cssText = 'display: block; width: 100%; line-height: 0;';

    var img = document.createElement('img');
    img.src = BANNER.image;
    img.alt = BANNER.alt;
    img.style.cssText =
      'width: 100%; max-width: ' + BANNER.maxWidth + '; height: auto; display: block; margin: 0 auto;';

    a.appendChild(img);
    adBanner.appendChild(a);
    document.body.prepend(adBanner);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addBanner);
  } else {
    addBanner();
  }
})();
