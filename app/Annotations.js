'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** The site's words: one marker line per highlight, each in its own pair of
   quotation marks. Click a highlight and the space under it opens for your
   note — Enter keeps it, emptying it takes the words away. Removing the
   highlight itself is a different act, so it lives apart: an × at the end
   of the line, and a second click to be sure. A highlight that already has
   a note under it wears a dotted underline. */
export default function Annotations({ items }) {
  const router = useRouter();
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState('');
  const [armed, setArmed] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!items?.length) return null;

  function toggle(a) {
    if (openId === a.id) {
      setOpenId(null);
      return;
    }
    setOpenId(a.id);
    setDraft(a.note ?? '');
  }

  async function post(body) {
    setBusy(true);
    try {
      await fetch('/api/annotation', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function keep(a) {
    await post({ id: a.id, note: draft });
    setOpenId(null);
  }

  async function removeHighlight(a) {
    await post({ id: a.id, remove: true });
    setArmed(null);
    if (openId === a.id) setOpenId(null);
  }

  return (
    <div className="annotations">
      {items.map((a) => (
        <div className="annotation" key={a.id}>
          <div className="quote-line">
            <p className={a.note ? 'quote has-note' : 'quote'}>
              <mark
                role="button"
                tabIndex={0}
                title={openId === a.id ? undefined : a.note ? 'your note is under this' : 'add a note'}
                /* second click closes: keep the input's blur from firing
                   first, or it closes-and-reopens in a flicker */
                onMouseDown={(e) => openId === a.id && e.preventDefault()}
                onClick={() => toggle(a)}
                onKeyDown={(e) => e.key === 'Enter' && toggle(a)}
              >
                “{a.quote}”
              </mark>
            </p>
            <button
              type="button"
              className={armed === a.id ? 'quote-x armed' : 'quote-x'}
              title={armed === a.id ? undefined : 'remove this highlight'}
              disabled={busy}
              onMouseLeave={() => armed === a.id && setArmed(null)}
              onClick={() => (armed === a.id ? removeHighlight(a) : setArmed(a.id))}
            >
              {armed === a.id ? 'remove highlight?' : '×'}
            </button>
          </div>
          {openId === a.id && (
            <div className="ann-editor">
              <input
                className="ann-note-input"
                autoFocus
                value={draft}
                aria-label="your note on this highlight"
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => !busy && setOpenId(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpenId(null);
                  if (e.key === 'Enter' && !busy) keep(a);
                }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
