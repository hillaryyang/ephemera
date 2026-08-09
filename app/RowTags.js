'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** The row's tag chips, edited right there in the line: + opens a small
   field — type, Enter, it's on. While the field is open each chip shows
   its ×. Escape or clicking away puts everything back. */
export default function RowTags({ id, tags, shelf }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const list = (tags ?? '').split(',').filter(Boolean);

  function tagHref(tag) {
    const params = new URLSearchParams();
    params.set('tag', tag);
    if (shelf) params.set('shelf', shelf);
    return `/?${params.toString()}`;
  }

  async function commit(next) {
    await fetch('/api/update', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, tags: next.join(',') }),
    });
    router.refresh();
  }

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
              if (!list.includes(t)) commit([...list, t]);
              setDraft('');
            }
          }}
        />
      ) : (
        <button type="button" className="tag-plus" title="tag this" onClick={() => setEditing(true)}>
          +
        </button>
      )}
    </>
  );
}
