// Builds the about page's travel maps:
//   assets/world-map.svg: Equal Earth projection (equal-area, so countries keep their
//     true relative sizes, unlike Mercator).
//   assets/us-map.svg: Albers USA (equal-area, with Alaska and Hawaii as insets).
// Run with `npm run build:map`; only needed if this script changes.
//
// Output: one borderless land silhouette (<path class="land">), then every country or state
// as a <path data-name="…"> on top. Those paths are hidden by CSS unless travel-map.js
// marks them visited, so only the places I've been to show their shape.
import { readFileSync, writeFileSync } from 'node:fs';
import { geoAlbersUsa, geoEqualEarth, geoPath } from 'd3-geo';
import { feature, merge } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';

const WIDTH = 960;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const readJson = (file) => JSON.parse(readFileSync(new URL(`../node_modules/${file}`, import.meta.url)));

// Declutter: drop islands under MIN_AREA (px² at WIDTH) so the oceans aren't speckled,
// but keep Hawaii. A shape made only of such islands keeps its largest one, so it can
// still be marked visited (travel-map.js then adds a dot so it can be seen).
const MIN_AREA = 6;
const isHawaii = (ring) => ring[0][0] > -161 && ring[0][0] < -154 && ring[0][1] > 18 && ring[0][1] < 23;

function build({ topo, object, keep, projection, out }) {
  const geometries = topo.objects[object].geometries.filter(keep);
  const features = geometries.map((g) => feature(topo, g));
  const land = merge(topo, geometries);

  const fc = { type: 'FeatureCollection', features };
  projection.fitWidth(WIDTH, fc);
  const [[, y0], [, y1]] = geoPath(projection).bounds(fc);
  const height = Math.ceil(y1 - y0);
  projection.translate([projection.translate()[0], projection.translate()[1] - y0]);

  const path = geoPath(projection).digits(1);
  const area = (coords) => path.area({ type: 'Polygon', coordinates: coords });
  function declutter(geometry, keepOne) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    let kept = polys.filter((c) => area(c) >= MIN_AREA || isHawaii(c[0]));
    if (!kept.length && keepOne) kept = [polys.reduce((a, b) => (area(b) > area(a) ? b : a))];
    return { type: 'MultiPolygon', coordinates: kept };
  }

  const shapes = features
    .map((f) => {
      const d = path(declutter(f.geometry, true));
      return d ? `<path data-name="${esc(f.properties.name)}" d="${d}"/>` : '';
    })
    .filter(Boolean);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}">
<path class="land" d="${path(declutter(land, false))}"/>
${shapes.join('\n')}
</svg>
`;
  writeFileSync(new URL(`../assets/${out}`, import.meta.url), svg);
  console.log(`wrote assets/${out} (${shapes.length} shapes, ${WIDTH}×${height}, ${(svg.length / 1024).toFixed(0)} KiB)`);
}

// Low detail keeps the outline simple and the file small. 50m (not 110m) still has the
// small countries (Singapore, Malta, …) so they can be marked as visited.
const world = presimplify(readJson('world-atlas/countries-50m.json'));
build({
  topo: simplify(world, quantile(world, 0.015)),
  object: 'countries',
  keep: (g) => g.properties.name !== 'Antarctica',
  projection: geoEqualEarth(),
  out: 'world-map.svg',
});

// The 50 states plus DC; Albers USA has no place for the territories.
const us = presimplify(readJson('us-atlas/states-10m.json'));
build({
  topo: simplify(us, quantile(us, 0.1)),
  object: 'states',
  keep: (g) => Number(g.id) <= 56,
  projection: geoAlbersUsa(),
  out: 'us-map.svg',
});
