// Where the archive lives + its key come from config.js (gitignored).
// First time: copy config.example.js to config.js and fill it in.
// A hosted archive also needs its URL in manifest.json's host_permissions.
let configured = true;
try {
  importScripts('config.js');
} catch {
  configured = false;
}
const { api: API = 'http://localhost:3000', key: KEY = '' } = self.ARCHIVE ?? {};
if (!configured) {
  console.error(
    'Ephemera: no config.js in the extension folder, so saves are going to ' +
      'http://localhost:3000. Copy config.example.js to config.js and fill it in.'
  );
}

// Why a save didn't happen, in words the badge tooltip can use.
const WHY = {
  ok: 'Saved to Ephemera',
  'not-a-page': "Chrome won't let extensions read this page — chrome:// tabs, the new-tab page and the Web Store are off limits",
  unauthorized: 'The archive rejected this key — check KEY in config.js',
  unreachable: `Couldn't reach ${API} — is it up, and is it in host_permissions?`,
  error: 'The archive answered with an error',
};

/** Returns { result, annotationId } — result is 'ok' or a WHY key above.
   annotationId comes back when a highlight rode along, so the pill can hang
   a note on it. Never throws. */
async function save({ url, title, quote = null, to_read = 0 }) {
  if (!url?.startsWith('http')) return { result: 'not-a-page' };
  try {
    const res = await fetch(`${API}/api/save`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(KEY ? { 'x-archive-key': KEY } : {}),
      },
      body: JSON.stringify({ url, title, quote, to_read, source: 'extension' }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      return { result: 'ok', annotationId: data?.annotationId ?? null };
    }
    console.error(`Ephemera: ${API}/api/save answered ${res.status}`, await res.text());
    return { result: res.status === 401 ? 'unauthorized' : 'error' };
  } catch (err) {
    console.error(`Ephemera: couldn't reach ${API}`, err);
    return { result: 'unreachable' };
  }
}

/** A tick or a bang on the toolbar icon, and the reason on hover. */
function report(tabId, result) {
  if (tabId == null) return;
  const ok = result === 'ok';
  chrome.action.setBadgeBackgroundColor({ tabId, color: ok ? '#171717' : '#b04a4a' });
  chrome.action.setBadgeText({ tabId, text: ok ? '✓' : '!' });
  chrome.action.setTitle({ tabId, title: WHY[result] ?? WHY.error });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' });
    chrome.action.setTitle({ tabId, title: 'Save to Ephemera' });
  }, ok ? 1500 : 4000);
}

// The selection pill (content.js) asks us to save, and afterwards may hand
// over a note to hang on the highlight it just made.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'save') {
    save(message).then(({ result, annotationId }) =>
      sendResponse({ ok: result === 'ok', why: WHY[result], annotationId: annotationId ?? null })
    );
    return true; // keep the channel open for the async response
  }
  if (message?.type === 'note') {
    fetch(`${API}/api/annotation`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(KEY ? { 'x-archive-key': KEY } : {}),
      },
      body: JSON.stringify({ id: message.id, note: message.note }),
    })
      .then((res) => sendResponse({ ok: res.ok }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }
});

// Chrome hides a tab's url and title from an extension that has no business
// reading them. The "activeTab" permission hands them over for the tab you're
// looking at, but only the moment you ask — a click, a shortcut, a menu pick.
// Until then the tab we're handed is blank, so ask again if it looks empty.
async function readable(tab) {
  if (tab?.url) return tab;
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  return active ?? tab;
}

// Clicking the toolbar button saves the current page.
chrome.action.onClicked.addListener(async (clicked) => {
  const tab = await readable(clicked);
  const { result } = await save({ url: tab?.url, title: tab?.title });
  report(tab?.id ?? clicked.id, result);
});

// Keyboard shortcuts (see chrome://extensions/shortcuts to customize).
chrome.commands.onCommand.addListener(async (command, pressed) => {
  const tab = await readable(pressed);
  const { result } = await save({
    url: tab?.url,
    title: tab?.title,
    to_read: command === 'save-to-read' ? 1 : 0,
  });
  report(tab?.id ?? pressed?.id, result);
});

// Right-click: on the page, on a link, or on selected text.
const MENU = [
  { id: 'save', title: 'Save to Ephemera' },
  { id: 'save-to-read', title: 'Save to “To read”' },
];

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    for (const item of MENU) {
      chrome.contextMenus.create({
        id: item.id,
        title: item.title,
        contexts: ['page', 'link', 'selection'],
      });
    }
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  // Right-clicking a link saves the link; anywhere else saves this page,
  // carrying any selected text along as its highlight.
  const onLink = Boolean(info.linkUrl);
  const { result } = await save({
    url: info.linkUrl ?? info.pageUrl ?? tab?.url,
    title: onLink ? info.linkText || null : tab?.title,
    quote: !onLink && info.selectionText ? info.selectionText.trim() : null,
    to_read: info.menuItemId === 'save-to-read' ? 1 : 0,
  });
  if (tab?.id != null) report(tab.id, result);
});
