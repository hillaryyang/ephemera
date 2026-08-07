'use client';

import { useState } from 'react';
import TagPicker from '../TagPicker.js';
import { BookmarkIcon } from '../icons.js';

export default function AddForm({ initialUrl, initialTitle, initialNote, allTags }) {
  const [url, setUrl] = useState(initialUrl);
  const [note, setNote] = useState(initialNote);
  const [tagList, setTagList] = useState([]);
  const [toRead, setToRead] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  async function onSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setResult(null);
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          url,
          note,
          tags: tagList.join(','),
          to_read: toRead,
          title: initialTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'save failed');
      setResult({ ok: true, link: data.link });
      setUrl('');
      setNote('');
      setTagList([]);
      setToRead(false);
    } catch (err) {
      setResult({ ok: false, message: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form className="form" onSubmit={onSubmit}>
        <div>
          <label htmlFor="url">url</label>
          <input
            id="url"
            type="url"
            required
            autoFocus={!initialUrl}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
          />
        </div>

        <div>
          <label htmlFor="note">thoughts (optional)</label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="why you kept it, or the line you liked"
          />
        </div>

        <div>
          <label>tags (optional)</label>
          <TagPicker value={tagList} onChange={setTagList} allTags={allTags} />
        </div>

        <div className="form-foot">
          <button
            type="button"
            className={toRead ? 'flag-toggle on' : 'flag-toggle'}
            onClick={() => setToRead(!toRead)}
          >
            <BookmarkIcon filled={toRead} />
            to read
          </button>
          <button type="submit" className="done" disabled={saving || !url}>
            {saving ? 'fetching…' : 'save'}
          </button>
        </div>
      </form>

      {result?.ok && (
        <p className="result">
          Saved <strong>{result.link.title ?? result.link.url}</strong>
          {result.link.status === 'dead' && ' (heads up: that page looks dead)'} ·{' '}
          <a href="/">back to the archive</a>
        </p>
      )}
      {result && !result.ok && <p className="result">Couldn’t save: {result.message}</p>}
    </>
  );
}
