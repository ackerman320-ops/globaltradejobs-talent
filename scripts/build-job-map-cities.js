// Builds api/lib/gtj-cities.json: a compact world city list for the jobs map.
// Source: GeoNames (via the all-the-cities npm package), places with 1,000+ people.
// Run: node build-cities.js <outfile> [minPopulation]
// Each city: [name, adminCode, lat, lon, population, flag]
//   flag 1 = the city name is also an ordinary English word ("Orange", "Mobile"),
//   so the map only trusts it from a job description when a state or country follows it.
const fs = require('fs');
const cities = require('all-the-cities');
const words = new Set(require('an-array-of-english-words'));

const out = process.argv[2] || 'gtj-cities.json';
const minPop = Number(process.argv[3] || 1000);
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const byCountry = {};
for (const c of cities) {
  if (c.population < minPop) continue;
  if (!/^PPL/.test(c.featureCode || 'PPL')) continue;
  const [lon, lat] = c.loc.coordinates;
  const flag = words.has(norm(c.name)) ? 1 : 0;
  (byCountry[c.country] ||= []).push([
    c.name, c.adminCode || '', +lat.toFixed(4), +lon.toFixed(4), c.population, flag,
  ]);
}
for (const k in byCountry) byCountry[k].sort((a, b) => b[4] - a[4]);
fs.writeFileSync(out, JSON.stringify({ v: 1, minPop, c: byCountry }));
const n = Object.values(byCountry).reduce((a, l) => a + l.length, 0);
console.log(`${n} cities, ${Object.keys(byCountry).length} countries, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
