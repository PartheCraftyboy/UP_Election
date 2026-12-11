/*
 * Radar. The stories in data/newsFeed.ts with their model reads: sentiment,
 * impact, and the emotion vector. These are sample rows, not a live wire, and
 * the page says so.
 *
 * The strip at the top plots every story on the sentiment axis, -1 to +1, with
 * dot area proportional to impact (r = sqrt(impact) * k), so a story twice as
 * consequential covers twice the ink, not four times. Dots that would collide
 * are lifted into the next lane: a one-pass beeswarm over x-sorted stories.
 */
import React, { useMemo, useState } from 'react';
import { NewsArticle, Constituency } from '../types';
import { PARTY_COLORS } from '../data/upConstituencies';
import { isVacant } from '../data/mlas2026';
import { rollRowForModelAc } from '../data/seatJoin';
import { ArrowUpRight, Network, Search } from 'lucide-react';

interface LiveNewsFeedProps {
  newsArticles: NewsArticle[];
  allConstituencies: Constituency[];
  onInspectInGraph: (newsId: string) => void;
  onSelectConstituency: (constituency: Constituency) => void;
}

const STRIP_W = 1000;
const STRIP_H = 124;
const AXIS_Y = 104;
const R_K = 4.2;
const LANE = 26;

const xOf = (s: number) => 40 + ((s + 1) / 2) * (STRIP_W - 80);
const rOf = (impact: number) => Math.sqrt(Math.max(1, impact)) * R_K;

const EMOTIONS: { key: keyof NewsArticle['emotionVector']; label: string }[] = [
  { key: 'anger', label: 'Anger' },
  { key: 'hope', label: 'Hope' },
  { key: 'discontent', label: 'Discontent' },
  { key: 'pride', label: 'Pride' }
];

const ROLL_TO_PARTY: Record<string, string> = { 'JD(L)': 'Jansatta Dal' };
const inkOfRoll = (party: string) =>
  (PARTY_COLORS as Record<string, { hex: string }>)[ROLL_TO_PARTY[party] ?? party]?.hex ?? '#536363';

const signed = (n: number) => (n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2));

export const LiveNewsFeed: React.FC<LiveNewsFeedProps> = ({
  newsArticles,
  allConstituencies,
  onInspectInGraph,
  onSelectConstituency
}) => {
  const [query, setQuery] = useState('');
  const [issue, setIssue] = useState<string>('All');
  const [hoverId, setHoverId] = useState<string | null>(null);

  const issues = useMemo(() => {
    const counts = new Map<string, number>();
    newsArticles.forEach((a) => counts.set(a.primaryIssue, (counts.get(a.primaryIssue) ?? 0) + 1));
    return [['All', newsArticles.length] as [string, number], ...[...counts.entries()]];
  }, [newsArticles]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return newsArticles.filter(
      (n) =>
        (issue === 'All' || n.primaryIssue === issue) &&
        (!q ||
          n.title.toLowerCase().includes(q) ||
          n.titleHindi.includes(q) ||
          n.source.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q))
    );
  }, [newsArticles, issue, query]);

  /** Beeswarm: sort by x, drop each dot into the lowest lane where it clears every placed dot. */
  const dots = useMemo(() => {
    const placed: { id: string; x: number; y: number; r: number; a: NewsArticle }[] = [];
    [...newsArticles]
      .sort((a, b) => a.sentimentScore - b.sentimentScore)
      .forEach((a) => {
        const x = xOf(a.sentimentScore);
        const r = rOf(a.impactMagnitude);
        let lane = 0;
        while (placed.some((p) => Math.hypot(p.x - x, p.y - (AXIS_Y - r - lane * LANE)) < p.r + r + 2)) lane++;
        placed.push({ id: a.id, x, y: AXIS_Y - r - lane * LANE, r, a });
      });
    return placed;
  }, [newsArticles]);

  const visible = new Set(filtered.map((a) => a.id));
  const meanSentiment = filtered.length ? filtered.reduce((s, a) => s + a.sentimentScore, 0) / filtered.length : 0;

  /** newsFeed.ts numbers seats the model's way; resolve each to the real roll by name. */
  const resolveSeat = (ac: number) => {
    const row = rollRowForModelAc(ac);
    const sample = allConstituencies.find((x) => x.acNumber === ac);
    return { row, label: row?.seat ?? sample?.name ?? `AC ${ac}`, ac: row?.ac ?? ac };
  };

  const openSeat = (ac: number) => {
    const c = allConstituencies.find((x) => x.acNumber === ac);
    if (c) onSelectConstituency(c);
  };

  return (
    <div className="h-full overflow-y-auto bg-paper">
      {/* ---------- header ---------- */}
      <header className="px-6 lg:px-8 pt-7 pb-6 border-b border-rule">
        <p className="font-mono-term text-[10px] uppercase tracking-[0.18em] text-stone-500">( F ) &nbsp;Radar &middot; sample wire</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-[32px] leading-[1.05] text-stone-900">
              {filtered.length} {filtered.length === 1 ? 'story' : 'stories'}, mean read{' '}
              <em className="font-normal italic text-stone-600 font-mono-term not-italic tnum">{signed(meanSentiment)}</em>
            </h1>
            <p className="mt-2 text-sm text-stone-500 max-w-2xl leading-relaxed">
              Sample rows with the model&rsquo;s read on each: sentiment from -1 to +1, impact from 1 to 10, and the seats it
              names. Not a live feed yet.
            </p>
          </div>
          <div className="relative">
            <Search size={14} strokeWidth={1.75} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden />
            <input
              type="search"
              aria-label="Search stories"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search English or Hindi"
              className="w-64 pl-8 pr-3 py-2 text-[13px] bg-paper border border-rule rounded-[3px] placeholder:text-stone-400 focus:outline-none focus:border-live-600"
            />
          </div>
        </div>

        {/* issue filter */}
        <div role="tablist" aria-label="Issue" className="mt-5 flex flex-wrap gap-x-1 gap-y-2">
          {issues.map(([name, n]) => (
            <button
              key={name}
              role="tab"
              aria-selected={issue === name}
              onClick={() => setIssue(name)}
              className={`px-3 py-1.5 text-[12px] rounded-[3px] border transition-colors duration-150 ${
                issue === name ? 'bg-stone-900 text-paper border-stone-900' : 'border-rule text-stone-600 hover:text-stone-900'
              }`}
            >
              {name} <span className={`font-mono-term text-[10px] tnum ${issue === name ? 'text-stone-300' : 'text-stone-400'}`}>{n}</span>
            </button>
          ))}
        </div>
      </header>

      {/* ---------- sentiment strip ---------- */}
      <section className="px-6 lg:px-8 py-5 border-b border-rule bg-panel">
        <svg viewBox={`0 0 ${STRIP_W} ${STRIP_H}`} className="w-full h-auto" role="img" aria-label="Stories plotted by sentiment and impact">
          <line x1={40} x2={STRIP_W - 40} y1={AXIS_Y} y2={AXIS_Y} className="stroke-stone-400" strokeWidth={1} />
          {[-1, -0.5, 0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={xOf(t)} x2={xOf(t)} y1={AXIS_Y} y2={AXIS_Y + (t === 0 ? 10 : 5)} className="stroke-stone-500" strokeWidth={1} />
              <text x={xOf(t)} y={AXIS_Y + 22} textAnchor="middle" className="fill-stone-500 font-mono-term" fontSize={8}>
                {t > 0 ? `+${t}` : t}
              </text>
            </g>
          ))}
          <text x={40} y={14} className="fill-stone-500 font-mono-term" fontSize={7.5}>
            NEGATIVE
          </text>
          <text x={STRIP_W - 40} y={14} textAnchor="end" className="fill-stone-500 font-mono-term" fontSize={7.5}>
            POSITIVE
          </text>
          {dots.map((d, i) => {
            const on = visible.has(d.id);
            const hot = hoverId === d.id;
            return (
              <g
                key={d.id}
                className="strip-dot"
                style={{ transform: `translate(${d.x}px, ${d.y}px)`, '--from': `${xOf(0) - d.x}px`, animationDelay: `${i * 70}ms` } as React.CSSProperties}
                onPointerEnter={() => setHoverId(d.id)}
                onPointerLeave={() => setHoverId(null)}
                onClick={() => document.getElementById(`story-${d.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              >
                <circle
                  r={d.r}
                  className="transition-[fill,opacity] duration-200"
                  fill={hot ? '#0E1A1A' : '#354443'}
                  opacity={on ? (hot ? 1 : 0.72) : 0.14}
                />
                {hot && (
                  <line x1={0} x2={0} y1={d.r} y2={AXIS_Y - d.y} className="stroke-stone-900" strokeWidth={1} strokeDasharray="2 2" />
                )}
              </g>
            );
          })}
        </svg>
        <p className="mt-1 font-mono-term text-[10px] text-stone-500">Dot area is impact. Hover a dot or a story to link them.</p>
      </section>

      {/* ---------- stream ---------- */}
      <ol className="divide-y divide-rule">
        {filtered.map((a, i) => {
          const hot = hoverId === a.id;
          return (
            <li
              id={`story-${a.id}`}
              key={a.id}
              onPointerEnter={() => setHoverId(a.id)}
              onPointerLeave={() => setHoverId(null)}
              className={`row-in grid grid-cols-1 lg:grid-cols-[150px_1fr_220px] gap-x-8 gap-y-4 px-6 lg:px-8 py-6 transition-colors duration-150 ${
                hot ? 'bg-panel/70' : ''
              }`}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              {/* meta */}
              <div className="font-mono-term text-[11px] leading-relaxed text-stone-500">
                <div className="text-stone-800">{a.timestamp}</div>
                <div>{a.source}</div>
                <div className="mt-2 text-stone-600">{a.primaryIssue}</div>
              </div>

              {/* body */}
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold leading-snug text-stone-900">{a.title}</h2>
                <p className="mt-1 font-dv text-[14px] text-stone-600">{a.titleHindi}</p>
                <p className="mt-3 text-[14px] leading-relaxed text-stone-700 max-w-[68ch]">{a.summary}</p>
                <p className="mt-3 text-[13px] leading-relaxed text-stone-600 max-w-[68ch] border-l-2 border-stone-300 pl-3">
                  <span className="font-mono-term text-[10px] uppercase tracking-[0.12em] text-stone-500 mr-2">Model read</span>
                  {a.pollImpactSummary}
                </p>
                {a.affectedConstituencies.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {a.affectedConstituencies.map((ac) => {
                      const { row, label, ac: realAc } = resolveSeat(ac);
                      const vacant = !row || isVacant(row);
                      return (
                        <button
                          key={ac}
                          onClick={() => openSeat(ac)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 border border-rule rounded-[3px] text-[12px] text-stone-800 hover:border-stone-500 transition-colors duration-150"
                        >
                          <span className="font-mono-term text-[10px] text-stone-500 tnum">{row ? String(realAc).padStart(3, '0') : '---'}</span>
                          {label}
                          {!vacant && row && (
                            <span className="font-mono-term text-[10px] font-medium" style={{ color: inkOfRoll(row.party) }}>
                              {row.party}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* reads */}
              <div className="flex flex-col gap-4">
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono-term text-[10px] uppercase tracking-[0.12em] text-stone-500">Sentiment</span>
                    <span className="font-mono-term text-[15px] text-stone-900 tnum">{signed(a.sentimentScore)}</span>
                  </div>
                  {/* diverging bar from the centre */}
                  <div className="mt-1.5 relative h-1.5 bg-stone-200 rounded-full overflow-hidden">
                    <span
                      className="bar-in absolute top-0 bottom-0 bg-stone-800"
                      style={
                        a.sentimentScore >= 0
                          ? { left: '50%', width: `${a.sentimentScore * 50}%` }
                          : { right: '50%', width: `${-a.sentimentScore * 50}%`, transformOrigin: 'right center' }
                      }
                    />
                    <span aria-hidden className="absolute top-0 bottom-0 left-1/2 w-px bg-stone-500" />
                  </div>
                </div>
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono-term text-[10px] uppercase tracking-[0.12em] text-stone-500">Impact</span>
                    <span className="font-mono-term text-[15px] text-stone-900 tnum">{a.impactMagnitude}/10</span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-10 gap-0.5" aria-hidden>
                    {Array.from({ length: 10 }, (_, k) => (
                      <span key={k} className={`h-1.5 rounded-[1px] ${k < a.impactMagnitude ? 'bg-stone-800' : 'bg-stone-200'}`} />
                    ))}
                  </div>
                </div>
                <dl className="grid grid-cols-[72px_1fr_28px] items-center gap-x-2 gap-y-1">
                  {EMOTIONS.map((e) => {
                    const v = a.emotionVector[e.key];
                    return (
                      <React.Fragment key={e.key}>
                        <dt className="text-[11px] text-stone-500">{e.label}</dt>
                        <dd className="h-1 bg-stone-200 rounded-full overflow-hidden">
                          <span className="bar-in block h-full bg-stone-600 rounded-full" style={{ width: `${Math.min(100, v)}%` }} />
                        </dd>
                        <dd className="font-mono-term text-[10px] text-stone-600 text-right tnum">{v}</dd>
                      </React.Fragment>
                    );
                  })}
                </dl>
                <button
                  onClick={() => onInspectInGraph(a.id)}
                  className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border border-stone-900 text-stone-900 rounded-[3px] hover:bg-stone-900 hover:text-paper transition-colors duration-150"
                >
                  <Network size={13} strokeWidth={1.75} />
                  Trace in graph
                  <ArrowUpRight size={13} strokeWidth={1.75} />
                </button>
              </div>
            </li>
          );
        })}
        {filtered.length === 0 && (
          <li className="px-8 py-16 text-center text-sm text-stone-500">
            No story matches. <button className="underline underline-offset-2 text-stone-800" onClick={() => { setQuery(''); setIssue('All'); }}>Clear filters</button>
          </li>
        )}
      </ol>
    </div>
  );
};
