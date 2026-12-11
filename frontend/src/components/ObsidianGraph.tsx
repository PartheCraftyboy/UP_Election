/*
 * Signal graph. Stories, issues, parties, leaders and seats as one force
 * layout, drawn to a DPR-aware canvas.
 *
 * What was broken: the simulation lived in an effect that depended on hover
 * and selection, so every pointer move built a fresh simulation at alpha 1 and
 * flung the nodes outward; and the canvas was sized after the simulation read
 * its 300 x 150 default. Now one simulation exists per dataset, the draw loop
 * reads hover and selection from refs, and the view fits itself to the layout.
 *
 * The maths:
 *  - Node area is proportional to weight: r = sqrt(val) * 3.1.
 *  - Charge scales with radius, collide is r + 6, so big nodes clear room in
 *    proportion to the ink they carry.
 *  - Fit: k = 0.88 * min(W / bw, H / bh); the camera eases toward it with the
 *    landing page's damped follow until the user takes the camera.
 *  - Fly to a node: d3-zoom's van Wijk and Nuij path, duration from its length.
 *  - Flow dots move along highlighted links at a constant 90 px/s in layout
 *    space, so a long link takes longer than a short one.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  Simulation
} from 'd3-force';
import { select } from 'd3-selection';
import 'd3-transition';
import { drag as d3Drag } from 'd3-drag';
import { easeCubicInOut } from 'd3-ease';
import { interpolateZoom } from 'd3-interpolate';
import { zoom as d3Zoom, zoomIdentity, ZoomBehavior, ZoomTransform } from 'd3-zoom';
import { ArrowUpRight, Maximize2, Search, X } from 'lucide-react';
import { GraphNode, GraphLink, NewsArticle, Constituency, NodeCategory } from '../types';
import { PARTY_COLORS } from '../data/upConstituencies';
import { rollRowForModelAc } from '../data/seatJoin';

interface ObsidianGraphProps {
  initialNodes: GraphNode[];
  initialLinks: GraphLink[];
  newsArticles: NewsArticle[];
  allConstituencies: Constituency[];
  onSelectConstituency: (constituency: Constituency) => void;
  selectedNewsId?: string | null;
  onSelectNews?: (newsId: string | null) => void;
}

type SimNode = GraphNode & { r: number };
type SimLink = Omit<GraphLink, 'source' | 'target'> & { source: SimNode; target: SimNode };

const INK = '#0E1A1A';
const INK_SOFT = '#354443';
const MUTED = '#68807F';
const PAPER = '#E1E7E5';
const RULE = '#B0BEBC';
const DAMPING = 0.12;
const FLOW_SPEED = 90; // px per second, layout space

const CATEGORIES: { key: NodeCategory; label: string }[] = [
  { key: 'news', label: 'Stories' },
  { key: 'issue', label: 'Issues' },
  { key: 'party', label: 'Parties' },
  { key: 'leader', label: 'Leaders' },
  { key: 'constituency', label: 'Seats' }
];

const radiusOf = (n: GraphNode) => Math.sqrt(n.val) * 3.1;
const partyFlag = (n: GraphNode) => (n.party ? PARTY_COLORS[n.party]?.flag : undefined) ?? '#A4B3B2';
const partyInk = (n: GraphNode) => (n.party ? PARTY_COLORS[n.party]?.hex : undefined) ?? '#536363';

/** The model labels seats "Name (#343)" with its own numbering; show the real AC. */
const seatLabel = (n: GraphNode) => {
  const base = n.label.replace(/\s*\(#\d+\)$/, '');
  const row = n.acNumber ? rollRowForModelAc(n.acNumber) : undefined;
  return row ? `${base} · ${String(row.ac).padStart(3, '0')}` : base;
};
const labelOf = (n: GraphNode) => (n.category === 'constituency' ? seatLabel(n) : n.label.replace(/\.\.\.$/, '…'));

/** Shape carries category, so colour is free to carry party. */
const ShapeGlyph = ({ cat, size = 10 }: { cat: NodeCategory; size?: number }) => {
  const s = size;
  const h = s / 2;
  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden className="shrink-0">
      {cat === 'news' && <rect x={1} y={1} width={s - 2} height={s - 2} fill={INK_SOFT} />}
      {cat === 'issue' && <polygon points={`${h},0.5 ${s - 0.5},${h} ${h},${s - 0.5} 0.5,${h}`} fill="none" stroke={INK_SOFT} strokeWidth={1.4} />}
      {cat === 'party' && <circle cx={h} cy={h} r={h - 0.5} fill="#FF9933" />}
      {cat === 'leader' && <circle cx={h} cy={h} r={h - 1.2} fill={PAPER} stroke="#FF9933" strokeWidth={2} />}
      {cat === 'constituency' && <circle cx={h} cy={h} r={h - 2} fill="#FF9933" />}
    </svg>
  );
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const ObsidianGraph: React.FC<ObsidianGraphProps> = ({
  initialNodes,
  initialLinks,
  newsArticles,
  allConstituencies,
  onSelectConstituency,
  selectedNewsId,
  onSelectNews
}) => {
  const [enabled, setEnabled] = useState<Record<NodeCategory, boolean>>({
    news: true,
    issue: true,
    party: true,
    leader: true,
    constituency: true
  });
  const [query, setQuery] = useState('');
  const [hover, setHover] = useState<SimNode | null>(null);
  const [selected, setSelected] = useState<SimNode | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef({ w: 800, h: 600, dpr: 1 });
  const simRef = useRef<Simulation<SimNode, SimLink> | null>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const tRef = useRef<ZoomTransform>(zoomIdentity);
  /** Until the user zooms, pans or flies, the camera keeps easing toward the fit. */
  const autoFitRef = useRef(true);
  const hoverRef = useRef<SimNode | null>(null);
  const selRef = useRef<SimNode | null>(null);
  const matchRef = useRef<Set<string> | null>(null);
  const flowRef = useRef(0);

  hoverRef.current = hover;
  selRef.current = selected;

  /* ---------- data per filter ---------- */
  const data = useMemo(() => {
    const nodes: SimNode[] = initialNodes.filter((n) => enabled[n.category]).map((n) => ({ ...n, r: radiusOf(n) }));
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links: SimLink[] = [];
    initialLinks.forEach((l) => {
      const s = byId.get(typeof l.source === 'object' ? l.source.id : l.source);
      const t = byId.get(typeof l.target === 'object' ? l.target.id : l.target);
      if (s && t) links.push({ ...l, source: s, target: t });
    });
    return { nodes, links, byId };
  }, [initialNodes, initialLinks, enabled]);

  const neighbours = useMemo(() => {
    const m = new Map<string, Set<string>>();
    data.links.forEach((l) => {
      if (!m.has(l.source.id)) m.set(l.source.id, new Set());
      if (!m.has(l.target.id)) m.set(l.target.id, new Set());
      m.get(l.source.id)!.add(l.target.id);
      m.get(l.target.id)!.add(l.source.id);
    });
    return m;
  }, [data]);
  const neighboursRef = useRef(neighbours);
  neighboursRef.current = neighbours;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return null;
    return new Set(data.nodes.filter((n) => n.label.toLowerCase().includes(q) || n.desc?.toLowerCase().includes(q)).map((n) => n.id));
  }, [query, data]);
  matchRef.current = matches;

  /* ---------- canvas size, DPR aware ---------- */
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      sizeRef.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      zoomRef.current?.extent([
        [0, 0],
        [w, h]
      ]);
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  /* ---------- fit maths ---------- */
  const fitTransform = useCallback((nodes: SimNode[]): ZoomTransform => {
    const { w, h } = sizeRef.current;
    if (!nodes.length) return zoomIdentity.translate(w / 2, h / 2);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    nodes.forEach((n) => {
      x0 = Math.min(x0, (n.x ?? 0) - n.r);
      y0 = Math.min(y0, (n.y ?? 0) - n.r - 6);
      x1 = Math.max(x1, (n.x ?? 0) + n.r);
      y1 = Math.max(y1, (n.y ?? 0) + n.r + 20); // room for the label under the node
    });
    const k = Math.min(2.4, 0.88 * Math.min(w / Math.max(1, x1 - x0), h / Math.max(1, y1 - y0)));
    return zoomIdentity.translate(w / 2, h / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  }, []);

  const flyTo = useCallback((target: ZoomTransform) => {
    const canvas = canvasRef.current;
    const z = zoomRef.current;
    if (!canvas || !z) return;
    autoFitRef.current = false;
    const { w, h } = sizeRef.current;
    const view = (t: ZoomTransform): [number, number, number] => {
      const [x, y] = t.invert([w / 2, h / 2]);
      return [x, y, w / t.k];
    };
    const S = interpolateZoom(view(tRef.current), view(target)).duration;
    const duration = prefersReducedMotion() ? 0 : Math.max(380, Math.min(1400, S * 0.9));
    select(canvas).interrupt().transition().duration(duration).ease(easeCubicInOut).call(z.transform, target);
  }, []);

  const focusNode = useCallback(
    (n: SimNode) => {
      const ids = new Set([n.id, ...(neighboursRef.current.get(n.id) ?? [])]);
      flyTo(fitTransform(data.nodes.filter((m) => ids.has(m.id))));
    },
    [data, fitTransform, flyTo]
  );

  /* ---------- simulation: one per dataset ---------- */
  useEffect(() => {
    // Carry positions across filter changes so toggling a category does not reshuffle the rest.
    const prev = new Map((simRef.current?.nodes() ?? []).map((n) => [n.id, n]));
    data.nodes.forEach((n) => {
      const p = prev.get(n.id);
      if (p) {
        n.x = p.x;
        n.y = p.y;
      }
    });
    simRef.current?.stop();

    const sim = forceSimulation<SimNode, SimLink>(data.nodes)
      .force(
        'link',
        forceLink<SimNode, SimLink>(data.links)
          .id((d) => d.id)
          .distance((l) => l.source.r + l.target.r + 34)
          .strength((l) => 0.18 + 0.06 * l.weight)
      )
      .force('charge', forceManyBody<SimNode>().strength((d) => -40 - d.r * 9))
      .force('collide', forceCollide<SimNode>().radius((d) => d.r + 6).iterations(2))
      .force('x', forceX<SimNode>(0).strength(0.07))
      .force('y', forceY<SimNode>(0).strength(0.09))
      .alphaDecay(0.028)
      .stop();

    if (prefersReducedMotion()) {
      for (let i = 0; i < 320; i++) sim.tick();
    } else {
      sim.restart();
    }
    simRef.current = sim;
    autoFitRef.current = true;
    return () => {
      sim.stop();
    };
  }, [data]);

  /* ---------- zoom + drag ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sel = select(canvas);

    const nodeAt = (event: any): SimNode | undefined => {
      const [px, py] = [event.offsetX ?? 0, event.offsetY ?? 0];
      const [x, y] = tRef.current.invert([px, py]);
      const sim = simRef.current;
      if (!sim) return undefined;
      const n = sim.find(x, y, 40 / tRef.current.k);
      return n && Math.hypot((n.x ?? 0) - x, (n.y ?? 0) - y) <= n.r + 4 / tRef.current.k ? n : undefined;
    };

    const z = d3Zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.25, 6])
      .filter((event: any) => (event.type === 'wheel' || !nodeAt(event)) && !event.button)
      .on('start', (e) => {
        if (e.sourceEvent) autoFitRef.current = false;
      })
      .on('zoom', (e) => {
        tRef.current = e.transform;
      });

    const dr = d3Drag<HTMLCanvasElement, unknown, SimNode | undefined>()
      .subject((event: any) => nodeAt(event.sourceEvent ?? event))
      .on('start', (e) => {
        const n = e.subject;
        if (!n) return;
        simRef.current?.alphaTarget(0.25).restart();
        n.fx = n.x;
        n.fy = n.y;
      })
      .on('drag', (e) => {
        const n = e.subject;
        if (!n) return;
        const [x, y] = tRef.current.invert([e.sourceEvent.offsetX, e.sourceEvent.offsetY]);
        n.fx = x;
        n.fy = y;
      })
      .on('end', (e) => {
        const n = e.subject;
        if (!n) return;
        simRef.current?.alphaTarget(0);
        n.fx = null;
        n.fy = null;
      });

    sel.call(dr).call(z).on('dblclick.zoom', null);
    zoomRef.current = z;
    const { w, h } = sizeRef.current;
    z.extent([
      [0, 0],
      [w, h]
    ]);

    const onMove = (e: PointerEvent) => {
      const n = nodeAt(e) ?? null;
      if ((n?.id ?? null) !== (hoverRef.current?.id ?? null)) setHover(n);
      canvas.style.cursor = n ? 'pointer' : 'grab';
    };
    const onLeave = () => setHover(null);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    return () => {
      sel.on('.zoom', null).on('.drag', null);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  /* ---------- draw loop ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const { w, h, dpr } = sizeRef.current;
      const nodes = data.nodes;

      // Camera: ease toward the fit while it is still ours.
      if (autoFitRef.current && nodes.length && canvasRef.current && zoomRef.current) {
        const target = fitTransform(nodes);
        const cur = tRef.current;
        const a = prefersReducedMotion() ? 1 : 1 - Math.pow(1 - DAMPING, dt / 16.667);
        const next = zoomIdentity
          .translate(cur.x + (target.x - cur.x) * a, cur.y + (target.y - cur.y) * a)
          .scale(cur.k + (target.k - cur.k) * a);
        select(canvasRef.current).call(zoomRef.current.transform, next);
      }

      flowRef.current += dt / 1000;
      const t = tRef.current;
      const focus = hoverRef.current ?? selRef.current;
      const near = focus ? new Set([focus.id, ...(neighboursRef.current.get(focus.id) ?? [])]) : null;
      const match = matchRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.k, t.k);

      // links
      data.links.forEach((l) => {
        const s = l.source;
        const g = l.target;
        if (s.x == null || g.x == null || s.y == null || g.y == null) return;
        const lit = near ? near.has(s.id) && near.has(g.id) && (s.id === focus!.id || g.id === focus!.id) : false;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(g.x, g.y);
        ctx.setLineDash(l.impactType === 'unfavorable' ? [4 / t.k, 3 / t.k] : l.impactType === 'polarizing' ? [1.5 / t.k, 3 / t.k] : []);
        ctx.strokeStyle = lit ? INK : RULE;
        ctx.globalAlpha = near && !lit ? 0.25 : lit ? 0.9 : 0.75;
        ctx.lineWidth = (lit ? 1.6 : 1) / t.k;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // flow: constant speed along the link, from source to target
        if (lit && !prefersReducedMotion()) {
          const len = Math.hypot(g.x - s.x, g.y - s.y) || 1;
          const p = ((flowRef.current * FLOW_SPEED) % len) / len;
          ctx.beginPath();
          ctx.arc(s.x + (g.x - s.x) * p, s.y + (g.y - s.y) * p, 2.4 / Math.sqrt(t.k), 0, Math.PI * 2);
          ctx.fillStyle = INK;
          ctx.fill();
        }
      });

      // nodes
      nodes.forEach((n) => {
        if (n.x == null || n.y == null) return;
        const isFocus = focus?.id === n.id;
        const isSel = selRef.current?.id === n.id;
        const dim = (near && !near.has(n.id)) || (match && !match.has(n.id));
        ctx.globalAlpha = dim ? 0.18 : 1;
        const r = n.r;

        ctx.beginPath();
        if (n.category === 'news') {
          ctx.rect(n.x - r * 0.86, n.y - r * 0.86, r * 1.72, r * 1.72);
          ctx.fillStyle = INK_SOFT;
          ctx.fill();
        } else if (n.category === 'issue') {
          ctx.moveTo(n.x, n.y - r);
          ctx.lineTo(n.x + r, n.y);
          ctx.lineTo(n.x, n.y + r);
          ctx.lineTo(n.x - r, n.y);
          ctx.closePath();
          ctx.fillStyle = PAPER;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = INK_SOFT;
          ctx.stroke();
        } else if (n.category === 'leader') {
          ctx.arc(n.x, n.y, r - 1.5, 0, Math.PI * 2);
          ctx.fillStyle = PAPER;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = partyFlag(n);
          ctx.stroke();
        } else {
          ctx.arc(n.x, n.y, n.category === 'constituency' ? r * 0.8 : r, 0, Math.PI * 2);
          ctx.fillStyle = partyFlag(n);
          ctx.fill();
        }

        if (isFocus || isSel) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, r + 5, 0, Math.PI * 2);
          ctx.lineWidth = 1.25 / t.k;
          ctx.setLineDash(isSel ? [3 / t.k, 2 / t.k] : []);
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // labels: parties and leaders always; the rest when focused, matched, or zoomed in
        const showLabel =
          n.category === 'party' || n.category === 'leader' || isFocus || isSel || (near?.has(n.id) ?? false) || (match?.has(n.id) ?? false) || t.k > 1.5;
        if (showLabel && !dim) {
          const fs = (isFocus ? 12.5 : 11) / Math.max(0.8, Math.min(t.k, 1.6));
          ctx.font = `${isFocus || n.category === 'party' ? 600 : 500} ${fs}px 'Instrument Sans', sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const label = labelOf(n);
          ctx.lineWidth = 3.5 / Math.max(0.8, t.k);
          ctx.strokeStyle = PAPER;
          ctx.lineJoin = 'round';
          ctx.strokeText(label, n.x, n.y + r + 5);
          ctx.fillStyle = n.category === 'party' ? partyInk(n) : INK;
          ctx.fillText(label, n.x, n.y + r + 5);
        }
        ctx.globalAlpha = 1;
      });

      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [data, fitTransform]);

  /* ---------- click to select ---------- */
  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const [x, y] = tRef.current.invert([e.nativeEvent.offsetX, e.nativeEvent.offsetY]);
    const n = simRef.current?.find(x, y, 40);
    const hit = n && Math.hypot((n.x ?? 0) - x, (n.y ?? 0) - y) <= n.r + 4 ? n : null;
    setSelected(hit);
    if (hit) {
      focusNode(hit);
      if (hit.category === 'news') onSelectNews?.(hit.id);
    }
  };

  // Arriving from the radar with a story id: select it and fly there once laid out.
  useEffect(() => {
    if (!selectedNewsId) return;
    const n = data.byId.get(selectedNewsId);
    if (!n) return;
    setSelected(n);
    const id = window.setTimeout(() => focusNode(n), prefersReducedMotion() ? 0 : 900);
    return () => window.clearTimeout(id);
  }, [selectedNewsId, data, focusNode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.activeElement?.tagName !== 'INPUT') {
        setSelected(null);
        autoFitRef.current = true;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ---------- inspector content ---------- */
  const inspect = selected ?? hover;
  const article = inspect?.category === 'news' ? newsArticles.find((a) => a.id === inspect.id) : undefined;
  const inspectLinks = inspect
    ? data.links.filter((l) => l.source.id === inspect.id || l.target.id === inspect.id)
    : [];
  const counts = CATEGORIES.map((c) => ({ ...c, n: initialNodes.filter((n) => n.category === c.key).length }));

  const openSeat = (ac: number) => {
    const c = allConstituencies.find((x) => x.acNumber === ac);
    if (c) onSelectConstituency(c);
  };

  return (
    <div className="absolute inset-0 flex flex-col lg:flex-row bg-paper text-stone-800">
      {/* ---------- stage ---------- */}
      <section className="relative flex-1 min-h-[60vh] overflow-hidden select-none">
        <header className="absolute top-0 inset-x-0 z-10 px-8 pt-7 pointer-events-none">
          <p className="font-mono-term text-[10px] uppercase tracking-[0.18em] text-stone-500">( D ) &nbsp;Signal graph</p>
          <h1 className="mt-2 text-[32px] leading-[1.05] font-display text-stone-900">
            {newsArticles.length} stories, <em className="font-normal italic text-stone-600">traced</em> to {data.links.length} links.
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-2 pointer-events-auto">
            <div className="relative">
              <Search size={14} strokeWidth={1.75} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden />
              <input
                type="search"
                aria-label="Search the graph"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matches?.size) {
                    const n = data.nodes.find((m) => matches.has(m.id));
                    if (n) {
                      setSelected(n);
                      focusNode(n);
                    }
                  }
                }}
                placeholder="Find a story, leader, issue or seat"
                className="w-72 pl-8 pr-3 py-1.5 text-[13px] bg-paper/85 backdrop-blur-sm border border-rule rounded-[3px] placeholder:text-stone-400 focus:outline-none focus:border-live-600"
              />
            </div>
            <div className="inline-flex border border-rule rounded-[3px] bg-paper/85 backdrop-blur-sm" role="group" aria-label="Show categories">
              {counts.map((c) => (
                <button
                  key={c.key}
                  aria-pressed={enabled[c.key]}
                  onClick={() => setEnabled((p) => ({ ...p, [c.key]: !p[c.key] }))}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] border-r border-rule last:border-r-0 transition-[color,opacity] duration-150 ${
                    enabled[c.key] ? 'text-stone-800' : 'text-stone-400 opacity-60'
                  }`}
                >
                  <ShapeGlyph cat={c.key} />
                  {c.label}
                  <span className="font-mono-term text-[10px] text-stone-400 tnum">{c.n}</span>
                </button>
              ))}
            </div>
          </div>
        </header>

        <div ref={wrapRef} className="absolute inset-x-0 bottom-0 top-[178px]">
          <canvas ref={canvasRef} onClick={onCanvasClick} className="block" aria-label="Force graph of stories, issues, parties, leaders and seats" />
        </div>

        <div className="absolute left-8 bottom-7 z-10 flex items-center gap-3">
          <button
            aria-label="Fit the graph"
            onClick={() => {
              setSelected(null);
              flyTo(fitTransform(data.nodes));
              window.setTimeout(() => (autoFitRef.current = true), 1200);
            }}
            className="zoom-btn border border-rule rounded-[3px] bg-paper/85 backdrop-blur-sm"
          >
            <Maximize2 size={13} strokeWidth={1.75} />
          </button>
          <span className="font-mono-term text-[10px] text-stone-500 hidden md:inline">
            Solid supports &middot; dashed hurts &middot; dotted polarises
          </span>
        </div>
        <div className="absolute right-8 bottom-7 z-10 font-mono-term text-[10px] text-stone-500 hidden md:block">
          Drag a node &middot; scroll to zoom &middot; Esc to refit
        </div>
      </section>

      {/* ---------- inspector ---------- */}
      <aside className="w-full lg:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-rule bg-panel overflow-y-auto">
        {inspect ? (
          <div key={inspect.id} className="rail-in p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 font-mono-term text-[10px] uppercase tracking-[0.14em] text-stone-500">
                <ShapeGlyph cat={inspect.category} />
                {CATEGORIES.find((c) => c.key === inspect.category)?.label.replace(/s$/, '')}
              </div>
              {selected && (
                <button aria-label="Clear selection" onClick={() => setSelected(null)} className="p-1 -mr-1 text-stone-500 hover:text-stone-900 rounded-[3px]">
                  <X size={15} strokeWidth={1.75} />
                </button>
              )}
            </div>

            {article ? (
              <>
                <h2 className="mt-3 text-[18px] font-semibold leading-snug text-stone-900">{article.title}</h2>
                <p className="mt-1 font-dv text-[13px] text-stone-600">{article.titleHindi}</p>
                <div className="mt-2 font-mono-term text-[11px] text-stone-500">
                  {article.source} &middot; {article.timestamp}
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-px bg-rule border border-rule rounded-[3px] overflow-hidden">
                  {(
                    [
                      ['Sentiment', article.sentimentScore > 0 ? `+${article.sentimentScore.toFixed(2)}` : article.sentimentScore.toFixed(2)],
                      ['Impact', `${article.impactMagnitude}/10`],
                      ['Anger', article.emotionVector.anger],
                      ['Hope', article.emotionVector.hope],
                      ['Discontent', article.emotionVector.discontent],
                      ['Pride', article.emotionVector.pride]
                    ] as [string, string | number][]
                  ).map(([k, v]) => (
                    <div key={k} className="bg-panel px-3 py-2">
                      <dt className="text-[11px] text-stone-500">{k}</dt>
                      <dd className="font-mono-term text-[15px] text-stone-900 tnum">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-[13px] leading-relaxed text-stone-700 border-l-2 border-stone-300 pl-3">
                  <span className="font-mono-term text-[10px] uppercase tracking-[0.12em] text-stone-500 mr-2">Model read</span>
                  {article.pollImpactSummary}
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-3 text-[20px] font-semibold leading-tight" style={{ color: inspect.category === 'party' ? partyInk(inspect) : '#0E1A1A' }}>
                  {labelOf(inspect)}
                </h2>
                {inspect.labelHindi && <p className="mt-1 font-dv text-[13px] text-stone-600">{inspect.labelHindi}</p>}
                {inspect.desc && <p className="mt-3 text-[13px] leading-relaxed text-stone-700">{inspect.desc}</p>}
                {inspect.category === 'constituency' && inspect.acNumber != null && (
                  <button
                    onClick={() => openSeat(inspect.acNumber!)}
                    className="mt-5 w-full flex items-center justify-between px-3.5 py-2 text-[13px] font-medium bg-stone-900 text-paper rounded-[3px] hover:bg-stone-800 transition-colors duration-150"
                  >
                    Open seat dossier
                    <ArrowUpRight size={15} strokeWidth={1.75} />
                  </button>
                )}
              </>
            )}

            {inspectLinks.length > 0 && (
              <div className="mt-6">
                <div className="font-mono-term text-[10px] uppercase tracking-[0.14em] text-stone-500">
                  Connected &middot; {inspectLinks.length}
                </div>
                <ul className="mt-2 divide-y divide-rule border-y border-rule">
                  {inspectLinks.map((l, i) => {
                    const other = l.source.id === inspect.id ? l.target : l.source;
                    return (
                      <li key={i}>
                        <button
                          onClick={() => {
                            setSelected(other);
                            focusNode(other);
                          }}
                          className="w-full flex items-center gap-2.5 py-2 text-left hover:bg-paper/60 transition-colors duration-150"
                        >
                          <ShapeGlyph cat={other.category} />
                          <span className="text-[13px] text-stone-900 truncate">{labelOf(other)}</span>
                          <span className="ml-auto font-mono-term text-[10px] text-stone-500 shrink-0">
                            {l.impactType === 'favorable' ? 'supports' : l.impactType === 'unfavorable' ? 'hurts' : l.impactType === 'polarizing' ? 'polarises' : 'touches'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="rail-in p-5">
            <div className="font-mono-term text-[10px] uppercase tracking-[0.14em] text-stone-500">Reading the graph</div>
            <p className="mt-3 text-[13px] leading-relaxed text-stone-700">
              Shape is the kind of thing, colour is the party. Node area grows with weight. Hover to light up a node&rsquo;s links; click to fly in and pin it here.
            </p>
            <ul className="mt-5 space-y-2.5">
              {counts.map((c) => (
                <li key={c.key} className="flex items-center gap-2.5 text-[13px]">
                  <ShapeGlyph cat={c.key} size={12} />
                  <span className="text-stone-800">{c.label}</span>
                  <span className="ml-auto font-mono-term text-[12px] text-stone-700 tnum">{c.n}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 pt-5 border-t border-rule">
              <div className="font-mono-term text-[10px] uppercase tracking-[0.14em] text-stone-500">Stories</div>
              <ul className="mt-2 divide-y divide-rule">
                {newsArticles.map((a) => (
                  <li key={a.id}>
                    <button
                      onClick={() => {
                        const n = data.byId.get(a.id);
                        if (n) {
                          setSelected(n);
                          focusNode(n);
                        }
                      }}
                      className="w-full text-left py-2.5 hover:bg-paper/60 transition-colors duration-150"
                    >
                      <span className="block text-[13px] leading-snug text-stone-900">{a.title}</span>
                      <span className="font-mono-term text-[10px] text-stone-500 tnum">
                        {a.sentimentScore > 0 ? '+' : ''}
                        {a.sentimentScore.toFixed(2)} &middot; {a.primaryIssue}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
