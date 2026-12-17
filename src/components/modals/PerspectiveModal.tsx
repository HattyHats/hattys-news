import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { X, ExternalLink, Clock, Layers, GitCommitHorizontal, BookOpen } from 'lucide-react';
import { Article, AppMode } from '../../types';
import { formatTimeAgo } from '../../utils/formatters';
import { buildStoryTimeline } from '../../utils/storyTimeline';
import { getOutletBadge } from '../../utils/classifier';
import { officialWireLink, repeatedWording, sharedWireLinks } from '../../utils/comparisonEvidence';
import { publisherLink } from '../../utils/feedHealth';
import './coverageCompare.css';
import { useReaderDialog } from '../../hooks/useReaderDialog';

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
  const panelRef = useRef<HTMLDivElement>(null);
  useReaderDialog(panelRef, Boolean(isOpen && primaryArticle), onClose);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab, primaryArticle?.id]);

  const timelineNodes = useMemo(() => {
    if (!primaryArticle) return [];
    return buildStoryTimeline(primaryArticle, relatedArticles, allModeArticles);
  }, [primaryArticle, relatedArticles, allModeArticles]);

  const reports = useMemo(() => {
    if (!primaryArticle) return [];
    const selection = [primaryArticle, ...relatedArticles];
    const linkedWireReports = new Set(selection.map(article => officialWireLink(article.link)).filter(Boolean));
    if (!linkedWireReports.size) return selection;
    const ids = new Set(selection.map(article => article.id));
    const additional = allModeArticles.filter(article =>
      article.mode === primaryArticle.mode && !ids.has(article.id) && linkedWireReports.has(officialWireLink(article.link))
    );
    return [...selection, ...additional];
  }, [primaryArticle, relatedArticles, allModeArticles]);

  const [pair,setPair]=useState<number[]|null>(null)
  useEffect(()=>setPair(null),[primaryArticle?.id,isOpen])
  const allPerspectives=useMemo(()=>pair&&activeTab==='compare'&&reports[pair[0]]&&reports[pair[1]]?
    [reports[pair[0]],reports[pair[1]]]:reports,[pair,reports,activeTab])
  const outletCount = new Set(allPerspectives.map(article => article.src)).size;
  const phrases = useMemo(() => repeatedWording(allPerspectives), [allPerspectives]);
  const wireLinks = useMemo(() => sharedWireLinks(allPerspectives), [allPerspectives]);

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
        ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="perspective-dialog-title" tabIndex={-1}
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
                  <span>NEWS COMPARISON</span>
                </span>

                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 dark:text-emerald-400 font-mono text-[10px] font-bold">
                  
                  <span>{outletCount} {outletCount===1?'OUTLET':'OUTLETS'}</span>
                </span>
              </div>

              <h2 id="perspective-dialog-title" className="font-display text-xl sm:text-2xl lg:text-3xl text-[var(--ink)] tracking-tight">
                {activeTab === 'timeline' ? 'DEVELOPING STORY TIMELINE' : 'COMPARE COVERAGE'}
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
              data-reader-dialog-focus
              className="shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-black/10 dark:bg-white/10 hover:bg-black/20 dark:hover:bg-white/20 active:scale-95 text-[var(--ink)] flex items-center justify-center transition-all cursor-pointer border border-[var(--border)] shadow-sm touch-manipulation z-30"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Interactive View Switcher: Side-by-Side Outlets vs. Developing Story Timeline */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('compare')}
              aria-pressed={activeTab === 'compare'}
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
              aria-pressed={activeTab === 'timeline'}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                activeTab === 'timeline'
                  ? mode === 'world'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                    : 'bg-[var(--accent)] text-white border-red-500 shadow-sm'
                  : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] border-[var(--border)]'
              }`}
            >
              <GitCommitHorizontal className="w-3.5 h-3.5" />
              <span>TIMELINE ({timelineNodes.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 touch-pan-y touch-scroll scrollbar-thin">
          {activeTab === 'compare' && <>
            {reports.length > 2 && <fieldset className="headline-clock compare-pair coverage-compare-controls">
              <button type="button" aria-pressed={!!pair} onClick={() => setPair(pair ? null : [0, 1])}>{pair ? 'Show all reports' : 'Choose two reports'}</button>
              {pair && pair.map((value, i) => <label key={i}>Report {i + 1}
                <select value={value} onChange={e => setPair(pair.map((v, k) => k === i ? Number(e.target.value) : v))}>
                  {reports.map((article, j) => <option key={article.id} disabled={pair[1 - i] === j} value={j}>{article.src} · {article.title}</option>)}
                </select>
              </label>)}
            </fieldset>}
            <section className="coverage-evidence" aria-labelledby="coverage-evidence-title">
              <h3 id="coverage-evidence-title">Common ground</h3>
              <p>Compare what these headlines and excerpts say. Matching wording doesn’t verify a claim or show that the reports are independent.</p>
              {phrases.length > 0 ? <ul>{phrases.slice(0, 2).map(({ wording, reports }) => <li key={wording}>
                <q>{wording}</q> appears in {reports.map((report, index) => <React.Fragment key={report.id}>
                  {index > 0 ? ', ' : ''}{publisherLink(report.link)
                    ? <a href={publisherLink(report.link)} target="_blank" rel="noopener noreferrer">{report.src}</a>
                    : <span>{report.src}</span>}
                </React.Fragment>)}
              </li>)}</ul> : <p>No clear repeated phrase in the available excerpts. That doesn’t mean the reports disagree.</p>}
              {wireLinks.length > 0 ? <div>
                <h4>Shared wire reporting</h4>
                <ul>{wireLinks.map(({ link, wire, reports }) => <li key={link}>
                  {[...new Set(reports.map(article => article.src))].join(', ')} link to the same <a href={link} target="_blank" rel="noopener noreferrer">{wire} article</a>. This is one linked wire report, not separate confirmation.
                </li>)}</ul>
                <p>Independence of any other reports is not verified.</p>
              </div> : <p>Reporting independence not verified. Similar headlines or different publisher names aren’t proof.</p>}
              <details>
                <summary>Publication times</summary>
                <ul>{[...allPerspectives].sort((a, b) => (a.date.getTime() || Infinity) - (b.date.getTime() || Infinity)).map(article => <li key={article.id}>
                  {article.src}: {article.date.getTime() > 0 ? <time dateTime={article.date.toISOString()}>{article.date.toLocaleString()}</time> : 'Publication time unavailable'}
                </li>)}</ul>
              </details>
            </section>
            <h3 className="font-display text-base">How the wording differs</h3>
          </>}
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
                const outlet = getOutletBadge(art.src);

                return (
                  <div
                    key={art.id || index}
                    className={`coverage-report flex flex-col justify-between p-4 sm:p-5 rounded-xl border transition-all ${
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

                    </div>

                    {/* Direct Action Links */}
                    <div className="pt-3 border-t border-[var(--border)] mt-auto flex flex-wrap items-center gap-1.5">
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
