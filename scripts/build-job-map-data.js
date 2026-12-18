// scripts/build-job-map-data.js
//
// Builds data/job-map.json, the file the jobs globe (gtj_jobs_map.html) loads.
// Run by .github/workflows/job-map-data.yml every 3 hours. Saving the result as a
// plain file means the map loads instantly and never waits on a live build.
//
//   node scripts/build-job-map-data.js
//
// Only writes the file when the jobs changed (not just the timestamp), so the
// workflow doesn't commit and redeploy for nothing.

const fs = require('fs');
const path = require('path');
const { buildJobMap } = require('../lib/job-map/build');

const OUT = path.join(__dirname, '..', 'data', 'job-map.json');

(async () => {
  const data = await buildJobMap();
  if (!data.jobs || data.jobs.length < 50) {
    // Something went wrong reading the site: keep the last good file
    throw new Error(`Only ${data.jobs ? data.jobs.length : 0} jobs placed; not overwriting ${OUT}`);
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
