import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { X, ExternalLink, Clock, Layers, ShieldCheck, CheckCircle2, GitCommitHorizontal, BookOpen, Sparkles, AlertTriangle } from 'lucide-react';
import { Article, AppMode } from '../../types';
import { formatTimeAgo } from '../../utils/formatters';
import { buildStoryTimeline } from '../../utils/storyTimeline';
import { getOutletBadge } from '../../utils/classifier';
import { analyzeClusterFraming } from '../../utils/framingDiff';

interface PerspectiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  primaryArticle: Article | null;
  relatedArticles: Article[];
  allModeArticles?: Article[];
  initialTab?: 'compare' | 'timeline';
  onSelectArticle?: (article: Article) => void;
  mode: AppMode;
  isDark: boolean;
}

export function PerspectiveModal({
  isOpen,
  onClose,
  primaryArticle,
  relatedArticles,
  allModeArticles = [],
  initialTab = 'compare',
  onSelectArticle,
  mode,
}: PerspectiveModalProps) {
  const [activeTab, setActiveTab] = useState<'compare' | 'timeline'>(initialTab);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab, primaryArticle?.id]);

  // Mobile Background Scroll Lock + Escape key close
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const timelineNodes = useMemo(() => {
    if (!primaryArticle) return [];
    return buildStoryTimeline(primaryArticle, relatedArticles, allModeArticles);
  }, [primaryArticle, relatedArticles, allModeArticles]);

  const reports = useMemo(
    () => (primaryArticle ? [primaryArticle, ...relatedArticles] : []),
    [primaryArticle, relatedArticles]
  );

  const [pair,setPair]=useState<number[]|null>(null)
  useEffect(()=>setPair(null),[primaryArticle?.id,isOpen])
  const allPerspectives=useMemo(()=>pair&&activeTab==='compare'&&reports[pair[0]]&&reports[pair[1]]?
    [reports[pair[0]],reports[pair[1]]]:reports,[pair,reports,activeTab])
  // Feature 5: Real Client-Side "Framing & Omission Diff" Engine
  const outletCount=new Set(allPerspectives.map(a=>a.src)).size;
  const framingDiff = useMemo(
    () => analyzeClusterFraming(allPerspectives),
    [allPerspectives]
  );

  if (!isOpen || !primaryArticle) return null;

  return (
    <div className="fixed inset-0 z-[100010] flex items-center justify-center p-2.5 sm:p-5 overflow-hidden overscroll-none select-none">
      {/* Dimmed backdrop with direct tap-to-close */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/85 backdrop-blur-md cursor-pointer"
        onClick={onClose}
      />

      {/* Modal Dialog Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="tap-surface relative w-full max-w-5xl max-h-[90dvh] sm:max-h-[88dvh] flex flex-col bg-[var(--surface-solid)] border border-[var(--border)] rounded-2xl shadow-2xl z-10 text-[var(--ink)] overflow-hidden select-text"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header with Unmissable Touch-Friendly Close Button */}
        <div className="flex flex-col gap-3 p-4 sm:p-6 pb-3.5 border-b border-[var(--border)] bg-[var(--surface-solid)] shrink-0 z-20">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] sm:text-[11px] font-bold tracking-widest uppercase ${
                  mode === 'world'
                    ? 'bg-blue-500/15 border border-blue-500/35 text-blue-400'
                    : 'bg-red-500/15 border border-red-500/35 text-red-500'
                }`}>
                  <Layers className="w-3.5 h-3.5 animate-pulse" />
                  <span>MULTI-WIRE INTELLIGENCE</span>
                </span>

                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 dark:text-emerald-400 font-mono text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{outletCount} {outletCount===1?'OUTLET':'OUTLETS'}</span>
                </span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl lg:text-3xl text-[var(--ink)] tracking-tight truncate">
                {activeTab === 'timeline' ? 'DEVELOPING STORY TIMELINE' : 'COMPARE COVERAGE & FRAMING'}
              </h2>
            </div>

            {/* Large 44x44px Touch Hitbox Close Button for Phones & Tablets */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Close Comparison Modal"
              className="shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-black/10 dark:bg-white/10 hover:bg-black/20 dark:hover:bg-white/20 active:scale-95 text-[var(--ink)] flex items-center justify-center transition-all cursor-pointer border border-[var(--border)] shadow-sm touch-manipulation z-30"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Interactive View Switcher: Side-by-Side Outlets vs. Developing Story Timeline */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('compare')}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                activeTab === 'compare'
                  ? mode === 'world'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                    : 'bg-[var(--accent)] text-white border-red-500 shadow-sm'
                  : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] border-[var(--border)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>REPORTS ({allPerspectives.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                activeTab === 'timeline'
                  ? mode === 'world'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                    : 'bg-[var(--accent)] text-white border-red-500 shadow-sm'
                  : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] border-[var(--border)]'
              }`}
            >
              <GitCommitHorizontal className="w-3.5 h-3.5" />
              <span>CHRONOLOGICAL TIMELINE ({timelineNodes.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 touch-pan-y touch-scroll scrollbar-thin">
          {activeTab==='compare' && <section className="headline-clock" aria-label="Publication times">
            <h3>How the headlines differ</h3>
            {reports.length>2&&<fieldset className="compare-pair">
              <button aria-pressed={!!pair} onClick={()=>setPair(pair?null:[0,1])}>{pair?'Show all reports':'Choose two reports'}</button>
              {pair&&pair.map((value,i)=><label key={i}>Report {i+1}
                <select value={value} onChange={e=>setPair(pair.map((v,k)=>k===i?Number(e.target.value):v))}>
                  {reports.map((a,j)=><option key={a.id} disabled={pair[1-i]===j} value={j}>{a.src} · {a.title}</option>)}
                </select>
              </label>)}
            </fieldset>}
            {[...allPerspectives].sort((a,b)=>+a.date- +b.date).map((a,i,sorted)=>
              <div key={a.id}>
                <small>{a.src} &middot; {new Date(a.date).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}
                  {i===0?' / Earliest in this group':' / +'+Math.round((+a.date- +sorted[0].date)/60000)+' min'}</small>
                <p>{a.title}</p>
              </div>)}
          </section>}
          {/* Wording comparison */}
          <div className="p-4 rounded-xl border border-[var(--border)] bg-black/[0.03] dark:bg-white/[0.02]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 shrink-0 mt-0.5">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-black uppercase tracking-wider text-emerald-500 dark:text-emerald-400">
                      {outletCount} {outletCount===1?'OUTLET':'OUTLETS'} COMPARED
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/20 dark:bg-white/10 text-[var(--ink-muted)] border border-[var(--border)]">
                      {timelineNodes.length} TIMELINE EVENTS TRACKED
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-muted)] mt-1 font-sans">
                    {activeTab === 'timeline'
                      ? 'Chronological narrative chain: how this developing story broke and evolved across the outlets sampled.'
                      : 'Matching words show how these reports are written. They cannot establish accuracy or editorial intent.'}
                  </p>
                </div>
              </div>

                {/* Dynamic Consensus Score Gauge Bar */}
                <div className="sm:text-right shrink-0">
                  <div className="font-mono text-[10px] text-[var(--ink-muted)] uppercase tracking-wider mb-1">
                    WORDING OVERLAP
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-24 sm:w-28 h-2 bg-black/20 dark:bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${framingDiff.agreementPct}%` }}
                      />
                    </div>
                    <span
                      className="font-mono text-xs font-bold text-[var(--ink)]"
                      title="Average pairwise overlap of figures, percentages, tickers and named entities in the sampled headlines/summaries"
                    >
                      {framingDiff.agreementPct > 0 ? `${framingDiff.agreementPct}%` : 'n/a'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Feature 5: Agreed Core Facts Strip */}
              {framingDiff.sharedFacts.length > 0 && (
                <div className="flex items-center gap-1.5 pt-2.5 pb-2 border-b border-[var(--border)]/60 flex-wrap">
                  <span className="text-[10px] font-mono font-black text-emerald-500 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>SHARED TERMS</span>
                  </span>
                  {framingDiff.sharedFacts.map((fact) => (
                    <span
                      key={fact}
                      className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300"
                    >
                      {fact}
                    </span>
                  ))}
                </div>
              )}

              {/* Quick Outlets Verified Strip */}
            <div className="flex items-center gap-1.5 pt-2.5 flex-wrap">
              <span className="text-[10px] font-mono font-bold text-[var(--ink-muted)] uppercase tracking-wider">
                REPORTING DESKS:
              </span>
              {Array.from(new Set(timelineNodes.map(n => n.article.src))).map((srcName) => (
                <span
                  key={srcName}
                  className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-black/10 dark:bg-white/10 border border-[var(--border)] text-[var(--ink)]"
                >
                  {srcName}
                </span>
              ))}
            </div>
          </div>

          {activeTab === 'timeline' ? (
            /* Feature 4: Chronological Developing Story Timeline View */
            <div className="relative pl-5 sm:pl-7 space-y-4 before:content-[''] before:absolute before:left-[9px] sm:before:left-[13px] before:top-3 before:bottom-3 before:w-0.5 before:bg-gradient-to-b before:from-emerald-500 before:via-amber-500 before:to-[var(--accent)]">
              {timelineNodes.map((node, idx) => {
                const outlet = getOutletBadge(node.article.src);
                return (
                  <div
                    key={node.article.id || idx}
                    className={`relative p-4 sm:p-5 rounded-xl border transition-all ${
                      node.isCurrent
                        ? mode === 'world'
                          ? 'bg-blue-950/20 border-blue-500/45 shadow-lg'
                          : 'bg-red-950/20 border-red-500/45 shadow-lg'
                        : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    {/* Timeline Node Dot */}
                    <span
                      className={`absolute -left-[25px] sm:-left-[29px] top-5 w-3.5 h-3.5 rounded-full border-2 border-[var(--surface-solid)] ${
                        node.isOrigin
                          ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]'
                          : node.isLatest
                            ? 'bg-[var(--accent)] shadow-[0_0_8px_rgba(239,68,68,0.6)]'
                            : 'bg-amber-400'
                      }`}
                    />

                    {/* Top Meta Row */}
                    <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 mb-2.5 border-b border-[var(--border)]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-black uppercase tracking-wider ${
                          node.isOrigin
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : node.isLatest
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}>
                          {node.stageLabel}
                        </span>

                        {node.deltaFromPrev && (
                          <span className="px-2 py-0.5 rounded bg-black/15 dark:bg-white/10 font-mono text-[10px] font-bold text-[var(--ink-muted)]">
                            ⏱ {node.deltaFromPrev}
                          </span>
                        )}

                        <span className="font-mono text-xs font-bold text-[var(--ink)] flex items-center gap-1">
                          <span>{outlet.flag}</span>
                          <span>{outlet.name.toUpperCase()}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--ink-muted)]">
                        <span className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/5 border border-[var(--border)]">
                          {node.utcTimeStr}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 opacity-60" />
                          {formatTimeAgo(node.article.date)}
                        </span>
                      </div>
                    </div>

                    {/* Headline */}
                    <h3 className="font-sans font-bold text-sm sm:text-base text-[var(--ink)] leading-snug mb-2">
                      {node.article.title}
                    </h3>

                    {node.article.snippet && (
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed mb-3 font-sans line-clamp-2">
                        {node.article.snippet}
                      </p>
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-2 pt-2">
                      {onSelectArticle && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectArticle(node.article);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)] text-[11px] font-mono font-bold text-[var(--ink)] flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>OPEN IN READER</span>
                        </button>
                      )}
                      <a
                        href={node.article.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)] text-[11px] font-mono font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center gap-1.5 transition-all"
                      >
                        <span>SOURCE WIRE</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Side-by-Side Outlets Grid */
            <div className={`grid grid-cols-1 ${
              allPerspectives.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
            } gap-4`}>
              {allPerspectives.map((art, index) => {
                const isPrimary = index === 0;
                const analysis = framingDiff.byArticleId[art.id];
                const outlet = getOutletBadge(art.src);

                return (
                  <div
                    key={art.id || index}
                    className={`flex flex-col justify-between p-4 sm:p-5 rounded-xl border transition-all ${
                      isPrimary
                        ? mode === 'world'
                          ? 'bg-blue-950/20 border-blue-500/40 shadow-lg shadow-blue-500/5'
                          : 'bg-red-950/20 border-red-500/40 shadow-lg shadow-red-500/5'
                        : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div>
                      {/* Outlet & Timestamp header */}
                      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--border)] gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm shrink-0">{outlet.flag}</span>
                          <span className={`font-mono text-xs font-black tracking-wider uppercase px-2 py-0.5 rounded truncate ${
                            isPrimary
                              ? mode === 'world' ? 'bg-blue-600 text-white' : 'bg-[var(--accent)] text-white'
                              : 'bg-black/10 dark:bg-white/10 text-[var(--ink)]'
                          }`}>
                            {outlet.name}
                          </span>
                        </div>

                        <span className="flex items-center gap-1 text-[11px] font-mono text-[var(--ink-muted)] shrink-0" title={art.date.getTime() ? art.date.toLocaleString() : 'Publication time unavailable'}>
                          <Clock className="w-3 h-3 opacity-60" />
                          {formatTimeAgo(art.date)}
                        </span>
                      </div>

                      {/* Feature 5: Framing Tone Badge */}
                      {analysis && (
                        <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[9.5px] font-black uppercase tracking-wider ${analysis.toneBadgeClass}`}
                            title={analysis.toneReason}
                          >
                            <span>TONE: {analysis.tone}</span>
                          </span>
                          {isPrimary && (
                            <span className="text-[9.5px] font-mono text-amber-500 font-bold uppercase tracking-wider">
                              LEAD DISPATCH
                            </span>
                          )}
                        </div>
                      )}

                      {/* Headline framing */}
                      <h3 className="font-sans font-bold text-sm sm:text-base text-[var(--ink)] leading-snug mb-2.5">
                        {art.title}
                      </h3>

                      {/* Excerpt / Lead */}
                      {art.snippet ? (
                        <p className="text-xs text-[var(--ink-muted)] leading-relaxed mb-3 font-sans line-clamp-4">
                          "{art.snippet}"
                        </p>
                      ) : (
                        <p className="text-xs italic text-[var(--ink-muted)] opacity-60 mb-3">
                          No excerpt snippet provided in RSS dispatch.
                        </p>
                      )}

                      {/* Feature 5: Unique Angle & Omission Highlights */}
                      {analysis && (analysis.uniqueDetails.length > 0 || analysis.omittedCoreFacts.length > 0) && (
                        <div className="space-y-1.5 mb-3">
                          {analysis.uniqueDetails.length > 0 && (
                            <div className="p-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-[10.5px] font-mono">
                              <div className="flex items-center gap-1 font-black text-cyan-500 dark:text-cyan-300 uppercase tracking-wider text-[9.5px] mb-1">
                                <Sparkles className="w-3 h-3 shrink-0" />
                                <span>UNIQUE ANGLE (ONLY THIS DESK)</span>
                              </div>
                              <div className="flex items-center gap-1 flex-wrap">
                                {analysis.uniqueDetails.map(detail => (
                                  <span
                                    key={detail}
                                    className="px-1.5 py-[1px] rounded bg-black/15 dark:bg-white/10 text-[var(--ink)] font-bold text-[10px]"
                                  >
                                    {detail}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {analysis.omittedCoreFacts.length > 0 && (
                            <div className="p-2 rounded-lg border border-amber-500/25 bg-amber-500/8 text-[10px] font-mono text-amber-600 dark:text-amber-300 flex items-start gap-1.5">
                              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                              <span>
                                <strong>Absent from this summary:</strong> {analysis.omittedCoreFacts.join(', ')}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Direct Action Links */}
                    <div className="pt-3 border-t border-[var(--border)] mt-auto flex items-center gap-1.5">
                      {onSelectArticle && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectArticle(art);
                            onClose();
                          }}
                          className={`flex-1 py-2 px-2.5 rounded-lg font-mono text-[11px] font-bold tracking-wider transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            isPrimary
                              ? 'rbtn'
                              : 'bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--ink)] hover:text-[var(--accent)]'
                          }`}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>READ HERE</span>
                        </button>
                      )}
                      <a
                        href={art.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-2.5 rounded-lg font-mono text-[11px] font-bold tracking-wider transition-all inline-flex items-center justify-center gap-1 bg-[var(--surface-solid)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--ink-muted)] hover:text-[var(--ink)] shrink-0"
                        title={`Read original article at ${outlet.name}`}
                      >
                        <span>SOURCE</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Footer Action Bar */}
        <div className="flex items-center justify-between gap-3 p-3 sm:p-4 border-t border-[var(--border)] bg-[var(--surface-solid)] shrink-0 z-20">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono text-[var(--ink-muted)] truncate">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate">HEADLINE AND SUMMARY COMPARISON</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-mono font-bold transition-all cursor-pointer active:scale-95 shrink-0"
          >
            RETURN TO FEED
          </button>
        </div>
      </motion.div>
    </div>
  );
}
