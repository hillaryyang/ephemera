'use client';

import { useState } from 'react';

// Margin-note tags: dotted-underlined words (click one to remove it),
// "+ tag" opens a dropdown to pick an existing tag or create a new one.
export default function TagPicker({ value, onChange, allTags }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const options = allTags
    .filter((t) => !value.includes(t) && (!q || t.includes(q)))
    .slice(0, 8);
  const canCreate = q && !value.includes(q) && !allTags.includes(q);

  function add(tag) {
    onChange([...value, tag]);
    setQuery('');
  }

  return (
    <div className="tagline">
      {value.map((t) => (
        <button
          key={t}
          type="button"
          className="word-tag"
          title="remove tag"
          onClick={() => onChange(value.filter((x) => x !== t))}
        >
          {t}
        </button>
      ))}

      <span className="add-tag-wrap">
        <button type="button" className="add-tag" onClick={() => setOpen(!open)}>
          + tag
        </button>

        {open && (
          <>
            <div className="menu-backdrop" onClick={() => setOpen(false)} />
            <div className="tag-menu">
              <input
                autoFocus
                value={query}
                placeholder="find or create…"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (canCreate) add(q);
                    else if (options.length === 1) add(options[0]);
                  }
                  if (e.key === 'Escape') setOpen(false);
                }}
              />
              {options.map((t) => (
                <button key={t} type="button" className="tag-option" onClick={() => add(t)}>
                  {t}
                </button>
              ))}
              {canCreate && (
                <button type="button" className="tag-option create" onClick={() => add(q)}>
                  create “{q}”
                </button>
              )}
              {!options.length && !canCreate && (
                <span className="tag-empty">type to create a tag</span>
              )}
            </div>
          </>
        )}
      </span>
    </div>
  );
}
