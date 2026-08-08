'use client';

import { useState } from 'react';

/** The tag list that sits in the left margin: every subject in the
   archive, with how many links wear it, filterable by typing. */
export default function TagRail({ tags, active = '', shelf = '' }) {
  const [filter, setFilter] = useState('');

  const needle = filter.trim().toLowerCase();
  const shown = needle ? tags.filter((t) => t.tag.includes(needle)) : tags;

  function href(tag) {
    const params = new URLSearchParams();
    if (tag) params.set('tag', tag);
    if (shelf) params.set('shelf', shelf);
    const s = params.toString();
    return s ? `/?${s}` : '/';
  }

  if (!tags.length) return null;

  return (
    <aside className="tag-rail">
      <input
        type="search"
        className="rail-filter"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="tags"
        aria-label="filter tags"
      />
      <ul>
        {shown.map(({ tag, count }) => (
          <li key={tag}>
            <a className={tag === active ? 'on' : undefined} href={href(tag)}>
              <span className="rail-tag">{tag}</span>
              <span className="rail-count">{count}</span>
            </a>
          </li>
        ))}
        {!shown.length && <li className="rail-empty">no tag like that</li>}
      </ul>
      {active && (
        <a className="rail-clear" href={href('')}>
          all links
        </a>
      )}
    </aside>
  );
}
