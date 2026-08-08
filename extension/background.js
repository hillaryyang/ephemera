// Where the archive lives + its key come from config.js (gitignored).
// First time: copy config.example.js to config.js and fill it in.
// A hosted archive also needs its URL in manifest.json's host_permissions.
try {
  importScripts('config.js');
} catch {
  // no config.js yet — fall back to a local, keyless archive
}
const { api: API = 'http://localhost:3000', key: KEY = '' } = self.ARCHIVE ?? {};

async function save({ url, title, quote = null, to_read = 0 }) {
  if (!url?.startsWith('http')) return false;
  try {
    const res = await fetch(`${API}/api/save`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(KEY ? { 'x-archive-key': KEY } : {}),
      },
      body: JSON.stringify({ url, title, quote, to_read, source: 'extension' }),
    });
    return res.ok;
  } catch {
    return false; // archive not running?
  }
}

function badge(tabId, ok) {
  chrome.action.setBadgeBackgroundColor({ tabId, color: ok ? '#171717' : '#b04a4a' });
  chrome.action.setBadgeText({ tabId, text: ok ? '✓' : '!' });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }), 1500);
}

// The selection pill (content.js) asks us to save.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'save') {
    save(message).then(sendResponse);
    return true; // keep the channel open for the async response
  }
});

// Clicking the toolbar button saves the current page.
chrome.action.onClicked.addListener(async (tab) => {
  badge(tab.id, await save({ url: tab.url, title: tab.title }));
});

// Keyboard shortcuts (see chrome://extensions/shortcuts to customize).
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === 'save-page') badge(tab.id, await save({ url: tab.url, title: tab.title }));
  if (command === 'save-to-read')
    badge(tab.id, await save({ url: tab.url, title: tab.title, to_read: 1 }));
});
