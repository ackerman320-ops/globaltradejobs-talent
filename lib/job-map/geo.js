// lib/job-map/geo.js
//
// Turns a job's location into map coordinates, using the bundled city list
// (gtj-cities.json, built by scripts/build-job-map-cities.js from GeoNames).
// No outside geocoding service is called.
//
//   placeFromListing("Monterrey, Nuevo León, Mexico") -> one place, or null
//   placesFromDescription(text, "MX")                -> up to 6 places named in the text
//
// A listing location with no recognisable city ("Mexico", "Haryana, India")
// returns null; the endpoint then looks in the job description, and a job
// with no city anywhere stays off the map.

const GAZ = require('./gtj-cities.json').c;

const norm = s => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[øØ]/g, 'o').replace(/[ßẞ]/g, 'ss').replace(/[łŁ]/g, 'l').replace(/[ıİ]/g, 'i')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// ---------- countries ----------
const COUNTRY = {};       // normalised name -> ISO code
const COUNTRY_NAME = {};  // ISO code -> display name
(() => {
  const dn = new Intl.DisplayNames(['en'], { type: 'region' });
  for (const cc of Object.keys(GAZ)) {
    try { const n = dn.of(cc); COUNTRY[norm(n)] = cc; COUNTRY_NAME[cc] = n; } catch (e) { /* skip */ }
  }
  const alias = {
    'turkey': 'TR', 'turkiye': 'TR', 'south korea': 'KR', 'korea': 'KR', 'republic of korea': 'KR',
    'vietnam': 'VN', 'viet nam': 'VN', 'czech republic': 'CZ', 'czechia': 'CZ', 'russia': 'RU',
    'united states': 'US', 'united states of america': 'US', 'usa': 'US', 'us': 'US',
    'united kingdom': 'GB', 'uk': 'GB', 'great britain': 'GB',
    'uae': 'AE', 'united arab emirates': 'AE', 'hong kong': 'HK', 'taiwan': 'TW', 'macau': 'MO', 'macao': 'MO',
    'congo': 'CG', 'democratic republic of the congo': 'CD', 'dr congo': 'CD',
    'ivory coast': 'CI', 'cote d ivoire': 'CI', 'palestine': 'PS', 'palestine state': 'PS',
    'north macedonia': 'MK', 'myanmar': 'MM', 'burma': 'MM', 'the netherlands': 'NL', 'holland': 'NL',
    'eswatini': 'SZ', 'swaziland': 'SZ', 'cabo verde': 'CV', 'cape verde': 'CV', 'timor leste': 'TL',
    'vatican city': 'VA', 'micronesia': 'FM', 'bosnia and herzegovina': 'BA', 'trinidad and tobago': 'TT',
    'saint kitts and nevis': 'KN', 'saint lucia': 'LC', 'saint vincent and the grenadines': 'VC',
    'sao tome and principe': 'ST', 'antigua and barbuda': 'AG', 'laos': 'LA', 'brunei': 'BN',
    'mainland china': 'CN', 'prc': 'CN',
  };
  Object.assign(COUNTRY, alias);
  Object.assign(COUNTRY_NAME, { US: 'United States', GB: 'United Kingdom', TR: 'Turkey', KR: 'South Korea', CD: 'DR Congo', CG: 'Congo', CI: 'Ivory Coast', PS: 'Palestine', HK: 'Hong Kong', MO: 'Macau' });
})();

// ---------- regions we can read reliably ----------
const US_STATES = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT',
  delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL',
  indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT',
  nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
  'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA',
  'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT',
  vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
  'puerto rico': 'PR',
};
const US_CODES = new Set(Object.values(US_STATES));
const GB_NATIONS = { england: 'ENG', scotland: 'SCT', wales: 'WLS', 'northern ireland': 'NIR' };
const CA_PROVINCES = new Set(['ontario', 'quebec', 'british columbia', 'alberta', 'manitoba', 'saskatchewan', 'nova scotia',
  'new brunswick', 'newfoundland and labrador', 'prince edward island', 'yukon', 'northwest territories', 'nunavut']);

// Names that are regions or countries, never trusted as a city from free text
const NOT_A_CITY = new Set([...Object.keys(US_STATES), ...Object.keys(GB_NATIONS), ...CA_PROVINCES, ...Object.keys(COUNTRY),
  'europe', 'asia', 'africa', 'americas', 'emea', 'apac', 'latam', 'remote', 'hybrid', 'onsite', 'on site', 'customs', 'trade',
  'export', 'import', 'compliance', 'logistics', 'location', 'locations', 'office', 'headquarters', 'global', 'international',
  'north', 'south', 'east', 'west', 'central', 'airport', 'port', 'city', 'downtown', 'metro', 'area', 'greater']);

// Lazily built per-country index: normalised city name -> list of cities (largest first)
const INDEX = {};
function index(cc) {
  if (INDEX[cc]) return INDEX[cc];
  const m = new Map();
  for (const c of GAZ[cc] || []) {
    const k = norm(c[0]);
    if (k.length < 3) continue;
    const add = key => { if (key.length < 3) return; if (!m.has(key)) m.set(key, []); if (!m.get(key).includes(c)) m.get(key).push(c); };
    add(k);
    if (c[0].includes(',')) add(norm(c[0].split(',')[0]));        // "Washington, D.C." -> "washington"
    add('~' + k.replace(/ /g, ''));                                // space-less key: "Hai Phong" finds "Haiphong"
    // "Paranaque City" style names: also file under the name without " city"
    if (k.endsWith(' city') && cc !== 'US') {
      const k2 = k.slice(0, -5);
      if (k2.length >= 5 && !c[5]) { if (!m.has(k2)) m.set(k2, []); m.get(k2).push(c); }
    }
  }
  return (INDEX[cc] = m);
}

function lookup(cc, name, regionHint) {
  const m = index(cc);
  let k = norm(name);
  let list = m.get(k);
  if (!list) { // "St. Helena" -> "Saint Helena", "Ft Myers" -> "Fort Myers", "Mt Vernon" -> "Mount Vernon"
    const v = k.replace(/^st /, 'saint ').replace(/^ste /, 'sainte ').replace(/^ft /, 'fort ').replace(/^mt /, 'mount ');
    if (v !== k) list = m.get(v);
  }
  if (!list && k.endsWith(' city') && cc !== 'US') list = m.get(k.slice(0, -5));
  if (!list) list = m.get('~' + k.replace(/ /g, ''));
  if (!list && k.startsWith('city of ')) list = m.get(k.slice(8));
  if (!list) return null;
  if (regionHint) {
    const pick = list.find(c => c[1] === regionHint);
    if (pick) return pick;
    if (cc === 'US') return null; // a US city named with the wrong state is a different place
  }
  return list[0];
}

function regionCode(cc, text) {
  const k = norm(text).replace(/\s*\d{5}(\s\d{4})?$/, '').trim(); // "CA 92868" -> "ca"
  if (cc === 'US') {
    if (US_STATES[k]) return US_STATES[k];
    const up = k.toUpperCase();
    if (US_CODES.has(up)) return up;
  }
  if (cc === 'GB' && GB_NATIONS[k]) return GB_NATIONS[k];
  return null;
}

function countryOf(text) {
  const k = norm(text);
  if (COUNTRY[k]) return COUNTRY[k];
  const r = norm(text).replace(/\s*\d{5}(\s\d{4})?$/, '').trim();
  if (US_STATES[r] || US_CODES.has(r.toUpperCase()) && r.length === 2) return 'US';
  return null;
}

function place(c, cc) {
  const region = cc === 'US' ? c[1] : '';
  const city = c[0].split(',')[0];                  // "Washington, D.C." -> "Washington"
  const country = COUNTRY_NAME[cc] || cc;
  return {
    city,
    cc,
    label: region ? `${city}, ${region}` : norm(city) === norm(country) ? city : `${city}, ${country}`,
    lat: c[2], lon: c[3],
  };
}

// "Orange, CA 92868" / "Monterrey, Nuevo León, Mexico" / "Tokyo, Japan" / "500 S Main St. #800, Orange, CA 92868"
const CITY_STATES = { SG: 'Singapore', HK: 'Hong Kong', MO: 'Macau', MC: 'Monaco' };

function placeFromListing(loc) {
  const parts = String(loc || '').split(',').map(s => s.trim()).filter(Boolean);
  const lastCc = parts.length ? countryOf(parts[parts.length - 1]) : null;
  if (lastCc && CITY_STATES[lastCc]) { // the whole country is one city
    const c = lookup(lastCc, CITY_STATES[lastCc]) || (GAZ[lastCc] || [])[0];
    if (c) return place(c, lastCc);
  }
  if (parts.length < 2) return null; // country only, or nothing
  let cc = countryOf(parts[parts.length - 1]);
  if (!cc) return null;
  const isCountryPart = !!COUNTRY[norm(parts[parts.length - 1])];
  const rest = isCountryPart ? parts.slice(0, -1) : parts.slice(); // keep "CA 92868" as the region part
  // region = last remaining part if it is a known region
  let hint = null;
  if (rest.length > 1) hint = regionCode(cc, rest[rest.length - 1]);
  else if (rest.length === 1 && !isCountryPart) hint = regionCode(cc, rest[0]);
  const candidates = hint ? rest.slice(0, -1) : rest;
  // City usually comes first ("Monterrey, Nuevo León, Mexico"); skip street lines
  for (let i = 0; i < candidates.length; i++) {
    const p = candidates[i];
    if (/^\d|#|\bst\b\.?|\bave\b|\broad\b|\bsuite\b/i.test(p)) continue; // street address lines
    const c = lookup(cc, p, hint);
    if (!c) continue;
    // "Sinaloa, Mexico" is a state, not the tiny town of the same name
    if (parts.length === 2 && !hint && c[4] < 15000) continue;
    return place(c, cc);
  }
  return null;
}

// ---------- reading cities out of a job description ----------
// Strong cues need a colon: "Location: Durban", "Work Location: Milton, ON"
const CUE_STRONG = /\b(job\s*posting\s*location|work\s*location|primary\s*location|job\s*location|work\s*site|worksite|locations?|city)\s*[:\-–]\s*/gi;
// Weaker cues need "in" / "at": "based in Durban", "office in Buffalo", "commute to the office in Newark"
const CUE_WEAK = /\b(located|based|offices?|headquarter(?:s|ed)|site|facility|facilities|warehouse|branch|terminal|hub|plant|position\s+is|role\s+is|work\s+from|onsite|on-site|in-office|reside)\s+(?:in|at|out\s+of)\s+(?:the\s+|our\s+)?(?:city\s+of\s+)?|\bcommute\s+to\s+(?:the\s+|our\s+)?(?:office\s+|site\s+)?(?:in\s+|at\s+)?(?:the\s+)?/gi;
const WORD = /[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'.\-]*/g;
const SMALL = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'do', 'da', 'dos', 'das', 'di', 'du', 'le', 'les', 'sur', 'am', 'an', 'der', 'upon', 'on', 'en']);
// Text allowed between two cities in one list: ", " / " and " / " / " / "Indiana: "
const LIST_GAP = /^[\s,;\/&|•·]*(?:(?:and|or)\s+)?(?:[A-Z][A-Za-z .]{1,25}:\s*)?$/;
const TAIL_GAP = /^\s*,\s*$/; // "Plainfield, IN" (comma needed)

function regionOrCountry(cc, words, j) {
  // Is there a state / province / this country starting at words[j]? returns {hint, len} or null
  for (let n = 3; n >= 1; n--) {
    if (j + n > words.length) continue;
    const t = words.slice(j, j + n).map(w => w.w).join(' ');
    const h = regionCode(cc, t);
    if (h) return { hint: h, len: n };
    if (countryOf(t) === cc) return { hint: null, len: n };
    if (cc === 'CA' && CA_PROVINCES.has(norm(t))) return { hint: null, len: n };
  }
  return null;
}

function scanWindow(win, cc, weight, hits, labelHint) {
  const words = [];
  let m;
  WORD.lastIndex = 0;
  while ((m = WORD.exec(win))) words.push({ w: m[0].replace(/\.+$/, ''), s: m.index, e: m.index + m[0].length });
  let lastEnd = -1;
  for (let i = 0; i < words.length; i++) {
    // Once one city is found, the next must follow as part of the same list
    if (lastEnd >= 0) {
      const gap = win.slice(lastEnd, words[i].s);
      if (!LIST_GAP.test(gap)) break;
    }
    let found = null;
    // "North Berwick" (not in the list) must not be read as "Berwick": skip a word glued to a capitalised word before it
    const prev = i > 0 ? words[i - 1] : null;
    const partial = prev && /^[A-ZÀ-Þ]/.test(prev.w) && /^ $/.test(win.slice(prev.e, words[i].s)) &&
      !/^(location|locations|city|office|offices|based|in|at|near|hq|headquarters|site|remote|hybrid|onsite)$/i.test(prev.w) &&
      !regionCode(cc, prev.w) && lastEnd < 0;
    if (partial) continue;
    // "475 Douglas Pike": a word right after a house number is a street, not a city
    const streetLine = /\d\s*$/.test(win.slice(Math.max(0, words[i].s - 6), words[i].s));
    for (let n = 4; n >= 1 && !found && !streetLine; n--) {
      if (i + n > words.length) continue;
      const ws = words.slice(i, i + n);
      if (!/^[A-ZÀ-Þ]/.test(ws[0].w) || !/^[A-ZÀ-Þ]/.test(ws[n - 1].w)) continue;
      if (ws.some((x, k) => k > 0 && !/^[A-ZÀ-Þ]/.test(x.w) && !SMALL.has(x.w.toLowerCase()))) continue;
      if (ws.some((x, k) => k > 0 && !/^\s+$/.test(win.slice(ws[k - 1].e, x.s)))) continue;
      const name = ws.map(x => x.w).join(' ');
      const k = norm(name);
      if (k.length < 3 || NOT_A_CITY.has(k)) continue;
      // A state / country right after it ("Plainfield, IN", "Montreal, Quebec Canada")
      let after = null;
      if (i + n < words.length && TAIL_GAP.test(win.slice(ws[n - 1].e, words[i + n].s))) after = regionOrCountry(cc, words, i + n);
      // A label right before it ("Indiana: Plainfield")
      let before = null;
      const prevText = win.slice(Math.max(0, ws[0].s - 30), ws[0].s);
      const lab = prevText.match(/([A-Z][A-Za-z ]{1,25}):\s*$/);
      if (lab) {
        const lw = lab[1].trim().split(/\s+/);
        for (let q = Math.max(0, lw.length - 3); q < lw.length && !before; q++) before = regionCode(cc, lw.slice(q).join(' '));
      }
      let c = lookup(cc, name, (after && after.hint) || before || labelHint || null);
      if (!c && after && !(cc === 'US' && after.hint)) { after = null; c = lookup(cc, name, before || labelHint || null); }
      if (!c) continue;
      const placeNamed = !!(after || before);
      if (c[5] === 1 && !placeNamed) continue;                    // "Orange", "Mobile" need ", CA" after them
      if (c[4] < 5000 && !placeNamed && weight < 3) continue;     // small towns need a strong cue
      found = { c, n, extra: after ? after.len : 0, placeNamed };
    }
    if (found) {
      hits.push({ c: found.c, w: weight + (found.placeNamed ? 2 : 0), strong: weight >= 3 });
      i += found.n - 1 + found.extra;
      lastEnd = words[i].e;
    } else if (lastEnd < 0 && i > 8) {
      break; // nothing near the cue: give up on this window
    }
  }
}

function placesFromDescription(text, cc, max = 6) {
  if (!text || !GAZ[cc]) return [];
  text = String(text).replace(/\s+/g, ' ')
    .replace(/([a-z])([A-Z][a-z]+(?: [A-Z][a-z]+)?:)/g, '$1 $2'); // "MinneapolisIndiana:" -> "Minneapolis Indiana:"
  const hits = [];
  let m;
  CUE_STRONG.lastIndex = 0;
  while ((m = CUE_STRONG.exec(text))) { const st = m.index + m[0].length; scanWindow(text.slice(st, st + 160), cc, 3, hits); }
  CUE_WEAK.lastIndex = 0;
  while ((m = CUE_WEAK.exec(text))) { const st = m.index + m[0].length; scanWindow(text.slice(st, st + 90), cc, 2, hits); }
  // "Kuala Lumpur, Malaysia" / "Plainfield, IN" anywhere in the text
  const pairRe = /((?:[A-ZÀ-Þ][\wÀ-ÿ'.\-]*\s){0,3}[A-ZÀ-Þ][\wÀ-ÿ'.\-]*),\s*([A-Z]{2}\b|[A-Z][a-zÀ-ÿ]+(?:\s[A-Z][a-zÀ-ÿ]+){0,3})/g;
  while ((m = pairRe.exec(text))) {
    const tail = m[2];
    if (!(countryOf(tail) === cc || regionCode(cc, tail))) continue;
    const ws = m[1].split(' ');
    for (let k = 0; k < ws.length; k++) { // longest name ending at the comma
      const before = hits.length;
      scanWindow(ws.slice(k).join(' ') + ', ' + tail, cc, 2, hits);
      if (hits.length > before) break;
    }
  }
  // A "Location: ..." line beats passing mentions ("regional headquarters in Fort Myers")
  const useHits = hits.some(h => h.strong) ? hits.filter(h => h.strong) : hits;
  const score = new Map();
  for (const h of useHits) {
    const key = `${h.c[0]}|${h.c[1]}`;
    const s = score.get(key) || { c: h.c, w: 0 };
    s.w += h.w;
    score.set(key, s);
  }
  const found = [...score.values()];
  // drop "Berwick" when "North Berwick" was also found
  const kept = found.filter(a => !found.some(b => b !== a && norm(b.c[0]).endsWith(' ' + norm(a.c[0]))));
  return kept
    .sort((a, b) => b.w - a.w || b.c[4] - a.c[4])
    .slice(0, max)
    .map(s => place(s.c, cc));
}

module.exports = { placeFromListing, placesFromDescription, countryOf, norm, COUNTRY_NAME };
