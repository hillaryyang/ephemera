'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import TagPicker from './TagPicker.js';
import { TrashIcon, CloseIcon, BookmarkIcon } from './icons.js';

export default function LinkActions({ id, favorite, toRead, note, quote, tags, allTags }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [thoughts, setThoughts] = useState('');
  const [quoteText, setQuoteText] = useState('');
  const [tagList, setTagList] = useState([]);
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function post(path, body) {
    setBusy(true);
    try {
      await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function openEditor() {
    setThoughts(note ?? '');
    setQuoteText(quote ?? '');
    setTagList((tags ?? '').split(',').filter(Boolean));
    setEditing(true);
  }

  return (
    <>
      <span
        className={editing ? 'row-actions open' : 'row-actions'}
        onMouseLeave={() => setArmed(false)}
      >
        <button
          type="button"
          disabled={busy}
          className={favorite ? 'star on' : 'star'}
          title={favorite ? 'unfavorite' : 'favorite'}
          onClick={() => post('/api/update', { id, favorite: favorite ? 0 : 1 })}
        >
          {favorite ? '★' : '☆'}
        </button>
        {/* to-read lives here, not in the panel: one click puts it on the
           shelf, one click takes it off and back to plain Saved. */}
        <button
          type="button"
          disabled={busy}
          className={toRead ? 'flag on' : 'flag'}
          title={toRead ? 'move to saved' : 'to read'}
          onClick={() => post('/api/update', { id, to_read: toRead ? 0 : 1 })}
        >
          <BookmarkIcon filled={Boolean(toRead)} />
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => (editing ? setEditing(false) : openEditor())}
        >
          edit
        </button>
        {/* delete lives right here — first click asks, second click means it */}
        <button
          type="button"
          disabled={busy}
          className={armed ? 'trash armed' : 'trash'}
          title="delete this link"
          onClick={() => (armed ? post('/api/delete', { id }) : setArmed(true))}
        >
          <TrashIcon />
          {armed && 'delete?'}
        </button>
      </span>

      {editing && (
        <div
          className="edit-panel"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEditing(false);
          }}
        >
          {/* star and to-read live on the row itself — the panel is only
             for the things that need typing. */}
          <button
            type="button"
            className="mark close"
            title="close"
            onClick={() => setEditing(false)}
          >
            <CloseIcon />
          </button>

          {/* the highlight came from the page — editable, and emptying it
             removes it entirely. Your own notes live in the field below. */}
          {quote ? (
            <textarea
              className="panel-quote"
              aria-label="highlight from the page"
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              rows={1}
            />
          ) : null}

          <textarea
            className="thoughts"
            autoFocus
            aria-label="your notes"
            value={thoughts}
            onChange={(e) => setThoughts(e.target.value)}
            rows={1}
          />

          <TagPicker value={tagList} onChange={setTagList} allTags={allTags} />

          <div className="panel-foot">
            <button
              type="button"
              className="done"
              disabled={busy}
              onClick={async () => {
                const body = { id, note: thoughts, tags: tagList.join(',') };
                if (quote) body.quote = quoteText;
                await post('/api/update', body);
                setEditing(false);
              }}
            >
              done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
