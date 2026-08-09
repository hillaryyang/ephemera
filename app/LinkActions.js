'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TrashIcon, BookmarkIcon } from './icons.js';

/** How long a deleted row lingers, greyed out, offering to come back. */
const UNDO_SECONDS = 8;

/** The row's three marks: ★ favorite, ▮ to read, and the trash. There is
   no edit panel — tags are edited in the line and notes under their own
   highlights, so nothing here needs a menu. */
export default function LinkActions({ id, favorite, toRead }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const sweep = useRef(null);

  useEffect(() => () => clearTimeout(sweep.current), []);

  async function post(path, body, { refresh = true } = {}) {
    setBusy(true);
    try {
      await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (refresh) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  /** The row stays put, greyed, until the window closes — then it goes. */
  async function remove() {
    setArmed(false);
    setDeleted(true);
    await post('/api/delete', { id }, { refresh: false });
    sweep.current = setTimeout(() => router.refresh(), UNDO_SECONDS * 1000);
  }

  async function undo() {
    clearTimeout(sweep.current);
    setDeleted(false);
    await post('/api/restore', { id });
  }

  if (deleted) {
    return (
      <span className="undo-strip">
        deleted
        <button type="button" disabled={busy} onClick={undo}>
          undo
        </button>
      </span>
    );
  }

  return (
    <span className="row-actions" onMouseLeave={() => setArmed(false)}>
      <button
        type="button"
        disabled={busy}
        className={favorite ? 'star on' : 'star'}
        title={favorite ? 'unfavorite' : 'favorite'}
        onClick={() => post('/api/update', { id, favorite: favorite ? 0 : 1 })}
      >
        {favorite ? '★' : '☆'}
      </button>
      {/* one click puts it on the shelf, one click takes it off */}
      <button
        type="button"
        disabled={busy}
        className={toRead ? 'flag on' : 'flag'}
        title={toRead ? 'move to saved' : 'to read'}
        onClick={() => post('/api/update', { id, to_read: toRead ? 0 : 1 })}
      >
        <BookmarkIcon filled={Boolean(toRead)} />
      </button>
      {/* delete lives right here — first click asks, second click means it */}
      <button
        type="button"
        disabled={busy}
        className={armed ? 'trash armed' : 'trash'}
        title="delete this link"
        onClick={() => (armed ? remove() : setArmed(true))}
      >
        <TrashIcon />
        {armed && 'delete?'}
      </button>
    </span>
  );
}
