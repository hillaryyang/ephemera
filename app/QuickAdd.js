'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const LOOKS_LIKE_URL = /^https?:\/\/\S+$/i;

/** Is the keystroke going into a field the user is writing in? */
function writing(el) {
  return Boolean(
    el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
  );
}

/**
 * Two faster ways in than the add form:
 *   a        opens a one-line url box right above the feed
 *   ⌘V       pasting a link anywhere on the page saves it outright
 *   /        jumps to the search box
 */
export default function QuickAdd() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState(null);
  const field = useRef(null);

  const save = useCallback(
    async (link) => {
      const trimmed = link.trim();
      if (!trimmed) return;
      if (!LOOKS_LIKE_URL.test(trimmed)) {
        setStatus("that doesn't look like a link");
        return;
      }
      setStatus('saving…');
      try {
        const res = await fetch('/api/save', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url: trimmed, source: 'quick' }),
        });
        if (!res.ok) throw new Error(String(res.status));
        setUrl('');
        setStatus(null);
        setOpen(false);
        router.refresh();
      } catch {
        setStatus("couldn't save that one");
      }
    },
    [router]
  );

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        setStatus(null);
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || writing(event.target)) return;
      if (event.key === 'a') {
        event.preventDefault();
        setStatus(null);
        setOpen(true);
      } else if (event.key === '/') {
        event.preventDefault();
        document.querySelector('.search input')?.focus();
      }
    }

    // A link on the clipboard, pasted onto the page itself, just goes in.
    function onPaste(event) {
      if (writing(event.target)) return;
      const text = event.clipboardData?.getData('text')?.trim();
      if (!text || !LOOKS_LIKE_URL.test(text)) return;
      event.preventDefault();
      setOpen(true);
      setUrl(text);
      save(text);
    }

    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
  }, [open, save]);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <form
      className="quick-add"
      onSubmit={(event) => {
        event.preventDefault();
        save(url);
      }}
    >
      <input
        ref={field}
        type="text"
        value={url}
        aria-label="link to save"
        placeholder="paste a link"
        onChange={(event) => {
          setUrl(event.target.value);
          setStatus(null);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            save(event.currentTarget.value);
          }
        }}
      />
      {status && <span className="quick-status">{status}</span>}
    </form>
  );
}
