import type { SourceHealthEntry } from '../../utils/sourceHealth';
import './sourceHealth.css';

const groups = [
  { key: 'stories', label: 'Returned stories' },
  { key: 'saved', label: 'Showing saved coverage' },
  { key: 'none', label: 'No coverage available' },
] as const;

export default function SourceHealth({ entries, coverage, loading, retry }: {
  entries: SourceHealthEntry[]; coverage: Set<string>; loading: boolean; retry: () => void;
}) {
  const received = entries.filter(entry => entry.outcome === 'stories').length;
  const isPartial = entries.length > 0 && received < entries.length;
  const message = loading ? 'Checking news sources…' : isPartial
    ? received ? 'Coverage is incomplete. Some sources didn’t return stories.' : 'Publisher feeds returned no stories. Saved coverage or flash wires may still be available.'
    : '';
  return (
    <section className="source-health" aria-label="Publisher feed health">
      <span className="sr-only" role="status">{message}</span>
      <details className="source-health-details">
        <summary>
          Source Health
          {(loading || isPartial) && <span className="source-health-status" data-status={loading ? 'loading' : received ? 'partial' : 'unavailable'}>
            {loading ? 'Checking' : received ? 'Partial' : 'Unavailable'}
          </span>}
        </summary>
        <div className="source-health-body">
          {(message || entries.length > 0) && <div className="source-health-intro">
            <div>
              {entries.length > 0 && <strong>{received} of {entries.length} feeds returned stories</strong>}
              {message && <p>{message}</p>}
            </div>
            {isPartial && !loading && <button type="button" onClick={retry}>Retry feeds</button>}
          </div>}
          <p>Last successful fetch is when the publisher replied to our server, not when the story was published.</p>
          {!entries.length && <p>No source checks to show yet.</p>}
          {groups.map(group => {
            const rows = entries.filter(entry => (entry.outcome === 'stories' ? 'stories' : coverage.has(entry.publisher) ? 'saved' : 'none') === group.key);
            if (!rows.length) return null;
            return <div className="source-health-group" key={group.key}>
              <h3>{group.label} <span>({rows.length})</span></h3>
              <ul>{rows.map(entry => <li key={entry.url}>
                <div><strong>{entry.publisher}</strong>
                  {entry.outcome !== 'stories' && <span>{entry.outcome === 'empty' ? 'Feed replied without displayable stories' : 'Feed did not return usable data'}</span>}
                </div>
                <span>Last successful fetch: {entry.fetchedAt
                  ? <time dateTime={new Date(entry.fetchedAt).toISOString()}>{new Date(entry.fetchedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}</time>
                  : 'Not recorded'}</span>
              </li>)}</ul>
            </div>;
          })}
        </div>
      </details>
    </section>
  );
}
