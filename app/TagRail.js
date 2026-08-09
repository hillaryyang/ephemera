'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** The tag list that sits in the left margin: every subject in the
   archive, filterable by typing. Click a tag to filter; click it again
   to let go. Renaming and retiring live behind an "edit" switch rather
   than on hover — controls that appear under the cursor make the chip
   grow and shove its neighbours out of reach. The links themselves are
   never touched, only their labels. */
export default function TagRail({ tags, active = '', shelf = '' }) {
  const router = useRouter();
  const [filter, setFilter] = useState('');
  const [managing, setManaging] = useState(false);
  const [armed, setArmed] = useState(null);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const needle = filter.trim().toLowerCase();
  const shown = needle ? tags.filter((t) => t.includes(needle)) : tags;

  function href(tag) {
    const params = new URLSearchParams();
    if (tag) params.set('tag', tag);
    if (shelf) params.set('shelf', shelf);
    const s = params.toString();
    return s ? `/?${s}` : '/';
  }

  /** `to` renames the tag; leaving it out retires the tag altogether. */
  async function edit(tag, to = null) {
    setBusy(true);
    try {
      await fetch('/api/tag', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(to ? { tag, to } : { tag }),
      });
      setArmed(null);
      setEditing(null);
      // Standing on the tag that just changed? Follow it, or step back.
      if (tag === active) window.location.href = href(to ? to.trim().toLowerCase() : '');
      else router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!tags.length) return null;

  return (
    <aside className={managing ? 'tag-rail managing' : 'tag-rail'}>
      <div className="rail-head">
        <input
          type="search"
          className="rail-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="tags"
          aria-label="filter tags"
        />
        <button
          type="button"
          className="rail-edit"
          onClick={() => {
            setManaging(!managing);
            setArmed(null);
            setEditing(null);
          }}
        >
          {managing ? 'done' : 'edit'}
        </button>
      </div>
      <ul>
        {shown.map((tag) => (
          <li
            key={tag}
            className={[tag === active && 'on', armed === tag && 'armed']
              .filter(Boolean)
              .join(' ')}
            onMouseLeave={() => armed === tag && setArmed(null)}
          >
            {editing === tag ? (
              <input
                className="tag-rename"
                autoFocus
                value={draft}
                size={Math.max(draft.length, 4)}
                disabled={busy}
                aria-label={`rename ${tag}`}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => setEditing(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') edit(tag, draft);
                  if (e.key === 'Escape') setEditing(null);
                }}
              />
            ) : armed === tag ? (
              <button
                type="button"
                className="tag-confirm"
                disabled={busy}
                onClick={() => edit(tag)}
              >
                retire {tag}?
              </button>
            ) : managing ? (
              <>
                <span className="tag-name">{tag}</span>
                <button
                  type="button"
                  className="tag-x"
                  title={`rename “${tag}” everywhere`}
                  onClick={() => {
                    setDraft(tag);
                    setEditing(tag);
                  }}
                >
                  ✎
                </button>
                <button
                  type="button"
                  className="tag-x"
                  title={`take “${tag}” off every link`}
                  onClick={() => setArmed(tag)}
                >
                  ×
                </button>
              </>
            ) : (
              <a
                href={href(tag === active ? '' : tag)}
                title={tag === active ? 'back to everything' : undefined}
              >
                {tag}
              </a>
            )}
          </li>
        ))}
        {!shown.length && <li className="rail-empty">no tag like that</li>}
      </ul>
    </aside>
  );
}
