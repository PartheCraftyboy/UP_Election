/*
 * Statewide pulse. The house as it sits (the real roll call, mlas2026.ts) set
 * against the projection model (upConstituencies.ts), drawn as one 403-seat
 * hemicycle so the change is a movement, not a pair of numbers.
 *
 * Every figure here is computed. The old cards carried hand-typed deltas
 * ("-18 to -24") that disagreed with the totals printed beside them.
 *
 * Hemicycle geometry: R concentric rows between r0 and 1. Row i holds seats in
 * proportion to its arc length (pi * r_i), so dot spacing is equal across the
 * chamber. Slots are sorted by angle, left to right, and filled bloc by bloc,
 * which makes every bloc a contiguous wedge. Because 403 is odd, seat 202, the
 * majority, sits exactly on the vertical: whoever crosses the centre line governs.
 *
 * Each dot is keyed by AC number, so switching views moves each seat from its
 * slot in one house to its slot in the other along a straight CSS transform,
 * delayed by its target angle so the chamber refills as a sweep.
 */
import React, { useMemo, useState } from 'react';
import { Constituency, PoliticalParty, UPRegion } from '../types';
import { PARTY_COLORS } from '../data/upConstituencies';
import { MLAS_2026, isVacant } from '../data/mlas2026';
import { modelForRollAc } from '../data/seatJoin';
import { ArrowUpRight } from 'lucide-react';

interface StatewidePulseProps {
  allConstituencies: Constituency[];
  onSelectConstituency: (constituency: Constituency) => void;
}

/* ---------------- blocs ---------------- */

type Bloc = 'INDIA' | 'BSP' | 'Others' | 'Vacant' | 'NDA';
/** Left to right across the chamber: opposition left, treasury right. */
const BLOC_ORDER: Bloc[] = ['INDIA', 'BSP', 'Others', 'Vacant', 'NDA'];
const BLOC_LABEL: Record<Bloc, string> = {
  NDA: 'NDA',
  INDIA: 'INDIA (SP+)',
  BSP: 'BSP',
  Others: 'Others',
  Vacant: 'Vacant'
};
const BLOC_FLAG: Record<Bloc, string> = {
  NDA: '#FF9933',
  INDIA: '#FF2222',
  BSP: '#22409A',
  Others: '#BE185D',
  Vacant: '#B0BEBC'
};
const BLOC_INK: Record<Bloc, string> = {
  NDA: '#A25100',
  INDIA: '#D20000',
  BSP: '#22409A',
  Others: '#BE185D',
  Vacant: '#536363'
};

const NDA_PARTIES = new Set(['BJP', 'RLD', 'AD(S)', 'NISHAD', 'SBSP']);
const INDIA_PARTIES = new Set(['SP', 'INC']);

const blocOfModel = (p: PoliticalParty): Bloc =>
  NDA_PARTIES.has(p) ? 'NDA' : INDIA_PARTIES.has(p) ? 'INDIA' : p === 'BSP' ? 'BSP' : 'Others';

const blocOfRoll = (alliance: string, vacant: boolean): Bloc =>
  vacant ? 'Vacant' : alliance === 'NDA' ? 'NDA' : alliance === 'INDIA (SP+)' ? 'INDIA' : 'Others';

const ROLL_TO_PARTY: Record<string, PoliticalParty> = { 'JD(L)': 'Jansatta Dal' };
const flagOfParty = (p: string) =>
  p === 'Vacant' ? '#B0BEBC' : p === 'AD(K)' ? '#8B6CC1' : PARTY_COLORS[(ROLL_TO_PARTY[p] ?? p) as PoliticalParty]?.flag ?? '#A4B3B2';

/* ---------------- hemicycle ---------------- */

const TOTAL = 403;
const MAJORITY = 202;
const VB_W = 800;
const VB_H = 452;
const CX = VB_W / 2;
const CY = 430;
const SCALE = 384;
const ROWS = 12;
const R0 = 0.36;

interface Slot {
  x: number;
  y: number;
  theta: number;
  delay: number;
}

const SLOTS: { slots: Slot[]; dot: number } = (() => {
  const radii = Array.from({ length: ROWS }, (_, i) => R0 + ((1 - R0) * i) / (ROWS - 1));
  const sum = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.floor((TOTAL * r) / sum));
  // Hand the rounding remainder to the outer rows, which have the most room.
  let rest = TOTAL - counts.reduce((a, b) => a + b, 0);
  for (let i = ROWS - 1; rest > 0; i = (i - 1 + ROWS) % ROWS, rest--) counts[i]++;

  const slots: Slot[] = [];
  let minSpacing = Infinity;
  radii.forEach((r, i) => {
    const n = counts[i];
    minSpacing = Math.min(minSpacing, (Math.PI * r) / n, (1 - R0) / (ROWS - 1));
    for (let j = 0; j < n; j++) {
      const theta = Math.PI - (Math.PI * (j + 0.5)) / n;
      slots.push({ x: CX + SCALE * r * Math.cos(theta), y: CY - SCALE * r * Math.sin(theta), theta, delay: 0 });
    }
  });
  // Left to right by angle; ties broken inner row first so wedges fill cleanly.
  slots.sort((a, b) => b.theta - a.theta || Math.hypot(a.x - CX, a.y - CY) - Math.hypot(b.x - CX, b.y - CY));
  slots.forEach((s) => (s.delay = Math.round(((Math.PI - s.theta) / Math.PI) * 420)));
  return { slots, dot: (minSpacing * SCALE) / 2 - 0.9 };
})();

type View = 'now' | 'model';

/* ---------------- component ---------------- */

export const StatewidePulse: React.FC<StatewidePulseProps> = ({ allConstituencies, onSelectConstituency }) => {
  const [view, setView] = useState<View>('model');
  const [hoverAc, setHoverAc] = useState<number | null>(null);

  /** One record per seat carrying both houses. */
  const seats = useMemo(
    () =>
      MLAS_2026.map((row) => {
        const vacant = isVacant(row);
        const model = modelForRollAc(row.ac);
        // A seat the model has no row for keeps its sitting party: no change assumed.
        const proj = model?.projectedWinner2027 ?? ((vacant ? 'OTH' : row.party) as PoliticalParty);
        return {
          ac: row.ac,
          seat: row.seat,
          district: row.district,
          nowParty: vacant ? 'Vacant' : row.party,
          nowBloc: blocOfRoll(row.alliance, vacant),
          modelParty: proj as string,
          modelBloc: blocOfModel(proj)
        };
      }),
    [allConstituencies]
  );

  /** AC -> slot index, for each house. Blocs left to right, then party size, then AC. */
  const layout = useMemo(() => {
    const place = (blocOf: (s: (typeof seats)[number]) => Bloc, partyOf: (s: (typeof seats)[number]) => string) => {
      const partySize = new Map<string, number>();
      seats.forEach((s) => partySize.set(partyOf(s), (partySize.get(partyOf(s)) ?? 0) + 1));
      const ordered = [...seats].sort(
        (a, b) =>
          BLOC_ORDER.indexOf(blocOf(a)) - BLOC_ORDER.indexOf(blocOf(b)) ||
          // Inside the treasury the largest party sits furthest right; mirrored for the opposition.
          (blocOf(a) === 'NDA' ? 1 : -1) * ((partySize.get(partyOf(a)) ?? 0) - (partySize.get(partyOf(b)) ?? 0)) ||
          partyOf(a).localeCompare(partyOf(b)) ||
          a.ac - b.ac
      );
      const map = new Map<number, number>();
      ordered.forEach((s, i) => map.set(s.ac, i));
      return map;
    };
    return {
      now: place((s) => s.nowBloc, (s) => s.nowParty),
      model: place((s) => s.modelBloc, (s) => s.modelParty)
    };
  }, [seats]);

  const tallies = useMemo(() => {
    const count = (key: 'nowBloc' | 'modelBloc') => {
      const m = new Map<Bloc, number>();
      seats.forEach((s) => m.set(s[key], (m.get(s[key]) ?? 0) + 1));
      return m;
    };
    return { now: count('nowBloc'), model: count('modelBloc') };
  }, [seats]);

  const flips = useMemo(() => seats.filter((s) => s.nowBloc !== s.modelBloc && s.nowBloc !== 'Vacant').length, [seats]);

  /* ---------- regions (model on both sides: the roll call carries no region) ---------- */
  const regions = useMemo(() => {
    const order: UPRegion[] = ['Western UP', 'Rohilkhand', 'Braj', 'Awadh', 'Purvanchal', 'Bundelkhand'];
    return order
      .map((region) => {
        const list = allConstituencies.filter((c) => c.region === region);
        const nda22 = list.filter((c) => blocOfModel(c.mlaParty) === 'NDA').length;
        const nda27 = list.filter((c) => blocOfModel(c.projectedWinner2027) === 'NDA').length;
        const ind27 = list.filter((c) => blocOfModel(c.projectedWinner2027) === 'INDIA').length;
        return { region, total: list.length, nda22, nda27, ind27, other27: list.length - nda27 - ind27 };
      })
      .filter((r) => r.total > 0);
  }, [allConstituencies]);

  const mood = useMemo(() => {
    const n = allConstituencies.length || 1;
    const avg = (f: (c: Constituency) => number) => Math.round(allConstituencies.reduce((a, c) => a + f(c), 0) / n);
    return [
      { label: 'Anti-incumbency', value: avg((c) => c.emotions.antiIncumbency) },
      { label: 'Development approval', value: avg((c) => c.emotions.developmentSatisfaction) },
      { label: 'Law and order trust', value: avg((c) => c.emotions.lawAndOrderTrust) },
      { label: 'Youth discontent', value: avg((c) => c.emotions.youthDiscontent) }
    ];
  }, [allConstituencies]);

  const tossUps = useMemo(
    () =>
      allConstituencies
        .filter((c) => c.status2027 === 'Toss-up / Battleground' || c.status2027 === 'Probable Flip')
        .sort((a, b) => a.margin2022 - b.margin2022)
        .slice(0, 10),
    [allConstituencies]
  );

  const current = tallies[view];
  const nda = current.get('NDA') ?? 0;
  const lead = nda - MAJORITY + 1;
  const hovered = hoverAc != null ? seats[hoverAc - 1] : null;

  return (
    <div className="h-full overflow-y-auto bg-paper">
      {/* ---------- header ---------- */}
      <header className="px-6 lg:px-8 pt-7 pb-6 border-b border-rule">
        <p className="font-mono-term text-[10px] uppercase tracking-[0.18em] text-stone-500">( C ) &nbsp;Statewide pulse</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-[32px] leading-[1.05] text-stone-900">
              NDA at <span className="font-mono-term tnum">{nda}</span>,{' '}
              <em className="font-normal italic text-stone-600">{lead > 0 ? `${lead} past` : `${-lead + 1} short of`}</em> the line.
            </h1>
            <p className="mt-2 text-sm text-stone-500 max-w-2xl leading-relaxed">
              {view === 'now'
                ? 'The house as it sits, from the roll call. Hover any seat; the centre line is seat 202.'
                : `The projection model's 2027 house. ${flips} seats change bloc against the sitting roll. A model output, not a poll.`}
            </p>
          </div>
          <div role="tablist" aria-label="House" className="inline-flex border border-rule rounded-[3px]">
            {(
              [
                ['now', 'Sitting house'],
                ['model', '2027 model']
              ] as [View, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={view === k}
                onClick={() => setView(k)}
                className={`px-3.5 py-1.5 text-[12px] font-medium border-r border-rule last:border-r-0 transition-colors duration-200 ${
                  view === k ? 'bg-stone-900 text-paper' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* ---------- chamber ---------- */}
      <section className="grid grid-cols-1 xl:grid-cols-[1fr_300px] border-b border-rule">
        <div className="relative px-6 lg:px-8 pt-6 pb-4">
          <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="w-full h-auto max-h-[56vh]" role="img" aria-label={`Hemicycle of 403 seats, NDA ${nda}`}>
            {/* majority line */}
            <line x1={CX} x2={CX} y1={CY - SCALE - 14} y2={CY - SCALE * R0 + 18} className="stroke-stone-900" strokeWidth="1" strokeDasharray="3 3" />
            <text x={CX} y={CY - SCALE - 20} textAnchor="middle" className="fill-stone-600 font-mono-term" fontSize="10">
              {MAJORITY}
            </text>
            <g onPointerLeave={() => setHoverAc(null)}>
              {seats.map((s) => {
                const slot = SLOTS.slots[layout[view].get(s.ac)!];
                const party = view === 'now' ? s.nowParty : s.modelParty;
                const isHover = hoverAc === s.ac;
                return (
                  <circle
                    key={s.ac}
                    r={SLOTS.dot}
                    cx={0}
                    cy={0}
                    className="hemi-seat"
                    onPointerEnter={() => setHoverAc(s.ac)}
                    onClick={() => {
                      const c = modelForRollAc(s.ac);
                      if (c) onSelectConstituency(c);
                    }}
                    style={
                      {
                        transform: `translate(${slot.x.toFixed(2)}px, ${slot.y.toFixed(2)}px)`,
                        fill: flagOfParty(party),
                        stroke: isHover ? '#0E1A1A' : 'transparent',
                        '--d': `${slot.delay}ms`,
                        '--rise': `${Math.round(slot.delay * 1.4)}ms`
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </g>
            {/* centre readout */}
            <text x={CX} y={CY - 46} textAnchor="middle" className="fill-stone-900 font-mono-term tnum" fontSize="44">
              {hovered ? String(hovered.ac).padStart(3, '0') : nda}
            </text>
            <text x={CX} y={CY - 22} textAnchor="middle" className="fill-stone-500" fontSize="12">
              {hovered ? `${hovered.seat}, ${hovered.district}` : 'NDA seats'}
            </text>
            {hovered && (
              <text x={CX} y={CY - 4} textAnchor="middle" className="font-mono-term" fontSize="11" fill={BLOC_INK[view === 'now' ? hovered.nowBloc : hovered.modelBloc]}>
                {view === 'now' ? hovered.nowParty : hovered.modelParty}
                {hovered.nowBloc !== hovered.modelBloc ? `  (sits ${hovered.nowParty}, model ${hovered.modelParty})` : ''}
              </text>
            )}
          </svg>
        </div>

        {/* bloc tally */}
        <aside className="border-t xl:border-t-0 xl:border-l border-rule bg-panel p-6">
          <div className="font-mono-term text-[10px] uppercase tracking-[0.14em] text-stone-500">Blocs &middot; seats</div>
          <ul className="mt-4 space-y-4">
            {(['NDA', 'INDIA', 'BSP', 'Others', 'Vacant'] as Bloc[]).map((b, i) => {
              const n = current.get(b) ?? 0;
              const other = tallies[view === 'now' ? 'model' : 'now'].get(b) ?? 0;
              const delta = view === 'model' ? n - other : 0;
              if (n === 0 && other === 0) return null;
              return (
                <li key={b}>
                  <div className="flex items-baseline gap-2">
                    <span className="w-2.5 h-2.5 rounded-[2px] shrink-0 translate-y-[-1px]" style={{ background: BLOC_FLAG[b] }} aria-hidden />
                    <span className="text-[13px] font-medium" style={{ color: BLOC_INK[b] }}>
                      {BLOC_LABEL[b]}
                    </span>
                    <span className="ml-auto font-mono-term text-[22px] leading-none text-stone-900 tnum">{n}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="flex-1 h-1.5 bg-stone-200 rounded-full overflow-hidden">
                      <span
                        key={view}
                        className="bar-in block h-full rounded-full"
                        style={{ width: `${(n / TOTAL) * 100}%`, background: BLOC_FLAG[b], animationDelay: `${i * 60}ms` }}
                      />
                    </span>
                    <span className="w-14 text-right font-mono-term text-[11px] tnum text-stone-500">
                      {view === 'model' && delta !== 0 ? (delta > 0 ? `+${delta}` : `${delta}`) : ''}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-[11px] leading-relaxed text-stone-500">
            {view === 'model' ? 'Change is against the sitting house.' : 'Sitting house from uttar_pradesh_mlas_2026.csv.'} Majority is {MAJORITY} of {TOTAL}.
          </p>
        </aside>
      </section>

      {/* ---------- regions + mood ---------- */}
      <section className="grid grid-cols-1 xl:grid-cols-[1fr_300px] border-b border-rule">
        <div className="px-6 lg:px-8 py-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold text-stone-900">Six regions, 2027 model</h2>
            <span className="font-mono-term text-[10px] text-stone-500">Tick marks the NDA&rsquo;s sitting count</span>
          </div>
          <ul className="mt-5 space-y-4">
            {regions.map((r, i) => {
              const swing = r.nda27 - r.nda22;
              return (
                <li key={r.region} className="grid grid-cols-[110px_1fr_88px] items-center gap-4">
                  <div>
                    <div className="text-[13px] text-stone-900">{r.region}</div>
                    <div className="font-mono-term text-[10px] text-stone-500 tnum">{r.total} seats</div>
                  </div>
                  <div className="relative">
                    <div className="flex h-2.5 rounded-[2px] overflow-hidden bg-stone-200">
                      <span className="bar-in h-full" style={{ width: `${(r.nda27 / r.total) * 100}%`, background: BLOC_FLAG.NDA, animationDelay: `${i * 70}ms` }} />
                      <span className="flex-1" />
                      <span className="bar-in h-full origin-right" style={{ width: `${(r.ind27 / r.total) * 100}%`, background: BLOC_FLAG.INDIA, animationDelay: `${i * 70}ms`, transformOrigin: 'right center' }} />
                    </div>
                    <span aria-hidden className="absolute -top-1 -bottom-1 w-px bg-stone-900" style={{ left: `${(r.nda22 / r.total) * 100}%` }} />
                    <div className="mt-1.5 flex justify-between font-mono-term text-[10px] tnum">
                      <span style={{ color: BLOC_INK.NDA }}>NDA {r.nda27}</span>
                      <span style={{ color: BLOC_INK.INDIA }}>SP+ {r.ind27}</span>
                    </div>
                  </div>
                  <div className={`text-right font-mono-term text-[13px] tnum ${swing < 0 ? 'text-[#D20000]' : swing > 0 ? 'text-[#006400]' : 'text-stone-500'}`}>
                    {swing > 0 ? `+${swing}` : swing}
                    <span className="block text-[10px] text-stone-500">NDA seats</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="border-t xl:border-t-0 xl:border-l border-rule bg-panel p-6">
          <div className="font-mono-term text-[10px] uppercase tracking-[0.14em] text-stone-500">Mood &middot; model index</div>
          <ul className="mt-4 space-y-4">
            {mood.map((m, i) => (
              <li key={m.label}>
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="text-stone-700">{m.label}</span>
                  <span className="font-mono-term text-stone-900 tnum">{m.value}</span>
                </div>
                <div className="mt-1.5 relative h-1.5 bg-stone-200 rounded-full overflow-hidden">
                  <span className="bar-in block h-full rounded-full bg-stone-700" style={{ width: `${m.value}%`, animationDelay: `${i * 60}ms` }} />
                  <span aria-hidden className="absolute top-0 bottom-0 left-1/2 w-px bg-paper" />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[11px] leading-relaxed text-stone-500">Seat-weighted means of the model&rsquo;s 0 to 100 indices. The notch marks 50.</p>
        </aside>
      </section>

      {/* ---------- toss-ups ---------- */}
      <section className="px-6 lg:px-8 py-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold text-stone-900">Closest seats the model calls open</h2>
          <span className="font-mono-term text-[10px] text-stone-500">Sorted by 2022 margin</span>
        </div>
        <div className="mt-4 border-t border-rule">
          <div className="hidden md:grid grid-cols-[56px_1.4fr_1fr_80px_1.2fr_96px_24px] gap-4 py-2 font-mono-term text-[10px] uppercase tracking-[0.12em] text-stone-500 border-b border-rule">
            <span>AC</span>
            <span>Seat</span>
            <span>District</span>
            <span>Holds</span>
            <span>Model call</span>
            <span className="text-right">Margin</span>
            <span />
          </div>
          {tossUps.map((c, i) => {
            const ink = PARTY_COLORS[c.mlaParty]?.hex ?? '#536363';
            return (
              <button
                key={c.acNumber}
                onClick={() => onSelectConstituency(c)}
                className="row-in group w-full grid grid-cols-[56px_1fr_80px] md:grid-cols-[56px_1.4fr_1fr_80px_1.2fr_96px_24px] gap-4 items-center py-3 border-b border-rule text-left hover:bg-panel/70 transition-colors duration-150"
                style={{ animationDelay: `${i * 35}ms` }}
              >
                <span className="font-mono-term text-[12px] text-stone-500 tnum">{String(c.acNumber).padStart(3, '0')}</span>
                <span className="text-[14px] text-stone-900 truncate">{c.name}</span>
                <span className="hidden md:block text-[13px] text-stone-600 truncate">{c.district}</span>
                <span className="font-mono-term text-[12px] font-medium" style={{ color: ink }}>
                  {c.mlaParty}
                </span>
                <span className="hidden md:block text-[13px] text-stone-700">{c.status2027}</span>
                <span className="hidden md:block text-right font-mono-term text-[13px] text-stone-900 tnum">
                  {new Intl.NumberFormat('en-IN').format(c.margin2022)}
                </span>
                <ArrowUpRight size={14} strokeWidth={1.75} className="hidden md:block text-stone-400 group-hover:text-stone-900 transition-colors duration-150" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
