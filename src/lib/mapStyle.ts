import type { ExpressionSpecification, Map as GLMap, StyleSpecification } from 'maplibre-gl';
import type { Feature, MultiPolygon } from 'geojson';
import outline from '../../data/manhattan.json';
import glow from '../../data/shore-glow.json';
import type { Sky } from './sky.ts';

const island = outline as unknown as Feature<MultiPolygon>;

/** Everything except Manhattan, so the other boroughs can be dimmed. */
const elsewhere: Feature = {
  type: 'Feature', properties: {},
  geometry: {
    type: 'Polygon',
    coordinates: [[[-76, 39.5], [-72, 39.5], [-72, 42], [-76, 42], [-76, 39.5]], ...island.geometry.coordinates.map((p) => p[0])],
  },
};

const byZoom = (...stops: (number | ExpressionSpecification)[]) =>
  ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as unknown as ExpressionSpecification;

const PAINT: [layer: string, property: string, value: (s: Sky) => string | number][] = [
  ['land', 'background-color', (s) => s.land], ['parks', 'fill-color', (s) => s.park], ['green', 'fill-color', (s) => s.park], ['water', 'fill-color', (s) => s.water],
  ['road-small', 'line-color', (s) => s.roadS], ['road-main', 'line-color', (s) => s.roadM], ['road-highway', 'line-color', (s) => s.roadL],
  ['elsewhere', 'fill-color', (s) => s.away], ['elsewhere', 'fill-opacity', (s) => s.awayO],
  ['shore-glow', 'line-color', (s) => s.glow], ['shore-glow', 'line-opacity', (s) => s.glowO], ['shore', 'line-color', (s) => s.shore], ['shore', 'line-opacity', (s) => s.shoreO],
  ['street-names', 'text-color', (s) => s.street], ['street-names', 'text-halo-color', (s) => s.halo], ['hoods', 'text-color', (s) => s.hood], ['hoods', 'text-halo-color', (s) => s.halo],
];

/** Repaints the map for a moment of the day; the map eases between colors itself. */
export function paintSky(map: GLMap, sky: Sky) {
  for (const [layer, property, value] of PAINT) if (map.getLayer(layer)) map.setPaintProperty(layer, property as 'line-color', value(sky) as string);
}
/** Kept apart: colors that vary by height make the map rebuild its tiles, so call this once a drag settles. */
export function paintBuildings(map: GLMap, sky: Sky) {
  if (map.getLayer('buildings')) map.setPaintProperty('buildings', 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, sky.low, 60, sky.mid, 200, sky.high]);
}

/** The map's shapes on OpenFreeMap vector tiles (free, no key), in night colors until the sky is painted on. */
export const cityStyle: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    island: { type: 'geojson', data: island },
    glow: { type: 'geojson', data: glow as unknown as Feature },
    elsewhere: { type: 'geojson', data: elsewhere },
  },
  light: { anchor: 'viewport', color: '#cfd8ff', intensity: 0.28, position: [1.2, 210, 40] },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#0c101b' } },
    { id: 'parks', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#0c2420', 'fill-antialias': false } },
    { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood']]], paint: { 'fill-color': '#0d2721', 'fill-opacity': 0.9, 'fill-antialias': false } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#06171f' } },
    { id: 'road-small', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 11.5, filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary']]], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#1a2236', 'line-width': byZoom(11.5, 0.3, 14, 1.2, 17, 7) } },
    { id: 'road-main', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'trunk']]], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#26304a', 'line-width': byZoom(10, 0.4, 14, 2, 17, 11) } },
    { id: 'road-highway', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'motorway'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#2a3552', 'line-width': byZoom(10, 0.7, 14, 2.4, 17, 11) } },
    { id: 'elsewhere', type: 'fill', source: 'elsewhere', paint: { 'fill-color': '#05080e', 'fill-opacity': 0.82, 'fill-antialias': false } },
    // The lit shoreline: one wide soft line, one crisp one.
    { id: 'shore-glow', type: 'line', source: 'glow', layout: { 'line-join': 'round' }, paint: { 'line-color': '#3f7fa8', 'line-width': byZoom(10, 18, 15, 60), 'line-blur': byZoom(10, 18, 15, 60), 'line-opacity': 0.5 } },
    { id: 'shore', type: 'line', source: 'island', layout: { 'line-join': 'round' }, paint: { 'line-color': '#7fb4d6', 'line-width': byZoom(10, 0.4, 15, 1.4), 'line-opacity': 0.4 } },
    {
      id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#121828', 60, '#1a2238', 200, '#28345a'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.4, ['coalesce', ['get', 'render_height'], 8]],
        'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.4, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.2, 0.72],
      },
    },
    { id: 'street-names', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14.2, filter: ['!=', ['get', 'class'], 'ferry'], layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'symbol-spacing': 320 }, paint: { 'text-color': '#66718f', 'text-halo-color': '#0a0e18', 'text-halo-width': 1.4 } },
    {
      id: 'hoods', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 11.2, maxzoom: 15.5,
      filter: ['all', ['!=', ['get', 'name'], 'Manhattan'], ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter']]], ['within', island as never]],
      layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10.5, 15, 14], 'text-max-width': 7, 'text-padding': 8 },
      paint: { 'text-color': '#8792b3', 'text-halo-color': 'rgba(8,11,19,0.85)', 'text-halo-width': 1.5 },
    },
  ],
};
