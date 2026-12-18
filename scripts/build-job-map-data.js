// scripts/build-job-map-data.js
//
// Saves data/job-map.json, the file the jobs globe (gtj_jobs_map.html) loads.
// Run by .github/workflows/job-map-data.yml every 3 hours.
//
// globaltradejobs.com doesn't answer requests from GitHub's servers, so this asks
// the map's own Vercel endpoint (which can reach the site) for a fresh build and
// saves the result. A saved file means the map loads instantly for visitors.
//
//   node scripts/build-job-map-data.js
//
// Only writes the file when the jobs changed (not just the timestamp), and never
// replaces a good file with a broken result.

const fs = require('fs');
const path = require('path');

const SOURCE = process.env.JOB_MAP_SOURCE || 'https://candidates.globaltradejobs.com/api/job-map';
const OUT = path.join(__dirname, '..', 'data', 'job-map.json');

async function fetchData() {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${SOURCE}?fresh=${Date.now()}`, { signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { lastErr = e; console.log(`Attempt ${i + 1} failed: ${e.message}`); }
  }
  throw lastErr;
}

(async () => {
  const data = await fetchData();
  if (!data.jobs || data.jobs.length < 50) {
    throw new Error(`Only ${data.jobs ? data.jobs.length : 0} jobs placed; keeping the last good file`);
  }
  const strip = d => JSON.stringify({ ...d, updated: null });
  let old = null;
  try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { /* first run */ }
  if (old && strip(old) === strip(data)) {
    console.log('No change in jobs; leaving the file as is.');
    return;
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(data));
  console.log(`Wrote ${OUT}: ${data.stats.mapped} jobs in ${data.stats.places} places (of ${data.stats.total}).`);
})().catch(err => { console.error(err); process.exit(1); });
