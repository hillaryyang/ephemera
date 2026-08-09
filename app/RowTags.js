'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/** The row's tag chips, edited right there in the line: + opens a small
   field with a dropdown of the archive's tags under it, best match on
   top — Enter takes the top one, arrows move, typing something new
   makes it. The chip lands the moment you act; the network catches up
   behind it. While the field is open each chip shows its ×. Escape or
   clicking away puts everything back. */
export default function RowTags({ id, tags, shelf, active = '', options = [] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [hi, setHi] = useState(0);
  const [navigated, setNavigated] = useState(false);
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
    setHi(0);
    setNavigated(false);
  }

  /* The dropdown: tags you haven't used on this link, the ones starting
     with what you've typed first, then the ones merely containing it —
     and at the bottom, the words themselves if they'd be a new tag. */
  const needle = draft.trim().toLowerCase();
  const pool = options.filter((t) => !list.includes(t));
  const starts = pool.filter((t) => t.startsWith(needle));
  const rows = [
    ...starts,
    ...pool.filter((t) => !t.startsWith(needle) && t.includes(needle)),
  ]
    .slice(0, 6)
    .map((t) => ({ t, isNew: false }));
  if (needle && !pool.includes(needle) && !list.includes(needle)) {
    rows.push({ t: needle, isNew: true });
  }
  const at = Math.min(hi, Math.max(rows.length - 1, 0));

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
        <span className="tag-add">
          <input
            className="tag-add-input"
            autoFocus
            value={draft}
            size={Math.max(draft.length, 5)}
            aria-label="new tag"
            role="combobox"
            aria-expanded={rows.length > 0}
            onChange={(e) => {
              setDraft(e.target.value);
              setHi(0);
              setNavigated(false);
            }}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraft('');
                setEditing(false);
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setNavigated(true);
                setHi(
                  e.key === 'ArrowDown'
                    ? Math.min(at + 1, rows.length - 1)
                    : Math.max(at - 1, 0)
                );
              }
              if (e.key === 'Enter') {
                if (!needle && !navigated) return setEditing(false);
                if (rows[at]) add(rows[at].t);
                else add(needle);
              }
            }}
          />
          {rows.length > 0 && (
            <span className="tag-drop" role="listbox">
              {rows.map((row, i) => (
                <button
                  key={row.t}
                  type="button"
                  role="option"
                  aria-selected={i === at}
                  className={i === at ? 'hi' : undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setHi(i)}
                  onClick={() => add(row.t)}
                >
                  {row.t}
                  {row.isNew && <em>new</em>}
                </button>
              ))}
            </span>
          )}
        </span>
      ) : (
        <button type="button" className="tag-plus" title="tag this" onClick={() => setEditing(true)}>
          +
        </button>
      )}
    </>
  );
}
