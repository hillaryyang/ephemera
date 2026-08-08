// Shows a small "Save to Ephemera" pill near any text you select.
// One click saves the page with your selection as a yellow-marked note.

let pill = null;

function hidePill() {
  pill?.remove();
  pill = null;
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
    if (!text || text.length < 3 || !selection.rangeCount) return hidePill();
    showPill(selection.getRangeAt(0).getBoundingClientRect(), text);
  }, 0);
});

document.addEventListener('mousedown', (event) => {
  if (pill && !pill.contains(event.target)) hidePill();
});

window.addEventListener('scroll', hidePill, { passive: true });
