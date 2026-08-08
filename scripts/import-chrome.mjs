// Reads Chrome's live bookmarks file and pours it into the archive.
// Keeps the real date you saved each one, plus the folder it was filed in.
//
//   npm run import
//   npm run import -- "/path/to/some/other/Bookmarks"

import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { saveLink } from '../lib/db.js';
import { normalizeUrl, hostname } from '../lib/meta.js';

const DEFAULT_PATH = path.join(
  os.homedir(),
  'Library/Application Support/Google/Chrome/Default/Bookmarks'
);

// Chrome counts microseconds since 1601-01-01. The rest of the world doesn't.
const CHROME_EPOCH_OFFSET_MS = 11_644_473_600_000;

function chromeTimeToISO(value) {
  const micros = Number(value);
  if (!micros) return new Date().toISOString();
  const ms = micros / 1000 - CHROME_EPOCH_OFFSET_MS;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

// Folders that mean "reading status", not "subject" — they become the
// to-read flag instead of a tag. A status folder anywhere in the trail
// counts: "要看的 / books" is still to-read, tagged "books".
const TO_READ_FOLDERS = new Set(['to read', '要看的']);
const ROOT_FOLDERS = new Set(['bookmarks bar', 'other bookmarks', 'mobile bookmarks']);

function walk(node, trail, out) {
  if (node.type === 'url' && node.url?.startsWith('http')) {
    const subject = trail
      .filter((f) => !ROOT_FOLDERS.has(f.toLowerCase()) && !TO_READ_FOLDERS.has(f.toLowerCase()))
      .at(-1)
      ?.toLowerCase() ?? null;
    out.push({
      url: node.url,
      title: node.name || null,
      folder: trail.join(' / ') || null,
      tags: subject,
      to_read: trail.some((f) => TO_READ_FOLDERS.has(f.toLowerCase())) ? 1 : 0,
      saved_at: chromeTimeToISO(node.date_added),
    });
    return;
  }
  const next = node.name ? [...trail, node.name] : trail;
  for (const child of node.children ?? []) walk(child, next, out);
}

const file = process.argv[2] ?? DEFAULT_PATH;

let tree;
try {
  tree = JSON.parse(readFileSync(file, 'utf8'));
} catch (err) {
  console.error(`Couldn't read ${file}\n${err.message}`);
  process.exit(1);
}

const found = [];
for (const root of Object.values(tree.roots ?? {})) {
  if (root && typeof root === 'object' && root.children) walk(root, [], found);
}

let saved = 0;
let skipped = 0;
for (const bookmark of found) {
  try {
    await saveLink({
      ...bookmark,
      url: normalizeUrl(bookmark.url),
      site: hostname(bookmark.url),
      source: 'chrome',
    });
    saved += 1;
  } catch {
    skipped += 1;
  }
}

const dates = found.map((b) => b.saved_at).sort();
console.log(`Imported ${saved} bookmarks${skipped ? ` (${skipped} skipped)` : ''}.`);
if (dates.length) {
  console.log(`Oldest: ${dates[0].slice(0, 10)}   Newest: ${dates.at(-1).slice(0, 10)}`);
}
console.log('\nNext: npm run enrich  (fetches titles and finds the dead links)');
