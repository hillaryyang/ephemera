'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/** The row's tag chips, edited right there in the line: + opens a small
   field with the archive's existing tags waiting beside it — click one,
   or type and Enter. The chip lands the moment you act; the network
   catches up behind it. While the field is open each chip shows its ×.
   Escape or clicking away puts everything back. */
export default function RowTags({ id, tags, shelf, active = '', options = [] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [list, setList] = useState(() => (tags ?? '').split(',').filter(Boolean));
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);

  // After a refresh the server's word arrives here — take it, unless
  // edits of ours are still on the wire.
  useEffect(() => {
    if (pending.current === 0) setList((tags ?? '').split(',').filter(Boolean));
  }, [tags]);

  function tagHref(tag) {
    const params = new URLSearchParams();
    if (tag !== active) params.set('tag', tag);
    if (shelf) params.set('shelf', shelf);
    const s = params.toString();
    return s ? `/?${s}` : '/';
  }

  /** Paint first, save after. Saves are queued so quick edits land in
     order; one refresh at the end repaints from whatever the server kept. */
  function commit(next) {
    setList(next);
    pending.current += 1;
    queue.current = queue.current
      .then(() =>
        fetch('/api/update', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id, tags: next.join(',') }),
        })
      )
      .catch(() => {})
      .then(() => {
        pending.current -= 1;
        if (pending.current === 0) router.refresh();
      });
  }

  function add(tag) {
    if (tag && !list.includes(tag)) commit([...list, tag]);
    setDraft('');
  }

  const needle = draft.trim().toLowerCase();
  const suggestions = editing
    ? options.filter((t) => !list.includes(t) && t.includes(needle)).slice(0, 5)
    : [];

  return (
    <>
      {list.map((t) =>
        editing ? (
          <span key={t} className="tag">
            {t}
            <button
              type="button"
              className="tag-off"
              title={`take “${t}” off`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commit(list.filter((x) => x !== t))}
            >
              ×
            </button>
          </span>
        ) : (
          <a key={t} className="tag" href={tagHref(t)}>
            {t}
          </a>
        )
      )}
      {editing ? (
        <>
          <input
            className="tag-add-input"
            autoFocus
            value={draft}
            size={Math.max(draft.length, 5)}
            aria-label="new tag"
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraft('');
                setEditing(false);
              }
              if (e.key === 'Enter') {
                const t = draft.trim().toLowerCase();
                if (!t) return setEditing(false);
                add(t);
              }
            }}
          />
          {suggestions.map((t) => (
            <button
              key={t}
              type="button"
              className="tag tag-suggest"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(t)}
            >
              {t}
            </button>
          ))}
        </>
      ) : (
        <button type="button" className="tag-plus" title="tag this" onClick={() => setEditing(true)}>
          +
        </button>
      )}
    </>
  );
}
