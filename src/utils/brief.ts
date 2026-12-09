import { Article, AppMode } from '../types';
import type { AudioTrack } from '../hooks/useTerminalAudioPlayer';

export function getBriefQueueLabel(mode: AppMode): string {
  return `60S ${mode === 'world' ? 'GLOBAL' : 'CRYPTO'} BRIEF`;
}

/**
 * Build the spoken queue for the 60-second brief. Both the compact front-page
 * panel and the full MorningBrief use this so their play controls never
 * control two different queues under the same label.
 */
export function buildBriefTracks(stories: Article[], mode: AppMode): AudioTrack[] {
  const total = stories.length;
  return stories.map((article, idx) => {
    const cleanTitle = article.title.replace(/[\n\r]+/g, ' ').trim();
    const sourceName = article.src;
    let spokenText = '';

    if (idx === 0) {
      spokenText = `Welcome to Hatty's News sixty-second ${mode === 'world' ? 'world' : 'crypto'} brief. Here are today's top stories. First, ${cleanTitle}. Reported by ${sourceName}.`;
    } else if (idx === total - 1) {
      spokenText = `And finally... ${cleanTitle}. Covered by ${sourceName}. That concludes your sixty-second brief.`;
    } else {
      const transitions = [
        `Next story... ${cleanTitle}. From ${sourceName}.`,
        `Also developing... ${cleanTitle}. According to ${sourceName}.`,
        `In other news... ${cleanTitle}. Reported by ${sourceName}.`,
      ];
      spokenText = transitions[(idx - 1) % transitions.length];
    }

    return {
      id: article.id,
      title: cleanTitle,
      src: sourceName,
      spokenText,
      article,
    };
  });
}
