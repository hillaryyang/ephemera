'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** The site's words: one marker line per highlight, each in its own pair of
   quotation marks. Click a highlight and the space under it opens — your
   note on it (Enter keeps it, emptying it takes the words away) and, at the
   end of the line, the highlight's removal. A highlight that already has a
   note under it wears a dotted underline. */
export default function Annotations({ items }) {
  const router = useRouter();
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState('');
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!items?.length) return null;

  function toggle(a) {
    if (openId === a.id) {
      setOpenId(null);
      return;
    }
    setOpenId(a.id);
    setDraft(a.note ?? '');
    setArmed(false);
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
    setOpenId(null);
  }

  return (
    <div className="annotations">
      {items.map((a) => (
        <div className="annotation" key={a.id}>
          <p className={a.note ? 'quote has-note' : 'quote'}>
            <mark
              role="button"
              tabIndex={0}
              title={openId === a.id ? undefined : a.note ? 'your note is under this' : 'note or remove'}
              onClick={() => toggle(a)}
              onKeyDown={(e) => e.key === 'Enter' && toggle(a)}
            >
              “{a.quote}”
            </mark>
          </p>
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
              <button
                type="button"
                className={armed ? 'ann-remove armed' : 'ann-remove'}
                disabled={busy}
                onMouseDown={(e) => e.preventDefault()}
                onMouseLeave={() => setArmed(false)}
                onClick={() => (armed ? removeHighlight(a) : setArmed(true))}
              >
                {armed ? 'remove highlight?' : 'remove'}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
