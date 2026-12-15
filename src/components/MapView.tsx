import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { LngLat, LngLatBounds, Map as GLMap, setWorkerUrl, type ExpressionSpecification, type GeoJSONSource, type MapMouseEvent } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import baselineUrl from '../../data/baseline.json?url';
import { cityStyle, paintBuildings, paintSky } from '../lib/mapStyle.ts';
import { openStatus, type Moment } from '../lib/hours.ts';
import type { Sky } from '../lib/sky.ts';
import { BEARING, FRAME, leash, type Rest } from '../lib/leash.ts';
import { CLOSED_COLOR, LEVELS, crowdAt } from '../lib/crowd.ts';
import { screenHeight, towerLayer } from '../lib/towers.ts';
import { metresBetween, type Spot } from '../lib/near.ts';
import type { Pick } from '../lib/picks.ts';
import type { Place } from '../lib/types.ts';

setWorkerUrl(workerUrl);

const PITCH = 42;
const HOME_PITCH = 42; // enough to see the buildings stand up
const LABELLED = 8;
/** From far away most places are a small light, so the island stays readable. Up close they are all full size. */
const SMALL = 0.4;

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface MapHandle { home(): void; zoom(by: number): void }
interface Props {
  places: Place[];
  /** Matches in rank order, or null when nothing is being searched. */
  matches: Place[] | null;
  /** Suggestions to name on the map while nothing is being searched. */
  picks: Pick[];
  /** Changes when the visitor searches for something else, not when time alone alters the matches. */
  searchKey: string;
  now: Moment;
  /** Where the visitor is, if they shared it. */
  here: Spot | null;
  /** Everyone's way to the place they might meet at. */
  routes: { label: string; path: [number, number][] }[];
  sky: Sky;
  selected: Place | null;
  hoveredId: string | null;
  insets: Insets;
  /** Changes when a panel opens or closes over the map, so the view re-centers. */
  frameKey: string;
  reducedMotion: boolean;
  onSelect(id: string | null): void;
  onHover(id: string | null): void;
}

interface Light { match: boolean; fill: number; full: number; color: [number, number, number]; tint: [number, number, number]; lit: number; target: number; wait: number; pulse: number; lift: number; phase: number; main: boolean; grown: number; size: number; told: number }
type Expr = ExpressionSpecification;
const state = (key: string, fallback = 0): Expr => ['coalesce', ['feature-state', key], fallback] as unknown as Expr;
/** Pin radius: grows with zoom and score; `k` scales a layer relative to the core. */
const radius = (k: number, extra?: Expr): Expr => {
  const size = (base: number) => {
    const r = ['*', base * k, state('size', 1), ['+', 1, ['*', 0.3, state('lift')]]];
    return extra ? ['*', r, extra] : r;
  };
  return ['interpolate', ['linear'], ['zoom'], 10, size(3.1), 12, size(4.4), 15, size(8.5), 17, size(11)] as unknown as Expr;
};

/** A line that has been drawn this far from its start, fading in along the way. */
const drawn = (t: number, color: string): Expr => ['interpolate', ['linear'], ['line-progress'], 0, `rgba(${color},${t ? 0.35 : 0})`, Math.max(0.001, t * 0.98), `rgba(${color},${t ? 1 : 0})`, Math.max(0.002, t), `rgba(${color},${t >= 1 ? 1 : 0})`, ...(t < 1 ? [1, `rgba(${color},0)`] : [])] as unknown as Expr;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const LEVEL_COLOR = ['step', state('fill'), LEVELS[0].color, LEVELS[1].from, LEVELS[1].color, LEVELS[2].from, LEVELS[2].color] as unknown as Expr;

export const MapView = forwardRef<MapHandle, Props>(function MapView(props, ref) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GLMap | null>(null);
  const live = useRef(props); live.current = props;
  const lights = useRef(new Map<string, Light>());
  const idle = useRef(true);
  const wake = useRef<() => void>(() => {});
  const rest = useRef<Rest | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);

  /**
   * The resting camera: the island as large as the free space allows. fitBounds
   * ignores tilt, so this measures the projected shoreline and converges on it.
   */
  const homeCamera = (map: GLMap) => {
    const { insets } = live.current;
    const was = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
    const { clientWidth: w, clientHeight: h } = map.getContainer();
    if (!w || !h) return null; // hidden pane: nothing to measure yet
    rest.current = null;
    let cam = { center: new LngLat(-73.972, 40.775), zoom: 11, bearing: BEARING, pitch: HOME_PITCH };
    for (let i = 0; i < 14; i++) {
      map.jumpTo(cam);
      const pts = FRAME.map((c) => map.project(c));
      const xs = pts.map((p) => p.x); const ys = pts.map((p) => p.y);
      const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const fit = Math.min(Math.max(120, w - insets.left - insets.right) / (r - l), Math.max(120, h - insets.top - insets.bottom) / (b - t));
      const dx = (l + r) / 2 - (insets.left + w - insets.right) / 2;
      const dy = (t + b) / 2 - (insets.top + h - insets.bottom) / 2;
      cam = { ...cam, center: map.unproject([w / 2 + dx, h / 2 + dy]), zoom: cam.zoom + Math.log2(fit) * 0.8 };
    }
    map.jumpTo(was);
    rest.current = { zoom: cam.zoom - 0.04, lng: cam.center.lng, lat: cam.center.lat };
    return cam;
  };
  const home = (animate = true) => {
    const map = mapRef.current; if (!map) return;
    const to = homeCamera(map); if (!to) return;
    if (animate && !live.current.reducedMotion) map.easeTo({ ...to, duration: 1100 }); else map.jumpTo(to);
  };
  const frameMatches = () => {
    if (mapRef.current) homeCamera(mapRef.current); // the free area may have changed, so the limits do too
    const { insets, matches, reducedMotion } = live.current;
    const b = new LngLatBounds();
    for (const p of matches!.slice(0, LABELLED)) b.extend([p.lng, p.lat]);
    const { here } = live.current;
    if (here && metresBetween(matches![0], here) < 3000) b.extend([here.lng, here.lat]);
    // Where people set out from belongs in the picture too, as far as the island's edge allows.
    for (const { path: [[lng, lat]] } of live.current.routes) b.extend([Math.min(-73.925, Math.max(-74.02, lng)), Math.min(40.85, Math.max(40.695, lat))]);
    const pad = window.innerWidth < 1000 ? 36 : 80;
    mapRef.current?.fitBounds(b, { padding: { top: insets.top + pad, right: insets.right + pad, bottom: insets.bottom + pad, left: insets.left + pad }, bearing: BEARING, pitch: PITCH, maxZoom: 14.4, duration: reducedMotion ? 0 : 900 });
  };
  /** Flies to the open place, centred in whatever the panels leave free. */
  const flying = useRef(false);
  const visit = (instant = false) => {
    const map = mapRef.current; const { selected, insets, reducedMotion } = live.current;
    if (!map || !selected) return;
    map.flyTo({ center: [selected.lng, selected.lat], zoom: Math.max(map.getZoom(), 15.2), bearing: BEARING, pitch: 52, offset: [(insets.left - insets.right) / 2, (insets.top - insets.bottom) / 2], duration: instant || reducedMotion ? 0 : 1300, curve: 1.3, essential: !reducedMotion });
    flying.current = map.isMoving();
  };
  useImperativeHandle(ref, () => ({
    home: () => home(),
    zoom: (by) => mapRef.current?.easeTo({ zoom: mapRef.current.getZoom() + by, duration: live.current.reducedMotion ? 0 : 250 }),
  }));

  // Map setup, once.
  useEffect(() => {
    let map: GLMap;
    try {
      map = new GLMap({
        container: box.current!, style: cityStyle, center: [-73.977, 40.762], zoom: 11.3, bearing: BEARING, pitch: HOME_PITCH,
        minZoom: 9.5, maxZoom: 18, maxPitch: 65, attributionControl: false, canvasContextAttributes: { antialias: true }, trackResize: false, fadeDuration: 180,
        transformConstrain: leash(() => rest.current),
      });
    } catch { setFailed(true); return; }
    mapRef.current = map;
    if (import.meta.env.DEV) { (window as unknown as { __map: GLMap }).__map = map; map.on('error', (e) => console.error('map:', e.error?.message ?? e)); }
    // The library throws if its box reaches zero size mid-move (a pane closing), so it only hears about real sizes.
    const size = new ResizeObserver(([entry]) => { 
      if (!entry.contentRect.width || !entry.contentRect.height) return;
      const midair = flying.current; // resizing ends a flight short, so finish it
      map.resize();
      if (midair) visit(true);
    });
    size.observe(box.current!);
    home(false);
    map.on('resize', () => {  if (idle.current) home(false); else homeCamera(map); });
    map.on('moveend', () => { if (!map.isMoving()) flying.current = false; });
    const { places } = live.current;

    for (const p of places) lights.current.set(p.id, { match: true, fill: 0, full: 0, color: rgb(CLOSED_COLOR), tint: rgb(CLOSED_COLOR), lit: 0, target: 1, wait: 0, pulse: 0, lift: 0, phase: (p.lat * 9000 + p.lng * 5000) % 6.28, main: Boolean(p.researched), grown: 0, size: 1, told: NaN });

    map.once('style.load', () => {
      map.addSource('baseline', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('places', {
        type: 'geojson', promoteId: 'id',
        data: {
          type: 'FeatureCollection',
          features: places.map((p) => ({
            type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
            properties: { id: p.id, name: p.name, score: p.score },
          })),
        },
      });
      map.addSource('here', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('labels', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

      map.addLayer({ id: 'baseline', type: 'circle', source: 'baseline', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 13, 1.2, 16, 2.6], 'circle-color': '#b9c4ea', 'circle-opacity': 0.26, 'circle-opacity-transition': { duration: 400 } } });
      map.addSource('routes', { type: 'geojson', lineMetrics: true, data: { type: 'FeatureCollection', features: [] } });
      map.addSource('starts', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'routes-glow', type: 'line', source: 'routes', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-width': 13, 'line-blur': 11, 'line-opacity': 0.55, 'line-gradient': drawn(0, '124,92,255') } });
      map.addLayer({ id: 'routes', type: 'line', source: 'routes', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-width': 2.6, 'line-gradient': drawn(0, '226,219,255') } });
      map.addLayer({ id: 'halo', type: 'circle', source: 'places', paint: { 'circle-pitch-alignment': 'map', 'circle-radius': radius(3.4, ['+', 0.86, ['*', 0.14, state('breath', 0.5)]] as unknown as Expr), 'circle-color': LEVEL_COLOR, 'circle-blur': 1, 'circle-opacity': ['*', state('lit'), state('lit'), ['+', 0.16, ['*', 0.12, state('breath', 0.5)], ['*', 0.25, state('lift')]]] as unknown as Expr } });
      map.addLayer({ id: 'pulse', type: 'circle', source: 'places', paint: { 'circle-radius': radius(1, ['+', 1, ['*', 4.5, state('pulse')]] as unknown as Expr), 'circle-opacity': 0, 'circle-stroke-color': LEVEL_COLOR, 'circle-stroke-width': 1.6, 'circle-stroke-opacity': ['case', ['>', state('pulse'), 0], ['*', 0.9, ['-', 1, state('pulse')]], 0] as unknown as Expr } });
      map.addLayer(towerLayer(places, (id) => lights.current.get(id)));
      map.addLayer({ id: 'chosen', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], ''], paint: { 'circle-pitch-alignment': 'map', 'circle-radius': radius(3), 'circle-opacity': 0, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.8 } });
      map.addLayer({ id: 'names', type: 'symbol', source: 'places', minzoom: 13.6, layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12.5, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.1, 'text-justify': 'auto', 'symbol-sort-key': ['-', 1, ['get', 'score']], 'text-max-width': 12 }, paint: { 'text-color': '#dfe5fa', 'text-halo-color': 'rgba(6,9,16,0.92)', 'text-halo-width': 1.6, 'text-opacity': ['^', state('lit'), 0.4] as unknown as Expr } });
      map.addLayer({ id: 'labels', type: 'symbol', source: 'labels', layout: { 'text-field': ['format', ['get', 'rank'], { 'text-color': ['get', 'color'] }, ['get', 'gap'], {}, ['get', 'name'], {}], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-variable-anchor': ['left', 'right', 'bottom', 'top'], 'text-radial-offset': 1.15, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'order'], 'text-max-width': 14 }, paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(6,9,16,0.95)', 'text-halo-width': 1.8 } });
      map.addLayer({ id: 'starts', type: 'circle', source: 'starts', paint: { 'circle-radius': 5.5, 'circle-color': '#7c5cff', 'circle-stroke-color': '#d9d0ff', 'circle-stroke-width': 2 } });
      map.addLayer({ id: 'start-names', type: 'symbol', source: 'starts', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.9 }, paint: { 'text-color': '#d9d0ff', 'text-halo-color': 'rgba(8,11,19,0.9)', 'text-halo-width': 1.6 } });
      map.addLayer({ id: 'here-glow', type: 'circle', source: 'here', paint: { 'circle-radius': 22, 'circle-color': '#7c5cff', 'circle-opacity': 0.28 } });
      map.addLayer({ id: 'here', type: 'circle', source: 'here', paint: { 'circle-radius': 7, 'circle-color': '#8f74ff', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5 } });
      paintSky(map, live.current.sky); paintBuildings(map, live.current.sky);
      setReady(true);
    });

    // The wider city loads after the picks are on screen.
    map.once('idle', async () => {
      try {
        const raw = await (await fetch(baselineUrl)).json() as { places: { osmId: string; name: string; lat: number; lng: number }[] };
        const curated = new Set(places.map((p) => p.osmId));
        (map.getSource('baseline') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: raw.places.filter((p) => !curated.has(p.osmId)).map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { name: p.name } })) });
      } catch { /* ambience only; the app works without it */ }
    });

    // A tower is tall and thin, so measure to its whole height and let the front one win a near tie.
    const pinAt = (e: MapMouseEvent, reach: number) => {
      if (!map.getLayer('labels')) return null;
      const named = map.queryRenderedFeatures([[e.point.x - 3, e.point.y - 3], [e.point.x + 3, e.point.y + 3]], { layers: ['labels', 'names'] })[0]?.properties.id as string | undefined;
      let best: { id: string; d: number } | null = null;
      for (const p of live.current.places) {
        if (lights.current.get(p.id)?.match === false) continue;
        if (p.id === named) return p.id;
        const s = map.project([p.lng, p.lat]);
        const up = Math.max(0, Math.min(screenHeight(map, p.id, lights.current.get(p.id)?.size), s.y - e.point.y));
        const d = Math.hypot(s.x - e.point.x, s.y - up - e.point.y);
        if (d <= reach && (!best || d - s.y * 0.02 < best.d)) best = { id: p.id, d: d - s.y * 0.02 };
      }
      return best?.id ?? null;
    };
    const coarse = matchMedia('(pointer: coarse)').matches;
    map.on('click', (e) => live.current.onSelect(pinAt(e, coarse ? 20 : 11)));
    map.on('mousemove', (e) => {
      if (map.isMoving() && !idle.current) return;
      const id = pinAt(e, 9);
      map.getCanvas().style.cursor = id ? 'pointer' : '';
      if (id !== live.current.hoveredId) live.current.onHover(id);
      const dot = !id && map.getLayer('baseline') ? map.queryRenderedFeatures([[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]], { layers: ['baseline'] })[0] : null;
      const pin = id ? live.current.places.find((p) => p.id === id)! : null;
      const text = pin ? `${pin.name}, ${crowdAt(pin, live.current.now)?.name ?? openStatus(pin.openingHours, live.current.now)?.text.toLowerCase() ?? 'no hours yet'}` : (dot?.properties.name as string | undefined);
      setTip(text ? { x: e.point.x, y: e.point.y, text } : null);
    });
    map.on('mouseout', () => { setTip(null); if (live.current.hoveredId) live.current.onHover(null); });
    const settle = () => { idle.current = false; };
    for (const ev of ['mousedown', 'wheel', 'touchstart'] as const) map.on(ev, settle);
    map.getCanvas().addEventListener('keydown', settle);

    // One loop drives pin light, pulses, breathing and the idle drift.
    let frame = 0; let last = 0; let began = 0;
    const tick = (now: number) => {
      frame = 0;
      const { reducedMotion, hoveredId, selected } = live.current;
      if (!map.getSource('places') || document.hidden) return;
      if (!began) began = now;
      const dt = Math.min(64, now - last || 16); last = now;
      const near = Math.min(1, Math.max(0, (map.getZoom() - 12.4) / 2.2)); const searching = live.current.matches !== null && live.current.matches.length <= 150;
      for (const [id, l] of lights.current) {
        l.wait = Math.max(0, l.wait - dt);
        if (!l.wait) {
          l.lit += (l.target - l.lit) * (reducedMotion ? 1 : 1 - Math.exp(-dt / 130));
          if (l.pulse > 0) l.pulse = l.pulse + dt / 900 >= 1 ? 0 : l.pulse + dt / 900;
        }
        const ease = reducedMotion ? 1 : 1 - Math.exp(-dt / 260);
        if (!l.wait) l.fill += (l.full - l.fill) * ease;
        for (let k = 0; k < 3; k++) l.color[k] += (l.tint[k] - l.color[k]) * ease;
        const lift = hoveredId === id || selected?.id === id ? 1 : 0;
        l.lift += (lift - l.lift) * (reducedMotion ? 1 : 1 - Math.exp(-dt / 70));
        const big = l.main || lift || (searching && l.match) ? 1 : 0;
        l.grown += (big - l.grown) * (reducedMotion ? 1 : 1 - Math.exp(-dt / 160));
        l.size = SMALL + (1 - SMALL) * Math.max(l.grown, near);
        const pulse = l.wait || reducedMotion ? 0 : l.pulse;
        // A thousand lights: only the main ones breathe, and the rest are redrawn when something about them changes.
        const told = l.lit + l.lift * 3 + l.size * 7 + l.full * 11 + pulse * 17;
        if (!l.main && Math.abs(told - l.told) < 0.004) continue;
        l.told = told;
        map.setFeatureState({ source: 'places', id }, { lit: l.lit, fill: l.full, lift: l.lift, size: l.size, pulse, breath: reducedMotion || !l.main ? 0.5 : 0.5 + 0.5 * Math.sin(now / 1100 + l.phase) });
      }
      if (reducedMotion) return; // state is final after one pass
      if (idle.current && !map.isMoving()) map.setBearing(BEARING + 3 * Math.sin((now - began) / 14000));
      frame = requestAnimationFrame(tick);
    };
    wake.current = () => { if (!frame) frame = requestAnimationFrame(tick); };
    const visible = () => { if (!document.hidden) wake.current(); };
    document.addEventListener('visibilitychange', visible);

    return () => { size.disconnect(); cancelAnimationFrame(frame); frame = -1; document.removeEventListener('visibilitychange', visible); map.remove(); mapRef.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { matches, selected, hoveredId, reducedMotion, now, sky } = props;

  /** Open places burn, closed ones smoulder, and anything outside the search goes out. */
  const aim = () => {
    const found = live.current.matches && new Set(live.current.matches.map((p) => p.id));
    for (const p of live.current.places) {
      const l = lights.current.get(p.id); if (!l) continue;
      l.match = !found || found.has(p.id);
      const crowd = crowdAt(p, live.current.now); const open = crowd !== null;
      l.full = crowd?.level ?? 0; l.tint = rgb(crowd?.color ?? CLOSED_COLOR);
      l.target = !l.match ? 0 : open ? 1 : found ? 0.3 : 0.07;
    }
    wake.current();
  };
  const matchKey = matches?.map((p) => p.id).join() ?? null;

  // First light: pins come on from the Battery up to Washington Heights.
  useEffect(() => {
    if (!ready) return;
    aim();
    const south = [...props.places].sort((a, b) => a.lat - b.lat);
    south.forEach((p, i) => { const l = lights.current.get(p.id)!; l.lit = 0; l.fill = 0; l.wait = reducedMotion ? 0 : 150 + (i / south.length) * 1100; });
    wake.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // New results: dim the rest, pulse the matches in rank order, frame the top ones.
  const firstRun = useRef(true);
  const lastSearch = useRef(props.searchKey);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map?.getSource('labels')) return; // the map can be rebuilt by a hot reload
    aim();
    const fresh = lastSearch.current !== props.searchKey; lastSearch.current = props.searchKey;
    if (!fresh && !firstRun.current) return; // only the hour changed: relight, but leave the camera alone
    const order = new Map((matches ?? []).map((p, i) => [p.id, i]));
    if (!(firstRun.current && !matches)) for (const [id, l] of lights.current) {
      const i = order.get(id);
      l.wait = matches && i !== undefined ? Math.min(i, 24) * 40 : 0;
      if (matches && i !== undefined && !reducedMotion) l.pulse = 0.001;
    }
    map.setPaintProperty('baseline', 'circle-opacity', matches ? 0.12 : 0.26);
    wake.current();
    if (matches) {
      idle.current = false;
      if (matches.length && !live.current.selected) {
        frameMatches();
      }
    } else if (!firstRun.current && !live.current.selected) home();
    firstRun.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, matchKey, props.searchKey]);

  // The hour, or news from people there: relight the pins and repaint the sky.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map?.getSource('labels')) return;
    aim();
    paintSky(map, sky);
    const settled = setTimeout(() => { if (mapRef.current === map) paintBuildings(map, sky); }, 220);
    return () => clearTimeout(settled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, now, sky]);

  // Re-center when the results list is hidden or shown.
  const lastFrame = useRef(props.frameKey);
  useEffect(() => {
    if (!ready || lastFrame.current === props.frameKey) return;
    lastFrame.current = props.frameKey;
    if (live.current.selected) return;
    if (live.current.matches?.length) frameMatches(); else if (idle.current || !live.current.matches) home();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, props.frameKey]);

  // Name labels for the top matches and the open place.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map?.getSource('labels')) return; // the map can be rebuilt by a hot reload
    const top = matches ? matches.slice(0, LABELLED) : props.picks.map((x) => x.place);
    const named = selected && !top.includes(selected) ? [...top, selected] : top;
    (map.getSource('labels') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: named.map((p) => {
        const i = top.indexOf(p);
        return { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { id: p.id, name: p.name, color: crowdAt(p, now)?.color ?? CLOSED_COLOR, rank: !matches || i < 0 ? '' : String(i + 1), gap: !matches || i < 0 ? '' : '  ', order: p === selected ? -1 : i } };
      }),
    });
    map.setFilter('names', ['!', ['in', ['get', 'id'], ['literal', named.map((p) => p.id)]]]);
    map.setFilter('chosen', ['==', ['get', 'id'], selected?.id ?? '']);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, matchKey, props.picks.map((x) => x.place.id).join(), selected, now]);

  // "You are here".
  const { here } = props;
  useEffect(() => {
    const source = ready ? (mapRef.current?.getSource('here') as GeoJSONSource | undefined) : undefined;
    source?.setData({ type: 'FeatureCollection', features: here ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [here.lng, here.lat] }, properties: {} }] : [] });
  }, [ready, here]);

  // Everyone's way there sets off at once and arrives together.
  const { routes } = props; const routeKey = routes.map((r) => r.path.join()).join('|');
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map?.getSource('routes')) return;
    (map.getSource('routes') as GeoJSONSource).setData({ type: 'FeatureCollection', features: routes.map((r) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.path }, properties: {} })) });
    (map.getSource('starts') as GeoJSONSource).setData({ type: 'FeatureCollection', features: routes.map((r) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: r.path[0] }, properties: { name: r.label } })) });
    if (!routes.length) return;
    let frame = 0; let began = 0;
    const draw = (t: number) => { map.setPaintProperty('routes-glow', 'line-gradient', drawn(t, '124,92,255')); map.setPaintProperty('routes', 'line-gradient', drawn(t, '226,219,255')); };
    const step = (now: number) => { began ||= now; const t = Math.min(1, (now - began) / 1100); draw(1 - (1 - t) ** 3); if (t < 1) frame = requestAnimationFrame(step); };
    if (live.current.reducedMotion) draw(1); else frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, routeKey]);

  useEffect(() => { wake.current(); }, [hoveredId, selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map?.getSource('labels') || !selected) return;
    idle.current = false;
    visit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selected?.id]);

  return (
    <div className="absolute inset-0">
      <div ref={box} className="h-full w-full" role="region" aria-label="Map of Manhattan restaurants. Use the search results to browse by keyboard." />
      {tip && (
        <div className="glass pointer-events-none absolute z-10 hidden max-w-56 truncate rounded-lg px-2.5 py-1 text-[13px] md:block" style={{ left: tip.x + 14, top: tip.y + 12 }}>{tip.text}</div>
      )}
      {failed && (
        <p className="absolute inset-0 grid place-items-center p-8 text-center text-dim">The map needs WebGL, which this browser has turned off. Search and results still work.</p>
      )}
    </div>
  );
});

