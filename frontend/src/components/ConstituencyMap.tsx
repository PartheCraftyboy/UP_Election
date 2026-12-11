/*
 * 403 Seats. The Election Commission's constituency polygons, coloured by the
 * real roll call in `data/mlas2026.ts`, joined on AC number.
 *
 * Why the old map drew one orange slab: d3-geo works on the sphere, where a
 * polygon's exterior ring must run clockwise. Every ring in
 * public/up-constituencies.geojson runs counter-clockwise, which d3 reads as
 * "the whole globe except this seat", so each seat painted the full viewport.
 * `rewind` below restores the spherical convention before anything projects.
 *
 * Motion, all of it derived rather than tuned by eye:
 *  - Zoom to a seat follows d3-zoom's van Wijk and Nuij (2003) path, the
 *    optimal pan-and-zoom curve through (centre, width) space. Its length S
 *    sets the duration, so a hop next door is quick and a cross-state flight
 *    takes longer at the same perceived speed.
 *  - The tooltip trails the pointer with the same frame-rate independent
 *    damped follow the landing page uses: x += (target - x) * (1 - (1 - D)^(dt / 16.667)).
 *  - Seats rise in a radial wave out from Lucknow; colour-mode changes sweep
 *    west to east along each seat's projected longitude.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import 'd3-transition';
import { easeCubicInOut } from 'd3-ease';
import { interpolateZoom } from 'd3-interpolate';
import { zoom as d3Zoom, zoomIdentity, ZoomBehavior, ZoomTransform } from 'd3-zoom';
import { ArrowUpRight, Maximize2, Minus, Plus, Search, X } from 'lucide-react';
import { PARTY_COLORS } from '../data/upConstituencies';
import { MLAS_2026, MlaRow, isVacant, HINDI_BY_NAME } from '../data/mlas2026';
import { Constituency, PoliticalParty } from '../types';
import { modelForRollAc, rollAcForModel } from '../data/seatJoin';

interface ConstituencyMapProps {
  allConstituencies: Constituency[];
  selectedConstituency: Constituency | null;
  onSelectConstituency: (c: Constituency) => void;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

const W = 1000;
const H = 820;
const PAD = 28;
const MAX_K = 14;
/** Same constant family as the landing page's DAMPING, a touch snappier. */
const TIP_DAMPING = 0.24;
const MAJORITY = 202;
const TOTAL = 403;

type Ring = number[][];

/** Planar shoelace in lon/lat: positive means clockwise with y pointing north. */
const ringWinding = (r: Ring) => {
  let s = 0;
  for (let i = 0; i < r.length - 1; i++) s += (r[i + 1][0] - r[i][0]) * (r[i + 1][1] + r[i][1]);
  return s;
};

/** d3-geo wants exteriors clockwise and holes counter-clockwise. */
const rewindPolygon = (poly: Ring[]): Ring[] =>
  poly.map((ring, i) => {
    const cw = ringWinding(ring) > 0;
    const wantCw = i === 0;
    return cw === wantCw ? ring : [...ring].reverse();
  });

const rewind = (fc: any) => ({
  ...fc,
  features: fc.features.map((f: any) => {
    const g = f.geometry;
    const coordinates =
      g.type === 'Polygon'
        ? rewindPolygon(g.coordinates)
        : g.type === 'MultiPolygon'
          ? g.coordinates.map(rewindPolygon)
          : g.coordinates;
    return { ...f, geometry: { ...g, coordinates } };
  })
});

interface Seat {
  ac: number;
  row: MlaRow | undefined;
  d: string;
  cx: number;
  cy: number;
  bounds: [[number, number], [number, number]];
  /** Entrance delay, radial from Lucknow. */
  rise: number;
  /** Mode-change delay, west to east. */
  sweep: number;
}

/* ------------------------------------------------------------------ */
/* Colour: flag for fills, ink for text, ticker always in words        */
/* ------------------------------------------------------------------ */

const ROLL_TO_PARTY: Record<string, PoliticalParty> = {
  BJP: 'BJP',
  SP: 'SP',
  INC: 'INC',
  RLD: 'RLD',
  'AD(S)': 'AD(S)',
  NISHAD: 'NISHAD',
  SBSP: 'SBSP',
  'JD(L)': 'Jansatta Dal',
  IND: 'IND'
};

const EXTRA_FLAG: Record<string, string> = { 'AD(K)': '#8B6CC1', Vacant: 'url(#vacant)', 'Since 2022': '#C7D1CF' };
const EXTRA_INK: Record<string, string> = { 'AD(K)': '#5B3F86', Vacant: '#536363', 'Since 2022': '#536363' };

const flagOf = (key: string) => EXTRA_FLAG[key] ?? PARTY_COLORS[ROLL_TO_PARTY[key] ?? 'OTH']?.flag ?? '#A4B3B2';
const inkOf = (key: string) => EXTRA_INK[key] ?? PARTY_COLORS[ROLL_TO_PARTY[key] ?? 'OTH']?.hex ?? '#536363';

const ALLIANCE_FLAG: Record<string, string> = {
  NDA: '#FF9933',
  'INDIA (SP+)': '#FF2222',
  PDM: '#8B6CC1',
  Others: '#BE185D',
  Vacant: 'url(#vacant)'
};
const ALLIANCE_INK: Record<string, string> = {
  NDA: '#A25100',
  'INDIA (SP+)': '#D20000',
  PDM: '#5B3F86',
  Others: '#BE185D',
  Vacant: '#536363'
};

type Mode = 'party' | 'alliance' | 'byelection';

const MODES: { key: Mode; label: string; note: string }[] = [
  { key: 'party', label: 'Party', note: 'Sitting member, 18th Vidhan Sabha' },
  { key: 'alliance', label: 'Alliance', note: 'Bloc the sitting member sits with' },
  { key: 'byelection', label: 'By-elections', note: 'Members seated after the March 2022 result' }
];

const categoryOf = (row: MlaRow | undefined, mode: Mode): string => {
  if (!row || isVacant(row)) return 'Vacant';
  if (mode === 'alliance') return row.alliance;
  if (mode === 'byelection') return row.joined === '2022-03-10' ? 'Since 2022' : row.party;
  return row.party;
};

const fillOf = (cat: string, mode: Mode) => (mode === 'alliance' ? ALLIANCE_FLAG[cat] ?? '#A4B3B2' : flagOf(cat));
const inkFor = (cat: string, mode: Mode) => (mode === 'alliance' ? ALLIANCE_INK[cat] ?? '#536363' : inkOf(cat));

/** Swatch for legends: a vacant seat shows its hatch, not a url() string. */
const Swatch = ({ cat, mode }: { cat: string; mode: Mode }) => {
  const fill = fillOf(cat, mode);
  return (
    <span
      aria-hidden
      className="inline-block w-2.5 h-2.5 rounded-[2px] shrink-0 border border-stone-300/70"
      style={
        fill.startsWith('url')
          ? { background: 'repeating-linear-gradient(45deg,#D8DEDC 0 2px,#68807F 2px 3px)' }
          : { background: fill }
      }
    />
  );
};

const fmtDate = (iso: string) =>
  iso ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : '';

const pad3 = (n: number) => String(n).padStart(3, '0');

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function ConstituencyMap({ selectedConstituency, onSelectConstituency }: ConstituencyMapProps) {
  const [geo, setGeo] = useState<any>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [mode, setMode] = useState<Mode>('party');
  const [hoverAc, setHoverAc] = useState<number | null>(null);
  const [selectedAc, setSelectedAc] = useState<number | null>(null);
  const [isolate, setIsolate] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /** Latched once the entrance wave has played, so it never replays. */
  const [settled, setSettled] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const transformRef = useRef<ZoomTransform>(zoomIdentity);
  const zoomReadoutRef = useRef<HTMLSpanElement>(null);

  // Tooltip follow state lives in refs: pointer moves never re-render React.
  const tipRef = useRef<HTMLDivElement>(null);
  const tipTarget = useRef({ x: 0, y: 0 });
  const tipPos = useRef({ x: 0, y: 0, primed: false });
  const tipRaf = useRef<number | null>(null);

  /* ---------- load ---------- */
  useEffect(() => {
    let alive = true;
    fetch('/up-constituencies.geojson')
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((data) => {
        if (!alive) return;
        setGeo(rewind(data));
        setStatus('ready');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, []);

  /* ---------- project once ---------- */
  const { seats, seatByAc, districtD } = useMemo(() => {
    const empty = { seats: [] as Seat[], seatByAc: new Map<number, Seat>(), districtD: new Map<string, string>() };
    if (!geo) return empty;

    const projection = geoMercator().fitExtent(
      [
        [PAD, PAD],
        [W - PAD, H - PAD]
      ],
      geo
    );
    const path = geoPath(projection);

    const raw = geo.features.map((f: any) => {
      const ac = Number(f.properties?.AC_NO);
      const [cx, cy] = path.centroid(f);
      return { ac, f, d: path(f) ?? '', cx, cy, bounds: path.bounds(f) as Seat['bounds'] };
    });

    // Lucknow, the capital, is the origin of the entrance wave.
    const lko = raw.filter((s: any) => s.f.properties?.DIST_NAME === 'LUCKNOW');
    const ox = lko.reduce((a: number, s: any) => a + s.cx, 0) / Math.max(1, lko.length) || W / 2;
    const oy = lko.reduce((a: number, s: any) => a + s.cy, 0) / Math.max(1, lko.length) || H / 2;
    const maxR = Math.max(...raw.map((s: any) => Math.hypot(s.cx - ox, s.cy - oy)));
    const minX = Math.min(...raw.map((s: any) => s.cx));
    const maxX = Math.max(...raw.map((s: any) => s.cx));

    const list: Seat[] = raw.map((s: any) => {
      const r = Math.hypot(s.cx - ox, s.cy - oy) / maxR;
      return {
        ac: s.ac,
        row: MLAS_2026[s.ac - 1],
        d: s.d,
        cx: s.cx,
        cy: s.cy,
        bounds: s.bounds,
        // ease-out on distance so the wave leaves the capital fast and settles
        rise: Math.round(80 + 720 * (1 - Math.pow(1 - r, 1.6))),
        sweep: Math.round(((s.cx - minX) / (maxX - minX)) * 360)
      };
    });

    const byAc = new Map<number, Seat>(list.map((s) => [s.ac, s]));
    const byDistrict = new Map<string, string>();
    for (const s of list) {
      const dist = s.row?.district;
      if (!dist) continue;
      byDistrict.set(dist, (byDistrict.get(dist) ?? '') + s.d);
    }
    return { seats: list, seatByAc: byAc, districtD: byDistrict };
  }, [geo]);

  useEffect(() => {
    if (status !== 'ready') return;
    const id = window.setTimeout(() => setSettled(true), 1500);
    return () => window.clearTimeout(id);
  }, [status]);

  /* ---------- zoom behaviour ---------- */
  useEffect(() => {
    if (status !== 'ready' || !svgRef.current) return;
    const svg = select(svgRef.current);
    const behaviour = d3Zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_K])
      .translateExtent([
        [0, 0],
        [W, H]
      ])
      .extent([
        [0, 0],
        [W, H]
      ])
      .on('zoom', (e) => {
        transformRef.current = e.transform;
        gRef.current?.setAttribute('transform', e.transform.toString());
        svgRef.current?.style.setProperty('--k', String(e.transform.k));
        svgRef.current?.classList.toggle('show-ac', e.transform.k >= 4);
        if (zoomReadoutRef.current) zoomReadoutRef.current.textContent = `${e.transform.k.toFixed(1)}×`;
      });
    svg.call(behaviour).on('dblclick.zoom', null);
    zoomRef.current = behaviour;
    return () => {
      svg.on('.zoom', null);
    };
  }, [status]);

  /**
   * Fly to a transform along the van Wijk–Nuij path. d3-zoom interpolates
   * with interpolateZoom already; we only borrow its path length S to set a
   * duration that keeps perceived speed constant (rho = sqrt 2, ~1.2 s per unit S).
   */
  const flyTo = useCallback((target: ZoomTransform) => {
    const svg = svgRef.current;
    const behaviour = zoomRef.current;
    if (!svg || !behaviour) return;
    const cur = transformRef.current;
    const view = (t: ZoomTransform): [number, number, number] => {
      const [x, y] = t.invert([W / 2, H / 2]);
      return [x, y, W / t.k];
    };
    const S = interpolateZoom(view(cur), view(target)).duration;
    const duration = prefersReducedMotion() ? 0 : Math.max(380, Math.min(1500, S * 0.9));
    select(svg).interrupt().transition().duration(duration).ease(easeCubicInOut).call(behaviour.transform, target);
  }, []);

  const fitSeat = useCallback(
    (ac: number) => {
      const s = seatByAc.get(ac);
      if (!s) return;
      const [[x0, y0], [x1, y1]] = s.bounds;
      // The seat fills 40% of the stage's tighter axis, capped so tiny urban seats keep context.
      const k = Math.min(9, 0.4 / Math.max((x1 - x0) / W, (y1 - y0) / H));
      const t = zoomIdentity
        .translate(W / 2, H / 2)
        .scale(Math.max(1.4, k))
        .translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
      flyTo(t);
    },
    [seatByAc, flyTo]
  );

  const resetView = useCallback(() => flyTo(zoomIdentity), [flyTo]);

  const stepZoom = useCallback(
    (factor: number) => {
      const cur = transformRef.current;
      const k = Math.max(1, Math.min(MAX_K, cur.k * factor));
      const [cx, cy] = cur.invert([W / 2, H / 2]);
      flyTo(zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-cx, -cy));
    },
    [flyTo]
  );

  const selectSeat = useCallback(
    (ac: number | null) => {
      setSelectedAc(ac);
      if (ac == null) resetView();
      else fitSeat(ac);
    },
    [fitSeat, resetView]
  );

  // Selection made elsewhere in the app (dossier links, other tabs) lands here too.
  const externalAc = selectedConstituency ? rollAcForModel(selectedConstituency) : null;
  useEffect(() => {
    if (externalAc != null && status === 'ready' && externalAc !== selectedAc) {
      setSelectedAc(externalAc);
      fitSeat(externalAc);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAc, status]);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.activeElement?.tagName !== 'INPUT') {
        setIsolate(null);
        selectSeat(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectSeat]);

  /* ---------- tooltip follow ---------- */
  const runTip = useCallback(() => {
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const p = tipPos.current;
      const t = tipTarget.current;
      const a = 1 - Math.pow(1 - TIP_DAMPING, dt / 16.667);
      p.x += (t.x - p.x) * a;
      p.y += (t.y - p.y) * a;
      const el = tipRef.current;
      const stage = stageRef.current;
      if (el && stage) {
        // Flip to the pointer's left near the right edge, above it near the bottom.
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const x = p.x + 18 + w > stage.clientWidth - 12 ? p.x - 18 - w : p.x + 18;
        const y = p.y + 18 + h > stage.clientHeight - 12 ? p.y - 18 - h : p.y + 18;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
      if (Math.abs(t.x - p.x) + Math.abs(t.y - p.y) > 0.3) tipRaf.current = requestAnimationFrame(tick);
      else tipRaf.current = null;
    };
    if (tipRaf.current == null) tipRaf.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => () => {
    if (tipRaf.current != null) cancelAnimationFrame(tipRaf.current);
  }, []);

  const onStagePointerMove = (e: React.PointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    tipTarget.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (!tipPos.current.primed) {
      tipPos.current = { ...tipTarget.current, primed: true };
    }
    const acAttr = (e.target as Element).getAttribute?.('data-ac');
    const ac = acAttr ? Number(acAttr) : null;
    if (ac !== hoverAc) setHoverAc(ac);
    if (prefersReducedMotion()) {
      tipPos.current = { ...tipTarget.current, primed: true };
    }
    runTip();
  };

  const onStagePointerLeave = () => {
    setHoverAc(null);
    tipPos.current.primed = false;
  };

  /* ---------- tallies ---------- */
  const tally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of MLAS_2026) {
      const c = categoryOf(row, mode);
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    const rows = [...counts.entries()].map(([cat, n]) => ({ cat, n }));
    // Since-2022 and Vacant are context, not contenders: they sit at the bottom.
    const tail = (c: string) => (c === 'Since 2022' ? 2 : c === 'Vacant' ? 1 : 0);
    rows.sort((a, b) => tail(a.cat) - tail(b.cat) || b.n - a.n);
    return rows;
  }, [mode]);

  const maxTally = Math.max(...tally.filter((t) => t.cat !== 'Since 2022').map((t) => t.n), 1);

  const blocs = useMemo(() => {
    const order = ['NDA', 'PDM', 'Others', 'Vacant', 'INDIA (SP+)'];
    const counts = new Map<string, number>();
    for (const row of MLAS_2026) {
      const c = categoryOf(row, 'alliance');
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return order.filter((k) => counts.has(k)).map((k) => ({ cat: k, n: counts.get(k)! }));
  }, []);

  /* ---------- search ---------- */
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const asNum = Number(q);
    return MLAS_2026.filter(
      (r) =>
        (Number.isFinite(asNum) && r.ac === asNum) ||
        r.seat.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q)
    ).slice(0, 7);
  }, [query]);

  const pickResult = (ac: number) => {
    setQuery('');
    selectSeat(ac);
  };

  /* ---------- the 403 paths: memoised so hover never re-renders them ---------- */
  const seatPaths = useMemo(
    () =>
      seats.map((s) => {
        const cat = categoryOf(s.row, mode);
        const dim = isolate != null && cat !== isolate;
        return (
          <path
            key={s.ac}
            data-ac={s.ac}
            d={s.d}
            className="seat"
            fill={fillOf(cat, mode)}
            opacity={dim ? 0.16 : 1}
            style={{ '--rise': `${s.rise}ms`, '--sweep': `${s.sweep}ms` } as React.CSSProperties}
          />
        );
      }),
    [seats, mode, isolate]
  );

  const acLabels = useMemo(
    () =>
      seats.map((s) => (
        <text key={s.ac} x={s.cx} y={s.cy} className="ac-label">
          {s.ac}
        </text>
      )),
    [seats]
  );

  const hoverSeat = hoverAc != null ? seatByAc.get(hoverAc) : undefined;
  const selSeat = selectedAc != null ? seatByAc.get(selectedAc) : undefined;
  const focusRow = (selSeat ?? hoverSeat)?.row;
  const focusAc = selectedAc ?? hoverAc;
  const hoverRow = hoverSeat?.row;

  const openDossier = (ac: number) => {
    const c = modelForRollAc(ac);
    if (c) onSelectConstituency(c);
  };

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  return (
    <div className="absolute inset-0 flex flex-col lg:flex-row bg-paper text-stone-800">
      {/* ---------------- Stage ---------------- */}
      <section
        ref={stageRef}
        className="relative flex-1 min-h-[60vh] overflow-hidden select-none"
        onPointerMove={onStagePointerMove}
        onPointerLeave={onStagePointerLeave}
        aria-label="Constituency map of Uttar Pradesh"
      >
        {/* Wayfinding, the landing page's idiom */}
        <header className="absolute top-0 inset-x-0 z-10 flex items-start justify-between px-8 pt-7 pointer-events-none">
          <div className="pointer-events-auto">
            <div className="font-mono-term text-[10px] tracking-[0.18em] text-stone-500 uppercase">
              ( A ) &nbsp;Seats &middot; 18th Vidhan Sabha
            </div>
            <h1 className="mt-2 text-[32px] leading-[1.05] font-display text-stone-900">
              403 seats, <em className="font-normal italic text-stone-600">drawn</em> to the boundary.
            </h1>
            <div role="tablist" aria-label="Colour seats by" className="mt-5 inline-flex border border-rule rounded-[3px] bg-paper/80 backdrop-blur-sm">
              {MODES.map((m) => (
                <button
                  key={m.key}
                  role="tab"
                  aria-selected={mode === m.key}
                  onClick={() => {
                    setMode(m.key);
                    setIsolate(null);
                  }}
                  className={`px-3.5 py-1.5 text-[12px] font-medium border-r border-rule last:border-r-0 transition-colors duration-200 ${
                    mode === m.key ? 'bg-stone-900 text-paper' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="mt-2 font-mono-term text-[10px] text-stone-500">{MODES.find((m) => m.key === mode)?.note}</p>
          </div>

          <div className="font-mono-term text-[11px] text-stone-500 tnum pt-0.5" aria-live="polite">
            [ <span className="text-stone-900">{focusAc != null ? pad3(focusAc) : '---'}</span> /{TOTAL} ]
          </div>
        </header>

        {/* Map */}
        {status === 'loading' && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="font-mono-term text-[11px] tracking-[0.14em] uppercase text-stone-500 animate-pulse">
              Projecting 403 boundaries
            </div>
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 grid place-items-center px-8 text-center">
            <div className="max-w-sm border border-rule rounded-[3px] bg-panel p-5">
              <div className="font-mono-term text-[10px] tracking-[0.14em] uppercase text-stone-500">Boundaries missing</div>
              <p className="mt-2 text-sm text-stone-700">
                <code className="font-mono-term text-[12px]">public/up-constituencies.geojson</code> did not load. The seat list
                and search on the right still work.
              </p>
            </div>
          </div>
        )}

        {status === 'ready' && (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid meet"
            className="seat-map absolute inset-x-0 bottom-14 top-[200px] w-full h-[calc(100%-256px)] cursor-grab active:cursor-grabbing"
            onClick={(e) => {
              const acAttr = (e.target as Element).getAttribute('data-ac');
              if (acAttr) selectSeat(Number(acAttr));
            }}
          >
            <defs>
              <pattern id="vacant" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="5" height="5" fill="#D8DEDC" />
                <line x1="0" y1="0" x2="0" y2="5" stroke="#68807F" strokeWidth="1.4" />
              </pattern>
            </defs>
            <g ref={gRef}>
              <g className={`seats ${isolate ? 'isolating' : ''} ${settled ? 'settled' : ''}`}>{seatPaths}</g>

              {/* Same-district context under the hovered seat */}
              {hoverRow && districtD.get(hoverRow.district) && (
                <path d={districtD.get(hoverRow.district)} className="district-ring" />
              )}
              {selSeat && <path d={selSeat.d} className="seat-selected" />}
              {hoverSeat && hoverSeat !== selSeat && <path d={hoverSeat.d} className="seat-hover" />}

              <g className="ac-labels" aria-hidden>
                {acLabels}
              </g>
            </g>
          </svg>
        )}

        {/* Zoom controls */}
        {status === 'ready' && (
          <div className="absolute left-8 bottom-7 z-10 flex items-center gap-3">
            <div className="flex border border-rule rounded-[3px] bg-paper/85 backdrop-blur-sm">
              <button aria-label="Zoom in" onClick={() => stepZoom(1.8)} className="zoom-btn border-r border-rule">
                <Plus size={14} strokeWidth={1.75} />
              </button>
              <button aria-label="Zoom out" onClick={() => stepZoom(1 / 1.8)} className="zoom-btn border-r border-rule">
                <Minus size={14} strokeWidth={1.75} />
              </button>
              <button aria-label="Fit the state" onClick={() => selectSeat(null)} className="zoom-btn">
                <Maximize2 size={13} strokeWidth={1.75} />
              </button>
            </div>
            <span ref={zoomReadoutRef} className="font-mono-term text-[10px] text-stone-500 tnum w-10">
              1.0×
            </span>
          </div>
        )}
        <div className="absolute right-8 bottom-7 z-10 font-mono-term text-[10px] text-stone-500 hidden md:block">
          Scroll to zoom &middot; drag to pan &middot; Esc to reset
        </div>

        {/* Tooltip, moved by the damped follow, never by React */}
        <div
          ref={tipRef}
          className={`absolute left-0 top-0 z-20 pointer-events-none min-w-[220px] max-w-[280px] border border-rule rounded-[3px] bg-paper/95 backdrop-blur-sm px-3.5 py-3 transition-opacity duration-150 ${
            hoverRow ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden
        >
          {hoverRow && (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-mono-term text-[10px] text-stone-500 tnum">AC {pad3(hoverRow.ac)}</span>
                <span className="font-mono-term text-[10px] text-stone-500 truncate">{hoverRow.district}</span>
              </div>
              <div className="mt-1 text-[15px] font-semibold text-stone-900 leading-tight">{hoverRow.seat}</div>
              <div className="mt-2 flex items-center gap-2 text-[13px]">
                <Swatch cat={categoryOf(hoverRow, 'party')} mode="party" />
                <span className="font-mono-term text-[11px] font-medium" style={{ color: inkOf(categoryOf(hoverRow, 'party')) }}>
                  {isVacant(hoverRow) ? 'VACANT' : hoverRow.party}
                </span>
                <span className="text-stone-700 truncate">{isVacant(hoverRow) ? 'No sitting member' : hoverRow.name}</span>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ---------------- Rail ---------------- */}
      <aside className="w-full lg:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-rule bg-panel overflow-y-auto">
        {/* Search */}
        <div className="p-5 border-b border-rule">
          <label htmlFor="seat-search" className="font-mono-term text-[10px] tracking-[0.14em] uppercase text-stone-500">
            Find a seat
          </label>
          <div className="mt-2 relative">
            <Search size={14} strokeWidth={1.75} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden />
            <input
              id="seat-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results[0]) pickResult(results[0].ac);
                if (e.key === 'Escape') setQuery('');
              }}
              placeholder="Seat, member, district or AC no."
              autoComplete="off"
              className="w-full pl-8 pr-3 py-2 text-[13px] bg-paper border border-rule rounded-[3px] placeholder:text-stone-400 focus:outline-none focus:border-live-600"
            />
          </div>
          {results.length > 0 && (
            <ul className="mt-2 border border-rule rounded-[3px] bg-paper divide-y divide-rule">
              {results.map((r) => (
                <li key={r.ac}>
                  <button
                    onClick={() => pickResult(r.ac)}
                    className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-panel focus-visible:bg-panel"
                  >
                    <span className="font-mono-term text-[10px] text-stone-500 tnum w-7">{pad3(r.ac)}</span>
                    <Swatch cat={categoryOf(r, 'party')} mode="party" />
                    <span className="text-[13px] text-stone-900 truncate">{r.seat}</span>
                    <span className="ml-auto text-[11px] text-stone-500 truncate max-w-[110px]">{r.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Focus card: selected, else hovered, else the house */}
        <div className="p-5 border-b border-rule min-h-[212px]">
          {focusRow ? (
            <div key={focusRow.ac} className="rail-in">
              <div className="flex items-start justify-between">
                <div className="font-mono-term text-[40px] leading-none text-stone-900 tnum tracking-tight">{pad3(focusRow.ac)}</div>
                {selSeat && (
                  <button
                    aria-label="Clear selection"
                    onClick={() => selectSeat(null)}
                    className="p-1 -mr-1 text-stone-500 hover:text-stone-900 rounded-[3px]"
                  >
                    <X size={15} strokeWidth={1.75} />
                  </button>
                )}
              </div>
              <h2 className="mt-3 text-[20px] font-semibold text-stone-900 leading-tight">{focusRow.seat}</h2>
              <div className="text-[12px] text-stone-500">{focusRow.district} district</div>

              <dl className="mt-4 grid grid-cols-[88px_1fr] gap-y-2 text-[13px]">
                <dt className="text-stone-500">Member</dt>
                <dd className="text-stone-900">
                  {isVacant(focusRow) ? 'Vacant' : focusRow.name}
                  {HINDI_BY_NAME[focusRow.name] && (
                    <span className="block font-dv text-[12px] text-stone-600">{HINDI_BY_NAME[focusRow.name]}</span>
                  )}
                </dd>
                <dt className="text-stone-500">Party</dt>
                <dd className="flex items-center gap-2">
                  <Swatch cat={categoryOf(focusRow, 'party')} mode="party" />
                  <span className="font-mono-term text-[12px] font-medium" style={{ color: inkOf(categoryOf(focusRow, 'party')) }}>
                    {isVacant(focusRow) ? 'VACANT' : focusRow.party}
                  </span>
                  {!isVacant(focusRow) && <span className="text-[12px] text-stone-500">{focusRow.alliance}</span>}
                </dd>
                {focusRow.office && (
                  <>
                    <dt className="text-stone-500">Office</dt>
                    <dd className="text-stone-900">{focusRow.office}</dd>
                  </>
                )}
                {focusRow.joined && (
                  <>
                    <dt className="text-stone-500">Seated</dt>
                    <dd className="font-mono-term text-[12px] text-stone-800 tnum">
                      {fmtDate(focusRow.joined)}
                      {focusRow.joined !== '2022-03-10' && <span className="ml-2 text-stone-500">by-election</span>}
                    </dd>
                  </>
                )}
              </dl>

              {selSeat && modelForRollAc(focusRow.ac) && (
                <button
                  onClick={() => openDossier(focusRow.ac)}
                  className="mt-5 w-full flex items-center justify-between px-3.5 py-2 text-[13px] font-medium bg-stone-900 text-paper rounded-[3px] hover:bg-stone-800 transition-colors duration-150"
                >
                  Open seat dossier
                  <ArrowUpRight size={15} strokeWidth={1.75} />
                </button>
              )}
            </div>
          ) : (
            <div className="rail-in">
              <div className="font-mono-term text-[10px] tracking-[0.14em] uppercase text-stone-500">The house</div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono-term text-[40px] leading-none text-stone-900 tnum">
                  {blocs.find((b) => b.cat === 'NDA')?.n ?? 0}
                </span>
                <span className="text-[13px] text-stone-600">seats with the NDA, {MAJORITY} to govern</span>
              </div>

              {/* Majority bar: every bloc to scale, with the 202 line */}
              <div className="mt-5 relative">
                <div className="flex h-3 rounded-[2px] overflow-hidden bg-stone-200">
                  {blocs.map((b, i) => (
                    <span
                      key={b.cat}
                      title={`${b.cat}: ${b.n}`}
                      className="bar-in h-full"
                      style={{
                        width: `${(b.n / TOTAL) * 100}%`,
                        background: ALLIANCE_FLAG[b.cat]?.startsWith('url')
                          ? 'repeating-linear-gradient(45deg,#D8DEDC 0 2px,#68807F 2px 3px)'
                          : ALLIANCE_FLAG[b.cat],
                        animationDelay: `${i * 90}ms`
                      }}
                    />
                  ))}
                </div>
                <span
                  aria-hidden
                  className="absolute -top-1.5 -bottom-1.5 w-px bg-stone-900"
                  style={{ left: `${(MAJORITY / TOTAL) * 100}%` }}
                />
                <span
                  className="absolute top-5 -translate-x-1/2 font-mono-term text-[10px] text-stone-600 tnum"
                  style={{ left: `${(MAJORITY / TOTAL) * 100}%` }}
                >
                  {MAJORITY}
                </span>
              </div>
              <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-1.5">
                {blocs.map((b) => (
                  <li key={b.cat} className="flex items-center gap-2 text-[12px]">
                    <Swatch cat={b.cat} mode="alliance" />
                    <span style={{ color: ALLIANCE_INK[b.cat] }} className="font-medium truncate">
                      {b.cat}
                    </span>
                    <span className="ml-auto font-mono-term text-stone-700 tnum">{b.n}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Legend as a tally: bars to scale, click to isolate */}
        <div className="p-5">
          <div className="flex items-baseline justify-between">
            <div className="font-mono-term text-[10px] tracking-[0.14em] uppercase text-stone-500">
              {MODES.find((m) => m.key === mode)?.label} &middot; seats
            </div>
            {isolate && (
              <button onClick={() => setIsolate(null)} className="font-mono-term text-[10px] text-live-700 hover:text-live-800">
                Show all
              </button>
            )}
          </div>
          <ul className="mt-3 space-y-0.5" key={mode}>
            {tally.map((t, i) => {
              const active = isolate === t.cat;
              const muted = isolate != null && !active;
              return (
                <li key={t.cat}>
                  <button
                    aria-pressed={active}
                    onClick={() => setIsolate(active ? null : t.cat)}
                    className={`w-full grid grid-cols-[12px_76px_1fr_32px] items-center gap-2.5 px-2 py-1.5 -mx-2 rounded-[3px] text-left transition-opacity duration-200 hover:bg-paper/70 ${
                      muted ? 'opacity-40' : ''
                    }`}
                  >
                    <Swatch cat={t.cat} mode={mode} />
                    <span className="font-mono-term text-[11px] font-medium truncate" style={{ color: inkFor(t.cat, mode) }}>
                      {t.cat}
                    </span>
                    <span className="h-1.5 bg-stone-200 rounded-full overflow-hidden">
                      <span
                        className="bar-in block h-full rounded-full"
                        style={{
                          width: t.cat === 'Since 2022' ? '100%' : `${(t.n / maxTally) * 100}%`,
                          background: fillOf(t.cat, mode).startsWith('url') ? '#68807F' : fillOf(t.cat, mode),
                          animationDelay: `${i * 45}ms`
                        }}
                      />
                    </span>
                    <span className="font-mono-term text-[12px] text-stone-800 tnum text-right">{t.n}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-[11px] leading-relaxed text-stone-500">
            Boundaries: <span className="font-mono-term">up-constituencies.geojson</span>. Members:{' '}
            <span className="font-mono-term">uttar_pradesh_mlas_2026.csv</span>, joined on AC number.
          </p>
        </div>
      </aside>
    </div>
  );
}
