'use client';

import { useState } from 'react';

/** The site's words: one marker line per highlight, each in its own pair of
   quotation marks. A highlight with your note behind it wears a dotted
   underline — click it and the note unfolds beneath. */
export default function Annotations({ items }) {
  const [open, setOpen] = useState([]);

  if (!items?.length) return null;

  function toggle(id) {
    setOpen((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  }

  return (
    <div className="annotations">
      {items.map((a) => (
        <div className="annotation" key={a.id}>
          {a.note ? (
            <p className="quote has-note">
              <mark
                role="button"
                tabIndex={0}
                title={open.includes(a.id) ? 'tuck the note away' : 'there’s a note under this'}
                onClick={() => toggle(a.id)}
                onKeyDown={(e) => e.key === 'Enter' && toggle(a.id)}
              >
                “{a.quote}”
              </mark>
            </p>
          ) : (
            <p className="quote">
              <mark>“{a.quote}”</mark>
            </p>
          )}
          {a.note && open.includes(a.id) ? <p className="ann-note">{a.note}</p> : null}
        </div>
      ))}
    </div>
  );
}
