// Shows a small "Save to Ephemera" pill near any text you select.
// One click saves the page with your selection as a marker-yellow highlight,
// then the pill turns into a one-line field in case you want a note on it.

let pill = null;

function hidePill() {
  pill?.remove();
  pill = null;
}

/** After a save, the pill becomes ✓ plus a little field. Enter hangs the
   note on the highlight that was just made; Escape or clicking away skips it. */
function offerNote(annotationId) {
  const at = { top: pill.style.top, left: pill.style.left };
  hidePill();

  pill = document.createElement('div');
  pill.dataset.writing = '1'; // don't let a scroll sweep the field away mid-note
  Object.assign(pill.style, {
    position: 'absolute',
    top: at.top,
    left: at.left,
    transform: 'translateX(-50%)',
    zIndex: '2147483647',
    font: '500 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    background: '#171717',
    color: '#fff',
    borderRadius: '999px',
    padding: '7px 13px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.22)',
    lineHeight: '1',
    whiteSpace: 'nowrap',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
  });

  const tick = document.createElement('span');
  tick.textContent = '✓';

  const input = document.createElement('input');
  input.placeholder = 'add a note?';
  Object.assign(input.style, {
    background: 'transparent',
    border: '0',
    outline: 'none',
    margin: '0',
    padding: '0',
    color: '#fff',
    font: 'inherit',
    width: '150px',
    caretColor: '#fff',
  });

  // The page underneath must not hear these keys — sites love shortcuts.
  for (const kind of ['keydown', 'keyup', 'keypress']) {
    input.addEventListener(kind, (e) => e.stopPropagation());
  }
  input.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') return hidePill();
    if (e.key !== 'Enter') return;
    const note = input.value.trim();
    if (!note) return hidePill();
    tick.textContent = '…';
    let reply;
    try {
      reply = await chrome.runtime.sendMessage({ type: 'note', id: annotationId, note });
    } catch {
      reply = { ok: false };
    }
    if (pill) {
      pill.textContent = reply?.ok ? '✓ noted' : "the note didn't stick";
      setTimeout(hidePill, reply?.ok ? 1000 : 2200);
    }
  });

  pill.append(tick, input);
  document.body.appendChild(pill);
  input.focus();
}

function showPill(rect, text) {
  hidePill();
  pill = document.createElement('button');
  pill.textContent = 'Save to Ephemera';
  Object.assign(pill.style, {
    position: 'absolute',
    top: `${rect.top + window.scrollY - 40}px`,
    left: `${rect.left + window.scrollX + rect.width / 2}px`,
    transform: 'translateX(-50%)',
    zIndex: '2147483647',
    font: '500 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    background: '#171717',
    color: '#fff',
    border: '0',
    borderRadius: '999px',
    padding: '7px 13px',
    cursor: 'pointer',
    boxShadow: '0 2px 10px rgba(0,0,0,0.22)',
    lineHeight: '1',
    whiteSpace: 'nowrap',
  });

  pill.addEventListener('click', async () => {
    pill.textContent = 'saving…';
    let reply;
    try {
      reply = await chrome.runtime.sendMessage({
        type: 'save',
        url: location.href,
        title: document.title,
        quote: text,
      });
    } catch (err) {
      reply = { ok: false, why: String(err?.message ?? err) };
    }
    if (pill) {
      if (reply?.ok && reply.annotationId) return offerNote(reply.annotationId);
      pill.textContent = reply?.ok ? '✓ saved' : "didn't save";
      pill.title = reply?.why ?? '';
      setTimeout(hidePill, reply?.ok ? 1100 : 2200);
    }
  });

  document.body.appendChild(pill);
}

document.addEventListener('mouseup', (event) => {
  if (pill && pill.contains(event.target)) return;
  // Let the browser finish updating the selection first.
  setTimeout(() => {
    const selection = window.getSelection();
    const text = selection?.toString().trim();
    if (!text || text.length < 3 || !selection.rangeCount) {
      if (!pill?.dataset.writing) hidePill();
      return;
    }
    showPill(selection.getRangeAt(0).getBoundingClientRect(), text);
  }, 0);
});

document.addEventListener('mousedown', (event) => {
  if (pill && !pill.contains(event.target)) hidePill();
});

// A scroll sweeps the pill away — unless you're mid-note in its field.
window.addEventListener(
  'scroll',
  () => {
    if (!pill?.dataset.writing) hidePill();
  },
  { passive: true }
);
