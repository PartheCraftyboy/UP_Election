/*
 * Seat dossier. Two blocks, never mixed: what the roll call records (fact)
 * and what the projection model estimates. The old drawer printed modelled
 * margins and caste shares in the same voice as the member's name.
 *
 * Motion: the drawer slides on a transform with a slight overshoot curve and
 * the scrim fades; Esc and the scrim both close it. Bars grow from zero on
 * open so the estimate reads as a quantity, not a decoration.
 */
import React, { useEffect, useRef } from 'react';
import { Constituency, NewsArticle } from '../types';
import { PARTY_COLORS } from '../data/upConstituencies';
import { MLAS_2026, isVacant } from '../data/mlas2026';
import { ArrowUpRight, X } from 'lucide-react';

interface ConstituencyDossierProps {
  constituency: Constituency | null;
  onClose: () => void;
  newsArticles: NewsArticle[];
  onSelectNews: (newsId: string) => void;
}

const nf = new Intl.NumberFormat('en-IN');
const fmtDate = (iso: string) =>
  iso ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : '';

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="font-mono-term text-[10px] uppercase tracking-[0.14em] text-stone-500">{children}</div>
);

const Meter = ({ label, value, delay }: { label: string; value: number; delay: number }) => (
  <li>
    <div className="flex items-baseline justify-between text-[13px]">
      <span className="text-stone-700">{label}</span>
      <span className="font-mono-term text-stone-900 tnum">{value}</span>
    </div>
    <div className="mt-1.5 relative h-1.5 bg-stone-200 rounded-full overflow-hidden">
      <span className="bar-in block h-full rounded-full bg-stone-700" style={{ width: `${Math.min(100, value)}%`, animationDelay: `${delay}ms` }} />
      <span aria-hidden className="absolute top-0 bottom-0 left-1/2 w-px bg-paper" />
    </div>
  </li>
);

export const ConstituencyDossier: React.FC<ConstituencyDossierProps> = ({ constituency, onClose, newsArticles, onSelectNews }) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!constituency) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [constituency, onClose]);

  if (!constituency) return null;

  const c = constituency;
  const row = MLAS_2026[c.acNumber - 1];
  const vacant = !row || isVacant(row);
  const ink = PARTY_COLORS[c.mlaParty]?.hex ?? '#536363';
  const flag = PARTY_COLORS[c.mlaParty]?.flag ?? '#A4B3B2';
  const projInk = PARTY_COLORS[c.projectedWinner2027]?.hex ?? '#536363';
  const projFlag = PARTY_COLORS[c.projectedWinner2027]?.flag ?? '#A4B3B2';
  const holds = c.projectedWinner2027 === c.mlaParty;
  const news = newsArticles.filter((n) => n.affectedConstituencies.includes(c.acNumber));

  const d = c.demographics;
  const social = [
    { label: 'SC', v: d.scPercentage, fill: '#354443' },
    { label: 'OBC', v: d.obcPercentage, fill: '#68807F' },
    { label: 'Muslim', v: d.muslimPercentage, fill: '#93A6A5' },
    { label: 'Upper caste', v: d.upperCastePercentage, fill: '#B0BEBC' }
  ];
  const socialTotal = social.reduce((a, s) => a + s.v, 0) || 1;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`Dossier, ${c.name}`}>
      <button aria-label="Close dossier" tabIndex={-1} onClick={onClose} className="dossier-scrim absolute inset-0 bg-stone-900/20 cursor-default" />

      <aside className="dossier-panel absolute inset-y-0 right-0 w-full sm:w-[480px] bg-paper border-l border-rule flex flex-col">
        {/* header */}
        <header className="px-6 pt-6 pb-5 border-b border-rule">
          <div className="flex items-start justify-between">
            <div className="font-mono-term text-[40px] leading-none text-stone-900 tnum tracking-tight">
              {String(c.acNumber).padStart(3, '0')}
            </div>
            <button ref={closeRef} onClick={onClose} aria-label="Close dossier" className="p-1.5 -mr-1.5 text-stone-500 hover:text-stone-900 rounded-[3px]">
              <X size={17} strokeWidth={1.75} />
            </button>
          </div>
          <h2 className="mt-3 text-[26px] font-semibold leading-tight text-stone-900">{c.name}</h2>
          <p className="font-dv text-[14px] text-stone-600">{c.nameHindi}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 font-mono-term text-[11px] text-stone-500">
            <span>{c.district} district</span>
            <span>&middot;</span>
            <span>{c.region}</span>
            {c.isReserved !== 'GEN' && (
              <>
                <span>&middot;</span>
                <span className="text-stone-800">{c.isReserved} reserved</span>
              </>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          {/* ---------- fact ---------- */}
          <section className="px-6 py-5 border-b border-rule">
            <Label>From the roll call</Label>
            <dl className="mt-4 grid grid-cols-[96px_1fr] gap-y-2.5 text-[14px]">
              <dt className="text-stone-500">Member</dt>
              <dd className="text-stone-900 font-medium">{vacant ? 'Vacant' : c.currentMla}</dd>
              <dt className="text-stone-500">Party</dt>
              <dd className="flex items-center gap-2">
                <span aria-hidden className="w-2.5 h-2.5 rounded-[2px]" style={{ background: flag }} />
                <span className="font-mono-term text-[13px] font-medium" style={{ color: ink }}>
                  {vacant ? 'VACANT' : row.party}
                </span>
                {!vacant && <span className="text-[12px] text-stone-500">{row.alliance}</span>}
              </dd>
              {row?.office && (
                <>
                  <dt className="text-stone-500">Office</dt>
                  <dd className="text-stone-900">{row.office}</dd>
                </>
              )}
              {row?.joined && (
                <>
                  <dt className="text-stone-500">Seated</dt>
                  <dd className="font-mono-term text-[13px] text-stone-800 tnum">
                    {fmtDate(row.joined)}
                    {row.joined !== '2022-03-10' && <span className="ml-2 text-stone-500">by-election</span>}
                  </dd>
                </>
              )}
            </dl>
          </section>

          {/* ---------- model: call ---------- */}
          <section className="px-6 py-5 border-b border-rule bg-panel">
            <div className="flex items-baseline justify-between">
              <Label>Model estimates</Label>
              <span className="font-mono-term text-[10px] text-stone-500">Not measured</span>
            </div>

            <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div>
                <div className="text-[11px] text-stone-500">Holds</div>
                <div className="mt-1 flex items-center gap-2">
                  <span aria-hidden className="w-2.5 h-2.5 rounded-[2px]" style={{ background: flag }} />
                  <span className="font-mono-term text-[15px] font-medium" style={{ color: ink }}>
                    {c.mlaParty}
                  </span>
                </div>
              </div>
              <svg width="40" height="12" viewBox="0 0 40 12" aria-hidden className="text-stone-500">
                <path d="M0 6h36M31 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <div>
                <div className="text-[11px] text-stone-500">2027 call</div>
                <div className="mt-1 flex items-center gap-2">
                  <span aria-hidden className="w-2.5 h-2.5 rounded-[2px]" style={{ background: projFlag }} />
                  <span className="font-mono-term text-[15px] font-medium" style={{ color: projInk }}>
                    {c.projectedWinner2027}
                  </span>
                  {!holds && <span className="text-[11px] text-stone-800 border border-stone-400 rounded-[2px] px-1">flip</span>}
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-baseline justify-between text-[13px]">
              <span className="text-stone-700">{c.status2027}</span>
              <span className="font-mono-term text-stone-900 tnum">
                momentum {c.momentumScore > 0 ? '+' : ''}
                {c.momentumScore}
              </span>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-px bg-rule border border-rule rounded-[3px] overflow-hidden">
              {(
                [
                  ['2022 margin', nf.format(c.margin2022)],
                  ['Winner votes', nf.format(c.winnerVotes2022)],
                  ['Runner-up', c.runnerUpParty],
                  ['Electorate', nf.format(d.totalVoters)]
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="bg-panel px-3 py-2">
                  <dt className="text-[11px] text-stone-500">{k}</dt>
                  <dd className="font-mono-term text-[15px] text-stone-900 tnum">{v}</dd>
                </div>
              ))}
            </dl>

            <ul className="mt-6 space-y-3.5">
              <Meter label="Anti-incumbency" value={c.emotions.antiIncumbency} delay={0} />
              <Meter label="Development approval" value={c.emotions.developmentSatisfaction} delay={50} />
              <Meter label="Law and order trust" value={c.emotions.lawAndOrderTrust} delay={100} />
              <Meter label="Caste polarisation" value={c.emotions.castePolarization} delay={150} />
              <Meter label="Youth discontent" value={c.emotions.youthDiscontent} delay={200} />
            </ul>

            <div className="mt-6">
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="text-stone-700">Social composition</span>
                <span className="font-mono-term text-[11px] text-stone-500 tnum">
                  literacy {d.literacyRate}% &middot; rural {d.ruralPercentage}%
                </span>
              </div>
              <div className="mt-2 flex h-2.5 rounded-[2px] overflow-hidden bg-stone-200">
                {social.map((s, i) => (
                  <span
                    key={s.label}
                    title={`${s.label} ${s.v}%`}
                    className="bar-in h-full"
                    style={{ width: `${(s.v / socialTotal) * 100}%`, background: s.fill, animationDelay: `${i * 60}ms` }}
                  />
                ))}
              </div>
              <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1">
                {social.map((s) => (
                  <li key={s.label} className="flex items-center gap-1.5 text-[11px] text-stone-600">
                    <span aria-hidden className="w-2 h-2 rounded-[1px]" style={{ background: s.fill }} />
                    {s.label}
                    <span className="ml-auto font-mono-term text-stone-900 tnum">{s.v}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] text-stone-600">{d.keyCasteFactor}</p>
            </div>

            <p className="mt-5 text-[13px] text-stone-700 border-l-2 border-stone-300 pl-3">
              <span className="font-mono-term text-[10px] uppercase tracking-[0.12em] text-stone-500 mr-2">Ground issue</span>
              {c.keyLocalIssue}
            </p>
          </section>

          {/* ---------- news ---------- */}
          <section className="px-6 py-5">
            <Label>Stories naming this seat &middot; {news.length}</Label>
            {news.length ? (
              <ul className="mt-3 divide-y divide-rule border-y border-rule">
                {news.map((n) => (
                  <li key={n.id}>
                    <button onClick={() => onSelectNews(n.id)} className="group w-full text-left py-3 flex items-start gap-3 hover:bg-panel/60 transition-colors duration-150">
                      <span className="flex-1">
                        <span className="block text-[14px] leading-snug text-stone-900">{n.title}</span>
                        <span className="font-mono-term text-[10px] text-stone-500 tnum">
                          {n.source} &middot; {n.sentimentScore > 0 ? '+' : ''}
                          {n.sentimentScore.toFixed(2)}
                        </span>
                      </span>
                      <ArrowUpRight size={14} strokeWidth={1.75} className="mt-1 text-stone-400 group-hover:text-stone-900 transition-colors duration-150" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] text-stone-500">No story in the sample wire names this seat.</p>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
};
