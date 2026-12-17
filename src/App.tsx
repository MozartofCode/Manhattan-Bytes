import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { List, LoaderCircle, LocateFixed, Maximize, Minus, PanelLeftClose, Plus, SlidersHorizontal } from 'lucide-react';
import curated from '../data/curated.json';
import learned from '../data/learned.json';
import { createSearch, parse, without, type Facet } from './lib/search.ts';
import type { CuisineGroup, CuratedFile, Place } from './lib/types.ts';
import { useReducedMotion, useViewport } from './lib/useViewport.ts';
import { MapView, type MapHandle } from './components/MapView.tsx';
import { CuisineLamps, SearchInput, Shortcuts, Tokens } from './components/Controls.tsx';
import { PAGE, ResultsRail, countText } from './components/ResultsRail.tsx';
import { CityClock, ClockButton } from './components/CityClock.tsx';
import { nycNow, openStatus, type Moment } from './lib/hours.ts';
import { skyAt, sunTimes } from './lib/sky.ts';
import { CrowdKey } from './components/CrowdKey.tsx';
import { ESTIMATES, Fine } from './components/Fine.tsx';
import { HOME_TITLE, idFromPath, pathFor } from './lib/links.ts';
import { nearby, whereAmI, type Spot } from './lib/near.ts';
import { ANYWHERE, arc, areasOf, dinnerTime, isSoon, nightHash, planNight, readNight, schedule, swap, type Stop, type Wish } from './lib/night.ts';
import { nightText, send } from './lib/share.ts';
import { Night } from './components/Night.tsx';
import { useFresh } from './lib/fresh.ts';
import { rank } from './lib/ranking.ts';
import { occasionAt, trayFor } from './lib/picks.ts';
import { Picks } from './components/Picks.tsx';
import { teach, type Lessons } from './lib/crowd.ts';
import { record } from './lib/shared.ts';
import { useHeard } from './lib/useHeard.ts';
import { askedAbout, load, question, trip, type Mine } from './lib/reports.ts';
import { HowWasIt } from './components/HowWasIt.tsx';
import { PlaceCard } from './components/PlaceCard.tsx';
import { BottomSheet, EMPTY, HANDLE, snapHeight, type Snap } from './components/BottomSheet.tsx';

const bundled = curated as unknown as CuratedFile;
teach(learned as Lessons);
const linked = () => { const id = idFromPath(location.pathname); return bundled.places.some((p) => p.id === id) ? id : null; };

const invited = readNight(location.hash, bundled.places); // someone sent them an evening

export function App() {
  const data = useFresh(bundled);
  const search = useMemo(() => createSearch(data.places), [data]);
  const { vw, vh } = useViewport();
  const reducedMotion = useReducedMotion();
  const mobile = vw < 1000; // two side panels need about this much room
  const side = mobile && vh < 500 && vw >= 640 ? Math.max(310, Math.min(400, vw - 352)) : 0; // a phone on its side: the panel sits beside the map, this wide
  const [query, setQuery] = useState('');
  const [settled, setSettled] = useState('');
  const [group, setGroup] = useState<CuisineGroup | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(linked);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tray, setTray] = useState(false);
  const [listOpen, setListOpen] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const [snap, setSnap] = useState<Snap>(selectedId || invited ? 'half' : 'peek');
  const [live, setLive] = useState(nycNow);
  const [visit, setVisit] = useState<Moment | null>(invited?.wish.at ?? null);
  const [dial, setDial] = useState(false);
  const [here, setHere] = useState<Spot | null>(null); // in memory only, gone when the page closes
  const [locating, setLocating] = useState(false);
  const [wish, setWish] = useState<Wish>(() => invited?.wish ?? { mood: 'date', budget: 'mid', area: ANYWHERE, after: 'both', at: dinnerTime(nycNow()) });
  const [night, setNight] = useState<string[]>(invited?.ids ?? []); // the stops, in order
  const [noNight, setNoNight] = useState(false);
  const seen = useRef<string[]>([]); // what was already offered, so a swap never goes in circles
  const turn = useRef(0);
  const [trouble, setTrouble] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const map = useRef<MapHandle>(null);
  const railBox = useRef<HTMLDivElement>(null);
  const sheetBox = useRef<HTMLDivElement>(null);

  // Let typing settle before the map moves; clicks apply immediately.
  useEffect(() => { const t = setTimeout(() => setSettled(query), 220); return () => clearTimeout(t); }, [query]);
  const apply = useCallback((q: string) => { setQuery(q); setSettled(q); setSelectedId(null); setShown(PAGE); }, []);

  // New York time, unless the visitor dragged the clock somewhere else.
  useEffect(() => {
    const read = () => setLive((was) => { const is = nycNow(); return is.minute === was.minute && is.day === was.day ? was : is; });
    const t = setInterval(read, 10_000);
    document.addEventListener('visibilitychange', read);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', read); };
  }, []);
  const [heard, listen] = useHeard();
  const now = useMemo(() => ({ ...(visit ?? live) }), [visit, live, heard]); // news from others redraws everything that shows a crowd
  const sun = useMemo(() => sunTimes(), [live.day]);
  const sky = useMemo(() => skyAt(now.minute, sun), [now.minute, sun]);
  const openCount = useMemo(() => data.places.filter((p) => openStatus(p.openingHours, now)?.open).length, [data, now]);

  // The evening: when they'd be where. A search or Near me takes over the map and the list until it's cleared.
  const stops = useMemo<Stop[]>(() => { const p = night.flatMap((id) => data.places.find((x) => x.id === id) ?? []); return p.length > 1 ? schedule(p, wish.at) : []; }, [data, night, wish.at, heard]);
  const areas = useMemo(() => areasOf(data.places), [data]);
  const result = useMemo(() => {
    const found = search(settled, group, now);
    // Before any search, everything is there to look through.
    if (!found.active) { found.matches = data.places.filter((p) => p.status !== 'closed').sort((a, b) => rank(b, 1) - rank(a, 1)); found.note = `All ${countText(found.matches.length)}`; }
    // Browsing by filters puts what's open first; typed words keep the closest match on top.
    if (!found.parsed.rest.length) {
      const isOpen = (p: Place) => { const s = openStatus(p.openingHours, now); return s ? (s.open ? 2 : 0) : 1; };
      found.matches = [...found.matches].sort((a, b) => isOpen(b) - isOpen(a));
    }
    if (!here) return found;
    const near = nearby(found.matches, here, now, !found.active); // a search may be for exactly that place
    return { ...found, active: true, matches: near.matches, note: near.note ?? (found.active ? found.note : undefined) };
  }, [search, data, settled, group, now, here]);
  const planned = stops.length > 0 && !result.active;
  const path = useMemo(() => (planned ? arc(stops.map((s) => s.place)) : []), [planned, stops]);
  const when = useMemo(() => (planned ? new Map(stops.map((s) => [s.place.id, s.arrive])) : null), [planned, stops]);
  const onMap = useMemo(() => (planned ? stops.map((s) => s.place) : result.active ? result.matches : null), [planned, stops, result]);
  const picks = useMemo(() => (result.active || stops.length ? [] : trayFor(data.places, now)), [data, now, result.active, stops.length]);
  const parsed = useMemo(() => parse(query), [query]);
  useEffect(() => { setShown(PAGE); setHoveredId(null); railBox.current?.scrollTo({ top: 0 }); sheetBox.current?.scrollTo({ top: 0 }); }, [settled, group, here]);
  const selected = useMemo(() => data.places.find((p) => p.id === selectedId) ?? null, [data, selectedId]);

  // The address bar follows the open card, and Back and Forward walk through the cards seen.
  const landed = useRef(false);
  useEffect(() => {
    const to = pathFor(selectedId);
    if (location.pathname.replace(/(.)\/$/, '$1') !== to) history[landed.current ? 'pushState' : 'replaceState'](null, '', to + location.hash);
    landed.current = true;
    document.title = selected ? `${selected.name}, ${selected.neighborhood} | ${HOME_TITLE}` : HOME_TITLE;
  }, [selectedId, selected]);
  useEffect(() => {
    const back = () => { const id = linked(); setSelectedId(id); setHoveredId(null); if (id) { setTray(false); setSnap('half'); } };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  // So does the evening, after the #, which never reaches a server. Sending the link sends the plan.
  const hash = night.length ? nightHash(night, wish) : '';
  useEffect(() => { if (location.hash !== hash) history.replaceState(null, '', location.pathname + hash); }, [hash, selectedId]);

  // A phone's keyboard covers the list, so the panel rises above it and comes back down after.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const v = window.visualViewport;
    if (!mobile || !v) return;
    const on = () => setKeyboard(v.scale < 1.05 && window.innerHeight - v.height > 150);
    v.addEventListener('resize', on);
    return () => { v.removeEventListener('resize', on); setKeyboard(false); };
  }, [mobile]);
  useEffect(() => { if (keyboard) { setSnap('full'); return () => setSnap((s) => (s === 'full' ? 'half' : s)); } }, [keyboard]);

  // Back from a place they asked the way to: one question, once.
  const [ask, setAsk] = useState<{ place: Place; what: 'busy' | 'again' } | null>(null);
  useEffect(() => {
    const look = () => {
      if (document.hidden) return;
      const t = trip(); const what = question(t, Date.now()); const place = what && bundled.places.find((p) => p.id === t!.id);
      const done = place && (what === 'again' ? load(place.id).again : openStatus(place.openingHours)?.open === false);
      setAsk(place && !done ? { place, what } : null);
    };
    look(); document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  const reply = (answer?: Mine) => {
    if (!ask) return;
    askedAbout(ask.what); setAsk(null);
    if (answer) { const was = load(ask.place.id); record(ask.place.id, was, { ...was, ...answer }).done.then((k) => { if (k === 'shared') listen(); }); }
  };

  // Only offered where it can work: some browsers, and people who said no, block location.
  const [canLocate, setCanLocate] = useState(false);
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    if (!navigator.permissions) { setCanLocate(true); return; }
    let state: PermissionStatus | undefined; const read = () => setCanLocate(state?.state !== 'denied');
    navigator.permissions.query({ name: 'geolocation' }).then((x) => { state = x; read(); x.addEventListener('change', read); }, () => setCanLocate(true));
    return () => state?.removeEventListener('change', read);
  }, []);

  const near = async () => {
    setTrouble(null);
    if (here) { setHere(null); return; }
    setLocating(true);
    try {
      setHere(await whereAmI()); setSelectedId(null); setTray(false); setListOpen(true); setShown(PAGE);
      setSnap((s) => (s === 'peek' ? 'half' : s));
    } catch (e) { setTrouble((e as Error).message); } finally { setLocating(false); }
  };
  const lay = (w: Wish, again = false) => {
    if (!again) { seen.current = []; turn.current = 0; }
    const soon = isSoon(w.at, live);
    let found = planNight(data.places, w, ++turn.current, soon, seen.current);
    if (!found && seen.current.length) { seen.current = []; found = planNight(data.places, w, turn.current, soon); } // been through them all: start over
    seen.current.push(...(found ?? []).map((p) => p.id));
    setWish(w); setNight(found?.map((p) => p.id) ?? []); setNoNight(!found); setVisit(found ? w.at : null);
    apply(''); setGroup(null); setHere(null); setHoveredId(null); setTray(false); setListOpen(true); setSnap('half');
    railBox.current?.scrollTo({ top: 0 }); sheetBox.current?.scrollTo({ top: 0 });
  };
  const reword = (w: Wish) => { if (night.length || noNight) lay(w); else setWish(w); };
  const change = (i: number) => {
    const places = stops.map((s) => s.place); const soon = isSoon(wish.at, live);
    let next = swap(data.places, wish, places, i, seen.current, soon);
    if (!next) { seen.current = night; next = swap(data.places, wish, places, i, seen.current, soon); }
    if (!next) { setTrouble(`Nothing else fits there. Try another evening.`); return; }
    seen.current = [...seen.current, next.id]; setHoveredId(null); setSelectedId(null); setNight(night.map((id, k) => (k === i ? next.id : id)));
  };
  const endNight = () => { setNight([]); setNoNight(false); setVisit(null); setSelectedId(null); setHoveredId(null); setWish((w) => ({ ...w, at: dinnerTime(nycNow()) })); if (mobile) setSnap('peek'); };
  const sendNight = () => { const url = `${location.origin}/${hash}`; return send(nightText(stops, wish, url), url); };
  useEffect(() => { if (!trouble) return; const t = setTimeout(() => setTrouble(null), 7000); return () => clearTimeout(t); }, [trouble]);

  const open = useCallback((id: string | null) => {
    setSelectedId(id); setHoveredId(null);
    if (id) { setTray(false); setSnap('half'); }
  }, []);
  /** The clock goes along to the stop, so its card and the sky show the hour they'd be there. */
  const openStop = (id: string | null) => { const s = planned && stops.find((x) => x.place.id === id); if (s) setVisit(s.arrive); open(id); };
  const close = useCallback(() => { setSelectedId(null); if (!mobile) input.current?.focus({ preventScroll: true }); }, [mobile]);
  const clear = () => { apply(''); setGroup(null); setHere(null); setSnap(stops.length ? 'half' : 'peek'); if (!mobile) input.current?.focus(); };
  const toggle = (s: string) => {
    const f = parse(query).facets.find((x) => x.text === s.toLowerCase());
    const next = f ? without(query, f) : `${query.trim()} ${s.toLowerCase()}`.trim();
    apply(next);
    if (!f && group && !search(next, group, now).matches.length) setGroup(null); // the last tap wins, so buttons never lead to nothing
    if (!f) setSnap((v) => (v === 'peek' ? 'half' : v));
  };

  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range';
      if (e.key === '/' && !typing) { e.preventDefault(); input.current?.focus(); input.current?.select(); }
      if (e.key === 'Escape') {
        if (tray) setTray(false);
        else if (selectedId) close();
        else if (typing && query) apply('');
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [tray, selectedId, query, close, apply]);

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const list = result.matches.slice(0, shown);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!list.length) return;
      e.preventDefault();
      const i = list.findIndex((p) => p.id === hoveredId);
      const n = e.key === 'ArrowDown' ? (i + 1) % list.length : (i <= 0 ? list.length : i) - 1;
      setHoveredId(list[n].id);
    } else if (e.key === 'Enter') {
      if (hoveredId) open(hoveredId);
      else { setSettled(query); if (mobile) { input.current?.blur(); setSnap('half'); } }
    }
  };

  const empty = !selectedId && !planned && !result.matches.length && !keyboard;
  const [cardHeight, setCardHeight] = useState(0);
  const fit = selectedId ? (cardHeight ? cardHeight + HANDLE : undefined) : empty ? EMPTY : undefined;

  const beside = side ? { right: `calc(${side}px + env(safe-area-inset-right))`, left: 'env(safe-area-inset-left)' } : undefined; // clear of the panel, and of the phone's camera
  const insets = side ? { top: 92, right: side + 12, left: 12, bottom: 12 } : mobile
    ? { top: dial ? 150 : selectedId ? 48 : 104, right: 54, left: 10, bottom: snapHeight(snap === 'full' ? 'half' : snap, vh, fit) + 18 }
    : { top: 126, bottom: 88, left: listOpen ? 376 : 24, right: selectedId ? 412 : 24 };

  const changeGroup = (g: CuisineGroup | null) => { if (g && query && !search(query, g, now).matches.length) apply(''); setGroup(g); setSelectedId(null); if (g) setSnap((s) => (s === 'peek' ? 'half' : s)); };
  const nearLabel = here ? 'Stop showing what’s near me' : 'Near me: open and not packed';
  const nearIcon = locating ? <LoaderCircle aria-hidden size={18} className="animate-spin" /> : <LocateFixed aria-hidden size={18} />;
  const field = (className: string) => (
    <SearchInput
      className={className} query={query} clearable={Boolean(query) || group !== null || here !== null} inputRef={input}
      action={canLocate && <button type="button" className={`icon-btn mr-1.5 shrink-0 ${here ? '!bg-accent !text-white' : ''}`} aria-pressed={here !== null} aria-label={nearLabel} title={nearLabel} disabled={locating} onClick={near}>{nearIcon}</button>}
      hasResults={result.matches.length > 0} activeOption={hoveredId && result.matches.some((p) => p.id === hoveredId) ? `opt-${hoveredId}` : undefined}
      onQuery={(q) => { setQuery(q); setSelectedId(null); setTray(false); }} onClear={clear} onKeyDown={onInputKey}
      onFocus={() => { if (mobile) setSnap((s) => (s === 'peek' ? 'half' : s)); }}
    />
  );
  const timepiece = (className: string, slim = false) => <CityClock slim={slim} now={now} live={live} away={Boolean(visit)} sun={sun} openCount={openCount} onChange={setVisit} className={className} />;
  const tokens = (className: string) => <Tokens away={Boolean(visit)} parsed={parsed} onRemove={(f: Facet) => apply(without(query, f))} className={className} />;
  const hide = !mobile && <button type="button" className="icon-btn -mr-2 shrink-0" onClick={() => setListOpen(false)} aria-label="Hide the list" title="Hide the list"><PanelLeftClose size={17} /></button>;
  const rail = !planned && !noNight && result.matches.length > 0 && (
    <ResultsRail here={here} now={now} result={result} shown={shown} hoveredId={hoveredId} selectedId={selectedId} onHover={setHoveredId} onSelect={open} onMore={() => setShown((n) => n + PAGE)} />
  );
  const ideas = picks.length > 0 && <Picks picks={picks} now={now} away={Boolean(visit)} mobile={mobile} hoveredId={hoveredId} selectedId={selectedId} still={reducedMotion} onHover={setHoveredId} onSelect={open} />;
  const evening = <Night wish={wish} today={live.day} areas={areas} stops={stops} none={noNight} away={result.active} mobile={mobile} action={hide} hoveredId={hoveredId} onWish={reword} onPlan={() => lay(wish)} onAgain={() => lay(wish, true)} onSwap={change} onOpen={openStop} onHover={setHoveredId} onSend={sendNight} onEnd={endNight} onBack={() => { apply(''); setGroup(null); setHere(null); }} />;
  const options = occasionAt(now).options;
  const shortcuts = (className = '') => <Shortcuts options={options} parsed={parsed} onToggle={toggle} className={className} />;
  const tuned = options.some((x) => parsed.facets.some((f) => f.text === x.words));
  const card = selected && <PlaceCard key={ask ? 'asking' : 'card'} heard={heard} onAnswered={listen} here={here} others={data.places} onOpen={open} now={now} live={live} away={Boolean(visit)} place={selected} mobile={mobile} onFit={mobile ? setCardHeight : undefined} onClose={mobile ? () => setSelectedId(null) : close} />;
  const enter = reducedMotion ? { initial: false as const, animate: {}, exit: { opacity: 0 } } : {
    initial: { opacity: 0, y: 18, filter: 'blur(10px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, exit: { opacity: 0, y: 10, filter: 'blur(6px)', transition: { duration: 0.14 } },
  };
  const spring = { type: 'spring', stiffness: 340, damping: 34 } as const;

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <p role="status" className="sr-only">{planned || result.matches.length ? '' : 'Nothing found'}</p>
      <MapView ref={map} places={data.places} matches={onMap} picks={picks} here={here} path={path} when={when} searchKey={`${planned ? night.join() : ''}|${settled}|${group}|${here ? `${here.lat},${here.lng}` : ''}`} now={now} sky={sky} selected={selected} hoveredId={hoveredId} insets={insets} frameKey={mobile ? `${dial}${side}` : `${listOpen}`} reducedMotion={reducedMotion} onSelect={(id) => { setTray(false); if (id || selectedId) openStop(id); }} onHover={setHoveredId} />

      {mobile ? (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-ink from-60% to-transparent px-4 pt-3 pb-16" style={beside}>
            <h1 className="font-display text-[21px] max-[350px]:text-[18px]">Manhattan Bytes</h1>
            <CrowdKey className="absolute top-12 left-4 !gap-3 max-[350px]:!gap-2 !text-[12px]"><a href={ESTIMATES} className="fine pointer-events-auto relative z-10 underline decoration-white/30 underline-offset-2">estimates</a></CrowdKey>
            <Fine crowds={false} className="absolute inset-x-4 top-[72px]" />
            <ClockButton now={now} away={Boolean(visit)} sun={sun} openCount={openCount} open={dial} onClick={() => setDial((d) => !d)} />
          </header>
          {dial && <div className="pointer-events-none absolute inset-y-0 left-0 z-30 *:pointer-events-auto" style={beside}>{timepiece('!absolute inset-x-3 top-[76px]', true)}</div>}
          <BottomSheet side={side} snap={snap} vh={vh} fit={fit} reducedMotion={reducedMotion} onSnap={setSnap}>
            {card ? <div className="min-h-0 flex-1">{card}</div> : (
              <div ref={sheetBox} className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]">
                <div className="flex flex-col gap-4 px-5 pt-1 pb-1">
                  {!result.active && evening}
                  {field('h-14')}
                  {result.active && evening}
                  {tokens('-mt-1')}
                  {ideas}
                  {shortcuts()}
                  <CuisineLamps group={group} onGroup={changeGroup} />
                </div>
                {rail}
              </div>
            )}
          </BottomSheet>
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-x-5 top-5 bottom-7 z-10 flex flex-col gap-3">
            <header className="glass pointer-events-auto mx-auto w-full max-w-[1180px] shrink-0 rounded-[22px]">
              <div className="flex items-center gap-4 py-2 pr-3 pl-5 xl:gap-6">
                <h1 className="shrink-0 font-display text-[21px] leading-none tracking-[-0.01em] xl:text-[24px]">Manhattan Bytes</h1>
                {field('h-12 min-w-0 flex-1')}
                <CuisineLamps group={group} onGroup={changeGroup} className="w-[376px] shrink-0" />
                <button type="button" className="chip relative !h-11 !px-4 xl:-ml-3" aria-expanded={tray} aria-controls="tray" aria-pressed={tray} onClick={() => setTray((t) => !t)}>
                  <SlidersHorizontal aria-hidden size={16} />Mood
                  {tuned && !tray && <span className="absolute -top-0.5 right-1 size-2.5 rounded-full bg-accent-soft shadow-[0_0_10px_var(--accent)]"><span className="sr-only">, filters on</span></span>}
                </button>
              </div>
              <AnimatePresence initial={false}>
                {tray && (
                  <motion.div id="tray" className="overflow-hidden" initial={reducedMotion ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 40 }}>
                    <div className="flex items-center gap-6 border-t border-line px-5 py-3.5">
                      {shortcuts('mx-auto w-full max-w-[560px]')}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </header>

            <div className="flex min-h-0 flex-1 items-start justify-between">
              <AnimatePresence mode="popLayout" initial={false}>
                {listOpen && (
                  <motion.div key="rail" ref={railBox} {...enter} transition={spring} className="glass scroll-quiet pointer-events-auto max-h-[calc(100%-84px)] w-[352px] overflow-y-auto overscroll-contain rounded-[20px]">
                    {evening}{tokens('px-5 pt-1 pb-2')}{ideas}{rail}
                  </motion.div>
                )}
                {!listOpen && (
                  <motion.button key="show" type="button" {...enter} transition={spring} onClick={() => setListOpen(true)} className="glass pointer-events-auto flex h-11 items-center gap-2.5 rounded-full px-4 text-[14px] hover:border-white/20">
                    <List aria-hidden size={17} />{planned ? 'Show your night' : `Show ${countText(result.matches.length)}`}
                  </motion.button>
                )}
              </AnimatePresence>
              <div className="ml-auto flex h-full w-[380px] flex-col">
                <AnimatePresence mode="popLayout">
                  {selected && <motion.div key={selected.id} {...enter} transition={spring} className="glass pointer-events-auto flex max-h-full min-h-0 flex-col overflow-hidden rounded-[20px] [&>article]:h-auto [&>article]:min-h-0">{card}</motion.div>}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <Fine className="absolute right-4 bottom-[3px] z-10 rounded-md bg-ink/65 px-1.5 py-0.5" />
          <div className={`absolute bottom-7 z-10 flex items-center gap-3 ${selected ? 'right-[416px]' : 'right-5'}`}>
            {!selected && <CrowdKey className="glass h-11 rounded-full px-4" />}
            <div className="glass flex h-11 items-center rounded-full px-1">
              <button type="button" className="icon-btn" aria-label="Zoom out" onClick={() => map.current?.zoom(-0.8)}><Minus size={17} /></button>
              <button type="button" className="icon-btn" aria-label="Zoom in" onClick={() => map.current?.zoom(0.8)}><Plus size={17} /></button>
              <button type="button" className="icon-btn" aria-label="Show the whole island" title="Show the whole island" onClick={() => { setSelectedId(null); map.current?.home(); }}><Maximize size={16} /></button>
            </div>
          </div>
          {timepiece('absolute bottom-7 left-5 z-10 w-[min(600px,calc(100vw-582px))]')}
        </>
      )}
      {ask && !trouble && (
        <div className="absolute top-[104px] left-1/2 z-20 w-max -translate-x-1/2 min-[1000px]:top-[120px]">
          <HowWasIt name={ask.place.name} ask={ask.what} onSkip={() => reply()} onBusy={(level) => reply({ busy: { level, at: Date.now() } })} onAgain={(yes) => reply({ again: { yes, at: Date.now() } })} />
        </div>
      )}
      {trouble && <p role="alert" className="glass absolute top-28 left-1/2 z-20 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-2xl px-5 py-3 text-[14.5px] text-text">{trouble}</p>}
    </main>
  );
}
