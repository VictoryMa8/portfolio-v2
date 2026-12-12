// Builds assets/world-map.svg for the about page's travel map, drawn with the Equal Earth
// projection (equal-area, so countries keep their true relative sizes, unlike Mercator).
// Run with `npm run build:map`; only needed if this script changes.
//
// Output: one borderless land silhouette (<path class="land">), then every country as a
// <path data-name="…"> on top. The country paths are hidden by CSS unless travel-map.js
// marks them visited, so only the countries I've been to show their shape.
import { readFileSync, writeFileSync } from 'node:fs';
import { geoEqualEarth, geoPath } from 'd3-geo';
import { feature, merge } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';

// Low detail keeps the outline simple and the file small. 50m (not 110m) still has the
// small countries (Singapore, Malta, …) so they can be marked as visited.
const raw = JSON.parse(readFileSync(new URL('../node_modules/world-atlas/countries-50m.json', import.meta.url)));
const pre = presimplify(raw);
const topo = simplify(pre, quantile(pre, 0.015));

const geometries = topo.objects.countries.geometries.filter((g) => g.properties.name !== 'Antarctica');
const countries = geometries.map((g) => feature(topo, g));
const land = merge(topo, geometries);

const WIDTH = 960;
const fc = { type: 'FeatureCollection', features: countries };
const projection = geoEqualEarth().fitWidth(WIDTH, fc);
const [[, y0], [, y1]] = geoPath(projection).bounds(fc);
const height = Math.ceil(y1 - y0);
projection.translate([projection.translate()[0], projection.translate()[1] - y0]);

const path = geoPath(projection).digits(1);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// Declutter: drop islands under MIN_AREA (px² at WIDTH) so the oceans aren't speckled,
// but keep Hawaii. A country made only of such islands keeps its largest one, so it can
// still be marked visited (travel-map.js then adds a dot so it can be seen).
const MIN_AREA = 6;
const isHawaii = (ring) => ring[0][0] > -161 && ring[0][0] < -154 && ring[0][1] > 18 && ring[0][1] < 23;
const area = (coords) => path.area({ type: 'Polygon', coordinates: coords });
function declutter(geometry, keepOne) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let kept = polys.filter((c) => area(c) >= MIN_AREA || isHawaii(c[0]));
  if (!kept.length && keepOne) kept = [polys.reduce((a, b) => (area(b) > area(a) ? b : a))];
  return { type: 'MultiPolygon', coordinates: kept };
}

const countryPaths = countries
  .map((f) => {
    const d = path(declutter(f.geometry, true));
    return d ? `<path data-name="${esc(f.properties.name)}" d="${d}"/>` : '';
  })
  .filter(Boolean)
  .join('\n');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}">
<path class="land" d="${path(declutter(land, false))}"/>
${countryPaths}
</svg>
`;
writeFileSync(new URL('../assets/world-map.svg', import.meta.url), svg);
console.log(`wrote assets/world-map.svg (${countries.length} countries, ${(svg.length / 1024).toFixed(0)} KiB)`);
