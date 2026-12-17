import { Article, AppMode } from '../types';
import { cleanWireTitle, cleanWireSnippet, safeParseDate } from './textCleaner';
import { getEditorialPhoto } from '../config/photos';
import { detectArticleRegions, isCryptoRelevantArticle } from './classifier';

export function loadCachedArticlesForMode(targetMode: AppMode): Article[] {
  try {
    const cacheKey = targetMode === 'world' ? 'hattys_news_world_cache_v3' : 'hattys_news_crypto_cache_v4';
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .map((a: any, idx: number) => {
            const title = cleanWireTitle(a.title || '');
            const snippet = cleanWireSnippet(a.snippet || '', title);
            const normId = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 36) || String(idx);
            const regions = Array.isArray(a.regions) && a.regions.length > 0
              ? a.regions
              : targetMode === 'world'
                ? detectArticleRegions(title, snippet, a.src || '')
                : undefined;
            return {
              ...a,
              title,
              snippet,
              regions,
              fullText: typeof a.fullText === 'string' ? a.fullText : undefined,
              readingMinutes: typeof a.readingMinutes === 'number' ? a.readingMinutes : undefined,
              mode: targetMode,
              id: typeof a.id === "string" && a.id.startsWith(targetMode + "-") ? a.id : `${targetMode}-${a.src || 'wire'}-${normId}`,
              img: (a.img && !a.img.startsWith('data:image/svg+xml;utf8')) ? a.img : getEditorialPhoto(a.primaryCat, title, targetMode),
              date: safeParseDate(a.date)
            };
          })
          .filter((a: Article) =>
            targetMode === 'crypto' ? isCryptoRelevantArticle(a.title, a.snippet, a.fullText) : true
          );
      }
    }
  } catch {}
  return [];
}

export function saveArticlesCache(targetMode: AppMode, articles: Article[]) {
  try {
    const cacheKey = targetMode === 'world' ? 'hattys_news_world_cache_v3' : 'hattys_news_crypto_cache_v4';
    // Strict isolation: only save articles matching targetMode to target cache; cap fullText to stay well under localStorage quota
    const isolated = articles
      .filter(a => (!a.mode || a.mode === targetMode) && (targetMode !== 'crypto' || isCryptoRelevantArticle(a.title, a.snippet, a.fullText)))
      .slice(0, 260)
      .map(a => ({
        ...a,
        fullText: a.fullText ? a.fullText.slice(0, 1100) : undefined,
      }));
    localStorage.setItem(cacheKey, JSON.stringify(isolated));
  } catch {}
}
