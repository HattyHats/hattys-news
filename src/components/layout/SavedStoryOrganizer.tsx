import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Article } from '../../types';
import './savedStoryOrganizer.css';

const STORAGE_KEY = 'hattys_saved_organizer_v1';
type Collection = { id: string; name: string };
type Organization = {
  collections: Collection[];
  memberships: Record<string, string>;
  read: Record<string, boolean>;
};
export type SavedScope = 'all' | 'unread' | `collection:${string}`;

function loadOrganizer(): Organization {
  const blank: Organization = { collections: [], memberships: {}, read: {} };
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const data = JSON.parse(saved);
      const collections = Array.isArray(data?.collections)
        ? data.collections.filter((value: unknown): value is Collection =>
            !!value && typeof (value as Collection).id === 'string' && typeof (value as Collection).name === 'string')
        : [];
      return {
        collections,
        memberships: Object.fromEntries(Object.entries(data?.memberships ?? {}).filter(([, id]) => collections.some((entry: Collection) => entry.id === id))) as Record<string, string>,
        read: Object.fromEntries(Object.entries(data?.read ?? {}).filter(([, value]) => typeof value === 'boolean')) as Record<string, boolean>,
      };
    }
    // Preserve the status of existing bookmarks when first upgrading. It stays
    // distinct from the rolling reading-history list after this initial load.
    const bookmarks = JSON.parse(localStorage.getItem('hattys_saved_articles_v1') || '[]');
    const history = JSON.parse(localStorage.getItem('hattys_read_history_v1') || '[]');
    if (Array.isArray(bookmarks) && Array.isArray(history)) {
      const savedIds = new Set(bookmarks.map(item => item?.id));
      const previouslyRead = history.map(item => item?.id).filter(id => typeof id === 'string' && savedIds.has(id));
      blank.read = Object.fromEntries(previouslyRead.map(id => [id, true]));
    }
  } catch {}
  return blank;
}

export function useSavedStoryOrganization() {
  const [organization, setOrganization] = useState(loadOrganizer);
  const [persistent, setPersistent] = useState(true);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(organization));
      setPersistent(true);
    } catch {
      setPersistent(false);
    }
  }, [organization]);

  const setRead = useCallback((id: string, read: boolean, onlyIfUnset = false) => {
    setOrganization(previous => {
      if (previous.read[id] === read || (onlyIfUnset && typeof previous.read[id] === 'boolean')) return previous;
      return { ...previous, read: { ...previous.read, [id]: read } };
    });
  }, []);

  const assign = useCallback((id: string, collectionId: string) => {
    setOrganization(previous => {
      if (collectionId && !previous.collections.some(collection => collection.id === collectionId)) return previous;
      if ((previous.memberships[id] || '') === collectionId) return previous;
      const memberships = { ...previous.memberships };
      if (collectionId) memberships[id] = collectionId;
      else delete memberships[id];
      return { ...previous, memberships };
    });
  }, []);

  const forget = useCallback((id: string) => {
    setOrganization(previous => {
      if (!Object.hasOwn(previous.memberships, id) && !Object.hasOwn(previous.read, id)) return previous;
      const memberships = { ...previous.memberships };
      const read = { ...previous.read };
      delete memberships[id];
      delete read[id];
      return { ...previous, memberships, read };
    });
  }, []);

  const nameCollection = (rawName: string, id?: string) => {
    const name = rawName.trim().replace(/\s+/g, ' ');
    if (!name || name.length > 40) return { error: 'Enter a collection name of 1 to 40 characters.' };
    if (organization.collections.some(entry => entry.id !== id && entry.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      return { error: 'A collection already uses that name.' };
    }
    if (!id && organization.collections.length >= 40) return { error: 'You can have up to 40 collections.' };
    const nextId = id || globalThis.crypto?.randomUUID?.() || `collection-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setOrganization(previous => ({
      ...previous,
      collections: id
        ? previous.collections.map(entry => entry.id === id ? { ...entry, name } : entry)
        : [...previous.collections, { id: nextId, name }],
    }));
    return { id: nextId };
  };

  const removeCollection = (id: string) => {
    setOrganization(previous => ({
      ...previous,
      collections: previous.collections.filter(entry => entry.id !== id),
      memberships: Object.fromEntries(Object.entries(previous.memberships).filter(([, collection]) => collection !== id)),
    }));
  };

  return { ...organization, persistent, setRead, assign, forget, nameCollection, removeCollection };
}

type Organizer = ReturnType<typeof useSavedStoryOrganization>;
type SavedToolbarProps = {
  organization: Organizer;
  scope: SavedScope;
  onScope: (scope: SavedScope) => void;
  allCount: number;
  unreadCount: number;
  collectionCounts: ReadonlyMap<string, number>;
};

export function SavedStoryToolbar({ organization, scope, onScope, allCount, unreadCount, collectionCounts }: SavedToolbarProps) {
  const selectId = useId();
  const nameId = useId();
  const errorId = useId();
  const selectRef = useRef<HTMLSelectElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<'new' | 'rename' | 'remove' | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const selectedId = scope.startsWith('collection:') ? scope.slice('collection:'.length) : '';
  const selected = organization.collections.find(entry => entry.id === selectedId);
  const mode = editing === 'new' || selected ? editing : null;

  useEffect(() => {
    if (mode === 'new' || mode === 'rename') nameRef.current?.focus();
  }, [mode]);

  const choose = (value: SavedScope) => {
    setEditing(null);
    setError('');
    onScope(value);
  };
  const start = (type: 'new' | 'rename' | 'remove') => {
    setError('');
    setName(type === 'rename' ? selected?.name || '' : '');
    setEditing(type);
  };
  const cancel = () => {
    setEditing(null);
    setError('');
    if (mode === 'new') newRef.current?.focus();
    else selectRef.current?.focus();
  };

  return (
    <section className="saved-organizer" aria-label="Organize saved stories" onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
    }}>
      <div className="saved-organizer-label">
        <strong>Reading queue</strong>
        <span>{organization.persistent ? 'On this device. No account needed.' : 'Browser storage unavailable. Changes last only on this page.'}</span>
      </div>
      <div className="saved-organizer-tools">
        <div className="saved-organizer-buttons" role="group" aria-label="Saved story views">
          <button type="button" aria-pressed={scope === 'all'} onClick={() => choose('all')}>All saved ({allCount})</button>
          <button type="button" id="saved-unread-filter" aria-pressed={scope === 'unread'} onClick={() => choose('unread')}>Unread ({unreadCount})</button>
        </div>
        <div className="saved-organizer-collection">
          <label className="sr-only" htmlFor={selectId}>Filter by collection</label>
          <select id={selectId} data-saved-collection-filter ref={selectRef} value={selected?.id ?? ''}
            onChange={event => choose(event.target.value ? `collection:${event.target.value}` : 'all')}>
            <option value="">Collections</option>
            {organization.collections.map(entry =>
              <option key={entry.id} value={entry.id}>{entry.name} ({collectionCounts.get(entry.id) || 0})</option>)}
          </select>
        </div>
        <button type="button" ref={newRef} onClick={() => start('new')}>+ New collection</button>
        {selected && <>
          <button type="button" onClick={() => start('rename')}>Rename collection</button>
          <button type="button" onClick={() => start('remove')}>Delete collection</button>
        </>}
      </div>
      {(mode === 'new' || mode === 'rename') && (
        <form className="saved-organizer-edit" onSubmit={event => {
          event.preventDefault();
          const result = organization.nameCollection(name, mode === 'rename' ? selected?.id : undefined);
          if (result.error || !result.id) { setError(result.error || 'Choose a name.'); return; }
          choose(`collection:${result.id}`);
          selectRef.current?.focus();
        }} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); cancel(); } }}>
          <label htmlFor={nameId}>Collection name</label>
          <input id={nameId} ref={nameRef} type="text" value={name} maxLength={40} onChange={event => { setName(event.target.value); setError(''); }}
            placeholder="e.g. Video ideas" aria-invalid={!!error} aria-describedby={error ? errorId : undefined} />
          <button type="submit">{mode === 'rename' ? 'Save collection name' : 'Create collection'}</button>
          <button type="button" onClick={cancel}>Cancel</button>
          {error && <p id={errorId} role="alert">{error}</p>}
        </form>
      )}
      {mode === 'remove' && selected && (
        <div className="saved-organizer-edit">
          <p>Delete “{selected.name}”? Its stories stay in All saved.</p>
          <button type="button" onClick={() => {
            organization.removeCollection(selected.id);
            choose('all');
            selectRef.current?.focus();
          }}>Delete collection only</button>
          <button type="button" onClick={cancel}>Cancel</button>
        </div>
      )}
    </section>
  );
}

export function SavedStoryActions({ article, read, collectionId, collections, onRead, onAssign }: {
  article: Article;
  read: boolean;
  collectionId?: string;
  collections: Collection[];
  onRead: (read: boolean) => void;
  onAssign: (id: string) => void;
}) {
  const selectId = useId();
  const statusId = useId();
  const collection = collections.find(entry => entry.id === collectionId);
  return (
    <details className="saved-story-actions" onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
    }}>
      <summary aria-label={`Organize ${article.title}`} aria-describedby={statusId}>
        <span>Organize</span>
        <span id={statusId} className="saved-story-state">{read ? 'Read' : 'Unread'}{collection ? ` · ${collection.name}` : ''}</span>
      </summary>
      <div className="saved-story-actions-content">
        {collections.length > 0 && <>
          <label htmlFor={selectId}>Collection</label>
          <select id={selectId} value={collection?.id || ''} onChange={event => onAssign(event.target.value)}>
            <option value="">No collection</option>
            {collections.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </>}
        <button type="button" onClick={() => onRead(!read)}>{read ? 'Mark unread' : 'Mark read'}</button>
      </div>
    </details>
  );
}
