// api/job-map.js
//
// GET /api/job-map -> JSON the jobs globe (gtj_jobs_map.html) draws from.
// Reads globaltradejobs.com/jobs.xml and the /jobs listing pages, places each job
// on the map (lib/job-map/build.js) and lets Vercel's CDN keep the result for
// 6 hours, so new jobs appear on the globe within a few hours of going live.
// No API keys or environment variables needed.
//
// CommonJS, like api/job-boardly-webhook.js.

const { buildJobMap } = require('../lib/job-map/build');

let memo = null; // warm-instance copy: { at, body }
const SIX_HOURS = 6 * 60 * 60 * 1000;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const fresh = /[?&]fresh=/.test(req.url || '');
    if (fresh || !memo || Date.now() - memo.at > SIX_HOURS) {
      const data = await buildJobMap();
      memo = { at: Date.now(), body: JSON.stringify(data) };
    }
    // CDN: fresh for 6h, then serve the old copy while rebuilding in the background (up to 2 days)
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=21600, stale-while-revalidate=172800');
    res.status(200).send(memo.body);
  } catch (err) {
    console.error('job-map build failed:', err);
    res.setHeader('Cache-Control', 'no-store');
    if (memo) return res.status(200).send(memo.body);
    res.status(502).send(JSON.stringify({ error: 'Could not load jobs right now.' }));
  }
};

module.exports.config = { maxDuration: 60 };
