import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { Bookmark, ChevronDown } from 'lucide-react';
import type { PulseVote, StoryPulseData } from '../../utils/communityPulse';
import './storyCards.css';

export function stopFeedEnter(event: KeyboardEvent<HTMLElement>) {
  // Once a reader tabs to a card control, native Enter should activate that
  // control instead of the page's J/K/Enter shortcut opening another story.
  if (event.key === 'Enter' && event.target instanceof Element && event.target.closest('button, a')) {
    event.stopPropagation();
  }
}

export function openStoryFromCard(event: MouseEvent<HTMLElement>, open: () => void) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (!(event.target instanceof Element)) return;
  if (event.target.closest('button, a, summary, input, select, textarea, [role="button"], .story-card-actions')) return;
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) return;
  open();
}

export function StoryVoteButtons({ pulse, onVote, placement }: {
  pulse: StoryPulseData;
  onVote: (direction: PulseVote) => void;
  placement: 'desktop' | 'mobile';
}) {
  return <div className={`story-votes story-votes--${placement}`} role="group" aria-label="Story sentiment">
    {(['up','down'] as const).map(direction => {
      const raw = direction === 'up' ? pulse.upLabel : pulse.downLabel;
      const label = raw[0] + raw.slice(1).toLowerCase();
      const percent = direction === 'up' ? pulse.upPct : pulse.downPct;
      return <button type="button" key={direction} data-vote={direction}
        aria-label={label}
        aria-pressed={pulse.userVote === direction}
        title={pulse.hasVotes ? `${label} · ${percent}% of responses` : label}
        onClick={() => onVote(direction)}>
        {label}{placement === 'mobile' && pulse.hasVotes ? ` · ${percent}%` : ''}
      </button>;
    })}
  </div>;
}

type StoryCardActionsProps = {
  saved: boolean;
  onSave: () => void;
  priorityAction?: ReactNode;
  desktopVotes?: ReactNode;
  children: ReactNode;
};

export function StoryCardActions({ saved, onSave, priorityAction, desktopVotes, children }: StoryCardActionsProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const mobileVotes = actionsRef.current?.querySelector<HTMLElement>('.story-card-more .story-votes--mobile');
    const shell = document.getElementById('bottom-shell');
    if (mobileVotes?.getClientRects().length) {
      const visibleBottom = Math.min(window.innerHeight, shell?.getBoundingClientRect().top ?? window.innerHeight);
      if (mobileVotes.getBoundingClientRect().bottom > visibleBottom - 8) {
        mobileVotes.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'instant' });
      }
    }
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !actionsRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);


  return (
    <div ref={actionsRef} className="story-card-actions" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }}>
      <div className="story-card-actions-row">
        <button type="button" onClick={onSave} aria-pressed={saved}
          aria-label={saved ? 'Remove from Saved' : 'Save story'} className="story-card-save">
          <Bookmark aria-hidden="true" size={15} fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Saved' : 'Save'}
        </button>
        {priorityAction}
        {desktopVotes}
        <button type="button" ref={triggerRef} onClick={() => setOpen(value => !value)}
          aria-expanded={open} aria-controls={panelId}>
          More <ChevronDown aria-hidden="true" size={14} className="story-card-chevron" />
        </button>
      </div>
      <div id={panelId} className="story-card-more" hidden={!open}>
        {children}
      </div>
    </div>
  );
}
