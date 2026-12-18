// lib/job-map/build.js
//
// Builds the data behind the jobs globe (gtj_jobs_map.html):
//   1. jobs.xml        -> every live job: title, company, link, category, description, date
//   2. /jobs?page=N    -> the location line shown on each job card ("Monterrey, Nuevo León, Mexico")
//   3. geo.js          -> turns that line into map coordinates; when the card shows only a
//                         country, the description is searched for a city. Jobs with no city
//                         anywhere are left off the map.

const { placeFromListing, placesFromDescription, countryOf } = require('./geo');

const SITE = process.env.GTJ_SITE || 'https://globaltradejobs.com';
const PER_PAGE = 15;
const UA = 'GTJ-JobMap/1.0 (+https://globaltradejobs.com)';

// Named accents Job Boardly uses in place names: &oacute; &eacute; &ntilde; &uuml; ...
const ACCENT = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327', ring: '\u030A' };
const NAMED = { szlig: 'ß', oslash: 'ø', Oslash: 'Ø', aelig: 'æ', AElig: 'Æ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', middot: '·' };
const named = s => s.replace(/&([A-Za-z])(acute|grave|circ|tilde|uml|cedil|ring);/g, (_, l, a) => (l + ACCENT[a]).normalize('NFC'))
  .replace(/&([A-Za-z]+);/g, (m, n) => NAMED[n] || m);

const decode = s => named(String(s || ''))
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]).trim() : '';
}

async function get(url, tries = 3, ms = 20000) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(ms) }); // never hang
      if (r.ok) return await r.text();
      if (r.status < 500 && r.status !== 429) throw new Error(`${url} -> ${r.status}`);
    } catch (e) { if (i === tries - 1) throw e; }
    await new Promise(res => setTimeout(res, 600 * (i + 1)));
  }
  throw new Error(`${url} failed`);
}

// ---------- jobs.xml ----------
function parseXml(xml) {
  const jobs = [];
  const re = /<job>([\s\S]*?)<\/job>/g;
  let m;
  while ((m = re.exec(xml))) {
    const b = m[1];
    const url = tag(b, 'url');
    if (!url) continue;
    jobs.push({
      id: tag(b, 'id'),
      title: tag(b, 'title'),
      company: tag(b, 'company_name'),
      url,
      path: new URL(url).pathname,
      category: tag(b, 'category').replace(/^[^\p{L}\p{N}]+/u, '').trim(),
      published: tag(b, 'published_at'),
      text: tag(b, 'plain_text_description') || tag(b, 'html_description').replace(/<[^>]+>/g, ' '),
      salary: {
        min: parseFloat(tag(b, 'salary_minimum')) || null,
        max: parseFloat(tag(b, 'salary_maximum')) || null,
        cur: tag(b, 'salary_currency'),
        per: tag(b, 'salary_schedule'),
      },
      locationType: tag(b, 'location_type'),
    });
  }
  return jobs;
}

// ---------- /jobs?page=N cards ----------
function parseListing(html) {
  const out = [];
  const re = /<a\b[^>]*class="block rounded-xl[^"]*"[^>]*href="(\/jobs\/[^"]+)"[^>]*>([\s\S]*?)<\/a>|<a\b[^>]*href="(\/jobs\/[^"]+)"[^>]*class="block rounded-xl[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const path = m[1] || m[3];
    const body = (m[2] || m[4]).replace(/<svg[\s\S]*?<\/svg>/g, '');
    const parts = body.split(/<[^>]+>/).map(s => decode(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
    const mi = parts.findIndex(p => /^(On-site|Onsite|Remote|Hybrid)$/i.test(p));
    const mode = mi >= 0 ? parts[mi] : '';
    // after the work mode: [location, age] or just [age]
    const loc = mi >= 0 && mi < parts.length - 2 ? parts[mi + 1] : '';
    out.push({ path, mode, loc });
  }
  return out;
}

// Job card locations from the last saved data file (data/job-map.json), so each run
// only has to look up jobs it hasn't seen. Listing pages are newest first, so new
// jobs turn up on the first pages and a run usually needs only a handful of pages.
function previousCards() {
  try {
    const fs = require('fs');
    const path = require('path');
    const prev = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'job-map.json'), 'utf8'));
    return prev.cards || {};
  } catch (e) { return {}; }
}

async function crawlListing(paths, deadline) {
  const known = previousCards();
  const cards = new Map();
  for (const p of paths) if (known[p]) cards.set(p, { path: p, mode: known[p][0], loc: known[p][1] });
  const wanted = new Set(paths.filter(p => !cards.has(p)));
  const lastPage = Math.ceil(paths.length / PER_PAGE) + 1;
  const HEAD = 6; // always re-read the newest pages
  let next = 1, firstPath = null, done = false;
  const worker = async () => {
    while (!done) {
      const p = next++;
      if (p > lastPage || Date.now() > deadline) return;
      if (p > HEAD && wanted.size === 0) return;
      let cs = [];
      try { cs = parseListing(await get(`${SITE}/jobs?page=${p}`, 1, Math.max(3000, Math.min(15000, deadline - Date.now() + 5000)))); } catch (e) { continue; }
      if (p === 1 && cs[0]) firstPath = cs[0].path;
      if (p > 1 && firstPath && cs[0] && cs[0].path === firstPath) { done = true; return; } // past the last page
      for (const c of cs) { cards.set(c.path, c); wanted.delete(c.path); }
    }
  };
  await Promise.all(Array.from({ length: 10 }, worker));
  return { cards, missing: wanted.size };
}

// ---------- salary ----------
const SYM = { USD: '$', CAD: 'CA$', AUD: 'A$', GBP: '£', EUR: '€', INR: '₹', MXN: 'MX$', SGD: 'S$' };
function money(n, sym, hourly) {
  if (hourly) return sym + (n % 1 ? n.toFixed(2) : n);
  return sym + (n >= 1000 ? Math.round(n / 1000) + 'k' : n);
}
function salaryText(job) {
  const s = job.salary;
  if (s.min || s.max) {
    const sym = SYM[s.cur] || (s.cur ? s.cur + ' ' : '$');
    const hourly = /hour/i.test(s.per);
    const a = s.min ? money(s.min, sym, hourly) : '', b = s.max ? money(s.max, sym, hourly) : '';
    return (a && b ? `${a} to ${b}` : a ? `From ${a}` : `Up to ${b}`) + (hourly ? '/hr' : '');
  }
  // Pay written in the description: "$50,000 - $60,000 per year", "$22.53 to $28.17 hourly"
  const re = /([$£€])\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(k|K)?(?:\s*(?:-|–|—|to)\s*\1?\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(k|K)?)?\s*(?:USD|GBP|EUR)?\s*(?:\/|per|an|a)?\s*(hour|hr|hourly|year|yr|annum|annually|annual)?/;
  const m = String(job.text).match(re);
  if (!m) return '';
  const num = (v, k) => v ? parseFloat(v.replace(/,/g, '')) * (k ? 1000 : 1) : null;
  const lo = num(m[2], m[3]), hi = num(m[4], m[5]);
  const unit = (m[6] || '').toLowerCase();
  const hourly = /^h/.test(unit) || (lo && lo < 200 && (!hi || hi < 200));
  const ok = v => v == null || (hourly ? v >= 7 && v <= 250 : v >= 15000 && v <= 600000);
  if (!lo || !ok(lo) || !ok(hi)) return '';
  if (!hourly && !unit && !m[3] && !/,/.test(m[2])) return '';
  const a = money(lo, m[1], hourly), b = hi ? money(hi, m[1], hourly) : '';
  return (b ? `${a} to ${b}` : `From ${a}`) + (hourly ? '/hr' : '');
}

// ---------- main ----------
async function buildJobMap() {
  const deadline = Date.now() + 45000; // stay well inside Vercel's 60-second limit
  const xml = await get(`${SITE}/jobs.xml`);
  const jobs = parseXml(xml);
  const { cards, missing } = await crawlListing(jobs.map(j => j.path), deadline);

  const stats = { total: jobs.length, fromListing: 0, fromDescription: 0, countryOnlyNoCity: 0, noLocation: 0, remoteNoCity: 0 };
  const out = [];
  const unplaced = {}; // card locations with a comma that matched no city (for checking)
  for (const j of jobs) {
    const card = cards.get(j.path) || { mode: '', loc: '' };
    if (!cards.has(j.path)) { stats.noLocation++; continue; } // not reached this run
    const mode = card.mode || (j.locationType === 'remote' ? 'Remote' : j.locationType === 'hybrid' ? 'Hybrid' : 'On-site');
    let places = [];
    let src = '';
    const fromCard = placeFromListing(card.loc);
    if (fromCard) { places = [fromCard]; src = 'listing'; stats.fromListing++; }
    else if (!card.loc) { stats.noLocation++; continue; }
    else {
      if (card.loc.includes(',')) unplaced[card.loc] = (unplaced[card.loc] || 0) + 1;
      // Card shows a country (or a state/region) only: look for a city in the description
      const parts = card.loc.split(',').map(s => s.trim());
      const cc = countryOf(parts[parts.length - 1]);
      if (/remote/i.test(mode)) { stats.remoteNoCity++; continue; }
      if (cc) places = placesFromDescription(`${j.title}. ${j.text}`, cc);
      if (!places.length) { stats.countryOnlyNoCity++; continue; }
      src = 'description'; stats.fromDescription++;
    }
    out.push({
      t: j.title,
      c: j.company,
      u: j.url,
      cat: j.category,
      m: mode,
      s: salaryText(j),
      d: j.published,
      src,
      p: places.map(p => [p.lon, p.lat, p.label]),
    });
  }
  stats.mapped = out.length;
  stats.cardsNotFoundYet = missing; // picked up on the next run
  stats.places = new Set(out.flatMap(j => j.p.map(p => p[2]))).size;
  stats.unplacedCardLocations = Object.entries(unplaced).sort((a, b) => b[1] - a[1]).slice(0, 150);
  // Saved so the next run can skip pages it already knows
  const cardOut = {};
  for (const j of jobs) { const c = cards.get(j.path); if (c) cardOut[j.path] = [c.mode, c.loc]; }
  return { updated: new Date().toISOString(), stats, jobs: out, cards: cardOut };
}

module.exports = { buildJobMap, parseXml, parseListing, salaryText };
